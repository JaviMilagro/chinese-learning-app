# Spaced repetition (shared by every section)

One rule for every item the app schedules: characters in Writing, words in Vocabulary, clips in Listening, and the words and characters saved from Test Me or Talk To Me. Sections differ only in how they pick the rating.

## State per item

| Field | Start | Meaning |
|---|---|---|
| `reps` | 0 | Reviews in a row not rated Again |
| `intervalDays` | 0 | Days until the next review |
| `ease` | 2.5 | Growth factor, kept between 1.3 and 2.8 |
| `lapses` | 0 | Times rated Again after being learned (an item is *learned* when `reps ≥ 1` before the rating) |
| `startedAt` | none | When the learner added the item to review or first rated it. None = saved, not studied yet |
| `lastRating` | none | The last rating. Again or Hard keeps the item in the mistakes list |
| `lastReviewedAt` | none | When it was last rated. It never goes back: a phone whose clock is behind the stored time keeps that time |
| `dueAt` | none | When it is due: the start of the learner's local day, `intervalDays` days after the day of the review. "Tomorrow" is therefore due from midnight, not 24 hours later. It is a fixed moment: after travelling, an item is still due at the moment it was scheduled for |

`docs/vocabulary.md` (Due-date wording) says how a due date is worded.

**A copy that is behind**, an old tab or a device that was offline, does not overwrite newer progress. The first answer to start an item wins: a later write is stored only if the item is not started yet or it carries the same `startedAt`. A review also says which state was rated (`basedOn`, that state's `lastReviewedAt`) and is refused if the stored review is later. A refused write is dropped without a message, and the device takes the stored row. So is whatever the device computed on top of it, waiting or made later: after each write the device reads the row back, and where the stored progress (start, `reps`, interval, `ease`, `lapses`, rating) is not what it sent, no write computed from that state is sent. The times and the due date are not compared: the server caps the one, and a quiz moves the other without a review. Both rules lean on the clocks: times are capped at the server's now, so where two devices' clocks disagree by more than the time between their reviews the order can be judged wrongly.

### Status

The first line that fits:

| Status | When |
|---|---|
| `new` | `startedAt` is none |
| `mistake` | `lastRating` is Again or Hard |
| `due` | `dueAt` has passed |
| `mastered` | `intervalDays ≥ 21` |
| `learning` | anything else |

Progress bars count *mastered* as `intervalDays ≥ 21`, whatever the status, and *learning* as every other started item.

## Next review

`round` means round half up (6.5 → 7). Intervals are capped at 180 days.

| Rating | When `reps = 0` (new or lapsed) | When `reps ≥ 1` | Then |
|---|---|---|---|
| **Again** | 1 day | 1 day | `reps = 0`, `ease −= 0.20`, `lapses += 1` only when `reps ≥ 1` before the rating (so a new or already-lapsed item rated Again does not add a lapse) |
| **Hard** | 1 day | `max(interval + 1, round(interval × 1.2))` | `reps += 1`, `ease −= 0.15` |
| **Good** | 2 days | `max(interval + 1, round(interval × ease))` | `reps += 1` |
| **Easy** | 4 days | `max(Good + 1, round(interval × ease × 1.3))` | `reps += 1`, `ease += 0.15` |

An item is **mastered** once `intervalDays ≥ 21`. A mastered item rated Again goes back to learning.

### Worked examples (use these numbers in designs)

| Item | Again | Hard | Good | Easy |
|---|---|---|---|---|
| New item | 1 day | 1 day | 2 days | 4 days |
| `interval 2`, `ease 2.5` | 1 day | 3 days | 5 days | 7 days |
| `interval 4`, `ease 2.5` | 1 day | 5 days | 10 days | 13 days |
| `interval 10`, `ease 2.35` | 1 day | 12 days | 24 days | 31 days |
| Lapsed item: `reps 0`, `interval 1`, `ease 2.3`, `lapses 1` | 1 day (`lapses` stays 1) | 1 day | 2 days | 4 days |

## How each section picks the rating

- **Vocabulary:** the learner rates themselves. A card rated Again is also shown again later in the same session (after 3 more cards, or last when fewer are left); that does not change its schedule: a repeated card is not rescheduled, and every button on it keeps “Tomorrow”.
- **Writing:** the app rates from what happened, so mistakes in Recall can't be undone by tapping Start over (they add up).
  - Again: tapped "I don't remember", or 5 or more Recall mistakes.
  - Hard: 3–4 Recall mistakes, or 1–2 Recall mistakes when Trace needed help.
  - Good: 1–2 Recall mistakes with a clean Trace, or 0 Recall mistakes when Trace needed help.
  - Easy: 0 Recall mistakes with a clean Trace.
  - "Trace needed help" = any automatic hint, the stroke-order animation was played after starting to draw, or 3 or more Trace mistakes. Note that Hanzi Writer only shows an automatic hint after 2 misses on the same stroke.
- **Listening:** the app rates the clip from the attempt, when the clip has no row or was due as the attempt began. Any other attempt is practice and follows the Vocabulary Word quiz rule below: all correct writes nothing, and a miss pulls the clip forward.
  - Again: 1 or more missed questions. A skipped question is a missed one.
  - Hard: all correct, but the English transcript was revealed before answering.
  - Good: all correct with at most hanzi or pinyin hints, or at the slow speed.
  - Easy: all correct at normal speed with the transcript hidden. Exam conditions need no rule of their own: they lock the speed at normal and the transcript until the plays finish, and a hint revealed afterwards counts like any other.
- **Vocabulary Learn:** "Already know" rates the new word Easy (4 days, `ease` 2.65). "Add to review" records no rating: the word stays unrated (`reps = 0`, `intervalDays = 0`, `ease` 2.5), gets its `startedAt`, and is first shown in Review tomorrow (`dueAt`).
- **Vocabulary games** (`docs/vocabulary.md` §5.7): a game never moves a review date, whatever the answer.
- **Saved from Test Me or Talk To Me:** words go to Vocabulary's Saved list and characters to Writing's mistakes list, with no `startedAt` and no due date until the learner studies them there. Saving an item the learner already has marks it as saved and keeps its schedule. Missed grammar, sentence, reading and listening questions are not scheduled: they go to Test Me's Retest list (`docs/test-me.md` §5.4).
- **Vocabulary Word quiz:** practice, not a review, so it records no rating. When a round is completed (the results screen opens), each missed word is pulled forward to `dueAt = now` (unless it is already due); leaving mid-round writes nothing; `reps`, `intervalDays`, `ease` and `lapses` stay as they are, and the next real review rates it as usual. A correct answer changes nothing. The quiz only uses words the learner has already met, so an unseen word is never quizzed and never scheduled by it.

Items rated Again or Hard go into that section's "mistakes" list until they are next rated Good or Easy. In Writing, a character saved from Test Me is in the list from the start, at any level, until it is rated Good or Easy; the Writing screen sees to that, because the schedule does not record where an item came from.

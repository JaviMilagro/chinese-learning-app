# Spaced repetition (shared by every section)

One rule for every item the app schedules: characters in Writing, words in Vocabulary, clips in Listening, and the words and characters saved from Test Me or Talk To Me. Sections differ only in how they pick the rating.

## State per item

| Field                      | Start | Meaning                                                                                                                                                                                                                                                               |
| -------------------------- | ----- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `reps`                     | 0     | Reviews in a row not rated Again                                                                                                                                                                                                                                      |
| `intervalDays`             | 0     | Days until the next review                                                                                                                                                                                                                                            |
| `ease`                     | 2.5   | Growth factor, kept between 1.3 and 2.8                                                                                                                                                                                                                               |
| `lapses`                   | 0     | Times rated Again after being learned (an item is _learned_ when `reps ≥ 1` before the rating)                                                                                                                                                                        |
| `startedAt`                | none  | When the learner added the item to review or first rated it. None = saved, not studied yet                                                                                                                                                                            |
| `lastRating`               | none  | The last rating. Again or Hard keeps the item in the mistakes list                                                                                                                                                                                                    |
| `lastReviewedAt`           | none  | When it was last rated. It never goes back: a phone whose clock is behind the stored time keeps that time                                                                                                                                                             |
| `rightDates`               | empty | Words only (below): up to 3 local dates on which the word was answered right in a game                                                                                                                                                                                |
| `missedDate`               | none  | Words only: the local date of the last miss or Again                                                                                                                                                                                                                  |
| `masteredBy`, `masteredOn` | none  | Words only: `days` or `known`, and the local date, where the word was mastered without a review. A review leaves neither                                                                                                                                              |
| `dueAt`                    | none  | When it is due: the start of the learner's local day, `intervalDays` days after the day of the review. "Tomorrow" is therefore due from midnight, not 24 hours later. It is a fixed moment: after travelling, an item is still due at the moment it was scheduled for |

`docs/vocabulary.md` (Due-date wording) says how a due date is worded.

**A copy that is behind**, an old tab or a device that was offline, does not overwrite newer progress. The first answer to start an item wins: a later write is stored only if the item is not started yet or it carries the same `startedAt`. A review also says which state was rated (`basedOn`, that state's `lastReviewedAt`) and is refused if the stored review is later. A refused write is dropped without a message, and the device takes the stored row. So is whatever the device computed on top of it, waiting or made later: after each write the device reads the row back, and where the stored progress (start, `reps`, interval, `ease`, `lapses`, rating) is not what it sent, no write computed from that state is sent. The times and the due date are not compared: the server caps the one, and a quiz moves the other without a review. **Right days are merged, never refused**: whatever happens to the rest of a write, the stored `missedDate` becomes the later of the two and `rightDates` both lists together, without the dates up to `missedDate`, the newest 3. So the order in which two devices arrive makes no difference, a write without these fields keeps them, and a write whose state was not taken still sends its days and its miss, alone. Where either side brings a day or a miss and neither has rated the word, two starts become one: the earlier `startedAt`, and the later `dueAt`, or the earlier one of a missed word. A rating outranks an unrated start that a game made. **A mastery made without knowing of a miss does not stand** (below). Both rules lean on the clocks: times are capped at the server's now, so where two devices' clocks disagree by more than the time between their reviews the order can be judged wrongly.

### Status

The first line that fits:

| Status     | When                          |
| ---------- | ----------------------------- |
| `new`      | `startedAt` is none           |
| `mistake`  | `lastRating` is Again or Hard |
| `due`      | `dueAt` has passed            |
| `mastered` | `intervalDays ≥ 21`           |
| `learning` | anything else                 |

Progress bars count _mastered_ as `intervalDays ≥ 21`, whatever the status, and _learning_ as every other started item. Today's bar and "Ready" count the words of the learner's level only; Profile adds the levels under it.

## Next review

`round` means round half up (6.5 → 7). Intervals are capped at 180 days.

| Rating    | When `reps = 0` (new or lapsed) | When `reps ≥ 1`                               | Then                                                                                                                                                |
| --------- | ------------------------------- | --------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Again** | 1 day                           | 1 day                                         | `reps = 0`, `ease −= 0.20`, `lapses += 1` only when `reps ≥ 1` before the rating (so a new or already-lapsed item rated Again does not add a lapse) |
| **Hard**  | 1 day                           | `max(interval + 1, round(interval × 1.2))`    | `reps += 1`, `ease −= 0.15`                                                                                                                         |
| **Good**  | 2 days                          | `max(interval + 1, round(interval × ease))`   | `reps += 1`                                                                                                                                         |
| **Easy**  | 4 days                          | `max(Good + 1, round(interval × ease × 1.3))` | `reps += 1`, `ease += 0.15`                                                                                                                         |

An item is **mastered** once `intervalDays ≥ 21`. A mastered item rated Again goes back to learning, and loses its right days.

### Worked examples (use these numbers in designs)

| Item                                                        | Again                    | Hard    | Good    | Easy    |
| ----------------------------------------------------------- | ------------------------ | ------- | ------- | ------- |
| New item                                                    | 1 day                    | 1 day   | 2 days  | 4 days  |
| `interval 2`, `ease 2.5`                                    | 1 day                    | 3 days  | 5 days  | 7 days  |
| `interval 4`, `ease 2.5`                                    | 1 day                    | 5 days  | 10 days | 13 days |
| `interval 10`, `ease 2.35`                                  | 1 day                    | 12 days | 24 days | 31 days |
| Lapsed item: `reps 0`, `interval 1`, `ease 2.3`, `lapses 1` | 1 day (`lapses` stays 1) | 1 day   | 2 days  | 4 days  |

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
- **Vocabulary games** (`docs/vocabulary.md` §5.7): Bubbles, Pairs and the Word quiz record right days and misses (below), and no rating. Tones and Build the sentence record nothing about a word.
- **Saved from Test Me or Talk To Me:** words go to Vocabulary's Saved list and characters to Writing's mistakes list, with no `startedAt` and no due date until the learner studies them there. Saving an item the learner already has marks it as saved and keeps its schedule. Missed grammar, sentence, reading and listening questions are not scheduled: they go to Test Me's Retest list (`docs/test-me.md` §5.4).
- **Vocabulary Word quiz:** 10 questions at every level. It records right days and misses, like a game, and each answer is stored as it is given, so a round left half way keeps them. It only uses words the learner has already met, so an unseen word is never quizzed.

## Words mastered by playing

Words only. Characters and clips have no right days.

**Right days** are the dates in `rightDates` after `missedDate`. Only the first answer to a word in a round counts, and a word gets one right day a date at most, by the learner's local date at the moment of the answer. A date that is not later than the last right day or miss adds nothing.

| Answer                                     | On a word not started                                                | On a started word                                                                                     | On a mastered word                             |
| ------------------------------------------ | -------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- | ---------------------------------------------- |
| Right (right days 0 or 1)                  | Started, unrated, due in 4 days; 1 day                               | A day. Unrated, it stays 4 days away                                                                  | Nothing changes                                |
| Right (right days 2), in Pairs or the quiz |                                                                      | Mastered: `intervalDays` 21 (a longer one stays), due in as many days, `reps` at least 1, rating Good | Nothing changes                                |
| Right (right days 2), in Bubbles           |                                                                      | Nothing: the third day must come from Pairs or the quiz                                               |                                                |
| Miss                                       | Stays new; the device remembers it, so that it gets no day that date | Days gone, due now                                                                                    | Days gone, due now; mastered until rated Again |

A rating in Review gives no right day, and Again takes them away. A row that holds 3 right days and an interval under 21, as two offline devices can make it, is mastered by the app that reads it.

**Words I know** marks words mastered without playing: the words of the learner's level that are not started, 10 on a screen, without the ones already tapped as not known. Each word taken as known is mastered and due on a day from 21 to 60 ahead, the next in turn by its rank; `intervalDays` is that number of days. The last screen stays on the device until the next one is confirmed or the learner leaves, so that it can be undone.

**Which words a round takes**, first to last:

1. words with 1 or 2 right days, the last one before today: 2 before 1, then the longest waiting;
2. started words with none, the missed first;
3. words the game has not shown, the learner's level first;
4. words already right today and mastered words, the longest ago first: by when the game last showed them, or else by the last right date or review.

The Word quiz takes the words already met in the same order, and keeps its share of the levels under the learner's.

**A mastery and a miss from two devices.** The result is the same in whichever order they arrive.

- A mastery by days is taken only where the two copies together hold three right days after the later miss. So a third day, or a promotion, made without knowing of a miss or an Again changes nothing.
- One already stored gives way to the miss of a device that did not know of it: the word takes the schedule that device had. A miss by a device that knew of the mastery leaves it mastered, as above.
- A word marked as known stays mastered. A miss on or after the date it was marked makes it due that day (the date's midnight in UTC, the server's only clock for it).

**Ready for the mock:** 90 % of the words of the learner's level are mastered, rounded up. It unlocks nothing.

**What the server checks.** A date later than its own UTC date + 1 is stored as that, and a date that is no date is dropped. It cannot tell whether an earlier date is true, as an offline device sends old ones, nor which game gave a day: both are the app's rules.

**Kept on the device only:** the words tapped as not known, the levels whose "Ready" was dismissed, the "Words I know" screen not yet stored, and the new words missed today. Signing out wipes them.

Items rated Again or Hard go into that section's "mistakes" list until they are next rated Good or Easy. In Writing, a character saved from Test Me is in the list from the start, at any level, until it is rated Good or Easy; the Writing screen sees to that, because the schedule does not record where an item came from.

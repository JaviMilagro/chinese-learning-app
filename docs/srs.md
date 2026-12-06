# Spaced repetition (shared by every section)

One rule for every item the app schedules: characters in Writing, words in Vocabulary, and anything sent to review from Test Me or Talk To Me. Sections differ only in how they pick the rating.

## State per item

| Field | Start | Meaning |
|---|---|---|
| `reps` | 0 | Reviews in a row not rated Again |
| `intervalDays` | 0 | Days until the next review |
| `ease` | 2.5 | Growth factor, kept between 1.3 and 2.8 |
| `lapses` | 0 | Times rated Again after being learned (an item is *learned* when `reps ≥ 1` before the rating) |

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

- **Vocabulary:** the learner rates themselves. A card rated Again is also shown again later in the same session (after 3 more cards); that does not change its schedule.
- **Writing:** the app rates from what happened, so mistakes in Recall can't be undone by tapping Start over (they add up).
  - Again: tapped "I don't remember", or 5 or more Recall mistakes.
  - Hard: 3–4 Recall mistakes, or 1–2 Recall mistakes when Trace needed help.
  - Good: 1–2 Recall mistakes with a clean Trace, or 0 Recall mistakes when Trace needed help.
  - Easy: 0 Recall mistakes with a clean Trace.
  - "Trace needed help" = any automatic hint, the stroke-order animation was played after starting to draw, or 3 or more Trace mistakes. Note that Hanzi Writer only shows an automatic hint after 2 misses on the same stroke.
- **Listening:** the app rates the clip from the attempt.
  - Again: 1 or more missed questions.
  - Hard: all correct, but the English transcript was revealed before answering.
  - Good: all correct with at most hanzi or pinyin hints, or at the slow speed.
  - Easy: all correct at normal speed with the transcript hidden, or in Exam conditions.
- **Vocabulary Learn:** "Already know" rates the new word Easy (4 days, `ease` 2.65). "Add to review" records no rating: the word stays a new item (`reps = 0`, `ease` 2.5) and is first shown in Review tomorrow.
- **Test Me and Talk To Me:** items sent to review start as new items (`reps = 0`) in the section that receives them (see `docs/fix-round-1.md`).
- **Vocabulary Word quiz:** practice, not a review, so it records no rating. When a round is completed (the results screen opens), each missed word is pulled forward to `dueAt = now` (unless it is already due); leaving mid-round writes nothing; `reps`, `intervalDays`, `ease` and `lapses` stay as they are, and the next real review rates it as usual. A correct answer changes nothing. The quiz only uses words the learner has already met, so an unseen word is never quizzed and never scheduled by it.

Items rated Again or Hard go into that section's "mistakes" list until they are next rated Good or Easy.

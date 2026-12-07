# Code-quality report (prototypes and data build)

Audit of every screen in `design/*.dc.html` except `Main.dc.html` (49 screens, including the 14 HSK Mock screens and `WritingSentence`), the section specs in `docs/`, `scripts/build_hsk.py` and `data/`. The rules these findings are checked against are in `docs/code-standards.md`.

**Round 6 (re-audit after commits `ddbdc8d` and `165563f`).** Every finding carries a **Status** line checked against the code, not the commit messages. Findings new in round 2 are marked **(new, r2)**, in round 3 **(new, r3)**, in round 4 **(new, r4)**, in round 5 **(new, r5)**, and in this round **(new, r6)**. Line numbers in open findings were refreshed to the current files.

The coordinator fixed these app-wide rules, and this audit checks the screens against them:
- `levelById` throws on an unknown id; `findLevel` returns `null` and is used only for an optional neighbour (the level above or below). "No level" is `null`, never `0`.
- One countdown shape: `state.deadline` + `state.now` + `remainingSeconds(deadline, now)`, ticking every 1 s.
- `fmtRate(r) = r + '×'` for every speed label.
- One pass-rule block, byte-identical wherever it is copied, each screen copying only the units it calls: `EXAM_PASS`, `TONE_*`, `passRuleWords` (`label`, `value`, `short`, `target`, `met`, `tone`), `hasPassed`, `gapText`, `resultTone`, `scoreOutOf`, `unlockRule`. Words: HSK 1–4 "Pass mark" · "180 / 300", "N pts to pass", "Passed", "Pass ≥ 180"; HSK 5–6 "App benchmark" · "180 / 300 (no official pass)", "N pts to benchmark", "Benchmark met", "Benchmark ≥ 180"; HSK 7–9 "Result" · "Band only", "Band estimate", neutral.
- A mock attempt is graded by its own level (`EXAM_PASS[LAST_MOCK.level]`), never by the learner's current level.

Method, round 6 (scripts in the scratchpad, not committed):
- Read `git diff ddbdc8d~1..HEAD -- design docs` (15 screens, 3 docs) and `docs/breaker-report-5.md`.
- Extracted every top-level `function` and `var` from the 15 changed screens plus TestMeMockIntro, hashed each one, and counted its uses outside its own body. Every copy of `EXAM_PASS` (6), `LAST_MOCK` (4), `TONE_PASS` (6), `TONE_BELOW` (5), `TONE_NEUTRAL` (6), `passPctOf` (4), `scoreTone` (4), `passRuleWords` (5), `hasPassed` (3), `gapText` (3), `resultTone` (3), `scoreOutOf` (2), `unlockRule` (5), `levelById` (6), `mockSectionById` (2), `EXAM_BLUEPRINTS` (2) and `LEVELS` (25 across all screens) is md5-identical. No unit has zero uses, and no `renderVals` key is missing from or unused by its markup.
- Rendered all 8 pass-rule screens (TestMe, TestMeMockIntro, TestMeMockResults, TestMeResults, TestMeWritingFeedback, Profile, ProfilePreview, ProfileLevels) in Node with a stub `DCLogic` at HSK 1, 3, 5, 6 and 7–9, each one point below the line (119 / 200, 179 / 300) and exactly on it (120 / 200, 180 / 300), with `LAST_MOCK` (2 sections at HSK 1, 5 at HSK 7–9), `HIGHEST_UNLOCKED`, `profile.hskLevel`, `QUIZ_LEVEL` and the ProfilePreview / ProfileLevels level set to the same level. TestMe and TestMeMockIntro were also rendered with the next level up selected (the locked button and every picker row). Results are in S39 and the new findings.
- Compared `EXAM_PASS` with the pass fields of `EXAM_BLUEPRINTS`, and `TRANSFER_MIN_BY_LEVEL` with `EXAM_BLUEPRINTS[n].transferMin`, level by level: all agree.
- Rendered every locked level's hint in the 9 level pickers at the default fixture (`HIGHEST_UNLOCKED = 3`), results in S41.
- Re-checked every open finding by `grep` and by reading the lines it cites. 165563f and ddbdc8d add no timer or listener.

Round 4 and 5 method, for the record: extraction of every copy of `levelById`, `findLevel`, `remainingSeconds`, `timerStyle`, `sectionById`, `scoreTone`, `passMark` + `passSummary`, `fmtRate` and `LAST_MOCK`; all `srsSchedule` copies agree on every row of `docs/srs.md`; the three search copies agree on 15 queries; TestMe, TestMeMockResults, Profile and ProfilePreview rendered at HSK 1, 3, 5 and 7–9.

Severity levels:
- **High** means the bug or pattern would break the real app or its data if it were carried over.
- **Medium** means duplicated logic or a correctness smell that will cause drift.
- **Low** means cleanup.

Finding IDs: **D** = data and build, **R** = rules from `docs/`, **S** = shared logic, **H** = hardcoded data, **L** = leftovers, **C** = correctness smells, **N** = naming.

## Round 6 summary

| | Fixed | Partly fixed | Still open | Total |
|---|---|---|---|---|
| Findings from rounds 1–2 | 52 | 20 | 12 | 84 |
| Findings from round 3 | 6 | 2 | 5 | 13 |
| Findings from round 4 | 4 | 2 | 0 | 6 |
| Findings from round 5 | 4 | 0 | 0 | 4 |
| New in round 6 | | | 3 (1 Medium, 2 Low) | 3 |
| **All findings** | **66** | **24** | **20** | **110** |

Round 5 stood at 61 fixed, 22 partly fixed and 24 open of 107. This round closed 5 (S39, S33, L14, C25, S40), moved S38 and L13 to "partly fixed", and added 3. No finding is High, and only one Medium is new (S41).

Coordinator fixes after round 5, checked against the code:

| Item | Verdict | Evidence |
|---|---|---|
| S39: one pass-rule block in 8 screens | **Fixed** | Every unit md5-identical in every copy; each screen carries only what it calls (ProfileLevels: `EXAM_PASS` + `unlockRule`; ProfilePreview: `EXAM_PASS`, `TONE_PASS`, `TONE_NEUTRAL`, `passRuleWords`, `unlockRule`). Rendered at HSK 1, 3, 5, 6 and 7–9, below and on the line: the same words and colours on every screen (table in S39). `passSummary`, `ruleWord`, `unlockHint`, `unlockPhrase`, `passColor`'s typed hex and Profile's inline `passed` / `ptsLeft` are gone (`grep`). One leftover: the docs and five comments still name `passMark`, which 165563f deleted (R12). |
| `value` in `passRuleWords` | **Fixed** | TestMe at HSK 5 reads "App benchmark · 180 / 300 (no official pass)" (one "benchmark"); TestMeMockResults "HSK 5 app benchmark: 180 / 300 (no official pass)." |
| S33 + S38: grade `LAST_MOCK` by its level | **S33 fixed, S38 partly fixed** | Profile's `LAST_MOCK` is md5-identical to Test Me's (`Profile.dc.html:246`), labelled "Last HSK N mock" from `LAST_MOCK.level` and graded by `EXAM_PASS[mockLv.level]` (`:373-374`); TestMeMockResults uses `EXAM_PASS[LAST_MOCK.level]` (`:230`); the three one-line `EXAM_BLUEPRINT`s are gone. What is left is in S38. |
| TestMeMockResults without Writing, and at HSK 7–9 | **Fixed (behaviour)** | HSK 1 renders 2 section tiles, no Writing card, no Writing rows; HSK 7–9 shows "55 / 100 mean · Band est." with 5 neutral tiles. It added a second section lookup and a second copy of the HSK 7–9 headline rule (S42). |
| Profile's next-level card follows `highestUnlocked` | **Fixed** | `Profile.dc.html:372` `findLevel(highest.level + 1)`; the CTA reads "Take {{unlockMockLabel}} mock" from `highest`. |
| `lockHintFor(level)` shared by locked button and picker rows | **Fixed within Test Me** | TestMe and TestMeMockIntro give the same text to the button and the row at every level (HSK 1–6 rendered). The closure is a copy inside `renderVals` in two screens (`TestMe:493`, `TestMeMockIntro:324`), outside the checked block, and its "Unlocks after HSK N" disagrees with ProfileLevels and the other five pickers (S41). |
| TestMeMockTransition: transfer minutes and labels from `MOCK_LEVEL` | **Partly fixed** | Values right at every level (3, 3, 5, 5, 5, 5, 0 = the blueprint). The table is a slice of `EXAM_BLUEPRINTS[n].transferMin` under another name, which is acceptable as a slice; the pinyin chip types its own `MOCK_LEVEL <= 2` rule beside the blueprint's `pinyinRule` (S38). |
| Sample items state their exam part once (`ITEM_LEVEL_LABEL`, `EXAM_PART`) | **Accepted for the prototype, with one exception** | Right for TestMeListen and WritingSentence: the item is written for one exam part, its level is content, and a `LEVELS` copy would add 23 lines to print one string. TestMeMockListenText still states it twice (markup `:31` "HSK 4 · 听力 第二部分" and `:112`), and in the app an item carries an integer `level` with the label from `levels.byId` (rule 11). See L13. |
| Extra `LEVELS` copies (TestMeResults, TestMeMockTransition) | **Acceptable** | 25 copies, all md5-identical. Both screens need a label for a level that is session data (`QUIZ_LEVEL`, `MOCK_LEVEL`), which is the line the coordinator drew between session levels (looked up) and item levels (stated). |
| S40: `isRecogOnly` | **Fixed** | One definition (`WritingChoose.dc.html:328`), used by the prune (`:391`), the pool (`:405`) and the tile (`:492`). |
| L13 + C24: labels; `lockedLevel: null` | **Partly fixed** | TestMeResults takes its chip and label from `levelById(QUIZ_LEVEL)`; WritingSentence's chip and "Natural HSK 3 sentence" are templated; Listening and Vocabulary use `null` and test `=== null` before `levelById` (`Listening:256`, `Vocabulary:556`). Left: C24's `String.replace` and L13's ListenText. |
| L14 + C25 | **Fixed** | No unit with zero uses in any changed screen; `unlockRule` takes the config as an argument (an unknown level now throws on `bp.passScore`), and TestMe's `highestBp &&` is gone. |

What is new:
- **S41 (Medium):** a locked level's hint is worded seven ways across nine pickers. At the default fixture the HSK 5 row reads "Unlocks after HSK 4" (TestMe, TestMeMockIntro), "Unlock HSK 4 first · or placement test" (ProfileLevels) and "Pass the HSK 3 mock to unlock" (Listening, Vocabulary, Writing, WritingChoose, TalkToMe), and the last one is wrong: passing HSK 3 unlocks only HSK 4. Two docs back two of the wordings.
- **R12 (Low):** `passMark` is gone from the code, but `docs/test-me.md` §7, `docs/account.md` and `docs/code-standards.md` still specify it and its "180 / 300 benchmark (no official pass)" string, five comments refer to it, and six `EXAM_PASS` comments cite `docs/test-me.md` §5 for a rule that is in §7.
- **S42 (Low):** TestMeMockResults looks a section up two ways (`findMockSection`, `mockSectionById`), and the HSK 7–9 headline (mean section score) is written in Profile and TestMeMockResults separately, with a third score-out-of wording next to `scoreOutOf`.

Round 5 summary, for the record: 61 fixed, 22 partly fixed, 24 open of 107. New in round 5: S39 (Medium, the pass-rule words disagreed between screens), L14, C25 and S40 (Low).

Round 4 summary, for the record: 56 fixed, 22 partly fixed, 25 open of 103. New in round 4: C22 (High, ProfileLevels crash), R11 (Medium, docs disagreed on the HSK 5–6 verdict), and four Low (C23, S37, S38, C24).


### Coordinator fixes after round 6 (audited in round 7, at the end of this file)

- **S41:** one `lockHint(level, highest, levels)` in the shared block, used by all nine level pickers (TestMe, TestMeMockIntro, Listening, Vocabulary, Writing, WritingChoose, TalkToMe, ProfileLevels; rows, buttons, notices, aria labels and toasts). The next locked level gets `unlockRule`, levels further up say "Unlocks after HSK N"; ProfileLevels adds " · or placement test". `EXAM_PASS` is now a shared unit (13 identical copies) and the block is inserted at the top of each script. Writing and WritingChoose store the locked level, not a sentence; dead `highestLabel` and `prevLevel` removed. Rendered: every picker gives the same text at HSK 4 and HSK 6.
- **R12:** `docs/test-me.md` and `docs/account.md` use the label-plus-value wording and `lockHint`; no `passMark` mention left in screens or section docs; `EXAM_PASS` comments cite §7.
- **S42:** `mockSectionById` is built on `findMockSection`; one `headlineScore(bp, sections)` unit used by Profile and TestMeMockResults.
- **S38:** the photo-sentence task is `level: 3` (its own level, not the attempt's); TestMeMockTransition reads transfer minutes and the pinyin chip from one `PAPER_RULES` table.
- **L13, C24:** TestMeMockListenText's header binds `ITEM_LEVEL_LABEL`; WritingSentence stores the grammar list and adds the prefix by case instead of `String.replace` on fixture text.

---

## 1. Data and the build script

### D1 · High · The same word appears in several level files, with a `level` that disagrees with the file
**Status: Fixed (r2).** 10,940 unique `(word, pinyin)` entries; homographs stay separate.

### D2 · High · `parse_level` drops every parenthesised level after the first
**Status: Fixed (r2).** `build_hsk.py:46-53` collects every group.

### D3 · High · One level has five spellings and two types
**Status: Fixed (r2).** `level` is an int 1–7 in the data and in every screen.

### D4 · Medium · The build crashes on Windows
**Status: Fixed (r2).**

### D5 · Medium · Writing has no character list per level
**Status: Fixed (r2).** `data/hsk/2025/characters.json`.

### D6 · Medium · Stroke data and its licence are stored twice
**Status: Still open (unchanged in r4).** `data/strokes/strokes.tar.gz` is still tracked next to the extracted files, and `data/ARPHICPL.TXT` and `data/strokes/ARPHICPL.TXT` are both still present. `data/README.md` and `data/strokes/README.md` still both describe the folder.
**Fix:** unchanged. Keep the extracted files; delete the tarball, the root licence copy and the root README.

### D7 · Low · Counts are maintained by hand next to the script that computes them
**Status: Fixed in the data (r2).** The screens' rounded counts are tracked under H3.

### D8 · Low · The 2021 build produces data nothing uses
**Status: Fixed (`27344e8`).** `read_2021()`, the 2021 gap-filling loop, `data/hsk/2021/` and `data/hsk/raw/2021/` are gone; the build writes only `2025/`, and its output is unchanged. One leftover is tracked as L11.

### D9 · Low · Robustness of `build_hsk.py`
**Status: Partly fixed (unchanged since r2; r4: `open()` still at `:68`, `:130`, `:152`, and `scripts/` holds only `build_hsk.py`).**
- **Fixed:** errors carry the file and row; a missing handwritten character raises.
- **Still open:**
  - `open()` without `with` at `:68`, `:130` and `:152` (one fewer than r2 because `read_2021` is gone).
  - No schema validation (the README documents words without meanings); the exit status is not tied to validation.
  - `scripts/tests/` does not exist.

### Structure verdict for `build_hsk.py`
Small, idempotent and now single-version. What remains is D6, D9, L11 and the tests listed in `docs/code-standards.md` §3.

---

## 2. Rules from `docs/` implemented (or not) in the screens

### R1 · High · There is no SRS logic; intervals are hardcoded strings in 7 screens
**Status: Fixed (r2).** The remaining duplication is S25 and C17.

### R2 · High · The Writing rating rule exists in two versions, and neither matches `docs/srs.md`
**Status: Fixed (r2).** `writingRating` (`WritingRecall.dc.html:105`, `WritingSummary.dc.html:145`) is identical in behaviour. The "needed help" predicate is inline in `WritingTrace` and a function in `WritingSummary:142`; acceptable until `srs.writingRating` exists.

### R3 · High · ProfileLevels contradicts the product owner's decision 1
**Status: Fixed (r2).**

### R4 · Medium · Level pickers offer levels the learner may not practise
**Status: Fixed (r2).** The picker UI is still five interactions (S2).

### R5 · Medium · Item status is derived three different ways
**Status: Partly fixed (unchanged in r4).**
- **Fixed this round:** `WritingReview.dc.html:150-154` derives "mastered" from `srsStatus(state)` (`intervalDays ≥ 21`), which closes R9.
- **Still open:**
  - `srsStatus` returns only `new | learning | mastered`, while WritingChoose (`STATUS_DOTS`, `:239`) and Vocabulary (`STATUS_META`) use `new | learning | due | mistake | mastered`. That is two enums for one concept.
  - WritingChoose's 61 characters (`ALL_CHARS`, `:261-323`) and Vocabulary's word catalogue (51 entries across levels) still carry a typed `status`.
- **Fix:** `srs.status(state, now)` with the five-value enum; fixtures carry SRS state, never a status.

### R6 · Medium · Two different slow playback speeds
**Status: Fixed (r2).**

### R7 · Low · Mock pass marks are hardcoded in copy
**Status: Fixed (r4).** No screen types a pass mark in its copy, and the pass config now has one field set in all 8 copies (S34). What is left of the pass rule is S37 and R11.

### R8 · Medium · (new, r2) `vocabulary.md` contradicts `srs.md` on "Already know", and `srs.md` misses Listening
**Status: Fixed (r4).** `docs/srs.md` now defines *learned* (`reps ≥ 1` before the rating), lists Listening and Vocabulary Learn under "How each section picks the rating" (including "Add to review" as an unrated new item first shown tomorrow), and has a worked-example row for a lapsed item. All 7 scheduler copies reproduce that row. History of the finding:
- **Fixed:**
  - `docs/vocabulary.md:115` now says "Already know" enters via `srs.schedule(new, 'easy')` with `ease = 2.65`, and `VocabularyLearn.dc.html:293-297` does exactly that (verified: 4 days, ease 2.65).
  - `docs/listening.md:116` now links to `docs/srs.md` instead of restating the formulas.
- **Still open in `docs/srs.md`:**
  - "How each section picks the rating" still lists Vocabulary, Writing, Test Me and Talk To Me, but not Listening (whose rule is in `docs/listening.md` §4.4).
  - The "Add to review" entry state (`reps = 0`, `intervalDays = 1`, no rating; `docs/vocabulary.md:114`) is still not a transition in `docs/srs.md`.
  - "Lapses += 1 (if it had been learned)" does not define *learned*, and the code now implements two readings (C17).
- **Fix:** edit `docs/srs.md` in place: add Listening to the list, add an "enter without rating" row, define *learned*, and add a worked-example row for a lapsed item rated Again.

### R9 · Low · (new, r2) WritingReview labels items "Mastered" that the rule says are not
**Status: Fixed.** The label comes from `srsStatus(nextState)` (`WritingReview.dc.html:191-192`).

### R10 · Low · (new, r2) WritingSummary describes a rule that does not exist
**Status: Fixed.** The note now reads "Good — clean recall, Trace needed help · returns …" (`WritingSummary.dc.html:202`).

### R11 · Medium · (new, r4) `docs/account.md` keeps the old pass wording, and the docs disagree on the HSK 5–6 verdict
**Status: Fixed (verified r5).** `docs/account.md:25,118` and `docs/test-me.md:297` agree, and `grep "est\."` finds no old pass string in `docs/account.md`. The words around the rule are tracked in S39. Decision: HSK 5–6 have no official pass, and the app uses 180 / 300 as its own unlock rule. `docs/test-me.md` and `docs/account.md` now say the same. Unlock sentences use a short form with no nested brackets ("Score 180 / 300 on the HSK 5 mock (app benchmark) to unlock HSK 6") in Profile, ProfileLevels and TestMe. `docs/account.md` uses the three shared pass strings.
- **Wording:** the screens now print "180 / 300", "180 / 300 benchmark (no official pass)" and "Band only", which is what `docs/test-me.md:296-298` says. `docs/account.md` still specifies the old strings: "Pass the HSK N mock (180 / 300 est.) to unlock" (`:25`, `:118`, which also gives "120 / 200 est." and "180 / 300 benchmark") and "Pass 180 / 300 est." (`:26`). Rule 7 asks for docs edited in place, and the checklist asks that the doc and the code agree.
- **Verdict at HSK 5–6:** `docs/test-me.md:297` says the benchmark is "never a hard pass/fail verdict". `docs/account.md:162-163` says the app uses it to unlock HSK 6 and 7–9. The code follows `account.md`: `TestMeMockResults:230-236` and `Profile:351,381` compute `passed` and print "N pts to pass" or "HSK 6 unlocked" for any level that has a `passScore`, official or not.
- **Nested wording:** `passMark` is spliced into parentheses, so HSK 5–6 reads "Pass the HSK 5 mock (180 / 300 benchmark (no official pass)) to unlock" (`ProfileLevels:211`, `:249`) and "(≥ 180 / 300 benchmark (no official pass))" (`TestMe:475`).
- **Fix:** the owner decides whether the HSK 5–6 benchmark unlocks the next level; then edit the losing sentence in place in one of the two docs, update `docs/account.md:25-26,118` to the three chosen strings, and give the unlock sentences a short form (for example "Score 180 / 300 on the HSK 5 mock to unlock HSK 6").

### R12 · Low · (new, r6) The docs and five comments still specify `passMark`, which the code no longer has
**Status: Fixed (r7; residue in the sync tool, L17).** Round-6 text, for the record: 165563f deleted `passMark` and gave `passRuleWords` a `value` that is shown next to `label`, so HSK 5–6 read "App benchmark · 180 / 300 (no official pass)". No screen prints the standalone "180 / 300 benchmark (no official pass)" any more (`grep` finds it in no screen). The docs were not updated to match, although the commit message says the specs "quote the current wording" (breaker r5 m1):
- `docs/test-me.md:294` says the pass display is "formatted via shared `passMark(bp)`", and `:297` gives the HSK 5–6 display as "`180 / 300 benchmark (no official pass)`".
- `docs/account.md:118` says "The pass line itself is printed with the shared wording: `180 / 300`, `180 / 300 benchmark (no official pass)`, or `Band only`".
- `docs/code-standards.md` §1 `format` listed `passMark(exam)` with that wording (updated this round, see below).
- The comment above `passRuleWords` in all five copies ends "passMark is the same rule standing alone" (`TestMe:417`, `TestMeMockResults:201`, `TestMeResults:160`, `Profile:267`, `ProfilePreview:116`), pointing at a function that no longer exists.
- The comment above every `EXAM_PASS` (6 copies: `Profile:235`, `ProfileLevels:106`, `ProfilePreview:103`, `TestMeMockResults:137`, `TestMeResults:109`, `TestMeWritingFeedback:94`) cites "docs/test-me.md §5"; §5 is the data model, and the pass rule is §7 (`docs/test-me.md:283-298`).
- **Why it matters:** rule 7 and the checklist ask that the doc and the code agree, and the next reader of `docs/test-me.md` §7 would reintroduce `passMark` and its second "benchmark".
- **Fix:** edit `docs/test-me.md:294,297` and `docs/account.md:118` in place to the label + value form ("Pass mark · 180 / 300", "App benchmark · 180 / 300 (no official pass)", "Result · Band only") and the shared `passRuleWords`; drop the `passMark` clause from the five comments and change "§5" to "§7" in the six `EXAM_PASS` comments (they must stay byte-identical, so change all six together). `docs/code-standards.md` §1 `format` now describes `passRule(exam)` with `label`, `value` and `short` instead of `passMark`, because the coordinator's decision removed the standalone wording and the standard should not require a function the code was right to drop.

---

## 3. Duplicated logic that must become one shared module

The prototype cannot import, so a copy per screen is expected. The table at the end of this report says which copies are acceptable until the app exists. Each row's status says whether the copies are now **identical** (safe to extract later) or **diverging** (a bug waiting to happen).

| ID | Concept | Status (round 3) | Current copies | Target |
|---|---|---|---|---|
| S1 | Level list, labels, counts | **Partly fixed (prototype-complete).** `LEVELS` is md5-identical in 25 files (r6 added TestMeResults and TestMeMockTransition, which need a label for a session level), and `levelById` throws in all 25 (C7 fixed). The copies remain because the prototype cannot import. | 25 `LEVELS` + 25 lookups + 4 `findLevel` | `levels` |
| S2 | Level picker UI | **Still open** (expected). 5 interactions in 9 files. | 9 | `LevelPicker` |
| S3 | Default level and highest unlocked | **Still open (unchanged in r6).** `3` is typed as `DEFAULT_LEVEL`, `HIGHEST_UNLOCKED`, `CURRENT_LEVEL`, `activeLevel`, `defaultLevel`, `highestUnlocked`, `hskLevel` or `state.level: 3` in 19 files (for example `Writing:165,177`, `WritingChoose:238,369`, `TalkToMe:208,341`, `TestMe:227-228`, `Profile:313-314`, `VocabularyLearn:201`), plus two session fixtures added in r5 (`QUIZ_LEVEL`, `TestMeResults:108`; `MOCK_LEVEL`, `TestMeMockTransition:133`), which are acceptable as fixtures. `TalkToMe:341` also types `LEVEL_META[3]` next to `level: 3`. The lock hints that read `HIGHEST_UNLOCKED` are S41. | 19 + 2 fixtures | `useProfile()` |
| S4 | SRS intervals and formatting | **Fixed** → remaining work in S25 and C17. | | `srs` |
| S5 | Search and pinyin normalisation | **Fixed in the prototype (r4).** The 3 copies agree on all 15 test queries (C13, C18 fixed). Two textual shapes remain: `searchKey` + a `u` fallback on the key (`WritingChoose.dc.html:245-254`, `Vocabulary.dc.html:494-512`) and `pinyinForms` (`ProfilePreview.dc.html:157-173`). | 3 | `pinyin` |
| S6 | Audio "playing" state | **Partly fixed → C4.** | | `audio` + `useAudio()` |
| S7 | Slow rate | **Fixed (r2).** | | `audio.SLOW_RATE` |
| S8 | Progress header | **Still open** (expected). | 9 | `ProgressHeader` |
| S9 | Toast | **Partly fixed (unchanged).** Durations still 4000 ms (`TalkToMe:354`, `TalkToMeMicDenied:184`), 5000 ms (`ProfileLevels:152-155`), 6000 ms (`VocabularyLearn:336-339`, `VocabularyReview:457-460`). | 5 | `useToast()` |
| S10 | Neural orb | **Partly fixed (unchanged).** `mountNeuralOrb` is still byte-identical in 7 files; C15 aligned the last lifecycle. | 7 | `NeuralOrb` |
| S11 | Hanzi Writer setup | **Partly fixed.** `TestMeMockWriteChar` no longer uses Hanzi Writer (it is now a free-drawing canvas plus IME candidates), so 2 copies remain: `WritingTrace.dc.html:94-145`, `WritingRecall.dc.html:141-194`. Both still poll for the library. | 2 | `useHanziWriter` |
| S12 | Embedded stroke JSON | **Partly fixed.** The 重 copy left with Hanzi Writer; 选 remains in `WritingTrace:85` and `WritingRecall:100`. | 2 | `strokes.load(char)` |
| S13 | Audio-button styles | **Still open** (expected). | 12 | `AudioButton` |
| S14 | Rating colours | **Fixed in the prototype.** The four `RATING_TONES` maps (`WritingSummary`, `WritingReview`, `VocabularySummary`, `VocabularyReview:243`) have identical colours; two add `label` and one adds `border`. `VocabularyReview` renders one rating bar from a list (`:195`, `:521-532`) instead of two copies. | 4, identical colours | `theme.ratingTone` + `RatingBar` |
| S15 | Status colours | **Partly fixed (unchanged).** Two maps. | 2 | `theme.statusTone` |
| S16 | Display-name rule | **Fixed (r2).** Identical in 2 files. | 2 | `profile` |
| S17 | Privacy text | **Partly fixed (unchanged).** `transcriptRetentionDays = 7` in `SignIn:149` and `Profile:259`. | 2 | `config` + `PrivacyNote` |
| S18–S22 | Mi-grid, section background, segmented tabs, search field, empty state | **Still open** (expected for UI copies). | | `ui/` components |
| S23 | Number, plural and duration formatting | **Still open (unchanged).** Thousands separator: `fmtCount` (2 textual variants: `Listening:213`, `TestMe`, `TestMeMockIntro` versus `TalkToMe:257`), `fmtNum` (`Vocabulary:475`), `toLocaleString('en-US')` (4 Profile/Onboarding screens). `plural`: 11 copies, 3 signatures (`(n, word)` ×4, `(n, singular)` ×2, `(n, one, many)` ×5). `m:ss`: `fmtDuration` ×15 (2 textual variants) and `fmtTime` ×3, all the same behaviour. | 4 + 11 + 18 | `format` |
| S24 | Transcript line | **Still open** (expected). | 3 | `TranscriptLine` |

### S25 · Medium · (new, r2) The SRS scheduler exists in 7 copies, and due dates are worded 6 ways
**Status: Partly fixed.**
- **Fixed:**
  - Both lookup tables are gone: `ListeningReview.dc.html:214` and `VocabularyLearn.dc.html:273` now run the formula.
  - All 7 copies return the full next state and pass every worked example and the cap.
  - One wording: `formatDue(days)` → `'tomorrow' | 'in N days'`, identical (md5) in all 7 copies, capitalised by `capFirst` or `capitalize` at sentence start. "Back tomorrow", "(1 day)" and `'1 day'` are gone.
  - `VocabularyReview.rate(rating, days)` (`:413`) takes a number.
- **Fixed in r4:** all 7 copies agree on `lapses` (C17), and on every row of `docs/srs.md`.
- **Still open:**
  - 7 copies in 2 textual families (Writing: top-level functions with `clampEase` rounding before clamping; Vocabulary and Listening: clamp before rounding; same results on every test case).
  - Two casing helpers with the same body under two names (`capFirst` ×3 in Vocabulary, `capitalize` ×2 in Writing).
- **Fix:** unchanged: `srs.schedule`, `srs.formatDue`, one `format.capitalize`.

### S26 · Medium · (new, r2) The mock blueprint and pass marks live in 7 places in 3 shapes
**Status: Partly fixed (r6: one shape for every pass slice).**
- **Fixed:**
  - `EXAM_BLUEPRINTS` (`TestMe.dc.html:242-364`) holds `sections` and `miniSections` with items and minutes per section, and the totals are summed (`sumItems`, `sumMinutes`, `:372-377`). HSK 3 gives 70 items and 78 min (23 + 30 + 20 + 5 transfer) by arithmetic, not by typing.
  - `TestMeMockIntro.dc.html:148` holds a byte-identical copy (`diff` run).
  - Each Mock screen's `EXAM_SECTIONS` slice matches the blueprint for its level (HSK 1: ListenPic, ReplyMatch; HSK 2: PicMatch; HSK 3: WordBank, WriteChar, WriteSentence; HSK 4: ListenText, Reading, Essay; HSK 5: Order).
  - Every pass-mark label is formatted from data.
- **Fixed in r4:** the pass rule has one shape in every copy (S34), and each Mock screen looks its section up by id (`sectionById`, 10 identical copies, throws on an unknown id).
- **Fixed in r6:** the three one-line `EXAM_BLUEPRINT`s and the three `this.examPass` maps are one top-level `EXAM_PASS` (6 copies, md5-identical, keyed by level), and it agrees with the pass fields of `EXAM_BLUEPRINTS` at every level.
- **Still open:** the blueprint is still copied (2 full copies, 10 section slices, 6 `EXAM_PASS` slices, 1 `TRANSFER_MIN_BY_LEVEL` slice), and two of its rules are typed again beside it (S38, S28). Every slice agrees with the blueprint today.
- **Fix:** unchanged: one exam-format data file, read by `levels.exam(id)`.

### S27 · Medium · (new, r2) Exam countdowns decrement state every second from hand-typed values
**Status: Fixed (r4).**
- **Fixed:**
  - No timer decrements state. Mock screens keep a deadline and derive `remainingSec(now)`; Speaking screens keep `state.deadline` and derive `remainingSeconds(deadline, now)`.
  - `timerStyle(secLeft)` (identical in 10 Mock screens) turns amber at ≤ 300 s and red at ≤ 60 s, and at 0 the screen shows "Time’s up — section submitted" and ignores input. This matches `docs/test-me.md`.
  - Cleanup is correct everywhere.
- **r4: Fixed.** The remaining work (one shape, offsets as fixtures) was done under S32.

### S28 · Medium · (new, r2) The exam audio state machine is written twice, with a third variant
**Status: Partly fixed (unchanged in r6; `LISTEN_PLAYS` is still typed in `TestMeMockListenPic:146` and `TestMeMockListenText:113`, and `TestMeMockListenText` now prints its play rule from it, `:264`).**
- **Fixed:**
  - The ×2 / ×1 rule moved from the clip to the level: `examListenPlays(level)` (`ListeningPlayer:256`, `ListeningQuiz`, identical).
  - The Mock screens' typed tick lengths (`> 26`, `> 36`) are gone; the item timeline is computed from `CLIP_SEC`, `GAP_SEC` and `ANSWER_SEC`.
- **Still open:**
  - The "plays per level" rule now has three forms: the blueprint field `listenPlays` (TestMe, TestMeMockIntro), the predicate `level <= 3 ? 2 : 1` (Listening), and a typed constant (`LISTEN_PLAYS = 2` in `TestMeMockListenPic:146`, `= 1` in `TestMeMockListenText:112`). They agree today.
  - The Player and Quiz timers (`ListeningPlayer:362-399`, `ListeningQuiz:296-333`) are the same machine with three small differences: on clip end the Player keeps `sec` and sets a `note`, while the Quiz resets `sec` to 0.
  - The Mock item timeline is computed twice inside each screen (C19).
- **Fix:** `levels.exam(id).listenPlays` and one `useExamPlayback(clip, rule)` that yields the current phase.

### S29 · Low · (new, r2) `SLOW_RATE` is a constant, but the copy hand-types "0.75×" next to it
**Status: Fixed.** No screen types "0.75×": labels come from `fmtRate`/`formatRate(SLOW_RATE)` or `SLOW_RATE.toFixed(2) + '×'`. All slow-clip durations are `Math.round(BASE / SLOW_RATE)` (Writing, Vocabulary, Talk To Me), and Talk To Me's 2200 ms is gone. The two label formatters are tracked in S35.

### S30 · Low · (new, r2) Review-routing buttons are worded two ways
**Status: Fixed.** One wording in all 6 `ROUTE_LABELS` maps ("Saved to Vocabulary ✓", "Added to Writing ✓", "Added to Retest ✓"). The maps are still per screen (acceptable).

### S31 · Low · (new, r2) Writing's handwriting counts and look-alike lists are typed twice
**Status: Partly fixed (unchanged in r4).**
- **Fixed:** look-alikes and components are keyed once (`SHARED_LOOKALIKES_1_2`, `SHARED_COMPONENTS_1_2`, `WritingChoose:349-356`).
- **Still open:** the counts are typed in `Writing.dc.html:157-163` (`countLabel`), in `WritingChoose.dc.html:234-237` (`HANDWRITE_LABELS`), and again inside `poolLabel` and `componentHint` strings in the same Writing rows (`'400 handwriting chars (150 new at HSK 4)'`, `'Browse 550 handwriting characters'`). They match `characters.json` today.
- **Fix:** unchanged: `levels.handwriteCount(id)`, and the strings are templates.

### S32 · Medium · (new, r3) The countdown fix produced four shapes, and each Mock screen restarts its section clock
**Status: Fixed (r4), as far as a prototype can.**
- **One shape:** all 14 timed screens (10 Mock section screens, `TestMeMockTransition`, and the 3 HSK Speaking screens) keep `deadline` and `now` in state, derive the remaining time with one `remainingSeconds(deadline, now)` (identical in all 14), tick every 1000 ms, stop the interval at 0, and clear it on unmount. The instance-field deadline, the 250 ms tick, `stoppedSec`, `stoppedSpeakSec` and the `skipped` flag are gone. The Transition screen's "Skip wait" sets `deadline = now`.
- **Offsets as fixtures:** each Mock screen starts from `SECTION_STARTED_SEC_AGO` (a named "demo fixture") instead of arithmetic with a typed number, and the section length comes from `sectionById(id).min`. The two screens of HSK 3 Writing agree with each other (WriteChar 96 s, WriteSentence 435 s).
- **What remains is app work, not prototype work:** each screen still creates its own deadline because there is no exam session to hold it. `docs/code-standards.md` §1 `countdown` already says the session owns it.
- **Warning colours:** two helpers by design. Mock screens use `timerStyle(secLeft)` (5:00 and 1:00, per `docs/test-me.md`); Speaking screens use `timerColor(secLeft, warn, red)` with per-item thresholds (5 s / 3 s for 10–15 s items, 30 s / 10 s for prep and answers, per `docs/talk-to-me.md:48`). The thresholds match the docs. The two reds differ (`#B5333A` in Test Me, `#C43440` in Talk To Me), and `TalkToMeSpeakingQuestions:288` restates the red threshold as `prepUrgent`. `SectionTimer` should take the thresholds as props and own one palette.

Round 3 text, for the record:
- **Four shapes of one countdown:**
  1. 10 Mock screens: `this.deadline` instance field, `state.now`, a `remainingSec(now)` method and `timerStyle`, ticking at 1000 ms. Identical (md5).
  2. `TestMeMockTransition.dc.html:136-138`: the same, but `skipped` is folded into `remainingSec`.
  3. `TalkToMeSpeaking.dc.html:106` and `TalkToMeSpeakingPicture.dc.html:239`: `state.deadline`, a top-level `remainingSeconds(deadline, now)` and a 250 ms tick, plus a `stoppedSec` copy of the last value.
  4. `TalkToMeSpeakingQuestions.dc.html:99-173`: the same helper, chained prep → speak, with `pausedPrepSec` and `stoppedSpeakSec`.

  Shapes 1–2 keep the deadline in an instance field and shapes 3–4 keep it in state. The Speaking screens have no warning thresholds, although the HSK Speaking test is timed too.
- **Per-screen deadlines:** every Mock screen creates its deadline at mount from `EXAM_SECTIONS[i].min * 60 - <typed offset>`. The offsets are 500, 2, 525, 48, 760, 85, 440, 96 and 435 (Essay, ListenPic, Order, PicMatch, Reading, ReplyMatch, WordBank, WriteChar, WriteSentence), and `TestMeMockListenText:116` and `TestMeMockTransition:118` type 452 and 252 directly. A Reading section spans PicMatch, ReplyMatch, WordBank, Reading and Order, so in the app the clock must survive moving between screens. Here each screen restarts it.
- **Fix:** `useCountdown(deadline)` with one shape. The section deadline belongs to the exam session (set once when the section starts, read by every screen in it), and `SectionTimer` owns the thresholds and `onExpire`. Demo offsets become fixture data ("section started N s ago"), not arithmetic in the screen. `docs/code-standards.md` §1 `countdown` was updated to say where the deadline lives.

### S33 · Low · (new, r3) The last mock attempt is a fixture copied in 4 places, in 3 shapes
**Status: Fixed (r6).** `LAST_MOCK` is md5-identical in all 4 copies (`TestMe:366`, `TestMeMockResults:147`, `TestMeWritingFeedback:105`, `Profile:246`). Profile labels the card from `LAST_MOCK.level` ("Last HSK 3 mock") and grades it with `EXAM_PASS[mockLv.level]` (`Profile.dc.html:373-374`); rendered with `hskLevel: 7`, the HSK 3 attempt still reads "168 / 300 · 12 pts to pass". TestMeMockResults grades by `EXAM_PASS[LAST_MOCK.level]` (`:230`). Round 5 text, for the record: Profile kept its own `lastMock` without `id` or `level` and graded it with `this.examPass[cur.level]`, so at `hskLevel: 7` the HSK 3 attempt showed as an HSK 7–9 band.
- **Fixed:** `LAST_MOCK = { level, sections: [{ id, name, score }] }` is byte-identical (md5) in `TestMe.dc.html:366`, `TestMeMockResults.dc.html:136` and `TestMeWritingFeedback.dc.html:97`. Sections are read by id (`mockSectionById('W')`, which throws on an unknown id), totals are summed, and every "48" in strings is templated from `WRITING_SCORE` (`TestMeWritingFeedback:132-151`). `PART_ACCURACY` links to sections by `sectionId`.
- **Still open:**
  - `Profile.dc.html:280-286` keeps a fourth copy as `lastMock.sections[{ name, score }]`, with no `id` and no `level`. Profile grades it against the learner's *current* level (`this.examPass[cur.level]`, `:356`, where `cur` is `pf.hskLevel`), so after a level switch the same attempt would be graded against another level's pass line.
  - `TestMeMockResults` and `TestMeWritingFeedback` grade `LAST_MOCK` against a separate one-line `EXAM_BLUEPRINT` that types `level: 3` again (S38).
- **Fix:** Profile uses the same fixture shape, and every screen reads the exam config from `LAST_MOCK.level`.

Round 3 text, for the record:
- `TestMe.dc.html:365` `LAST_MOCK.sections[{ id, score }]`.
- `Profile.dc.html:265-270` `lastMock.sections[{ name, score }]`.
- `TestMeMockResults.dc.html:136-146` `SECTION_SCORES[{ name, val }]`, plus `PART_ACCURACY` with `estScore: 48`, and `writingScore: SECTION_SCORES[2].val` (`:226`), which reads Writing by array position.
- `TestMeWritingFeedback.dc.html:99,101,110` types "SECTION 48 / 100" and "48/100" inside three strings.

All agree today (63 + 57 + 48 = 168 / 300), but a change to one score has to be made in six places.
**Fix:** one attempt shape (`test_results` row: `{ level, sections: [{ id, score }] }`) in a fixture; look sections up by `id`, and template every label.

### S34 · Low · (new, r3) The pass rule has two data shapes, two wordings and a typed 60
**Status: Fixed (r4).**
- **One shape:** `{ maxScore, passScore, official }` in all 3 `examPass` maps (`Profile:249-255`, `ProfileLevels:122-130`, `ProfilePreview:117-125`), both `EXAM_BLUEPRINTS` and all 3 one-line `EXAM_BLUEPRINT`s. `officialPass` is gone.
- **One wording:** `passMark(bp)` (`TestMe:410`, `TestMeMockResults:173`) and `passSummary(levelId)` (Profile ×3) print exactly "180 / 300", "180 / 300 benchmark (no official pass)" or "Band only" (checked by extraction). "est.", "(Est.)" and "Band estimate" are gone from the screens (but not from `docs/account.md`, R11).
- **No typed 60:** `scoreTone(pct, passPct)` is one body in 5 files, and every caller passes a ratio computed from the config. The pass verdict colour follows the exact score, not the rounded percentage (179 / 300 stays orange).
- **Composition minimum:** one name, `HSK4_ESSAY_MIN_CHARS = 80`, in `TestMe:229`, `TestMeMockEssay:95` and `TestMeWritingFeedback:96`; the blueprint note is templated from it (`TestMe:296`). Acceptable until the exam-format file exists.
- **Left over:** the pass ratio is derived in 5 places with three different behaviours when a level has no pass line (S37).

Round 3 text, for the record:
- **Shapes:**
  - `{ max, pass, official }` in `examPass` (`Profile.dc.html:249`, `ProfileLevels.dc.html:122`, and now a third copy in `ProfilePreview.dc.html:117`).
  - `{ maxScore, passScore, officialPass }` in `EXAM_BLUEPRINTS` (TestMe, TestMeMockIntro) and `EXAM_BLUEPRINT` (`TestMeMockResults:135`, `TestMeResults:99`, the latter without `officialPass`).
- **Wordings:** `passSummary` (`Profile:301`, `ProfileLevels:176`, `ProfilePreview:145`) prints "180 / 300 est." while `formatPassMeta` (`TestMe:409`) prints "180 / 300 (Est.)" and "No official pass (180 benchmark)" versus "180 / 300 benchmark".
- **Threshold:** `scoreTone` types `60` in 4 copies (`Profile:308`, `TestMe:380`, `TestMeMockResults:167`, `TestMeWritingFeedback:93`); only `TestMeResults:100-123` derives it (`PASS_PCT` from the blueprint). Every level's pass is 60 % today, so the colours agree.
- **HSK 4 composition minimum:** `MIN_CHARS = 80` (`TestMeMockEssay:94`), `minChars: 80` (`TestMeWritingFeedback:126`), and the `note: '≥80 chars'` string in both blueprints.
- **Fix:** the exam-format file uses one shape (`maxScore`, `passScore`, `official`, plus the writing minimums); `format.passMark(exam)` gives one wording; `theme.scoreTone` takes the pass ratio from the exam, not a literal.

### S35 · Low · (new, r3) The rate label is formatted two ways, and normal speed is written two ways
**Status: Fixed (verified r5).** Listening's six typed "1×" strings now use `fmtRate(1)`; `grep "'1×'" Listening*.dc.html` finds none. History:
- **Fixed:** one name and one body, `fmtRate(r) { return r + '×'; }`, in 12 screens. `formatRate` and the `toFixed(2)` variant are gone, Vocabulary no longer inlines it, and Talk To Me and `TestMeListen` format normal speed as `fmtRate(1)`. No screen prints "1.0×" or "0.80×".
- **Open in r4, fixed since:** Listening typed the normal-speed label as a literal `'1×'` in 6 strings (`ListeningPlayer.dc.html:345`, `:464`, `:504`, `:505`; `ListeningQuiz.dc.html:401`, `:402`), next to a `SLOW_LABEL` that is formatted. The output is the same today.
- **Fix:** `NORMAL_LABEL = fmtRate(1)` beside `SLOW_LABEL` in both screens; in the app, `format.rate(1)`.

Round 3 text, for the record:
- `rate + '×'` as `fmtRate` (`Listening`, `ListeningPlayer:262`, `ListeningQuiz`) and as `formatRate` (`TestMeListen`, `TestMeMockIntro`, `WritingRecall:130`, `WritingTrace:87`): same body, two names. Vocabulary inlines it (`VocabularyLearn:419`, `VocabularyReview:582`).
- `SLOW_RATE.toFixed(2) + '×'` in `TalkToMeLive:286`, `TalkToMeFeedback:211`, `TalkToMeSpeakingFeedback:222`.
- Both print "0.75×" today, but a rate of 0.8 would print "0.8×" in one section and "0.80×" in another.
- Normal speed is "1×" in Listening (`ListeningPlayer:504`, `ListeningQuiz:401`) and "1.0×" in `TestMeListen:262` and the Talk To Me feedback markup (`TalkToMeFeedback:73`, `TalkToMeSpeakingFeedback:82`).
- **Fix:** `format.rate(r)` (added to `docs/code-standards.md` §1) for both the slow and the normal label.

### S36 · Low · (new, r3) "Count the hanzi" is written four times, with a different range from the build
**Status: Still open (unchanged in r4).** `countHanzi` at `TestMeMockEssay:105`, `TestMeMockWriteSentence:196`, `TestMeWritingFeedback:119`, and inline in `WritingSentence.dc.html:186`, all with `\u4e00-\u9fff`.
- `countHanzi(s)` is identical in `TestMeMockEssay:96`, `TestMeMockWriteSentence:187` and `TestMeWritingFeedback:89`, and inlined in `WritingSentence.dc.html:173`.
- All four use `[一-鿿]`. `scripts/build_hsk.py:152` treats `"㐀" <= c <= "鿿"` as hanzi, which includes CJK Extension A. A learner's text with an Extension A character would count differently from the data.
- **Fix:** one `characters.countHanzi(text)` with the build's range (added to `docs/code-standards.md` §1), used for every length rule (HSK 3 sentence, HSK 4–6 compositions).

### S37 · Low · (new, r4) The pass ratio is derived in 5 places, with three behaviours for a level without a pass line
**Status: Fixed (verified r5).** All 5 copies use `passPctOf(maxScore, passScore)`, which returns `null` without a pass line; `scoreTone` returns a neutral tone for `null`; `verdictTone(passed)` replaces `scoreTone(passed ? 100 : 0, …)`. Rendered at HSK 7–9, every section bar is neutral on Profile, TestMe and TestMeMockResults. Side effect in r5: the tone block was pasted whole into every screen, so three screens defined helpers they never called (L14, fixed in r6).
- **Copies:** `Profile.dc.html:339`, `TestMe.dc.html:464`, `TestMeMockResults.dc.html:191`, `TestMeResults.dc.html:100`, `TestMeWritingFeedback.dc.html:95` all compute `round(passScore / maxScore × 100)` and pass it to `scoreTone`.
- **They differ when `passScore` is `null` (HSK 7–9):**
  - Profile falls back to `null`, and `pct >= null` is true, so every section bar is **green**.
  - TestMe falls back to `100`, so every score below 100 is **orange**.
  - The other three have no guard; `null / null` gives `NaN`, and `pct >= NaN` is false, so everything is **orange**.

  No fixture reaches HSK 7–9 today, which is why this is Low. `docs/test-me.md:298` says 7–9 shows bands with no pass/fail verdict, so neither colour is right.
- **The verdict colour is faked through the percentage rule:** `scoreTone(passed ? 100 : 0, passPct)` at `Profile:352`, `TestMe:466` and `TestMeMockResults:231`. It works, but the next reader has to work out why 100 and 0.
- **Fix:** `levels.exam(id).passRatio` (or `null`), `theme.scoreTone(pct, exam)` returning a neutral tone when there is no pass line, and `theme.verdictTone(passed)` for the verdict. `docs/code-standards.md` §1 `theme` was updated to say so.

### S38 · Low · (new, r4) Exam values are typed again next to the data that holds them
**Status: Fixed (r7) for the photo-sentence level and the Transition chip; the blueprint copies forked in r7 (S45).** Round-6 text, for the record:
- **Fixed:**
  - The three one-line `EXAM_BLUEPRINT = { level: 3, … }` are gone. TestMeMockResults grades by `EXAM_PASS[LAST_MOCK.level]` (`:230`), TestMeResults by `EXAM_PASS[QUIZ_LEVEL]` (`:124`), and TestMeWritingFeedback by `EXAM_PASS[t.level]` (`:217`). Setting `LAST_MOCK.level` alone now moves every verdict (rendered at HSK 1, 3, 5, 6 and 7–9).
  - `TRANSFER_MIN` is `TRANSFER_MIN_BY_LEVEL[MOCK_LEVEL]` (`TestMeMockTransition.dc.html:132-134`), and the table matches `EXAM_BLUEPRINTS[n].transferMin` at all 7 levels (3, 3, 5, 5, 5, 5, 0). It is a slice of the blueprint under another name, which is the prototype's usual way to share exam data; in the app it is `levels.exam(id).transferMin`.
  - The essay sample has `level: 4` as item data (`TestMeWritingFeedback.dc.html:156`), and its tab label, eyebrow and pass line all come from it.
- **Still open:**
  - `TestMeMockTransition.dc.html:181` types the pinyin rule as `MOCK_LEVEL <= 2 ? 'Pinyin shown at ' : 'No pinyin at '`, next to the blueprint's `pinyinRule` per level (`TestMe.dc.html:246-346`). It is the same pattern as `level <= 3 ? 2 : 1` for play counts (S28). The values agree with `docs/hsk-exam-format.md` §8.2 for the Reading section the chip announces.
  - The photo-sentence task takes its level from the attempt, `level: LAST_MOCK.level` (`TestMeWritingFeedback.dc.html:134`), while its content is the HSK 3 item Q66 (`itemTag`, `rubricHeading`). Rendered with the attempt at HSK 5, the tab reads "HSK 5 · Photo sentence" over "W2 Q66 RUBRIC"; at HSK 7–9, "HSK 7–9 · Photo sentence". The essay is item data (`level: 4`) and the sentence is session data, two rules for one `TASKS` map. Unreachable today (`LAST_MOCK.level` is 3).
- **Fix:** read the pinyin chip from the blueprint (a `readingPinyin` field, or the existing `pinyinRule`), and give the sentence task `level: 3` as item data like the essay; in the app the feedback screen gets each task's level from its `TestItem`.

Round 5 text, for the record:
`TRANSFER_MIN = 5` at `TestMeMockTransition.dc.html:117` (read at `:133` and `:163`); `EXAM_BLUEPRINT = { level: 3, … }` at `TestMeMockResults.dc.html:135`, `TestMeResults.dc.html:99` and `TestMeWritingFeedback.dc.html:94`; `levelById(4)` at `TestMeWritingFeedback.dc.html:163`. The round-5 harness had to overwrite `EXAM_BLUEPRINT` by hand to render TestMeMockResults at another level, which is the bug: setting `LAST_MOCK.level` alone grades the attempt against HSK 3. TestMeResults now also builds a level label from the typed level (L13).
- `TestMeMockTransition.dc.html:117` types `TRANSFER_MIN = 5`, while the blueprint holds `transferMin` per level and `docs/test-me.md:273` gives 3:00 at HSK 1–2.
- The one-line `EXAM_BLUEPRINT = { level: 3, … }` at `TestMeMockResults.dc.html:135`, `TestMeResults.dc.html:99` and `TestMeWritingFeedback.dc.html:94` types the level again beside `LAST_MOCK.level: 3` (`TestMeMockResults:137`, `TestMeWritingFeedback:98`). `TestMe.dc.html:461` does it right (`EXAM_BLUEPRINTS[LAST_MOCK.level]`). If the fixture moves to HSK 4, these two screens grade it against HSK 3's pass line.
- `TestMeWritingFeedback.dc.html:152` types `levelById(4)` for the essay tab next to `HSK4_ESSAY_MIN_CHARS`, so the level is written twice there too.
- **Fix:** read the exam config from the attempt's level (`EXAM_BLUEPRINTS[LAST_MOCK.level]`, or one `LAST_EXAM` derived from it), the transfer pause from `bp.transferMin`, and give the essay sample a `level` field that drives both the label and the minimum.

### S39 · Medium · (new, r5) The pass-rule words are one helper in two screens and inline in four, and the copies already disagree
**Status: Fixed (r6).** One block, each unit md5-identical wherever it appears, in TestMe, TestMeMockIntro, TestMeMockResults, TestMeResults, TestMeWritingFeedback, Profile, ProfilePreview and ProfileLevels; each screen copies only the units it calls, and every copied unit is called. Rendered at HSK 1, 3, 5, 6 and 7–9, one point below the line and exactly on it:

| What | HSK 1–4 | HSK 5–6 | HSK 7–9 | Screens checked |
|---|---|---|---|---|
| Rule, label + value | "Pass mark" · "180 / 300" (HSK 1 "120 / 200") | "App benchmark" · "180 / 300 (no official pass)" | "Result" · "Band only" | TestMe, TestMeMockResults ("HSK 5 app benchmark: …") |
| Rule, short form | "Pass ≥ 180" | "Benchmark ≥ 180" | "Band only" | TestMeMockResults pill, Profile caption, ProfilePreview footer |
| Rule colour | green `#1F7A55` | green `#1F7A55` | neutral `#57526B` | TestMe, TestMeMockResults, ProfilePreview |
| Below the line (179 / 300, 119 / 200) | "1 pt to pass", orange `#FFF0E6 / #A8451B` | "1 pt to benchmark", orange | n/a | TestMe, TestMeMockResults, Profile |
| On the line (180 / 300, 120 / 200) | "Passed" / "HSK N+1 unlocked", green `#E3F4EB / #1F7A55` | "Benchmark met" / "HSK N+1 unlocked", green | "Band estimate", neutral `#F3EFF7 / #57526B` | TestMe, TestMeMockResults, Profile, TestMeResults |
| Score out of max | "179 / 300" | "179 / 300" | "Band est." | TestMe, Profile (TestMeMockResults: S42) |
| Unlock sentence | "Score 180 / 300 on the HSK 3 mock to unlock HSK 4" | "… on the HSK 5 mock (app benchmark) to unlock HSK 6" | none (top level) | TestMe footer, locked button and row, TestMeMockIntro, Profile, ProfilePreview, ProfileLevels row and card |
| Section bars | green ≥ 60, orange below | same | neutral | TestMeMockResults, Profile, TestMeWritingFeedback |

- `passSummary`, `ruleWord`, `unlockHint`, `unlockPhrase`, `unlockFooterPrefix`'s inline sentence, `passColor`'s typed hexes, Profile's inline `passed` / `ptsLeft` and ProfilePreview's typed purple are gone (`grep`). TestMe at HSK 5 no longer says "benchmark" twice.
- `unlockRule`'s `!bp.passScore` branch ("Take the HSK 7–9 mock to unlock …") is unreachable in every caller, because only HSK 7–9 lacks a pass line and it has no next level. It is kept so the function is total; not counted.
- Left over, tracked elsewhere: the docs and five comments still name the deleted `passMark` (R12); TestMeMockResults' headline keeps its own score-out-of wording (S42); the lock hint for levels above the next one is not part of the block (S41).

Round 5 text, for the record:
`docs/test-me.md:297` names one shared `passRuleWords(bp)`. 0de4042 put `passRuleWords`, `hasPassed` and `gapText` into TestMe (`:427-439`) and TestMeMockResults (`:179-191`), byte-identical, plus `scoreOutOf` in TestMe only (`:440`). The other screens that show the same rule rebuilt it inline:
- `Profile.dc.html:369-373,399-411`: `passed`, `ptsLeft`, `ruleWord` and the `'Passed' / 'Benchmark met'` choice are a second copy of `hasPassed` + `gapText`.
- `ProfilePreview.dc.html:181,202-203`: `passLabel` and `unlockPhrase` branch on `curExam.passScore` and `curExam.official` inline.
- `TestMeResults.dc.html:191-193`: `official ? ' pass line' : ' benchmark'`.
- `TestMe.dc.html:586`: `passColor: bp.official ? '#1F7A55' : '#57526B'`, two typed hexes beside `TONE_PASS` and `TONE_NEUTRAL`.
- Unlock sentences: `unlockRule` in Profile (`:330-335`) and ProfileLevels (`:185-190`), the same sentence inline in TestMe's `unlockFooterPrefix` (`:500-502`), plus `unlockHint` in TestMe (`:451-454`) and TestMeMockIntro (`:297-300`).

Rendered in Node at HSK 1, 3, 5 and 7–9 (below and exactly on the line), with the attempt, the blueprint and the profile on the same level. HSK 1–4 agree everywhere. These do not:

| What | HSK | TestMe | TestMeMockResults | Profile | ProfilePreview |
|---|---|---|---|---|---|
| Result badge | 7–9 | "Band estimate", neutral `#F3EFF7 / #57526B` | "Band estimate", neutral | **"No pass line", purple `#F1EDFF / #4A3EC4`** (`:401-403`) | n/a |
| Rule colour | 5–6 | **grey `#57526B`** (`passColor`) | **green `TONE_PASS`** (`rulePill`, `:257`) | n/a | brand purple (markup) |
| Short form of the rule | 1–4 / 5–6 | "Pass mark" + "180 / 300" / "App benchmark" + "180 / 300 benchmark (no official pass)" | "Pass ≥ 180" / "Benchmark ≥ 180" (`:265`) | "Pass line: 180 / 300" / "Unlock at 180 / 300 benchmark (no official pass)" | "Pass 180 / 300" / "Benchmark 180 / 300" (`:202`) |
| Unlock condition | 5–6 | "Reach the HSK 5 mock benchmark to unlock" (`unlockHint`) and "Score 180 / 300 on the HSK 5 mock (app benchmark) to unlock HSK 6" (footer) | n/a | "Score 180 / 300 on the HSK 5 mock (app benchmark) to unlock HSK 6." | "reach the app benchmark on the HSK 5 mock" (`:203`) |
| Score out of max | all | "168/300", "Band est." (`scoreOutOf`) | "/ 300 (Est.)", "(Est. band)" (`:264`) | "168 / 300", "Band est." (`:400`) | n/a |

- The first row breaks `docs/test-me.md:297` ("HSK 7–9 say Result and Band estimate in neutral colours"). The others are drift: three wordings of the HSK 5–6 unlock condition where `docs/account.md:118` and `docs/test-me.md:297` specify one ("Score 180 / 300 on the HSK N mock (app benchmark) to unlock HSK N+1"), and one rule shown in two colours.
- Minor: on TestMe at HSK 5–6 the row reads "App benchmark · 180 / 300 benchmark (no official pass)", so "benchmark" appears twice.
- `unlockHint` decides on `official` alone, so a level without a pass line would read "Reach the HSK 7–9 mock benchmark". It is unreachable today (nothing is locked once HSK 7–9 is unlocked), but it is a third test for the same rule type.
- **Why Medium:** the table at the end of this report counts copies that already disagree as a bug now. Each round has fixed the rule in the screens the breaker happened to render, and the inline copies drift in the next round.
- **Fix (smallest consistent shape):** one set of helpers, each function byte-identical wherever it appears (md5-checkable per function, like `LAST_MOCK`), in every screen that shows a score or the rule: TestMe, TestMeMockIntro, TestMeMockResults, TestMeResults, Profile, ProfilePreview and ProfileLevels. A screen copies only the functions it calls (L14), so ProfileLevels gets `unlockRule` alone. It replaces `passSummary`, `ruleWord`, the inline `passed`/`ptsLeft`, `unlockHint`, `unlockPhrase`, `unlockFooterPrefix` and `passColor`:

  ```js
  // docs/test-me.md §7: official pass (HSK 1–4), app benchmark (HSK 5–6), band only (HSK 7–9).
  function passRuleWords(bp) {
    if (!bp.passScore) return { label: 'Result', target: '', met: 'Band estimate', short: 'Band only', tone: TONE_NEUTRAL };
    return bp.official
      ? { label: 'Pass mark', target: 'pass', met: 'Passed', short: 'Pass ≥ ' + bp.passScore, tone: TONE_PASS }
      : { label: 'App benchmark', target: 'benchmark', met: 'Benchmark met', short: 'Benchmark ≥ ' + bp.passScore, tone: TONE_PASS };
  }
  function passMark(bp) { /* unchanged: "180 / 300" | "… benchmark (no official pass)" | "Band only" */ }
  function hasPassed(bp, total) { return !!bp.passScore && total >= bp.passScore; }
  function gapText(bp, total) { /* unchanged */ }
  function resultTone(bp, total) { return bp.passScore ? verdictTone(hasPassed(bp, total)) : TONE_NEUTRAL; }
  function scoreOutOf(bp, total) { return bp.maxScore ? (total + ' / ' + bp.maxScore) : 'Band est.'; }
  function unlockRule(bp, label, nextLabel) {
    if (!bp.passScore) return 'Take the ' + label + ' mock to check your band';
    return 'Score ' + bp.passScore + ' / ' + bp.maxScore + ' on the ' + label + ' mock' + (bp.official ? '' : ' (app benchmark)') + ' to unlock ' + nextLabel;
  }
  ```

  Then Profile's badge is `gapText(exam, total)` in `resultTone(exam, total)`; ProfilePreview's footer is `passRuleWords(exam).short` and its sentence uses `unlockRule`; TestMe's rule colour is `passRuleWords(bp).tone.text`; TestMeResults takes "pass line"/"benchmark" from `passRuleWords(bp).target` (after S38 gives it the real level). Profile and ProfilePreview pass their `examPass[level]` entry as `bp`; it already has the blueprint's field set (S34). The rule colour follows TestMeMockResults (green whenever there is a line), because "Benchmark met" is already green on every screen; if the coordinator prefers grey for HSK 5–6, change the one `tone` field. In the app this block is `format.passRule(exam)` + `format.unlockRule(exam, next)` + `theme.resultTone(exam, total)` (`docs/code-standards.md` §1, updated this round).

### S40 · Low · (new, r5) WritingChoose's fix writes the "recognition-only" predicate a third time
**Status: Fixed (r6).** One `isRecogOnly(c)` at `WritingChoose.dc.html:328`, used by the prune in `toggleRecog` (`:391`), `activePool` (`:405`) and the tile in `renderVals` (`:492`, which renames its local to `recogOnly`). Round 5 text, for the record:
- `toggleRecog` (`WritingChoose.dc.html:382-393`) pruned the selection with `CHAR_BY_KEY[ch].handwriteLevel !== null`. The same test was in `activePool` (`:403`) and, negated, in `renderVals` (`isRecogOnly`, `:490`).
- **Fix:** one `isRecogOnly(c)` next to `CHAR_BY_KEY`, used by all three.

### S41 · Medium · (new, r6) A locked level's hint is worded seven ways across nine pickers
**Status: Fixed (r7).** One `lockHint` in 7 md5-identical copies, called by every picker row, locked button, notice, aria label and toast (TestMeMockIntro lost its picker in r7). Round-6 text, for the record:
S39 made the unlock sentence for the *next* locked level one unit, but only in Test Me and Account. The hint for every other locked level is still written per screen. Rendered at the default fixture (`HIGHEST_UNLOCKED = 3`):

| Screen | HSK 4 row (next to unlock) | HSK 5 row (further up) |
|---|---|---|
| TestMe, TestMeMockIntro (picker row and locked button) | "Score 180 / 300 on the HSK 3 mock to unlock HSK 4" | "Unlocks after HSK 4" (`lockHintFor`, `TestMe:493`, `TestMeMockIntro:324`) |
| ProfileLevels | same as TestMe (`unlockRule`) | "Unlock HSK 4 first · or placement test" (`:215-216`) |
| Listening | "Pass the HSK 3 mock to unlock" (`:235`) | same |
| Vocabulary | "Pass the HSK 3 mock to unlock" (`:541`) | same |
| TalkToMe | "Locked · Pass HSK 3 mock" (`:379`) and toast "… pass the HSK 3 mock in Test Me to unlock." (`:384`) | same |
| Writing, WritingChoose (aria) | "locked, pass the HSK 3 mock to unlock" (`Writing:197`, `WritingChoose:433`) | same |

- **Wrong today, not just different:** in the five practice pickers the HSK 5, 6 and 7–9 rows say "Pass the HSK 3 mock to unlock", but passing HSK 3 unlocks only HSK 4. At `HIGHEST_UNLOCKED = 5` they would say "Pass the HSK 5 mock", which `docs/test-me.md:297` forbids for HSK 5–6 (no official pass).
- **The docs disagree too:** `docs/test-me.md:38,381` specify "Unlocks after HSK N"; `docs/account.md:119` specifies "Unlock HSK (target-1) first · or placement test".
- `lockHintFor` is a closure inside `renderVals` in TestMe and TestMeMockIntro, so the per-unit md5 check does not cover it. The two copies agree today. TestMeMockIntro also computes `nextLv` with a third spelling of the "next level" expression (`:321`, C7 nit).
- ProfileLevels' fallback `prevDef ? prevDef.label : highest.label` (`:216`) is unreachable: a level above `highest + 1` always has a previous level.
- **Why Medium:** it is the S39 pattern (one rule, copies that already disagree in the default render), and 165563f noted it as a known limit instead of fixing it.
- **Fix:** add one `lockHint(level, highest)` unit to the pass-rule block and use it in all nine pickers and their aria labels and toasts:

  ```js
  // The next locked level gets the unlock sentence; levels further up name the level that opens them.
  function lockHint(level, highest) {
    if (level === highest + 1) return unlockRule(EXAM_PASS[highest], levelById(highest).label, levelById(level).label);
    return 'Unlocks after ' + levelById(level - 1).label;
  }
  ```

  Pick one wording for the further-up rows (this report uses Test Me's, which is shorter and does not promise a placement test where the screen has none), then edit the losing sentence in `docs/account.md:119` or `docs/test-me.md:38,381` in place. In the app this is `format.lockHint(level, highest)` (`docs/code-standards.md` §1, updated this round).

### S42 · Low · (new, r6) TestMeMockResults has two lookups for one section, and the HSK 7–9 headline rule is written twice
**Status: Fixed (r7).** Round-6 text, for the record:
- `findMockSection(id)` (`TestMeMockResults.dc.html:180`, returns `null`) sits next to `mockSectionById(id)` (`:183`, throws), with the same `find` body. `parts` calls both for each row (`:242` filters with one, `:243` reads with the other). It is the `findLevel` / `levelById` pair, inside one screen, without the reason that pair has: here the optional case is "the attempt has no Writing", which `findMockSection` alone covers.
- The HSK 7–9 headline ("the mean section score, since 7–9 report no total") is computed twice: `mockPctNum` in `Profile.dc.html:386` and `headlineScore` in `TestMeMockResults.dc.html:282`. Both give 55 for the 7–9 fixture.
- TestMeMockResults' `outOfText` (`:284`) branches on `bp.maxScore` to print "/ 300 (Est.)" or "/ 100 mean · Band est.", while TestMe and Profile print the same fact through `scoreOutOf` ("168 / 300", "Band est."). The split layout (big number, small suffix) is a fair reason for a different shape, but `docs/code-standards.md` §1 says no screen branches on the pass config to pick its own words.
- **Fix:** `mockSectionById(id)` becomes `findMockSection(id)` plus a throw (one `find`), and `parts` calls `findMockSection` once. Add one `headlineScore(bp, sections)` → `{ value, suffix }` to the pass-rule block (`{ 168, '/ 300' }` or `{ 55, '/ 100 mean' }`) and use it in Profile, TestMeMockResults and `scoreOutOf`. In the app this is `format.scoreOutOf(exam, attempt)`.

## 4. Hardcoded data that must come from `data/` or the backend

### H1 · High · Word catalogues are typed into screens, in three shapes
**Status: Partly fixed (unchanged since r2; acceptable in the prototype).**
- Writing still uses `char/pinyin/meaning` (one string), whereas `characters.json` has `readings[].meanings` (`WritingChoose:261-323`, `WritingReview`, `WritingSummary`).
- `MW_PINYIN` is still in 4 files with different contents (`Vocabulary:322` has 9 entries; `VocabularyLearn:206`, `VocabularyReview:240`, `VocabularySummary:138` have the same 4 in different orders).
- The catalogues are typed (acceptable in the prototype).

### H2 · Medium · Vocabulary topics have no data source
**Status: Fixed (r2).**

### H3 · Medium · Cumulative counts are rounded by hand, and the rounded counts feed arithmetic
**Status: Partly fixed (unchanged in r4).** `Vocabulary.dc.html:512,524,681-682` still computes `unseen` and the mastered and learning percentages against `curLevel.words` (1,000), and Profile shows `516 / 1,000` (`:384`). `levels.json` has 1,011. The rounded values are the ones `docs/hsk-alignment.md` §2 prescribes for the prototype, so this is acceptable here and a rule for the app (`docs/code-standards.md` §1 `levels`).

### H4 · Medium · Stroke data and Hanzi Writer are prototype shortcuts
**Status: Partly fixed (unchanged in r4).** Now 2 copies (S11, S12): `/_blob/33ea1bd…` at `WritingTrace:7` and `WritingRecall:7`, and `charDataLoader` still ignores its character argument (`WritingTrace:131`, `WritingRecall:180`).

### H5 · Medium · The Listening clip is stored three times
**Status: Fixed in the prototype.** The 81-line `CLIP` document is byte-identical in `ListeningPlayer`, `ListeningQuiz` and `ListeningReview` (md5). `evidenceLineIds` is an array everywhere. `durationSec` is gone (`clipDurationSec(CLIP)` = last line's `endSec`), and the level label is derived. The copies are acceptable until a clip loader exists.

### H6 · Low · Saved words disagree between screens
**Status: Fixed.** `TalkToMeFeedback:187` pre-selects 辣, 菜单 and 碗, which are exactly the Talk To Me entries in `Vocabulary.SAVED_WORDS` (`:429-434`); 干净 comes from Test Me.

### H7 · Low · (new, r2) Talk To Me scenario topics are a second, invented taxonomy
**Status: Fixed.** Scenarios (`TalkToMe.dc.html:221-244`) and Speaking pictures (`TalkToMeSpeakingPicture`) use the official macro-topics, and `docs/talk-to-me.md:157` says so.

---

## 5. Dead code, leftovers and prototype-only controls

### L1 · Low · Dead CSS
**Status: Fixed** (r6: the per-unit scan of the 16 screens changed since r5 finds no uncalled top-level function or constant and no unused `renderVals` key; L14 is fixed). `Main.dc.html` no longer has `.ring` (commit `825e0a9`). The round 3 scan of the other 49 screens and the round 4 scan of the 37 changed screens found no unused `renderVals` keys, fields, functions or methods.

### L2 · Low · Leftovers from the earlier cream palette
**Status: Fixed (r2).**

### L3 · Medium · Designer-only preview controls are rendered as real UI
**Status: Fixed.** The last remnant is gone: `VocabularyReview.dc.html:335` starts with `revealed: false`.

### L4 · Medium · Hardcoded counts contradict the data in the same file
**Status: Fixed.** Every count round 1 listed is derived; the round 2 list (L8) is nearly closed.

### L5 · Low · Constant data is rebuilt on every render
**Status: Fixed (r2).**

### L6 · Low · A constant is kept in state
**Status: Fixed (r2).**

### L7 · Low · `type="button"` is used inconsistently
**Status: Fixed (r2).**

### L8 · Low · (new, r2) Hand-typed values that should be derived
**Status: Partly fixed.**
- **Fixed:**
  - `TestMeMockResults`: percentages, bar colours and "N / M" come from the data (`:183-195`), and the verdict is `nextLv.label + ' unlocked'` (`:217`).
  - `TestMe:540` uses `skillDefs.length`.
  - `WritingSentence` uses `PROMPTS.length` (`:171`).
  - `TestMeQuiz` no longer stores `num` or `total` per question.
  - `TalkToMeSpeakingQuestions:287` builds "Question N of M" from `QUESTIONS.length`.
  - `TestMeResults:101-102` derives `RING_CIRC` from the radius.
  - `ProfileLevels` no longer types the top level.
- **Still open (unchanged in r4):** `TestMeQuiz.dc.html:162` types `QUIZ_TOTAL = 10`. The quiz length is the size the learner picked on TestMe (`QUIZ_SIZES`), so it should arrive as a route parameter.

### L9 · Low · (new, r2) The lock copy hand-types "HSK 3 mock" next to `HIGHEST_UNLOCKED`
**Status: Fixed.** No screen types "HSK 3 mock". `TestMe` and `TestMeMockIntro` build it with `unlockHint(HIGHEST_UNLOCKED)`, and Writing and WritingChoose with `levelById(HIGHEST_UNLOCKED).label`. The last fallback is gone in r4: `unlockHint` now uses `levelById(highest).label`, which throws on an unknown level (`TestMe:424`, `TestMeMockIntro:293`).

### L10 · Low · (new, r2) Partial per-level tables fall back to HSK 3 silently
**Status: Fixed.** `HANDWRITE_META` now has all 7 levels (`Writing:156-164`) and is read without a fallback. `Vocabulary:517-522` falls back to an explicit empty state ("No words loaded for …"). `TalkToMe:387,397`, `Listening:276` and `WritingChoose:508` fall back to `[]`.

### L11 · Low · (new, r3) The build keeps the shape of the removed 2021 path
**Status: Still open (unchanged in r4).**
- `write(version, entries, official=None)` (`build_hsk.py:135`) keeps a `version` parameter and an `official` default that only the deleted 2021 call used. The one caller always passes both (`:206`), so the `if official:` branch at `:144` is always taken.
- `"2025"` is typed three times (`:67`, `:206`, `:211`).
- **Fix:** an `OUT_2025` path constant, and `write(entries, official)` with no default.

### L12 · Low · (new, r3) Per-item flags and per-index state seeded by hand
**Status: Still open.** r4 found one more instance the round 3 list missed: `TestMeMockWriteSentence.dc.html:64-134` binds `isPic0` … `isPic4`. `WritingSentence` gained a summary in `7edfca0` but still uses `isPrompt0`/`isPrompt1`.
- `TalkToMeSpeakingPicture.dc.html:395-399` returns `isPic0` … `isPic4`; `WritingSentence.dc.html:194-195` returns `isPrompt0` and `isPrompt1` for markup blocks at `:37` and `:68`; `TestMeMockReading` and `TestMeMockListenText` return `isQ1`/`isQ2` plus six style keys per question.
- `TestMeMockWriteChar.dc.html:151-157` seeds `strokesByIdx`, `strokeCounts`, `savedPaper` and `imePicks` with literal keys `0`–`4` instead of from `ITEMS`.
- `TalkToMeSpeakingPicture:411` uses `item.id + 1` as the position.
- Adding a sixth item or a third prompt silently renders nothing for it.
- **Fix:** in the app, render items from a list, keep per-item state in a map built from the item ids, and take positions from the index.

### L13 · Low · (new, r3) Level labels typed next to the level id that should produce them
**Status: Fixed (r7).** Round-6 text, for the record:
- **Fixed:** TestMeResults takes its header chip and its line from `levelById(QUIZ_LEVEL)` ("HSK 3 · QUICK QUIZ", "At or above HSK 3 pass mark (60%)"; "HSK 7–9" at level 7, not "HSK 7"), and the rule word from `passRuleWords` (`:221-224`). WritingSentence's chip (`:34`, `:141`) and "Natural HSK 3 sentence" (`:252`) come from one `ITEM_LEVEL_LABEL` (`:166`); TestMeListen's chip and play counter from one (`:151-152`). TestMeMockResults and TestMeMockTransition build their "HSK 3 · FULL MOCK" eyebrow from the attempt's level.
- **The coordinator's decision (item labels are item data):** accepted for the prototype. A sample item written for one exam part has a fixed level, like Listening's `examChip`, and a 23-line `LEVELS` copy to print one string would be worse. The line it draws is clear: a session level (`QUIZ_LEVEL`, `MOCK_LEVEL`, `LAST_MOCK.level`) is looked up; an item's level is stated once. Two limits:
  - It is stated twice in `TestMeMockListenText`: the header markup types "HSK 4 · 听力 第二部分" (`:31`, and the `<title>` at `:5`) while `ITEM_LEVEL_LABEL = 'HSK 4'` (`:112`) feeds only the play rule. The other nine Mock section screens type their level in the header markup alone, which is consistent (each screen is one part's exemplar).
  - In the app an item carries `level: 4` (an integer) and the label comes from `levels.byId` (rule 11); a typed `'HSK 4'` would print the wrong label if the label format ever changes.
- **Still open:** ListenText's two statements (bind the header to `ITEM_LEVEL_LABEL` or drop the constant), and `LISTEN_PLAYS` beside it (S28).
- **Fix:** unchanged for the app (`levels.byId(item.level).label`).

Round 5 text, for the record: `TestMeResults.dc.html:193` now builds "Above HSK 3 pass line" as `' HSK ' + EXAM_BLUEPRINT.level`, the `'HSK ' + id` pattern that L9 removed: the screen has no `LEVELS`, and at level 7 it would print "HSK 7", not "HSK 7–9" (rule 11). It also picks "pass line" or "benchmark" with its own `official ?` branch (S39). Still typed: `TestMeListen:42,257`, `TestMeResults:30` ("HSK 3 · QUICK QUIZ"), `TestMeMockListenText:63`, and `WritingSentence:34,141,249` (C24). S38 covers `levelById(4)` in `TestMeWritingFeedback`. Round 4 text, for the record: three strings (`TestMeListen:257`, `TestMeResults:180`, `TestMeMockListenText:63`) plus "Natural HSK 3 sentence" in WritingSentence.
- `TestMeListen.dc.html:257`: `'Not played yet · HSK 3'`.
- `TestMeResults.dc.html:180`: `'Above HSK 3 pass line'` next to `EXAM_BLUEPRINT.level`.
- `TestMeMockListenText.dc.html:63`: "HSK 4 · plays ONCE only" next to `LISTEN_PLAYS`.
- **Fix:** template the label from `levels.byId(id).label` and the play count from the exam rule, as L9 now does for the lock text.

### L14 · Low · (new, r5) The copied tone block left helpers that nothing calls
**Status: Fixed (r6).** Every copied unit in the 8 pass-rule screens is called at least once (counted by extraction): TestMe no longer carries `passPctOf` or `scoreTone`, and TestMeResults and TestMeWritingFeedback no longer carry `verdictTone` (no screen does; `resultTone` replaced it). Round 5 text, for the record:
- `TestMe.dc.html`: `passPctOf` (`:384`) and `scoreTone` (`:388`) are defined and never called. `scoreTone` lost its last caller in `6f80b43` (S37 replaced it with `verdictTone`), and `passPctOf` in `0de4042` (`lastPassPct` was removed).
- `TestMeResults.dc.html:135` and `TestMeWritingFeedback.dc.html:135`: `verdictTone` is defined and never called. It arrived in `6f80b43` with the rest of the block, and neither screen shows a verdict.
- This is what `knip` would fail on (`docs/code-standards.md` §3), and it breaks rule 1. The round-4 scan of unused functions ran before these commits.
- **Fix:** delete the four definitions. If the coordinator wants the tone block to stay byte-identical across screens for checking, say so in `docs/code-standards.md` instead; the cleaner rule is "copy only what the screen calls".

---

## 6. Correctness smells

### C1 · Medium · Hanzi Writer boot polling is never cancelled
**Status: Fixed in the prototype (r2).**

### C2 · Medium · Canvas state is mirrored in instance fields
**Status: Fixed (r2).**

### C3 · Medium · One rule is written twice in one component
**Status: Fixed (r2).** New instances of the same smell are C19, C20 and C21.

### C4 · Medium · Audio "playing" state uses five different patterns
**Status: Partly fixed (unchanged in r4, expected until real audio).** Two patterns: a `setTimeout` clip in Writing, Vocabulary and Talk To Me, and a `setInterval` clock in the Listening and TestMeListen players.

### C5 · Low · Derived state is stored twice
**Status: Fixed (r2).** A new instance is in C20.

### C6 · Low · Durations of a minute or more print wrong
**Status: Fixed (r2).**

### C7 · Low · Index arithmetic is tied to array order
**Status: Fixed (r4).**
- `levelById` throws on an unknown id in all 23 copies (6 spellings, one behaviour, checked by extraction). The silent fallbacks (`|| levelById(DEFAULT_LEVEL)`, `|| cur`, `'HSK ' + highest`) are gone from TestMe, TestMeMockIntro, Profile, ProfileLevels, ProfilePreview and OnboardingLevel.
- `findLevel` (returns `null`) exists only where a neighbour may not exist: `Profile:337` (next), `ProfileLevels:177,180` (previous, switch check), `ProfilePreview:179` (next, with a commented `|| cur` for the top level), `Vocabulary:521` (next to unlock).
- `TestMeMockResults` reads Writing by id (`mockSectionById('W')`), not by position.
- **Side effects of the change:** one crash (C22) and a set of guards that can no longer be false (C23).
- **Nit, not counted:** TestMe, TestMeMockIntro and TestMeMockResults get the next level with `X < maxLevel ? levelById(X + 1) : null` (`TestMe:490`, `TestMeMockIntro:321`, which inlines `LEVELS[LEVELS.length - 1].level`, `TestMeMockResults:234`) instead of `findLevel`. Same behaviour; `levels.next(id)` covers all three in the app.

Round 3 text, for the record:
- **Fixed:** the `|| LEVELS[0]` and `|| LEVELS[2]` fallbacks are gone, so an unknown level no longer shows HSK 1 in Writing and HSK 3 elsewhere.
- **Still open: two behaviours for one lookup.**
  - `levelById` **throws** on an unknown id in 11 files: Writing ×4, Listening ×4, TalkToMe, TalkToMeFeedback, TalkToMeSpeakingFeedback. This matches `docs/code-standards.md` ("no silent fallback").
  - It **returns `null`** in 11 files: TestMe, TestMeMockIntro, TestMeMockResults, Vocabulary ×4, Profile, ProfileLevels, ProfilePreview, OnboardingLevel. Callers then fall back silently to the default level (`levelById(st.level) || levelById(DEFAULT_LEVEL)` in `TestMe:448`, `Profile:329`, `ProfileLevels:183`, `ProfilePreview:171`, `OnboardingLevel:193`) or to a typed label (`'HSK ' + highest`, `TestMe:425`, `TestMeMockIntro:294`).
  - `TestMeMockResults:226` reads Writing by position (`SECTION_SCORES[2]`, S33).
- **Fix:** `levels.byId` throws; screens that may receive an id from outside validate it once at the route boundary.

### C8 · Low · WritingChoose crashes on an empty level
**Status: Fixed (r2).**

### C9 · Low · Content depends on line count in the Listening player
**Status: Fixed (r2).**

### C10 · Low · The same rating has different colours in different sections
**Status: Fixed.** Ratings, statuses and scores each have one colour rule now (S14, S15, C14).

### C11 · Low · `initialOf` uses `charAt(0)`
**Status: Fixed (r2).**

### C12 · Low · Ad-hoc email validation
**Status: Fixed (r2).**

### C13 · Medium · (new, r2) WritingChoose's pinyin search cannot find ü syllables or multi-syllable input
**Status: Fixed.** `searchKey` (`WritingChoose.dc.html:245-247`) now drops spaces, apostrophes and hyphens and maps `ü` to `v`, and `pinyinMatches` (`:248-251`) also compares with `v → u`. All 9 queries from round 2 now match in all three copies:

| Pinyin | Query | WritingChoose | Vocabulary | ProfilePreview |
|---|---|---|---|---|
| lǚyóu | `lvyou`, `lüyou`, `luyou`, `lǚyóu` | yes | yes | yes |
| nǚ | `nv`, `NV` | yes | yes | yes |
| yí-lù-píng-ān | `yilupingan`, `yi lu` | yes | yes | yes |
| xuǎnzé | `xuan ze`, `xuanze` | yes | yes | yes |

The queries that still split the copies are in C18.

### C14 · Medium · (new, r2) One mock attempt is coloured by three different score rules
**Status: Fixed.** `scoreTone(pct)` is one rule (≥ 60 green, else orange) in all 5 copies, and the section bars are computed from it. Listening 63 is green, and Reading 57 and Writing 48 are orange on Profile, TestMe, TestMeMockResults, TestMeResults and TestMeWritingFeedback alike. The typed `60` is tracked in S34.

### C15 · Low · (new, r2) One orb, two lifecycles
**Status: Fixed.** `TalkToMeSpeakingQuestions` now stores the canvas in the ref callback and mounts the orb in `componentDidMount`, like the other six. `this.cv` is read.

### C16 · Low · (new, r2) WritingRecall stores the rating in state while its inputs live in instance fields
**Status: Fixed.** `priorMistakes`, `curRunMistakes` and `gaveUp` are in state (`WritingRecall:138`), and the rating is derived in `renderVals` (`:232-235`). The status messages that are still stored are C20.

### C17 · Medium · (new, r3) The SRS copies disagree on when Again counts a lapse
**Status: Fixed (verified in r4).** `docs/srs.md` defines *learned* as `reps ≥ 1` before the rating and has a worked-example row for a lapsed item. The three Writing copies use `wasLearned = state.reps >= 1` (`WritingRecall:114`); Vocabulary uses `r > 0` and Listening `state.reps >= 1`, the same rule for integer `reps`. Run in r4: the lapsed item `{ reps 0, interval 1, ease 2.3, lapses 1 }` gives 1 / 1 / 2 / 4 days and, rated Again, `lapses 1` and `ease 2.1` in all 7 copies; a learned item rated Again adds one lapse in all 7. Round 3 text, for the record:
- **Writing** (`WritingRecall.dc.html:114`, `WritingReview.dc.html:135`, `WritingSummary.dc.html:155`): `wasLearned = state.reps > 0 || state.intervalDays > 0`.
- **Vocabulary and Listening** (`VocabularyReview:370`, `VocabularySummary:168`, `VocabularyLearn:279`, `ListeningReview:220`): only `reps ≥ 1`.
- **Result** (run this round): a lapsed item `{ reps: 0, intervalDays: 1, lapses: 1 }` rated Again ends with `lapses: 2` in Writing and `lapses: 1` in Vocabulary and Listening. Vocabulary's own "Add to review" entry has the same shape (`reps 0`, `intervalDays 1`), so the same word would count a lapse in one section and not in another.
- **Why it matters:** `lapses` is part of the stored state, and a future leech rule would read it.
- **Cause:** `docs/srs.md` says "`lapses += 1` (if it had been learned)" without defining *learned*.
- **Fix:** define it in `docs/srs.md` (for example, "`reps ≥ 1` before this rating") and add a worked-example row for a lapsed item (R8). Then `srs.schedule` has one implementation and a test for that row.

### C18 · Low · (new, r3) The three search copies still differ outside the spec cases
**Status: Fixed (r4).** `WritingChoose.dc.html:245-254` now uses Vocabulary's key (NFD first, `u + U+0308 → v`, then strip marks; drop spaces, `'`, `’` and `-`) and applies the `v → u` fallback to the pinyin key only, and its comment describes what the code does. ProfilePreview drops apostrophes. Run in r4, all three copies give the expected answer on every row below and on the 9 rows of C13, plus `xi'an` → xī'ān (yes), `lu` → lǜ (yes). The empty query differs (WritingChoose's `pinyinMatches('')` is false, the other two return true), but every caller returns early on an empty query, so nobody sees it. Round 3 table, for the record:

| Pinyin | Query | Expected | WritingChoose | Vocabulary | ProfilePreview |
|---|---|---|---|---|---|
| nù (怒) | `nv` | no | **yes** | no | no |
| lù (路) | `lv` | no | **yes** | no | no |
| xī’ān | `xian` | yes | yes | yes | **no** |

- WritingChoose rewrites `v` to `u` in the query as well as in the key, so `v` stops meaning ü.
- ProfilePreview strips spaces and hyphens but not apostrophes.
- The comment at `WritingChoose.dc.html:244` says NFD handles ü, but the code replaces a literal `ü` before NFD, so a toned `ǚ` only matches through the `u` fallback.
- **Fix:** the `pinyin` module takes `Vocabulary.searchKey` (`:488-495`), with the `u` fallback applied to the key only, and its tests add these three rows to the nine from C13.

### C19 · Low · (new, r3) The Mock listening item length is computed twice in the same screen
**Status: Still open (unchanged in r4).**
- `TestMeMockListenPic.dc.html:181` has `itemTotalSec() = LISTEN_PLAYS * CLIP_SEC + (LISTEN_PLAYS - 1) * GAP_SEC + ANSWER_SEC`, used to lock input.
- `renderVals` builds a second timeline by hand (`play2Start`, `ansStart`, `itemEnd`, `:208-210`), hard-wired to two plays ("Short pause before play 2…").
- The two agree only while `LISTEN_PLAYS = 2`. With `LISTEN_PLAYS = 1` the lock and the display would disagree.
- `TestMeMockListenText.dc.html:163` versus `:190-193` has the same pattern, hard-wired to two questions.
- **Fix:** one function returns the phase list from the exam rule and the clip, and both the lock and the display read it (`useExamPlayback`, S28).

### C20 · Low · (new, r3) Derived text and a second copy of a rating threshold are stored in state
**Status: Still open (unchanged in r4).** `WritingRecall:206` still has `ok: !gaveUp && priorMistakes < 3`; `TestMeMockWriteChar:164` still seeds `strokeCounts` with literal keys.
- `WritingRecall.dc.html`:
  - The rating is computed in three places (`giveUp` at `:152`, `onComplete` at `:217`, `renderVals` at `:234`), and the first two store a finished `status` string with the due date in state.
  - `ok: !gaveUp && priorMistakes < 3` (`:206`) restates the "3 or more mistakes is Hard" boundary from `writingRating`.
- `TestMeMockWriteChar.dc.html:155,187` mirrors `this.strokesByIdx[idx].length` into `state.strokeCounts`.
- **Fix:** store events and counters only. The message, the `ok` colour and the stroke count are derived in render from the rating and the stroke buffer.

### C21 · Low · (new, r3) VocabularyReview states the retry rule twice and types its constants
**Status: Still open (unchanged in r4; now `:431`, `:432`, `:479`).**
- "A retry keeps the 1-day schedule" is encoded twice: in the preview override `isRetry ? { again: 1, hard: 1, good: 1, easy: 1 }` (`:472-474`), and in `rate()`'s separate `else if (nextRetries[wordIdx])` branch with `this.formatDue(1)` typed three times (`:431`, `:434`, `:438`).
- The limits from `docs/vocabulary.md:112` are typed: `tries <= 3` (`:428`), `st.pos + 4` for "3 cards later" (`:429`) and `'/3)'` (`:476`).
- **Fix:** `MAX_RETRIES = 3` and `RETRY_GAP_CARDS = 3` beside the re-queue rule (tested in `srs`, per `docs/code-standards.md` §1), and the toast uses the day count the button already showed.

### C22 · High · (new, r4) ProfileLevels crashes after the learner confirms a level switch
**Status: Fixed (verified r5).** `confirmSwitch` sets `focusLevel: null` (`ProfileLevels.dc.html:151`), and `renderVals` only looks a focus up when it is not null (`:195`). Simulated: switching to HSK 2 renders the toast "Switched to HSK 2 · Ready to practise". 0de4042 also sends the initial focus and `cancelFocus` through `lockedFocus(highest)` (`:133`, `:137`, `:142`), which is `null` at the top level, so "Keep HSK N" no longer reopens the switch card at HSK 7–9 (breaker r4 M1).
- `confirmSwitch` (`ProfileLevels.dc.html:142-156`) sets `focusLevel: 0` to mean "no level focused" (`:149`).
- `renderVals` then calls `this.levelById(st.focusLevel)` (`:192`). Before `aceeaba`, `levelById(0)` returned `null` and the `focus ? … : ''` guards below handled it. Now it throws `Unknown HSK level: 0`.
- **Reproduced:** in Node with a stub `DCLogic`, tapping the HSK 2 row and calling `confirmSwitch()` leaves state `{ currentLevel: 2, focusLevel: 0, toast: 'Switched to HSK 2 · Ready to practise' }`, and the next `renderVals()` throws. The screen's main action breaks it, and the success toast never shows.
- **Why it slipped through:** "no selection" is a sentinel id (`0`) rather than `null`, and the lookup that may receive it is not one of the "optional neighbour" cases `findLevel` was kept for. Listening and Vocabulary use the same `lockedLevel: 0` sentinel but guard it before the lookup (`Listening:256`, `Vocabulary:556`), so they are safe.
- **Fix:** store `focusLevel: null` for "nothing focused" and look it up as `var focus = st.focusLevel === null ? null : this.levelById(st.focusLevel)`. The existing `focus ? …` guards then become meaningful again. Use `null`, not `0`, for "no level" in Listening and Vocabulary too, so a level id is always valid or absent. `docs/code-standards.md` §1 `levels` now states this.

### C23 · Low · (new, r4) Guards left behind after `levelById` started throwing
**Status: Fixed (verified r5).** The six `x ? x.label : ''` guards are gone (`grep` finds none in the four Vocabulary screens), and `passSummary` throws when a level has no exam config (`Profile:325`, `ProfilePreview:154`). `unlockRule` kept the same silent guard (C25).
These values come from `levelById`, which never returns a falsy value, so the `: ''` branch is dead code that suggests a level can be missing:
- `VocabularyLearn.dc.html:357` (`activeLv ? activeLv.label : ''`) and `:359` (`wordLv ? …`).
- `VocabularySummary.dc.html:234` (`curLv ? …`).
- `VocabularyReview.dc.html:564` (`wordLv ? …`).
- `Vocabulary.dc.html:640` (`swLv ? …`) and `:684` (`aboveSavedLv ? …`, already inside `aboveSaved ? …`).
- `passSummary`'s `!cfg ||` (`Profile:309`, `ProfileLevels:185`, `ProfilePreview:154`): `examPass` has all 7 levels, so an unknown id silently prints "Band only" instead of failing like `levelById`.

The `focus ? …` guards in `ProfileLevels:199-272` look the same but are needed once C22 is fixed.
**Fix:** drop the dead branches; make `passSummary` read the config through a lookup that throws.

### C24 · Low · (new, r4) WritingSentence's new summary keys its colours on display strings
**Status: Fixed (r7) in WritingSentence; the same `replace` on fixture text came back in TestMeSpeakingFeedback (S43).** Round-6 text, for the record: The summary uses a `SUMMARY_STATUS` enum (`ok`, `revise`, `empty`) for labels and colours and counts passes by key; `MIN_SENTENCE_HANZI = 6` drives the check, the hint and the footnote; the `PROMPTS[0]` fallback is gone; r6 templated the "HSK 3 · Writing 2" chip and "Natural HSK 3 sentence" from `EXAM_PART` / `ITEM_LEVEL_LABEL` (L13). Still open: `prompt.grammarNote.replace('Grammar used:', 'Model sentence grammar:')` on the fixture text (`WritingSentence.dc.html:289`).
- `WritingSentence.dc.html:223` builds `status` as the display text ('Not written', 'Format OK', 'Needs revision'), and `:230-231` and `:234` compare against those strings to pick colours and count passes. Rewording a label silently breaks the colours and the count.
- The 6-hanzi minimum is typed twice (`:187` and the message at `:239`, plus the markup at `:153`), and `:241` types "HSK 3".
- `:276` turns "Grammar used:" into "Model sentence grammar:" with `String.replace` on the fixture text.
- `:214` falls back to `PROMPTS[0]` for an index that cannot be out of range.
- **Fix:** a `status` enum (`empty | ok | revise`) with a label map and a tone map; `MIN_SENTENCE_HANZI = 6` used in the check and the copy; the grammar list as data, with the heading chosen by the screen.

### C25 · Low · (new, r5) `unlockRule` keeps the silent guard that C23 removed from `passSummary`
**Status: Fixed (r6).** `unlockRule(bp, label, nextLabel)` takes the config as an argument and has no `!cfg ||`; every caller passes `EXAM_PASS[level]` or `EXAM_BLUEPRINTS[level]`, so an unknown level fails on `bp.passScore` instead of printing a sentence. TestMe's `highestBp &&` is gone (`TestMe:494`). The remaining `!bp.passScore` branch is unreachable but keeps the function total (S39). Round 5 text, for the record:
- `unlockRule` in `Profile.dc.html:333` and `ProfileLevels.dc.html:188` starts with `if (!cfg || !cfg.passScore) return 'Take the ' + lv.label + ' mock to unlock ' + nextLabel;`. `examPass` has all 7 levels, so `!cfg` can only be true for an unknown id, and then the screen prints a sentence instead of failing like `levelById` and `passSummary` (`Profile:325`).
- The `!cfg.passScore` half is unreachable too: only HSK 7–9 has no pass line, and it has no next level to unlock.
- `TestMe.dc.html:500` has the same kind of guard: `nextLv && highestBp && highestBp.passScore`, where `highestBp` is always defined.
- **Fix:** drop `!cfg ||` and `highestBp &&`; the S39 `unlockRule(bp, …)` reads the config through the same lookup as everything else.

---

## 7. Naming: the same concept under different names

**Status: Partly fixed (r6: the `0` sentinel is gone everywhere).**
- **Fixed:**
  - Levels are integer ids, ratings are `again | hard | good | easy`, and statuses use the lowercase enum (but see R5).
  - The blueprint is called `EXAM_BLUEPRINTS` in both TestMe screens.
  - `evidenceLineIds` is one name and one type.
- **Still open:**
  - Writing characters use `char/pinyin/meaning`; `characters.json` uses `readings[].meanings`.
  - Slow speed is `slow: boolean` (Listening, TestMeListen), `audioMode: 'slow'` (Writing), `playing: 'slow'` (Vocabulary) and a `slow` argument (Talk To Me).
  - One function goes by two names: `capFirst`/`capitalize`. (Fixed in r4: the pass config has one field set, S34, and the rate formatter has one name, S35.)
  - (Fixed in r6: "no level selected" is `null` in Listening and Vocabulary too, tested with `=== null` before `levelById`, `Listening:256`, `Vocabulary:556`.)
  - Two lookups for one mock section in TestMeMockResults (`findMockSection` / `mockSectionById`, S42).
  - `docs/listening.md` §4.4 names the attempt fields `maxTranscriptStageUsed` and `usedExamConditions`; `ListeningReview.dc.html:197-201` has `maxTranscriptStage` and no exam flag.

---

## Top 10 (round 6)

1. **S41: Lock hints are worded per screen (Medium, new).** Nine pickers, seven wordings; the five practice pickers tell the learner that passing HSK 3 unlocks HSK 5, 6 and 7–9, and would say "Pass the HSK 5 mock" where there is no official pass. One `lockHint(level, highest)` unit in the pass-rule block fixes it, the same way S39 fixed the pass words.
2. **S26 + S28 + S38 + C19: Exam data and playback.** The pass slices now have one shape and agree with the blueprint, but the blueprint is still copied (2 full, 10 section slices, 6 `EXAM_PASS`, 1 transfer table), "plays per level" has three forms, the Transition screen types its own pinyin rule, the photo-sentence task takes the attempt's level, and the Mock listening screens compute each item's length twice.
3. **R12 + S42: What the pass-rule fix left behind (Low, new).** The docs and five comments still specify the deleted `passMark` and its "benchmark (no official pass)" string, six comments cite the wrong section of `docs/test-me.md`; TestMeMockResults has two lookups for one section and its own HSK 7–9 headline rule beside Profile's.
4. **S3 + S1: Level config.** `LEVELS` and `levelById` agree in all 25 copies and "no level" is `null` everywhere, but the learner's level is typed as `3` in 19 files (plus two session fixtures), and every lock hint reads its own `HIGHEST_UNLOCKED`.
5. **L13 + C24: Labels and fixture text.** Session levels are looked up and item levels are stated once (accepted), except TestMeMockListenText, which states HSK 4 twice; WritingSentence still rewrites its fixture text with `String.replace`.
6. **S25 + R5: SRS.** All 7 scheduler copies agree on every row of `docs/srs.md`. What remains: 2 textual families, two casing helpers, a three-value `srsStatus` next to a five-value status enum, and catalogues that type a status instead of SRS state.
7. **H3 + S31 + S36: Counts.** Rounded word counts are denominators in Vocabulary and Profile, handwriting counts are typed in two maps and four strings, and `countHanzi` (4 copies) uses a narrower range than the build.
8. **S10 + S11 + S12 + H4: Big copied blocks (unchanged).** Orb ×7, Hanzi Writer setup and inline strokes ×2, and Hanzi Writer is still polled for.
9. **C20 + C21 + L12 + L8: Rules restated inside one screen (unchanged).** WritingRecall stores derived text and a second copy of the Hard threshold; VocabularyReview types its retry limits; `isPic0…4` flags in three screens; `QUIZ_TOTAL = 10` typed in TestMeQuiz.
10. **D6 + D9 + L11: Repo and build hygiene (unchanged).** Stroke data and licence stored twice, three unclosed `open()` calls, no schema validation, no `scripts/tests/`, and `write()` still shaped for the deleted 2021 path.

## Which duplications are acceptable now, and which must become one module

The prototype has no shared imports, so a copy per screen is the only option today. A copy is **acceptable in the prototype** when it is byte-identical or behaviourally identical, and it is a **bug now** when the copies already disagree or break a screen. Everything in this table must be one module or component in the real app (`docs/code-standards.md` §1).

| Duplicated thing | Copies (r6) | Prototype verdict | Real app |
|---|---|---|---|
| `LEVELS` block | 25 | Acceptable: md5-identical, matches `hsk-alignment.md` §2 | `levels` (counts from `levels.json`) |
| `levelById` | 25, 6 spellings, 1 behaviour (throws) | Acceptable. "No level" is `null` everywhere | `levels.byId` |
| `findLevel` / "next level" | 4 + 3 inline (`< maxLevel ? … : null`) | Acceptable: only for optional neighbours | `levels.find`, `levels.next`, `levels.prev` |
| Default and highest level | 19 + 2 session fixtures | Acceptable (same value) | `useProfile()` |
| Unlock sentence for the next level (`unlockRule`) | 5, md5-identical | Acceptable (S39 fixed) | `format.unlockRule` |
| Lock hint for locked levels (`lockHint`) | 7, md5-identical (r7) | Acceptable (S41 fixed in r7) | `format.lockHint` |
| Pass rule words (`passRuleWords`, `hasPassed`, `gapText`, `resultTone`, `scoreOutOf`) | 5 + 3 + 3 + 3 + 2, md5-identical | Acceptable (S39 fixed); same words and colours at HSK 1, 3, 5, 6, 7–9 | `format.passRule`, `format.scoreOutOf`, `theme.resultTone` |
| HSK 7–9 headline (mean section score) and TestMeMockResults' `outOfText` | 2 + 1 | Acceptable (agree today); fold into the block when S41 is done (S42) | `format.scoreOutOf` |
| Pass config (`EXAM_PASS` / blueprint fields) | 6 + 2, one shape, agree at every level | Acceptable | `levels.exam` |
| Pass ratio (`passPctOf`), `scoreTone`, `TONE_*` | 4, 4, 6 / 5 / 6, md5-identical, all called | Acceptable (L14 fixed) | `levels.exam(id).passRatio`, `theme.scoreTone` |
| Last mock attempt fixture (`LAST_MOCK`) | 4, md5-identical | Acceptable (S33 fixed) | `test_results` fixture |
| `mockSectionById` / `findMockSection` | 2 + 1, two lookups in one screen | Acceptable; merge the pair when touching TestMeMockResults (S42) | attempt lookup |
| SRS formula | 7 | Acceptable: identical results on every row of `srs.md` | `srs.schedule` |
| `formatDue` | 7 | Acceptable: identical | `srs.formatDue` |
| `capFirst` / `capitalize` | 3 + 2 | Acceptable: same body | `format.capitalize` |
| Writing rating, needed-help predicate | 2 + 2 | Acceptable: identical | `srs.writingRating` |
| Pinyin search | 3, 2 textual shapes | Acceptable: identical on 15 queries | `pinyin` |
| `fmtDuration` / `fmtTime` | 15 + 3 | Acceptable: same behaviour | `format.duration` |
| Thousands formatting | 4 implementations | Acceptable: same output | `format.count` |
| `plural` | 11, 3 signatures | Acceptable | `format.plural` |
| `SLOW_RATE` | 13 | Acceptable: one value, durations and labels derived | `audio.SLOW_RATE` |
| `fmtRate` | 12, one body | Acceptable | `format.rate` |
| Exam blueprint | 2 full + 10 section slices + 1 transfer slice | Acceptable where identical (all are). The typed pinyin rule and the sentence task's level are S38, Low | exam-format data + `levels.exam` |
| `remainingSeconds` + countdown shape | 14, one body, one shape | Acceptable | `useCountdown` |
| `timerStyle` / `timerColor` + `TIMER_IDLE` | 10 + 3 | Acceptable: thresholds follow the docs; the two reds still differ | `SectionTimer` (thresholds as props) |
| `sectionById` | 10 | Acceptable: identical, throws on unknown id | `levels.exam(id).section(id)` |
| Exam playback machine | 2 + 2 Mock timelines | Acceptable, except the double timeline (C19) | `useExamPlayback` |
| Plays-per-level rule | 3 forms | Acceptable: agree today | `levels.exam(id).listenPlays` |
| Listening clip document | 3 | Acceptable: byte-identical | clip loader |
| Rating and status tones | 4 + 2 maps | Acceptable: identical colours | `theme.ratingTone` / `statusTone` |
| Routing button labels | 6 maps | Acceptable: one wording | `RouteButton` |
| `countHanzi` | 3 + 1 inline | Acceptable among the screens; range differs from the build (S36) | `characters.countHanzi` |
| Essay minimum (`HSK4_ESSAY_MIN_CHARS`) | 3 | Acceptable: one name, one value | exam-format data |
| Item level labels (`ITEM_LEVEL_LABEL`, Mock section headers) | 3 constants + 10 headers, one per item | Acceptable by decision (L13); ListenText states its label twice | `levels.byId(item.level).label` |
| Neural orb | 7 | Acceptable: byte-identical | `NeuralOrb` |
| Hanzi Writer setup, inline strokes | 2 + 2 | Acceptable as a known shortcut | `useHanziWriter`, `strokes.load` |
| Display-name rule, `initialOf` | 2 | Acceptable: identical | `profile` |
| Toast | 5 | Acceptable (durations differ) | `useToast` |
| `MW_PINYIN` | 4, different contents | Acceptable (values agree where they overlap) | from `data/` (measure-word readings) |
| Handwriting counts | 2 maps + 4 strings | Acceptable: correct today | `levels.handwriteCount` from `characters.json` |
| "Recognition-only" predicate | 1 | Fixed (S40) | `characters` |
| UI copies (progress header, tabs, search field, empty state, mi-grid, audio button, transcript line, picker) | 3–12 each | Acceptable | `app/src/ui/` |
| Data build (D6, D9, L11) | | Not prototype work: fix in the repo | |

**Fix now, in order:**
1. **S41:** one `lockHint(level, highest)` in the pass-rule block (shape in S41), used by the nine pickers and their aria labels and toasts, replacing `lockHintFor` and the seven inline wordings; pick one wording for the further-up rows and edit the losing sentence in `docs/account.md:119` or `docs/test-me.md:38,381` in place.
2. **R12:** edit `docs/test-me.md:294,297` and `docs/account.md:118` to the label + value wording; drop "passMark is the same rule standing alone" from the five `passRuleWords` comments and change "§5" to "§7" in the six `EXAM_PASS` comments, all copies together so they stay byte-identical.
3. **S42 + S38 (cheap, same screens):** `mockSectionById` built on `findMockSection`; one `headlineScore` unit used by Profile and TestMeMockResults; the photo-sentence task gets `level: 3` as item data; the Transition pinyin chip reads the blueprint's rule.
4. **L13 + C24:** bind TestMeMockListenText's header to `ITEM_LEVEL_LABEL` (or drop the constant), and give WritingSentence's grammar list a heading chosen by the screen instead of `String.replace`.

Everything else in the table is acceptable until `app/` exists.

---

## Round 7 (re-audit after the simplicity round: commits `8e8a61d`, `edf6506`, `b695051`)

Scope: `git diff 031e5fc HEAD -- design docs` (50 screens touched, 4 renamed `TalkToMeSpeaking*` → `TestMeSpeaking*`, 10 docs), checked against `docs/simplicity-fix-1.md` (the coordinator's rulings) and `docs/code-standards.md`. Findings new in this round are marked **(new, r7)**.

Method (scripts in the scratchpad, not committed):
- Ran every screen's `renderVals()` in Node with a stub `DCLogic` (`dc_check.py`): all 50 screens render, with no hole missing a value and no unused key.
- Extracted every top-level `function` and `var` from every screen at `031e5fc` and at `HEAD`, hashed each one and counted its uses outside its own body. No top-level unit has zero uses. Compared the variant counts before and after to find what forked.
- Checked each shared pass-rule unit against the text in the coordinator's sync script (`passrule.py`) and recomputed, per screen, the set of units the script's own closure rule would include: every copy is byte-identical, each screen carries exactly what it calls, and the block is at the top of each script.
- Listed state keys, handlers, class methods, CSS classes and data fields that nothing reads, before and after, and kept only what the removals created.
- Catalogued every `aria-expanded` control (state name, handler, chevron mechanism, label, height, `aria-controls`) and every `role="dialog"`.
- Rendered TestMe, Profile and TestMeMockResults with `LAST_MOCK` at HSK 3 and HSK 7–9; TestMe at HSK 1, 3 and 7–9 in Full and Mini; TestMeMockIntro with paper and computer delivery. Compared `EXAM_BLUEPRINTS` (TestMe, TestMeMockIntro) and `PAPER_RULES` (TestMeMockTransition) level by level.
- Matched every code identifier the section specs quote against the screens.

### Round 7 summary

| | Fixed | Partly fixed | Still open | Total |
|---|---|---|---|---|
| Findings from rounds 1–6 | 72 | 21 | 17 | 110 |
| New in round 7 | | | 10 (1 Medium, 9 Low) | 10 |
| **All findings** | **72** | **21** | **27** | **120** |

Round 6 stood at 66 fixed, 24 partly fixed and 20 open of 110. The coordinator's six post-round-6 fixes all hold, which closes S41, R12, S42, S38, L13 and C24. The simplicity round removed a lot of code cleanly: there is no unused state, handler, CSS class or top-level unit, and the Listening clip data is still byte-identical in its three copies. What it added is new duplication. The HSK Speaking feedback screen was copied from Talk To Me's feedback screen, and the two copies were then edited separately. Thirteen new disclosure controls are written four different ways. The two exam-blueprint copies now have different shapes.

### Coordinator fixes after round 6: disposition

| Item | Verdict | Evidence |
|---|---|---|
| S41: one `lockHint` in every picker | **Fixed** | 7 copies, md5-identical to the sync script. Every picker row, locked button, notice, aria label and toast calls `lockHint(level, highest, levels)` (`Listening:259,276-277`, `ProfileLevels:211`, `TalkToMe:342,346`, `TestMe:481,531`, `Vocabulary:514,534-535`, `Writing:205,232`, `WritingChoose:493,619`). `grep` finds no other wording of a lock hint. TestMeMockIntro lost its picker this round, so it carries no `lockHint` (8 → 7 copies). ProfileLevels moved " · or placement test" into the locked card, and `docs/account.md:119` matches. |
| R12: `passMark` gone from docs and comments | **Fixed** | No `passMark` in any screen or section spec. All 12 `EXAM_PASS` comments cite §7. Leftovers outside the specs: the sync script still defines a `passMark` unit, and `docs/simplicity-fix-1.md:19` lists it as a shared unit (L17). |
| S42: one section lookup, one headline rule | **Fixed** | `mockSectionById` is built on `findMockSection` (`TestMeMockResults:227-233`). `headlineScore` exists in 2 identical copies, used by `Profile:404` and `TestMeMockResults:297`. One side effect is now visible: see C26. |
| S38: photo-sentence level, Transition chip | **Fixed** | `TestMeWritingFeedback:156` `level: 3`, read for the tab label (`:249`). TestMeMockTransition reads the transfer minutes and the pinyin note from `PAPER_RULES` (`:101-111,157`). |
| L13: ListenText header | **Fixed** | `TestMeMockListenText:31` binds `{{itemLevelLabel}}` from `ITEM_LEVEL_LABEL` (`:106`). |
| C24: no `String.replace` on fixture text | **Fixed in WritingSentence** | No `replace` on fixture text in `WritingSentence` (the three `replace` calls left there clean user input). The pattern came back in `TestMeSpeakingFeedback:260` (`note.replace('{rate}', …)`), filed under S43. |
| `EXAM_PASS` block at the top of each script | **Holds** | 12 copies (TestMeMockIntro dropped it with its picker), all byte-identical, first in each script. |

Shared pass-rule block after the re-sync. Copies per unit: `EXAM_PASS` 12, `TONE_PASS` 6, `TONE_BELOW` 5, `TONE_NEUTRAL` 6, `passPctOf` 4, `scoreTone` 4, `passRuleWords` 5, `hasPassed` 3, `gapText` 2, `resultTone` 3, `scoreOutOf` 2, `unlockRule` 8, `lockHint` 7, `headlineScore` 2. All are byte-identical to the sync script, and no screen carries a unit it does not call. ProfilePreview stopped calling `unlockRule` (its CTA now reads "Unlock via HSK 3 mock" next to `passRuleWords(...).short`), and TestMe stopped calling `gapText`. The re-sync dropped both units cleanly.

### New findings (r7)

#### S43 · Medium · (new, r7) Talk To Me feedback and HSK Speaking feedback are one screen in two copies, and the copies already disagree
`TestMeSpeakingFeedback` is `TalkToMeFeedback` plus a part breakdown (the scripts differ only in the lines below), but two designers edited the two copies separately this round:
- **Data shape:** Talk To Me keeps `GRAMMAR_CHECKS` with a `used` flag and filters it (`TalkToMeFeedback:146-149,207`). The `used: false` row is a placeholder whose note reads "Merged into Fixes to try." HSK Speaking keeps a pre-filtered `GRAMMAR_USED` (`TestMeSpeakingFeedback:168`). The specs then name the same payload three ways: `docs/talk-to-me.md:111-115` has `learnerZh` / `correctedZh` / `explanationEn` / `reasonTag` / `grammarChecks`, `docs/test-me-speaking.md:32` has `wrongZh` / `rightZh` / `note` / `grammarUsed`, and both screens use `wrongZh` / `rightZh` / `note` and a display string in `reason`.
- **Fixture text rewritten at render time:** `TestMeSpeakingFeedback:177-178` stores `{rate}` inside the note text and `:260` replaces it, which is the C24 pattern. Talk To Me puts the rate in markup next to a fixed note (`TalkToMeFeedback:89`).
- **The same section looks different:** "Practise saying these" and "Grammar used" toggle with a "Show / Hide" text label in Talk To Me (`TalkToMeFeedback:83-85,107-109,272,277`) and with a rotating chevron in HSK Speaking (`TestMeSpeakingFeedback:100-105,126-128,312,317`). The state is `practiceOpen` / `grammarOpen` in one and `showPractice` / `showGrammar` in the other. The tone caveat is a sentence inside the open panel in one, and a line on the button in the other.
- **Fix now:**
  - Pick one payload: `fixes[]` `{ id, wrongZh, wrongPy, rightZh, rightPy, note, grammarId }`, `grammarUsed[]` (only patterns used cleanly), and `practicePhrases[]` `{ id, word, pinyin, reasonTag, note }`, with one `REASON_LABELS` map for `reasonTag`. Edit both specs in place to it.
  - Delete the `used: false` row and the filter.
  - Make the Fixes, Practise, Grammar and Save-words blocks (markup and their `renderVals` lines) byte-identical in the two screens, using the Disclosure shape in S44.
  - In the app this is one `ConversationFeedback` component in `ui/`: two features use it, and a feature never imports from another.
- **Why Medium:** it is the S39 pattern, one piece of UI in two copies that already disagree, and the move to Test Me will keep both screens alive.

#### S44 · Low · (new, r7) The disclosure pattern is written four ways in 13 new controls
Every new "behind a tap" control meets rule 5 of `docs/simplicity-fix-1.md`: it is at least 44 px tall, has `aria-expanded` and starts collapsed (`TalkToMeLive` changed `tipOpen` to `false`). But the same pattern is written four ways:
- **State:** `xOpen` (`breakdownOpen`, `charsOpen`, `ratingsOpen`, `upcomingOpen`, `practiceOpen`, `grammarOpen`, `tipOpen`) or `showX` (`showParts` ×2, `showSkills`, `showRubric`, `showPractice`, `showGrammar`, `showEnglish`). Profile alone uses the functional `setState` (`Profile:343`).
- **Chevron:**
  - A rotate string under six names (`breakdownChevron`, `partsChevronRot`, `skillsChevron`, `partsChevron`, `rubricRot`, `upcomingArrow`).
  - A swapped SVG path in two screens (`charsArrowPath` `VocabularyLearn:427`, `ratingsArrowPath` `VocabularySummary:199`).
  - No chevron, and a text label instead: "Show / Hide" (`TalkToMeFeedback:272,277`), "Why? / Hide" (`TalkToMeLive:335`), "Show English / Hide English" (`ListeningReview:370`).
- **Label:** fixed (`Part breakdown`, `By skill`), counted (`Upcoming (n)`), or swapped ("View breakdown" / "Hide breakdown" and a chevron at the same time, `Profile:447-448`).
- **Missing everywhere:** no control has `aria-controls`.
- **Prototype verdict:** the different state names are acceptable, since the behaviour is identical. The different visuals for one section are not (S43). Use the shape now in `docs/code-standards.md` §1 (`Disclosure`) whenever a screen is touched: `<name>Open: false`, `toggle<Name>`, `<name>Chevron: open ? 'rotate(180deg)' : 'none'`, a fixed label with an optional count, one chevron path, and `aria-controls`.
- **App:** one `Disclosure` component.

#### S45 · Low · (new, r7) The two exam-blueprint copies forked in shape, and one total is formatted four ways
- **Two shapes:** the blueprint was 2 identical copies at `031e5fc`. Now TestMe keeps `{ transferMin, ibtOnly, sections, miniSections }` (`TestMe:304-398`), and TestMeMockIntro keeps `{ listenPlays, transferMin, computerOnly, pinyinRule, pinyinDetail, sections[].approx }` (`TestMeMockIntro:118-187`). One flag has two names (`ibtOnly` / `computerOnly`).
- **The values agree** at all 7 levels, checked in Node: section items and minutes, `transferMin`, the paper flag, and the pinyin rule against `PAPER_RULES.readingPinyin`.
- **A stale comment:** `TestMeMockTransition:100` says its table holds "the same values as `EXAM_BLUEPRINTS[n]`.transferMin and .pinyinRule in TestMe", but TestMe no longer has `pinyinRule`.
- **One total, four formats:** TestMe formats the same total three ways in one `renderVals`. `mockOneLine` always prints "~" ("70 questions · ~78 min"), `fullSub` prints it only at HSK 7–9 ("70 questions · 78 min"), and `miniSub` always prints it (`TestMe:469-471`). TestMeMockIntro is a fourth (`:238`, "~", transfer only on paper).
- **Fix now:**
  - One superset shape with one name, `computerOnly`, byte-identical in both screens.
  - One `examSummary(secs, transferMin)` used by `mockOneLine`, `fullSub`, `miniSub` and `totalInfo`.
  - Fix the Transition comment.
- **App:** `levels.exam(id)`.

#### S46 · Low · (new, r7) The HSK Speaking blueprint is typed as prose
`SPEAKING_BLUEPRINTS` (`TestMe:399-407`) stores each level's parts, minutes and part names as one display string ("3 parts · ~15 min · Listen & repeat, Pictures, Questions"), plus a title and a note per level. The same facts are in `docs/test-me-speaking.md` §3.1, and the part names are typed again in the TestMeSpeaking* headers and step navigation.
- **Fix:** structured data, `{ hasTest, parts: [{ name, minutes }] }`, with the summary joined from it.
- **App:** `levels.exam(id).speaking` (`null` at HSK 1–2), from the same exam-format data as the written exam.

#### C26 · Low · (new, r7) The shared `scoreOutOf` says "est." while every screen now says "Estimated" once
The simplicity rule is "Estimated" once per score. At HSK 7–9 the shared unit returns `'Band est.'`, so:
- TestMe renders "Band est. · Estimated" (`TestMe:561`).
- Profile renders "Band est." next to the badge "Band estimate" (`Profile:435-436`).

Both were rendered in Node with `LAST_MOCK` at HSK 7–9. At the default HSK 3 fixture the lines are right ("168 / 300 · Estimated").
- **Fix:** `scoreOutOf` returns `'Band'` when there is no maximum score. Change the unit in the sync script and re-sync both copies. `passRuleWords(...).met` ("Band estimate") stays, because it is the rule's word, not a caveat.

#### C27 · Low · (new, r7) WritingChoose states the recognition-only prune twice and the status names three times
- **The prune, twice:** `resetAllFilters` (`WritingChoose:438-444`) repeats `toggleRecog`'s four-line prune (`:445-455`). Extract `withoutRecogOnly(picked)` and call it from both.
- **The status names, three times:** in the new `STATUS_NAMES` for aria labels (`:291`), in the filter labels (`:526-530`), and in the legend markup ("Mistake", "Due", "Mastered", `:234-237`).
- **Fix:** one `STATUS_DEFS` list (`id`, `label`, `aria`, dot colour) that feeds all three.
- **App:** `StatusTag`, with `theme.statusTone`.

#### L15 · Low · (new, r7) Data the removals left unread
**To delete now:**
- `PICTURE_ITEMS[].tag` (`TestMeSpeakingPicture:230-234`) and `QUESTIONS[].topic` (`TestMeSpeakingQuestions:92-93`): the topic chips are gone. The spec calls the picture field `topic`.
- The `used: false` row in `GRAMMAR_CHECKS` (S43).

**Acceptable as fixture shape** (they mirror the documented data model):
- `strokes` on all 61 `ALL_CHARS` entries (`WritingChoose:317-`, `docs/writing.md:139`). In the app the count comes from `characters`.
- `measureWords` (55), `separable` (6) and `newSenseAt` (2) on the Vocabulary lists: the browse rows no longer show them, but they are `Word` fields that VocabularyLearn reads.
- `measureWords` in VocabularySummary, `topic` in VocabularyReview, and every `grammarId` / `grammarIds` (kept by decision, `docs/simplicity-fix-1.md` rule 1).

**Nit:** `hintPractice: ''` in two of the three questions of each Listening clip copy (`ListeningQuiz:133,151` and the same lines in Player and Review), guarded by a new `hasHint`. Use `null`, the "no value" convention.

#### L16 · Low · (new, r7) Fixtures that stand in for inherited session state are named and documented four ways

| Screen | Constant | Comment | In the spec |
|---|---|---|---|
| ListeningQuiz | `EXAM_MODE` (`:108`) | yes | `docs/listening.md:48` |
| TestMeMockWriteChar | `DELIVERY_MODE` (`:121`) | yes | `docs/test-me.md:132` |
| TestMeMockTransition | `MOCK_LEVEL` (`:110`) | yes | — |
| TestMeResults | `QUIZ_LEVEL` (`:152`) | yes | — |
| TestMeMockIntro | `DEFAULT_LEVEL` (`:116`, "level comes from TestMe") | yes | "inherited", no name |
| TestMeSpeakingFeedback | `SPEAKING_LEVEL` (`:160`) | no | spec has a session `level` |

- **TestMeMockIntro's constant names the wrong thing:** `DEFAULT_LEVEL` is an inherited value, and Transition calls the same session value `MOCK_LEVEL`.
- **Missing fixtures:**
  - TestMe's Full / Mini choice has nowhere to arrive. TestMeMockIntro always renders "Full Mock" and the full blueprint (`:30`), and dropped `miniSections` this round.
  - The other three TestMeSpeaking* screens type "HSK Speaking 3" in their headers (`TestMeSpeaking:28,37`, and the same lines in Picture and Questions).
  - TalkToMeLive types the topic in its markup, "Ordering food · 点菜和外卖 … HSK 3 · 01:24" (`:29-30`), and its title disagrees with the launcher's topic data ("Ordering food & takeout", `TalkToMe:201`). The free-chat header the spec describes ("小雅 · HSK 3") cannot be shown. `TalkToMeFeedback:25` types the topic too.
- **The level typed twice:** TalkToMe types the level as `level: 3, help: LEVEL_META[3].recHelp` (`:305`) next to the file's own `HIGHEST_UNLOCKED`.
- **Fix now:**
  - Name every such constant after the session field it stands for and give it a `// session fixture: set by <Screen>` comment: `MOCK_LEVEL` and a new `MOCK_LENGTH = 'full'` in TestMeMockIntro (title and sections from it), `SPEAKING_LEVEL` in all four TestMeSpeaking* screens (header "HSK Speaking " + level), and `TOPIC_ID` in TalkToMeLive and TalkToMeFeedback (`null` = free chat), with the title read from a topic record shaped like TalkToMe's.
  - List each one in its section spec, as `docs/listening.md` does for `EXAM_MODE`.
  - The rule is now in `docs/code-standards.md` §6.

#### L17 · Low · (new, r7) The master copy of the shared block lives outside the repo, and its inclusion rule can inject dead code
- **Outside the repo:** the byte-identical block in 12 screens is regenerated from `passrule.py` in a session scratchpad, which a reboot clears.
- **A deleted unit is still there:** the script still defines `passMark`, which R12 deleted from every screen.
- **The inclusion rule matches local names:** a screen gets a unit if the unit's name appears anywhere in its code, so it also matches local variables. Running the script on VocabularyReview would add 5 dead units (`TONE_PASS`, `TONE_NEUTRAL`, `passRuleWords`, `hasPassed`, `gapText`), because that screen has a local `var gapText` for its gap-fill (`VocabularyReview:524,575`). This was checked with the script's own `strip` / `used` functions. Today the coordinator runs it on a hand-picked list, so no screen is affected.
- **Fix now:**
  - Commit the script, for example as `scripts/design/sync_shared_block.py`, and remove `passMark` from it.
  - Include a unit only when a screen calls it (`\bname\(`) or reads it as a value, or use an explicit `// @shared pass-rule` marker per screen.
  - Rename VocabularyReview's local to `gapFillText`.
  - The coordinator should also drop `passMark` from `docs/simplicity-fix-1.md:19`. That file is outside this reviewer's edit scope.

#### R13 · Low · (new, r7) Specs that no longer match the screens
- **Feedback payload:** `docs/talk-to-me.md:111-115` and `docs/test-me-speaking.md:32` name it differently from each other and from the code (S43).
- **Picture items:** `docs/test-me-speaking.md:30` specifies `imageAsset`, `topic` and `targetGrammarIds[]`. The code has `tag`, `aria` and no grammar ids (`TestMeSpeakingPicture:230-234`).
- **Session level:** `docs/test-me-speaking.md:27` specifies a session `level`, but only the feedback screen has one (L16).
- **Mic denial:** `docs/test-me-speaking.md:20` relies on `TalkToMeMicDenied` for microphone denial, but that screen's exits go only to `TalkToMe.dc.html` and `TalkToMeLive.dc.html`. A learner denied during HSK Speaking would land in Talk To Me. Either the spec names a return target, or the screen takes one (a `RETURN_TO` session fixture).
- **Mini Mock:** `docs/test-me.md:122` keeps the Full / Mini choice on TestMe, but `:123` describes an Intro that inherits only the level (L16).
- **`docs/code-standards.md` §1** listed screens that lost their tabs, pickers or toasts this round. Edited in place this round.

### Which new duplications are acceptable

| Duplicated thing | Copies | Prototype verdict | Real app |
|---|---|---|---|
| Disclosure toggle, chevron and label | 13 controls, 4 shapes | Acceptable where the behaviour is identical; converge on the `Disclosure` shape when a screen is touched; **fix now** in the two feedback screens (S43) | `ui/Disclosure` |
| Feedback blocks (Fixes, Practise, Grammar used, Save words) | 2 screens, already different | **Fix now (S43)** | `ui/ConversationFeedback` |
| Exam blueprint | 2 full copies in 2 shapes + `PAPER_RULES` + 10 section slices | Values agree; **fix the shape now (S45)**, since an identical shape is what makes the copies checkable | `levels.exam(id)` |
| "N questions · M min" formatter | 4 inline | **Fix now (S45)**, cheap | `format` |
| HSK Speaking blueprint | 1 prose table | Acceptable as the single copy; structure it (S46) | `levels.exam(id).speaking` |
| Bottom sheets (`role="dialog"`) | 6 in 4 screens | Acceptable. The two TalkToMe sheets lack `aria-modal` (`TalkToMe:62,92`), which Profile, SignIn and WritingChoose have; add it | `ui/Sheet` |
| Listening `CLIP` document | 3, byte-identical after the edits | Acceptable | clip loader |
| Shared pass-rule block | 14 units, 2–12 copies, byte-identical | Acceptable; commit the master (L17) | `format`, `theme`, `levels` |
| `LAST_MOCK` | 4, identical apart from a comment | Acceptable | `test_results` fixture |
| Session fixtures | 6 names, 4 conventions | **Fix now (L16)**, renames only | session state |

**Fix now, in order:**
1. **S43:** one feedback payload in both specs, `GRAMMAR_CHECKS` reduced to `grammarUsed`, no `{rate}` replace, byte-identical feedback blocks in TalkToMeFeedback and TestMeSpeakingFeedback.
2. **L17:** commit the sync script, drop `passMark`, include units by call rather than by name, rename VocabularyReview's `gapText`. Then **C26** through it: `scoreOutOf` → `'Band'`.
3. **S45:** one blueprint shape (`computerOnly`), one `examSummary`, fix the Transition comment.
4. **L16 + R13:** rename the session fixtures, add `MOCK_LENGTH`, `SPEAKING_LEVEL` and `TOPIC_ID`, and edit the specs in place.
5. **C27, L15, S46, S44:** whenever those screens are touched next.

## Round 8 (re-audit of the fix round and the product owner's features: commits `19a052d`, `9c8e64c`, `cfa40f9`)

Scope: `git diff 6a9ae64 HEAD -- design docs scripts` (31 screens touched, 2 new: `VocabularyQuiz`, `VocabularyQuizResults`; 7 docs; `scripts/dc_check.py` added). Checked against `docs/code-standards.md` (§6 included) and the round-7 findings. Findings new in this round are marked **(new, r8)**. Rounds 1–6 findings were not re-audited and are carried over unchanged.

Method (scripts in the scratchpad, not committed):
- `python3 scripts/dc_check.py design/*.dc.html`: all 52 screens render with no hole missing a value and no unused key. `python3 scripts/passrule.py --check design/*.dc.html` exits 0; a copy of `TestMe` with one `passScore` changed makes it exit 1 and name the file, so the check really detects drift.
- Extracted every top-level `var` / `function` from every screen at `6a9ae64` and at `HEAD`, hashed each one and compared copies and variants per name.
- Loaded each changed screen in Node with the stub `DCLogic`, fake `setTimeout` / `clearTimeout` and a fake `matchMedia`, and drove it through its handlers: TalkToMeLive's starter cycle (typing, hold, mute, unmute, pick, unmount, reduced motion, and the same run with `setState` deferred until the handler returns, as React batches it), the whole VocabularyQuiz round (both directions, double tap, switching on question 1, mid-round and on the last question), TestMeMockIntro at HSK 1, 3 and 7 in Full and Mini, TestMe at HSK 1, 2, 3 and 7, TalkToMeMicDenied with `MIC_ORIGIN = 'speaking'`, TalkToMeOffline and TalkToMeFeedback with `TOPIC_ID = 'dining'`, TestMeSpeakingFeedback at `SPEAKING_LEVEL = 7`.
- Diffed the markup and scripts of TalkToMeFeedback and TestMeSpeakingFeedback line by line.
- Checked every `QUIZ_QUESTIONS` option (60 words) against `data/hsk/2025/` for word, level and pinyin, and every `CONVERSATION_STARTERS` line by longest-match segmentation against the words of levels `1..N`.
- Catalogued every `aria-expanded` control and every `role="dialog"`, and checked every `href` and `canvas.json` reference against the files on disk.

### Round 8 summary

| | Fixed | Partly fixed | Still open | Total |
|---|---|---|---|---|
| Findings from rounds 1–6 (carried over) | 72 | 21 | 17 | 110 |
| Findings from round 7 | 9 | 1 | 0 | 10 |
| New in round 8 | | | 7 (2 Medium, 5 Low) | 7 |
| **All findings** | **81** | **22** | **24** | **127** |

The fix round did what round 7 asked. The two feedback screens now share one payload and byte-identical blocks, the exam blueprint is one shape in two identical copies with one `examSummary`, every disclosure follows §6.3, every session fixture follows §6.2, and the pass-rule master is in the repo with a working `--check`. The new code is mostly clean too: the quiz fixture is right word by word, the starter cycle releases every timer on mute, pick and unmount, and nothing new is unused. What this round adds is smaller: the starter cycle reads `this.state` straight after `setState`, the specs give the quiz's schedule change two different triggers, and the Talk To Me session (topic, mode, elapsed time) is looked up and typed in several places.

### Round-7 findings: disposition

| Finding | Verdict | Evidence |
|---|---|---|
| S43: one feedback in two copies | **Fixed** | Both specs name one payload: `fixes[]`, `grammarUsed[]`, `practicePhrases[]` with `REASON_LABELS` (`docs/talk-to-me.md:124-128` and `docs/test-me-speaking.md:34-38` agree with each other and with both screens). `GRAMMAR_CHECKS`, the `used: false` row and the `{rate}` replace are gone (`grep` finds none). The Fixes, Practise, Grammar and Save-words markup is identical line for line (`TalkToMeFeedback:37-124` = `TestMeSpeakingFeedback:57-144`), and so are the `renderVals` lines that feed it, apart from `fixCount: fixes.length` against `FIXES.length` (`:289` / `:312`), which give the same number. `REASON_LABELS` is md5-identical in both. |
| S44: four disclosure shapes | **Fixed** | All 19 disclosure controls now use `<name>Open`, `toggle<Name>`, `<name>Chevron: open ? 'rotate(180deg)' : 'none'`, the one path `M6 9l6 6 6-6`, a fixed label (Profile now says "View breakdown" in both states), `aria-controls` with a matching `id`, and a button at least 44 px tall. The swapped SVG paths (VocabularyLearn, VocabularySummary) and the "Show / Hide" labels are gone. The five level-picker menus (Listening, TestMe, Vocabulary, Writing, WritingChoose) still have no `aria-controls`; they are `LevelPicker`, not `Disclosure`, and were not in S44. |
| S45: blueprint forked, total formatted four ways | **Fixed** | `EXAM_BLUEPRINTS` is one superset shape (`listenPlays`, `transferMin`, `computerOnly`, `pinyinRule`, `pinyinDetail`, `sections[].approx`, `miniSections`), md5-identical in TestMe and TestMeMockIntro. `examSummary` is md5-identical in both and feeds `mockOneLine`, `fullSub`, `miniSub` and `totalInfo`; rendered: HSK 3 "70 questions · ~78 min" / "20 questions · ~20 min", HSK 7 "91 questions · ~200 min". The Transition comment now names both screens (`TestMeMockTransition:100`). `PAPER_RULES` stays as an accepted third copy; its values still match at all 7 levels. |
| S46: speaking blueprint as prose | **Partly fixed** | `SPEAKING_BLUEPRINTS` is `{ hasTest, minutes, parts[] }` and `speakingSummary` joins it (`TestMe:414-422`). Two things are left. First, the part names exist in three vocabularies: "Listen & repeat, Pictures, Questions" (TestMe), "1 · Repeat / 2 · Picture / 3 · Questions" typed in the step navigation of the three `TestMeSpeaking*` screens (`:38-40`), and "Part 2 · Describe a picture" in `PART_CHECKS` (`TestMeSpeakingFeedback:174-176`). The navigation also ignores `SPEAKING_LEVEL`: at HSK 4–6 Part 1 is "Listen & retell" in TestMe but still "Repeat" on the screens. Second, the coordinator decided that parts carry no minutes, but `docs/code-standards.md` §1 (`levels`) still says "the HSK Speaking parts with their names and minutes". That sentence is the coordinator's to change (see R15). |
| C26: "Band est." | **Fixed** (by the coordinator in `6a9ae64`) | `scoreOutOf` returns `'Band'` (`scripts/passrule.py:59`), and both copies are in sync. |
| C27: WritingChoose prune and status names | **Fixed** | `withoutRecogOnly` is called from `resetAllFilters` and `toggleRecog`. `STATUS_DEFS` feeds the legend (`statusLegend`), the filter labels and the aria labels; `STATUS_DOTS` and `STATUS_NAMES` are gone. |
| L15: unread data | **Fixed** | `PICTURE_ITEMS[].tag` and `QUESTIONS[].topic` are gone, and the spec now lists `{ id, bg, border, aria }` and `{ id, prompt }` (`docs/test-me-speaking.md:32-33`). `hintPractice` is `null` in all three clip copies, read through `hasHint: qHint !== null`. `CLIP` is still md5-identical in ListeningQuiz, ListeningPlayer and ListeningReview. |
| L16: session fixtures | **Fixed** | `MOCK_LEVEL`, `MOCK_LENGTH` (TestMeMockIntro, which now renders "Full mock" / "Mini mock" and the mini sections from it), `SPEAKING_LEVEL` (all four `TestMeSpeaking*` screens), `TOPIC_ID` and `SESSION_LEVEL` (TalkToMeLive, TalkToMeOffline, TalkToMeFeedback), `MIC_ORIGIN`, `SAVED_TURNS`, `QUIZ_RESULT`, `DELIVERY_MODE`, `QUIZ_LEVEL`: each has the §6.2 comment and is named in its spec (`docs/test-me.md:168-172`, `docs/talk-to-me.md:58-61,101`, `docs/vocabulary.md:217`). TalkToMe's state starts from `HIGHEST_UNLOCKED` instead of a typed `3`. Two session values are still typed outside the convention: see L18 and C30. |
| L17: master copy outside the repo | **Fixed** (in `6a9ae64`) | `scripts/passrule.py` is committed, `passMark` is only in its `LEGACY` strip list, function units match as calls (`name(`), tables as names, and `--check` exits 1 on drift (tested above). VocabularyReview's local is `gapFillText`. `docs/simplicity-fix-1.md` no longer mentions `passMark`. |
| R13: stale specs | **Fixed** | Payload names, picture items, the session level, Mini Mock and microphone denial all match the code now. `TalkToMeMicDenied` takes `MIC_ORIGIN` through a `MIC_ORIGINS` table and throws on an unknown origin; with `'speaking'` it renders "Back to Test Me", `TestMe.dc.html` and retry `TestMeSpeaking.dc.html`, as `docs/test-me-speaking.md:21` says. |

Byte-identity claims checked this round (md5 of each top-level unit): `EXAM_BLUEPRINTS` 2 copies, `examSummary` 2, `speakingTitleOf` 5, `REASON_LABELS` 2, `TOPICS` 3, `CLIP` 3, `LEVELS` 20, `mountNeuralOrb` 7, and the pass-rule block (`EXAM_PASS` 12, `TONE_PASS` 6, `TONE_BELOW` 5, `TONE_NEUTRAL` 6, `passPctOf` 4, `scoreTone` 4, `passRuleWords` 5, `hasPassed` 3, `gapText` 2, `resultTone` 3, `scoreOutOf` 2, `unlockRule` 8, `lockHint` 7, `headlineScore` 2): each is one variant. VocabularyQuiz copied `levelById` and `LETTERS` from ListeningQuiz, so it adds a copy to an existing variant and no new variant.

Content claims checked this round: all 60 `QUIZ_QUESTIONS` options exist in `data/hsk/2025/` at the level their question states, with the same pinyin, and the answer levels are 11 × HSK 3, 2 × HSK 2, 2 × HSK 1, as the comment and `docs/vocabulary.md` say. The four `QUIZ_RESULT` rows match their quiz answers. Every character of every `CONVERSATION_STARTERS` line is covered by a longest-match segmentation into words of levels `1..N`. This shows that no character falls outside the level; it does not show that the segmentation is the natural one.

### New findings (r8)

#### C28 · Medium · (new, r8) The starter cycle reads `this.state` right after `setState`, so with batched updates it freezes after unmute
`toggleMute` (`TalkToMeLive:413-421`) sets `mode` and then calls `startStarterCycle(this.state.starterIdx, nextMode)`. The second argument exists because `this.state.mode` may still be `'muted'` at that point, and `startStarterCycle` uses it for its first check (`:439-440`). But `startStarterCycle` then calls `stepStarterType` in the same call stack, and that method reads `this.state.mode` again (`:460`). If `setState` is applied after the handler returns, as React batches it, that read still sees `'muted'` and the method returns without scheduling anything.
- **Run in Node with a deferred `setState`:** mount, type 3 characters, mute, unmute. The starter area shows "说" with a blinking caret, pinyin and English at opacity 0, and no timer is pending. Five seconds later nothing has changed. With the synchronous stub the same steps resume typing, which is why `dc_check.py` and the coordinator's checks pass.
- **What else is right:** every timer is cleared on mute, on pick and in `componentWillUnmount` (0 pending after each); reduced motion shows whole starters every 3.5 s with no caret; a topic session schedules nothing.
- **Why Medium:** it is patch-on-patch. A parameter was added for one of the two reads of the same value, and whether the screen works depends on a runtime detail the prototype does not control. The app's `useEffect` version would hit the same stale read.
- **Fix:** decide "may the cycle run" in one place, from values passed in or from the state the timer callback sees: `canCycle(st) = !topic && !st.pickedStarter && st.mode === 'user'`. Start the cycle only from `componentDidMount` and from the timer callbacks, and have `toggleMute` change only `mode`, with the cycle (re)started when `mode` becomes `'user'` (in the app, an effect on `mode`). Rule added as `docs/code-standards.md` §6.6.

#### R14 · Medium · (new, r8) The specs give the quiz's schedule change two different triggers
- `docs/srs.md:53` and `docs/vocabulary.md:125` say a missed word *gets* `dueAt = now`, and the results screen tells the learner "missed words are due today" whatever they tap next (`docs/vocabulary.md:127`, `VocabularyQuizResults` `srsRuleLine`).
- `docs/vocabulary.md:234` says that tapping **Review these** "marks missed `review_items` due today (`due_at = min(due_at, now)`) and opens `VocabularyReview`".
- If the write happens only on that tap, a learner who taps **Play again** or **Done** is told the words are due today when they are not. If it happens when the round ends, `:234` describes a second write that does nothing.
- **Why Medium:** this is a scheduling rule, the thing `srs` exists to keep in one place, and the two readings give different schedules.
- **Fix:** one trigger. The text of the results screen implies "when the round is completed (the results screen opens)". Say so in `docs/srs.md:53`, edit `docs/vocabulary.md:234` in place so **Review these** only navigates, and keep `:126` (leaving mid-round writes nothing). The test cites `docs/srs.md`, Vocabulary Word quiz.

#### S47 · Low · (new, r8) The Talk To Me session is looked up four times, with silent fallbacks
- `TOPIC_ID ? TOPICS.find(…) || null : null` appears twice in TalkToMeLive (`:438`, `:507`), and once each in TalkToMeOffline (`:200`) and TalkToMeFeedback (`:227`). Each screen then picks its content with `X[modeKey] || X.free` (`TRANSCRIPTS`, `HELP_BY_MODE`, `SAVED_TURNS`, `TAKEAWAYS`, `FIXES_BY_MODE`).
- The launcher offers 20 topics, and these screens know one (`dining`). An unknown id silently becomes a free chat, while `levelById` next to it throws on an unknown level.
- The header (title line plus `headerSub`) is the same expression and almost the same markup in Live and Offline.
- The starter list is looked up as `CONVERSATION_STARTERS[levelById(SESSION_LEVEL).level] || []` four times (`:423`, `:441`, `:459`, and in `renderVals`). The `|| []` and `!list.length` guards are dead for a table that has 7 starters at every level, and so is `len >= 0` in `stepStarterType` (`:464`), which is never called with a negative length.
- **Fix now:** one `topicById(id)` that returns `null` for `null` and throws for an unknown id, one `modeKey`, no `|| X.free` fallback, and one top-level `STARTERS = CONVERSATION_STARTERS[levelById(SESSION_LEVEL).level]` without the dead guards.
- **App:** one `useTalkSession()` in `features/talk` that every Talk To Me screen reads.

#### S48 · Low · (new, r8) Half of the Talk To Me feedback is keyed by mode, and the other half is shared by both modes
TalkToMeFeedback keys `TAKEAWAYS` and `FIXES_BY_MODE` by `free` / `dining`. `GRAMMAR_USED`, `PRACTICE_PHRASES` and `FEEDBACK_WORDS` are one list for both modes, so the free chat shows dining notes such as "Understood and answered the drink choice naturally" (`:161-163`). The free and dining `fix1` rows are also the same row typed twice.
- **Fix:** one `FEEDBACK_BY_MODE[mode] = { takeaway, fixes, grammarUsed, practicePhrases, words }`, which is the documented `ConversationFeedback` payload once per conversation. TestMeSpeakingFeedback keeps one payload with the same keys.

#### C29 · Low · (new, r8) TalkToMeLive keeps state that is derivable or has two encodings
- `pickedStarter` stores a copy of the starter object, which is always `list[starterIdx]` at the moment of the tap (`:427`). Store `starterPicked: true` (or the id) and read the starter from the list.
- `reducedMotion` (`:407`, `:447`, `:454`) mirrors `matchMedia` once per cycle, with no `change` listener. "Show the whole starter" is encoded twice: as `typedLen: -1` and as `reducedMotion: true`. `starterComplete` and `showCaret` (`:518-521`) have to read both.
- `tipOpen` is one boolean shared by every turn's tip (`:412`), while each tip gets its own `aria-controls`. With a second tip in a transcript, both would open together. Use `tipOpenId`.

#### C30 · Low · (new, r8) VocabularyQuiz: derivable state, and a queued direction with nowhere to go
- `answeredCount` (`:294`, `:337`) is always `idx + (picked === null ? 0 : 1)`. Derive it.
- On the last question a tap on the other direction shows "Applies to your next round" (`:367`), and `docs/vocabulary.md` §5.5 says **Play again** then starts in it. But nothing carries `nextDir` out of the screen, and `VocabularyQuiz` always starts at `'zh-en'` (`:289`). Either add a `QUIZ_DIRECTION` session fixture (§6.2) read by the quiz, or drop the promise from the note and the spec.
- The rule "switching before answering question 1 applies immediately" (`:310`) has a side effect. A learner who has seen 地图 and four English glosses can switch, see "map" above four hanzi, and know the answer. Questions 2–15 avoid this by queueing the switch. This is low-stakes practice, but the spec should say whether that is intended.
- **Nit:** the 1200 ms "Playing…" timeout is typed in two screens (`VocabularyQuiz:327`, `VocabularyQuizResults:131`), next to `BASE_AUDIO_MS = 1600` elsewhere. In the app both are `useAudio`.

#### L18 · Low · (new, r8) Elapsed time is session data typed as display strings in two formats
- `ELAPSED_TIME = TOPIC_ID ? '01:24' : '00:08'` (`TalkToMeLive:176`) is a fixture that branches on another fixture.
- `ELAPSED_TIME = '02:18'` (`TalkToMeOffline:88`) and `DURATION_LABEL = '3m 40s'` (`TalkToMeFeedback:145`) are the same session value in two formats. None of them has the §6.2 comment, and the takeaway text types it a third time ("Nice 4-minute chat").
- The spec's state is `elapsedSeconds` (`docs/talk-to-me.md:113`).
- **Fix:** `ELAPSED_SEC` as a number with `// session fixture: set by TalkToMeLive.dc.html` where it is inherited, and one formatter (`format.duration`).

#### R15 · Low · (new, r8) Specs and standards that no longer match
- **Standards:** `docs/code-standards.md` §1 `levels`: "the HSK Speaking parts with their names and minutes". The coordinator kept only the documented total (S46). This reviewer may add rules to that file but not rewrite a module's contents, so the coordinator should change the sentence.
- **Vocabulary spec:** `docs/vocabulary.md` §5.5 promises that **Play again** starts in the queued direction (C30).
- **Speaking spec:** `docs/test-me-speaking.md:28` says every part-navigation label derives from `speakingTitleOf`. Only the navigation's `aria-label` does; the visible part names are typed (S46).

#### Nits (not counted)
- **ListeningReview:** "missed only" is guarded twice, in the handler (`showMissed`) and in the render (`hasMissed && st.missedOnly`). The render guard alone is enough.
- **TestMeSpeakingFeedback:** the summary sentence "Clear answers in Parts 1 and 3 — add time or weather details in Part 2." is typed in markup next to the `PART_CHECKS` it restates.
- **Page titles:** the `<title>` of the four `TestMeSpeaking*` screens says "HSK Speaking 3" whatever `SPEAKING_LEVEL` is.
- **VocabularyQuizResults:** it says "Nice work!" at 0 / 15.
- **ListeningReview:** the CTA reads "Next clip" on a perfect score but links to the clip list.

### Which new duplications are acceptable

| Duplicated thing | Copies | Prototype verdict | Real app |
|---|---|---|---|
| Feedback blocks | 2 screens, identical | Acceptable | `ui/ConversationFeedback` |
| `speakingTitleOf` | 5, identical | Acceptable | `format` / `levels` |
| `EXAM_BLUEPRINTS`, `examSummary` | 2 each, identical | Acceptable | `levels.exam(id)`, `format.examSummary` |
| Dining topic record | 4 (TalkToMe's `TOPICS_BY_LEVEL[3]` row + 3 `TOPICS`) | Acceptable as fixture | `topics` data |
| Opening line and dining turns | `TRANSCRIPTS` (Live), `SAVED_TURNS` (Offline), `HELP_BY_MODE` gloss | Acceptable as fixture; they agree | session transcript |
| Topic lookup, mode key, header | 4 lookups, 2 headers | **Fix now (S47)**, cheap | `features/talk` session hook |
| `levelById`, `LETTERS` in VocabularyQuiz | +1 copy each of an existing variant | Acceptable | `levels`, `ui/QuizOption` |
| "Playing…" timeout | 2 literals | Acceptable until `useAudio` | `useAudio` |

**Fix now, in order:**
1. **C28:** one guard for the starter cycle, no reads of `this.state` straight after `setState`, and re-run the deferred-`setState` check.
2. **R14:** one trigger for the quiz's schedule change, in `docs/srs.md` and `docs/vocabulary.md`.
3. **S47 + S48:** `topicById` that throws, one `modeKey`, one starter list, and one feedback payload per mode.
4. **L18, C29, C30:** elapsed time as a number fixture, drop the derivable state, and decide the queued direction.
5. **S46 remainder + R15:** one list of part names per level feeding TestMe, the step navigation and `PART_CHECKS`, and the coordinator's sentence in §1.

## Round 9 (session handoff and HSK 1–3 content: commits `86239d9`, `ccf7587`)

Scope: `git diff 1aafc4e..HEAD` (44 screens touched, 7 docs, `scripts/passrule.py`, five new section masters in `scripts/units/`). Checked against `docs/code-standards.md` (all of it, §6 rules 1, 2, 5, 6, 7 and 8 in detail) and the round-8 findings. Findings new in this round are marked **(new, r9)**. Rounds 1–7 findings were not re-audited and are carried over unchanged.

Method (scripts in the scratchpad, not committed):
- `python3 scripts/passrule.py --check design/*.dc.html` exits 0, and `python3 scripts/dc_check.py design/*.dc.html` reports all 52 screens `ok`, with no missing and no unused render key.
- Imported `scripts/passrule.py` and ran `synced()` and `used()` on every screen and on hand-made samples: which units each screen gets, which arrive only transitively, and whether any declaration of a unit name is left in a screen after `strip()`.
- Extracted every top-level `var` / `function` from every screen and from the unit files, hashed each one without comments, and compared copies and variants per name and across sections.
- Evaluated each screen's script in Node with a stub `DCLogic`, a fake `localStorage` holding chosen handoff values, and fake timers. I read the values the screen actually runs with, rendered `renderVals()` for `testMe.level` 1–4 and for odd `talkToMe.session` values, and drove every TestMe mock screen through mount → section expiry → level change.
- Ran `vocabSrsSchedule` and `writingSrsSchedule` side by side on 1,960 states × ratings.
- Listed every `readSession` / `writeSession` / `watchSession` call per screen, and checked that every `watchSession` has its `unwatch` in `componentWillUnmount`. All of them do. Also checked every handoff key against the section specs, and all are listed.

### Round 9 summary

| | Fixed | Partly fixed | Still open | Total |
|---|---|---|---|---|
| Findings from rounds 1–7 (carried over) | 81 | 22 | 17 | 120 |
| Findings from round 8 | 6 | 2 | 0 | 8 |
| New in round 9 | | | 11 (1 High, 3 Medium, 7 Low) | 11 |
| **All findings** | **87** | **24** | **28** | **139** |

(The round-8 summary counted 7 findings, but the round lists 8 headings. R15 is counted here.)

Most of this round is sound. The three session units are small and identical everywhere, every watcher is released on unmount, every handoff key is in its spec, the Vocabulary and Writing readers validate both the level and the item against that level's own list, and the audio helpers really are one master now. The serious problem is in how the new section masters landed. Fourteen screens still carry a second, older copy of their section catalogue *after* the synced master. Because both are `var`, the older copy wins at runtime, so the coordinator's Chinese fixes never reach the Listening, Talk To Me or Writing screens, and `--check` cannot see it. The other new findings are a mock clock that freezes for good after a level change, cross-section units (levels, profile fixture, SRS, formatters) split into one master per section, and readers that accept levels they have no content for and then fall back silently to HSK 3.

### Round-8 findings: disposition

| Finding | Verdict | Evidence |
|---|---|---|
| C28: starter cycle reads `this.state` after `setState` | **Fixed** (before this round, in `54d0467`; checked by reading only) | One guard, `canCycle(st)` (`TalkToMeLive:600`), is used by mount, the motion listener and the tick. |
| R14: two triggers for the quiz's schedule change | **Fixed** | `docs/srs.md:53` and `docs/vocabulary.md:125` both say "when the round is completed (the results screen opens)", and **Review these** only navigates. |
| S47: Talk To Me session looked up four times, silent fallbacks | **Partly fixed** | One resolver, `ttmSessionFrom` (shared unit), and no `\|\| X.free` is left. But it passes an uncatalogued topic straight through (C34), and the per-level content now falls back with `\|\| X[3]` (C33). |
| S48: feedback half keyed by mode | **Fixed** | `FEEDBACK_BY_LEVEL[n]` and `FEEDBACK_BY_TOPIC[id]` each hold a whole payload (`takeaway`, `fixes`, `grammarUsed`, …) (`TalkToMeFeedback:322`, `:387`). |
| C29: derivable state in TalkToMeLive | **Fixed** | `starterPicked: false` and `tipOpenId: null` (`:626-630`). `reducedMotion` now follows a `change` listener that is removed on unmount. |
| C30: VocabularyQuiz derivable state and queued direction | **Fixed** | `answeredCount` is gone. The queued direction is handed over as `vocabulary.quizDir`, read through `quizDirFrom` (`VocabularyQuiz:626-658`). |
| L18: elapsed time as display strings | **Fixed** | `ELAPSED_SEC` is a number in all three screens, with the §6.2 comment where it is inherited (`TalkToMeOffline:242`, `TalkToMeFeedback:313`), and one `formatDuration` per screen. |
| R15: specs and standards out of date | **Partly fixed** | The `levels` sentence in §1 now says "part names and the total minutes", and the Vocabulary **Play again** promise is now true. The Speaking navigation labels (`docs/test-me-speaking.md:28`) were not re-audited. |

### New findings (r9)

#### C31 · High · (new, r9) Fourteen screens run an older copy of their section catalogue that overrides the synced master
Each of these screens declares its catalogue twice: the master that `passrule.py` puts at the top of the script, and an older hand copy further down. The second `var` assignment wins, so the screen runs on the older copy.
- `LISTENING_CLIPS`: `Listening:177` and `:938`, `ListeningPlayer:189` / `:957`, `ListeningQuiz:159` / `:927`, `ListeningReview:169` / `:934`.
- `TTM_TOPICS_BY_LEVEL`: `TalkToMe:179` / `:229`, `TalkToMeLive:187` / `:268`, `TalkToMeOffline:99` / `:180`, `TalkToMeFeedback:179` / `:243`.
- `WRITING_CHARS`: `Writing:186` / `:250`, `WritingChoose:320` / `:384`, `WritingRecall:170` / `:315`, `WritingReview:131` / `:225`, `WritingSummary:158` / `:262`, `WritingTrace:143` / `:254`.
- **What the screens actually run** (evaluated in Node): `LISTENING_CLIPS['hsk2-trip'].lines[1].zh` is `机票和酒店都已经准备好了，真快乐！`, the café line has `yī bēi`, the HSK 1 classmate opener is `你好！我是新同学，你叫什么？`, the HSK 2 titles opener is `这位是你的老师还是爷爷？`, and 比's example word is `比他长`. These are exactly the lines the `ccf7587` message says the coordinator fixed. The masters and the specs (`docs/listening.md:187`, `:339`) hold the fixed text. The screens never show it.
- **Why the checks miss it:** `strip()` removes only byte-identical copies of a unit, and `synced()` puts the master in front of whatever is left. A divergent copy therefore survives, the result equals the file, and `--check` exits 0. `dc_check.py` only checks that keys exist. The "310 checks" walk read the unit source, not what the screen evaluates.
- **Why High:** the fixes to the Chinese do not ship, the repo has two sources for the same catalogue, and the tool meant to prevent exactly this (§6.1: "No local name may shadow a shared unit's name") reports success.
- **Fix:** delete the 14 lower copies. In `passrule.py`, make both sync and `--check` fail when the stripped script still declares a unit name (`^(var|let|const|function)\s+NAME\b`), naming the file and the unit. Re-run the content walk against the values the screen evaluates (the Node harness above), not against `scripts/units/*.js`.

#### C32 · Medium · (new, r9) A TestMe mock section clock stops for good once it reaches 0, and a later level or length change leaves it frozen
All 11 timed mock screens (`TestMeMockListenPic`, `ListenText`, `PicMatch`, `ReplyMatch`, `WordBank`, `Reading`, `WriteChar`, `WriteSentence`, `Essay`, `Order`, `Transition`) start one `setInterval` in `componentDidMount` and clear it when `testMeRemainingSec(...) === 0` (for example `TestMeMockListenPic:486-500`). The new `resetFor(lv, len)`, which runs when `testMe.level` or `testMe.mockLength` changes (`:475`, `TestMeMockReading:505`), sets a fresh `deadline` and `now` but does not start the interval again.
- **Run in Node with fake timers:** mount, move the clock past the deadline (the interval clears), then fire a `testMe.level` change. On every one of the 11 screens no interval is pending, and the screen shows a fixed remaining time (1018 s on ListenPic, 100 s on Essay) that is the same 10 s later. Nothing auto-submits.
- **Reachable in the canvas:** `ago = min(SECTION_STARTED_SEC_AGO, section.min*60 - 60)` leaves some screens about 60 s, so a section can run out within a few minutes of the canvas being open, and every screen follows the TestMe hub's level through `watchSession`.
- **Rule:** §6.6, "started only from `componentDidMount`, from its own timer callbacks, or after a state change has been applied … cleared whenever the guard turns false". The restart path is missing, and the same mount/reset shape is typed 11 times.
- **Fix:** one `startSectionClock()` that clears any running interval and starts a new one, called from `componentDidMount` and from `resetFor`. Better still, one shared unit in `scripts/units/testme.js` for the section clock, so the 11 screens stop carrying the same code (in the app: `useCountdown` with the deadline in the exam session, §1 `countdown`).

#### S49 · Medium · (new, r9) Cross-section units were split into one master per section
§6.1 puts cross-section units in `scripts/passrule.py` and only section-owned data in `scripts/units/<section>.js`. This round did the opposite for the level list and the profile fixture:
- **Level table:** four masters with the same 7 rows: `VOCAB_LEVELS` (`vocabulary.js:6`), `TESTME_LEVELS` (`testme.js:4`), `WRITING_LEVELS` (`writing.js:5`), and the hand-copied `LEVELS` in 9 Listening and Talk To Me screens.
- **Level lookup:** four lookups with the same body under four names: `levelById` (9 copies), `vocabLevelById`, `testMeLevelById`, `writingLevelById`. `vocabFindLevel` is a fifth. `speakingLevelLabel` (`talktome.js:95`) types `'HSK 7–9'` again instead of reading the table.
- **Profile fixture:** three names for one session fixture: `PROFILE_LEVEL` (15 local copies), `VOCAB_PROFILE_LEVEL`, `TESTME_PROFILE_LEVEL`, plus `HIGHEST_UNLOCKED` in 6 screens.
- **TestMe level reader:** `speakingLevelFrom` (`talktome.js:89`) reads `testMe.level` from the Talk To Me master with its own validation (it accepts an object `{ level }` too), next to `testMeReadLevel` (`testme.js:324`), which accepts only a number. That is two readers of one key, in two sections.
- **Why Medium:** the section prefixes exist only to avoid name collisions, and they turn one table into four masters that will drift. This is the round-8 `LEVELS` problem again, now spread across five files.
- **Fix:** move `LEVELS`, `levelById`, `findLevel`, `PROFILE_LEVEL` and `HIGHEST_UNLOCKED` (session fixtures, §6.2 comment) into `passrule.py`. Delete the section copies and the local copies, and keep one reader per key in the section that owns the key. App: `lib/levels`.

#### S50 · Medium · (new, r9) The SRS rule now has three implementations
- `vocabSrsSchedule` (`vocabulary.js:1064`) and `writingSrsSchedule` (`writing.js:119`) are written differently but are the same rule. They give identical results on all 1,960 cases tried (reps 0–5, interval 1–170, ease 1.3–2.8, every rating), so merging them is safe.
- `ListeningReview:1710` keeps a third, local `srsSchedule` with its own `roundHalfUp` and `clampEase`.
- `vocabFormatDue` and `writingFormatDue` are byte-identical. `VOCAB_RATING_TONES` and `WRITING_RATING_TONES` repeat the same four colours, one of them with `label` and `border` added.
- **Why Medium:** `srs` is the module §1 exists to keep in one place, and a scheduling rule copied three times is the drift R14 already showed once.
- **Fix:** one `srsSchedule`, `previewIntervals`, `formatDue` and `RATING_TONES` (with `label` and `border`) in `passrule.py`, called by Vocabulary, Writing and ListeningReview. The test cites `docs/srs.md`, Next review.

#### S51 · Low · (new, r9) Formatting and countdown helpers: one function under several names
The commit consolidated the audio helpers into one master, but left these:
- **m:ss:** `fmtDuration` (3 Listening screens), `fmtTime` (3 Speaking screens), `formatDuration` (3 Talk To Me screens) and the new `testMeFmtDuration` are the same function. `testMeFmtElapsed` is a second format ("3m 40s").
- **Countdown:** `remainingSeconds` (3 Speaking screens) and `testMeRemainingSec` are identical. `timerColor` and `testMeTimerStyle` are two timer palettes.
- **Text:** `plural` has three signatures across 11 screens (`(n, word)`, `(n, singular)`, `(n, one, many)`), with `vocabPlural` as a fourth. `capitalize` (2 copies) and `vocabCapFirst` are the same function.
- **Hanzi count:** `testMeCountHanzi` counts only U+4E00–U+9FFF, while §1 `characters.countHanzi` must count a CJK Extension A character.
- **Fix:** `fmtDuration`, `remainingSeconds`, `plural`, `capitalize` and `countHanzi` once, in `passrule.py`. App: `lib/format`, `lib/countdown`, `lib/characters`.

#### C33 · Low · (new, r9) Readers accept levels their section has no content for, and lookups then fall back silently to another level
- **TestMe:** `testMeReadLevel` accepts any level with a blueprint (1–7), while the content covers HSK 1–3 (and the mock flows 1–5). Only the TestMe hub clamps to `HIGHEST_UNLOCKED` (`TestMe:699`). With `testMe.level = 4` stored, 7 screens render "HSK 3" (Quiz, Results, Feedback, Listen, ReplyMatch, WordBank, MockResults) and 11 render "HSK 4", some over HSK 2–3 items.
- **Different fallbacks per screen:** callers pass different fallbacks: `1` (ListenPic), `2` (PicMatch), `4` (Essay), `5` (Order), and `TESTME_PROFILE_LEVEL` elsewhere. §6.2 says "the profile level or the section's default".
- **`X[level] || X[n]` fallbacks:** these break §6.7: `ITEMS_BY_LEVEL[lv] || ITEMS_BY_LEVEL[1]` (`TestMeMockListenPic:458`), `|| [2]` (`TestMeMockPicMatch:494`), `|| [3]` (`TestMeMockWriteChar:438`, `:622`), `TASKS_BY_LEVEL[...] || [3]` (`TestMeWritingFeedback:536`), and `writingSecFor` falling back to the last section (`TestMeMockEssay:276`). At HSK 3, ListenPic is out of the flow but still computes an HSK 1 item behind its notice.
- **Talk To Me:** `ttmSessionFrom` accepts levels 1–7 while openers, help and feedback exist for 1–3, and then `HELP_BY_LEVEL[level] || HELP_BY_LEVEL[3]` (`TalkToMeLive:365`), `SAVED_TURNS_BY_LEVEL[...] || [3]` (`TalkToMeOffline:277`) and `FEEDBACK_BY_LEVEL[...] || [3]` (`TalkToMeFeedback:416`) show HSK 3 content under an "HSK 4" header.
- **Why Low:** levels above 3 cannot be picked today (`HIGHEST_UNLOCKED = 3`), so only stale storage or the next unlock reaches these paths.
- **Fix:** one `testMeReadLevel()` with no parameter, valid only for levels that are unlocked and have content, falling back to `PROFILE_LEVEL`. Same rule in `ttmSessionFrom`. Lookups throw on an unknown level, and an out-of-flow screen renders its notice without computing another level's item.

#### C34 · Low · (new, r9) `ttmSessionFrom` passes an uncatalogued topic through from storage
When the stored topic's id is not in `TTM_TOPICS_BY_LEVEL[level]`, the reader returns the stored object itself (`talktome.js:66-70`), checked only for `id`, `zh` and `pinyin`.
- With `{ level: 2, topic: { id: 'dining', zh: '吃饭', pinyin: 'chī fàn' } }`, TalkToMeFeedback renders the header `undefined · 吃饭 (chī fàn) · 3:40`, because `dining` has sample feedback but the stored object has no `title`.
- With an unknown id that has a `title`, Live and Offline show that topic while Feedback shows the free chat.
- §6.2 says the reader validates what it gets, and every topic the hub can hand over comes from that catalogue.
- **Fix:** resolve the topic only from the catalogue at the stored level. An id that is not there is invalid, so the screen falls back to free chat (the §6.7 exception covers a *catalogued* topic without its own script, not an uncatalogued one). Drop `|| []`.

#### S52 · Low · (new, r9) TalkToMeLive keeps its own copy of `playRecorded`
`stopAudio` / `playClip` (`TalkToMeLive:694-729`) are the shared `playRecorded`, typed again: `new Audio`, `preservesPitch`, `onended`, a placeholder timeout on a rejected `play()`. The other 11 audio screens call the master. **Fix:** `this.stopClip = playRecorded(src, rate, ms, done)`.

#### C35 · Low · (new, r9) Edge cases in the sync script beyond C31
Each case below was reproduced with `passrule.synced()` on small samples:
- **A screen that stops using units keeps its old copies** (`passrule.py:229-230`, `if not include: return script`). A script holding a stale `vocabPlural` copy and no call is returned unchanged, so `--check` passes. Always return the stripped code.
- **Method calls and local declarations count as calls.** `used()` matches function units on `name\s*\(` (`:215`), so a method call `this.vocabPlural(2)` injects the master into a screen that does not need it. So would a local `function lockHint(`, which then shadows it (C31). Match `(?<![.\w$])name\s*\(` and treat a local declaration as an error.
- **`//` inside a string hides real calls.** The comment stripper `//[^\n]*` (`:213`) also cuts at `//` inside a string: `var a = 'https://x/'; var b = readSession('k');` does not inject `readSession`, which is a `ReferenceError` at runtime. Today's blob URLs start with a single `/`, so nothing is hit yet. `/* … */` comments are not stripped at all.
- **The `@unit` header is not validated** (`:192-195`). `// @unit FOO — note` yields the name `FOO — note`, which never matches. The master is then stripped from every screen and never added back. Nothing checks that a unit's body declares its own name, or that UPPER_CASE units are `var` and the others `function`. All 94 units pass both checks today. Validate the name with `[A-Za-z_$][\w$]*` and the declaration kind against the UPPER_CASE rule.
- **The UPPER_CASE rule over-matches.** A table is matched with a bare `\b` word match, so an object key or a string with the same name also injects the table.

#### R16 · Low · (new, r9) Learner choices still passed as fixtures in Listening
`86239d9` rewrote §6.2: "A choice the learner makes in the canvas is not a fixture: it is handed over." Two Listening fixtures stand for choices made in the canvas:
- `EXAM_MODE = false` (`ListeningQuiz:1688`, "set by ListeningPlayer") stands for the Player's exam-conditions switch (`ListeningPlayer:42`, `toggleExamMode`), which writes nothing.
- `ATTEMPT` (`ListeningReview:1694`) stands for the learner's quiz answers. The review shows `q2` missed whatever was answered.

Vocabulary already hands its equivalents over (`vocabulary.quizResult`, `vocabulary.reviewSession`). **Fix:** add `listening.examMode` and `listening.attempt` with validating readers, and list them in `docs/listening.md` §3.1. The same question applies to TestMeQuiz, which writes nothing while TestMeResults reads `TESTME_LAST_QUIZZES`. The spec should say whether that screen shows "the last quiz" or "this quiz".

#### L19 · Low · (new, r9) Leftovers
- **Committed build output:** `scripts/__pycache__/passrule.cpython-313.pyc` was committed in `86239d9`, and `.gitignore` has no `__pycache__/`. Remove the file and ignore the folder.
- **Unread field:** `relatedGrammarId` (`testme.js:307`) is read by no screen and named in no doc (§6.5). `grammarIds` and `targetGrammarIds` are also unread, but the specs list them as data fields, so they stay.
- **TestMeWritingFeedback at HSK 1:** it computes the whole HSK 3 pack behind `hasWriting = false` (`:535-536`). `hasWriting = st.level >= 2` types the rule that the blueprint already holds (whether the level has a `W` section).

#### Nits (not counted)
- **Sync output order:** `passrule.py` prints units in `NAMES` order, so a section unit that reads another section unit at top level depends on the order of files and markers. Today every such table is a literal.
- **TestMeMockOrder:** the HSK 5 paragraphs are typed in the constructor (`this.paragraphs`), and the question range `第 46–50` is typed in the markup. Both predate this round. They show only in the HSK 5 flow.
- **Silent `catch`:** `readSession` swallows a `JSON.parse` error the same way as a blocked storage. That is right for the canvas, but in the app a corrupt value should be logged.

### Which new duplications are acceptable

| Duplicated thing | Copies | Prototype verdict | Real app |
|---|---|---|---|
| Section catalogues as synced units (`LISTENING_CLIPS`, `VOCAB_*`, `WRITING_CHARS`, `TESTME_*`, `TTM_*`) | 1 master each, synced | Acceptable (§6.1), **once the C31 copies are gone** | `data/`, the database |
| Level table, level lookup, profile fixture | 4 masters + 9 / 15 / 6 local copies | **Fix now (S49)** | `lib/levels` |
| SRS schedule, `formatDue`, rating tones | 3 / 2 / 2 | **Fix now (S50)** | `lib/srs`, `theme.ratingTone` |
| m:ss, countdown, `plural`, `capitalize`, `countHanzi` | 4–5 names each | Fix with S49 (cheap) | `lib/format`, `lib/countdown`, `lib/characters` |
| Mock section clock (mount, interval, `resetFor`) | 11 screens | Fix with C32 | `useCountdown` + exam session |
| `speakingTitleOf`, `SPEAKING_PARTS`, `speakingPartsOf`, `mountNeuralOrb` | 5 / 5 / 5 / 7, identical | Acceptable until they move to `talktome.js` | `format`, `ui/NeuralOrb` |
| `playRecorded` in TalkToMeLive | +1 hand copy | **Fix now (S52)** | `useAudio` |

**Fix now, in order:**
1. **C31:** delete the 14 stale catalogue copies, make `passrule.py` fail on any remaining declaration of a unit name, and re-run the content walk on what the screens evaluate.
2. **C32:** restart the section clock in `resetFor` (one shared clock unit for the 11 mock screens).
3. **S49 + S51:** one `LEVELS` / `levelById` / `PROFILE_LEVEL` / `HIGHEST_UNLOCKED` and one set of formatters in `passrule.py`; one reader per handoff key.
4. **S50:** one SRS master used by Vocabulary, Writing and ListeningReview.
5. **C33 + C34:** readers valid only for levels and topics that have content; lookups that throw instead of `|| X[3]`.
6. **C35, S52, R16, L19:** harden the sync script, use `playRecorded` in TalkToMeLive, hand over the Listening exam mode and attempt, and remove the `.pyc`.

### Round 9: coordinator fixes

- **C31 Fixed:** the 14 stale hand copies are deleted. `passrule.py --check` now fails when a screen declares a shared unit's name twice, and the sync strips any top-level declaration of a shared or retired unit name (an older master, a hand copy) before inserting the master, so editing a master can no longer leave the old copy behind.
- **S49 Fixed:** `LEVELS`, `levelById`, `findLevel`, `PROFILE_LEVEL` and `HIGHEST_UNLOCKED` are cross-section units in `passrule.py`; the section masters and local copies are gone. One reader per key: `testMeReadLevel()` for `testMe.level` (HSK Speaking uses it too; `speakingLevelFrom` is retired).
- **S50 Fixed:** one `srsSchedule`, `previewIntervals`, `formatDue`, `RATING_TONES`, identical to all three old versions on 2,304 cases.
- **S51 Fixed:** one `fmtDuration`, `fmtRate`, `remainingSeconds`, `plural`, `capitalize`, `countHanzi` (CJK Extension A included).
- **S52 Fixed:** TalkToMeLive plays through `playRecorded`.
- **C32 Fixed:** one `testMeStartSectionClock(screen)` in `scripts/units/testme.js`, started on mount and again by `resetFor`; tested with fake timers on all 11 screens (runs out, level changes, clock restarts; stopped on unmount).
- **C33 Fixed in part:** readers accept only unlocked levels (`testMeReadLevel`, `testMeReadMockLevel(file)`, `ttmSessionFrom`), every per-screen fallback level is gone, and the Talk To Me `|| X[3]` lookups are removed. **Accepted exception:** ListenPic, PicMatch, WriteChar and WritingFeedback still compute a sample item behind their "not part of this level's mock" notice, because their timing logic needs one; nothing of it is shown. Rebuilding those four renderVals around a null item is left for `app/`.
- **C34 Fixed:** `ttmSessionFrom` resolves the topic only from the catalogue at the stored level; an unknown id means free chat.
- **C35 Fixed:** strings, comments, properties, object keys and declarations are no longer counted as uses; stale copies are stripped from screens that stop using a unit; every `@unit` header is validated (identifier, and `var` for UPPER_CASE, `function` otherwise); retired names are listed in `RETIRED`.
- **R16 Fixed for Listening:** `listening.examMode` and `listening.attempt` are handed over (docs/listening.md). TestMeResults still shows the hub's "last quiz" fixture; that screen is labelled as the last quiz, so it is left as is.
- **L19 Fixed:** the `.pyc` is removed and `__pycache__/` ignored; `relatedGrammarId` deleted; TestMeWritingFeedback reads `hasWriting` from the blueprint's sections.

## Round 9b (fix review: commits `bc911a6`, `656c849`, `f283781`, `f38fce0`)

Scope: `git diff ccf7587..f38fce0`. That covers the code-quality round-9 fixes listed under "Round 9: coordinator fixes" above, and the fixes for `docs/breaker-report-8.md` listed in its "Coordinator response" table. Checked against `docs/code-standards.md` (all of it, with §6 rules 1, 2, 5, 6 and 7 in detail). Findings new in this round are marked **(new, r9b)**. Rounds 1–8 findings were not re-audited and are carried over unchanged.

Method (scripts in the scratchpad, not committed):
- `python3 scripts/passrule.py --check design/*.dc.html` exits 0, and `python3 scripts/dc_check.py design/*.dc.html` reports all 52 screens `ok`.
- Imported `scripts/passrule.py` and ran `strip()`, `used()`, `synced()`, `shadowed()` and `main(['--check', …])` on the screens and on hand-made samples. The samples cover hand copies (top-level, indented, without `;`, containing a regex with a quote), template literals, units passed as values, method definitions and inner declarations.
- Listed the top-level declarations of every screen before (`ccf7587`) and after, without shared units, and hashed the ones that appear in several screens.
- Evaluated every screen in Node with a stub `DCLogic`, a fake `window.localStorage` with `storage` events, fake timers and a fake clock. Every screen mounts, renders and unmounts with no `storage` or media-query listener and no timer left. At HSK 1, 2 and 3 (both mock lengths, a clip and a topic of that level), no screen renders `undefined`, `NaN` or `[object Object]`.
- Walked each fix claim: the section clock on all 11 timed mock screens (expiry, then level and length changes, then two changes in a row, then unmount), every TestMe screen for `testMe.level` set to none, 1, 2, 3 and 4, Quick Quiz skills across a level change, a Writing session from Quick start (20) through Trace, Recall and Summary at each level, the mini mock attempts against the blueprint item counts, the Listening exam mode and attempt handoff, and **Review these** into a mounted Vocabulary Review.
- Checked which handoff keys each screen reads but does not watch, and which state keys nothing reads (none in the changed screens).

### Round 9b summary

| | Fixed | Partly fixed | Still open | Total |
|---|---|---|---|---|
| Findings from rounds 1–7 (carried over) | 81 | 22 | 17 | 120 |
| Findings from round 8 (carried over) | 6 | 2 | 0 | 8 |
| Findings from round 9 | 8 | 3 | 0 | 11 |
| New in round 9b | | | 11 (3 Medium, 8 Low) | 11 |
| **All findings** | **95** | **27** | **28** | **150** |

Most of the fix round holds up when run. The stale catalogues are gone, and the screens now evaluate the corrected Chinese (`我真高兴！`, `你叫他什么？`, `比他高`). There is one SRS rule and one set of formatters, and TalkToMeLive plays through `playRecorded`. The section clock restarts after a level or length change without stacking intervals. A Writing session visits each character once, with the right progress, and ends on a Summary of exactly those characters. Every mini attempt's parts add up to the mini's items. Every `watchSession` is released on unmount.

Three problems are new:
- **C36:** the sync script still counts a method definition as a call. It therefore injects the level master into the four Profile and Onboarding screens, which keep running their own constructor copies. S49 and C35 are reported as fixed, but they are not.
- **C37:** the Quick Quiz skill toggles keep the previous level's ticks when the level changes, so a skill the learner never turned off is dropped from the quiz.
- **C38:** Vocabulary Review never follows `vocabulary.reviewFocus` while it is mounted, so in the canvas **Review these** shows the old set.

### Round-9 findings: disposition

| Finding | Verdict | Evidence |
|---|---|---|
| C31: 14 screens ran stale catalogue copies | **Fixed** | The copies are gone, and the evaluated screens show the fixed lines. `--check` fails on a second top-level declaration (reported as "Out of sync"). It still misses an indented copy (C39). |
| C32: mock section clock froze after a level change | **Fixed** | `testMeStartSectionClock` (`testme.js:451`). On all 11 screens: one interval after mount, still one after three changes in a row, none after expiry, one again after a level change (remaining time 358 → 348 s over 10 s on ListenPic), none after unmount. The deadline arithmetic is still typed twice per screen (S54). |
| S49: cross-section level units split per section | **Partly fixed** | `LEVELS`, `levelById`, `findLevel`, `PROFILE_LEVEL` and `HIGHEST_UNLOCKED` are in `passrule.py`, and the section masters are gone. But four screens keep a local `LEVELS`, local `levelById` / `findLevel` methods and typed profile levels (C36), and `speakingLevelLabel` still types `'HSK 7–9'` (S55). |
| S50: three SRS implementations | **Fixed** | One `srsSchedule` / `previewIntervals` / `formatDue` / `RATING_TONES`. ListeningReview calls `srsSchedule`, with no local `roundHalfUp` or `clampEase`. |
| S51: formatters under several names | **Fixed** | `fmtTime`, `formatDuration`, `testMeFmtDuration`, `testMeRemainingSec`, `vocabPlural`, `vocabCapFirst` and `testMeCountHanzi` are gone from every screen. Two timer palettes remain (`timerColor`, `testMeTimerStyle`); they were not part of the claim. |
| C33: readers accepted levels without content | **Partly fixed** | `testMeReadLevel`, `testMeReadMockLevel` and `ttmSessionFrom` cap at `HIGHEST_UNLOCKED`, and `testMe.level = 4` now resolves to 3 (or to 1 on ListenPic and PicMatch). The accepted exception (ListenPic, PicMatch, WriteChar and WritingFeedback compute a hidden item) stands. But nine screens wrap the reader in a fallback to `PROFILE_LEVEL` for a level without content, which is the old `\|\| X[3]` in another place (C40). |
| C34: uncatalogued topic passed through | **Fixed** | `ttmSessionFrom` resolves only from `TTM_TOPICS_BY_LEVEL[level]`, so an unknown id gives free chat. The launcher still writes the whole topic object, though (L20). |
| S52: TalkToMeLive's own `playRecorded` | **Fixed** | `TalkToMeLive:675` calls `playRecorded`. |
| C35: sync-script edge cases | **Partly fixed** | Strings, comments, `a.name()`, object keys and `function name` declarations no longer count as uses, stale copies are stripped when no unit is used, and `@unit` headers are validated. Method definitions and inner `var` declarations still count (C36), and other edge cases remain (C39). |
| R16: learner choices passed as fixtures in Listening | **Fixed** | `listening.examMode` and `listening.attempt` are written, read and validated (`attemptFor`, `ListeningReview:975`), and Review follows the attempt. `docs/listening.md:57` still lists the old fixtures (R17). |
| L19: leftovers | **Fixed** | No `.pyc` is tracked, `__pycache__/` is ignored, `relatedGrammarId` is gone, and `hasWriting` is read from the blueprint (`TestMeWritingFeedback:565`). |

Breaker round-8 claims were also checked in Node. M1, M2, M3, M5 and m8 hold. M6 holds within one level but breaks across a level change (C37). M4 holds only on a fresh load (C38).

### New findings (r9b)

#### C36 · Medium · (new, r9b) The sync script injects the level master into four screens that keep running their own copy
`used()` (`passrule.py:372`) still counts a method definition, `levelById(id) {`, as a call to `levelById`. It also counts an inner declaration, `var LEVELS = [`, as a read of `LEVELS`. So `656c849` added the master `LEVELS` / `levelById` / `findLevel` to OnboardingLevel, Profile, ProfileLevels and ProfilePreview, but each screen still uses its own copies:
- **Local level table:** each constructor declares its own `var LEVELS = [...]` (`OnboardingLevel:118`, `Profile:338`, `ProfileLevels:150`, `ProfilePreview:130`), which shadows the master.
- **Local lookups:** `levelById` and `findLevel` are methods (`Profile:382`, `:388`, `ProfileLevels:198`, `:204`, `ProfilePreview:157`, `:163`, `OnboardingLevel:196`), and every call is `this.levelById(…)`.
- **Dead masters:** the injected masters (for example `Profile:308-326`, `ProfileLevels:129-147`) are never called, so a change to the master never reaches these screens. This is the C31 situation again, with data that happens to be identical today.
- **Profile level typed again:** the same screens type the profile fixtures: `this.defaultLevel = 3` (OnboardingLevel, ProfileLevels, ProfilePreview), and `hskLevel: 3, highestUnlocked: 3` (`Profile:351-352`).
- **Why the checks pass:** `strip()` and `shadowed()` look only at column-0 declarations, so neither sees a copy inside a constructor or a class body.

**Rule:** §6.1, "A screen gets a unit only if it calls the unit … No local name may shadow a shared unit's name". This contradicts the S49 claim ("local copies are gone") and the C35 claim ("declarations are no longer counted as uses").

**Fix:**
- In the four screens, delete the constructor `LEVELS`, delete the `levelById` / `findLevel` methods, call the shared units (`levelById(x)`, `LEVELS`), and use `PROFILE_LEVEL` / `HIGHEST_UNLOCKED` instead of the typed 3s.
- In `used()`, skip a function-unit match followed by `)\s*{` (a method definition), and skip a table match preceded by `var|let|const`.
- In `--check`, fail on any declaration of a unit name at any indentation, as a method, or as a parameter.

#### C37 · Medium · (new, r9b) Quick Quiz skill ticks carry over from the previous level, so a skill the learner never turned off is dropped
The hub keeps `skills` as `{ id: true }` for the level it opened on (`TestMe:923`). Neither the level pick (`TestMe:1029-1031`) nor the `testMe.level` watcher (`:975-978`) re-derives it, while the toggles and **Start** use the new level's ids (`testMeSkillDefs(lv)`, `:945`, `:1048-1064`).
- **HSK 3 → HSK 1:** the hub shows `Pinyin & Tones` off. **Start** writes `["reading","grammar","listening"]`, and TestMeQuiz serves 2 of the 3 HSK 1 questions (the `bàn` pinyin question is gone).
- **HSK 1 → HSK 3:** `Chars & Writing` shows off, so the 净 character question is dropped.
- **Rule:** §6.2, a destination never ignores a pick. Here the destination receives a pick the learner never made. This is breaker M6, which is fixed only within one level.

**Fix:** on a level change (both the pick and the watcher), set `skills` to the new level's set. Keep the ticks for ids the two levels share, and turn new ids on: `testMeSkillDefs(lv).forEach(d => next[d.id] = d.id in old ? old[d.id] : true)`. Then write `testMe.skills`. Better still, keep `skills` as a list of unticked ids, so a new level's skills start on by construction.

#### C38 · Medium · (new, r9b) Vocabulary Review does not follow `vocabulary.reviewFocus` while mounted
VocabularyReview reads the focus when it loads (`:947`) and in its level watcher (`:993`), but it watches only `vocabulary.level` (`:1014`).
- **Run in Node:** mount Review at HSK 3 (the first card is 地图), then tap **Review these** on QuizResults, which writes `{ level: 3, words: [坚持, 行李, 习惯, 照顾] }`. The mounted Review still starts on 地图 with `focus: []`. Only a fresh mount starts on 坚持.
- **Effect:** in the canvas, where every screen stays mounted, breaker M4 ("Review puts the missed words first") does not happen.
- **Rule:** §6.2, every screen after the writer "follows `watchSession(key, onChange)` while mounted".

**Fix:** add `this.unwatchFocus = watchSession('vocabulary.reviewFocus', …)`, which rebuilds the set through the same path as the level watcher, and release it in `componentWillUnmount`.

The scan for keys that are read but not watched found nothing else new. The remaining hits are writers (TestMe hub, ListeningPlayer) or older cases (`VocabularyQuiz` reading its own `quizDir`, `WritingChoose` reading `writing.char`).

#### S53 · Low · (new, r9b) The quiz's skill filter is keyed on display strings
`testMeQuizQuestions` (`testme.js:700`) maps each question's `skillHeader` text through `TESTME_SKILL_OF_HEADER` (`:673`, 8 strings for 4 ids).
- **Silent drop:** a header that is relabelled or mistyped maps to `undefined`, so `skills[undefined]` is false and the question disappears without an error.
- **Two label sets:** the HSK 3 cards say `Vocabulary`, `Characters` and `Grammar`, while the toggles that control them say `Reading & Vocab`, `Chars & Writing` and `Grammar & Order`.
- **Same pattern as C24:** behaviour keyed on display text.

**Fix:** give each question `skill: 'reading' | 'pinyin' | 'grammar' | 'listening' | 'chars'`, filter on `q.skill`, throw on an id that is not in `TESTME_QUIZ_SKILLS`, and derive the card header from the toggle label. Delete `TESTME_SKILL_OF_HEADER`.

#### C39 · Low · (new, r9b) Sync-script edge cases that remain after C35
Each case was reproduced on samples with `strip()`, `synced()` or `main(['--check'])`:
- **`shadowed()` can never fire.** It runs on the synced output (`passrule.py:427`), where `strip()` has already removed every copy. A hand copy is therefore reported only as the generic "Out of sync", and a plain sync deletes an edited hand copy without a word. The message "Shared unit declared again (delete the hand copy)" is dead code.
- **An indented hand copy passes.** `  var LEVELS = [];` at top level is invisible to `DECL` (`:404`, anchored at column 0), so `--check` exits 0 while the copy overrides the master at runtime.
- **`decl_end()` can delete following code** (`:307`):
  - A hand-copied `var` with no `;` runs to the next top-level `;`. `var LEVELS = [1,2]\nvar keepMe = 5;` loses `keepMe`.
  - A regex literal containing a quote (`/'/g`) inside a stripped copy deletes the rest of the script. Screens already use such regexes (`WritingChoose:415`, `Vocabulary:1441`, `ProfilePreview:168-169`), but not yet inside a unit-named declaration.
- **Uses that `used()` misses:** a call inside a template literal (`` `${fmtDuration(5)}` ``), and a function unit passed as a value (`.map(fmtDuration)`). Either way the unit is not injected, so the screen throws a `ReferenceError` while `--check` passes. No screen does either today.
- **Lost comments:** `strip()` also deletes the comment lines directly above a stripped copy, even a section heading that belongs to the code after it.

**Fix:**
- Run the shadow scan on the input script (top-level at any indentation, inner declarations, methods, parameters), and fail in both sync and `--check` instead of stripping silently.
- In `decl_end()`, end a `var` at the next line that starts a new declaration at column 0, and raise an error rather than guess when strings or regexes leave the end unclear.
- Count a function unit's name followed by anything other than `(` as a value use.

#### C40 · Low · (new, r9b) Nine screens wrap the level reader in a fallback to another level's content
`fbLevelOf` (`TestMeFeedback:609`), `listenLevelOf` (`TestMeListen:653`), `listenTextLevelOf` (`TestMeMockListenText:484`), `readingLevelOf` (`TestMeMockReading:498`), `replyLevelOf` (`TestMeMockReplyMatch:442`), `bankLevelOf` (`TestMeMockWordBank:479`), `mockResultsLevelOf` (`TestMeMockResults:471`), `quizLevelOf` (`TestMeQuiz:593`) and `resultsLevelOf` (`TestMeResults:364`) all return `X[lv] ? lv : PROFILE_LEVEL`.
- **The old fallback in a new place:** with `PROFILE_LEVEL = 3`, this is round 9's `|| X[3]` moved into the reader. A level without content opens the screen on HSK 3, both its content and its header, so the pick is ignored.
- **Dead today:** every table has HSK 1–3 and the reader stops at `HIGHEST_UNLOCKED = 3`, so the wrappers are unreachable.
- **When it matters:** they decide what happens on the day HSK 4 unlocks.
- **Claim not met:** this contradicts "every per-screen fallback level is gone".
- **Rules:** §6.2 (missing content is a finding, never a reason to show another level) and §6.7 (no fallback to another record).

**Fix:** delete the nine wrappers, call `testMeReadLevel()` / `testMeReadMockLevel(file)` directly, and let a missing table entry throw. ListenPic `:478` and WriteChar `:458`, `:640` remain as the documented C33 exception.

#### S54 · Low · (new, r9b) The mock section deadline is still typed twice in each timed screen
C32 asked for one shared section clock. The interval is shared now, but each of the 11 timed mock screens still types `ago = Math.min(SECTION_STARTED_SEC_AGO, Math.max(0, section.min * 60 - 60))` and `deadline = now + (section.min * 60 - ago) * 1000` in both the constructor and `resetFor` (for example `TestMeMockReading` constructor and `resetFor`, 14 copies in all). The constructor also repeats the rest of `resetFor`'s state.

**Fix:** add `testMeSectionDeadline(lv, len, sectionId, startedAgoSec, now)` to `testme.js`, and give each screen one `stateFor(lv, len)` that both the constructor (`this.state = this.stateFor(…)`) and `resetFor` (`setState(this.stateFor(…))`) use. App: `useCountdown` with the deadline in the exam session.

#### S55 · Low · (new, r9b) `speakingLevelLabel` still types the level labels
`speakingLevelLabel` (`talktome.js:85`) returns `'HSK 7–9'` / `'HSK ' + level`, a second source for `LEVELS[].label`. It is called by all four Speaking screens (`TestMeSpeaking:509`, `TestMeSpeakingPicture:590`, `TestMeSpeakingQuestions:494`, `TestMeSpeakingFeedback:460`). S49 named it, and it was left out.

**Fix:** use `levelById(level).label`, and add `speakingLevelLabel` to `RETIRED`.

#### R17 · Low · (new, r9b) Specs still name retired units and old readers
- **Listening:** `docs/listening.md:57` still lists `EXAM_MODE` and `ATTEMPT` as session fixtures, which contradicts `:53` (both are now handed over). `:69` names `listeningMakeTrack` / `listeningSyncTrack`.
- **Talk To Me:** `docs/talk-to-me.md:58-61`, `:103` and `:123` say `formatDuration(sec)` (now `fmtDuration`), `ttmSessionFrom(readSession(…), PROFILE_LEVEL)` (it takes one argument now), and "set by Onboarding".
- **HSK Speaking:** `docs/test-me-speaking.md` (Session handoff) says the reader validates "the integer `1..7` (or `{ level }`)". `testMeReadLevel()` accepts only `1..HIGHEST_UNLOCKED` and no object.
- **Test Me:** `docs/test-me.md` (Shared units) lists `PROFILE_LEVEL` and `LEVELS` among the tables in `scripts/units/testme.js`. They live in `passrule.py`.
- **Vocabulary and Writing:** `docs/vocabulary.md:152` and `docs/writing.md:173` list `LEVELS`, `levelById`, `VOCAB_RATING_TONES`, `WRITING_RATING_TONES`, `writingSrsSchedule`, `writingFormatDue` and `writingPlayRecorded` as section units. `docs/vocabulary.md:195`, `:206` and `:254` cite `vocabSrsSchedule` and `VOCAB_RATING_TONES`.

**Fix:** use the `passrule.py` names. Then let `passrule.py --check` also fail when a `RETIRED` name appears in `docs/*.md` (excluding the report files), so a rename cannot leave the specs behind again.

#### R18 · Low · (new, r9b) The profile level is a learner choice made in the canvas, but nothing hands it over
The new shared units say `PROFILE_LEVEL = 3 // session fixture: set by OnboardingLevel.dc.html` and `HIGHEST_UNLOCKED = 3 // … set by ProfileLevels.dc.html`. Both screens are pickers in the canvas, and neither (nor Profile) calls `writeSession` or `readSession`. Picking HSK 1 in onboarding or switching level in ProfileLevels changes nothing on any hub.

§6.2 since `86239d9`: "A choice the learner makes in the canvas is not a fixture: it is handed over." This predates the round, but the round made `PROFILE_LEVEL` the one place every reader falls back to, so it is now the one place to fix.

**Fix:**
- Hand over `profile.level` (from OnboardingLevel and the ProfileLevels switch) and `profile.highestUnlocked`, each with a validating reader (`profileLevelFrom`) in `passrule.py` that falls back to the current constants.
- Make the readers that now fall back to `PROFILE_LEVEL` use it.
- List both keys in `docs/account.md`.

If the spec instead wants the profile to stay a fixture in the prototype, say so in §6.2 and in the unit comment.

#### L20 · Low · (new, r9b) Leftovers in the new handoffs and fixtures
- **Unread topic fields:** the Talk To Me launcher still writes the whole topic, `{ id, level, zh, pinyin, title, scene, firstMessage }` (`TalkToMe:443`), but since C34 `ttmSessionFrom` reads only `topic.id`. The other six fields are a stale copy of the catalogue in storage that no screen reads (§6.5), and they invite the kind of pass-through that C34 removed. Write `{ level, topic: { id } }` and update `docs/talk-to-me.md:100`.
- **Unreachable rating:** `attemptFor` types `maxTranscriptStage: 0` (`ListeningReview:980`), so `listeningRating`'s `hard` branch can never be reached. The spec's attempt (`docs/listening.md:123`) has `maxTranscriptStageUsed`. Either hand it over in `listening.attempt`, or say in the spec that the prototype rates without it.
- **Fixture comment:** `PRIOR_SRS` (`ListeningReview:974`) does not use the §6.2 form `// session fixture: set by <Screen>.dc.html`.
- **Derived scores typed by hand:** the new `mini` attempts in `TESTME_LAST_MOCKS` type each section score next to the parts it derives from (HSK 1 L 67 = 4/6, R 83 = 5/6; all six are correct today). Derive `sections[].score` from `parts` in the report, as C5 asks for derived values.

#### Nits (not counted)
- **Quiz flow off the path:** `testMeQuizStep` returns the first screen of the flow for a file that is not in it. TestMeFeedback opened directly with `grammar` off therefore links **Next** back to TestMeQuiz.
- **Size picker beyond the pool:** Writing **Quick start 20** gives 17 characters at HSK 1 and 18 at HSK 2 (the pool sizes), while the size picker still reads 20.
- **Heavy dependency:** `testMeReadLevel` checks `TESTME_BLUEPRINTS[raw]` after already capping at `HIGHEST_UNLOCKED`. That redundant check pulls the whole blueprint table into the four Speaking screens, and `testMeQuizFlow` pulls `TESTME_QUIZ_QUESTIONS` into TestMeFeedback and TestMeListen only for a `.length`.
- **Dead clamp:** the TestMe hub's level watcher clamps `testMeReadLevel()` to `HIGHEST_UNLOCKED`, which it already is.
- **Spec wording:** `docs/code-standards.md:180` still cites `EXAM_MODE` as an example fixture, and no screen has one now.
- **Disabled checks:** the `@unit` checks in `passrule.py` are `assert` statements, so `python -O` skips them.

### Which new duplications are acceptable

| Duplicated thing | Copies | Prototype verdict | Real app |
|---|---|---|---|
| Level table and lookups in the profile and onboarding screens | 4 local `LEVELS` + 7 methods, plus 4 dead masters | **Fix now (C36)** | `lib/levels` |
| `X[lv] ? lv : PROFILE_LEVEL` level wrappers | 9 | **Fix now (C40)**: delete | `lib/levels.byId` + content check |
| Section deadline arithmetic | 14 (11 screens) | Fix with S54 | `useCountdown` + exam session |
| `TESTME_QUIZ_QUESTIONS` synced into TestMe, TestMeFeedback and TestMeListen | 1 master, synced | Acceptable (§6.1) | `data/` |
| `speakingLevelLabel` | 1 unit, second label source | Fix with S55 (cheap) | `levels.label` |
| `writingSecFor`, `timerColor`, `SPEAKING_PARTS`, `speakingPartsOf`, `speakingTitleOf`, `mountNeuralOrb` | 3 / 3 / 5 / 5 / 5 / 7, identical | Unchanged from round 9 | `format`, `ui/NeuralOrb` |

**Fix now, in order:**
1. **C36:** remove the local level copies from the four profile and onboarding screens, and stop `used()` from counting method definitions and inner declarations.
2. **C37:** re-derive the Quick Quiz skills on a level change.
3. **C38:** watch `vocabulary.reviewFocus` in Vocabulary Review.
4. **C39:** run the shadow scan on the input, fail instead of stripping silently, and make `decl_end()` safe.
5. **C40, S53, S55:** delete the level wrappers, key the quiz skills on ids, and use `levelById(level).label`.
6. **R17, R18, S54, L20:** update the specs (and check them for retired names), decide on the profile handoff, share the deadline arithmetic, and trim the topic handoff.

### Round 9b: coordinator fixes

Every fix below was run in Node:
- `passrule.py --check` exits 0 and `dc_check.py` reports all 52 screens `ok`.
- Every screen mounts, renders and unmounts at HSK 1, 2 and 3, handed over through the profile, with no `undefined`/`NaN` and no listener left (156 renders).
- The pick walk passes (310 checks), as do the earlier fix tests and a new round-9b test (34 checks).
- The sync-script cases from C39 were run on samples.

| Finding | Fix |
|---|---|
| C36 | OnboardingLevel, Profile, ProfileLevels and ProfilePreview drop their constructor `LEVELS` and their `levelById` / `findLevel` methods. They call the shared units and read `PROFILE_LEVEL` / `HIGHEST_UNLOCKED` instead of typed 3s. ProfilePreview previews the level above `HIGHEST_UNLOCKED`. In `used()`, a method definition (`name(args) {` on its own line) and a `var`/`let`/`const`/`function` declaration are not uses. `shadowed()` now scans the input before `strip()`. It reports a unit name declared inside a function or class, as a method, indented, or twice at top level, and both sync and `--check` refuse the file. One column-0 declaration that differs from the master is still treated as an older master and replaced. |
| C37 | The hub keeps the skills as a full `{ id: on }` map for its level. `applyLevel` (the level pick and the `testMe.level` watcher) re-derives it for the new level: a toggle both levels share keeps its tick, a new toggle starts on. It then writes `testMe.skills`. HSK 3 → 1 keeps `reading` off if it was off and turns `pinyin` on. |
| C38 | VocabularyReview watches `vocabulary.reviewFocus` and rebuilds its set through `applyLevel`. A mounted Review starts on 坚持 after **Review these**. |
| C39 | `shadowed()` can now fire (C36), and indented copies are caught. `decl_end()` ends a `var` with no `;` at the next column-0 statement. `code_only()` keeps `${…}` expressions, and a function unit's bare name (`.map(fmtDuration)`) counts as a use. **Still open:** a regex literal containing a quote inside a stripped copy, and comment lines above a stripped copy. |
| C40 | The nine wrappers throw on a level without content instead of returning `PROFILE_LEVEL`. |
| S53 | Each quiz question carries `skill` (a `TESTME_QUIZ_SKILLS` id), and the filter throws on an id that has no toggle. `TESTME_SKILL_OF_HEADER` is retired. |
| S54 | **Open.** The deadline arithmetic is still typed in each timed screen's constructor and `resetFor`. |
| S55 | The four Speaking screens use `levelById(level).label`, and `speakingLevelLabel` is retired. |
| R17 | The specs use the `passrule.py` names. `--check` now also fails when a `RETIRED` name appears in `docs/*.md`, except the report files. |
| R18 | `profile.level` is handed over. `writeProfileLevel(level)` comes from the OnboardingLevel pick and the ProfileLevels switch, and is read through `profileLevelFrom`. It also writes each section's level key, so open hubs follow it. `PROFILE_LEVEL` is the handed-over level capped at `HIGHEST_UNLOCKED`. Profile, ProfileLevels and OnboardingLevel follow the key while mounted. `HIGHEST_UNLOCKED` stays a documented fixture, because no screen passes a mock. Documented in `docs/account.md`. |
| L20 | The launcher hands over the topic as `{ id }`. **Still open:** the Listening "Hard" rating (`maxTranscriptStage`) and the `PRIOR_SRS` comment form. |

### Round 10: coordinator fixes (2026-12-07)

The product owner's rule for this round: picking HSK 1 anywhere keeps the whole app on HSK 1 until the learner switches back.

| Finding | Fix |
|---|---|
| Level lock (new) | Every level menu (OnboardingLevel, ProfileLevels, and the Listening, Vocabulary, Writing, WritingChoose, TalkToMe and TestMe hubs) goes through `writeProfileLevel`, which writes every section's level and, on a change, clears the picks that name the old level's content. Test Me's locked preview returns to the learner's level instead of `HIGHEST_UNLOCKED`. Listening's Player, Quiz and Review accept only a clip of the current level (else the level's first clip, never the HSK 3 café clip) and also watch `listening.level`. Checked by switching between every pair of HSK 1–3 from each of the 8 pickers with all 52 screens open: each open screen renders exactly like the same screen opened fresh afterwards and like one opened on a clean store at the new level. A scan of every screen opened at HSK 1 and HSK 2 finds no other level's label outside level menus, unlock rules and hidden blocks. |
| S54 | `testMeSectionDeadline(minutes, startedAgoSec, now)` in `testme.js` replaces the 22 typed copies of the deadline arithmetic. Each of the 11 timed mock screens has one `stateFor(lv, len[, del], now)` used by both the constructor and `resetFor`, which also fixes Essay, WriteSentence and Order keeping the old level's draft or order after a level change. |
| C39 | `decl_end()` skips `/* */` comments and regex literals (so `/'/g` no longer swallows the rest of a script) and raises instead of deleting to the end when a string or bracket is left open. `strip()` removes only as many comment lines above a stale copy as the unit's master starts with, so a section heading above it stays. |
| L20 | The Player hands over the deepest transcript layer shown (`listening.transcriptStage`, read through `listeningTranscriptStageFrom`), the Quiz puts it in the attempt, and Review's rating now reaches **Hard**. `PRIOR_SRS` uses the §6.2 fixture comment, and `docs/code-standards.md` no longer cites `EXAM_MODE`. |

## Round 10 (app-wide level, shared deadline, quiz results: commits `0b627d5`, `d7bfd7f`, `5850537`, `75cc4fa`)

Scope: `git diff c8891e0..75cc4fa`. Audio blob-id swaps in `d7bfd7f` were not reviewed. Checked against `docs/code-standards.md` §6 rules 1, 2, 5, 6 and 7, and against the claims in "Round 10: coordinator fixes" above and in the `75cc4fa` commit message (breaker round 10: M2, M3, M4). Findings new in this round are marked **(new, r10)**. Findings from earlier rounds were not re-audited, except the four that round 10 claims to fix.

Method (scripts in the scratchpad, not committed):
- **Repo checks:** `python3 scripts/passrule.py --check design/*.dc.html` exits 0, and `python3 scripts/dc_check.py design/*.dc.html` reports all 52 screens `ok`.
- **Mount sweep:** every screen was evaluated in Node with a stub `DCLogic`, a shared fake `localStorage` with per-screen `storage` events, fake timers and a fake clock. At HSK 1, 2 and 3, all 52 screens mount and render (156 renders) with no `undefined`, `NaN` or `[object Object]`. Each set was then switched one level up from the Writing hub with every screen open, re-rendered with no errors, and unmounted with no listener left.
- **Level switches with screens closed:** switches were also run with the reading screen not mounted, and then compared with a fresh mount on a clean store at the new level. The canvas check in the coordinator's table does not cover this case.
- **Timed mock screens:** on all 11 timed mock screens and 4 level pairs (3→1, 1→2, 2→3, 3→2), the state was changed (draft text, picked answer, index), the level was switched, and the result was compared with a fresh mount. State, render and deadline span match, apart from the clock.
- **Quick Quiz units:** `testMeQuizResult` and `testMeQuizSampleNum` were run for every level, every non-empty skill set, and sizes 5/10/20. Smaller sizes were run as an edge case.
- **Listening:** the L20 path was walked from Player stage 3, through `listening.transcriptStage` and the Quiz attempt, to Review's `maxTranscriptStage`.
- **Sync script:** `passrule.strip()` and `main(['--check', …])` were run on hand-made samples: a regex with a quote, a heading above a stale copy, a stale copy with a longer or shorter comment than its master, an unterminated `/*`, a `var` with no `;` before an expression statement, and an open bracket.
- **Stale comments:** the screens were searched for comment lines that belonged to a `c8891e0` master and appear in no current master.

### Round 10 summary

| | Fixed | Partly fixed | Still open | Total |
|---|---|---|---|---|
| Claims in "Round 10: coordinator fixes" (level lock, S54, C39, L20) | 2 (S54, L20) | 2 (level lock, C39) | 0 | 4 |
| Breaker round-10 fixes in `75cc4fa` (M2, M3, M4) | 3 | 0 | 0 | 3 |
| New in round 10 | | | 8 (1 Medium, 7 Low) | 8 |

The round holds up well when run. Each of the 8 level menus calls `writeProfileLevel`, and with every screen open a switch lands every screen where a fresh mount would. The 11 timed screens have one `stateFor` each, and `testMeSectionDeadline` gives the same span as before. A Quick Quiz result adds up to the size picked, its misses match its wrong answers, and the last sample reads `N / N` for every skill set. The Hard rating can now be reached.

Two problems stand out:
- **C41:** `writeProfileLevel` does not clear `testMe.skills`. A Test Me screen that was not open during a level switch therefore drops a skill the learner never turned off. This is C37 again, outside the canvas.
- **C42:** the new comment-line rule in `strip()` already left the retired `VOCAB_SAVED_WORDS` comment orphaned in two screens. It also still deletes the rest of a script in two cases.

### Round-10 claims: disposition

| Claim | Verdict | Evidence |
|---|---|---|
| Level lock: every level menu goes through `writeProfileLevel` | **Partly fixed** | All 8 pickers call it (`Listening:1151`, `Vocabulary:1608`, `Writing:347`, `WritingChoose:635`, `TalkToMe:465`, `TestMe:1087`, `ProfileLevels:227`, `OnboardingLevel:268`). With all screens open, a switch matches a fresh mount. With the Test Me screens closed it does not (C41). 39 other writes of a section level key remain in 16 screens (S59). |
| S54: one deadline unit, one `stateFor` | **Fixed** | `testMeSectionDeadline` (`testme.js:454`) is used by all 11 screens. After a level change, state equals a fresh mount on every screen and every level pair. Each screen still types its own 4-line `resetFor` (accepted for the prototype). |
| C39: `decl_end` skips comments and regexes, raises on an open string or bracket, and keeps headings | **Partly fixed** | `/'/g` inside a stale copy no longer swallows the script, and an open bracket raises. Headings are kept only when the copy's comment is exactly as long as the master's. A retired name keeps none of its comment. Two depth-0 cases still delete to the end (C42). |
| L20: Hard rating reachable, `PRIOR_SRS` comment form | **Fixed** | Three `nextStage()` calls on the Player write `{ clipId: 'hsk1-rest', max: 3 }`. The next Quiz answer writes `maxTranscriptStage: 3`, and the Review's attempt carries 3. `PRIOR_SRS` uses the §6.2 form (`ListeningReview:1066`). |
| M2 (`75cc4fa`): Quick Quiz results follow size and skills | **Fixed** | Over 3 levels × 15 skill sets × sizes 5/10/20: totals equal the size, `total − correct` equals the misses, sample numbers increase, and the last one is `N / N`. At size 10 with every skill, the derived result equals the old fixture on all 3 levels. |
| M3: Profile's mock card follows the level | **Fixed** | `Profile:553` reads `TESTME_LAST_MOCKS[cur.level]`, and `cur` is capped at `HIGHEST_UNLOCKED` (`:524`), so the lookup cannot miss. |
| M4: Saved list per level | **Fixed** | `VOCAB_SAVED_WORDS_BY_LEVEL[st.level]` (`Vocabulary:1663`). `vocabWordPickFrom(val, level)` resolves saved picks only in that level's list. The data duplicates the catalogue (S58). |

### New findings (r10)

#### C41 · Medium · (new, r10) `writeProfileLevel` keeps `testMe.skills`, so a Test Me screen opened after a level switch drops a skill the learner never turned off
`writeProfileLevel` (`passrule.py:117`, cleared list at `:122-123`) clears every level-bound pick except `testMe.skills`. `testMe.skills` holds toggle ids, and the ids differ by level: HSK 1–2 have `pinyin`, HSK 3 has `chars`. Only the TestMe hub re-derives the ticks on a level change (`applyLevel`), and only while it is mounted.
- **Run in Node:** on HSK 3, **Start quiz** with every skill writes `["reading","grammar","listening","chars"]`. Close the hub and pick HSK 1 on the Vocabulary hub. A fresh TestMe hub then shows **Pinyin & Tones** off (`TestMe:974`, `absentIsOff`), and a fresh TestMeQuiz reads `{ reading, grammar, listening }` (`TestMeQuiz:642`). The bán question is missing, and Results has no Pinyin row.
- **The coordinator's check misses it:** a clean store at HSK 1 shows all four on. The canvas check passes only because the open hub rewrites the key.
- **Rules:** §6.2 says a destination never ignores a pick, and here it applies a pick the learner never made. The rule in `docs/account.md` is that a level change clears "the picks that name one level's content".

**Fix:** add `'testMe.skills'` to the list `writeProfileLevel` clears, so the next screen starts with every skill on. Also add it to the unit comment and to the cleared-keys list in `docs/account.md` (line 135).

#### C42 · Low · (new, r10) The comment rule in `strip()` orphans comments and eats headings, and `decl_end()` can still delete to the end
`MASTER_COMMENT_LINES` (`passrule.py:319`) counts the comment lines of the **current** master. `strip()` (`:429`) removes that many lines above a stale copy, whatever the copy's own comment is.
- **Orphaned in the repo now:**
  - **Where:** `VOCAB_SAVED_WORDS` was retired this round. A retired name is not in `MASTER_COMMENT_LINES`, so its count is 0, and its comment `// Saved words from Talk To Me & Test Me (菜单 uses HSK 3 classifier 张 from G3-012).` stayed behind at `Vocabulary.dc.html:1469` and `VocabularyLearn.dc.html:840`.
  - **Effect:** it now sits above unrelated code (`STATUS_META`, `BASE_AUDIO_MS`), and `--check` passes.
- **Sample, a heading eaten:** in `// Formatters\nfunction fmtDuration(s) {…}`, the copy has no comment and the master has one line, so the heading is removed. A 1-line comment above an old `writeProfileLevel` copy takes up to 4 more lines with it, because the master now has 5.
- **Sample, a comment left behind:** a copy with a 4-line comment whose master has 2 (`listeningClipIdFrom`) leaves 2 stale lines.
- **Sample, deleted to the end:** `var LEVELS = 1 /* oops` (unterminated comment) returns `len(code)` and deletes the rest of the script. An unterminated regex at depth 0 does the same. The docstring says "Raises … rather than delete the rest".
- **Sample, an expression statement deleted:** `var LEVELS = [1,2]\nwindow.keepMe = 5;` deletes `window.keepMe = 5;`. `NEXT_TOP` (`:414`) matches only declarations and comments.
- **Sample, a bare traceback:** the new `ValueError` comes out as a traceback that does not name the file being synced.

**Fix:**
- Remove the contiguous `//` block directly above a stale copy, stopping at a blank line, for retired names too. Have sync keep a blank line between a section heading and the code under it.
- In `decl_end()`, raise on every `break` path.
- End a `var` with no `;` at any column-0 line that does not continue an expression.
- Catch `ValueError` in `main` and print the file.
- Then delete the two orphan lines.

#### S56 · Low · (new, r10) Quick Quiz sample numbering lives in three places
- **Two copies of the flow order:** `testMeQuizSampleNum` (`testme.js:751`) rebuilds the order `TestMeQuiz` → `TestMeFeedback` (grammar) → `TestMeListen` (listening), which `testMeQuizFlow` (`:764`) already defines. A change to one does not reach the other.
- **Typed in TestMeListen:** it does not call the unit, and types `progressText: st.quizSize + ' / ' + st.quizSize` (`TestMeListen:801`). Opened in the canvas with Listening off, it reads `10 / 10`, while the unit would give `1`.
- **Redundant guard in TestMeFeedback:** `st.skills.grammar ? testMeQuizSampleNum(…) : 1` (`TestMeFeedback:704`) repeats the unit's own "not in this flow → index + 1" branch.

**Fix:** build the sample list from `testMeQuizFlow(level, skills)`, expanding `TestMeQuiz` to its question count. Call the unit in TestMeListen, and drop the guard.

#### S57 · Low · (new, r10) `TESTME_LAST_QUIZZES` types values the new unit derives, and the hub still reads the typed ones
- **`correct` is typed but no longer used for Results:** `testMeQuizResult` (`testme.js:724`) computes `correct` as `total − misses of that skill`, and ignores the typed `correct`. The TestMe hub's **Last quiz** card still sums the typed `correct` (`TestMe:1072`). The two agree today: all 3 levels were checked at size 10 with every skill.
- **Skill names copied by hand:** each skill's `name` is a hand copy of the `TESTME_QUIZ_SKILLS` label for the same `id`. The labels match today.
- **A third label set:** each miss carries a display `tag` as well as `skill`. `h2_guo` (`:322`) is tagged `Character` but filed under skill `pinyin`, so Results shows a "Character" miss inside the Pinyin & Tones row. This is the display-text keying that S53 removed.

**Rule:** §6.1 (one source) and C5 (derived values are not typed).

**Fix:**
- Drop `name` and `correct` from the fixture, and take the label from `testMeSkillDefs(level)`.
- Have the hub card call `testMeQuizResult(lv, 10, allSkills)`.
- Derive `tag` from `skill` (or document why they differ), and decide whether 过 is a `reading` miss at HSK 2.

#### S58 · Low · (new, r10) The per-level Saved list copies catalogue records, and `vocabWordPickFrom` checks the level only for saved picks
- **Catalogue copies:** `VOCAB_SAVED_WORDS_BY_LEVEL` (`vocabulary.js:453`) types full word records. Three of the six new ones duplicate `VOCAB_CATALOG_BY_LEVEL` entries field for field (14 shared fields, all equal): 饺子 (`:456` / `:197`), 准备 (`:476` / `:265`) and 介绍 (`:488` / `:209`). A fix to either copy silently diverges.
- **Inconsistent level check:**
  - `vocabWordPickFrom(val, level)` (`:1055`) now ties saved picks to `level`, but still accepts a browse pick of any level (`{ word: '谢谢', level: 1, source: 'browse' }` resolves at HSK 3).
  - `vocabReviewFocusFrom` rejects a pick whose `level` is not the current level.
  - The browse pick is cleared on a level change, so this is reachable only through stale storage.
- **Unclear error:** `VOCAB_SAVED_WORDS_BY_LEVEL[level]` is read before `val` is validated, so a level without content fails as `Cannot read properties of undefined (reading 'filter')` rather than a named error.

**Fix:**
- Store saved entries as `{ word, level, source, sourceLabel }`, resolve them through `vocabLookupCatalogWord`, and keep full data only for words outside the HSK 1–3 catalogue (辣).
- Reject a browse pick whose `level` is not the current level.
- Throw a named error when the level has no saved list.

#### S59 · Low · (new, r10) 39 direct writes of section level keys remain next to the one level writer
`writeProfileLevel` is meant to be the single path for a level, but 16 screens still write `writing.level` (19), `vocabulary.level` (12), `testMe.level` (7) or `listening.level` (1) themselves, on navigation. Examples: `Vocabulary:1505-1514`, `WritingChoose:552-611`, `TestMe:995-1018`, `Listening:1195`, `VocabularyQuiz:708`.
- **Always redundant today:** each screen's `state.level` follows its key, and the TestMe preview writes `unlockedLevel()`. So every such write stores the value already there, or the value the reader would fall back to anyway.
- **A second, unguarded path:** these writes bypass the clearing in `writeProfileLevel`. If a screen's `state.level` ever drifts, for example in a future preview mode, the sections split without any picks being cleared.
- **Rules:** §6.5 (remove what no longer feeds anything) and §6.2 (one writer per handed-over key).

**Fix:** delete them, and let `--check` fail on `writeSession('<section>.level'` outside `writeProfileLevel`. The Listening clip tap needs no level write either, because every listed clip has the current level.

#### R19 · Low · (new, r10) Spec and comments still describe per-hub levels
- **Listening spec:** `docs/listening.md:52` says `listening.level` is "the level picked on the hub, also written with each clip tap". It is now the app-wide level written by `writeProfileLevel`.
- **Listening unit:** `listening.js:860` says "The level picked on the Listening hub" above `listeningLevelFrom`.
- **Account spec:** `docs/account.md:135` lists the cleared keys without `testMe.skills` (C41).
- **Round-10 claim:** the C39 entry in "Round 10: coordinator fixes" claims that "a section heading above it stays", which does not hold (C42).

**Fix:** reword these lines to the app-wide rule, and correct the cleared-key list once C41 is fixed.

#### L21 · Low · (new, r10) Small leftovers in the new code
- **One rule, two places:** `attemptFor` re-validates the stage with `[1, 2, 3].indexOf(a.maxTranscriptStage)` (`ListeningReview:1072`), a second copy of the domain that `listeningTranscriptStageFrom` (`listening.js:843`) owns. Call the unit instead: `listeningTranscriptStageFrom({ clipId: clip.id, max: a.maxTranscriptStage }, clip.id)`.
- **Redundant render key and lookup:** Profile renders `takeMockLabel: cur.label` (`Profile:596`) next to `curLabel`, which is the same value. `mockLv = levelById(lastMock.level)` (`:554`) is always `cur` now that the card follows the level.
- **Hidden dependency:**
  - **The reader:** `listeningClipIdFrom(v)` (`listening.js:834`) reads `listening.level` from storage inside itself.
  - **The pattern:** its siblings take the level as an argument (`vocabReviewFocusFrom(val, level)`, `vocabWordPickFrom(val, level)`).
  - **Fix:** take `level` as a parameter, so the three Listening screens pass the level they render.

#### Nits (not counted)
- **Clearing order:** `writeProfileLevel` clears the picks before it writes the level keys. So a mounted ListeningPlayer, Quiz and Review first re-resolve the clip on the **old** level, and a mounted VocabularyLearn resets twice (`resetSession` at HSK 3, then again). Writing the level keys first removes the transient step.
- **PROFILE_LEVEL formula typed again:** `Math.min(profileLevelFrom(v), HIGHEST_UNLOCKED)` appears again in `writeProfileLevel`, `Profile:524` and `ProfileLevels:242`. A `profileOpenLevel(v)` unit would hold it once.
- **Unchecked size:**
  - **Precondition:** `testMeQuizResult` and `testMeQuizSampleNum` assume that `size` is at least the number of ticked skills or samples.
  - **What breaks:** with size 1–4, the totals exceed the size and sample numbers exceed `N`.
  - **Why it is a nit:** `QUIZ_SIZES` is `[5, 10, 20]`, so this is unreachable. Throw on a smaller size rather than leave it implicit.
- **Pessimistic small quiz:** a size-5 quiz keeps all of the fixture's misses. HSK 3 with every skill therefore scores 2/5 (40%), where size 10 scores 7/10. This is a product choice, but worth a line in `docs/test-me.md`.
- **Stroke reset outside `stateFor`:** WriteChar resets `strokesByIdx` in both the constructor and `resetFor`, outside `stateFor`.
- **Dead clamp, carried over from r9b:** the TestMe hub constructor still clamps `testMeReadLevel()` to `HIGHEST_UNLOCKED` (`TestMe:965`).

### Which new duplications are acceptable

| Duplicated thing | Copies | Prototype verdict | Real app |
|---|---|---|---|
| Section level writes outside `writeProfileLevel` | 39 in 16 screens | **Fix now (S59)**: delete | one `profile.level` store |
| Saved words that copy catalogue records | 3 records × 14 fields | Fix with S58 | `user_vocab` rows referencing `words` |
| Quick Quiz flow order (`testMeQuizFlow`, `testMeQuizSampleNum`, TestMeListen) | 3 | Fix with S56 | one quiz session |
| Typed `name` / `correct` in `TESTME_LAST_QUIZZES` | 3 levels × 4 skills | Fix with S57 | derived from the attempt |
| `TESTME_LAST_MOCKS` and `VOCAB_LEVEL_PROGRESS` synced into Profile | 1 master each, synced | Acceptable (§6.1) | `data/` + API |
| `resetFor` body in the 11 timed mock screens | 11 × 4 lines | Acceptable for the prototype | `useCountdown` |

**Fix now, in order:**
1. **C41:** clear `testMe.skills` in `writeProfileLevel`.
2. **C42:** make `strip()` remove only the copy's own comment block, and make `decl_end()` raise on every unknown end. Delete the two orphan comment lines.
3. **S59:** delete the 39 redundant level writes and add the `--check` rule.
4. **S56, S57, S58:** derive the sample list from the flow and the quiz scores from the misses, and make the saved words catalogue references.
5. **R19, L21:** update the comments and specs, and tidy the Listening and Profile leftovers.

### Round 10b: coordinator fixes (2026-12-07)

| Finding | Fix |
|---|---|
| C41 | `writeProfileLevel` also clears `testMe.skills`. The open TestMe hub no longer carries ticks across a level change either: `applyLevel` starts every skill on when the learner's level changes and keeps the ticks only for a locked preview and the way back from it, so open and closed screens agree. The switch test now leaves stale `testMe.skills` and `listening.transcriptStage` behind at every start level and passes for all six level pairs from all 8 pickers (it fails 40 checks per pair on the previous code). |
| C42 | `strip()` removes the whole `//` block directly above a stale copy, up to a blank line or code, retired names included; `MASTER_COMMENT_LINES` is gone. `decl_end()` raises on an unterminated comment or regex as well as an open string or bracket, and a `var` with no `;` ends at any column-0 line that starts a new statement (`starts_statement`), so `window.keepMe = 5;` survives. `main` names the file when it raises. The two orphaned `VOCAB_SAVED_WORDS` comments are deleted, and no comment line from an old master is left in any screen (checked against every master since `c8891e0`). This corrects the round-10 claim that a heading directly above a copy stays: a heading must be separated from it by a blank line. |
| S59 | The 39 section-level writes are deleted, with the handlers that did nothing else (`openQuiz`, `openChoose`, `openSentences`, `openReview`, `syncLevel` ×6, `startSpeaking`) and their render keys and bindings. `writeProfileLevel` writes the keys through `SECTION_LEVEL_KEYS`, and `--check` fails on a literal `writeSession('<section>.level'` anywhere (`LEVEL_WRITE`). |
| S56 | `testMeQuizSampleNum` builds its sample list from `testMeQuizFlow` and throws when the size cannot hold the samples. TestMeListen calls it (and its progress bar now follows), and TestMeFeedback's guard is gone. |
| S57 | `TESTME_LAST_QUIZZES` keeps only each skill's question count and the misses. `testMeQuizResult` derives `name` and miss `tag` from `testMeSkillDefs` and `correct` from the misses, and throws on a size smaller than the skill count. The hub's **Last quiz** card reads `testMeQuizResult(level, 10, every skill)` (8, 7 and 7 of 10, as before). 过 stays a Pinyin & Tones miss at HSK 2 (guó vs guò). |
| S58 | 饺子, 准备 and 介绍 are stored as `{ word, level, source, sourceLabel }` and resolved by the new `vocabSavedWords(level)` through `vocabLookupCatalogWord`. `vocabSavedWords` throws a named error for a level with no list, and `vocabWordPickFrom` rejects a browse pick of another level. |
| R19 | `docs/listening.md`, `listening.js` (`listeningLevelFrom`) and the writer columns for `vocabulary.level`, `writing.level` and `testMe.level` describe the single writer. `docs/account.md` lists `testMe.skills` and the `--check` rule. |
| L21 | `attemptFor` validates the stage through `listeningTranscriptStageFrom`. `listeningClipIdFrom(v, level)` takes the level from its caller. Profile drops `takeMockLabel` and `mockLv`. |
| Nits | `profileOpenLevel(v)` holds the capped-level formula (used by `PROFILE_LEVEL`, `writeProfileLevel`, Profile and ProfileLevels). `writeProfileLevel` writes the level keys before clearing. The TestMe hub's dead clamp is gone. `docs/test-me.md` records that a smaller quiz keeps the fixture's misses. Not changed: WriteChar's `strokesByIdx` reset (instance data, not state). |

## Round 11 (full HSK 1–3 vocabulary and spoken exam questions: commits `bf9f158`, `cc59fd5`)

Scope: `git diff 1fedb1b..cc59fd5`. The bulk data (`assets/audio/r11/*.mp4`, the card text in `data/vocab_gen/out/*.json`) was not reviewed for content, only for its shape and how it is generated. Checked against `docs/code-standards.md` §4 and §6 rules 1, 2, 5, 6 and 7. All findings are new in this round **(new, r11)**. Earlier findings were not re-audited.

Method (scripts in the session scratchpad, not committed):
- **Repo checks:** `python3 scripts/passrule.py --check design/*.dc.html` exits 0. `python3 scripts/dc_check.py design/*.dc.html` reports all 52 screens `ok`. `python3 scripts/vocab_build.py --check` exits 0 and prints no missing recordings. `python3 scripts/vocab_check.py data/vocab_gen/existing.json data/vocab_gen/out/*.json` reports 994 cards, 0 errors and 22 warnings.
- **Build, before and after:** the Vocabulary screens at `1fedb1b` and at `cc59fd5` were mounted in Node at HSK 1, 2 and 3. VocabularyLearn was walked through its 5 learn cards at each level, and the callout and grammar note were compared.
- **Build internals:** `vocab_build.build()` and `apply_audio()` were run directly. In one run `blobmap.json` was patched to simulate a re-recorded clip. The hand-made sources were checked for duplicate `(word, level)` keys and the official lists for repeats.
- **Validator:** `vocab_check` was run on hand-made edge cases: wrong neutral tones, erhua, 一 and 不 before different tones, uppercase and NFD pinyin, and 嗯 `ǹg`/`Ng`. `readings_for` was run for every HSK 1–7 word. All 994 sources were scanned for neutral tones that pass only through the relaxed rule.
- **Catalogue units:** catalogue and audio coverage were checked through `vocabSayText`, along with words that appear at more than one level, statuses against the review deck and the hub counts, Saved records against catalogue cards, `VOCAB_MW_PINYIN` against card pinyin, topics per level, and `vocabWordPickFrom` with odd `level` types.
- **Listening exam mode:** ListeningQuiz was run in exam mode at HSK 1, 2 and 3 with fake intervals and a fake `Audio`, to the end of each item. All 26 `spoken.sec` values were compared with the real clip lengths (`afinfo`).
- **Size:** each `@unit` block in `vocabulary.js` was measured, along with each screen's copy and what each screen reads.

### Round 11 summary

| | High | Medium | Low | Total |
|---|---|---|---|---|
| New in round 11 | 1 (C43) | 2 (C44, C45) | 8 (S60–S63, R20, L22–L24) | 11 |

The spoken exam questions (`bf9f158`) work as specified. Each exam play is the clip, a 1 s pause, then the question. Each item plays twice, and the question audio is stopped on next, clip change, exam toggle and unmount. Every `spoken.sec` covers its clip: the clips run 1.73–3.34 s against 2–4 s. The cumulative Browse is also correct. HSK N lists HSK 1..N, with this level's words first and a badge on lower-level words. The scope chip narrows the list to one level. Every word and sentence of the 993 cards has a recording.

The problems are in the build:
- **C43:** `vocab_build.py` loses the curated fields and the second-sense cards of the hand-made catalogue, so no card shows a separable-verb or "new meaning" callout any more.
- **C44:** the generated audio block cannot be regenerated.
- **C45:** the generated statuses put 73 Due chips into HSK 1–3 Browse while Today says 5 are due.

### New findings (r11)

#### C43 · High · (new, r11) The catalogue build drops the hand-made cards' separable-verb and new-sense data and one of the two 站 cards
`build()` copies only `FIELDS` (`vocab_build.py:29`) from a source card (`:67`). The 54 hand-made cards in `data/vocab_gen/existing.json` also carry `separable` (6), `grammarId` (6), `grammarNote` (8), `noteTone` (8) and `newSenseAt` (2), and the build drops all of them. VocabularyLearn still reads them (`VocabularyLearn:3539-3559`, `:3616-3620`).
- **Run in Node:** walking the learn cards at `1fedb1b` against `cc59fd5`:
  - HSK 1 睡觉 and HSK 2 帮忙 lose "Separable · 离合词" and their split-usage note.
  - HSK 3 见面 loses the same.
  - HSK 3 过去 ("New meaning at HSK 3") is gone from the deck: `VOCAB_LEARN_ORDER[3]` now starts with 相信.
  - No card in the catalogue has any of these fields, so the callouts cannot appear anywhere.
- **Second senses collapse:**
  - **站:** `hand` is a dict keyed by `(word, level)` (`:52`), and `existing.json` has two `('站', 2)` cards: "station" (`new`) and "to stand" (`learning`, `newSenseAt: 3`). The later one silently wins. "Station" is gone, so its recorded sentence 前面就是地铁站。 is now orphaned in `VOCAB_AUDIO_SRC`.
  - **Learn deck:** `VOCAB_LEARN_ORDER[2]` starts with 站, a "new word" whose status is `learning`.
  - **过去:** its only hand card is the HSK 3 sense ("the past", `newSenseAt: 3`), so the **HSK 2** card now teaches the HSK 3 meaning.
  - **Card count:** this is why "54 hand-made + 940 generated" gives 993 cards, not 994.
- **The comment points elsewhere:** the comment at `:62` blames "the official list repeats a few words (站)". In fact `hsk1/2/3.json` have no repeats (300, 197 and 496 unique words), so that `seen` guard never fires.
- **Rules:** §6.5 (Learn keeps render paths fed by fields no card has). The spec still describes the feature (R20).

**Fix:**
- Carry the curated fields through the build: add them to `FIELDS`, or copy every key of a hand card.
- Derive `separable` and `grammarId` for **all** HSK 1–3 separable verbs from `data/hsk/2025/grammar.json` (G1-007, G2-005, G3-005, G3-006). The spec lists 19 such verbs, and today only 6 hand cards were ever flagged.
- Give a new-sense card its own place, for example a `senses` list on the HSK 2 card that `vocabWordsUpTo`/Learn shows at `newSenseAt`, or an HSK 3 entry with `level: 2, newSenseAt: 3` as before.
- Make the build raise on a duplicate hand key instead of overwriting.
- Restore 站 "station" (or decide which sense is HSK 2), and correct the `:62` comment.

#### C44 · Medium · (new, r11) The generated `VOCAB_AUDIO_SRC` block is never recognised again, so re-recorded or removed clips are not picked up
`apply_audio` (`vocab_build.py:137`) looks for `GEN_START`: the header line followed by `\n` (`:134`). It then writes that header as the first item of a `',\n'.join(...)` (`:152`), so the file gets `…blobmap.json),\n`, with a comma after the comment. `GEN_START in body` is therefore never true again (checked: false verbatim, true with the comma).
- **Effects:**
  - On the next run, every earlier generated entry matches the "hand-kept" regex (`:145`) and is kept as hand data.
  - A clip whose blob changed is skipped because `said not in hand` fails. Patching `blobmap.json` with a new URL for `vs_00_00` leaves the output byte-identical.
  - A clip dropped from the manifest is never removed.
  - Each run that adds clips stacks another header: `vocabulary.js` has four, at `:111`, `:137`, `:738` and `:1994`, and every Vocabulary screen copies them.
- **Why `--check` passes:** the stale state is a fixed point of the build.
- **Rules:** §3 asks build scripts to be idempotent, with a test that two runs give identical bytes.

**Fix:**
- Make the build own the whole map. Keep the hand-recorded entries in a committed data file (for example `assets/audio/vocab_hand.json`, from the README tables), and regenerate `var VOCAB_AUDIO_SRC = {…}` from that file plus `r11/manifest.json` and `blobmap.json` on every run.
- At the least, emit the header without a trailing comma and strip from the header line to the end of the map.
- Add tests:
  - two runs give identical bytes;
  - a changed blob changes the output;
  - a removed clip disappears.
- Then delete the three extra headers.

#### C45 · Medium · (new, r11) Generated statuses contradict the review deck and the hub counts
The build fills the "in progress" quota by cycling `IN_PROGRESS = ['learning', 'due', 'learning', 'mistake', 'due']` (`vocab_build.py:28`). The review deck and the Today card remain typed fixtures: `VOCAB_REVIEW_BY_LEVEL` has 5 words and `VOCAB_LEVEL_PROGRESS.overdue` is 1.
- **Run in Node:**

  | Level | Browse | Today | Review holds |
  |---|---|---|---|
  | HSK 1 | 21 Due and 10 Mistake chips | "1 overdue · 4 due today" | 5 words |
  | HSK 1–3 | 73 Due and 35 Mistake chips | "1 overdue · 4 due today" | 5 words |

  So 68 words are labelled Due that no review will ever bring back.
- **Unseen count:** the hub computes `unseen` from `LEVELS.words` (500 and 1,000) but the catalogue has 497 and 993 cards. At HSK 3 the hub shows "450 new out of 1000 cumulative words" while Browse has 443 New chips (`Vocabulary:4172-4173`).
- **Rules:** §4 rule 4 and C5 (derive, don't store). A status the learner sees must agree with the deck that acts on it.

**Fix:**
- Have the build give `due`/`mistake` only to the words that `VOCAB_REVIEW_BY_LEVEL[lv]` names, with the rest of the in-progress quota as `learning`. Derive `overdue` from them, or derive the review deck from the statuses.
- Compute `unseen` from the cards in scope, or state in `docs/vocabulary.md` §7a why the official count (1,000) and the list (993) differ.

#### S60 · Low · (new, r11) The Saved list's full records now duplicate catalogue cards and disagree with them
`VOCAB_SAVED_WORDS_BY_LEVEL` keeps full records for 苹果, 本 (HSK 1), 运动 (HSK 2) and 菜单, 碗, 提高 (HSK 3) (`vocabulary.js:3028-3080`). With the full catalogue, all six now have catalogue cards, and every one differs from its card:
- 本: `meanings`, `parts` and the whole example sentence.
- 运动: `meanings`, `pos` and the sentence.
- 碗: `meanings`, `measureWords` and the sentence.
- 苹果, 菜单, 提高: `parts` and the sentence.

So the same word opens a different card from Saved than from Browse. The unit comment says "full records are kept only for words outside it" (`:3027`), which is no longer true. This is S58 again, at a larger scale.

**Rule:** §6.1 (one master).

**Fix:**
- Store the six as `{ word, level, source, sourceLabel }` references, and keep a full record only for 辣 (HSK 4).
- If the saved sentence matters (it is the one met in Talk To Me), keep it as an explicit `savedExample` override and document it in `docs/vocabulary.md`.
- Drop `sentAudio` (L24).

#### S61 · Low · (new, r11) The 427 KB catalogue and the 137 KB audio map are copied into screens that read a few entries
Each Vocabulary screen grew from about 107 KB to 454–640 KB, about 3.5 MB across the six. `VOCAB_CATALOG_BY_LEVEL` is 427 KB and `VOCAB_AUDIO_SRC` is 137 KB (1,989 entries).
- **Hub and Learn:** need both, for Browse and for any word pick.
- **VocabularyQuiz and VocabularyQuizResults:** carry the catalogue only so `vocabSayText` can read `say` for 15 quiz words, and the whole audio map for those same 15.
- **VocabularySummary and VocabularyReview:** carry the catalogue for about 10 `vocabLookupCatalogWord` calls, plus the focus words. Review also carries the audio map.

About 1.7 MB of catalogue and 0.4 MB of audio map are therefore never reachable. Rule 1 keeps the copies honest, but nothing keeps them small.

**Fix:** have `vocab_build.py` generate two small units, and have only the hub and Learn carry the full catalogue and audio map:
- `VOCAB_SAY` (about 30 entries) for `vocabSayText`.
- `VOCAB_DECK_CARDS` / `VOCAB_DECK_AUDIO_SRC`, holding the records and clips of every word that `VOCAB_LEARN_ORDER`, `VOCAB_REVIEW_BY_LEVEL`, `VOCAB_QUIZ_BY_LEVEL` and the Saved list name.

#### S62 · Low · (new, r11) Tables the build could derive are typed, and two copies of the topic list disagree
- **`VOCAB_MW_PINYIN`:** grew to 26 typed entries (`vocabulary.js:2002`). All 26 equal the pinyin of the measure word's own catalogue card, and the build only checks that each is present (`vocab_build.py:92-96`). **Fix:** generate it from the catalogue for the measure words in use.
- **`VOCAB_TOPICS_BY_LEVEL[3]`:** now includes `Basic Info`, so the cumulative HSK 1–3 list can be filtered by it. This disagrees with the spec (`docs/vocabulary.md:57`: HSK 3 has 6 macro-topics) and with the validator's own typed `TOPICS[3]` (`vocab_check.py:23`). Under **HSK 3 only**, the chip always gives 0 rows (HSK 3 has 0 Basic Info cards). **Fix:** derive the chips from the topics present in `catalog` for the current scope, and read the per-level topic list from one data source in both the unit and the validator.
- **`say` rule:** the `子 → 桌子` case is hard-coded in `build()` (`:71-72`), outside `SAY_PARTICLES` and the docstring. **Fix:** put it in the table.

#### S63 · Low · (new, r11) `vocabSayText` looks up only the level it is given and falls back silently, and the say rule is written three times
`vocabSayText(word, level)` (`vocabulary.js:3612`) searches `VOCAB_CATALOG_BY_LEVEL[level]` and returns the bare word when nothing matches.
- **Wrong level passed:** VocabularyQuiz (`:3641`) and VocabularyQuizResults (`:3623`) pass `this.state.level`, but the HSK 2 and HSK 3 quizzes include lower-level words. For example, the HSK 3 quiz has 饺子 and 便宜 from HSK 1 and 地铁 and 介绍 from HSK 2.
- **Latent today:** none of the quiz words has a `say`. Five characters have a different card per level, though (还, 地, 得, 只, 长). A lower-level 还 in the HSK 3 quiz would play 还书 (huán), and 的 would play the bare particle. Nothing would fail.
- **Duplicate rule:** VocabularyLearn (`:3496`) and VocabularyReview (`:3666`) write `w.say || w.word` again instead of calling the unit.
- **Rule:** §6.7 (lookups fail loudly).

**Fix:** make it `vocabSayText(card)`, taking the record, or `(word, wordLevel)` through `vocabLookupCatalogWord`, which throws. Use it in all four screens, and give quiz options their `level`.

#### L22 · Low · (new, r11) `vocab_check.py` is looser than its docstring and crashes on some inputs
- **Neutral tones:** `match()` accepts a neutral tone on **any** non-first syllable of a word, and on 子么们的了着过吗呢吧啊个头上下里来去 even as the first syllable (`:264`). In Node, 中国 `Zhōngguo`, 上课 `shangkè` and a standalone 去 `qu` all pass with no error or warning. The docstring says neutral tones are "allowed only where the dictionary or the character's readings allow them" (`:12-13`).
  - **No bad data got through:** a scan of the 994 sources found 87 neutral readings that pass only through this rule. Every one checked is legitimate: 上 shang (31), 个 ge (18), 里 li (13), 学生 xuésheng, directional complements and reduplication.
- **Crash on 嗯:** `readings_for` (`:173`) does not catch `ValueError`. `TONES` lacks ń ň ǹ (and ḿ), so any sentence containing 嗯 (`ǹg` in `hsk4.json`) aborts the whole run with a traceback instead of reporting the card. Verified with `Ng, hǎo de.`
- **Dead code:**
  - The erhua "join" loop (`:194-199`) appends the same token in both branches.
  - `sent_hz` (`:186`) is an alias for `hz`, and the global `SENT_HZ` is used to pass state into `match()`.
  - `_fill_char_readings` rewrites `CHARS[ch]` with an empty set (`:63-65`).
- **Unchecked build:** `vocab_build.py` imports the validator but never runs it, and `--check` does not validate either. An edit to `out/*.json` reaches the catalogue unchecked. `docs/vocabulary.md` §7a makes "0 errors" a manual step.

**Fix:**
- Allow a neutral tone only when the dictionary entry has it, or for the listed suffix characters in non-initial position. Report other cases as a warning.
- Catch `ValueError` in `readings_for`, and add the syllabic-nasal tone letters.
- Delete the dead code, and pass the sentence's hanzi as an argument.
- Run `V.check` over all sources from `vocab_build.py`, in both modes.

#### L23 · Low · (new, r11) Leftovers in `vocab_build.py` and `audio_cut.py`
- **Unused key:** `card['_hand']` (`vocab_build.py:76`) is set and never read.
- **`audio_cut.py`:**
  - It leaves `<tag>.wav` in the output folder (only the per-clip WAVs are removed), and never closes the input `wave`.
  - It depends on macOS `afconvert`, which the usage line does not mention.
  - It is all module-level code, so nothing can be tested. The constants 441 and 2205 silently assume the 44.1 kHz it forces.
- **Unscripted step:** no committed script produces `r11/manifest.json` or `blobmap.json`, and the near-duplicate pass (difflib ≥ 0.8) behind `near_duplicates.json` is not committed either. The pipeline from batch to app is reproducible only up to the cut.
- **No tests:** none of the three new scripts has tests. §3 lists idempotence and output invariants for `build_hsk.py`, and C44 is exactly such a failure.

**Fix:**
- Drop `_hand`, and remove the temporary WAV.
- Wrap `audio_cut.py` in `main()`, and state the macOS requirement.
- Commit the manifest/blobmap and dedupe steps, or document them in `data/vocab_gen/AUDIO.md`.
- Add `scripts/tests` for the build, covering C43, C44 and C45, and for the validator, covering the L22 cases.

#### R20 · Low · (new, r11) Spec, comments and screen text that no longer hold
- **Removed feature still in the spec:** `docs/vocabulary.md:19`, `:83`, `:98`, `:171` and `:191` describe the separable-verb and "New meaning at HSK N" callouts, and an HSK 3 learn deck that starts with 过去. Since C43, none of this holds, and the deck starts with 相信.
- **Card count:** `docs/vocabulary.md:277` gives "54 hand-made + 940 generated" next to "300, 197 and 496 cards" (993), and does not say that one hand card is dropped.
- **Saved wording:** `docs/vocabulary.md:10` says the Saved list builds up, then "so an HSK 1 learner never lands on another level's saved words". An HSK 3 learner now sees HSK 1 and 2 saves, so say "never a higher level's".
- **Generated catalogue, unmarked:** the catalogue comment (`vocabulary.js:2020`, "V2 curriculum order, V4 level-gated measure words") does not say the block is generated by `vocab_build.py` and must not be edited by hand. `VOCAB_LEARN_ORDER`'s "Daily 5 new words" includes a `learning` word (C43). The Saved comment (`:3027`) is wrong (S60).
- **Recording brief:** `data/vocab_gen/AUDIO.md:16` tells audio agents to run `data/vocab_gen/audio_work/cutdp.py`, which is not committed. The committed cutter is `scripts/audio_cut.py`.
- **Empty Browse state:** the text says "Nothing in {{levelLabel}} matches…", with the button "Show all {{levelLabel}}" (`Vocabulary:253-254`). With the default scope the search covers HSK 1–N, and the button shows HSK 1–N too. Use the browse heading's range.

**Fix:** reword these lines in place (§4 rule 7). Mark the generated block in the unit with "generated by `scripts/vocab_build.py` — do not edit".

#### L24 · Low · (new, r11) Small leftovers in the Vocabulary units and screens
- **Loose level check:** `vocabWordPickFrom` accepts a browse pick whose `level` is `'1'` or `[1]`, through `val.level <= level` and `hasOwnProperty`'s string key (`vocabulary.js:3662`). It then hands that non-number level on, where `contextLevel === newSenseAt` and `levelById` expect an integer. The previous check was `===`. **Fix:** require `typeof val.level === 'number'`.
- **Dead audio entries:**
  - `'差'`: its card now says 很差.
  - `'前面就是地铁站。'`: the dropped 站 card (C43).
- **Flag with no meaning:** `sentAudio: true` on the Saved records, and the `|| w.sentAudio` fallback at `VocabularyLearn:3563`, mean nothing now that every sentence is recorded.
- **Label built by hand:** the scope chip `'HSK 1–' + st.level` (`Vocabulary:4228`) and `browseHeading` (`:4355`) build a level-range label by hand. §4 rule 11 says labels come from `levels`. **Fix:** add a `levelRangeLabel(1, n)` formatter next to `levelById`.

#### Nits (not counted)
- **Status text during the pause:** ListeningQuiz shows "Question · play N of M" during the 1 s pause before the question as well (`:1341`, `st.sec >= durationSec`). Use `durationSec + EXAM_QUESTION_LEAD_SEC`.
- **Typed clip lengths:** the 26 `spoken.sec` values are typed ceilings of the clip lengths. They are correct today (checked with `afinfo`), but a re-recorded question needs a hand edit.
- **Unread field:** `LISTENING_CLIPS[...].questions[].spoken` is synced into Listening, ListeningPlayer and ListeningReview, which never read it. This is accepted, because the clip table is one unit.
- **Browse size:** Browse builds up to 993 row objects with closures on every render. That takes about 1 ms in Node, and the DOM cost was not measured. Consider paging if the canvas lags.
- **Throw order:** `vocabWordPickFrom` throws for a level with no Saved list before it checks `val`. This is unreachable, because `vocabLevelFrom` caps the level at 3.
- **No NFC step:** `vocab_check.tokenize` does not normalize to NFC, so decomposed (NFD) pinyin is reported as unreadable.

### Which new duplications are acceptable

| Duplicated thing | Copies | Prototype verdict | Real app |
|---|---|---|---|
| `VOCAB_CATALOG_BY_LEVEL` (427 KB) synced into 6 screens | 1 master, 6 copies | Acceptable in the hub and Learn. **Trim the other 4 (S61)** | `words` table + API |
| `VOCAB_AUDIO_SRC` (1,989 entries) in 5 screens | 1 master, 5 copies | Same as above: subset for Quiz, QuizResults and Review | audio URL column on `words` |
| Saved full records next to their catalogue cards | 6 records | **Fix now (S60)** | `user_vocab` referencing `words` |
| `VOCAB_MW_PINYIN`, topic lists in the unit and the validator | 26 entries, 2 topic lists | Fix with S62: generate them | `levels` / `words` |
| `say || word` rule | unit + 2 screens | Fix with S63 | one `audioText(word)` |
| `STATUS_TARGETS` in the build and in `docs/vocabulary.md` §7a | 2 | Acceptable (doc states the fixture) | real SRS state |

**Fix now, in order:**
1. **C43:** carry the curated fields through the build, derive separable verbs from `grammar.json`, restore the second senses, and raise on duplicate hand keys.
2. **C44:** make the build own `VOCAB_AUDIO_SRC` with an idempotence test, and delete the extra headers.
3. **C45:** derive `due`/`mistake` statuses from the review deck, or the reverse, and the hub's unseen count from the catalogue.
4. **S60, S63:** make the Saved catalogue words references, and make `vocabSayText` take the card.
5. **S61, S62:** generate the small units and the derived tables.
6. **L22, L23, L24, R20:** tighten the validator and run it from the build, add the script tests, tidy the leftovers, and reword the spec and comments.

### Round 11: coordinator fixes (2026-12-07)

| Finding | Fix |
|---|---|
| C43 | The build copies every field of a hand-made card. A card with `newSenseAt: N` is listed under HSK N (站 "to stand" and 过去 "the past" at HSK 3, as before), and a second hand-made base card for one word stops the build. 站 "station" is back at HSK 2, and 过去 has a new HSK 2 card for its verb sense ("to go over", sentence recorded). `VOCAB_LEARN_ORDER[3]` starts with 过去 again. All 19 separable verbs in `grammar.json` are flagged; hand notes win, the others get a note saying what can go inside. The `站` comment is gone. |
| C44 | The build owns `VOCAB_AUDIO_SRC` below a marker line: it keeps the hand entries above it and regenerates the rest from `r11/manifest.json` + `blobmap.json`, only for texts a card or saved word plays. The stacked headers and the dead `差` entry are gone. A second build pass is byte-identical. |
| C45 | `due` / `mistake` only on the review deck's words (5 per level); every other in-progress card is `learning`. `VOCAB_LEVEL_PROGRESS` gains a generated `total` (300 / 497 / 993), which the hub's `unseen` count and Profile use instead of the syllabus round numbers. |
| S60 | The Saved list holds references to catalogue cards; only 辣 (HSK 4) keeps a full record. `sentAudio` is gone. |
| S61 | The build generates `VOCAB_DECK_CARDS` and `VOCAB_DECK_AUDIO_SRC`. `vocabLookupCatalogWord` and `vocabReviewFocusFrom` read the deck cards, and Review, Quiz and Quiz results play from the deck map, so Review / Quiz / QuizResults / Summary went from 454–613 KB to 46–76 KB. |
| S62 | `VOCAB_MW_PINYIN` is generated from each measure word's own card (or the character's single reading). Topic chips are derived from the topics present in the current scope. `子 → 桌子` is in `SAY_PARTICLES`. |
| S63 | `vocabSayText(card)` takes the card; every screen calls it (Quiz and Quiz results resolve the answer's card at the question's level). |
| L22 | (delegated) The validator allows a neutral tone only where the dictionary, a listed suffix in non-initial position, an enclitic after a numeral or noun, or reduplication allows it; handles ń ň ǹ ḿ and NFD input; reports unreadable readings instead of crashing; dead code removed; `check_files()` is called by the build. `scripts/tests/test_vocab_check.py`: 42 checks. |
| L23 | (delegated) `audio_cut.py` has a `main()`, removes its temporary WAV, closes its input and derives frame sizes from the sample rate. `scripts/vocab_dupes.py` commits the near-duplicate scan. `data/vocab_gen/AUDIO.md` documents how the manifest and blobmap are made. `_hand` is gone. |
| L24 | `vocabWordPickFrom` requires a numeric level. `levelRangeLabel(a, b)` builds the range labels. |
| R20 | `docs/vocabulary.md` §7a rewritten (sources, later-sense cards, build outputs, separable verbs, statuses); the Saved wording says "never a higher level's"; the empty Browse state names the searched range; every generated block carries the "generated by scripts/vocab_build.py" mark. |

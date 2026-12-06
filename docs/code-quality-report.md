# Code-quality report (prototypes and data build)

Audit of every screen in `design/*.dc.html` except `Main.dc.html` (49 screens, including the 14 HSK Mock screens and `WritingSentence`), the section specs in `docs/`, `scripts/build_hsk.py` and `data/`. The rules these findings are checked against are in `docs/code-standards.md`.

**Round 5 (re-audit after commits `6f80b43` and `0de4042`).** Every finding carries a **Status** line checked against the code, not the commit messages. Findings new in round 2 are marked **(new, r2)**, in round 3 **(new, r3)**, in round 4 **(new, r4)**, and in this round **(new, r5)**. Line numbers in open findings were refreshed to the current files.

The coordinator fixed these app-wide rules, and this audit checks the screens against them:
- `levelById` throws on an unknown id; `findLevel` returns `null` and is used only for an optional neighbour (the level above or below). "No level" is `null`, never `0`.
- One countdown shape: `state.deadline` + `state.now` + `remainingSeconds(deadline, now)`, ticking every 1 s.
- `fmtRate(r) = r + '×'` for every speed label.
- Pass wording: "180 / 300", "180 / 300 benchmark (no official pass)", "Band only".
- Rule words (`docs/test-me.md` §7, which names a shared `passRuleWords(bp)`): HSK 1–4 "Pass mark" / "N pts to pass" / "Passed"; HSK 5–6 "App benchmark" / "N pts to benchmark" / "Benchmark met"; HSK 7–9 "Result" / "Band estimate" in neutral colours.

Method, round 5 (scripts in the scratchpad, not committed):
- Read `git diff 6f80b43~1..HEAD -- design docs` (24 screens, 8 docs) and `docs/breaker-report-4.md`.
- Counted the definitions and call sites of every pass-rule helper (`passPctOf`, `scoreTone`, `verdictTone`, `passMark`, `passSummary`, `passRuleWords`, `hasPassed`, `gapText`, `scoreOutOf`, `unlockRule`, `unlockHint`, the `TONE_*` constants) in the 8 screens that show a score or a pass rule.
- Rendered TestMe, TestMeMockResults, Profile and ProfilePreview in Node with a stub `DCLogic` at HSK 1, 3, 5 and 7–9, once below the line and once exactly on it (179 / 180-style cases), with `LAST_MOCK.level`, `EXAM_BLUEPRINT` and `profile.hskLevel` set to the same level. Compared every label, badge, pill and colour (results in S39).
- Re-checked every open finding from round 4 by `grep` and by reading the lines it cites.
- Paired every `setTimeout`, `setInterval` and `addEventListener` in the 24 changed screens with its cleanup: all are released on unmount. 0de4042 adds no timer (`TIMER_IDLE` is a colour).

Round 4 method, for the record: extraction of every copy of `levelById` (23, one behaviour), `findLevel` (4), `remainingSeconds` (14, one body), `timerStyle` (10), `sectionById` (10), `scoreTone` (5), `passMark` + `passSummary` (2 + 3), `fmtRate` (12) and `LAST_MOCK` (3, md5-identical); all 23 `LEVELS` blocks identical; all 7 `srsSchedule` copies agree on every row of `docs/srs.md`; the three search copies agree on 15 queries.

Severity levels:
- **High** means the bug or pattern would break the real app or its data if it were carried over.
- **Medium** means duplicated logic or a correctness smell that will cause drift.
- **Low** means cleanup.

Finding IDs: **D** = data and build, **R** = rules from `docs/`, **S** = shared logic, **H** = hardcoded data, **L** = leftovers, **C** = correctness smells, **N** = naming.

## Round 5 summary

| | Fixed | Partly fixed | Still open | Total |
|---|---|---|---|---|
| Findings from rounds 1–2 | 52 | 20 | 12 | 84 |
| Findings from round 3 | 5 | 1 | 7 | 13 |
| Findings from round 4 | 4 | 1 | 1 | 6 |
| New in round 5 | | | 4 (1 Medium, 3 Low) | 4 |
| **All findings** | **61** | **22** | **24** | **107** |

Round 4 stood at 56 fixed, 22 partly fixed and 25 open. This round closed 5 (R11, S37, C22, C23, S35), moved C24 to "partly fixed", and added 4. No new finding is High.

What improved:
- **C22:** `ProfileLevels` stores `focusLevel: null` after a switch and looks a focus up only when it is not null (`:151`, `:195`). 0de4042 also routed `cancelFocus` through `lockedFocus(highest)` (`:133`, `:142`), which returns `null` at the top level, so "Keep HSK N" no longer reopens the switch card at HSK 7–9.
- **R11:** `docs/account.md:25,118` and `docs/test-me.md:297` now say the same thing (HSK 5–6 benchmark is the app's unlock rule) and use the three shared pass strings; the unlock sentences have no nested brackets.
- **S37:** `passPctOf` returns `null` without a pass line in all 5 copies; `scoreTone(pct, null)` is neutral; `verdictTone(passed)` replaced the `passed ? 100 : 0` trick. Rendered at HSK 7–9: every section bar is neutral on Profile, TestMe and TestMeMockResults.
- **Pass verdicts no longer coerce `null`:** `hasPassed(bp, total)` is `!!bp.passScore && total >= bp.passScore` (TestMe, TestMeMockResults), and Profile has the same expression inline. HSK 7–9 no longer prints "Passed" next to "/ null".
- **C23, S35:** the six dead `x ? x.label : ''` guards are gone, `passSummary` throws on a missing config, and Listening has no typed `'1×'`.
- **0de4042's other fixes are clean:** `TIMER_IDLE` with warning colours only while recording (3 Speaking screens, same body), `formatTimersLine(secs, transferMin)` and `freeSectionsText` derived from the blueprint (TestMeMockIntro), `disabled="{{expired}}"` + `answerCursor` in the five Reading mock screens.

What is new:
- **S39 (Medium):** the pass-rule words are one helper block in two Test Me screens and re-implemented inline in four others, and the copies already disagree for the same blueprint: Profile shows HSK 7–9 as "No pass line" in purple instead of "Band estimate" in neutral; the HSK 5–6 rule is green on TestMeMockResults and grey on TestMe; there are two short forms of the rule and three wordings of the HSK 5–6 unlock condition.
- **L14 (Low):** the copied tone block left dead helpers: `passPctOf` and `scoreTone` in TestMe, `verdictTone` in TestMeResults and TestMeWritingFeedback.
- **C25 (Low):** `unlockRule` keeps the `!cfg ||` guard that C23 removed from `passSummary` (Profile, ProfileLevels).
- **S40 (Low):** the WritingChoose fix wrote the "recognition-only" predicate a third time.

### Coordinator fixes after round 5 (not yet re-audited)

The "fix now" list, applied by the coordinator; each change rendered in Node at HSK 1, 3, 5, 6 and 7–9, below and exactly on the line.
- **S39:** one pass-rule block (`passMark`, `passRuleWords` with `short` and `tone`, `hasPassed`, `gapText`, `resultTone`, `scoreOutOf`, `unlockRule`, plus the theme tones) inserted byte-identical into TestMe, TestMeMockIntro, TestMeMockResults, TestMeResults, TestMeWritingFeedback, Profile, ProfilePreview and ProfileLevels; each screen gets only the units it calls (closure over references). `passSummary`, `ruleWord`, `unlockHint`, `unlockPhrase`, `passColor`'s typed hex and Profile's inline `passed` / `ptsLeft` are gone. The pass table is one top-level `EXAM_PASS` (same text in every copy), replacing three `this.examPass` and three `EXAM_BLUEPRINT { level: 3 }`. Rendered result: the same words and colours on every screen (HSK 7–9 "Band estimate" in neutral everywhere; the HSK 5–6 rule green everywhere; one short form "Pass ≥ 180" / "Benchmark ≥ 180"; one unlock sentence; one "168 / 300" and one "Band est.").
- **S33 + S38:** Profile reads a top-level `LAST_MOCK` (same shape and ids as Test Me's) and grades it by `LAST_MOCK.level`, labelled with that level; TestMeMockResults grades by `EXAM_PASS[LAST_MOCK.level]`; TestMeWritingFeedback tasks carry `level` (the essay sample is HSK 4) and take their pass line from it; TestMeMockTransition derives `TRANSFER_MIN` from a per-level table and its labels from `levelById(MOCK_LEVEL)`.
- **L14 + C25:** gone with S39 (no uncalled helper is copied; `unlockRule` has no `!cfg` guard; TestMe's `highestBp &&` is gone).
- **S40:** one `isRecogOnly(c)` in WritingChoose, used by the filter, the prune and the tile.
- **L13 + C24 (partly):** Listening and Vocabulary use `lockedLevel: null`; TestMeResults takes its chip and label from `levelById(QUIZ_LEVEL)`. Decision: sample items written for one exam part (WritingSentence, TestMeListen, TestMeMockListenText) state that label once as item data (`ITEM_LEVEL_LABEL`, `EXAM_PART`), like Listening's `examChip`, instead of carrying a `LEVELS` copy each.
- Known limit, part of S3: outside Test Me and Account, lock hints still say "Pass the HSK N mock to unlock", which is right only at HSK 1–4; it goes away when levels and pass rules become one module.

Round 4 summary, for the record: 56 fixed, 22 partly fixed, 25 open of 103. New in round 4: C22 (High, ProfileLevels crash), R11 (Medium, docs disagreed on the HSK 5–6 verdict), and four Low (C23, S37, S38, C24).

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

---

## 3. Duplicated logic that must become one shared module

The prototype cannot import, so a copy per screen is expected. The table at the end of this report says which copies are acceptable until the app exists. Each row's status says whether the copies are now **identical** (safe to extract later) or **diverging** (a bug waiting to happen).

| ID | Concept | Status (round 3) | Current copies | Target |
|---|---|---|---|---|
| S1 | Level list, labels, counts | **Partly fixed (prototype-complete).** `LEVELS` is identical in 23 files, and `levelById` throws in all 23 (C7 fixed). The copies remain because the prototype cannot import. | 23 `LEVELS` + 23 lookups + 4 `findLevel` | `levels` |
| S2 | Level picker UI | **Still open** (expected). 5 interactions in 9 files. | 9 | `LevelPicker` |
| S3 | Default level and highest unlocked | **Still open (unchanged in r5).** `3` is typed as `DEFAULT_LEVEL`, `HIGHEST_UNLOCKED`, `CURRENT_LEVEL`, `activeLevel`, `defaultLevel`, `highestUnlocked`, `hskLevel` or `state.level: 3` in 19 files (for example `Writing:165,177`, `WritingChoose:238,369`, `TalkToMe:208,341`, `TestMe:227-228`, `Profile:248,261`, `VocabularyLearn:201`). `TalkToMe:341` also types `LEVEL_META[3]` next to `level: 3`. | 19 | `useProfile()` |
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
**Status: Partly fixed.**
- **Fixed:**
  - `EXAM_BLUEPRINTS` (`TestMe.dc.html:242-364`) holds `sections` and `miniSections` with items and minutes per section, and the totals are summed (`sumItems`, `sumMinutes`, `:372-377`). HSK 3 gives 70 items and 78 min (23 + 30 + 20 + 5 transfer) by arithmetic, not by typing.
  - `TestMeMockIntro.dc.html:148` holds a byte-identical copy (`diff` run).
  - Each Mock screen's `EXAM_SECTIONS` slice matches the blueprint for its level (HSK 1: ListenPic, ReplyMatch; HSK 2: PicMatch; HSK 3: WordBank, WriteChar, WriteSentence; HSK 4: ListenText, Reading, Essay; HSK 5: Order).
  - Every pass-mark label is formatted from data.
- **Fixed in r4:** the pass rule has one shape in every copy (S34), and each Mock screen looks its section up by id (`sectionById`, 10 identical copies, throws on an unknown id).
- **Still open:** the blueprint is still copied (2 full copies, 10 section slices, 3 one-line `EXAM_BLUEPRINT`s, 3 `examPass` maps), and some of its values are typed again beside it (S38).
- **Fix:** unchanged: one exam-format data file, read by `levels.exam(id)`.

### S27 · Medium · (new, r2) Exam countdowns decrement state every second from hand-typed values
**Status: Fixed (r4).**
- **Fixed:**
  - No timer decrements state. Mock screens keep a deadline and derive `remainingSec(now)`; Speaking screens keep `state.deadline` and derive `remainingSeconds(deadline, now)`.
  - `timerStyle(secLeft)` (identical in 10 Mock screens) turns amber at ≤ 300 s and red at ≤ 60 s, and at 0 the screen shows "Time’s up — section submitted" and ignores input. This matches `docs/test-me.md`.
  - Cleanup is correct everywhere.
- **r4: Fixed.** The remaining work (one shape, offsets as fixtures) was done under S32.

### S28 · Medium · (new, r2) The exam audio state machine is written twice, with a third variant
**Status: Partly fixed (unchanged in r4; `LISTEN_PLAYS` is still typed in `TestMeMockListenPic` and `TestMeMockListenText`).**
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
**Status: Partly fixed (unchanged in r5).** Profile still keeps its own `lastMock` without `id` or `level` (`Profile.dc.html:280-286`) and grades it with `this.examPass[cur.level]` (`:356`). Rendered at `hskLevel: 7`, the HSK 3 attempt is shown as an HSK 7–9 band ("mean section score 56 of 100") because nothing ties the attempt to its level.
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
**Status: Fixed (verified r5).** All 5 copies use `passPctOf(maxScore, passScore)`, which returns `null` without a pass line; `scoreTone` returns a neutral tone for `null`; `verdictTone(passed)` replaces `scoreTone(passed ? 100 : 0, …)`. Rendered at HSK 7–9, every section bar is neutral on Profile, TestMe and TestMeMockResults. Side effect: the tone block was pasted whole into every screen, so three screens now define helpers they never call (L14).
- **Copies:** `Profile.dc.html:339`, `TestMe.dc.html:464`, `TestMeMockResults.dc.html:191`, `TestMeResults.dc.html:100`, `TestMeWritingFeedback.dc.html:95` all compute `round(passScore / maxScore × 100)` and pass it to `scoreTone`.
- **They differ when `passScore` is `null` (HSK 7–9):**
  - Profile falls back to `null`, and `pct >= null` is true, so every section bar is **green**.
  - TestMe falls back to `100`, so every score below 100 is **orange**.
  - The other three have no guard; `null / null` gives `NaN`, and `pct >= NaN` is false, so everything is **orange**.

  No fixture reaches HSK 7–9 today, which is why this is Low. `docs/test-me.md:298` says 7–9 shows bands with no pass/fail verdict, so neither colour is right.
- **The verdict colour is faked through the percentage rule:** `scoreTone(passed ? 100 : 0, passPct)` at `Profile:352`, `TestMe:466` and `TestMeMockResults:231`. It works, but the next reader has to work out why 100 and 0.
- **Fix:** `levels.exam(id).passRatio` (or `null`), `theme.scoreTone(pct, exam)` returning a neutral tone when there is no pass line, and `theme.verdictTone(passed)` for the verdict. `docs/code-standards.md` §1 `theme` was updated to say so.

### S38 · Low · (new, r4) Exam values are typed again next to the data that holds them
**Status: Still open (unchanged in r5).** `TRANSFER_MIN = 5` at `TestMeMockTransition.dc.html:117` (read at `:133` and `:163`); `EXAM_BLUEPRINT = { level: 3, … }` at `TestMeMockResults.dc.html:135`, `TestMeResults.dc.html:99` and `TestMeWritingFeedback.dc.html:94`; `levelById(4)` at `TestMeWritingFeedback.dc.html:163`. The round-5 harness had to overwrite `EXAM_BLUEPRINT` by hand to render TestMeMockResults at another level, which is the bug: setting `LAST_MOCK.level` alone grades the attempt against HSK 3. TestMeResults now also builds a level label from the typed level (L13).
- `TestMeMockTransition.dc.html:117` types `TRANSFER_MIN = 5`, while the blueprint holds `transferMin` per level and `docs/test-me.md:273` gives 3:00 at HSK 1–2.
- The one-line `EXAM_BLUEPRINT = { level: 3, … }` at `TestMeMockResults.dc.html:135`, `TestMeResults.dc.html:99` and `TestMeWritingFeedback.dc.html:94` types the level again beside `LAST_MOCK.level: 3` (`TestMeMockResults:137`, `TestMeWritingFeedback:98`). `TestMe.dc.html:461` does it right (`EXAM_BLUEPRINTS[LAST_MOCK.level]`). If the fixture moves to HSK 4, these two screens grade it against HSK 3's pass line.
- `TestMeWritingFeedback.dc.html:152` types `levelById(4)` for the essay tab next to `HSK4_ESSAY_MIN_CHARS`, so the level is written twice there too.
- **Fix:** read the exam config from the attempt's level (`EXAM_BLUEPRINTS[LAST_MOCK.level]`, or one `LAST_EXAM` derived from it), the transfer pause from `bp.transferMin`, and give the essay sample a `level` field that drives both the label and the minimum.

### S39 · Medium · (new, r5) The pass-rule words are one helper in two screens and inline in four, and the copies already disagree
**Status: Still open.**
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
**Status: Still open.**
- `toggleRecog` (`WritingChoose.dc.html:382-393`) now prunes the selection with `CHAR_BY_KEY[ch].handwriteLevel !== null` (`:389`). The same test is in `activePool` (`:403`) and, negated, in `renderVals` (`isRecogOnly`, `:490`).
- The behaviour is right (breaker r4 m4 is closed), but rule 2 (extract on the second use) is now broken on the third. If "recognition-only" ever means "above the current level" rather than "no handwriting level", three places change.
- **Fix:** one `isRecogOnly(c)` next to `CHAR_BY_KEY`, used by all three; `toggleRecog` keeps the picked keys whose character is not `isRecogOnly`.

---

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
**Status: Fixed** (r5: four uncalled JS helpers are tracked as L14). `Main.dc.html` no longer has `.ring` (commit `825e0a9`). The round 3 scan of the other 49 screens and the round 4 scan of the 37 changed screens found no unused `renderVals` keys, fields, functions or methods.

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
**Status: Still open (r5: one string templated the wrong way).** `TestMeResults.dc.html:193` now builds "Above HSK 3 pass line" as `' HSK ' + EXAM_BLUEPRINT.level`, the `'HSK ' + id` pattern that L9 removed: the screen has no `LEVELS`, and at level 7 it would print "HSK 7", not "HSK 7–9" (rule 11). It also picks "pass line" or "benchmark" with its own `official ?` branch (S39). Still typed: `TestMeListen:42,257`, `TestMeResults:30` ("HSK 3 · QUICK QUIZ"), `TestMeMockListenText:63`, and `WritingSentence:34,141,249` (C24). S38 covers `levelById(4)` in `TestMeWritingFeedback`. Round 4 text, for the record: three strings (`TestMeListen:257`, `TestMeResults:180`, `TestMeMockListenText:63`) plus "Natural HSK 3 sentence" in WritingSentence.
- `TestMeListen.dc.html:257`: `'Not played yet · HSK 3'`.
- `TestMeResults.dc.html:180`: `'Above HSK 3 pass line'` next to `EXAM_BLUEPRINT.level`.
- `TestMeMockListenText.dc.html:63`: "HSK 4 · plays ONCE only" next to `LISTEN_PLAYS`.
- **Fix:** template the label from `levels.byId(id).label` and the play count from the exam rule, as L9 now does for the lock text.

### L14 · Low · (new, r5) The copied tone block left helpers that nothing calls
**Status: Still open.** Counted definitions against call sites in the 8 screens that show a score:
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
- **Nit, not counted:** TestMe and TestMeMockResults get the next level with `HIGHEST_UNLOCKED < maxLevel ? levelById(HIGHEST_UNLOCKED + 1) : null` (`TestMe:473`, `TestMeMockResults:194`) instead of `findLevel`. Same behaviour; `levels.next(id)` covers both in the app.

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
**Status: Partly fixed (verified r5).** The summary uses a `SUMMARY_STATUS` enum (`ok`, `revise`, `empty`) for labels and colours and counts passes by key (`WritingSentence.dc.html:184`); `MIN_SENTENCE_HANZI = 6` (`:183`) drives the check, the hint and the footnote; the `PROMPTS[0]` fallback is gone. Still open: the typed "HSK 3 · Writing 2" chip (`:34`, `:141`), "Natural HSK 3 sentence" (`:249`), and the `String.replace('Grammar used:', …)` on the fixture text (`:285`).
- `WritingSentence.dc.html:223` builds `status` as the display text ('Not written', 'Format OK', 'Needs revision'), and `:230-231` and `:234` compare against those strings to pick colours and count passes. Rewording a label silently breaks the colours and the count.
- The 6-hanzi minimum is typed twice (`:187` and the message at `:239`, plus the markup at `:153`), and `:241` types "HSK 3".
- `:276` turns "Grammar used:" into "Model sentence grammar:" with `String.replace` on the fixture text.
- `:214` falls back to `PROMPTS[0]` for an index that cannot be out of range.
- **Fix:** a `status` enum (`empty | ok | revise`) with a label map and a tone map; `MIN_SENTENCE_HANZI = 6` used in the check and the copy; the grammar list as data, with the heading chosen by the screen.

### C25 · Low · (new, r5) `unlockRule` keeps the silent guard that C23 removed from `passSummary`
**Status: Still open.**
- `unlockRule` in `Profile.dc.html:333` and `ProfileLevels.dc.html:188` starts with `if (!cfg || !cfg.passScore) return 'Take the ' + lv.label + ' mock to unlock ' + nextLabel;`. `examPass` has all 7 levels, so `!cfg` can only be true for an unknown id, and then the screen prints a sentence instead of failing like `levelById` and `passSummary` (`Profile:325`).
- The `!cfg.passScore` half is unreachable too: only HSK 7–9 has no pass line, and it has no next level to unlock.
- `TestMe.dc.html:500` has the same kind of guard: `nextLv && highestBp && highestBp.passScore`, where `highestBp` is always defined.
- **Fix:** drop `!cfg ||` and `highestBp &&`; the S39 `unlockRule(bp, …)` reads the config through the same lookup as everything else.

---

## 7. Naming: the same concept under different names

**Status: Partly fixed (r5: the `0` sentinel is gone from ProfileLevels; Listening and Vocabulary still use it).**
- **Fixed:**
  - Levels are integer ids, ratings are `again | hard | good | easy`, and statuses use the lowercase enum (but see R5).
  - The blueprint is called `EXAM_BLUEPRINTS` in both TestMe screens.
  - `evidenceLineIds` is one name and one type.
- **Still open:**
  - Writing characters use `char/pinyin/meaning`; `characters.json` uses `readings[].meanings`.
  - Slow speed is `slow: boolean` (Listening, TestMeListen), `audioMode: 'slow'` (Writing), `playing: 'slow'` (Vocabulary) and a `slow` argument (Talk To Me).
  - One function goes by two names: `capFirst`/`capitalize`. (Fixed in r4: the pass config has one field set, S34, and the rate formatter has one name, S35.)
  - "No level selected" is still `0` in `Listening` (`lockedLevel`, `:227`, `:229`, `:251`) and `Vocabulary` (`:440`, `:451`, `:550`), against `docs/code-standards.md` §1 `levels` ("never `0`"). Both test it before `levelById` (`Listening:256`, `Vocabulary:556`), so nothing crashes today; ProfileLevels was fixed by C22.
  - `docs/listening.md` §4.4 names the attempt fields `maxTranscriptStageUsed` and `usedExamConditions`; `ListeningReview.dc.html:197-201` has `maxTranscriptStage` and no exam flag.

---

## Top 10

1. **S39: The pass rule is worded and coloured per screen (Medium, new).** One helper block in TestMe and TestMeMockResults, inline copies in Profile, ProfilePreview, TestMeResults and TestMe's `passColor`. Profile shows HSK 7–9 as "No pass line" in purple, against `docs/test-me.md:297` ("Band estimate", neutral); the HSK 5–6 rule is green on one screen and grey on another; the HSK 5–6 unlock condition has three wordings. One byte-identical block (`passRuleWords` with `short` and `tone`, `hasPassed`, `gapText`, `resultTone`, `scoreOutOf`, `unlockRule`) in the seven screens fixes all of it.
2. **S33 + S38: One attempt, graded against the wrong level (unchanged).** Profile keeps its own `lastMock` without `level` and grades it against the learner's current level; TestMeMockResults, TestMeResults and TestMeWritingFeedback grade against an `EXAM_BLUEPRINT` that types `level: 3` beside `LAST_MOCK.level`; `TRANSFER_MIN = 5` ignores the blueprint's `transferMin`; `levelById(4)` is typed for the essay.
3. **S26 + S28 + C19: Exam data and playback (unchanged).** The blueprint is still copied (2 full, 10 slices, 3 one-liners, 3 `examPass` maps), "plays per level" has three forms, and the Mock listening screens compute each item's length twice.
4. **L14 + C25: Leftovers from the last two rounds of fixes.** Four helpers defined and never called (`passPctOf` and `scoreTone` in TestMe, `verdictTone` in TestMeResults and TestMeWritingFeedback), and `unlockRule`'s `!cfg ||` guard that C23 removed everywhere else.
5. **S3 + S1 + naming: Level config.** `LEVELS` and `levelById` agree in all 23 copies, but the learner's level is still typed as `3` in 19 files, and Listening and Vocabulary still use `0` for "no level" against `docs/code-standards.md` §1.
6. **L13 + C24: Level labels typed in strings.** "HSK 3 · Writing 2" and "Natural HSK 3 sentence" in WritingSentence, "HSK 3 · QUICK QUIZ" and a new `' HSK ' + EXAM_BLUEPRINT.level` in TestMeResults, plus TestMeListen and TestMeMockListenText.
7. **S25 + R5: SRS.** All 7 scheduler copies agree on every row of `docs/srs.md`. What remains: 2 textual families, two casing helpers, a three-value `srsStatus` next to a five-value status enum, and catalogues that type a status instead of SRS state.
8. **H3 + S31 + S36 + S40: Counts and predicates.** Rounded word counts are denominators in Vocabulary and Profile, handwriting counts are typed in two maps and four strings, `countHanzi` (4 copies) uses a narrower range than the build, and WritingChoose's "recognition-only" test is now written three times.
9. **S10 + S11 + S12 + H4 + C20 + C21 + L12: Big copied blocks and rules restated in one screen (unchanged).** Orb ×7, Hanzi Writer setup and inline strokes ×2; WritingRecall stores derived text; VocabularyReview types its retry limits; `isPic0…4` flags in three screens.
10. **D6 + D9 + L11: Repo and build hygiene (unchanged).** Stroke data and licence stored twice, three unclosed `open()` calls, no schema validation, no `scripts/tests/`, and `write()` still shaped for the deleted 2021 path.

## Which duplications are acceptable now, and which must become one module

The prototype has no shared imports, so a copy per screen is the only option today. A copy is **acceptable in the prototype** when it is byte-identical or behaviourally identical, and it is a **bug now** when the copies already disagree or break a screen. Everything in this table must be one module or component in the real app (`docs/code-standards.md` §1).

| Duplicated thing | Copies (r5) | Prototype verdict | Real app |
|---|---|---|---|
| `LEVELS` block | 23 | Acceptable: identical to `hsk-alignment.md` §2 | `levels` (counts from `levels.json`) |
| `levelById` | 23, 6 spellings, 1 behaviour (throws) | Acceptable (C22 and C23 fixed). Listening and Vocabulary still use `0` for "no level" (naming) | `levels.byId` |
| `findLevel` / "next level" | 4 + 2 inline (`< maxLevel ? … : null`) | Acceptable: only for optional neighbours | `levels.find`, `levels.next`, `levels.prev` |
| Default and highest level | 19 | Acceptable (same value) | `useProfile()` |
| Lock and unlock text (`unlockHint`, `unlockRule`, `unlockPhrase`, `unlockFooterPrefix`) | 2 + 2 + 1 + 1 inline, three wordings at HSK 5–6 | **Fix now** as part of S39: one `unlockRule(bp, label, next)` | `format.unlockRule` |
| SRS formula | 7 | Acceptable: identical results on every row of `srs.md` (C17 fixed) | `srs.schedule` |
| `formatDue` | 7 | Acceptable: identical | `srs.formatDue` |
| `capFirst` / `capitalize` | 3 + 2 | Acceptable: same body | `format.capitalize` |
| Writing rating, needed-help predicate | 2 + 2 | Acceptable: identical | `srs.writingRating` |
| Pinyin search | 3, 2 textual shapes | Acceptable: identical on 15 queries (C18 fixed) | `pinyin` |
| `fmtDuration` / `fmtTime` | 15 + 3 | Acceptable: same behaviour | `format.duration` |
| Thousands formatting | 4 implementations | Acceptable: same output | `format.count` |
| `plural` | 11, 3 signatures | Acceptable | `format.plural` |
| `SLOW_RATE` | 13 | Acceptable: one value, durations and labels derived | `audio.SLOW_RATE` |
| `fmtRate` | 12, one body | Acceptable (S35 fixed) | `format.rate` |
| Exam blueprint | 2 full + 10 slices + 3 one-liners | Acceptable where identical. **Fix now** the one-liners that type the level beside `LAST_MOCK.level`, `TRANSFER_MIN` and `levelById(4)` (S38, unchanged) | exam-format data + `levels.exam` |
| Pass config (`examPass` / blueprints) | 3 + 5, one shape | Acceptable: one shape (S34 fixed) | `levels.exam` |
| `passMark` / `passSummary` | 2 + 2, one wording | Acceptable (R11 fixed); `passSummary` folds into the S39 block | `format.passMark` |
| Rule words (`passRuleWords`, `hasPassed`, `gapText`, `scoreOutOf`) and their inline copies | 2 identical + inline in Profile, ProfilePreview, TestMeResults, TestMe `passColor` | **Fix now (S39):** the copies disagree at HSK 5–6 and 7–9 | `format.passRule`, `theme.resultTone` |
| Pass ratio (`passPctOf`) | 5 (one unused, L14), one behaviour | Acceptable (S37 fixed) | `levels.exam(id).passRatio` |
| `scoreTone`, `verdictTone`, `TONE_*` | 5 + 5, one body each; `scoreTone` unused in TestMe, `verdictTone` unused in 2 screens (L14) | Acceptable; **fix now** the dead copies (L14) | `theme.scoreTone`, `theme.verdictTone` |
| Last mock attempt fixture | 3 identical + 1 different (Profile) | **Fix now** Profile's copy (no `id`, no `level`; S33, unchanged) | `test_results` fixture |
| `remainingSeconds` + countdown shape | 14, one body, one shape | Acceptable (S32 fixed) | `useCountdown` |
| `timerStyle` / `timerColor` + `TIMER_IDLE` | 10 + 3 | Acceptable: thresholds follow the docs, Speaking warns only while recording; the two reds still differ | `SectionTimer` (thresholds as props) |
| `sectionById`, `mockSectionById` | 10 + 2 | Acceptable: identical, throw on unknown id | `levels.exam(id).section(id)`, attempt lookup |
| Exam playback machine | 2 + 2 Mock timelines | Acceptable, except the double timeline (C19) | `useExamPlayback` |
| Plays-per-level rule | 3 forms | Acceptable: agree today | `levels.exam(id).listenPlays` |
| Listening clip document | 3 | Acceptable: byte-identical | clip loader |
| Rating and status tones | 4 + 2 maps | Acceptable: identical colours | `theme.ratingTone` / `statusTone` |
| Routing button labels | 6 maps | Acceptable: one wording | `RouteButton` |
| `countHanzi` | 3 + 1 inline | Acceptable among the screens; range differs from the build (S36) | `characters.countHanzi` |
| Essay minimum (`HSK4_ESSAY_MIN_CHARS`) | 3 | Acceptable: one name, one value | exam-format data |
| Neural orb | 7 | Acceptable: byte-identical | `NeuralOrb` |
| Hanzi Writer setup, inline strokes | 2 + 2 | Acceptable as a known shortcut | `useHanziWriter`, `strokes.load` |
| Display-name rule, `initialOf` | 2 | Acceptable: identical | `profile` |
| Toast | 5 | Acceptable (durations differ) | `useToast` |
| `MW_PINYIN` | 4, different contents | Acceptable (values agree where they overlap) | from `data/` (measure-word readings) |
| Handwriting counts | 2 maps + 4 strings | Acceptable: correct today | `levels.handwriteCount` from `characters.json` |
| "Recognition-only" predicate (WritingChoose) | 3 in one screen | **Fix now** (cheap): one `isRecogOnly` (S40) | `characters` |
| UI copies (progress header, tabs, search field, empty state, mi-grid, audio button, transcript line, picker) | 3–12 each | Acceptable | `app/src/ui/` |
| Data build (D6, D9, L11) | | Not prototype work: fix in the repo | |

**Fix now, in order:**
1. **S39:** one set of pass-rule helpers, each byte-identical wherever it is copied, in TestMe, TestMeMockIntro, TestMeMockResults, TestMeResults, Profile, ProfilePreview and ProfileLevels (shape in S39). This fixes Profile's HSK 7–9 badge, the HSK 5–6 rule colour, the two short forms and the three unlock wordings in one change, and removes `passSummary`, `ruleWord`, `unlockHint`, `unlockPhrase`, `unlockFooterPrefix` and `passColor`.
2. **S33 + S38:** grade the attempt by its own level. Profile uses the `LAST_MOCK` shape; the three one-line `EXAM_BLUEPRINT`s become a lookup by `LAST_MOCK.level`; `TRANSFER_MIN` reads `bp.transferMin`; the essay sample gets a `level`.
3. **L14 + C25:** delete the four uncalled helpers and the `!cfg ||` / `highestBp &&` guards (they go away by themselves if S39 copies only what each screen calls).
4. **S40:** one `isRecogOnly` in WritingChoose.
5. **L13 + C24:** template the level labels from `levelById` (including TestMeResults' new `' HSK ' +`), and replace `lockedLevel: 0` with `null` in Listening and Vocabulary.

Everything else in the table is acceptable until `app/` exists.

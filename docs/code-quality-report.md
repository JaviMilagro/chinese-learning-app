# Code-quality report (prototypes and data build)

Audit of every screen in `design/*.dc.html` except `Main.dc.html` (49 screens, including the 14 HSK Mock screens and `WritingSentence`), the section specs in `docs/`, `scripts/build_hsk.py` and `data/`. The rules these findings are checked against are in `docs/code-standards.md`.

**Round 3 (re-audit after commits `0363bd5`, `27344e8` and `6a44361`).** Every finding below carries a **Status** line checked against the code, not the commit messages. Findings new in round 2 are marked **(new, r2)**; findings new in this round are marked **(new, r3)**. Line numbers in open findings were refreshed to the current files.

Method, round 3 (scripts in the scratchpad, not committed):
- Read every screen's `<script data-dc-script>` and the markup it binds to, plus `git diff fdc1f77..HEAD -- design docs scripts`.
- Compared every `LEVELS` block with `docs/hsk-alignment.md` §2 after whitespace normalisation. All **22** copies are identical (4 more than round 2).
- Extracted all **7** `srsSchedule` copies and ran them against the four worked-example rows in `docs/srs.md`, a 180-day-cap case (interval 100), the ease floor, "Already know" (new + Easy → ease 2.65) and a lapsed item rated Again. All 7 reproduce every worked example and the cap; they disagree on the lapse count (C17).
- Ran the three pinyin-search copies against the 9 queries from round 2 plus 4 new ones (uppercase, an apostrophe, and two queries that must *not* match). All 9 old queries now pass in all three copies (C13 fixed); the new queries split them (C18).
- Hashed every copy of `scoreTone`, `levelById`, `formatDue`, `fmtDuration`/`fmtTime`, `timerStyle`, `remainingSec`, `fmtRate`/`formatRate`, `plural`, `fmtCount`, `countHanzi`, `mountNeuralOrb`, `passSummary`, `unlockHint`, `clipDurationSec`, `examListenPlays`, the three Listening clip documents and the two `EXAM_BLUEPRINTS` tables.
- Listed `renderVals` keys that the markup never binds (top-level and nested), instance fields assigned but never read, unused top-level functions and methods. The scan found **none**; every candidate was a value, not a key.
- Paired every `setTimeout`, `setInterval`, `requestAnimationFrame` and `addEventListener` with its cleanup. All are released on unmount.
- Ran `python3 scripts/build_hsk.py`; `git status data/` is clean afterwards (the build is still idempotent).

Severity levels:
- **High** means the bug or pattern would break the real app or its data if it were carried over.
- **Medium** means duplicated logic or a correctness smell that will cause drift.
- **Low** means cleanup.

Finding IDs: **D** = data and build, **R** = rules from `docs/`, **S** = shared logic, **H** = hardcoded data, **L** = leftovers, **C** = correctness smells, **N** = naming.

## Round 3 summary

| | Fixed | Partly fixed | Still open | Total |
|---|---|---|---|---|
| Findings from rounds 1–2 | 47 | 25 | 12 | 84 |
| New in round 3 | | | 13 (2 Medium, 11 Low) | 13 |

Round 2 stood at 28 fixed, 20 partly fixed and 36 open (18 of them new). This round closed 19 more, moved most of the rest to "partly fixed", and introduced no High finding.

What improved:
- **SRS:** the two lookup-table copies are gone. All 7 copies are now the formula, return the full next state (`reps`, `intervalDays`, `ease`, `lapses`) and reproduce every worked example. Due dates have one wording (`formatDue`, identical in all 7 copies). `VocabularyReview.rate` now receives a day count instead of parsing a display string.
- **Search:** C13 is fixed. All three pinyin copies find `lvyou`, `nv`, `yi lu` and `xuan ze`.
- **Mock exam data:** totals are summed from the sections, the blueprint is identical in its two full copies and every Mock screen's section slice matches it, and no "HSK 3 mock" or "180 / 300" text is typed in a screen any more.
- **Countdowns:** every exam and Speaking timer now stores a deadline and derives the remaining seconds. The Mock timer turns amber at 5:00 and red at 1:00 and stops input at 0:00, as `docs/test-me.md` asks.
- **Score colours:** one rule (≥ 60 % green, else orange) in all 5 copies, so the same mock attempt is coloured the same everywhere.
- **Listening:** the clip document is byte-identical in its 3 copies, `durationSec` and the level label are derived, and the exam play count comes from the level, not the clip.
- **Slow audio:** no screen types "0.75×" or a slow-clip duration any more; both are computed from `SLOW_RATE`.
- **Leftovers:** no unused `renderVals` keys, the `.ring` CSS in `Main` is gone, `VocabularyReview` opens on the card's front, WritingChoose has one character catalogue keyed by character, and Talk To Me uses the official topics.

What is new:
- **C17:** the SRS copies disagree on when Again counts a lapse (Writing versus Vocabulary and Listening), because `docs/srs.md` never defines "learned".
- **S32:** the countdown fix produced four shapes of countdown code, and every Mock screen restarts its section clock from a typed offset.
- Eleven Low findings: copies that agree today but would drift (pass-rule shapes, the last-attempt fixture, the rate label, `countHanzi`), rules restated twice inside one screen, and index-based flags.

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
**Status: Still open.** `data/strokes/strokes.tar.gz` is still tracked next to the extracted files, and `data/ARPHICPL.TXT` and `data/strokes/ARPHICPL.TXT` are still byte-identical (`cmp` run this round). `data/README.md` and `data/strokes/README.md` still both describe the folder.
**Fix:** unchanged. Keep the extracted files; delete the tarball, the root licence copy and the root README.

### D7 · Low · Counts are maintained by hand next to the script that computes them
**Status: Fixed in the data (r2).** The screens' rounded counts are tracked under H3.

### D8 · Low · The 2021 build produces data nothing uses
**Status: Fixed (`27344e8`).** `read_2021()`, the 2021 gap-filling loop, `data/hsk/2021/` and `data/hsk/raw/2021/` are gone; the build writes only `2025/`, and its output is unchanged. One leftover is tracked as L11.

### D9 · Low · Robustness of `build_hsk.py`
**Status: Partly fixed (unchanged since r2).**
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
**Status: Partly fixed.**
- **Fixed this round:** `WritingReview.dc.html:150-154` derives "mastered" from `srsStatus(state)` (`intervalDays ≥ 21`), which closes R9.
- **Still open:**
  - `srsStatus` returns only `new | learning | mastered`, while WritingChoose (`STATUS_DOTS`, `:239`) and Vocabulary (`STATUS_META`) use `new | learning | due | mistake | mastered`. That is two enums for one concept.
  - WritingChoose's 61 characters (`ALL_CHARS`, `:261-323`) and Vocabulary's word catalogue (51 entries across levels) still carry a typed `status`.
- **Fix:** `srs.status(state, now)` with the five-value enum; fixtures carry SRS state, never a status.

### R6 · Medium · Two different slow playback speeds
**Status: Fixed (r2).**

### R7 · Low · Mock pass marks are hardcoded in copy
**Status: Partly fixed → S26, S34.** No screen types a pass mark in its copy any more (the markup at `TestMe:209` and `TestMeMockResults:64` is now bound). The pass rule still lives in two data shapes (S34).

### R8 · Medium · (new, r2) `vocabulary.md` contradicts `srs.md` on "Already know", and `srs.md` misses Listening
**Status: Partly fixed.**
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

---

## 3. Duplicated logic that must become one shared module

The prototype cannot import, so a copy per screen is expected. The table at the end of this report says which copies are acceptable until the app exists. Each row's status says whether the copies are now **identical** (safe to extract later) or **diverging** (a bug waiting to happen).

| ID | Concept | Status (round 3) | Current copies | Target |
|---|---|---|---|---|
| S1 | Level list, labels, counts | **Partly fixed.** `LEVELS` is identical in 22 files. Listening's typed `levelLabel` is gone (`CLIP_LEVEL_LABEL = levelById(CLIP.level).label`). The lookup helper now has two behaviours, see C7. | 22 `LEVELS` + 22 lookups | `levels` |
| S2 | Level picker UI | **Still open** (expected). 5 interactions in 9 files. | 9 | `LevelPicker` |
| S3 | Default level and highest unlocked | **Still open.** `3` is typed as `DEFAULT_LEVEL`, `HIGHEST_UNLOCKED`, `CURRENT_LEVEL`, `activeLevel`, `defaultLevel`, `highestUnlocked`, `hskLevel` or `state.level: 3` in 19 files (for example `Writing:165,177`, `WritingChoose:238,369`, `TalkToMe:208,341`, `TestMe:227-228`, `Profile:248,261`, `VocabularyLearn:201`). `TalkToMe:341` also types `LEVEL_META[3]` next to `level: 3`. | 19 | `useProfile()` |
| S4 | SRS intervals and formatting | **Fixed** → remaining work in S25 and C17. | | `srs` |
| S5 | Search and pinyin normalisation | **Partly fixed.** All 3 copies now pass the 9 spec queries (C13 fixed). They still differ on queries outside the spec (C18). `WritingChoose.dc.html:241-251`, `Vocabulary.dc.html:488-506`, `ProfilePreview.dc.html:150-167`. | 3 | `pinyin` |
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
- **Still open:**
  - 7 copies in 2 textual families (Writing: top-level functions with `clampEase` rounding before clamping; Vocabulary: methods that clamp before rounding; same results today). They disagree on lapses (C17).
  - Two casing helpers with the same body under two names (`capFirst` ×3 in Vocabulary, `capitalize` ×2 in Writing).
- **Fix:** unchanged: `srs.schedule`, `srs.formatDue`, one `format.capitalize`.

### S26 · Medium · (new, r2) The mock blueprint and pass marks live in 7 places in 3 shapes
**Status: Partly fixed.**
- **Fixed:**
  - `EXAM_BLUEPRINTS` (`TestMe.dc.html:242-364`) holds `sections` and `miniSections` with items and minutes per section, and the totals are summed (`sumItems`, `sumMinutes`, `:372-377`). HSK 3 gives 70 items and 78 min (23 + 30 + 20 + 5 transfer) by arithmetic, not by typing.
  - `TestMeMockIntro.dc.html:148` holds a byte-identical copy (`diff` run).
  - Each Mock screen's `EXAM_SECTIONS` slice matches the blueprint for its level (HSK 1: ListenPic, ReplyMatch; HSK 2: PicMatch; HSK 3: WordBank, WriteChar, WriteSentence; HSK 4: ListenText, Reading, Essay; HSK 5: Order).
  - Every pass-mark label is formatted from data.
- **Still open:** the blueprint is still copied (2 full copies, 10 section slices, 2 one-line `EXAM_BLUEPRINT`s, 3 `examPass` maps), and the pass rule has two shapes (S34).
- **Fix:** unchanged: one exam-format data file, read by `levels.exam(id)`.

### S27 · Medium · (new, r2) Exam countdowns decrement state every second from hand-typed values
**Status: Partly fixed.**
- **Fixed:**
  - No timer decrements state. Mock screens keep a deadline and derive `remainingSec(now)`; Speaking screens keep `state.deadline` and derive `remainingSeconds(deadline, now)`.
  - `timerStyle(secLeft)` (identical in 10 Mock screens) turns amber at ≤ 300 s and red at ≤ 60 s, and at 0 the screen shows "Time’s up — section submitted" and ignores input. This matches `docs/test-me.md`.
  - Cleanup is correct everywhere.
- **Still open:** the deadline is seeded per screen and the code exists in four shapes. Both are tracked in S32.

### S28 · Medium · (new, r2) The exam audio state machine is written twice, with a third variant
**Status: Partly fixed.**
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
**Status: Partly fixed.**
- **Fixed:** look-alikes and components are keyed once (`SHARED_LOOKALIKES_1_2`, `SHARED_COMPONENTS_1_2`, `WritingChoose:349-356`).
- **Still open:** the counts are typed in `Writing.dc.html:157-163` (`countLabel`), in `WritingChoose.dc.html:234-237` (`HANDWRITE_LABELS`), and again inside `poolLabel` and `componentHint` strings in the same Writing rows (`'400 handwriting chars (150 new at HSK 4)'`, `'Browse 550 handwriting characters'`). They match `characters.json` today.
- **Fix:** unchanged: `levels.handwriteCount(id)`, and the strings are templates.

### S32 · Medium · (new, r3) The countdown fix produced four shapes, and each Mock screen restarts its section clock
- **Four shapes of one countdown:**
  1. 10 Mock screens: `this.deadline` instance field, `state.now`, a `remainingSec(now)` method and `timerStyle`, ticking at 1000 ms. Identical (md5).
  2. `TestMeMockTransition.dc.html:136-138`: the same, but `skipped` is folded into `remainingSec`.
  3. `TalkToMeSpeaking.dc.html:106` and `TalkToMeSpeakingPicture.dc.html:239`: `state.deadline`, a top-level `remainingSeconds(deadline, now)` and a 250 ms tick, plus a `stoppedSec` copy of the last value.
  4. `TalkToMeSpeakingQuestions.dc.html:99-173`: the same helper, chained prep → speak, with `pausedPrepSec` and `stoppedSpeakSec`.

  Shapes 1–2 keep the deadline in an instance field and shapes 3–4 keep it in state. The Speaking screens have no warning thresholds, although the HSK Speaking test is timed too.
- **Per-screen deadlines:** every Mock screen creates its deadline at mount from `EXAM_SECTIONS[i].min * 60 - <typed offset>`. The offsets are 500, 2, 525, 48, 760, 85, 440, 96 and 435 (Essay, ListenPic, Order, PicMatch, Reading, ReplyMatch, WordBank, WriteChar, WriteSentence), and `TestMeMockListenText:116` and `TestMeMockTransition:118` type 452 and 252 directly. A Reading section spans PicMatch, ReplyMatch, WordBank, Reading and Order, so in the app the clock must survive moving between screens. Here each screen restarts it.
- **Fix:** `useCountdown(deadline)` with one shape. The section deadline belongs to the exam session (set once when the section starts, read by every screen in it), and `SectionTimer` owns the thresholds and `onExpire`. Demo offsets become fixture data ("section started N s ago"), not arithmetic in the screen. `docs/code-standards.md` §1 `countdown` was updated to say where the deadline lives.

### S33 · Low · (new, r3) The last mock attempt is a fixture copied in 4 places, in 3 shapes
- `TestMe.dc.html:365` `LAST_MOCK.sections[{ id, score }]`.
- `Profile.dc.html:265-270` `lastMock.sections[{ name, score }]`.
- `TestMeMockResults.dc.html:136-146` `SECTION_SCORES[{ name, val }]`, plus `PART_ACCURACY` with `estScore: 48`, and `writingScore: SECTION_SCORES[2].val` (`:226`), which reads Writing by array position.
- `TestMeWritingFeedback.dc.html:99,101,110` types "SECTION 48 / 100" and "48/100" inside three strings.

All agree today (63 + 57 + 48 = 168 / 300), but a change to one score has to be made in six places.
**Fix:** one attempt shape (`test_results` row: `{ level, sections: [{ id, score }] }`) in a fixture; look sections up by `id`, and template every label.

### S34 · Low · (new, r3) The pass rule has two data shapes, two wordings and a typed 60
- **Shapes:**
  - `{ max, pass, official }` in `examPass` (`Profile.dc.html:249`, `ProfileLevels.dc.html:122`, and now a third copy in `ProfilePreview.dc.html:117`).
  - `{ maxScore, passScore, officialPass }` in `EXAM_BLUEPRINTS` (TestMe, TestMeMockIntro) and `EXAM_BLUEPRINT` (`TestMeMockResults:135`, `TestMeResults:99`, the latter without `officialPass`).
- **Wordings:** `passSummary` (`Profile:301`, `ProfileLevels:176`, `ProfilePreview:145`) prints "180 / 300 est." while `formatPassMeta` (`TestMe:409`) prints "180 / 300 (Est.)" and "No official pass (180 benchmark)" versus "180 / 300 benchmark".
- **Threshold:** `scoreTone` types `60` in 4 copies (`Profile:308`, `TestMe:380`, `TestMeMockResults:167`, `TestMeWritingFeedback:93`); only `TestMeResults:100-123` derives it (`PASS_PCT` from the blueprint). Every level's pass is 60 % today, so the colours agree.
- **HSK 4 composition minimum:** `MIN_CHARS = 80` (`TestMeMockEssay:94`), `minChars: 80` (`TestMeWritingFeedback:126`), and the `note: '≥80 chars'` string in both blueprints.
- **Fix:** the exam-format file uses one shape (`maxScore`, `passScore`, `official`, plus the writing minimums); `format.passMark(exam)` gives one wording; `theme.scoreTone` takes the pass ratio from the exam, not a literal.

### S35 · Low · (new, r3) The rate label is formatted two ways, and normal speed is written two ways
- `rate + '×'` as `fmtRate` (`Listening`, `ListeningPlayer:262`, `ListeningQuiz`) and as `formatRate` (`TestMeListen`, `TestMeMockIntro`, `WritingRecall:130`, `WritingTrace:87`): same body, two names. Vocabulary inlines it (`VocabularyLearn:419`, `VocabularyReview:582`).
- `SLOW_RATE.toFixed(2) + '×'` in `TalkToMeLive:286`, `TalkToMeFeedback:211`, `TalkToMeSpeakingFeedback:222`.
- Both print "0.75×" today, but a rate of 0.8 would print "0.8×" in one section and "0.80×" in another.
- Normal speed is "1×" in Listening (`ListeningPlayer:504`, `ListeningQuiz:401`) and "1.0×" in `TestMeListen:262` and the Talk To Me feedback markup (`TalkToMeFeedback:73`, `TalkToMeSpeakingFeedback:82`).
- **Fix:** `format.rate(r)` (added to `docs/code-standards.md` §1) for both the slow and the normal label.

### S36 · Low · (new, r3) "Count the hanzi" is written four times, with a different range from the build
- `countHanzi(s)` is identical in `TestMeMockEssay:96`, `TestMeMockWriteSentence:187` and `TestMeWritingFeedback:89`, and inlined in `WritingSentence.dc.html:173`.
- All four use `[一-鿿]`. `scripts/build_hsk.py:152` treats `"㐀" <= c <= "鿿"` as hanzi, which includes CJK Extension A. A learner's text with an Extension A character would count differently from the data.
- **Fix:** one `characters.countHanzi(text)` with the build's range (added to `docs/code-standards.md` §1), used for every length rule (HSK 3 sentence, HSK 4–6 compositions).

---

## 4. Hardcoded data that must come from `data/` or the backend

### H1 · High · Word catalogues are typed into screens, in three shapes
**Status: Partly fixed (unchanged since r2).**
- Writing still uses `char/pinyin/meaning` (one string), whereas `characters.json` has `readings[].meanings` (`WritingChoose:261-323`, `WritingReview`, `WritingSummary`).
- `MW_PINYIN` is still in 4 files with different contents (`Vocabulary:322` has 9 entries; `VocabularyLearn:206`, `VocabularyReview:240`, `VocabularySummary:138` have the same 4 in different orders).
- The catalogues are typed (acceptable in the prototype).

### H2 · Medium · Vocabulary topics have no data source
**Status: Fixed (r2).**

### H3 · Medium · Cumulative counts are rounded by hand, and the rounded counts feed arithmetic
**Status: Partly fixed (unchanged).** `Vocabulary.dc.html:512,524,681-682` still computes `unseen` and the mastered and learning percentages against `curLevel.words` (1,000), and Profile shows `516 / 1,000` (`:384`). `levels.json` has 1,011. The rounded values are the ones `docs/hsk-alignment.md` §2 prescribes for the prototype, so this is acceptable here and a rule for the app (`docs/code-standards.md` §1 `levels`).

### H4 · Medium · Stroke data and Hanzi Writer are prototype shortcuts
**Status: Partly fixed.** Now 2 copies (S11, S12): `/_blob/33ea1bd…` at `WritingTrace:7` and `WritingRecall:7`, and `charDataLoader` still ignores its character argument (`WritingTrace:131`, `WritingRecall:180`).

### H5 · Medium · The Listening clip is stored three times
**Status: Fixed in the prototype.** The 81-line `CLIP` document is byte-identical in `ListeningPlayer`, `ListeningQuiz` and `ListeningReview` (md5). `evidenceLineIds` is an array everywhere. `durationSec` is gone (`clipDurationSec(CLIP)` = last line's `endSec`), and the level label is derived. The copies are acceptable until a clip loader exists.

### H6 · Low · Saved words disagree between screens
**Status: Fixed.** `TalkToMeFeedback:187` pre-selects 辣, 菜单 and 碗, which are exactly the Talk To Me entries in `Vocabulary.SAVED_WORDS` (`:429-434`); 干净 comes from Test Me.

### H7 · Low · (new, r2) Talk To Me scenario topics are a second, invented taxonomy
**Status: Fixed.** Scenarios (`TalkToMe.dc.html:221-244`) and Speaking pictures (`TalkToMeSpeakingPicture`) use the official macro-topics, and `docs/talk-to-me.md:157` says so.

---

## 5. Dead code, leftovers and prototype-only controls

### L1 · Low · Dead CSS
**Status: Fixed.** `Main.dc.html` no longer has `.ring` (commit `825e0a9`). The round 3 scan of the other 49 screens found no unused `renderVals` keys, fields, functions or methods.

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
- **Still open:** `TestMeQuiz.dc.html:162` types `QUIZ_TOTAL = 10`. The quiz length is the size the learner picked on TestMe (`QUIZ_SIZES`), so it should arrive as a route parameter.

### L9 · Low · (new, r2) The lock copy hand-types "HSK 3 mock" next to `HIGHEST_UNLOCKED`
**Status: Fixed.** No screen types "HSK 3 mock". `TestMe` and `TestMeMockIntro` build it with `unlockHint(HIGHEST_UNLOCKED)`, and Writing and WritingChoose with `levelById(HIGHEST_UNLOCKED).label`. One fallback remains: `unlockHint` returns `'HSK ' + highest` for an unknown level (C7).

### L10 · Low · (new, r2) Partial per-level tables fall back to HSK 3 silently
**Status: Fixed.** `HANDWRITE_META` now has all 7 levels (`Writing:156-164`) and is read without a fallback. `Vocabulary:517-522` falls back to an explicit empty state ("No words loaded for …"). `TalkToMe:387,397`, `Listening:276` and `WritingChoose:508` fall back to `[]`.

### L11 · Low · (new, r3) The build keeps the shape of the removed 2021 path
- `write(version, entries, official=None)` (`build_hsk.py:135`) keeps a `version` parameter and an `official` default that only the deleted 2021 call used. The one caller always passes both (`:206`), so the `if official:` branch at `:144` is always taken.
- `"2025"` is typed three times (`:67`, `:206`, `:211`).
- **Fix:** an `OUT_2025` path constant, and `write(entries, official)` with no default.

### L12 · Low · (new, r3) Per-item flags and per-index state seeded by hand
- `TalkToMeSpeakingPicture.dc.html:395-399` returns `isPic0` … `isPic4`; `WritingSentence.dc.html:194-195` returns `isPrompt0` and `isPrompt1` for markup blocks at `:37` and `:68`; `TestMeMockReading` and `TestMeMockListenText` return `isQ1`/`isQ2` plus six style keys per question.
- `TestMeMockWriteChar.dc.html:151-157` seeds `strokesByIdx`, `strokeCounts`, `savedPaper` and `imePicks` with literal keys `0`–`4` instead of from `ITEMS`.
- `TalkToMeSpeakingPicture:411` uses `item.id + 1` as the position.
- Adding a sixth item or a third prompt silently renders nothing for it.
- **Fix:** in the app, render items from a list, keep per-item state in a map built from the item ids, and take positions from the index.

### L13 · Low · (new, r3) Level labels typed next to the level id that should produce them
- `TestMeListen.dc.html:257`: `'Not played yet · HSK 3'`.
- `TestMeResults.dc.html:180`: `'Above HSK 3 pass line'` next to `EXAM_BLUEPRINT.level`.
- `TestMeMockListenText.dc.html:63`: "HSK 4 · plays ONCE only" next to `LISTEN_PLAYS`.
- **Fix:** template the label from `levels.byId(id).label` and the play count from the exam rule, as L9 now does for the lock text.

---

## 6. Correctness smells

### C1 · Medium · Hanzi Writer boot polling is never cancelled
**Status: Fixed in the prototype (r2).**

### C2 · Medium · Canvas state is mirrored in instance fields
**Status: Fixed (r2).**

### C3 · Medium · One rule is written twice in one component
**Status: Fixed (r2).** New instances of the same smell are C19, C20 and C21.

### C4 · Medium · Audio "playing" state uses five different patterns
**Status: Partly fixed (unchanged, expected until real audio).** Two patterns: a `setTimeout` clip in Writing, Vocabulary and Talk To Me, and a `setInterval` clock in the Listening and TestMeListen players.

### C5 · Low · Derived state is stored twice
**Status: Fixed (r2).** A new instance is in C20.

### C6 · Low · Durations of a minute or more print wrong
**Status: Fixed (r2).**

### C7 · Low · Index arithmetic is tied to array order
**Status: Partly fixed.**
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
**Status: Fixed (coordinator, after r3).** `docs/srs.md` now defines *learned* as `reps ≥ 1` before the rating and has a worked-example row for a lapsed item. The three Writing copies now use `wasLearned = state.reps >= 1`; all seven copies return `lapses: 1` for that row.
- **Writing** (`WritingRecall.dc.html:114`, `WritingReview.dc.html:135`, `WritingSummary.dc.html:155`): `wasLearned = state.reps > 0 || state.intervalDays > 0`.
- **Vocabulary and Listening** (`VocabularyReview:370`, `VocabularySummary:168`, `VocabularyLearn:279`, `ListeningReview:220`): only `reps ≥ 1`.
- **Result** (run this round): a lapsed item `{ reps: 0, intervalDays: 1, lapses: 1 }` rated Again ends with `lapses: 2` in Writing and `lapses: 1` in Vocabulary and Listening. Vocabulary's own "Add to review" entry has the same shape (`reps 0`, `intervalDays 1`), so the same word would count a lapse in one section and not in another.
- **Why it matters:** `lapses` is part of the stored state, and a future leech rule would read it.
- **Cause:** `docs/srs.md` says "`lapses += 1` (if it had been learned)" without defining *learned*.
- **Fix:** define it in `docs/srs.md` (for example, "`reps ≥ 1` before this rating") and add a worked-example row for a lapsed item (R8). Then `srs.schedule` has one implementation and a test for that row.

### C18 · Low · (new, r3) The three search copies still differ outside the spec cases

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
- `TestMeMockListenPic.dc.html:181` has `itemTotalSec() = LISTEN_PLAYS * CLIP_SEC + (LISTEN_PLAYS - 1) * GAP_SEC + ANSWER_SEC`, used to lock input.
- `renderVals` builds a second timeline by hand (`play2Start`, `ansStart`, `itemEnd`, `:208-210`), hard-wired to two plays ("Short pause before play 2…").
- The two agree only while `LISTEN_PLAYS = 2`. With `LISTEN_PLAYS = 1` the lock and the display would disagree.
- `TestMeMockListenText.dc.html:163` versus `:190-193` has the same pattern, hard-wired to two questions.
- **Fix:** one function returns the phase list from the exam rule and the clip, and both the lock and the display read it (`useExamPlayback`, S28).

### C20 · Low · (new, r3) Derived text and a second copy of a rating threshold are stored in state
- `WritingRecall.dc.html`:
  - The rating is computed in three places (`giveUp` at `:152`, `onComplete` at `:217`, `renderVals` at `:234`), and the first two store a finished `status` string with the due date in state.
  - `ok: !gaveUp && priorMistakes < 3` (`:206`) restates the "3 or more mistakes is Hard" boundary from `writingRating`.
- `TestMeMockWriteChar.dc.html:155,187` mirrors `this.strokesByIdx[idx].length` into `state.strokeCounts`.
- **Fix:** store events and counters only. The message, the `ok` colour and the stroke count are derived in render from the rating and the stroke buffer.

### C21 · Low · (new, r3) VocabularyReview states the retry rule twice and types its constants
- "A retry keeps the 1-day schedule" is encoded twice: in the preview override `isRetry ? { again: 1, hard: 1, good: 1, easy: 1 }` (`:472-474`), and in `rate()`'s separate `else if (nextRetries[wordIdx])` branch with `this.formatDue(1)` typed three times (`:431`, `:434`, `:438`).
- The limits from `docs/vocabulary.md:112` are typed: `tries <= 3` (`:428`), `st.pos + 4` for "3 cards later" (`:429`) and `'/3)'` (`:476`).
- **Fix:** `MAX_RETRIES = 3` and `RETRY_GAP_CARDS = 3` beside the re-queue rule (tested in `srs`, per `docs/code-standards.md` §1), and the toast uses the day count the button already showed.

---

## 7. Naming: the same concept under different names

**Status: Partly fixed.**
- **Fixed:**
  - Levels are integer ids, ratings are `again | hard | good | easy`, and statuses use the lowercase enum (but see R5).
  - The blueprint is called `EXAM_BLUEPRINTS` in both TestMe screens.
  - `evidenceLineIds` is one name and one type.
- **Still open:**
  - Writing characters use `char/pinyin/meaning`; `characters.json` uses `readings[].meanings`.
  - Slow speed is `slow: boolean` (Listening, TestMeListen), `audioMode: 'slow'` (Writing), `playing: 'slow'` (Vocabulary) and a `slow` argument (Talk To Me).
  - The pass config is `examPass { max, pass, official }` versus `EXAM_BLUEPRINT { maxScore, passScore, officialPass }` (S34).
  - One function goes by two names: `fmtRate`/`formatRate` and `capFirst`/`capitalize`.
  - `docs/listening.md` §4.4 names the attempt fields `maxTranscriptStageUsed` and `usedExamConditions`; `ListeningReview.dc.html:197-201` has `maxTranscriptStage` and no exam flag.

---

## Top 10

1. **S32 + S27: Countdowns.** The specified behaviour is now there (deadline, 5:00 and 1:00 warnings, stop at 0:00), but in four code shapes. Every Mock screen restarts its section clock from a typed offset, although a section spans several screens. The app needs one `useCountdown` and a section deadline held by the exam session.
2. **C17 + R8 + S25: SRS.** All 7 copies pass the worked examples, but Writing counts a lapse where Vocabulary and Listening do not, because `docs/srs.md` never defines "learned". `srs.md` also still lacks Listening and the unrated "Add to review" entry.
3. **S26 + S34 + S33: Exam data.** Totals are now summed and the copies agree. The pass rule still has two shapes and two wordings plus a typed `60`, and the last-attempt fixture lives in four places in three shapes, one of them typed inside strings.
4. **C7 + S1 + S3: Level lookup and config.** `levelById` throws in 11 files and returns `null` with a silent fallback to the default level in 11 others. The default and highest level are still typed in 19 files.
5. **S28 + C19: Exam playback.** "Plays per level" exists as a blueprint field, a predicate and two typed constants. The Mock listening screens compute each item's length twice, and the two agree only for the current play count.
6. **C18 + S5: Search.** The spec cases now pass everywhere (C13 fixed), but WritingChoose lets `v` match `u` (`nv` finds 怒) and ProfilePreview fails on apostrophes. One `pinyin` module with 12 test rows ends this.
7. **H3 + S31: Counts.** Rounded word counts are still denominators in Vocabulary and Profile, and the handwriting counts are typed in two maps plus four label strings.
8. **S10 + S11 + S12 + H4: Big copied blocks.** The orb is 7 identical copies. Hanzi Writer setup and inline stroke data are down to 2 copies, still loaded through `/_blob/` with a loader that ignores its argument.
9. **C20 + C21 + L12: Rules restated inside one screen.** WritingRecall computes its rating three times and stores the text; VocabularyReview encodes the retry rule twice with typed limits; several screens use `isPic0…4`-style flags and per-index state seeded by hand.
10. **D6 + D9 + L11: Repo and build hygiene.** Stroke data and the licence are still stored twice, file handles still leak, there is no validation and no `scripts/tests/`, and `write()` keeps the parameters of the deleted 2021 path.

## Which duplications are acceptable now, and which must become one module

The prototype has no shared imports, so a copy per screen is the only option today. A copy is **acceptable in the prototype** when it is byte-identical or behaviourally identical, and it is a **bug now** when the copies already disagree. Everything in this table must be one module or component in the real app (`docs/code-standards.md` §1).

| Duplicated thing | Copies | Prototype verdict | Real app |
|---|---|---|---|
| `LEVELS` block | 22 | Acceptable: identical to `hsk-alignment.md` §2 | `levels` (counts from `levels.json`) |
| `levelById` | 22, 2 behaviours | **Fix now:** throw versus `null` + silent default (C7) | `levels.byId` |
| Default and highest level | 19 | Acceptable (same value) | `useProfile()` |
| Lock text (`unlockHint`) | 2 + 2 inline | Acceptable: derived from `HIGHEST_UNLOCKED` | `levels.unlockHint` |
| SRS formula | 7 | **Fix now:** lapse rule differs (C17), after `srs.md` defines it | `srs.schedule` |
| `formatDue` | 7 | Acceptable: identical | `srs.formatDue` |
| `capFirst` / `capitalize` | 3 + 2 | Acceptable: same body | `format.capitalize` |
| Writing rating, needed-help predicate | 2 + 2 | Acceptable: identical | `srs.writingRating` |
| Pinyin search | 3 | **Fix now:** differ on `v`/`u` and apostrophes (C18) | `pinyin` |
| `fmtDuration` / `fmtTime` | 15 + 3 | Acceptable: same behaviour | `format.duration` |
| Thousands formatting | 4 implementations | Acceptable: same output | `format.count` |
| `plural` | 11, 3 signatures | Acceptable | `format.plural` |
| `SLOW_RATE` | 13 | Acceptable: one value, durations and labels derived | `audio.SLOW_RATE` |
| Rate label | 2 formatters, "1×" / "1.0×" | **Fix now:** user-visible inconsistency for normal speed (S35) | `format.rate` |
| Exam blueprint | 2 full + 10 slices + 2 one-liners | Acceptable: identical and summed | exam-format data + `levels.exam` |
| Pass rule (`examPass` / `EXAM_BLUEPRINT`) | 3 + 4, 2 shapes, 2 wordings | **Fix now:** wording differs between Profile and Test Me (S34) | `levels.exam`, `format.passMark` |
| Last mock attempt fixture | 4, 3 shapes | Acceptable values, but **fix now** the copies typed inside strings (S33) | `test_results` fixture |
| Countdown code | 4 shapes in 14 screens | **Fix now:** pick one shape; per-screen section deadlines (S32) | `useCountdown` + `SectionTimer` |
| `timerStyle` thresholds | 10 | Acceptable: identical | `SectionTimer` |
| Exam playback machine | 2 + 2 Mock timelines | Acceptable, except the double timeline (C19) | `useExamPlayback` |
| Plays-per-level rule | 3 forms | Acceptable: agree today | `levels.exam(id).listenPlays` |
| Listening clip document | 3 | Acceptable: byte-identical | clip loader |
| Score tone | 5 | Acceptable: one rule (typed `60` tracked in S34) | `theme.scoreTone` |
| Rating and status tones | 4 + 2 maps | Acceptable: identical colours | `theme.ratingTone` / `statusTone` |
| Routing button labels | 6 maps | Acceptable: one wording | `RouteButton` |
| `countHanzi` | 3 + 1 inline | Acceptable among the screens; range differs from the build (S36) | `characters.countHanzi` |
| Neural orb | 7 | Acceptable: byte-identical | `NeuralOrb` |
| Hanzi Writer setup, inline strokes | 2 + 2 | Acceptable as a known shortcut | `useHanziWriter`, `strokes.load` |
| Display-name rule, `initialOf` | 2 | Acceptable: identical | `profile` |
| Toast | 5 | Acceptable (durations differ) | `useToast` |
| `MW_PINYIN` | 4, different contents | Acceptable (values agree where they overlap) | from `data/` (measure-word readings) |
| Handwriting counts | 2 maps + 4 strings | Acceptable: correct today | `levels.handwriteCount` from `characters.json` |
| UI copies (progress header, tabs, search field, empty state, mi-grid, audio button, transcript line, picker) | 3–12 each | Acceptable | `app/src/ui/` |
| Data build (D6, D9, L11) | | Not prototype work: fix in the repo | |

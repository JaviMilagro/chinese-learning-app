# Code-quality report (prototypes and data build)

Audit of every screen in `design/*.dc.html` except `Main.dc.html` (49 screens, including the 14 HSK Mock screens and `WritingSentence` added since the first audit), the section specs in `docs/`, `scripts/build_hsk.py` and `data/`. The rules these findings are checked against are in `docs/code-standards.md`.

**Round 2 (re-audit after commits `3c192e1` … `4a179ff`).** Every old finding below carries a **Status** line checked against the code, not the commit messages. New findings are marked **(new)**. Line numbers in open findings were refreshed to the current files.

Method, round 2:
- Read every screen's `<script data-dc-script>` and the parts of the markup it binds to.
- Scripts in the scratchpad, not committed:
  - Compared every `LEVELS` block with `docs/hsk-alignment.md` §2 after whitespace normalisation. All 18 copies are identical.
  - Ran all five SRS formula copies against the four worked-example rows in `docs/srs.md`, plus a 180-day-cap case. All five pass.
  - Ran the three pinyin-search copies against the same nine queries (see C13).
  - Hashed the 7 copies of `mountNeuralOrb` and the 15 copies of `fmtDuration`.
  - Compared the embedded stroke data for 选 and 重 with `data/strokes/`. Both are byte-equal.
  - Checked the `level` of 108 hand-typed words against `data/hsk/2025/`. There were 0 mismatches.
  - Listed `renderVals` keys that the markup never binds, instance fields that are never read, unused state, and unused methods.
  - Paired every `setTimeout`, `setInterval` and `requestAnimationFrame` with its cleanup.

Severity levels:
- **High** means the bug or pattern would break the real app or its data if it were carried over.
- **Medium** means duplicated logic or a correctness smell that will cause drift.
- **Low** means cleanup.

Finding IDs: **D** = data and build, **R** = rules from `docs/`, **S** = shared logic, **H** = hardcoded data, **L** = leftovers, **C** = correctness smells, **N** = naming.

## Round 2 summary

| | Fixed | Partly fixed | Still open | Total |
|---|---|---|---|---|
| Findings from round 1 | 28 | 20 | 18 | 66 |
| New in round 2 | | | 18 | 18 |

What improved:
- The data build now dedupes: 10,940 unique `(word, pinyin)`, `level` is an int 1–7, and `levels.json` and `characters.json` are generated.
- `LEVELS` is identical in all 18 copies, and no screen writes `'7-9'`.
- SRS is computed everywhere, and every copy reproduces the worked examples.
- The Writing rating follows `docs/srs.md`, and Trace records the "needed help" signals.
- ProfileLevels follows PO decision 1.
- One slow rate (0.75×) and one orb implementation.
- Every timer has a cleanup.
- No designer-only toggles remain, and every `<button>` has `type`.

What is new:
- A real search bug in WritingChoose (C13).
- Three different score-colour rules for the same mock attempt (C14).
- A spec contradiction about the "Already know" ease (R8).
- The HSK Mock flow adds 11 hand-seeded countdowns and two more copies of the exam blueprint and pass marks (S26, S27).

---

## 1. Data and the build script

### D1 · High · The same word appears in several level files, with a `level` that disagrees with the file
**Status: Fixed.** The 2025 files now hold 10,940 entries with 0 duplicate `(word, pinyin)` pairs. 好 is one entry with `alsoInLevels`, and homographs (还 hái / huán) stay separate. `data/hsk/README.md` explains the gap with the official counts.

### D2 · High · `parse_level` drops every parenthesised level after the first
**Status: Fixed.** `build_hsk.py:51` collects every group with `re.findall(r"（([^）]+)）", cell)` and splits on `、,，`. Its docstring covers `1（2）（4）` → `(1, [2, 4])`.

### D3 · High · One level has five spellings and two types
**Status: Fixed.** In the data, `level` is an int 1–7 (`to_level`, `build_hsk.py:40-42`). Every screen uses `{ level: 7, label: 'HSK 7–9' }`. No `'7-9'`, `'7–9'` key or `idx` remains in `design/`.

### D4 · Medium · The build crashes on Windows
**Status: Fixed.** `build_hsk.py:24` is `csv.field_size_limit(2**31 - 1)`.

### D5 · Medium · Writing has no character list per level
**Status: Fixed.** `data/hsk/2025/characters.json` has 3,088 entries with `char`, `level`, `handwriteLevel`, `strokes`, `readings[{pinyin, level, meanings}]` and `examples`. `readings` answers the open question about 多音字.

### D6 · Medium · Stroke data and its licence are stored twice
**Status: Still open.** `data/strokes/strokes.tar.gz` is still tracked next to the 9,574 extracted files. `data/ARPHICPL.TXT` and `data/strokes/ARPHICPL.TXT` are still byte-identical. `data/README.md` and `data/strokes/README.md` still both describe the folder.
**Fix:** unchanged. Keep the extracted files, and delete the tarball, the root licence copy and the root README.

### D7 · Low · Counts are maintained by hand next to the script that computes them
**Status: Fixed in the data.** The build writes `levels.json`, and `data/hsk/README.md` says "Use it; don't copy the numbers elsewhere". The screens still type rounded counts; that is tracked under H3.

### D8 · Low · The 2021 build produces data nothing uses
**Status: Fixed.** The owner approved removing the 2021 lists (5 Dec 2026): `data/hsk/2021/`, `data/hsk/raw/2021/` and `read_2021()` are gone, and the build writes only `2025/`.

### D9 · Low · Robustness of `build_hsk.py`
**Status: Partly fixed.**
- **Fixed:** errors now carry context (`ValueError(f"{path.name}:{n}: {err}")` at `:88`, `unreadable level cell` at `:50`), and a missing handwritten character raises (`:192`).
- **Still open:**
  - `open()` is called without `with` at `:68`, `:102`, `:149` and `:171`.
  - There is no schema validation (the README documents 8 words without meanings).
  - The exit status is not tied to validation.
  - `scripts/tests/` does not exist.

### Structure verdict for `build_hsk.py`
The script is still small and idempotent, and D1–D5 are fixed. What remains is D6, D8 and D9, plus the tests listed in `docs/code-standards.md` §3.

---

## 2. Rules from `docs/` implemented (or not) in the screens

### R1 · High · There is no SRS logic; intervals are hardcoded strings in 7 screens
**Status: Fixed in the prototype.** Every screen that shows a due date now computes it, and all five formula copies reproduce the four worked-example rows in `docs/srs.md` and the 180-day cap (run in round 2). The duplication that replaced the hardcoded strings is tracked as S25.

### R2 · High · The Writing rating rule exists in two versions, and neither matches `docs/srs.md`
**Status: Fixed.**
- `writingRating` in `WritingRecall.dc.html:106` and `WritingSummary.dc.html:138` follows every row of the rule.
- `WritingTrace.dc.html:89-168` records the three signals that make up "needed help":
  - an automatic hint, counted when a stroke reaches its second miss, which matches `showHintAfterMisses: 2`;
  - the animation played after drawing started (`startedDrawing`);
  - 3 or more Trace mistakes.
- Recall mistakes now add up across Start over (`priorMistakes`).
- The `traceNeededHelp` predicate is written twice: inline at `WritingTrace.dc.html:164` and as a function at `WritingSummary.dc.html:135`. This is acceptable in the prototype, and in the app it becomes `srs.writingRating`.

### R3 · High · ProfileLevels contradicts the product owner's decision 1, and the doc keeps the old rule
**Status: Fixed.** `ProfileLevels.dc.html:172` has `canSwitchTo(target, highestUnlocked)`, and rows above the current level but at or below `highestUnlocked` say "switch back freely". The stale sentence in `docs/account.md` was edited in place.

### R4 · Medium · Level pickers offer levels the learner may not practise
**Status: Fixed.** Writing, WritingChoose, Vocabulary, Listening and TalkToMe lock levels above `HIGHEST_UNLOCKED`. TestMe and TestMeMockIntro show them as a read-only blueprint preview, which rule 3 allows. The picker UI itself is still five different interactions (S2).

### R5 · Medium · Item status is derived three different ways
**Status: Partly fixed.** WritingChoose (`STATUS_DOTS`, `:239`) and Vocabulary (`STATUS_META`, `:313`) now share the lowercase enum `new | learning | due | mistake | mastered`. `isDueOrMistake` is one function (`WritingChoose.dc.html:249`). Statuses are still typed by hand instead of derived from SRS state, and one typed status contradicts the rule (R9).

### R6 · Medium · Two different slow playback speeds
**Status: Fixed.** Every screen and spec now uses 0.75×. The constant is copied 10 times and the label is hand-typed next to it in about 15 places (S29).

### R7 · Low · Mock pass marks are hardcoded in copy
**Status: Partly fixed → see S26.** Profile and ProfileLevels now derive the pass text from a per-level config (`{ max, pass, official }`). That config is copied twice, and the pass mark is still typed as text in four more places.

### R8 · Medium · (new) `vocabulary.md` contradicts `srs.md` on "Already know", and `srs.md` misses Listening
- `docs/vocabulary.md:115`: "Already know: … (`reps = 1`, `intervalDays = 4`, `ease = 2.5`) … matching rating a new item `Easy` in `docs/srs.md`". By `docs/srs.md`, Easy also applies `ease += 0.15`, so the state would be `ease = 2.65`. The two docs disagree, and the next interval differs. From interval 4: Good is `max(5, round(4 × 2.5)) = 10` versus `round(4 × 2.65) = 11`.
- `docs/vocabulary.md:114`: "Add to review" enters with `intervalDays = 1` and no rating. That transition is not defined in `docs/srs.md`.
- `docs/srs.md` "How each section picks the rating" lists Vocabulary, Writing, Test Me and Talk To Me but not Listening. `docs/listening.md:116-119` restates the formulas instead of linking to them, which is a second copy of the rule in the docs.
- **Fix:**
  - Edit `docs/srs.md` in place. Either define "Already know" as `schedule(new, 'easy')` (ease 2.65), or add an explicit "enter without rating" row for both Learn buttons.
  - Add Listening to the "picks the rating" list.
  - Replace the restated formulas in `listening.md` with a link.

### R9 · Low · (new) WritingReview labels items "Mastered" that the rule says are not
`WritingReview.dc.html:151-152` gives 变 and 化 the note `'Mastered · …'` with `srsState.intervalDays: 10`. `docs/srs.md` defines mastered as `intervalDays ≥ 21`. This is a typed status that contradicts the derived one.
**Fix:** derive the label from `srs.status(state)`.

### R10 · Low · (new) WritingSummary describes a rule that does not exist
`WritingSummary.dc.html:191` prints "Good — trace help caps first interval at N days". By `docs/srs.md`, help changes the rating, and Good on a new item is 2 days because it is Good, not because of a cap.
**Fix:** generate the note from the rating rule, for example "Good — clean recall, Trace needed help".

---

## 3. Duplicated logic that must become one shared module

The prototype cannot import, so a copy per screen is expected. The table at the end of this report says which copies are acceptable until the app exists. Each row's status says whether the copies are now **identical** (safe to extract later) or **diverging** (a bug waiting to happen).

| ID | Concept | Status (round 2) | Current copies | Target |
|---|---|---|---|---|
| S1 | Level list, labels, counts | **Partly fixed.** `LEVELS` is identical in 18 files. Labels are still typed beside it (`levelLabel: 'HSK 3'` in `ListeningPlayer:153`, `ListeningQuiz:105`, `ListeningReview:111`), and counts are typed inside copy (`TalkToMe.dc.html:210-216` `desc: '300 cumulative words …'`). The lookup helper is written 6 ways with 4 different fallbacks (see C7). | 18 `LEVELS` + helpers | `levels` |
| S2 | Level picker UI | **Still open.** Dropdown (Writing, WritingChoose, Vocabulary, Listening), grid (TalkToMe), menu (TestMe, TestMeMockIntro), radio grid (OnboardingLevel), list (ProfileLevels). | 9 files, 5 interactions | `LevelPicker` |
| S3 | Default level and highest unlocked | **Still open.** `3` is typed as `DEFAULT_LEVEL`, `HIGHEST_UNLOCKED`, `CURRENT_LEVEL`, `activeLevel`, `currentLevel`, `defaultLevel` or `state.level: 3` in 16 files (for example `Writing:165`, `Vocabulary:302`, `TalkToMe:208`, `TestMe:227`, `WritingReview:115`, `VocabularyLearn:148`). | 16 files | `useProfile()` |
| S4 | SRS intervals and formatting | **Partly fixed → S25.** | | `srs` |
| S5 | Search and pinyin normalisation | **Still open and diverging.** The hand-typed `pa` fields are gone. Three implementations remain: `WritingChoose.dc.html:241-248`, `Vocabulary.dc.html:490-503`, `ProfilePreview.dc.html:145-162`. They disagree on 6 of 9 test queries (C13). | 3 | `pinyin` |
| S6 | Audio "playing" state | **Partly fixed → C4.** | | `audio` + `useAudio()` |
| S7 | Slow rate and derived values | **Fixed** (one value, 0.75). The remaining copies are tracked in S29. | | `audio.SLOW_RATE` |
| S8 | Progress header | **Still open** (expected). WritingTrace, WritingRecall, WritingSentence, WritingSummary, VocabularyLearn, VocabularyReview, ListeningQuiz, TestMeQuiz, TalkToMeSpeakingQuestions. | 9 | `ProgressHeader` |
| S9 | Toast | **Partly fixed.** Every toast is now named `toast`, auto-dismisses and clears its timer. Durations differ: 4000 ms (`TalkToMe:347`, `TalkToMeMicDenied:184`), 5000 ms (`ProfileLevels:151`), 6000 ms (`VocabularyLearn:252`, `VocabularyReview:464`). | 5 | `useToast()` |
| S10 | Neural orb | **Partly fixed.** `mountNeuralOrb(cv, size, getMode)` is byte-identical (md5) in 7 files: TalkToMe, TalkToMeLive, TalkToMeOffline, TalkToMeMicDenied, TalkToMeSpeaking, TalkToMeSpeakingQuestions, TalkToMeSpeakingPicture. That is 74 lines × 7 = 518 lines. `Main.dc.html` was not audited. | 7 | `NeuralOrb {size, mode}` |
| S11 | Hanzi Writer setup (boot polling, loader, unmount) | **Still open, one more copy.** `WritingTrace.dc.html:119-137`, `WritingRecall.dc.html:162-179`, `TestMeMockWriteChar.dc.html:132-148`. All three now cancel cleanly (C1). | 3 | `useHanziWriter` |
| S12 | Embedded stroke JSON | **Still open, one more copy.** 选 in `WritingTrace` and `WritingRecall` (identical to `data/strokes/选.json`), and 重 in `TestMeMockWriteChar.dc.html:123` (identical to `data/strokes/重.json`). | 3 | `strokes.load(char)` |
| S13 | Audio-button styles | **Still open** (expected). Writing (2), Vocabulary (4), Talk To Me (3), Listening (3). | 12 | `AudioButton` |
| S14 | Rating colours | **Partly fixed.** One map, `RATING_TONES`, identical in `WritingSummary:126`, `WritingReview:117` and `VocabularySummary:151`. `VocabularyReview` still types the four colours inline, and its rating bar markup is duplicated within the file (`:146-162` and `:220-236`). | 4 | `theme.ratingTone` + `RatingBar` |
| S15 | Status colours | **Partly fixed.** "Due" is amber in both maps. There are still two maps (`WritingChoose:239`, `Vocabulary:313`). | 2 | `theme.statusTone` |
| S16 | Display-name rule | **Fixed.** `validateDisplayName` and `initialOf` are identical in `Onboarding.dc.html:111-125` and `Profile.dc.html:293-306`, and use `Intl.Segmenter`. The copies are acceptable until the app exists. | 2, identical | `profile` |
| S17 | Privacy text | **Partly fixed.** `transcriptRetentionDays = 7` is now one field per screen (`SignIn:149`, `Profile:256`) and is templated into the text. There are still two constants. | 2 | `config` + `PrivacyNote` |
| S18–S22 | Mi-grid, section background, segmented tabs, search field, empty state | **Still open** (expected for UI copies). Same files as round 1, plus WritingSentence and the TestMe tabs. | | `ui/` components |
| S23 | Number, plural and duration formatting | **Still open and grown.** Thousands separator: 4 implementations (`fmtNum` `Vocabulary:478`; `fmtWords` `TalkToMe:251`; `fmtCount` `Listening:188`, `TestMe:339`, `TestMeMockIntro:155`; `toLocaleString('en-US')` in Profile, ProfilePreview, ProfileLevels and OnboardingLevel). `plural`: 9 copies with 3 signatures (`(n, word)` adds "s"; `(n, singular)`; `(n, one, many)`). `m:ss`: 15 × `fmtDuration` (two textual variants, same behaviour) plus 3 × `fmtTime` (TalkToMeSpeaking, -Questions, -Picture). | 4 + 9 + 18 | `format` |
| S24 | Transcript line | **Still open** (expected). ListeningPlayer, ListeningReview, TalkToMeLive. | 3 | `TranscriptLine` |

### S25 · Medium · (new) The SRS scheduler now exists in 7 copies, and due dates are worded 6 ways
- **Formula copies:** `WritingRecall.dc.html:112`, `WritingReview.dc.html:126`, `WritingSummary.dc.html:145`, `VocabularyReview.dc.html:393` and `VocabularySummary.dc.html:172`. All pass the worked examples today.
- **Lookup-table copies:** `ListeningReview.dc.html:106` (`SRS_NEW_INTERVALS`) and `VocabularyLearn.dc.html:219` (`srsNewDays`). These silently go stale if `docs/srs.md` changes.
- None of them returns the new state (`reps`, `ease`, `lapses`), only the day count.
- **Six wordings of one date:**
  - `'tomorrow' / 'in N days'` (`WritingRecall:126`, `WritingSummary:160`, `VocabularyLearn:222`)
  - `'Tomorrow' / 'In N days'` (`WritingReview:140`, `WritingSummary:159`, `VocabularySummary:182`)
  - `'1 day' / 'N days'` (`VocabularyReview:400`)
  - `'in 1 day (tomorrow)'` (`ListeningReview:144`)
  - `'tomorrow (1 day)'` (`VocabularyReview:447`)
  - "Back tomorrow" as a tab name for every Hard or Again item (`WritingSummary:243`). That label is only true while `reps = 0`.
- **Stringly typed:** `VocabularyReview.rate(rating, interval)` receives the display string and parses it back (`interval === '1 day'`, `:447`).
- **Fix:** `srs.schedule(state, rating, now)` returns the full next state. `srs.formatDue(days)` has one wording, and a casing helper handles sentence position. Screens pass ratings and numbers, never display strings.

### S26 · Medium · (new) The mock blueprint and pass marks live in 7 places in 3 shapes
- **Blueprint:**
  - `TestMe.dc.html:241-330`, `MOCK_SPECS`: strings such as `'70 items · 78 min'`, and `sub` repeats `items + ' · ' + time` inside the same object.
  - `TestMeMockIntro.dc.html:146-154`, `MOCK_RULES`: the same data in another shape, such as `'70 items · 78m'`.
  - `docs/test-me.md` §2.1.
- **Pass marks:**
  - `Profile.dc.html:245` `examConfig` and `ProfileLevels.dc.html:121` `examPass`: identical, under different names.
  - `TestMe.dc.html` `passText` strings, such as `'180 / 300 (Est.)'`, plus markup at `:209` ("≥ 180 / 300").
  - `TestMeMockResults.dc.html:126-127` `MAX_SCORE` and `PASS_LINE`, plus markup at `:64` ("Official HSK 3 pass line is 180 / 300").
  - `TestMeResults.dc.html:99` `PASS_PCT = 60`.
- The numbers agree today, but the totals are typed rather than summed from the sections. Listening, Reading and Writing are 30 + 30 + 10 = 70 items and 23 + 30 + 20 + 5 = 78 min, all typed.
- **Fix:** one exam-format data file per level, taken from `docs/test-me.md` §2.1 and `docs/account.md` §6, with sections, item counts, minutes, `listenPlays`, the pinyin rule, `maxScore`, `passScore` and `official`. `levels.exam(id)` reads it, and every label is formatted from it.

### S27 · Medium · (new) Exam countdowns decrement state every second from hand-typed values
- **Where:** 11 Mock screens (`secLeft` in `TestMeMockListenPic:150`, `ListenText:137`, `Transition:126`, `PicMatch:182`, `ReplyMatch:117`, `WordBank:123`, `Reading:118`, `Order:104`, `WriteChar:125`, `WriteSentence:116`, `Essay:93`) and the HSK Speaking screens (`TalkToMeSpeaking:212`, `-Picture:215`, `-Questions:232/245`).
- **Pattern:** each screen does `setInterval(() => setState({ secLeft: secLeft - 1 }), 1000)`, starting from a typed number (718, 452, 252, 1452, 1115, 1360, 1040, 1575, 1104, 765, 1000).
- **What works:** cleanup is correct everywhere.
- **What is missing:** `docs/test-me.md:274-277` asks for a warning colour at 5:00 and red at 1:00, and auto-submit at 0:00. No screen implements either, and the timer just stops at `0:00`.
- **Why it matters:** a decrementing counter drifts when the tab sleeps, and it cannot survive leaving the screen. An exam section spans several screens.
- **Fix:** `useCountdown(deadline)` stores the deadline and derives the remaining time. A `SectionTimer` component owns the thresholds and `onExpire`.

### S28 · Medium · (new) The exam audio state machine is written twice, with a third variant
- **Copies:**
  - `ListeningPlayer.dc.html:274-305` and `ListeningQuiz.dc.html:257-290` both implement "play ×N, 3 s gap, locked controls" with `examPlayNum`, `examGapLeft` and `EXAM_GAP_SEC`.
  - The Mock listening screens use a separate tick loop whose length is typed: `nextTick > 26` (`TestMeMockListenPic:159`) and `> 36` (`TestMeMockListenText:145`).
- **Wrong owner:** `examMaxPlays: 2` is stored on each clip (`ListeningPlayer:156`, `ListeningQuiz:106`). The rule belongs to the level: ×2 at HSK 1–3 and ×1 at HSK 4+ (`docs/test-me.md:20`).
- **Fix:** `levels.exam(id).listenPlays` plus one `useExamPlayback(clip, rule)`.

### S29 · Low · (new) `SLOW_RATE` is a constant, but the copy hand-types "0.75×" next to it
- **Constant copies (10):** `WritingTrace:77`, `WritingRecall:91`, `VocabularyLearn:149`, `VocabularyReview:271`, `ListeningPlayer:147`, `ListeningQuiz:98`, `TestMeListen:150`, `TalkToMeLive:145`, `TalkToMeFeedback:154`, `TalkToMeSpeakingFeedback:160`.
- **Typed strings in the same files:**
  - Listening: `ListeningPlayer:256,374,393,413,414`, `ListeningQuiz:337,357,358`, `TestMeListen:241,254,255`.
  - Writing: `WritingTrace:195`, `WritingRecall:238`.
  - Talk To Me: `TalkToMeFeedback:95,165,166`, `TalkToMeSpeakingFeedback:104`.
- **Slow-clip durations are typed inconsistently:**
  - Writing derives `BASE_AUDIO_MS / SLOW_RATE`.
  - Vocabulary types 1600 (= 1200 / 0.75).
  - Talk To Me types 2200 against 1600 (`TalkToMeLive:271`, `TalkToMeFeedback:202`, `TalkToMeSpeakingFeedback:213`), which is not ÷ 0.75.
- **Fix:** `audio.SLOW_RATE` plus `format.rate(SLOW_RATE)`. Durations come from the audio element.

### S30 · Low · (new) Review-routing buttons are worded two ways
- **Copies:** `TestMeQuiz:321-324`, `TestMeResults:144-147`, `TestMeMockResults:160-163`, `TestMeFeedback:176`, `TestMeListen:267`, `TestMeWritingFeedback:153,160`.
- **The two wordings:** "In Vocab ✓" versus "Saved to Vocabulary ✓", and "In Retest ✓" versus "Added to Retest ✓".
- **Fix:** one `RouteButton { dest, sent }` with labels from one map.

### S31 · Low · (new) Writing's handwriting counts and look-alike lists are typed twice
- **Counts:**
  - `Writing.dc.html:157-163` (`HANDWRITE_META[*].countLabel`) and `WritingChoose.dc.html:234-237` (`HANDWRITE_LABELS`) hold the same 7 strings.
  - They match `characters.json` (cumulative `handwriteLevel`: 100 / 250 / 400 / 550 / 700 / 1,200), but they are typed.
- **Look-alikes:**
  - `LOOKALIKE_PAIRS[1]` and `[2]` are identical within `WritingChoose.dc.html` (`:338-347`).
- **Fix:** derive the counts from `characters.json` (`levels.handwriteCount(id)`). Key shared lists once and reference them per level.

---

## 4. Hardcoded data that must come from `data/` or the backend

### H1 · High · Word catalogues are typed into screens, in three shapes
**Status: Partly fixed.**
- **Fixed:**
  - Vocabulary, VocabularyLearn, VocabularyReview, VocabularySummary, ProfilePreview, OnboardingLevel, TalkToMeFeedback and TalkToMeSpeakingFeedback now use the data's names (`word`, `pinyin`, `meanings[]`, `measureWords[]`, `level`).
  - The measure word is no longer baked into the meaning.
  - All 108 typed `level`s match `data/hsk/2025/`.
- **Still open:**
  - The catalogues are still typed (acceptable in the prototype).
  - Writing uses `char/pinyin/meaning` (a single string), whereas `characters.json` has `readings[].meanings`.
  - Measure-word pinyin is a hand map in 4 files with different contents (`MW_PINYIN`: `Vocabulary:322` has 9 entries; `VocabularyLearn:152`, `VocabularyReview:274` and `VocabularySummary:148` have 4).
- **Open question for the owner:** unchanged (`shortMeaning` source). `docs/vocabulary.md` §3 now proposes an enrichment file.

### H2 · Medium · Vocabulary topics have no data source
**Status: Fixed for Vocabulary.** `TOPICS_BY_LEVEL` (`Vocabulary.dc.html:306-310`) uses the official macro-topics in `docs/vocabulary.md` §3.1. Talk To Me now has its own taxonomy (H7).

### H3 · Medium · Cumulative counts are rounded by hand, and Writing shows word counts for a characters section
**Status: Partly fixed.**
- **Fixed:** Writing shows character counts.
- **Still open:** the counts are typed twice (S31).
- **The word counts are still the rounded values** from `docs/hsk-alignment.md` §2 (500, 1,000, 3,600 …). `levels.json` gives `officialCumulativeWords` 504 / 1,011 / 2,030 / 3,668 / 5,483 / 11,105.
- **They now feed arithmetic,** not only labels:
  - `Vocabulary.dc.html:509` computes `unseen = curLevel.words - started`.
  - `:662-663` computes the mastered and learning percentages against 1,000.
  - Profile shows `420 / 1,000`.
- **Fix:** the app reads the counts from `levels.json`. Rounding, if wanted, is a `format` concern. `docs/code-standards.md` §1 was updated to say so.

### H4 · Medium · Stroke data and Hanzi Writer are prototype shortcuts
**Status: Partly fixed.**
- **Fixed:** the stroke count is derived from the data (`CHAR_DATA.strokes.length`, `WritingTrace:147,173`) instead of a typed 12.
- **Still open:**
  - `/_blob/33ea1bd…` is loaded by `WritingTrace:7`, `WritingRecall:7` and `TestMeMockWriteChar:7`.
  - The data is inline (S12).
  - `charDataLoader` still ignores its character argument in all three.
- **Fix:** unchanged.

### H5 · Medium · The Listening clip is stored three times
**Status: Partly fixed, now drifting.**
- **Fixed:**
  - One clip shape (`lines[{id, speaker, startSec, endSec, zh, py, en}]`, `questions[]`).
  - The missed phrase is computed from `evidenceRange`, so `zh` is no longer stored next to its own pieces.
  - The four-line assumption is gone (C9).
- **Still open:** the document is still copied in `ListeningPlayer:150`, `ListeningQuiz:102` and `ListeningReview:108`, and the copies already disagree:
  - `ListeningQuiz:129` has `evidenceLineIds: [3, 4]` (an array) where `ListeningReview:124` has `evidenceLineId: 4` (a scalar). The field name, type and value all differ.
  - `durationSec: 42` is typed, although it equals the last line's `endSec`.
  - `levelLabel: 'HSK 3'` is typed next to `level: 3` in all three.
- **Fix:** one clip document, loaded by id. `durationSec` and labels are derived.

### H6 · Low · Saved words disagree between screens
**Status: Still open (acceptable).** `TalkToMeFeedback` pre-selects 碗, 菜单 and 饮料 (`:185`), while `Vocabulary.SAVED_WORDS` (`:429`) has 辣, 菜单, 碗 and 干净.

### H7 · Low · (new) Talk To Me scenario topics are a second, invented taxonomy
`TalkToMe.dc.html:218-245` tags scenarios with 'Shopping', 'Leisure', 'Health', 'Transport', 'Family', 'Errands', 'Housing', 'Modern Society' and 'Nature & Culture'. Vocabulary uses only the official macro-topics ('Daily Life', 'Education' …), and `docs/vocabulary.md` §3.1 says "never invented categories". The same learner sees two topic systems.
**Fix:** tag scenarios with the official topic ids, or state the source of these tags in `docs/talk-to-me.md`.

---

## 5. Dead code, leftovers and prototype-only controls

### L1 · Low · Dead CSS
**Status: Still open, outside this audit's scope.** `Main.dc.html:18` still has `.talk:hover .ring{opacity:1}`. The round 2 dead-code scan of the other 49 screens found no unused `renderVals` keys, state or methods.

### L2 · Low · Leftovers from the earlier cream palette
**Status: Fixed.** No `#FBF8F1`, `#E8E2D4`, `#ECE6D8` or `#E0D9C8` remains.

### L3 · Medium · Designer-only preview controls are rendered as real UI
**Status: Fixed.** No preview toggles or "(UI preview)" strings remain. One remnant of the same idea: `VocabularyReview.dc.html:361` starts with `revealed: true`, so the canvas opens on the card's back.

### L4 · Medium · Hardcoded counts contradict the data in the same file
**Status: Partly fixed.** Every count that round 1 listed is now derived:
- WritingReview tab labels and "Practise N mistakes";
- WritingSummary totals;
- Vocabulary "0 / 5" and "Learn N new words";
- the Profile level card;
- Writing progress (one `SESSION_POS/SESSION_TOTAL` pair).

New typed counts are listed in L8.

### L5 · Low · Constant data is rebuilt on every render
**Status: Fixed.** Catalogues moved to module scope or the constructor, and `VocabularyReview.getWords()` is gone.

### L6 · Low · A constant is kept in state
**Status: Fixed.** `WritingTrace` reads `CHAR_DATA.strokes` directly.

### L7 · Low · `type="button"` is used inconsistently
**Status: Fixed.** Every `<button>` in the 49 screens has `type="button"`.

### L8 · Low · (new) Hand-typed values that should be derived
- `TestMeMockResults.dc.html`:
  - `:129-131` types `pct: '63%'` next to `val: 63`, and types each bar colour.
  - `:134-137` types both `score: '8 / 10'` and `pct: '80%'`.
  - `:181` types `'HSK 4 unlocked'` (it should be the next level's label).
- `TestMe.dc.html:437` types `'All 4 selected'` and `' of 4 selected'` while `skillDefs.length` is in scope.
- `WritingSentence.dc.html:130` has `TOTAL_PROMPTS = 5` but only 2 `PROMPTS`. `nextPrompt` wraps 2 → 1, so the progress never passes "2 / 5".
- `TestMeQuiz.dc.html:164` stores `num` and `total: 10` on every question.
- `TalkToMeLive` types a `latest` flag on each turn.
- `TalkToMeSpeakingQuestions.dc.html:289` types `'… Question 2 of 2'`.
- `TestMeResults.dc.html:100` has `RING_CIRC = 194.8` (2πr).
- `ProfileLevels.dc.html:139` types `Math.min(…, 7)` for the top level.
- **Fix:** compute each one from the data that is already in scope.

### L9 · Low · (new) The lock copy hand-types "HSK 3 mock" next to `HIGHEST_UNLOCKED`
- **Where:** `Writing:190`, `WritingChoose:407`, `TalkToMe:371,376`, `TestMe:380`, `TestMeMockIntro:187`, and the TestMe markup at `:209`.
- **Problem:** if `HIGHEST_UNLOCKED` changes, all of these say the wrong level.
- **Correct example:** `Vocabulary.dc.html:520,540-541` builds the text from `highestUnlocked`.
- **Fix:** do the same everywhere, through `levels.unlockHint(profile)`.

### L10 · Low · (new) Partial per-level tables fall back to HSK 3 silently
- **Partial table:** `Writing.dc.html:160-163` fills only `countLabel` for levels 4–7. `meta = HANDWRITE_META[level] || HANDWRITE_META[3]` (`:178`) never falls back because the key exists, so if HSK 4 became selectable every exam field would render `undefined`.
- **Silent fallbacks:** `Vocabulary:507,544` (`LEVEL_PROGRESS`, `TOPICS_BY_LEVEL`) and `TalkToMe:357,389` (`LEVEL_META`, `SCENARIOS_BY_LEVEL`) quietly show HSK 3 data under another level's label.
- **Fix:** in the app, missing data for a level is an explicit empty or locked state, not another level's data.

---

## 6. Correctness smells

### C1 · Medium · Hanzi Writer boot polling is never cancelled
**Status: Fixed in the prototype.** `WritingTrace:119-143`, `WritingRecall:162-186` and `TestMeMockWriteChar:132-154` keep `bootTimer`, clear it on unmount and check `unmounted` before calling `setState`. The polling remains until the app imports the library.

### C2 · Medium · Canvas state is mirrored in instance fields
**Status: Fixed.** The orb reads the mode through a `getMode` callback over `this.state` (`TalkToMeLive:275`). `this.orbMode` and `this.retrying` are gone.

### C3 · Medium · One rule is written twice in one component
**Status: Fixed.** `recHelp` lives only in `LEVEL_META` (`TalkToMe.dc.html:209-217`).

### C4 · Medium · Audio "playing" state uses five different patterns
**Status: Partly fixed.**
- **Fixed:** no toggle stays on forever. Every fake clip is a `setTimeout` that is cleared on replay and on unmount.
- **Still open:** two patterns remain (a `setTimeout` clip in Writing, Vocabulary and Talk To Me; a `setInterval` clock in the Listening and TestMe players), and the durations are typed (S29). This is expected until real audio exists.

### C5 · Low · Derived state is stored twice
**Status: Fixed.**
- VocabularyReview dropped `done` (`isDone = pos >= queue.length`).
- ListeningReview no longer stores `zh` next to its pieces.
- The paired booleans for `<sc-if>` remain, as allowed.

### C6 · Low · Durations of a minute or more print wrong
**Status: Fixed.** `fmtDuration` prints m:ss in all 15 copies, and `fmtTime` in 3 more (S23).

### C7 · Low · Index arithmetic is tied to array order
**Status: Partly fixed.**
- **Fixed:** `levelDefs[l.idx - 2]` and `% levels.length` are gone, and ProfileLevels uses `levelById(id - 1)`.
- **Still open:** index fallbacks remain, and they disagree:
  - `|| LEVELS[0]` (HSK 1) in `Writing:177`, `WritingChoose:394`, `WritingReview:164`, `WritingSummary:216`;
  - `|| LEVELS[2]` (HSK 3) in `TalkToMe:356`, `TestMe:346`, `TestMeMockIntro:162`, `Vocabulary:476`;
  - the label fallback `'HSK 3'` in `VocabularyLearn:261`, `VocabularyReview:420`, `VocabularySummary:192`;
  - `'HSK ' + n` in `TalkToMeFeedback:175`.

  An unknown level shows HSK 1 in Writing and HSK 3 everywhere else.

### C8 · Low · WritingChoose crashes on an empty level
**Status: Fixed.** `WritingChoose.dc.html:515` has `var sample = pool[0] || {…}`.

### C9 · Low · Content depends on line count in the Listening player
**Status: Fixed.** `'Line ' + (activeIdx + 1) + ' / ' + CLIP.lines.length` (`ListeningPlayer:387`). The bars come from each line's data.

### C10 · Low · The same rating has different colours in different sections
**Status: Partly fixed.** Ratings and statuses now share one set of colours (S14, S15). Score colours now diverge instead (C14).

### C11 · Low · `initialOf` uses `charAt(0)`
**Status: Fixed.** Both copies use `Intl.Segmenter` with an `Array.from` fallback.

### C12 · Low · Ad-hoc email validation
**Status: Fixed.** `SignIn.dc.html:166-169` uses the input's `checkValidity()` on `type="email"`.

### C13 · Medium · (new) WritingChoose's pinyin search cannot find ü syllables or multi-syllable input
- **Where:** `WritingChoose.dc.html:241-248`.
- **Cause:** `stripTone` runs `normalize('NFD')` and removes U+0300–U+036F. That removes the diaeresis too, so `ü` becomes `u` before the `ü → v` and `ü → u` replacements run. Those two lines are dead code.
- **Also:** spaces and hyphens are never removed.
- **Result** for the nine queries run against all three copies:

  | Pinyin | Query | WritingChoose | Vocabulary | ProfilePreview |
  |---|---|---|---|---|
  | lǚyóu | `lvyou` | **no** | yes | yes |
  | lǚyóu | `lüyou` | **no** | yes | yes |
  | nǚ | `nv` | **no** | yes | yes |
  | yí-lù-píng-ān | `yilupingan` | **no** | yes | yes |
  | yí-lù-píng-ān | `yi lu` | **no** | yes | yes |
  | xuǎnzé | `xuan ze` | **no** | yes | yes |
  | lǚyóu | `luyou`, `lǚyóu`; xuǎnzé `xuanze` | yes | yes | yes |

  Writing's pool is single characters, so the main real loss is 女, 绿, 旅 and 律 typed with `v`.
- **Fix:** one `pinyin.searchKey()` and `pinyin.matches()`. `Vocabulary.searchKey` is the best of the three today, and its 9 cases belong in the module's tests.

### C14 · Medium · (new) One mock attempt is coloured by three different score rules
The Profile and the Mock report show the same attempt: Listening 63, Reading 57, Writing 48, as the Test Me commit intended.

| Screen | Rule | 63 | 57 | 48 |
|---|---|---|---|---|
| `Profile.dc.html:318` | ≥ 60 green, else orange | green | orange | orange |
| `TestMeMockResults.dc.html:129-131` | colours typed per row | orange | orange | red |
| `TestMeResults.dc.html:133-134` | ≥ 80 green, ≥ 60 orange, else red | orange | red | red |

**Fix:** `theme.scoreTone(pct)` with one rule, ideally tied to the 60% pass line. The section bars are computed from it.

### C15 · Low · (new) One orb, two lifecycles
- **Where:** `TalkToMeSpeakingQuestions.dc.html:188-197`.
- **Difference:** this screen mounts the orb inside the canvas ref callback. The other six mount it in `componentDidMount`.
- **Dead field:** `this.cv` is assigned (`:190`) but never read there.
- **Impact:** harmless, but the extraction to `NeuralOrb` should pick one lifecycle (an effect keyed on the canvas).

### C16 · Low · (new) WritingRecall stores the rating in state while its inputs live in instance fields
- **Where:** `WritingRecall.dc.html:134`.
- **Inputs:** `priorMistakes`, `curRunMistakes` and `gaveUp` are instance fields, so changing them does not re-render.
- **Mirror:** `state.result` holds the rating computed from them.
- **Fix:** in React, keep the counters in one reducer and derive the rating.

---

## 7. Naming: the same concept under different names

**Status: Partly fixed.**
- **Fixed:**
  - A level is always an integer `level`, and labels come from `LEVELS`.
  - Ratings are `again | hard | good | easy`.
  - Statuses use the lowercase enum.
  - Word fields follow the data, except in Writing.
- **Still open:**
  - The character fields `char/pinyin/meaning` differ from `characters.json`, which uses `readings[].meanings`.
  - Slow speed is a boolean `slow` in Listening and TestMeListen, a mode `'slow'` in Writing and Vocabulary, and a `slow` argument in Talk To Me.
  - The mock config is called `examConfig` in Profile and `examPass` in ProfileLevels.
  - The level lookup is called `levelById`, `levelLabel` or `levelLabelOf`, with different return types.
  - The blueprint is called `MOCK_SPECS` in TestMe and `MOCK_RULES` in TestMeMockIntro.

---

## Top 10

1. **S25 + R8: SRS.** There are 7 copies of the scheduler, 2 of them stale-prone lookup tables. None returns the next state, and due dates are worded 6 ways. On top of that, `vocabulary.md` and `srs.md` disagree on the "Already know" ease.
2. **C13: WritingChoose search.** It fails on `v` for ü and on multi-syllable input. Two of the three pinyin copies work, the third does not.
3. **S26: Mock exam data.** The blueprint and pass marks sit in 7 places in 3 shapes, and the totals are typed instead of summed.
4. **S27: Exam countdowns.** 11 Mock screens and the Speaking screens decrement state from typed seconds. The specified 5:00 and 1:00 warnings and the 0:00 auto-submit are missing.
5. **C14: Score colours.** One mock attempt is coloured by three different rules on three screens.
6. **H5 + S28: Listening.** The clip document is copied three times and has already drifted (`evidenceLineIds` versus `evidenceLineId`). The exam-playback machine is written twice, and its ×2 rule is stored per clip instead of per level.
7. **S1 + S3 + L9 + L10 + C7: Level config.** `LEVELS` is now identical (good), but the default level, `HIGHEST_UNLOCKED` and the "HSK 3 mock" text are typed in about 16 files. Unknown levels fall back to HSK 1 in some places and HSK 3 in others.
8. **H3 + S31: Counts.** Rounded word counts are now used as denominators (mastered %, unseen), and the handwriting counts are typed twice. Both should come from `levels.json` and `characters.json`.
9. **S10 + S11 + S12 + H4: Big copied blocks.** The orb is 518 lines in 7 identical copies, the Hanzi Writer setup has 3 copies, and the inline stroke data still loads through `/_blob/`. They are identical today, so extraction is mechanical, but it must happen before the app.
10. **D6 + D8 + D9: Repo and build hygiene.** Stroke data and the licence are still stored twice (the unused 2021 build is now removed), file handles leak, and there is no validation and no `scripts/tests/`.

## Which duplications are acceptable now, and which must become one module

The prototype has no shared imports, so a copy per screen is the only option today. A copy is **acceptable in the prototype** when it is byte-identical or behaviourally identical, and it is a **bug now** when the copies already disagree. Everything in this table must be one module or component in the real app (`docs/code-standards.md` §1).

| Duplicated thing | Copies | Prototype verdict | Real app |
|---|---|---|---|
| `LEVELS` block | 18 | Acceptable: identical to `hsk-alignment.md` §2 | `levels` (counts from `levels.json`) |
| Level lookup and fallback | 6 shapes | **Bug now:** HSK 1 versus HSK 3 fallback (C7) | `levels.byId` |
| Default and highest level, lock text | about 16 | Acceptable for the value. **Bug now** for the typed "HSK 3 mock" text (L9) | `useProfile()`, `levels.unlockHint` |
| SRS formula | 5 | Acceptable: all pass the worked examples | `srs.schedule` |
| SRS lookup tables | 2 | **Fix now:** they will not follow a rule change | `srs.schedule` |
| Due-date wording | 6 variants | **Fix now:** user-visible inconsistency | `srs.formatDue` |
| Writing rating, needed-help predicate | 2 + 2 | Acceptable: identical | `srs.writingRating` |
| Pinyin search | 3 | **Bug now** (C13) | `pinyin` |
| `fmtDuration` / `fmtTime` | 18 | Acceptable: same behaviour | `format.duration` |
| Thousands formatting | 4 implementations | Acceptable: same output today | `format.count` |
| `plural` | 9, 3 signatures | Acceptable | `format.plural` |
| `SLOW_RATE` | 10 | Acceptable for the constant. **Fix now** for typed "0.75×" and the 2200 ms clip | `audio.SLOW_RATE` |
| Mock blueprint and pass marks | 7 | **Fix now:** two shapes, typed totals | exam-format data + `levels.exam` |
| Countdown loop | 14 | Acceptable as a mock-up, but missing the specced behaviour | `useCountdown` + `SectionTimer` |
| Exam playback machine | 2 + 2 variants | Acceptable | `useExamPlayback` |
| Listening clip document | 3 | **Bug now:** field drift (H5) | clip loader |
| Score tone | 3 rules | **Bug now** (C14) | `theme.scoreTone` |
| Rating and status tones | 3 + 2 maps | Acceptable: identical | `theme.ratingTone` / `statusTone` |
| Routing button labels | 6 files, 2 wordings | **Fix now:** user-visible inconsistency | `RouteButton` |
| Neural orb | 7 | Acceptable: byte-identical | `NeuralOrb` |
| Hanzi Writer setup, inline strokes | 3 + 3 | Acceptable as a known shortcut | `useHanziWriter`, `strokes.load` |
| Display-name rule, `initialOf` | 2 | Acceptable: identical | `profile` |
| Toast | 5 | Acceptable (durations differ) | `useToast` |
| `MW_PINYIN` | 4, different contents | Acceptable | from `data/` (measure-word readings) |
| Handwriting counts | 2 | Acceptable: correct today | `levels.handwriteCount` from `characters.json` |
| UI copies (progress header, tabs, search field, empty state, mi-grid, audio button, transcript line, picker) | 3–12 each | Acceptable | `app/src/ui/` |
| Data build (D6, D8, D9) | | Not prototype work: fix in the repo | |

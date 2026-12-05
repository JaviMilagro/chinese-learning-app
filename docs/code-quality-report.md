# Code-quality report (prototypes and data build)

Audit of 26 screens in `design/*.dc.html` (the five `TestMe*` files were left out because they are being rewritten), `scripts/build_hsk.py`, and the data in `data/`. The rules these findings are checked against are in `docs/code-standards.md`.

Method: I read every screen's markup and `<script data-dc-script>`, and used scripts to look for handlers, state and CSS that are never used. I compared the hand-typed data with `data/hsk/2025/` and `data/strokes/`. I also ran `python3 scripts/build_hsk.py` once to check that it is idempotent. It rewrote `data/hsk/*.json` with byte-identical output, and `git status` stayed clean.

Severity levels:
- **High** means the bug or pattern would break the real app or its data if it were carried over.
- **Medium** means duplicated logic or a correctness smell that will cause drift.
- **Low** means cleanup.

Finding IDs: **D** = data and build, **R** = rules from `docs/`, **S** = shared logic, **H** = hardcoded data, **L** = leftovers, **C** = correctness smells, **N** = naming.

---

## 1. Data and the build script

### D1 · High · The same word appears in several level files, with a `level` that disagrees with the file

- **Where:** `scripts/build_hsk.py:116-125`, which writes one file per raw TSV without deduplicating, and `data/hsk/2025/*.json`.
- **Evidence:** 162 words appear in more than one level file, which adds 172 extra entries. Summed over all files there are 11,068 entries, but only 10,896 unique words. For example, `hsk4.json` contains `{"word": "好", "level": 1, "alsoInLevels": [2], …}`, and `hsk2.json` contains another copy of the same entry. Its source is `raw/2025/hsk2.tsv:3`: `好 … 1（2）（4）`.
- **Impact:** `docs/architecture.md:18` says the `words` table is "loaded from `data/hsk/2025/*.json`". That load would create duplicate rows. Every count derived from file lengths is also wrong. That includes the "Counts" table in `data/hsk/README.md:9-17` and the cumulative counts shown in the screens.
- **Fix:** Have the build emit one entry per `(word, pinyin)`. Use the entry's own main `level`, and merge the other levels into `alsoInLevels`. Keep homographs with different readings as separate entries: 好 hǎo (1) and hào (5), 还 hái and huán. Add a test that `(word, pinyin)` is unique across all levels.

### D2 · High · `parse_level` drops every parenthesised level after the first

- **Where:** `scripts/build_hsk.py:51`.
- **Evidence:** The pattern is `m = re.match(r"\s*([\d-]+)\s*(?:（([\d、,，-]+)）)?", cell)`. The raw cell `1（2）（4）` becomes `alsoInLevels: [2]`, so level 4 is lost.
- **Fix:** Collect every group with `re.findall(r"（([^）]+)）", cell)` and split each group on `、,，`. Add test cases for `2（6）`, `1（2）（4）` and `7-9`.

### D3 · High · One level has five spellings and two types

- **The data** uses the int `1`–`6` but the string `"7-9"` (`build_hsk.py:53`, `:104`).
- **The database** stores `hsk_level` as `7` (`docs/architecture.md:17`) and compares `level <= hsk_level` (`:29`). That comparison fails against a text `"7-9"`.
- **The screens** use several other spellings:
  - `'7-9'`: `Writing.dc.html:99`, `WritingChoose.dc.html:140`, `Vocabulary.dc.html:258`, `OnboardingLevel.dc.html:158`.
  - `'7–9'` with an en dash: `TalkToMe.dc.html:193,195,199`.
  - `'HSK 7–9'` as a key: `Listening.dc.html:111,165`.
  - `idx: 7`: `ProfileLevels.dc.html:116`.
- **Fix:** Use the integer `7` in all data and in the database. The label "HSK 7–9" should exist only in the `levels` config. The file name `hsk7-9.json` can stay, but the `level` field inside it must be `7`.

### D4 · Medium · The build crashes on Windows

- **Where:** `build_hsk.py:19`, `csv.field_size_limit(sys.maxsize)`.
- **Problem:** On Windows CPython, `sys.maxsize` is larger than a C `long`, so this call raises `OverflowError`. The RTX 3090 machine runs Windows.
- **Fix:** `csv.field_size_limit(2**31 - 1)`.

### D5 · Medium · Writing has no character list per level

- **Problem:** `data/hsk/` lists words only. `WritingChoose.dc.html:142-227` hand-curates characters, meanings and stroke counts (`s: 12`). I checked every `s` value against `data/strokes/`: all of them are correct today, but they are a second copy of that data.
- **Data available:** From the 2025 lists, the number of characters first introduced at each level is 248 / 123 / 284 / 441 / 431 / 413 / 1,148. The cumulative totals are 248, 371, 655, 1,096, 1,527, 1,940 and 3,088.
- **Fix:** Add a build step that emits `data/hsk/2025/characters.json`. Each entry has `char`, `level` (the first level whose words contain it) and `strokeCount` (`strokes.length` from `data/strokes/<char>.json`).
- **Open question for the owner:** A character's pinyin and meaning cannot be derived reliably from words, because some characters have several readings (多音字). Decide where they come from before building Choose.

### D6 · Medium · Stroke data and its licence are stored twice

- **Evidence:**
  - `data/strokes/strokes.tar.gz` (13 MB, 9,577 entries) holds the same content as the 9,574 extracted files. `tar -O strokes/遇.json | cmp - data/strokes/遇.json` reports them identical. Both are tracked in git.
  - `data/ARPHICPL.TXT` and `data/strokes/ARPHICPL.TXT` are identical.
  - `data/README.md` and `data/strokes/README.md` both describe the same folder.
- **Fix:** Keep one copy. My recommendation is the extracted files, served as static assets (see H4). Delete the tarball, the root licence copy and the root README, or merge the README into the other one.

### D7 · Low · Counts are maintained by hand next to the script that computes them

- **Where:** `data/hsk/README.md:9-17` copies the summary that `build_hsk.py:128` prints. The screens then copy rounded versions of those numbers again (see S1).
- **Fix:** Have the build write `data/hsk/2025/levels.json`, holding the unique words and characters per level and cumulatively. The README table, the frontend `levels` config and the backend all read that file.
- **Correct cumulative unique words** after deduplication: 300, 497, 988, 1,978, 3,557, 5,334, 10,896.

### D8 · Low · The 2021 build produces data nothing uses

- **Where:** `build_hsk.py:91-108` and `:113-123`. The 2021 output depends on running after the 2025 build because it reads 2025 meanings through `by_word` to fill gaps. That ordering is implicit in the tuple at `:113`.
- **Problem:** `docs/architecture.md` uses only 2025.
- **Fix:** Delete `build_2021` and `data/hsk/2021/`, keeping `raw/2021` if the comparison still matters. Alternatively, move it to a separate one-off script. This is the owner's call.

### D9 · Low · Robustness of `build_hsk.py`

- `open()` is called without `with` at `:60` and `:93`, so file handles leak.
- `parse_level` raises `AttributeError` with no file or row context when a cell does not match (`:51-52`).
- Nothing is validated, and the exit status is always 0. The 9 words in `2021/` with no meaning are only printed.
- **Fix:** Use `with open(...)`. Validate every entry against a schema (non-empty `meanings` for 2025, `level` in 1–7, unique `(word, pinyin)`). Exit non-zero with `file:row` on any failure.

### Structure verdict for `build_hsk.py`

The script is small, readable and idempotent: re-running it produced byte-identical output. Its problems are D1–D4 and the lack of tests. The tests it needs are listed in `docs/code-standards.md` §3. After D1–D3 are fixed, it should stay a pure function from `raw/` to `data/hsk/2025/`, and CI should check it with `python scripts/build_hsk.py && git diff --exit-code data/hsk`.

---

## 2. Rules from `docs/` implemented (or not) in the screens

### R1 · High · There is no SRS logic; intervals are hardcoded strings in 7 screens

`docs/srs.md` is the single rule. None of these screens computes it:

| File:line | What it hardcodes |
|---|---|
| `WritingRecall.dc.html:133` | `{ easy: 'in 4 days', good: 'in 2 days', hard: 'tomorrow', again: 'tomorrow' }[r]` |
| `VocabularyReview.dc.html:237-287` | `// Intervals directly from docs/srs.md worked examples` … `ints: ['1 day', '3 days', '5 days', '7 days']` |
| `VocabularySummary.dc.html:134-140` | `next: 'In 5 days'`, `next: 'In 31 days'` |
| `VocabularyLearn.dc.html:178,186` | `'… added to review · returns tomorrow'`, `'… checks back in 4 days'` |
| `WritingSummary.dc.html:116-148` | `next: 'In 2 days'`, `srsNote: '… comes back in 2 days'` |
| `WritingReview.dc.html:164-167` | `due: 'In 24 days'`, `due: 'In 31 days'` |
| `ListeningReview.dc.html:139` | `missSchedule: '… comes back tomorrow'` |

**Fix:** Write one `srs` module with `schedule(state, rating, now)`, `previewIntervals(state)`, `status(state, now)` and `formatDue(dueAt, now)`. Unit-test it against the 4×4 worked-example table. Every screen calls it.

### R2 · High · The Writing rating rule exists in two versions, and neither matches `docs/srs.md`

- `WritingRecall.dc.html:120` computes `var rating = (this.gaveUp || m >= 5) ? 'again' : m >= 3 ? 'hard' : m >= 1 ? 'good' : 'easy';`. It never uses "Trace needed help". By `docs/srs.md`, 1–2 Recall mistakes with help is Hard, and 0 mistakes with help is Good.
- `WritingSummary.dc.html:130-134` does apply that rule: 环 has 0 Recall mistakes and an auto-hint, and is rated Good. So the two screens of one flow disagree.
- `WritingTrace.dc.html` never records whether the learner needed help:
  - The `animate` handler at `:73` does not note whether the learner had already started drawing.
  - The `quiz()` callbacks at `:100-103` do not count hints or the 3+ mistakes threshold.

**Fix:** Add `writingRating({ recallMistakes, gaveUp, traceNeededHelp })` to `srs`, with a table test that covers every row of the rule. The Trace screen produces `traceNeededHelp`.

### R3 · High · ProfileLevels contradicts the product owner's decision 1, and the doc keeps the old rule

- **Code:** `ProfileLevels.dc.html:134` sets `var isLocked = l.idx > st.currentIdx;`. After the learner moves down from HSK 3 to HSK 2, HSK 3 shows "Locked · Pass the HSK 2 mock to unlock". There is no `highestUnlocked` state at all.
- **Decision:** `docs/account.md` decision 1 and `docs/architecture.md:35` (level rule 5) say returning to any level up to `highest_unlocked_level` is free.
- **Doc:** `docs/account.md:184` still says "until decided, `ProfileLevels.dc.html` enforces the strict rule". The decision was appended at the end of the file and the stale sentence was left in place. That is a patch on a patch.

**Fix:** Add `levels.canSwitchTo(target, { hskLevel, highestUnlocked })` with tests. Edit `account.md:184` in place instead of overriding it from below.

### R4 · Medium · Level pickers offer levels the learner may not practise

- **Where:** `Writing.dc.html:92-113`, `WritingChoose.dc.html:245-253`, `Vocabulary.dc.html:370-376`, `Listening.dc.html:112` (cycles through all 7), `TalkToMe.dc.html:195-205`.
- **Problem:** Each lets an HSK 3 learner pick HSK 7–9. Rule 1 in `docs/architecture.md:25` says a learner practises their own level and below.
- **Fix:** One `LevelPicker` that takes `levels.selectable(profile)`. Higher levels appear as locked, or as preview where rule 3 allows it.

### R5 · Medium · Item status is derived three different ways

- **WritingChoose** uses the statuses `new | learning | due | mistake | mastered`. The "due" filter also includes mistakes, and that predicate is written 4 times in one file: `:237`, `:256`, `:278` and `:303`, each as `it.st === 'due' || it.st === 'mistake'`.
- **Vocabulary** uses the display strings `'New' | 'Learning' | 'Due' | 'Mastered'` as keys (`:272-356`, `:388-393`) and has no "mistake" status.
- **`docs/srs.md`** defines both terms: mastered is `intervalDays ≥ 21`, and the mistakes list is "last rated Again or Hard".

**Fix:** `srs.status(item, now)` returns one enum. Screens map it to a label and a colour (see C10).

### R6 · Medium · Two different slow playback speeds

- **0.75×** in `ListeningPlayer.dc.html:174` (`1333` ms), `:200` and `:248-249`, in `ListeningQuiz.dc.html:171` (`'0:37'`) and `:179`, and in `VocabularyLearn.dc.html:205`.
- **0.80×** in `TalkToMeLive.dc.html:176,180` and `TalkToMeFeedback.dc.html:176-177`.
- Each section follows its own spec (`docs/listening.md:242`, `docs/talk-to-me.md:26-27`), so the inconsistency is in the specs, not only the code.

**Fix:** The owner picks one rate. It lives in `audio.SLOW_RATE` and nowhere else.

### R7 · Low · Mock pass marks are hardcoded in copy

- **Where:** `Profile.dc.html:84` ("60% · 12 / 20") and `ProfileLevels.dc.html:183` ("(60%)").
- **Fix:** Store `mockPass` per level in the `levels` config, taken from the table in `docs/account.md:152-160`.

---

## 3. Duplicated logic that must become one shared module

Every row below is one concept with several copies. The target module names are defined in `docs/code-standards.md` §1.

| ID | Concept | Copies (file:line) | Target |
|---|---|---|---|
| S1 | Level list, labels, cumulative counts | `Writing.dc.html:92-100`; `WritingChoose.dc.html:133-141`; `Vocabulary.dc.html:258-268`; `Listening.dc.html:111`; `TalkToMe.dc.html:186-195`; `OnboardingLevel.dc.html:102-166`; `ProfileLevels.dc.html:109-117`; `Profile.dc.html:61-62,83` (literal text). That is 8 copies in 4 shapes: `{id,name,words}`, parallel maps, labels only, and `{idx,label}`. | `levels` (+ generated `levels.json`) |
| S2 | Level picker UI | dropdown: `Writing.dc.html:29-41`, `WritingChoose.dc.html:30-42`, `Vocabulary.dc.html:34-46`; cycle button: `Listening.dc.html:32`; grid popover: `TalkToMe.dc.html:35-52`; radio grid: `OnboardingLevel.dc.html:59-60`; list: `ProfileLevels.dc.html:38-60`. That is 5 different interactions for one choice. | `LevelPicker` |
| S3 | Default level `'3'` and fallbacks | `Writing.dc.html:101,106`; `WritingChoose.dc.html:228,235,243,244`; `Vocabulary.dc.html:244`; `Listening.dc.html:110,171`; `TalkToMe.dc.html:116`; `OnboardingLevel.dc.html:167,171`; `ProfileLevels.dc.html:118,129` | profile from `useProfile()` |
| S4 | SRS intervals and formatting | see R1 (7 files) | `srs` |
| S5 | Search and pinyin normalisation | `WritingChoose.dc.html:242,282`; `Vocabulary.dc.html:395-400`; `ProfilePreview.dc.html:122-125`. Each catalogue also carries a hand-typed toneless `pa` field, with hacks for ü: `pa: 'lvyou luyou'` (`Vocabulary.dc.html:285`), `'xiaolv xiaolu'` (`:323`), `'zilv zilu'` (`:344`). | `pinyin.searchKey()` / `pinyin.matches()` |
| S6 | Audio "playing" state | 5 patterns, see C4 | `audio` + `useAudio()` |
| S7 | Slow rate and its derived values | see R6 | `audio.SLOW_RATE`, `format.duration()` |
| S8 | Progress header ("TRACE · 1 / 5" + bar) | `WritingTrace.dc.html:25-28`; `WritingRecall.dc.html:25-28`; `WritingSummary.dc.html:26-29`; `VocabularyLearn.dc.html:31-34`; `VocabularyReview.dc.html:31-34`; `ListeningQuiz.dc.html:26-27` | `ProgressHeader` |
| S9 | Toast or banner, 6 state names | `lastAction` (`VocabularyLearn.dc.html:168,172`); `toast` (`VocabularyReview.dc.html:186,194`); `replayText` (`TalkToMeLive.dc.html:154,185`); `playNotice` (`TalkToMeFeedback.dc.html:167,178`); `settingsOpened` (`TalkToMeMicDenied.dc.html:99-101`); `switched` (`ProfileLevels.dc.html:118`). None of them auto-dismisses. | `useToast()` + `Toast` |
| S10 | Neural orb canvas, about 60 lines each | `Main.dc.html:88-150`; `TalkToMe.dc.html:121-183`; `TalkToMeLive.dc.html:189-271`; `TalkToMeMicDenied.dc.html:107-153`; `TalkToMeOffline.dc.html:95-158`. That is about 300 lines with only parameters changed (size, node count, palette, mode). | `NeuralOrb {size, mode}` |
| S11 | Hanzi Writer setup (boot polling, loader, unmount) | `WritingTrace.dc.html:81-96`; `WritingRecall.dc.html:88-102` | `useHanziWriter(char, opts)` |
| S12 | Embedded stroke JSON for 遇 | `WritingTrace.dc.html:69`; `WritingRecall.dc.html:65` (identical) | `strokes.load(char)` |
| S13 | Audio-button styles (bg, stroke, shadow, aria on `playing`) | `WritingTrace.dc.html:113-117`; `WritingRecall.dc.html:135-139`; `VocabularyLearn.dc.html:202-206`; `VocabularyReview.dc.html:318-321` | `AudioButton` |
| S14 | Rating colours | `WritingSummary.dc.html:157-162`; `WritingReview.dc.html:160-167` (inline per item); `VocabularySummary.dc.html:136-140`; `VocabularyReview.dc.html:137-151` (markup) | `theme.ratingTone` + `RatingPill` |
| S15 | Status colours | `WritingChoose.dc.html:276`; `Vocabulary.dc.html:388-393` | `theme.statusTone` + `StatusTag` |
| S16 | Display-name rule (trim, non-empty, initial, `maxlength="40"`) | `Onboarding.dc.html:55,112-114`; `Profile.dc.html:47,223-224,238` | `profile.validateDisplayName()`, `initialOf()` |
| S17 | Privacy text (transcript retention) | `SignIn.dc.html:131`; `Profile.dc.html:154`. Commit `7f3ed9e` had to edit both files for one fact ("7 days"). | `PrivacyNote` + `config.transcriptRetentionDays` |
| S18 | Mi-grid (米字格) box | `Writing.dc.html:52-53`; `WritingTrace.dc.html:54`; `WritingRecall.dc.html:44`; `WritingReview.dc.html:45-46,76-77,126-127`; `WritingSummary.dc.html:34-35,68-69` | `MiZiGrid {size}` |
| S19 | Section background glyph (grid + 写) | `Writing.dc.html:18-19`; `WritingTrace.dc.html:19-20`; `WritingRecall.dc.html:19-20`; `WritingChoose.dc.html:19-20`; `WritingReview.dc.html:19-20`; `WritingSummary.dc.html:19-20` | `SectionBackground {section}` |
| S20 | Segmented tabs (bg, colour and shadow on `on`) | `Writing.dc.html:44-47`; `WritingChoose.dc.html:45-48`; `WritingReview.dc.html:33-36,179-180`; `WritingSummary.dc.html:59-62,182-183`; `Vocabulary.dc.html:49-56,450-454`; `VocabularySummary.dc.html:97-98,146-147`; `Listening.dc.html:39-40,123-133`; `ListeningPlayer.dc.html:84-85,235-244`; `TalkToMe.dc.html:93-94,236-246`; `TalkToMeMicDenied.dc.html:52-53,165-168` | `SegmentedTabs` |
| S21 | Search field + clear button | `WritingChoose.dc.html:50-58`; `Vocabulary.dc.html:183-191`; `ProfilePreview.dc.html:43-45` | `SearchField` |
| S22 | Empty state | `WritingChoose.dc.html:102-111`; `Vocabulary.dc.html:224-233`; `ProfilePreview.dc.html:81-85` | `EmptyState` |
| S23 | Number and plural formatting | `Vocabulary.dc.html:253-255` (`fmtNum`); hand-written `x === 1 ? ' word' : ' words'` in `Vocabulary.dc.html:471,476`, `WritingChoose.dc.html:321`, `WritingTrace.dc.html:103`, `WritingRecall.dc.html:126`, `Listening.dc.html:207`, `TalkToMeFeedback.dc.html:206-208` | `format.count()`, `format.plural()` |
| S24 | Transcript line (speaker badge, zh, py, en) | `ListeningPlayer.dc.html:103-112`; `ListeningReview.dc.html:59-89`; `TalkToMeLive.dc.html:53-94` | `TranscriptLine` |

---

## 4. Hardcoded data that must come from `data/` or the backend

### H1 · High · Ten word catalogues are typed into screens, in three shapes

| Field names | Screens |
|---|---|
| `h/p/m` | `WritingChoose.dc.html:142-227`, `Vocabulary.dc.html:270-363`, `WritingReview.dc.html:159-168`, `WritingSummary.dc.html:114-150`, `ProfilePreview.dc.html:106-116`, `OnboardingLevel.dc.html:106-164` |
| `hanzi/pinyin/meaning` | `VocabularyLearn.dc.html:126-167`, `VocabularyReview.dc.html:238-289` |
| `zh/py/en` | `TalkToMeFeedback.dc.html:182-187` |

The same word also differs between screens. 地图 has `m: 'map · mw: 张 (zhāng)'` (`Vocabulary.dc.html:296`, `VocabularySummary.dc.html:137`) in some places, and `meaning: 'map', mw: '张 (zhāng)'` (`VocabularyReview.dc.html:241`) in another. The measure word is baked into the meaning string, even though the data already has `measureWords`.

**Fix:** Every word comes from the `words` loader using the data's field names: `word`, `pinyin`, `meanings`, `measureWords`, `level`.

**Open question for the owner:** `data/hsk/README.md` says CC-CEDICT meanings are too long for learners, so a curated `shortMeaning` needs a source.

### H2 · Medium · Vocabulary topics have no data source

- **Where:** `Vocabulary.dc.html:379` filters by `['All', 'Daily life', 'Travel', 'Work & study', 'Nature']`.
- **Problem:** The entry format (`data/hsk/README.md:21-33`) has no topic field.
- **Fix:** Either add a topic dataset with a stated source, or drop the filter. Do not invent topics in code.

### H3 · Medium · Cumulative counts are rounded by hand, and Writing shows word counts for a characters section

- **Where:** The values `'300'`, `'500'`, `'1,000'`, `'2,000'`, `'3,600'`, `'5,400'`, `'11,000'` appear in all S1 copies.
- **Problem:** `Writing.dc.html:37` and `WritingChoose.dc.html:38` label them "words" in the level menu of a section that practises characters.
- **Fix:** Take both counts from the generated `levels.json` (D7), and show character counts in Writing.

### H4 · Medium · Stroke data and Hanzi Writer are prototype shortcuts

- **Evidence:**
  - Hanzi Writer is loaded from `<script src="/_blob/33ea1bd…">` (`WritingTrace.dc.html:7`, `WritingRecall.dc.html:7`). The agent brief forbids `/_blob/` URLs.
  - The 遇 stroke data is pasted inline (S12).
  - The stroke count 12 is hardcoded: `"STROKE ORDER · 12 STROKES"` (`WritingTrace.dc.html:42`), `'Stroke … of 12'` (`WritingTrace.dc.html:102`, `WritingRecall.dc.html:116`) and `n = st.strokes.length || 12` (`WritingTrace.dc.html:106`).
  - The loader ignores its character argument: `charDataLoader: function (c, onLoad) { Promise.resolve(self.charData).then(onLoad); }`.
- **How the real app should do it:**
  - Install `hanzi-writer` from npm at a pinned version.
  - At build time, copy the one kept copy of `data/strokes/` into `public/strokes/` (D6).
  - `strokes.load(char)` fetches `/strokes/${encodeURIComponent(char)}.json`, caches it in a `Map`, and is passed as `charDataLoader`.
  - The service worker caches `/strokes/*` cache-first so practised characters work offline.
  - The stroke count is always `data.strokes.length`.

### H5 · Medium · The Listening clip is stored three times

- **Evidence:**
  - The dialogue is in `ListeningPlayer.dc.html:209-214`.
  - It is quoted again in `ListeningQuiz.dc.html:96-127`.
  - It appears a third time in `ListeningReview.dc.html:115-159`. There the missed line is stored twice in one object: `zh` and `zhBefore + zhMiss + zhAfter` (`:130-133`).
- **Fix:** Use one clip document: `lines[{speaker, zh, py, en, startSec}]` and `questions[{…, evidenceLine, evidenceRange:[start,end]}]`. The quote, the highlight and the "missed" tag are computed from it.

### H6 · Low · Saved words disagree between screens

- **Where:** `TalkToMeFeedback.dc.html:165` pre-selects 碗, 菜单 and 饮料. `Vocabulary.dc.html:359-364` shows 辣, 菜单, 碗 and 干净.
- **Note:** This is fine for a prototype. In the app, both screens read `review_items` with `source = saved_from_*`.

---

## 5. Dead code, leftovers and prototype-only controls

### L1 · Low · Dead CSS
`Main.dc.html:18` has `.talk:hover .ring{opacity:1}`, but no element has the class `ring`. Delete the rule.

### L2 · Low · Leftovers from the earlier cream palette

- `Writing.dc.html:13` sets `body{…background:#FBF8F1}`, while the root uses the purple gradient.
- These cream borders remain: `#E8E2D4` (`Writing.dc.html:22`, `WritingChoose.dc.html:23`, `WritingReview.dc.html:23`), `#ECE6D8` (`Writing.dc.html:73`) and `#E0D9C8` (`Writing.dc.html:118`).
- **Fix:** Use theme tokens.

### L3 · Medium · Designer-only preview controls are rendered as real UI

| File:line | Control |
|---|---|
| `WritingReview.dc.html:68,113` | "Preview empty / first-use state" |
| `TalkToMeLive.dc.html:39,42,299` | `cycleVoiceState`, aria "Tap to switch voice state preview" |
| `TalkToMeOffline.dc.html:46` | `toggleRetryState`, aria "Toggle reconnecting status preview" |
| `TalkToMeLive.dc.html:176` | `'… (UI preview)'` in status strings |
| `TalkToMeFeedback.dc.html:174-177` | `'… — UI preview'` in status strings |

**Fix:** In the app, these states come from real events. Design states become test fixtures, not buttons.

### L4 · Medium · Hardcoded counts contradict the data in the same file

- **WritingReview:** "Scheduled (4)" (`WritingReview.dc.html:35`) is typed, but the Due label is computed (`:178`). "Practise 2 mistakes" (`:67`) is also typed.
- **WritingSummary:** "2 / 5", "2", "3", "(5)", "(2)" and "Practise 2 tricky characters" (`WritingSummary.dc.html:45,49,53,60,61,101`) are typed, while `this.items` exists in the same file.
- **Vocabulary:** "0 / 5" (`Vocabulary.dc.html:88`), "Learn 5 new words" (`:98`) and "incl. 辣 (là) HSK 4" (`:110`) are typed.
- **Profile:** the whole level card is literal text (`Profile.dc.html:61-85`).
- **Writing progress:** the same position, "1 / 5", is drawn at 10% in `WritingTrace.dc.html:27` and at 20% in `WritingRecall.dc.html:27`.

### L5 · Low · Constant data is rebuilt on every render

- **Where:**
  - inside `renderVals()`: `Vocabulary.dc.html:258-363` (about 100 lines), `Listening.dc.html:117-170`, `ListeningPlayer.dc.html:209-246`, `ListeningReview.dc.html:115-159`, `TalkToMe.dc.html:186-234`, `TalkToMeFeedback.dc.html:182-187`, `TalkToMeLive.dc.html:274-279`, `WritingSummary.dc.html:157-162`, `VocabularySummary.dc.html:135-141`
  - `VocabularyReview.dc.html:236-290`: `getWords()` rebuilds the array on every call from `rate()` and `renderVals()`
- **Fix:** Use module constants, or loaders that return data.

### L6 · Low · A constant is kept in state
`WritingTrace.dc.html:70` stores `strokes: this.charData.strokes` in state, and it never changes.

### L7 · Low · `type="button"` is used inconsistently
It is missing on every button in `Listening*` and `TalkToMe*`, and on 5 of the 12 buttons in `Vocabulary.dc.html` (`:34,40,50,51,55`). The other sections set it. A lint rule (`react/button-has-type`) enforces it.

---

## 6. Correctness smells

### C1 · Medium · Hanzi Writer boot polling is never cancelled

- **Where:** `WritingTrace.dc.html:83-91` and `WritingRecall.dc.html:90-97` both run `else if (tries++ < 50) setTimeout(boot, 100);` and keep no handle.
- **Problem:** `componentWillUnmount` (`:93-96` and `:99-102`) cannot stop the polling. After unmount it can create a writer on a detached node and call `setState`.
- **Fix:** Import the library instead of polling for it, and put setup and cleanup in `useHanziWriter`.

### C2 · Medium · Canvas state is mirrored in instance fields

- **Where:** `TalkToMeLive.dc.html:152,161,164,170` (`this.orbMode = next; this.setState({ mode: next })`) and `TalkToMeOffline.dc.html:84,89` (`this.retrying = next;`).
- **Problem:** Each value has two sources of truth.
- **Fix:** `NeuralOrb` receives `mode` as a prop, and an effect syncs it into a ref that the animation loop reads.

### C3 · Medium · One rule is written twice in one component

- **Where:** `TalkToMe.dc.html:187-193` stores `recHelp` per level, and `:204` re-derives it: `var rec = (n === '1' || n === '2') ? 'guided' : (n === '3' || n === '4') ? 'stuck' : 'none';`.
- **Fix:** Read `levels.byId(n).recommendedHelp`.

### C4 · Medium · Audio "playing" state uses five different patterns

| Pattern | Where |
|---|---|
| Fake 1200 ms timer | `WritingTrace.dc.html:75-79`, `WritingRecall.dc.html:82-86` |
| Toggle that stays on forever | `VocabularyLearn.dc.html:169-171`, `VocabularyReview.dc.html:191-193`, `Vocabulary.dc.html:410,443`, `ListeningQuiz.dc.html:132`, `ListeningReview.dc.html:189` |
| `setInterval` clock | `ListeningPlayer.dc.html:171-186` |
| Status string | `TalkToMeLive.dc.html:173-185`, `TalkToMeFeedback.dc.html:174-177` |

**Fix:** One `audio` module with a single active `HTMLAudioElement`. `playing` comes from the `play`, `pause` and `ended` events, there is one clip at a time, and playback stops on unmount. Expose it through `useAudio()`.

### C5 · Low · Derived state is stored twice

- **VocabularyReview:** `done`, `finished` and `pos/queue` overlap (`VocabularyReview.dc.html:178-188`). `done` is just `pos >= queue.length`.
- **ListeningReview:** `zh` is stored next to its own three pieces (H5).
- **Paired booleans:** `hasResults`/`isEmpty` (`WritingChoose.dc.html:313`), `hasSelection`/`noSelection` (`:314`), `isPlaying`/`isPaused` (`ListeningPlayer.dc.html:259-260`), `canDelete`/`cannotDelete` (`Profile.dc.html:246-247`) and `hasMissed`/`noMissed` (`Listening.dc.html:210-211`).
- **Note:** The paired booleans exist because `<sc-if>` has no else, which is fine in Design Canvas. In React, use one boolean and a conditional.

### C6 · Low · Durations of a minute or more print wrong

- **Where:** `ListeningPlayer.dc.html:247` uses `var fmtSec = function (n) { return '0:' + (n < 10 ? '0' : '') + n; };`, and `:205` does the same inline.
- **Problem:** Clips at HSK 4 and above last 0:42–1:55 (`Listening.dc.html:151-168`), so 75 seconds prints as "0:75".
- **Fix:** `format.duration()` with tests.

### C7 · Low · Index arithmetic is tied to array order

- **Where:** `ProfileLevels.dc.html:149` (`self.levelDefs[l.idx - 2]`), the fallback `|| this.levelDefs[2]` (`Writing.dc.html:106`, `WritingChoose.dc.html:243`, `OnboardingLevel.dc.html:171`, `ProfileLevels.dc.html:129`) and `% this.levels.length` (`Listening.dc.html:112`).
- **Fix:** Use `levels.byId()` and `levels.prev(id)`.

### C8 · Low · WritingChoose crashes on an empty level
`WritingChoose.dc.html:304` does `var sample = items[0];` and then reads `sample.h` at `:317` with no guard. `Vocabulary.dc.html:475` does guard the same case.

### C9 · Low · Content depends on line count in the Listening player
`'Line ' + (activeIdx + 1) + ' / 4'` (`ListeningPlayer.dc.html:254`), `% 4` (`:160`) and 7 bars per segment (`:194`) all assume a four-line clip. Derive them from the clip data.

### C10 · Low · The same rating has different colours in different sections

- **Easy** is green in Writing (`WritingSummary.dc.html:158`) and blue in Vocabulary (`VocabularySummary.dc.html:140`, `VocabularyReview.dc.html:149`).
- **Good** is purple in Writing (`:159`) and green in Vocabulary (`VocabularySummary.dc.html:138`).
- **"Due"** is an amber dot in `WritingChoose.dc.html:276` and a red tag in `Vocabulary.dc.html:389`.
- **Fix:** Define one tone per rating and status in `theme`.

### C11 · Low · `initialOf` uses `charAt(0)`
`Onboarding.dc.html:114` and `Profile.dc.html:238` use `charAt(0)`, which splits surrogate pairs. `docs/account.md` says the avatar shows "the first grapheme". Use `Intl.Segmenter` in `initialOf()`.

### C12 · Low · Ad-hoc email validation
`SignIn.dc.html:163` checks `trimmed.indexOf('@') < 1 || …`. In the app, rely on `type="email"` and Supabase's error, and do not keep a third copy of the rule.

---

## 7. Naming: the same concept under different names

- **Level:**
  - ids: `'3'`, `3`, `'HSK 3'`, `levelIdx: 2`, `currentIdx: 3`
  - 7–9 spellings: see D3
  - field for the level tag: `hskTag`, `hsk`, `hskLabel`, `level`
- **Word fields:** `h/p/m`, `hanzi/pinyin/meaning`, `zh/py/en`, and in the data `word/pinyin/meanings`. Use the data's names everywhere.
- **Item status:** `st` with `'mistake'` versus `status` with `'Due'`; see R5.
- **Slow speed:** `slow` (a boolean in Listening), `'slow'` (a mode string in Vocabulary), `replaySlow` (Talk To Me).
- **Notices:** see S9.

---

## Top 10

1. **D1:** The same word sits in several level files with conflicting `level`. Counts and the planned `words` table would be wrong.
2. **D3:** Level 7–9 has five spellings and two types, and the planned RLS comparison breaks on `"7-9"`.
3. **R1:** There is no `srs` module. Intervals are hardcoded strings in 7 screens.
4. **R2:** The Writing rating is implemented twice, differently, and neither copy follows `docs/srs.md`. Trace never records "needed help".
5. **R3:** ProfileLevels locks levels the learner already unlocked, against PO decision 1, and `account.md:184` still states the old rule.
6. **S1 + S2 + R4:** The level config has 8 copies, there are 5 different picker UIs, and the pickers ignore "your level and below".
7. **S10:** The neural orb is copy-pasted into 5 files, about 300 lines.
8. **H1 + H5:** Ten word catalogues use three field schemas, and the Listening clip is stored three times. All of it should come from `data/` or a single clip document.
9. **C4 + R6:** Audio "playing" state uses 5 patterns, and there are two different slow rates (0.75× and 0.80×).
10. **D2 + D4 + D9:** `build_hsk.py` drops levels, crashes on Windows, has no validation and has no tests.

## Prototype-only issue vs must not reach the real app

| Finding | Acceptable in the prototype | Must not reach the real app |
|---|---|---|
| D1, D2, D3: duplicate entries, dropped levels, `"7-9"` type | No (it is data, not prototype) | Yes, fix in the build before seeding `words` |
| D4, D9: build crash on Windows, no validation | No | Yes |
| D5: no character list | Yes (hand list) | Yes, generate it |
| D6: stroke data twice | No (repo hygiene) | Yes, keep one copy |
| R1, R2: hardcoded or incomplete SRS, Writing rating | Yes, as sample numbers | Yes, one tested `srs` module |
| R3: strict move-up rule | No (contradicts a decision already taken) | Yes |
| R4: pickers offer every level | Yes, to show all states | Yes, `selectable(profile)` |
| R5, R6, R7: status, slow rate, pass mark | Yes | Yes, one enum and one constant each |
| S1–S24: duplicated logic and UI | Yes (each screen is a standalone file) | Yes, one module or component each |
| H1, H3, H5, H6: hardcoded words, counts, clips | Yes (the brief asks for inline sample data) | Yes, loaders only |
| H2: invented topics | Yes | Yes, needs a source or must go |
| H4: inline strokes, `/_blob/` Hanzi Writer | Yes, as a known shortcut | Yes, npm `hanzi-writer` + `strokes.load()` |
| L1, L2, L5, L6, L7: dead CSS, palette leftovers, constants in render or state | Fix during the next edit of those files | Yes (lint rules) |
| L3: preview toggles | Yes (they show states on the canvas) | Yes |
| L4: hardcoded counts | Yes | Yes |
| C1, C2: uncancelled polling, mirrored state | Yes | Yes |
| C3, C5, C7–C12 | Yes | Yes |
| C4: fake audio timers | Yes (no audio exists yet) | Yes, real player events |
| C6: duration formatting | No (the prototype already shows clips over a minute) | Yes |

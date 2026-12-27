# Writing (`写作 · xiězuò`) — Section Specification

## 1. Purpose

The **Writing** section builds active Chinese writing ability directly around the **HSK 3.0 (2025 syllabus)** handwriting list (`书写字 · shūxiězì`) and the writing parts of the HSK exam (`docs/hsk-exam-format.md`). Learners master PRC-standard stroke order and direction through guided tracing, reproduce characters from memory in exam-shaped prompts, distinguish look-alike characters (`形近字 · xíngjìnzì`) and shared components, and practise sentence writing from HSK 3 upward. Every character scheduled for review follows the app's single spaced-repetition rule (`docs/srs.md`).

---

## 2. Learning Method & Rationale

Handwriting Chinese fails when learners either copy passively or only recognise characters visually ("character amnesia" / `提笔忘字 · tíbǐ wàngzì`). Writing combines four complementary stages:

1. **Scaffolded motor encoding (`WritingTrace.dc.html`)**:
   - Shows the English meaning, tone-marked pinyin with a level-appropriate example word from `characters.json` (e.g. `xuǎn · as in xuǎnzé`, without redundant tone-number text since the tone mark is on the pinyin and spoken by audio), normal (`1×`) and slow (`0.75×`) audio controls, a dynamic step-by-step **stroke-order strip**, and a pink outline inside a green *mǐzìgé* (`米字格`) grid.
   - Every stroke is validated live for order and direction by **Hanzi Writer** against `data/strokes/<char>.json`.
   - After 2 wrong attempts on a stroke, Hanzi Writer flashes a stroke hint (`showHintAfterMisses: 2`) while recording `traceAutoHints` for the SRS rating rule.
2. **Exam-shaped active retrieval (`WritingRecall.dc.html`)**:
   - Immediately after tracing, the outline and stroke-order strip disappear (`showOutline: false`, `showHintAfterMisses: false`).
   - At HSK 2–3, the Recall prompt mirrors **HSK Writing Part 1** (`根据拼音写汉字 · gēnjù pīnyīn xiě Hànzì`): a short Chinese sentence with a gap and tone-marked pinyin printed above the gap (with pinyin above all printed Chinese at HSK 2, and **only above the gap** at HSK 3 per `docs/hsk-exam-format.md` §12.3). An optional **"Meaning hint"** toggle lets a stuck learner check the English meaning without revealing the character.
   - Mistakes add up across **"Start over"** taps so restarting cannot game the scheduler; restarting also hides the character in the sentence slot and next-review banner until rewritten. Tapping **"I don't remember"** reveals the character and schedules it for tomorrow.
3. **Structural discrimination (`WritingChoose.dc.html`, W4)**:
   - Mirrors *New HSK Course* and *HSK Standard Course* workbooks for HSK 1–4 by letting learners pick custom sets by **shared radical/component** (water `氵`, silk `纟`, ice `冫`, roof `宀`, mouth `口` — directly training HSK 2 Writing 1) and by **look-alike pairs (`形近字 · xíngjìnzì`)** (e.g. `心 xīn / 必 bì`, `力 lì / 办 bàn`, `日 rì / 目 mù`, `收 shōu / 受 shòu`, `人 rén / 八 bā`, `几 jǐ / 儿 ér`).
4. **Exam-shaped sentence & composition writing (`WritingSentence.dc.html`)**:
   - From HSK 3 upward, trains the exam's productive writing tasks (starting with **HSK 3 · Writing 2**: photo + given word → write one sentence, with no pinyin on the prompt).
   - AI feedback checks target-word usage, scene fit, and grammar: verified `grammar.json` IDs are stored in the API payload and screen data (`grammarIds[]`), while learner-facing UI displays only plain Chinese patterns with tone-marked pinyin (no raw `G*-*` IDs). Feedback is labelled **`Estimated AI feedback`** once, on the feedback card itself.

---

## 3. HSK Exam & Workbook Mapping per Level

Per the 2025 syllabus (`docs/hsk-curriculum.md`) and exam blueprint (`docs/hsk-exam-format.md` §1–7, §12.2):

| Level | Handwriting pool (`handwriteLevel`) | Official exam writing parts | How Writing prepares for it | Exam conventions applied |
|---|---|---|---|---|
| **HSK 1** | **Starter 100** (shared with HSK 2; `handwriteLevel: 2`) | **None** — HSK 1 has Listening & Reading only (`VERIFIED`) | **Trace-first starter**: introduces the 95 shared handwriting characters that appear in HSK 1 words first (each traced and then written from memory, as at the other levels; "I don't remember" is the way past Recall), plus `形近字 · xíngjìnzì` (`人 rén / 八 bā`, `几 jǐ / 儿 ér`, `口 kǒu / 日 rì`) and stroke/radical grouping from HSK 1 workbooks. | Pinyin printed above all Chinese; no sentence-writing exam card. |
| **HSK 2** | **100** cumulative (`handwriteLevel ≤ 2`) | **W1** (5 items): pick missing component of a character (A–F)<br>**W2** (5 items): sentence gap with pinyin → write character (`VERIFIED`) | **W1** → Component & radical grouping + `形近字` drills in `WritingChoose`.<br>**W2** → `WritingTrace` + `WritingRecall` with gapped HSK 1–2 sentences. | Pinyin printed above all printed Chinese in W1 and W2 prompts (`VERIFIED`). |
| **HSK 3** | **250** cumulative (**150 new**, `handwriteLevel ≤ 3`) | **W1** (5 items): sentence gap with pinyin above gap → write character<br>**W2** (5 items): photo + given word → write 1 sentence (`VERIFIED`) | **W1** → `WritingTrace` + `WritingRecall` (sentence gap).<br>**W2** → `WritingSentence` (`Sentence` chip, AI-checked estimate).<br>Workbook support: `形近字` & radical drills in `WritingChoose` (via the Filter sheet). | No pinyin anywhere on exam-shaped prompts **except above the W1 gap** (`VERIFIED`). No pinyin on W2 photo/word prompts. |
| **HSK 4** | **400** cumulative (**150 new**, `handwriteLevel ≤ 4`) | **W1** (5 items): photo + given word → write 1 sentence<br>**W2** (1 item): prompt → short text ≥ 80 chars (`VERIFIED`) | Handwriting maintenance via `WritingTrace`/`WritingRecall` + `形近字` for HSK 4 handwriting list; `WritingSentence` extends to photo sentences (W1) and ≥ 80-char short-paragraph prompts with live character counter (W2, AI estimate). | No pinyin on prompts (`VERIFIED`). |
| **HSK 5** | **550** cumulative (**150 new**, `handwriteLevel ≤ 5`) | **W1** (1 item): 4-picture story ≥ 100 chars<br>**W2** (1 item): topic/opinion essay ≥ 200 chars (`VERIFIED`) | Handwriting list practice (150 new chars) in Trace/Recall; extended Writing prompt flow adds 4-picture story (≥ 100 chars) and essay (≥ 200 chars) with live counter and AI estimate. | No pinyin on prompts (`VERIFIED`). Note: official HSK 5 pass mark is not stated on CTI's page (`UNVERIFIED` secondary benchmark: 180/300). |
| **HSK 6** | **700** cumulative (**150 new**, `handwriteLevel ≤ 6`) | **W1** (1 item): practical text ≥ 150 chars<br>**W2** (1 item): argumentative essay ≥ 300 chars (`VERIFIED`) | Handwriting list practice (150 new chars) in Trace/Recall; extended Writing prompt flow adds practical document (≥ 150 chars) and argumentative essay (≥ 300 chars) with live counter and AI estimate. | No pinyin on prompts (`VERIFIED`). Official HSK 6 pass mark is not stated (`UNVERIFIED` secondary: 180/300). |
| **HSK 7–9** | **1,200** cumulative (**500 new**, `handwriteLevel ≤ 7`) | **W1** (1 item): chart/graph analysis ≥ 200 chars<br>**W2** (1 item): argumentative essay ≥ 600 chars (`VERIFIED`) | Handwriting list practice (500 advanced chars) in Trace/Recall; extended Writing prompt flow adds chart/graph description (≥ 200 chars) and essay (≥ 600 chars), AI estimate. | No pinyin on prompts (`VERIFIED`); band-based IRT scoring (no fixed pass mark). |

> **UNVERIFIED exam detail (`docs/hsk-exam-format.md` §8.3, §11):** On the internet-based HSK exam (机网考), writing is generally typed with a pinyin IME, and CTI has not documented how HSK 2 W1 (pick a component) or HSK 2 W2 / HSK 3 W1 (write a character from pinyin) are entered on screen. The Writing section therefore trains real handwriting on the stroke canvas for character mastery (essential for paper tests and character retention) and typed Chinese input for sentences and compositions.

---

## 4. Screens & Navigation Flow

The section consists of **7 screens**:

| Screen | File | Role |
|---|---|---|
| **Entry (Launcher)** | `design/Writing.dc.html` | Clean 3-card launcher with header level picker (`HSK 1–3` selectable, `HSK 4–7` locked using `lockHint` at `highest_unlocked_level = 3`; this is the prototype: in `app/` a locked row reads `Locked`, with `lockHint` in the notice after a tap, and HSK 4 and above are one `Coming later` line): **Quick handwriting** (5 / 10 / 20 chars, with level-specific preview character `学` / `比` / `选`), a secondary **"Choose characters, radicals & look-alikes"** link, **Sentences** (clickable at HSK 1–3, noting optional practice at HSK 1–2 since official sentence writing starts at HSK 3), and **Review mistakes** (with a badge counting the level's mistakes, and what was saved from a test at any level until it is rated `Good` or `Easy`). Writes `writing.level` on level pick and hands over `writing.level` / `writing.char` on outgoing links |
| **Choose Characters** | `design/WritingChoose.dc.html` | Header Back button and level picker, Search input (hanzi, tone-marked or toneless pinyin including `ü`/`v`/`u`, or English), one **Filter** disclosure button opening a bottom sheet (Browse mode: **All chars / Components / Look-alikes**, Review status: `All / Due / Mistakes / New`, and the status dot legend; the prototype's "Include recognition-only" switch, W3, is not in version 1), plus one **Pick due** action. Tiles omit stroke counts and state each character's review status in `aria-label`, with a filled dot for a mistake, a ring for due and a small diamond for mastered. A mistake is what Review mistakes lists, so what a test saved counts before its first rating. **Pick due** takes what is due and every mistake of the level's characters, due or not. Reads `writing.level` / `writing.char` and writes both as the learner picks characters or taps **Practise** |
| **Review Mistakes** | `design/WritingReview.dc.html` | Focused level-specific mistakes list, due or not, which also holds what was saved from a test at any level until it is rated `Good` or `Easy` (HSK 1: `写`, `说`; HSK 2: `地`, `过`; HSK 3: `练`, `答`) with primary **`Practise N mistakes`** CTA, plus a collapsed-by-default **`Upcoming (N)`** disclosure holding the level's spaced-repetition schedule (`Mastered` at `intervalDays >= 21`, intervals derived via `docs/srs.md`) and `Practise upcoming early` (the 20 soonest at most). In `app/` a mistake's row carries no `Mistake` tag, as the screen is the list of them. Reads `writing.level` and `writing.char` and hands over the picked mistake/upcoming character to `WritingTrace` |
| **Trace** | `design/WritingTrace.dc.html` | Guided stroke-order tracing over pink outline with dynamic stroke-order strip (`strokes.length`, `cols = n > 8 ? Math.ceil(n / 2) : Math.max(5, n)`), header level label (`TRACE · HSK N`), pinyin + example word (`exampleWord` + `examplePinyin`), normal (`1×`) and slow (`0.75×`) audio controls, animate & retry controls, and live tracking of `traceMistakes`, `traceAutoHints`, and `traceAnimationUsed`. Reads `writing.level` and `writing.char` (falling back to `PROFILE_LEVEL` (the learner's level handed over as `profile.level`; HSK 3 when nothing was) and `WRITING_DEFAULT_CHAR[level]`) and renders the exact stroke geometry from `WRITING_STROKES` |
| **Recall** | `design/WritingRecall.dc.html` | Exam-shaped sentence-gap prompt with header level label (`FROM MEMORY · HSK N`) — pinyin printed above all Chinese at HSK 1–2 and **only above the gap** at HSK 3 — with optional collapsible meaning hint, blank *mǐzìgé* grid loaded from `WRITING_STROKES`, cumulative mistakes across "Start over", "I don't remember" reveal, and live `docs/srs.md` rating & next-review banner. Reads `writing.level` and `writing.char` and preserves both on Back, Next character, and Finish |
| **Sentence Practice** | `design/WritingSentence.dc.html` | **In `app/` today:** a session is five of the level's tasks at most, picked at random. Each shows a photo and a given level-`N` word, with pinyin below HSK 3 and without it from HSK 3. No chip names the kind of task: the header and the title do. The learner writes one sentence; two checks follow the typing and block nothing (they are put away while the model sentence is compared): the sentence reaches the task's `minHanzi` Chinese characters, and it uses the word. A word whose card is a verb may be split: its characters count when they stand in order with at most four hanzi and no punctuation or new line between one and the next (搬了家 uses 搬家). Every other word must stand together (今天很生气 does not use 天气). **Compare with a model sentence** shows theirs beside one way to say it, with pinyin and English, and says grammar is not checked. On screens at least 600 px high the buttons under the comparison stay in view; on lower ones they stand at the end of the page. The session ends with how many sentences were written. Nothing is stored, and a level without tasks has no card. **Not built:** the AI check. With it, feedback appears with **`Estimated AI feedback`** stated once on the feedback card, showing tone-marked pinyin and plain Chinese grammar patterns (keeping `grammarIds[]` in data only) |
| **Session Summary** | `design/WritingSummary.dc.html` | End-of-session score strip for the picked level (5 characters per level: HSK 1 `学/好/家/说/写`, HSK 2 `为/比/爱/过/地`, HSK 3 `安/选/定/答/练`, with any explicitly picked `writing.char` featured first), expandable Trace vs Recall breakdown with unified rating pills (`All / Tricky` filter tabs shown only when a session has more than 5 characters), and next-step links (`Practise tricky`, **`Practise sentences`**, `Back to Writing`). In `app/`, the title is `Nice work!`, or `Round complete` when no recall was clean, and the row of a character rated `Again` or `Hard` says `In Review mistakes` |

### Navigation Graph

```text
Main.dc.html (Home)
   │
   ▼
Writing.dc.html (Launcher · 3 cards + Choose link)
   ├── Back ───────────────────────────────────► Main.dc.html
   ├── Locked level notice ("Mock") ───────────► TestMe.dc.html
   ├── "Choose characters, radicals & look-alikes" ► WritingChoose.dc.html
   │                                                  ├── Back ───────────────► Writing.dc.html
   │                                                  └── "Practise N chars" ─► WritingTrace.dc.html
   ├── "Sentences" card ───────────────────────► WritingSentence.dc.html
   │                                                  ├── Back / "Back to Writing" ► Writing.dc.html
   │                                                  └── Finish ─────────────► inline summary (Practise again / Back to Writing)
   ├── "Review mistakes" card ─────────────────► WritingReview.dc.html
   │                                                  ├── Back ───────────────► Writing.dc.html
   │                                                  └── "Practise N mistakes" ► WritingTrace.dc.html
   └── "Start writing" ────────────────────────► WritingTrace.dc.html
                                                      ├── Back ───────────────► Writing.dc.html
                                                      └── "Now from memory" ──► WritingRecall.dc.html
                                                                                 ├── Back ───────────► WritingTrace.dc.html
                                                                                 ├── "Next character"► WritingTrace.dc.html (chars 1..N-1)
                                                                                 └── "Finish" / last ► WritingSummary.dc.html
                                                                                                        ├── "Practise tricky" ───► WritingTrace.dc.html
                                                                                                        ├── "Practise sentences" ► WritingSentence.dc.html
                                                                                                        └── "Back to Writing" ───► Writing.dc.html
```

**Note on `WritingRecall.dc.html` last character**: On characters `1 .. N-1` the primary bottom CTA reads **"Next character"** (advancing to Trace for the next queued character — or Recall directly if mastered; see §5.3). On the final character (`N / N`), it reads **"Finish session"** and navigates to `WritingSummary.dc.html`. The header **"Finish"** pill lets a learner end early and still see results for completed characters; in `app/` it is there once a character has been written or given up.

---

## 5. Spaced-Repetition Rule

Writing uses the app's single shared spaced-repetition rule in **[`docs/srs.md`](srs.md)** for all item state (`reps`, `intervalDays`, `ease`, `lapses`), interval calculations (round half up, 180-day cap), mastery threshold (`intervalDays >= 21`), rating colours (`Again` red, `Hard` amber, `Good` green, `Easy` blue — matching Vocabulary), and mistakes-list membership (`Again` or `Hard` until next rated `Good` or `Easy`).

### 5.1 Signals Captured Per Character

- **Trace phase** (visual scaffolding on):
  - `traceMistakes`: total wrong-stroke attempts reported by Hanzi Writer.
  - `traceAutoHints`: count of strokes where `showHintAfterMisses: 2` triggered an automatic hint flash (counted when a stroke reaches 2 misses).
  - `traceAnimationUsed`: boolean — `true` only if the learner tapped **"Show stroke order"** **after** starting to draw (`startedDrawing === true`). Watching the animation once before drawing is penalty-free.
- **Recall phase** (primary retrieval signal):
  - `recallMistakes`: **cumulative** wrong-stroke attempts across all **"Start over"** restarts.
  - `recallGaveUp`: boolean — `true` if **"I don't remember"** was tapped (persists across restarts).

### 5.2 Rating & Interval Rule (per `docs/srs.md`)

Define **"Trace needed help"** as: `traceAutoHints >= 1` **OR** `traceAnimationUsed === true` **OR** `traceMistakes >= 3`.

| Rating | Condition | Added to Writing's "Review mistakes"? |
|---|---|---|
| **Again** | `recallGaveUp === true` **OR** `recallMistakes >= 5` | **Yes** |
| **Hard** | `recallMistakes` is `3–4` **OR** (`recallMistakes` is `1–2` **AND** Trace needed help) | **Yes** |
| **Good** | (`recallMistakes` is `1–2` with clean Trace) **OR** (`recallMistakes === 0` **AND** Trace needed help) | No (clears existing mistake flag) |
| **Easy** | `recallMistakes === 0` with clean Trace (`recallGaveUp === false`) | No (clears existing mistake flag) |

All next-review dates are computed by `srs.schedule(state, rating, now)` from `docs/srs.md` (never hardcoded). Optional pace benchmarks (W5) are purely informational and **never** alter SRS ratings or intervals.

### 5.3 Skip-Trace Graduation & Session Selection Priority

- **Skip-Trace for mastered characters**: Once mastered (`intervalDays >= 21`), scheduled reviews may go straight to **Recall** (`WritingRecall`). Rating `Again` or `Hard` returns the character to the full **Trace → Recall** pair.
- **One rating a session**: it is stored once, when Recall first ends (written, or "I don't remember"). Later tries in that session are practice and change nothing. What the session has rated, with the counts of its summary, is kept in the browser's history entry: a reload, Back and Forward find it, and the summary is whole after them. The same address opened anew (another tab, another day) has none and is a new session, which may rate again, as a second session on the same day does; the summary's address opened that way leads to Writing. "Practise tricky" is a new session. A reload before Recall has ended starts the character afresh, mistakes included: whoever reloads to lose them only misleads their own schedule.
- **Characters added from Test Me** (`Add to Writing`, `docs/test-me.md` §5.4): a `review_items` row with `source = saved_from_test` and no rating yet. It appears first in **Review mistakes** until its first rating, and stays in it until it is rated `Good` or `Easy`, even when the character is above the learner's level.
- **Random session selection priority** (5 / 10 / 20 characters from `handwriteLevel <= selectedLevel`):
  1. Overdue handwriting characters of the selected level and the lower ones (most overdue first, up to 60% of the session).
  2. Unseen (`new`) handwriting characters: first those of the selected level's own list (HSK 1 and 2 share one, where the 95 characters appearing in HSK 1 words come before the 5 from HSK 2 words), and only when those are used up the unseen ones of lower levels.
  3. Soonest-upcoming handwriting characters if nothing else is due or unseen.

---

## 6. Data Requirements

### 6.1 Static Content Sources & Production Architecture

1. **Character syllabus (`data/hsk/2025/characters.json`)** — 3,088 total recognition characters, of which **1,200** carry an integer `handwriteLevel` (`2` for the shared HSK 1–2 list of 100 chars; `3..6` for 150 each; `7` for 500 in HSK 7–9; `null` for recognition-only characters). Each record provides:
   - `char: string`
   - `level: 1..7` (recognition level)
   - `handwriteLevel: 2 | 3 | 4 | 5 | 6 | 7 | null`
   - `strokes: number` (matches `data/strokes/<char>.json` `strokes.length`)
   - `readings: { pinyin, level, meanings }[]` (when the character is a standalone word; 389 bound handwriting characters need curated short glosses — see §9)
   - `examples: { word, pinyin, level, meaning }[]` (filtered to `example.level <= learnerLevel` per W5)
2. **Level metadata (`data/hsk/2025/levels.json` + shared `lib/levels`)** — integer level IDs `1..7` (`7 = HSK 7–9`), cumulative words (`300 / 500 / 1,000 / 2,000 / 3,600 / 5,400 / 11,000`), and cumulative handwriting character counts (`Starter 100 / 100 / 250 / 400 / 550 / 700 / 1,200`).
3. **Stroke geometry (`data/strokes/<char>.json`)** — single source kept in `data/strokes/`; the build puts the strokes of the 250 handwriting characters into the app (`docs/contracts/app.md`, Offline start).
   - **Production Hanzi Writer integration**: install `hanzi-writer` from npm at a pinned version (no `/_blob/` script tag, no boot polling); `load(char)` of `lib/strokes` serves it via `charDataLoader`; it is stored with the app, so writing works offline. Stroke counts are always `data.strokes.length`.
4. **Grammar & sentences (`data/hsk/2025/grammar.json`, `hsk1.json`…`hsk7-9.json`)**:
   - Recall gap sentences and `WritingSentence` prompts use only words from levels `1..N`, with at least one level-`N` word.
   - AI feedback on `WritingSentence` runs through FastAPI (`POST /writing/check`, `docs/contracts/api.md`; the sentence is not stored), never calling an LLM directly from the client, and cites verified `grammar.json` IDs.
5. **Component & look-alike tables (W4)**:
   - Curated radical/component groups (derived from `radStrokes` / Kangxi radicals) and `形近字` contrast pairs restricted to `handwriteLevel <= level` for HSK 1–4.

### 6.2 Per-Screen Data Mapping

| Screen | Required Data | Source |
|---|---|---|
| `Writing` | `profile.hsk_level` (`1..7`), `profile.highest_unlocked_level` (`1..7`), `selectedSize`, `dueMistakeCount`, `HANDWRITE_META[level]` | `profiles` + `lib/levels` + `review_items` (`kind = 'character'`) |
| `WritingChoose` | `characters.json` filtered by `handwriteLevel <= level`, per-char `srs.status`, `COMPONENT_GROUPS[level]`, `LOOKALIKE_PAIRS[level]` | `lib/characters` + `lib/srs` + `lib/pinyin` |
| `WritingReview` | `dueMistakes[]` (`status === 'mistake'`, or saved from Test Me and not rated yet), `scheduled[]` sorted by `due_at`, computed intervals via `lib/srs` | `review_items` (`kind = 'character'`) + `lib/srs` |
| `WritingTrace` | Queue (`index`, `total`), character record (`char`, `pinyin`, `meaning`, level-filtered `example`), `strokes.load(char)`, live `traceMistakes`, `traceAutoHints`, `traceAnimationUsed` | Session store + `lib/strokes` + `lib/characters` |
| `WritingRecall` | Queue (`index`, `total`), exam-shaped gap sentence (words `1..N`, pinyin on gap only at HSK 3), `strokes.load(char)`, cumulative `recallMistakes`, `recallGaveUp`, `traceNeededHelp`, computed `writingRating` & `srs.schedule` | Session store + `lib/strokes` + `lib/srs` |
| `WritingSentence` | Photo/scene asset, target level-`N` word, learner input text, FastAPI AI feedback payload (`estimatedVerdict`, `summary`, `pinyin`, `grammarIds[]` in data, plain `grammar` pattern for UI, `modelSentence`) | `data/content/writing/sentences.json` + FastAPI `/writing/check` |
| `WritingSummary` | Completed session records with raw Trace + Recall signals, computed ratings & intervals via `lib/srs` | Completed session payload + `lib/srs` |

### 6.3 Prototype Session Handoff & Shared Units (`scripts/units/writing.js`)

In the Design Canvas prototypes (`design/Writing*.dc.html`), picks travel between screens via browser storage (`readSession` / `writeSession` / `watchSession` from `scripts/passrule.py`, `docs/code-standards.md` §6 rule 2). When nothing valid is stored, every screen falls back to `PROFILE_LEVEL` (the learner's level handed over as `profile.level`; HSK 3 when nothing was) and `WRITING_DEFAULT_CHAR[level]` (`1: '学'`, `2: '比'`, `3: '选'`).

| Session Key | Value | Written By | Read & Watched By |
|---|---|---|---|
| `writing.level` | `1 \| 2 \| 3` (integer HSK level) | Only `writeProfileLevel` (`docs/account.md`): the `Writing` and `WritingChoose` level pickers, and every other level menu in the app. No screen writes the key on its own links (`passrule.py --check` fails on one). | `Writing`, `WritingChoose`, `WritingTrace`, `WritingRecall`, `WritingReview`, `WritingSentence`, `WritingSummary` |
| `writing.char` | Single Chinese character from `WRITING_CHAR_POOLS[level]` (or `null` when cleared on level switch) | `Writing` (default char on Quick start; `null` on level switch), `WritingChoose` (most recently picked char on toggle / group / pair / due / Practise; `null` on Clear or level switch), `WritingTrace` & `WritingRecall` (preserved across Next / Finish / Back), `WritingReview` (first due mistake or upcoming item), `WritingSummary` (first tricky character) | `WritingChoose`, `WritingTrace`, `WritingRecall`, `WritingReview`, `WritingSummary` |
| `writing.queue` | `{ level, chars: string[] }`: the practice session's characters in order | `Writing` (Quick start: the default character, then the pool, cut to the picked size 5 / 10 / 20), `WritingChoose` (`Practise N characters`: the picked set), `WritingReview` (`Practise N mistakes` / upcoming: that list), `WritingSummary` (`Practise tricky`: the tricky ones) | `WritingTrace` and `WritingRecall` (progress `pos / chars.length`; Recall's `Next character` hands over the next one, and on the last one reads `Finish` and goes to Summary), `WritingSummary` (one record per session character, with the prototype's sample results). Read with `writingQueueFrom` (same level, every character in the pool, current character included; else the current character alone) |

All shared Writing tables and helpers live once in **`scripts/units/writing.js`** (`WRITING_DEFAULT_CHAR`, `WRITING_CHAR_POOLS`, `WRITING_CHARS` — 44 characters across HSK 1–3 with verified `handwriteLevel`, `strokes`, `exampleWord`/`examplePinyin`, and at-or-below-level recall sentences — `WRITING_STROKES` copied verbatim from `data/strokes/<char>.json`, `writingCharByKey`, `resolveWritingSession`, `writingQueueFrom`, `writingRating`) and are synced into `design/Writing*.dc.html` via `scripts/passrule.py`. Levels, the SRS rule (`srsSchedule`, `formatDue`, `RATING_TONES`) and audio (`playRecorded`) are cross-section units in `scripts/passrule.py`.

---

## 7. Adaptation to HSK Level & Level Rules

The learner can practise every level up to `highest_unlocked_level` that has content (`docs/architecture.md`, Level rules). In the sample state (`hsk_level = 3`, `highest_unlocked_level = 3`), **HSK 1–3** are selectable and **HSK 4–7** appear locked (*"Pass the HSK 3 mock to unlock"* with a link to `TestMe.dc.html`).

- **HSK 1 (W2)**: Labelled **"Starter 100 (shared with HSK 2)"**, Trace-first, defaults to 5 characters (`学` preview/default; 15 handwriting + 2 recognition-only prototype characters in `WritingChoose`; HSK 1 due mistakes `写`, `说`; optional HSK 1 sentence practice with pinyin on prompts: `喜欢`, `天气`).
- **HSK 2 (W2, W4)**: Full 100-character handwriting pool (`handwriteLevel: 2`; `比` preview/default; 16 handwriting + 2 recognition-only prototype characters in `WritingChoose`, sharing 10 characters with HSK 1; components & `形近字` train HSK 2 Writing 1; Recall prompts show pinyin above all printed Chinese mirroring HSK 2 · Writing 2; HSK 2 due mistakes `地`, `过`; optional HSK 2 sentence practice with pinyin on prompts: `一起`, `因为`).
- **HSK 3**: 250 cumulative handwriting characters (150 new; `选` preview/default; 17 handwriting + 3 recognition-only prototype characters in `WritingChoose`); Recall prompts mirror HSK 3 Writing 1 (pinyin above gap only); `WritingSentence` trains HSK 3 Writing 2 (`安静`, `打扫`, photo + word → 1 sentence, no pinyin on prompt).
- **HSK 4–7**: 400 / 550 / 700 / 1,200 cumulative handwriting characters; no pinyin on prompts; `WritingSentence` scales to HSK 4–7 exam writing formats (see §3).
- **Optional pace benchmarks (W5)**: Syllabus handwriting speed benchmarks (≥10 / ≥15 / ≥20 chars/min for HSK 1–3) are omitted from the default launcher and summary views to reduce visual clutter, and never affect SRS ratings.
- **Stroke-order strip layout**: `cols = n > 8 ? Math.ceil(n / 2) : Math.max(5, n)` (1 row of 5–8 columns for `<= 8` strokes so low-stroke characters stay compact, 2 balanced rows for `9..16` strokes, e.g. `选` 9 strokes = 5+4; capped at 8 columns per row with a 3rd row for `> 16` strokes).

---

## 8. Audio Needs

**Status (2026-12-06):** all 44 characters (Trace) and their recall sentences are recorded (`assets/audio/README.md`, round 9). 地, 长 and 为 are said inside a word (高兴地, 很长, 因为) so the reading is the one the card teaches.

All audio is pre-generated via the product owner's **ElevenLabs** account (no TTS calls are made in the prototypes). Every play button follows one behaviour (`docs/hsk-alignment.md` §3): shows **"Playing…"** while the clip plays, offers a **`0.75×`** slow button, allows only one active clip at a time, and clears all timers/audio on unmount. Unrecorded lines fall back cleanly to a silent timer without errors.

### 8.1 Existing Prototype Recordings (Kept Unchanged)

| Text | Voice | Screen |
|---|---|---|
| `选` | Yun | `WritingTrace` |
| `请选择一个地方。` | Yun | `WritingRecall` (used by `选` and `择`) |

### 8.2 Recorded Lines (HSK 1–3)

Every line below **is recorded** (`assets/audio/README.md`, round 9). The tables stay as the record of what was asked for.

Voice: **Yun** (female, standard Beijing Mandarin) at `1×` (slow `0.75×` is played client-side via `playbackRate` with `preservesPitch = true`).

#### Single characters (`WritingTrace` — 43 new lines, 43 Chinese characters)

| Text | Pinyin (for polyphone check) | Voice | Screen |
|---|---|---|---|
| `学` | xué | Yun | `WritingTrace` |
| `写` | xiě | Yun | `WritingTrace` |
| `说` | shuō | Yun | `WritingTrace` |
| `好` | hǎo | Yun | `WritingTrace` |
| `人` | rén | Yun | `WritingTrace` |
| `八` | bā | Yun | `WritingTrace` |
| `几` | jǐ | Yun | `WritingTrace` |
| `儿` | ér | Yun | `WritingTrace` |
| `日` | rì | Yun | `WritingTrace` |
| `口` | kǒu | Yun | `WritingTrace` |
| `叫` | jiào | Yun | `WritingTrace` |
| `可` | kě | Yun | `WritingTrace` |
| `女` | nǚ | Yun | `WritingTrace` |
| `家` | jiā | Yun | `WritingTrace` |
| `字` | zì | Yun | `WritingTrace` |
| `看` | kàn | Yun | `WritingTrace` |
| `读` | dú | Yun | `WritingTrace` |
| `比` | bǐ | Yun | `WritingTrace` |
| `地` | de *(neutral adverb marker)* | Yun | `WritingTrace` |
| `过` | guò | Yun | `WritingTrace` |
| `为` | wèi | Yun | `WritingTrace` |
| `长` | cháng *(long)* | Yun | `WritingTrace` |
| `爱` | ài | Yun | `WritingTrace` |
| `准` | zhǔn | Yun | `WritingTrace` |
| `备` | bèi | Yun | `WritingTrace` |
| `答` | dá | Yun | `WritingTrace` |
| `练` | liàn | Yun | `WritingTrace` |
| `安` | ān | Yun | `WritingTrace` |
| `定` | dìng | Yun | `WritingTrace` |
| `变` | biàn | Yun | `WritingTrace` |
| `化` | huà | Yun | `WritingTrace` |
| `心` | xīn | Yun | `WritingTrace` |
| `必` | bì | Yun | `WritingTrace` |
| `力` | lì | Yun | `WritingTrace` |
| `办` | bàn | Yun | `WritingTrace` |
| `目` | mù | Yun | `WritingTrace` |
| `海` | hǎi | Yun | `WritingTrace` |
| `河` | hé | Yun | `WritingTrace` |
| `法` | fǎ | Yun | `WritingTrace` |
| `纸` | zhǐ | Yun | `WritingTrace` |
| `择` | zé | Yun | `WritingTrace` |
| `环` | huán | Yun | `WritingTrace` |
| `境` | jìng | Yun | `WritingTrace` |

#### Recall sentences (`WritingRecall` — 21 new lines, 113 Chinese characters / 134 incl. punctuation)

| Text | Chars covered | Voice | Screen | Hanzi |
|---|---|---|---|---|
| `我学写汉字。` | 学, 写, 字 | Yun | `WritingRecall` | 5 |
| `他说汉语。` | 说 | Yun | `WritingRecall` | 4 |
| `我家有八口人。` | 家, 八, 口, 人 | Yun | `WritingRecall` | 6 |
| `女儿几岁了？` | 女, 儿, 几 | Yun | `WritingRecall` | 5 |
| `星期日我看书。` | 日, 看 | Yun | `WritingRecall` | 6 |
| `我可以叫他吗？` | 可, 叫 | Yun | `WritingRecall` | 6 |
| `我喜欢读书。` | 读 | Yun | `WritingRecall` | 5 |
| `这个比那个长。` | 比, 长 | Yun | `WritingRecall` | 5 |
| `他高兴地走过去。` | 地, 过 | Yun | `WritingRecall` | 7 |
| `因为下雨，我没去。` | 为 | Yun | `WritingRecall` | 6 |
| `我准备好了。` | 准, 备 | Yun | `WritingRecall` | 5 |
| `请练习回答。` | 练, 答 | Yun | `WritingRecall` | 5 |
| `这里很安静。` | 安 | Yun | `WritingRecall` | 5 |
| `我决定明天去。` | 定 | Yun | `WritingRecall` | 5 |
| `这里变化很大。` | 变, 化 | Yun | `WritingRecall` | 6 |
| `你必须小心。` | 必, 心 | Yun | `WritingRecall` | 5 |
| `努力想办法。` | 力, 办, 法 | Yun | `WritingRecall` | 5 |
| `这个节目很好。` | 目 | Yun | `WritingRecall` | 6 |
| `海比河大。` | 海, 河 | Yun | `WritingRecall` | 4 |
| `请给我一张纸。` | 纸 | Yun | `WritingRecall` | 6 |
| `这里环境很好。` | 环, 境 | Yun | `WritingRecall` | 6 |

**Total:** **64 lines** — **156 Chinese characters** (177 characters including sentence-ending `。`/`？`), within the 180-character budget.

- **No real-time TTS required** for Writing — the character list is finite and deterministic, enabling instant offline playback.
- **Polyphonic characters (`多音字 · duōyīnzì`)**: Pre-generation must pass pinyin/context hints and verify polyphonic characters manually (e.g. `地` *de* vs *dì*; `长` *cháng* in `长` [HSK 2] vs *zhǎng* in `长大 · zhǎngdà` [HSK 3]; `好` *hǎo* vs *hào*; `为` *wèi* vs *wéi*; `看` *kàn* vs *kān*).

---

## 9. Edge Cases

| Case | Expected Behavior |
|---|---|
| **First use / empty Review mistakes** | The list holds every character of the picked level and lower last rated `Again` or `Hard`, due or not. One saved from Test Me is in it at any level, from the start until it is rated `Good` or `Easy`. When it is empty, `WritingReview` renders the clean-slate empty state explaining the Trace → Recall → Spaced Repetition loop with buttons to start a 5-character session or choose characters (driven by real empty data in production — no designer preview toggle in the UI). |
| **Locked level tapped (`level > highest_unlocked_level`)** | Never switches into locked practice and never fails silently. Shows a calm inline notice (*"HSK N is locked · Pass the {highestUnlocked} mock to unlock"*) derived from `highest_unlocked_level` with a link to `TestMe.dc.html`. |
| **Empty search / filter in Choose** | Displays an inline `"No characters found"` card with a safely guarded sample hint and one-tap `"Show all HSK N"` reset button. |
| **0 characters selected in Choose** | Bottom CTA shows high-contrast disabled state (`"Select at least 1 character"`) and blocks launching an empty session. |
| **Wrong strokes, restarts & reveals** | In Trace: red feedback + green auto-hint after 2 misses on the same stroke; `traceAutoHints`, `traceMistakes`, and post-draw `traceAnimationUsed` feed `traceNeededHelp`. In Recall: no hints; `"Start over"` keeps prior mistakes cumulative and hides the character above the grid until rewritten; `"I don't remember"` reveals the character with pinyin, fills the gap, sets rating to `Again`, and shows the `docs/srs.md` next-review date. |
| **Sentence submitted without target word or too short** | `WritingSentence` shows each check as done or not yet (`Uses 搬家: not yet`, `At least 6 Chinese characters: not yet`), and neither blocks comparing: the learner sees the model sentence and may go back and edit. With nothing written, **Compare with a model sentence** says `Write a sentence first`. |
| **Ending a session early** | Tapping `"Finish"` in `WritingRecall` saves SRS progress for completed characters and opens `WritingSummary` for those items only. If 0 characters were completed there is no `Finish`, and Back leads out. |
| **Offline** | Strokes and cached character audio work fully offline. Uncached audio shows a muted disabled state (`"Audio unavailable offline"`). `WritingSentence` works offline, writing and comparing: the tasks ship with the app, and a picture that was not kept is replaced by its description. With the AI check, which is not built, it queues or notes *"Connect to the internet for AI sentence feedback"*. |
| **Missing stroke JSON** | Only characters whose strokes the build ships are selectable: the 250 handwriting characters. Recognition-only characters (W3) are left out of version 1 (`docs/build-plan.md`, Decisions). Any runtime load failure shows `"The writing box could not load"` with a `"Skip character"` action. |
| **High-stroke characters (>16 strokes)** | Stroke strip caps columns at 8 per row and wraps to a 3rd row so thumbnails stay legible (`>= 32px`). |

---

## 10. Open Questions for the Product Owner

1. **Curated short meanings for bound handwriting characters (`D5` / `H1`)**: 389 of the 1,200 handwriting characters in `data/hsk/2025/characters.json` have empty `readings` because they are not standalone HSK words (e.g. `目 · mù`, `爸 · bà`, `儿 · ér`), and CC-CEDICT glosses for others are long. **Decided for v1:** the Content agent writes one card for each of the 250 HSK 1–3 handwriting characters (`docs/contracts/content.md`; 48 of them have no reading). HSK 4 and above wait for their content.
2. **Simplified-only vs Traditional option**: `data/strokes/` contains both simplified and traditional characters (9,574 files), while the HSK 2025 syllabus is Simplified-only (`VERIFIED`). **Decided for v1:** Simplified only.
3. **Hanzi Writer stroke `leniency` by level**: Should HSK 1–2 use a slightly higher Hanzi Writer `leniency` (e.g. `1.2`) on small phone screens and tighten toward `1.0` at HSK 3+?
4. **Audio scope on Trace/Recall**: Should the normal speaker button play just the single character (`xuǎn`), or the character followed by its example compound (`xuǎn · xuǎnzé`)?
5. **AI sentence-check cadence (`WritingSentence`)**: Should learners get unlimited free AI checks on `WritingSentence`, or a daily cap per account to bound LLM API costs? **Decided:** a daily cap (`docs/contracts/api.md`, Caps).

# Writing (`写作 · xiězuò`) — Section Specification

## 1. Purpose

The **Writing** section teaches learners to write simplified Chinese characters (汉字 · hànzì) by hand with correct **PRC-standard stroke order and stroke direction**, then recall and reproduce them from memory without visual scaffolding. It pairs handwriting motor practice with English meaning, tone-marked pinyin, and spoken Mandarin audio, and schedules each character back for review using the app's shared spaced-repetition rule (`docs/srs.md`).

---

## 2. Learning Method & Rationale

Handwriting Chinese characters fails when learners only copy passively or only recognise characters visually ("character amnesia" / 提笔忘字 · tíbǐ wàngzì). Writing uses a three-part loop grounded in motor learning and retrieval practice:

1. **Scaffolded motor encoding (Trace)**:
   - The learner sees the English meaning, tone-marked pinyin (with a short disambiguating word when helpful, e.g. *yù · 4th tone · as in yùdào*), an audio button, a step-by-step **stroke-order strip**, and a pink outline inside a green *mǐzìgé* (米字格) writing grid.
   - Every stroke is checked live for order and direction by **Hanzi Writer** against `data/strokes/<char>.json`.
   - After 2 wrong attempts on a stroke, Hanzi Writer automatically flashes a stroke hint (`showHintAfterMisses: 2`), preventing frustration while still recording that a hint was needed.
2. **Active retrieval (Recall)**:
   - Immediately after tracing, the outline and stroke-order strip disappear. Only the English meaning, pinyin, and audio remain in an empty *mǐzìgé* (米字格) grid (`showOutline: false`, `showHintAfterMisses: false`).
   - Producing the character from memory exposes weak stroke transitions and forgotten components right away. Mistakes add up across **"Start over"** taps so restarting cannot game the scheduler. If stuck, the learner can tap **"I don't remember"** to reveal the character and schedule it for tomorrow.
3. **Spaced repetition (SRS)**:
   - Each character's combined Trace + Recall performance determines its rating (`Again`, `Hard`, `Good`, or `Easy`), and `docs/srs.md` computes the next review interval.
   - Characters rated `Again` or `Hard` stay in Writing's own **Review mistakes** list (`WritingReview.dc.html`) until they are next rated `Good` or `Easy`.

---

## 3. Screens & Navigation Flow

The section consists of **6 screens**:

| Screen | File | Role |
|---|---|---|
| **Entry (Random)** | `design/Writing.dc.html` | Pick HSK level (`HSK 1–6`, `HSK 7–9`), choose session length (5 / 10 / 20 random characters), switch to Choose, or open Review mistakes |
| **Choose Characters** | `design/WritingChoose.dc.html` | Pick HSK level, search character list by hanzi, pinyin, or English meaning; filter by SRS status (`All`, `Due`, `Mistakes`, `New`); select custom set |
| **Review Mistakes** | `design/WritingReview.dc.html` | Shows due mistakes (`Due now`) with a preview toggle for the clean-slate / first-use 3-step explainer, plus upcoming spaced-repetition schedule (`Scheduled`) |
| **Trace** | `design/WritingTrace.dc.html` | Guided tracing over pink outline with interactive stroke-order strip (1 or 2 rows), audio playback state, animate & retry controls |
| **Recall** | `design/WritingRecall.dc.html` | Blank-grid writing from memory with audio playback state, cumulative mistake tracking across "Start over", "I don't remember" reveal, live next-review preview banner, and early-finish link |
| **Session Summary** | `design/WritingSummary.dc.html` | End-of-session score strip, per-character expandable Trace vs Recall breakdown (mistakes, hints, reveals) and SRS next-review pills |

### Navigation Graph

```text
Main.dc.html (Home)
   │
   ▼
Writing.dc.html (Entry · Random 5/10/20)
   ├── Back ──────────────────────────► Main.dc.html
   ├── "Choose" tab ──────────────────► WritingChoose.dc.html
   │                                       ├── Back / "Random" tab ──► Writing.dc.html
   │                                       └── "Practise N chars" ───► WritingTrace.dc.html
   ├── "Review mistakes" card ────────► WritingReview.dc.html
   │                                       ├── Back ─────────────────► Writing.dc.html
   │                                       ├── "Practise N mistakes" ► WritingTrace.dc.html
   │                                       ├── "Start 5-char session"► WritingTrace.dc.html
   │                                       └── "Choose characters" ──► WritingChoose.dc.html
   └── "Start writing" ───────────────► WritingTrace.dc.html
                                           ├── Back ─────────────────► Writing.dc.html
                                           └── "Now from memory" ────► WritingRecall.dc.html
                                                                          ├── Back ───────────► WritingTrace.dc.html
                                                                          ├── "Next character"► WritingTrace.dc.html (chars 1..N-1)
                                                                          └── "Finish" / last ► WritingSummary.dc.html
                                                                                                   ├── "Practise tricky" ─► WritingTrace.dc.html
                                                                                                   ├── "New session" ─────► WritingTrace.dc.html
                                                                                                   └── "Back to Writing" ─► Writing.dc.html
```

**Note on `WritingRecall.dc.html` last character**: In production, on characters `1 .. N-1` the primary bottom CTA reads **"Next character"** (advancing to Trace for the next queued character — or Recall directly if that character is mastered; see §4.3). On the final character (`N / N`), the primary CTA reads **"Finish session"** and navigates to `WritingSummary.dc.html`. The header **"Finish"** pill is always available so a learner can end a session early and still view results for the characters completed so far.

---

## 4. Spaced-Repetition Rule

Writing follows the app's single shared spaced-repetition rule in **[`docs/srs.md`](srs.md)** for all item state (`reps`, `intervalDays`, `ease`, `lapses`), interval calculations (capped at 180 days), mastery threshold (`intervalDays >= 21`), and mistakes-list membership (`Again` or `Hard` until next rated `Good` or `Easy`).

### 4.1 Signals Captured Per Character

During a session, the app records two sets of signals before picking the rating:

- **Trace phase** (visual scaffolding on):
  - `traceMistakes`: total wrong-stroke attempts reported by Hanzi Writer across attempts on this character.
  - `traceAutoHints`: count of strokes where `showHintAfterMisses: 2` triggered an automatic hint flash (each auto-hint requires at least 2 misses on the same stroke).
  - `traceAnimationUsed`: boolean — `true` if the learner tapped **"Show stroke order"** after starting to draw.
  - `traceRetries`: count of times **"Try again"** was tapped.
- **Recall phase** (primary retrieval signal):
  - `recallMistakes`: **cumulative** wrong-stroke attempts in Recall (tapping **"Start over"** keeps prior mistakes in `recallMistakes` so restarting cannot undo mistakes).
  - `recallGaveUp`: boolean — `true` if the learner tapped **"I don't remember"** (stays set even if the learner taps **"Start over"** for extra practice).
  - `recallRetries`: count of times **"Start over"** was tapped.

### 4.2 Picking the Rating (per `docs/srs.md`)

Define **"Trace needed help"** as: `traceAutoHints >= 1` **OR** `traceAnimationUsed === true` **OR** `traceMistakes >= 3`.

| Rating | Condition | Added to Writing's "Review mistakes"? |
|---|---|---|
| **Again** | `recallGaveUp === true` **OR** `recallMistakes >= 5` | **Yes** |
| **Hard** | `recallMistakes` is `3–4` **OR** (`recallMistakes` is `1–2` **AND** Trace needed help) | **Yes** |
| **Good** | (`recallMistakes` is `1–2` with clean Trace) **OR** (`recallMistakes === 0` **AND** Trace needed help) | No (clears existing mistake flag) |
| **Easy** | `recallMistakes === 0` with clean Trace (`recallGaveUp === false`) | No (clears existing mistake flag) |

All next-review dates (`Tomorrow`, `In 2 days`, `In 4 days`, `In 24 days`, `In 31 days`, etc.) come directly from the shared formulas and worked examples in `docs/srs.md`. Characters missed in Writing remain inside Writing's own **Review mistakes** list (`WritingReview.dc.html`).

### 4.3 Skip-Trace Graduation & Session Selection Priority

- **Skip-Trace for mastered characters**: Once a character is **mastered** (`intervalDays >= 21` per `docs/srs.md`), future scheduled reviews may go straight to **Recall** (`WritingRecall`). If the learner is rated `Again` or `Hard`, the character returns to learning and the next review uses the full **Trace → Recall** pair.
- **Random session selection priority** (for 5 / 10 / 20 characters):
  1. Overdue characters in the current HSK level (most overdue first, up to 60% of the session).
  2. Unseen (`new`) characters from the current HSK level to fill the remaining slots.
  3. If the learner has seen all characters at their level and few are due, pad with the soonest-upcoming characters.

---

## 5. Data Requirements

### 5.1 Static Content Sources

1. **HSK 3.0 (2025 syllabus) word lists** — `data/hsk/2025/` (`hsk1.json` … `hsk6.json`, `hsk7-9.json`; see `data/hsk/README.md`). Characters taught at each level are extracted from that level's words (cumulative word counts: HSK 1 = 300, HSK 2 = 500, HSK 3 = 1,000, HSK 4 = 2,000, HSK 5 = 3,600, HSK 6 = 5,400, HSK 7–9 = 11,000).
2. **Stroke geometry** — `data/strokes/<char>.json` (bundled locally; 9,574 characters from `hanzi-writer-data` / Make Me a Hanzi, Arphic Public License):
   - `strokes: string[]` — SVG paths in PRC stroke order on a `1024×1024` coordinate space (used both by Hanzi Writer and to render the step-by-step stroke-order strip in `WritingTrace`).
   - `medians: number[][][]` — stroke centre-line polylines used by Hanzi Writer for direction/order validation and animation.
   - `radStrokes?: number[]` — radical stroke indices (optional future highlight).
3. **Character metadata index** — derived from `data/hsk/2025/` + `data/strokes/` and curated concise glosses:
   - `char: string` (e.g. `"环"`)
   - `pinyin: string` — tone-marked pinyin (e.g. `"huán"`)
   - `pinyinAscii: string` — stripped lowercase pinyin for keyboard search (e.g. `"huan"`)
   - `tone: 1 | 2 | 3 | 4 | 5` — tone number used to render labels like `"4th tone"`
   - `meaning: string` — concise single-character English gloss (e.g. `"ring, surround"`, `"shine, illuminate"`, `"carry, bear"`)
   - `exampleWord?: { hanzi: string; pinyin: string; meaning: string }` — disambiguating word from the active HSK level (e.g. `遇到 · yùdào` for `遇 · yù`), shown in pinyin only during Recall so the character is not leaked
   - `hskLevel: "1" | "2" | "3" | "4" | "5" | "6" | "7-9"`
   - `strokeCount: number` — cached from `data/strokes/<char>.json` for fast list rendering in `WritingChoose`
   - `audioId: string` — key referencing pre-generated ElevenLabs audio clip

### 5.2 Per-Screen Data Mapping

| Screen | Required Data | Source |
|---|---|---|
| `Writing` | `user.hskLevel` (`1`..`6`, `7-9`), `selectedSize` (5/10/20), `mistakesDueCount` | User preferences + local SRS store |
| `WritingChoose` | HSK character list (`char`, `pinyin`, `pinyinAscii`, `meaning`, `strokeCount`), per-char SRS status (`mistake` \| `due` \| `learning` \| `mastered` \| `new`), `query`, `activeFilter`, `pickedChars[]` | HSK 2025 index + local SRS store + view state |
| `WritingReview` | `dueMistakes[]` (characters currently due in Writing's mistakes list), `scheduledChars[]` sorted by `nextReviewAt`, `user.hskLevel` | Local SRS store + HSK 2025 index |
| `WritingTrace` | Active session queue (`index`, `total`), current character metadata (`char`, `pinyin`, `tone`, `meaning`, `exampleWord`, `audioId`), `data/strokes/<char>.json`, live `traceMistakes`, `traceAutoHints`, `traceAnimationUsed` | Session store + `data/strokes/` + HSK 2025 index |
| `WritingRecall` | Active session queue (`index`, `total`), current character metadata (same as Trace, minus stroke strip and without leaking hanzi in `exampleWord`), `data/strokes/<char>.json`, cumulative `recallMistakes`, `recallGaveUp`, computed preview `nextReviewLabel` | Session store + `data/strokes/` + `docs/srs.md` calculator |
| `WritingSummary` | Completed session records (`char`, `pinyin`, `meaning`, `traceMistakes`, `traceAutoHints`, `traceAnimationUsed`, `recallMistakes`, `recallGaveUp`, `rating`, `nextReviewLabel`, `srsReason`), aggregate counts (`cleanRecallCount`, `backTomorrowCount`, `totalHintsUsed`) | Completed session payload + SRS store |

---

## 6. Adaptation to HSK Level

The learner chooses their HSK 3.0 (2025) level on first launch and can switch it anytime via the `HSK N` picker (`HSK 1` through `HSK 6`, plus `HSK 7–9`) in the Writing header:

- **Character pool**: Filters **Random** sessions and the **Choose** picker to characters from `data/hsk/2025/` at the selected level (with cumulative counts shown in the level menu: 300 / 500 / 1,000 / 2,000 / 3,600 / 5,400 / 11,000 words).
- **Stroke-order strip layout**: Automatically switches between **1 row** (`<= 8` strokes, common in HSK 1–2 like `一 · yī`, `人 · rén`, `大 · dà`, `好 · hǎo`, `水 · shuǐ`) and **2 balanced rows** (`> 8` strokes, common in HSK 3–9 like `遇 · yù` 12 strokes, `解 · jiě` 13 strokes, `境 · jìng` 14 strokes, `警 · jǐng` 19 strokes) using `cols = n > 8 ? Math.ceil(n / 2) : n` (implemented in `WritingTrace.dc.html`).
- **Homophone disambiguation**: Higher HSK levels introduce many same-pinyin characters (e.g. HSK 3 has both `境 · jìng` and `静 · jìng`, `单 · dān` and `担 · dān`). The Trace and Recall prompt card displays an example compound in pinyin (`· as in yùdào`, `· as in ānjìng`) whenever the character has a homophone in the learner's HSK level or is a bound morpheme.
- **Recommended default session size**: HSK 1–2 defaults to **5** characters (fast wins with simple 2–10 stroke characters); learners at any level can tap 5, 10, or 20 and the last chosen size is remembered.

---

## 7. Audio Needs

All audio will be generated via the product owner's **ElevenLabs** account (no TTS calls are made in the designs; speaker buttons in `WritingTrace` and `WritingRecall` show an interactive visual playing state only).

| Item | Text Spoken | Voice Type | Speed Variants | Generation Mode | Used On |
|---|---|---|---|---|---|
| **Character pronunciation** | Single Chinese character (e.g. `遇 · yù`, `环 · huán`, `境 · jìng`, `选 · xuǎn`, `安 · ān`) read clearly with distinct tone contour | Native Mandarin (Standard Putonghua), clear neutral studio voice (female or male matching Vocabulary/Listening) | Normal (`1.0x`) required; optional Slow (`0.75x`) on long-press or second tap (useful for tones 2 vs 3) | **Pre-generated** batch per HSK character, bundled or cached locally for offline playback | `WritingTrace` (speaker button, optional auto-play on character load), `WritingRecall` (speaker button) |
| **Example word pronunciation** *(optional enhancement)* | Disambiguating 2-character compound word when referenced in the subtitle (e.g. `遇到 · yùdào`, `环境 · huánjìng`, `安静 · ānjìng`) | Same Mandarin voice as above | Normal (`1.0x`) | **Pre-generated** batch (reusable directly with the **Vocabulary** section's word audio) | `WritingTrace` / `WritingRecall` (when tapping the example word or second play) |

- **No real-time TTS required** for Writing — the entire HSK 3.0 (2025) character set (~3,000 characters across HSK 1–9) is finite and deterministic, so pre-generating and caching MP3/OPUS clips ensures instant zero-latency playback and full offline support.
- **Tone-accuracy note**: Isolated single Chinese characters can occasionally be misread by TTS when polyphonic (e.g. `行` *xíng* in `旅行 · lǚxíng` [HSK 4] vs *háng* in `银行 · yínháng` [HSK 3]; `乐` *lè* in `快乐 · kuàilè` [HSK 2] vs *yuè* in `音乐 · yīnyuè` [HSK 3]). Pre-generation should pass SSML/pinyin hints or generate from the target compound and verify polyphonic characters manually.

---

## 8. Edge Cases

| Case | Expected Behavior |
|---|---|
| **First use (0 sessions completed)** | `Writing.dc.html` shows the Random quick-start card ready at 5 characters. Tapping `"Review mistakes"` opens `WritingReview.dc.html` on the **Empty / First-use** state (`Due now (0)`), which explains the 3-step Trace → Recall → Spaced Repetition method and offers direct buttons to start a 5-character session or choose characters. |
| **Empty "Review mistakes" queue (returning user)** | Same clean-slate empty state on `WritingReview.dc.html` (`Due now (0)`), while the `"Scheduled (N)"` tab lets the learner see upcoming review dates and optionally practise upcoming characters early. |
| **Empty search / filter in Choose** | Typing a query or picking a filter with 0 matches (e.g. `"Mistakes (0)"` on first use or a typo) displays the inline `"No characters found"` card with tone-marked search hints and a one-tap `"Show all HSK N"` reset button. |
| **0 characters selected in Choose** | Bottom CTA switches to a high-contrast disabled state (`"Select at least 1 character"`) and cannot launch an empty session. |
| **Wrong strokes & repeated mistakes** | In Trace: red status feedback (`Stroke N: check the order and direction`); after 2 misses on the same stroke, Hanzi Writer flashes a green hint stroke. In Recall: red status feedback (`Not that stroke · mistakes: N`) with no hint; tapping `"Start over"` carries prior mistakes forward so `>= 5` total mistakes rates `Again`; tapping `"I don't remember"` reveals the full character in red, sets rating to `Again`, and shows `"Next review of 遇 (yù): tomorrow"`. |
| **Ending a session early** | Tapping `"Finish"` in the header of `WritingRecall` (or backing out mid-session) saves SRS progress for characters already completed and opens `WritingSummary` showing only the completed characters (e.g. `2 / 5` completed). If 0 characters were completed, Back returns directly to `Writing.dc.html` without an empty summary. |
| **No network / offline** | Stroke data (`data/strokes/`) and pre-generated audio clips for the user's downloaded HSK pack are cached locally, so Writing works fully offline. If an audio clip is not yet cached offline, the speaker button shows a subtle disabled/muted state with tooltip `"Audio unavailable offline"` while writing continues normally. |
| **Missing stroke JSON for a character** | Only characters present in `data/strokes/` are selectable in the Writing dictionary. If a load error ever occurs at runtime, Hanzi Writer falls back to `"The writing box could not load"` (present in `WritingTrace` / `WritingRecall`) and offers a `"Skip character"` action so the learner is never stuck. |
| **Very long English meanings** | In `WritingChoose` tiles: single-line `text-overflow: ellipsis` keeps the 3-column grid uniform. In `WritingTrace` and `WritingRecall` prompt cards: meaning wraps up to 2 lines cleanly (clamping at 2 lines or using concise primary glosses `<= 32` chars). |
| **High-stroke characters (17–24+ strokes)** | In `WritingTrace`, the stroke-order strip splits into 2 rows for `> 8` strokes (`Math.ceil(n / 2)` columns). For characters with `> 16` strokes (e.g. `警 · jǐng` 19 strokes in HSK 4, or advanced HSK 7–9 characters), the strip should cap columns at 8 per row and allow a 3rd row or compact horizontal scroll so stroke thumbnails stay legible (`>= 32px`). |
| **Polyphonic characters (多音字 · duōyīnzì)** | Characters with multiple readings (e.g. `行` *xíng* in `旅行 · lǚxíng` vs *háng* in `银行 · yínháng`; `乐` *lè* in `快乐 · kuàilè` vs *yuè* in `音乐 · yīnyuè`) are displayed with the specific pinyin, tone, meaning, and example word corresponding to the target HSK level's vocabulary entry. |

---

## 9. Open Questions for the Product Owner

1. **Cumulative vs exact HSK pool**:
   - When a learner selects HSK 3 (1,000 cumulative words), should **Random** and **Choose** pull only characters newly introduced at HSK 3 or all cumulative HSK 1–3 characters with a level-filter toggle?
2. **First-time "Show stroke order" penalty**:
   - In Trace, `docs/srs.md` counts playing the stroke-order animation *after starting to draw* as needing help (capping SRS at `Good`). Should watching it once *before* drawing the first stroke on a brand-new character remain penalty-free?
3. **Simplified only vs Traditional option**:
   - `data/strokes/` already contains both simplified and traditional characters (9,574 files). Should Writing remain Simplified-only for v1, or plan a Simplified/Traditional setting?
4. **Hanzi Writer strictness (`leniency`)**:
   - Beginners on small phone screens often struggle with strict stroke matching on short dots (`丶`) and hooks (`亅`). Should HSK 1–2 use a slightly higher Hanzi Writer `leniency` (e.g. `1.2`) and tighten toward `1.0` at higher levels?
5. **Audio scope (character vs compound)**:
   - Should the speaker button in Trace/Recall play only the single character (`yù`), or play the character followed by the example compound (`yù · yùdào`) to help disambiguate homophones?

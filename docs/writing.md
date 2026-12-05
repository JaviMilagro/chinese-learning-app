# Writing (`写作 · xiězuò`) — Section Specification

## 1. Purpose

The **Writing** section teaches learners to write simplified Chinese characters (汉字 · hànzì) by hand with correct **PRC-standard stroke order and stroke direction**, then recall and reproduce them from memory without visual scaffolding. It pairs handwriting motor practice with English meaning, tone-marked pinyin, and spoken Mandarin audio, and schedules each character back for review using spaced repetition.

---

## 2. Learning Method & Rationale

Handwriting Chinese characters fails when learners only copy passively or only recognise characters visually ("character amnesia" / 提笔忘字). Writing uses a three-part loop grounded in motor learning and retrieval practice:

1. **Scaffolded motor encoding (Trace)**:
   - The learner sees the English meaning, tone-marked pinyin (with a short disambiguating word when helpful, e.g. *yuán · as in yuánfèn*), an audio button, a step-by-step **stroke-order strip**, and a pink outline inside a green *mǐzìgé* (米字格) writing grid.
   - Every stroke is checked live for order and direction by **Hanzi Writer** against `data/strokes/<char>.json`.
   - After 2 wrong attempts on a stroke, Hanzi Writer automatically flashes a stroke hint (`showHintAfterMisses: 2`), preventing frustration while still recording that a hint was needed.
2. **Active retrieval (Recall)**:
   - Immediately after tracing, the outline and stroke-order strip disappear. Only the English meaning, pinyin, and audio remain in an empty *mǐzìgé* grid (`showOutline: false`, `showHintAfterMisses: false`).
   - Producing the character from memory exposes weak stroke transitions and forgotten components right away. If stuck, the learner can tap **"I don't remember"** to reveal the character and mark it for tomorrow.
3. **Spaced repetition (SRS)**:
   - Each character's combined Trace + Recall performance determines when it comes back (`Tomorrow`, `In 2 days`, `In 4 days`, scaling up on subsequent clean reviews).
   - Characters missed or revealed in Recall flow directly into the **Review mistakes** queue so trouble spots get focused reinforcement.

---

## 3. Screens & Navigation Flow

The section consists of **6 screens** (3 previously approved + 3 new screens completing the loop):

| Screen | File | Role | Status |
|---|---|---|---|
| **Entry (Random)** | `design/Writing.dc.html` | Pick session length (5 / 10 / 20 random characters from current HSK level), switch to Choose, or open Review mistakes | Approved (minimal link updates) |
| **Choose Characters** | `design/WritingChoose.dc.html` | Search HSK character list by hanzi, pinyin, or English meaning; filter by SRS status (`All`, `Due`, `Mistakes`, `New`); select custom set | New |
| **Review Mistakes** | `design/WritingReview.dc.html` | Empty / first-use state with 3-step method explainer (`Due now`) + upcoming spaced-repetition schedule (`Scheduled`) | New |
| **Trace** | `design/WritingTrace.dc.html` | Guided tracing over pink outline with interactive stroke-order strip (1 or 2 rows), audio playback, animate & retry controls | Approved (unchanged) |
| **Recall** | `design/WritingRecall.dc.html` | Blank-grid writing from memory with audio, "I don't remember" reveal, live next-review preview banner, and early-finish link | Approved (minimal link update) |
| **Session Summary** | `design/WritingSummary.dc.html` | End-of-session score strip, per-character expandable Trace vs Recall breakdown (mistakes, hints, reveals) and SRS next-review pills | New |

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

**Note on `WritingRecall.dc.html` last character**: In production, on characters `1 .. N-1` the primary bottom CTA reads **"Next character"** (advancing to Trace for the next queued character — or Recall directly if that character is mature; see §4.4). On the final character (`N / N`), the primary CTA reads **"Finish session"** and navigates to `WritingSummary.dc.html`. The header **"Finish"** pill is always available so a learner can end a session early and still view results for the characters completed so far.

---

## 4. Spaced-Repetition Rule

The SRS engine uses a deterministic SM-2–inspired scheduler tuned for Chinese handwriting motor memory, aligned with the four rating outcomes already shown in `WritingRecall.dc.html` (`easy`, `good`, `hard`, `again`).

### 4.1 Signals Captured Per Character

During a session, the app records two sets of signals before computing the character's rating:

- **Trace phase** (visual scaffolding on):
  - `traceMistakes`: total wrong-stroke attempts reported by Hanzi Writer across all attempts on this character in the session.
  - `traceAutoHints`: count of strokes where `showHintAfterMisses: 2` triggered an automatic hint flash.
  - `traceAnimationUsed`: boolean — `true` if the learner tapped **"Show stroke order"** after starting to draw (watching the animation before drawing the first stroke is allowed once without penalty on a brand-new character, or counts as a peek — see Open Questions).
  - `traceRetries`: count of times **"Try again"** was tapped.
- **Recall phase** (primary retrieval signal):
  - `recallMistakes`: **cumulative** wrong-stroke attempts in Recall (if the learner taps **"Start over"** after making mistakes, prior mistakes are retained in `recallMistakes` so restarting cannot game the scheduler).
  - `recallGaveUp`: boolean — `true` if the learner tapped **"I don't remember"**.
  - `recallRetries`: count of times **"Start over"** was tapped.

### 4.2 Mapping Trace + Recall to a Rating

Recall drives the baseline rating; Trace acts as a **scaffolding cap** so that a learner who needed hints or an animation peek in Trace seconds earlier does not get pushed straight to `easy`.

| Rating | Condition | Added to "Review mistakes"? |
|---|---|---|
| **`again`** | `recallGaveUp === true` **OR** `recallMistakes >= 5` | **Yes** (highest priority) |
| **`hard`** | `recallMistakes` is `3` or `4` **OR** (`recallMistakes` is `1` or `2` **AND** Trace needed help: `traceMistakes >= 3` or `traceAutoHints >= 1` or `traceAnimationUsed === true`) | **Yes** |
| **`good`** | (`recallMistakes` is `1` or `2` with clean Trace) **OR** (`recallMistakes === 0` **AND** Trace needed help: `traceMistakes >= 2` or `traceAutoHints >= 1` or `traceAnimationUsed === true` or `recallRetries >= 1`) | No (removes existing mistake flag if present) |
| **`easy`** | `recallMistakes === 0` **AND** `recallGaveUp === false` **AND** `recallRetries === 0` **AND** clean Trace (`traceMistakes <= 1`, `traceAutoHints === 0`, `traceAnimationUsed === false`) | No (removes existing mistake flag if present) |

> **Why Trace caps `easy` → `good`:** Completing Recall with 0 mistakes 10 seconds after watching the stroke animation or receiving auto-hints in Trace reflects short-term working memory, not durable long-term recall. Capping the rating to `good` brings the character back in 2 days instead of 4 to verify real retention.

### 4.3 Interval & Ease Progression

Each character stores `{ reps, intervalDays, easeFactor, lapses, lastRating, nextReviewAt, inMistakesQueue }`, initialized with `reps = 0`, `intervalDays = 0`, `easeFactor = 2.3` (clamped to `[1.3, 2.8]`).

| Rating | First review (`reps === 0`) | Second review (`reps === 1`) | Subsequent reviews (`reps >= 2`) | State updates |
|---|---|---|---|---|
| **`again`** | **1 day** (`Tomorrow`) | **1 day** (`Tomorrow`) | **1 day** (`Tomorrow`) | `reps = 0`, `lapses += 1`, `easeFactor = max(1.3, easeFactor - 0.20)`, `inMistakesQueue = true` |
| **`hard`** | **1 day** (`Tomorrow`) | **1 day** (`Tomorrow`) | `max(1, round(intervalDays * 1.2))` days | `reps = max(1, reps)`, `easeFactor = max(1.3, easeFactor - 0.15)`, `inMistakesQueue = (recallMistakes >= 3)` |
| **`good`** | **2 days** (`In 2 days`) | **6 days** | `round(intervalDays * easeFactor)` days | `reps += 1`, `easeFactor` unchanged, `inMistakesQueue = false` |
| **`easy`** | **4 days** (`In 4 days`) | **10 days** | `round(intervalDays * easeFactor * 1.3)` days | `reps += 1`, `easeFactor = min(2.8, easeFactor + 0.10)`, `inMistakesQueue = false` |

- **Maximum interval cap**: **90 days**. Handwriting motor recall decays faster than reading recognition; capping at 90 days keeps mastered characters fresh.
- **Display labels**: `1 day` → `"Tomorrow"`, `2–13 days` → `"In N days"`, `14–59 days` → `"In N weeks"`, `60–90 days` → `"In N months"`.

### 4.4 Skip-Trace Graduation & Review Queue Priority

- **Skip-Trace for mature characters**: Once a character has `reps >= 2` and `intervalDays >= 6` (status: `mastered`), future scheduled reviews may go straight to **Recall** (`WritingRecall`). If the learner taps **"I don't remember"** or accumulates `>= 3` mistakes, the next review resets to the full **Trace → Recall** pair.
- **Random session selection priority** (for 5 / 10 / 20 characters):
  1. Overdue characters in the current HSK level (most overdue first, up to 60% of the session).
  2. Unseen (`new`) characters from the current HSK level to fill the remaining slots.
  3. If the learner has seen all characters at their level and few are due, pad with the soonest-upcoming characters.

---

## 5. Data Requirements

### 5.1 Static Content Sources

1. **Stroke geometry** — `data/strokes/<char>.json` (bundled locally; 9,574 characters from `hanzi-writer-data` / Make Me a Hanzi, Arphic Public License):
   - `strokes: string[]` — SVG paths in PRC stroke order on a `1024×1024` coordinate space (used both by Hanzi Writer and to render the step-by-step stroke-order strip in `WritingTrace`).
   - `medians: number[][][]` — stroke centre-line polylines used by Hanzi Writer for direction/order validation and animation.
   - `radStrokes?: number[]` — radical stroke indices (optional future highlight).
2. **HSK character dictionary** — app-bundled JSON table keyed by simplified character `char`:
   - `char: string` (e.g. `"环"`)
   - `pinyin: string` — tone-marked pinyin (e.g. `"huán"`)
   - `pinyinAscii: string` — stripped lowercase pinyin for keyboard search (e.g. `"huan"`)
   - `tone: 1 | 2 | 3 | 4 | 5` — tone number used to render labels like `"2nd tone"`
   - `meaning: string` — concise English gloss (e.g. `"ring, surround"`)
   - `exampleWord?: { hanzi: string; pinyin: string; meaning: string }` — disambiguating word shown as `"as in huánjìng"` when helpful for homophones
   - `hskLevel: 1 | 2 | 3 | 4 | 5 | 6` (or up to 9 if HSK 3.0)
   - `strokeCount: number` — cached from `data/strokes/<char>.json` for fast list rendering in `WritingChoose`
   - `audioId: string` — key referencing pre-generated ElevenLabs audio clip

### 5.2 Per-Screen Data Mapping

| Screen | Required Data | Source |
|---|---|---|
| `Writing` | `user.hskLevel`, `selectedSize` (5/10/20), `mistakesDueCount` | User preferences + local SRS store |
| `WritingChoose` | Full HSK character list (`char`, `pinyin`, `pinyinAscii`, `meaning`, `strokeCount`), per-char SRS status (`mistake` \| `due` \| `mastered` \| `new`), `query`, `activeFilter`, `pickedChars[]` | HSK dictionary + local SRS store + view state |
| `WritingReview` | `dueMistakes[]` (characters where `inMistakesQueue` or overdue), `scheduledChars[]` sorted by `nextReviewAt`, `user.hskLevel` | Local SRS store + HSK dictionary |
| `WritingTrace` | Active session queue (`index`, `total`), current character metadata (`char`, `pinyin`, `tone`, `meaning`, `exampleWord`, `audioId`), `data/strokes/<char>.json`, live `traceMistakes`, `traceAutoHints`, `traceAnimationUsed` | Session store + `data/strokes/` + HSK dictionary |
| `WritingRecall` | Active session queue (`index`, `total`), current character metadata (same as Trace, minus stroke strip), `data/strokes/<char>.json`, live `recallMistakes`, `recallGaveUp`, computed preview `nextReviewLabel` | Session store + `data/strokes/` + SRS calculator |
| `WritingSummary` | Completed session records (`char`, `pinyin`, `meaning`, `traceMistakes`, `traceAutoHints`, `traceAnimationUsed`, `recallMistakes`, `recallGaveUp`, `rating`, `nextReviewLabel`, `srsReason`), aggregate counts (`cleanRecallCount`, `backTomorrowCount`, `totalHintsUsed`) | Completed session payload + SRS store |

---

## 6. Adaptation to HSK Level

The learner chooses their HSK level on first launch (and can switch it anytime via the `HSK N` pill in the Writing header):

- **Character pool**: Filters both **Random** sessions and the **Choose** picker to characters introduced at the selected HSK level (with an optional preference for cumulative `HSK 1..N` — see Open Questions).
- **Stroke-order strip layout**: Automatically switches between **1 row** (`<= 8` strokes, common in HSK 1–2 like `一`, `人`, `大`, `好`, `安`) and **2 balanced rows** (`> 8` strokes, common in HSK 3–6 like `解` 13 strokes, `境` 14 strokes, `警` 19 strokes) using `cols = n > 8 ? Math.ceil(n / 2) : n` (already implemented in `WritingTrace.dc.html`).
- **Homophone disambiguation**: Higher HSK levels introduce many same-pinyin characters (e.g. HSK 3 has both `境` *jìng* and `静` *jìng*, `单` *dān* and `担` *dān*). The Trace and Recall prompt card displays an example compound (`· as in ānjìng`) whenever the character has a homophone in the learner's HSK level or when the character is bound (rarely used alone).
- **Recommended default session size**: HSK 1–2 defaults to **5** characters (fast wins with simple 3–8 stroke characters); learners at any level can tap 5, 10, or 20 and the last chosen size is remembered.

---

## 7. Audio Needs

All audio will be generated via the product owner's **ElevenLabs** account (no TTS calls are made in the designs).

| Item | Text Spoken | Voice Type | Speed Variants | Generation Mode | Used On |
|---|---|---|---|---|---|
| **Character pronunciation** | Single Chinese character (e.g. `缘`, `环`, `境`, `选`, `安`) read clearly with distinct tone contour | Native Mandarin (Standard Putonghua), clear neutral studio voice (female or male matching Vocabulary/Listening) | Normal (`1.0x`) required; optional Slow (`0.75x`) on long-press or second tap (useful for tones 2 vs 3) | **Pre-generated** batch per HSK character, bundled or cached locally for offline playback | `WritingTrace` (speaker button, optional auto-play on character load), `WritingRecall` (speaker button) |
| **Example word pronunciation** *(optional enhancement)* | Disambiguating 2-character compound word when shown in the subtitle (e.g. `缘分`, `环境`, `安静`) | Same Mandarin voice as above | Normal (`1.0x`) | **Pre-generated** batch (reusable directly with the **Vocabulary** section's word audio!) | `WritingTrace` / `WritingRecall` (when tapping the example word or second play) |

- **No real-time TTS required** for Writing — the entire HSK character set (~3,000 characters across HSK 1–6) is finite and deterministic, so pre-generating and caching MP3/OPUS clips ensures instant zero-latency playback and full offline support.
- **Tone-accuracy note**: Isolated single Chinese characters can occasionally be misread by TTS when polyphonic (e.g. `行` *xíng* vs *háng*, `乐` *lè* vs *yuè*, `担` *dān* vs *dàn*). Pre-generation should pass SSML/pinyin hints or generate from the target compound and verify polyphonic characters manually.

---

## 8. Edge Cases

| Case | Expected Behavior |
|---|---|
| **First use (0 sessions completed)** | `Writing.dc.html` shows the Random quick-start card ready at 5 characters. Tapping `"Review mistakes"` opens `WritingReview.dc.html` on the **Empty / First-use** state (`Due now (0)`), which explains the 3-step Trace → Recall → Spaced Repetition method and offers direct buttons to start a 5-character session or choose characters. |
| **Empty "Review mistakes" queue (returning user)** | Same clean-slate empty state on `WritingReview.dc.html` (`Due now (0)`), while the `"Scheduled (N)"` tab lets the learner see upcoming review dates and optionally practise tomorrow's characters early. |
| **Empty search / filter in Choose** | Typing a query or picking a filter with 0 matches (e.g. `"Mistakes (0)"` on first use or a typo) displays the inline `"No characters found"` card with a one-tap `"Show all HSK N"` reset button. |
| **0 characters selected in Choose** | Bottom CTA switches to a disabled muted state (`"Select at least 1 character"`) and cannot launch an empty session. |
| **Wrong strokes & repeated mistakes** | In Trace: red status feedback (`Stroke N: check the order and direction`); after 2 misses on the same stroke, Hanzi Writer flashes a green hint stroke. In Recall: red status feedback (`Not that stroke · mistakes: N`) with no hint; tapping `"I don't remember"` reveals the full character in red, sets rating to `again`, and shows `"Next review of X: tomorrow"`. |
| **Ending a session early** | Tapping `"Finish"` in the header of `WritingRecall` (or backing out mid-session) saves SRS progress for characters already completed and opens `WritingSummary` showing only the completed characters (e.g. `2 / 5` completed). If 0 characters were completed, Back returns directly to `Writing.dc.html` without an empty summary. |
| **No network / offline** | Stroke data (`data/strokes/`) and pre-generated audio clips for the user's downloaded HSK pack are cached locally, so Writing works fully offline. If an audio clip is not yet cached offline, the speaker button shows a subtle disabled/muted state with tooltip `"Audio unavailable offline"` while writing continues normally. |
| **Missing stroke JSON for a character** | Only characters present in `data/strokes/` are selectable in the Writing dictionary. If a load error ever occurs at runtime, Hanzi Writer falls back to `"The writing box could not load"` (already present in `WritingTrace` / `WritingRecall`) and offers a `"Skip character"` action so the learner is never stuck. |
| **Very long English meanings** | In `WritingChoose` tiles: single-line `text-overflow: ellipsis` keeps the 3-column grid uniform. In `WritingTrace` and `WritingRecall` prompt cards: meaning wraps up to 2 lines cleanly (clamping at 2 lines or using concise primary glosses `<= 32` chars). |
| **High-stroke characters (17–24+ strokes)** | In `WritingTrace`, the stroke-order strip splits into 2 rows for `> 8` strokes (`Math.ceil(n / 2)` columns). For characters with `> 16` strokes (HSK 5–6, e.g. `警` 19, `囊` 22), the strip should cap columns at 8 per row and allow a 3rd row or compact horizontal scroll so stroke thumbnails stay legible (`>= 32px`). |
| **Polyphonic characters (多音字)** | Characters with multiple readings (e.g. `担` *dān* in 担心 vs *dàn* in 扁担) are displayed with the specific pinyin, tone, meaning, and example word corresponding to the target HSK level's vocabulary entry. |

---

## 9. Open Questions for the Product Owner

1. **HSK standard (HSK 2.0 vs HSK 3.0) & `缘` level**:
   - The approved `Writing.dc.html` displays **HSK 3** with 16 HSK 3 characters (`环 境 解 决 选 择 安 静 简 单 变 化 遇 照 顾 担`), while `WritingTrace.dc.html` and `WritingRecall.dc.html` use `缘` (*yuán*, as in *yuánfèn*), which is HSK 5/6 in HSK 2.0 (and HSK 4 in HSK 3.0). Should the app target **HSK 2.0** (levels 1–6) or **HSK 3.0** (levels 1–9), and should `WritingSummary` use `缘` solely for prototype continuity until real data is wired?
2. **Cumulative vs exact HSK pool**:
   - When a learner selects HSK 3, should **Random** and **Choose** pull only new HSK 3 characters (~300 characters) or cumulative HSK 1–3 (~600 characters) with a level-filter toggle?
3. **First-time "Show stroke order" penalty**:
   - In Trace, if a learner watches `"Show stroke order"` *before* drawing their first stroke on a brand-new character, should that count as a hint (capping SRS at `good`), or only count as a hint if used *after* making a mistake?
4. **Simplified only vs Traditional option**:
   - `data/strokes/` already contains both simplified and traditional characters (9,574 files). Should Writing remain Simplified-only for v1, or plan a Simplified/Traditional setting?
5. **Hanzi Writer strictness (`leniency`)**:
   - Beginners on small phone screens often struggle with strict stroke matching on short dots (`丶`) and hooks (`亅`). Should HSK 1–2 use a slightly higher Hanzi Writer `leniency` (e.g. `1.2`) and tighten toward `1.0` at higher levels?
6. **Audio scope (character vs compound)**:
   - Should the speaker button in Trace/Recall play only the single character (`yuán`), or play the character followed by the example compound (`yuán · yuánfèn`) to help disambiguate homophones?

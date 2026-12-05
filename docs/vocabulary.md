# Vocabulary (`词汇 · cíhuì`) — Design & Product Spec

## 1. Purpose & Section Boundaries

**Vocabulary** is the Home tile at top right (blue `#2F7CC4`, gradient `#EAF6FF -> #CFE6FA`). Its job is **discovering new Chinese words** at the learner's HSK level and **retaining them long-term through spaced repetition**.

Clear boundaries with sibling sections:
- **Vocabulary vs. Test Me:** Vocabulary is a low-pressure *learning and review* space. There are no grades, percentages, timers, or pass/fail scores. Learners self-rate how easily they recalled a word so the scheduler knows when to bring it back. Formal assessment and quizzes live in **Test Me**.
- **Vocabulary vs. Writing:** Vocabulary focuses on **word recognition, pronunciation, meaning, measure words, and usage in context**. Stroke-by-stroke character production lives in **Writing**. Both sections share the same spaced-repetition pacing model, while storing separate per-skill progress (recognizing a word does not imply being able to handwrite it from memory).

---

## 2. Learning Method & Rationale

Chinese vocabulary acquisition fails when learners treat words as isolated translation pairs. This section uses a **two-stage learning loop** grounded in cognitive science and Chinese pedagogy:

1. **Stage 1 — Rich First-Encounter Discovery (`VocabularyLearn`):**
   New words are never tested blind. On first encounter, the learner sees the full word card: simplified hanzi (`Noto Sans SC` for crisp, non-cursive legibility), pinyin with tone marks, English meaning, part of speech, **measure word** where relevant (e.g., `本 běn` for `字典`, `张 zhāng` for `地图`, `把 bǎ` for `伞`), normal and slow (`0.75×`) audio, a **character breakdown** showing each morpheme's literal meaning (e.g., `字` character + `典` canon → `字典` dictionary), and an **HSK-appropriate example sentence** with pinyin, English translation, and sentence audio. Character breakdowns leverage the high semantic transparency of Chinese compound words, turning rote memorization into structured understanding.

2. **Stage 2 — Active-Recall Review with Honest Self-Rating (`VocabularyReview`):**
   Once a word enters the learner's review queue, it returns right before the learner is expected to forget it. The card opens on the **Front (recall prompt)** showing only the hanzi—with optional `Listen` and `Pinyin hint` helpers so beginners aren't blocked by character recognition alone. After retrieving the meaning mentally, the learner taps **Show answer**, checks their recall against the full card and example sentence, and selects one of four self-ratings (**Again**, **Hard**, **Good**, **Easy**) that directly set the next review date.

3. **Transparent Reinforcement (`VocabularySummary`):**
   Sessions end with a calm summary showing the self-rating distribution and a clear **"Coming back next"** schedule (Tomorrow / In 2–4 days / In 1+ week), reinforcing *why* self-rating matters without turning review into a scored exam.

---

## 3. Spaced-Repetition Rule (Consistent with Writing)

Both **Writing** (`WritingRecall.dc.html`) and **Vocabulary** follow the same principle: *"each item comes back sooner or later depending on how it went."* Vocabulary uses a lightweight, transparent **modified SM-2 scheduler** whose first-review intervals match `WritingRecall.dc.html` verbatim (`Easy → 4 days`, `Good → 2 days`, `Hard → tomorrow`, `Again → tomorrow` after in-session retry).

### Card State Fields
Each `(userId, wordId)` record stores:
- `state`: `'new' | 'learning' | 'review' | 'mastered'`
- `intervalDays`: integer (`0` for new)
- `ease`: float, initialized to `2.3`, clamped to `[1.3, 2.8]`
- `reps`: integer count of consecutive successful reviews (`Good` or `Easy`)
- `lapses`: integer count of `Again` ratings
- `dueAt`: ISO timestamp (day-aligned to the learner's local 04:00 study-day boundary)

### Scheduling Rules

1. **Leaving Discovery (`VocabularyLearn`):**
   - **Add to review:** `state = 'learning'`, `reps = 0`, `intervalDays = 1` → first review **tomorrow**.
   - **Already know:** `state = 'review'`, `reps = 2`, `intervalDays = 4` → verification check **in 4 days**.

2. **Self-Rating During Review (`VocabularyReview`):**
   Each rating button previews its exact computed interval on the button face:

   | Rating | Meaning | First Review (`reps = 0`) | Subsequent Reviews (`reps >= 1`) | Ease Update |
   |---|---|---|---|---|
   | **Again** | Did not remember | Re-queued **in 10 min** (same session), then **tomorrow** (`1d`) | Re-queued **in 10 min** (same session), then `reps = 0`, `intervalDays = 1` (**tomorrow**), `lapses += 1` | `max(1.3, ease - 0.20)` |
   | **Hard** | Remembered with effort or needed hint | **1 day** (tomorrow) | `max(1, round(intervalDays * 1.2))` | `max(1.3, ease - 0.15)` |
   | **Good** | Remembered accurately | **2 days** (`reps = 1`: **4 days**) | `round(intervalDays * ease)` | unchanged |
   | **Easy** | Instant, effortless recall | **4 days** | `round(intervalDays * ease * 1.3)` | `min(2.8, ease + 0.15)` |

   - **In-session re-queuing for `Again`:** A word rated `Again` is inserted back into the active session queue (after 3–4 cards or 10 minutes, whichever comes first) so the learner finishes the session with at least one successful recall before the word is scheduled for tomorrow.
   - **Mastery threshold:** A word moves to `state = 'mastered'` when `intervalDays >= 21` and `reps >= 4`. Mastered words still return on their scheduled long intervals; a lapse (`Again`) moves a mastered word back to `'learning'`.
   - **Maximum interval cap:** `180` days (6 months) so rarely seen words still get an occasional refresh.
   - **Shared engine with Writing:** Writing and Vocabulary can share the exact same SRS calculation function (`nextSchedule(record, rating)`), with Writing deriving the rating automatically from stroke mistakes (`0` mistakes → `easy`, `1–2` → `good`, `3+` → `hard`, give up → `again`) while Vocabulary takes the learner's explicit self-rating.

---

## 4. Screens & Navigation Flow

All screens are `390 × 844` mobile layouts using the Vocabulary blue palette (`#2F7CC4` accents, `#256DB0` high-contrast primary buttons, `#1E5C99` readable blue text, `#EAF6FF -> #CFE6FA` gradient background, white 22–26px rounded cards).

```
Main.dc.html (Home)
   └──▶ Vocabulary.dc.html (Entry: Today | Browse)
           ├── "Start review" ─────────▶ VocabularyReview.dc.html ──▶ VocabularySummary.dc.html
           ├── "Learn 5 new words" ────▶ VocabularyLearn.dc.html  ──▶ VocabularySummary.dc.html
           └── Browse word row tap ────▶ VocabularyLearn.dc.html
```

### 4.1 `design/Vocabulary.dc.html` — Entry Screen
- **Header:** 44px round white back button linking to `Main.dc.html`, section title (`词汇 · cíhuì` / `Vocabulary`), and interactive `HSK 3 ▾` level selector pill (opens an inline menu for HSK 1–6).
- **Segmented Tabs (`Today` | `Browse`):**
  - **Today tab (default):**
    1. **Review due words** hero card: shows due count badge, overdue vs. due-today breakdown pills, estimated time, and primary `Start review` CTA → `VocabularyReview.dc.html`.
    2. **Today's new words** card: shows daily goal (`0 / 5`), 5 compact preview chips of today's new words (hanzi + pinyin), and `Learn 5 new words` CTA → `VocabularyLearn.dc.html`.
    3. **HSK word list progress** card: segmented bar (`mastered` green, `learning` blue, `new` pale blue-gray) with counts.
  - **Browse tab:**
    - Search bar (`Search hanzi, pinyin or meaning`).
    - Horizontal topic/list filter pills (`All HSK 3`, `Daily life`, `Travel`, `Work & study`, `Nature`).
    - Scrollable word list: each row shows hanzi, pinyin, meaning (plus measure word when relevant), SRS status pill (`Due`, `Learning`, `Mastered`, `New`), and a 44×44px quick-play audio button. Tapping a word opens `VocabularyLearn.dc.html` for that word.

### 4.2 `design/VocabularyLearn.dc.html` — New Word Discovery Card
- **Header:** Back button → `Vocabulary.dc.html`, `NEW WORDS` label, progress counter (`1 / 5`) and bar.
- **Word Card:**
  - Badges: HSK level, part of speech, and **Measure word** badge (conditionally rendered only when relevant, e.g., shown for `字典`, hidden for `方便`).
  - Centered large hanzi (`52px`, `Noto Sans SC`), pinyin with tone marks, English meaning.
  - Dual audio controls: `Listen` (normal 1.0×) and `0.75× Slow`.
  - **Character breakdown** box showing each character's pinyin and literal gloss.
  - **Example sentence** with target word highlighted in blue, pinyin with tone marks, English translation, and 44×44px sentence audio button.
- **Schedule banner:** explains when the word will return (`First review tomorrow · Already know checks in 4 days`).
- **Footer actions:** `Already know` (4-day interval) and `Add to review` (tomorrow); stepping through the 5 sample words leads to `Finish session` → `VocabularySummary.dc.html`.

### 4.3 `design/VocabularyReview.dc.html` — Spaced-Repetition Review & Self-Rating
- **Header:** Back button → `Vocabulary.dc.html`, `SPACED REVIEW` label, progress counter and bar.
- **Two-phase card interaction:**
  - **Phase 1 — Front (Recall Prompt):** Shows `Due today` / `Overdue` badge, `HSK 3` tag, large centered hanzi (`64px`), optional `Listen` and `Pinyin hint` helper pills (both 44px tall), and full-width `Show answer` CTA.
  - **Phase 2 — Back (Revealed Answer + Self-Rating):** Shows due badge, part of speech, measure word (when relevant), hanzi + pinyin, normal & `0.75×` audio buttons, English meaning, concise character breakdown line, and example sentence with audio. Below the card sits the 4-button **Self-Rating bar** (`Again`, `Hard`, `Good`, `Easy`) with each button displaying its exact next interval.
  - *Design-canvas note:* Card 1 defaults to Phase 2 so the self-rating bar is immediately visible on the static artboard; tapping `Front` flips Card 1 to Phase 1, and rating Card 1 advances to Cards 2–5 starting on Phase 1 so the full recall-then-rate loop is interactive.
- **Completion:** Rating the final card shows a completion state linking to `VocabularySummary.dc.html` (and `End session & view summary` allows finishing early).

### 4.4 `design/VocabularySummary.dc.html` — Session Summary
- **Header:** Back button → `Vocabulary.dc.html`, `SESSION SUMMARY`, completed green progress bar (`12 / 12`).
- **Hero Completion Card:** Calm confirmation (`Well done!`, count + duration) and 4-tile self-rating breakdown (`Again`, `Hard`, `Good`, `Easy`)—no percentage grade.
- **Coming Back Next Card:** Groups the session's words into three upcoming review windows (`Tomorrow`, `In 2–4 days`, `In 1+ week`).
- **Words in This Session Card:** Scrollable list of words studied with their new next-review pill, filterable by `All` vs `Soonest`.
- **Footer Actions:** `Back to Vocabulary` → `Vocabulary.dc.html` (primary) and `Learn 5 new words` → `VocabularyLearn.dc.html` (secondary).

---

## 5. Data Requirements

| Screen | Data Needed | Fields | Source |
|---|---|---|---|
| `Vocabulary` (Today) | Level metadata & summary | `hskLevel`, `totalWords`, `dueCount`, `overdueCount`, `masteredCount`, `learningCount`, `dailyNewGoal`, `dailyNewDone`, `todayNewWords[5]` (`id`, `hanzi`, `pinyin`) | Local bundled HSK lexicon + local SRS database (SQLite / IndexedDB) |
| `Vocabulary` (Browse) | Filterable word catalog | `id`, `hanzi`, `pinyin`, `meaning`, `measureWord?`, `hskLevel`, `topics[]`, `srsState` (`new`/`learning`/`due`/`mastered`), `audioWordUrl` | Local bundled HSK lexicon joined with user SRS state |
| `VocabularyLearn` | Full word card entry | `id`, `hanzi`, `pinyin`, `meaning`, `partOfSpeech`, `measureWord?` (`hanzi`, `pinyin`), `hskLevel`, `characters[]` (`char`, `pinyin`, `gloss`), `example` (`chinese`, `targetRange`, `pinyin`, `english`, `audioUrl`), `audioNormalUrl`, `audioSlowUrl` | Local bundled HSK lexicon + cached audio assets |
| `VocabularyReview` | Due review queue + SRS state | Full word card entry (above) + `srs` (`state`, `intervalDays`, `ease`, `reps`, `lapses`, `dueAt`, `daysOverdue`) + precomputed `previewIntervals` (`again`, `hard`, `good`, `easy`) | Local SRS database query (`dueAt <= now`, ordered overdue-first, then oldest due) |
| `VocabularySummary` | Completed session log | `sessionType` (`review`/`learn`), `durationSec`, `countsByRating` (`again`, `hard`, `good`, `easy`), `upcomingBuckets` (`tomorrow`, `days2to4`, `weekPlus`), `reviewedItems[]` (`wordId`, `hanzi`, `pinyin`, `meaning`, `measureWord?`, `rating`, `nextIntervalLabel`) | In-memory session record persisted to local study-history table on completion |

---

## 6. Adaptation to HSK Level

Every part of Vocabulary adapts automatically to the learner's selected HSK level (HSK 1–6):

- **Word list & progression:** Only words from the active HSK level are queued for daily discovery. Changing levels via the header pill switches the Browse list, progress bar, and new-word queue; due reviews from lower HSK levels can optionally remain in the review queue so previously learned words don't decay.
- **Example sentence constraint:** Example sentences for an HSK *N* word should use only vocabulary from HSK `1..N` (plus proper nouns/names) so the learner can actually read the sentence without tripping over unfamiliar words.
- **Pinyin scaffolding on Review Front:**
  - **HSK 1–2:** `Pinyin hint` button is prominent and optionally auto-enabled in settings for absolute beginners transitioning from pinyin to hanzi.
  - **HSK 3–4:** Review front shows hanzi only by default; `Pinyin hint` and `Listen` remain one tap away (using a hint nudges the learner gently toward `Hard` rather than `Easy`).
  - **HSK 5–6:** Review front shows hanzi only; character breakdown stays useful for formal two-character compounds and four-character idioms (`chéngyǔ`), and example sentences include register notes (formal/written vs. spoken) where helpful.
- **Measure words:** Shown prominently for concrete nouns across HSK 1–4 (where measure words are high-leverage and often non-`个`, such as `本`, `张`, `把`, `条`, `件`). Omitted cleanly for verbs, adjectives, adverbs, and abstract nouns without a specific classifier.
- **Daily new-word default:** Scales sensibly by level (default `5/day` for HSK 1–3, configurable up to `10–20/day` for HSK 4–6 where word lists grow to 600–2,500+ words).

---

## 7. Audio Needs

All audio will be produced from the product owner's **ElevenLabs** account. No audio is generated by this design spec; the controls in the UI (`Listen`, `0.75× Slow`, example-sentence play button, Browse row play button) map to the following asset plan:

| Audio Item | Exact Text Spoken | Voice Type | Speed Variants | Generation Strategy |
|---|---|---|---|---|
| **Isolated word pronunciation** | The vocabulary word's Simplified Chinese text (e.g., `字典`, `决定`, `地图`, `伞`) | Native Standard Mandarin (`普通话`), clear studio diction; female default (optional male alternation across words for ear training—see Open Questions) | **Normal (`1.0×`)** and **Slow (`0.75×`)** — preferably pre-generated at slow natural articulation (or client-side `0.75×` pitch-preserved playback if generating 1× only) | **Pre-generated** offline in batch for the HSK lexicon, stored as compressed MP3/AAC files keyed by `wordId` + `speed`, cached on-device per HSK level |
| **Example sentence audio** | The full Chinese example sentence for each word (e.g., `我买了一本新的汉语字典。`, `请帮我拿一下那张地图。`) | Same native Standard Mandarin voice profile, natural conversational prosody | **Normal (`1.0×`)** (client-side `0.75×` optional if needed later) | **Pre-generated** offline in batch, keyed by `wordId` + `exampleId`, streamed on demand and cached locally after first play |

**Playback UX rules:**
- Tapping any audio button stops any currently playing clip and highlights the active button (`Playing…` / solid blue fill) until playback finishes.
- Audio never auto-plays unexpectedly on `Browse` or on the `Review` front (unless the user enables auto-play in settings), so learners can study silently in public.

---

## 8. Edge Cases

1. **First use (new learner, zero reviews):**
   - On `Vocabulary.dc.html` (`Today` tab), when `dueCount === 0` and `startedCount === 0`, the **Today's new words** card promotes to the primary (top) hero card with the solid `#256DB0` CTA (`Start your first 5 words`), and the `Review due words` card is replaced by a subtle info card: *"Your review queue starts tomorrow once you learn your first words."*
2. **Empty state (all caught up for today):**
   - When `dueCount === 0` and today's 5 new words are finished, the Today tab shows a calm caught-up state (`All caught up for today! · Next review: 8 words tomorrow`) with two gentle options: `Learn 5 extra words` or `Browse HSK 3 list`.
3. **Repeated `Again` ratings ("leech" words):**
   - Within a single session, if a learner taps `Again` on the same word 3 times, the card stays in the session only once more (max 3 retries per session) and automatically shows the character breakdown & audio tip so it never creates an infinite frustration loop.
   - Across sessions, if `lapses >= 6`, flag the word quietly as `"Tricky word"` in Browse so the learner can revisit it in `VocabularyLearn` (or practise writing it in `Writing`).
4. **Large overdue backlog (returning after weeks away):**
   - Cap a single review session at **20 cards** by default (showing e.g. `20 of 84 overdue — let's take it 20 at a time`) so a returning learner isn't intimidated by a giant queue. Overdue cards are ordered newest-lapsed / shortest-interval first so easy wins build momentum.
5. **No network / offline mode:**
   - All text data (HSK word lists, pinyin, meanings, breakdowns, example sentences) and the SRS database live **100% on-device**, so discovering, reviewing, and rating work completely offline.
   - Audio assets for the learner's active HSK level are downloaded in the background on Wi-Fi; if an audio clip isn't cached while offline, tapping play displays a non-blocking subtle toast (`Audio unavailable offline`) rather than an error modal.
6. **Very long words, 4-character idioms (`chéngyǔ`), and long example sentences:**
   - Word card hanzi scales down gracefully by character count: `1–2 chars → 52px`, `3 chars → 44px`, `4+ chars (chéngyǔ / phrases) → 36px` with wrapping allowed if ever needed.
   - Character breakdown grid switches from 2 columns to 2×2 (for 4-char words) or a compact horizontal row so the card still fits inside `390 × 844` (with internal card scroll as a safety fallback on smaller devices).
   - Example sentences wrap naturally to 2–3 lines without truncation; Browse rows truncate very long English glosses cleanly with `text-overflow: ellipsis`.
7. **Words with multiple parts of speech or measure words:**
   - Show the primary POS (or `verb / noun` when both are common at that HSK level, e.g., `决定`, `习惯`).
   - Show the single most common measure word on the card (`mw: 张 zhāng`), and omit the measure word pill completely when not applicable (verbs, adjectives, adverbs, particles).
8. **Leaving mid-session:**
   - Every rating is persisted immediately as the learner taps `Again` / `Hard` / `Good` / `Easy`. Tapping the header Back button returns to `Vocabulary.dc.html` without losing any progress already rated; remaining cards stay in the due queue.

---

## 9. Open Questions for the Product Owner

1. **HSK 2.0 vs. HSK 3.0 word lists:** The mockups use HSK 2.0 word counts (HSK 1: 150, HSK 2: 150, HSK 3: 300, etc.) and words common to HSK 3. Should the app ship with **HSK 2.0 (6 levels)**, **HSK 3.0 (Bands 1–9)**, or let learners choose?
2. **Citation tones vs. spoken tone sandhi in pinyin:** Existing screens (`Main.dc.html`: `你好 · nǐ hǎo`) display lexical/citation tones. Should example sentences keep citation tones for `一` (`yī běn`) and `不` (`bùyòng`), or display spoken sandhi tones (`yì běn`, `búyòng`)? (Audio will naturally speak with real tone sandhi either way.)
3. **ElevenLabs voice variety & slow speed:** Should all Vocabulary audio use one consistent Mandarin voice, or alternate between a female and male voice for listening variety? And for `0.75× Slow`, do you want a separately pre-generated slow ElevenLabs file per word (more natural articulation) or client-side `0.75×` playback of the `1.0×` file (half the audio storage/generation cost)?
4. **Cross-section link to Writing:** On `VocabularySummary.dc.html` or the Word Card, would you like a direct shortcut such as *"Practise writing these characters"* that deep-links into `WritingTrace.dc.html` pre-loaded with the characters just studied?
5. **Cross-level review queue:** When a learner moves up from HSK 2 to HSK 3, should due reviews from HSK 1–2 automatically stay mixed into their daily Vocabulary review queue, or should each HSK level have an isolated queue?
6. **Daily new-word cap & session size:** Is `5 new words / day` and a `20-word` review session cap the right default, and should learners be able to customize both in Profile/Settings?

# Vocabulary (`词汇 · cíhuì`) — Design & Product Spec

## 1. Purpose & Section Boundaries

**Vocabulary** is the Home tile at top right (blue `#2F7CC4`, gradient `#EAF6FF -> #CFE6FA`). Its job is **discovering new Chinese words** at the learner's HSK level (or saved from other sections) and **retaining them long-term through spaced repetition**.

Clear boundaries with sibling sections:
- **Vocabulary vs. Test Me:** Vocabulary is a low-pressure *learning and review* space. There are no grades, percentages, timers, or pass/fail scores. Learners self-rate how easily they recalled a word so the scheduler knows when to bring it back. Formal assessment, quizzes, and sentence/listening retests live in **Test Me**.
- **Vocabulary vs. Writing:** Vocabulary focuses on **word recognition, pronunciation, meaning, measure words, and usage in context**. Stroke-by-stroke character production and character review live in **Writing**.
- **Cross-section "Save to Vocabulary" contract:** Vocabulary is the receiving end for **words** saved via `"Save to Vocabulary"` from **Talk To Me** session feedback and **Test Me** word (meaning or pinyin) questions. Saved words land in the **Saved** list on `Vocabulary.dc.html`, keep their own HSK badge even if above the learner's active HSK level (e.g., `辣 · là · HSK 4` while studying HSK 3), and start as new items (`reps = 0`). Characters missed in Writing stay in Writing's review list, and sentence/grammar or listening questions from Test Me stay in Test Me's **"Retest missed"** list.

---

## 2. Learning Method & Rationale

Chinese vocabulary acquisition fails when learners treat words as isolated translation pairs. This section uses a **two-stage learning loop** grounded in cognitive science and Chinese pedagogy:

1. **Stage 1 — Rich First-Encounter Discovery (`VocabularyLearn`):**
   New words are never tested blind. On first encounter, the learner sees the full word card: simplified hanzi (`Noto Sans SC` for crisp, non-cursive legibility), tone-marked pinyin, English meaning, part of speech, **measure word** only when the word really takes a specific classifier (e.g., `本 běn` for `字典`, `张 zhāng` for `地图`, `把 bǎ` for `伞`), normal and slow (`0.75×`) audio, a **character breakdown** showing each morpheme's pinyin and literal meaning (e.g., `字` character + `典` canon, book → `字典` dictionary; shared morphemes use consistent glosses such as `决 jué` = `decide`), and an **HSK-appropriate example sentence** with tone-marked pinyin, English translation, and sentence audio.

2. **Stage 2 — Active-Recall Review with Honest Self-Rating (`VocabularyReview`):**
   Once a word enters the learner's review queue, it returns right before the learner is expected to forget it. The card opens on the **Front (recall prompt)** showing only the hanzi—hiding pinyin is the recall exercise, while optional `Listen` and `Pinyin hint` helpers ensure beginners aren't blocked. After retrieving the meaning mentally, the learner taps **Show answer**, checks their recall against the full card and example sentence, and selects one of four self-ratings (**Again**, **Hard**, **Good**, **Easy**) that set the next review interval.

3. **Transparent Reinforcement (`VocabularySummary`):**
   Sessions end with a calm summary showing the self-rating distribution and a clear **"Coming back next"** schedule (`Tomorrow` / `In 2–6 days` / `In 1+ week`), reinforcing *why* self-rating matters without turning review into a scored exam.

---

## 3. Spaced-Repetition Rule

Vocabulary uses the app's single shared spaced-repetition rule defined in **`docs/srs.md`** (state fields `reps`, `intervalDays`, `ease`, `lapses`; interval formulas; `180`-day cap; mastery at `intervalDays >= 21`; and mistakes-queue behavior for `Again`/`Hard`). Do not duplicate or diverge from those formulas here.

Vocabulary-specific interaction rules on top of `docs/srs.md`:
- **How Vocabulary picks the rating:** The learner self-rates (`Again`, `Hard`, `Good`, `Easy`) on the back of each card in `VocabularyReview`. Every rating button previews the exact interval produced by `docs/srs.md`.
- **In-session re-queuing for `Again`:** Per `docs/srs.md`, rating a card `Again` schedules its next review for `1 day` AND re-inserts the card later in the same session (after 3 more cards, or at the end of the session if fewer than 3 cards remain), capped at 3 retries per word per session so the learner never gets trapped in an infinite loop. Re-queuing does not change its `1 day` schedule.
- **Entering SRS from Discovery (`VocabularyLearn`):**
  - **Add to review:** Enters the review queue as a new item (`reps = 0`, `intervalDays = 1`, `ease = 2.5`) due **tomorrow**.
  - **Already know:** Enters the review queue with an initial check-in (`reps = 1`, `intervalDays = 4`, `ease = 2.5`) due **in 4 days** (equivalent to rating a new item `Easy` in `docs/srs.md`).
- **Entering SRS from Saved words:** Words saved from Talk To Me or Test Me start as new items (`reps = 0`, `intervalDays = 0`, `ease = 2.5`) in the **Saved** list until the learner studies them in `VocabularyLearn` (or taps `Add to review` / `Already know`).

---

## 4. Screens & Navigation Flow

All screens are `390 × 844` mobile layouts using the Vocabulary blue palette (`#2F7CC4` accents, `#256DB0` high-contrast primary buttons, `#1E5C99` readable blue text, `#EAF6FF -> #CFE6FA` gradient background, white 20–26px rounded cards, all tap targets ≥ 44px, WCAG AA contrast).

```
Main.dc.html (Home)
   └──▶ Vocabulary.dc.html (Entry: Today | Saved | Browse)
           ├── "Start review" ─────────▶ VocabularyReview.dc.html ──▶ VocabularySummary.dc.html
           ├── "Learn 5 new words" ────▶ VocabularyLearn.dc.html  ──▶ VocabularySummary.dc.html
           ├── Saved word / CTA tap ───▶ VocabularyLearn.dc.html
           └── Browse word row tap ────▶ VocabularyLearn.dc.html
```

### 4.1 `design/Vocabulary.dc.html` — Entry Screen
- **Header:** 44px round white back button linking to `Main.dc.html`, section title (`词汇 · cíhuì` / `Vocabulary`), and interactive `HSK 3 ▾` level selector pill opening a 7-item menu for **HSK 1, 2, 3, 4, 5, 6, and 7–9** with cumulative word counts (`300`, `500`, `1,000`, `2,000`, `3,600`, `5,400`, `11,000`).
- **Segmented Tabs (`Today` | `Saved` | `Browse`):**
  - **Today tab (default):**
    1. **Review due words** hero card: shows due count badge, overdue vs. due-today pills, dynamically computed time estimate (`~Math.max(1, Math.round(due / 3)) min`), and primary `Start review` CTA → `VocabularyReview.dc.html`. (HSK 3 default shows `5 DUE`: `1 overdue`, `4 due today`, `~2 min`, matching the 5 cards in `VocabularyReview` and `VocabularySummary`.)
    2. **Today's new words** card: shows daily goal (`0 / 5`), 5 preview chips sourced from `data/hsk/2025/` for the active HSK level (hanzi + tone-marked pinyin), and `Learn 5 new words` CTA → `VocabularyLearn.dc.html`.
    3. **Saved words banner:** compact interactive card showing the count of saved words from Talk To Me & Test Me (including out-of-level preview such as `辣 (là) HSK 4`); tapping switches straight to the **Saved** tab.
    4. **HSK word list progress** card: cumulative progress bar (`mastered` green, `learning` blue, `new` pale blue-gray) out of the active level's cumulative total (e.g., `516 / 1,000` for HSK 3).
  - **Saved tab:**
    - Explains that words saved from Talk To Me and Test Me keep their own HSK badge even above the active level and start as `New` items.
    - Source filter pills (`All`, `Talk To Me`, `Test Me`).
    - Scrollable list of saved words (e.g., `辣 · là · HSK 4`, `菜单 · càidān · HSK 3`, `碗 · wǎn · HSK 3` from Talk To Me; `干净 · gānjìng · HSK 3` from Test Me), each displaying its own HSK badge (amber-highlighted when above the learner's active level), source tag, `New` status badge, and 44×44px audio button. Tapping a row or the `Learn N saved words` CTA opens `VocabularyLearn.dc.html`.
  - **Browse tab:**
    - Functional search bar (`Search hanzi, pinyin or meaning`) with clear button (`×`), matching hanzi, tone-marked pinyin, ASCII tone-stripped pinyin, and English meaning, plus an empty-search state with a `Show all` reset button.
    - Horizontal topic filter pills (`All HSK N`, `Daily life`, `Travel`, `Work & study`, `Nature`).
    - Level-aware scrollable word list keyed to the active HSK level (HSK 1 through HSK 7–9, every word verified in `data/hsk/2025/`). Each row shows hanzi, tone-marked pinyin, English meaning (plus specific measure word only when applicable), SRS status pill (`Due`, `Learning`, `Mastered`, `New`), and a 44×44px quick-play audio button.

### 4.2 `design/VocabularyLearn.dc.html` — New Word Discovery Card
- **Header:** Back button → `Vocabulary.dc.html`, `NEW WORDS` label, progress counter (`1 / 5`) and bar.
- **Word Card:**
  - Badges: word's own HSK level badge (e.g. `HSK 3`, or `HSK 4` when studying a saved word like `辣`), part of speech, and **Measure word** badge rendered only when the word takes a specific classifier (shown for `字典` → `本 (běn)`; omitted for `决定`, `环境`, `方便`, `习惯`).
  - Centered large hanzi (`52px`, `Noto Sans SC`), tone-marked pinyin, English meaning.
  - Dual audio controls: `Listen` (normal 1.0×) and `0.75× Slow`.
  - **Character breakdown** box showing each character's pinyin and literal gloss (e.g., `决 jué` = `decide`).
  - **Example sentence** using only HSK 1..N words from `data/hsk/2025/`, with target word highlighted in blue, tone-marked pinyin, English translation, and 44×44px sentence audio button.
- **Schedule / Action banner:** Shows the default schedule hint (`First review tomorrow · Already know checks in 4 days`). After advancing past a word, names the previous word with pinyin (e.g., `字典 (zìdiǎn) added to review · returns tomorrow`) and provides a 44×44px dismiss button (`×`) so it never reads as applying to the newly shown card.
- **Footer actions:** `Already know` (4-day interval) and `Add to review` (tomorrow); stepping through the 5 sample words leads to `Finish session` → `VocabularySummary.dc.html`.

### 4.3 `design/VocabularyReview.dc.html` — Spaced-Repetition Review & Self-Rating
- **Header:** Back button → `Vocabulary.dc.html`, `SPACED REVIEW` label, progress counter (`1 / 5`, plus `· Retry` when re-reviewing an `Again` card) and bar.
- **Dismissible feedback toast:** Confirms the previous rating with hanzi + tone-marked pinyin and next review interval.
- **Two-phase card interaction:**
  - **Phase 1 — Front (Recall Prompt):** Shows `Due today` / `Overdue · 2d` / `Retry · Again` badge, word's HSK tag, large centered hanzi (`64px`), optional `Listen` and `Pinyin hint` helper pills (both 44px tall), and full-width `Show answer` CTA.
  - **Phase 2 — Back (Revealed Answer + Self-Rating):** Shows due/retry badge, part of speech, measure word only when applicable (`张 zhāng` for `地图`, `把 bǎ` for `伞`; omitted for `选择`, `解决`, `简单`), hanzi + pinyin, normal & `0.75×` audio buttons, English meaning, concise character breakdown line, and example sentence with audio. Below the card sits the 4-button **Self-Rating bar** (`Again`, `Hard`, `Good`, `Easy`) displaying exact intervals from `docs/srs.md` worked examples (`1 day / 1 day / 2 days / 4 days`, `1 day / 3 days / 5 days / 7 days`, `1 day / 5 days / 10 days / 13 days`, `1 day / 12 days / 24 days / 31 days`).
  - **Live `Again` re-queuing:** Rating `Again` re-inserts the card 3 cards later in the active queue (up to 3 retries per session) while keeping its `1 day` scheduled interval.
  - *Design-canvas note:* Card 1 defaults to Phase 2 so the self-rating bar is immediately visible on the static artboard; tapping `Front` flips Card 1 to Phase 1, and rating Card 1 advances to the remaining cards starting on Phase 1.
- **Completion:** Rating all 5 words shows a completion state linking to `VocabularySummary.dc.html` (and `End session & view summary` allows finishing early).

### 4.4 `design/VocabularySummary.dc.html` — Session Summary
- **Header:** Back button → `Vocabulary.dc.html`, `SESSION SUMMARY`, completed green progress bar (`5 / 5`).
- **Hero Completion Card:** Calm confirmation (`Well done!`, `5 HSK 3 words reviewed · 2 min`) and 4-tile self-rating breakdown (`1 Again`, `1 Hard`, `2 Good`, `1 Easy`)—no percentage grade.
- **Coming Back Next Card:** Groups the 5 reviewed words into three upcoming windows (`2 words Tomorrow`, `1 word In 2–6 days`, `2 words In 1+ week`), matching the `docs/srs.md` intervals of the exact 5 cards from `VocabularyReview`.
- **Words in This Session Card:** Lists all 5 words studied (`伞`, `地图`, `选择`, `解决`, `简单`) with their exact next-review pills (`Tomorrow`, `Tomorrow`, `In 5 days`, `In 10 days`, `In 31 days`), filterable by `All (5)` vs `Soonest (2)`.
- **Footer Actions:** `Back to Vocabulary` → `Vocabulary.dc.html` (primary) and `Learn 5 new words` → `VocabularyLearn.dc.html` (secondary).

---

## 5. Data Requirements

All HSK word lists come from **`data/hsk/2025/`** (`hsk1.json` … `hsk6.json`, `hsk7-9.json`), following the HSK 3.0 (2025) syllabus.

| Screen | Data Needed | Fields | Source |
|---|---|---|---|
| `Vocabulary` (Today) | Level metadata & summary | `hskLevel` (`'1'..'6' \| '7-9'`), `cumulativeWordCount`, `dueCount`, `overdueCount`, `masteredCount`, `learningCount`, `dailyNewGoal`, `dailyNewDone`, `todayNewWords[5]` (`id`, `hanzi`, `pinyin`), `savedCount`, `savedHighlight` | Bundled `data/hsk/2025/` lexicon + local SRS database (SQLite / IndexedDB) |
| `Vocabulary` (Saved) | Cross-section saved words | `id`, `hanzi`, `pinyin`, `meaning`, `measureWord?`, `hskLevel` (word's own level, may exceed user's active level), `source` (`'talk_to_me' \| 'test_me'`), `savedAt`, `srsState` (starts `'new'`, `reps = 0`), `audioWordUrl` | Local saved-words inbox populated by Talk To Me & Test Me `"Save to Vocabulary"` actions |
| `Vocabulary` (Browse) | Level-keyed filterable catalog | `id`, `hanzi`, `pinyin`, `pinyinAscii`, `meaning`, `measureWord?`, `hskLevel`, `topics[]`, `srsState` (`new`/`learning`/`due`/`mastered`), `audioWordUrl` | Bundled `data/hsk/2025/` lexicon joined with user SRS state |
| `VocabularyLearn` | Full word card entry | `id`, `hanzi`, `pinyin`, `meaning`, `partOfSpeech`, `measureWord?` (`hanzi`, `pinyin`, simplified), `hskLevel`, `characters[]` (`char`, `pinyin`, `gloss`), `example` (`chinese`, `targetRange`, `pinyin`, `english`, `audioUrl`), `audioNormalUrl`, `audioSlowUrl` | Bundled `data/hsk/2025/` lexicon + curated learner glosses/sentences + cached audio |
| `VocabularyReview` | Due review queue + SRS state | Full word card entry (above) + `srs` (`reps`, `intervalDays`, `ease`, `lapses`, `dueAt`, `daysOverdue` per `docs/srs.md`) + precomputed `previewIntervals` (`again`, `hard`, `good`, `easy`) | Local SRS database query (`dueAt <= now`, ordered overdue-first, then oldest due) |
| `VocabularySummary` | Completed session log | `sessionType` (`review`/`learn`), `durationSec`, `countsByRating` (`again`, `hard`, `good`, `easy`), `upcomingBuckets` (`tomorrow`, `days2to6`, `weekPlus`), `reviewedItems[]` (`wordId`, `hanzi`, `pinyin`, `meaning`, `measureWord?`, `rating`, `nextIntervalLabel`) | In-memory session record persisted to local study-history table on completion |

---

## 6. Adaptation to HSK Level (HSK 3.0, 2025 Syllabus)

Every part of Vocabulary adapts automatically to the learner's selected HSK level (**HSK 1, 2, 3, 4, 5, 6, and 7–9**):

- **Cumulative word counts:** Level pickers and progress bars use the 2025 syllabus cumulative counts: **HSK 1 = 300**, **HSK 2 = 500**, **HSK 3 = 1,000**, **HSK 4 = 2,000**, **HSK 5 = 3,600**, **HSK 6 = 5,400**, **HSK 7–9 = 11,000**.
- **Word list & progression:** Daily discovery queues new words from the active level's file in `data/hsk/2025/`. Switching levels via the header pill updates Today's 5 preview words, the Browse sample list, due counts, estimated review minutes, and cumulative progress. **Exception for Saved words:** Words saved from Talk To Me or Test Me appear in the **Saved** tab regardless of level and keep their own HSK badge (highlighted in amber when above the learner's active level).
- **Example sentence constraint:** Example sentences for an HSK *N* word use only vocabulary from HSK `1..N` in `data/hsk/2025/` (plus proper nouns/names) so the learner can read the sentence without tripping over unfamiliar words.
- **Pinyin scaffolding:** Outside the `VocabularyReview` front prompt (where hiding pinyin is the recall test), all Chinese shown to the learner carries tone-marked pinyin (including action banners, toasts, saved-word previews, and empty-search hints).
  - **HSK 1–2:** `Pinyin hint` button is prominent and optionally auto-enabled in settings for absolute beginners transitioning from pinyin to hanzi.
  - **HSK 3–4:** Review front shows hanzi only by default; `Pinyin hint` and `Listen` remain one tap away.
  - **HSK 5–6 & 7–9:** Review front shows hanzi only; character breakdown stays useful for formal compounds and four-character idioms (`成语 · chéngyǔ`, e.g. `循序渐进 · xúnxù-jiànjìn`), and example sentences include register notes (formal/written vs. spoken) where helpful.
- **Measure words:** Sourced from `measureWords` in `data/hsk/2025/` (converted from CC-CEDICT traditional characters to Simplified Chinese) and curated so the badge is shown **only** for concrete nouns that really take a specific classifier (e.g., `本`, `张`, `把`, `件`, `杯`, `朵`, `片`). Omitted cleanly when `measureWords` is empty or only generic `个` applies to verbs, adjectives, adverbs, or abstract nouns (such as `决定`, `环境`, `习惯`, `选择`).
- **Daily new-word default:** Scales sensibly by level (default `5/day` for HSK 1–3, configurable up to `10–20/day` for HSK 4–9).

---

## 7. Audio Needs

All audio will be produced from the product owner's **ElevenLabs** account. No audio is generated by this design spec; the controls in the UI (`Listen`, `0.75× Slow`, example-sentence play button, Browse and Saved row play buttons) map to the following asset plan:

| Audio Item | Exact Text Spoken | Voice Type | Speed Variants | Generation Strategy |
|---|---|---|---|---|
| **Isolated word pronunciation** | The vocabulary word's Simplified Chinese text (e.g., `字典`, `决定`, `地图`, `伞`, `辣`) | Native Standard Mandarin (`普通话`), clear studio diction; female default (optional male alternation across words for ear training—see Open Questions) | **Normal (`1.0×`)** and **Slow (`0.75×`)** — preferably pre-generated at slow natural articulation (or client-side `0.75×` pitch-preserved playback if generating 1× only) | **Pre-generated** offline in batch for the `data/hsk/2025/` lexicon, stored as compressed MP3/AAC files keyed by `wordId` + `speed`, cached on-device per HSK level |
| **Example sentence audio** | The full Chinese example sentence for each word (e.g., `我买了一本新的汉语字典。`, `这个图书馆的环境非常安静。`, `请帮我拿一下那张地图。`) | Same native Standard Mandarin voice profile, natural conversational prosody | **Normal (`1.0×`)** (client-side `0.75×` optional if needed later) | **Pre-generated** offline in batch, keyed by `wordId` + `exampleId`, streamed on demand and cached locally after first play |

**Playback UX rules:**
- Tapping any audio button stops any currently playing clip and highlights the active button (`Playing…` / solid blue fill) until playback finishes.
- Audio never auto-plays unexpectedly on `Browse`, `Saved`, or the `Review` front (unless the user enables auto-play in settings), so learners can study silently in public.

---

## 8. Edge Cases

1. **First use (new learner, zero reviews):**
   - On `Vocabulary.dc.html` (`Today` tab), when `dueCount === 0` and `startedCount === 0`, the **Today's new words** card promotes to the primary (top) hero card with the solid `#256DB0` CTA (`Start your first 5 words`), and the `Review due words` card is replaced by a subtle info card: *"Your review queue starts tomorrow once you learn your first words."*
2. **Empty states:**
   - **All caught up for today:** When `dueCount === 0` and today's 5 new words are finished, the Today tab shows a calm caught-up state (`All caught up for today! · Next review: 5 words tomorrow`) with gentle options: `Learn 5 extra words` or `Browse HSK 3 list`.
   - **Empty Saved tab:** When no words have been saved from Talk To Me or Test Me yet, the Saved tab explains how to save words during a Talk To Me call or after a Test Me quiz, and hides the compact Saved strip on Today.
   - **Empty Browse search:** Shows a `No words found` card with a tone-marked Chinese example and a `Show all HSK N` reset button.
3. **Repeated `Again` ratings ("leech" words):**
   - Within a single session, a word rated `Again` is re-queued after 3 more cards up to **3 retries per session**; after the 3rd retry it finishes the session scheduled for `1 day` (per `docs/srs.md`) so it never creates an infinite loop.
   - Across sessions, items rated `Again` or `Hard` stay in Vocabulary's mistakes list until next rated `Good` or `Easy` (per `docs/srs.md`); if `lapses >= 6`, flag the word quietly as `"Tricky word"` in Browse so the learner can revisit `VocabularyLearn`.
4. **Large overdue backlog (returning after weeks away):**
   - Cap a single review session at **20 cards** by default (showing e.g. `20 of 84 overdue — let's take it 20 at a time`) so a returning learner isn't intimidated by a giant queue. Overdue cards are ordered shortest-interval first so easy wins build momentum.
5. **No network / offline mode:**
   - All text data (`data/hsk/2025/` word lists, pinyin, meanings, breakdowns, example sentences) and the SRS database live **100% on-device**, so discovering, reviewing, and rating work completely offline.
   - Audio assets for the learner's active HSK level are downloaded in the background on Wi-Fi; if an audio clip isn't cached while offline, tapping play displays a non-blocking dismissible toast (`Audio unavailable offline`) rather than an error modal.
6. **Very long words, 4-character idioms (`成语 · chéngyǔ`), and long example sentences:**
   - Word card hanzi scales down gracefully by character count: `1–2 chars → 52px`, `3 chars → 44px`, `4+ chars (chéngyǔ / phrases, common in HSK 7–9) → 36px` with wrapping allowed if ever needed.
   - Character breakdown grid switches from 2 columns to 2×2 (for 4-char idioms) so the card still fits inside `390 × 844` (with internal card scroll as a safety fallback).
   - Example sentences wrap naturally to 2–3 lines without truncation; Browse and Saved rows truncate very long English glosses cleanly with `text-overflow: ellipsis`.
7. **Words saved from Talk To Me / Test Me that are already in the learner's SRS queue:**
   - If a learner taps `"Save to Vocabulary"` on a word they already have in `learning` or `mastered` state, avoid creating a duplicate entry: keep their existing SRS record, optionally flag it in the Saved tab as `"Already in your queue"`, and let them jump straight to its card.
8. **Leaving mid-session:**
   - Every rating is persisted immediately as the learner taps `Again` / `Hard` / `Good` / `Easy`. Tapping the header Back button returns to `Vocabulary.dc.html` without losing any progress already rated; remaining cards stay in the due queue.

---

## 9. Open Questions for the Product Owner

1. **Citation tones vs. spoken tone sandhi in pinyin:** Existing screens (`Main.dc.html`: `你好 · nǐ hǎo`) display lexical/citation tones. Should example sentences keep citation tones for `一` (`yī běn`) and `不` (`bùyòng`), or display spoken sandhi tones (`yì běn`, `búyòng`)? (Audio will naturally speak with real tone sandhi either way.)
2. **ElevenLabs voice variety & slow speed:** Should all Vocabulary audio use one consistent Mandarin voice, or alternate between a female and male voice for listening variety? And for `0.75× Slow`, do you want a separately pre-generated slow ElevenLabs file per word (more natural articulation) or client-side `0.75×` playback of the `1.0×` file (half the audio storage/generation cost)?
3. **Cross-section link to Writing:** On `VocabularySummary.dc.html` or `VocabularyLearn.dc.html`, would you like a direct shortcut such as *"Practise writing these characters"* that deep-links into `WritingTrace.dc.html` pre-loaded with the characters just studied?
4. **Cross-level review queue:** When a learner moves up from HSK 2 to HSK 3, should due reviews from HSK 1–2 automatically stay mixed into their daily Vocabulary review queue, or should each HSK level have an isolated queue?
5. **Daily new-word cap & session size:** Is `5 new words / day` and a `20-word` review session cap the right default, and should learners be able to customize both in Profile/Settings?
6. **Curated meanings over CC-CEDICT:** `data/hsk/README.md` notes that CC-CEDICT meanings can be long or list rare senses. Should we curate short learner meanings for HSK 1–6 (and 7–9) ahead of launch, or fall back to the first CC-CEDICT gloss for HSK 7–9?

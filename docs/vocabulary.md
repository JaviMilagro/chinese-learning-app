# Vocabulary (`词汇 · cíhuì`) — Design & Product Spec

## 1. Purpose & Section Boundaries

**Vocabulary** is the Home tile at top right (blue `#2F7CC4`, gradient `#EAF6FF -> #CFE6FA`). Its job is **building active command of the 2025 HSK syllabus vocabulary** for the learner's level—discovering new words in pedagogical order, retaining them through spaced repetition, and practising them in formats that build directly toward the HSK exam of that level.

Clear boundaries with sibling sections:
- **Vocabulary vs. Test Me:** Vocabulary is a low-pressure *learning, review, and quick-practice* space. There are no exam pass/fail verdicts, percentages, or timers—spaced review uses calm self-rating so the scheduler knows when to bring a word back, and the optional **Word quiz** gives fast 10-word multiple-choice recognition practice without grading pressure. Exam-shaped practice (such as shared 6-word bank gap-fills), to bridge word memory to the real HSK Reading paper, is planned for phase 4 (5.3). Full timed mocks, formal scoring, and sentence/listening retests live in **Test Me**.
- **Vocabulary vs. Writing:** Vocabulary focuses on **word recognition (including all 3,088 official recognition characters), pronunciation, level-scoped meanings, level-gated measure words, separable verbs, and contextual reading**. Stroke-by-stroke handwriting of the 1,200 official handwritten characters (`handwriteLevel`) lives in **Writing**.
- **Cross-section "Save to Vocabulary" contract:** Vocabulary is the receiving end for **words** saved via `"Save to Vocabulary"` from **Talk To Me** session feedback and **Test Me** word (meaning or pinyin) questions. Saved words land in the **Saved** list on `Vocabulary.dc.html`, keep their own HSK badge even if above the learner's active HSK level (e.g., `辣 · là · HSK 4` while studying HSK 3), and start as new items (`reps = 0`). **The Saved list follows the app-wide level and builds up** (`docs/account.md`): at HSK N it lists the words saved while practising HSK N and every lower level, never a higher one (`VOCAB_SAVED_WORDS_BY_LEVEL[N]`: at HSK 1, 饺子 and 苹果 from Talk To Me and 本 from the HSK 1 mock report; at HSK 2, 准备, 运动 and 介绍), so a learner never lands on a higher level's saved words. A word saved above the level it was saved at (辣 · HSK 4 while practising HSK 3) still shows its own badge. Characters missed in Writing stay in Writing's review list, and sentence/grammar or listening questions from Test Me stay in Test Me's **"Retest missed"** list.

---

## 2. Learning Method & Exam Alignment

Chinese vocabulary acquisition fails when learners memorize isolated English glosses that collapse on the real HSK reading paper. This section pairs a **two-stage SRS loop** with **exam-shaped contextual review**, the latter planned for phase 4 (5.3):

1. **Stage 1 — Rich First-Encounter Discovery (`VocabularyLearn`):**
   New words are introduced in **V2 curriculum order** (survival/function words first, then concrete-to-abstract syllabus topic clusters sorted by SUBTLEX-CH `frequency`). Each card presents a single plain metadata line (`HSK N · pos · topic`) plus at most one conditional callout badge (**multi-sense** V3 `New meaning at HSK N`, **separable verb** V5 `Separable · 离合词 (líhécí)` with `grammarId` kept in data only, or **level-gated measure word** V4 `Measure word: 本 (běn)`), simplified hanzi (`Noto Sans SC`), tone-marked pinyin, level-appropriate English meaning, an optional context note for multi-sense history or separable-verb splitting, normal and `0.75×` slow audio, character meanings collapsed behind a tap (`Character meanings`), and an HSK `1..N` example sentence with audio. The footer buttons (`Already know` and `Add to review`) display their computed next-review schedules directly.

2. **Stage 2 — Active-Recall Review (`VocabularyReview`):**
   Due words return right before forgetting. Review is **recall cards** for now (5.3), and they feed the shared SRS self-rating bar (`Again`, `Hard`, `Good`, `Easy`):
   - **Recall cards (default teaching mode):** Opens on a quiet hanzi-only Front with `Listen`, `Pinyin hint` (plus a `Retry` pill only when re-queued), and one `Show answer` button. Revealing shows the full meaning, measure word (when applicable), character breakdown, and example sentence, with self-rating intervals computed from `docs/srs.md`.

3. **Quick Recognition Practice (`VocabularyQuiz` & `VocabularyQuizResults`):**
   A lightweight multiple-choice game (4 options, 1 correct; 10 questions at every level) drawn at random from the words at or below the learner's active HSK level, met or not (`docs/srs.md`, Which words a round takes). Two directions—**Chinese → English** (default) and **English → Chinese**—switch directly on the quiz screen without pre-start settings; switching direction always takes effect from the next question (or the next round when tapped on the last question) while keeping the score intact. Each question uses curated, unambiguous short English glosses (`word_curriculum.json`) and strict non-synonym distractors from the same level band and part of speech so only one option can ever be right.

4. **Transparent Reinforcement (Learn inline summary, `VocabularySummary` & `VocabularyQuizResults`):**
   Discovery sessions end with an inline **Learn Summary** inside `VocabularyLearn` listing the learned words (5-word daily set, single tapped Browse/Saved word, or saved deck) and their `Tomorrow` / `In 4 days` schedule. Review sessions end on `VocabularySummary` with one calm completion header (`N HSK X words reviewed · M due tomorrow`; the last part only when M is not 0), the 4-tile rating breakdown collapsed behind a tap (`Rating breakdown`), and one word list derived from the active level's review set (with actual handed-over ratings when coming from `VocabularyReview`) showing each word's next review date computed dynamically from `docs/srs.md`. Word quizzes end on `VocabularyQuizResults` derived directly from the active level's quiz (with actual handed-over missed indices or the level's default missed subset when opened standalone), missed words with audio, and a one-tap **Review these** handoff into `VocabularyReview`.

### 2.1 Exam-Part Mapping per Level (`docs/hsk-exam-format.md` §1–7, §12.2–12.3)

Vocabulary trains the lexical core of every level's Reading paper (and listening word recognition via audio). Teaching cards (`VocabularyLearn`, `Recall cards`) always keep tone-marked pinyin and English feedback; **exam-shaped review items** follow `docs/hsk-exam-format.md` §12.3 strictly:

| Level | Exam Parts Vocabulary Prepares For | Vocabulary Review Question Types (the app has recall cards only, for now) | Exam Conventions Applied to Exam-Shaped Items (§12.3) |
|---|---|---|---|
| **HSK 1** | **R1** (sentence ↔ 6 pictures), **R2** (question ↔ 6 replies), **R3** (5 gaps, 6-word bank), **R4** (sentence + ★ question, A–C); workbook classifier & word–picture matching | Recall cards + **HSK 1 · Reading 3** (6-word bank gap-fill) + **HSK 1 · Reading 2** (question ↔ reply match) | Pinyin printed above every Chinese character; 6-item banks with 1 spare; 3 options (A–C) for single questions; Chinese-only options |
| **HSK 2** | **R1** (sentence ↔ 6 pictures), **R2** (5 gaps, 6-word bank), **R3** (statement ↔ 6 replies), **R4** (short sentence + ★ question, A–C); workbook classifier (`个/本/条/位/次`) & compound building | Recall cards + **HSK 2 · Reading 2** (6-word bank gap-fill) + **HSK 2 · Reading 3** (reply match) | Pinyin printed above every Chinese character; 6-item banks with 1 spare; 3 options (A–C) |
| **HSK 3** | **R1** (sentence ↔ 6 replies), **R2** (5 gapped sentences / mini-dialogues, 6-word bank), **R3** (short text + ★ question, A–C); workbook separable-verb insertion & word compounding | Recall cards + **HSK 3 · Reading 2** (6-word bank gap-fill, built into `VocabularyReview.dc.html`) + optional **HSK 3 · Reading 1** (sentence ↔ reply match) | **Chinese-only, zero pinyin, zero English** during prompt; 6-word bank A–F with 1 spare; 3 options (A–C) for R3-style checks |
| **HSK 4** | **R1** (gapped sentences & mini-dialogues, 6-word bank with 1 distractor), **R2** (short texts + ★ question, A–D); workbook near-synonym discrimination (`词语辨析`) | Recall cards + **HSK 4 · Reading 1** (6-word near-synonym bank gap-fill) | Chinese-only, no pinyin; 6-word bank with 1 distractor; **4 options (A–D)** for single-choice synonym drills |
| **HSK 5** | **R1** (cloze passages, 4 word options per gap), **R3** (meaning of underlined phrase in context, A–D); workbook collocation & discourse cloze (`完形填空`) | Recall cards + **HSK 5 · Reading 1** (4-option contextual cloze) + **HSK 5 · Reading 3** (underlined-phrase meaning) | Chinese-only, no pinyin; **4 options (A–D)** per gap |
| **HSK 6** | **R1** (cloze passage, 4 word options per gap), **R3** (long-passage lexical inference, A–D); workbook quasi-affix & idiom nuance (`选词填空`) | Recall cards + **HSK 6 · Reading 1** (4-option synonym/idiom cloze) + quasi-affix family drills (`G6-001`, `G6-002`) | Chinese-only, no pinyin; **4 options (A–D)** |
| **HSK 7–9** | **R1** (academic/media lexical precision, A–D), **R3** (≤10-char short answers), **Translation 1–2** (register-accurate lexical rendering); workbook formal/literary nuance | Recall cards + **HSK 7–9 · Reading 1** (4-option formal/idiomatic nuance) + quasi-affix families (`G7-001`, `G7-002`) | Chinese-only, no pinyin; **4 options (A–D)**; register tags (`formal / literary / spoken`) shown on feedback |

*Prototype and pilot:* `VocabularyReview.dc.html` draws a 6-word bank gap-fill for HSK 1–3. The app's review is recall cards only for now (5.3): a word-bank gap-fill comes in phase 4, with sentences written for it. Reply matching (`HSK 1 R2` / `HSK 2 R3` / `HSK 3 R1`) is specified above for conversational expressions and will be offered as an additional review mode in the app.

*Unverified exam facts:* Per `docs/hsk-exam-format.md`, official pass marks for HSK 5–6 and the list of source languages for HSK 7–9 Translation are **UNVERIFIED**; Vocabulary makes no pass-mark claims and links only a locked level, never one that is coming later, to Test Me's mock flow (`docs/contracts/app.md`, Levels).

---

## 3. Syllabus Curriculum Rules (V1–V6)

### 3.1 V1 — Official 2025 Topic Syllabus Grouping
Browse filters use **only** the official macro-topics from `docs/hsk-curriculum.md` §2 (never invented categories):
- **HSK 1 & HSK 2 (5 macro-topics):** `Basic Info` (Basic Information), `Daily Life`, `Education`, `Workplace`, `Culture & Traditions`.
- **HSK 3 (6 macro-topics):** `Daily Life`, `Education`, `Workplace`, `Nature & Environment`, `Contemporary Society`, `Culture & Traditions`.
- **HSK 4, HSK 5 & HSK 6 (7 macro-topics):** `Daily Life`, `Education`, `Workplace`, `Nature & Environment`, `Science & Technology`, `Contemporary Society`, `Culture & Traditions`.
- **HSK 7–9 (5 advanced macro-themes):** `Individual & Society`, `State & Society`, `Culture & Traditions`, `Nature & Environment`, `Science & Technology`.

### 3.2 V2 — Curriculum Order of Introduction
Within each HSK level, new words enter `VocabularyLearn` and default Browse in **curriculum order** rather than alphabetical pinyin:
1. **Tier 0 — Survival & Function Core:** Pronouns, numerals, dates/times, core politeness, high-utility particles/conjunctions/modals introduced at level `N`, sorted by SUBTLEX-CH `frequency` descending.
2. **Tier 1..K — Official Topic Clusters (Concrete → Abstract):** Ordered by each level's official macro-topic sequence (`Basic Info` → `Daily Life` → `Education` → `Workplace` → `Nature & Environment` → `Science & Technology` → `Contemporary Society` → `Culture & Traditions`; and for HSK 7–9: `Individual & Society` → `Culture & Traditions` → `Nature & Environment` → `Science & Technology` → `State & Society`), sorted by SUBTLEX-CH `frequency` descending within each cluster (ties broken deterministically by entry order).

Tier 0 is every card whose `pos` is pronoun, numeral (with or without a measure word), time word, particle, conjunction or interjection, plus the level's modal verbs (`grammar.json` 能愿动词) and the core words of `scripts/words/core_words.txt`: politeness words, date and clock words, and the few words a beginner cannot make a sentence without (是, 有, 不, 很 and the like). In Tier 0 and in each cluster a word with frequency 0 goes after the others, numbers among them by value, and every other tie follows the order of the level's word list, later senses first.

### 3.3 Offline AI-Tagging & Ordering Pipeline (All 10,940 Entries)

**v1 covers HSK 1–3**, whose cards already have a topic, short meanings and split senses (§7a). What is still missing for them is the order of introduction (`rank`), one unambiguous quiz `gloss` per word, and the synonym groups (`docs/contracts/content.md`). The job below is for HSK 4 and above.

`data/hsk/2025/` contains **10,940** unique `(word, pinyin)` entries (`levels.json`) without topic tags or level-split learner glosses. Before shipping the real app, an offline batch script produces a committed enrichment file (`data/hsk/2025/word_curriculum.json`, keyed by `(word, pinyin)`):
1. **Inputs:** `hsk1.json` … `hsk7-9.json`, `grammar.json`, and the official 2025 Level-1/Level-2 topic taxonomy per level (`docs/hsk-curriculum.md` §2).
2. **AI-Tagging Job:** Processes all 10,940 entries in deterministic batches (temperature `0`, strict JSON schema) to assign:
   - `primaryTopic` (exactly one official L1 macro-topic for that word's level) and optional `subTopics[]` (official L2 tags);
   - `isCoreFunction` boolean (for Tier 0 ordering);
   - `shortMeaningsByLevel` (concise learner glosses per level, splitting senses for every word with non-empty `alsoInLevels`);
   - `curriculumRank` (computed deterministically in Python from `(isCoreFunction, topicClusterIndex, -frequency)` — never invented by the LLM).
3. **Quality Assurance by Sampling:**
   - **100% manual review** of all **105 `alsoInLevels` multi-sense entries** and all **HSK 1–3 separable verbs** (`G1-007`, `G2-005`, `G3-005`, `G3-006`).
   - **Stratified human sampling** of **≥5% (~550 entries)** drawn proportionally across all 7 levels and every macro-topic, checking topic accuracy, short-meaning accuracy, and register notes.
   - **Release gate:** ≥95% topic agreement and 0 level-leaking senses in the sample; any topic/level bucket scoring below 92% is re-prompted with targeted rules and re-sampled.
   - **CI validation:** Automated schema check confirms every `(word, pinyin)` in `data/hsk/2025/` has a valid level-appropriate `primaryTopic`, non-empty `shortMeaningsByLevel[level]`, and a unique `curriculumRank` per level.

### 3.4 V3 — Multi-Sense & `alsoInLevels` Handling
When a word appears in `data/hsk/2025/` with a non-empty `alsoInLevels` array (e.g., `过去` `level: 2, alsoInLevels: [3]`; `站` `level: 2, alsoInLevels: [3]`; `会` `level: 1, alsoInLevels: [3]`; `花` `level: 2, alsoInLevels: [6]`):
- At the word's base level (`level`), Browse, Learn, and Review display **only** the `pos` and curated sense(s) taught at that level (e.g., at HSK 2, `站` shows `noun · station, stop` only; `花` shows `noun · flower` only).
- When the learner studies a higher level `M` listed in `alsoInLevels`, the word surfaces in level `M`'s deck badged **`New meaning at HSK M`** with the new `pos`/sense and a one-line reminder of the earlier sense (e.g., at HSK 3, `过去` shows `New meaning at HSK 3`, `noun · the past`, and *"Earlier at HSK 2: verb 'to go over, pass by'"*).

### 3.5 V4 — Level-Gated Measure Words
A card's `measureWords` are converted to Simplified Chinese and **filtered strictly** to the card's level `N`: a classifier is shown when it is a word of the `data/hsk/2025/` lists of levels `1..N`, or is named below (from `data/hsk/2025/grammar.json`) at level `N` or lower. A card that is not a noun or a measure word shows none.
- **HSK 1 (`G1-012`, `G1-013`):** `本、个、家、口、块、件、只、元、杯` (plus time `G1-014`: `日、号、岁、点、分、年、天`).
- **HSK 2 (`G2-011`–`G2-013`):** adds `条、位、间、名、包、次`.
- **HSK 3 (`G3-012`–`G3-014`):** adds `把、双、张、种、层、封、页、辆、节、所、班、段、头、句、公斤、斤、角、毛、刻、米、碗、盘、口、回、遍、声`, and `瓶` (the measure use of 瓶子, which `grammar.json` does not list).
- **HSK 4 (`G4-003`–`G4-005`):** adds `打、袋、棵、台、幅、脸、手、盒、屋子、桌子、场、顿、趟`.
- **HSK 5 (`G5-003`–`G5-004`):** adds `册、朵、届、颗、匹、行、架、群、支、根、批、束、副、集、周、眼`.
- **HSK 6 (`G6-004`–`G6-005`):** adds `串、滴、枝、扇、卷、番`.
- **HSK 7–9 (`G7-008`–`G7-010`):** adds `重、截、缕、码、枚、摊、丸、则、幢、宗、通、人次`.

Only concrete nouns that take a specific non-generic classifier display the `Measure word` callout on the word card (`VocabularyLearn` and `VocabularyReview` back) — e.g., `字典 → 本 (běn)`, `地图 → 张 (zhāng)`, `伞 → 把 (bǎ)`, `菜单 → 张 (zhāng)` at HSK 3, `筷子 → 双 (shuāng)` at HSK 3 (`花` omits `朵` until HSK 5; `飞机` omits `架` until HSK 5; `会议` omits `场/届` until HSK 4–5). Measure words are stored in `measureWords` and omitted from Browse, Saved, and Summary rows so lists stay scannable—never concatenated into `meanings`.

### 3.6 V5 — Separable Verbs (`离合词 · líhécí`) & Quasi-Affixes (`类词缀 · lèicízhuì`)
- **HSK 1–3 Separable Verbs (`离合词 · líhécí`):** Flagged in data from `data/hsk/2025/grammar.json` (`G1-007`: `看病、睡觉、说话、上课、下课、上班、下班、生病`; `G2-005`: `帮忙、游泳、跳舞、跑步`; `G3-005`: `放假、见面、结婚、洗澡`; `G3-006`: `离开、完成、分开`). Grammar IDs stay in data (`grammarId`) and never render to the learner (`docs/simplicity.md` rule 3). Browse rows stay clean, and opening the word card (`VocabularyLearn`) displays the `Separable · 离合词 (líhécí)` callout badge plus a split-usage note with an HSK `1..N` example (e.g., `我们只见过一次面 (wǒmen zhǐ jiàn guo yī cì miàn)`).
- **HSK 6–9 Quasi-Affix Families (`类词缀 · lèicízhuì`):** Browse at HSK 6 and HSK 7–9 offers a family filter grouping productive affix families from `grammar.json` (`G6-001` prefixes `超—、多—、反—、无—、亚—、准—`; `G6-002` suffixes `—化、—式、—型、—性`; `G7-001` prefixes `后—、亲—`; `G7-002` suffixes `—观、—鬼、—界、—然、—坛、—为、—制`), displaying the Chinese affix pattern rather than raw grammar IDs.

### 3.7 V6 — Recognition Hanzi Coverage Plan (3,088 Characters)
All **3,088 official 2025 recognition characters** (`246 / 371 / 655 / 1,096 / 1,527 / 1,940 / 3,088` cumulative in `data/hsk/2025/characters.json`) must be encountered and recognised through Vocabulary and Reading without forcing the **1,888 recognition-only characters** (`handwriteLevel: null`) into Writing Recall:
1. **Verified lexical coverage:** Auditing `characters.json` against `data/hsk/2025/hsk1.json..hsk7-9.json` shows **3,087 of 3,088** recognition characters already appear inside at least one syllabus word at or below their recognition `level`.
2. **Closing the sole gap (`留`, `level: 2`, `handwriteLevel: null`):** `留` is introduced for recognition at HSK 2 in `characters.json`, while its first syllabus words (`留学`, `留学生`) appear at HSK 3 (`留` standalone is HSK 4). The HSK 2 curriculum therefore includes a dedicated recognition-character spotlight card for `留 (liú)` (linked from HSK 2 Browse/Reading) so 100% of HSK 2's 371 recognition characters are covered on schedule.
3. **Character-exposure tracking:** A character counts as seen when the learner has started any word that contains it. Coverage (`charsSeen / levelRecTotal`) is computed from the started words and never stored; recognition-only characters (`handwriteLevel: null`) are never pushed into Writing's handwriting queue.

---

## 4. Spaced-Repetition Rule

Vocabulary uses the app's single shared spaced-repetition rule defined in **`docs/srs.md`** (state fields `reps`, `intervalDays`, `ease`, `lapses`; round half up; `180`-day cap; mastery at `intervalDays >= 21`; and mistakes-queue behavior for `Again`/`Hard`). Every interval shown in `VocabularyLearn`, `VocabularyReview`, and `VocabularySummary` is computed from `srs` state—never typed as a hardcoded string.

Vocabulary-specific interaction rules on top of `docs/srs.md`:
- **How Vocabulary picks the rating:** The learner self-rates (`again`, `hard`, `good`, `easy`) on the back of each Recall card in `VocabularyReview`.
- **In-session re-queuing for `Again`:** Rating a card `Again` schedules its next review for **tomorrow** (`intervalDays = 1`) AND re-inserts the card 3 cards later in the active queue, or last when fewer are left (up to 3 retries per word per session). Re-queuing does not change its tomorrow (`1`-day) schedule: a retry card is not rescheduled or previewed through `srs`, and all four buttons on it keep `Tomorrow`.
- **Entering SRS from Discovery (`VocabularyLearn`):**
  - **Add to review:** Unrated entry (`reps = 0`, `intervalDays = 0`, `ease = 2.5`, `startedAt` now) due **tomorrow** (no review rating is recorded until the learner first tests recall in `VocabularyReview`).
  - **Already know:** Enters via `srs.schedule(new, 'easy')` (`reps = 1`, `intervalDays = 4`, `ease = 2.65`) due **in 4 days**—exact match to rating a new item `Easy` in `docs/srs.md`.
- **Due-date wording (`srs.formatDue`, and `srs.formatDays` for a number of days such as a rating button's):** Every screen computes intervals from `srsSchedule` (returning full `{ reps, intervalDays, ease, lapses }`) and formats them with one shared helper: `today` (due today or overdue) / `tomorrow` / `in N days`, counted in calendar days, inline, capitalised to `Today` / `Tomorrow` / `In N days` in pills and buttons.
- **Entering SRS from Saved words:** Words saved from Talk To Me or Test Me start as new items (`reps = 0`, `intervalDays = 0`, `ease = 2.5`, no `startedAt`) in the **Saved** list, and stay in it after they are studied in `VocabularyLearn`.
- **Word Quiz and SRS (shared rule in `docs/srs.md`):**
  - A word quiz is **practice, not a spaced-repetition review**: no rating is recorded.
  - **Eligible words:** any word at `level <= N`, met or not (5.5).
  - **Every first answer counts as it is given** (`docs/srs.md`, Right days): a right one can add a right day, a miss takes them and makes the word due today. Leaving half way keeps what was answered.
- **Status enum & shared tones:** Item status uses the shared lowercase enum `'new' | 'learning' | 'due' | 'mistake' | 'mastered'` (`docs/code-standards.md`, `srs.status`): `mistake` (red, last rated Again/Hard), `due` (amber), `learning` (blue), `mastered` (green, `intervalDays >= 21`), `new` (neutral). Rating pills use the shared 4-colour spectrum (`again` red, `hard` amber, `good` green, `easy` blue) proposed for `theme.ratingTone` across all sections.

---

## 5. Screens & Navigation Flow

All screens are `390 × 844` mobile layouts using the Vocabulary blue palette (`#2F7CC4` accents, `#256DB0` primary buttons, `#1E5C99` blue text, `#EAF6FF -> #CFE6FA` gradient background, white 20–26px rounded cards, all tap targets ≥ 44px, `type="button"` on every `<button>`, WCAG AA contrast).

```
Main.dc.html (Home)
   └──▶ Vocabulary.dc.html (Entry: Today | Saved | Browse)
           ├── "Start review" ──────────▶ VocabularyReview.dc.html (Recall cards) ──▶ VocabularySummary.dc.html
           ├── "Learn 5 new words" ─────▶ VocabularyLearn.dc.html (5 cards ──▶ inline Learn Summary)
           ├── "Word quiz · 10 words" ──▶ VocabularyQuiz.dc.html (10 × 4-choice; 中文 → EN / EN → 中文) ──▶ VocabularyQuizResults.dc.html
           │                                                                                                     ├── "Review these" ─▶ VocabularyReview.dc.html
           │                                                                                                     ├── "Play again" ───▶ VocabularyQuiz.dc.html
           │                                                                                                     └── "Done" ─────────▶ Vocabulary.dc.html
           ├── "Words I know" ──────────▶ Words I know (the app only, §5.1)
           ├── "Games" ─────────────────▶ VocabularyGames.dc.html (Build the sentence, Tones, Bubbles, Pairs: §5.7)
           ├── Saved word / CTA tap ────▶ VocabularyLearn.dc.html
           ├── Browse word row tap ─────▶ VocabularyLearn.dc.html
           └── HSK 4, coming later ────▶ ProfilePreview.dc.html
```

### 5.0 Prototype Session Handoff & Single Shared Catalogue (`scripts/units/vocabulary.js`)

All six Vocabulary screens share one committed master data & helper source in `scripts/units/vocabulary.js` (synced via `scripts/passrule.py`, never duplicated by hand): `VOCAB_CATALOG_BY_LEVEL` (all HSK 1–3 words, generated: §7a; HSK 1–3), `VOCAB_SAVED_WORDS_BY_LEVEL`, `VOCAB_LEARN_ORDER`, `VOCAB_REVIEW_BY_LEVEL`, `VOCAB_QUIZ_BY_LEVEL`, `VOCAB_AUDIO_SRC`, `VOCAB_MW_PINYIN`, `VOCAB_TOPICS_BY_LEVEL`, `VOCAB_LEVEL_PROGRESS`, and the section's lookup helpers. Levels (`LEVELS`, `levelById`), the SRS rule (`srsSchedule`, `previewIntervals`, `formatDue`, `RATING_TONES`), formatters and audio (`playRecorded`) are cross-section units in `scripts/passrule.py`.

Picks travel across screens in browser storage (`hskApp.<key>`) via `writeSession`, `readSession`, and `watchSession` (`docs/code-standards.md` §6 rule 2). Every reader validates its value and falls back to `PROFILE_LEVEL` (the learner's level handed over as `profile.level`; HSK 3 when nothing was) or the level's default deck when opened standalone or when storage is empty/invalid:

| Key | Value Shape | Written By | Read & Watched By |
|---|---|---|---|
| `vocabulary.level` | Integer `1 \| 2 \| 3` (unlocked HSK level) | Only `writeProfileLevel` (`docs/account.md`): the `Vocabulary` level picker, and every other level menu in the app. No screen writes the key on its own links (`passrule.py --check` fails on one). | All 6 Vocabulary screens (`Vocabulary`, `VocabularyLearn`, `VocabularyReview`, `VocabularySummary`, `VocabularyQuiz`, `VocabularyQuizResults`) |
| `vocabulary.word` | `{ word, level, source: 'browse' \| 'saved' }`, `{ mode: 'saved', source: 'all' \| 'talk' \| 'test' }`, or `null` (clear to open the level's 5-word daily Learn set) | `Vocabulary` (tapping a Browse row, Saved row, `Learn N saved words`, `Learn 5 new words`, or switching level), `VocabularySummary` (`Learn N new words` clears it) | `VocabularyLearn` (opens the tapped single word as `1 / 1`, the saved deck, or the active level's 5-word daily set) |
| `vocabulary.reviewSession` | `{ level, ratings: ('again' \| 'hard' \| 'good' \| 'easy')[] }` or `null` | `VocabularyReview` (on `End session` / `View summary` when at least one card was rated), `Vocabulary` (cleared on level switch) | `VocabularySummary` (uses handed-over ratings for the active level, or derives default ratings from `VOCAB_REVIEW_BY_LEVEL[level]`) |
| `vocabulary.quizResult` | `{ level, missedIdxs: number[] }` or `null` | `VocabularyQuiz` (`See results` on the last question), `VocabularyQuizResults` (`Play again` clears it), `Vocabulary` (cleared on level switch) | `VocabularyQuizResults` (derives score and missed words directly from `VOCAB_QUIZ_BY_LEVEL[level]`; falls back to `defaultMissedIdxs` when standalone) |
| `vocabulary.reviewFocus` | `{ level, words: [{ word, level }] }` or `null` | `VocabularyQuizResults` (`Review these`: the missed words that are due); `null` from the hub's and Learn's `Review due words` | `VocabularyReview` puts these words first, then the level's due set; `vocabulary.reviewSession` carries the same `focus` so `VocabularySummary` rebuilds the same set |
| `vocabulary.quizDir` | `'zh-en' \| 'en-zh'` | `VocabularyQuiz` (`See results` carries over `nextDir`) | `VocabularyQuiz` (fallback `QUIZ_DIRECTION = 'zh-en'`) |

#### Per-Level Prototype Content (HSK 1, HSK 2 & HSK 3)

| Level | Learn Set (5 new words) | Review Set (5 due words + 1 spare bank word) | Word Quiz (questions & default missed) |
|---|---|---|---|
| **HSK 1** | `谢谢`, `朋友`, `睡觉` (`G1-007`), `老师`, `工作` | `说话` (`G1-007`), `饺子`, `衣服` (`件`), `天气`, `学习` · spare `茶` (Gap-fill shows pinyin above bank & gap per §12.3) | 10 HSK 1 questions (`朋友`, `睡觉`, `衣服`, `饺子`, `说话`, `便宜`, `公司`, `学习`, `天气`, `茶`); default missed `[1, 4, 8]` → `7 / 10` |
| **HSK 2** | `站` (noun), `花`, `旅游`, `帮忙` (`G2-005`), `准备` | `咖啡` (`杯`), `游泳` (`G2-005`), `考试` (`次`), `介绍`, `过年` · spare `地铁` (Gap-fill shows pinyin above bank & gap per §12.3) | 12 questions (10 HSK 2 + 2 HSK 1: `旅游`, `咖啡`, `帮忙`, `地铁`, `准备`, `老师`, `游泳`, `考试`, `介绍`, `事情`, `工作`, `过年`); default missed `[2, 4, 8]` → `9 / 12` |
| **HSK 3** | `过去` (`New meaning at HSK 3`), `见面` (`G3-005`), `字典` (`本`), `决定`, `环境` | `地图` (`张`), `伞` (`把`), `选择`, `解决`, `简单` · spare `方便` (Gap-fill is Chinese-only, zero pinyin per §12.3) | 15 questions (11 HSK 3 + 2 HSK 2 + 2 HSK 1); default missed `[1, 4, 10, 11]` (`坚持`, `行李`, `习惯`, `照顾`) → `11 / 15` |

### 5.1 `design/Vocabulary.dc.html` — Entry Screen
- **Header:** 44px round white back button → `Main.dc.html`, section title (`词汇 · cíhuì` / `Vocabulary`), and interactive `HSK N ▾` level selector pill powered by the shared `LEVELS` config (`level: 1..7`, cumulative counts `300 / 500 / 1,000 / 2,000 / 3,600 / 5,400 / 11,000`). Which levels can be picked, are locked or are coming later is in `docs/contracts/app.md` (Levels): the sample HSK 3 learner picks HSK 1–3 (writing `vocabulary.level` immediately), and HSK 4 and above read **Coming later**, with no mock button (and, for HSK 4, a read-only `Preview HSK 4` link to `ProfilePreview.dc.html`). The prototype still shows the locked notice, with a link to the mock.
- **Segmented Tabs (`Today` | `Saved` | `Browse`):**
  - **Today tab (default; fits on 390 × 844 with no scroll, and scrolls cleanly via `overflow-y: auto` when a locked-level notice is open):**
    1. **Review due words** hero card: dynamic due count derived from `vocabReviewSet(level).words.length` (`5 DUE` across HSK 1–3), one merged subtitle combining overdue, due-today and saved words (`1 overdue · 4 due today · 2 saved`, or `All caught up for today` when 0 due), with the time it takes (`~2 min`: three words a minute, for one session of 20 words at most), and `Start review` → `VocabularyReview.dc.html`. No exam-part chip or eyebrow.
    2. **Today's new words** card: concise topic-range subtitle (`Daily Life & Study` / `Daily Life & Work` / `Daily Life to Nature`), dynamic daily goal pill (`0 / 5`: every word started today, of any level and from any source, but not one that is mastered, so that words marked as known do not fill it, shown at most as `5 / 5`; the next words are the level's first unstarted ones by `rank`, five minus those done, then `Learn 5 extra words`; with none left there is no button), 5 preview tiles in V2 curriculum order derived from `vocabLearnWords(level)`, and dynamic `Learn 5 new words` CTA → `VocabularyLearn.dc.html` (clears `vocabulary.word`). No `"CURRICULUM ORDER"` eyebrow.
    3. **Word quiz · N words** row: one compact clickable card (`Word quiz · 10 words` at every level, from a learner's first day; `Multiple choice · Chinese ↔ English`) linking straight to the quiz — no extra tab and no settings gate before starting.
    4. **HSK N words** card: `46 / 197 mastered` over a bar (`mastered` green, `learning` blue, `new` pale) and the three counts. It counts the words of the learner's level alone, not those under it (197 at HSK 2); the profile stays cumulative.
    *(Saved words are reached directly via the `Saved 4` tab above — no duplicate Saved banner on Today.)*
    - **Ready for the mock:** with 90 % of the level's words mastered, rounded up (270 of 300, 178 of 197, 447 of 496), a card stands at the top of Today, and `Start review` under it is the quieter button. `You have mastered 178 of 197 HSK 2 words. Passing the full mock opens HSK 3.` (no second sentence at HSK 3), `Go to the HSK 2 mock` (the Mock tab of Test Me) and `Not now`. It shows until one of the two is tapped, once for each level on a device, does not come back if the share drops and rises again, and does not show when the level's mock is passed. It unlocks nothing.
  - **Words I know** (`/vocabulary/known`): under the day's words, `Know some of HSK 2 already? Words I know ›`, while a word of the level is neither started nor asked. It offers those words in curriculum order, 10 to a screen (`WORDS I KNOW · HSK 2`, `21–30 of 123`, which counts from the start of this visit): `Tap the words you don't know. The rest count as mastered.` A tile shows the word and, at HSK 1 and 2, its pinyin, and **no meaning until it is tapped**; a tapped one carries `✕` and its short meaning, and a second tap takes it back. Over the button, `8 will count as mastered`; `Next 10`, and `Finish` on the last screen. The others become mastered, due 21 to 60 days ahead (`docs/srs.md`); a tapped word stays new and is not asked again here. Nothing of the screen in front is stored before the button. The confirmed screen is kept on the device and stored when the next is confirmed, when the learner leaves (also from the last screen) or signs out, or, if the app was closed on it, when it is next opened (before any screen shows); opened or reloaded on Words I know, it keeps waiting there, with its Undo, and `Undo last 10` takes back that one alone, its taps as they were. Leaving at any point and coming back goes on at the next word not asked. After `Finish`, **All checked**: how many more words are mastered, how many stay new, `Each of the 104 comes back once in Review, in 3 to 9 weeks.`, the level's bar, `Done` and `Undo`.
  - **Saved tab:** Source filters (`All`, `Talk To Me`, `Test Me`) and the words saved while practising the active level or below: this level's first, then each lower level's, newest first within each; the count on the tab is all of them. A word with a card opens it (`SAVED WORD`); one without (above HSK 3) is listed from its snapshot with its badge and cannot be opened. `Learn N saved words` counts and opens (`SAVED WORDS`) the words of the chosen filter that have a card and are not started yet; with none there is no button. Measure words live on the word card, not on list rows.
  - **Browse tab:**
    - Search bar using diacritic-normalising `searchKey()` (maps `ü`/`ǖ`/`ǘ`/`ǚ`/`ǜ` via NFD `u + U+0308` to `v` before stripping tone marks, strips spaces/apostrophes/hyphens, and matches hanzi, tone-marked pinyin, ASCII pinyin including `ü` as `v` or `u`, and English meanings) with clear button (`×`) and empty-search reset. Results are ordered by how well they match: the hanzi or a whole meaning first, then the whole pinyin, then the start of the hanzi or of the pinyin, or a whole word of a meaning, then a match anywhere inside, and equals keep the Browse order.
    - Horizontal **2025 syllabus topic pills** keyed to the active level (HSK 1–2: 5 macro-topics; HSK 3: 6 macro-topics), headed `HSK N WORDS` (or the selected topic name).
    - Curriculum-ordered word rows from `VOCAB_CATALOG_BY_LEVEL[level]` showing only `word`, `pinyin`, `meanings`, lowercase SRS status badge (`Mistake`, `Due`, `Mastered`, `New`; in place of `Learning`, three dots for the right days, read as `Learning, 2 of 3 days right`), and 44×44px timed audio button; tapping any row writes `vocabulary.word = { word, level, source: 'browse' }` and opens that exact word on `VocabularyLearn.dc.html`. Measure-word, `New meaning at HSK N`, and separable-verb details live on `VocabularyLearn` when tapped; `grammarId`, `alsoInLevels`, and `measureWords` stay in data and never render as raw IDs or row chip stacks.

### 5.2 `design/VocabularyLearn.dc.html` — New Word Discovery Card & Learn Summary
- **Header:** Back → `Vocabulary.dc.html`, level-aware tag (`HSK N NEW WORDS`, `HSK N WORD CARD` for a tapped Browse word, `SAVED WORD` / `SAVED WORDS`, or `HSK N SUMMARY` on completion), progress counter (`1 / 5` or `1 / 1`) and bar.
- **Word Card:**
  - **Card header:** One plain metadata line (`HSK N · pos · topic`) plus at most one conditional callout badge (`New meaning at HSK N`, `Separable · 离合词 (líhécí)` with `grammarId` in data only, or `Measure word: 本 (běn)`). If a word carries both a multi-sense/separable callout and a measure word in production data, the primary callout occupies the badge and the measure word appears in the context note.
  - **Core presentation:** Centered hanzi (`48px`), tone-marked pinyin, English meaning, optional V3/V5 context callout (`过去`/`站` earlier-sense reminder; `睡觉`/`说话`/`帮忙`/`游泳`/`见面`/`洗澡` split-usage example with full tone-marked pinyin), and normal + `0.75× Slow` audio buttons (`Playing…` state with duration derived from `BASE_AUDIO_MS / SLOW_RATE` and timer cleanup on unmount).
  - **Right days:** a started word shows under its meaning `✓ Mastered`, or three dots, `2 of 3 days right` and what is left: `2 more days in Pairs, Bubbles or the quiz.`, or `1 more day in Pairs or the quiz.` A new word shows nothing.
  - **Character meanings (behind a tap):** A 44px §6 disclosure button (`Character meanings`, `aria-expanded`, `aria-controls="learn-chars-panel"`, rotating chevron, collapsed by default) expands the 2-column character breakdown grid (`parts`). A word of one character has no such button, here or on its word card: it would only repeat the card. Passive recognition exposure (V6) is recorded automatically from the word's characters regardless of whether the learner opens the panel.
  - **Example sentence:** HSK `1..N` sentence with highlighted target word, tone-marked pinyin (with spoken tone sandhi), English translation, and audio button (shown when recorded or queued in §8 Audio Needs).
- **Transient Toast & Footer:** No persistent schedule banner; a brief dismissible confirmation toast appears only after advancing a card. A word not started yet has two footer buttons (a word already started keeps its schedule: it shows its status, its next review and `Done`). The buttons state their `srsSchedule`-computed next review directly: `Already know` (`In 4 days`) and `Add to review` / `Add & finish` (`Tomorrow`). Completing the final card transitions to an inline **Learn Summary** showing each learned word with its `Tomorrow` / `In 4 days` schedule pill (no `mw:` pills) and links to `Back to Vocabulary` (`Vocabulary.dc.html`) and, only when something is due, to `Review due words` (`VocabularyReview.dc.html`, preserving `vocabulary.level`).

### 5.3 `design/VocabularyReview.dc.html` — Spaced Review
- **Header:** Back → `Vocabulary.dc.html`, and the `HSK N REVIEW` progress bar (`1 / 5`, plus `· Retry` on re-queued `Again` cards).
- **Recall cards:**
  - **Front (initial state):** Quiet focus card with large hanzi (`64px`; a long word smaller, 9.6), `Listen` and `Pinyin hint` pills, optional `Retry (k/3)` badge only when re-queued, and a single `Show answer` CTA below (no duplicate `Flip` button, no top chip trio, no helper prose).
  - **Back (revealed answer + self-rating):** The hanzi again at `44px` (a long word smaller, 9.6). Plain `HSK N · pos` line, optional `Retry` and `mw:` badge, normal & `0.75×` audio (`Playing…`, timer cleaned on unmount), meaning, character breakdown (words of two or more characters), and HSK `1..N` example sentence.
- **No gap-fill, for now:** review is flashcards. The owner left the gap-fill out of the pilot on 26 December 2026; it comes back in phase 4, and only with sentences written for it, each with one right answer. The last version of its code is at commit `889069b`. What four checks taught: the example sentences were written to explain a word, not to test it, so a second word often fits, and neither synonym groups nor lists read by hand closed that. `design/VocabularyReview.dc.html` still draws the gap-fill.
- **Shared Rating Bar & Exit:** A 4-button SRS self-rating bar (`Again`, `Hard`, `Good`, `Easy`) styled from `RATING_TONES` appears below the Recall Back, with intervals (`Tomorrow` / `In N days`) computed dynamically via `srsSchedule` (and fixed at `Tomorrow` on same-session `Again` retries per `docs/srs.md`, preserving the C3 fix). `"End session & view summary"` → `VocabularySummary.dc.html` hands over `vocabulary.level` and `vocabulary.reviewSession`.
- **Completion:** Derives `isDone = pos >= queue.length` and links to `VocabularySummary.dc.html` (handing over `vocabulary.level` and `vocabulary.reviewSession`).

### 5.4 `design/VocabularySummary.dc.html` — Review Session Summary
- **Header:** Back → `Vocabulary.dc.html`, `HSK N SUMMARY`, completed bar (`5 / 5`).
- **Completion Header Card:** Calm confirmation (`Well done!`, dynamically computed `5 HSK N words reviewed · M due tomorrow`; `5 words reviewed` when they are of several levels; `· M due tomorrow` is left out when M is 0) plus a 44px §6 disclosure control (`Rating breakdown`, `aria-expanded`, `aria-controls="summary-ratings-panel"`, rotating chevron, collapsed by default) that expands the 4-tile self-rating counts (`Again`, `Hard`, `Good`, `Easy`) on tap. No percentage grade, no `Coming back next` 3-bucket card, and no exam-part badge.
- **Words in This Session Card:** Derived from `vocabReviewSet(level)` and `vocabulary.reviewSession` (or the level's default ratings when opened standalone), listing every reviewed word with `word`, `pinyin`, `meanings`, and computed next-review pill (`Tomorrow`, `In N days`)—no `mw:` pills. For sessions of `≤ 10` words all rows show directly without a filter bar; longer sessions (`> 10` words) may show an `All / Soonest` filter.
- **Footer:** stays in view at the foot of the screen while the list scrolls, as the `Learn N saved words` button of 5.1 does, and so do the buttons of the Learn summary (5.2) and the quiz results (5.6). When the screen holds less than 600 px, or 37.5 lines of the browser's text, they stand at the end of the page: a phone on its side, a low window, or text or zoom large enough. With a phone's text alone enlarged they stay, and hide nothing for good. `Back to Vocabulary` → `Vocabulary.dc.html` and dynamic `Learn 5 new words` → `VocabularyLearn.dc.html` (preserving `vocabulary.level` and clearing `vocabulary.word`).

### 5.5 `design/VocabularyQuiz.dc.html` — Multiple-Choice Word Quiz
- **Header:** 44px round white back button → `Vocabulary.dc.html`, `HSK N WORD QUIZ` label, progress counter (`1 / 10`), and blue progress bar.
- **Controls Row (light, no pre-start settings screen):**
  - One two-option direction switcher (`中文 → EN` default | `EN → 中文`, `aria-label`s `"Chinese to English"` and `"English to Chinese"`). Switching always takes effect from the next question (including on question 1, so flipping direction never reveals the current prompt's answer), confirmed with a one-line status note (`"Switches to EN → 中文 from next question"` / `"Switches to 中文 → EN from next question"`), while the score carries on. On the last question, the switch keeps showing the active direction and tapping the other direction shows `"EN → 中文 applies to your next round"` (naming the queued direction). `See results` writes `vocabulary.quizDir` so **Play again** carries the direction into the next round (falling back to `QUIZ_DIRECTION = 'zh-en'` when standalone).
  - One compact `Pinyin on` / `Pinyin off` toggle button (`aria-pressed`). When off, pinyin hides on the prompt (`中文 → EN`) and on the Chinese options (`EN → 中文`) until an option is tapped, then reveals automatically in the feedback.
- **Prompt & 4 Options:**
  - **Chinese → English (`中文 → EN`, default):** Large simplified hanzi (`52px`) + tone-marked pinyin (when enabled) + HSK level badge (`HSK 3`, `HSK 2`, `HSK 1`) and live right count; 4 option buttons (`A–D`, ≥ 56px tall, each with an `aria-label`) showing short, unambiguous English glosses.
  - **English → Chinese (`EN → 中文`):** Large English gloss prompt; 4 option buttons (`A–D`) showing simplified hanzi with tone-marked pinyin (when enabled).
- **Answer Lock & Feedback:**
  - Tapping any option locks all four buttons. Correct turns green with a checkmark icon and `"Correct"` label; a wrong pick turns red with a cross icon and `"Wrong"` label while simultaneously highlighting the correct option in green (colour never carries meaning alone).
  - A compact feedback strip shows the word's hanzi, tone-marked pinyin, English meaning, and a 44px `Listen` button (`Playing…` timed UI state using `BASE_AUDIO_MS`, cleaned up on unmount and on advance).
  - Below the feedback, a 52px `Next` button advances to the next question; on the final question once answered, it reads `See results (N / total)`.
  - **Stored as given:** each pick is stored at once (`docs/srs.md`, Right days), so leaving half way keeps what was answered, and a double tap counts once.
- **Word Selection & Distractor Rules (enforced in the app & `VOCAB_QUIZ_BY_LEVEL`):**
  - **Word pool:** 10 words of levels `1..N`, met or not, one for each written word and pinyin, drawn by weight (`docs/srs.md`, Which words a round takes). A miss on a word not started leaves it new (`docs/srs.md`, Right days).
  - **Curated short glosses:** Each word uses one short, deliberate English gloss from `word_curriculum.json` (`shortMeaningsByLevel[level][0]`) rather than raw CC-CEDICT `meanings[0]` (which often leads with secondary senses such as `"within"` for `中`).
  - **Distractor selection:** All 3 distractors come from the **same HSK level band** and **same part of speech** where possible, and must **never be a synonym or near-synonym** of the target word (e.g. never `认为` against `以为`, never `帮助` against `帮忙`, never `简单` against `容易`) and must have mutually exclusive English glosses so strictly one option is correct in both `中文 → EN` and `EN → 中文`.

### 5.6 `design/VocabularyQuizResults.dc.html` — Quiz Results
- **Header:** Back → `Vocabulary.dc.html`, `HSK N WORD QUIZ`, completed bar (`total / total`).
- **Score Card:** score tile (`right / total`), a heading (`Clean sweep!` with none missed, `Nice work!` at 60 % or more, else `Round complete`), `N right · M missed`, and, when a missed word was a started one, which the miss makes due, `Missed words are due today.`, or `Missed words you have started are due today.` when some missed words are new. A new word missed stays new: with none started there is no line.
- **Missed Words List:** `MISSED WORDS (M)`: hanzi, pinyin, meaning, `✕` with three empty dots, and `Listen`. With none, `No missed words`.
- **Marks:** under it `Right on 3 different days = mastered.`, then a tile for each word answered right with its dots or `✓ Mastered`, as the words stand now. The three marks are read as `2 of 3 days right`, `Mastered` and `Missed, 0 of 3 days right`.
- **Actions:**
  - **Review these** (primary blue button, shown when a missed word is due): Review, with those missed words first.
  - **Play again** → `VocabularyQuiz.dc.html` (clears `vocabulary.quizResult`, preserves `vocabulary.level`, starts in any direction carried over via `vocabulary.quizDir`; promotes to primary style where there is no `Review these`, as on a clean sweep).
  - **Done** → `Vocabulary.dc.html`.

---

### 5.7 `design/VocabularyGames.dc.html` — Games

Four games, **Build the sentence**, **Tones**, **Bubbles** and **Pairs**. The files the first two read are in `docs/contracts/content.md`; Bubbles and Pairs are made from the word cards.

#### Entry and rounds
- **Entry:** one row **Games** (`Sentences · Tones · Bubbles · Pairs`) on Vocabulary › Today, under Word quiz, opens **Games**: one large card for each game that exists. Today may then scroll a little in a phone browser.
- **Round:** 10 items (fewer for long sentences, see the steps). No lives, percentage, timer or streak. Header: `BUILD · HSK 3`, `TONES · HSK 3`, `BUBBLES · HSK 3` or `PAIRS · HSK 3`, and `3 / 10`.
- **A missed item** (in Pairs, on a board of its own) comes back once, at the end of the round, marked `AGAIN`. The counter stays at the round's size. Missed again, it shows the answer and the round goes on. The second try does not count for steps or tone pairs.
- **Which items:** Build the sentence and Tones draw a round at random from those of the step, none twice, each with a chance in proportion to its weight. Tones: 3 if missed last time, else 0.05 for a mastered word, 1 if never played, 0.25 if right last time. Build the sentence: 3 if missed last time, 1 if never played, 0.05 if right last time; whether its words are mastered does not matter, as order is what it trains. In both, an item of a level under the learner's has its weight times 0.25. In Tones a round has one mastered word at most while the others of the step can fill it; one missed here last time counts as missed. Saved words above the level are not used. Bubbles and Pairs draw by `docs/srs.md`.
- **Right days:** the first answer to a word in Bubbles and Pairs is stored as it is given and counts towards mastered (`docs/srs.md`, Right days; the third right day comes only from Pairs or the Word quiz). A miss makes a started word due today. Tones and Build the sentence count nothing and move no review date.
- **Feel:** a tile slides to its place (150 ms); when right, the parts of the pattern rise one after another and the sentence is heard; a tone shape draws itself as the word sounds. **Round done** shows one stamp for each item (the word; for a sentence, its card's word), one line on what comes next, `Play again` and `Done`, with a two-note chime made in code. In Bubbles and Pairs a tile for each word stands in place of the stamps, with its dots, `✓ Mastered` or `✕` for a miss, over `Right on 3 different days = mastered.` and the level's bar. After a round of Bubbles that left a word at two days, both from earlier days, the line ends `, the 3rd in Pairs or the quiz.` With reduced motion every final state shows at once.
- **Offline:** the data ships with the app. A round fetches its clips at its start, and Round done fetches the next round's. Sentences work without sound (`Audio unavailable offline`). Tones only uses words whose clip is on the device; with none it says `Connect once to get the sounds.`
- **Screen reader:** tiles are buttons (`lang="zh-CN"`) in two named groups, "Your sentence" and "Words"; each change is announced ("3 of 6 placed") and results are read as status. Tone buttons are "Tone 1, high" and so on. Before the answer, no character or pinyin of a tone word is in the page. Focus goes to the round label on each new item.

#### Build the sentence
- An English sentence and shuffled Chinese tiles. Tapping a tile places it; tapping a placed tile takes it back, its gap stays ringed and the next tile fills it. **Check** turns on when all tiles are placed and stays at the foot of the screen; only the middle scrolls. The box for the sentence has the room of its longest arrangement from the start, so the words under it never move. Punctuation is not a tile. Pinyin is under the tiles at HSK 1 and 2, and at HSK 3 only after Check.
- After Check: **Correct**, **You may hear this** (a spoken order), or **Not this order** with the learner's own order and then **Say it like this**. The English stays on top. Both show the **pattern**: each part with a plain label above it and pinyin below, two named blocks for two clauses (where the order shown mixes the two, one block in that order, without names), and one line for each clause that says why. Correct also shows one other right order in full, if there is one.
- `Listen` (`Playing…`) plays the sentence, on its own when the learner was right. A recording is in one order: if the learner's right order differs, the line under it reads `Recorded as: …`. A sentence with no recording has no `Listen`.
- **A right order is never marked wrong.** Each sentence has two lists. `orders` are the neutral written sentences a teacher would offer, with a time or a place moved as the usual case (the time, or the time and then the place, before the person; the person before or after 因为, 虽然, 如果 or 只要, the person and then the time before 因为 or 虽然, or named in only one of two clauses that share them; the time before 想, 打算 or 都要): they are shown as right and as "Also right", and two agents of different models, the second working from the shuffled tiles and the English alone, both accept each. `spoken` are right orders with one part put in front as the topic, a place (在饭店他们吃午饭), a destination (学校我昨天没有去) or the thing the action is done to (午饭他们在饭店吃), where that is natural in the sentence; a script makes these the same way for every sentence. A review lists the other spoken shapes by hand: place, then time, then person; the time after 想, 打算 or 都要; a time that asks, before the person; a suggestion, request or reason said second, where no linking word forbids it; any part put in front for stress. So are these, all in `orders`: 给 and who, before the verb or behind what is handed over or sent; two things said side by side in either order, where the English gives none; 已经 before or behind the place; a 比 part before the first verb or before the 得 one; a reminder before or behind the occasion it is for (记得出门, 出门记得); 要 before the action that takes the time or before the time; and what one has a view of, before or behind 觉得. In `spoken`: an activity said first as the topic (做饭我哥哥做得…); 已经 between the verb and the length of time; 给 and who behind something done for them; the time behind 喜欢 or 别忘了; and 都 behind 给 and who. A time does not cross 让 or 叫: before it, it is the time of the asking, and where one order of the two is right a review lists it for that sentence alone. Neither list has a part moved to the very end as an afterthought, two clauses the other way round where a linking word forbids it, a time taken away from its 就 or 才, a time behind 就 or inside 要 … 了, a 说 moved behind a 他 it covers, or a clause whose missing person would be taken for someone else. A learner who builds one is not marked wrong, the game says `You may hear this. The usual order:` and shows the first order with its pattern, and it is never offered as "Also right". An order in neither list is wrong, so is anything moved behind its verb (已经 before a length of time is the one exception) or to the end (我去中国下个月): that is the mistake the game is there to teach against. A script tries every one-tile move and swap, and both judge each. An order the second agent refused and a later review found right is added by hand. A sentence with more than six neutral orders is cut again. An order the third reader rates natural with the same meaning (`scripts/sentences/judge.json`) is accepted: in `orders` where one of the shapes above says so and there are not yet six, else in `spoken`, which has no limit; it stays out only where it is one of the shapes neither list has, named in that file. A listed order that reader refused is named there with why. A third agent reads a sample of 5 % before release, and a right order it finds missing sends that whole batch back.
- **Sources:** the recorded example sentences of the word cards first, then new sentences, silent until recorded. The `order_words` quiz items serve only if cut again into parts. No sentence has been read by a native speaker.

| Step | Tiles | Characters | What comes in | Example | Levels | Round |
|---|---|---|---|---|---|---|
| 1 | 3–4 | up to 8 | who, does, what | 我喝热茶。 | 1 | 10 |
| 2 | 4–5 | 9–11 | when, where | 我们明天下午去商店。 | 1, 2 | 10 |
| 3 | 5–6 | 12–15 | with whom, how long, 了, 过, 没 | 我和朋友今天下午在学校看书。 | 1, 2, 3 | 10 |
| 4 | 6–7 | 16–19 | 比, 把, 被, result and place after the verb | 我哥哥每天早上比我早一个小时起床。 | 2, 3 | 8 |
| 5 | 7–8 | 20–25 (18 with two clauses) | two clauses: 因为…所以, 虽然…但是, 如果…就 | 因为昨天下雨了，所以我们没有到外面打球。 | 2, 3 | 6 |
| 6 | 8–10 | 26–34 | two long clauses, with 把 or 比 inside | 虽然昨天下了很大的雨，但是我还是坐公交车去图书馆把那几本书还了。 | 3 | 5 |

A sentence's step is the lowest one that holds both its tiles and its characters. A sentence of HSK 2 or 3 below that level's lowest step stays cut in `scripts/sentences/` and is not written, because a round never reaches it.

A level starts at its lowest step. **Up:** two rounds in a row with at least 80 % right at the first try. **Down:** one round with 40 % or less. No count is shown: the end says only `Next round: longer sentences`, `Next round: shorter sentences` or, where the step stays, `Next round: a new mix`. A step with too few sentences for a round is filled from the nearest steps, the shorter first. The end stamps each sentence with its card's word, or else with its verb.

#### Tones
- A word sounds. The screen shows a speaker button (`Tap to hear`) and four tone shapes on a five-line pitch grid, captioned `1st · high`, `2nd · rising`, `3rd · dipping`, `4th · falling`. **No character or pinyin shows before the answer.** The tones can be tapped once the word has begun to sound. One tap answers one syllable; two syllables fill two slots, and tapping a filled slot (`×`) changes it. Then come the character, pinyin and meaning.
- After a miss on a one-syllable word, when a recorded word of the learner's level or below has the same sound in the tone picked (the lowest `rank` of several), both show (`You picked · 4th 卖`, `It was · 3rd 买`), play one after the other, and `Hear both` plays them again. Otherwise the pick shows its shape only.
- **A word that cannot be heard** is never judged: the speaker shows its failed icon, a tap tries again, and the button at the foot reads `Skip this word`. A skipped word is not kept, not counted and does not come back in the round, and a round with one leaves the step and the pairs as they were. If no word was answered, Round done says only `Connect once to get the sounds.`
- **Steps:** (1) one syllable; (2) **your pairs:** words of the two tones mixed up most, and of the second pair if it too has 2 or more; (3) two syllables. From 1, a round with at most 2 first misses goes to 2 (to 3 if no pair has 2 or more). From 2, such a round goes to 3, and one with 6 or more goes back to 1. From 3, a round with 6 or more goes back to 2 (to 1 if no pair has 2 or more). The end line names what comes (`Next round: 3rd or 4th tone`, `two syllables`).
- **The recording is what counts.** Left out: words recorded inside a phrase (a card with `say`), neutral tones, two third tones in a row (by ear the same as 2 + 3), and words of three or more syllables. So are a word with an erhua 儿 (哪儿; the 儿 is a written syllable with no tone) and 谁 (nothing says whether its clip says shéi or shuí), and a later sense that shares a recording (过去, 站) is listed once. For 不 and 一 the card's pinyin already writes the spoken tone, and the answer adds `不 is bù, but bú before a 4th tone.` or `一 is yī alone, yí before a 4th tone, yì before a 1st, 2nd or 3rd.` For a third tone before a 1st, 2nd or 4th it adds `Before another tone, the 3rd stays low.`
- **Pitch check:** the pitch of every clip the game uses is checked before release, and a clip that fails is left out.

#### Bubbles
A word sounds and the learner taps its bubble before the bubbles float away.

| Step | Bubbles | The wrong ones | Time to float up, from the end of the clip |
|---|---|---|---|
| 1 | 3 | sound and look clearly different | 12 s |
| 2 | 4 | one sounds or looks like it | 10 s |
| 3 | 4 | as many as there are, up to three | 8 s |

- **Words** and **which ones:** as in Pairs, without the words recorded inside a phrase (a card with `say`). A round is 10 words, one of them mastered at most as in Pairs, and at every step they are the next in the drawn order, whatever is like them: what is alike goes into the bubbles beside the word, and where the step asks for more than there are, other words make up the rest. Not asked: a word of two readings (谁, shéi/shuí), as it is not known which its clip has, and a word that no other is written as long as (不好意思).
- **On a bubble:** the characters, and pinyin at HSK 1 and 2. Never the meaning.
- **Sound alike:** as many syllables, one of which differs: in its tone only, or by z/zh, c/ch, s/sh, n/l, j/zh, q/ch, x/sh, j/q, b/p, d/t, g/k, r/l, f/h, an/ang, en/eng, in/ing, ian/iang, uan/uang, ou/uo, u/ü, e/er, ie/üe or un/ong. In words of two syllables or more the one that differs may be any other (电视, 电脑). A third tone before a third counts as a second. **Look alike:** as in Pairs. Two that differ in tone only are alike too (司机, 四季). Of a pinyin with two readings the first counts. Words written as long and of as many syllables fill up, where there are enough, so that length does not give the answer away. At step 3 at least one other bubble is as long in writing as the word: where the alike words took every place and none is (好玩儿 among 好吃, 好听, 好看), the last of them gives its place to one that is.
- **Never together:** two words that sound the same (他 and 她) or are written alike. Two that differ in tone only are used together only when both are in `games/tones.json`, whose clips passed the pitch check.
- **Layout:** two columns, the right one half a step lower; with three, two and one below. The group moves as one and each bubble sways. 112 px, 106 below 350 wide, 88 on a screen under 640 high.
- **Sound and motion:** bubbles can be tapped once the clip has begun and rise once it has played to its end; one that was cut off leaves them resting. At the top all leave together, and can be tapped until they are gone. `Hear again` plays the word again and brings them back to the bottom, as often as wanted. A hidden page stops them, and so does a bubble that takes the keyboard's focus. With less than 40 px to rise (a phone on its side) they rest. A pond of another height, as after the phone is turned, is measured again and they start from its foot. A right tap leaves the group where it is.
- **Float | Still,** beside the speaker, kept on the device. Still: the bubbles rest and never leave. The `AGAIN` try is always still, and so is every word with reduced motion; the switch is then not shown.
- **Right:** the other bubbles burst, the right one pops green, then a card with the word, pinyin and meaning, and the word sounds again. **Wrong:** as a Tones miss: `You picked` over `It was`, each with pinyin, meaning and speaker, both played one after the other, and `Hear both`. **Floated away:** `It floated away` with the word, pinyin, meaning and a speaker, and `Keep bubbles still`. It is neither right nor a miss: no right day, none lost, and the word is not sent to Review. It comes back as `AGAIN` and is remembered by the game as missed.
- **A word that cannot be heard** is never judged, as in Tones: `Tap to hear` where the browser wants a tap first, and on a failure the failed icon and `Skip this word`. Offline only words whose clip is on the device; with none, `Connect once to get the sounds.`
- **Steps**, for each level, up and down as for sentences. **The end line:** `Next round: closer sounds` after a step up, `easier words` after a step down, else `a new mix`.
- **Screen reader:** the switch comes before the bubbles, which are buttons in a group "Words", each named by its word alone (`lang="zh-CN"`). Each outcome is read as status.

#### Pairs
- **Words:** the cards of the learner's level and below, one for each written word and pinyin. **Which ones:** drawn by weight, as `docs/srs.md`, Which words a round takes.
- **A round** is 10 words on two boards of 5. The draw gives the whole pool an order, with one mastered word before all that are not (`docs/srs.md`), and the two boards take a second only where they cannot be filled without it. A board begins with the word that is next in it and takes the others as the step lets them stand together. Words on the left, meanings on the right (the card's short gloss, in full), and one meaning more than there are words, of the same part of speech as one of them. Tap a tile on either side, then one on the other. Tapping a chosen tile drops it; tapping another of the same column moves the choice. No dragging.
- **Right:** both tiles turn green with `✓` and stay where they are, the word sounds, and it shows small on its meaning. Tapping a joined tile plays it again. **Wrong:** both turn red with `✕` and `Not a pair` until the next tap. A second wrong join of the same word shows its pair, without `✓`; it counts in the header. The header counts words joined, of 10.
- Pinyin is under the words at HSK 1 and 2, and at HSK 3 only once a word is joined.
- With the board done the meaning left over fades; `Next five` after the first board, `Next` after the others.
- **A missed word** is the Chinese word of a wrong join. After the two boards they come back on one board (five at most: every missed word can, as the ten of a round never clash), made up to three with words already joined, with one meaning more. It adds nothing to the count, the steps or what is kept.
- **Never together** in a round, over both boards, nor with a board's extra meaning: words of one group of `words/synonyms.json`, words that share a meaning (the Word quiz's test), or a word inside another (学 and 学习). So never two written alike, and never two of one gloss.
- **Steps**, for each level, up and down as for sentences. No two words of a board share a character or look alike, but for its couples: (1) none; (2) one couple at most, which shares a character or looks alike; (3) two couples at most, each looking alike. A board takes its words as they come in the drawn order, and a word taken may bring the first in that order that may join it in a couple, which is a draw by weight among all of them. A partner is never of a lower level than the word that brings it, nor a mastered word while other words can fill the boards, so that no word comes much more than twice as often as the average word of its weight, or up to about three times at HSK 3 step 3. The random draw comes first: once most of a level is mastered there are few alike couples left, and steps 2 and 3 play close to step 1. **Look alike:** as many characters of which one differs (电话, 电脑), or two single characters listed in `characters/groups.json`.
- **The end line:** `Next round: closer words` after a step up, `easier words` after a step down, else `a new mix`.
- Without sound the game plays the same (`Audio unavailable offline`, or `Audio unavailable` where a clip fails with a connection).
- **Screen reader:** two groups, "Words" and "Meanings", of toggle buttons; a joined one stays in reach (`aria-disabled`); "joined", "Not a pair" and the count are announced. With reduced motion nothing shakes or settles.

#### What is kept
A number from 0 to 6 for each of the six pairs of tones: a miss adds 1 to its pair (in two syllables, for the syllable that was wrong), and after a round a pair with no miss drops by 1. A pair counts from 2. Also the step, and which items were seen and whether missed. For Bubbles and Pairs, the step and the good rounds in a row of each level, and for each word shown whether its last first answer was wrong; for Bubbles also on which date, and Float or Still. **Kept on the device only** (IndexedDB, per user): it does not follow the learner to another device, and Safari may clear it after seven days without use if the app is not on the Home Screen.

---

## 6. Data Requirements

All HSK word lists come from **`data/hsk/2025/`** (`hsk1.json` … `hsk6.json`, `hsk7-9.json`), `characters.json`, `grammar.json`, and `levels.json`. Every screen uses the data's canonical field names (`word`, `pinyin`, `meanings`, `measureWords`, `level`, `alsoInLevels`) and integer `level` ids `1..7` (`7` = `HSK 7–9`).

| Screen | Data Needed | Fields | Source |
|---|---|---|---|
| `Vocabulary` (Today) | Profile level, counts & daily deck | `level` (`1..7`), `highestUnlocked` (`1..7`), `LEVELS` (from `levels.json`), `dueCount`, `overdueCount`, `masteredCount`, `learningCount`, `dailyNewDone`, `newWords[]` (`word`, `pinyin`), `savedCount` | `levels` module + `data/hsk/2025/` + `word_curriculum.json` + `profiles` & `review_items` |
| `Vocabulary` (Saved) | Cross-section saved words | `word`, `pinyin`, `meanings[]`, `measureWords[]` (filtered ≤ word's level, shown on card), `level`, `grammarId?`, `source` (`'saved_from_talk' \| 'saved_from_test'`), `savedAt`, `srs`, `audioWordUrl` | `review_items` (`source != 'level'` and `saved_at_level <= hsk_level`; saved words may be above the learner's level). A saved word with no card in the app is shown from its `snapshot`, without an example |
| `Vocabulary` (Browse) | Level-keyed curriculum catalog | `word`, `pinyin`, `meanings[]` (level-scoped), `measureWords[]` (filtered ≤ active level via `grammar.json`, shown on card), `level`, `alsoInLevels[]`, `primaryTopic`, `curriculumRank`, `separable`, `grammarId?`, `status` (`'new' \| 'learning' \| 'due' \| 'mistake' \| 'mastered'`), `audioWordUrl` | `data/hsk/2025/` + `word_curriculum.json` + `grammar.json` + `srs.status()` |
| `VocabularyLearn` | Full discovery card | `word`, `pinyin`, `meanings[]` (level-scoped), `pos`, `measureWords[]` (level-gated), `level`, `alsoInLevels[]`, `priorSense?`, `primaryTopic`, `separable`, `separableNote?`, `grammarId?`, `parts[]` (`char`, `pinyin`, `gloss`), `example` (`before`, `after`, `pinyin`, `english`, `audioUrl`), `audioNormalUrl`, `audioSlowUrl` | `data/hsk/2025/` + `word_curriculum.json` + curated HSK `1..N` examples + cached ElevenLabs audio |
| `VocabularyReview` | Due queue | Full word entry + `srs` (`reps`, `intervalDays`, `ease`, `lapses`, `dueAt`) + computed `previewIntervals(srs)` | `review_items` (due words, shortest interval first, then saved words never studied) + `srs` module |
| `VocabularySummary` | Completed session log (`vocabulary.level`, `vocabulary.reviewSession`) | `level`, `items[]` (`word`, `pinyin`, `meanings[]`, `srs`, `rating`) — rating counts, tomorrow count, and next-review labels derived via `srsSchedule()` from `VOCAB_REVIEW_BY_LEVEL[level]` | Session state on the device; no study history is stored |
| `VocabularyQuiz` | Level-matched practice round (`vocabulary.level`, `vocabulary.quizDir` fallback `QUIZ_DIRECTION`) | `direction` (`'zh-en' \| 'en-zh'`), `questions[]` (`level`, `answerIdx`, `options[4]` of `{ word, pinyin, gloss }`, plus `audioNormalUrl` for the answer) | words at `level <= N` drawn by weight from `review_items` (`docs/srs.md`) + `data/hsk/2025/` + `word_curriculum.json` (curated `gloss`, `pos`, synonym exclusion list) + cached ElevenLabs word audio |
| `VocabularyQuizResults` | Round result (`vocabulary.level`, `vocabulary.quizResult`) | `total`, `missed[]` (`word`, `pinyin`, `gloss`, `level`, `audioNormalUrl`) derived from `VOCAB_QUIZ_BY_LEVEL[level]` | Quiz session state passed from `VocabularyQuiz`; each answer is stored as it is given (`docs/srs.md`, Words mastered by playing); **Review these** only opens `VocabularyReview` |

---

## 7. Adaptation to HSK Level (HSK 3.0, 2025 Syllabus)

- **Level representation & access:** Uses integer `level` `1..7` (`7` = `HSK 7–9`) and cumulative syllabus display counts (`300 / 500 / 1,000 / 2,000 / 3,600 / 5,400 / 11,000`). Which levels can be practised, are locked or are coming later is in `docs/contracts/app.md` (Levels); the next level offers a read-only preview (`ProfilePreview.dc.html`). Saved words from Talk To Me / Test Me remain practisable above the active level.
- **Example sentence & exam-item ceiling:** Every example sentence, and every Reading-format gap-fill item written in phase 4, for HSK `N` uses exclusively words from `data/hsk/2025/` levels `1..N` (verified automatically against the JSON word lists), with at least one level-`N` word per item.
- **Pinyin scaffolding:**
  - **Teaching cards (`VocabularyLearn`, `Recall cards` back, all feedback & Browse/Saved lists):** Always display tone-marked pinyin.
  - **Exam-shaped review prompts (planned for phase 4):** Follow `docs/hsk-exam-format.md` §12.3 strictly—pinyin printed above all Chinese at **HSK 1–2**, and **no pinyin and no English** from **HSK 3 upward** until after the learner checks their answer.
- **Daily new-word default:** `5/day` for HSK 1–3, configurable up to `10–20/day` for HSK 4–9.

---

## 7a. The full word catalogue (HSK 1–3)

**Vocabulary builds up.** At HSK N, Browse and search cover every word of HSK 1..N (`vocabWordsUpTo(level)`: this level's words first, earlier levels' with a small level badge), and a chip narrows the list to `HSK N only`. HSK 1 shows only HSK 1. Opening a lower-level word opens its own card (`vocabulary.word` names the level whose list shows the card, which `vocabWordPickFrom` accepts at or below the learner's level). The topic chips list the topics that have words in the current scope: HSK 3's own words use the six HSK 3 macro-topics, and the HSK 1–3 view adds Basic Info for the earlier words.

`VOCAB_CATALOG_BY_LEVEL` holds **every word of the official HSK 3.0 lists for HSK 1–3** (`data/hsk/2025/`): one base card per word (300, 197 and 496), in list order (most frequent first), plus the later-sense cards. A card with `newSenseAt: N` is a later sense of a lower-level word, listed under HSK N with its note ("New meaning at HSK 3"): 站 "to stand" and 过去 "the past" at HSK 3, after 站 "station" and 过去 "to go over" at HSK 2 (so the HSK 3 list shows 498 cards). It is generated, never typed by hand:

- **Sources.** The 55 hand-made cards (`data/vocab_gen/existing.json`; they keep every field, including their status and notes) and 940 generated ones (`data/vocab_gen/out/*.json`). The generated cards were written by ten writer agents from `data/vocab_gen/BRIEF.md`, cross-reviewed card by card by five other agents (`data/vocab_gen/REVIEW.md`, notes in `data/vocab_gen/review/`), and de-duplicated (`python3 scripts/vocab_dupes.py`: no two example sentences with a difflib ratio of 0.8 or more).
- **Validator.** `python3 scripts/vocab_check.py data/vocab_gen/existing.json data/vocab_gen/out/*.json` (tests: `scripts/tests/test_vocab_check.py`). It checks each card's shape and topic, segments every example sentence over the official word lists and rejects any word above the card's level, and checks the pinyin syllable by syllable against the dictionary reading of each word, including the 一 and 不 tone changes and where a neutral tone is allowed. It cannot judge naturalness or the reading a polyphonic character takes in context; the reviewers did. The build runs it and refuses to build on any error.
- **Build.** `python3 scripts/vocab_build.py` writes every generated unit of `scripts/units/vocabulary.js` (each marked "generated by scripts/vocab_build.py"): the catalogue; `VOCAB_DECK_CARDS` and `VOCAB_DECK_AUDIO_SRC`, only the cards and clips the learn, review, quiz and Saved decks name, so Review, Quiz, Quiz results and Summary do not carry the whole catalogue (only the hub and Learn do); `VOCAB_AUDIO_SRC` (hand-kept entries, then every round-11 clip a card plays); `VOCAB_MW_PINYIN`; and `VOCAB_LEVEL_PROGRESS`'s `mastered` / `learning` / `total` (cumulative over the levels up to N, as the hub and Profile show them; `total` counts each word once, 300 / 497 / 993). `--check` fails when `vocabulary.js` differs from the build or a card has no recording.
- **Separable verbs.** Every separable verb of HSK 1–3 named in `data/hsk/2025/grammar.json` (G1-007, G2-005, G3-005, G3-006: 19 verbs) is flagged `separable` with its `grammarId`; the hand-made cards keep their own note, the others get one that says what can go inside (了, 过 or a measure word; 得 or 不 for 离开, 完成, 分开).
- **Statuses.** The sample learner's study state: `due` and `mistake` appear only on the words the review deck brings back; the other cards are filled in list order (HSK 1: 220 mastered, 50 learning; HSK 2: 90 / 50; HSK 3: 60 / 80; the rest new).
- **`say`.** A card whose word would be read wrongly on its own records a short phrase instead, and the audio maps are keyed by it: polyphonic characters (还 huán → 还书, 长 zhǎng → 长大, 地 de → 慢慢地…) and neutral-tone particles (的 → 我的, 吗 → 好吗, 子 → 桌子…). Every word Listen button plays `vocabSayText(card)`.

## 8. Audio Needs

**Status (2026-12-07):** with the full catalogue (§7a), every word and every example sentence is recorded by Yun (round 11, `assets/audio/r11/`; `assets/audio/README.md`). The tables below record the earlier prototype rounds.

All audio is produced from the product owner's **ElevenLabs** account. No audio is generated by this spec; UI controls map to this asset plan:

| Audio Item | Exact Text Spoken | Voice Type | Speed Variants | Generation Strategy |
|---|---|---|---|---|
| **Isolated word pronunciation** | The word's Simplified Chinese text (all 57 prototype words across HSK 1–3 Browse/Learn/Review/Quiz/QuizResults and Saved are already recorded in `VOCAB_AUDIO_SRC`) | **Yun** (female, standard Beijing Mandarin, clear studio diction) | **Normal (`1×`)** and **Slow (`0.75×`, `audio.SLOW_RATE`)** via pitch-preserved `playbackRate` (`VocabularyQuiz` and `VocabularyQuizResults` use `1×` only) | **Pre-generated** offline in batch for `data/hsk/2025/`, stored as compressed MP3/AAC keyed by `(word, pinyin, speed)`, cached on-device per HSK level |
| **Example sentence audio** | The full Chinese example sentence (all 10 HSK 3 Learn/Review sentences are already recorded in `VOCAB_AUDIO_SRC`; so are the 30 HSK 1, HSK 2 and Saved sentences below) | **Yun** (female, standard Beijing Mandarin, natural conversational prosody) | **Normal (`1×`)** | **Pre-generated** offline in batch, keyed by `wordId` + `exampleId`, streamed on demand and cached locally after first play |

### 8.1 Recorded Prototype Lines (HSK 1, HSK 2 & Saved — **232 Chinese characters**)

Every line below **is recorded** (`assets/audio/README.md`, round 9). In `app/` the audio comes from the full catalogue instead (§7a).

All 57 spoken isolated words (including every HSK 1, HSK 2, HSK 3 Learn, Review, Browse, Saved, and Quiz answer word) and all 10 HSK 3 Learn/Review example sentences already have recorded clips wired in `VOCAB_AUDIO_SRC` (`scripts/units/vocabulary.js`). 做, 哪, 中, 书 and 花 were recorded again on 2026-12-27, but their addresses are not on the design canvas, so they do not play there. The 15 extra HSK 3 Browse-only words display their example sentence without a sentence `Listen` button in the prototype (keeping their recorded word `Listen` and `0.75× Slow` audio) to stay within the 300-character prototype recording budget. The 30 lines, verbatim:

| Exact Text to Record | Voice | Screen(s) That Play It | Chinese Characters |
|---|---|---|---:|
| `他是我的好朋友。` | Yun | `VocabularyLearn` (HSK 1 Learn) | 7 |
| `今天的天气很好。` | Yun | `VocabularyLearn` (HSK 1 Browse tap), `VocabularyReview` (HSK 1 Review) | 7 |
| `谢谢你来看我。` | Yun | `VocabularyLearn` (HSK 1 Learn) | 6 |
| `我晚上十点睡觉。` | Yun | `VocabularyLearn` (HSK 1 Learn) | 7 |
| `请不要在这里说话。` | Yun | `VocabularyLearn` (HSK 1 Browse tap), `VocabularyReview` (HSK 1 Review) | 8 |
| `这件衣服很漂亮。` | Yun | `VocabularyLearn` (HSK 1 Browse tap), `VocabularyReview` (HSK 1 Review) | 7 |
| `我在学校学习汉语。` | Yun | `VocabularyLearn` (HSK 1 Browse tap), `VocabularyReview` (HSK 1 Review) | 8 |
| `我买了一本中文书。` | Yun | `VocabularyLearn` (HSK 1 Browse tap) | 8 |
| `她是我的汉语老师。` | Yun | `VocabularyLearn` (HSK 1 Learn) | 8 |
| `我爸爸在医院工作。` | Yun | `VocabularyLearn` (HSK 1 Learn) | 8 |
| `这家公司很大。` | Yun | `VocabularyLearn` (HSK 1 Browse tap) | 6 |
| `请喝一杯热茶。` | Yun | `VocabularyLearn` (HSK 1 Browse tap) | 6 |
| `我很喜欢吃饺子。` | Yun | `VocabularyLearn` (HSK 1 Browse tap), `VocabularyReview` (HSK 1 Review) | 7 |
| `我来介绍一下我的朋友。` | Yun | `VocabularyLearn` (HSK 2 Browse tap), `VocabularyReview` (HSK 2 Review) | 10 |
| `前面就是地铁站。` | Yun | `VocabularyLearn` (HSK 2 Learn) | 7 |
| `桌子上的花很漂亮。` | Yun | `VocabularyLearn` (HSK 2 Learn) | 8 |
| `明年我想去中国旅游。` | Yun | `VocabularyLearn` (HSK 2 Learn) | 9 |
| `我早上喝一杯咖啡。` | Yun | `VocabularyLearn` (HSK 2 Browse tap), `VocabularyReview` (HSK 2 Review) | 8 |
| `我每天坐地铁上班。` | Yun | `VocabularyLearn` (HSK 2 Browse tap) | 8 |
| `谢谢你今天来帮忙。` | Yun | `VocabularyLearn` (HSK 2 Learn) | 8 |
| `天气很热，我们去游泳吧。` | Yun | `VocabularyLearn` (HSK 2 Browse tap), `VocabularyReview` (HSK 2 Review) | 10 |
| `下个星期我们有考试。` | Yun | `VocabularyLearn` (HSK 2 Browse tap), `VocabularyReview` (HSK 2 Review) | 9 |
| `今天我有很多事情。` | Yun | `VocabularyLearn` (HSK 2 Browse tap) | 8 |
| `我已经准备好考试了。` | Yun | `VocabularyLearn` (HSK 2 Learn) | 9 |
| `今年我回家和家人过年。` | Yun | `VocabularyLearn` (HSK 2 Browse tap), `VocabularyReview` (HSK 2 Review) | 10 |
| `你姓什么？` | Yun | `VocabularyLearn` (HSK 2 Browse tap) | 5 |
| `这个菜有点儿辣。` | Yun | `VocabularyLearn` (Saved) | 7 |
| `请问可以看菜单吗？` | Yun | `VocabularyLearn` (Saved) | 8 |
| `我要两碗米饭。` | Yun | `VocabularyLearn` (Saved) | 6 |
| `我的汉语提高了很多。` | Yun | `VocabularyLearn` (Saved) | 9 |
| **Total (30 new lines)** | **Yun** | | **232** |

**Unified playback behavior (`docs/code-standards.md`, `audio` + `useAudio()`):**
- Only one clip plays at a time across the app; tapping another play button stops the active clip immediately.
- Every play button shows `"Playing…"` (or highlighted active state + `"Playing…"` `aria-label` on icon-only row buttons) while playing, returns to idle automatically when the clip finishes, and cleans up all timers/audio listeners in unmount cleanup (`componentWillUnmount` / `useEffect` cleanup).
- Slow speed is **`0.75×`** everywhere. Audio never auto-plays unexpectedly on `Browse`, `Saved`, or `Review` front.

---

## 9. Edge Cases

1. **First use (new learner, zero reviews):** When `dueCount === 0` and `startedCount === 0`, **Today's new words** promotes to the primary hero card (`Start your first 5 words`) and the due-review card shows *"Your review queue starts tomorrow once you learn your first words."*
2. **Empty states:**
   - **All caught up:** Shows *"All caught up for today · Next review tomorrow"* with gentle actions (`Learn 5 extra words`, `Browse HSK N list`).
   - **Empty Saved tab:** Explains how to save words in Talk To Me or Test Me.
   - **Empty Browse search:** Shows `No words found` with a tone-marked Chinese example from the active level and a `Show all HSK N` reset button.
3. **Repeated `Again` ratings ("leech" words):** Re-queued after 3 cards up to **3 retries per session** (keeping the `1 day` schedule). Across sessions, items last rated `Again` or `Hard` carry status `'mistake'` until next rated `Good` or `Easy`; at `lapses >= 6`, surface a quiet `"Tricky word"` tag in Browse linking back to `VocabularyLearn`.
4. **Large overdue backlog:** The queue holds the due words and the saved words never studied, the due ones first. Cap a single review session at **20 cards** by default (shortest-interval first so easy wins build momentum).
5. **No network / offline mode:** All lexicon, topic, grammar, and SRS data live on-device, so discovery and Recall review work 100% offline. Uncached audio shows a non-blocking dismissible toast (`Audio unavailable offline`).
6. **Very long words & 4-character idioms (`成语 · chéngyǔ`):** Hanzi scales by length as the prototypes draw it (1–2 characters: `64px` on the front of a review card and `44px` on its back, `48px` on the word card, `52px` in the quiz; `3 chars → 42px`, `4+ chars → 34px`), character breakdown switches to a 2×2 grid for 4-char idioms, and example sentences wrap naturally without truncation.
7. **Duplicate saves from Talk To Me / Test Me:** Saving a word already in `learning` or `mastered` state preserves its existing SRS record instead of duplicating it, and the Saved tab says so by the status on its row.
8. **Leaving mid-session:** In `VocabularyReview` and `VocabularyLearn`, each rating or decision persists immediately; tapping Back returns to `Vocabulary.dc.html` without losing progress. In the Word quiz, Pairs and Bubbles each first answer is stored as it is given (right days and misses, `docs/srs.md`), so leaving mid-round keeps what was answered and changes nothing for what was not. In Words I know, a screen counts once its button is tapped (5.1).
9. **Word quiz of a brand-new learner:** the row shows on Today with 10 words, as every word of the level can be asked.
10. **Word quiz with fewer than 3 valid distractors:** When the same-level, same-POS pool cannot supply 3 non-synonym distractors with distinct English glosses, the selector relaxes **POS matching first** (keeping the same HSK level band), then relaxes the **level band** to adjacent lower unlocked levels (`level - 1`, never above the learner's active level). It **never** relaxes the no-synonym / unambiguous-gloss rule; if a word still cannot form 3 valid distractors, that word is skipped for the round.
11. **Word quiz clean sweep:** the results hide **Review these** and the due line, show `"Clean sweep!"` over `"No missed words"`, and **Play again** is the primary button.

---

## 10. Open Questions for the Product Owner

1. **Citation tones vs. spoken tone sandhi in pinyin:** Should example sentences keep lexical/citation tones for `一` (`yī běn`) and `不` (`bùyòng`), or display spoken sandhi tones (`yì běn`, `búyòng`)? (Audio speaks natural sandhi either way.)
2. **ElevenLabs voice variety & `0.75×` slow files:** Should Vocabulary audio use one consistent Mandarin voice or alternate female/male voices? (Slow clips are decided: client-side `0.75×` playback, no separate files.)
3. **Cross-section link to Writing:** On `VocabularyLearn` or `VocabularySummary`, should words containing characters on the learner's handwriting list (`handwriteLevel <= N`) offer a shortcut *"Practise writing these characters"* into Writing, while skipping recognition-only characters (`handwriteLevel: null`)?
4. **Cross-level review queue:** When a learner unlocks HSK 4, should due words of lower levels stay mixed into their daily Vocabulary review queue, or be isolated per level? Built mixed, at or below the active level, until you say otherwise.
5. **Curated short meanings & AI-tagging QA:** Confirm the offline AI-tagging pipeline (§3.3) with ≥5% stratified human sampling (plus 100% review of all 105 `alsoInLevels` multi-sense entries) as the approved source for `word_curriculum.json`, including the short unambiguous `gloss` field and synonym-exclusion groups used by `VocabularyQuiz`.
6. **Future Word Quiz modes (not built yet):** Once ElevenLabs word audio is generated and the base 2-direction quiz is validated, which additional game modes (if any) would the product owner want to add — **Listening → hanzi** (hear the word, pick from 4 hanzi options), **Pinyin → hanzi** (tone-marked pinyin prompt, pick the matching hanzi), or an optional **timed round** (e.g. 60-second sprint)?

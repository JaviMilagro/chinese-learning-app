# Test Me (`测试 · cèshì`) — Section Spec

## 1. Purpose, Levels & Three Modes

**Test Me** is the app's diagnostic and exam-simulation section (bottom-right orange tile on `Main.dc.html`). With the learner's target **HSK exam (new 3.0 format, 2025 syllabus / first sat worldwide 13 December 2026)** as the main thing in mind, it pairs three distinct modes:

1. **Quick Quiz (Exam-Aligned Teaching Mode)**
   - Short, configurable drills (`5`, `10`, or `20` questions) with level-adaptive skills:
     - **HSK 1–2:** `Reading & Vocab`, `Pinyin & Tones`, `Sentences`, `Listening`.
     - **HSK 3+:** `Reading & Vocab`, `Grammar & Order`, `Listening`, `Chars & Writing`.
   - Mixes **exam-shaped items** from the learner's level (`docs/hsk-exam-format.md` §12.2) with **workbook exercise types** from the 2025 curriculum (`docs/hsk-curriculum.md` T1) so every drill builds directly toward the real test.
   - Exam-shaped items follow real exam conventions (§12.3: Chinese-only options from HSK 3+, 3 options A–C at HSK 1–3 and 4 A–D at HSK 4+, pinyin above printed Chinese at HSK 1–2 and hidden from HSK 3+ except above a Writing 1 gap). Practice screens use plain skill labels and never show internal exam codes or grammar IDs.
   - Keeps teaching scaffolds: instant distractor-specific feedback in English with tone-marked pinyin after every item, `"I'm not sure"` / `"I didn't catch it"` escape hatches, learner-controlled audio (play showing `"Playing…"`, pause, unlimited replay, `0.75×` slow speed), and 3-way review routing (§5.4).

2. **HSK Mock (Exam Simulation Mode)**
   - Imitates the real HSK 3.0 exam structure, rules, timing, and score report from [`docs/hsk-exam-format.md`](hsk-exam-format.md).
   - Offered in two lengths:
     - **Full Mock:** exact official sections, parts, item counts, and section timers (§2.1).
     - **Mini Mock (~¼ length):** includes **every real part and question type** for the chosen level at roughly one-quarter of the items and proportional section times (§2.2).
   - Strict exam discipline: auto-played locked audio (`×2` at HSK 1–3, `×1` at HSK 4+ and 7–9), no free navigation in Listening, per-section countdown timers with auto-submit at `0:00`, Chinese-only items and options (no English until post-test review), level-accurate pinyin visibility, and deferred grading ending in an estimated score report plus AI writing feedback.

3. **HSK Speaking (Timed Speaking Test Practice)**
   - Separate timed speaking test for **HSK 3–6** (and speaking tasks inside HSK 7–9), entered from the **HSK Speaking** tab on `TestMe.dc.html` (linking to `TestMeSpeaking.dc.html`).
   - At **HSK 1–2**, the tab clearly states that there is no speaking test at these levels and points back to `HSK Mock`. Locked levels display `lockHint`.
   - Full screens, timers, prompt bank, and feedback rules live in [`docs/test-me-speaking.md`](test-me-speaking.md).

### 1.1 Levels, Data & Level Gating

Every screen uses the shared integer level model (`level` `1`–`6`, and `7` for **HSK 7–9** — never the string `'7-9'`) with cumulative syllabus word counts:

| `level` | `label` | `words` (syllabus cumulative) |
| :--- | :--- | :--- |
| `1` | `HSK 1` | `300` |
| `2` | `HSK 2` | `500` |
| `3` | `HSK 3` | `1000` |
| `4` | `HSK 4` | `2000` |
| `5` | `HSK 5` | `3600` |
| `6` | `HSK 6` | `5400` |
| `7` | `HSK 7–9` | `11000` |

- **Data sources (`data/hsk/2025/`):** `hsk1.json`…`hsk6.json`, `hsk7-9.json` (words), `characters.json` (`level` + `handwriteLevel`), `grammar.json` (593 stable grammar IDs like `G3-029`, `G3-067`), and `levels.json`.
- **Level gating (`docs/architecture.md`, `docs/account.md`):** a learner practises their own level and every level below it up to `highest_unlocked_level` (sample learner: **HSK 3**, `highest_unlocked_level = 3`). Level pickers show HSK 1–3 as selectable and HSK 4+ as locked (the next locked level shows the shared `unlockRule` sentence, *"Score 180 / 300 on the HSK 3 mock to unlock HSK 4"*; levels further up show *"Unlocks after HSK N"*); selecting a locked level offers a **read-only blueprint preview** without allowing a quiz or mock to start. Passing the current level's mock unlocks the next level.
- **Unverified official details (`docs/hsk-exam-format.md`):** the following points are explicitly marked `UNVERIFIED` in research and are never presented as official CTI guarantees: (a) HSK 5–6 pass mark (no pass mark is stated on official pages; 180/300 is shown only as a common benchmark), (b) even 100-point section weighting in the new 300-point format, (c) computer-based (iBT) input mechanics for HSK 2 W1–W2 and HSK 3 W1, (d) which source languages besides English are offered for HSK 7–9 Translation, and (e) HSK Speaking Level 4 pass mark (`60` by analogy with L3/5/6).

---

## 2. Per-Level HSK Mock Blueprint (New Format)

### 2.1 Full Mock Blueprint (Official Counts & Timers)

| Level | Sections & Parts (Items) | Official Section Timers | Paper Transfer | Audio Rule | Options | Pinyin Rule | Report & Pass Line |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **HSK 1** | **L** 20 (L1:5, L2:5, L3:5, L4:5) · **R** 20 (R1:5, R2:5, R3:5, R4:5) · Total **40** | L ≈12m · R 20m (35m official) | +3m after L | Auto-play **×2** | A–C; A–F match (1 spare) | On above all printed Chinese (never on picture-only items) | L/100 · R/100 · Total **/200** (Est.) · Pass **120** |
| **HSK 2** | **L** 25 (L1:5, L2:10, L3:10) · **R** 25 (R1:5, R2:5, R3:10, R4:5) · **W** 10 (W1:5, W2:5) · Total **60** | L ≈17m · R 25m · W 10m (55m official) | +3m after L | Auto-play **×2** | A–C; A–F match (1 spare) | On above all printed Chinese | L · R · W /100 · Total **/300** (Est.) · Pass **180** |
| **HSK 3** | **L** 30 (L1:10, L2:10, L3:10) · **R** 30 (R1:10, R2:10, R3:10) · **W** 10 (W1:5, W2:5) · Total **70** | L ≈23m · R 30m · W 20m (78m official) | +5m after L | Auto-play **×2** | A–C; A–F match (1 spare) | **Off everywhere, except above W1 character gap** | L · R · W /100 · Total **/300** (Est.) · Pass **180** |
| **HSK 4** | **L** 32 (L1:14, L2:18) · **R** 32 (R1:10, R2:15, R3:7) · **W** 6 (W1:5, W2:1 ≥80字) · Total **70** | L ≈20m · R 30m · W 25m (80m official) | +5m after L | Auto-play **×1** | A–D; 6-item banks (1 spare) | **Off** | L · R · W /100 · Total **/300** (Est.) · Pass **180** |
| **HSK 5** | **L** 35 (L1:19, L2:16) · **R** 35 (R1:10, R2:10, R3:15) · **W** 2 (W1:1 ≥100字, W2:1 ≥200字) · Total **72** | L ≈25m · R 35m · W 40m (105m official) | +5m after L | Auto-play **×1** | A–D; A–E paragraph order | **Off** | L · R · W /100 · Total **/300** (Est.) · **No official pass mark** (180 common benchmark — UNVERIFIED) |
| **HSK 6** | **L** 40 (L1:8, L2:20, L3:12) · **R** 40 (R1:10, R2:10, R3:20) · **W** 2 (W1:1 ≥150字, W2:1 ≥300字) · Total **82** | L ≈30m · R 40m · W 45m (120m official) | +5m after L | Auto-play **×1** | A–D; 6-sentence bank (1 spare) | **Off** | L · R · W /100 · Total **/300** (Est.) · **No official pass mark** (180 common benchmark — UNVERIFIED) |
| **HSK 7–9** | **L** 40 (L1:10, L2:12, L3:18) · **R** 40 (R1:21, R2:5, R3:14) · **W** 2 (≥200 / ≥600字) · **T** 4 (2 written, 2 oral) · **S** 5 · Total **91** | L ≈33m · R 50m · W 55m · T ≈42m · S ≈20m (~200m total) | iBT only (none) | Auto-play **×1** | A–D, √×〇, ≤10字 typed, A–E order | **Off** | Five 0–100 scores + **Estimated band** (`<7` / `7` / `8` / `9`), no pass/fail |

### 2.2 Mini Mock Blueprint (~¼ Length, Every Real Part Included)

Mini Mock never substitutes teaching-mode skill buckets. Selecting **Mini Mock (~¼)** on `TestMe.dc.html` passes `MOCK_LENGTH = 'mini'` alongside `MOCK_LEVEL` into `TestMeMockIntro.dc.html`, which switches its header to `HSK N Mini mock`, reads `miniSections` from the shared exam blueprint (with no paper answer-sheet transfer pause), and formats totals with the shared `examSummary(secs, transferMin)`. It samples every official part of the level proportionally (matching banks scale to 3 prompts with a 4-item bank A–D, 1 spare, when a full 5-item group would exceed the target length; essay tasks keep their official minimum character count):

| Level | Mini Items | Section Breakdown (All Real Parts Sampled) | Proportional Timers |
| :--- | :--- | :--- | :--- |
| **HSK 1** | 12 | L 6 (L1:2, L2:1, L3:2, L4:1) · R 6 (R1:2, R2:2, R3:1, R4:1) | L ≈4m · R 6m (~10m) |
| **HSK 2** | 17 | L 7 (L1:2, L2:3, L3:2) · R 7 (R1:2, R2:2, R3:2, R4:1) · W 3 (W1:2, W2:1) | L ≈5m · R 7m · W 3m (~15m) |
| **HSK 3** | 20 | L 8 (L1:3, L2:3, L3:2) · R 8 (R1:3, R2:3, R3:2) · W 4 (W1:2, W2:2) | L ≈6m · R 8m · W 6m (~20m) |
| **HSK 4** | 19 | L 8 (L1:4, L2:4) · R 8 (R1:3, R2:3, R3:2) · W 3 (W1:2, W2:1 ≥80字) | L ≈5m · R 8m · W 8m (~21m) |
| **HSK 5** | 20 | L 9 (L1:5, L2:4) · R 9 (R1:3, R2:3, R3:3) · W 2 (W1:1, W2:1) | L ≈7m · R 9m · W 12m (~28m) |
| **HSK 6** | 22 | L 10 (L1:2, L2:5, L3:3) · R 10 (R1:3, R2:3, R3:4) · W 2 (W1:1, W2:1) | L ≈8m · R 10m · W 14m (~32m) |
| **HSK 7–9** | 24 | L 10 · R 10 · W 1 · T 2 · S 1 | ~50m total |

---

## 3. Exam Preparation Map & Question Types Matrix

### 3.1 Per-Level Mapping: Exam Parts → Quick Quiz & Workbook Drills (T1 & §5)

Quick Quiz prepares learners for the exact exam parts of their level using a mix of exam-shaped questions (carrying optional chips like `HSK 3 · Reading 2` and following §12.3 rules) and official workbook exercise types (`docs/hsk-curriculum.md` T1) where the exam alone is not enough to teach the underlying skill:

| Level | Official Exam Parts Prepared For | Exam-Shaped Quick Quiz Formats (§12.2 / §12.3) | T1 Workbook Exercise Types (`docs/hsk-curriculum.md`) |
| :--- | :--- | :--- | :--- |
| **HSK 1** | L1–L4, R1–R4 | Picture choice (`HSK 1 · Listening 1`, 3 pics); hear Q → reply (`HSK 1 · Listening 2`, A–C + pinyin); sentence → picture / reply matching (`HSK 1 · Reading 1–2`); word-bank gap-fill (`HSK 1 · Reading 3`); short text + ★ Q (`HSK 1 · Reading 4`) — pinyin above all printed Chinese | Tone & pinyin listening discrimination (initials, finals, `一/不`/3rd-tone sandhi); picture–word/sentence True/False; classifier matching (`个/本/条/位`); Hanzi ↔ Meaning recall |
| **HSK 2** | L1–L3, R1–R4, W1–W2 | Dialogue → picture / 3-option MCQ (`HSK 2 · Listening 1–3`); word-bank gap-fill (`HSK 2 · Reading 2`); reply match (`HSK 2 · Reading 3`); missing character component (`HSK 2 · Writing 1`); gap with pinyin → character (`HSK 2 · Writing 2`, `handwriteLevel ≤ 2`) — pinyin shown throughout | Tone & pinyin discrimination; look-alike character (`形近字`) choice; compound-word building from a character; `比`/`的/地/得` sentence drills; classifier matching |
| **HSK 3** | L1–L3, R1–R3, W1–W2 | Dialogue/monologue + spoken question → **3 Chinese-only options** (`HSK 3 · Listening 2–3`); reply matching (`HSK 3 · Reading 1`); word-in-context & connector gap-fill (`HSK 3 · Reading 2`, A–C, no pinyin); short text + ★ Q (`HSK 3 · Reading 3`); gap with pinyin above → character (`HSK 3 · Writing 1`, `handwriteLevel ≤ 3`); photo + word sentence (`HSK 3 · Writing 2`, AI-checked) | **Word reordering (`连词成句`)** targeting `把/被`/complements/conjunctions (e.g. `G3-067`); **confusable characters (`形近字`)**; **contextual `看拼音写汉字`** (HSK 1–3 handwritten list only); **separable-verb (`离合词`) insertion drills** (`G3-005`, `G3-006`) |
| **HSK 4** | L1–L2, R1–R3, W1–W2 | Dialogue/monologue + spoken Q → **4 Chinese-only options A–D** (`HSK 4 · Listening 1–2`); 6-word bank cloze (`HSK 4 · Reading 1`); ★ passage MCQ (`HSK 4 · Reading 2`); clause-into-passage gap (`HSK 4 · Reading 3`); photo + word sentence (`HSK 4 · Writing 1`); timed ≥80字 text (`HSK 4 · Writing 2`) | **3-sentence paragraph ordering (`连句成段`)**; **near-synonym cloze (`词语辨析`)**; **`看图用词造句`**; **complex connector completion** (`尽管……但是` `G4-077`, `既然……就` `G4-086`, `既……又` `G4-067`) |
| **HSK 5** | L1–L2, R1–R3, W1–W2 | Extended dialogue/talk 4-option MCQ (`HSK 5 · Listening 1–2`); cloze passage (`HSK 5 · Reading 1`); A–E paragraph ordering (`HSK 5 · Reading 2`); long-text ★ MCQ (`HSK 5 · Reading 3`); 4-pic story / topic essay (`HSK 5 · Writing 1–2`) | **Full-paragraph discourse cloze (`完形填空`)**; **5-word guided mini-story**; **picture short-essay prompt**; multi-adverbial & extended directional-complement transformations |
| **HSK 6** | L1–L3, R1–R3, W1–W2 | News/talk/interview 4-option MCQ (`HSK 6 · Listening 1–3`); 4-option cloze (`HSK 6 · Reading 1`); 6-sentence passage insertion (`HSK 6 · Reading 2`); long passage MCQ (`HSK 6 · Reading 3`); practical / argument writing (`HSK 6 · Writing 1–2`) | **Faulty-sentence spotting (`找病句`)**; **sentence-insertion (`选句填空`)**; quasi-affix & idiom nuance drills; timed read-then-summarize (`缩写`) practice |
| **HSK 7–9** | L1–L3, R1–R3, W1–W2, T1–T2, S1–S3 | True/False/Not-Mentioned `√×〇` (`HSK 7–9 · Listening 1`); ≤10字 short typed answers (`HSK 7–9 · Reading 3`); A–E ordering (`HSK 7–9 · Reading 2`); chart & ≥600字 essay (`HSK 7–9 · Writing 1–2`); written/oral translation (`HSK 7–9 · Translation 1–2`) | Discourse-marker & multi-layer clause cloze; detecting logical/language flaws in formal passages; chart/data-to-summary writing; **short Chinese-translation drills** (written & sight) |

### 3.2 HSK Mock Question Types (Real Exam)

| # | Question Type | Type Key | Levels & Parts Using It | Answering Mechanism | Prototype Screen |
| :--- | :--- | :--- | :--- | :--- | :--- |
| 1 | **Picture choice (Listening)** | `listen_pic_choice` | HSK 1 L1, HSK 2 L1 | Hear phrase/sentence (×2) → pick picture A/B/C (no pinyin) | [`TestMeMockListenPic.dc.html`](../design/TestMeMockListenPic.dc.html) |
| 2 | **Picture matching A–F (Listening)** | `listen_pic_match` | HSK 1 L3, HSK 2 L2, HSK 3 L1 | Hear 5 dialogues (×2) → match each to 6 pictures A–F (1 spare) | Reuses A–F picture grid + locked listening bar |
| 3 | **Hear question → printed reply** | `listen_q_reply` | HSK 1 L2 | Hear question (×2) → pick printed reply A/B/C (with pinyin) | Reuses listening text card (3 options + pinyin) |
| 4 | **Dialogue/monologue + spoken question → printed option** | `listen_text_choice` | HSK 1 L4, HSK 2 L3, HSK 3 L2–L3 (A–C); HSK 4 L1–L2, HSK 5 L1–L2, HSK 6 L1–L3 (A–D, shared stimuli) | Hear audio + spoken `问：…` (×2 at 1–3, ×1 at 4+) → pick A–C or A–D | [`TestMeMockListenText.dc.html`](../design/TestMeMockListenText.dc.html) |
| 5 | **Picture matching A–F (Reading)** | `read_pic_match` | HSK 1 R1, HSK 2 R1 | Read 5 sentences (with pinyin) → match to 6 pictures A–F (1 spare) | [`TestMeMockPicMatch.dc.html`](../design/TestMeMockPicMatch.dc.html) |
| 6 | **Question ↔ reply matching A–F** | `read_reply_match` | HSK 1 R2, HSK 2 R3 (with pinyin); HSK 3 R1 (no pinyin) | Match 5 questions/statements to 6 replies A–F (1 spare) | [`TestMeMockReplyMatch.dc.html`](../design/TestMeMockReplyMatch.dc.html) |
| 7 | **Word-bank gap-fill A–F** | `read_word_bank` | HSK 1 R3, HSK 2 R2 (with pinyin); HSK 3 R2, HSK 4 R1 (no pinyin) | 5 sentences/mini-dialogues with gaps + shared 6-word bank A–F (1 spare) | [`TestMeMockWordBank.dc.html`](../design/TestMeMockWordBank.dc.html) |
| 8 | **Reading passage + ★ question** | `read_star_mcq` | HSK 1 R4, HSK 2 R4, HSK 3 R3 (A–C, incl. 2-Q shared text); HSK 4 R2, HSK 5 R3, HSK 6 R3, HSK 7–9 R1 (A–D, shared stimuli) | Read short/long text → answer 1–4 ★ questions | [`TestMeMockReading.dc.html`](../design/TestMeMockReading.dc.html) |
| 9 | **Cloze passage (per-gap A–D)** | `read_cloze_mcq` | HSK 5 R1, HSK 6 R1 | Passage with inline numbered gaps; 4 options A–D per gap | Reuses Reading passage + 4-option sheet |
| 10 | **Sentence-into-passage gap** | `read_clause_bank` | HSK 4 R3 (7 gaps), HSK 6 R2 (5 gaps, 6-sentence bank, 1 spare) | Passage with sentence-sized gaps + lettered clause bank | Reuses Word-Bank shared bank with clause cards |
| 11 | **Paragraph ordering A–E** | `read_para_order` | HSK 5 R2 (2 tasks × 5 slots), HSK 7–9 R2 (5 slots) | Reorder 5 shuffled paragraphs A–E into coherent text (1 item per slot) | [`TestMeMockOrder.dc.html`](../design/TestMeMockOrder.dc.html) |
| 12 | **Pick missing character component** | `write_component` | HSK 2 W1 | Incomplete character + pinyin → pick missing component from A–F bank (1 spare) | Planned for HSK 2 W1 (uses A–F chip grid) |
| 13 | **Write character from pinyin** | `write_char_pinyin` | HSK 2 W2 (pinyin everywhere), HSK 3 W1 (**pinyin on gap only**) | Sentence with gap + gap pinyin → handwrite on stroke canvas (Paper) or pick via pinyin IME (Computer) | [`TestMeMockWriteChar.dc.html`](../design/TestMeMockWriteChar.dc.html) |
| 14 | **Photo + word → write a sentence** | `write_photo_sentence` | HSK 3 W2 (5 items), HSK 4 W1 (5 items) | Photo/illustration + 1 given word → write 1 complete Chinese sentence (AI-marked) | [`TestMeMockWriteSentence.dc.html`](../design/TestMeMockWriteSentence.dc.html) |
| 15 | **Timed composition (min chars)** | `write_composition` | HSK 4 W2 (≥80字), HSK 5 W1 (4-pic ≥100字) & W2 (≥200字), HSK 6 W1 (practical ≥150字) & W2 (≥300字), HSK 7–9 W1 (chart ≥200字) & W2 (≥600字) | Prompt / pictures / chart → timed Chinese text with live character counter (AI-marked) | [`TestMeMockEssay.dc.html`](../design/TestMeMockEssay.dc.html) |
| 16 | **HSK 7–9 extras** | `listen_tf_nm`, `read_short_ans`, `translate_written`, `translate_oral`, `speak_task` | HSK 7–9 L1 (√×〇), L2–3 & R3 (≤10字 short typed), T1–2 (written/oral translation), S1–3 (speaking) | Three-way √/×/〇 buttons, 10-char text box, translation editor, audio recorder | Documented for HSK 7–9 phase |

---

## 4. Screens & Navigation Graph

All 23 Test Me screens (19 below plus 4 HSK Speaking screens in [`docs/test-me-speaking.md`](test-me-speaking.md)) are designed at `390 × 844` using the Test Me orange theme (`#B5481B` primary CTA, `#A8451B` accent text, `#FFF2EA → #FFD9C6` gradient, ≥44px tap targets, `type="button"` on every `<button>`, `aria-label` on icon-only buttons).

| Screen | File | Mode / Level | Purpose |
| :--- | :--- | :--- | :--- |
| **Entry** | `design/TestMe.dc.html` | Quick Quiz, HSK Mock, HSK Speaking · HSK 1–3 unlocked, 4–7–9 preview | Shared `LEVELS` dropdown (`highest_unlocked_level = 3`), 3-tab switcher (`Quick Quiz`, `HSK Mock`, `HSK Speaking`). Mock tab keeps Full/Mini choice, one-line summary via `examSummary(secs, transferMin)` + section names, pass-rule line, and Last Mock card (`168 / 300 · Estimated`). HSK Speaking tab formats its summary from structured `SPEAKING_BLUEPRINTS` (`{ hasTest, minutes }`: only the total time is documented, so parts carry no minutes) plus the shared `SPEAKING_PARTS` table (byte-identical across `TestMe.dc.html` and the four `TestMeSpeaking*` screens) and links to `TestMeSpeaking.dc.html` (shows "No speaking test at HSK 1–2" at HSK 1–2; locked levels use `lockHint`). |
| **Mock Intro & Rules** | `design/TestMeMockIntro.dc.html` | Mock · single pre-flight | Inherits chosen level (`MOCK_LEVEL`) and length (`MOCK_LENGTH`, `'full'` or `'mini'`) from `TestMe.dc.html` with no second level picker. Header shows `HSK N Full mock` or `HSK N Mini mock`, totals come from `examSummary(activeSecs, transferMin)` over the byte-identical superset `EXAM_BLUEPRINTS` (`sections` for Full, `miniSections` with no paper transfer pause for Mini), exam rules appear in plain English (auto-play count, locked listening, section timers, pinyin policy), and Paper vs Computer choice respects `computerOnly`. |
| **Listen: Picture Choice** | `design/TestMeMockListenPic.dc.html` | Mock · HSK 1 L1 | Auto-play ×2 (`Playing 1 of 2` → 3s pause → `Playing 2 of 2` → 15s answer window → locked), concise `"Plays twice · locked"` caption, 3 inline SVG pictures A/B/C, no pinyin |
| **Listen: Shared Audio** | `design/TestMeMockListenText.dc.html` | Mock · HSK 4 L2 | Auto-play ×1 (`Playing 1 of 1` → spoken Q20 + 15s window → spoken Q21 + 15s window → locked), concise `"Plays once · locked"` caption, shared monologue (`stimulusId`) with 2 questions (Q20–Q21), 4 Chinese-only options A–D, no pinyin |
| **Section Transition** | `design/TestMeMockTransition.dc.html` | Mock · HSK 3 | Inherits `MOCK_LEVEL` from `TestMe.dc.html` for transfer minutes and Reading pinyin policy; compact 1-line Listening summary (`30 / 30 answered · 22m 48s`) + single Reading card with plain-English summary (`30 questions · 30 min · no pinyin`), live 5:00 paper-transfer countdown with `"Skip wait"`, and `Start Reading now` CTA |
| **Read: Picture Match A–F** | `design/TestMeMockPicMatch.dc.html` | Mock · HSK 2 R1 | 5 sentences with pinyin above every Chinese word ↔ 6 inline SVG pictures A–F (1 spare), free navigation, section countdown |
| **Read: Reply Match A–F** | `design/TestMeMockReplyMatch.dc.html` | Mock · HSK 1 R2 | 5 questions with pinyin above every word ↔ 6 Chinese replies A–F with pinyin (1 spare), free navigation, section countdown |
| **Read: Word-Bank Gap-Fill** | `design/TestMeMockWordBank.dc.html` | Mock · HSK 3 R2 | 5 gapped sentences + shared 6-word bank A–F (1 spare), no pinyin, free navigation, section countdown |
| **Read: ★ Shared Passage** | `design/TestMeMockReading.dc.html` | Mock · HSK 4 R2 | Shared Chinese passage (`stimulusId`) + 2 switchable ★ questions (Q51–Q52), 4 Chinese options A–D, no pinyin |
| **Read: Paragraph Order** | `design/TestMeMockOrder.dc.html` | Mock · HSK 5 R2 | 5 shuffled paragraphs A–E with live Q46–Q50 sequence bar and 44px ↑/↓ reorder controls, no pinyin |
| **Write: Char from Pinyin** | `design/TestMeMockWriteChar.dc.html` | Mock · HSK 3 W1 | Interactive Q61–Q65 strip (`handwriteLevel ≤ 3`), sentence with pinyin **only above the gap**, delivery mode (`paper` or `computer`) inherited from `TestMeMockIntro.dc.html` (`DELIVERY_MODE` session fixture in the prototype; no mid-exam switcher). Paper shows freehand ink canvas saving neutral `"Written ✓"`; Computer shows pinyin candidate picker. |
| **Write: Photo + Word** | `design/TestMeMockWriteSentence.dc.html` | Mock · HSK 3 W2 | Interactive Q66–Q70 strip with 5 distinct inline SVG scenes & HSK 3 given words (`比赛`, `安静`, `地图`, `蛋糕`, `伞`), no pinyin, per-item saved Chinese textarea with hanzi count & timer |
| **Write: Timed Composition** | `design/TestMeMockEssay.dc.html` | Mock · HSK 4 W2 | Chinese prompt (≥80字), no pinyin, live character counter (`X / 80 字`) + progress bar + `Clear` + auto-submit timer |
| **Mock Score Report** | `design/TestMeMockResults.dc.html` | Mock · HSK 3 | Score report card (`Estimated score` shown once, `168 / 300`, Pass ≥ 180, `"12 pts to pass"` or `"HSK 4 unlocked"`, same `LAST_MOCK` as Profile), collapsed `"Part breakdown"` disclosure (`partsOpen`, `aria-expanded`, `aria-controls="parts-panel"`, plain-word part names), Writing feedback entry card (guarded by `hasWriting`), and missed items with tone-marked pinyin + 3-way saving (`Save to Vocabulary` / `Add to Writing` / `Add to Retest`; grammar IDs kept in data only) |
| **AI Writing Feedback** | `design/TestMeWritingFeedback.dc.html` | Mock · HSK 3 W2 & HSK 4 W2 | Plain-English header (`Sentence feedback · Estimated` / `Essay feedback · Estimated`), 4 rubric criteria collapsed behind `"Score breakdown"` disclosure (`rubricOpen`, `aria-expanded`, `aria-controls="rubric-panel"`), learner submission vs highlighted polished version showing Chinese grammar patterns (`grammarIds` stored in data only, never rendered), pinyin + English tip, `Save to Vocabulary` / `Add to Retest`. Precondition: reachable only when `LAST_MOCK` has a Writing (`'W'`) section (HSK 2+); `TestMeMockResults.dc.html` guards the link with `hasWriting`, and `TestMeWritingFeedback.dc.html` fails loudly on lookup if no Writing section is present. |
| **Quick Quiz (Core Mix)** | `design/TestMeQuiz.dc.html` | Quick Quiz · HSK 3 | Q1 word-in-context (`决定` → Vocabulary); Q2 confusable char (`净`, `handwriteLevel: 3` → Writing); Q3 interactive `把`-sentence reorder (`G3-067` in data → Retest) |
| **Quick Quiz (Grammar Gap)** | `design/TestMeFeedback.dc.html` | Quick Quiz · HSK 3 | Q4 connector gap-fill (`或者` vs `还是`, `G3-029`/`G2-056` in data only), concise contrast card, `Try fresh`, `Add to Retest` |
| **Quick Quiz (Listening)** | `design/TestMeListen.dc.html` | Quick Quiz · HSK 3 | Q10 monologue + spoken question + 3 Chinese options A–C; learner-controlled audio (`"Playing…"`, replay, `0.75×` slow), transcript reveal, `Add to Retest` |
| **Quick Quiz Results** | `design/TestMeResults.dc.html` | Quick Quiz · HSK 3 | Inherits `QUIZ_LEVEL` from `TestMe.dc.html`; score ring, collapsed `"By skill"` disclosure (`skillsOpen`, `aria-expanded`, `aria-controls="skills-panel"`), missed items with plain skill labels and explicit save buttons (`Add to Retest`, `Add to Writing`, `Save to Vocabulary`) |

```text
Main.dc.html
 └──► TestMe.dc.html
       ├── [Quick Quiz]   TestMeQuiz → TestMeFeedback → TestMeListen → TestMeResults → TestMe
       ├── [HSK Speaking] TestMeSpeaking → TestMeSpeakingPicture → TestMeSpeakingQuestions → TestMeSpeakingFeedback → TestMe (see docs/test-me-speaking.md)
       └── [HSK Mock]     TestMeMockIntro
                           └──► TestMeMockListenPic (HSK 1 L1)
                                 └──► TestMeMockListenText (HSK 4 L2)
                                       └──► TestMeMockTransition (Listening → Reading)
                                             └──► TestMeMockPicMatch (HSK 2 R1)
                                                   └──► TestMeMockReplyMatch (HSK 1 R2)
                                                         └──► TestMeMockWordBank (HSK 3 R2)
                                                               └──► TestMeMockReading (HSK 4 R2)
                                                                     └──► TestMeMockOrder (HSK 5 R2)
                                                                           └──► TestMeMockWriteChar (HSK 3 W1)
                                                                                 └──► TestMeMockWriteSentence (HSK 3 W2)
                                                                                       └──► TestMeMockEssay (HSK 4 W2)
                                                                                             └──► TestMeMockResults ◄──► TestMeWritingFeedback
```

### 4.1 Prototype Session Fixtures (`docs/code-standards.md` §6)

Because standalone Design Canvas screens cannot pass router state, these top-level constants stand in for session values set by an earlier screen:

| Screen | Constant | Default | Set by | Role |
| :--- | :--- | :--- | :--- | :--- |
| `design/TestMeMockIntro.dc.html` | `MOCK_LEVEL` | `3` | `TestMe.dc.html` | Chosen HSK level (`1..7`) for the mock |
| `design/TestMeMockIntro.dc.html` | `MOCK_LENGTH` | `'full'` | `TestMe.dc.html` | Chosen mock length (`'full' \| 'mini'`); drives the header (`Full mock` / `Mini mock`), `sections` vs `miniSections`, and whether Full-mock paper transfer time applies |
| `design/TestMeMockTransition.dc.html` | `MOCK_LEVEL` | `3` | `TestMe.dc.html` | Chosen HSK level for the paper-transfer window and Reading pinyin note |
| `design/TestMeMockWriteChar.dc.html` | `DELIVERY_MODE` | `'paper'` | `TestMeMockIntro.dc.html` | Chosen delivery mode (`'paper' \| 'computer'`), selecting freehand ink canvas vs pinyin candidate picker |
| `design/TestMeResults.dc.html` | `QUIZ_LEVEL` | `3` | `TestMe.dc.html` | Chosen HSK level of the completed Quick Quiz for the header label and pass-line badge |

---

## 5. Data Model, Grammar Tracking (T2), Review Routing (T3) & Level Check (T4)

To support shared audio/reading passages (2–4 questions per stimulus) and shared A–F matching banks (5 items sharing 6 pictures/replies/words with 1 spare), exam content separates **Stimuli** from **Items**.

### 5.1 Shared Stimulus (`MockStimulus`)

```json
{
  "stimulusId": "hsk4-l2-s07",
  "level": 4,
  "section": "listening",
  "part": "L2",
  "kind": "audio_monologue",
  "audio": {
    "assetId": "mock-hsk4-l2-s07-normal",
    "script": "今年春天，我们公司搬到了一个新的地方。虽然离我家比以前远了一点儿，但是附近有地铁站，上班其实很方便。楼下还有一家安静的书店和几家不错的饭馆，中午休息的时候，我经常和同事去那里看书或者吃饭。",
    "introScript": "第二部分，一共18个题，每题听一次。",
    "playCount": 1,
    "pauseBetweenPlaysSec": 0,
    "durationSec": 18,
    "voices": ["mandarin-male-natural-01"]
  },
  "passage": null,
  "bank": null,
  "mediaAssets": []
}
```

For Reading shared passages (`kind: "reading_passage"`), `passage` holds `{ hanzi, tokensWithPinyin }`. For A–F matching groups (`kind: "bank_pictures" | "bank_replies" | "bank_words" | "bank_clauses"`), `bank` holds 6 entries `{ letter: "A".."F", word?, tokensWithPinyin?, imageAssetId?, isSpare: boolean }` shared by all 5 items referencing that `stimulusId`.

### 5.2 Exam & Quiz Item (`TestItem`)

```json
{
  "itemId": "hsk3-qq-g3029-01",
  "stimulusId": null,
  "itemNumber": 4,
  "level": 3,
  "mode": "quick_quiz",
  "section": "reading",
  "part": "R2",
  "examChip": "HSK 3 · Reading 2",
  "type": "read_connector_gap",
  "grammarId": "G3-029",
  "showPinyin": "none",
  "prompt": {
    "hanzi": "周末我们打算去爬山，____ 在家看电影。",
    "tokensWithPinyin": null,
    "gapPinyin": null,
    "givenWord": null,
    "imageAssetId": null,
    "minChars": null
  },
  "options": [
    { "key": "A", "word": "还是", "pinyin": "háishi", "meaning": "or (choice questions)" },
    { "key": "B", "word": "或者", "pinyin": "huòzhě", "meaning": "or (statements)" },
    { "key": "C", "word": "所以", "pinyin": "suǒyǐ", "meaning": "so, therefore" }
  ],
  "answer": {
    "correctKey": "B",
    "correctOrder": null,
    "targetChar": null,
    "strokeDataRef": null
  },
  "review": {
    "destination": "retest",
    "vocabWordId": null,
    "targetChar": null,
    "grammarId": "G3-029",
    "transcriptPinyin": "Zhōumò wǒmen dǎsuàn qù páshān, huòzhě zài jiā kàn diànyǐng.",
    "oneLineExplanation": "或者 (huòzhě) links alternatives in statements; 还是 (háishi) is for choice questions."
  }
}
```

- **`showPinyin` enum:** `"all"` (HSK 1–2 text items), `"gap_only"` (HSK 3 W1), `"none"` (all picture-only items, HSK 3 L/R/W2, HSK 4–9).

### 5.3 Grammar-Point Mastery Tracking (T2)

- Every grammar or sentence item (Quick Quiz `连词成句`, connector gap-fill, separable-verb drills, faulty-sentence spotting, and AI writing grammar notes) stores its official `grammarId` from `data/hsk/2025/grammar.json` (593 entries, e.g. `G2-052`, `G2-056`, `G3-004`, `G3-029`, `G3-060`, `G3-067`, `G4-067`).
- Grammar IDs stay in data and specs and are **never rendered to the learner** (`docs/simplicity-fix-1.md` rule 1). When a learner misses a grammar or sentence item, it is queued into `retest_items` (`Retest missed`) with `{ itemId, level, grammarId, oneLineExplanation }`, and screens display the Chinese pattern (e.g., `把 sentence`, `或者 vs 还是`, `得 complement`) with a plain pinyin-annotated explanation.

### 5.4 Review Routing Contract (T3)

Per [`docs/fix-round-1.md`](fix-round-1.md) §3 and [`docs/srs.md`](srs.md), every missed item routes to one explicit destination — never a vague `"Send to Review"` — and starts as a new SRS item (`reps = 0`, `intervalDays = 0`, `ease = 2.5`; all intervals come strictly from `docs/srs.md`):

| Missed Item Kind | Button Label | Destination |
| :--- | :--- | :--- |
| Word meaning or pinyin (`Reading 2` word choice, `Hanzi ↔ Meaning`, `Pinyin & Tones`, suggested vocab from Writing) | **`Save to Vocabulary`** | `Vocabulary.dc.html` `"Saved"` list (`review_items`, `kind = word`, `source = saved_from_test`, keeps its own HSK badge) |
| Character production or `形近字` (`HSK 2 W1–W2`, `HSK 3 W1`, confusable characters) | **`Add to Writing`** | Writing review list (`review_items`, `kind = character`, `source = saved_from_test`) |
| Grammar, word ordering, sentence/reading passage, listening, or composition | **`Add to Retest`** | Test Me `"Retest missed"` queue (`retest_items`, carrying `grammarId` and one-line explanation) |

### 5.5 Automatic Level-N Content Validation (T4)

Before any Quick Quiz or HSK Mock item for level `N` (`1..7`) is accepted into the item bank or served by the backend generator, it must pass an automated validator against `data/hsk/2025/`:

1. **Vocabulary ceiling (`1..N`):** Segment all Chinese text in the prompt, options, audio script, and Chinese examples inside explanations using greedy longest-match against `hsk1.json`…`hskN.json` (where `entry.level <= N`), plus a small closed allowlist for punctuation, numerals, and proper nouns. Reject if any content word resolves only to a level `> N` (for example, an HSK 3 explanation must not introduce HSK 4 connectors like `不管`/`无论`).
2. **Target-level floor (at least one level-`N` target):** Require at least one word in the item to have `entry.level === N`, **or** `item.grammarId` to exist in `grammar.json` with `grammar.level === N`.
3. **Handwriting gate (character items):** For any `write_char_pinyin`, `看拼音写汉字`, or character-writing item at level `N`, look up the target character in `characters.json` and require `handwriteLevel !== null && handwriteLevel <= N` (e.g. `重` and `净` both have `handwriteLevel: 3`).
4. **Grammar ID integrity:** If `grammarId` is non-null, verify it exists in `grammar.json` and has `grammar.level <= N`.
5. **Pinyin check on explanations:** Every Chinese run inside `oneLineExplanation`, distractor feedback, and AI writing notes must be paired with tone-marked pinyin (`docs/fix-round-1.md` §6).

---

## 6. Timing, Navigation & Auto-Submit Behaviour (HSK Mock)

**Shared section deadline (`docs/code-standards.md` §1 `countdown`):** In the app, each section's deadline (`deadline`, ms epoch) lives in the exam session — set once when the section starts and read by every screen of that section via `useCountdown(deadline)` so moving between screens within a section never restarts the clock. Remaining seconds are derived from the deadline (`Math.max(0, Math.ceil((deadline - now) / 1000))`) on a `1000 ms` tick, cleared on unmount and at `0:00`, and formatted via shared `format.duration(sec)` (`m:ss`).

1. **Listening Section (Audio-Paced & Locked)**
   - Starts automatically on entering Section 1 (spoken section instructions play first, followed by each part's spoken example where applicable).
   - **Play counts:** `2` plays at HSK 1–3 (with a `~3 s` gap for short HSK 1 items and `~6–8 s` for HSK 2–3 dialogues); `1` play at HSK 4–6 and 7–9.
   - **Locked controls:** No play/pause toggle, no replay button, no `0.75×` slow button, no timeline scrubbing. UI shows a read-only phase badge (`Playing 1 of 2` / `Pause` / `Playing 2 of 2` / `Playing 1 of 1` / `Answer now · 15s`).
   - **No free navigation:** Candidates cannot go back to earlier items or skip ahead. For shared-audio items (2–4 questions on one `stimulusId`), candidates may view and mark all questions belonging to the *current* audio clip while it plays and during its answer windows.
   - **Auto-advance:** When the `~15 s` answer window hits `0`, the selected answer (or `unanswered`) locks and the next item begins automatically.
   - **Paper vs. Computer transfer pause:** In Paper mode, a `3:00` (HSK 1–2) or `5:00` (HSK 3–6) answer-transfer pause runs on `TestMeMockTransition.dc.html` with a `"Skip wait"` button. Computer (iBT) mode skips it directly.

2. **Reading & Writing Sections (Per-Section Countdown + Free Navigation)**
   - Each section runs its own independent session deadline (full official duration or proportional Mini Mock duration), shared across every screen belonging to that section (for example, Reading's single deadline spans `TestMeMockPicMatch`, `TestMeMockReplyMatch`, `TestMeMockWordBank`, `TestMeMockReading`, and `TestMeMockOrder`).
   - Candidates can move freely between items within the active section, jump via numbered item strips, reassign A–F matching letters, reorder A–E paragraphs, clear/rewrite characters, and edit essays until time expires.
   - **Warning states:** Timer turns warning orange at `5:00` remaining and red at `1:00`.
   - **Auto-submit at `0:00`:** When a section timer reaches `0:00`, all inputs freeze, answers are saved as-is (unanswered items recorded as skipped), a brief *"Time's up — section submitted"* state fires, and the app advances automatically to `TestMeMockTransition.dc.html` (or `TestMeMockResults.dc.html` after the final section).

---

## 7. Scoring Estimate & Results Display

Real exam scores use proprietary IRT scaling; Test Me therefore labels each mock score **"Estimated"** once, right beside the headline score (`"Estimated score"` on `TestMeMockResults.dc.html`, `"168 / 300 · Estimated"` on `TestMe.dc.html`), without repeating internal scaling jargon on screen.

- **Objective sections (Listening, Reading, HSK 2 W1, HSK 2 W2 / HSK 3 W1 character items):**
  $$\text{Section Score} = \operatorname{round}\!\left(100 \times \frac{\text{correct}}{\text{items in section}}\right)$$
  where `round` is round-half-up.
- **Mixed objective + subjective Writing (HSK 3–4):**
  - HSK 3 Writing (5 character items + 5 photo sentences): `round(0.5 × charPct + 0.5 × mean(aiSentenceScores))`
  - HSK 4 Writing (5 photo sentences + 1 composition ≥80字): `round(0.5 × mean(aiSentenceScores) + 0.5 × aiEssayScore)`
  - HSK 5–6 Writing (2 compositions): weighted average of the two AI rubric scores (`0.4 × W1 + 0.6 × W2`).
- **Total & Pass Display (all 4 official report layouts, formatted via the shared `passRuleWords(bp)` from `{ maxScore, passScore, official }`: a `label` with its `value`, a `short` form, and the `met` / gap words):**
  - **HSK 1:** `Listening + Reading` out of **200** · Pass mark **`120 / 200`**.
  - **HSK 2–4:** `Listening + Reading + Writing` out of **300** · Pass mark **`180 / 300`**. Passing unlocks the next HSK level (`highest_unlocked_level = max(highest_unlocked_level, level + 1)`).
  - **HSK 5–6:** `Listening + Reading + Writing` out of **300** · Display **`App benchmark · 180 / 300 (no official pass)`** (UNVERIFIED secondary benchmark). It is never presented as an official pass/fail; the app uses it only as its own unlock rule: reaching it unlocks the next level, worded "Score 180 / 300 on the HSK 5 mock (app benchmark) to unlock HSK 6". Decided by the coordinator on 6 Dec 2026, matching `docs/account.md`. Labels follow the rule type (shared `passRuleWords(bp)`): official levels say "Pass mark", "N pts to pass", "Passed"; HSK 5–6 say "App benchmark", "N pts to benchmark", "Benchmark met"; HSK 7–9 say "Result" and "Band estimate" in neutral colours.
  - **HSK 7–9:** Five `0–100` section bars (`Listening`, `Reading`, `Writing`, `Translation`, `Speaking`) · Display **`Result · Band only`** plus estimated band (`Below HSK 7`, `HSK 7`, `HSK 8`, `HSK 9`) derived from the mean of the five bars (`<60` / `60–74` / `75–87` / `≥88` as a transparent app heuristic, explicitly marked estimated — no pass/fail verdict).
- **Results Page Hierarchy (`TestMeMockResults.dc.html`):**
  1. **Top:** Score report card (`Estimated score`, total `/200` or `/300` or `/100 mean`, section scores `/100`, pass/benchmark/band line, level-unlock badge when passed).
  2. **Middle:** **Part breakdown** collapsed behind a 44 px disclosure button (`aria-expanded`, `aria-controls="parts-panel"`, plain-English part names such as `Listening · pictures`, `Dialogues & talks`, `Reading · word bank`, `Writing`) + **Writing feedback** entry card (`TestMeWritingFeedback.dc.html`, guarded by `hasWriting`; `TestMeWritingFeedback` is only reachable when `LAST_MOCK` has a Writing section and fails loudly otherwise).
  3. **Bottom:** **Missed items** (revealing tone-marked pinyin, plain-English part labels, and English explanations; `grammarId` kept in data only) with destination-specific buttons (**`Save to Vocabulary`**, **`Add to Writing`**, or **`Add to Retest`**).

---

## 8. AI-Marking Contract for Writing

Applies to **HSK 3 W2**, **HSK 4 W1–W2**, **HSK 5 W1–W2**, **HSK 6 W1–W2**, and **HSK 7–9 W1–W2** (plus written translation T1 at HSK 7–9).

### 8.1 Request Payload (Client → AI Marking Service)

```json
{
  "taskId": "hsk4-w2-012",
  "level": 4,
  "taskType": "write_composition",
  "promptChinese": "你最喜欢用什么方式学习中文？请写80字以上的文章，说说你的做法和原因。",
  "requiredWord": null,
  "imageDescription": null,
  "minChars": 80,
  "submissionText": "我最喜欢每天早上听十分钟中文新闻，然后把不认识的词语记在本子上。晚上我会复习这些词，并用它们写句子。虽然刚开始遇到了困难，但是坚持以后，我的听力和阅读都提高很快。我觉得这种办法既简单又有效果。",
  "actualCharCount": 88
}
```

### 8.2 Rubric Criteria (4 × 25 = 100 Points)

1. **Task & Content (0–25):** Directly answers the prompt / matches the photo or chart; uses `requiredWord` naturally (HSK 3 W2 / 4 W1); covers all stated points.
2. **Grammar & Accuracy (0–25):** Correct word order, aspect/complement structures (`得`, `了`, `把`, `被`), connectors, and sentence completeness; cites relevant `grammar.json` IDs.
3. **Vocabulary & Naturalness (0–25):** Appropriate word choice for the target HSK level, natural collocations, avoidance of literal L1 calques.
4. **Characters & Length (0–25):** Correct Simplified characters, punctuation, and meeting `minChars` (proportional deduction if under-length; `0` on length sub-points if `< 50%` of `minChars`).

### 8.3 Response Schema (AI Marking Service → `TestMeWritingFeedback.dc.html`)

```json
{
  "estimatedScore": 78,
  "minCharsMet": true,
  "requiredWordUsed": null,
  "grammarIds": ["G2-052", "G3-060", "G4-067"],
  "criteria": [
    { "id": "content", "label": "Task & Content", "score": 22, "max": 25, "note": "Clearly explains both your daily method and why it works." },
    { "id": "grammar", "label": "Grammar & Accuracy", "score": 18, "max": 25, "note": "Use 坚持下来以后 (jiānchí xiàlái yǐhòu) and 提高得很快 (tígāo de hěn kuài)." },
    { "id": "vocabulary", "label": "Vocabulary & Naturalness", "score": 19, "max": 25, "note": "Strong HSK 3–4 words and patterns: 坚持 (jiānchí), 效果 (xiàoguǒ), 既……又…… (jì…yòu…)." },
    { "id": "characters", "label": "Characters & Length", "score": 19, "max": 25, "note": "88 hanzi meets the ≥80-character minimum with clean punctuation." }
  ],
  "correctedText": "……但是坚持下来以后，我的听力和阅读都提高得很快。我觉得这种学习方式既简单又有效果。",
  "edits": [
    { "original": "提高很快", "corrected": "提高得很快", "grammarId": "G2-052", "reason": "Add degree complement marker 得 (de) between verb 提高 (tígāo) and 很快 (hěn kuài)." }
  ],
  "suggestedVocab": [
    { "word": "效果", "pinyin": "xiàoguǒ", "level": 4, "meanings": ["effect", "result"] }
  ]
}
```

All Chinese appearing in AI feedback notes must carry tone-marked pinyin per [`docs/fix-round-1.md`](fix-round-1.md) §6.

---

## 9. Audio Needs (ElevenLabs — Not Generated Here)

Audio will come from the product owner's **ElevenLabs** account. No audio is generated by this spec; all prototype audio controls are UI-only simulations using the shared `audio.SLOW_RATE = 0.75`, `"Playing…"` active state, and cleanup on unmount.

| Asset Group | What Gets Spoken | Voices | Play Count & Speed | Generation Strategy |
| :--- | :--- | :--- | :--- | :--- |
| **Mock section & part instructions** | Standard Chinese exam narration: e.g. `"第一部分，一共5个题，每题听两次。"` / `"第二部分，一共18个题，每题听一次。"` + spoken worked example (`"例如：…"`) | 1 consistent native Standard Mandarin (`普通话 Pǔtōnghuà`) female announcer voice | Played once before each section/part at `1×` | **Pre-generated**, reused across mock forms at the same level |
| **Mock listening stimuli (HSK 1–3)** | Short phrases (`"他在喝茶。"`), questions, 2-line and 4-line dialogues, short monologues | Pool of **2–4 native Standard Mandarin voices** (at least 1 female + 1 male for 2-speaker dialogues) | **×2** (client plays clip, waits `3 s` at HSK 1 or `6–8 s` at HSK 2–3, plays clip again) · `1×` only (no slow variant in Mock) | **Pre-generated**, keyed by `stimulusId` |
| **Mock listening stimuli (HSK 4–6 & 7–9)** | Longer dialogues, monologues, news reports, interviews (e.g. HSK 4 L2 `hsk4-l2-s07` company relocation monologue) | Pool of **4 native Standard Mandarin voices** (2 female + 2 male for interviews/dialogues) | **×1 only** · `1×` natural native speed | **Pre-generated**, keyed by `stimulusId` |
| **Mock spoken questions (`问：…`)** | Question number + `"问：…"` read by announcer (e.g. `"第20题，问：关于新公司，可以知道什么？"`) | Same announcer voice (distinct from dialogue speakers) | Plays immediately after the stimulus (×2 at HSK 1–3 if part of item, ×1 at HSK 4+); followed by `~15 s` silent answer window | **Pre-generated**, keyed by `itemId` |
| **Quick Quiz listening clips** | Exam-shaped standalone clips + spoken question (e.g. `今天地铁人太多了，我打算骑自行车去公司。问：他打算怎么去公司？`) | Pool of 2–4 native Mandarin voices + announcer for spoken question | Unlimited learner replays; **`1×` normal + `0.75×` slow** (formatted via `format.rate`; dedicated slow render preferred for clean Mandarin tones) | **Pre-generated**, keyed by Quick Quiz `itemId` |
| **Post-test review word audio** | Isolated target word pronunciation on Results & Writing Feedback | Single native Mandarin female voice (shared with Vocabulary & Writing sections) | Learner-triggered `1×` | **Pre-generated**, shared by word ID |

---

## 10. Edge Cases

| Edge Case | Handling |
| :--- | :--- |
| **First use (no history)** | Hide the `"Last HSK Mock"` and `"Last Quick Quiz"` shortcut cards on `TestMe.dc.html` until the first session completes. |
| **Locked level selected** | Choosing a level above `highest_unlocked_level` shows a read-only preview on `TestMe.dc.html` (across Quick Quiz, HSK Mock, and HSK Speaking) and replaces the Start button with `"Locked · " + lockHint(...)`: `"Locked · Score 180 / 300 on the HSK N mock to unlock HSK N+1"` (HSK 5–6 add "(app benchmark)") on the next locked level, `"Locked · Unlocks after HSK M"` on levels further up; the button grows to fit the text. |
| **Empty Retest queue (0 items)** | Hide `"Retest missed items"` or show a quiet neutral state `"No missed items waiting"`. |
| **Offline / audio not cached** | Quick Quiz text skills work offline; Listening shows an inline download notice. **HSK Mock blocks starting** until the full mock's audio pack is downloaded locally (e.g., *"Download HSK 3 Mock audio (12 MB) before starting"*), so mid-exam audio never stalls. |
| **Audio fails mid-listening** | Pause the listening section timer, show an inline retry banner (*"Audio paused due to connection — Retry clip"*), and never burn a play count on a failed buffer. |
| **Quitting mid-mock** | Tapping `×` opens a confirmation modal (*"Leave this mock? Your progress won't be scored"*) so candidates never accidentally lose a 70-item sitting. |
| **Handwriting canvas failure (`W1/W2`)** | If the freehand ink canvas fails to mount in Paper delivery, automatically fall back to Computer (pinyin candidate picker) so the candidate can complete the character item without losing points. |
| **Under-length composition (`< minChars`)** | Keep the live counter highlighted in warning orange (`54 / 80 字 · 26 more needed`). Allow submission (or auto-submit at `0:00`) and let AI marking apply the proportional length rubric rather than blocking submission. |
| **AI writing marking unavailable / slow** | Show objective Listening & Reading scores immediately on `TestMeMockResults.dc.html` with a `"Writing grading in progress…"` skeleton pill, or queue writing for marking once back online. |
| **Unanswered items at `0:00`** | Auto-submit records blanks as `unanswered` (`0` points) and surfaces them in the post-test missed list with full pinyin + English review. |
| **Very long Chinese passages / options** | Passage cards scroll cleanly within their card container on long HSK 5–6 / 7–9 texts without pushing options or the submit bar off-screen. |

---

## 11. Open Questions for the Product Owner

1. **Illustration pipeline for HSK 1–3 & HSK 5 W1:** HSK 1–3 Listening/Reading matching, HSK 3–4 W2/W1 photo sentences, and HSK 5 W1 4-picture stories require a consistent, culturally accurate illustration or licensed photo library (several hundred images across multiple mock forms). Should we commission a unified flat-illustration style (matching the inline SVGs in the prototypes) or license clean stock photography?
2. **HSK 2 W1 (missing component) & HSK 2–3 computer-based handwriting:** Official documentation does not specify how HSK 2 W1 or HSK 2 W2 / HSK 3 W1 behave on iBT computer exams (marked `UNVERIFIED` in `docs/hsk-exam-format.md`). Our design offers a Paper (canvas) vs. Computer (IME) toggle — should we keep both options or make canvas handwriting the default for HSK 2–3 mocks so learners actually test character production?
3. **Full vs. Mini Mock question bank sizing:** To prevent learners from memorizing a single mock paper, how many unique Full Mock forms per level (e.g., 2–3 forms per level, plus a separate Mini Mock pool) should v1 ship with?
4. **AI Writing marking model & cost cap:** Should AI marking run on every Mini Mock and Full Mock automatically, or be metered / cached per submission (e.g., one free AI marking per completed mock, re-grading only if re-attempted)?

# Test Me (`测试 · cèshì`) — Section Spec

## 1. Purpose, Levels & Three Modes

**Test Me** is the app's diagnostic and exam-simulation section (bottom-right orange tile on `Main.dc.html`). With the learner's target **HSK exam (new 3.0 format, 2025 syllabus / first sat worldwide 13 December 2026)** as the main thing in mind, it pairs three distinct modes:

1. **Quick Quiz (Exam-Aligned Teaching Mode)**
   - Short, configurable drills (`5`, `10`, or `20` questions) with level-adaptive skills:
     - **HSK 1–2:** `Reading & Vocab`, `Pinyin & Tones`, `Sentences`, `Listening`.
     - **HSK 3+:** `Reading & Vocab`, `Grammar & Order`, `Listening`, `Chars & Writing`.
     - Questions are taken from the ticked skills in turn, so that no two differ by more than one while each has questions left, and are then mixed. In each skill those the learner has not had come first, and a word already in the quiz waits while the skill has another question to give.
     - `I'm not sure` and `I didn't catch it` count as missed.
     - The last ticked skill stays ticked. When the ticked skills hold fewer questions than the number picked, the hub says how many there are, and `Start` names that number.
     - In `app/` the skills stand behind one row on the hub, which says which are on (`Skills · All 4`, or their names when some are off) and opens them in place. It is closed whenever the hub is shown anew, and after a change of level.
   - Mixes **exam-shaped items** from the learner's level (`docs/hsk-exam-format.md` §12.2) with **workbook exercise types** from the 2025 curriculum (`docs/hsk-curriculum.md` T1) so every drill builds directly toward the real test.
   - Exam-shaped items follow real exam conventions (§12.3: Chinese-only options from HSK 3+, 3 options A–C at HSK 1–3 and 4 A–D at HSK 4+, pinyin above printed Chinese at HSK 1–2 and hidden from HSK 3+ except above a Writing 1 gap). Practice screens use plain skill labels and never show internal exam codes or grammar IDs.
   - Keeps teaching scaffolds: instant distractor-specific feedback in English with tone-marked pinyin after every item, `"I'm not sure"` / `"I didn't catch it"` escape hatches, learner-controlled audio (play showing `"Playing…"`, pause, unlimited replay, `0.75×` slow speed), and 3-way review routing (§5.4).

2. **HSK Mock (Exam Simulation Mode)**
   - Imitates the real HSK 3.0 exam structure, rules, timing, and score report from [`docs/hsk-exam-format.md`](hsk-exam-format.md).
   - Offered in two lengths:
     - **Full Mock:** exact official sections, parts, item counts, and section timers (§2.1).
     - **Mini Mock (~¼ length):** at HSK 1–6 (HSK 7–9 has none), includes **every real part and question type** for the chosen level at roughly one-quarter of the items and proportional section times (§2.2).
   - A level has several papers of a length. The next one is the one the learner has sat least, the lowest number first, so that a retake is not the same paper.
   - While a mock is under way on the device, the Mock tab offers only to go back to it.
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
- **Level gating (`docs/architecture.md`, `docs/account.md`):** a learner practises their own level and every level below it up to `highest_unlocked_level` (sample learner: **HSK 3**, `highest_unlocked_level = 3`). Level pickers show HSK 1–3 as selectable and HSK 4+ as locked (up to HSK 3, a locked level reads `Locked`, and the notice after a tap says how to unlock it: the shared `unlockRule` sentence for the next one, such as *"Score 180 / 300 on the HSK 2 mock to unlock HSK 3"*, and *"Unlocks after HSK N"* further up); selecting a locked level offers a **read-only blueprint preview** without allowing a quiz or mock to start. Passing a **full** mock unlocks the next level; a mini mock never does. v1 has content for HSK 1–3, so in `app/` HSK 4 and above are one **Coming later** line in place of those lock texts (`docs/account.md` §4). The placement test is not in v1 (`docs/account.md` §5).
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

HSK 7–9 has no exam total (`maxScore` is `null`, like `passScore`): the mean in its headline (§7) is a display rule of `format.scoreOutOf`.

### 2.2 Mini Mock Blueprint (~¼ Length, Every Real Part Included)

Mini Mock never substitutes teaching-mode skill buckets. Selecting **Mini Mock (~¼)** on `TestMe.dc.html` passes `MOCK_LENGTH = 'mini'` alongside `MOCK_LEVEL` into `TestMeMockIntro.dc.html`, which switches its header to `HSK N Mini mock`, reads `miniSections` from the shared exam blueprint (with no paper answer-sheet transfer pause), and formats totals with the shared `examSummary(secs, transferMin)`. A mini mock gives an estimate only: it never unlocks a level. It samples every official part of the level proportionally (a matching bank always has 4 entries A–D: a part with 3, 2 or 1 prompts marks the 1, 2 or 3 entries it does not use as spare; essay tasks keep their official minimum character count):

| Level | Mini Items | Section Breakdown (All Real Parts Sampled) | Proportional Timers |
| :--- | :--- | :--- | :--- |
| **HSK 1** | 12 | L 6 (L1:2, L2:1, L3:2, L4:1) · R 6 (R1:2, R2:2, R3:1, R4:1) | L ≈4m · R 6m (~10m) |
| **HSK 2** | 17 | L 7 (L1:2, L2:3, L3:2) · R 7 (R1:2, R2:2, R3:2, R4:1) · W 3 (W1:2, W2:1) | L ≈5m · R 7m · W 3m (~15m) |
| **HSK 3** | 20 | L 8 (L1:3, L2:3, L3:2) · R 8 (R1:3, R2:3, R3:2) · W 4 (W1:2, W2:2) | L ≈6m · R 8m · W 6m (~20m) |
| **HSK 4** | 19 | L 8 (L1:4, L2:4) · R 8 (R1:3, R2:3, R3:2) · W 3 (W1:2, W2:1 ≥80字) | L ≈5m · R 8m · W 8m (~21m) |
| **HSK 5** | 20 | L 9 (L1:5, L2:4) · R 9 (R1:3, R2:3, R3:3) · W 2 (W1:1, W2:1) | L ≈7m · R 9m · W 12m (~28m) |
| **HSK 6** | 22 | L 10 (L1:2, L2:5, L3:3) · R 10 (R1:3, R2:3, R3:4) · W 2 (W1:1, W2:1) | L ≈8m · R 10m · W 14m (~32m) |
| **HSK 7–9** | – | No mini mock is defined: the sources give no per-part counts or section timers (`miniSections` is `null`) | – |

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

Quick Quiz has these drills as the types of §5.6: word and meaning both ways, pinyin of a printed or heard word, a gap with three words (classifiers and grammar), and word order.

### 3.2 HSK Mock Question Types (Real Exam)

| # | Question Type | Type Key | Levels & Parts Using It | Answering Mechanism | Prototype Screen |
| :--- | :--- | :--- | :--- | :--- | :--- |
| 1 | **Picture choice (Listening)** | `listen_pic_choice` | HSK 1 L1, HSK 2 L1 | Hear phrase/sentence (×2) → pick picture A/B/C (no pinyin) | [`TestMeMockListenPic.dc.html`](../design/TestMeMockListenPic.dc.html) |
| 2 | **Picture matching A–F (Listening)** | `listen_pic_match` | HSK 1 L3, HSK 2 L2, HSK 3 L1 | Hear 5 dialogues (×2) → match each to 6 pictures A–F (1 spare) | **To build** in `TestMeMockPicMatch`: its A–F picture grid under the locked listening bar of `TestMeMockListenPic`. The 5 dialogues play in order, one to a screen with its number and the six pictures, and its letter can be changed until its answer window ends |
| 3 | **Hear question → printed reply** | `listen_q_reply` | HSK 1 L2 | Hear question (×2) → pick printed reply A/B/C (with pinyin) | **To build** in `TestMeMockListenText`: the same card and options, with only the spoken question before the answer window |
| 4 | **Dialogue/monologue + spoken question → printed option** | `listen_text_choice` | HSK 1 L4, HSK 2 L3, HSK 3 L2–L3 (A–C); HSK 4 L1–L2, HSK 5 L1–L2, HSK 6 L1–L3 (A–D, shared stimuli) | Hear audio + spoken `问：…` (×2 at 1–3, ×1 at 4+) → pick A–C or A–D | [`TestMeMockListenText.dc.html`](../design/TestMeMockListenText.dc.html) |
| 5 | **Picture matching A–F (Reading)** | `read_pic_match` | HSK 1 R1, HSK 2 R1 | Read 5 sentences (with pinyin) → match to 6 pictures A–F (1 spare) | [`TestMeMockPicMatch.dc.html`](../design/TestMeMockPicMatch.dc.html) |
| 6 | **Question ↔ reply matching A–F** | `read_reply_match` | HSK 1 R2, HSK 2 R3 (with pinyin); HSK 3 R1 (no pinyin) | Match 5 questions/statements to 6 replies A–F (1 spare) | [`TestMeMockReplyMatch.dc.html`](../design/TestMeMockReplyMatch.dc.html) |
| 7 | **Word-bank gap-fill A–F** | `read_word_bank` | HSK 1 R3, HSK 2 R2 (with pinyin); HSK 3 R2, HSK 4 R1 (no pinyin) | 5 sentences/mini-dialogues with gaps + shared 6-word bank A–F (1 spare) | [`TestMeMockWordBank.dc.html`](../design/TestMeMockWordBank.dc.html) |
| 8 | **Reading passage + ★ question** | `read_star_mcq` | HSK 1 R4, HSK 2 R4, HSK 3 R3 (A–C, incl. 2-Q shared text); HSK 4 R2, HSK 5 R3, HSK 6 R3, HSK 7–9 R1 (A–D, shared stimuli) | Read short/long text → answer 1–4 ★ questions | [`TestMeMockReading.dc.html`](../design/TestMeMockReading.dc.html) |
| 9 | **Cloze passage (per-gap A–D)** | `read_cloze_mcq` | HSK 5 R1, HSK 6 R1 | Passage with inline numbered gaps; 4 options A–D per gap | Reuses Reading passage + 4-option sheet |
| 10 | **Sentence-into-passage gap** | `read_clause_bank` | HSK 4 R3 (7 gaps), HSK 6 R2 (5 gaps, 6-sentence bank, 1 spare) | Passage with sentence-sized gaps + lettered clause bank | Reuses Word-Bank shared bank with clause cards |
| 11 | **Paragraph ordering A–E** | `read_para_order` | HSK 5 R2 (2 tasks × 5 slots), HSK 7–9 R2 (5 slots) | Reorder 5 shuffled paragraphs A–E into coherent text (1 item per slot) | [`TestMeMockOrder.dc.html`](../design/TestMeMockOrder.dc.html) |
| 12 | **Pick missing character component** | `write_component` | HSK 2 W1 | Incomplete character + pinyin → pick missing component from A–F bank (1 spare) | **To build** in `TestMeMockWordBank`: the incomplete character is a picture with its pinyin above it, and the bank holds 6 components A–F |
| 13 | **Write character from pinyin** | `write_char_pinyin` | HSK 2 W2 (pinyin everywhere), HSK 3 W1 (**pinyin on gap only**) | Sentence with gap + gap pinyin → handwrite on stroke canvas (Paper) or pick via pinyin IME (Computer). **Marking:** Paper is right when every stroke is drawn with at most 2 wrong strokes since the last clear, with no hints shown; Computer is right when the picked character is the target. The canvas checks stroke order, which the real exam is not known to do, so Paper is stricter | [`TestMeMockWriteChar.dc.html`](../design/TestMeMockWriteChar.dc.html) |
| 14 | **Photo + word → write a sentence** | `write_photo_sentence` | HSK 3 W2 (5 items), HSK 4 W1 (5 items) | Photo/illustration + 1 given word → write 1 complete Chinese sentence (AI-marked) | [`TestMeMockWriteSentence.dc.html`](../design/TestMeMockWriteSentence.dc.html) |
| 15 | **Timed composition (min chars)** | `write_composition` | HSK 4 W2 (≥80字), HSK 5 W1 (4-pic ≥100字) & W2 (≥200字), HSK 6 W1 (practical ≥150字) & W2 (≥300字), HSK 7–9 W1 (chart ≥200字) & W2 (≥600字) | Prompt / pictures / chart → timed Chinese text with live character counter (AI-marked) | [`TestMeMockEssay.dc.html`](../design/TestMeMockEssay.dc.html) |
| 16 | **HSK 7–9 extras** | `listen_tf_nm`, `read_short_ans`, `translate_written`, `translate_oral`, `speak_task` | HSK 7–9 L1 (√×〇), L2–3 & R3 (≤10字 short typed), T1–2 (written/oral translation), S1–3 (speaking) | Three-way √/×/〇 buttons, 10-char text box, translation editor, audio recorder | Documented for HSK 7–9 phase |

---

## 4. Screens & Navigation Graph

All 23 Test Me screens (19 below plus 4 HSK Speaking screens in [`docs/test-me-speaking.md`](test-me-speaking.md)) are designed at `390 × 844` using the Test Me orange theme (`#B5481B` primary CTA, `#A8451B` accent text, `#FFF2EA → #FFD9C6` gradient, ≥44px tap targets, `type="button"` on every `<button>`, `aria-label` on icon-only buttons).

| Screen | File | Mode / Level | Purpose |
| :--- | :--- | :--- | :--- |
| **Entry** | `design/TestMe.dc.html` | Quick Quiz, HSK Mock, HSK Speaking · HSK 1–3 unlocked, 4–7–9 preview | Shared `LEVELS` dropdown (`highest_unlocked_level = 3`), 3-tab switcher (`Quick Quiz`, `HSK Mock`, `HSK Speaking` — labelled `Speaking (3+)` in muted styling at HSK 1–2 with no Speaking link). Writes `testMe.level`, `testMe.mockLength`, and `testMe.quizSize` via `writeSession` on pick and before every link out (including `TestMeSpeaking.dc.html` at HSK 3+). Last Quick Quiz and Last Mock cards read `TESTME_LAST_QUIZZES` / `TESTME_LAST_MOCKS` for the picked unlocked level. |
| **Mock Intro & Rules** | `design/TestMeMockIntro.dc.html` | Mock · HSK 1–7 (Full; Mini at HSK 1–6) | Reads `testMe.level`, `testMe.mockLength`, and `testMe.delivery` (and follows `watchSession`); writes `testMe.delivery` (`'paper'` \| `'computer'`). Totals come from `testMeExamSummary` over `TESTME_BLUEPRINTS`, and `Begin Section 1 · Listening` routes to the level's first mock screen via `testMeMockNav` (`TestMeMockListenPic` at HSK 1–2; `TestMeMockListenText` at HSK 3+). |
| **Listen: Picture Choice** | `design/TestMeMockListenPic.dc.html` | Mock · HSK 1 L1 & HSK 2 L1 | Auto-play ×2, locked controls, 3 inline SVG pictures A/B/C, no pinyin. HSK 1 keeps the recorded clip (`他在喝茶。`); HSK 2 plays its HSK 2 sentence (`每天晚上睡觉前，他都喜欢看书。`, silent timer until recorded). Skipped in the HSK 3 flow (shows a skip notice back into the HSK 3 mock if opened directly while `testMe.level === 3`). |
| **Listen: Text Choice** | `design/TestMeMockListenText.dc.html` | Mock · HSK 1 L4, HSK 2 L3, HSK 3 L3 (HSK 4 L2 kept for level 4) | Adapts to `testMe.level` & `testMe.mockLength`: HSK 1 L4 (Q16, ×2 plays, 3 options A–C with pinyin), HSK 2 L3 (Q16, ×2 plays, 3 options A–C with pinyin), HSK 3 L3 (Q21, ×2 plays, 3 Chinese-only options A–C, no pinyin, reusing the existing HSK 1–3 monologue and Q21 recordings). |
| **Section Transition** | `design/TestMeMockTransition.dc.html` | Mock · HSK 1–3 (Full / Mini, Paper / Computer) | Reads `testMe.level`, `testMe.mockLength`, and `testMe.delivery`. Renders a 2-step stepper at HSK 1 (no Writing) and 3-step stepper at HSK 2–3; shows the level's real Listening & Reading counts/timers, Reading pinyin rule, and paper-transfer countdown only when Full + Paper (`3:00` at HSK 1–2, `5:00` at HSK 3). Links to `TestMeMockPicMatch` at HSK 1–2 and skips straight to `TestMeMockReplyMatch` at HSK 3. |
| **Read: Picture Match A–F** | `design/TestMeMockPicMatch.dc.html` | Mock · HSK 1 R1 & HSK 2 R1 | 5 sentences (sliced to Mini Mock count in Mini mode) with pinyin above every word ↔ 6 inline SVG pictures A–F (HSK 1 picture set: rain, apple, airplane, tea, cat, book; HSK 2 picture set: rain, soccer, airplane, coffee, bus, swimming). Skipped at HSK 3; routes to Reply Match at HSK 1 and Word Bank at HSK 2 per official part order. |
| **Read: Reply Match A–F** | `design/TestMeMockReplyMatch.dc.html` | Mock · HSK 1 R2, HSK 2 R3, HSK 3 R1 | 5 questions/statements ↔ 6 replies A–F (1 spare). Pinyin shown above every word at HSK 1–2; no pinyin at HSK 3. Links follow each level's part order (`Word Bank` at HSK 1 & 3; `★ Reading` at HSK 2). |
| **Read: Word-Bank Gap-Fill** | `design/TestMeMockWordBank.dc.html` | Mock · HSK 1 R3, HSK 2 R2, HSK 3 R2 | 5 gapped sentences + shared 6-word bank A–F (1 spare). Pinyin shown above words and bank at HSK 1–2; no pinyin at HSK 3. Links to `★ Reading` at HSK 1 & 3, and to `Reply Match` at HSK 2. |
| **Read: ★ Comprehension** | `design/TestMeMockReading.dc.html` | Mock · HSK 1 R4, HSK 2 R4, HSK 3 R3 (HSK 4 R2 kept for level 4) | HSK 1 R4 (Q36, 1 ★ question, 3 options A–C with pinyin) → submits directly to `TestMeMockResults`; HSK 2 R4 (Q46, 1 ★ question, 3 options A–C with pinyin) → `TestMeMockWriteChar`; HSK 3 R3 (Q57–58 shared HSK 3 passage, 2 ★ questions, 3 options A–C, no pinyin) → `TestMeMockWriteChar`. |
| **Read: Paragraph Order** | `design/TestMeMockOrder.dc.html` | Mock · HSK 5 R2 (skipped at HSK 1–4) | 5 shuffled paragraphs A–E for HSK 5 R2; skipped in HSK 1–3 mock flows and displays a skip notice back into the active level's flow if opened while `testMe.level < 5`. |
| **Write: Char from Pinyin** | `design/TestMeMockWriteChar.dc.html` | Mock · HSK 2 W2 & HSK 3 W1 (skipped at HSK 1) | Reads `testMe.level`, `testMe.mockLength`, and `testMe.delivery` (`'paper'` ink canvas vs `'computer'` pinyin candidate picker). HSK 2 W2 (Q56–60, `handwriteLevel ≤ 2`: `比/过/为/长/茶`) shows pinyin above every word and submits to `TestMeMockResults`; HSK 3 W1 (Q61–65, `handwriteLevel ≤ 3`: `重/净/安/参/护`) shows pinyin on the gap only and links to `TestMeMockWriteSentence`. |
| **Write: Photo + Word** | `design/TestMeMockWriteSentence.dc.html` | Mock · HSK 3 W2 (skipped at HSK 1–2) | Interactive Q66–Q70 strip (Q19–Q20 in Mini) with 5 inline SVG scenes & HSK 3 given words (`比赛`, `安静`, `地图`, `蛋糕`, `伞`), no pinyin, hanzi counter & timer; submits directly to `TestMeMockResults` (skipping `TestMeMockEssay`). |
| **Write: Timed Composition** | `design/TestMeMockEssay.dc.html` | Mock · HSK 4 W2 (skipped at HSK 1–3) | Chinese prompt (≥80字), live character counter & timer; skipped in HSK 1–3 flows and shows a skip notice back to `TestMeMockResults` if opened while `testMe.level < 4`. |
| **Mock Score Report** | `design/TestMeMockResults.dc.html` | Mock · HSK 1, HSK 2, HSK 3 | Reads `testMe.level` & `testMe.mockLength` and renders `TESTME_LAST_MOCKS[level]` + `EXAM_PASS[level]`: HSK 1 (`145 / 200`, Pass ≥ 120, L+R only, no Writing card), HSK 2 (`214 / 300`, Pass ≥ 180, L+R+W, Writing card), HSK 3 (`168 / 300`, Pass ≥ 180, L+R+W, Writing card). Collapsed `"Part breakdown"` disclosure and level-specific missed items with 3-way saving. Bottom actions: **Practise grammar** (opens this level's Quick Quiz grammar item in `TestMeFeedback.dc.html`, handing over `testMe.quizSize = 10` and `testMe.skills = null` like the hub's retest; there is no mock retest screen yet, so it does not claim to retest the mock's items) and **New mock**. |
| **Writing Feedback** | `design/TestMeWritingFeedback.dc.html` | Mock · HSK 2 (W2 & W1) & HSK 3 (W2 & W1) | Character and component items show right or wrong and the answer; only photo sentences and compositions are AI-marked (§8). Reads `testMe.level`. HSK 2 shows `Write char` (`长`) & `Components` (`请`); HSK 3 shows `Photo sentence` (`比赛`) & `Write char` (`重`); HSK 1 is guarded on `TestMeMockResults` (`hasWriting: false`) and renders a clean `"No Writing section at HSK 1"` notice if opened directly. |
| **Quick Quiz (Core Mix)** | `design/TestMeQuiz.dc.html` | Quick Quiz · HSK 1, HSK 2, HSK 3 | Reads `testMe.level` & `testMe.quizSize`. Real 3-item mixes per level: HSK 1 (`本` measure word, `半` pinyin/tones, `我在学校看书` order — pinyin shown); HSK 2 (`比`, `过` handwriting, `哥哥比我高` order — pinyin shown); HSK 3 (`决定`, `净`, `请把手机放在桌子上` — no pinyin until answered except gap pinyin). |
| **Quick Quiz (Grammar Gap)** | `design/TestMeFeedback.dc.html` | Quick Quiz · HSK 1, HSK 2, HSK 3 | Reads `testMe.level` & `testMe.quizSize`. HSK 1 (`没有` vs `不`, `G1-020`, pinyin shown); HSK 2 (`虽然……但是` vs `因为……所以`, `G2-069`, pinyin shown); HSK 3 (`或者` vs `还是`, `G3-029`, no pinyin until answered). |
| **Quick Quiz (Listening)** | `design/TestMeListen.dc.html` | Quick Quiz · HSK 1, HSK 2, HSK 3 | Reads `testMe.level` & `testMe.quizSize`. HSK 1 (`热茶` clip, options with pinyin, silent timer until recorded); HSK 2 (`坐公交车` clip, options with pinyin, silent timer until recorded); HSK 3 (`骑自行车` clip, recorded `/_blob/...`, Chinese-only options until answered). |
| **Quick Quiz Results** | `design/TestMeResults.dc.html` | Quick Quiz · HSK 1, HSK 2, HSK 3 | Reads and watches `testMe.level`, `testMe.quizSize` and `testMe.skills`, and renders `testMeQuizResult(level, size, skills)`: the level's last-quiz fixture `TESTME_LAST_QUIZZES[level]` cut to the quiz just taken (the size spread over the ticked skills, at least one question each, and only those skills' misses; a retest or the last quiz has every skill). A smaller quiz keeps the fixture's misses, so it scores lower (HSK 3 with every skill: 2 / 5 against 7 / 10): a deliberate prototype simplification, since the fixture is one learner's set of mistakes. Skill labels and miss tags come from `TESTME_QUIZ_SKILLS`, and the hub's **Last quiz** card reads the same `testMeQuizResult(level, 10, every skill)`. The sample question screens are numbered by `testMeQuizSampleNum`, so the last one shown reads `N / N`: score ring, pass-line badge via `EXAM_PASS`, collapsed `"By skill"` disclosure, and level-specific missed items with explicit save buttons. |

```text
Main.dc.html
 └──► TestMe.dc.html  (writes testMe.level, testMe.mockLength, testMe.quizSize)
       ├── [Quick Quiz]   TestMeQuiz → TestMeFeedback → TestMeListen → TestMeResults → TestMe
       ├── [HSK Speaking] TestMeSpeaking → … → TestMe (HSK 3+ only; HSK 1–2 shows notice with no link)
       └── [HSK Mock]     TestMeMockIntro (writes testMe.delivery)
            ├── HSK 1: ListenPic → ListenText → Transition (2 sections) → PicMatch → ReplyMatch → WordBank → Reading → MockResults
            ├── HSK 2: ListenPic → ListenText → Transition (3 sections) → PicMatch → WordBank → ReplyMatch → Reading → WriteChar → MockResults ◄──► WritingFeedback
            └── HSK 3: ListenText → Transition (3 sections) → ReplyMatch → WordBank → Reading → WriteChar → WriteSentence → MockResults ◄──► WritingFeedback
```

**In `app/` the flow follows the form, not this list of screens.** The mock runs each section's parts in official order and picks the component by the item's `type` (§3.2), so the three parts the prototype flows skip are included: `listen_pic_match` (HSK 1 L3, HSK 2 L2, HSK 3 L1), `listen_q_reply` (HSK 1 L2) and `write_component` (HSK 2 W1). All three are needed for a full mock at HSK 1–3.

### 4.1 Session Handoff Keys & Shared Units (`docs/code-standards.md` §6)

Picks travel across Design Canvas screens via the shared `writeSession` / `readSession` / `watchSession` units in `scripts/passrule.py` (stored under `hskApp.<key>`). Shared Test Me tables and helpers live once in `scripts/units/testme.js` (`TESTME_BLUEPRINTS`, `TESTME_MOCK_FLOWS`, `TESTME_ROUTE_LABELS`, `TESTME_LAST_MOCKS`, `TESTME_LAST_QUIZZES`, and `testMe*` helpers) and are synced into every Test Me screen via `scripts/passrule.py`. The level units (`LEVELS`, `levelById`, `PROFILE_LEVEL`, `HIGHEST_UNLOCKED`) are cross-section units in `scripts/passrule.py`. The Quick Quiz questions carry their toggle's id in `skill` (`TESTME_QUIZ_SKILLS`); the card header is only a label.

| Key | Values & Default | Written by | Read & watched by |
| :--- | :--- | :--- | :--- |
| `testMe.level` | Integer `1..HIGHEST_UNLOCKED` (`testMeReadLevel()`; anything else means `PROFILE_LEVEL` (the learner's level handed over as `profile.level`; HSK 3 when nothing was)). Mock section screens use `testMeReadMockLevel(file)`: with nothing valid handed over, a screen outside the profile level's mock opens on the lowest unlocked level whose mock includes it, else on the profile level with its "not in this mock" notice | Only `writeProfileLevel` (`docs/account.md`): the `TestMe.dc.html` level dropdown, and every other level menu in the app (`backToUnlocked` leaves a locked preview for the learner's level without writing). No screen writes the key on its own links (`passrule.py --check` fails on one). | Every `TestMe*.dc.html` screen (and the four `TestMeSpeaking*.dc.html` screens, `docs/test-me-speaking.md`) |
| `testMe.mockLength` | `'full'` \| `'mini'` (fallback `'full'`) | `TestMe.dc.html` (`Full Mock` / `Mini Mock` radios, Mock links), `TestMeMockIntro.dc.html` | `TestMe.dc.html`, `TestMeMockIntro.dc.html`, every `TestMeMock*.dc.html` screen |
| `testMe.delivery` | `'paper'` \| `'computer'` (fallback `'paper'`, or `'computer'` when `computerOnly`) | `TestMeMockIntro.dc.html` (`Paper` / `Computer` radios and `Begin Section 1`) | `TestMeMockIntro.dc.html`, `TestMeMockTransition.dc.html`, `TestMeMockWriteChar.dc.html` |
| `testMe.quizSize` | `5` \| `10` \| `20` (fallback `10`) | `TestMe.dc.html` (question-count buttons and Quick Quiz links) | `TestMe.dc.html`, `TestMeQuiz.dc.html`, `TestMeFeedback.dc.html`, `TestMeListen.dc.html` |
| `testMe.skills` | List of the ticked Quick Quiz skill ids (`TESTME_QUIZ_SKILLS`: HSK 1–2 `reading`, `pinyin`, `grammar`, `listening`; HSK 3+ `reading`, `grammar`, `listening`, `chars`); nothing valid means all | `TestMe.dc.html` (each toggle and `Start … quiz`); `null` on `Retest` and `Last quiz`, and cleared by `writeProfileLevel` on a level change, so the next quiz starts with every skill on, whether the hub was open or not (previewing a locked level keeps the ticks) | `TestMe.dc.html`, `TestMeQuiz.dc.html` (serves only ticked skills' questions), `TestMeFeedback.dc.html`, `TestMeListen.dc.html`, `TestMeResults.dc.html`; `testMeQuizFlow` skips a screen whose skill is off (Quiz → grammar item → listening item → results) |

---

### 4.2 Quick Quiz Results

The screen after the last question, and the hub's **Last quiz**: the level above the title, the score in a ring, how many questions were right under **Nice work!** (at or above the pass line) or **Round complete**, whether that reaches the level's pass line (nothing is said of a level with none), the score of each skill behind **By skill**, and each missed question with its skill and one-line explanation, without the word and pinyin it would repeat. A missed question is named by its word or character; a word-order question by the sentence in the right order, with its pinyin; any other by its right option. The time taken is not stored, so it is not shown. A missed question that is no longer in the content still counts, and one line says how many are no longer available; the score by skill is then left out. A retest’s results are headed **Retest results**, say nothing of a pass line, and their way on is **Done**.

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
    "introScript": "第二部分，一共十八个题，每题听一次。",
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

For Reading shared passages (`kind: "reading_passage"`), `passage` holds `{ hanzi, tokensWithPinyin }`. For A–F matching groups (`kind: "bank_pictures" | "bank_replies" | "bank_words" | "bank_clauses"`), `bank` holds entries `{ letter: "A".."F", word?, tokensWithPinyin?, imageAssetId?, isSpare: boolean }` shared by the items referencing that `stimulusId`: 6 entries for 5 items with 1 spare, or 4 entries in a mini mock (§2.2).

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
  "skill": "grammar",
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
    { "key": "A", "word": "还是", "pinyin": "háishi", "meaning": "or (choice questions)", "why": "还是 (háishi) asks a choice and cannot join a statement." },
    { "key": "B", "word": "或者", "pinyin": "huòzhě", "meaning": "or (statements)" },
    { "key": "C", "word": "所以", "pinyin": "suǒyǐ", "meaning": "so, therefore", "why": "所以 (suǒyǐ) gives a result, not another choice." }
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

- **`skill` (quiz items only):** the Quick Quiz skill the question practises (§4.1): `reading`, `pinyin`, `grammar` or `listening` at HSK 1–2; `reading`, `grammar`, `listening` or `chars` at HSK 3.
- **Gap:** a sentence with a gap (`write_char_pinyin`, `read_word_bank`, `read_connector_gap`, `read_gap_choice`) has exactly one, written `____` (four underscores). The answer is printed nowhere else in the sentence.
- **`showPinyin` enum:** `"all"` (HSK 1–2 text items), `"gap_only"` (HSK 3 W1), `"none"` (all picture-only items, HSK 3 L/R/W2, HSK 4–9).
- **`audio` (optional):** an item's own recording, shaped like a stimulus's `audio`: its dialogue in listening picture matching (`listen_pic_match`, over the shared picture bank), or its spoken question after the stimulus (`listen_text_choice`, §9.3). A `listen_text_choice` item has none when the stimulus recording holds the question (`问：…`). No other type has it.
- **`review.transcriptPinyin`:** when the question shares the recording with the dialogue, it may leave out the question after `问：`. In a mock paper, an item with a spoken question of its own (its `audio` starts `问：`) spells both: the dialogue, then `Wèn: ` and the question. The app splits the line at `Wèn: ` and shows each part under its recording.
- **`review.oneLineExplanation` of a picture-bank question (mock):** it says why the right picture is right, from the words heard or read, and names no other picture of the bank: the review shows only the right one and the learner's.
- **`answer.strokeDataRef`:** the target character itself in `write_char_pinyin`, naming its strokes; `null` otherwise.
- **`type`:** the keys of §3.2, `read_connector_gap` and the Quick Quiz types of §5.6. The types of the other workbook drills (§3.1) come with their rules.
- **`options[].why` (quiz items only):** one English sentence on why this wrong option is wrong, with pinyin beside any Chinese, shown after answering. Every wrong option of a quiz item has one; a right option and a mock item have none.

### 5.3 Grammar-Point Mastery Tracking (T2)

- Every grammar or sentence item (Quick Quiz `连词成句`, connector gap-fill, separable-verb drills, faulty-sentence spotting, and AI writing grammar notes) stores its official `grammarId` from `data/hsk/2025/grammar.json` (593 entries, e.g. `G2-052`, `G2-056`, `G3-004`, `G3-029`, `G3-060`, `G3-067`, `G4-067`).
- Grammar IDs stay in data and specs and are **never rendered to the learner** (`docs/simplicity-fix-1.md` rule 1). A missed grammar or sentence item can be added to `retest_items` (`Retest missed`) with a tap (§5.4); the grammar point and explanation come from the item itself. Screens display the Chinese pattern (e.g., `把 sentence`, `或者 vs 还是`, `得 complement`) with a plain pinyin-annotated explanation.

### 5.4 Review Routing Contract (T3)

Per [`docs/fix-round-1.md`](fix-round-1.md) §3 and [`docs/srs.md`](srs.md), every missed item has one explicit destination — never a vague `"Send to Review"`. Nothing is sent by itself: the learner taps the item's button, after the answer or on the results, or `Save all missed items` on the results, which sends each to its own destination. After a mock that one button is `Save missed words`: it saves the words and characters, and an item whose place is the retest list is added by its own button. Words and characters start as new spaced-repetition items in their section; Retest items are a plain list with no schedule:

| Missed Item Kind | Button Label | Destination |
| :--- | :--- | :--- |
| Word meaning or pinyin (`Reading 2` word choice, `Hanzi ↔ Meaning`, `Pinyin & Tones`, suggested vocab from Writing) | **`Save to Vocabulary`** | `Vocabulary.dc.html` `"Saved"` list (`review_items`, `kind = word`, `source = saved_from_test`, keeps its own HSK badge) |
| Character production or `形近字` (`HSK 2 W1–W2`, `HSK 3 W1`, confusable characters) | **`Add to Writing`** | Writing review list (`review_items`, `kind = character`, `source = saved_from_test`) |
| Grammar, word ordering, sentence/reading passage, listening, or composition | **`Add to Retest`** | Test Me `"Retest missed"` queue (`retest_items`) |

**Retest.** `Retest missed` runs the Quick Quiz screens over the list, oldest first, at most 20 items. The list and its count are those of the picked level. A right answer removes the item; a wrong one stays. An item missed in a mock is read from its paper and asked as a quiz question, with the letters of a shared bank as its options and each of its recordings, which may be played again; one of a paper the app no longer has is neither counted nor asked, and a paper that cannot be read leaves out only its own. A composition (HSK 3 Writing 2) has no answers to pick from: it is not asked, and the mock result offers no button for it. It writes no `test_results` row.

### 5.5 Automatic Level-N Content Validation (T4)

Before any Quick Quiz or HSK Mock item for level `N` (`1..7`) is accepted into the item bank or served by the backend generator, it must pass an automated validator against `data/hsk/2025/`:

1. **Vocabulary ceiling (`1..N`):** Segment all Chinese text in the prompt, options, audio script, and Chinese examples inside explanations using greedy longest-match against `hsk1.json`…`hskN.json` (where `entry.level <= N`), plus a small closed allowlist for punctuation, numerals, and proper nouns. Reject if any content word resolves only to a level `> N` (for example, an HSK 3 explanation must not introduce HSK 4 connectors like `不管`/`无论`).
   - **Single characters** (character cards, `groups.json`, character items): a character or component standing alone is what is being taught, not vocabulary, so the ceiling does not apply to it. This covers a card's own character in its own recall sentence; every other word in that sentence stays within the level. A character's level comes from `handwriteLevel`.
   - **A word card's `note` and `parts`:** any piece of the card's own word is what is being taught (班 for 上班, 卫生 for 卫生间). A `note` explains grammar, so it may also name the markers 了, 着 and 过 at any level. Everything else keeps the ceiling.
2. **Target-level floor (at least one level-`N` target):** Require at least one word in the item to have `entry.level === N`, **or** `item.grammarId` to exist in `grammar.json` with `grammar.level === N`.
3. **Handwriting gate (character items):** For any `write_char_pinyin`, `看拼音写汉字`, or character-writing item at level `N`, look up the target character in `characters.json` and require `handwriteLevel !== null && handwriteLevel <= N` (e.g. `重` and `净` both have `handwriteLevel: 3`).
4. **Grammar ID integrity:** If `grammarId` is non-null, verify it exists in `grammar.json` and has `grammar.level <= N`.
5. **Pinyin check on explanations:** Every Chinese run inside `oneLineExplanation`, distractor feedback, and AI writing notes must be paired with tone-marked pinyin (`docs/fix-round-1.md` §6).

### 5.6 Quick Quiz Question Types

A Quick Quiz also asks `write_char_pinyin` (§3.2) at HSK 3, drawn in the writing box and marked as on paper. `Clear` starts the character and the count of wrong strokes again; a learner who cannot draw takes `I'm not sure`.

A question has one of three layouts, one at a time, with no shared A–F bank: an optional recording or short passage, a prompt and three options; or word tiles to tap in order; or, for `write_char_pinyin` (§3.2 type 13), a sentence with a gap and its pinyin, answered by handwriting or keyboard. A recording hangs from a stimulus (`audio`, played once, replayable at will), and the question after it may be printed in `prompt.hanzi` (`listen_text_choice`). Each type below is quiz only, has no `examChip` and takes the exam part nearest to it. So does `listen_q_reply` at HSK 2, whose exam has no such question (Listening 3). `level`, pinyin and ids follow the rules above.

| Type | Skill | Shows | Rule (checked by `scripts/items_check.py`) |
| :--- | :--- | :--- | :--- |
| `read_word_meaning` | reading | a word; three English meanings (`options[].meaning` only) | the right one is the card's gloss; no other is a synonym's |
| `read_meaning_word` | reading | `prompt.english`; three words | the right one is the card's word; no other is a synonym, has its gloss or its reading |
| `read_word_pinyin` | pinyin | a word without pinyin; three pinyin (`options[].pinyin` only) | the right one is the card's; no other is any reading of the word |
| `listen_word_pinyin` | pinyin | a recorded word (`audio_word` stimulus); three pinyin | as above; no other sounds the same after third-tone sandhi |
| `read_gap_choice` | reading or grammar | a sentence with `____`; three words | the answer is printed nowhere else; a measure-word question (reading) goes to Vocabulary |
| `order_words` | grammar | `prompt.english` and `prompt.tiles` | tiles are shown in no right order; `answer.correctOrder`, and at most two more natural orders in `answer.otherOrders` |

An option's `meaning` and its `why` stay hidden until the learner has answered: several say which option is right.

A word question names its card in `review.vocabWordId` and goes to Vocabulary; a gap, order, listening or passage question goes to Retest (§5.4). One letter is not the right one in more than half the questions of a file (a file with fewer than six lettered questions is exempt). A word question's id carries its characters, so homophones keep apart; the source lists name word cards (`还|huán`). The tone 一 and 不 change to is the same reading as their dictionary tone, and a wrong reading keeps the capitals of the right one. An option that is a word of the lists shows that card's pinyin and meaning. That a wrong option is really wrong is judged by reading: the script checks only what the word cards can tell. A level's file has at least 25 questions of each of its four skills.

---

## 6. Timing, Navigation & Auto-Submit Behaviour (HSK Mock)

**Exam session.** A running mock lives on the device only: form, answers, current part and section deadline, kept in IndexedDB so a reload returns to it. There is one for each device: the tab that opened it last has it, and an older one stops, writes no more and offers to take it back. It is fixed when its screen opens: a change of level does not touch it. Nothing is sent until the learner finishes. The finished answers go to `POST /mock/results` (`docs/contracts/api.md`), which does all the scoring in §7.

**Shared section deadline (`docs/code-standards.md` §1 `countdown`):** In the app, each section's deadline (`deadline`, ms epoch) lives in the exam session — set once when the section starts and read by every screen of that section via `useCountdown(deadline)` so moving between screens within a section never restarts the clock. Remaining seconds are derived from the deadline (`Math.max(0, Math.ceil((deadline - now) / 1000))`) on a `1000 ms` tick, cleared on unmount and at `0:00`, and formatted via shared `format.duration(sec)` (`m:ss`). In the prototype each timed mock screen gets its deadline from the shared `testMeSectionDeadline(minutes, startedAgoSec, now)` (`scripts/units/testme.js`; `startedAgoSec` is the screen's demo fixture, capped so a minute is always left) inside one `stateFor(lv, len)` method that both the constructor and `resetFor` use, and ticks it with `testMeStartSectionClock`. A level or length change therefore resets the whole section (answers, draft, order and clock), not just the clock.

1. **Listening Section (Audio-Paced & Locked)**
   - Starts automatically on entering Section 1 (the spoken instruction of each part plays before its first item; version 1 has no worked examples).
   - **Play counts:** `2` plays at HSK 1–3 (with a `~3 s` gap for short HSK 1 items and `~6–8 s` for HSK 2–3 dialogues); `1` play at HSK 4–6 and 7–9.
   - **Locked controls:** No play/pause toggle, no replay button, no `0.75×` slow button, no timeline scrubbing. UI shows a read-only phase badge (`Playing 1 of 2` / `Pause` / `Playing 2 of 2` / `Playing 1 of 1` / `Answer now · 15s`).
   - **No free navigation:** Candidates cannot go back to earlier items or skip ahead. For shared-audio items (2–4 questions on one `stimulusId`), candidates may view and mark all questions belonging to the *current* audio clip while it plays and during its answer windows.
   - **Auto-advance:** When the `~15 s` answer window hits `0`, the selected answer (or `unanswered`) locks and the next item begins automatically.
   - **No countdown cuts Listening off:** it ends after the last answer window. Its minutes are shown before it starts. A reload gives no extra play: the plays already heard are kept, and a play that a reload cuts short is played again.
   - **The line over each question** (Reading and Writing too) has pinyin at HSK 1 and 2.
   - **Paper vs. Computer transfer pause:** In Paper mode, a `3:00` (HSK 1–2) or `5:00` (HSK 3–6) answer-transfer pause runs on `TestMeMockTransition.dc.html` with a `"Skip wait"` button. Computer (iBT) mode skips it directly. A level without Writing (HSK 1) offers no Paper or Computer choice, has the pause, and may skip it. Before a section with a clock, one line names it with its minutes and says when the clock starts: *"Reading has N minutes. The clock starts when you tap."*, or in the pause *"Its clock starts when the pause ends or you skip the wait."* There is no answer sheet in the app. A section, or this pause, starts when the learner is there to see it: one that would have started while the app was closed starts on their return. A device clock set back adds no time: what is left is cut to the full length, so a learner who corrects the clock afterwards may lose the rest of the section. That is accepted.

2. **Reading & Writing Sections (Per-Section Countdown + Free Navigation)**
   - Each section runs its own independent session deadline (full official duration or proportional Mini Mock duration), shared across every screen belonging to that section (for example, Reading's single deadline spans `TestMeMockPicMatch`, `TestMeMockReplyMatch`, `TestMeMockWordBank`, `TestMeMockReading`, and `TestMeMockOrder`).
   - Candidates can move freely between items within the active section, jump via numbered item strips, reassign A–F matching letters (in Reading, and in Writing 1, a letter answers one question and leaves the one that had it, and the entry shows that question's number), reorder A–E paragraphs, clear/rewrite characters, and edit essays until time expires. Nothing says right or wrong before the end: the writing box leaves out the line about wrong strokes, and shows a finished character again when the learner comes back to it.
   - **Warning states:** Timer turns warning orange at `5:00` remaining and red at `1:00`.
   - **Auto-submit at `0:00`:** When a section timer reaches `0:00`, all inputs freeze, answers are saved as-is (unanswered items recorded as skipped), the app advances automatically to the pause before the next section, or to the end after the last one, and that screen says in one line, read out once, *"Time's up. Your answers were handed in."*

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
  - **HSK 2–4:** `Listening + Reading + Writing` out of **300** · Pass mark **`180 / 300`**. Passing a full mock unlocks the next HSK level (`highest_unlocked_level = max(highest_unlocked_level, level + 1)`).
  - **HSK 5–6:** `Listening + Reading + Writing` out of **300** · Display **`App benchmark · 180 / 300 (no official pass)`** (UNVERIFIED secondary benchmark). It is never presented as an official pass/fail; the app uses it only as its own unlock rule: reaching it unlocks the next level, worded "Score 180 / 300 on the HSK 5 mock (app benchmark) to unlock HSK 6". Decided by the coordinator on 6 Dec 2026, matching `docs/account.md`. Labels follow the rule type (shared `passRuleWords(bp)`): official levels say "Pass mark", "N pts to pass", "Passed"; HSK 5–6 say "App benchmark", "N pts to benchmark", "Benchmark met"; HSK 7–9 say "Result" and "Band estimate" in neutral colours.
  - **HSK 7–9:** Five `0–100` section bars (`Listening`, `Reading`, `Writing`, `Translation`, `Speaking`) · Display **`Result · Band only`** plus estimated band (`Below HSK 7`, `HSK 7`, `HSK 8`, `HSK 9`) derived from the mean of the five bars (`<60` / `60–74` / `75–87` / `≥88` as a transparent app heuristic, explicitly marked estimated — no pass/fail verdict).
- **Results Page Hierarchy (`TestMeMockResults.dc.html`):**
  1. **Top:** Score report card (`Estimated score`, total `/200` or `/300` or `/100 mean`, section scores `/100`, pass/benchmark/band line, level-unlock badge when passed).
  2. **Middle:** **Part breakdown** collapsed behind a 44 px disclosure button (`aria-expanded`, `aria-controls="parts-panel"`, plain-English part names such as `Listening · pictures`, `Dialogues & talks`, `Reading · word bank`, `Writing`) + **Writing feedback** entry card (`TestMeWritingFeedback.dc.html`, guarded by `hasWriting`; `TestMeWritingFeedback` is only reachable when `LAST_MOCK` has a Writing section and fails loudly otherwise).
  3. **Bottom:** **`Items missed · N`**, a button to the missed items' own screen: a heading for each section with its number of misses, and each miss one closed row (question number, part name, `Left blank` where it was, and the right answer) that opens to what was asked, the learner's answer, the explanation and the button of its place (§5.4): **`Save to Vocabulary`**, **`Add to Writing`** or **`Add to Retest`**. A question answered by three pictures of its own opens to all three, small in one row that wraps with large text, `Right answer` and `Your answer` under theirs, since the explanation may speak of any of them; a closed row shows a picture answer small, at its right, its `Right answer` for a screen reader only; open, the closed row's right answer is then not shown a second time. A question of a picture bank keeps the right picture and the learner's. `Save missed words` stands above the list.

---

## 8. AI-Marking Contract for Writing

Applies to **HSK 3 W2**, **HSK 4 W1–W2**, **HSK 5 W1–W2**, **HSK 6 W1–W2**, and **HSK 7–9 W1–W2** (plus written translation T1 at HSK 7–9).

In the app the writing feedback says **"Estimated scores"** once, above the sentences, and each marked sentence shows its score plainly, such as `72 / 100` (owner, 27 Dec 2026).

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

**Status (2026-12-06):** the HSK 1–2 Quick Quiz listening items and the HSK 1–2 mock listening items (picture and text) are recorded (`assets/audio/README.md`, round 9), as are the HSK 3 items from earlier rounds. No spoken question says its number: the HSK 3 recordings had 第20题 / 第21题 cut off on 2026-12-07 (they now start at 问：), so the same clip fits the full mock and the mini mock, where the screen numbers them 7 and 8. The HSK 1–2 questions were recorded without a number.

Audio will come from the product owner's **ElevenLabs** account. No audio is generated by this spec; unrecorded lines run silently on their timer with guarded playback (`makeTrack` / `scheduleCues`), and all existing recorded `/_blob/...` clips remain wired unchanged.

### 9.1 Existing Recorded Clips Kept Unchanged

| Screen | Level | Voices | Recorded Text |
| :--- | :--- | :--- | :--- |
| `TestMeListen.dc.html` | HSK 3 | Zen + Yun | `今天地铁人太多了，我打算骑自行车去公司。问：他打算怎么去公司？` (`/_blob/5a42c4444fcdccc67bc80ca0f1040d24`) |
| `TestMeMockListenPic.dc.html` | HSK 1 L1 | Yun | `他在喝茶。` (`/_blob/2b19fbf03f14ade47e7c5385d20bb196`) |
| `TestMeMockListenText.dc.html` | HSK 3 L3 (and HSK 4 L2) | Zen + Nostos | Monologue (`/_blob/cbf85a1c328ebdbeb0bbe624f2d999e9`), Q21 (`/_blob/0f527379662c52e64b529251de3b1e45`), and Q20 for HSK 4 (`/_blob/0c2f7f4a0ee7fb35d1551e853dd88e22`) |

### 9.2 Recorded Lines (HSK 1 & HSK 2)

Every line below **is recorded**, without the question number (`第十六题，`).

| Screen | Level / Part | Voice | Exact Chinese Text | Chinese Chars |
| :--- | :--- | :--- | :--- | :---: |
| `TestMeListen.dc.html` | HSK 1 Quick Quiz | Zen | `今天天气很冷，我想在家喝热茶。` | 13 |
| `TestMeListen.dc.html` | HSK 1 Quick Quiz (Q) | Yun | `问：他今天想做什么？` | 8 |
| `TestMeListen.dc.html` | HSK 2 Quick Quiz | Zen | `外边下雨了，别走路了，我们坐公交车去吧。` | 17 |
| `TestMeListen.dc.html` | HSK 2 Quick Quiz (Q) | Yun | `问：他们怎么去？` | 6 |
| `TestMeMockListenPic.dc.html` | HSK 2 L1 | Yun | `每天晚上睡觉前，他都喜欢看书。` | 13 |
| `TestMeMockListenText.dc.html` | HSK 1 L4 | Yun | `我上午去商店买了一件衣服，下午想去看电影。` | 19 |
| `TestMeMockListenText.dc.html` | HSK 1 L4 (Q16) | Nostos | `第十六题，问：她下午想做什么？` | 12 |
| `TestMeMockListenText.dc.html` | HSK 2 L3 (Speaker 1) | Yun | `明天是星期天，我们一起去踢足球吧？` | 15 |
| `TestMeMockListenText.dc.html` | HSK 2 L3 (Speaker 2) | Zen | `好啊，早上九点在学校门口见。` | 12 |
| `TestMeMockListenText.dc.html` | HSK 2 L3 (Q16) | Nostos | `第十六题，问：他们明天几点见？` | 12 |
| **Total new spoken characters** | | | | **127** |

### 9.3 Production Asset Strategy

| Asset Group | What Gets Spoken | Voices | Play Count & Speed | Generation Strategy |
| :--- | :--- | :--- | :--- | :--- |
| **Mock section & part instructions** | Standard Chinese exam narration: without the number of items: `"第一部分，每题听两次。"`. No worked examples in version 1 | Nostos (announcer) | Played once before each section/part at `1×` | **Pre-generated**, one per listening part (four), shared by every paper of HSK 1 to 3 (`data/content/exam-instructions.json`) |
| **Mock listening stimuli (HSK 1–3)** | Short phrases (`"他在喝茶。"`), questions, 2-line and 4-line dialogues, short monologues | Yun (female) & Zen (male) | **×2** (client plays clip, waits `3 s` at HSK 1 or `4–8 s` at HSK 2–3, plays clip again) · `1×` only (no slow variant in Mock) | **Pre-generated**, keyed by `stimulusId` |
| **Mock listening stimuli (HSK 4–6 & 7–9)** | Longer dialogues, monologues, news reports, interviews | Yun, Zen & additional Mandarin voices | **×1 only** · `1×` natural native speed | **Pre-generated**, keyed by `stimulusId` |
| **Mock spoken questions (`问：…`)** | `"问：…"` read by announcer, never a question number | Nostos (male announcer) | Plays after stimulus; followed by `~15 s` silent answer window | **Pre-generated**, keyed by `itemId` |
| **Quick Quiz listening clips** | Exam-shaped standalone clips + spoken question | Zen (statement) + Yun (spoken question) | Unlimited learner replays; **`1×` normal + `0.75×` slow** (`audio.SLOW_RATE`) | **Pre-generated**, keyed by Quick Quiz `itemId` |
| **Post-test review word audio** | Isolated target word pronunciation on Results & Writing Feedback | Yun (shared with Vocabulary & Writing sections) | Learner-triggered `1×` | **Pre-generated**, shared by word ID |

---

## 10. Edge Cases

| Edge Case | Handling |
| :--- | :--- |
| **First use (no history)** | Hide the `"Last HSK Mock"` and `"Last Quick Quiz"` shortcut cards on `TestMe.dc.html` until the first session completes. |
| **Locked level selected** | Choosing a level above `highest_unlocked_level` shows a read-only preview on `TestMe.dc.html` (across Quick Quiz, HSK Mock, and HSK Speaking) and replaces the Start button with `"Locked · " + lockHint(...)`: `"Locked · Score 180 / 300 on the HSK 2 mock to unlock HSK 3"` on the next locked level up to HSK 3, `"Locked · Unlocks after HSK M"` on levels further up, and `"Locked · Coming later"` on HSK 4 and above; the button grows to fit the text. |
| **Empty Retest queue (0 items)** | Hide `"Retest missed items"` or show a quiet neutral state `"No missed items waiting"`. |
| **Offline / audio not cached** | Quick Quiz text skills work offline; Listening shows an inline download notice. **HSK Mock blocks starting** until the full mock's audio pack is downloaded locally (e.g., *"Download HSK 3 Mock audio (12 MB) before starting"*), so mid-exam audio never stalls. |
| **Audio fails mid-listening** | Pause the listening section timer, show an inline retry banner (*"Audio paused: it could not be played", with "Retry clip"*), and never burn a play count on a failed buffer. |
| **Quitting mid-mock** | Tapping `×` opens a confirmation modal (*"Leave this mock? Your progress won't be scored"*) so candidates never accidentally lose a 70-item sitting. |
| **Handwriting canvas failure (`W1/W2`)** | If the writing box cannot load in Paper delivery, that item is picked by its pinyin, as in Computer delivery, under *"The writing box could not load. Pick the character instead."* An item picked that way stays picked for the rest of the mock, also after a reload, so that no box shows a character that was not drawn in it. The next item tries the box again. |
| **Under-length composition (`< minChars`)** | Keep the live counter highlighted in warning orange (`54 / 80 字 · 26 more needed`). Allow submission (or auto-submit at `0:00`) and let AI marking apply the proportional length rubric rather than blocking submission. |
| **AI writing marking unavailable / slow** | The Listening and Reading scores show at once. While the sentences are marked, the report and the hub’s Mock tab say *"Writing is being marked…"* and look again every 5 s while the page is visible; once the server has answered that it is marking, the report adds that one may leave. A lost or slow answer is no failure, nor is a proxy’s error page or another error of the server: only the server saying that nothing marks the result, twice with no answer between that it is being marked, is. Then the report offers *"Try again"* and goes on looking. Offline, marking is asked for once back online. |
| **Offline when the mock ends** | The finished answers are kept on the device and sent when the connection returns. `TestMeMockResults` says *"Saved on this phone. Your results will be ready when you're back online."* |
| **Unanswered items at `0:00`** | Auto-submit records blanks as `unanswered` (`0` points) and surfaces them in the post-test missed list with full pinyin + English review. |
| **Very long Chinese passages / options** | Passage cards scroll cleanly within their card container on long HSK 5–6 / 7–9 texts without pushing options or the submit bar off-screen. |

---

## 11. Open Questions for the Product Owner

1. **HSK 2 W1 (missing component) & HSK 2–3 computer-based handwriting:** Official documentation does not specify how HSK 2 W1 or HSK 2 W2 / HSK 3 W1 behave on iBT computer exams (marked `UNVERIFIED` in `docs/hsk-exam-format.md`). Our design offers a Paper (canvas) vs. Computer (IME) toggle — should we keep both options or make canvas handwriting the default for HSK 2–3 mocks so learners actually test character production? Built with both and Paper as the default, as in the prototype, until you say otherwise.

Decided on 24 Dec 2026 (`docs/build-plan.md`, Decisions): two full mocks per level and one mini mock at HSK 1–6 (HSK 7–9 has none), flat illustrations made with Antigravity for the exam pictures, and Claude Opus 5.6 for marking, within the daily caps.

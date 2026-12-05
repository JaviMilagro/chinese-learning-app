# Test Me (`测试 · cèshì`) — Section Spec

## 1. Purpose & Two Modes

**Test Me** is the app's diagnostic and exam-simulation section (bottom-right orange tile on `Main.dc.html`). It pairs two deliberately distinct modes so learners get both low-stakes active-recall teaching and a faithful rehearsal of the **real HSK exam (new format, 2025 syllabus / first sat worldwide 13 December 2026)**:

1. **Quick Quiz (Teaching Mode)**
   - Short, configurable drills (`5`, `10`, or `20` questions; selectable skills: `Meaning`, `Pinyin & Tones`, `Sentences`, `Listening`).
   - Instant distractor-specific feedback in English after every question, `"I'm not sure"` / `"I didn't catch it"` escape hatches, learner-controlled audio (play, pause, unlimited replay, `0.75×` slow speed), and teaching-only item types (`Hanzi → Meaning`, `Meaning → Hanzi`, `Pick Pinyin & Tones`, 4-option gap-fill, English-option listening).
   - Goal: diagnose gaps, teach directly from mistakes, and send missed items to review.

2. **HSK Mock (Exam Simulation Mode)**
   - Imitates the real HSK 3.0 exam structure, rules, timing, and score report from [`docs/hsk-exam-format.md`](hsk-exam-format.md).
   - Offered in two lengths:
     - **Full Mock**: exact official sections, parts, item counts, and section timers (§2).
     - **Mini Mock (~¼ length)**: includes **every real part and question type** for the chosen level at roughly one-quarter of the items and proportional section times.
   - Strict exam discipline: auto-played locked audio (`×2` at HSK 1–3, `×1` at HSK 4+ and 7–9), no free navigation in Listening, per-section countdown timers with auto-submit at `0:00`, Chinese-only items and options (no English until post-test review), level-accurate pinyin visibility, and deferred grading ending in an official-style score report plus AI writing feedback.
   - **Scope note on HSK Speaking:** HSK Speaking 3–6 is a separate official exam (100 points, pass 60; listen & repeat/retell, picture description, two questions) and stays **out of Test Me**. It is better suited as a future timed exam mode inside **Talk To Me** (reusing its microphone and recording pipeline).

All Chinese vocabulary in both modes uses Simplified characters aligned to the 2025 HSK word lists in `data/hsk/2025/` (cumulative counts: **HSK 1 = 300, HSK 2 = 500, HSK 3 = 1,000, HSK 4 = 2,000, HSK 5 = 3,600, HSK 6 = 5,400, HSK 7–9 = 11,000**). A level-N item uses only words from levels `1..N` and includes at least one word from level `N` itself.

---

## 2. Per-Level HSK Mock Blueprint (New Format)

### 2.1 Full Mock Blueprint (Official Counts & Timers)

| Level | Sections & Parts (Items) | Official Section Timers | Paper Transfer | Audio Rule | Options | Pinyin Rule | Report & Pass Line |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **HSK 1** | **L** 20 (L1:5, L2:5, L3:5, L4:5) · **R** 20 (R1:5, R2:5, R3:5, R4:5) · Total **40** | L ≈12m · R 20m (35m official) | +3m after L | Auto-play **×2** | A–C; A–F match (1 spare) | On above all printed Chinese (never on picture-only items) | L/100 · R/100 · Total **/200** (Est.) · Pass **120** |
| **HSK 2** | **L** 25 (L1:5, L2:10, L3:10) · **R** 25 (R1:5, R2:5, R3:10, R4:5) · **W** 10 (W1:5, W2:5) · Total **60** | L ≈17m · R 25m · W 10m (55m official) | +3m after L | Auto-play **×2** | A–C; A–F match (1 spare) | On above all printed Chinese | L · R · W /100 · Total **/300** (Est.) · Pass **180** |
| **HSK 3** | **L** 30 (L1:10, L2:10, L3:10) · **R** 30 (R1:10, R2:10, R3:10) · **W** 10 (W1:5, W2:5) · Total **70** | L ≈23m · R 30m · W 20m (78m official) | +5m after L | Auto-play **×2** | A–C; A–F match (1 spare) | **Off everywhere, except above W1 character gap** | L · R · W /100 · Total **/300** (Est.) · Pass **180** |
| **HSK 4** | **L** 32 (L1:14, L2:18) · **R** 32 (R1:10, R2:15, R3:7) · **W** 6 (W1:5, W2:1 ≥80字) · Total **70** | L ≈20m · R 30m · W 25m (80m official) | +5m after L | Auto-play **×1** | A–D; 6-item banks (1 spare) | **Off** | L · R · W /100 · Total **/300** (Est.) · Pass **180** |
| **HSK 5** | **L** 35 (L1:19, L2:16) · **R** 35 (R1:10, R2:10, R3:15) · **W** 2 (W1:1 ≥100字, W2:1 ≥200字) · Total **72** | L ≈25m · R 35m · W 40m (105m official) | +5m after L | Auto-play **×1** | A–D; A–E paragraph order | **Off** | L · R · W /100 · Total **/300** (Est.) · **No official pass mark** ("180 is a common benchmark") |
| **HSK 6** | **L** 40 (L1:8, L2:20, L3:12) · **R** 40 (R1:10, R2:10, R3:20) · **W** 2 (W1:1 ≥150字, W2:1 ≥300字) · Total **82** | L ≈30m · R 40m · W 45m (120m official) | +5m after L | Auto-play **×1** | A–D; 6-sentence bank (1 spare) | **Off** | L · R · W /100 · Total **/300** (Est.) · **No official pass mark** ("180 is a common benchmark") |
| **HSK 7–9** | **L** 40 (L1:10, L2:12, L3:18) · **R** 40 (R1:21, R2:5, R3:14) · **W** 2 (≥200 / ≥600字) · **T** 4 (2 written, 2 oral) · **S** 5 · Total **91** | L ≈33m · R 50m · W 55m · T ≈42m · S ≈20m (~200m total) | iBT only (none) | Auto-play **×1** | A–D, √×〇, ≤10字 typed, A–E order | **Off** | Five 0–100 scores + **Estimated band** (`<7` / `7` / `8` / `9`), no pass/fail |

### 2.2 Mini Mock Blueprint (~¼ Length, Every Real Part Included)

Mini Mock never substitutes teaching-mode skill buckets. It samples every official part of the level proportionally (matching banks scale to 3 prompts with a 4-item bank A–D, 1 spare, when a full 5-item group would exceed the target length; essay tasks keep their official minimum character count or half-length note):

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

## 3. Question Types Matrix

### 3.1 HSK Mock Question Types (Real Exam)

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
| 16 | **HSK 7–9 extras** | `listen_tf_nm`, `read_short_ans`, `translate_written`, `translate_oral`, `speak_task` | HSK 7–9 L1 (√×〇), L2–3 & R3 (≤10字 short typed), T1–2 (written/oral translation), S1–3 (speaking) | Three-way √/×/〇 buttons, 10-char text box, translation editor, audio recorder | Documented for HSK 7–9 phase (report already in `TestMeMockResults`) |

### 3.2 Quick Quiz Question Types (Teaching Mode Only)

These types do **not** exist in the real HSK exam and are strictly confined to Quick Quiz:
- `quiz_hanzi_to_meaning` (`TestMeQuiz.dc.html` Q1)
- `quiz_meaning_to_hanzi` (`TestMeQuiz.dc.html` Q2)
- `quiz_pinyin_tones` (`TestMeQuiz.dc.html` Q3)
- `quiz_fill_gap_4opt` (`TestMeFeedback.dc.html` Q4)
- `quiz_listen_english` (`TestMeListen.dc.html` Q10)

---

## 4. Screens & Navigation Graph

All 19 screens are designed at `390 × 844` using the Test Me orange theme (`#B5481B` primary CTA, `#A8451B` accent text, `#FFF2EA → #FFD9C6` gradient, ≥44px tap targets, `aria-label` on icon-only buttons).

| Screen | File | Mode / Level | Purpose |
| :--- | :--- | :--- | :--- |
| **Entry** | `design/TestMe.dc.html` | Both · HSK 1–6 & 7–9 | Quick Quiz setup + HSK Mock Full/Mini selector with live per-level official blueprints (sections, item counts, timers, pinyin/audio rules, pass line) |
| **Mock Intro & Rules** | `design/TestMeMockIntro.dc.html` | Mock · HSK 1–6 & 7–9 | Level-adaptive exam briefing (auto-play count, locked listening, section timers, pinyin policy) + Paper vs Computer (iBT) toggle |
| **Listen: Picture Choice** | `design/TestMeMockListenPic.dc.html` | Mock · HSK 1 L1 | Auto-play ×2 (`Playing 1 of 2` → 3s pause → `Playing 2 of 2` → 15s answer window), locked controls, 3 inline SVG pictures A/B/C, no pinyin |
| **Listen: Shared Audio** | `design/TestMeMockListenText.dc.html` | Mock · HSK 4 L2 | Auto-play ×1 (`Playing 1 of 1`), shared monologue (`stimulusId`) with 2 questions (Q20–Q21), 4 Chinese-only options A–D, no pinyin |
| **Section Transition** | `design/TestMeMockTransition.dc.html` | Mock · HSK 3 | Listening completed summary (time used, answered count, paper 5-min transfer note) + Reading next-section preview & timer |
| **Read: Picture Match A–F** | `design/TestMeMockPicMatch.dc.html` | Mock · HSK 2 R1 | 5 sentences with pinyin above every Chinese word ↔ 6 inline SVG pictures A–F (1 spare), free navigation, section countdown |
| **Read: Reply Match A–F** | `design/TestMeMockReplyMatch.dc.html` | Mock · HSK 1 R2 | 5 questions with pinyin above every word ↔ 6 Chinese replies A–F with pinyin (1 spare), free navigation, section countdown |
| **Read: Word-Bank Gap-Fill** | `design/TestMeMockWordBank.dc.html` | Mock · HSK 3 R2 | 5 gapped sentences + shared 6-word bank A–F (1 spare), no pinyin, free navigation, section countdown |
| **Read: ★ Shared Passage** | `design/TestMeMockReading.dc.html` | Mock · HSK 4 R2 | Shared Chinese passage (`stimulusId`) + 2 switchable ★ questions (Q51–Q52), 4 Chinese options A–D, no pinyin |
| **Read: Paragraph Order** | `design/TestMeMockOrder.dc.html` | Mock · HSK 5 R2 | 5 shuffled paragraphs A–E with live Q46–Q50 sequence bar and 44px ↑/↓ reorder controls, no pinyin |
| **Write: Char from Pinyin** | `design/TestMeMockWriteChar.dc.html` | Mock · HSK 3 W1 | Sentence with pinyin **only above the gap**, Hanzi Writer canvas (no hints/outline in Mock; inline stroke data for `重`) + Paper/IME toggle |
| **Write: Photo + Word** | `design/TestMeMockWriteSentence.dc.html` | Mock · HSK 3 W2 | Inline SVG soccer-match scene + given word `比赛`, no pinyin, Chinese textarea with word-inclusion status & timer |
| **Write: Timed Composition** | `design/TestMeMockEssay.dc.html` | Mock · HSK 4 W2 | Chinese prompt (≥80字), no pinyin, live character counter (`X / 80 字`) + progress bar + auto-submit timer |
| **Mock Score Report** | `design/TestMeMockResults.dc.html` | Mock · HSK 1/3/5/7–9 | Official-style score report on top (Estimated, level-accurate pass line / band), per-part accuracy, link to AI Writing Feedback, missed items with `Save to Vocabulary` / `Add to Retest` |
| **AI Writing Feedback** | `design/TestMeWritingFeedback.dc.html` | Mock · HSK 3 & 4 | AI rubric scores (4 criteria), learner submission vs highlighted polished version, pinyin + English explanation, `Save to Vocabulary` / `Add to Retest` |
| **Quick Quiz (Core)** | `design/TestMeQuiz.dc.html` | Quick Quiz · HSK 3 | Q1 Hanzi→Meaning, Q2 Meaning→Hanzi, Q3 Pinyin & Tones with instant feedback & `Save to Vocabulary` |
| **Quick Quiz (Gap-Fill)** | `design/TestMeFeedback.dc.html` | Quick Quiz · HSK 3 | Q4 4-option gap-fill showing wrong-answer teaching state (`还是` vs `或者`), `Try fresh`, `Add to Retest` |
| **Quick Quiz (Listening)** | `design/TestMeListen.dc.html` | Quick Quiz · HSK 3 | Learner-controlled audio (play/pause, replay, `0.75×` slow), English options, transcript reveal, `Add to Retest` |
| **Quick Quiz Results** | `design/TestMeResults.dc.html` | Quick Quiz · HSK 3 | Circular percentage ring, 4 skill bars, missed items, destination-specific `Save to Vocabulary` / `Add to Retest` |

```text
Main.dc.html
 └──► TestMe.dc.html
       ├── [Quick Quiz] TestMeQuiz → TestMeFeedback → TestMeListen → TestMeResults → TestMe
       └── [HSK Mock]   TestMeMockIntro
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

---

## 5. Item & Stimulus Data Model

To support shared audio/reading passages (2–4 questions per stimulus) and shared A–F matching banks (5 items sharing 6 pictures/replies/words with 1 spare), exam content separates **Stimuli** from **Items**.

### 5.1 Shared Stimulus (`MockStimulus`)

```json
{
  "stimulusId": "hsk4-l2-s07",
  "hskLevel": 4,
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

For Reading shared passages (`kind: "reading_passage"`), `passage` holds `{ hanzi, tokensWithPinyin }`. For A–F matching groups (`kind: "bank_pictures" | "bank_replies" | "bank_words" | "bank_clauses"`), `bank` holds 6 entries `{ letter: "A".."F", hanzi?, tokensWithPinyin?, imageAssetId?, isSpare: boolean }` shared by all 5 items referencing that `stimulusId`.

### 5.2 Exam Item (`MockItem`)

```json
{
  "itemId": "hsk4-l2-q20",
  "stimulusId": "hsk4-l2-s07",
  "itemNumber": 20,
  "hskLevel": 4,
  "section": "listening",
  "part": "L2",
  "type": "listen_text_choice",
  "showPinyin": "none",
  "audioQuestion": {
    "assetId": "mock-hsk4-l2-q20-ask",
    "spokenQuestion": "问：关于新公司，可以知道什么？",
    "answerWindowSec": 15
  },
  "prompt": {
    "hanzi": null,
    "tokensWithPinyin": null,
    "gapPinyin": null,
    "givenWord": null,
    "imageAssetId": null,
    "minChars": null
  },
  "options": [
    { "key": "A", "hanzi": "离他家更近了", "tokensWithPinyin": null, "imageAssetId": null },
    { "key": "B", "hanzi": "附近交通很方便", "tokensWithPinyin": null, "imageAssetId": null },
    { "key": "C", "hanzi": "周围没有饭馆", "tokensWithPinyin": null, "imageAssetId": null },
    { "key": "D", "hanzi": "中午不能休息", "tokensWithPinyin": null, "imageAssetId": null }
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
    "transcriptPinyin": "Jīnnián chūntiān, wǒmen gōngsī bān dào le yí gè xīn de dìfang…",
    "explanationEn": "He mentions a subway station nearby (附近有地铁站 fùjìn yǒu dìtiě zhàn), making commuting convenient (交通很方便 jiāotōng hěn fāngbiàn)."
  }
}
```

- **`showPinyin` enum:** `"all"` (HSK 1–2 text items), `"gap_only"` (HSK 3 W1), `"none"` (all picture-only items, HSK 3 L/R/W2, HSK 4–9).
- **`review.destination`:** follows [`docs/fix-round-1.md`](fix-round-1.md) and [`docs/srs.md`](srs.md):
  - Word/character recognition or single-character writing items → `"vocabulary"` (`Save to Vocabulary` → `Vocabulary.dc.html` `"Saved"` list, keeping the word's own HSK badge, starting at `reps = 0`).
  - Sentence, grammar, reading passage, listening, and composition items → `"retest"` (`Add to Retest` → Test Me's `"Retest missed"` queue, starting at `reps = 0`).

---

## 6. Timing, Navigation & Auto-Submit Behaviour

1. **Listening Section (Audio-Paced & Locked)**
   - Starts automatically on entering Section 1 (spoken section instructions play first, followed by each part's spoken example where applicable).
   - **Play counts:** `2` plays at HSK 1–3 (with a `~3 s` gap for short HSK 1 items and `~6–8 s` for HSK 2–3 dialogues); `1` play at HSK 4–6 and 7–9.
   - **Locked controls:** No play/pause toggle, no replay button, no `0.75×` slow button, no timeline scrubbing. UI shows a read-only phase badge (`Playing 1 of 2` / `Pause` / `Playing 2 of 2` / `Playing 1 of 1` / `Answer now · 15s`).
   - **No free navigation:** Candidates cannot go back to earlier items or skip ahead. For shared-audio items (2–4 questions on one `stimulusId`), candidates may view and mark all questions belonging to the *current* audio clip while it plays and during its answer windows.
   - **Auto-advance:** When the `~15 s` answer window hits `0`, the selected answer (or `unanswered`) locks and the next item begins automatically.
   - **Paper vs. Computer transfer pause:** In Paper mode, a `3:00` (HSK 1–2) or `5:00` (HSK 3–6) answer-transfer pause appears on `TestMeMockTransition.dc.html` (can be skipped early). Computer (iBT) mode skips it directly.

2. **Reading & Writing Sections (Per-Section Countdown + Free Navigation)**
   - Each section runs its own independent countdown timer (full official duration or proportional Mini Mock duration).
   - Candidates can move freely between items within the active section, jump via numbered item strips, reassign A–F matching letters, reorder A–E paragraphs, clear/rewrite characters, and edit essays until time expires.
   - **Warning states:** Timer turns warning orange at `5:00` remaining and red at `1:00`.
   - **Auto-submit at `0:00`:** When a section timer reaches `0:00`, all inputs freeze, answers are saved as-is (unanswered items recorded as skipped), a brief *"Time's up — section submitted"* state fires, and the app advances automatically to `TestMeMockTransition.dc.html` (or `TestMeMockResults.dc.html` after the final section).

---

## 7. Scoring Estimate & Results Display

Real CTI report scores use proprietary IRT scaling; Test Me therefore labels every score **"Estimated"** and displays a clear note (*"Official-style estimate — not CTI scaling"*).

- **Objective sections (Listening, Reading, HSK 2 W1, HSK 2 W2 / HSK 3 W1 character items):**
  $$\text{Section Score} = \operatorname{round}\!\left(100 \times \frac{\text{correct}}{\text{items in section}}\right)$$
  where `round` is round-half-up.
- **Mixed objective + subjective Writing (HSK 3–4):**
  - HSK 3 Writing (5 character items + 5 photo sentences): `round(0.5 × charPct + 0.5 × mean(aiSentenceScores))`
  - HSK 4 Writing (5 photo sentences + 1 composition ≥80字): `round(0.5 × mean(aiSentenceScores) + 0.5 × aiEssayScore)`
  - HSK 5–6 Writing (2 compositions): weighted average of the two AI rubric scores (`0.4 × W1 + 0.6 × W2`).
- **Total & Pass Display:**
  - **HSK 1:** `Listening + Reading` out of **200** · Pass line **120 / 200**.
  - **HSK 2–4:** `Listening + Reading + Writing` out of **300** · Pass line **180 / 300**.
  - **HSK 5–6:** `Listening + Reading + Writing` out of **300** · Display **"No official pass mark (180 is a common benchmark)"** — never a hard pass/fail verdict.
  - **HSK 7–9:** Five `0–100` section bars (`Listening`, `Reading`, `Writing`, `Translation`, `Speaking`) + estimated band (`Below HSK 7`, `HSK 7`, `HSK 8`, `HSK 9`) derived from the mean of the five bars (`<60` / `60–74` / `75–87` / `≥88` as a transparent app heuristic, explicitly marked estimated — no pass/fail verdict).
- **Results Page Hierarchy (`TestMeMockResults.dc.html`):**
  1. **Top:** Official-style score report card (section scores /100, total /200 or /300 or band, pass line).
  2. **Middle:** Teaching layer — **Per-part accuracy** (`L1 Picture match: 9/10`, `R2 Word-bank gaps: 7/10`, etc.) + **AI Writing Feedback** entry card (`TestMeWritingFeedback.dc.html`).
  3. **Bottom:** **Missed items** (now revealing tone-marked pinyin and English explanations) with destination-specific buttons (**`Save to Vocabulary`** or **`Add to Retest`**).

---

## 8. AI-Marking Contract for Writing

Applies to **HSK 3 W2**, **HSK 4 W1–W2**, **HSK 5 W1–W2**, **HSK 6 W1–W2**, and **HSK 7–9 W1–W2** (plus written translation T1 at HSK 7–9).

### 8.1 Request Payload (Client → AI Marking Service)

```json
{
  "taskId": "hsk4-w2-012",
  "hskLevel": 4,
  "taskType": "write_composition",
  "promptChinese": "你最喜欢用什么方式学习中文？请写80字以上的文章，说说你的做法和原因。",
  "requiredWord": null,
  "imageDescription": null,
  "minChars": 80,
  "submissionText": "我最喜欢每天早上听十分钟中文新闻……",
  "actualCharCount": 94
}
```

### 8.2 Rubric Criteria (4 × 25 = 100 Points)

1. **Task & Content (0–25):** Directly answers the prompt / matches the photo or chart; uses `requiredWord` naturally (HSK 3 W2 / 4 W1); covers all stated points.
2. **Grammar & Accuracy (0–25):** Correct word order, aspect/complement structures (`得`, `了`, `把`, `被`), connectors, and sentence completeness.
3. **Vocabulary & Naturalness (0–25):** Appropriate word choice for the target HSK level, natural collocations, avoidance of literal L1 calques.
4. **Characters & Length (0–25):** Correct Simplified characters, punctuation, and meeting `minChars` (proportional deduction if under-length; `0` on length sub-points if `< 50%` of `minChars`).

### 8.3 Response Schema (AI Marking Service → `TestMeWritingFeedback.dc.html`)

```json
{
  "estimatedScore": 78,
  "minCharsMet": true,
  "requiredWordUsed": null,
  "criteria": [
    { "id": "content", "label": "Task & Content", "score": 22, "max": 25, "note": "Clearly explains both your daily method and why it works." },
    { "id": "grammar", "label": "Grammar & Accuracy", "score": 18, "max": 25, "note": "Use 得 (de) after 提高 (tígāo): 提高得很快 (tígāo de hěn kuài)." },
    { "id": "vocabulary", "label": "Vocabulary & Naturalness", "score": 19, "max": 25, "note": "Good use of 坚持 (jiānchí), 效果 (xiàoguǒ), 既…又… (jì…yòu…)." },
    { "id": "characters", "label": "Characters & Length", "score": 19, "max": 25, "note": "94 characters meets the ≥80-character minimum with clean punctuation." }
  ],
  "correctedText": "……但是坚持下来以后，我的听力和阅读都提高得很快。我觉得这种学习方式既简单又有效果。",
  "edits": [
    { "original": "提高很快", "corrected": "提高得很快", "reason": "Add degree complement marker 得 (de) between verb 提高 (tígāo) and 很快 (hěn kuài)." }
  ],
  "suggestedVocab": [
    { "word": "效果", "pinyin": "xiàoguǒ", "hskLevel": 4, "meaning": "effect, result" }
  ]
}
```

All Chinese appearing in AI feedback notes must carry tone-marked pinyin per [`docs/fix-round-1.md`](fix-round-1.md).

---

## 9. Audio Needs (ElevenLabs — Not Generated Here)

Audio will come from the product owner's **ElevenLabs** account. No audio is generated by this spec; all prototype audio bars are UI-only simulations.

| Asset Group | What Gets Spoken | Voices | Play Count & Speed | Generation Strategy |
| :--- | :--- | :--- | :--- | :--- |
| **Mock section & part instructions** | Standard Chinese exam narration: e.g. `"第一部分，一共5个题，每题听两次。"` / `"第二部分，一共18个题，每题听一次。"` + spoken worked example (`"例如：…"`) | 1 consistent native Standard Mandarin (`普通话 Pǔtōnghuà`) female announcer voice | Played once before each section/part at `1.0×` | **Pre-generated**, reused across mock forms at the same level |
| **Mock listening stimuli (HSK 1–3)** | Short phrases (`"他在喝茶。"`), questions, 2-line and 4-line dialogues, short monologues | Pool of **2–4 native Standard Mandarin voices** (at least 1 female + 1 male for 2-speaker dialogues) | **×2** (client plays clip, waits `3 s` at HSK 1 or `6–8 s` at HSK 2–3, plays clip again) · `1.0×` only (no slow variant in Mock) | **Pre-generated**, keyed by `stimulusId` |
| **Mock listening stimuli (HSK 4–6 & 7–9)** | Longer dialogues, monologues, news reports, interviews (e.g. HSK 4 L2 `hsk4-l2-s07` company relocation monologue) | Pool of **4 native Standard Mandarin voices** (2 female + 2 male for interviews/dialogues) | **×1 only** · `1.0×` natural native speed | **Pre-generated**, keyed by `stimulusId` |
| **Mock spoken questions (`问：…`)** | Question number + `"问：…"` read by announcer (e.g. `"第20题，问：关于新公司，可以知道什么？"`) | Same announcer voice (distinct from dialogue speakers) | Plays immediately after the stimulus (×2 at HSK 1–3 if part of item, ×1 at HSK 4+); followed by `~15 s` silent answer window | **Pre-generated**, keyed by `itemId` |
| **Quick Quiz listening clips** | 1–2 sentence standalone comprehension clips (e.g. `今天地铁人太多了，我打算骑自行车去公司。`) | Pool of 2–4 native Mandarin voices | Unlimited learner replays; **`1.0×` normal + `0.75×` slow** (dedicated slow render preferred for clean Mandarin tones) | **Pre-generated**, keyed by Quick Quiz `itemId` |
| **Post-test review word audio** | Isolated target word pronunciation on Results & Writing Feedback | Single native Mandarin female voice (shared with Vocabulary & Writing sections) | Learner-triggered `1.0×` | **Pre-generated**, shared by word ID |

---

## 10. Edge Cases

| Edge Case | Handling |
| :--- | :--- |
| **First use (no history)** | Hide the `"Last HSK Mock"` and `"Last Quick Quiz"` shortcut cards on `TestMe.dc.html` until the first session completes. |
| **Empty Retest queue (0 items)** | Hide `"Retest missed items"` or show a quiet neutral state `"No missed items waiting"`. |
| **Offline / audio not cached** | Quick Quiz text skills work offline; Listening shows an inline download notice. **HSK Mock blocks starting** until the full mock's audio pack is downloaded locally (e.g., *"Download HSK 3 Mock audio (12 MB) before starting"*), so mid-exam audio never stalls. |
| **Audio fails mid-listening** | Pause the listening section timer, show an inline retry banner (*"Audio paused due to connection — Retry clip"*), and never burn a play count on a failed buffer. |
| **Quitting mid-mock** | Tapping `×` opens a confirmation modal (*"Leave this mock? Your progress won't be scored"*) so candidates never accidentally lose a 70-item sitting. |
| **Handwriting canvas failure (`W1/W2`)** | If Hanzi Writer fails to mount, automatically unlock the **Computer (IME)** pinyin picker tab so the candidate can complete the character item without losing points. |
| **Under-length composition (`< minChars`)** | Keep the live counter highlighted in warning orange (`54 / 80 字 · 26 more needed`). Allow submission (or auto-submit at `0:00`) and let AI marking apply the proportional length rubric rather than blocking submission. |
| **AI writing marking unavailable / slow** | Show objective Listening & Reading scores immediately on `TestMeMockResults.dc.html` with a `"Writing grading in progress…"` skeleton pill, or queue writing for marking once back online. |
| **Unanswered items at `0:00`** | Auto-submit records blanks as `unanswered` (`0` points) and surfaces them in the post-test missed list with full pinyin + English review. |
| **Very long Chinese passages / options** | Passage cards scroll cleanly within their card container on long HSK 5–6 / 7–9 texts without pushing options or the submit bar off-screen. |

---

## 11. Open Questions for the Product Owner

1. **Illustration pipeline for HSK 1–3 & HSK 5 W1:** HSK 1–3 Listening/Reading matching, HSK 3–4 W2/W1 photo sentences, and HSK 5 W1 4-picture stories require a consistent, culturally accurate illustration or licensed photo library (several hundred images across multiple mock forms). Should we commission a unified flat-illustration style (matching the inline SVGs in the prototypes) or license clean stock photography?
2. **HSK 2 W1 (missing component) & HSK 7–9 computer-based handwriting:** Official documentation does not specify how HSK 2 W1 (pick missing component) or HSK 2 W2 / HSK 3 W1 (write character) behave on iBT computer exams. Our design offers a Paper (canvas) vs. Computer (IME) toggle — should we keep both options or make canvas handwriting the default for HSK 2–3 mocks so learners actually test character production?
3. **Full vs. Mini Mock question bank sizing:** To prevent learners from memorizing a single mock paper, how many unique Full Mock forms per level (e.g., 2–3 forms per level, plus a separate Mini Mock pool) should v1 ship with?
4. **AI Writing marking model & cost cap:** Should AI marking run on every Mini Mock and Full Mock automatically, or be metered / cached per submission (e.g., one free AI marking per completed mock, re-grading only if re-attempted)?
5. **HSK Speaking 3–6 handoff:** Confirmed out of Test Me for now — should Talk To Me add an `"HSK Speaking 3–6 Mock"` mode using the §8.4 timings from `docs/hsk-exam-format.md`?

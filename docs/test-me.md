# Test Me (`测试 · cèshì`) — Section Spec

## 1. Purpose

**Test Me** is the app's diagnostic assessment section (bottom-right orange tile on Home). While **Writing**, **Vocabulary**, **Listening**, and **Talk To Me** focus on learning and practising individual skills, **Test Me** checks what the learner actually retains across skills at their chosen HSK level, surfaces specific gaps, teaches directly from mistakes, and routes missed items back into spaced-repetition review.

Two modes serve two distinct learner moments:

1. **Quick Quiz** — Short, configurable, low-stakes diagnostic sessions (5, 10, or 20 questions; selectable skill mix) with **instant teaching feedback** after every question.
2. **HSK Mock** — Realistic, timed exam simulations modelled on the official HSK structure at the learner's level, with **deferred feedback** (no hints or grading until submission) followed by a full results breakdown and item-by-item review.

---

## 2. Learning Method & Pedagogical Design

Test Me is built on five evidence-based assessment principles:

- **Testing effect (active retrieval):** Pulling meaning, characters, tones, grammar, and spoken cues from memory strengthens long-term retention far more than passive re-reading.
- **Interleaved multi-skill assessment:** Mixing five question types within a single session prevents learners from relying on a single cue (e.g., recognising pinyin without knowing the hanzi, or knowing isolated translations without knowing how a word behaves in a sentence):
  1. **Hanzi → Meaning** (reading recognition)
  2. **Meaning → Hanzi** (orthographic discrimination among visually or semantically similar words)
  3. **Pick Pinyin & Tones** (phonological & tonal accuracy, including sandhi rules)
  4. **Fill the Gap in a Sentence** (contextual grammar and collocation)
  5. **Listen & Choose** (spoken comprehension without visual text crutches)
- **Diagnostic distractors — never trick questions:** Every distractor must be plausible for a learner at that HSK level yet **unambiguously wrong**. Distractors target real L2 Mandarin error classes:
  - Shared character / component confusion (`决定` vs. `解决`; `安静` vs. `干净`)
  - Homophone / near-homophone confusion (`安静` vs. `环境`)
  - Tone-pair and sandhi confusion (`xuǎnzé` vs. `xuánzé`, `xuǎnzè`)
  - Grammar/register confusion (`或者` in statements vs. `还是` in questions)
  - Keyword-spotting traps in listening (hearing `地铁` when the speaker explicitly rejects the subway in favour of `骑自行车`)
- **Wrong answers must teach:** Feedback never stops at "Incorrect." Every wrong option maps to a **distractor-specific explanation** naming *why* the learner's choice does not fit and contrasting it with the correct answer (showing characters, tone-marked pinyin, and English glosses for every option once answered).
- **Honest "I'm not sure" escape hatch:** In Quick Quiz, learners can tap *"I'm not sure — show explanation"* (or *"I didn't catch it — show transcript"* on listening items) instead of guessing blindly. This prevents lucky guesses from hiding gaps and immediately turns uncertainty into a teaching moment (scored as missed and eligible for review).
- **Closed loop to Review:** Missed items do not vanish when a quiz ends. Learners can bookmark any item right from the feedback card (`+ Review`) or send individual/all missed items from the Results screen directly into their spaced-repetition review queue, or immediately launch a **Retest missed** mini-quiz.

---

## 3. Screens & Navigation Flow

All screens are designed at `390 × 844` using the Test Me orange identity (`#E07A4B` / `#C85525` primary, `#B85226` / `#C25A2C` text accents, gradient `#FFF2EA → #FFD9C6`, concentric target motif).

| Screen | File | Role | Outbound Links |
| :--- | :--- | :--- | :--- |
| **1. Entry** | `design/TestMe.dc.html` | Mode selector (**Quick Quiz** / **HSK Mock**), HSK level badge, question count (`5` / `10` / `20`), skill filter toggles (`Meaning`, `Pinyin & Tones`, `Sentences`, `Listening`), exam timer toggle (Mock), plus shortcuts to **Retest missed items** and **Last quiz** results. | Back → `Main.dc.html`<br>Start quiz / Start Mock / Retest missed → `TestMeQuiz.dc.html`<br>Last quiz summary → `TestMeResults.dc.html` |
| **2. Question (Core)** | `design/TestMeQuiz.dc.html` | Interactive question screen demonstrating three core types in sequence: Q1 Hanzi → Meaning (`决定`), Q2 Meaning → Hanzi (`安静`), Q3 Pinyin & Tones (`选择`). Tapping an option locks the answer, reveals pinyin/glosses on all choices, displays the tailored teaching card, and offers `+ Review`. | Back → `TestMe.dc.html`<br>Next (Q1→Q2→Q3) advances in-screen<br>After Q3 → `TestMeFeedback.dc.html` |
| **3. Gap-Fill & Feedback** | `design/TestMeFeedback.dc.html` | Q4 Fill-the-gap sentence (`周末我们去爬山，___ 在家看电影都可以。`). Opens in an **incorrect-answer feedback state** (`还是` selected vs. correct `或者`) to showcase inline blank filling, full sentence pinyin + English reveal, side-by-side contrast pills (`还是` vs. `或者`), and `+ Review`. Includes `Try fresh` to reset and test other options interactively. | Back → `TestMeQuiz.dc.html`<br>Next → `TestMeListen.dc.html` |
| **4. Listen & Choose** | `design/TestMeListen.dc.html` | Q10 Listening comprehension item (`今天地铁人太多了，我打算骑自行车去公司。`). Features play/pause button, waveform indicator, `0.75×` slow-speed toggle, play counter, and 4 English answer cards. Answering (or tapping *"I didn't catch it"*) reveals the full Chinese + pinyin transcript with the key phrase highlighted, plus Chinese subtitles on each choice and teaching feedback. | Back → `TestMeFeedback.dc.html`<br>See results → `TestMeResults.dc.html` |
| **5. Results & Review** | `design/TestMeResults.dc.html` | End-of-session summary: circular score ring (`80%`, `8 of 10`), duration, HSK pass-mark status (`≥ 60%`), per-skill accuracy bars (`Meaning`, `Listening`, `Pinyin & Tones`, `Sentences`), list of missed items with one-line teaching takeaways, per-item `+ Review` toggles, bulk `Send all missed items to Review` action, `Retest missed`, and `New quiz`. | Back / New quiz → `TestMe.dc.html`<br>Retest missed → `TestMeQuiz.dc.html` |

### Navigation Graph

```text
Main.dc.html
   └──► TestMe.dc.html (Quick Quiz / HSK Mock setup)
           ├──► TestMeQuiz.dc.html (Q1 Hanzi→Meaning, Q2 Meaning→Hanzi, Q3 Pinyin/Tone)
           │       └──► TestMeFeedback.dc.html (Q4 Gap-fill + Teaching Feedback state)
           │               └──► TestMeListen.dc.html (Q10 Listen & Choose)
           │                       └──► TestMeResults.dc.html (Score, Skills, Missed → Review)
           │                               ├──► TestMeQuiz.dc.html (Retest missed)
           │                               └──► TestMe.dc.html (New quiz)
           └──► TestMeResults.dc.html (Last quiz shortcut)
```

> **HSK Mock run-time behaviour:** In Mock mode, the question screens reuse the exact same layouts as `TestMeQuiz`, `TestMeFeedback`, and `TestMeListen`, except: (1) a live countdown pill appears in the header when timer is enabled, (2) tapping an option selects it without grading or showing explanations (learners can change their choice until advancing), (3) `I'm not sure` is replaced with `Skip for now`, (4) listening clips cap playback at 2 plays with `0.75×` slow disabled, and (5) submitting transitions to `TestMeResults` where every missed item expands with its full teaching explanation.

---

## 4. Data Requirements

### 4.1 Entry Screen (`TestMe.dc.html`)
- **User profile (`localStorage` / user store):**
  - `currentHskLevel`: `1 | 2 | 3 | 4 | 5 | 6`
  - `lastQuickQuizPrefs`: `{ count: 5 | 10 | 20, skills: SkillId[] }`
  - `lastMockPrefs`: `{ timed: boolean }`
- **Assessment history (local DB / backend):**
  - `missedQueueCount`: integer (number of unresolved missed items at current HSK level)
  - `lastQuizSummary`: `{ scorePct: number, correct: number, total: number, completedAt: ISOString } | null`
- **Mock blueprint config (static per HSK level):**
  - `parts`: `[{ name, itemCount, durationMinutes, playLimit, pinyinAllowed }]`
  - `passThresholdPct`: `60`

### 4.2 Question Bank Item (`TestMeQuiz`, `TestMeFeedback`, `TestMeListen`)
Each question comes from a curated HSK-tagged question bank (bundled JSON or CMS-synced catalog):

```json
{
  "id": "hsk3-gap-042",
  "hskLevel": 3,
  "skill": "sentences",
  "type": "fill_gap",
  "targetItemId": "vocab-huozhe",
  "prompt": {
    "hanzi": "周末我们去爬山，___ 在家看电影都可以。",
    "pinyin": "Zhōumò wǒmen qù páshān, huòzhě zài jiā kàn diànyǐng dōu kěyǐ.",
    "english": "We can go hiking or watch a movie at home this weekend — either is fine.",
    "questionText": null,
    "audioId": null
  },
  "correctIndex": 1,
  "options": [
    {
      "label": "还是",
      "pinyin": "háishi",
      "english": "or (in questions)",
      "feedbackTitle": "Use 或者 in statements",
      "feedbackBody": "还是 (háishi) is for questions. Because this sentence is a statement ('either is fine'), use 或者 (huòzhě)."
    }
  ],
  "contrastPair": [
    { "hanzi": "还是", "pinyin": "háishi", "rule": "\"or\" in questions", "tone": "wrong" },
    { "hanzi": "或者", "pinyin": "huòzhě", "rule": "\"or\" in statements", "tone": "right" }
  ],
  "skipExplanation": "Use 或者 (huòzhě) for 'or' in statements and 还是 (háishi) in questions."
}
```

- **For `listen_choose` items**, `prompt.audioId` points to the pre-generated audio asset (both `1.0×` and `0.75×` variants), `prompt.questionText` holds the English comprehension question, and `prompt.hanzi` / `prompt.pinyin` hold the transcript revealed only after answering.
- **Session state (client-side):** `sessionId`, `mode` (`quick` | `mock` | `retest`), `items[]`, `currentIndex`, `responses[]` (`{ itemId, selectedIndex, skipped, timeMs, savedToReview }`), `startedAt`, `remainingMs` (mock timer).

### 4.3 Results Screen (`TestMeResults.dc.html`)
Computed from the finished session and persisted to history:
- `correctCount`, `totalCount`, `scorePct`, `durationSec`, `passedBenchmark` (`scorePct >= 60`)
- `skillBreakdown[]`: `{ skillId, label, correct, total, pct }`
- `missedItems[]`: `{ targetItemId, hanzi, pinyin, skillLabel, userChoiceText, teachingNote, sentToReview: boolean }`
- **Review queue write-back:** Tapping `+ Review` or `Send all missed items to Review` enqueues `{ targetItemId, source: "test_me", skill, dueAt: now }` into the app's shared spaced-repetition queue (consuming Vocabulary flashcards, Writing recall, or Listening review depending on the item type — see Open Questions).

---

## 5. Adaptation to HSK Level

Test Me adapts automatically to the learner's selected HSK level (HSK 1–6):

| Dimension | HSK 1–2 | HSK 3–4 | HSK 5–6 |
| :--- | :--- | :--- | :--- |
| **Vocabulary & grammar pool** | Core everyday words (150–300 words), simple SVO sentences | Compound words, aspect/connectors (`或者/还是`, `把`, `被`), multi-clause sentences | Abstract vocabulary, near-synonyms (`反应` vs. `反映`), formal connectors, idioms (`成语`) |
| **Pinyin during prompt** | Optional "Show pinyin" helper on Gap-Fill & Reading (hidden on Pinyin/Tone and Hanzi→Meaning questions) | Hidden on all Reading & Gap-Fill prompts (matches official HSK 3+); revealed immediately in feedback | Strictly hidden during prompts; revealed in feedback for unfamiliar characters |
| **Distractor similarity** | Clear semantic / tone contrasts; basic single-character differences | Shared-morpheme pairs (`决定/解决`), visual look-alikes (`静/净`), tone-sandhi traps | Fine-grained synonym, register, and collocation distinctions |
| **Listening clips** | 1 short sentence (3–5 s), slower natural cadence | 1–2 sentences or 2-turn dialogue (4–8 s), natural speed + `0.75×` slow toggle | Multi-turn dialogue or short monologue (10–20 s), natural speed + `0.75×` slow toggle |
| **HSK Mini-Mock blueprint** | 15 Q (8 Listening, 7 Reading) · 10 min · 60% pass | 20 Q (10 Listening, 10 Reading & Gaps) · 15 min · 60% pass | 25 Q (10 Listening, 15 Reading & Cloze) · 20 min · 60% pass |
| **Question mix weighting** | Higher share of Hanzi↔Meaning & Pinyin/Tones (60%) | Balanced across all 4 skill buckets | Higher share of Sentence Gap-Fill & Listening (60%); Pinyin/Tones targets multi-reading polyphones (`多音字`) |

---

## 6. Audio Needs

Audio will be sourced from the product owner's **ElevenLabs** account. No audio has been generated by this design spec; the controls in `TestMeListen.dc.html` are UI-only.

### Required Audio Assets

1. **Listening comprehension prompts (`Listen & Choose` questions)**
   - **What is spoken:** Full Mandarin sentence or short 2-speaker dialogue for each listening item.
     - *Design sample (`TestMeListen.dc.html`):* `今天地铁人太多了，我打算骑自行车去公司。` (`Jīntiān dìtiě rén tài duō le, wǒ dǎsuàn qí zìxíngchē qù gōngsī.`)
   - **Voice type:** Native Standard Mandarin (`普通话`), clear studio quality. Maintain a small pool of **2–4 voices (female + male)** so learners practise real-world speaker variation and so HSK 3+ two-turn dialogues can use distinct female/male speakers.
   - **Speed variants:**
     - **Normal (`1.0×`):** Natural conversational pace calibrated gently by level (slightly clearer articulation at HSK 1–2; full native pace at HSK 4–6).
     - **Slow (`0.75×`):** Either a dedicated slow ElevenLabs render (preferred for preserving natural Mandarin tone contours) or client-side pitch-preserving time-stretch if storage budget is tight.
   - **Generation strategy:** **Pre-generated** and cached per question ID (bundled or CDN-hosted MP3/AAC). No real-time TTS calls are needed during a quiz because the question bank is curated.

2. **Post-answer word pronunciation (optional enhancement on Reading / Pinyin feedback)**
   - **What is spoken:** Target vocabulary word in isolation (e.g., `决定`, `安静`, `选择`, `或者`) when the learner taps a word in feedback or on the Results missed-items list.
   - **Voice type:** Single consistent native Mandarin female voice (can reuse the exact same word-level audio assets generated for the **Vocabulary** and **Writing** sections to avoid duplicate ElevenLabs usage).
   - **Speed variants:** `1.0×` normal only.
   - **Generation strategy:** **Pre-generated**, shared across sections by word/character ID.

3. **Playback rules by mode**
   - **Quick Quiz:** Unlimited replays; `0.75×` slow toggle always available.
   - **HSK Mock:** Maximum 2 plays per clip (matching official HSK rules); `0.75×` disabled until post-test review.

---

## 7. Edge Cases

| Edge Case | Handling |
| :--- | :--- |
| **First use (no quiz history)** | On `TestMe.dc.html`, hide the *"Last quiz"* summary bar and *"Retest missed items"* card (or show a compact neutral prompt: *"Complete your first quiz to unlock weak-spot retesting"*). |
| **Empty missed queue (0 missed items)** | On `TestMe.dc.html`, hide *"Retest missed items"* (or show a subtle green checkmark state *"No missed items waiting"*). On `TestMeResults.dc.html` with a **100% score**, replace the *Items Missed* section with a celebratory empty state (*"Perfect round — nothing missed!"*), omit the *Send to Review* and *Retest missed* buttons, and highlight *New quiz* + *Try an HSK Mock*. |
| **All skills deselected on Entry** | Prevent deselecting the final active skill chip (enforced in `TestMe.dc.html` logic: tapping the last remaining active skill is a no-op, with subtle helper text *"Keep at least 1 skill selected"*). |
| **Wrong answers & "I'm not sure"** | Wrong answers always display a distractor-specific explanation (never generic "Wrong!"). Tapping *"I'm not sure"* counts as missed for scoring/analytics, shows the correct answer + teaching explanation, and auto-highlights `+ Review`. |
| **No network / offline** | Text-based questions (`Meaning`, `Pinyin & Tones`, `Sentences`) work fully offline from the local HSK pack. If a `Listening` clip is not cached offline, show an inline notice on Entry (*"Listening needs internet or downloaded audio"*) and automatically skip or substitute text questions during an offline Quick Quiz rather than failing mid-quiz. In an offline Mock test, block starting until audio is cached and offer a one-tap *"Download HSK 3 Mock audio (4 MB)"* prompt. |
| **Audio fails to load mid-question** | Show a clear inline fallback inside the audio bar (*"Couldn't load audio · Retry"*) plus a *"Skip without penalty"* action so a network hiccup never hurts the learner's score. |
| **Very long words, idioms, or sentences** | `promptMain` uses responsive wrapping and steps down font size for 4+ character idioms (`成语`, e.g., `46px → 32px`) or multi-word English definitions (`28px → 22px`). Option cards use `min-height: 56px` with wrapping rather than fixed truncation so long English phrases never clip. Gap-fill sentences flow naturally with inline-block blank pills. |
| **Quitting mid-quiz** | Tapping Back during an active Quick Quiz or HSK Mock shows a confirmation sheet (*"Leave this quiz? Your progress won't be saved"*) so learners do not accidentally lose a 20-question mock. |
| **HSK Mock timer expires** | When the countdown hits `0:00`, auto-submit answered items, mark unanswered items as skipped, show a brief *"Time's up"* banner, and transition directly to `TestMeResults.dc.html` so the learner still gets full explanations for every item. |
| **Small item pool after filtering** | If the learner selects only 1 skill + `20` questions at HSK 1 where fewer than 20 unseen items exist, allow recycling older items (prioritising previously missed items) and note *"Includes review items"*. |

---

## 8. Open Questions for the Product Owner

1. **HSK 2.0 vs. HSK 3.0 wordlists:** The sample questions use standard HSK 2.0 Level 3 vocabulary (`决定`, `解决`, `安静`, `干净`, `环境`, `舒服`, `选择`, `或者`, `还是`, `而且`, `地铁`, `打算`, `骑`). Should the app target **HSK 2.0** (levels 1–6), **HSK 3.0** (levels 1–9), or offer a toggle in profile settings?
2. **Where does "Send to Review" route?** Does the app have a single unified spaced-repetition review queue across all sections, or should missed items route by skill (e.g., `Meaning` / `Pinyin` → **Vocabulary**, character confusions → **Writing**, audio items → **Listening**, and grammar gaps → **Test Me**'s own *Retest missed* queue)?
3. **HSK Mock scoring format:** Should HSK Mock results display a simple percentage (`80%`, pass ≥ `60%`) to stay consistent with Quick Quiz, or also display the official scaled HSK score (e.g., `160 / 200`, pass `120 / 200` for HSK 1–2 and `180 / 300` for HSK 3–6)?
4. **Slow audio (`0.75×`) production:** Should we pre-generate dedicated slow-speed MP3s via ElevenLabs (best tone clarity, 2× generation cost) or rely on pitch-preserving client playback rate `0.75×` on the normal MP3?
5. **Pinyin visibility at HSK 1–2:** Official HSK 1–2 exams include pinyin above all Chinese characters on reading questions, whereas HSK 3+ removes pinyin. Should our HSK 1–2 Quick Quiz follow the official exam (show pinyin on gap-fill sentences, hide it only on Hanzi→Meaning and Pinyin/Tone items) or keep pinyin hidden everywhere until feedback?
6. **Writing items inside Test Me:** Should Test Me stay purely multiple-choice / recognition + listening (fast, testable anywhere), or eventually include a stroke-recall question embedded from the Writing section?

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
  - Shared character / component confusion (`决定 juédìng` vs. `解决 jiějué`; `安静 ānjìng` vs. `干净 gānjìng`)
  - Homophone / near-homophone confusion (`安静 ānjìng` vs. `环境 huánjìng`)
  - Tone-pair and sandhi confusion (`选择 xuǎnzé` vs. `xuánzé`, `xuǎnzè`)
  - Grammar/register confusion (`或者 huòzhě` for alternatives in ordinary statements vs. `还是 háishi` in direct/embedded choice questions and `不管/无论 bùguǎn/wúlùn…还是 háishi…都 dōu`)
  - Keyword-spotting traps in listening (hearing `地铁 dìtiě` when the speaker explicitly rejects the subway in favour of `骑自行车 qí zìxíngchē`)
- **Wrong answers must teach:** Feedback never stops at "Incorrect." Every wrong option maps to a **distractor-specific explanation** naming *why* the learner's choice does not fit and contrasting it with the correct answer (showing characters, tone-marked pinyin, and English glosses for every option once answered).
- **Honest "I'm not sure" escape hatch:** In Quick Quiz, learners can tap *"I'm not sure — show explanation"* (or *"I didn't catch it — show transcript"* on listening items) instead of guessing blindly. This prevents lucky guesses from hiding gaps and immediately turns uncertainty into a teaching moment (scored as missed and eligible to save or retest).
- **Closed loop with clear destinations:** Missed items never vanish when a quiz ends, and every action states where the item goes:
  - **Word items** (`Meaning` and `Pinyin & Tones` questions) use **`Save to Vocabulary`**, adding the word to the `"Saved"` list on `Vocabulary.dc.html`. Saved words keep their own HSK badge (even if above the learner's active level) and start as new SRS items (`reps = 0`) under the shared rule in [`docs/srs.md`](srs.md).
  - **Sentence/grammar and listening items** (`Sentences` and `Listening` questions) use **`Add to Retest`**, adding the question to Test Me's own **"Retest missed"** list (starting as a new SRS item per [`docs/srs.md`](srs.md)).

---

## 3. Screens & Navigation Flow

All screens are designed at `390 × 844` using the Test Me orange identity (`#E07A4B` / `#B5481B` primary CTA fill for ≥ 5.3:1 WCAG AA contrast, `#A8451B` text accents, gradient `#FFF2EA → #FFD9C6`, concentric target motif).

| Screen | File | Role | Outbound Links |
| :--- | :--- | :--- | :--- |
| **1. Entry** | `design/TestMe.dc.html` | Mode selector (**Quick Quiz** / **HSK Mock**), HSK level switcher (**HSK 1–6 & 7–9** with cumulative 2025 word counts and level-adaptive Mock blueprint), question count (`5` / `10` / `20`), skill filter toggles (`Meaning`, `Pinyin & Tones`, `Sentences`, `Listening`), exam timer toggle (Mock), plus shortcuts to **Retest missed items** and **Last quiz** results. | Back → `Main.dc.html`<br>Start Quick Quiz → `TestMeQuiz.dc.html`<br>Retest missed items → `TestMeFeedback.dc.html`<br>Start HSK Mock (Part 1 Listening) → `TestMeListen.dc.html`<br>Last quiz summary → `TestMeResults.dc.html` |
| **2. Question (Core)** | `design/TestMeQuiz.dc.html` | Interactive question screen demonstrating three core word-level types in sequence: Q1 Hanzi → Meaning (`决定 juédìng`), Q2 Meaning → Hanzi (`安静 ānjìng`), Q3 Pinyin & Tones (`选择 xuǎnzé`). Tapping an option locks the answer, reveals pinyin/glosses on all choices, displays the tailored teaching card, and offers **`Save to Vocabulary`**. | Back → `TestMe.dc.html`<br>Next (Q1→Q2→Q3) advances in-screen<br>After Q3 → `TestMeFeedback.dc.html` |
| **3. Gap-Fill & Feedback** | `design/TestMeFeedback.dc.html` | Q4 Fill-the-gap sentence (`周末我们打算去爬山，___ 在家看电影。`). Opens in an **incorrect-answer feedback state** (`还是 háishi` selected vs. correct `或者 huòzhě`) to showcase locked choice states, inline blank filling, full sentence pinyin + English reveal, side-by-side contrast pills (`还是 háishi` vs. `或者 huòzhě`), and **`Add to Retest`**. Includes `Try fresh` to reset (clearing choice and saved state) and test other options or `"I'm not sure"` interactively. | Back → `TestMeQuiz.dc.html`<br>Next → `TestMeListen.dc.html` |
| **4. Listen & Choose** | `design/TestMeListen.dc.html` | Q10 Listening comprehension item (`今天地铁人太多了，我打算骑自行车去公司。`). Features play/pause button (starting at 0 plays; pausing and resuming mid-clip does not burn an extra play), waveform indicator, `0.75×` slow-speed toggle, play counter, and 4 English answer cards (`坐地铁`, `骑自行车`, `坐公交车`, `走路`). Answering (or tapping *"I didn't catch it"*) reveals the full Chinese + pinyin transcript with the key phrase highlighted, Chinese + pinyin subtitles on each choice, teaching feedback, and **`Add to Retest`**. | Back → `TestMeFeedback.dc.html`<br>See results → `TestMeResults.dc.html` |
| **5. Results & Review** | `design/TestMeResults.dc.html` | End-of-session summary: circular score ring (`80%`, `8 of 10`), duration, HSK pass-mark status (`≥ 60%`), per-skill accuracy bars (`Meaning`, `Listening`, `Pinyin & Tones`, `Sentences`), list of missed items with one-line teaching takeaways, destination-specific per-item toggles (**`Add to Retest`** for sentence/listening items; **`Save to Vocabulary`** for word items), idempotent bulk save/add action, `Retest missed`, and `New quiz`. | Back / New quiz → `TestMe.dc.html`<br>Retest missed → `TestMeFeedback.dc.html` |

### Navigation Graph

```text
Main.dc.html
   └──► TestMe.dc.html (Quick Quiz / HSK Mock setup)
           ├──► TestMeQuiz.dc.html (Quick Quiz: Q1 Hanzi→Meaning, Q2 Meaning→Hanzi, Q3 Pinyin/Tone)
           │       └──► TestMeFeedback.dc.html (Q4 Gap-fill + Teaching Feedback state)
           │               └──► TestMeListen.dc.html (Q10 Listen & Choose)
           │                       └──► TestMeResults.dc.html (Score, Skills, Missed → Vocabulary / Retest)
           │                               ├──► TestMeFeedback.dc.html (Retest missed)
           │                               └──► TestMe.dc.html (New quiz)
           ├──► TestMeFeedback.dc.html (Retest missed shortcut)
           ├──► TestMeListen.dc.html (HSK Mock Part 1 entry)
           └──► TestMeResults.dc.html (Last quiz shortcut)
```

> **HSK Mock run-time behaviour:** In the static prototype, `Start HSK Mock` opens `TestMeListen.dc.html` to represent Part 1 (Listening). In production, Mock mode reuses the exact same layouts as `TestMeListen`, `TestMeQuiz`, and `TestMeFeedback`, except: (1) a live countdown pill appears in the header when timer is enabled, (2) tapping an option selects it without grading or showing explanations (learners can change their choice until advancing), (3) `I'm not sure` is replaced with `Skip for now`, (4) listening clips cap playback at 2 plays for HSK 1–6 (1 play for HSK 7–9) with `0.75×` slow disabled, and (5) submitting transitions to `TestMeResults` where every missed item expands with its full teaching explanation and `Save to Vocabulary` / `Add to Retest` actions.

---

## 4. Data Requirements

### 4.1 Entry Screen (`TestMe.dc.html`)
- **User profile (`localStorage` / user store):**
  - `currentHskLevel`: `1 | 2 | 3 | 4 | 5 | 6 | "7-9"` (HSK 3.0, 2025 syllabus — `data/hsk/2025/`)
  - `lastQuickQuizPrefs`: `{ count: 5 | 10 | 20, skills: SkillId[] }`
  - `lastMockPrefs`: `{ timed: boolean }`
- **Assessment history (local DB / backend):**
  - `retestQueueCount`: integer (number of unresolved sentence/grammar and listening items in Test Me's **Retest missed** list at current HSK level)
  - `lastQuizSummary`: `{ scorePct: number, correct: number, total: number, completedAt: ISOString } | null`
- **Mock blueprint config (static per HSK level, 1–6 and 7–9):**
  - `parts`: `[{ name, itemCount, durationMinutes, playLimit, pinyinAllowed }]`
  - `passThresholdPct`: `60`

### 4.2 Question Bank Item (`TestMeQuiz`, `TestMeFeedback`, `TestMeListen`)
Each question comes from a curated HSK 3.0 (2025 syllabus) question bank validated against `data/hsk/2025/` (a level-N item uses only words from levels 1..N and includes at least one word from level N itself):

```json
{
  "id": "hsk3-gap-042",
  "hskLevel": 3,
  "skill": "sentences",
  "type": "fill_gap",
  "destination": "retest",
  "targetItemId": "gap-huozhe-haishi-01",
  "prompt": {
    "hanzi": "周末我们打算去爬山，___ 在家看电影。",
    "pinyin": "Zhōumò wǒmen dǎsuàn qù páshān, huòzhě zài jiā kàn diànyǐng.",
    "english": "This weekend we plan to go hiking or watch a movie at home.",
    "questionText": null,
    "audioId": null
  },
  "correctIndex": 1,
  "options": [
    {
      "label": "还是",
      "pinyin": "háishi",
      "english": "or (questions)",
      "feedbackTitle": "Ordinary statement",
      "feedbackBody": "或者 (huòzhě) offers alternatives in ordinary statements. Use 还是 (háishi) in choice questions — direct or embedded, like 我不知道去爬山还是看电影 (wǒ bù zhīdào qù páshān háishi kàn diànyǐng) — and in 不管 (bùguǎn) / 无论 (wúlùn)…还是 (háishi)…都 (dōu)."
    }
  ],
  "contrastPair": [
    { "hanzi": "还是", "pinyin": "háishi", "rule": "Choice questions (direct/embedded) & 不管/无论 (bùguǎn/wúlùn)…都 (dōu)", "tone": "wrong" },
    { "hanzi": "或者", "pinyin": "huòzhě", "rule": "Alternatives in ordinary statements", "tone": "right" }
  ],
  "skipExplanation": "或者 (huòzhě) offers alternatives in ordinary statements. Use 还是 (háishi) in direct or embedded choice questions (e.g. 我不知道去爬山还是看电影, wǒ bù zhīdào qù páshān háishi kàn diànyǐng) and in 不管 (bùguǎn) / 无论 (wúlùn)…还是 (háishi)…都 (dōu)."
}
```

- **For `listen_choose` items**, `prompt.audioId` points to the pre-generated audio asset (both `1.0×` and `0.75×` variants), `prompt.questionText` holds the English comprehension question, and `prompt.hanzi` / `prompt.pinyin` hold the transcript revealed only after answering.
- **Session state (client-side):** `sessionId`, `mode` (`quick` | `mock` | `retest`), `items[]`, `currentIndex`, `responses[]` (`{ itemId, selectedIndex, skipped, timeMs, destination, addedToDestination }`), `startedAt`, `remainingMs` (mock timer).

### 4.3 Results Screen (`TestMeResults.dc.html`)
Computed from the finished session and persisted to history:
- `correctCount`, `totalCount`, `scorePct`, `durationSec`, `passedBenchmark` (`scorePct >= 60`)
- `skillBreakdown[]`: `{ skillId, label, correct, total, pct }`
- `missedItems[]`: `{ targetItemId, hanzi, pinyin, skillLabel, destination: "vocabulary" | "retest", userChoiceText, teachingNote, added: boolean }`
- **Destination write-back & spaced repetition ([`docs/srs.md`](srs.md)):**
  - Tapping **`Save to Vocabulary`** on a `Meaning` or `Pinyin & Tones` word item writes `{ wordId, hskLevel, source: "test_me" }` to the `"Saved"` list in `Vocabulary.dc.html`. The word keeps its own HSK badge and starts as a new SRS item (`reps = 0`, `intervalDays = 0`, `ease = 2.5`) scheduled by [`docs/srs.md`](srs.md).
  - Tapping **`Add to Retest`** on a `Sentences` or `Listening` item writes `{ questionId, hskLevel, skill }` to Test Me's **"Retest missed"** list, starting as a new SRS item (`reps = 0`) scheduled by [`docs/srs.md`](srs.md).
  - The bulk button on `TestMeResults.dc.html` names the exact pending destinations (e.g., *"Save 1 to Vocabulary · Add 1 to Retest"*) and is idempotent once all missed items are added.

---

## 5. Adaptation to HSK Level (HSK 3.0, 2025 Syllabus)

Test Me adapts automatically to the learner's selected HSK level (**HSK 1, 2, 3, 4, 5, 6, and 7–9**) using the 2025 syllabus word lists in `data/hsk/2025/`. Cumulative vocabulary counts are: **HSK 1 = 300, HSK 2 = 500, HSK 3 = 1,000, HSK 4 = 2,000, HSK 5 = 3,600, HSK 6 = 5,400, HSK 7–9 = 11,000**.

| Dimension | HSK 1–2 (300 / 500 words) | HSK 3–4 (1,000 / 2,000 words) | HSK 5–6 (3,600 / 5,400 words) | HSK 7–9 (11,000 words) |
| :--- | :--- | :--- | :--- | :--- |
| **Vocabulary & grammar pool** | Core everyday words, simple SVO sentences | Compound words, connectors (`或者 huòzhě` / `还是 háishi`), `把 (bǎ)` / `被 (bèi)`, multi-clause sentences | Abstract vocabulary, near-synonyms (`反应 fǎnyìng` vs. `反映 fǎnyìng`), formal connectors, idioms (`成语 chéngyǔ`) | Literary/academic register, discourse cohesion, nuanced collocations, low-frequency idioms |
| **Pinyin during prompt** | Optional "Show pinyin" helper on Gap-Fill & Reading (hidden on Pinyin/Tone and Hanzi→Meaning questions) | Hidden on all Reading & Gap-Fill prompts; revealed immediately in feedback | Strictly hidden during prompts; revealed in feedback | Strictly hidden during prompts; revealed in feedback |
| **Distractor similarity** | Clear semantic / tone contrasts; basic single-character differences | Shared-morpheme pairs (`决定 juédìng` / `解决 jiějué`), visual look-alikes (`静 jìng` / `净 jìng`), tone-sandhi traps | Fine-grained synonym, register, and collocation distinctions | Subtle register, domain, and pragmatic-fit contrasts |
| **Listening clips** | 1 short sentence (3–5 s), slower natural cadence | 1–2 sentences or 2-turn dialogue (4–8 s), natural speed + `0.75×` slow toggle | Multi-turn dialogue or short monologue (10–20 s), natural speed + `0.75×` slow toggle | Extended monologue/interview excerpt (20–35 s), full native pace + `0.75×` slow toggle (Quick Quiz only) |
| **HSK Mini-Mock blueprint** | 15 Q (8 Listening · 2 plays, 7 Reading · pinyin helper on) · 10 min · 60% pass (9 / 15) | 20 Q (10 Listening · 2 plays, 10 Reading & Gaps · no pinyin) · 15 min · 60% pass (12 / 20) | 25 Q (10 Listening · 2 plays, 15 Reading & Cloze · no pinyin) · 20 min · 60% pass (15 / 25) | 30 Q (12 Listening · 1 play, 18 Reading & Cloze · no pinyin) · 25 min · 60% pass (18 / 30) |
| **Question mix weighting** | Higher share of Hanzi↔Meaning & Pinyin/Tones (60%) | Balanced across all 4 skill buckets | Higher share of Sentence Gap-Fill & Listening (60%); Pinyin/Tones targets polyphones (`多音字 duōyīnzì`) | Heavy Sentence Cloze & Listening (70%); high-level reading inference & register discrimination |

---

## 6. Audio Needs

Audio will be sourced from the product owner's **ElevenLabs** account. No audio has been generated by this design spec; the controls in `TestMeListen.dc.html` are UI-only.

### Required Audio Assets

1. **Listening comprehension prompts (`Listen & Choose` questions)**
   - **What is spoken:** Full Mandarin sentence or short 2-speaker dialogue for each listening item.
     - *Design sample (`TestMeListen.dc.html`):* `今天地铁人太多了，我打算骑自行车去公司。` (`Jīntiān dìtiě rén tài duō le, wǒ dǎsuàn qí zìxíngchē qù gōngsī.`)
   - **Voice type:** Native Standard Mandarin (`普通话 Pǔtōnghuà`), clear studio quality. Maintain a small pool of **2–4 voices (female + male)** so learners practise real-world speaker variation and so HSK 3+ two-turn dialogues can use distinct female/male speakers.
   - **Speed variants:**
     - **Normal (`1.0×`):** Natural conversational pace calibrated gently by level (slightly clearer articulation at HSK 1–2; full native pace at HSK 4–9).
     - **Slow (`0.75×`):** Either a dedicated slow ElevenLabs render (preferred for preserving natural Mandarin tone contours) or client-side pitch-preserving time-stretch if storage budget is tight.
   - **Generation strategy:** **Pre-generated** and cached per question ID (bundled or CDN-hosted MP3/AAC). No real-time TTS calls are needed during a quiz because the question bank is curated.

2. **Post-answer word pronunciation (optional enhancement on Reading / Pinyin feedback)**
   - **What is spoken:** Target vocabulary word in isolation (e.g., `决定 juédìng`, `安静 ānjìng`, `选择 xuǎnzé`, `或者 huòzhě`) when the learner taps a word in feedback or on the Results missed-items list.
   - **Voice type:** Single consistent native Mandarin female voice (can reuse the exact same word-level audio assets generated for the **Vocabulary** and **Writing** sections to avoid duplicate ElevenLabs usage).
   - **Speed variants:** `1.0×` normal only.
   - **Generation strategy:** **Pre-generated**, shared across sections by word/character ID.

3. **Playback rules by mode**
   - **Quick Quiz:** Unlimited replays; `0.75×` slow toggle always available. Pausing and resuming mid-clip does not increment the play counter.
   - **HSK Mock:** Maximum 2 plays per clip for HSK 1–6 and 1 play per clip for HSK 7–9 (pausing/resuming does not consume an extra play); `0.75×` disabled until post-test review.

---

## 7. Edge Cases

| Edge Case | Handling |
| :--- | :--- |
| **First use (no quiz history)** | On `TestMe.dc.html`, hide the *"Last quiz"* summary bar and *"Retest missed items"* card (or show a compact neutral prompt: *"Complete your first quiz to unlock weak-spot retesting"*). |
| **Empty missed queue (0 missed items)** | On `TestMe.dc.html`, hide *"Retest missed items"* (or show a subtle green checkmark state *"No missed items waiting"*). On `TestMeResults.dc.html` with a **100% score**, replace the *Items Missed* section with a celebratory empty state (*"Perfect round — nothing missed!"*), omit the *Save to Vocabulary / Add to Retest* and *Retest missed* buttons, and highlight *New quiz* + *Try an HSK Mock*. |
| **All skills deselected on Entry** | Prevent deselecting the final active skill chip (enforced in `TestMe.dc.html` logic: tapping the last remaining active skill is a no-op, with subtle helper text *"Keep at least 1 skill selected"*). |
| **Wrong answers & "I'm not sure"** | Wrong answers always display a distractor-specific explanation (never generic "Wrong!"). Tapping *"I'm not sure"* counts as missed for scoring/analytics, shows the correct answer + teaching explanation, and offers `Save to Vocabulary` (for word items) or `Add to Retest` (for sentence/listening items). |
| **No network / offline** | Text-based questions (`Meaning`, `Pinyin & Tones`, `Sentences`) work fully offline from the local HSK pack. If a `Listening` clip is not cached offline, show an inline notice on Entry (*"Listening needs internet or downloaded audio"*) and automatically skip or substitute text questions during an offline Quick Quiz rather than failing mid-quiz. In an offline Mock test, block starting until audio is cached and offer a one-tap *"Download HSK 3 Mock audio (4 MB)"* prompt. |
| **Audio fails to load mid-question** | Show a clear inline fallback inside the audio bar (*"Couldn't load audio · Retry"*) plus a *"Skip without penalty"* action so a network hiccup never hurts the learner's score. |
| **Very long words, idioms, or sentences** | `promptMain` uses responsive wrapping and steps down font size for 4+ character idioms (`成语 chéngyǔ`, e.g., `46px → 32px`) or multi-word English definitions (`28px → 22px`). Option cards use `min-height: 56px` with wrapping rather than fixed truncation so long English phrases never clip. Gap-fill sentences flow naturally with inline-block blank pills. |
| **Quitting mid-quiz** | Tapping Back during an active Quick Quiz or HSK Mock shows a confirmation sheet (*"Leave this quiz? Your progress won't be saved"*) so learners do not accidentally lose a 20-question mock. |
| **HSK Mock timer expires** | When the countdown hits `0:00`, auto-submit answered items, mark unanswered items as skipped, show a brief *"Time's up"* banner, and transition directly to `TestMeResults.dc.html` so the learner still gets full explanations for every item. |
| **Small item pool after filtering** | If the learner selects only 1 skill + `20` questions at HSK 1 where fewer than 20 unseen items exist, allow recycling older items (prioritising previously missed items) and note *"Includes previously seen items"*. |

---

## 8. Open Questions for the Product Owner

1. **HSK Mock scoring format:** Should HSK Mock results display a simple percentage (`80%`, pass ≥ `60%`) to stay consistent with Quick Quiz, or also display the official scaled HSK score (e.g., `160 / 200`, pass `120 / 200` for HSK 1–2 and `180 / 300` for HSK 3–6, and band score for HSK 7–9)?
2. **Slow audio (`0.75×`) production:** Should we pre-generate dedicated slow-speed MP3s via ElevenLabs (best tone clarity, 2× generation cost) or rely on pitch-preserving client playback rate `0.75×` on the normal MP3?
3. **Pinyin visibility at HSK 1–2:** Official HSK 1–2 exams include pinyin above all Chinese characters on reading questions, whereas HSK 3+ removes pinyin. Should our HSK 1–2 Quick Quiz follow the official exam (show pinyin on gap-fill sentences, hide it only on Hanzi→Meaning and Pinyin/Tone items) or keep pinyin hidden everywhere until feedback?
4. **Writing items inside Test Me:** Should Test Me stay purely multiple-choice / recognition + listening (fast, testable anywhere), or eventually include a stroke-recall question embedded from the Writing section?

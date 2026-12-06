# Listening (`听力 · tīnglì`) — Section Spec

## 1. Purpose

The **Listening** section (Home tile bottom left, green `#1F9E80`) builds HSK-aligned spoken Mandarin comprehension for the learner's current HSK level (HSK 3.0, 2025 syllabus). Every clip trains the exact text types, vocabulary ceiling, grammar structures, and listening question formats of the learner's target HSK exam, while keeping a supportive practice loop: listen first without reading, optionally peel back transcript hints layer by layer, switch on **Exam conditions** when ready to simulate test-day audio rules, answer exam-shaped and teaching comprehension questions, and review missed phrases with inline highlighting and per-line audio replay.

---

## 2. Learning Method & Rationale

The exercise flow follows a four-stage **audio-first listening comprehension loop**, paired with an optional **Exam conditions** mode:

1. **Pure listening first (transcript hidden by default):** Learners tend to read rather than listen when text is visible immediately. Keeping the transcript hidden forces auditory parsing of tones, word boundaries, and rhythm.
2. **Progressive scaffolding in Practice mode (`Hidden → Hanzi → Pīnyīn → EN`):** When a learner gets stuck, they reveal only the minimum help needed:
   - *Layer 1 — Hanzi (`汉字 · hànzì`):* Connects spoken syllables to known characters without collapsing into Romanized reading.
   - *Layer 2 — Pinyin (`pīnyīn`):* Clarifies unfamiliar characters or tone distinctions (always tone-marked, never tone numbers).
   - *Layer 3 — English (`EN`):* Unblocks meaning for unknown vocabulary or grammar frames.
3. **Practice micro-control vs. Exam conditions:**
   - **Practice mode (default):** Learners can slow playback to `0.75×` (`audio.SLOW_RATE`), tap **Line** to replay the current/previous turn, scrub between line segments on the waveform, and reveal transcript layers.
   - **Exam conditions (optional toggle on `ListeningPlayer`):** Applies the official HSK exam audio rule for the learner's level (`docs/hsk-exam-format.md` §12.3): each clip plays **twice** at HSK 1–3 (with a brief pause between plays) and **once** at HSK 4–6 and HSK 7–9. Pause, replay, `0.75×`, waveform scrubbing, and transcript reveal are locked until the plays finish, and spoken questions (`问：…`) are heard rather than shown as text. `ListeningQuiz` inherits this mode from `ListeningPlayer` (no second toggle); when Exam conditions are active, `ListeningQuiz` shows a plays-left indicator that resets to a fresh play allowance when advancing to each next question.
4. **Exam-shaped + teaching retrieval & error-anchored review:** Quizzes combine exam-shaped items (mirroring the level's real HSK Listening parts and following §12.3 rules such as Chinese-only options with no pinyin from HSK 3 up, without rendering internal exam-part chips) with teaching comprehension questions. Missed questions map back to the exact character range in the canonical transcript, store their `data/hsk/2025/grammar.json` IDs in data while showing plain Chinese patterns with tone-marked pinyin on screen, allow per-line replay, and schedule missed clips under the shared spaced-repetition rule (`docs/srs.md`).

---

## 3. Screens & Navigation Flow

```
Main.dc.html
  │
  ▼ (Listening tile)
Listening.dc.html  ──────────────────────────────┐
  │ (Pick any clip card)                         │ (Review missed clips card)
  ▼                                              │
ListeningPlayer.dc.html                          │
  │ (Answer questions)                           │
  ▼                                              │
ListeningQuiz.dc.html                            │
  │ (See results & transcript)                   │
  ▼                                              ▼
ListeningReview.dc.html ──► ListeningPlayer.dc.html ("Listen again")
                        ──► Listening.dc.html ("All clips")
```

| Screen | File | Role | Links Out |
|---|---|---|---|
| **Entry** | `design/Listening.dc.html` | Dropdown `LevelPicker` (levels `1..7`; HSK 1–3 selectable for an HSK 3 learner; tapping locked HSK 4–7 opens a non-dead-end unlock notice linking to `TestMe.dc.html` and `ProfilePreview.dc.html` for `HSK N+1`), level-accurate clip-type tabs (L1), clean clip cards showing `type · length · questions` (e.g. `Dialogue · 0:42 · 3 questions`) plus status (no exam-part chips or duplicate speaker rows), and `Review missed clips`. | Back → `Main.dc.html`; Clip card → `ListeningPlayer.dc.html`; Review missed clips → `ListeningReview.dc.html`; Unlock notice → `TestMe.dc.html` / `ProfilePreview.dc.html` |
| **Player** | `design/ListeningPlayer.dc.html` | Clean title header (no exam-part or line-count chips), one-line **Exam conditions** switch (`Plays twice · no pause or text` at HSK 1–3; `Plays once · no pause or text` at HSK 4+), dynamic line-segmented waveform (derived from `clip.lines.length`), `Play/Pause` (`Playing…` status), `0.75× / 1×` speed toggle, `Line` replay, and one progressive transcript disclosure control (`Show Hanzi` → `Add Pinyin` → `Add English` → `Hide transcript`, `aria-expanded`, plus an early `Hide` button once expanded on Hanzi/Pinyin so hiding never forces revealing English). | Back → `Listening.dc.html`; Primary CTA → `ListeningQuiz.dc.html` |
| **Questions** | `design/ListeningQuiz.dc.html` | Comprehension quiz mixing exam-shaped questions (spoken `问：…`, 3 Chinese-only printed options A–C with no pinyin at HSK 3; no exam-part chips) and teaching comprehension questions; inherits `Exam conditions` from `ListeningPlayer` (fixture constant `EXAM_MODE` in prototype; no duplicate `Exam` toggle); inline mini audio bar shows `0.75× / 1×` in Practice mode or a plays-left indicator (`2 plays left` at HSK 1–3, `1 play left` at HSK 4+) that resets per question on Next; instant feedback quotes the evidence line from `clip.lines` with matching tone-marked pinyin and the plain Chinese grammar pattern (no rendered `grammar.json` IDs). | Back → `ListeningPlayer.dc.html`; Final CTA (unlocked after answering final question) → `ListeningReview.dc.html` |
| **Review** | `design/ListeningReview.dc.html` | Score summary computed from `clip` + `attempt` (missed-phrase pill when >0 missed, or the `docs/srs.md` next-review line on `3/3`; no `No transcript used` pill), transcript showing Hanzi + tone-marked Pinyin by default with English tucked behind an **`English`** disclosure button (`aria-expanded` / `aria-controls`, collapsed by default), `All / Missed` filter (hidden when `0` missed), badges only on missed lines (`Missed · Q2`; no `Context` / `Caught` pills or exam-part headers), inline `<mark>` highlighting via `evidenceRange` (no duplicate `zh` slices stored), timed per-line audio replay (`Playing…`), plain-pattern explanation cards shown for every missed question (with or without `evidenceRange`), and `docs/srs.md` due interval. | Back → `Listening.dc.html`; Secondary CTA → `Listening.dc.html` (`All clips`); Primary CTA → `ListeningPlayer.dc.html` |

---

## 4. Data Requirements

### 4.1 Level Identity & Access Rules
- Level IDs are integers `1..6` and **`7` for HSK 7–9** (never string keys `'7-9'` or `'HSK 7–9'`). Labels and cumulative word counts come from `data/hsk/2025/levels.json` via the shared `levels` module (`docs/code-standards.md` §1):
  - `1`: HSK 1 (300), `2`: HSK 2 (500), `3`: HSK 3 (1,000), `4`: HSK 4 (2,000), `5`: HSK 5 (3,600), `6`: HSK 6 (5,400), `7`: HSK 7–9 (11,000).
- **Access rule (`docs/architecture.md`, `docs/account.md` §4):** A learner may practise levels `1 .. highest_unlocked_level`. For the sample learner (`hsk_level = 3`, `highest_unlocked_level = 3`), levels `1–3` are selectable in `LevelPicker` and levels `4–7` appear locked with an unlock hint derived from `highest_unlocked_level`. Tapping a locked level never dead-ends: it opens a calm notice linking to `TestMe.dc.html` (take the HSK N mock) and, for `highest_unlocked_level + 1`, `ProfilePreview.dc.html` (read-only preview).

### 4.2 Canonical Clip Document (Single Source of Truth)
Player, Questions, and Review all read one canonical `ClipDocument` (eliminating duplicate scripts, drifted fields, and pre-sliced highlight strings). Derived values — level label (`levels.byId(clip.level).label`), exam play count (`levels.exam(clip.level).listenPlays`: 2 for HSK 1–3, 1 for HSK 4–7–9), total duration (`lines[lines.length - 1].endSec`), and question count (`questions.length`) — are computed rather than stored on the clip:

```ts
interface ClipDocument {
  id: string;                     // e.g. "hsk3-dialogue-cafe"
  level: 1 | 2 | 3 | 4 | 5 | 6 | 7;
  type: 'phrases' | 'dialogue' | 'monologue' | 'interview' | 'lecture' | 'debate';
  examPart: string | null;        // e.g. "HSK 3 · Listening 2" (metadata only; never rendered as a chip on practice screens)
  topics: string[];               // 2025 Topic Syllabus labels
  grammarIds: string[];           // IDs from data/hsk/2025/grammar.json (data only; never rendered to learners)
  titleEn: string;
  titleZh: string;
  titlePinyin: string;
  speakerCount: number;
  speakerSummary: string;         // e.g. "2 speakers · Female & Male"
  audioUrlNormal: string;         // 1× asset
  audioUrlSlow?: string;          // optional dedicated 0.75× render (Section 7.5)
  lines: Array<{
    id: number;
    speaker: 'A' | 'B' | 'narrator';
    startSec: number;
    endSec: number;
    bars: number[];               // normalized waveform heights for this line
    zh: string;                   // Simplified Chinese
    py: string;                   // tone-marked pinyin (matching data/hsk/2025/)
    en: string;                   // natural English translation
  }>;
  questions: Array<{
    id: string;
    label: string;                // e.g. "Q1"
    examPart: string | null;      // e.g. "HSK 3 · Listening 2", or null for teaching items
    format: 'picture_choice' | 'picture_match' | 'spoken_mcq' | 'tf_not_mentioned' | 'short_answer' | 'teaching_mcq';
    promptZh?: string;            // spoken question "问：…" (audio-only in Exam conditions)
    promptEn?: string;            // teaching question text
    options: Array<{ text: string; pinyin?: string; imageUrl?: string }>;
    correct: number;
    evidenceLineIds: number[];
    evidenceRange: [number, number] | null; // [charStart, charEnd] into line.zh for <mark>
    evidenceQuotePy: string | null;         // slice-matched tone-marked pinyin when evidenceRange slices line.zh
    grammarIds: string[];         // data/hsk/2025/grammar.json IDs (data only; never rendered)
    grammarSummary: string;       // plain Chinese pattern + tone-marked pinyin (no G-IDs)
    explanation: string;          // concise English explanation
  }>;
}
```

### 4.3 Audio Playback & Timer Contract
All three playback screens (`ListeningPlayer`, `ListeningQuiz`, `ListeningReview`) share one audio behaviour (`useAudio()`, `docs/code-standards.md` §1):
- One active `HTMLAudioElement` at a time.
- Single slow speed constant: **`audio.SLOW_RATE = 0.75`** (`duration` and timestamps adjust by `Math.round(sec / 0.75)` and format with `format.duration(sec)` as `m:ss`).
- Active playback always displays `"Playing…"` (with play count `"Playing… 1 of 2"` in Exam conditions).
- All playback timers and audio elements stop and clean up on `componentWillUnmount` / effect cleanup.

### 4.4 Attempt State & Spaced Repetition (`docs/srs.md`)
- Session tracking records `answers[]`, `missedQuestionIds[]`, `maxTranscriptStageUsed` (`0..3`), `usedSlowSpeed`, and `usedExamConditions`.
- All scheduling math, next-review intervals, ease updates, and due-date formatting come from the single shared `srs` module (`docs/srs.md`, Next review); Listening only picks the rating:
  - **Again** (also added to `Review missed clips`): 1 or more missed questions.
  - **Hard**: all questions correct, but English transcript (`Layer 3`) was revealed before answering.
  - **Good**: all questions correct with at most Hanzi/Pinyin hints (`Layer 1–2`) or `0.75×` speed.
  - **Easy**: all questions correct at `1×` speed with transcript hidden (`Layer 0`) or in Exam conditions.

---

## 5. HSK Exam Alignment & Adaptation by Level (L1–L5)

Every clip is built for the learner's target **HSK 3.0 (2025 syllabus)** level and explicitly maps to the listening parts of that level's exam (`docs/hsk-exam-format.md` §1–7, §12.2, §12.3).

### 5.1 Exam Part Mapping, Clip Types (L1) & Question Formats (L5)

| Level (Cum. Words) | Exam Listening Parts (`hsk-exam-format.md`) | Exam Audio Rule & Options (§12.3) | Listening Clip Types (L1) | Listening Question Types (L5 + Workbook) |
|---|---|---|---|---|
| **HSK 1** (300) | **L1** phrase → 3 pics (5) · **L2** spoken Q → 3 printed replies w/ pinyin (5) · **L3** 2-line dialogue → 6 pics A–F (5) · **L4** statement + Q → 3 options w/ pinyin (5) | **×2** plays · **3 options** (A–C) or 6-pic bank · **Pinyin on** above all printed Chinese | Isolated words/phrases & 2–4 turn survival dialogues (greetings, times, prices, food, directions) | Picture choice (3 pics), 6-pic dialogue matching, hear Q → pick reply (with pinyin), workbook True/False against picture |
| **HSK 2** (500) | **L1** sentence → 3 pics (5) · **L2** short dialogue → 6 pics A–F (10) · **L3** dialogue + Q → 3 printed options w/ pinyin (10) | **×2** plays · **3 options** (A–C) or 6-pic bank · **Pinyin on** | 4-turn dialogues, short personal announcements, route directions, simple comparisons | Picture choice & 6-pic matching, dialogue + spoken Q → 3 printed options with pinyin, workbook True/False |
| **HSK 3** (1,000) | **L1** short dialogue → 6 pics A–F (10) · **L2** 2-turn & 4-turn dialogue + Q → 3 options (10) · **L3** short monologue + Q → 3 options (10) | **×2** plays · **3 options** (A–C) or 6-pic bank · **No pinyin** · Chinese-only options | **6–8-turn dialogues** & **short daily-life monologues** (errands, travel, office, weather, modern conveniences) | Exam-shaped `HSK 3 · Listening 1` (dialogue → picture), `Listening 2` (dialogue + spoken Q → 3 Chinese options, no pinyin), `Listening 3` (monologue + spoken Q → 3 Chinese options, no pinyin), alongside English teaching comprehension questions (detail, reason, next plan) |
| **HSK 4** (2,000) | **L1** short & 4–5 turn dialogues + Q (14) · **L2** short & longer monologues, 1–2+ Qs each (18) | **×1** play · **4 options** (A–D) · **No pinyin** · shared-stimulus multi-Q | Informal extended dialogues, service negotiations, personal stories, campus/community announcements, opinion monologues | Multi-question sets per audio testing detail, speaker intent, inference, and sequence (4 Chinese options, no pinyin) |
| **HSK 5** (3,600) | **L1** dialogues, 1 or 2+ Qs each (19) · **L2** monologues/talks/stories, multi-Q (16) | **×1** play · **4 options** (A–D) · **No pinyin** | Semi-formal dialogues, interviews, radio/news items, popular-science explanations, workplace discussions | Multi-question detail, attitude, and discourse-inference sets (4 Chinese options, no pinyin) |
| **HSK 6** (5,400) | **L1** short news → matching statement (8) · **L2** longer talks/reports, multi-Q (20) · **L3** two-speaker interviews, multi-Q (12) | **×1** play · **4 options** (A–D) · **No pinyin** | Extended interviews, feature news reports, lectures, cultural/historical narratives, opinion debates | Matching-statement items (L1), extended interview & lecture multi-Q sets testing nuance, stance, and idioms (`成语 · chéngyǔ`), hidden-transcript review |
| **HSK 7–9** (11,000) | **L1** long audio → True / False / Not Mentioned `√ × 〇` (10) · **L2** long audio → A–D or short typed answer (9+3) · **L3** long audio → A–D or short typed answer (15+3) | **×1** play · **A–D**, `√ × 〇`, & short typed answers · **No pinyin** | Academic lectures, formal business negotiations, policy/media commentary, literary/film dialogue clips, legal/medical consultations | True/False/Not Mentioned (`√ × 〇`), multi-Q structure/inference/main-thesis MCQs, and short typed Chinese answers, with Hanzi-only review encouraged |

> **Exam-fact verification note (`docs/hsk-exam-format.md` §8.2, §9):** Play counts (`×2` at HSK 1–3, `×1` at HSK 4–9) are **VERIFIED (measured)** from official HSK 3.0 sample audio. Exact internal pause lengths inside official exam recordings (~3–8 s between plays, ~14–16 s answer window) are approximate/measured and **UNVERIFIED** as a fixed rule, and official HSK 3.0 exam speech-rate figures are not published (Section 7.2 uses GF0025-2021 curriculum benchmarks).

### 5.2 Strict Vocabulary & Grammar Gating (L4)
- Every word in an HSK `N` script (and in exam-shaped Chinese prompts/options) must appear in `data/hsk/2025/hsk1.json` … `hskN.json`, with at least one target word from level `N` itself.
- Only proper place names (e.g. `上海`) or grammar-syllabus classifiers whose host noun is in levels `1..N` (e.g. `杯` `G1-013`, from `杯子` HSK 1) may appear outside the standalone word JSON, and must be documented explicitly.
- Every script aligns with level `N`'s official 2025 Topics and naturally models level `N` grammar points cited by their `data/hsk/2025/grammar.json` IDs (e.g. `G3-087`, `G3-090`, `G3-061`, `G3-067`).

---

## 6. Sample Clips (HSK 3 — 2025 Syllabus)

All three HSK 3 sample clips follow **L1** (two **6-turn dialogues** and one **short daily-life monologue**), **L2** (`≤ 300` characters each, ~175–180 chars/min), and **L4** (every single word and reading verified against `data/hsk/2025/hsk1.json`–`hsk3.json`, with zero HSK 4+ words or readings). Pinyin follows `data/hsk/2025/` tone-marked spellings (`búdàn`, `yíyàng`, `yìqǐ`, `búyòng`, `yíhuìr`, `yìdiǎnr`), with neutral tone on unstressed grammatical complements (`shuì bu hǎo`, `kànkan`, `xièxie`).

**Verified non-standalone tokens (HSK 1–3):**
- **Clip 1:** `咖啡店` (`咖啡` HSK 2 + `店` HSK 1), `杯` (HSK 1 borrowed classifier `G1-013`, from `杯子` HSK 1), `看看` (reduplication of `看` HSK 1). Zero HSK 4+ readings (`睡不好` replaces earlier `睡不着`, whose `zháo` reading is HSK 4).
- **Clip 2:** `雨伞` (`雨` HSK 1 + `伞` HSK 3), `会议室` (`会议` HSK 3 + `室` HSK 3), `刮风` (`刮` HSK 3 + `风` HSK 3), `下大雨` (`下雨` HSK 1 + `大` HSK 1), `高铁票` (`高铁` HSK 3 + `票` HSK 2), and proper city name `上海` (`上` HSK 1 + `海` HSK 3).
- **Clip 3:** `下大雨` (`下雨` HSK 1 + `大` HSK 1), `二十` (`二` HSK 1 + `十` HSK 1), and proper city name `上海`.

---

### Sample Clip 1 — 6-Turn Dialogue: *At the coffee shop* (`在咖啡店` · `zài kāfēidiàn`)
- **Clip ID:** `hsk3-dialogue-cafe` · **Level:** `3` (HSK 3) · **Type:** 6-turn dialogue · **Exam prep:** `HSK 3 · Listening 2`
- **Topic (2025 HSK 3):** Daily Life — Dining & Leisure · **Length:** 119 chars · **Est. duration (1×):** `0:42` (`0:56` at `0.75×`)
- **Speakers:** 2 (`A`: Female, `B`: Male)
- **Target HSK 3 Grammar (`grammar.json`):** `G3-087` (`不但……，而且……`), `G3-016` (`特别`), `G3-018` (`先`), `G3-031` / `G3-090` (`……的话，就……`), `G3-061` (`睡不好`), `G3-074` (`A跟B一样`), `G3-050` (`……以后`), `G3-011` (`别的`), `G3-082` (`先……，然后……`)
- **HSK 3 target words (17 incl. quiz):** `不但`, `安静`, `而且`, `环境`, `特别`, `干净`, `先`, `菜单`, `的话`, `一样`, `蛋糕`, `以后`, `别的`, `打算`, `然后`, `最后`, `决定`

| Line | Speaker | Simplified Chinese | Pinyin | English | Est. Timing (1×) |
|---|---|---|---|---|---|
| 1 | A (Female) | 这里不但很安静，而且环境特别干净，我们坐在这儿吧。 | Zhèlǐ búdàn hěn ānjìng, érqiě huánjìng tèbié gānjìng, wǒmen zuò zài zhèr ba. | Not only is it very quiet here, the atmosphere is really clean too—let's sit here. | 0:00 – 0:07 |
| 2 | B (Male) | 好啊。你先看看菜单，想喝咖啡还是喝茶？ | Hǎo a. Nǐ xiān kànkan càidān, xiǎng hē kāfēi háishi hē chá? | Sure. Take a look at the menu first—do you want coffee or tea? | 0:07 – 0:14 |
| 3 | A (Female) | 我点一杯绿茶吧。下午喝咖啡的话，我晚上就睡不好。 | Wǒ diǎn yī bēi lǜchá ba. Xiàwǔ hē kāfēi dehuà, wǒ wǎnshang jiù shuì bu hǎo. | I'll order a cup of green tea. If I drink coffee in the afternoon, I can't sleep well at night. | 0:14 – 0:21 |
| 4 | B (Male) | 我跟你一样，也喝绿茶。再来两块蛋糕，怎么样？ | Wǒ gēn nǐ yíyàng, yě hē lǜchá. Zài lái liǎng kuài dàngāo, zěnmeyàng? | Same as you, I'll have green tea too. Let's also get two pieces of cake—how does that sound? | 0:21 – 0:28 |
| 5 | A (Female) | 太好了！喝完茶以后，你今天下午还有别的打算吗？ | Tài hǎo le! Hē wán chá yǐhòu, nǐ jīntiān xiàwǔ hái yǒu biéde dǎsuàn ma? | Great! After we finish our tea, do you have any other plans this afternoon? | 0:28 – 0:35 |
| 6 | B (Male) | 我们先去旁边的书店看看新书，然后一起去吃晚饭吧。 | Wǒmen xiān qù pángbiān de shūdiàn kànkan xīn shū, ránhòu yìqǐ qù chī wǎnfàn ba. | Let's first go to the bookstore next door to look at new books, and then go get dinner together. | 0:35 – 0:42 |

**Comprehension questions (identical to `ListeningQuiz.dc.html` & `ListeningReview.dc.html`):**
1. **`HSK 3 · Listening 2` (Exam-shaped — spoken Q + 3 Chinese-only options, no pinyin):**
   - Spoken prompt: `问：他们最后决定喝什么？`
   - Options: A `咖啡` · **B `绿茶`** *(correct)* · C `牛奶`
   - Evidence: Lines 3–4 (`我点一杯绿茶吧。` / `我跟你一样，也喝绿茶。`, `G3-074`)
2. **`HSK 3 · Listening 2` (Exam-shaped — spoken Q + 3 Chinese-only options, no pinyin; shown as missed in `ListeningReview.dc.html`):**
   - Spoken prompt: `问：女的为什么不喝咖啡？`
   - Options: A `这里没有咖啡` · **B `下午喝了晚上睡不好`** *(correct)* · C `咖啡太贵了`
   - Evidence: Line 3 `[8, 23]` (`下午喝咖啡的话，我晚上就睡不好` · `Xiàwǔ hē kāfēi dehuà, wǒ wǎnshang jiù shuì bu hǎo`, `G3-090` & `G3-061`)
3. **Teaching comprehension question (Next plan — English):**
   - Prompt: *What do they plan to do after finishing their tea?*
   - Options: A Go back to the office · **B Visit the bookstore next door, then have dinner together** *(correct)* · C Take the subway home · D Go for a walk in the park
   - Evidence: Line 6 (`我们先去旁边的书店看看新书，然后一起去吃晚饭吧。`, `G3-082`)

---

### Sample Clip 2 — 6-Turn Dialogue: *At the office* (`在办公室` · `zài bàngōngshì`)
- **Clip ID:** `hsk3-dialogue-office` · **Level:** `3` (HSK 3) · **Type:** 6-turn dialogue · **Exam prep:** `HSK 3 · Listening 2`
- **Topic (2025 HSK 3):** Daily Life (Everyday errands — lost items), Workplace (Office routines), Contemporary Society (High-speed rail & mobile phones)
- **Length:** 133 chars · **Est. duration (1×):** `0:44` (`0:59` at `0.75×`) · **Speakers:** 2 (`A`: Female, `B`: Male)
- **Target HSK 3 Grammar (`grammar.json`):** `G3-017` (`到处`), `G3-061` (`找不到`), `G3-067` (`把……放在……`), `G3-088` (`虽然……，可是……`), `G3-073` (`比……更……`)
- **HSK 3 target words (17 incl. title & quiz):** `办公室`, `刚才`, `伞`, `到处`, `会议`, `室`, `开会`, `带`, `把`, `放`, `忘记`, `刮`, `风`, `高铁`, `可是`, `更`, `方便`

| Line | Speaker | Simplified Chinese | Pinyin | English | Est. Timing (1×) |
|---|---|---|---|---|---|
| 1 | A (Female) | 你刚才看见我的雨伞了吗？我到处找都找不到。 | Nǐ gāngcái kànjiàn wǒ de yǔsǎn le ma? Wǒ dàochù zhǎo dōu zhǎo bu dào. | Did you see my umbrella just now? I've looked everywhere and can't find it. | 0:00 – 0:07 |
| 2 | B (Male) | 是不是忘在会议室里了？上午开会的时候，你带着伞进去的。 | Shì bu shì wàng zài huìyìshì lǐ le? Shàngwǔ kāihuì de shíhou, nǐ dài zhe sǎn jìnqù de. | Could you have left it in the meeting room? You carried it in during the morning meeting. | 0:07 – 0:15 |
| 3 | A (Female) | 对！我把伞放在桌子旁边了，开完会就忘记拿了。 | Duì! Wǒ bǎ sǎn fàng zài zhuōzi pángbiān le, kāi wán huì jiù wàngjì ná le. | Right! I put the umbrella next to the table and forgot to grab it after the meeting. | 0:15 – 0:22 |
| 4 | B (Male) | 外面已经开始刮风了，下午可能会下大雨，你快去拿吧。 | Wàimiàn yǐjīng kāishǐ guā fēng le, xiàwǔ kěnéng huì xià dàyǔ, nǐ kuài qù ná ba. | It's already starting to get windy outside and it might rain heavily this afternoon—go grab it quickly. | 0:22 – 0:29 |
| 5 | A (Female) | 谢谢你告诉我！明天去上海的高铁票你买好了吗？ | Xièxie nǐ gàosu wǒ! Míngtiān qù Shànghǎi de gāotiě piào nǐ mǎi hǎo le ma? | Thanks for telling me! Have you bought the high-speed rail tickets to Shanghai for tomorrow? | 0:29 – 0:36 |
| 6 | B (Male) | 早就买好了，手机上就能看。坐高铁虽然比坐飞机慢一点儿，可是更方便。 | Zǎo jiù mǎi hǎo le, shǒujī shàng jiù néng kàn. Zuò gāotiě suīrán bǐ zuò fēijī màn yìdiǎnr, kěshì gèng fāngbiàn. | Bought them ages ago—you can view them right on your phone. High-speed rail is a bit slower than flying, yet it's more convenient. | 0:36 – 0:44 |

**Comprehension questions (`HSK 3 · Listening 2` exam-shaped, 3 Chinese-only options, no pinyin):**
1. `问：女的在找什么？` → A `手机` · **B `雨伞`** *(correct)* · C `高铁票` (Line 1, `G3-061`)
2. `问：她把东西忘在哪里了？` → **A `会议室里`** *(correct)* · B `桌子上面` · C `车站旁边` (Lines 2–3, `G3-067`)
3. `问：男的觉得坐高铁怎么样？` → A `比坐飞机快` · **B `更方便`** *(correct)* · C `票很难买` (Line 6, `G3-088` & `G3-073`)

---

### Sample Clip 3 — Short Daily-Life Monologue / PA: *The train to Shanghai* (`去上海的火车` · `qù Shànghǎi de huǒchē`)
- **Clip ID:** `hsk3-monologue-train` · **Level:** `3` (HSK 3) · **Type:** Short monologue (station announcement) · **Exam prep:** `HSK 3 · Listening 3`
- **Topic (2025 HSK 3):** Daily Life — Transport & Travel / Nature — Weather
- **Length:** 115 chars · **Est. duration (1×):** `0:38` (`0:51` at `0.75×`) · **Speakers:** 1 (`Male PA announcer`)
- **Target HSK 3 Grammar (`grammar.json`):** `G3-012` (`班`), `G3-004` (`应该`), `G3-018` (`才` "not until", `先`, `一会儿`), `G3-023` (`不用`), `G3-089` (`如果……，就……`), `G3-011` (`其他`)
- **HSK 3 target words (13 incl. quiz):** `注意`, `应该`, `才`, `带`, `行李`, `先`, `不用`, `着急`, `如果`, `渴`, `饮料`, `其他`, `的话`

| Line | Speaker | Simplified Chinese | Pinyin | English | Est. Timing (1×) |
|---|---|---|---|---|---|
| 1 | Male PA | 大家好，请注意：今天因为下大雨，去上海的火车要晚二十分钟开。 | Dàjiā hǎo, qǐng zhùyì: jīntiān yīnwèi xià dàyǔ, qù Shànghǎi de huǒchē yào wǎn èrshí fēnzhōng kāi. | Hello everyone, please pay attention: because of heavy rain today, the train to Shanghai will depart twenty minutes late. | 0:00 – 0:09 |
| 2 | Male PA | 这班火车应该十点十分开，现在十点半才开。 | Zhè bān huǒchē yīnggāi shí diǎn shí fēn kāi, xiànzài shí diǎn bàn cái kāi. | This train was scheduled to depart at 10:10, and will now leave at 10:30. | 0:09 – 0:16 |
| 3 | Male PA | 请大家带好自己的行李，先在三号门旁边休息一会儿，不用着急。 | Qǐng dàjiā dài hǎo zìjǐ de xíngli, xiān zài sān hào mén pángbiān xiūxi yíhuìr, búyòng zháojí. | Please keep your luggage with you, rest for a moment next to Gate 3 first, and don't worry. | 0:16 – 0:24 |
| 4 | Male PA | 如果大家渴了，三号门旁边就有商店，可以买水和饮料。 | Rúguǒ dàjiā kě le, sān hào mén pángbiān jiù yǒu shāngdiàn, kěyǐ mǎi shuǐ hé yǐnliào. | If anyone is thirsty, there is a shop right next to Gate 3 where you can buy water and drinks. | 0:24 – 0:31 |
| 5 | Male PA | 如果还有其他问题，可以去三号门前面问我们。谢谢大家！ | Rúguǒ hái yǒu qítā wèntí, kěyǐ qù sān hào mén qiánmiàn wèn wǒmen. Xièxie dàjiā! | If you have any other questions, you can come to the front of Gate 3 and ask us. Thank you everyone! | 0:31 – 0:38 |

**Comprehension questions (`HSK 3 · Listening 3` exam-shaped, 3 Chinese-only options, no pinyin):**
1. `问：去上海的火车为什么晚开？` → **A `今天下大雨`** *(correct)* · B `行李太多了` · C `车票卖完了` (Line 1)
2. `问：火车现在几点开？` → A `十点十分` · B `十点二十分` · **C `十点半`** *(correct)* (Line 2, `G3-004` & `G3-018`)
3. `问：有问题的话，大家应该去哪儿问？` → A `商店里面` · **B `三号门前面`** *(correct)* · C `车站外面` (Line 5, `G3-089` & `G3-011`)

### Other Level Catalog Titles (Verified Against `data/hsk/2025/`)
- **HSK 1 (selectable in prototype):** *At the restaurant* (`在饭店 · zài fàndiàn`, 2-turn dialogue, `HSK 1 · Listening 3`), *Weather today* (`今天的天气 · jīntiān de tiānqì`, short phrases, `HSK 1 · Listening 1`), *Buying fruit* (`买水果 · mǎi shuǐguǒ`, 1-speaker spoken questions, `HSK 1 · Listening 2`).
- **HSK 2 (selectable in prototype):** *Taking the subway* (`坐地铁 · zuò dìtiě`, 4-turn dialogue, `HSK 2 · Listening 3`), *Asking for directions* (`问路 · wèn lù`, route dialogue, `HSK 2 · Listening 2`), *A trip by plane* (`坐飞机去旅游 · zuò fēijī qù lǚyóu`, teaching announcement — no exam part at HSK 2).
- **HSK 4–7–9 (locked until unlocked by mock exam; planned library titles):**
  - **HSK 4:** *Job interview* (`工作面试 · gōngzuò miànshì`), *Online shopping* (`网上购物 · wǎngshang gòuwù`), *Office notice* (`公司通知 · gōngsī tōngzhī`).
  - **HSK 5:** *Discussing a project* (`讨论项目 · tǎolùn xiàngmù`), *Workplace expressions* (`职场表达 · zhíchǎng biǎodá`), *City traffic report* (`城市交通报告 · chéngshì jiāotōng bàogào`).
  - **HSK 6:** *AI and education* (`人工智能与教育 · réngōng zhìnéng yǔ jiàoyù`), *Environmental policy* (`环保政策 · huánbǎo zhèngcè`), *Cultural interview* (`文化采访 · wénhuà cǎifǎng`).
  - **HSK 7–9:** *Tech ethics debate* (`科技伦理辩论 · kējì lúnlǐ biànlùn`), *Academic discourse* (`学术话语 · xuéshù huàyǔ`), *Economic outlook* (`经济展望 · jīngjì zhǎnwàng`).

---

## 7. Audio Needs (ElevenLabs Specification)

> No audio is generated by this design task. This section specifies every asset and setting the product owner / engineering pipeline will produce via ElevenLabs.

### 7.1 Generation Strategy: Pre-generated (not on demand)
- **Pre-generate and cache** all clips in the HSK 1–6 and 7–9 library (MP3/AAC 128 kbps or Opus 64 kbps for mobile size) on a CDN / starter offline bundle.
- **Why pre-generated:** zero playback latency on Play or **Line** replay; exact verified line timestamps (`startSec`/`endSec`) and waveform peaks computed once at build time; predictable one-time ElevenLabs character cost; full offline playback of cached clips.

### 7.2 Speech Rate & Length Calibration per Level (L2)
Calibrated to GF0025-2021 listening benchmarks (`docs/hsk-curriculum.md` L2) using ElevenLabs `eleven_multilingual_v2` (or `eleven_v3` dialogue API):

| Level | Target Speech Rate | Script Length Cap | ElevenLabs `speed` | Inter-turn Pause | Exam Play Rule (§12.3) |
|---|---|---|---|---|---|
| **HSK 1** | ~100–120 chars/min | ≤ 80 chars | `0.78–0.82` | 900 ms | ×2 (~3–6 s gap) |
| **HSK 2** | ~140 chars/min | ≤ 150 chars | `0.85–0.88` | 750 ms | ×2 (~6 s gap) |
| **HSK 3** | ~170–180 chars/min | ≤ 300 chars | `0.92–0.95` | 600 ms | ×2 (~6 s gap) |
| **HSK 4** | 180–200 chars/min | ≤ 400 chars | `1.00` | 450 ms | ×1 |
| **HSK 5** | 200–220 chars/min | ≤ 500 chars | `1.03–1.05` | 350 ms | ×1 |
| **HSK 6** | 220–240 chars/min | ≤ 600 chars | `1.06–1.10` | 300 ms | ×1 |
| **HSK 7–9** | 240+ chars/min (natural/fast) | 600–800 chars | `1.10–1.15` | 200–300 ms | ×1 |

### 7.3 Progressive Voice Realism per Level (L3)

| Band | Voice Profile & Realism | ElevenLabs Settings | Delivery Notes |
|---|---|---|---|
| **HSK 1–3** | Studio-clean standard Putonghua (`普通话`); clearly distinct male/female voices for dialogues | `stability: 0.70–0.80`, `similarity_boost: 0.75`, `style: 0.05–0.15` | Zero background noise, zero disfluencies, crisp tone contours; natural cadence at HSK 3 without robotic syllabic pausing |
| **HSK 4** | Natural everyday Putonghua with conversational hesitations, light pauses, and subtle environmental cue where fitting | `stability: 0.55–0.65`, `similarity_boost: 0.75`, `style: 0.20–0.30` | Natural fillers/pauses (`嗯`, brief thinking beats); optional very subtle station/café EQ in post-processing |
| **HSK 5–9** | Varied speaker ages and registers (interviewer, broadcast anchor, lecturer, panelist); mild regional Mandarin cadence and realistic speech dynamics | `stability: 0.45–0.55`, `similarity_boost: 0.75`, `style: 0.30–0.45` | Authentic discourse markers, occasional self-corrections, implied stance/irony, and mild northern/southern Mandarin cadence (intelligibility kept high) |

### 7.4 Voice Casting & Exact HSK 3 Scripts to Voice

| Voice Slot | Used In | Voice Profile |
|---|---|---|
| **Voice F1 (Female conversational)** | Clip 1 (Speaker A), Clip 2 (Speaker A) | Native Mandarin female, late 20s–30s, warm and clear |
| **Voice M1 (Male conversational)** | Clip 1 (Speaker B), Clip 2 (Speaker B) | Native Mandarin male, late 20s–30s, relaxed and distinct from F1 |
| **Voice M2 (Male announcer / narrator)** | Clip 3 (Station PA) + spoken `问：…` exam questions | Native Mandarin male, 30s–40s, calm, crisp broadcast diction |

Generate per-line segments (stitch with 600 ms inter-turn pause for Clips 1–2, 500 ms inter-sentence pause for Clip 3) plus individual spoken-question segments (`问：…`) for exam-shaped items:

- **Clip 1 (`hsk3-dialogue-cafe`, 6 turns, F1/M1, 600 ms pause):**
  1. `[F1]` `这里不但很安静，而且环境特别干净，我们坐在这儿吧。`
  2. `[M1]` `好啊。你先看看菜单，想喝咖啡还是喝茶？`
  3. `[F1]` `我点一杯绿茶吧。下午喝咖啡的话，我晚上就睡不好。`
  4. `[M1]` `我跟你一样，也喝绿茶。再来两块蛋糕，怎么样？`
  5. `[F1]` `太好了！喝完茶以后，你今天下午还有别的打算吗？`
  6. `[M1]` `我们先去旁边的书店看看新书，然后一起去吃晚饭吧。`
  - Spoken exam questions (`[M2]`): `问：他们最后决定喝什么？` · `问：女的为什么不喝咖啡？`
- **Clip 2 (`hsk3-dialogue-office`, 6 turns, F1/M1, 600 ms pause):**
  1. `[F1]` `你刚才看见我的雨伞了吗？我到处找都找不到。`
  2. `[M1]` `是不是忘在会议室里了？上午开会的时候，你带着伞进去的。`
  3. `[F1]` `对！我把伞放在桌子旁边了，开完会就忘记拿了。`
  4. `[M1]` `外面已经开始刮风了，下午可能会下大雨，你快去拿吧。`
  5. `[F1]` `谢谢你告诉我！明天去上海的高铁票你买好了吗？`
  6. `[M1]` `早就买好了，手机上就能看。坐高铁虽然比坐飞机慢一点儿，可是更方便。`
  - Spoken exam questions (`[M2]`): `问：女的在找什么？` · `问：她把东西忘在哪里了？` · `问：男的觉得坐高铁怎么样？`
- **Clip 3 (`hsk3-monologue-train`, 5 sentences, M2, 500 ms pause):**
  1. `[M2]` `大家好，请注意：今天因为下大雨，去上海的火车要晚二十分钟开。`
  2. `[M2]` `这班火车应该十点十分开，现在十点半才开。`
  3. `[M2]` `请大家带好自己的行李，先在三号门旁边休息一会儿，不用着急。`
  4. `[M2]` `如果大家渴了，三号门旁边就有商店，可以买水和饮料。`
  5. `[M2]` `如果还有其他问题，可以去三号门前面问我们。谢谢大家！`
  - Spoken exam questions (`[M2]`): `问：去上海的火车为什么晚开？` · `问：火车现在几点开？` · `问：有问题的话，大家应该去哪儿问？`

### 7.5 Speed Variants (`1×` and `0.75×`)
- **Normal (`1×`):** Generated at the level's Table 7.2 `speed` setting.
- **Slow (`0.75×` — `audio.SLOW_RATE`):** Available in Practice mode on `ListeningPlayer` and `ListeningQuiz` (locked off in Exam conditions). Recommend evaluating a dedicated slower ElevenLabs render (`0.75×` of the level's normal speed) vs. client pitch-preserving `HTMLAudioElement.playbackRate = 0.75` (`preservesPitch = true`). Because lines are stitched with known `startSec`/`endSec` boundaries, **Line** replay and Review per-line replay seek directly within the main file.

---

## 8. Edge Cases

| Case | Expected Behavior |
|---|---|
| **First use** | Show a brief one-time tip on `ListeningPlayer` explaining the hidden-transcript method and the optional **Exam conditions** toggle. Dismissed permanently after the learner completes their first clip. |
| **Locked HSK levels** | Levels above `highest_unlocked_level` appear locked in `LevelPicker` with an unlock hint derived from `highest_unlocked_level`. Tapping a locked level opens a dismissible notice linking to `TestMe.dc.html` (take the HSK N mock) and, for `HSK N+1`, `ProfilePreview.dc.html` (read-only preview) — never a silent dead end (`docs/account.md` §4). |
| **Exam conditions transitions & interruption** | Advancing to the next question in `ListeningQuiz` stops any active playback or inter-play pause and resets the exam play counter so the new question gets its own fresh play allowance (`×2` at HSK 1–3, `×1` at HSK 4–7–9). If the user leaves the screen or switches off **Exam conditions** mid-play, stop and clean up the audio timer immediately and return cleanly to Practice mode without recording a partial attempt. |
| **Empty filter / all clips completed** | If a clip-type tab has no unplayed clips left at the selected level, display a completion card with **Replay completed clips** (and **Take the HSK N mock** when ready to unlock the next level). When `missedClipCount === 0`, the bottom card shows `"All caught up · No missed phrases in HSK N"`. |
| **Wrong answers in quiz** | Immediately lock the question, highlight the selected option in coral (`#C43E3E`) and the correct option in accessible green (`#157A62`), quote the evidence line from `clip.lines` with matching tone-marked pinyin and the plain Chinese grammar pattern (keeping `grammarIds` in data), and carry that missed line into `ListeningReview` with inline `<mark>` highlighting (when `evidenceRange` is set), a missed-question explanation card, and SRS rescheduling (`Again` rating via `docs/srs.md`). |
| **Zero missed questions (3/3)** | On `ListeningReview`, hide the missed-phrase badge and `All / Missed` filter, show `3/3 · Perfect listening!` with the true `docs/srs.md` schedule line (`Scheduled for review · due …`, never `"Added to missed-clip review"`); the secondary CTA stays **All clips**. Below half right (0/3, 1/3) the heading is the neutral `Listening review`. |
| **No network / offline** | Cached clips play normally with a `Downloaded` indicator. Uncached clips remain visible with an offline badge and open a clean offline sheet (*"Connect to download this clip"*) instead of hanging. |
| **Longer clips (HSK 4–7–9)** | Waveform segment counts derive directly from `clip.lines.length`; for clips with >6 lines, render a horizontally scrollable segment strip so every tap target stays ≥ 44 px. Transcript containers scroll independently (`overflow-y: auto`) while header, audio controls, and primary bottom CTA stay pinned. |
| **Audio interruptions** | Incoming calls, Bluetooth disconnect, or app backgrounding pause Practice playback (or pause and notify in Exam conditions) and preserve progress. |

---

## 9. Open Questions for the Product Owner

1. **How should `0.75×` slow audio be produced?** Pre-generate a dedicated slower ElevenLabs render for cleaner Mandarin tone prosody (2× one-time generation cost), or use a single `1×` file with client-side pitch-preserving `playbackRate = 0.75`?
2. **Pinyin tone-sandhi convention:** Transcripts currently follow `data/hsk/2025/` spellings (`búdàn`, `yíyàng`, `yìqǐ`, `búyòng`, `yíhuìr`, `yìdiǎnr`) with neutral tone on grammatical complements (`shuì bu hǎo`, `kànkan`) and lexical tones elsewhere (`yī bēi`). Confirm whether to keep this hybrid convention or apply full spoken tone sandhi (`yì bēi`) throughout.
3. **Regional Mandarin variety at HSK 5–9 (L3):** Confirm which specific ElevenLabs voice profiles / regional accents (e.g., Beijing erhua, southern Mandarin) should be included in the HSK 5–9 voice pool.
4. **Impact of transcript hints on SRS rating:** Section 4.4 maps a `3/3` score with English revealed (`Layer 3`) to `Hard` (`1 day` on a new clip, `docs/srs.md`) so the clip returns sooner for a no-transcript listen. Confirm whether `Hard` or `Good` (`2 days`) is preferred when hints were used.
5. **Exam-conditions gap duration:** Official HSK 1–3 recordings pause roughly 3–8 s between the two plays (`UNVERIFIED` as a fixed rule in `docs/hsk-exam-format.md` §9). Confirm whether 6 s (with a countdown indicator) is the preferred default gap in Exam conditions.

# Talk To Me (`对话 · duìhuà`) — Section Specification

## 1. Purpose & HSK Exam Alignment

**Talk To Me** is the centrepiece spoken-Mandarin practice section of the app (launched from the animated neural orb in the centre of `Main.dc.html`). Everything in the section is built around the **2025 Revised HSK 3.0 Syllabus** (`data/hsk/2025/`) and the learner's target HSK exam:

1. **Syllabus Scenarios (`Scenarios` mode):** Real-time voice role-play with an ElevenLabs conversational AI tutor (`小雅 Xiǎoyǎ`) grounded directly in each level's official 2025 Topic, Task ("Can-Do"), Vocabulary (`1..N`), and Grammar (`grammar.json`) syllabi (requirements **S1–S3** in `docs/hsk-curriculum.md`).
2. **HSK Speaking Practice (`HSK Speaking` mode):** Exam-shaped practice mirroring the separate **HSK Speaking 3–6** tests (`docs/hsk-exam-format.md` §8.4) and the speaking / oral-translation parts inside **HSK 7–9** (`docs/hsk-exam-format.md` §7). Because **HSK 1–2 have no speaking test**, the mode explains that clearly instead of showing an exam at levels 1–2.

### Honest v1 Rules (Privacy, Scoring & No Tone Grading)
- **No acoustic tone grading in v1:** Standard speech-to-text transcribes Mandarin to characters and cannot measure pitch contours reliably. Neither Scenarios nor HSK Speaking claims to grade tones; pronunciation friction is surfaced honestly as **Practise saying these** (words/phrases where speech recognition was unsure, where the learner paused/hesitated, or where they tapped English help), with **`0.75×`** slow audio for shadowing.
- **No score presented as official:** HSK Speaking practice uses the exact same feedback rules as Scenarios (**Can-Do check** `done / partly / not yet`, **Target Grammar** with `grammar.json` IDs, **Mistakes to fix**, **Practise saying these**, and **Save to Vocabulary**). It never displays a CTI score or official pass/fail verdict.
- **No microphone audio is stored (`docs/architecture.md`, Privacy):** Voice streams are transcribed live to build feedback; raw audio is never saved to disk or cloud storage. Transcripts are retained only to show feedback and deleted after 7 days (`config.transcriptRetentionDays = 7`).

### Exam Alignment Map (Per Level)

| Level | Official Exam Parts Prepared For (`docs/hsk-exam-format.md`) | Talk To Me Practice Modes That Train Them | Verification Notes |
|---|---|---|---|
| **HSK 1** | No separate HSK Speaking test. Reinforces **Listening L2/L4** (question → reply) & 15 syllabus survival Can-Do tasks. | **Scenarios** (6 starter survival scenarios; Guided English help; pinyin ON). HSK Speaking tab explains speaking tests start at HSK 3. | `VERIFIED` (§1, §8.4) |
| **HSK 2** | No separate HSK Speaking test. Reinforces **Listening L3** (4-turn dialogues) & 17 syllabus Can-Do tasks. | **Scenarios** (6 everyday scenarios; Guided English help; pinyin ON). HSK Speaking tab explains speaking tests start at HSK 3. | `VERIFIED` (§2, §8.4) |
| **HSK 3** | **HSK Speaking Level 3** (separate test: Part 1 Listen & repeat, Part 2 Describe a picture, Part 3 Answer 2 questions; ~15 min incl. 6 min prep; 100 pts, pass 60). Also reinforces **HSK 3 Listening L2–L3** and 22 syllabus Can-Do task groups. | **Scenarios** (8 syllabus scenarios covering all 6 macro topics) + **HSK Speaking 3** (all 3 parts with exam timings and Chinese-only prompts without pinyin). | `VERIFIED` (§3, §8.4) |
| **HSK 4** | **HSK Speaking Level 4** (separate test: Listen & retell 2 × 40 s, Describe a picture 3m prep / 2m speak, Answer 2 questions 3.5m prep / 2m speak; ~20 min incl. 10m prep). Also reinforces **HSK 4 Listening L1–L2**. | **Scenarios** (8 intermediate scenarios: leases, interviews, courier issues, tech, culture) + **HSK Speaking 4** blueprint. | Structure `VERIFIED`; pass mark 60/100 `UNVERIFIED` (§8.4) |
| **HSK 5** | **HSK Speaking Level 5** (separate test: Listen & retell 2 × 1.5m, Describe a picture 3m prep / 2m speak, Answer 2 questions 3.5m prep / 2.5m speak; ~23 min incl. 10m prep; 100 pts, pass 60). | **Scenarios** (8 semi-formal/workplace/society scenarios; default English help `None`, pinyin OFF) + **HSK Speaking 5** blueprint. | `VERIFIED` (§8.4) |
| **HSK 6** | **HSK Speaking Level 6** (same 3-part structure as Level 5 with harder material; ~23 min incl. 10m prep; 100 pts, pass 60). | **Scenarios** (8 formal/civic/policy/culture scenarios) + **HSK Speaking 6** blueprint. | `VERIFIED` (§8.4) |
| **HSK 7–9** (`level: 7`) | Built into the main HSK 7–9 paper: **Speaking 1** (practical doc + role task, ~3m), **Speaking 2** (listen & answer 30s / 30s / 2m), **Speaking 3** (opinion ~3m), plus **Translation 2** (oral sight translation, 2 × ~2m). | **Scenarios** (9 scenarios across Life/Social, Work, Academic domains, including consecutive interpreting) + **HSK 7–9 Speaking** practice. | `VERIFIED` (§7). Source languages for Translation 2 are `UNVERIFIED` (official sample uses English). |

*Note: Old HSKK Elementary/Intermediate/Advanced pairings with HSK 3/4/5–6 are `UNVERIFIED` secondary notes (`docs/hsk-exam-format.md` §8.4) and are not used by the app.*

---

## 2. Learning Method & Why It Works

1. **Syllabus-Bounded Comprehensible Output (S1–S2):** Constraining the AI tutor to `data/hsk/2025/` levels `1..N` (allowing at most 1–2 practical scenario words just above level, badged cleanly when saved) keeps spoken exchanges comprehensible while pushing active recall of level-`N` grammar structures.
2. **Implicit Recasting Over Harsh Interruption:** Interrupting a learner mid-sentence raises anxiety and breaks fluency. During live speech, the tutor echoes the corrected form naturally (e.g., `两碗米饭 liǎng wǎn mǐfàn` after `两个米饭 liǎng gè mǐfàn`) while the UI shows a quiet collapsible **Gentle tip** card citing the `grammar.json` ID (`G3-013`).
3. **Scaffolded L1 Fallback ("I'm stuck"):** Keeping Mandarin as the default while offering an on-demand `I'm stuck · English` drawer lowers speaking anxiety without turning the conversation into English.
4. **Exam-Format Speaking Practice Without Exam Anxiety:** Training real HSK Speaking 3 timings (10 s repeat, 15 s picture, 3 min prep + 1.5 min answer) with Chinese-only prompts (no pinyin from HSK 3 upward, per `docs/hsk-exam-format.md` §12.3) builds test-day stamina while replacing opaque numerical scores with actionable Can-Do and grammar coaching.
5. **Immediate Transfer to Shared SRS (`docs/srs.md`):** Surfacing 2–4 useful words after every conversation or speaking practice and saving them straight to **Vocabulary → Saved** as new items (`reps = 0, intervalDays = 0, ease = 2.5, lapses = 0`) closes the loop between speaking and long-term retention.

---

## 3. Screens & Navigation Flow

### Shared App Components & Modules (`docs/code-standards.md` §1)
In the production React PWA, Talk To Me does **not** keep local copies of shared utilities or UI primitives:
- `lib/levels`: canonical `LEVELS` list (`level: 1..7`, `label`, cumulative `words` from `levels.json`), `byId(id)` (throws on unknown id, no silent fallback), `recommendedHelp`, and `selectable(profile)` enforcing `level <= highest_unlocked_level` (sample learner: `level: 3`, `highestUnlockedLevel: 3`).
- `lib/audio` (`useAudio()`): single active `HTMLAudioElement`, unified `SLOW_RATE = 0.75`, `"Playing…"` button state driven by audio events, automatic cleanup on unmount.
- `lib/format`: `duration(sec)` (`m:ss`), `count(n)`, `plural(n, word)`, `rate(r)` (`0.75` → `"0.75×"`, `1` → `"1×"`).
- `lib/countdown` (`useCountdown(deadline)`) & `ui/SectionTimer`: stores a timestamp deadline (`ms` epoch) and derives remaining seconds with `remainingSeconds(deadline, now)` ticking every 1000 ms without tab-sleep drift, scales warning colours to item length (orange in the last 5 s and red in the last 3 s of 10–15 s items; orange in the last 30 s and red in the last 10 s of 3 min prep and 1.5 min answers), fires `onExpire` once, and clears timers on unmount and at 0.
- `ui/NeuralOrb { size, mode }`: single shared 3D canvas orb mounted consistently in `componentDidMount` / `useEffect` supporting `idle | agent | user | recording | thinking | muted | sleeping | offline` (replaces the duplicated canvas code flagged in `docs/code-quality-report.md` S10; the standalone `.dc.html` prototypes embed an identical parameterized `mountNeuralOrb(cv, size, getMode)` helper only because Design Canvas files have no module imports).
- `ui/LevelPicker`, `ui/SegmentedTabs`, `ui/AudioButton`, `ui/TranscriptLine`, `ui/WordRow`, `ui/Toast` (`useToast()`).

### Screen Inventory

| Screen | File | Purpose | Links Out |
|---|---|---|---|
| **Setup (Entry)** | `design/TalkToMe.dc.html` | Mode tabs (**Scenarios** vs **HSK Speaking**), `LevelPicker` (`HSK 1–3` selectable; `HSK 4–7–9` locked with `"Pass the HSK 3 mock to unlock"`), full **8 HSK 3 syllabus scenarios** (plus 6 HSK 1 and 6 HSK 2 sets when switching level), English help selector (`None`, `When stuck`, `Guided`), and **HSK Speaking 3** overview (or `"No speaking test at HSK 1–2"` notice when on HSK 1–2). | Back → `Main.dc.html`<br>Start conversation → `TalkToMeLive.dc.html`<br>HSK Speaking 3 → `TalkToMeSpeaking.dc.html` (or Part 2 / Part 3 directly)<br>*(System routes to `TalkToMeMicDenied.dc.html` if mic denied)* |
| **Live Conversation** | `design/TalkToMeLive.dc.html` | Real-time voice call for the chosen syllabus scenario (`点菜和外卖 · diǎncài hé wàimài` sample). Shows scenario Can-Do goal & target grammar IDs, live `NeuralOrb` + status pill (real state only, no preview toggle), toggleable tone-marked pinyin, replay buttons (`Replay` `1×` and `0.75×`, showing `"Playing…"` while active), collapsible `Gentle tip` citing `grammar.json` ID (`G3-013`), `I'm stuck · English` drawer, Mute & End. | Back → `TalkToMe.dc.html`<br>End → `TalkToMeFeedback.dc.html`<br>*(System routes to `TalkToMeOffline.dc.html` on network drop)* |
| **Conversation Feedback** | `design/TalkToMeFeedback.dc.html` | Post-call coaching: **Can-Do Goal** (`Done / Partly / Not yet`), **Target Grammar · HSK 3** (`G3-082`, `G3-029`, `G3-013` Used/Missed), **Mistakes to fix** (`1×` audio + grammar IDs), **Practise saying these** (`0.75×` slow audio, observable ASR/help tags, no tone grading), and **New words for Vocabulary** (`word/pinyin/meanings/level` → **Save to Vocabulary**, pre-selecting `辣`, `菜单`, `碗` to match `Vocabulary.dc.html`). | Back / New topic → `TalkToMe.dc.html`<br>Practise again → `TalkToMeLive.dc.html`<br>Done → `Main.dc.html` |
| **HSK Speaking 3 · Part 1** | `design/TalkToMeSpeaking.dc.html` | Exam-shaped **Listen & repeat** (`听后重复 · tīnghòu chóngfù`): 8 items, 10 s recording window each, hidden transcript during attempt, `Play prompt` (`"Playing…"`), live deadline-derived 10 s countdown (1000 ms tick; orange ≤ 5 s, red ≤ 3 s) + `NeuralOrb` (`recording`), privacy note (`No audio stored`). | Back → `TalkToMe.dc.html`<br>Stepper / Next → `TalkToMeSpeakingPicture.dc.html` (or Part 3) |
| **HSK Speaking 3 · Part 2** | `design/TalkToMeSpeakingPicture.dc.html` | Exam-shaped **Describe a picture** (`看图说话 · kàntú shuōhuà`): 5 items, 15 s speaking window each, Chinese-only HSK 1–3 prompt (`请看这张照片，说一说你看到了什么。`) with no pinyin, 5 distinct HSK 3 scene illustrations, live deadline-derived 15 s countdown (1000 ms tick; orange ≤ 5 s, red ≤ 3 s) + `NeuralOrb`, privacy note. | Back → `TalkToMeSpeaking.dc.html`<br>Stepper / Next → `TalkToMeSpeakingQuestions.dc.html` |
| **HSK Speaking 3 · Part 3** | `design/TalkToMeSpeakingQuestions.dc.html` | Exam-shaped **Answer 2 questions** (`回答问题 · huídá wèntí`): Chinese-only HSK 3 prompts with no pinyin, deadline-derived 3:00 prep timer per question (6 min prep total; 1000 ms tick; orange ≤ 30 s, red ≤ 10 s) with per-question optional non-graded prep notes scratchpad (`notesByIdx`), transitions into 1:30 answer recording (orange ≤ 30 s, red ≤ 10 s) with `NeuralOrb`, privacy note. | Back → `TalkToMeSpeakingPicture.dc.html`<br>Finish & view feedback → `TalkToMeSpeakingFeedback.dc.html` |
| **HSK Speaking 3 · Feedback** | `design/TalkToMeSpeakingFeedback.dc.html` | Post-practice coaching with explicit `"Practice feedback · Not an official score · No audio stored"` notice: **Can-Do check by part** (`Done / Partly / Not yet`), **Target Grammar · HSK 3** (`G3-067`, `G3-086`, `G3-087`), **Mistakes to fix** (`1×`), **Practise saying these** (`0.75×`, no tone grading), and **Save to Vocabulary**. | Back / Back to setup → `TalkToMe.dc.html`<br>Practise again → `TalkToMeSpeaking.dc.html`<br>Done → `Main.dc.html` |
| **Mic Permission Denied** *(system-triggered)* | `design/TalkToMeMicDenied.dc.html` | Blocking recovery screen when OS mic permission is denied/revoked (intentionally has no inbound user link). Sleeping `NeuralOrb`, iOS/Android Settings steps, privacy note (`No microphone audio is stored`), `Open Settings` CTA with auto-dismissing toast, and `Try again`. | Back / Back to setup → `TalkToMe.dc.html`<br>Try again → `TalkToMeLive.dc.html` |
| **Connection Lost** *(system-triggered)* | `design/TalkToMeOffline.dc.html` | Mid-session network interruption screen (intentionally has no inbound user link). Amber `NeuralOrb`, live `role="status"` auto-retry pill (no preview toggle), **Last saved turn** confirmation (`5 turns kept, 2 yours`), `Reconnect now`, and `End & view feedback so far` (shown when ≥ 2 learner turns exist). | Back / Cancel → `TalkToMe.dc.html`<br>Reconnect now → `TalkToMeLive.dc.html`<br>End & view feedback → `TalkToMeFeedback.dc.html` |

### Navigation Diagram

```text
Main.dc.html (Centre Neural Orb)
   │
   ▼
TalkToMe.dc.html (Setup: Scenarios | HSK Speaking) ──[system: mic denied]──▶ TalkToMeMicDenied.dc.html
   │                                                                                 │
   ├──[Scenarios: Start conversation]──▶ TalkToMeLive.dc.html ◀────[Try again]───────┘
   │                                       │            ▲
   │                                       │ [offline]  │ [Reconnect now]
   │                                       ▼            │
   │                                     TalkToMeOffline.dc.html
   │                                       │            │
   │                                       │ [End]      │ [End & view feedback (>=2 turns)]
   │                                       ▼            ▼
   │                                     TalkToMeFeedback.dc.html ──▶ Setup / Live / Main
   │
   └──[HSK Speaking 3: Start]──▶ TalkToMeSpeaking.dc.html (Part 1: 8 × 10 s)
                                   │
                                   ▼
                                 TalkToMeSpeakingPicture.dc.html (Part 2: 5 × 15 s)
                                   │
                                   ▼
                                 TalkToMeSpeakingQuestions.dc.html (Part 3: 2 × 3m prep + 1.5m)
                                   │
                                   ▼
                                 TalkToMeSpeakingFeedback.dc.html ──▶ Setup / Part 1 / Main
```

---

## 4. Data Requirements by Screen

### Canonical Level & Word Shapes
- **Level ID (`level`):** Always an integer `1..6`, and `7` for **HSK 7–9** (never a string `'7-9'` or `'7–9'` in state, APIs, or DB). Display labels and cumulative counts come from `LEVELS`:
  `1 → HSK 1 (300)`, `2 → HSK 2 (500)`, `3 → HSK 3 (1,000)`, `4 → HSK 4 (2,000)`, `5 → HSK 5 (3,600)`, `6 → HSK 6 (5,400)`, `7 → HSK 7–9 (11,000)`.
- **Word object (`Word`):** Uses the `data/hsk/2025/` schema: `{ word, pinyin, meanings, measureWords?, level, alsoInLevels? }`.
- **Grammar reference:** Uses exact stable IDs from `data/hsk/2025/grammar.json` (e.g., `G3-013`, `G3-067`, `G3-087`).

### 4.1 `TalkToMe.dc.html` (Setup)
- **User profile (`useProfile()`):** `hsk_level` (`1..7`, default `3`), `highest_unlocked_level` (`1..7`, sample `3`), `lastEnglishHelpMode` (`"none" | "stuck" | "guided"`), `showPinyinDefault` (`true` for levels 1–4, `false` for 5–7).
- **Level gating (`docs/architecture.md`):** Levels `<= highest_unlocked_level` are selectable; levels above it render locked (`"Pass the HSK N mock to unlock"`).
- **Scenario catalogue:** `{ id, level, topic, title, zh, pinyin, canDoGoal, targetGrammarIds[], agentContextPrompt, firstMessage }`.

### 4.2 `TalkToMeLive.dc.html` (Live Conversation)
- **Session config:** `sessionId`, `scenarioId`, `level` (`1..7`), `canDoGoal`, `targetGrammarIds[]`, `englishHelpMode`, `showPinyin`.
- **Real-time ElevenLabs state:** `connectionState` (`"connecting" | "connected" | "reconnecting" | "disconnected"`), `mode` (`"agent" | "user" | "thinking" | "muted"`), `elapsedSeconds`.
- **Transcript items (`turns[]`):** `{ turnId, speaker: "agent" | "user", zh, pinyin, englishTranslation?, audioClipRef?, inlineTip?: { category, grammarId, correctedZh, correctedPinyin, explanationEn }, asrLowConfidence: boolean }`.
- **Audio replay:** Client-side buffered playback at `1×` or `audio.SLOW_RATE` (`0.75×`), formatted via `format.rate(r)`, showing `"Playing…"` while active and releasing playback on unmount.

### 4.3 `TalkToMeFeedback.dc.html` & `TalkToMeSpeakingFeedback.dc.html`
- **Conversation / Speaking metadata:** `sessionId`, `mode` (`"scenario" | "hsk_speaking"`), `level` (`1..7`), `durationSeconds`, `turnCount` / `completedItems`.
- **Can-Do evaluation:**
  - Scenarios: `canDoEvaluation: { goal, status: "done" | "partly" | "not_yet", evidenceEn }`.
  - HSK Speaking: `partChecks[]: { partChip, status: "done" | "partly" | "not_yet", noteEn }`.
- **Target grammar checks:** `grammarChecks[]: { grammarId, pattern, used: boolean, noteEn }` (every `grammarId` exists in `data/hsk/2025/grammar.json` at `level`).
- **Corrections (`corrections[]`):** `{ id, grammarId, learnerZh, learnerPinyin, correctedZh, correctedPinyin, explanationEn, ttsAudioKey }` (replayed at `1×`).
- **Practise saying these (`practicePhrases[]`):** `{ id, word, pinyin, reasonTag: "asr_uncertain" | "used_help" | "hesitated", noteEn, ttsAudioKey }` (replayed at `0.75×`, strictly observable signals, zero tone-grading claims).
- **New words (`newWords[]`):** `{ word, pinyin, meanings[], level, alreadyInVocabulary, selectedByDefault }`.
  - Tapping **Save X words to Vocabulary** inserts selected words into `review_items` (`kind = 'word'`, `source = 'saved_from_talk'`) starting as new items per `docs/srs.md` (`reps = 0, intervalDays = 0, ease = 2.5, lapses = 0`), preserving each word's own HSK level badge even when above the learner's active level (e.g., `辣 là`, `level: 4`, saved from an HSK 3 session).

### 4.4 `TalkToMeSpeaking*.dc.html` (HSK Speaking Practice)
- **Session state:** `sessionId`, `level` (`3..7`), `activePart` (`1 | 2 | 3`), `itemIndex`, `phase` (`"ready" | "playing" | "prep" | "recording" | "done"`), `deadline` (timestamp ms from which remaining seconds are derived via `remainingSeconds(deadline, now)` on a 1000 ms tick; Part 3 also keeps `pausedPrepMs` while on the speaking panel so "Back to prep" resumes paused prep time or resets to full prep if expired), `notesByIdx` (Part 3 per-question scratchpad, ephemeral, not graded).
- **Item bank (HSK 3):**
  - Part 1: 8 spoken Mandarin sentences (`1..3` words only, each targeting an HSK 3 `grammarId`), played as audio only (no text during attempt), 10 s capture window.
  - Part 2: 5 distinct scene illustrations (`imageAsset`, `topic`, `targetGrammarIds[]`), Chinese-only HSK 1–3 prompt with no pinyin, 15 s capture window.
  - Part 3: 2 Chinese-only HSK 3 prompts with no pinyin, 180 s prep timer each (360 s total prep) and 90 s capture window each.
- **Privacy invariant:** Live ASR streams transcripts into the in-memory session object; raw microphone PCM/audio buffers are discarded immediately after transcription and never persisted.

---

## 5. Adaptation to HSK Level (S1 & S2)

### 5.1 Agent Adaptation Matrix (S2)

Speech rates track the GF0025-2021 listening/speaking benchmarks (`docs/hsk-curriculum.md` L2 & S2) mapped onto ElevenLabs Conversational AI speed settings. Every scenario constrains the tutor's vocabulary to `data/hsk/2025/` levels `1..N` (with at most 1–2 clearly contextualised practical scenario words at `N+1`).

| Level (`id`) | Cumulative Words | Vocabulary Ceiling | Turn Length | Speech Rate (Chars/min & ElevenLabs) | Register & Style | Default English Help | Default Pinyin (Live) | Correction Style | HSK Speaking Mode |
|---|---|---|---|---|---|---|---|---|---|
| **HSK 1** (`1`) | 300 | `1` (300 words) | 1 short sentence (4–8 chars) | ~100–120 chars/min (`0.8×`) | Warm, slow, studio-clear Putonghua; no slang or heavy `儿化` (`érhuà`) | **Guided** | ON | Fix only meaning-blocking errors; gentle recast | None (`HSK 1–2` message) |
| **HSK 2** (`2`) | 500 | `1..2` (500 words) | 1–2 short sentences (8–16 chars) | ~140 chars/min (`0.88×`) | Friendly, clear everyday polite speech | **Guided** | ON | Recast + max 1 gentle tip every 2–3 turns | None (`HSK 1–2` message) |
| **HSK 3** (`3`) | 1,000 | `1..3` (1,000 words) | 2 sentences + natural follow-up (15–30 chars) | ~170–180 chars/min (`0.95×`) | Natural polite everyday Mandarin; counter & colleague phrasing | **When stuck** | ON | Recast + inline tips citing `G3-*` IDs | **HSK Speaking 3** (3 parts, ~15m) |
| **HSK 4** (`4`) | 2,000 | `1..4` (2,000 words) | 2–3 connected sentences (25–45 chars) | ~180–200 chars/min (`1×`) | Conversational semi-formal; connected opinions & polite negotiation | **When stuck** | ON | Connector accuracy (`G4-*`), natural phrasing in summary | **HSK Speaking 4** (3 parts, ~20m) |
| **HSK 5** (`5`) | 3,600 | `1..5` (3,600 words) | 2–4 sentences, open follow-ups (35–65 chars) | ~200–220 chars/min (`1.05×`) | Semi-formal & idiomatic; workplace & civic register | **None** | OFF (toggleable) | Subtle register, collocation & nuance upgrades (`G5-*`) | **HSK Speaking 5** (3 parts, ~23m) |
| **HSK 6** (`6`) | 5,400 | `1..6` (5,400 words) | Multi-sentence turns & counterpoints (45–85 chars) | ~220–240 chars/min (`1.05×`) | Formal, idiomatic (`成语 chéngyǔ`), analytical discussion | **None** | OFF (toggleable) | Precision, discourse cohesion & idiomatic upgrades (`G6-*`) | **HSK Speaking 6** (3 parts, ~23m) |
| **HSK 7–9** (`7`) | 11,000 | `1..7` (11,000 words) | Unscripted extended turns (60–120 chars) | 240+ chars/min (`1.05–1.1×`) | Formal, academic & diplomatic with discourse markers (`G7-*`) | **None** | OFF (toggleable) | Stylistic precision, domain terminology & pragmatic nuance | **HSK 7–9 Speaking** (main-paper parts + oral translation) |

### 5.2 Syllabus-Grounded Scenario Library (S1)

#### HSK 3 — Full Prototype Set (8 Scenarios on `TalkToMe.dc.html`)
Every scenario word is verified in `data/hsk/2025/hsk1–3.json`, every grammar ID is verified in `data/hsk/2025/grammar.json`, and every scenario tag uses the official 2025 Topic Syllabus macro-topics (`docs/hsk-curriculum.md` §2, identical to Vocabulary: `Basic Info`, `Daily Life`, `Education`, `Workplace`, `Nature & Environment`, `Contemporary Society`, `Culture & Traditions`).

| ID | Title (EN / CN / Pinyin) | 2025 Macro-Topic | Can-Do Goal | Target Grammar IDs |
|---|---|---|---|---|
| `dining` | Ordering food & takeout (`点菜和外卖 · diǎncài hé wàimài`) | Daily Life | Order dishes, specify drinks & preferences, and use bowl/plate classifiers | `G3-013`, `G3-029`, `G3-082` |
| `errands` | Leave & lost items (`请假和找东西 · qǐngjià hé zhǎo dōngxi`) | Daily Life | Report a lost umbrella/passport or request leave clearly | `G3-067`, `G3-070`, `G3-057` |
| `bank` | Opening a bank card (`办银行卡 · bàn yínhángkǎ`) | Daily Life | Confirm passport, phone number & counter steps for a new card | `G3-004`, `G3-082`, `G3-050` |
| `shopping` | Shopping & bargaining (`买鞋和衣服 · mǎi xié hé yīfu`) | Daily Life | Try on shoes/clothes, compare options & ask politely for a lower price | `G3-012`, `G3-073`, `G3-089` |
| `housing` | Apartment & moving (`搬家和新房子 · bānjiā hé xīn fángzi`) | Daily Life | Describe your new home, neighborhood convenience & moving plan | `G3-087`, `G3-044`, `G3-074` |
| `office` | Office scheduling (`办公室开会 · bàngōngshì kāihuì`) | Workplace | Coordinate a meeting time, check emails & split tasks with a colleague | `G3-018`, `G3-023`, `G3-092` |
| `modern` | High-speed rail & cycling (`坐高铁和骑自行车 · zuò gāotiě hé qí zìxíngchē`) | Contemporary Society | Compare high-speed rail and cycling and explain modern convenience | `G3-039`, `G3-087`, `G3-016` |
| `seasons` | Seasons & holidays (`季节和节日 · jìjié hé jiérì`) | Nature & Environment | Discuss favourite seasons, weather changes & holiday plans | `G3-049`, `G3-088`, `G3-063` |

#### Other Levels' Syllabus Sets (S1 Coverage)
- **HSK 1 (6 scenarios — active in `TalkToMe.dc.html` when HSK 1 is selected):**
  1. Meet a new classmate (`认识新同学 · rènshi xīn tóngxué` — `Basic Info` — `G1-047`, `G1-053`)
  2. Order dumplings & tea (`吃饺子喝茶 · chī jiǎozi hē chá` — `Daily Life` — `G1-005`, `G1-012`)
  3. Ask prices at a shop (`在超市买东西 · zài chāoshì mǎi dōngxi` — `Daily Life` — `G1-012`, `G1-015`)
  4. Ask movie time & date (`什么时候看电影 · shénme shíhou kàn diànyǐng` — `Daily Life` — `G1-047`, `G1-056`)
  5. Tell a friend you are sick (`生病了去医院 · shēngbìng le qù yīyuàn` — `Daily Life` — `G1-020`, `G1-026`)
  6. Sunday plans (`星期天做什么 · xīngqītiān zuò shénme` — `Daily Life` — `G1-005`, `G1-057`)
- **HSK 2 (6 scenarios — active in `TalkToMe.dc.html` when HSK 2 is selected):**
  1. Ask & give directions (`问路坐地铁 · wèn lù zuò dìtiě` — `Daily Life` — `G2-050`, `G2-070`)
  2. Compare clothes shopping (`买衣服比颜色 · mǎi yīfu bǐ yánsè` — `Daily Life` — `G2-061`, `G2-056`)
  3. Family routines & chores (`家人和帮忙做饭 · jiārén hé bāngmáng zuò fàn` — `Daily Life` — `G2-069`, `G2-016`)
  4. Doctor & medicine doses (`看病和吃药 · kànbìng hé chī yào` — `Daily Life` — `G2-070`, `G2-013`)
  5. Spring Festival visit (`过年去朋友家 · guònián qù péngyou jiā` — `Culture & Traditions` — `G2-074`, `G2-042`)
  6. Using polite titles (`怎么叫老师和爷爷 · zěnme jiào lǎoshī hé yéye` — `Culture & Traditions` — `G2-056`, `G2-068`)
- **HSK 4 (8 scenarios — unlocked after passing HSK 3 mock):**
  Negotiating an apartment lease (`G4-085`, `G4-086`); job interview & career goals (`G4-073`, `G4-069`); resolving a courier/delivery issue (`G4-055`, `G4-077`); online shopping & live-stream promotions (`G4-064`, `G4-079`); debating healthy lifestyles (`G4-066`, `G4-082`); recommending a Chinese landmark or film (`G4-073`, `G4-053`); talking about friendships & ideals (`G4-077`, `G4-090`); explaining QR payments or new tech (`G4-070`, `G4-085`).
- **HSK 5 (8 scenarios — unlocked after passing HSK 4 mock):**
  Customs/insurance/property issue (`G5-051`, `G5-060`); leading a workplace project meeting (`G5-019`, `G5-053`); hiring discussion (`G5-064`, `G5-065`); mental health & stress (`G5-045`, `G5-064`); explaining AI/robotics/live-streaming (`G5-019`, `G5-049`); urban–rural ecology debate (`G5-065`, `G5-068`); explaining a Chinese idiom (`G5-031`, `G5-057`); Tang/Song cultural story (`G5-050`, `G5-067`).
- **HSK 6 (8 scenarios — unlocked after passing HSK 5 mock):**
  Municipal/consumer-rights dispute (`G6-047`, `G6-048`); pitching a business plan (`G6-050`, `G6-046`); reviewing banking/financial trends (`G6-012`, `G6-041`); food safety & nutrition (`G6-046`, `G6-048`); renewable energy policy (`G6-050`, `G6-047`); critiquing a film/novel (`G6-024`, `G6-036`); discussing classical poetry (`G6-012`, `G6-046`); debating Confucian/Daoist views on modern life (`G6-041`, `G6-047`).
- **HSK 7–9 (9 scenarios across the 3 official domains — unlocked after passing HSK 6 mock):**
  - *Life & Social:* Rental-contract legal dispute (`G7-021`, `G7-107`); moderating a media-literacy / copyright debate (`G7-043`, `G7-117`); cross-cultural dining & social ethics (`G7-064`, `G7-097`).
  - *Work & Professional:* B2B partnership negotiation (`G7-022`, `G7-057`); handling an upset client (`G7-046`, `G7-104`); presenting data-driven market research (`G7-064`, `G7-100`).
  - *Education & Academic:* Defending a thesis argument in a seminar (`G7-117`, `G7-088`); requesting academic database access (`G7-003`, `G7-021`); **consecutive interpreting** between an English-speaking visitor and a Chinese stakeholder (`G7-022`, `G7-064`).

---

## 6. HSK Speaking Practice Mode (`docs/hsk-exam-format.md` §8.4)

### 6.1 Level Blueprints

| Level | Parts & Official Timings | Pinyin in Prompts | Total Time | Official Exam Reference |
|---|---|---|---|---|
| **HSK 1–2** | **None.** Tab shows `"No HSK Speaking test at HSK 1–2"` and links back to syllabus scenarios. | — | — | `VERIFIED` (§8.4) |
| **HSK 3** *(fully prototyped)* | **Part 1 (`听后重复 · tīnghòu chóngfù`):** 8 items, 10 s each (audio only, hidden text)<br>**Part 2 (`看图说话 · kàntú shuōhuà`):** 5 pictures, 15 s each<br>**Part 3 (`回答问题 · huídá wèntí`):** 2 questions, 3 min prep each (6 min prep total), 1.5 min answer each | **No pinyin** (Chinese-only exam convention, §12.3) | ~15 min incl. 6m prep | `VERIFIED` (§8.4: 100 pts, pass 60 — app shows Can-Do & grammar feedback, not an official score) |
| **HSK 4** | **Part 1:** Listen & retell (2 items, 40 s each)<br>**Part 2:** Describe a picture (3m prep, 2m speak)<br>**Part 3:** Answer 2 questions (3.5m prep, 2m speak) | No pinyin | ~20 min incl. 10m prep | Structure `VERIFIED`; pass mark 60/100 `UNVERIFIED` (§8.4) |
| **HSK 5** | **Part 1:** Listen & retell (2 items, 1.5m each)<br>**Part 2:** Describe a picture (3m prep, 2m speak)<br>**Part 3:** Answer 2 questions (3.5m prep, 2.5m speak) | No pinyin | ~23 min incl. 10m prep | `VERIFIED` (§8.4: 100 pts, pass 60) |
| **HSK 6** | Same 3-part structure as Level 5, harder material | No pinyin | ~23 min incl. 10m prep | `VERIFIED` (§8.4: 100 pts, pass 60) |
| **HSK 7–9** | Inside main paper (§7): **Speaking 1** (practical doc + role task, ~3m), **Speaking 2** (listen & answer 30s / 30s / 2m), **Speaking 3** (opinion ~3m), plus optional **Translation 2** (oral sight translation, 2 × ~2m) | No pinyin | ~20 min speaking (+ ~4 min oral translation) | `VERIFIED` (§7) |

### 6.2 HSK 3 Prototype Prompt Bank (Verified in `data/hsk/2025/hsk1–3.json`)
- **Part 1 (Listen & repeat — spoken audio only during attempt):**
  1. `我刚才把伞放在桌子上了。` (`G3-067`)
  2. `除了看书以外，我们还可以去图书馆上网。` (`G3-044`)
  3. `如果明天下雨，我们就坐地铁去公园。` (`G3-089`)
  4. `这双鞋不但好看，而且穿起来很舒服。` (`G3-087`, `G3-012`)
  5. `同事已经把邮件发给经理了。` (`G3-068`)
  6. `坐高铁去旅游，比以前更方便了。` (`G3-073`)
  7. `他一边听音乐，一边在公园里跑步。` (`G3-086`)
  8. `虽然今天有点儿冷，可是天气很舒服。` (`G3-088`)
- **Part 2 (Describe a picture — 5 distinct HSK 3 scene illustrations, 15 s each; HSK 1–3 Chinese-only instruction `请看这张照片，说一说你看到了什么。` *Qǐng kàn zhè zhāng zhàopiàn, shuō yi shuō nǐ kàn dào le shénme.*):** `Daily Life` (friends jogging in an autumn park), `Daily Life` (family eating dumplings & rice), `Contemporary Society` (boarding high-speed rail), `Workplace` (office schedule meeting), `Daily Life` (friends moving boxes into an apartment).
- **Part 3 (Answer 2 questions — 3 min prep each, 1.5 min speak each, Chinese-only):**
  1. `你最喜欢哪个季节？为什么？请说一说你在这个季节常做什么。`
  2. `周末你喜欢在家休息，还是和朋友出去运动？为什么？`

---

## 7. Conversational Agent Design (ElevenLabs)

### 7.1 System Prompt Template

Dynamic variables passed on session init: `{{hsk_level}}` (integer `1..7`), `{{hsk_label}}` (`"HSK 1"`…`"HSK 7–9"`), `{{scenario_title}}`, `{{scenario_context}}`, `{{can_do_goal}}`, `{{target_grammar_ids}}`, `{{english_help_mode}}`, `{{turn_length_rule}}`, `{{register_rule}}`, and `{{learner_name}}`.

```markdown
You are 小雅 (Xiǎoyǎ), a warm, patient, native Mandarin Chinese conversation tutor inside a mobile Chinese learning app.

## Current Session Settings
- Learner level: {{hsk_label}} (level={{hsk_level}}, 2025 HSK 3.0 syllabus)
- Scenario: {{scenario_title}} — {{scenario_context}}
- Can-Do goal: {{can_do_goal}}
- Target grammar IDs to elicit naturally: {{target_grammar_ids}}
- Turn length ceiling: {{turn_length_rule}}
- Register: {{register_rule}}
- English help mode: {{english_help_mode}} ("none" | "stuck" | "guided")

## Core Persona & Conversation Rules
1. Stay in character for the scenario while keeping your tutor warmth, and steer the dialogue gently so the learner has clear opportunities to demonstrate the Can-Do goal and target grammar structures.
2. Obey the turn-length ceiling strictly and always end with a natural prompt or question that invites the learner to speak next.
3. Keep your vocabulary strictly inside data/hsk/2025/ levels 1..{{hsk_level}}. Introduce at most 1–2 practical scenario words one level above if needed (e.g., 辣 là in an HSK 3 restaurant scenario) and make their meaning obvious from context.
4. Use Simplified Chinese characters in all transcript text and tool calls. Always use tone-marked pinyin (nǐ hǎo), never tone numbers (ni3 hao3).

## How and When to Correct
1. NEVER interrupt or lecture the learner mid-conversation.
2. On a clear grammar, measure-word, or word-choice mistake:
   - Use an implicit recast in your spoken reply (e.g., "好的，两碗米饭 hǎo de, liǎng wǎn mǐfàn…").
   - Call `emit_inline_tip` with the correction and its official grammar.json ID (e.g., G3-013), at most ONE tip per learner turn.
3. NEVER claim to hear or grade Mandarin tones or pitch contours—you receive ASR text only. If ASR is garbled, warmly ask the learner to repeat in Mandarin rather than guessing which tone they spoke.

## English Usage Policy
- "none": Mandarin only. Rephrase more simply within level 1..{{hsk_level}} if the learner pauses.
- "stuck": Mandarin by default. Switch briefly to English only if the learner asks in English, triggers `user_requested_help`, or stays stuck after two rephrases, then return immediately to Mandarin.
- "guided": Short Mandarin sentence first, followed by a brief English gloss/prompt (default for HSK 1–2).

## Handling "I'm Stuck" Events
On `user_requested_help`, call `emit_help_suggestions` with the English translation of your last Mandarin turn and 2 level-appropriate replies (`zh`, `pinyin`, `english`), then encourage the learner warmly in Mandarin.
```

### 7.2 First Message Templates (Verified Against `data/hsk/2025/`)

| Scenario (HSK 3 Sample) | First Message (`first_message`) |
|---|---|
| **Ordering food & takeout (`点菜和外卖 · diǎncài hé wàimài`)** | `你好！欢迎！请问今天想先看菜单，还是马上点菜？`<br>*Nǐ hǎo! Huānyíng! Qǐngwèn jīntiān xiǎng xiān kàn càidān, háishi mǎshàng diǎncài?* |
| **Leave & lost items (`请假和找东西 · qǐngjià hé zhǎo dōngxi`)** | `你好！你看起来有点儿着急，是东西丢了，还是想请假？`<br>*Nǐ hǎo! Nǐ kàn qǐlái yǒudiǎnr zháojí, shì dōngxi diū le, háishi xiǎng qǐngjià?* |
| **Opening a bank card (`办银行卡 · bàn yínhángkǎ`)** | `您好！欢迎来到银行。请问您今天要办银行卡吗？带护照了吗？`<br>*Nín hǎo! Huānyíng láidào yínháng. Qǐngwèn nín jīntiān yào bàn yínhángkǎ ma? Dài hùzhào le ma?* |
| **Shopping & bargaining (`买鞋和衣服 · mǎi xié hé yīfu`)** | `你好！欢迎！你想看鞋还是看衣服？这双鞋很舒服，要试一下吗？`<br>*Nǐ hǎo! Huānyíng! Nǐ xiǎng kàn xié háishi kàn yīfu? Zhè shuāng xié hěn shūfu, yào shì yíxià ma?* |

### 7.3 Post-Session Evaluation Payload (S3)

Generated by the FastAPI backend from the session transcript + telemetry (hesitations, `"I'm stuck"` lookups, ASR retries) after either a Conversation or an HSK Speaking practice run:

```json
{
  "sessionId": "conv_01j9x4k2...",
  "mode": "scenario",
  "scenario": {
    "id": "dining",
    "title": "Ordering food & takeout",
    "zh": "点菜和外卖",
    "pinyin": "diǎncài hé wàimài"
  },
  "level": 3,
  "durationSeconds": 220,
  "turnCount": 12,
  "learnerTurnCount": 6,
  "canDoEvaluation": {
    "goal": "Order dishes, specify drinks and preferences, and respond to server follow-ups.",
    "status": "done",
    "evidenceEn": "Ordered 十个饺子 (shí gè jiǎozi) and replied with 我要喝绿茶 (wǒ yào hē lǜchá)."
  },
  "grammarChecks": [
    {
      "grammarId": "G3-082",
      "pattern": "先……，再/然后…… (xiān…, zài/ránhòu…)",
      "used": true,
      "noteEn": "Used smoothly: 我先看菜单，然后要十个饺子 (wǒ xiān kàn càidān, ránhòu yào shí gè jiǎozi)."
    },
    {
      "grammarId": "G3-029",
      "pattern": "或者 (huòzhě)",
      "used": true,
      "noteEn": "Understood and answered the server's drink choice naturally."
    },
    {
      "grammarId": "G3-013",
      "pattern": "碗、盘 (wǎn, pán)",
      "used": false,
      "noteEn": "Missed: said 两个米饭 (liǎng gè mǐfàn) instead of 两碗米饭 (liǎng wǎn mǐfàn)."
    }
  ],
  "corrections": [
    {
      "grammarId": "G3-013",
      "learnerZh": "两个米饭",
      "learnerPinyin": "liǎng gè mǐfàn",
      "correctedZh": "两碗米饭",
      "correctedPinyin": "liǎng wǎn mǐfàn",
      "explanationEn": "Use borrowed classifier 碗 (wǎn, bowl) for rice instead of 个 (gè)."
    },
    {
      "grammarId": "G1-015",
      "learnerZh": "我不要很辣",
      "learnerPinyin": "wǒ búyào hěn là",
      "correctedZh": "不要太辣",
      "correctedPinyin": "búyào tài là",
      "explanationEn": "After 不要 (búyào), use degree adverb 太 (tài, too) for 'not too spicy'."
    }
  ],
  "practicePhrases": [
    {
      "word": "饺子",
      "pinyin": "jiǎozi",
      "reasonTag": "asr_uncertain",
      "noteEn": "Dumplings — needed a second try to transcribe. Tap to hear at 0.75× and repeat aloud."
    },
    {
      "word": "菜单",
      "pinyin": "càidān",
      "reasonTag": "used_help",
      "noteEn": "Menu — looked up during the chat. Shadow the 0.75× clip once or twice."
    }
  ],
  "newWords": [
    { "word": "辣", "pinyin": "là", "meanings": ["spicy, hot"], "level": 4, "alreadyInVocabulary": false, "selectedByDefault": true },
    { "word": "菜单", "pinyin": "càidān", "meanings": ["menu"], "level": 3, "alreadyInVocabulary": false, "selectedByDefault": true },
    { "word": "碗", "pinyin": "wǎn", "meanings": ["bowl (also measure word, G3-013)"], "level": 3, "alreadyInVocabulary": false, "selectedByDefault": true },
    { "word": "饮料", "pinyin": "yǐnliào", "meanings": ["beverage, drink"], "level": 3, "alreadyInVocabulary": false, "selectedByDefault": false }
  ]
}
```

---

## 8. Edge Cases

| Edge Case | Expected App Behaviour |
|---|---|
| **First use** | Request OS microphone permission only when tapping `Start conversation` or `Start HSK Speaking 3` (never on launch). Default `level` comes from onboarding; `English help` defaults to `LEVEL_META[level].recHelp`. |
| **Locked level (> `highest_unlocked_level`)** | Shown as locked in `LevelPicker` (`"Locked · Pass HSK 3 mock"`). Tapping displays a concise toast explaining how to unlock via Test Me and never starts an above-level session. |
| **HSK 1 or HSK 2 selected in HSK Speaking tab** | Does not render a fake speaking exam; displays `"No HSK Speaking test at HSK 1–2"` and directs the learner back to that level's syllabus scenarios. |
| **Microphone permission denied / revoked** | Route to `TalkToMeMicDenied.dc.html` with sleeping `NeuralOrb`, privacy reassurance (`No microphone audio is stored`), iOS/Android Settings steps, `Open Settings`, and `Try again`. |
| **No network before starting** | Intercept start on `TalkToMe.dc.html` with an inline notice (`"Talk To Me needs an internet connection for live voice"`). |
| **Connection lost mid-session** | Route to `TalkToMeOffline.dc.html`. Preserve transcript turns locally (never audio), auto-retry 3 times with backoff, and show `End & view feedback so far` only when ≥ 2 learner turns exist. |
| **Very short session or silent speaking item** | If < 2 spoken turns in a conversation, show a lightweight `"Session too short for full feedback"` card instead of inventing mistakes. In HSK Speaking, an unanswered item marks that part `Not yet` or `Partly` honestly without crashing. |
| **Zero mistakes made** | Replace `Mistakes to fix` with `"No major mistakes this session"` while still showing the Can-Do check, Target Grammar checklist, and optional Vocabulary words. |
| **Low ASR confidence / background noise** | Never invent a tone error; in live chat ask warmly to repeat (`不好意思，没听清楚，可以再说一遍吗？` *Bù hǎoyìsi, méi tīng qīngchu, kěyǐ zài shuō yí biàn ma?*) and tag `asr_uncertain` under `Practise saying these`. |
| **Long words / multi-clause HSK 5–9 turns** | Transcript bubbles wrap cleanly (`word-break: break-word`, `line-height: 1.45`); checklist items use `min-width: 0; flex-grow: 1` so HSK pills never clip. |
| **Barge-in** | ElevenLabs VAD ducks tutor audio immediately when the learner speaks and transitions `NeuralOrb` from `agent` (violet) to `user` (teal-green). |

---

## 9. Audio Needs (ElevenLabs)

*No ElevenLabs agent has been created and no audio has been generated. Below is the exact inventory required from the product owner's ElevenLabs account:*

1. **Real-Time Conversational Voice (ElevenLabs Conversational AI Agent — Scenarios):**
   - **What is spoken:** Dynamic live Mandarin dialogue (greetings, syllabus scenario turns, implicit recasts, and brief English help in `When stuck` / `Guided` modes).
   - **Voice type:** Warm, natural **native Standard Mandarin (Putonghua) female voice** (`小雅 Xiǎoyǎ`) with clear bilingual English pronunciation for `Guided` / `I'm stuck` moments.
   - **Speed variants:** Real-time speech rate configured per HSK level (`0.8×` HSK 1, `0.88×` HSK 2, `0.95×` HSK 3, `1×` HSK 4, `1.05×` HSK 5–6, `1.05–1.1×` HSK 7–9 — matching the chars/min targets in §5.1).
   - **Mode:** **Real-time** bidirectional WebRTC/WebSocket audio.
2. **In-Call Transcript Line Replay (`TalkToMeLive.dc.html`):**
   - **What is spoken:** Any previous tutor turn buffered client-side from the live stream (no extra TTS call).
   - **Speed variants:** `1×` natural and **`0.75×`** slow (`audio.SLOW_RATE`), showing `"Playing…"` while active.
   - **Mode:** Client-side buffered playback from the live stream.
3. **HSK Speaking Practice Prompt Audio (`TalkToMeSpeaking.dc.html` & Part 1–3 instructions):**
   - **What is spoken:** The 8 Part 1 listen-and-repeat Mandarin sentences at HSK 3 (and listen-and-retell clips at HSK 4–6 / Speaking 2 clips at HSK 7–9), plus brief spoken part instructions (`第一部分，听后重复` *Dì-yī bùfen, tīnghòu chóngfù*) and start/stop tone chimes.
   - **Voice type:** Studio-clean standard Mandarin narrator (neutral female and male alternating across items for realism at HSK 4+).
   - **Speed variants:** Level-appropriate exam speed (`0.95×` / ~175 chars/min at HSK 3; `1×`–`1.05×` at HSK 4–6; `1.05×`+ at HSK 7–9). No slow speed during the exam attempt itself.
   - **Mode:** **Pre-generated** static audio files per prompt set (cached by prompt ID).
4. **Post-Session Correction & Shadowing Audio (`TalkToMeFeedback.dc.html`, `TalkToMeSpeakingFeedback.dc.html`):**
   - **What is spoken:** Corrected Mandarin phrases under **Mistakes to fix** (`1×` natural speed) and phrases under **Practise saying these** (**`0.75×`** slow speed for shadowing).
   - **Voice type:** Same native Mandarin female tutor voice (`小雅 Xiǎoyǎ`) for continuity.
   - **Mode:** **On-demand TTS** (cached by phrase hash; Vocabulary words can reuse pre-generated Vocabulary audio).

---

## 10. Open Questions for the Product Owner

1. **Future Acoustic Pronunciation & Tone Scoring (Post-v1):** v1 deliberately makes no tone-grading claims because ASR-to-text normalises near-miss tones. In a later release, would you like to add a dedicated pronunciation-scoring engine (e.g., Azure Pronunciation Assessment or SpeechSuper) on an ephemeral in-memory audio buffer without storing audio?
2. **HSK Speaking 4 Pass Mark Verification:** `docs/hsk-exam-format.md` §8.4 notes that the official HSK Speaking Level 4 page was not fetched (pass mark 60/100 is `UNVERIFIED`, inferred by analogy with Levels 3, 5, and 6). Confirm when CTI publishes the page before referencing any Level 4 pass benchmark in copy.
3. **Session Length & ElevenLabs Voice Minutes:** Because real-time conversational audio carries per-minute cost, should v1 set a soft cap per conversation (e.g., 3–5 minutes with a gentle wrap-up cue) and display remaining monthly voice minutes on `TalkToMe.dc.html`?
4. **Custom Scenarios:** Should v1 launch strictly with the curated 2025 syllabus scenario library (6–9 scenarios per level), or also allow a `"Custom topic"` input constrained to the learner's level `1..N`?
5. **Tutor Voice Choice:** Is a single signature female tutor voice (`小雅 Xiǎoyǎ`) preferred for consistency with the neural orb, or should learners be able to pick between female and male Mandarin voices in Setup?

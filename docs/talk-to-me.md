# Talk To Me (`对话 · duìhuà`) — Section Specification

## 1. Purpose & HSK Alignment

**Talk To Me** is a free space to hold a real-time voice conversation in Mandarin with a warm native speaker (`小雅 Xiǎoyǎ`), launched from the animated neural orb in the centre of `Main.dc.html`.

The **2025 Revised HSK 3.0 Syllabus** (`data/hsk/2025/`) shapes how 小雅 adapts behind the scenes rather than gating the learner behind lesson-planner chrome:
- **Open conversation by default (S2):** Tapping **Start talking** immediately starts a free conversation at the learner's profile HSK level (`1..7`), automatically setting vocabulary ceiling (`1..N`), turn length, speech rate, register, and default English help.
- **Optional syllabus topics (S1):** Tapping **Give me a topic** opens a lightweight sheet of the level's syllabus topics (Chinese + English title, tone-marked pinyin, and a one-line scene). Picking a topic starts the call right away; no Can-Do paragraphs or grammar IDs appear before speaking.
- **Plain-language post-call feedback (S3):** Feedback checks the session against the learner's level syllabus and `grammar.json` in the backend payload, and presents warm, scannable coaching on screen without internal grammar IDs or exam rubrics.
- **HSK Speaking practice** (the separate timed HSK Speaking 3–6 and HSK 7–9 speaking exams) lives in **Test Me** (`docs/test-me-speaking.md`).

### Honest v1 Rules (Privacy, No Tone Grading & Internal IDs)
- **Say each caveat once, where it matters (`docs/simplicity.md`):**
  - **No microphone audio is stored (`docs/architecture.md`, Privacy):** Stated on the microphone-permission screen (`TalkToMeMicDenied.dc.html`) and in the account privacy sheets (`SignIn`, `Profile`), not repeated on every Talk To Me screen. Raw audio is never saved to disk or cloud storage; transcripts are retained for 7 days (`config.transcriptRetentionDays = 7`) only to show feedback.
  - **No acoustic tone grading in v1:** Standard speech-to-text transcribes Mandarin to characters and cannot measure pitch contours reliably. Talk To Me never claims to grade tones; the single honesty note (*"Speech recognition doesn't grade tones — listen at 0.75× and compare."*) sits inside **Practise saying these** on `TalkToMeFeedback.dc.html`, pairing observable ASR/help signals with `0.75×` slow shadowing audio.
- **Grammar IDs stay in data and specs only:** Every target grammar point references its stable `data/hsk/2025/grammar.json` ID (e.g., `G3-013`, `G3-082`) in specs, prompts, and data objects, and **never** renders an ID (`G*-*`) to the learner. Learner-facing UI shows the Chinese pattern (`先……，再/然后……`, `碗 (wǎn, bowl)`).

### How Conversations Support the HSK Exam (Per Level)

| Level | Official Exam Skills Reinforced (`docs/hsk-exam-format.md`) | How Talk To Me Trains Them |
|---|---|---|
| **HSK 1** | **Listening L2/L4** (question → reply) & 15 syllabus survival tasks. | Slow, clear short-turn chat (`0.8×`), Guided English help & pinyin ON by default; 6 optional starter topics. |
| **HSK 2** | **Listening L3** (4-turn everyday dialogues) & 17 syllabus tasks. | Gentle 1–2 sentence turns (`0.88×`), Guided English help & pinyin ON; 6 optional daily-life & culture topics. |
| **HSK 3** | **Listening L2–L3** & conversational fluency underpinning **HSK Speaking 3** (practised separately in Test Me). | Natural polite Mandarin (`0.95×`), English help `When stuck`, pinyin ON; 8 optional topics covering all 2025 macro-topics. |
| **HSK 4** | **Listening L1–L2** & connected spoken opinion for **HSK Speaking 4**. | Connected 2–3 sentence turns (`1×`), English help `When stuck`, pinyin ON; 8 optional intermediate topics. |
| **HSK 5** | Semi-formal listening & workplace/civic fluency for **HSK Speaking 5**. | Fluent multi-sentence turns (`1.05×`), English help `None`, pinyin OFF (toggleable); 8 optional topics. |
| **HSK 6** | Formal/idiomatic listening & analytical speech for **HSK Speaking 6**. | Idiomatic (`成语 chéngyǔ`) counterpoints (`1.05×`), English help `None`, pinyin OFF; 8 optional topics. |
| **HSK 7–9** (`level: 7`) | Extended formal, professional & academic speech for **HSK 7–9 Speaking**. | Extended unscripted turns (`1.05–1.1×`), English help `None`, pinyin OFF; 9 optional topics across Life/Social, Work & Academic domains. |

---

## 2. Learning Method & Why It Works

1. **Zero-Friction Speaking Entry:** Removing pre-call setup gates lowers hesitation and makes speaking the default action—learners tap once to talk, or tap once for a topic suggestion.
2. **Syllabus-Bounded Comprehensible Output (S1–S2):** Constraining the partner to `data/hsk/2025/` levels `1..N` (allowing at most 1–2 practical words just above level, badged cleanly when saved) keeps open chat comprehensible while gently steering toward level-`N` topics and grammar.
3. **Implicit Recasting Over Harsh Interruption:** Interrupting mid-sentence raises anxiety and breaks fluency. During live speech, 小雅 echoes the natural form smoothly (e.g., `两碗米饭 liǎng wǎn mǐfàn` after `两个米饭 liǎng gè mǐfàn`) while the transcript offers a quiet one-line tap-to-expand **Tip** (`Tip: 两碗米饭 (liǎng wǎn mǐfàn)` with a chevron disclosure, collapsed by default).
4. **Scaffolded L1 Fallback ("I'm stuck"):** Keeping Mandarin as the default while offering an on-demand `I'm stuck` drawer lowers anxiety without turning the conversation into English.
5. **Immediate Transfer to Shared SRS (`docs/srs.md`):** Surfacing 3–4 useful words after every chat and saving them straight to **Vocabulary → Saved** as new items (`reps = 0, intervalDays = 0, ease = 2.5, lapses = 0`) closes the loop between speaking and long-term retention.

---

## 3. Screens & Navigation Flow

### Shared App Components & Modules (`docs/code-standards.md` §1)
In the production React PWA, Talk To Me uses shared utilities and UI primitives rather than local copies:
- `lib/levels`: canonical `LEVELS` list (`level: 1..7`, `label`, cumulative `words` from `levels.json`), `byId(id)` (throws on unknown id), `recommendedHelp`, and `selectable(profile)` enforcing `level <= highest_unlocked_level` (sample learner Maya: `level: 3`, `highestUnlockedLevel: 3`).
- `lib/format`: `duration(sec)`, `count(n)`, `plural(n, word)`, `rate(r)` (`0.75` → `"0.75×"`, `1` → `"1×"`), `unlockRule`, and `lockHint` for locked levels in the Conversation settings sheet.
- `lib/audio` (`useAudio()`): single active `HTMLAudioElement`, unified `SLOW_RATE = 0.75`, `"Playing…"` button state driven by audio events, automatic cleanup on unmount.
- `ui/NeuralOrb { size, mode }`: single shared 3D canvas orb supporting `idle | agent | user | thinking | muted | sleeping | offline` (the standalone `.dc.html` prototypes embed an identical parameterized `mountNeuralOrb(cv, size, getMode)` helper only because Design Canvas files have no module imports).
- `ui/Sheet` (`role="dialog"`, `aria-modal="true"`), `ui/Disclosure`, `ui/ConversationFeedback` (shared with `TestMeSpeakingFeedback.dc.html`, §4.3 = `docs/test-me-speaking.md` §2), `ui/LevelPicker`, `ui/AudioButton`, `ui/TranscriptLine`, `ui/WordRow`, `ui/Toast` (`useToast()`).

### Screen Inventory

| Screen | File | Purpose | Links Out |
|---|---|---|---|
| **Launcher (Entry)** | `design/TalkToMe.dc.html` | Calm single-viewport launcher: large animated `NeuralOrb`, one line (*"Chat with 小雅 (Xiǎoyǎ) in Mandarin"*), primary **Start talking** CTA, optional **Give me a topic** sheet (`aria-controls="topics-sheet"` → `id="topics-sheet"`, level's syllabus topics showing Chinese + English title, pinyin, and 1-line scene; tapping any topic starts the call), and top-right gear button (`aria-label="Conversation settings"`, `aria-controls="settings-sheet"` → `id="settings-sheet"`) opening a sheet for **HSK level** (defaulting to profile level, locked levels showing a short `Locked` badge with `lockHint` wrapped on a second full-width line) and **English help** (defaulting to §5.1). | Back → `Main.dc.html`<br>Start talking / Pick any topic → `TalkToMeLive.dc.html`<br>*(System routes to `TalkToMeMicDenied.dc.html` if mic denied)* |
| **Live Conversation** | `design/TalkToMeLive.dc.html` | Voice-first live call. Reads the chosen topic handed over by the launcher (§4.1, **Topic handoff**; nothing stored = free chat) and the session fixture `SESSION_LEVEL` (`3`, used when no topic is chosen; a topic carries its own level), plus numeric `ELAPSED_SEC` formatted with `formatDuration(sec)` (`m:ss`). Header shows `小雅 · HSK 3` (with `Xiǎoyǎ · m:ss`) in a free chat, or the topic's title (`Ordering food & takeout · 点菜和外卖`, matching `TOPICS_BY_LEVEL`) when a topic was picked, plus `Pinyin` toggle. Live `NeuralOrb` + status pill. Free chat opens on 小雅's first question only (`你好！最近怎么样？周末去哪儿玩了？` with pinyin, `Replay` `1×` and `0.75×`) in `"Listening to you"` (`mode: 'user'`), with quiet light-grey **Conversation starters** (`"Or talk about…"`) cycling beneath it; tapping a starter sets `starterPicked: true`, adds it as 小雅's next turn, and hides the starters, or the learner can ignore them and speak freely. Topic mode (a topic chosen) shows the in-scene transcript (the scripted `dining` call; for any other topic 小雅's first message from §7.2 where one is written, otherwise the generic `好啊，今天我们就聊聊“<topic.zh>”吧！你想先说什么？`) with per-turn §6 chevron **Tip** disclosures (`tipOpenId`, `toggleTip(id)`, `tipChevron`, `aria-expanded`, `aria-controls`, zero grammar IDs) and no starters. Mode-specific `I'm stuck` drawer, Mute, and End. | Back → `TalkToMe.dc.html`<br>End → `TalkToMeFeedback.dc.html`<br>*(System routes to `TalkToMeOffline.dc.html` on network drop)* |
| **Session Feedback** | `design/TalkToMeFeedback.dc.html` | Scannable post-call coaching sharing the `ConversationFeedback` payload and blocks with `TestMeSpeakingFeedback.dc.html`. Reads the chosen topic (§4.1, **Topic handoff**; only `dining` has its own sample feedback, so any other call shows the free-chat sample), `SESSION_LEVEL` (`3`), and `ELAPSED_SEC` (inherited from `TalkToMeLive.dc.html`, formatted with `formatDuration(sec)`) for its header and one mode-keyed `FEEDBACK_BY_MODE[MODE_KEY]` payload (no typed topic or fallback). **Visible:** 1-line warm takeaway, **Fixes to try** (merging missed target grammar so nothing is reported twice; `1×` audio; zero grammar IDs), and **Save new words** (`辣`, `菜单`, `碗` preselected to stay synced with `Vocabulary.dc.html`; plain meaning on `碗`). **Behind a tap** (§6 disclosure controls: `>= 44 px`, `aria-expanded`, `aria-controls`, rotating chevron, collapsed by default): **Practise saying these** (holding the single tone caveat beside the heading + `0.75×` slow clips via `REASON_LABELS`) and **Grammar used** (clean patterns only). Two exits: **Talk again** and **Done**. | Talk again → `TalkToMeLive.dc.html`<br>Done → `Main.dc.html` |
| **Mic Permission Denied** *(system-triggered)* | `design/TalkToMeMicDenied.dc.html` | Blocking recovery screen when OS/browser mic permission is denied/revoked (intentionally has no inbound user link). Takes session fixture `MIC_ORIGIN` (`'talk'` default, set by `TalkToMe.dc.html`; `'speaking'` when opened from `TestMeSpeaking.dc.html`), adapting the header eyebrow/title and back label via `MIC_ORIGINS`. Sleeping `NeuralOrb`, crisp 1-line settings instruction, the single `"No microphone audio is stored"` privacy note, `Open Settings` (with auto-dismissing toast), `Back to Talk To Me` / `Back to Test Me`, and `Try again`. | `talk`: Back → `TalkToMe.dc.html`, Try again → `TalkToMeLive.dc.html`<br>`speaking`: Back → `TestMe.dc.html`, Try again → `TestMeSpeaking.dc.html` |
| **Connection Lost** *(system-triggered)* | `design/TalkToMeOffline.dc.html` | Mid-session network drop recovery screen (intentionally has no inbound user link). Reads the chosen topic (§4.1, **Topic handoff**; a topic without saved turns keeps 小雅's opening line), `SESSION_LEVEL` (`3`), `ELAPSED_SEC` (inherited from `TalkToMeLive.dc.html`, formatted with `formatDuration(sec)`), and `SAVED_TURNS` (kept transcript turns) for its header, **Last saved turn** card, kept-turn count, and `End & view feedback` visibility (shown when ≥ 2 learner turns exist). Amber `NeuralOrb`, live `role="status"` auto-retry pill, `Try again` (reconnect), and `End & view feedback`. No repeated privacy caveat. | Back → `TalkToMe.dc.html`<br>Try again → `TalkToMeLive.dc.html`<br>End & view feedback → `TalkToMeFeedback.dc.html` |

### Navigation Diagram

```text
Main.dc.html (Centre Neural Orb)
   │
   ▼
TalkToMe.dc.html (Launcher: Start talking | Give me a topic sheet | Settings sheet)
   │                                           │
   │                                           └──[system: mic denied]──▶ TalkToMeMicDenied.dc.html
   │                                                                               │
   └──[Start talking / Pick topic]──▶ TalkToMeLive.dc.html ◀──────[Try again]──────┘
                                         │            ▲
                                         │ [offline]  │ [Try again]
                                         ▼            │
                                       TalkToMeOffline.dc.html
                                         │            │
                                         │ [End]      │ [End & view feedback (>=2 turns)]
                                         ▼            ▼
                                       TalkToMeFeedback.dc.html ──▶ Live (Talk again) / Main (Done)
```

---

## 4. Data Requirements by Screen

### Canonical Level & Word Shapes
- **Level ID (`level`):** Always an integer `1..6`, and `7` for **HSK 7–9** (never a string `'7-9'` or `'7–9'` in state, APIs, or DB). Display labels and cumulative counts come from `LEVELS`:
  `1 → HSK 1 (300)`, `2 → HSK 2 (500)`, `3 → HSK 3 (1,000)`, `4 → HSK 4 (2,000)`, `5 → HSK 5 (3,600)`, `6 → HSK 6 (5,400)`, `7 → HSK 7–9 (11,000)`.
- **Word object (`Word`):** Uses the `data/hsk/2025/` schema: `{ word, pinyin, meanings, measureWords?, level, alsoInLevels? }`.
- **Grammar reference:** Uses exact stable IDs from `data/hsk/2025/grammar.json` (e.g., `G3-013`, `G3-029`, `G3-082`) in data and telemetry only — never rendered as UI strings.

### 4.1 `TalkToMe.dc.html` (Launcher)
- **User profile (`useProfile()`):** `hsk_level` (`1..7`, default `3`), `highest_unlocked_level` (`1..7`, sample `3`), `lastEnglishHelpMode` (`"none" | "stuck" | "guided"`), `showPinyinDefault` (`true` for levels 1–4, `false` for 5–7).
- **Level gating (`docs/architecture.md`):** Inside the Conversation settings sheet (`id="settings-sheet"`, opened via `aria-controls="settings-sheet"`), levels `<= highest_unlocked_level` are selectable; levels above it render locked with a short `Locked` badge on the level row and `lockHint(level, highestUnlocked, LEVELS)` wrapped on a second, full-width line.
- **Optional topic catalogue (`TOPICS_BY_LEVEL`):** `{ id, level, title, zh, pinyin, scene, targetGrammarIds[], agentContextPrompt?, firstMessage? }`, with `firstMessage` as `{ zh, pinyin, en }` (the prototype carries the §7.2 lines for `errands`, `bank` and `shopping`). `targetGrammarIds` is passed to the agent session config and never displayed in the topic sheet.
- **Session launch mode:** `topicId: string | null` (`null` when tapping **Start talking** for free chat; topic `id` when picking a topic from **Give me a topic**).
- **Topic handoff (prototype):** every canvas screen keeps its own state, so the launcher hands over `{ level, topic }` under the session key `talkToMe.session` (`writeSession`, code standards §6 rule 2): **Start talking** sends the level picked in settings with `topic: null`, a topic row sends the level and the topic `{ id, level, zh, pinyin, title, scene, firstMessage }`. `TalkToMeLive`, `TalkToMeOffline` and `TalkToMeFeedback` read it on load (`readSession`) and follow changes while mounted (`watchSession`); the level drives the header, pinyin default and conversation starters. Nothing handed over means a free chat at the profile level (`PROFILE_LEVEL`, 3 in the prototype). In `app/` this becomes the session's `topicId` and `level`.

### 4.2 `TalkToMeLive.dc.html` (Live Conversation)
- **Prototype session state:** the chosen topic from the launcher (§4.1, **Topic handoff**), plus the fixtures `SESSION_LEVEL` (`3`, set by `TalkToMe.dc.html`), and `ELAPSED_SEC` (number of elapsed seconds, formatted via `formatDuration(sec)` as `m:ss`). `TalkToMeOffline.dc.html` reads the same chosen topic and inherits `SESSION_LEVEL`, `ELAPSED_SEC` (`// session fixture: set by TalkToMeLive.dc.html`), and `SAVED_TURNS` (kept transcript turns, deriving the kept-turn count, last saved turn, and the `>= 2` learner-turn gate for `End & view feedback`).
- **Session config:** `sessionId`, `topicId` (`string | null`), topic record `{ id, zh, pinyin, title, scene, targetGrammarIds[] }` (matching `TOPICS_BY_LEVEL` when `topicId` is non-null), `level` (`1..7`), `englishHelpMode`, `showPinyin` (defaults ON for HSK 1–4, OFF for HSK 5–7).
  - Header displays `小雅 · HSK N` (subline `Xiǎoyǎ · m:ss`, no topic title) when `topicId === null`, or `<topic.title> · <topic.zh>` (subline `<topic.pinyin> · HSK N · m:ss`) when a topic was picked.
- **Opening state:**
  - **Free chat (no topic chosen):** Opens with **only 小雅's first question** in the transcript (`你好！最近怎么样？周末去哪儿玩了？`, with pinyin, `Replay`, and `0.75×`), and the orb and status pill already on the learner's turn (`mode: 'user'`, `"Listening to you"`). No pre-populated learner turn, no tip, and no second 小雅 turn.
  - **Chosen topic:** Keeps the in-scene role-play transcript (including the §6 collapsible Tip disclosure on a learner turn) and does **not** show conversation starters.
- **Conversation starters (`STARTERS = CONVERSATION_STARTERS[levelById(SESSION_LEVEL).level]`, free chat only):**
  - **Purpose & visual treatment:** Below 小雅's opening question, a quiet light-grey suggestion area (never a button bar or heavy card) labelled `"Or talk about…"` shows one personal everyday question at a time: Chinese hanzi first (`#615C78`), tone-marked pinyin below when `showPinyin` is on (`#66617C`), and an English gloss in smaller grey (`#6B6680`). All greys meet ≥ 4.5:1 WCAG AA contrast on the screen's `#F3F0FF → #E1ECFF` background.
  - **Behaviour & timings:** Guarded in one place (`canCycle(st) = !TOPIC && !st.starterPicked && st.mode === 'user'`), shown only in free chat while it is the learner's turn before they have spoken. Each starter types out character by character (`75 ms`/char), reveals pinyin + English gloss smoothly once `typedLen >= currentStarter.zh.length`, holds for **~3 s** (`3000 ms`), and cycles to the next starter in `STARTERS`. `toggleMute` updates only `mode`; the cycle stops when `canCycle` turns false and resumes after `mode` commits back to `'user'`. In production, the starters disappear immediately as soon as the learner starts speaking (VAD onset) or taps a starter, and return after **~10 s of silence** on any subsequent learner turn.
  - **Interaction:** Rendered as a real `<button type="button">` (`>= 44 px` tall) with `aria-label` containing the full starter (e.g., `"Talk about: Describe where you live — 说说你住的地方。 (Shuōshuo nǐ zhù de dìfang.)"`). Tapping sets `starterPicked: true` (deriving the picked starter from `STARTERS[starterIdx]`): 小雅 adds the question as her next agent bubble (with pinyin; spoken aloud in production) and the starters area hides. **Ignoring the starters and speaking freely (answering 小雅's opening question or introducing any topic) is equally valid.**
  - **Accessibility:** The typing animation is purely decorative — animated text sits inside an `aria-hidden="true"` span while the button's `aria-label` exposes the complete starter text, and the starters block lives **outside** `role="log"` (never inside an `aria-live` region). `matchMedia('(prefers-reduced-motion: reduce)')` is read on mount with a `change` listener removed on unmount; under reduced motion, each starter renders whole (`typedLen = zh.length`) and cycles (`3500 ms`) with no typing effect or blinking caret. All starter and audio timers are cleared in `componentWillUnmount` (and whenever `canCycle` turns false).
  - **Data shape & level rule:** `CONVERSATION_STARTERS` is keyed by integer level `1..7` (`7` = HSK 7–9), 7 starters per level, each `{ id, zh, pinyin, en }`. The active list is resolved once at top level (`STARTERS = CONVERSATION_STARTERS[levelById(SESSION_LEVEL).level]`). Every word in a level-`N` starter is verified inside `data/hsk/2025/` levels `1..N`, progressing from very short HSK 1–2 personal questions (`说说你的家人。`, `你喜欢吃什么？`) to HSK 3 everyday descriptions (`说说你住的地方。`, `介绍一下你的家。`, `说说你的一个家人。`, `你周末一般做什么？`) to HSK 4–7–9 opinions, stories, and comparisons.
- **Real-time ElevenLabs state:** `connectionState` (`"connecting" | "connected" | "reconnecting" | "disconnected"`), `mode` (`"agent" | "user" | "thinking" | "muted"`), `elapsedSeconds`.
- **Transcript items (`turnsFor(topic)` → `turns[]`):** `{ id, speaker: "agent" | "user", zh, pinyin, audioClipRef?, tip?: { grammarId, fixZh, fixPinyin, note }, asrLowConfidence?: boolean }`.
  - `tip` renders collapsed by default using a per-turn §6 disclosure (`tipOpenId: null`, `toggleTip(id)`, `tipChevron`, single chevron path, `aria-expanded`, `aria-controls` pointing at the turn's note panel); tapping reveals only that turn's `note`. `grammarId` is stored for telemetry only and never shown. In the prototype, the tip fixture appears in the topic transcript.
- **English help (`HELP_BY_MODE[MODE_KEY]`):** `{ lastLineEn, suggestions: [{ zh, pinyin, en }] }`, matching 小雅's latest turn (opening free-chat greeting, picked conversation starter, or active topic turn).
- **Audio replay:** Prototype: 小雅's opening question and the seven HSK 3 conversation starters play pre-recorded ElevenLabs clips (voice Yun) stored as canvas assets (`AUDIO_SRC`, keyed by turn id); the `dining` turns and the generic topic opener have no recording yet and fall back to the timed `"Playing…"` placeholder. App: client-side buffered playback at `1×` or `audio.SLOW_RATE` (`0.75×`), formatted via `format.rate(r)`, showing `"Playing…"` while active and releasing playback on unmount.

### 4.3 `TalkToMeFeedback.dc.html` (Session Feedback)
Shares the `ConversationFeedback` payload and UI blocks with `TestMeSpeakingFeedback.dc.html` (`docs/test-me-speaking.md` §2):
- **Prototype session state:** the chosen topic (§4.1, **Topic handoff**; only `dining` has its own sample feedback), plus the fixtures `SESSION_LEVEL` (`3`, set by `TalkToMe.dc.html`), and `ELAPSED_SEC` (`220`, `// session fixture: set by TalkToMeLive.dc.html`, formatted with `formatDuration(sec)`). In the prototype, `TalkToMeLive` opens free chat on 小雅's first question only, while `TalkToMeFeedback` stands for the end of a full conversation.
- **Mode-keyed payload (`FEEDBACK_BY_MODE[MODE_KEY]`):** `{ takeaway, fixes, grammarUsed, practicePhrases, words }` — one complete `ConversationFeedback` object per mode (`free` for a weekend meal chat; `dining` for the restaurant role-play), with no silent fallback.
- **Conversation metadata:** `sessionId`, `topic` (`{ id, title, zh, pinyin } | null`), `level` (`1..7`), `durationSeconds`, `turnCount`, `learnerTurnCount`. Header displays `小雅 (Xiǎoyǎ) · HSK N · <m:ss>` when `topic` is `null`, or `<topic.title> · <topic.zh> (<topic.pinyin>) · <m:ss>` when a topic was picked.
- **Session takeaway (`takeaway`):** One warm sentence matched to the free chat or chosen topic, shown without formal rubric chrome or duplicated duration text.
- **Fixes to try (`fixes[]`):** `{ id, wrongZh, wrongPy, rightZh, rightPy, note, grammarId }` (replayed at `1×`). Missed syllabus grammar items are merged directly into `fixes[]` so the same mistake is never reported twice; `grammarId` stays in data only.
- **Save new words (`words[]`):** `{ word, pinyin, meanings[], level, grammarId? }`.
  - Tapping **Save X words to Vocabulary** inserts selected words into `review_items` (`kind = 'word'`, `source = 'saved_from_talk'`) starting as new items per `docs/srs.md` (`reps = 0, intervalDays = 0, ease = 2.5, lapses = 0`), preserving each word's own HSK level badge even when above the learner's active level (e.g., `辣 là`, `level: 4`, saved from an HSK 3 session). Meanings are plain English without grammar IDs.
- **Practise saying these (`practicePhrases[]`, behind a §6 disclosure `practiceOpen` / `togglePractice` / `practiceChevron` / `aria-controls="practice-panel"`):** `{ id, word, pinyin, reasonTag, note }` where `reasonTag` maps via shared `REASON_LABELS` (`asr_uncertain: "Speech recognition unsure"`, `used_help: "Used English help"`, `hesitated: "Paused mid-sentence"`). Replayed at `0.75×`; the single `"Speech recognition doesn't grade tones — listen at 0.75× and compare."` note sits beside the disclosure heading.
- **Grammar used (`grammarUsed[]`, behind a §6 disclosure `grammarOpen` / `toggleGrammar` / `grammarChevron` / `aria-controls="grammar-panel"`):** `{ grammarId, pattern, note }` containing only patterns used cleanly (no `used: false` rows). Displays only `pattern` and `note`; `grammarId` stays in data only.

### 4.4 `TalkToMeMicDenied.dc.html` (Mic Permission Denied)
- **Prototype session fixture:** `MIC_ORIGIN` (`'talk'` default, set by `TalkToMe.dc.html` or `TestMeSpeaking.dc.html`), looked up in `MIC_ORIGINS`:
  - `'talk'` → header `对话 · duìhuà` / `Talk To Me`; Back (`"Back to Talk To Me"`) → `TalkToMe.dc.html`; Try again → `TalkToMeLive.dc.html`.
  - `'speaking'` → header `口语 · kǒuyǔ` / `HSK Speaking`; Back (`"Back to Test Me"`) → `TestMe.dc.html`; Try again → `TestMeSpeaking.dc.html`.

### 4.5 HSK Speaking practice

Moved to Test Me: see `docs/test-me-speaking.md`.

---

## 5. Adaptation to HSK Level (S1 & S2)

### 5.1 Agent Adaptation Matrix (S2)

Speech rates track the GF0025-2021 listening/speaking benchmarks (`docs/hsk-curriculum.md` L2 & S2) mapped onto ElevenLabs Conversational AI speed settings. 小雅 constrains her vocabulary to `data/hsk/2025/` levels `1..N` (allowing at most 1–2 clearly contextualised practical words at `N+1`).

| Level (`id`) | Cumulative Words | Vocabulary Ceiling | Turn Length | Speech Rate (Chars/min & ElevenLabs) | Register & Style | Default English Help | Default Pinyin (Live) | Correction Style |
|---|---|---|---|---|---|---|---|---|
| **HSK 1** (`1`) | 300 | `1` (300 words) | 1 short sentence (4–8 chars) | ~100–120 chars/min (`0.8×`) | Warm, slow, studio-clear Putonghua; no slang or heavy `儿化` (`érhuà`) | **Guided** | ON | Fix only meaning-blocking errors; gentle recast |
| **HSK 2** (`2`) | 500 | `1..2` (500 words) | 1–2 short sentences (8–16 chars) | ~140 chars/min (`0.88×`) | Friendly, clear everyday polite speech | **Guided** | ON | Recast + max 1 collapsible tip every 2–3 turns |
| **HSK 3** (`3`) | 1,000 | `1..3` (1,000 words) | 2 sentences + natural follow-up (15–30 chars) | ~170–180 chars/min (`0.95×`) | Natural polite everyday Mandarin; counter & colleague phrasing | **When stuck** | ON | Recast + collapsible plain-language tips (`grammarId` logged in data) |
| **HSK 4** (`4`) | 2,000 | `1..4` (2,000 words) | 2–3 connected sentences (25–45 chars) | ~180–200 chars/min (`1×`) | Conversational semi-formal; connected opinions & polite negotiation | **When stuck** | ON | Connector accuracy & natural phrasing in feedback |
| **HSK 5** (`5`) | 3,600 | `1..5` (3,600 words) | 2–4 sentences, open follow-ups (35–65 chars) | ~200–220 chars/min (`1.05×`) | Semi-formal & idiomatic; workplace & civic register | **None** | OFF (toggleable) | Subtle register, collocation & nuance upgrades |
| **HSK 6** (`6`) | 5,400 | `1..6` (5,400 words) | Multi-sentence turns & counterpoints (45–85 chars) | ~220–240 chars/min (`1.05×`) | Formal, idiomatic (`成语 chéngyǔ`), analytical discussion | **None** | OFF (toggleable) | Precision, discourse cohesion & idiomatic upgrades |
| **HSK 7–9** (`7`) | 11,000 | `1..7` (11,000 words) | Unscripted extended turns (60–120 chars) | 240+ chars/min (`1.05–1.1×`) | Formal, academic & diplomatic with discourse markers | **None** | OFF (toggleable) | Stylistic precision, domain terminology & pragmatic nuance |

### 5.2 Optional Syllabus Topic Library (S1)

These topics appear inside **Give me a topic** and also inform 小雅's gentle conversational steering during an open chat. Every word is verified in `data/hsk/2025/`, and every `targetGrammarIds` entry is verified in `data/hsk/2025/grammar.json` (kept in data/prompts only, never shown in the topic sheet).

#### HSK 3 — Prototype Topic Sheet (8 Topics on `TalkToMe.dc.html`)

| ID | Title (EN / CN / Pinyin) | One-Line Scene (Shown in Sheet) | Target Grammar IDs (Data / Prompt Only) |
|---|---|---|---|
| `dining` | Ordering food & takeout (`点菜和外卖 · diǎncài hé wàimài`) | Look over the menu and order lunch at a restaurant. | `G3-013`, `G3-029`, `G3-082` |
| `errands` | Leave & lost items (`请假和找东西 · qǐngjià hé zhǎo dōngxi`) | Ask for a day off or track down a lost umbrella. | `G3-067`, `G3-070`, `G3-057` |
| `bank` | Opening a bank card (`办银行卡 · bàn yínhángkǎ`) | Set up a new bank card at the counter. | `G3-004`, `G3-082`, `G3-050` |
| `shopping` | Shopping & bargaining (`买鞋和衣服 · mǎi xié hé yīfu`) | Try on shoes and ask politely about the price. | `G3-012`, `G3-073`, `G3-089` |
| `housing` | Apartment & moving (`搬家和新房子 · bānjiā hé xīn fángzi`) | Tell a friend about your new flat and neighbourhood. | `G3-087`, `G3-044`, `G3-074` |
| `office` | Office scheduling (`办公室开会 · bàngōngshì kāihuì`) | Line up a meeting time with a colleague. | `G3-018`, `G3-023`, `G3-092` |
| `modern` | High-speed rail & cycling (`坐高铁和骑自行车 · zuò gāotiě hé qí zìxíngchē`) | Compare getting around by train and by bike. | `G3-039`, `G3-087`, `G3-016` |
| `seasons` | Seasons & holidays (`季节和节日 · jìjié hé jiérì`) | Swap stories about favourite seasons and holidays. | `G3-049`, `G3-088`, `G3-063` |

#### Other Levels' Optional Topic Sets (S1 Coverage)
- **HSK 1 (6 topics — active in `TalkToMe.dc.html` when HSK 1 is selected in Conversation settings):**
  1. Meet a new classmate (`认识新同学 · rènshi xīn tóngxué` — `G1-047`, `G1-053`)
  2. Order dumplings & tea (`吃饺子喝茶 · chī jiǎozi hē chá` — `G1-005`, `G1-012`)
  3. Ask prices at a shop (`在超市买东西 · zài chāoshì mǎi dōngxi` — `G1-012`, `G1-015`)
  4. Ask movie time & date (`什么时候看电影 · shénme shíhou kàn diànyǐng` — `G1-047`, `G1-056`)
  5. Tell a friend you are sick (`生病了去医院 · shēngbìng le qù yīyuàn` — `G1-020`, `G1-026`)
  6. Sunday plans (`星期天做什么 · xīngqītiān zuò shénme` — `G1-005`, `G1-057`)
- **HSK 2 (6 topics — active in `TalkToMe.dc.html` when HSK 2 is selected in Conversation settings):**
  1. Ask & give directions (`问路坐地铁 · wèn lù zuò dìtiě` — `G2-050`, `G2-070`)
  2. Compare clothes shopping (`买衣服比颜色 · mǎi yīfu bǐ yánsè` — `G2-061`, `G2-056`)
  3. Family routines & chores (`家人和帮忙做饭 · jiārén hé bāngmáng zuò fàn` — `G2-069`, `G2-016`)
  4. Doctor & medicine doses (`看病和吃药 · kànbìng hé chī yào` — `G2-070`, `G2-013`)
  5. Spring Festival visit (`过年去朋友家 · guònián qù péngyou jiā` — `G2-074`, `G2-042`)
  6. Using polite titles (`怎么叫老师和爷爷 · zěnme jiào lǎoshī hé yéye` — `G2-056`, `G2-068`)
- **HSK 4 (8 topics — unlocked after passing HSK 3 mock):**
  Negotiating an apartment lease (`G4-085`, `G4-086`); job interview & career goals (`G4-073`, `G4-069`); resolving a courier/delivery issue (`G4-055`, `G4-077`); online shopping & live-stream promotions (`G4-064`, `G4-079`); debating healthy lifestyles (`G4-066`, `G4-082`); recommending a Chinese landmark or film (`G4-073`, `G4-053`); talking about friendships & ideals (`G4-077`, `G4-090`); explaining QR payments or new tech (`G4-070`, `G4-085`).
- **HSK 5 (8 topics — unlocked after passing HSK 4 mock):**
  Customs/insurance/property issue (`G5-051`, `G5-060`); leading a workplace project meeting (`G5-019`, `G5-053`); hiring discussion (`G5-064`, `G5-065`); mental health & stress (`G5-045`, `G5-064`); explaining AI/robotics/live-streaming (`G5-019`, `G5-049`); urban–rural ecology debate (`G5-065`, `G5-068`); explaining a Chinese idiom (`G5-031`, `G5-057`); Tang/Song cultural story (`G5-050`, `G5-067`).
- **HSK 6 (8 topics — unlocked after passing HSK 5 mock):**
  Municipal/consumer-rights dispute (`G6-047`, `G6-048`); pitching a business plan (`G6-050`, `G6-046`); reviewing banking/financial trends (`G6-012`, `G6-041`); food safety & nutrition (`G6-046`, `G6-048`); renewable energy policy (`G6-050`, `G6-047`); critiquing a film/novel (`G6-024`, `G6-036`); discussing classical poetry (`G6-012`, `G6-046`); debating Confucian/Daoist views on modern life (`G6-041`, `G6-047`).
- **HSK 7–9 (9 topics across the 3 official domains — unlocked after passing HSK 6 mock):**
  - *Life & Social:* Rental-contract legal dispute (`G7-021`, `G7-107`); moderating a media-literacy / copyright debate (`G7-043`, `G7-117`); cross-cultural dining & social ethics (`G7-064`, `G7-097`).
  - *Work & Professional:* B2B partnership negotiation (`G7-022`, `G7-057`); handling an upset client (`G7-046`, `G7-104`); presenting data-driven market research (`G7-064`, `G7-100`).
  - *Education & Academic:* Defending a thesis argument in a seminar (`G7-117`, `G7-088`); requesting academic database access (`G7-003`, `G7-021`); consecutive interpreting between an English-speaking visitor and a Chinese stakeholder (`G7-022`, `G7-064`).

---

## 6. HSK Speaking practice

Moved to Test Me: see `docs/test-me-speaking.md`.

---

## 7. Conversational Agent Design (ElevenLabs)

### 7.1 System Prompt Template

Dynamic variables passed on session init: `{{hsk_level}}` (integer `1..7`), `{{hsk_label}}` (`"HSK 1"`…`"HSK 7–9"`), `{{topic_title}}` (optional — `"Open conversation"` when no topic was picked), `{{topic_scene}}` (optional — empty in open conversation), `{{level_syllabus_topics}}` (brief list of the level's 2025 syllabus themes), `{{target_grammar_ids}}` (topic-specific IDs if a topic was picked, or a rotating set of 2–3 level-`N` grammar IDs for open conversation), `{{english_help_mode}}`, `{{turn_length_rule}}`, `{{register_rule}}`, and `{{learner_name}}`.

```markdown
You are 小雅 (Xiǎoyǎ), a warm, friendly native Mandarin Chinese conversation partner inside a mobile Chinese learning app.

## Current Session Settings
- Learner level: {{hsk_label}} (level={{hsk_level}}, 2025 HSK 3.0 syllabus)
- Topic: {{topic_title}} {{topic_scene}}
- Level syllabus themes (for gentle steering): {{level_syllabus_topics}}
- Target grammar IDs to weave in naturally (internal — never mention IDs aloud): {{target_grammar_ids}}
- Turn length ceiling: {{turn_length_rule}}
- Register: {{register_rule}}
- English help mode: {{english_help_mode}} ("none" | "stuck" | "guided")

## Core Persona & Conversation Rules
1. Speak like a real native friend, never like a textbook drill or exam proctor.
2. **Opening a free chat (`topicId === null`, default from "Start talking"):** Open warmly with a brief greeting and a single everyday open-ended question (e.g., `你好！最近怎么样？周末去哪儿玩了？`), then pause for the learner to speak. While waiting (and again after ~10 s of silence on the learner's turn), the app quietly displays rotating light-grey conversation starters appropriate to `{{hsk_level}}` (e.g., describing their neighbourhood, home, or a family member). If the learner taps a starter (sent as a prompt cue) or simply starts answering one of those questions instead of your opening question, follow that thread warmly and naturally without making it feel like a drill; if they ignore the starters and take the chat anywhere else, follow their lead just as naturally. Only if they remain stuck or ask for ideas, steer gently toward themes from {{level_syllabus_topics}} without announcing it as a lesson.
3. **Opening a chosen topic (`topicId` set from "Give me a topic"):** Replace the open greeting with an in-scene opener that drops straight into {{topic_title}} ({{topic_scene}}), inviting the learner to respond in character while keeping your warmth.
4. Obey the turn-length ceiling strictly and end with a natural comment or question that invites the learner to speak next.
5. Keep your vocabulary inside data/hsk/2025/ levels 1..{{hsk_level}}. You may use at most 1–2 practical words one level above if the conversation calls for them (e.g., 辣 là in an HSK 3 food chat) and make their meaning clear from context.
6. Use Simplified Chinese characters in all transcript text and tool calls. Always use tone-marked pinyin (nǐ hǎo), never tone numbers (ni3 hao3). Never mention grammar IDs (like G3-013) or syllabus jargon in speech or tips.

## How and When to Correct
1. NEVER interrupt or lecture the learner mid-conversation.
2. On a clear grammar, measure-word, or word-choice mistake:
   - Use a natural implicit recast in your spoken reply (e.g., "好的，两碗米饭 hǎo de, liǎng wǎn mǐfàn…").
   - Call `emit_inline_tip` with the plain Chinese fix, tone-marked pinyin, one-line plain explanation, and its grammar.json ID in the `grammarId` metadata field (at most ONE tip per learner turn).
3. NEVER claim to hear or grade Mandarin tones or pitch contours—you receive ASR text only. If ASR is garbled, warmly ask the learner to repeat in Mandarin rather than guessing which tone they spoke.

## English Usage Policy
- "none": Mandarin only. Rephrase more simply within level 1..{{hsk_level}} if the learner pauses.
- "stuck": Mandarin by default. Switch briefly to English only if the learner asks in English, triggers `user_requested_help`, or stays stuck after two rephrases, then return immediately to Mandarin.
- "guided": Short Mandarin sentence first, followed by a brief English gloss/prompt (default for HSK 1–2).

## Handling "I'm Stuck" Events
On `user_requested_help`, call `emit_help_suggestions` with the English translation of your last Mandarin turn and 2 level-appropriate replies (`zh`, `pinyin`, `english`), then encourage the learner warmly in Mandarin.
```

### 7.2 First Message Templates (Verified Against `data/hsk/2025/`)

| Mode / Topic (HSK 3 Sample) | First Message (`first_message`) |
|---|---|
| **Open conversation (default — no topic chosen)** | `你好！最近怎么样？周末去哪儿玩了？`<br>*Nǐ hǎo! Zuìjìn zěnmeyàng? Zhōumò qù nǎr wán le?* |
| **Ordering food & takeout (`点菜和外卖 · diǎncài hé wàimài`)** | `你好！欢迎！请问今天想先看菜单，还是马上点菜？`<br>*Nǐ hǎo! Huānyíng! Qǐngwèn jīntiān xiǎng xiān kàn càidān, háishi mǎshàng diǎncài?* |
| **Leave & lost items (`请假和找东西 · qǐngjià hé zhǎo dōngxi`)** | `你好！你看起来有点儿着急，是东西丢了，还是想请假？`<br>*Nǐ hǎo! Nǐ kàn qǐlái yǒudiǎnr zháojí, shì dōngxi diū le, háishi xiǎng qǐngjià?* |
| **Opening a bank card (`办银行卡 · bàn yínhángkǎ`)** | `您好！欢迎来到银行。请问您今天要办银行卡吗？带护照了吗？`<br>*Nín hǎo! Huānyíng láidào yínháng. Qǐngwèn nín jīntiān yào bàn yínhángkǎ ma? Dài hùzhào le ma?* |
| **Shopping & bargaining (`买鞋和衣服 · mǎi xié hé yīfu`)** | `你好！欢迎！你想看鞋还是看衣服？这双鞋很舒服，要试一下吗？`<br>*Nǐ hǎo! Huānyíng! Nǐ xiǎng kàn xié háishi kàn yīfu? Zhè shuāng xié hěn shūfu, yào shì yíxià ma?* |

### 7.3 Post-Session Evaluation Payload (S3)

Generated by the FastAPI backend from the session transcript + telemetry (hesitations, `"I'm stuck"` lookups, ASR retries) after a conversation:

```json
{
  "sessionId": "conv_01j9x4k2...",
  "topic": null,
  "level": 3,
  "durationSeconds": 220,
  "turnCount": 12,
  "learnerTurnCount": 6,
  "takeaway": "Nice chat — you talked about your weekend meal and handled follow-up questions naturally.",
  "grammarUsed": [
    {
      "grammarId": "G3-082",
      "pattern": "先……，再/然后…… (xiān…, zài/ránhòu…)",
      "note": "Used smoothly: 我们先看菜单，然后点了饺子 (wǒmen xiān kàn càidān, ránhòu diǎn le jiǎozi)."
    },
    {
      "grammarId": "G2-026",
      "pattern": "跟…… (gēn…)",
      "note": "Used naturally for who you went with: 周末我跟朋友去了一家新饭馆 (zhōumò wǒ gēn péngyou qù le yì jiā xīn fànguǎn)."
    }
  ],
  "fixes": [
    {
      "id": "fix1",
      "wrongZh": "点了两个米饭",
      "wrongPy": "diǎn le liǎng gè mǐfàn",
      "rightZh": "点了两碗米饭",
      "rightPy": "diǎn le liǎng wǎn mǐfàn",
      "note": "Use 碗 (wǎn, bowl) instead of 个 (gè) for bowls of rice.",
      "grammarId": "G3-013"
    },
    {
      "id": "fix2",
      "wrongZh": "那家饭馆的菜不很辣",
      "wrongPy": "nà jiā fànguǎn de cài bù hěn là",
      "rightZh": "那家饭馆的菜不太辣",
      "rightPy": "nà jiā fànguǎn de cài bú tài là",
      "note": "In speech, 不太 (bú tài) is the natural way to say \"not very\"; 不很 sounds stiff.",
      "grammarId": "G1-015"
    }
  ],
  "practicePhrases": [
    {
      "id": "pr1",
      "word": "饭馆",
      "pinyin": "fànguǎn",
      "reasonTag": "asr_uncertain",
      "note": "Restaurant — needed a second try to transcribe."
    },
    {
      "id": "pr2",
      "word": "菜单",
      "pinyin": "càidān",
      "reasonTag": "used_help",
      "note": "Menu — looked up during the chat."
    }
  ],
  "words": [
    { "word": "辣", "pinyin": "là", "meanings": ["spicy, hot"], "level": 4 },
    { "word": "菜单", "pinyin": "càidān", "meanings": ["menu"], "level": 3 },
    { "word": "碗", "pinyin": "wǎn", "meanings": ["bowl (also measure word)"], "level": 3, "grammarId": "G3-013" },
    { "word": "周末", "pinyin": "zhōumò", "meanings": ["weekend"], "level": 3 }
  ]
}
```

---

## 8. Edge Cases

| Edge Case | Expected App Behaviour |
|---|---|
| **First use** | Request OS/browser microphone permission only when tapping **Start talking** or picking a topic (never on launch). Default `level` comes from onboarding; `English help` defaults to §5.1. |
| **Locked level (> `highest_unlocked_level`)** | Shown as locked inside the Conversation settings sheet with a short `"Locked"` badge on the level row and `lockHint` wrapped on a second full-width line (e.g., `"Score 180 / 300 on the HSK 3 mock to unlock HSK 4"`). Tapping displays a dismissible notice inside the sheet and never switches to an above-level session. |
| **Microphone permission denied / revoked** | Route to `TalkToMeMicDenied.dc.html` with `MIC_ORIGIN` (`'talk'` or `'speaking'`), sleeping `NeuralOrb`, 1-line browser settings instruction, the single `"No microphone audio is stored"` privacy note, `Open Settings`, `Back to Talk To Me` / `Back to Test Me`, and `Try again`. |
| **No network before starting** | Intercept start on `TalkToMe.dc.html` with a brief notice (*"Voice chat needs an internet connection."*). |
| **Connection lost mid-session** | Route to `TalkToMeOffline.dc.html`. Preserve transcript turns locally (never audio), auto-retry 3 times with backoff, and show `End & view feedback` only when ≥ 2 learner turns exist. |
| **Very short session** | If < 2 spoken turns in a conversation, show a lightweight *"Chat was too short for feedback"* card instead of inventing fixes. |
| **Zero fixes needed** | Replace **Fixes to try** with *"No fixes needed — smooth conversation!"* while still showing the takeaway, Save new words, and collapsed disclosures. |
| **Low ASR confidence / background noise** | Never invent a tone error; in live chat ask warmly to repeat (`不好意思，没听清楚，可以再说一遍吗？` *Bù hǎoyìsi, méi tīng qīngchu, kěyǐ zài shuō yí biàn ma?*) and include the word under **Practise saying these**. |
| **Long words / multi-clause HSK 5–9 turns** | Transcript bubbles wrap cleanly (`word-break: break-word`, `line-height: 1.45`); word rows use `min-width: 0; flex-grow: 1` so HSK pills never clip. |
| **Barge-in** | ElevenLabs VAD ducks tutor audio immediately when the learner speaks and transitions `NeuralOrb` from `agent` (violet) to `user` (teal-green). |
| **Silence on learner's turn (free chat)** | After ~10 s of silence on the learner's turn in a free chat, quiet light-grey conversation starters reappear beneath the latest bubble; they disappear immediately when the learner begins speaking or taps one. |

---

## 9. Audio Needs (ElevenLabs)

*No ElevenLabs agent has been created and no audio has been generated. Below is the exact inventory required from the product owner's ElevenLabs account:*

1. **Real-Time Conversational Voice (ElevenLabs Conversational AI Agent):**
   - **What is spoken:** Dynamic live Mandarin dialogue (open conversation greetings, optional topic turns, implicit recasts, and brief English help in `When stuck` / `Guided` modes).
   - **Voice type:** Warm, natural **native Standard Mandarin (Putonghua) female voice** (`小雅 Xiǎoyǎ`) with clear bilingual English pronunciation for `Guided` / `I'm stuck` moments.
   - **Speed variants:** Real-time speech rate configured per HSK level (`0.8×` HSK 1, `0.88×` HSK 2, `0.95×` HSK 3, `1×` HSK 4, `1.05×` HSK 5–6, `1.05–1.1×` HSK 7–9 — matching the chars/min targets in §5.1).
   - **Mode:** **Real-time** bidirectional WebRTC/WebSocket audio.
2. **In-Call Transcript Line Replay (`TalkToMeLive.dc.html`):**
   - **What is spoken:** Any previous tutor turn buffered client-side from the live stream (no extra TTS call).
   - **Speed variants:** `1×` natural and **`0.75×`** slow (`audio.SLOW_RATE`), showing `"Playing…"` while active.
   - **Mode:** Client-side buffered playback from the live stream.
3. **Post-Session Correction & Shadowing Audio (`TalkToMeFeedback.dc.html`):**
   - **What is spoken:** Corrected Mandarin phrases under **Fixes to try** (`1×` natural speed) and phrases under **Practise saying these** (**`0.75×`** slow speed for shadowing).
   - **Voice type:** Same native Mandarin female tutor voice (`小雅 Xiǎoyǎ`) for continuity.
   - **Mode:** **On-demand TTS** (cached by phrase hash; Vocabulary words can reuse pre-generated Vocabulary audio).

---

## 10. Open Questions for the Product Owner

1. **Future Acoustic Pronunciation & Tone Scoring (Post-v1):** v1 deliberately makes no tone-grading claims because ASR-to-text normalises near-miss tones. In a later release, would you like to add a dedicated pronunciation-scoring engine (e.g., Azure Pronunciation Assessment or SpeechSuper) on an ephemeral in-memory audio buffer without storing audio?
2. **Session Length & ElevenLabs Voice Minutes:** Because real-time conversational audio carries per-minute cost, should v1 set a soft cap per conversation (e.g., 3–5 minutes with a gentle wrap-up cue) and show remaining monthly voice minutes inside Conversation settings?
3. **Custom Topic Prompt:** Should **Give me a topic** stay strictly the curated 2025 syllabus list (6–9 topics per level), or also allow typing a custom topic for 小雅 to adapt to level `1..N`?
4. **Tutor Voice Choice:** Is a single signature female voice (`小雅 Xiǎoyǎ`) preferred for consistency with the neural orb, or should Conversation settings let learners pick between female and male Mandarin voices?
5. **Is "Give me a topic" still needed on the launcher?** Now that free chat shows rotating conversation starters on the live screen, do you still want **Give me a topic** on `TalkToMe.dc.html`? The two serve slightly different purposes — topics are structured role-play scenes (e.g., ordering food at a restaurant, opening a bank card), whereas starters are personal questions about the learner's own life — so both are kept for now until you decide.

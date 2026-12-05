# Talk To Me (`对话 · duìhuà`) — Section Specification

## 1. Purpose

**Talk To Me** is the centrepiece real-time Mandarin voice conversation feature of the app (launched from the animated neural orb in the centre of `Main.dc.html`). It pairs the learner with an ElevenLabs conversational AI tutor that speaks natural Mandarin adapted to the learner's HSK level, gives gentle non-interrupting inline corrections during the chat, helps in English on demand when the learner gets stuck, and finishes every session with actionable feedback (strengths, sentence corrections, tone targets, and new words ready to send to **Vocabulary**).

---

## 2. Learning Method & Why It Works

1. **Comprehensible Input + Output Pushing (i+1):** The tutor constrains vocabulary and grammar mostly to the learner's chosen HSK band while introducing a small number of practical scenario words just above level, encouraging active spoken recall instead of passive recognition.
2. **Implicit Recasting Over Harsh Interruption:** Interrupting a beginner mid-sentence raises anxiety and breaks fluency. During live speech, the tutor uses **conversational recasting** (naturally echoing the corrected form in its reply, e.g., repeating `两碗米饭` after the learner says `两个米饭`) while the UI quietly attaches a compact **Gentle tip** card below the learner's bubble. Deeper explanations wait until the post-session feedback screen.
3. **Scaffolded L1 Fallback ("I'm stuck"):** Having a low-friction escape hatch (`I'm stuck · English`) lowers speaking anxiety without turning the whole chat into English. Learners stay in Mandarin by default and pull in English translations + 2 reply cues only when needed.
4. **Immediate Transfer to Spaced Repetition:** Spoken words vanish quickly if not reviewed. Surfacing 2–5 useful new words from the conversation and letting the learner send them straight to **Vocabulary** closes the loop between spontaneous speaking and long-term retention.
5. **Focused Post-Session Coaching (Not a Wall of Red Ink):** Limiting feedback to 2–3 concrete strengths, the top 2–4 high-impact corrections, and 1–2 specific tone patterns prevents cognitive overload and gives the learner one clear thing to improve next time.

---

## 3. Screens & Navigation Flow

| Screen | File | Purpose | Links Out |
| --- | --- | --- | --- |
| **Setup (Entry)** | `design/TalkToMe.dc.html` | Pick scenario (`点菜`, `自我介绍`, `在咖啡店`, `自由聊天`), verify or adjust HSK level (1–6), choose English help level (`None`, `When stuck`, `Guided`), and start. Carries the animated neural orb from `Main.dc.html`. | Back → `Main.dc.html`<br>Start conversation → `TalkToMeLive.dc.html` (or `TalkToMeMicDenied.dc.html` if mic permission is denied) |
| **Live Conversation** | `design/TalkToMeLive.dc.html` | Real-time voice call. Reactive 3D neural orb shows who is speaking (`Tutor speaking`, `Listening to you`, `Thinking…`, `Microphone muted`). Live transcript with hanzi + toggleable pinyin, non-interrupting inline `Gentle tip` cards, `I'm stuck · English` drawer with last-line translation + 2 reply prompts, Mute & End controls. | Back → `TalkToMe.dc.html`<br>End → `TalkToMeFeedback.dc.html`<br>(On network drop → `TalkToMeOffline.dc.html`) |
| **Post-Session Feedback** | `design/TalkToMeFeedback.dc.html` | Structured review of the finished call: **What went well**, **Mistakes to fix** (crossed-out learner phrase vs corrected Mandarin + pinyin + explanation + audio replay), **Tones to work on** (visual pitch contours + coaching note + slow audio replay), and **New words for Vocabulary** (selectable checklist + send action). | Back / New topic → `TalkToMe.dc.html`<br>Practise again → `TalkToMeLive.dc.html`<br>Done → `Main.dc.html` |
| **Microphone Permission Denied** | `design/TalkToMeMicDenied.dc.html` | Blocking recovery state when OS microphone permission is denied or revoked. Dimmed sleeping orb with crossed-out mic badge, privacy reassurance, 3-step OS Settings instructions, `Open Settings` CTA, and `Try again`. | Back / Back to setup → `TalkToMe.dc.html`<br>Try again → `TalkToMeLive.dc.html` |
| **Connection Lost** | `design/TalkToMeOffline.dc.html` | Mid-session network interruption state. Paused amber-pulsing orb with auto-retry status, visible **Last saved turn** confirmation so the learner trusts their progress is kept, `Reconnect now`, and `End & view feedback so far`. | Back / Cancel → `TalkToMe.dc.html`<br>Reconnect now → `TalkToMeLive.dc.html`<br>End & view feedback → `TalkToMeFeedback.dc.html` |

### Navigation Diagram

```text
Main.dc.html (Centre Neural Orb)
   │
   ▼
TalkToMe.dc.html (Setup) ──[mic denied]──▶ TalkToMeMicDenied.dc.html
   │                                              │
   │ [mic granted]                                │ [permission granted -> Try again]
   ▼                                              ▼
TalkToMeLive.dc.html ◀────────────────────────────┘
   │            ▲
   │ [offline]  │ [Reconnect now]
   ▼            │
TalkToMeOffline.dc.html ──[End & view feedback]──┐
   │                                             │
   │ [End button on Live]                        ▼
   └────────────────────────────────────▶ TalkToMeFeedback.dc.html
                                                 │
                                    ┌────────────┼────────────┐
                                    ▼            ▼            ▼
                             TalkToMe.dc.html  Live       Main.dc.html
                             (New topic)    (Again)       (Done)
```

---

## 4. Data Requirements by Screen

### 4.1 `TalkToMe.dc.html` (Setup)
- **User profile (local store / global state):**
  - `user.hskLevel` (`1..6`, default from onboarding, overridable per session).
  - `user.lastEnglishHelpMode` (`"none" | "stuck" | "guided"` — defaults by HSK if unset).
  - `user.showPinyinDefault` (`boolean` — defaults `true` for HSK 1–4, `false` for HSK 5–6).
- **Scenario catalogue (local static config / CMS):**
  - `id`, `titleEn`, `titleZh`, `pinyin`, `subtitleEn`, `recommendedMinHsk`, `agentContextPrompt`, `firstMessagesByHsk`.

### 4.2 `TalkToMeLive.dc.html` (Live Conversation)
- **Session config (passed from Setup):** `sessionId`, `scenarioId`, `hskLevel`, `englishHelpMode`, `showPinyin`.
- **Real-time ElevenLabs session state:**
  - `connectionState`: `"connecting" | "connected" | "reconnecting" | "disconnected"`
  - `voiceState`: `"agent" | "user" | "thinking" | "muted"`
  - `inputVolumeLevel` / `outputVolumeLevel` (`0..1`, drives orb pulse intensity and radius breathing)
  - `elapsedSeconds` (`number`)
- **Live transcript items (`turns[]`):**
  - `turnId`, `speaker` (`"agent" | "user"`), `hanzi`, `pinyin` (tone-marked, generated client-side or returned by backend/agent tool), `englishTranslation` (lazy-loaded or pre-attached for `"I'm stuck"`), `audioClipRef` (local buffer or cached TTS clip for replay), `inlineTip` (optional `{ category, correctedHanzi, correctedPinyin, explanationEn }`).
- **Help drawer payload (on `"I'm stuck"`):**
  - `lastAgentTurnEnglish` (`string`)
  - `suggestedReplies[]`: 2 objects `{ hanzi, pinyin, english }` contextually generated from the latest tutor turn.

### 4.3 `TalkToMeFeedback.dc.html` (Post-Session Feedback)
- **Session metadata:** `sessionId`, `scenarioTitleEn`, `scenarioTitleZh`, `scenarioPinyin`, `durationSeconds`, `hskLevel`, `turnCount`.
- **Structured evaluation payload (from post-session analysis — see Section 6.3):**
  - `strengths[]`: `{ title, detailWithHanziPinyin }`
  - `corrections[]`: `{ learnerHanzi, learnerPinyin, correctedHanzi, correctedPinyin, explanationEn, category, ttsAudioKey }`
  - `toneTargets[]`: `{ hanzi, pinyin, toneNumbersForContourSvg, englishMeaning, coachingNote, ttsAudioKey }`
  - `newWords[]`: `{ hanzi, pinyin, englishMeaning, hskTag, alreadyInVocabulary, selectedByDefault }`
- **Vocabulary integration write action:**
  - Sending selected `newWords[]` dispatches an `addWordsToVocabulary(words[])` action into the shared app Vocabulary store (deduplicating words already saved).

### 4.4 `TalkToMeMicDenied.dc.html` & `TalkToMeOffline.dc.html`
- **Mic Denied:** `osPlatform` (`"ios" | "android"`) to adjust Settings path wording; `permissionStatus` (`"denied" | "restricted"`).
- **Connection Lost:** `retryAttempt` (`1..3`), `isRetrying` (`boolean`), `savedTurnsCount` (`number`), `lastSavedTurn` (`{ hanzi, pinyin }`), `hasEnoughDataForFeedback` (`boolean` — true if learner completed ≥ 2 spoken turns).

---

## 5. Adaptation to HSK Level

| HSK Level | Vocabulary & Grammar Scope | Speech Pace & Turn Length | Default English Help | Default Pinyin in Transcript | Correction Style |
| --- | --- | --- | --- | --- | --- |
| **HSK 1** | ~150 core words; basic SVO, `是`, `有`, `想`, `要`, numbers | Slow (`0.80×`), very clear articulation; 1 short sentence (4–8 chars) | **Guided** | ON | Only fix meaning-blocking errors; heavy encouragement; gentle recast |
| **HSK 2** | ~300 words; time words, simple `了`, measure words (`个`, `杯`) | Gentle (`0.88×`); 1–2 short sentences | **Guided** | ON | Recast + 1 gentle inline tip every 2–3 turns max |
| **HSK 3** | ~600 words; `把`, comparisons (`比`), common measure words (`碗`, `盘`, `份`) | Natural (`0.95×`); 2 sentences with natural follow-ups | **When stuck** | ON | Recast + inline tips for grammar/measure words; tone notes in summary |
| **HSK 4** | ~1,200 words; connectors (`虽然…但是`, `如果…就`), everyday expressions | Natural (`1.0×`); 2–3 sentences, open-ended questions | **When stuck** | ON | Naturalness & phrasing tips + tone combinations in summary |
| **HSK 5** | ~2,500 words; idioms (`成语`), nuanced register & opinions | Fluent (`1.05×`); free multi-sentence dialogue | **None** | OFF (toggleable) | Subtle register, collocation, and nuance upgrades |
| **HSK 6** | 5,000+ words; unscripted native-style conversation | Native (`1.05–1.1×`); natural idioms & rapid turns | **None** | OFF (toggleable) | Precision, idiomatic style, and subtle prosody/tone flow |

---

## 6. Conversational Agent Design (ElevenLabs)

### 6.1 System Prompt Template

The app initializes the ElevenLabs Conversational AI session with dynamic variables: `{{hsk_level}}`, `{{scenario_title}}`, `{{scenario_context}}`, `{{english_help_mode}}`, and `{{learner_name}}`.

```markdown
You are 小雅 (Xiǎoyǎ), a warm, patient, native Mandarin Chinese conversation tutor inside a mobile Chinese learning app.

## Current Session Settings
- Learner HSK level: HSK {{hsk_level}}
- Scenario: {{scenario_title}} — {{scenario_context}}
- English help mode: {{english_help_mode}} ("none" | "stuck" | "guided")

## Core Persona & Conversation Rules
1. Stay in character for the scenario (e.g., friendly restaurant server for Ordering food, warm friend for Free chat) while keeping your tutor warmth.
2. Keep every spoken turn concise (1–2 sentences for HSK 1–3; 2–3 sentences for HSK 4–6) and always end with a natural prompt or question that invites the learner to speak next.
3. Match your vocabulary, grammar, and speaking pace strictly to HSK {{hsk_level}}:
   - HSK 1–2: Use very simple high-frequency words, short sentences, and clear enunciation. Avoid regional slang or heavy erhua (儿化).
   - HSK 3–4: Use natural everyday Mandarin at a comfortable pace. Introduce at most 1–2 useful scenario words slightly above level and make their meaning obvious from context.
   - HSK 5–6: Speak naturally with nuanced phrasing and idiomatic expressions appropriate to the topic.
4. Use Simplified Chinese characters in all transcript text and tool calls. Never output tone numbers (like "ni3 hao3"); always use proper tone marks (like "nǐ hǎo") when supplying pinyin.

## How and When to Correct
1. NEVER stop the learner mid-sentence or lecture them during the conversation.
2. When the learner makes a clear grammar, measure-word, or word-choice mistake:
   - In your spoken reply, use an **implicit recast**: naturally use the correct phrasing in your response (e.g., if they say "两个米饭", reply "好的，两碗米饭…" warmly without scolding).
   - Call the client tool `emit_inline_tip` with the brief correction so the app can display a quiet, non-interrupting tip card under their message.
   - Emit at most ONE inline tip per learner turn, and skip minor slips if the learner is already hesitating—confidence comes first.
3. Note recurring tone issues silently in your session memory so they appear in the post-session feedback; only mention a tone aloud if a tone error caused genuine misunderstanding (e.g., 买 mǎi vs 卖 mài).

## English Usage Policy
- If `english_help_mode` is `"none"`: Speak ONLY Mandarin. If the learner struggles or pauses, slow down and rephrase using simpler HSK {{hsk_level}} Mandarin words.
- If `english_help_mode` is `"stuck"`: Speak Mandarin by default. Switch briefly to English ONLY when the learner explicitly asks in English, taps the "I'm stuck" trigger (sent as a client event `user_requested_help`), or stays stuck after two rephrases. Give a brief 1-sentence English explanation plus a short Mandarin prompt they can repeat, then return immediately to Mandarin.
- If `english_help_mode` is `"guided"`: Speak a short Mandarin sentence first, followed by a brief, encouraging English gloss or prompt when introducing a new question (especially for HSK 1–2). Always invite the learner to answer in Mandarin.

## Handling "I'm Stuck" Events
When you receive a `user_requested_help` event:
1. Call `emit_help_suggestions` with the English translation of your last Mandarin line and 2 level-appropriate Mandarin replies (hanzi, tone-marked pinyin, English meaning).
2. Speak a short, warm encouragement (e.g., "没关系，慢慢来" / "No worries, take your time") and wait for them to try one of the replies.

## Closing the Session
When the learner says goodbye or the scenario naturally concludes (e.g., after paying the bill), wrap up warmly in Mandarin and tell them they can tap End whenever they are ready to see their feedback.
```

### 6.2 First Message Templates

Sent as the ElevenLabs agent's `first_message` so the conversation starts immediately with zero dead air:

| Scenario | HSK 1–2 (`Guided`) | HSK 3–4 (`When stuck`) | HSK 5–6 (`None`) |
| --- | --- | --- | --- |
| **Ordering food (`点菜`)** | `你好！欢迎光临。你想吃什么？` *(Hi! Welcome. What would you like to eat?)* | `你好！欢迎光临。请问今天想吃点什么？` | `您好，欢迎光临！今天几位？想先看看菜单，还是听听我们的特色菜？` |
| **Introduce yourself (`自我介绍`)** | `你好！我叫小雅。你叫什么名字？` *(Hi! I'm Xiaoya. What's your name?)* | `你好！很高兴认识你，我叫小雅。可以介绍一下你自己吗？` | `你好，很高兴认识你！我是小雅。平时工作还是在读书？聊聊你自己吧。` |
| **At a café (`在咖啡店`)** | `你好！你想喝咖啡还是茶？` *(Hi! Would you like coffee or tea?)* | `你好！请问今天想喝点什么？热饮还是冰的？` | `你好！今天想来点什么？我们新上了桂花拿铁，要不要试试？` |
| **Free chat (`自由聊天`)** | `你好！你今天好吗？` *(Hi! How are you today?)* | `你好呀！今天过得怎么样？最近有什么好玩的事想聊聊吗？` | `嗨，好久不见！最近忙什么呢？今天想聊点什么话题？` |

### 6.3 Data Returned to the App to Build the Feedback Screen

The app uses two complementary channels from ElevenLabs:

1. **Live Client Tools (during the call):**
   - `emit_inline_tip({ turnId, category, learnerHanzi, correctedHanzi, correctedPinyin, explanationEn })` → renders the non-blocking `Gentle tip` card under the learner's bubble on `TalkToMeLive.dc.html`.
   - `emit_help_suggestions({ lastAgentEnglish, suggestions: [{ hanzi, pinyin, english }] })` → populates the `I'm stuck · English` drawer on `TalkToMeLive.dc.html`.

2. **Post-Session Evaluation Payload (after the call ends):**
   Either via ElevenLabs **Post-Call Webhook / Conversation Analysis** (configured with structured data extraction) or a lightweight backend LLM pass over the full ElevenLabs transcript + ASR word-level/pronunciation confidence scores (note: see Open Question #1 regarding acoustic tone scoring!).

```json
{
  "sessionId": "conv_01j9x4k2...",
  "scenario": {
    "id": "order",
    "titleEn": "Ordering food",
    "titleZh": "点菜",
    "pinyin": "diǎncài"
  },
  "hskLevel": 3,
  "durationSeconds": 220,
  "turnCount": 12,
  "status": "completed",
  "strengths": [
    {
      "title": "Polite openings",
      "detail": "Used 你好 (nǐ hǎo) and 请问 (qǐngwèn, excuse me) smoothly."
    },
    {
      "title": "Clear ordering",
      "detail": "Ordered 一份饺子 (yī fèn jiǎozi, one order of dumplings) naturally."
    }
  ],
  "corrections": [
    {
      "category": "measure_word",
      "learnerHanzi": "两个米饭",
      "learnerPinyin": "liǎng gè mǐfàn",
      "correctedHanzi": "两碗米饭",
      "correctedPinyin": "liǎng wǎn mǐfàn",
      "explanationEn": "Use measure word 碗 (wǎn, bowl) for rice instead of 个 (gè)."
    },
    {
      "category": "grammar",
      "learnerHanzi": "我不要很辣",
      "learnerPinyin": "wǒ bùyào hěn là",
      "correctedHanzi": "不要太辣",
      "correctedPinyin": "bùyào tài là",
      "explanationEn": "After 不要 (bùyào, don't want), use 太 (tài, too) for 'not too spicy'."
    }
  ],
  "toneTargets": [
    {
      "hanzi": "饺子",
      "pinyin": "jiǎozi",
      "tonePattern": [3, 0],
      "toneLabel": "3rd + neutral",
      "englishMeaning": "dumplings",
      "coachingNote": "Sounded close to 2nd tone (jiáo). Dip low on 饺 (jiǎo) before light 子 (zi)."
    },
    {
      "hanzi": "菜单",
      "pinyin": "càidān",
      "tonePattern": [4, 1],
      "toneLabel": "4th + 1st",
      "englishMeaning": "menu",
      "coachingNote": "Keep 单 (dān) high and flat after the sharp fall on 菜 (cài)."
    }
  ],
  "newWords": [
    {
      "hanzi": "碗",
      "pinyin": "wǎn",
      "englishMeaning": "bowl (measure word)",
      "hskLevel": 3,
      "alreadyInVocabulary": false
    },
    {
      "hanzi": "菜单",
      "pinyin": "càidān",
      "englishMeaning": "menu",
      "hskLevel": 3,
      "alreadyInVocabulary": false
    },
    {
      "hanzi": "饮料",
      "pinyin": "yǐnliào",
      "englishMeaning": "beverage, drink",
      "hskLevel": 3,
      "alreadyInVocabulary": false
    },
    {
      "hanzi": "辣",
      "pinyin": "là",
      "englishMeaning": "spicy",
      "hskLevel": 4,
      "alreadyInVocabulary": false
    }
  ]
}
```

---

## 7. Edge Cases

| Edge Case | Expected App Behaviour |
| --- | --- |
| **First use** | Before the very first session, show the OS microphone permission prompt only when the learner taps `Start conversation` (not on app launch). Default `hskLevel` comes from onboarding; `English help` auto-selects the recommended level for that HSK band. |
| **Microphone permission denied / revoked** | Route to `TalkToMeMicDenied.dc.html` with a calm muted orb, clear privacy note, step-by-step Settings instructions, `Open Settings` deep-link, and `Try again`. Never silently show an empty live screen. |
| **No network before starting** | If offline on `TalkToMe.dc.html`, disable or intercept `Start conversation` with a clear inline banner ("Talk To Me needs an internet connection for live voice") rather than hanging on a spinner. |
| **Connection lost mid-session** | Transition to `TalkToMeOffline.dc.html`. Freeze timer, preserve all transcript turns locally, auto-retry WebRTC/WebSocket 3 times with backoff, and allow either `Reconnect now` (resuming with conversation context injected) or `End & view feedback so far` (if ≥ 2 learner turns exist; if < 2 turns, hide the feedback button and show `Return to setup`). |
| **Very short session (0–1 learner turns)** | If the learner taps `End` after < 2 spoken turns, show a lightweight "Session too short for full feedback" card on `TalkToMeFeedback.dc.html` with a single `Practise again` CTA instead of hallucinating mistakes or empty cards. |
| **Zero mistakes made (empty corrections state)** | Hide the "Mistakes to fix" error styling and display a celebratory `"No major mistakes this session"` card, while still surfacing 1–2 higher-level phrasing upgrades or new vocabulary words. |
| **All new words already in Vocabulary** | Mark words with `Saved` state and disable duplicate adding, showing `"All words from this chat are already in your Vocabulary"`. |
| **Wrong / garbled speech or heavy background noise** | If ASR confidence is very low or returns noise, the agent does not invent a correction; it warmly asks the learner to repeat in Mandarin (`不好意思，没听清楚，可以再说一遍吗？` — *Bù hǎoyìsi, méi tīng qīngchu, kěyǐ zài shuō yī biàn ma?*) and the UI briefly suggests moving to a quieter spot if this happens twice in a row. |
| **Learner speaks English or freezes in silence** | After ~6 seconds of silence while `Listening to you`, gently highlight the `I'm stuck · English` button with a subtle pulse. If the learner speaks English in `"stuck"` or `"guided"` mode, the tutor acknowledges briefly and models how to say it in Mandarin. |
| **Very long words / sentences (idioms `成语 chéngyǔ` or multi-clause HSK 5–6 turns)** | Transcript bubbles wrap cleanly (`max-width: 88%`, `word-break: break-word`) with generous `line-height: 1.45` so hanzi and tone-marked pinyin never clip or overlap the replay button. Long words in the `New words` checklist wrap cleanly without pushing the HSK pill off-screen (`min-width: 0; flex-grow: 1`). |
| **Barge-in / interrupting the tutor** | ElevenLabs VAD supports barge-in: if the learner starts speaking while the tutor is talking, tutor audio ducks immediately and the orb smoothly transitions from violet (`Tutor speaking`) to teal-cyan (`Listening to you`). |

---

## 8. Audio Needs (ElevenLabs)

*No audio has been generated and no ElevenLabs agent or TTS service has been called. Below is the exact inventory required from the product owner's ElevenLabs account:*

1. **Real-Time Conversational Voice (ElevenLabs Conversational AI Agent):**
   - **What is spoken:** Dynamic live Mandarin dialogue (greetings, scenario turns, implicit recasts, and occasional brief English help in `When stuck` / `Guided` modes).
   - **Voice type:** Warm, natural **native Standard Mandarin (Putonghua) female voice** (persona: 小雅 Xiǎoyǎ) with clean bilingual English pronunciation for `Guided` / `I'm stuck` moments — optionally a second **native Mandarin male voice** if the product owner wants voice choice later.
   - **Speed variants:** Real-time speech rate configured per HSK level (`0.80×` for HSK 1, `0.88×` for HSK 2, `0.95×` for HSK 3, `1.0×` for HSK 4, `1.05×` for HSK 5–6).
   - **Mode:** **Real-time** bidirectional WebRTC/WebSocket audio via ElevenLabs Conversational AI.
2. **In-Call Transcript Line Replay (`TalkToMeLive.dc.html`):**
   - **What is spoken:** Any previous tutor utterance in the live transcript when the learner taps the speaker icon on a bubble.
   - **Voice type:** Same tutor voice (recorded/buffered directly from the live ElevenLabs audio stream on-device, so **no extra TTS call** is needed).
   - **Speed variants:** `1.0×` (default replay) and `0.80×` slow playback on second tap / long-press (handled client-side via audio playback rate or cached stream).
   - **Mode:** Buffered locally from the **real-time** call stream.
3. **Post-Session Correction & Tone Audio (`TalkToMeFeedback.dc.html`):**
   - **What is spoken:**
     - Each corrected Mandarin sentence in **Mistakes to fix** (e.g., `两碗米饭`, `不要太辣`).
     - Each target word/phrase in **Tones to work on** (e.g., `饺子`, `菜单`).
   - **Voice type:** Same native Mandarin female tutor voice for continuity.
   - **Speed variants:**
     - Corrected sentences: **natural speed (`0.95–1.0×`)**.
     - Tone targets: **slow, clear articulation (`0.75–0.80×`)** so pitch contours are unmistakable.
   - **Mode:** **On-demand TTS** (generated when the feedback screen is built, or cached by phrase hash for common HSK words; HSK vocabulary words in `New words` can reuse pre-generated Vocabulary section audio once available).

---

## 9. Open Questions for the Product Owner

1. **Acoustic Tone Evaluation vs Transcript-Only Tone Coaching:** Standard LLM + ASR pipelines transcribe Mandarin to characters and often auto-correct slightly off tones, meaning they cannot reliably tell whether a learner pronounced `饺` as 2nd tone (`jiáo`) instead of 3rd (`jiǎo`). Do you want to pair ElevenLabs with a Mandarin pronunciation/tone assessment model (e.g., Azure Pronunciation Assessment / SpeechSuper / acoustic pitch scoring on the user's audio track) for true acoustic tone feedback, or start with transcript-inferred tone tips (confusions caught by ASR) in v1?
2. **HSK 2.0 (6 levels) vs HSK 3.0 (9 levels):** Existing screens (`Writing.dc.html`) use HSK 1–6 (`HSK 3`), so Talk To Me mirrors HSK 1–6. Should we stay on the HSK 2.0 6-level scale or plan for HSK 3.0 levels 7–9 later?
3. **Session Length & Usage Limits:** Because ElevenLabs real-time voice minutes carry per-minute cost, should we set a soft cap or target length per conversation (e.g., 3–5 minutes with a gentle wrap-up prompt from the tutor) and show remaining daily/monthly voice minutes on `TalkToMe.dc.html`?
4. **Scenario Library & Custom Topics:** Should v1 launch with the 4 core scenarios (`点菜`, `自我介绍`, `在咖啡店`, `自由聊天`), or also include a "Custom topic" text input where learners can type any situation they want to role-play?
5. **Tutor Voice Choice & Gender:** Is a single signature tutor voice (小雅, native Mandarin female) preferred for brand consistency with the neural orb, or should learners be able to pick between a female and male Mandarin voice in Setup?
6. **Vocabulary Deduplication & Spaced Repetition Contract:** When a learner taps `"Send X words to Vocabulary"` on `TalkToMeFeedback.dc.html`, should those words enter the Vocabulary section's **Due today** queue immediately, or go into a dedicated `"From Talk To Me"` deck?

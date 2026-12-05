# Talk To Me (`对话 · duìhuà`) — Section Specification

## 1. Purpose

**Talk To Me** is the centrepiece real-time Mandarin voice conversation feature of the app (launched from the animated neural orb in the centre of `Main.dc.html`). It pairs the learner with an ElevenLabs conversational AI tutor that speaks natural Mandarin adapted to the learner's HSK 3.0 (2025 syllabus) level (`HSK 1–6` and `7–9`), gives gentle non-interrupting inline corrections during the chat, helps in English on demand when the learner gets stuck, and finishes every session with honest, transcript-grounded feedback (strengths, sentence corrections, phrases to practise aloud, and new words ready to save to **Vocabulary**).

v1 makes **no acoustic tone-grading claims**: the planned speech-to-text pipeline transcribes speech to characters and cannot hear pitch contours, so Talk To Me focuses on comprehension, grammar, word choice, natural phrasing, and phrases the learner hesitated on, looked up, or needed to repeat.

---

## 2. Learning Method & Why It Works

1. **Comprehensible Input + Output Pushing (i+1):** The tutor constrains vocabulary and grammar mostly to the learner's chosen HSK 3.0 (2025) band while introducing a small number of practical scenario words just above level, encouraging active spoken recall instead of passive recognition.
2. **Implicit Recasting Over Harsh Interruption:** Interrupting a beginner mid-sentence raises anxiety and breaks fluency. During live speech, the tutor uses **conversational recasting** (naturally echoing the corrected form in its reply, e.g., repeating `两碗米饭 liǎng wǎn mǐfàn` after the learner says `两个米饭 liǎng gè mǐfàn`) while the UI quietly attaches a compact **Gentle tip** card below the learner's bubble. Deeper explanations wait until the post-session feedback screen.
3. **Scaffolded L1 Fallback ("I'm stuck"):** Having a low-friction escape hatch (`I'm stuck · English`) lowers speaking anxiety without turning the whole chat into English. Learners stay in Mandarin by default and pull in English translations + 2 reply cues only when needed.
4. **Immediate Transfer to Spaced Repetition:** Spoken words vanish quickly if not reviewed. Surfacing 2–5 useful new words from the conversation and letting the learner save them straight into **Vocabulary**'s `"Saved"` list closes the loop between spontaneous speaking and long-term retention under the shared spaced-repetition rule (`docs/srs.md`).
5. **Focused Post-Session Coaching (Not a Wall of Red Ink):** Limiting feedback to 2–3 concrete strengths (grounded strictly in what the learner said), the top 2–4 high-impact corrections, and 1–2 phrases to practise aloud prevents cognitive overload and gives the learner clear next steps.

---

## 3. Screens & Navigation Flow

| Screen | File | Purpose | Links Out |
| --- | --- | --- | --- |
| **Setup (Entry)** | `design/TalkToMe.dc.html` | Pick scenario (`点菜 diǎncài`, `自我介绍 zìwǒ jièshào`, `在咖啡店 zài kāfēidiàn`, `自由聊天 zìyóu liáotiān`), verify or adjust HSK 3.0 level (`1, 2, 3, 4, 5, 6, 7–9`) with cumulative word counts, choose English help level (`None`, `When stuck`, `Guided`), and start. Carries the animated neural orb from `Main.dc.html`. | Back → `Main.dc.html`<br>Start conversation → `TalkToMeLive.dc.html` (system routes to `TalkToMeMicDenied.dc.html` if mic permission is refused) |
| **Live Conversation** | `design/TalkToMeLive.dc.html` | Real-time voice call. Reactive 3D neural orb shows who is speaking (`Tutor speaking`, `Listening to you`, `Thinking…`, `Microphone muted`). Live transcript with hanzi + toggleable tone-marked pinyin, replay controls (`1.0×` first tap, `0.80×` second tap, dismissible status banner), non-interrupting inline `Gentle tip` cards, `I'm stuck · English` drawer with last-line translation + 2 reply prompts, Mute & End controls. | Back → `TalkToMe.dc.html`<br>End → `TalkToMeFeedback.dc.html`<br>(System routes to `TalkToMeOffline.dc.html` on network drop) |
| **Post-Session Feedback** | `design/TalkToMeFeedback.dc.html` | Structured review of the finished call: **What went well** (learner's own utterances), **Mistakes to fix** (crossed-out learner phrase vs corrected Mandarin + pinyin + explanation + audio replay), **Practise saying these** (phrases the learner looked up with English help, hesitated on, or that speech recognition struggled with + slow `0.80×` audio replay), and **New words for Vocabulary** (selectable checklist + **Save to Vocabulary** action). | Back / New topic → `TalkToMe.dc.html`<br>Practise again → `TalkToMeLive.dc.html`<br>Done → `Main.dc.html` |
| **Microphone Permission Denied** *(system-triggered)* | `design/TalkToMeMicDenied.dc.html` | Blocking recovery state shown by the app when OS microphone permission is denied or revoked (intentionally has no inbound user link). Dimmed sleeping orb with crossed-out mic badge, privacy reassurance, iOS/Android 3-step Settings instructions, `Open Settings` CTA with dismissible notice, and `Try again`. | Back / Back to setup → `TalkToMe.dc.html`<br>Try again → `TalkToMeLive.dc.html` |
| **Connection Lost** *(system-triggered)* | `design/TalkToMeOffline.dc.html` | Mid-session network interruption state shown by the app when the voice link drops (intentionally has no inbound user link). Paused amber-pulsing orb with auto-retry status, visible **Last saved turn** confirmation (`5 turns kept`, including 2 learner turns), `Reconnect now`, and `End & view feedback so far` (shown only when ≥ 2 learner turns exist). | Back / Cancel → `TalkToMe.dc.html`<br>Reconnect now → `TalkToMeLive.dc.html`<br>End & view feedback → `TalkToMeFeedback.dc.html` |

### Navigation Diagram

```text
Main.dc.html (Centre Neural Orb)
   │
   ▼
TalkToMe.dc.html (Setup) ──[system: mic denied]──▶ TalkToMeMicDenied.dc.html
   │                                                       │
   │ [mic granted]                                         │ [permission granted -> Try again]
   ▼                                                       ▼
TalkToMeLive.dc.html ◀─────────────────────────────────────┘
   │                  ▲
   │ [system: offline]│ [Reconnect now]
   ▼                  │
TalkToMeOffline.dc.html ──[End & view feedback (>=2 learner turns)]──┐
   │                                                                 │
   │ [End button on Live]                                            ▼
   └────────────────────────────────────────────────────▶ TalkToMeFeedback.dc.html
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
  - `user.hskLevel` (`"1" | "2" | "3" | "4" | "5" | "6" | "7–9"`, default from onboarding, overridable per session).
  - `user.lastEnglishHelpMode` (`"none" | "stuck" | "guided"` — defaults by HSK if unset).
  - `user.showPinyinDefault` (`boolean` — defaults `true` for HSK 1–4, `false` for HSK 5–6 and 7–9).
- **Scenario catalogue (local static config / CMS):**
  - `id`, `titleEn`, `titleZh`, `pinyin`, `subtitleEn`, `agentContextPrompt`, `firstMessagesByBand` (keyed by `"1-2" | "3-4" | "5-6" | "7-9"`).

### 4.2 `TalkToMeLive.dc.html` (Live Conversation)
- **Session config (passed from Setup):** `sessionId`, `scenarioId`, `hskLevel`, `englishHelpMode`, `showPinyin`.
- **Real-time ElevenLabs session state:**
  - `connectionState`: `"connecting" | "connected" | "reconnecting" | "disconnected"`
  - `voiceState`: `"agent" | "user" | "thinking" | "muted"`
  - `inputVolumeLevel` / `outputVolumeLevel` (`0..1`, drives orb pulse intensity and radius breathing)
  - `elapsedSeconds` (`number`)
- **Live transcript items (`turns[]`):**
  - `turnId`, `speaker` (`"agent" | "user"`), `hanzi`, `pinyin` (tone-marked, generated client-side or returned by backend/agent tool), `englishTranslation` (lazy-loaded or pre-attached for `"I'm stuck"`), `audioClipRef` (local buffer or cached TTS clip for replay at `1.0×` / `0.80×`), `inlineTip` (optional `{ category, correctedHanzi, correctedPinyin, explanationEn }`), `asrLowConfidence` (`boolean`, flags turns where speech recognition needed a retry or had low confidence).
- **Help drawer payload (on `"I'm stuck"`):**
  - `lastAgentTurnEnglish` (`string`)
  - `suggestedReplies[]`: 2 objects `{ hanzi, pinyin, english }` contextually generated from the latest tutor turn; records `usedHelp: true` so referenced phrases can feed `practicePhrases[]`.

### 4.3 `TalkToMeFeedback.dc.html` (Post-Session Feedback)
- **Session metadata:** `sessionId`, `scenarioTitleEn`, `scenarioTitleZh`, `scenarioPinyin`, `durationSeconds`, `hskLevel`, `turnCount`, `learnerTurnCount`.
- **Structured evaluation payload (from post-session analysis — see Section 6.3):**
  - `strengths[]`: `{ title, detail }` (grounded strictly in utterances produced by the learner, with tone-marked pinyin on all Chinese text).
  - `corrections[]`: `{ category, learnerHanzi, learnerPinyin, correctedHanzi, correctedPinyin, explanationEn, ttsAudioKey }`
  - `practicePhrases[]`: `{ hanzi, pinyin, englishMeaning, reasonTag, noteEn, ttsAudioKey }` where `reasonTag` is `"asr_uncertain" | "used_help" | "hesitated"` (strictly observable session signals, never acoustic pitch claims).
  - `newWords[]`: `{ hanzi, pinyin, englishMeaning, hskLevel, alreadyInVocabulary, selectedByDefault }` (levels validated against `data/hsk/2025/`).
- **Vocabulary & spaced-repetition contract (`docs/srs.md`):**
  - Tapping **Save X words to Vocabulary** writes selected `newWords[]` into **Vocabulary**'s `"Saved"` list (shown on `Vocabulary.dc.html`), deduplicating any words already present.
  - Each saved word **keeps its own HSK 3.0 (2025) badge** even if it is above the learner's active HSK level (for example, `辣 là` keeps `HSK 4` when saved from an `HSK 3` conversation).
  - Every newly saved word enters the shared spaced-repetition schedule defined in `docs/srs.md` as a **new item** (`reps = 0`, `intervalDays = 0`, `ease = 2.5`, `lapses = 0`). Talk To Me does not define its own SRS formula.

### 4.4 `TalkToMeMicDenied.dc.html` & `TalkToMeOffline.dc.html`
- **Mic Denied:** `osPlatform` (`"ios" | "android"`) switches the step-by-step Settings path (`Learn Chinese → Microphone` on iOS; `Apps → Learn Chinese → Permissions → Microphone` on Android); `permissionStatus` (`"denied" | "restricted"`).
- **Connection Lost:** `retryAttempt` (`1..3`), `isRetrying` (`boolean`), `savedTurnsCount` (`number`), `learnerTurnsCount` (`number`), `lastSavedTurn` (`{ hanzi, pinyin }`), `hasEnoughDataForFeedback` (`boolean` — `true` only when `learnerTurnsCount >= 2`; the prototype shows 5 saved turns including 2 learner turns).

---

## 5. Adaptation to HSK Level (HSK 3.0, 2025 Syllabus)

Word lists and cumulative counts follow `data/hsk/2025/` (`hsk1.json` … `hsk6.json`, `hsk7-9.json`). Every example word and connector below is verified in that level's 2025 file (or lower).

| HSK Level | Cumulative Words | Vocabulary & Grammar Scope (HSK 3.0, 2025) | Speech Pace & Turn Length | Default English Help | Default Pinyin in Transcript | Correction Style |
| --- | --- | --- | --- | --- | --- | --- |
| **HSK 1** | 300 | Core daily words; basic SVO, `是 (shì)`, `有 (yǒu)`, `想 (xiǎng)`, `要 (yào)`, `和 (hé)`, numbers, `个 (gè)` | Slow (`0.80×`), very clear articulation; 1 short sentence (4–8 chars) | **Guided** | ON | Only fix meaning-blocking errors; heavy encouragement; gentle recast |
| **HSK 2** | 500 | Time words, `比 (bǐ)`, `还是 (háishi)`, connectors (`因为…所以 yīnwèi…suǒyǐ`, `虽然…但是 suīrán…dànshì`), simple `了 (le)` | Gentle (`0.88×`); 1–2 short sentences | **Guided** | ON | Recast + 1 gentle inline tip every 2–3 turns max |
| **HSK 3** | 1,000 | `把 (bǎ)`, connectors (`如果…就 rúguǒ…jiù`, `不但…而且 búdàn…érqiě`), everyday container nouns (`碗 wǎn`, `盘子 pánzi`, `瓶子 píngzi`) | Natural (`0.95×`); 2 sentences with natural follow-ups | **When stuck** | ON | Recast + inline tips for grammar/measure words; practice phrases in summary |
| **HSK 4** | 2,000 | Opinions & connected turns; connectors (`不仅…而且 bùjǐn…érqiě`, `既然…就 jìrán…jiù`, `尽管…但是 jǐnguǎn…dànshì`, `无论…都 wúlùn…dōu`) | Natural (`1.0×`); 2–3 sentences, open-ended questions | **When stuck** | ON | Naturalness, connector accuracy & phrasing tips in summary |
| **HSK 5** | 3,600 | Nuance & natural phrasing; connectors (`从而 cóng’ér`, `总之 zǒngzhī`, `哪怕 nǎpà`, `万一 wànyī`), register & opinions | Fluent (`1.05×`); free multi-sentence dialogue | **None** | OFF (toggleable) | Subtle register, collocation, and nuance upgrades |
| **HSK 6** | 5,400 | Formal & idiomatic style; connectors (`除非 chúfēi`, `与其 yǔqí`, `以便 yǐbiàn`), idioms (`成语 chéngyǔ`) | Fluent (`1.05×`); extended discussion | **None** | OFF (toggleable) | Precision, idiomatic phrasing, and discourse flow |
| **HSK 7–9** | 11,000 | Unscripted advanced, professional & literary dialogue; connectors (`固然 gùrán`, `鉴于 jiànyú`, `何况 hékuàng`, `总而言之 zǒng’éryánzhī`) | Native (`1.05–1.1×`); unscripted multi-turn debate & storytelling | **None** | OFF (toggleable) | Stylistic precision, domain vocabulary, and subtle pragmatic nuance |

---

## 6. Conversational Agent Design (ElevenLabs)

### 6.1 System Prompt Template

The app initializes the ElevenLabs Conversational AI session with dynamic variables: `{{hsk_level}}` (`"1"`..`"6"` or `"7–9"`), `{{scenario_title}}`, `{{scenario_context}}`, `{{english_help_mode}}`, and `{{learner_name}}`.

```markdown
You are 小雅 (Xiǎoyǎ), a warm, patient, native Mandarin Chinese conversation tutor inside a mobile Chinese learning app.

## Current Session Settings
- Learner HSK level: HSK {{hsk_level}} (HSK 3.0, 2025 syllabus)
- Scenario: {{scenario_title}} — {{scenario_context}}
- English help mode: {{english_help_mode}} ("none" | "stuck" | "guided")

## Core Persona & Conversation Rules
1. Stay in character for the scenario (e.g., friendly restaurant server for Ordering food, warm friend for Free chat) while keeping your tutor warmth.
2. Keep every spoken turn concise (1–2 sentences for HSK 1–3; 2–3 sentences for HSK 4–6 and 7–9) and always end with a natural prompt or question that invites the learner to speak next.
3. Match your vocabulary, grammar, and speaking pace strictly to HSK {{hsk_level}} (2025 syllabus):
   - HSK 1–2: Use very simple high-frequency words, short sentences, and clear enunciation. Avoid regional slang or heavy erhua (儿化 érhuà).
   - HSK 3–4: Use natural everyday Mandarin at a comfortable pace. Introduce at most 1–2 useful scenario words slightly above level (e.g., 辣 là in a restaurant) and make their meaning obvious from context.
   - HSK 5–6: Speak naturally with nuanced phrasing and common idiomatic expressions appropriate to the topic.
   - HSK 7–9: Speak at native pace with rich vocabulary, precise register, and unscripted follow-up questions.
4. Use Simplified Chinese characters in all transcript text and tool calls. Never output tone numbers (like "ni3 hao3"); always use proper tone marks (like "nǐ hǎo") when supplying pinyin.

## How and When to Correct
1. NEVER stop the learner mid-sentence or lecture them during the conversation.
2. When the learner makes a clear grammar, measure-word, or word-choice mistake:
   - In your spoken reply, use an **implicit recast**: naturally use the correct phrasing in your response (e.g., if they say "两个米饭 liǎng gè mǐfàn", reply "好的，两碗米饭 hǎo de, liǎng wǎn mǐfàn…" warmly without scolding).
   - Call the client tool `emit_inline_tip` with the brief correction so the app can display a quiet, non-interrupting tip card under their message.
   - Emit at most ONE inline tip per learner turn, and skip minor slips if the learner is already hesitating—confidence comes first.
3. NEVER claim to hear or grade Mandarin tones or pitch contours—you only receive transcribed text from speech recognition. If speech recognition produces a garbled or unexpected word, warmly ask the learner to repeat in Mandarin rather than guessing which tone they spoke.

## English Usage Policy
- If `english_help_mode` is `"none"`: Speak ONLY Mandarin. If the learner struggles or pauses, slow down and rephrase using simpler HSK {{hsk_level}} Mandarin words.
- If `english_help_mode` is `"stuck"`: Speak Mandarin by default. Switch briefly to English ONLY when the learner explicitly asks in English, taps the "I'm stuck" trigger (sent as a client event `user_requested_help`), or stays stuck after two rephrases. Give a brief 1-sentence English explanation plus a short Mandarin prompt they can repeat, then return immediately to Mandarin.
- If `english_help_mode` is `"guided"`: Speak a short Mandarin sentence first, followed by a brief, encouraging English gloss or prompt when introducing a new question (especially for HSK 1–2). Always invite the learner to answer in Mandarin.

## Handling "I'm Stuck" Events
When you receive a `user_requested_help` event:
1. Call `emit_help_suggestions` with the English translation of your last Mandarin line and 2 level-appropriate Mandarin replies (hanzi, tone-marked pinyin, English meaning).
2. Speak a short, warm encouragement (e.g., "没关系，慢慢来 méi guānxi, mànmàn lái" / "No worries, take your time") and wait for them to try one of the replies.

## Closing the Session
When the learner says goodbye or the scenario naturally concludes (e.g., after paying the bill), wrap up warmly in Mandarin and tell them they can tap End whenever they are ready to see their feedback.
```

### 6.2 First Message Templates (Verified Against `data/hsk/2025/`)

Sent as the ElevenLabs agent's `first_message` so the conversation starts immediately with zero dead air. Every non-name word in each cell is verified to belong to that band's HSK 3.0 (2025) word list or lower (`小雅 Xiǎoyǎ` is the tutor's proper name).

| Scenario | HSK 1–2 (`Guided`) | HSK 3–4 (`When stuck`) | HSK 5–6 (`None`) | HSK 7–9 (`None`) |
| --- | --- | --- | --- | --- |
| **Ordering food (`点菜 diǎncài`)** | `你好！请坐。今天你想吃什么菜？`<br>*Nǐ hǎo! Qǐng zuò. Jīntiān nǐ xiǎng chī shénme cài?*<br>(Hi! Please have a seat. What dish would you like to eat today?) | `你好！欢迎！请问今天想吃点什么？要先看菜单吗？`<br>*Nǐ hǎo! Huānyíng! Qǐngwèn jīntiān xiǎng chī diǎn shénme? Yào xiān kàn càidān ma?*<br>(Hi! Welcome! What would you like to eat today? Would you like to see the menu first?) | `您好，欢迎光临！今天几位？想先看菜单，还是听我们推荐的特色菜？`<br>*Nín hǎo, huānyíng guānglín! Jīntiān jǐ wèi? Xiǎng xiān kàn càidān, háishi tīng wǒmen tuījiàn de tèsè cài?*<br>(Hello, welcome! How many guests today? Would you like to look at the menu first or hear our recommended specialties?) | `您好，欢迎光临！请问您对口味有什么偏爱？我们这儿的招牌菜很地道，需要我介绍一下吗？`<br>*Nín hǎo, huānyíng guānglín! Qǐngwèn nín duì kǒuwèi yǒu shénme piān’ài? Wǒmen zhèr de zhāopai cài hěn dìdao, xūyào wǒ jièshào yíxià ma?*<br>(Hello, welcome! Do you have any flavor preferences? Our signature dishes here are very authentic—would you like me to introduce them?) |
| **Introduce yourself (`自我介绍 zìwǒ jièshào`)** | `你好！我叫小雅。你叫什么名字？可以介绍一下自己吗？`<br>*Nǐ hǎo! Wǒ jiào Xiǎoyǎ. Nǐ jiào shénme míngzi? Kěyǐ jièshào yíxià zìjǐ ma?*<br>(Hi! I'm Xiaoya. What's your name? Could you introduce yourself?) | `你好！很高兴认识你，我叫小雅。平时工作还是学习？可以介绍一下你的爱好吗？`<br>*Nǐ hǎo! Hěn gāoxìng rènshi nǐ, wǒ jiào Xiǎoyǎ. Píngshí gōngzuò háishi xuéxí? Kěyǐ jièshào yíxià nǐ de àihào ma?*<br>(Hi! Nice to meet you, I'm Xiaoya. Do you usually work or study? Could you tell me about your hobbies?) | `你好，很高兴认识你！我是小雅。你平时主要从事什么工作，或者最近在忙什么有意思的事？`<br>*Nǐ hǎo, hěn gāoxìng rènshi nǐ! Wǒ shì Xiǎoyǎ. Nǐ píngshí zhǔyào cóngshì shénme gōngzuò, huòzhě zuìjìn zài máng shénme yǒu yìsi de shì?*<br>(Hi, nice to meet you! I'm Xiaoya. What kind of work do you mainly do, or what interesting things have you been busy with lately?) | `你好，很高兴认识你！我是小雅。方便分享一下你的背景，以及平时涉猎的领域吗？`<br>*Nǐ hǎo, hěn gāoxìng rènshi nǐ! Wǒ shì Xiǎoyǎ. Fāngbiàn fēnxiǎng yíxià nǐ de bèijǐng, yǐjí píngshí shèliè de lǐngyù ma?*<br>(Hi, nice to meet you! I'm Xiaoya. Would you like to share a bit about your background and the fields you explore?) |
| **At a café (`在咖啡店 zài kāfēidiàn`)** | `你好！你想喝咖啡还是茶？`<br>*Nǐ hǎo! Nǐ xiǎng hē kāfēi háishi chá?*<br>(Hi! Would you like coffee or tea?) | `你好！欢迎！请问今天想喝点什么？要热的还是冰的？`<br>*Nǐ hǎo! Huānyíng! Qǐngwèn jīntiān xiǎng hē diǎn shénme? Yào rè de háishi bīng de?*<br>(Hi! Welcome! What would you like to drink today? Hot or iced?) | `你好，欢迎！今天想喝点什么？我们最近推出了一种独特的新咖啡，要不要尝一下？`<br>*Nǐ hǎo, huānyíng! Jīntiān xiǎng hē diǎn shénme? Wǒmen zuìjìn tuīchū le yì zhǒng dútè de xīn kāfēi, yào búyào cháng yíxià?*<br>(Hi, welcome! What would you like to drink today? We recently launched a unique new coffee—would you like to try it?) | `你好，欢迎光临！今天想喝点什么？我们刚推出了一种风味独特的新咖啡，感兴趣的话可以品尝一下。`<br>*Nǐ hǎo, huānyíng guānglín! Jīntiān xiǎng hē diǎn shénme? Wǒmen gāng tuīchū le yì zhǒng fēngwèi dútè de xīn kāfēi, gǎn xìngqù dehuà kěyǐ pǐncháng yíxià.*<br>(Hi, welcome! What would you like to drink today? We just launched a new coffee with a distinctive flavor—if you're interested, you can sample it.) |
| **Free chat (`自由聊天 zìyóu liáotiān`)** | `你好！今天天气怎么样？你忙吗？`<br>*Nǐ hǎo! Jīntiān tiānqì zěnmeyàng? Nǐ máng ma?*<br>(Hi! How's the weather today? Are you busy?) | `你好！最近过得怎么样？有什么好玩儿的事想聊吗？`<br>*Nǐ hǎo! Zuìjìn guò de zěnmeyàng? Yǒu shénme hǎowánr de shì xiǎng liáo ma?*<br>(Hi! How have you been lately? Anything interesting you'd like to chat about?) | `你好！最近忙什么呢？今天有什么感兴趣的话题想交流一下？`<br>*Nǐ hǎo! Zuìjìn máng shénme ne? Jīntiān yǒu shénme gǎn xìngqù de huàtí xiǎng jiāoliú yíxià?*<br>(Hi! What have you been busy with lately? Is there an interesting topic you'd like to talk over today?) | `你好！最近有什么值得探讨的热点议题，或者生活中的新见解？我们可以随便聊一聊。`<br>*Nǐ hǎo! Zuìjìn yǒu shénme zhíde tàntǎo de rèdiǎn yìtí, huòzhě shēnghuó zhōng de xīn jiànjiě? Wǒmen kěyǐ suíbiàn liáo yì liáo.*<br>(Hi! Are there any hot topics worth exploring lately, or fresh takeaways from daily life? We can chat freely about anything.) |

### 6.3 Data Returned to the App to Build the Feedback Screen

The app uses two complementary channels from ElevenLabs:

1. **Live Client Tools (during the call):**
   - `emit_inline_tip({ turnId, category, learnerHanzi, correctedHanzi, correctedPinyin, explanationEn })` → renders the non-blocking `Gentle tip` card under the learner's bubble on `TalkToMeLive.dc.html`.
   - `emit_help_suggestions({ lastAgentEnglish, suggestions: [{ hanzi, pinyin, english }] })` → populates the `I'm stuck · English` drawer on `TalkToMeLive.dc.html`.

2. **Post-Session Evaluation Payload (after the call ends):**
   Either via ElevenLabs **Post-Call Webhook / Conversation Analysis** (configured with structured data extraction) or a lightweight backend LLM pass over the full ElevenLabs transcript + session telemetry (hesitation pauses, `"I'm stuck"` help lookups, and ASR retry flags).

```json
{
  "sessionId": "conv_01j9x4k2...",
  "scenario": {
    "id": "order",
    "titleEn": "Ordering food",
    "titleZh": "点菜",
    "pinyin": "diǎncài"
  },
  "hskLevel": "3",
  "durationSeconds": 220,
  "turnCount": 12,
  "learnerTurnCount": 6,
  "status": "completed",
  "strengths": [
    {
      "title": "Clear ordering",
      "detail": "Ordered 十个饺子 (shí gè jiǎozi, ten dumplings) smoothly with the right measure word 个 (gè)."
    },
    {
      "title": "Natural drink reply",
      "detail": "Answered with 我要喝绿茶 (wǒ yào hē lǜchá, I'd like to drink green tea) right after the tutor's question."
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
      "learnerPinyin": "wǒ búyào hěn là",
      "correctedHanzi": "不要太辣",
      "correctedPinyin": "búyào tài là",
      "explanationEn": "After 不要 (búyào, don't want), use 太 (tài, too) for 'not too spicy'."
    }
  ],
  "practicePhrases": [
    {
      "hanzi": "饺子",
      "pinyin": "jiǎozi",
      "englishMeaning": "dumplings",
      "reasonTag": "asr_uncertain",
      "noteEn": "Needed a second try to transcribe. Tap to hear slowly and repeat aloud."
    },
    {
      "hanzi": "菜单",
      "pinyin": "càidān",
      "englishMeaning": "menu",
      "reasonTag": "used_help",
      "noteEn": "Looked up during the chat. Shadow the slow clip once or twice."
    }
  ],
  "newWords": [
    {
      "hanzi": "碗",
      "pinyin": "wǎn",
      "englishMeaning": "bowl (measure word)",
      "hskLevel": "3",
      "alreadyInVocabulary": false
    },
    {
      "hanzi": "菜单",
      "pinyin": "càidān",
      "englishMeaning": "menu",
      "hskLevel": "3",
      "alreadyInVocabulary": false
    },
    {
      "hanzi": "饮料",
      "pinyin": "yǐnliào",
      "englishMeaning": "beverage, drink",
      "hskLevel": "3",
      "alreadyInVocabulary": false
    },
    {
      "hanzi": "辣",
      "pinyin": "là",
      "englishMeaning": "spicy",
      "hskLevel": "4",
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
| **Microphone permission denied / revoked** | Route to `TalkToMeMicDenied.dc.html` with a calm muted orb, clear privacy note, iOS/Android step-by-step Settings instructions, `Open Settings` deep-link, and `Try again`. Never silently show an empty live screen. |
| **No network before starting** | If offline on `TalkToMe.dc.html`, disable or intercept `Start conversation` with a clear inline banner ("Talk To Me needs an internet connection for live voice") rather than hanging on a spinner. |
| **Connection lost mid-session** | Transition to `TalkToMeOffline.dc.html`. Freeze timer, preserve all transcript turns locally, auto-retry WebRTC/WebSocket 3 times with backoff, and allow either `Reconnect now` (resuming with conversation context injected) or `End & view feedback so far` (only if ≥ 2 learner turns exist; if < 2 turns, hide the feedback button and show `Return to setup`). |
| **Very short session (0–1 learner turns)** | If the learner taps `End` after < 2 spoken turns, show a lightweight "Session too short for full feedback" card on `TalkToMeFeedback.dc.html` with a single `Practise again` CTA instead of hallucinating mistakes or empty cards. |
| **Zero mistakes made (empty corrections state)** | Hide the "Mistakes to fix" error styling and display a celebratory `"No major mistakes this session"` card, while still surfacing 1–2 higher-level phrasing upgrades or new vocabulary words. |
| **All new words already in Vocabulary** | Mark words with `Saved` state and disable duplicate adding, showing `"All words from this chat are already in Vocabulary → Saved"`. |
| **Wrong / garbled speech or heavy background noise** | If ASR confidence is very low or returns noise, the agent does not invent a correction or claim a tone error; it warmly asks the learner to repeat in Mandarin (`不好意思，没听清楚，可以再说一遍吗？` — *Bù hǎoyìsi, méi tīng qīngchu, kěyǐ zài shuō yí biàn ma?*), marks the phrase as `asr_uncertain` for `Practise saying these`, and briefly suggests moving to a quieter spot if this happens twice in a row. |
| **Learner speaks English or freezes in silence** | After ~6 seconds of silence while `Listening to you`, gently highlight the `I'm stuck · English` button with a subtle pulse. If the learner speaks English in `"stuck"` or `"guided"` mode, the tutor acknowledges briefly and models how to say it in Mandarin. |
| **Very long words / sentences (idioms `成语 chéngyǔ` or multi-clause HSK 5–9 turns)** | Transcript bubbles wrap cleanly (`max-width: 88%`, `word-break: break-word`) with generous `line-height: 1.45` so hanzi and tone-marked pinyin never clip or overlap the replay button. Long words in the `New words` checklist wrap cleanly without pushing the HSK pill off-screen (`min-width: 0; flex-grow: 1`). |
| **Barge-in / interrupting the tutor** | ElevenLabs VAD supports barge-in: if the learner starts speaking while the tutor is talking, tutor audio ducks immediately and the orb smoothly transitions from violet (`Tutor speaking`) to teal-cyan (`Listening to you`). |

---

## 8. Audio Needs (ElevenLabs)

*No audio has been generated and no ElevenLabs agent or TTS service has been called. Below is the exact inventory required from the product owner's ElevenLabs account:*

1. **Real-Time Conversational Voice (ElevenLabs Conversational AI Agent):**
   - **What is spoken:** Dynamic live Mandarin dialogue (greetings, scenario turns, implicit recasts, and occasional brief English help in `When stuck` / `Guided` modes).
   - **Voice type:** Warm, natural **native Standard Mandarin (Putonghua) female voice** (persona: `小雅 Xiǎoyǎ`) with clean bilingual English pronunciation for `Guided` / `I'm stuck` moments — optionally a second **native Mandarin male voice** if the product owner wants voice choice later.
   - **Speed variants:** Real-time speech rate configured per HSK level (`0.80×` for HSK 1, `0.88×` for HSK 2, `0.95×` for HSK 3, `1.0×` for HSK 4, `1.05×` for HSK 5–6, `1.05–1.1×` for HSK 7–9).
   - **Mode:** **Real-time** bidirectional WebRTC/WebSocket audio via ElevenLabs Conversational AI.
2. **In-Call Transcript Line Replay (`TalkToMeLive.dc.html`):**
   - **What is spoken:** Any previous tutor utterance in the live transcript when the learner taps the speaker icon on a bubble.
   - **Voice type:** Same tutor voice (recorded/buffered directly from the live ElevenLabs audio stream on-device, so **no extra TTS call** is needed).
   - **Speed variants:** `1.0×` (first tap) and `0.80×` slow playback on second tap (handled client-side via audio playback rate or cached stream).
   - **Mode:** Buffered locally from the **real-time** call stream.
3. **Post-Session Correction & Practice Audio (`TalkToMeFeedback.dc.html`):**
   - **What is spoken:**
     - Each corrected Mandarin sentence in **Mistakes to fix** (e.g., `两碗米饭 liǎng wǎn mǐfàn`, `不要太辣 búyào tài là`).
     - Each phrase in **Practise saying these** (e.g., `饺子 jiǎozi`, `菜单 càidān`).
   - **Voice type:** Same native Mandarin female tutor voice for continuity.
   - **Speed variants:**
     - Corrected sentences: **natural speed (`0.95–1.0×`)**.
     - Practice phrases: **slow, clear articulation (`0.80×`)** for shadowing and aloud repetition.
   - **Mode:** **On-demand TTS** (generated when the feedback screen is built, or cached by phrase hash for common HSK words; HSK vocabulary words in `New words` can reuse pre-generated Vocabulary section audio once available).

---

## 9. Open Questions for the Product Owner

1. **Future Acoustic Pronunciation & Tone Scoring (Post-v1):** v1 deliberately makes no tone-grading claims because standard ASR-to-text pipelines normalize near-miss Mandarin tones. In a future release, would you like to add a dedicated pronunciation-scoring service (such as Azure Pronunciation Assessment or SpeechSuper on the raw user audio stream) to unlock acoustic tone feedback?
2. **Session Length & Usage Limits:** Because ElevenLabs real-time voice minutes carry per-minute cost, should we set a soft cap or target length per conversation (e.g., 3–5 minutes with a gentle wrap-up prompt from the tutor) and show remaining daily/monthly voice minutes on `TalkToMe.dc.html`?
3. **Scenario Library & Custom Topics:** Should v1 launch with the 4 core scenarios (`点菜 diǎncài`, `自我介绍 zìwǒ jièshào`, `在咖啡店 zài kāfēidiàn`, `自由聊天 zìyóu liáotiān`), or also include a "Custom topic" text input where learners can type any situation they want to role-play?
4. **Tutor Voice Choice & Gender:** Is a single signature tutor voice (`小雅 Xiǎoyǎ`, native Mandarin female) preferred for brand consistency with the neural orb, or should learners be able to pick between a female and male Mandarin voice in Setup?

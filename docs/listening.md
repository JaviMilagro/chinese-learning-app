# Listening (`听力 · tīnglì`) — Section Spec

## 1. Purpose

The **Listening** section (Home tile bottom left, green `#1F9E80`) trains spoken Mandarin comprehension across realistic everyday audio clips filtered to the learner's HSK level. Learners listen first without reading, optionally peel back transcript hints layer by layer, answer comprehension questions, and review the full transcript with the exact phrases they missed highlighted and replayable.

---

## 2. Learning Method & Rationale

The exercise flow follows a four-stage **audio-first listening comprehension loop**:

1. **Pure listening first (transcript hidden by default):** Learners tend to read rather than listen when text is visible immediately. Keeping the transcript hidden forces auditory parsing of tones, word boundaries, and rhythm.
2. **Progressive scaffolding (Hidden → Hanzi → Pinyin → English):** When a learner gets stuck, they reveal only the minimum help needed:
   - *Layer 1 — Hanzi (`汉字 · hànzì`):* Connects spoken syllables to known characters without collapsing into Romanized reading.
   - *Layer 2 — Pinyin (`pīnyīn`):* Clarifies unfamiliar characters or tone distinctions.
   - *Layer 3 — English (`EN`):* Unblocks meaning for unknown vocabulary or idioms.
3. **Micro-control without losing flow:** Learners can slow playback to `0.75×` and tap **Replay line** to jump back to the start of the current (or previous) sentence, targeting the exact phrase that slipped past instead of restarting the whole clip.
4. **Active retrieval + error-anchored review:** Multiple-choice comprehension questions test real meaning (details, reasons, next actions) rather than verbatim transcription. The review screen maps every missed question back to the exact Chinese phrase in the transcript, lets the learner replay that single line, and schedules missed clips under the app's shared spaced-repetition rule (`docs/srs.md`, surfaced via `Review missed clips`).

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
| **Entry** | `design/Listening.dc.html` | Filter HSK-matched clips (`HSK 1–6` and `HSK 7–9`) by type (`All`, `Dialogues`, `Sentences`, `Stories`), view clip length/speakers/status, or jump to missed-clip review. | Back → `Main.dc.html`; Clip card → `ListeningPlayer.dc.html`; Review missed clips → `ListeningReview.dc.html` |
| **Player** | `design/ListeningPlayer.dc.html` | Audio player with 4-segment sentence waveform, `Play/Pause`, `0.75× / 1×` speed toggle (adjusting displayed duration), `Replay line` (jumps and plays), and hidden-by-default transcript with progressive reveal (`Hidden → Hanzi → Pīnyīn → EN`). | Back → `Listening.dc.html`; Primary CTA → `ListeningQuiz.dc.html` |
| **Questions** | `design/ListeningQuiz.dc.html` | Comprehension quiz (3–4 questions per clip) with inline mini replay bar (`Play/Pause` + `0.75×/1×`), single-choice answer locking, instant answer feedback quoting the evidence line with full tone-marked pinyin, and progress bar. | Back → `ListeningPlayer.dc.html`; Final CTA (unlocked after answering final question) → `ListeningReview.dc.html` |
| **Review** | `design/ListeningReview.dc.html` | Score summary (`2/3`), transcript with missed phrases inline-highlighted, filter (`All` / `Missed`), toggle (`Pīnyīn + EN` / `Hanzi only`), per-line audio replay, and data-driven explanation card for each missed line. | Back → `Listening.dc.html`; Secondary CTA → `Listening.dc.html`; Primary CTA → `ListeningPlayer.dc.html` |

---

## 4. Data Requirements

### 4.1 Entry Screen (`Listening.dc.html`)
- **From user profile / app state:**
  - `hskLevel`: `'1' | '2' | '3' | '4' | '5' | '6' | '7-9'` (HSK 3.0, 2025 syllabus; set on onboarding, changeable from header pill).
  - `missedClipCount`: number of clips at the selected level with unresolved missed questions due for review.
- **From clip catalog (filtered by `hskLevel` and selected `clipType`):**
  - `clipId`: string (e.g. `hsk3-dialogue-cafe`)
  - `type`: `'dialogue' | 'sentences' | 'story'`
  - `hskLevel`: `'1' | '2' | '3' | '4' | '5' | '6' | '7-9'`
  - `titleEn`, `titleZh`, `titlePinyin`: strings
  - `durationSec`: integer (at `1.0×`)
  - `speakerCount`: integer + `speakerSummary` (e.g. `"2 speakers · Female & Male"`)
  - `questionCount`: integer
  - `lastAttempt`: `{ score, total, missedLineIds[], nextReviewAt } | null`
  - `isCachedOffline`: boolean

### 4.2 Player Screen (`ListeningPlayer.dc.html`)
- **Clip metadata:** `clipId`, `type`, `hskLevel`, `titleEn`, `titleZh`, `titlePinyin`, `durationSec`, `speakerCount`.
- **Audio assets & timing:**
  - `audioUrlNormal` (`1.0×`) and optional `audioUrlSlow` (`0.75×`, see Section 7).
  - `waveformPeaks`: normalized amplitude array (`0..1`) grouped by sentence segment.
  - `lines[]`: array of transcript turns:
    - `lineId`: string/int
    - `speakerId`: `'A' | 'B' | 'narrator'`
    - `startMs`, `endMs`: integer timestamps for active-line highlight and **Replay line**.
    - `zh`: Simplified Chinese text.
    - `pinyin`: tone-marked pinyin (never tone numbers).
    - `en`: natural English translation.
- **Local session state (tracked for results):**
  - `maxTranscriptStageUsed`: `0 (Hidden) | 1 (Hanzi) | 2 (Pinyin) | 3 (English)`
  - `usedSlowSpeed`: boolean
  - `replayCount`: integer

### 4.3 Comprehension Quiz Screen (`ListeningQuiz.dc.html`)
- **Clip mini-player reference:** `clipId`, `titleEn`, `durationSec`, audio URL(s).
- **Questions array (`questions[]`):**
  - `questionId`: string
  - `category`: `'detail' | 'reason' | 'main_idea' | 'next_plan' | 'attitude'`
  - `promptEn`: question text in English (plus optional `promptZh` at HSK 5–6 and 7–9).
  - `hintEn`: short focus hint.
  - `options[]`: 4 choices (`{ id, textEn, textZh? }`).
  - `correctOptionId`: string.
  - `evidence`: `{ lineId, charStart, charEnd, quoteZh, quotePinyin, keyPhraseZh, keyPhrasePinyin, explanationEn }` — maps the question directly to the exact substring in the transcript, with full tone-marked pinyin for feedback display.
- **Recorded attempt:** `answers[]` (`{ questionId, selectedOptionId, isCorrect }`).

### 4.4 Results & Review Screen (`ListeningReview.dc.html`)
- **Attempt summary:** `score`, `total`, `missedQuestionIds[]`, `maxTranscriptStageUsed`, `usedSlowSpeed`, `nextReviewAt` (computed via `docs/srs.md`).
- **Transcript with highlight spans:** `lines[]` joined with `evidence` spans from all `missedQuestionIds[]`, providing exact substring highlighting (`zhBefore`, `zhMiss`, `zhAfter`), per-line audio replay (`startMs..endMs`), and data-driven explanation card fields per missed line (`missHeader`, `missPhrase`, `missExplanation`, `missSchedule`).

### 4.5 Spaced Repetition Mapping
Listening uses the app-wide SRS scheduler defined in `docs/srs.md` (no section-specific formula). Clip outcomes map to ratings as follows:
- **Again** (`1 day`, added to `Review missed clips`): 1 or more missed comprehension questions.
- **Hard** (`1 day` new, or `max(interval + 1, round(interval × 1.2))` learned): all questions correct, but English transcript (`Layer 3`) was revealed before answering.
- **Good** (`2 days` new, or `max(interval + 1, round(interval × ease))` learned): all questions correct with at most Hanzi/Pinyin hints (`Layer 1–2`) or slow speed.
- **Easy** (`4 days` new, or `max(Good + 1, round(interval × ease × 1.3))` learned): all questions correct at `1×` speed with the transcript hidden (`Layer 0`).

---

## 5. Adaptation to HSK Level

Every clip is tagged with its target **HSK 3.0 (2025 syllabus)** level (`data/hsk/2025/`) and uses cumulative vocabulary (HSK *N* uses only words from levels 1..*N*, and each level-*N* clip introduces at least one word from level *N* itself):

| HSK Level (Cumulative Words) | Clip Duration (`1×`) | Clip Types & Structure | Speech Pace & Pauses | Question Format | Default Scaffolding |
|---|---|---|---|---|---|
| **HSK 1** (300 words) | 10–18 s | Short 2-turn dialogues, 3 simple single sentences, mini-stories | Slightly measured (~140–160 chars/min), clear pauses between turns | 2–3 English questions, concrete details (time, food, weather) | Hidden by default; `0.75×` prominently available |
| **HSK 2** (500 words) | 15–25 s | 3–4 turn dialogues, single sentences, brief travel stories | Natural-clear (~160–180 chars/min) | 3 English questions (who, where, when, contrasts like `虽然…但是` `suīrán…dànshì`) | Hidden by default; Hanzi → Pinyin → EN |
| **HSK 3** (1,000 words) | 22–35 s | 4-turn dialogues, 4-item sentence drills, announcements & mini-stories | Natural conversational (~180–200 chars/min) | 3–4 English questions (reasons, plans, conditionals like `如果…就` `rúguǒ…jiù`, `不但…而且` `búdàn…érqiě`) | Hidden by default; Hanzi → Pinyin → EN |
| **HSK 4** (2,000 words) | 35–55 s | 5–6 turn dialogues, workplace/shopping sentences, office notices | Natural native pace (~200–220 chars/min) | 4 questions testing inference, speaker attitude, and sequence | Hidden by default; Hanzi → Pinyin → EN |
| **HSK 5** (3,600 words) | 50–75 s | Extended project discussions, workplace expressions, radio/traffic reports | Native speed (~220–240 chars/min), minimal artificial pauses | 4–5 questions; optional toggle to show questions/options in Chinese | Hidden by default; optional Hanzi-only review mode |
| **HSK 6** (5,400 words) | 60–90 s | Topical discussions, idiom usage sentences, policy/news briefs | Native speed (~230–250 chars/min) | 4–5 questions testing nuance, stance, and idioms (`成语 · chéngyǔ`) | Hidden by default; optional Hanzi-only review mode |
| **HSK 7–9** (11,000 words) | 70–120 s | Panel debates, academic discourse sentences, analytical commentary | Unadapted native speed (~240–270 chars/min) | 5 questions testing argumentation, tone, and implicit claims | Hidden by default; Hanzi-only review encouraged |

---

## 6. Sample Clips (HSK 3 — 2025 Syllabus)

All vocabulary in the three full HSK 3 sample scripts below has been checked against `data/hsk/2025/hsk1.json`–`hsk3.json`. Pinyin uses standard tone marks and lexical tones (`yī`, `bù`), with neutral tone on grammatical complements (`shuì bu zháo`, `kànkan`, `xièxie`).

**Multi-character phrases and proper nouns verified by component words (HSK 1–3):**
- **Clip 1:** `咖啡店` (`咖啡` HSK 2 + `店` HSK 1), `杯` (classifier from `杯子` HSK 1; not listed standalone in any HSK 2025 level), `太好了` (`太` + `好` + `了`, all HSK 1), `看看` (reduplication of `看` HSK 1), and `睡不着` (`睡` HSK 1 + `不` HSK 1 + `着` HSK 2 `zhe` / HSK 4 `zháo`, retained verbatim in line 2 as the core Q2 comprehension phrase).
- **Clip 2:** `刮风` (`刮` HSK 3 + `风` HSK 3), `走一走` (`走` HSK 2 + `一` HSK 1), `雨伞` (`雨` HSK 1 + `伞` HSK 3), `越来越` (`越` HSK 3 + `来` HSK 1), and proper city name `北京` (not in the HSK 2025 wordlists).
- **Clip 3:** `下大雨` (`下雨` HSK 1 + `大` HSK 1), `二十` (`二` HSK 1 + `十` HSK 1), and proper city name `上海` (not in the HSK 2025 wordlists).

### Sample Clip 1 — Short Dialogue: *At the coffee shop* (`在咖啡店` · `zài kāfēidiàn`)
- **Clip ID:** `hsk3-dialogue-cafe`
- **Level:** HSK 3 · **Type:** Short dialogue · **Speakers:** 2 (A: Female, B: Male) · **Est. duration (1×):** ~28 s (`0:37` at `0.75×`)

| Line | Speaker | Simplified Chinese | Pinyin | English | Est. Timing (1×) |
|---|---|---|---|---|---|
| 1 | A (Female) | 这里很安静，我们坐在这儿吧。你想喝咖啡还是喝茶？ | Zhèlǐ hěn ānjìng, wǒmen zuò zài zhèr ba. Nǐ xiǎng hē kāfēi háishi hē chá? | It's very quiet here, let's sit here. Do you want coffee or tea? | 0:00 – 0:07 |
| 2 | B (Male) | 我喝绿茶吧。下午喝咖啡的话，我晚上常常睡不着。 | Wǒ hē lǜchá ba. Xiàwǔ hē kāfēi dehuà, wǒ wǎnshang chángcháng shuì bu zháo. | I'll have green tea. If I drink coffee in the afternoon, I often can't fall asleep at night. | 0:07 – 0:14 |
| 3 | A (Female) | 那我也点一杯绿茶，再来两块蛋糕，怎么样？ | Nà wǒ yě diǎn yī bēi lǜchá, zài lái liǎng kuài dàngāo, zěnmeyàng? | Then I'll order a cup of green tea too, plus two pieces of cake — how does that sound? | 0:14 – 0:21 |
| 4 | B (Male) | 太好了！喝完茶我们去旁边的书店看看新书。 | Tài hǎo le! Hē wán chá wǒmen qù pángbiān de shūdiàn kànkan xīn shū. | Great! After finishing our tea, let's go to the bookstore next door to look at new books. | 0:21 – 0:28 |

**Comprehension questions:**
1. *(Detail)* **What do both speakers decide to drink?** → **Green tea** (Evidence: Lines 2–3, `绿茶 · lǜchá`).
2. *(Reason)* **Why does the man skip coffee?** → **Drinking it in the afternoon keeps him awake at night** (Evidence: Line 2, `下午喝咖啡的话，我晚上常常睡不着 · Xiàwǔ hē kāfēi dehuà, wǒ wǎnshang chángcháng shuì bu zháo`).
3. *(Next plan)* **Where are they going after finishing their tea?** → **To the bookstore next door** (Evidence: Line 4, `去旁边的书店看看新书 · qù pángbiān de shūdiàn kànkan xīn shū`).

---

### Sample Clip 2 — Single Sentences: *Everyday sentences* (`生活中的句子` · `shēnghuó zhōng de jùzi`)
- **Clip ID:** `hsk3-sentences-daily`
- **Level:** HSK 3 · **Type:** Single sentences (4 standalone items with ~1.5 s pause between each) · **Speakers:** 1 (Female) · **Est. duration (1×):** ~22 s

| Item | Speaker | Simplified Chinese | Pinyin | English | Est. Timing (1×) |
|---|---|---|---|---|---|
| 1 | Female | 虽然今天刮风，但是天气不太冷，我们去公园走一走吧。 | Suīrán jīntiān guā fēng, dànshì tiānqì bù tài lěng, wǒmen qù gōngyuán zǒu yī zǒu ba. | Although it's windy today, the weather isn't too cold—let's go for a walk in the park. | 0:00 – 0:06 |
| 2 | Female | 请问，去机场的地铁在这儿坐吗？ | Qǐngwèn, qù jīchǎng de dìtiě zài zhèr zuò ma? | Excuse me, do you take the subway to the airport from here? | 0:06 – 0:11 |
| 3 | Female | 我把雨伞忘在教室里了，得回去拿一下。 | Wǒ bǎ yǔsǎn wàng zài jiàoshì lǐ le, děi huíqù ná yīxià. | I left my umbrella in the classroom, so I have to go back and grab it. | 0:11 – 0:16 |
| 4 | Female | 他来北京工作已经三年了，汉语说得越来越好了。 | Tā lái Běijīng gōngzuò yǐjīng sān nián le, Hànyǔ shuō de yuèláiyuè hǎo le. | He has already been working in Beijing for three years, and his Chinese is getting better and better. | 0:16 – 0:22 |

**Comprehension questions:**
1. **What is the weather like today?** → Windy, but not very cold (Item 1, `刮风，但是天气不太冷 · guā fēng, dànshì tiānqì bù tài lěng`).
2. **Where does the speaker want to go?** → To the airport by subway (Item 2, `去机场的地铁 · qù jīchǎng de dìtiě`).
3. **Why does the speaker need to go back?** → They left their umbrella in the classroom (Item 3, `把雨伞忘在教室里了 · bǎ yǔsǎn wàng zài jiàoshì lǐ le`).
4. **How long has he worked in Beijing?** → Three years (Item 4, `已经三年了 · yǐjīng sān nián le`).

---

### Sample Clip 3 — Announcement: *The train to Shanghai* (`去上海的火车` · `qù Shànghǎi de huǒchē`)
- **Clip ID:** `hsk3-announcement-train`
- **Level:** HSK 3 · **Type:** Short story / announcement · **Speakers:** 1 (Male announcer) · **Est. duration (1×):** ~32 s

| Line | Speaker | Simplified Chinese | Pinyin | English | Est. Timing (1×) |
|---|---|---|---|---|---|
| 1 | Male PA | 大家好，请注意：去上海的火车因为今天下大雨，现在要晚二十分钟开。 | Dàjiā hǎo, qǐng zhùyì: qù Shànghǎi de huǒchē yīnwèi jīntiān xià dàyǔ, xiànzài yào wǎn èrshí fēnzhōng kāi. | Hello everyone, please pay attention: because of heavy rain today, the train to Shanghai will now depart twenty minutes late. | 0:00 – 0:09 |
| 2 | Male PA | 火车应该十点十分开，现在十点半才开。 | Huǒchē yīnggāi shí diǎn shí fēn kāi, xiànzài shí diǎn bàn cái kāi. | The train was supposed to leave at 10:10, and will now leave at 10:30. | 0:09 – 0:16 |
| 3 | Male PA | 请大家带好自己的行李，在三号门旁边休息一下，不要着急。 | Qǐng dàjiā dài hǎo zìjǐ de xíngli, zài sān hào mén pángbiān xiūxi yīxià, bùyào zháojí. | Please keep your luggage with you, rest for a moment next to Gate 3, and don't worry. | 0:16 – 0:24 |
| 4 | Male PA | 如果有什么问题，可以去三号门前面问我们。谢谢大家！ | Rúguǒ yǒu shénme wèntí, kěyǐ qù sān hào mén qiánmiàn wèn wǒmen. Xièxie dàjiā! | If you have any questions, you can come to the front of Gate 3 and ask us. Thank you everyone! | 0:24 – 0:32 |

**Comprehension questions:**
1. *(Reason)* **Why is the train to Shanghai delayed?** → Because of heavy rain today (Line 1, `因为今天下大雨 · yīnwèi jīntiān xià dàyǔ`).
2. *(Detail)* **What time will the train depart now?** → 10:30 (Line 2, `现在十点半才开 · xiànzài shí diǎn bàn cái kāi`).
3. *(Instruction)* **Where should passengers wait?** → Next to Gate 3 (Line 3, `在三号门旁边 · zài sān hào mén pángbiān`).

### Other Level Catalog Titles (`Listening.dc.html` Prototype)
Every title below is verified against `data/hsk/2025/` levels `1..N` and includes at least one word from level `N`:
- **HSK 1:** *At the restaurant* (`在饭店 · zài fàndiàn`), *Weather today* (`今天的天气 · jīntiān de tiānqì`), *Buying fruit* (`买水果 · mǎi shuǐguǒ`)
- **HSK 2:** *Taking the subway* (`坐地铁 · zuò dìtiě`), *Asking for directions* (`问路 · wèn lù`), *A trip by plane* (`坐飞机去旅游 · zuò fēijī qù lǚyóu`)
- **HSK 4:** *Job interview* (`工作面试 · gōngzuò miànshì`), *Online shopping* (`网上购物 · wǎngshang gòuwù`), *Office notice* (`公司通知 · gōngsī tōngzhī`)
- **HSK 5:** *Discussing a project* (`讨论项目 · tǎolùn xiàngmù`), *Workplace expressions* (`职场表达 · zhíchǎng biǎodá`), *City traffic report* (`城市交通报告 · chéngshì jiāotōng bàogào`)
- **HSK 6:** *AI and education* (`人工智能与教育 · réngōng zhìnéng yǔ jiàoyù`), *Idioms in speech* (`成语运用 · chéngyǔ yùnyòng`), *Environmental policy* (`环保政策 · huánbǎo zhèngcè`)
- **HSK 7–9:** *Tech ethics debate* (`科技伦理辩论 · kējì lúnlǐ biànlùn`), *Academic discourse* (`学术话语 · xuéshù huàyǔ`), *Economic outlook* (`经济展望 · jīngjì zhǎnwàng`)

---

## 7. Audio Needs (ElevenLabs Specification)

> No audio is generated by this design task. This section specifies every asset the product owner / engineering pipeline will produce via ElevenLabs.

### 7.1 Generation Strategy: Pre-generated (not on demand)
- **Recommendation: Pre-generate and cache** all clips in the HSK 1–6 and 7–9 library (MP3/AAC 128 kbps or Opus 64 kbps for mobile size efficiency) and store them on a CDN / bundle starter packs locally.
- **Why pre-generated:**
  - Zero TTS latency when pressing Play or tapping **Replay line**.
  - Exact, verified sentence timestamps (`startMs`, `endMs`) and waveform peak arrays can be computed once at build time.
  - Predictable ElevenLabs character cost (paid once per clip, not per learner playback).
  - Supports offline playback of downloaded/cached clips.
- **Future on-demand option:** Only needed if a future feature generates personalized custom clips from a learner's missed vocabulary words.

### 7.2 Voice Casting & Speaker Count

All voices should be **standard native Mainland Mandarin (Putonghua)** using ElevenLabs' Mandarin-capable multilingual model (e.g. `eleven_multilingual_v2` or `eleven_v3` when dialogue support is available).

| Voice Slot | Used In | Voice Profile | Delivery Notes |
|---|---|---|---|
| **Voice F1 (Female conversational)** | Clip 1 (Speaker A), Clip 2 (all 4 items) | Native Mandarin female, late 20s–30s, warm and clear | Natural tone contours, friendly everyday cadence; avoid robotic over-enunciation at HSK 3+ |
| **Voice M1 (Male conversational)** | Clip 1 (Speaker B) | Native Mandarin male, late 20s–30s, relaxed and clear | Distinct vocal timbre from F1 so learners immediately tell Speaker A and Speaker B apart without reading |
| **Voice M2 (Male announcer)** | Clip 3 (Station PA) | Native Mandarin male, 30s–40s, calm, slightly formal broadcast tone | Crisp diction, brief pause after `请注意：` (`qǐng zhùyì`); optional very light room/PA EQ in post-processing (subtle so intelligibility stays high) |

### 7.3 Exact Scripts to Voice

Generate per-line audio segments (then concatenate with natural inter-turn pauses to build the full clip and record exact `startMs`/`endMs` boundaries):

- **Clip 1 (`hsk3-dialogue-cafe`) — 2 speakers (F1, M1), 4 lines, 600 ms pause between turns:**
  1. `[F1]` `这里很安静，我们坐在这儿吧。你想喝咖啡还是喝茶？`
  2. `[M1]` `我喝绿茶吧。下午喝咖啡的话，我晚上常常睡不着。`
  3. `[F1]` `那我也点一杯绿茶，再来两块蛋糕，怎么样？`
  4. `[M1]` `太好了！喝完茶我们去旁边的书店看看新书。`
- **Clip 2 (`hsk3-sentences-daily`) — 1 speaker (F1), 4 standalone lines, 1500 ms pause between items:**
  1. `[F1]` `虽然今天刮风，但是天气不太冷，我们去公园走一走吧。`
  2. `[F1]` `请问，去机场的地铁在这儿坐吗？`
  3. `[F1]` `我把雨伞忘在教室里了，得回去拿一下。`
  4. `[F1]` `他来北京工作已经三年了，汉语说得越来越好了。`
- **Clip 3 (`hsk3-announcement-train`) — 1 speaker (M2), 4 lines, 500 ms pause between sentences:**
  1. `[M2]` `大家好，请注意：去上海的火车因为今天下大雨，现在要晚二十分钟开。`
  2. `[M2]` `火车应该十点十分开，现在十点半才开。`
  3. `[M2]` `请大家带好自己的行李，在三号门旁边休息一下，不要着急。`
  4. `[M2]` `如果有什么问题，可以去三号门前面问我们。谢谢大家！`

### 7.4 Speed Variants (`1.0×` and `0.75×`)
- **Required variants:**
  1. **`1.0×` (Normal):** Natural pace appropriate to the clip's HSK level (HSK 1–2 slightly clearer; HSK 3+ natural conversational speed).
  2. **`0.75×` (Slow):** Learners toggle `0.75×` in both `ListeningPlayer` and the `ListeningQuiz` mini-player.
- **How to produce `0.75×`:**
  - *Recommended (higher quality for tones):* Pre-generate a dedicated slower ElevenLabs variant (using ElevenLabs' `speed` parameter set around `0.75–0.80`) **or** evaluate pitch-preserving time-stretching on the client (`HTMLAudioElement.playbackRate = 0.75` with `preservesPitch = true`). Mandarin tones depend on pitch contour; a dedicated ElevenLabs `0.75×` render preserves natural pauses and prosody much better than naive client slowdown, at 2× the one-time generation cost.
  - Because lines are generated individually and stitched, **Replay line** (`ListeningPlayer`) and **per-line speaker buttons** (`ListeningReview`) can seek directly to `[startMs, endMs]` within the same audio file—no separate clip files needed for individual lines.

---

## 8. Edge Cases

| Case | Expected Behavior |
|---|---|
| **First use** | Show a brief one-time banner on `ListeningPlayer` explaining the hidden-transcript method (*"Listen once first—reveal hanzi, pinyin, or English only if you get stuck"*). Dismissed permanently once the learner completes their first clip. |
| **Empty filter / all clips completed** | If a clip-type tab has no unplayed clips left at the current HSK level, display a friendly completion card with a button to **Replay completed clips** or **Try the next HSK level**. If `missedClipCount === 0`, the `Review missed clips` card shows a calm green checkmark (*"All caught up — no missed phrases"*). |
| **Wrong answers in quiz** | Immediately lock the question, highlight the selected option in coral (`#C43E3E`) and the correct option in accessible green (`#157A62`), quote the exact Chinese evidence phrase with full tone-marked pinyin, and carry that missed line into `ListeningReview` with inline `<mark>` highlighting and SRS rescheduling (`Again` → 1 day / tomorrow, per `docs/srs.md`). |
| **Zero missed questions (3/3)** | On `ListeningReview`, hide the `Missed (0)` filter pill (or show `All (4)` only), celebrate with `3/3 · Perfect listening!`, highlight the `Caught` lines in green, and swap the secondary CTA to **Next clip**. |
| **No network / offline** | Clips already cached on device play normally with an unobtrusive `Downloaded` indicator. Uncached clips stay visible in the list with an offline badge; tapping opens a clean offline sheet (*"Connect to download this clip"*) without crashing or leaving an infinite spinner. |
| **Very long clips or sentences** | The waveform always groups bars into sentence-sized tap segments (max 6 visible segments per row or horizontally scrollable timeline for HSK 5–6 and 7–9 stories) so every tap target stays ≥ 44px. Both the Player transcript box and Review transcript box scroll independently (`overflow-y: auto`) while keeping the header, audio controls, and primary bottom CTA pinned in view. |
| **Audio interruptions** | Incoming calls, Bluetooth disconnect, or app backgrounding automatically pause playback and preserve the current timestamp and transcript reveal stage. |

---

## 9. Open Questions for the Product Owner

1. **How should `0.75×` slow audio be produced?** Should we pre-generate a second ElevenLabs audio file at slower speed (`~0.75–0.80`) for cleaner Mandarin prosody, or use a single `1.0×` file with client-side pitch-preserving `playbackRate = 0.75` to halve ElevenLabs character usage?
2. **Single-sentence drill flow (Clip 2):** Should `Single sentences` play all 4 sentences in one continuous clip followed by 4 questions (matching `ListeningPlayer → ListeningQuiz`), or ask 1 question immediately after each individual sentence (closer to the HSK exam's Part 1)?
3. **Pinyin tone-sandhi convention:** Should transcripts show lexical dictionary tones (`yī bēi`, `bù tài`) or spoken sandhi tones (`yì bēi`, `bú tài`)? (Currently lexical tones are used, with neutral tone for grammatical complements like `shuì bu zháo` and `kànkan`.)
4. **Voice selection & accent variety:** For HSK 1–3 we recommend standard Putonghua voices; for HSK 4–6 and 7–9, do you want to introduce regional Mandarin accents (e.g. Beijing erhua, southern/Taiwanese Mandarin) in ElevenLabs voice casting?
5. **Impact of transcript hints on SRS rating:** Section 4.5 proposes mapping a `3/3` score with English revealed to `Hard` (`1 day` on a new clip, per `docs/srs.md`) so the clip returns sooner for a no-transcript re-listen. Confirm whether `Hard` or `Good` (`2 days`) is preferred when the learner used hints.

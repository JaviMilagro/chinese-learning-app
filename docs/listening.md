# Listening (`听力 · tīnglì`) — Section Spec

## 1. Purpose

The **Listening** section (Home tile bottom left, green `#1F9E80`) trains spoken Mandarin comprehension across realistic everyday audio clips filtered to the learner's HSK level. Learners listen first without reading, optionally peel back transcript hints layer by layer, answer comprehension questions, and review the full transcript with the exact phrases they missed highlighted and replayable.

---

## 2. Learning Method & Rationale

The exercise flow follows a four-stage **audio-first listening comprehension loop**:

1. **Pure listening first (transcript hidden by default):** Learners tend to read rather than listen when text is visible immediately. Keeping the transcript hidden forces auditory parsing of tones, word boundaries, and rhythm.
2. **Progressive scaffolding (Hidden → Hanzi → Pinyin → English):** When a learner gets stuck, they reveal only the minimum help needed:
   - *Layer 1 — Hanzi (`汉字`):* Connects spoken syllables to known characters without collapsing into Romanized reading.
   - *Layer 2 — Pinyin (`pīnyīn`):* Clarifies unfamiliar characters or tone distinctions.
   - *Layer 3 — English (`EN`):* Unblocks meaning for unknown vocabulary or idioms.
3. **Micro-control without losing flow:** Learners can slow playback to `0.75×` and tap **Replay line** to jump back to the start of the current (or previous) sentence, targeting the exact phrase that slipped past instead of restarting the whole clip.
4. **Active retrieval + error-anchored review:** Multiple-choice comprehension questions test real meaning (details, reasons, next actions) rather than verbatim transcription. The review screen maps every missed question back to the exact Chinese phrase in the transcript, lets the learner replay that single line, and queues the clip for a follow-up listen via spaced repetition (`Review missed clips`).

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
| **Entry** | `design/Listening.dc.html` | Filter HSK-matched clips by type (`All`, `Dialogues`, `Sentences`, `Stories`), view clip length/speakers/status, or jump to missed-clip review. | Back → `Main.dc.html`; Clip card → `ListeningPlayer.dc.html`; Review missed clips → `ListeningReview.dc.html` |
| **Player** | `design/ListeningPlayer.dc.html` | Audio player with 4-segment sentence waveform, `Play/Pause`, `0.75× / 1×` speed toggle, `Replay line`, and hidden-by-default transcript with progressive reveal (`Hidden → 汉字 → Pīnyīn → EN`). | Back → `Listening.dc.html`; Primary CTA → `ListeningQuiz.dc.html` |
| **Questions** | `design/ListeningQuiz.dc.html` | Comprehension quiz (3–4 questions per clip) with inline mini replay bar (`Play/Pause` + `0.75×/1×`), instant answer feedback quoting the evidence line, and progress bar. | Back → `ListeningPlayer.dc.html`; Final CTA → `ListeningReview.dc.html` |
| **Review** | `design/ListeningReview.dc.html` | Score summary (`2/3`), transcript with missed phrases inline-highlighted, filter (`All` / `Missed`), toggle (`Pīnyīn + EN` / `Hanzi only`), per-line audio replay, and explanation card for each missed question. | Back → `ListeningQuiz.dc.html`; Secondary CTA → `Listening.dc.html`; Primary CTA → `ListeningPlayer.dc.html` |

---

## 4. Data Requirements

### 4.1 Entry Screen (`Listening.dc.html`)
- **From user profile / app state:**
  - `hskLevel`: integer `1..6` (set on onboarding, changeable from header pill).
  - `missedClipCount`: number of clips with unresolved missed questions due for review.
- **From clip catalog (filtered by `hskLevel` and selected `clipType`):**
  - `clipId`: string (e.g. `hsk3-dialogue-cafe`)
  - `type`: `'dialogue' | 'sentences' | 'story'`
  - `hskLevel`: `1..6`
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
  - `promptEn`: question text in English (plus optional `promptZh` at HSK 5–6).
  - `hintEn`: short focus hint.
  - `options[]`: 4 choices (`{ id, textEn, textZh? }`).
  - `correctOptionId`: string.
  - `evidence`: `{ lineId, charStart, charEnd, keyPhraseZh, keyPhrasePinyin, explanationEn }` — maps the question directly to the exact substring in the transcript!
- **Recorded attempt:** `answers[]` (`{ questionId, selectedOptionId, isCorrect }`).

### 4.4 Results & Review Screen (`ListeningReview.dc.html`)
- **Attempt summary:** `score`, `total`, `missedQuestionIds[]`, `maxTranscriptStageUsed`, `usedSlowSpeed`, `nextReviewAt`.
- **Transcript with highlight spans:** `lines[]` joined with `evidence` spans from all `missedQuestionIds[]`, allowing exact substring highlighting (`zhBefore`, `zhMiss`, `zhAfter`), per-line audio replay (`startMs..endMs`), and inline explanation cards.

---

## 5. Adaptation to HSK Level

Every clip is tagged with its target HSK level and uses cumulative vocabulary (HSK *N* uses only HSK 1–*N* words and grammar structures):

| HSK Level | Clip Duration (`1×`) | Clip Types & Structure | Speech Pace & Pauses | Question Format | Default Scaffolding |
|---|---|---|---|---|---|
| **HSK 1** | 10–18 s | Short 2-turn dialogues, 3–4 simple single sentences | Slightly measured (~140–160 chars/min), clear pauses between turns | 2–3 English questions, concrete details (time, food, numbers) | Hidden by default; `0.75×` prominently available |
| **HSK 2** | 15–25 s | 3–4 turn dialogues, single sentences, brief notices | Natural-clear (~160–180 chars/min) | 3 English questions (who, where, when, preferences) | Hidden by default; Hanzi → Pinyin → EN |
| **HSK 3** | 22–35 s | 4-turn dialogues, 4-item sentence drills, announcements & mini-stories | Natural conversational (~180–200 chars/min) | 3–4 English questions (reasons, plans, contrasts like `虽然…但是`) | Hidden by default; Hanzi → Pinyin → EN |
| **HSK 4** | 35–55 s | 5–6 turn dialogues, opinion monologues, workplace/travel announcements | Natural native pace (~200–220 chars/min) | 4 questions testing inference, speaker attitude, and sequence | Hidden by default; Hanzi → Pinyin → EN |
| **HSK 5–6** | 50–90 s | Extended conversations, news-style shorts, mini-stories with idioms | Native speed (~220–250 chars/min), minimal artificial pauses | 4–5 questions; optional toggle to show questions/options in Chinese | Hidden by default; optional Hanzi-only review mode |

---

## 6. Sample Clips (HSK 3)

All vocabulary and grammar below are verified against HSK 1–3. Pinyin uses standard tone marks and lexical tones (`yī`, `bù`), with neutral tone on grammatical complements (`shuì bu zháo`, `kànkan`, `xièxie`).

### Sample Clip 1 — Short Dialogue: *At the coffee shop* (`在咖啡店` · `zài kāfēidiàn`)
- **Clip ID:** `hsk3-dialogue-cafe`
- **Level:** HSK 3 · **Type:** Short dialogue · **Speakers:** 2 (A: Female, B: Male) · **Est. duration (1×):** ~28 s

| Line | Speaker | Simplified Chinese | Pinyin | English | Est. Timing (1×) |
|---|---|---|---|---|---|
| 1 | A (Female) | 这里很安静，我们坐在这儿吧。你想喝咖啡还是喝茶？ | Zhèlǐ hěn ānjìng, wǒmen zuò zài zhèr ba. Nǐ xiǎng hē kāfēi háishi hē chá? | It's very quiet here, let's sit here. Do you want coffee or tea? | 0:00 – 0:07 |
| 2 | B (Male) | 我喝绿茶吧。下午喝咖啡的话，我晚上常常睡不着。 | Wǒ hē lǜchá ba. Xiàwǔ hē kāfēi dehuà, wǒ wǎnshang chángcháng shuì bu zháo. | I'll have green tea. If I drink coffee in the afternoon, I often can't fall asleep at night. | 0:07 – 0:14 |
| 3 | A (Female) | 那我也点一杯绿茶，再来两块蛋糕，怎么样？ | Nà wǒ yě diǎn yī bēi lǜchá, zài lái liǎng kuài dàngāo, zěnmeyàng? | Then I'll order a cup of green tea too, plus two pieces of cake — how does that sound? | 0:14 – 0:21 |
| 4 | B (Male) | 太好了！喝完茶我们去旁边的书店看看新书。 | Tài hǎo le! Hē wán chá wǒmen qù pángbiān de shūdiàn kànkan xīn shū. | Great! After finishing our tea, let's go to the bookstore next door to look at new books. | 0:21 – 0:28 |

**Comprehension questions:**
1. *(Detail)* **What do both speakers decide to drink?** → **Green tea** (Evidence: Lines 2–3, `绿茶`).
2. *(Reason)* **Why does the man skip coffee?** → **Drinking it in the afternoon keeps him awake at night** (Evidence: Line 2, `下午喝咖啡的话，我晚上常常睡不着`).
3. *(Next plan)* **Where are they going after finishing their tea?** → **To the bookstore next door** (Evidence: Line 4, `去旁边的书店看看新书`).

---

### Sample Clip 2 — Single Sentences: *Everyday situations* (`日常句子` · `rìcháng jùzi`)
- **Clip ID:** `hsk3-sentences-daily`
- **Level:** HSK 3 · **Type:** Single sentences (4 standalone items with ~1.5 s pause between each) · **Speakers:** 1 (Female) · **Est. duration (1×):** ~22 s

| Item | Speaker | Simplified Chinese | Pinyin | English | Est. Timing (1×) |
|---|---|---|---|---|---|
| 1 | Female | 虽然今天刮风，但是天气不太冷，我们去公园散步吧。 | Suīrán jīntiān guā fēng, dànshì tiānqì bù tài lěng, wǒmen qù gōngyuán sànbù ba. | Although it's windy today, the weather isn't too cold—let's go for a walk in the park. | 0:00 – 0:06 |
| 2 | Female | 请问，去机场的地铁在这儿坐吗？ | Qǐngwèn, qù jīchǎng de dìtiě zài zhèr zuò ma? | Excuse me, do you take the subway to the airport from here? | 0:06 – 0:11 |
| 3 | Female | 我把雨伞忘在教室里了，得回去拿一下。 | Wǒ bǎ yǔsǎn wàng zài jiàoshì lǐ le, děi huíqù ná yīxià. | I left my umbrella in the classroom, so I have to go back and grab it. | 0:11 – 0:16 |
| 4 | Female | 他来北京工作已经三年了，汉语说得越来越好了。 | Tā lái Běijīng gōngzuò yǐjīng sān nián le, Hànyǔ shuō de yuèláiyuè hǎo le. | He has already been working in Beijing for three years, and his Chinese is getting better and better. | 0:16 – 0:22 |

**Comprehension questions:**
1. **What is the weather like today?** → Windy, but not very cold (Item 1, `刮风，但是天气不太冷`).
2. **Where does the speaker want to go?** → To the airport by subway (Item 2, `去机场的地铁`).
3. **Why does the speaker need to go back?** → They left their umbrella in the classroom (Item 3, `把雨伞忘在教室里了`).
4. **How long has he worked in Beijing?** → Three years (Item 4, `已经三年了`).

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
1. *(Reason)* **Why is the train to Shanghai delayed?** → Because of heavy rain today (Line 1, `因为今天下大雨`).
2. *(Detail)* **What time will the train depart now?** → 10:30 (Line 2, `现在十点半才开`).
3. *(Instruction)* **Where should passengers wait?** → Next to Gate 3 (Line 3, `在三号门旁边`).

---

## 7. Audio Needs (ElevenLabs Specification)

> No audio is generated by this design task. This section specifies every asset the product owner / engineering pipeline will produce via ElevenLabs.

### 7.1 Generation Strategy: Pre-generated (not on demand)
- **Recommendation: Pre-generate and cache** all clips in the HSK 1–6 library (MP3/AAC 128 kbps or Opus 64 kbps for mobile size efficiency) and store them on a CDN / bundle starter packs locally.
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
| **Voice M2 (Male announcer)** | Clip 3 (Station PA) | Native Mandarin male, 30s–40s, calm, slightly formal broadcast tone | Crisp diction, brief pause after `请注意：`; optional very light room/PA EQ in post-processing (subtle so intelligibility stays high) |

### 7.3 Exact Scripts to Voice

Generate per-line audio segments (then concatenate with natural inter-turn pauses to build the full clip and record exact `startMs`/`endMs` boundaries):

- **Clip 1 (`hsk3-dialogue-cafe`) — 2 speakers (F1, M1), 4 lines, 600 ms pause between turns:**
  1. `[F1]` `这里很安静，我们坐在这儿吧。你想喝咖啡还是喝茶？`
  2. `[M1]` `我喝绿茶吧。下午喝咖啡的话，我晚上常常睡不着。`
  3. `[F1]` `那我也点一杯绿茶，再来两块蛋糕，怎么样？`
  4. `[M1]` `太好了！喝完茶我们去旁边的书店看看新书。`
- **Clip 2 (`hsk3-sentences-daily`) — 1 speaker (F1), 4 standalone lines, 1500 ms pause between items:**
  1. `[F1]` `虽然今天刮风，但是天气不太冷，我们去公园散步吧。`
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
| **Wrong answers in quiz** | Immediately highlight the selected option in coral (`#C43E3E`) and the correct option in green (`#1F9E80`), quote the exact Chinese evidence phrase from the clip, and carry that missed line into `ListeningReview` with inline `<mark>` highlighting and SRS rescheduling (`comes back tomorrow`). |
| **Zero missed questions (3/3)** | On `ListeningReview`, hide the `Missed (0)` filter pill (or show `All (4)` only), celebrate with `3/3 · Perfect listening!`, highlight the `Caught` lines in green, and swap the secondary CTA to **Next clip**. |
| **No network / offline** | Clips already cached on device play normally with an unobtrusive `Downloaded` indicator. Uncached clips stay visible in the list with an offline badge; tapping opens a clean offline sheet (*"Connect to download this clip"*) without crashing or leaving an infinite spinner. |
| **Very long clips or sentences** | The waveform always groups bars into sentence-sized tap segments (max 6 visible segments per row or horizontally scrollable timeline for HSK 5–6 stories) so every tap target stays ≥ 44px. Both the Player transcript box and Review transcript box scroll independently (`overflow-y: auto`) while keeping the header, audio controls, and primary bottom CTA pinned in view. |
| **Audio interruptions** | Incoming calls, Bluetooth disconnect, or app backgrounding automatically pause playback and preserve the current timestamp and transcript reveal stage. |

---

## 9. Open Questions for the Product Owner

1. **HSK standard (HSK 2.0 vs HSK 3.0):** The 3 sample scripts above strictly fit HSK 1–3 under the classic HSK 2.0 list (which is also compatible with HSK 3.0 beginners/intermediate). Confirm whether the app's level catalog targets **HSK 2.0** or the newer **HSK 3.0** word lists so all future scripts align with Writing and Vocabulary.
2. **How should `0.75×` slow audio be produced?** Should we pre-generate a second ElevenLabs audio file at slower speed (`~0.75–0.80`) for cleaner Mandarin prosody, or use a single `1.0×` file with client-side pitch-preserving `playbackRate = 0.75` to halve ElevenLabs character usage?
3. **Single-sentence drill flow (Clip 2):** Should `Single sentences` play all 4 sentences in one continuous clip followed by 4 questions (matching `ListeningPlayer → ListeningQuiz`), or ask 1 question immediately after each individual sentence (closer to the HSK exam's Part 1)?
4. **Pinyin tone-sandhi convention:** Should transcripts show lexical dictionary tones (`yī bēi`, `bù tài`) or spoken sandhi tones (`yì bēi`, `bú tài`)? (Currently lexical tones are used, with neutral tone for grammatical complements like `shuì bu zháo` and `kànkan`.)
5. **Voice selection & accent variety:** For HSK 1–3 we recommend standard Putonghua voices; for HSK 4–6, do you want to introduce regional Mandarin accents (e.g. Beijing erhua, southern/Taiwanese Mandarin) in ElevenLabs voice casting?
6. **Impact of transcript hints on SRS:** If a learner scores `3/3` on the quiz *after* revealing English in the Player, should the clip still be marked mastered, or softly scheduled for a no-transcript re-listen in 3 days?

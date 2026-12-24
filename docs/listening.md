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
| **Entry** | `design/Listening.dc.html` | Dropdown `LevelPicker` (levels `1..7`; defaults to `PROFILE_LEVEL`, the handed-over `profile.level`; HSK 1–3 selectable for an HSK 3 learner, and a pick sets the app-wide level through `writeProfileLevel` (`docs/account.md`, Prototype session handoff); tapping locked HSK 4–7 opens a non-dead-end unlock notice linking to `TestMe.dc.html` and `ProfilePreview.dc.html` for `HSK N+1`), level-accurate clip-type tabs (L1), clip cards derived from `LISTENING_CLIPS` showing `type · length · questions` plus status (tapping writes `writeSession('listening.clip', clipId)`), and `Review missed clips` (writes `writeSession('listening.clip', missedClipId)`). | Back → `Main.dc.html`; Clip card → `ListeningPlayer.dc.html`; Review missed clips → `ListeningReview.dc.html`; Unlock notice → `TestMe.dc.html` / `ProfilePreview.dc.html` |
| **Player** | `design/ListeningPlayer.dc.html` | Reads and watches `listening.clip` and `listening.level` (default: the level's first clip). Clean title header (`LISTEN · HSK N`), one-line **Exam conditions** switch (`Plays twice · no pause or text` at HSK 1–3; `Plays once · no pause or text` at HSK 4+), dynamic line-segmented waveform (derived from `clip.lines.length`), `Play/Pause` (`Playing…` status; plays recorded audio when present or runs silently on its timer when `clip.audio` is `null`), `0.75× / 1×` speed toggle, `Line` replay, and one progressive transcript disclosure control (`Show Hanzi` → `Add Pinyin` → `Add English` → `Hide transcript`, `aria-expanded`, plus early `Hide`). | Back → `Listening.dc.html`; Primary CTA → `ListeningQuiz.dc.html` (preserves `listening.clip`) |
| **Questions** | `design/ListeningQuiz.dc.html` | Reads and watches `listening.clip` and `listening.level` (default: the level's first clip). Comprehension quiz matching the clip's HSK level: HSK 1–2 show tone-marked pinyin above every printed Chinese option (and above the Practice prompt); HSK 3 shows Chinese-only options with no pinyin (plus an English teaching item on `hsk3-dialogue-cafe`). Inherits `Exam conditions` from `ListeningPlayer` (`listening.examMode`, handed over by the Player); inline mini audio bar plays the clip recording or runs silently on its timer, shows `0.75× / 1×` in Practice mode or a plays-left indicator (`2 plays left` at HSK 1–3, `1 play left` at HSK 4+) that resets per question on Next; instant feedback quotes the evidence line from `clip.lines` with tone-marked pinyin and the plain Chinese grammar pattern. | Back → `ListeningPlayer.dc.html` (preserves `listening.clip`); Final CTA (unlocked after answering final question) → `ListeningReview.dc.html` (preserves `listening.clip`) |
| **Review** | `design/ListeningReview.dc.html` | Reads and watches `listening.clip` and `listening.level` (default: the level's first clip). Score summary computed from `clip` + the attempt handed over in `listening.attempt` by `ListeningQuiz.dc.html`, transcript showing Hanzi + tone-marked Pinyin by default with English tucked behind an **`English`** disclosure button (`aria-expanded` / `aria-controls`, collapsed by default), `All / Missed` filter (hidden when `0` missed), badges only on missed lines (`Missed · Q2`), inline `<mark>` highlighting via `evidenceRange`, timed per-line audio replay (`Playing…`, using `clip.audio.lines[id]` or timer fallback), plain-pattern explanation cards, and `docs/srs.md` due interval. | Back → `Listening.dc.html`; Secondary CTA → `Listening.dc.html` (`All clips`); Primary CTA → `ListeningPlayer.dc.html` (preserves `listening.clip`) |

### 3.1 Session Handoff & Prototype Fixtures
- **Level:** `listening.level` (the app-wide level, written only by `writeProfileLevel`, `docs/account.md`) is read and watched by `Listening.dc.html` (`listeningLevelFrom`: unlocked levels only, else `PROFILE_LEVEL`), so `All clips` and Back return to the level the learner was on.
- **Exam conditions and the attempt (also handed over):** `listening.examMode` (`true` / `false`, written by the Player's *Exam conditions* switch; read and watched by the Player and the Quiz, so the quiz plays under the same rule; anything but `true` means practice) and `listening.attempt` (`{ clipId, missedQuestionIds[], usedSlowSpeed, maxTranscriptStage }`, written by the Quiz on every answer; read and watched by the Review, which validates that the attempt belongs to its clip and that every id is one of the clip's questions, else shows the sample attempt `SAMPLE_ATTEMPT`, Q2 missed, used only when the Review opens on its own). `maxTranscriptStage` (`0..3`) comes from `listening.transcriptStage` (`{ clipId, max }`), which the Player writes when the learner reveals a deeper transcript layer (1 Hanzi, 2 + pinyin, 3 + English) and the hub clears on every clip pick; it is read through `listeningTranscriptStageFrom(v, clipId)`, so the Review's rating reaches **Hard** when English was shown (§4.4). `PRIOR_SRS` (the clip's review state before this attempt) stays a session fixture set by the Review's last save.
- **Handoff key:** `listening.clip` (stored via shared `writeSession` / `readSession` / `watchSession` from `scripts/passrule.py`, under `hskApp.listening.clip`).
  - **Writers:** `Listening.dc.html` writes the tapped clip's `id` on every clip card (`ListeningPlayer.dc.html`) and on `Review missed clips` (`ListeningReview.dc.html`). `ListeningPlayer.dc.html`, `ListeningQuiz.dc.html` and `ListeningReview.dc.html` preserve the active `clipId` across every link between them (`Answer questions`, `Back to Player`, `See results & transcript`, `Listen again`).
  - **Readers / watchers:** `ListeningPlayer.dc.html`, `ListeningQuiz.dc.html` and `ListeningReview.dc.html` read `listening.clip` on construction via `listeningClipIdFrom(...)` (accepting only a clip of the current Listening level and otherwise falling back to that level's first clip, so an HSK 1 learner never lands on an HSK 3 clip) and subscribe with `watchSession('listening.clip', ...)` and `watchSession('listening.level', ...)` while mounted (unwatching on unmount); the level is watched because a level switch with nothing picked leaves `listening.clip` unchanged. Lookups by id go through `listeningClipById(id)`, which throws on an unknown id.
- **Level fallback:** with no `listening.level` handed over, the screens open on `PROFILE_LEVEL` (the learner's level handed over as `profile.level`; HSK 3 when nothing was). Exam conditions and the attempt are handed over (above); nothing else in Listening is a session fixture.

---

## 4. Data Requirements

### 4.1 Level Identity & Access Rules
- Level IDs are integers `1..6` and **`7` for HSK 7–9** (never string keys `'7-9'` or `'HSK 7–9'`). Labels and cumulative word counts come from `data/hsk/2025/levels.json` via the shared `levels` module (`docs/code-standards.md` §1):
  - `1`: HSK 1 (300), `2`: HSK 2 (500), `3`: HSK 3 (1,000), `4`: HSK 4 (2,000), `5`: HSK 5 (3,600), `6`: HSK 6 (5,400), `7`: HSK 7–9 (11,000).
- **Access rule (`docs/architecture.md`, `docs/account.md` §4):** A learner may practise levels `1 .. highest_unlocked_level`. For the sample learner (`hsk_level = 3`, `highest_unlocked_level = 3`), levels `1–3` are selectable in `LevelPicker` and levels `4–7` appear locked with an unlock hint derived from `highest_unlocked_level`. Tapping a locked level never dead-ends: it opens a calm notice linking to `TestMe.dc.html` (take the HSK N mock) and, for `highest_unlocked_level + 1`, `ProfilePreview.dc.html` (read-only preview).

### 4.2 Canonical Clip Document (Single Source of Truth)
In the prototype, all four Listening screens share one master catalogue `LISTENING_CLIPS` in `scripts/units/listening.js` (synced by `scripts/passrule.py`), with helper units `listeningClipById`, `listeningClipIdFrom`, `listeningClipDurationSec`, `listeningClipsForLevel`, `makeTrack`, and `syncTrack`. Entry, Player, Questions, and Review all read the same canonical `ClipDocument` (eliminating per-screen clip copies, drifted fields, and pre-sliced highlight strings). Derived values — level label (`levels.byId(clip.level).label`), exam play count (`levels.exam(clip.level).listenPlays`: 2 for HSK 1–3, 1 for HSK 4–7–9), total duration (`lines[lines.length - 1].endSec`), and question count (`questions.length`) — are computed rather than stored on the clip. Each clip carries `audio`: `{ full, lines: { [lineId]: path } }`; all nine clips are recorded. In `app/` a clip without audio is not shipped. The app's file is `data/content/listening/clips.json`, with the shape in `shared/schemas/listening-clips.schema.json`. It writes the catalogue's `py` / `en` as `pinyin` / `english` and drops what can be derived (question labels). The subject word of a question's label ("FOOD") is dropped too: it would give a hint before the audio. The speakers are stored as written, in `speakerSummary` ("A woman and a man"):

What the schema cannot say:
- `id` starts with `hsk<level>-`; a question id is `<clipId>/q<n>`; line ids are unique in the clip.
- `audio.lines` is keyed by line id, one entry per line. Slow speed is a playback rate (§7.5), not a file.
- `endSec` is after `startSec`. `bars` are the normalised waveform heights of the line.
- `evidenceRange` is `[charStart, charEnd]` into the `zh` of an evidence line, for the `<mark>`; `evidenceQuotePy` is the tone-marked pinyin of that slice, copied from the line's `pinyin`.
- `examPart` is metadata, never shown on practice screens; `null` for teaching items. `grammarIds` are never shown.
- `promptZh` is the spoken question ("问：…", audio only in exam conditions) and `spoken` its recording; `promptPinyin` is its pinyin, stored at HSK 1–2 only; `promptEn` is a teaching question's text.
- `grammarSummary` is the plain Chinese pattern with tone-marked pinyin, without grammar ids, shown as written. Each pattern is `pattern (pinyin)`, and several are joined by ` · `: `很 + adj. (hěn + adj.) · 多少钱 (duōshao qián)`. The pinyin reads the Chinese characters of the pattern. The open slots are written in English in both halves (`A`, `B`, `adj.`, `verb`, `noun`, `number`, `place`, `direction`). A part with no Chinese needs no pinyin.
- A `spoken_mcq` has `promptZh` and `spoken`, and its `examPart` is a part of its level whose items are a spoken question with printed options (HSK 1 L2 or L4, HSK 2 L3, HSK 3 L2 or L3). A `teaching_mcq` has `promptEn` and no `examPart`. A clip's `examPart` is one of the same parts, or `null`.
- Every Chinese option has `pinyin` at HSK 1–2 and none has it from HSK 3. The options of a question differ (by picture where they have one).
- The first line starts at 0 and each line starts where the one before ends. A line's recording is at most 0.1 s longer than its slot. The full recording ends within 0.5 s of the last `endSec`. `spoken.sec` is not less than the recording's length and less than 1.5 s above it.
- Each clip has at least one word of its own level, and the first part of each topic is a topic of that level's word list (§5.2; the lists write `Basic Information` as `Basic Info`).
- A spoken question at HSK 1–3 has 3 options. A question has at least one evidence line; with several, the marked slice is in the line whose pinyin holds `evidenceQuotePy`.
- Every recording is the one of its text in `assets/audio/README.md` or `r11/manifest.json`.

### 4.3 Audio Playback & Timer Contract
All three playback screens (`ListeningPlayer`, `ListeningQuiz`, `ListeningReview`) share one audio behaviour (`useAudio()`, `docs/code-standards.md` §1):
- One active `HTMLAudioElement` at a time.
- Single slow speed constant: **`audio.SLOW_RATE = 0.75`** (`duration` and timestamps adjust by `Math.round(sec / 0.75)` and format with `format.duration(sec)` as `m:ss`).
- Active playback always displays `"Playing…"` (with play count `"Playing… 1 of 2"` in Exam conditions).
- All playback timers and audio elements stop and clean up on `componentWillUnmount` / effect cleanup.

### 4.4 Attempt State & Spaced Repetition (`docs/srs.md`)
- The clip is a `review_items` row (`kind = 'clip'`); a clip with a row has been completed, one without is unplayed. The attempt itself stays on the device and is not stored.
- Session tracking records `answers[]`, `missedQuestionIds[]`, `maxTranscriptStageUsed` (`0..3`), `usedSlowSpeed`, and `usedExamConditions`.
- All scheduling math, next-review intervals, ease updates, and due-date formatting come from the single shared `srs` module (`docs/srs.md`, Next review); Listening only picks the rating:
  - **Again** (also added to `Review missed clips`): 1 or more missed questions.
  - **Hard**: all questions correct, but English transcript (`Layer 3`) was revealed before answering.
  - **Good**: all questions correct with at most Hanzi/Pinyin hints (`Layer 1–2`) or `0.75×` speed.
  - **Easy**: all questions correct at `1×` speed with transcript hidden (`Layer 0`). Exam conditions lock both until the plays finish and need no rule of their own; a hint revealed afterwards counts like any other.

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

## 6. Prototype Clips (HSK 1–3 — 2025 Syllabus)

All nine prototype clips across HSK 1, HSK 2, and HSK 3 live in `scripts/units/listening.js` (`LISTENING_CLIPS`) and are selectable from `Listening.dc.html`. Every word and reading in each level `N` clip and its quiz options is verified against `data/hsk/2025/hsk1.json` … `hskN.json`, with zero higher-level vocabulary. Pinyin uses tone marks with real tone changes (`yí`/`yì`, `bú`, neutral tones).

**Verified non-standalone tokens (HSK 1–3):**
- **HSK 1 (`hsk1-rest`):** `杯` (HSK 1 borrowed classifier `G1-013`, from `杯子` HSK 1).
- **HSK 2 (`hsk2-subway`):** `地铁站` (`地铁` HSK 2 + `站` HSK 2).
- **HSK 3 (`hsk3-dialogue-cafe`):** `咖啡店` (`咖啡` HSK 2 + `店` HSK 1), `杯` (`G1-013`), `看看` (reduplication of `看` HSK 1).
- **HSK 3 (`hsk3-dialogue-office`):** `雨伞` (`雨` HSK 1 + `伞` HSK 3), `会议室` (`会议` HSK 3 + `室` HSK 3), `刮风` (`刮` HSK 3 + `风` HSK 3), `下大雨` (`下雨` HSK 1 + `大` HSK 1), `高铁票` (`高铁` HSK 3 + `票` HSK 2), proper city name `上海` (`上` HSK 1 + `海` HSK 3).
- **HSK 3 (`hsk3-monologue-train`):** `下大雨` (`下雨` HSK 1 + `大` HSK 1), `二十` (`二` HSK 1 + `十` HSK 1), proper city name `上海`.

### HSK 1 Clips (3 clips · short, slow ~3 chars/s, 3 Chinese options A–C with pinyin)

1. **`hsk1-rest` — *At the restaurant* (`在饭店 · zài fàndiàn`)** · Dialogue · 4 turns · 31 hanzi · Est. `0:13`
   - Lines: `[A]` `你好！你想吃什么？` (0–3s) · `[B]` `我要饺子和米饭。` (3–6s) · `[A]` `好的。你想喝茶吗？` (6–9s) · `[B]` `不喝茶，我要一杯水。谢谢！` (9–13s)
   - Questions (pinyin shown above options): Q1 `问：男的想吃什么？` → **B `饺子和米饭`**; Q2 `问：男的要喝什么？` → **C `水`** (`evidenceRange [4, 9]` on line 4); Q3 `问：他们在哪儿？` → **A `饭店`**.
2. **`hsk1-weather` — *Weather today* (`今天的天气 · jīntiān de tiānqì`)** · Phrases · 3 lines · 33 hanzi · Est. `0:12`
   - Lines: `[A]` `今天上午不下雨，天气很好。` (0–4s) · `[A]` `中午有点儿热，我想喝冷水。` (4–8s) · `[A]` `明天会下雨，也会有点儿冷。` (8–12s)
   - Questions (pinyin shown above options): Q1 `问：今天上午天气怎么样？` → **B `很好`**; Q2 `问：中午天气怎么样？` → **A `有点儿热`** (`evidenceRange [0, 6]` on line 2); Q3 `问：明天天气怎么样？` → **C `会下雨，有点儿冷`**.
3. **`hsk1-fruit` — *Buying fruit* (`买水果 · mǎi shuǐguǒ`)** · Spoken Q&A · 4 lines · 39 hanzi · Est. `0:16`
   - Lines: `[A]` `请问，这个苹果多少钱？` (0–4s) · `[B]` `不贵，三块钱一个，非常好吃。` (4–8s) · `[A]` `太好了！我要五个苹果。` (8–12s) · `[B]` `五个十五块钱。给您水果！` (12–16s)
   - Questions (pinyin shown above options): Q1 `问：一个苹果多少钱？` → **A `三块钱`**; Q2 `问：女的要买几个苹果？` → **B `五个`** (`evidenceRange [4, 10]` on line 3); Q3 `问：五个苹果多少钱？` → **C `十五块钱`**.

### HSK 2 Clips (3 clips · ~4 chars/s, 3 Chinese options A–C with pinyin)

1. **`hsk2-subway` — *Taking the subway* (`坐地铁 · zuò dìtiě`)** · Dialogue · 4 turns · 67 hanzi · Est. `0:20`
   - Lines: `[A]` `我们今天怎么去商场？坐公交车还是坐地铁？` (0–5s) · `[B]` `坐地铁吧。坐地铁比坐公交车快，也不远。` (5–10s) · `[A]` `地铁站离这里近吗？要走几分钟？` (10–14s) · `[B]` `很近，从门口走路五分钟就到了。我们现在出门吧！` (14–20s)
   - Questions (pinyin shown above options): Q1 `问：他们今天要去哪儿？` → **B `商场`**; Q2 `问：男的为什么想坐地铁？` → **A `比公交车快`** (`evidenceRange [5, 14]` on line 2); Q3 `问：从门口走路到地铁站要几分钟？` → **A `五分钟`**.
2. **`hsk2-way` — *Asking for directions* (`问路 · wèn lù`)** · Dialogue · 4 turns · 53 hanzi · Est. `0:18`
   - Lines: `[A]` `不好意思，请问这儿旁边有药店吗？` (0–4s) · `[B]` `有。你从这条路往前走，到前面再往左走。` (4–9s) · `[A]` `药店在左边还是右边？` (9–13s) · `[B]` `在右边，就在一个饭馆后面，很好找。` (13–18s)
   - Questions (pinyin shown above options): Q1 `问：女的想去哪儿？` → **B `药店`**; Q2 `问：男的让她到前面往哪边走？` → **A `往左走`** (`evidenceRange [11, 18]` on line 2); Q3 `问：药店在哪儿？` → **B `饭馆后面`**.
3. **`hsk2-trip` — *A trip by plane* (`坐飞机去旅游 · zuò fēijī qù lǚyóu`)** · Monologue · 4 lines · 68 hanzi · Est. `0:24`
   - Lines: `[N]` `我下个月要跟朋友一起坐飞机出国旅游。` (0–6s) · `[N]` `机票和酒店都已经准备好了，我真高兴！` (6–12s) · `[N]` `因为飞机早上八点飞，所以我们六点就去机场。` (12–18s) · `[N]` `希望那几天天气不错，我们都玩得很高兴。` (18–24s)
   - Questions (pinyin shown above options): Q1 `问：他下个月要跟谁一起去旅游？` → **B `朋友`**; Q2 `问：他们为什么六点就去机场？` → **B `飞机早上八点飞`** (`evidenceRange [0, 9]` on line 3); Q3 `问：什么已经准备好了？` → **C `机票和酒店`**.

### HSK 3 Clips (3 clips · ~5 chars/s, 3 Chinese-only options A–C without pinyin)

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

### Planned Locked-Level Catalog Titles (HSK 4–7–9)
- **HSK 4–7–9 (locked until unlocked by mock exam; planned library titles):**
  - **HSK 4:** *Job interview* (`工作面试 · gōngzuò miànshì`), *Online shopping* (`网上购物 · wǎngshang gòuwù`), *Office notice* (`公司通知 · gōngsī tōngzhī`).
  - **HSK 5:** *Discussing a project* (`讨论项目 · tǎolùn xiàngmù`), *Workplace expressions* (`职场表达 · zhíchǎng biǎodá`), *City traffic report* (`城市交通报告 · chéngshì jiāotōng bàogào`).
  - **HSK 6:** *AI and education* (`人工智能与教育 · réngōng zhìnéng yǔ jiàoyù`), *Environmental policy* (`环保政策 · huánbǎo zhèngcè`), *Cultural interview* (`文化采访 · wénhuà cǎifǎng`).
  - **HSK 7–9:** *Tech ethics debate* (`科技伦理辩论 · kējì lúnlǐ biànlùn`), *Academic discourse* (`学术话语 · xuéshù huàyǔ`), *Economic outlook* (`经济展望 · jīngjì zhǎnwàng`).

---

## 7. Audio Needs (ElevenLabs Specification)

**Status (2026-12-06):** all nine clips are recorded, line by line and as full clips (`assets/audio/README.md`, round 9), and each clip's `startSec` / `endSec` are measured from its recording. The 26 spoken questions are recorded too (round 10, Nostos): each Chinese question carries `spoken: { src, sec }`, and in exam mode `ListeningQuiz` plays the clip, waits `EXAM_QUESTION_LEAD_SEC` (1 s), then speaks the question, on every play (twice at HSK 1–3), as the HSK recording does. The English teaching item on `hsk3-dialogue-cafe` has no spoken form.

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

### 7.4 Voice Casting & Recorded Lines

Every line below **is recorded** (`assets/audio/README.md`). The tables stay as the record of what was asked for.

Voice mapping for all new recordings:
- **Yun** — female, standard Beijing Mandarin (Speaker `A` in dialogues and single-speaker phrases)
- **Zen** — male, standard Mandarin (Speaker `B` in dialogues and Speaker `N` in monologues / station PA)

Every new line below is played as a stitched full clip in `ListeningPlayer.dc.html` & `ListeningQuiz.dc.html`, and as individual per-line replays in `ListeningReview.dc.html`. After recording, replace the estimated `startSec`/`endSec` per line and set `audio: { full, lines: { 1: ..., ... } }` in `scripts/units/listening.js`.

| Clip (Level) | Line | Voice | Exact Text to Record | Chinese Chars | Screens Playing It |
|---|---|---|---|---:|---|
| `hsk1-rest` (HSK 1) | 1 | Yun | `你好！你想吃什么？` | 7 | ListeningPlayer, ListeningQuiz, ListeningReview |
| `hsk1-rest` (HSK 1) | 2 | Zen | `我要饺子和米饭。` | 7 | ListeningPlayer, ListeningQuiz, ListeningReview |
| `hsk1-rest` (HSK 1) | 3 | Yun | `好的。你想喝茶吗？` | 7 | ListeningPlayer, ListeningQuiz, ListeningReview |
| `hsk1-rest` (HSK 1) | 4 | Zen | `不喝茶，我要一杯水。谢谢！` | 10 | ListeningPlayer, ListeningQuiz, ListeningReview |
| `hsk1-weather` (HSK 1) | 1 | Yun | `今天上午不下雨，天气很好。` | 11 | ListeningPlayer, ListeningQuiz, ListeningReview |
| `hsk1-weather` (HSK 1) | 2 | Yun | `中午有点儿热，我想喝冷水。` | 11 | ListeningPlayer, ListeningQuiz, ListeningReview |
| `hsk1-weather` (HSK 1) | 3 | Yun | `明天会下雨，也会有点儿冷。` | 11 | ListeningPlayer, ListeningQuiz, ListeningReview |
| `hsk1-fruit` (HSK 1) | 1 | Yun | `请问，这个苹果多少钱？` | 9 | ListeningPlayer, ListeningQuiz, ListeningReview |
| `hsk1-fruit` (HSK 1) | 2 | Zen | `不贵，三块钱一个，非常好吃。` | 11 | ListeningPlayer, ListeningQuiz, ListeningReview |
| `hsk1-fruit` (HSK 1) | 3 | Yun | `太好了！我要五个苹果。` | 9 | ListeningPlayer, ListeningQuiz, ListeningReview |
| `hsk1-fruit` (HSK 1) | 4 | Zen | `五个十五块钱。给您水果！` | 10 | ListeningPlayer, ListeningQuiz, ListeningReview |
| `hsk2-subway` (HSK 2) | 1 | Yun | `我们今天怎么去商场？坐公交车还是坐地铁？` | 18 | ListeningPlayer, ListeningQuiz, ListeningReview |
| `hsk2-subway` (HSK 2) | 2 | Zen | `坐地铁吧。坐地铁比坐公交车快，也不远。` | 15 | ListeningPlayer, ListeningQuiz, ListeningReview |
| `hsk2-subway` (HSK 2) | 3 | Yun | `地铁站离这里近吗？要走几分钟？` | 13 | ListeningPlayer, ListeningQuiz, ListeningReview |
| `hsk2-subway` (HSK 2) | 4 | Zen | `很近，从门口走路五分钟就到了。我们现在出门吧！` | 21 | ListeningPlayer, ListeningQuiz, ListeningReview |
| `hsk2-way` (HSK 2) | 1 | Yun | `不好意思，请问这儿旁边有药店吗？` | 14 | ListeningPlayer, ListeningQuiz, ListeningReview |
| `hsk2-way` (HSK 2) | 2 | Zen | `有。你从这条路往前走，到前面再往左走。` | 16 | ListeningPlayer, ListeningQuiz, ListeningReview |
| `hsk2-way` (HSK 2) | 3 | Yun | `药店在左边还是右边？` | 9 | ListeningPlayer, ListeningQuiz, ListeningReview |
| `hsk2-way` (HSK 2) | 4 | Zen | `在右边，就在一个饭馆后面，很好找。` | 14 | ListeningPlayer, ListeningQuiz, ListeningReview |
| `hsk2-trip` (HSK 2) | 1 | Zen | `我下个月要跟朋友一起坐飞机出国旅游。` | 17 | ListeningPlayer, ListeningQuiz, ListeningReview |
| `hsk2-trip` (HSK 2) | 2 | Zen | `机票和酒店都已经准备好了，我真高兴！` | 15 | ListeningPlayer, ListeningQuiz, ListeningReview |
| `hsk2-trip` (HSK 2) | 3 | Zen | `因为飞机早上八点飞，所以我们六点就去机场。` | 19 | ListeningPlayer, ListeningQuiz, ListeningReview |
| `hsk2-trip` (HSK 2) | 4 | Zen | `希望那几天天气不错，我们都玩得很高兴。` | 17 | ListeningPlayer, ListeningQuiz, ListeningReview |
| `hsk3-dialogue-office` (HSK 3) | 1 | Yun | `你刚才看见我的雨伞了吗？我到处找都找不到。` | 19 | ListeningPlayer, ListeningQuiz, ListeningReview |
| `hsk3-dialogue-office` (HSK 3) | 2 | Zen | `是不是忘在会议室里了？上午开会的时候，你带着伞进去的。` | 24 | ListeningPlayer, ListeningQuiz, ListeningReview |
| `hsk3-dialogue-office` (HSK 3) | 3 | Yun | `对！我把伞放在桌子旁边了，开完会就忘记拿了。` | 19 | ListeningPlayer, ListeningQuiz, ListeningReview |
| `hsk3-dialogue-office` (HSK 3) | 4 | Zen | `外面已经开始刮风了，下午可能会下大雨，你快去拿吧。` | 22 | ListeningPlayer, ListeningQuiz, ListeningReview |
| `hsk3-dialogue-office` (HSK 3) | 5 | Yun | `谢谢你告诉我！明天去上海的高铁票你买好了吗？` | 20 | ListeningPlayer, ListeningQuiz, ListeningReview |
| `hsk3-dialogue-office` (HSK 3) | 6 | Zen | `早就买好了，手机上就能看。坐高铁虽然比坐飞机慢一点儿，可是更方便。` | 29 | ListeningPlayer, ListeningQuiz, ListeningReview |
| `hsk3-monologue-train` (HSK 3) | 1 | Zen | `大家好，请注意：今天因为下大雨，去上海的火车要晚二十分钟开。` | 26 | ListeningPlayer, ListeningQuiz, ListeningReview |
| `hsk3-monologue-train` (HSK 3) | 2 | Zen | `这班火车应该十点十分开，现在十点半才开。` | 18 | ListeningPlayer, ListeningQuiz, ListeningReview |
| `hsk3-monologue-train` (HSK 3) | 3 | Zen | `请大家带好自己的行李，先在三号门旁边休息一会儿，不用着急。` | 26 | ListeningPlayer, ListeningQuiz, ListeningReview |
| `hsk3-monologue-train` (HSK 3) | 4 | Zen | `如果大家渴了，三号门旁边就有商店，可以买水和饮料。` | 22 | ListeningPlayer, ListeningQuiz, ListeningReview |
| `hsk3-monologue-train` (HSK 3) | 5 | Zen | `如果还有其他问题，可以去三号门前面问我们。谢谢大家！` | 23 | ListeningPlayer, ListeningQuiz, ListeningReview |

**Totals (all 8 new clips, 34 lines):**
- **HSK 1 (3 clips):** 103 Chinese characters (126 incl. punctuation)
- **HSK 2 (3 clips):** 188 Chinese characters (214 incl. punctuation)
- **HSK 3 (2 new clips):** 248 Chinese characters (280 incl. punctuation)
- **Grand total:** **539 Chinese characters** (620 characters including punctuation) — within the 650-character budget.

### 7.5 Speed Variants (`1×` and `0.75×`)
- **Normal (`1×`):** Generated at the level's Table 7.2 `speed` setting.
- **Slow (`0.75×` — `audio.SLOW_RATE`):** Available in Practice mode on `ListeningPlayer` and `ListeningQuiz` (locked off in Exam conditions). Played from the `1×` file with pitch-preserving `HTMLAudioElement.playbackRate = 0.75` (`preservesPitch = true`), as in every other section; no slow files are made. Because lines are stitched with known `startSec`/`endSec` boundaries, **Line** replay and Review per-line replay seek directly within the main file.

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

1. **Pinyin tone-sandhi convention:** Transcripts currently follow `data/hsk/2025/` spellings (`búdàn`, `yíyàng`, `yìqǐ`, `búyòng`, `yíhuìr`, `yìdiǎnr`) with neutral tone on grammatical complements (`shuì bu hǎo`, `kànkan`) and lexical tones elsewhere (`yī bēi`). Confirm whether to keep this hybrid convention or apply full spoken tone sandhi (`yì bēi`) throughout.
2. **Regional Mandarin variety at HSK 5–9 (L3):** Confirm which specific ElevenLabs voice profiles / regional accents (e.g., Beijing erhua, southern Mandarin) should be included in the HSK 5–9 voice pool.
3. **Exam-conditions gap duration:** Official HSK 1–3 recordings pause roughly 3–8 s between the two plays (`UNVERIFIED` as a fixed rule in `docs/hsk-exam-format.md` §9). Built as one constant, 6 s with a countdown indicator, until you say otherwise.

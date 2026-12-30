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
Listening.dc.html ── Topics tile ──► a topic ──┐   Hear again ──► the heard clips ──┐
  │ (next clip, To review)                     │                                    │
  ▼                                            ▼                                    ▼
ListeningPlayer.dc.html ◄───────────────────────────────────────────────────────────┘
  │ (Answer questions)
  ▼
ListeningQuiz.dc.html
  │ (See results & transcript)
  ▼
ListeningReview.dc.html ──► ListeningPlayer.dc.html (Next clip, Listen again)
```

In `app/` the hub is `/listening`, a topic `/listening/topic?t=<tile>` and Hear again `/listening/heard`; §3.2 says what they hold.

| Screen | File | Role | Links Out |
|---|---|---|---|
| **Entry** | `design/Listening.dc.html` | Dropdown `LevelPicker` (levels `1..7`; defaults to `PROFILE_LEVEL`, the handed-over `profile.level`; HSK 1–3 selectable for an HSK 3 learner, and a pick sets the app-wide level through `writeProfileLevel` (`docs/account.md`, Prototype session handoff); tapping locked HSK 4–7 opens a non-dead-end unlock notice linking to `TestMe.dc.html` and `ProfilePreview.dc.html` for `HSK N+1`), then the next clip, `To review`, `Topics`, a topic and `Hear again` as §3.2 has them. The prototype shows the sample clips of `scripts/units/listening.js`, takes their state from its `SAMPLE_HEARD` fixture, and has no offline state. A tap on a clip writes `writeSession('listening.clip', clipId)`. | Back → `Main.dc.html` (from a topic or Hear again, to the hub); `Listen`, `To review` and a clip row → `ListeningPlayer.dc.html`; Unlock notice → `TestMe.dc.html` / `ProfilePreview.dc.html` |
| **Player** | `design/ListeningPlayer.dc.html` | Reads and watches `listening.clip` and `listening.level` (default: the level's first clip). Clean title header (`LISTEN · HSK N`), one-line **Exam conditions** switch (`Plays twice · no pause or text` at HSK 1–3; `Plays once · no pause or text` at HSK 4+), dynamic line-segmented waveform (derived from `clip.lines.length`), `Play/Pause` (`Playing…` status; plays recorded audio when present or runs silently on its timer when `clip.audio` is `null`), `0.75× / 1×` speed toggle, `Line` replay, and one progressive transcript disclosure control (`Show Hanzi` → `Add Pinyin` → `Add English` → `Hide transcript`, `aria-expanded`, plus early `Hide`). | Back → `Listening.dc.html`; Primary CTA → `ListeningQuiz.dc.html` (preserves `listening.clip`) |
| **Questions** | `design/ListeningQuiz.dc.html` | Reads and watches `listening.clip` and `listening.level` (default: the level's first clip). Comprehension quiz matching the clip's HSK level: HSK 1–2 show tone-marked pinyin above every printed Chinese option (and above the Practice prompt); HSK 3 shows Chinese-only options with no pinyin (plus an English teaching item on `hsk3-dialogue-cafe`). Inherits `Exam conditions` from `ListeningPlayer` (`listening.examMode`, handed over by the Player); inline mini audio bar plays the clip recording or runs silently on its timer, shows `0.75× / 1×` in Practice mode or a plays-left indicator (`2 plays left` at HSK 1–3, `1 play left` at HSK 4+) that resets per question on Next; instant feedback quotes the evidence line from `clip.lines` with tone-marked pinyin and the plain Chinese grammar pattern. | Back → `ListeningPlayer.dc.html` (preserves `listening.clip`); Final CTA (unlocked after answering final question) → `ListeningReview.dc.html` (preserves `listening.clip`) |
| **Review** | `design/ListeningReview.dc.html` | Reads and watches `listening.clip` and `listening.level` (default: the level's first clip). Score summary computed from `clip` + the attempt handed over in `listening.attempt` by `ListeningQuiz.dc.html`, transcript showing Hanzi + tone-marked Pinyin by default with English tucked behind an **`English`** disclosure button (`aria-expanded` / `aria-controls`, collapsed by default), `All / Missed` filter (hidden when `0` missed; in `app/` its `Missed (N)` is the only count of what was missed), badges only on missed lines (`Missed · Q2`), inline `<mark>` highlighting via `evidenceRange`, timed per-line audio replay (`Playing…`, using `clip.audio.lines[id]` or timer fallback), plain-pattern explanation cards, and `docs/srs.md` due interval. In `app/` the dock is the one of §3.2 (`Next clip`, `Listen again`); the prototype still has `All clips`. | Back → where the learner started (prototype: `Listening.dc.html`); Primary CTA → the next clip's Player (prototype: `ListeningPlayer.dc.html`, preserving `listening.clip`) |

### 3.1 Session Handoff & Prototype Fixtures
- **Level:** `listening.level` (the app-wide level, written only by `writeProfileLevel`, `docs/account.md`) is read and watched by `Listening.dc.html` (`listeningLevelFrom`: unlocked levels only, else `PROFILE_LEVEL`), so `All clips` and Back return to the level the learner was on.
- **Exam conditions and the attempt (also handed over):** `listening.examMode` (`true` / `false`, written by the Player's *Exam conditions* switch; read and watched by the Player and the Quiz, so the quiz plays under the same rule; anything but `true` means practice) and `listening.attempt` (`{ clipId, missedQuestionIds[], usedSlowSpeed, maxTranscriptStage }`, written by the Quiz on every answer; read and watched by the Review, which validates that the attempt belongs to its clip and that every id is one of the clip's questions, else shows the sample attempt `SAMPLE_ATTEMPT`, Q2 missed, used only when the Review opens on its own). `maxTranscriptStage` (`0..3`) comes from `listening.transcriptStage` (`{ clipId, max }`), which the Player writes when the learner reveals a deeper transcript layer (1 Hanzi, 2 + pinyin, 3 + English) and the hub clears on every clip pick; it is read through `listeningTranscriptStageFrom(v, clipId)`, so the Review's rating reaches **Hard** when English was shown (§4.4). `PRIOR_SRS` (the clip's review state before this attempt) stays a session fixture set by the Review's last save.
- **Handoff key:** `listening.clip` (stored via shared `writeSession` / `readSession` / `watchSession` from `scripts/passrule.py`, under `hskApp.listening.clip`).
  - **Writers:** `Listening.dc.html` writes the tapped clip's `id` on every clip card (`ListeningPlayer.dc.html`) and on `Review missed clips` (`ListeningReview.dc.html`). `ListeningPlayer.dc.html`, `ListeningQuiz.dc.html` and `ListeningReview.dc.html` preserve the active `clipId` across every link between them (`Answer questions`, `Back to Player`, `See results & transcript`, `Listen again`).
  - **Readers / watchers:** `ListeningPlayer.dc.html`, `ListeningQuiz.dc.html` and `ListeningReview.dc.html` read `listening.clip` on construction via `listeningClipIdFrom(...)` (accepting only a clip of the current Listening level and otherwise falling back to that level's first clip, so an HSK 1 learner never lands on an HSK 3 clip) and subscribe with `watchSession('listening.clip', ...)` and `watchSession('listening.level', ...)` while mounted (unwatching on unmount); the level is watched because a level switch with nothing picked leaves `listening.clip` unchanged. Lookups by id go through `listeningClipById(id)`, which throws on an unknown id.
- **Level fallback:** with no `listening.level` handed over, the screens open on `PROFILE_LEVEL` (the learner's level handed over as `profile.level`; HSK 3 when nothing was). Exam conditions and the attempt are handed over (above); nothing else in Listening is a session fixture.

### 3.2 Choosing a clip (about 100 a level)

**The hub** holds, top to bottom: header and `LevelPicker`; the **next clip** card (reason, topic · length, titles, `Listen`); `To review` with a count of the due clips other than the one on the card (hidden at none; opens the one that has waited longest); `Topics`, one tile for each topic the level has, showing `heard/total`, and a check when all are heard and none is missed; `Hear again` (only once a clip has been heard). There is no type or length filter and no list of all clips.

**Next clip**, of the level (in a topic: of the topic), the first that applies:

1. Not heard (no row), shortest first. Of the three shortest, the first whose topic is not that of the clip finished last; in a topic, simply the shortest.
2. Missed, longest since finished first.
3. Any other, longest since finished first.

Before the rules run, clips finished today (the learner's local day) are set aside; if that leaves none, all come back except the one just finished, unless it is the only one. Ties go by id. The card says why: `First clip` (nothing heard at the level), `New`, `You missed some`, or when it was heard, in local calendar days (`Heard today`, `yesterday`, `N days ago` to 13, `N weeks ago` to 8, `N months ago`). A learner with nothing heard at any level also reads `Listen first. The text stays hidden.`

**Marks.** A clip is heard when it has a row: a check, spoken as "Heard". It is missed when its last finished attempt on this device missed a question, practice included; where the device knows of none since `lastReviewedAt`, when `lastRating` is Again: a mark and the word `Missed`.

**A topic:** `4 of 8 heard`, the topic's next clip with `Listen`, then the other clips as rows (title, mark, length): not heard shortest first, then missed, then heard longest ago first. Over 8 rows: the first 6, then `Show more` adds 10. **Hear again:** the heard clips of the level, finished last first, the same rows with when each was heard (`Yesterday · 0:24`), 10 at a time.

**End of a clip.** The Review's dock: `Next: <title> · <length>`, `Listen again`, and the main button `Next clip`, which opens that clip's Player without playing it. Back leads to where the learner started (hub, topic or Hear again); `Next clip` replaces the history entry. A topic stays in that topic; `To review` gives the next due clip not finished today, then the level's next; anywhere else, the level's next, and a clip opened by its address goes Back to the hub. With nothing else to offer, the dock is `Listen again` alone. Exam conditions, once on, stays on through `Next clip` and `Listen again` until switched off or the learner leaves the clip screens (a reload turns it off), and the dock line then ends `· Exam conditions`.

**Topics.** A clip's tile comes from its first topic (`Macro: Sub`), by the table in `data/listening-topics.json`: the sub-topic is looked up first, then the macro topic. A level shows only the tiles it has, in the table's order. The address of a topic is the tile's name in lower case, words joined by hyphens (`free-time`, `school-work`); an unknown one leads to the hub. The content check fails on a clip whose topic has no tile.

---

## 4. Data Requirements

### 4.1 Level Identity & Access Rules
- Level IDs are integers `1..6` and **`7` for HSK 7–9** (never string keys `'7-9'` or `'HSK 7–9'`). Labels and cumulative word counts come from `data/hsk/2025/levels.json` via the shared `levels` module (`docs/code-standards.md` §1):
  - `1`: HSK 1 (300), `2`: HSK 2 (500), `3`: HSK 3 (1,000), `4`: HSK 4 (2,000), `5`: HSK 5 (3,600), `6`: HSK 6 (5,400), `7`: HSK 7–9 (11,000).
- **Access rule (`docs/architecture.md`, `docs/account.md` §4):** A learner may practise levels `1 .. highest_unlocked_level`. For the sample learner (`hsk_level = 3`, `highest_unlocked_level = 3`), levels `1–3` are selectable in `LevelPicker`, locked levels that have content read `Locked`, and levels without content are one line, `Coming later`. Tapping a locked level never dead-ends: it opens a calm notice with `lockHint`, linking to `TestMe.dc.html` (take the HSK N mock) and, for `highest_unlocked_level + 1`, `ProfilePreview.dc.html` (read-only preview).

### 4.2 Canonical Clip Document (Single Source of Truth)
In the prototype, all four Listening screens share one master catalogue `LISTENING_CLIPS` in `scripts/units/listening.js` (synced by `scripts/passrule.py`), with helper units `listeningClipById`, `listeningClipIdFrom`, `listeningClipDurationSec`, `listeningClipsForLevel`, `makeTrack`, and `syncTrack`. Entry, Player, Questions, and Review all read the same canonical `ClipDocument` (eliminating per-screen clip copies, drifted fields, and pre-sliced highlight strings). Derived values — level label (`levels.byId(clip.level).label`), exam play count (`levels.exam(clip.level).listenPlays`: 2 for HSK 1–3, 1 for HSK 4–7–9), total duration (`lines[lines.length - 1].endSec`), and question count (`questions.length`) — are computed rather than stored on the clip. Each clip carries `audio`: `{ full, lines: { [lineId]: path } }`; all nine clips are recorded. In `app/` a clip without audio is not shipped. The app's file is `data/content/listening/clips.json`, with the shape in `shared/schemas/listening-clips.schema.json`. It writes the catalogue's `py` / `en` as `pinyin` / `english` and drops what can be derived (question labels). The subject word of a question's label ("FOOD") is dropped too: it would give a hint before the audio. The speakers are stored as written, in `speakerSummary` ("A woman and a man"):

What the schema cannot say:
- `id` starts with `hsk<level>-`; a question id is `<clipId>/q<n>`; line ids are unique in the clip.
- The lines of a clip hold no more Chinese characters than §7.2 caps: 80, 150 and 300 at HSK 1 to 3. No two clips have one title.
- `audio.lines` is keyed by line id, one entry per line. Slow speed is a playback rate (§7.5), not a file.
- `endSec` is after `startSec`. `bars` are the normalised waveform heights of the line.
- `evidenceRange` is `[charStart, charEnd]` into the `zh` of an evidence line, for the `<mark>`; `evidenceQuotePy` is the tone-marked pinyin of that slice, copied from the line's `pinyin`.
- `examPart` is metadata, never shown on practice screens; `null` for teaching items. `grammarIds` are never shown.
- `promptZh` is the spoken question ("问：…", audio only in exam conditions) and `spoken` its recording; `promptPinyin` is its pinyin, stored at HSK 1–2 only; `promptEn` is a teaching question's text.
- `grammarSummary` is the plain Chinese pattern with tone-marked pinyin, without grammar ids, shown as written. Each pattern is `pattern (pinyin)`, and several are joined by ` · `: `很 + adj. (hěn + adj.) · 多少钱 (duōshao qián)`. The pinyin reads the Chinese characters of the pattern. The open slots are written in English in both halves (`A`, `B`, `adj.`, `verb`, `noun`, `number`, `place`, `direction`). A part with no Chinese needs no pinyin.
- A question is a `spoken_mcq` or a `teaching_mcq`; the other formats of the schema are refused until their rules are written here.
- A `spoken_mcq` has `promptZh` and `spoken`, and its `examPart` is a part of its level whose items are a spoken question with printed options (HSK 1 L2 or L4, HSK 2 L3, HSK 3 L2 or L3). A `teaching_mcq` has `promptEn` and no `examPart`. A clip's `examPart` is one of the same parts, or `null`.
- Every Chinese option has `pinyin` at HSK 1–2 and none has it from HSK 3. The options of a question differ (by picture where they have one).
- The first line starts at 0 and each line starts where the one before ends. A line's recording is at most 0.1 s longer than its slot. The full recording ends within 0.5 s of the last `endSec`. `spoken.sec` is not less than the recording's length and less than 1.5 s above it.
- Each clip has at least one word of its own level, and the first part of each topic is a topic of that level's word list (§5.2).
- A spoken question at HSK 1–3 has 3 options. A question has at least one evidence line; with several, the marked slice is in the line whose pinyin holds `evidenceQuotePy`.
- Every recording is the one of its text in `assets/audio/README.md` or `r11/manifest.json`.

### 4.3 Audio Playback & Timer Contract
All three playback screens (`ListeningPlayer`, `ListeningQuiz`, `ListeningReview`) share one audio behaviour (`useAudio()`, `docs/code-standards.md` §1):
- One active `HTMLAudioElement` at a time.
- Single slow speed constant: **`audio.SLOW_RATE = 0.75`** (`duration` and timestamps adjust by `Math.round(sec / 0.75)` and format with `format.duration(sec)` as `m:ss`).
- Active playback always displays `"Playing…"` (with play count `"Playing… 1 of 2"` in Exam conditions; while a spoken question plays there, `"Question · play 1 of 2"`).
- All playback timers and audio elements stop and clean up on `componentWillUnmount` / effect cleanup.

### 4.4 Attempt State & Spaced Repetition (`docs/srs.md`)
- The clip is a `review_items` row (`kind = 'clip'`); a clip with a row has been completed, one without is unplayed. The attempt itself stays on the device and is not stored.
- The app keeps for one attempt the answers, the deepest transcript layer shown and whether the clip was heard at `0.75×`, both up to the last answer. A question can be skipped, the last too: it counts as missed, for the rating and for practice alike, and the Review shows it as `Skipped` with the right answer. Going back to the Player keeps what was answered or skipped.
- The last answer ends the attempt and writes it, once. The clip is **rated** only when it has no row or was due as the attempt began. Otherwise it is practice, under the rule of the word quiz (`docs/srs.md`): a full score writes nothing, and a miss pulls the clip forward. The Review then says when the clip is next due and names no new rating. `Listen again` starts a new attempt.
- A full score on a clip that is not due writes nothing, so the device also keeps, for each learner, when each clip was last finished and whether a question was missed. It is never sent, and sign-out wipes it. "Finished" is the later of that and `lastReviewedAt`; another device knows only `lastReviewedAt`.
- All scheduling math, next-review intervals, ease updates, and due-date formatting come from the single shared `srs` module (`docs/srs.md`, Next review); Listening only picks the rating:
  - **Again** (also counted in `To review` once due): 1 or more missed or skipped questions.
  - **Hard**: all questions correct, but English transcript (`Layer 3`) was revealed before answering.
  - **Good**: all questions correct with at most Hanzi/Pinyin hints (`Layer 1–2`) or `0.75×` speed.
  - **Easy**: all questions correct at `1×` speed with transcript hidden (`Layer 0`). Exam conditions lock both until the plays finish and need no rule of their own; a hint revealed afterwards counts like any other.

---

## 5. HSK Exam Alignment & Adaptation by Level (L1–L5)

Every clip is built for the learner's target **HSK 3.0 (2025 syllabus)** level and explicitly maps to the listening parts of that level's exam (`docs/hsk-exam-format.md` §1–7, §12.2, §12.3).

### 5.1 Exam Part Mapping, Clip Types (L1) & Question Formats (L5)

| Level (Cum. Words) | Exam Listening Parts (`hsk-exam-format.md`) | Exam Audio Rule & Options (§12.3) | Listening Clip Types (L1) | Listening Question Types (L5 + Workbook) |
|---|---|---|---|---|
| **HSK 1** (300) | **L1** phrase → 3 pics (5) · **L2** spoken Q → 3 printed replies w/ pinyin (5) · **L3** 2-line dialogue → 6 pics A–F (5) · **L4** statement + Q → 3 options w/ pinyin (5) | **×2** plays · **3 options** (A–C) or 6-pic bank · **Pinyin on** above all printed Chinese | Isolated words/phrases & 2–8 turn survival dialogues (greetings, times, prices, food, directions) | Picture choice (3 pics), 6-pic dialogue matching, hear Q → pick reply (with pinyin), workbook True/False against picture |
| **HSK 2** (500) | **L1** sentence → 3 pics (5) · **L2** short dialogue → 6 pics A–F (10) · **L3** dialogue + Q → 3 printed options w/ pinyin (10) | **×2** plays · **3 options** (A–C) or 6-pic bank · **Pinyin on** | Dialogues of 4 to 8 turns, short personal announcements, route directions, simple comparisons | Picture choice & 6-pic matching, dialogue + spoken Q → 3 printed options with pinyin, workbook True/False |
| **HSK 3** (1,000) | **L1** short dialogue → 6 pics A–F (10) · **L2** 2-turn & 4-turn dialogue + Q → 3 options (10) · **L3** short monologue + Q → 3 options (10) | **×2** plays · **3 options** (A–C) or 6-pic bank · **No pinyin** · Chinese-only options | **6–12-turn dialogues** & **short daily-life monologues** (errands, travel, office, weather, modern conveniences) | Exam-shaped `HSK 3 · Listening 1` (dialogue → picture), `Listening 2` (dialogue + spoken Q → 3 Chinese options, no pinyin), `Listening 3` (monologue + spoken Q → 3 Chinese options, no pinyin), alongside English teaching comprehension questions (detail, reason, next plan) |
| **HSK 4** (2,000) | **L1** short & 4–5 turn dialogues + Q (14) · **L2** short & longer monologues, 1–2+ Qs each (18) | **×1** play · **4 options** (A–D) · **No pinyin** · shared-stimulus multi-Q | Informal extended dialogues, service negotiations, personal stories, campus/community announcements, opinion monologues | Multi-question sets per audio testing detail, speaker intent, inference, and sequence (4 Chinese options, no pinyin) |
| **HSK 5** (3,600) | **L1** dialogues, 1 or 2+ Qs each (19) · **L2** monologues/talks/stories, multi-Q (16) | **×1** play · **4 options** (A–D) · **No pinyin** | Semi-formal dialogues, interviews, radio/news items, popular-science explanations, workplace discussions | Multi-question detail, attitude, and discourse-inference sets (4 Chinese options, no pinyin) |
| **HSK 6** (5,400) | **L1** short news → matching statement (8) · **L2** longer talks/reports, multi-Q (20) · **L3** two-speaker interviews, multi-Q (12) | **×1** play · **4 options** (A–D) · **No pinyin** | Extended interviews, feature news reports, lectures, cultural/historical narratives, opinion debates | Matching-statement items (L1), extended interview & lecture multi-Q sets testing nuance, stance, and idioms (`成语 · chéngyǔ`), hidden-transcript review |
| **HSK 7–9** (11,000) | **L1** long audio → True / False / Not Mentioned `√ × 〇` (10) · **L2** long audio → A–D or short typed answer (9+3) · **L3** long audio → A–D or short typed answer (15+3) | **×1** play · **A–D**, `√ × 〇`, & short typed answers · **No pinyin** | Academic lectures, formal business negotiations, policy/media commentary, literary/film dialogue clips, legal/medical consultations | True/False/Not Mentioned (`√ × 〇`), multi-Q structure/inference/main-thesis MCQs, and short typed Chinese answers, with Hanzi-only review encouraged |

> **Exam-fact verification note (`docs/hsk-exam-format.md` §8.2, §9):** Play counts (`×2` at HSK 1–3, `×1` at HSK 4–9) are **VERIFIED (measured)** from official HSK 3.0 sample audio. Exact internal pause lengths inside official exam recordings (~3–8 s between plays, ~14–16 s answer window) are approximate/measured and **UNVERIFIED** as a fixed rule, and official HSK 3.0 exam speech-rate figures are not published (Section 7.2 uses GF0025-2021 curriculum benchmarks).

### 5.2 Strict Vocabulary & Grammar Gating (L4)
- Every word in an HSK `N` script (and in exam-shaped Chinese prompts/options) must appear in `data/hsk/2025/hsk1.json` … `hskN.json`, with at least one target word from level `N` itself.
- Only proper place names (e.g. `上海`) or grammar-syllabus classifiers whose host noun is in levels `1..N` (e.g. `杯` `G1-013`, from `杯子` HSK 1) may appear outside the standalone word JSON, and must be documented explicitly.
- Every script aligns with level `N`'s official 2025 Topics and naturally models level `N` grammar points cited by their `data/hsk/2025/grammar.json` IDs (e.g. `G3-087`, `G3-090`, `G3-061`, `G3-067`).

### 5.3 Answers that need understanding
The options are printed, so they must not give the answer away. `scripts/content_check.py` holds HSK 1 to 3, each by itself, to these. A share is judged from 10 cases on, the places from 30 questions on.

- Where exactly one option is heard word for word in the clip, it is the right one in 25 % to 53 % of the questions (HSK 1: to 69 %; the aim is half, and many HSK 1 clips give only one thing of the kind asked). Put what the clip says into wrong options that answer something else, or say the right answer in other words of the level.
- The longest option, where one is longest, is right in no more than 45 %.
- A, B and C are each right in 28 % to 39 %.

**Known limit.** A right answer said in other words often shares characters with the clip, as in the real exam, so this is no fault by itself and has no limit. The option with the longest run of characters from the clip, where one is longest, is still right in 73 % of HSK 1 questions, 67 % of HSK 2 and 70 % of HSK 3.

---

## 6. Clips (HSK 1–3 — 2025 Syllabus)

The recorded clips, with their lines, times, questions, evidence, topics and grammar, are in `data/content/listening/clips.json`, which is the reviewed copy. Clips not recorded yet wait in `data/drafts/listening/`.

**Verified non-standalone tokens (HSK 1–3):**
- **HSK 1 (`hsk1-rest`):** `杯` (HSK 1 borrowed classifier `G1-013`, from `杯子` HSK 1).
- **HSK 2 (`hsk2-subway`):** `地铁站` (`地铁` HSK 2 + `站` HSK 2).
- **HSK 3 (`hsk3-dialogue-cafe`):** `咖啡店` (`咖啡` HSK 2 + `店` HSK 1), `杯` (`G1-013`), `看看` (reduplication of `看` HSK 1).
- **HSK 3 (`hsk3-dialogue-office`):** `雨伞` (`雨` HSK 1 + `伞` HSK 3), `会议室` (`会议` HSK 3 + `室` HSK 3), `刮风` (`刮` HSK 3 + `风` HSK 3), `下大雨` (`下雨` HSK 1 + `大` HSK 1), `高铁票` (`高铁` HSK 3 + `票` HSK 2), proper city name `上海` (`上` HSK 1 + `海` HSK 3).
- **HSK 3 (`hsk3-monologue-train`):** `下大雨` (`下雨` HSK 1 + `大` HSK 1), `二十` (`二` HSK 1 + `十` HSK 1), proper city name `上海`.

### Planned Locked-Level Catalog Titles (HSK 4–7–9)
- **HSK 4–7–9 (locked until unlocked by mock exam; planned library titles):**
  - **HSK 4:** *Job interview* (`工作面试 · gōngzuò miànshì`), *Online shopping* (`网上购物 · wǎngshang gòuwù`), *Office notice* (`公司通知 · gōngsī tōngzhī`).
  - **HSK 5:** *Discussing a project* (`讨论项目 · tǎolùn xiàngmù`), *Workplace expressions* (`职场表达 · zhíchǎng biǎodá`), *City traffic report* (`城市交通报告 · chéngshì jiāotōng bàogào`).
  - **HSK 6:** *AI and education* (`人工智能与教育 · réngōng zhìnéng yǔ jiàoyù`), *Environmental policy* (`环保政策 · huánbǎo zhèngcè`), *Cultural interview* (`文化采访 · wénhuà cǎifǎng`).
  - **HSK 7–9:** *Tech ethics debate* (`科技伦理辩论 · kējì lúnlǐ biànlùn`), *Academic discourse* (`学术话语 · xuéshù huàyǔ`), *Economic outlook* (`经济展望 · jīngjì zhǎnwàng`).

---

## 7. Audio Needs (ElevenLabs Specification)

**Status (2026-12-30):** 303 clips are recorded, 103 at HSK 1 and 100 each at HSK 2 and 3, line by line and as full clips, with every spoken question; each clip's `startSec` / `endSec` are measured from its recording. The first nine are round 9 of `assets/audio/README.md`, and their 26 spoken questions round 10 (Nostos); the others are made by `scripts/audio_clips.py` and are in `assets/audio/listening/`. Each Chinese question carries `spoken: { src, sec }`, and in exam mode `ListeningQuiz` plays the clip, waits `EXAM_QUESTION_LEAD_SEC` (1 s), then speaks the question, on every play (twice at HSK 1–3), as the HSK recording does. The English teaching item on `hsk3-dialogue-cafe` has no spoken form.

> No audio is generated by this design task. This section specifies every asset and setting the product owner / engineering pipeline will produce via ElevenLabs.

### 7.1 Generation Strategy: Pre-generated (not on demand)
- **Pre-generate and cache** all clips in the HSK 1–6 and 7–9 library (MP3/AAC 128 kbps or Opus 64 kbps for mobile size) on a CDN / starter offline bundle.
- **Why pre-generated:** zero playback latency on Play or **Line** replay; exact verified line timestamps (`startSec`/`endSec`) and waveform peaks computed once at build time; predictable one-time ElevenLabs character cost; full offline playback of cached clips.

### 7.2 Speech Rate & Length Calibration per Level (L2)
Calibrated to GF0025-2021 listening benchmarks (`docs/hsk-curriculum.md` L2). The rate counts the pauses; the pace counts only the speech, from a line's first sound to its last. At HSK 1–3 the rate is what that pace gives: the medians of the released clips are 129, 172 and 200.

The voices are ElevenLabs `eleven_v4`, which has no speed setting: one clip made at `speed` 0.8 and at the default came out equally long (2026-12-29), and the voices read at about 320 characters a minute. So each take is slowed to the level's pace after it is recorded, with the pitch kept, and never below 0.75 of the take; HSK 1 is also asked for with `[slowly]`. The takes are kept as they came, so another pace costs no credits.

| Level | Target Speech Rate | Script Length Cap | Pace of the speech | Inter-turn Pause | Exam Play Rule (§12.3) |
|---|---|---|---|---|---|
| **HSK 1** | ~130 chars/min | ≤ 80 chars | 200 chars/min | 900 ms | ×2 (~3–6 s gap) |
| **HSK 2** | ~170 chars/min | ≤ 150 chars | 230 chars/min | 750 ms | ×2 (~6 s gap) |
| **HSK 3** | ~200 chars/min | ≤ 300 chars | 260 chars/min | 600 ms | ×2 (~6 s gap) |
| **HSK 4** | 180–200 chars/min | ≤ 400 chars | as recorded | 450 ms | ×1 |
| **HSK 5** | 200–220 chars/min | ≤ 500 chars | as recorded | 350 ms | ×1 |
| **HSK 6** | 220–240 chars/min | ≤ 600 chars | as recorded | 300 ms | ×1 |
| **HSK 7–9** | 240+ chars/min (natural/fast) | 600–800 chars | as recorded | 200–300 ms | ×1 |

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
- **Normal (`1×`):** At the level's pace in Table 7.2.
- **Slow (`0.75×` — `audio.SLOW_RATE`):** Available in Practice mode on `ListeningPlayer` and `ListeningQuiz` (locked off in Exam conditions). Played from the `1×` file with pitch-preserving `HTMLAudioElement.playbackRate = 0.75` (`preservesPitch = true`), as in every other section; no slow files are made. Because lines are stitched with known `startSec`/`endSec` boundaries, **Line** replay and Review per-line replay seek directly within the main file.

---

## 8. Edge Cases

| Case | Expected Behavior |
|---|---|
| **First use** | Show a brief one-time tip on `ListeningPlayer` explaining the hidden-transcript method and the optional **Exam conditions** toggle. Dismissed permanently after the learner completes their first clip. |
| **Locked HSK levels** | In `LevelPicker`, locked levels that have content read `Locked`; levels without content are one line, `Coming later`. Tapping a locked level opens a dismissible notice with `lockHint`, linking to `TestMe.dc.html` (take the HSK N mock) and, for `HSK N+1`, `ProfilePreview.dc.html` (read-only preview) — never a silent dead end (`docs/account.md` §4). |
| **Exam conditions transitions & interruption** | Advancing to the next question in `ListeningQuiz` stops any active playback or inter-play pause and resets the exam play counter so the new question gets its own fresh play allowance (`×2` at HSK 1–3, `×1` at HSK 4–7–9). If the user leaves the screen or switches off **Exam conditions** mid-play, stop and clean up the audio timer immediately and return cleanly to Practice mode without recording a partial attempt. |
| **Every clip heard** | The next clip is still offered: a missed one first, then the one heard longest ago (§3.2). A level's clips stay reachable from their topic and from `Hear again`. |
| **Wrong answers in quiz** | Immediately lock the question, highlight the selected option in coral (`#C43E3E`) and the correct option in accessible green (`#157A62`), quote from `clip.lines` what the answer rests on (the `evidenceRange` words where one line holds them, else its evidence lines, joined with ` / `) with matching tone-marked pinyin and the plain Chinese grammar pattern (keeping `grammarIds` in data), and carry that missed line into `ListeningReview` with inline `<mark>` highlighting (when `evidenceRange` is set), a missed-question explanation card, and SRS rescheduling (`Again` rating via `docs/srs.md`). A skipped question is a missed one: `ListeningReview` says `Skipped` and gives the right answer. |
| **Zero missed questions (3/3)** | On `ListeningReview`, hide the `All / Missed` filter, show `3/3 · Perfect listening!` with the true `docs/srs.md` schedule line (`Scheduled for review · due …`, never `"Added to missed-clip review"`); the dock stays as §3.2 has it. Below half right (0/3, 1/3) the heading is the neutral `Listening review`. |
| **No network / offline** | On opening the hub or changing level, and after an attempt ends, the app fetches ahead the recordings (full clip, lines, spoken questions) of the 5 clips the rule would give one after another and of up to 5 due ones, not of the whole level; nothing when the browser asks to save data. A clip is stored only when all its recordings are. With no connection the card, `To review` and `Next clip` pick and count stored clips only, a row that is not stored is dimmed, says `Needs connection` in place of its length and does not open, and with none stored the card says `Connect to get clips`. A release that adds or removes clips empties the store (`docs/contracts/app.md`, Recorded audio). |
| **Longer clips (HSK 4–7–9)** | Waveform segment counts derive directly from `clip.lines.length`; for clips with >6 lines, render a horizontally scrollable segment strip so every tap target stays ≥ 44 px. The strip follows the line being heard: only the strip scrolls, and it brings that line to its start when the line is not whole in it. A learner who scrolls the strip away from the line, by finger, mouse or keyboard, is left there until the sound reaches what they look at, or they start the sound, tap a segment or tap **Line**; nothing moves under a finger. When the strip changes size, as on a turned phone, a line that was being followed is brought again. It glides, and under reduced motion it jumps. Transcript containers scroll independently (`overflow-y: auto`) while header, audio controls, and primary bottom CTA stay pinned. |
| **Audio interruptions** | Incoming calls, Bluetooth disconnect, or app backgrounding pause Practice playback (or pause and notify in Exam conditions) and preserve progress. |

---

## 9. Open Questions for the Product Owner

1. **Pinyin tone-sandhi convention:** Transcripts currently follow `data/hsk/2025/` spellings (`búdàn`, `yíyàng`, `yìqǐ`, `búyòng`, `yíhuìr`, `yìdiǎnr`) with neutral tone on grammatical complements (`shuì bu hǎo`, `kànkan`) and lexical tones elsewhere (`yī bēi`). Confirm whether to keep this hybrid convention or apply full spoken tone sandhi (`yì bēi`) throughout.
2. **Regional Mandarin variety at HSK 5–9 (L3):** Confirm which specific ElevenLabs voice profiles / regional accents (e.g., Beijing erhua, southern Mandarin) should be included in the HSK 5–9 voice pool.
3. **Exam-conditions gap duration:** Official HSK 1–3 recordings pause roughly 3–8 s between the two plays (`UNVERIFIED` as a fixed rule in `docs/hsk-exam-format.md` §9). Built as one constant, 6 s with a countdown indicator, until you say otherwise.

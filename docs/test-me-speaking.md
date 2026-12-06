# HSK Speaking practice — Test Me

Moved from `docs/talk-to-me.md` on 6 Dec 2026 (simplicity round 1, `docs/simplicity-report-1.md` §2.1): Talk To Me is a free conversation with a native speaker, and timed exam practice lives in Test Me. The four screens are `TestMeSpeaking*`, entered from `TestMe.dc.html`. Shared rules come from `docs/hsk-exam-format.md` §8.4, `docs/test-me.md`, `docs/simplicity.md`, and `docs/architecture.md` (privacy).

## 1. Entry & Screens

Entry lives in `design/TestMe.dc.html` alongside Quick Quiz and HSK Mock:
- At **HSK 3–6** (unlocked levels), **HSK Speaking** opens `design/TestMeSpeaking.dc.html`.
- At **HSK 1–2**, Test Me states that there is no speaking test at these levels instead of launching a session.
- Locked levels above `highest_unlocked_level` use the shared `lockHint`.

| Screen | File | Purpose | Links Out |
|---|---|---|---|
| **HSK Speaking 3 · Part 1** | `design/TestMeSpeaking.dc.html` | Exam-shaped **Listen & repeat** (`听后重复 · tīnghòu chóngfù`): 8 items, 10 s recording window each, audio-only prompt (`Play prompt` / `"Playing…"`), live deadline-derived 10 s countdown (1000 ms tick; warning colours only while recording: orange ≤ 5 s, red ≤ 3 s) + `NeuralOrb` (`recording`). | Back → `TestMe.dc.html` ("Back to Test Me")<br>Stepper / Next → `TestMeSpeakingPicture.dc.html` (or Part 3) |
| **HSK Speaking 3 · Part 2** | `design/TestMeSpeakingPicture.dc.html` | Exam-shaped **Describe a picture** (`看图说话 · kàntú shuōhuà`): 5 items, 15 s speaking window each, Chinese-only HSK 1–3 prompt (`请看这张照片，说一说你看到了什么。`) with no pinyin, 5 distinct HSK 3 scene illustrations, live deadline-derived 15 s countdown (1000 ms tick; warning colours only while recording: orange ≤ 5 s, red ≤ 3 s) + `NeuralOrb`. | Back → `TestMeSpeaking.dc.html`<br>Stepper / Next → `TestMeSpeakingQuestions.dc.html` |
| **HSK Speaking 3 · Part 3** | `design/TestMeSpeakingQuestions.dc.html` | Exam-shaped **Answer 2 questions** (`回答问题 · huídá wèntí`): Chinese-only HSK 3 prompts with no pinyin, deadline-derived 3:00 prep timer per question (6 min prep total; 1000 ms tick; orange ≤ 30 s, red ≤ 10 s) with per-question optional non-graded prep notes scratchpad (`notesByIdx`), transitions into 1:30 answer recording (warning colours only while recording: orange ≤ 30 s, red ≤ 10 s) with `NeuralOrb`. | Back → `TestMeSpeakingPicture.dc.html`<br>Finish & view feedback → `TestMeSpeakingFeedback.dc.html` |
| **HSK Speaking 3 · Feedback** | `design/TestMeSpeakingFeedback.dc.html` | Post-practice coaching with a single `"Estimated"` label (no `CTI` jargon) and a one-line summary. Visible by default: summary card, **Fixes to try** (`1×` audio; merges missed target grammar here so no mistake is reported twice; no grammar IDs rendered), and **Save new words** (checkbox list → Vocabulary). Behind ≥ 44 px disclosure controls (`aria-expanded`, collapsed by default): **Part-by-part breakdown** (`Done ✓ / Partly / Not yet`), **Practise saying these** (`0.75×` slow shadowing, carrying the single `"Speech recognition doesn't grade tones"` note), and **Grammar used** (shown as Chinese patterns, never raw IDs). | Back / Back to Test Me → `TestMe.dc.html`<br>Practise again → `TestMeSpeaking.dc.html` |

### Caveat & privacy placement
- **"No audio is stored"** is stated once on microphone permission (`TalkToMeMicDenied`) and in the privacy sheets (`SignIn`, `Profile`) — never repeated on the four `TestMeSpeaking*` screens.
- **"Speech recognition doesn't grade tones"** appears once, beside **Practise saying these** on `TestMeSpeakingFeedback`.
- **"Estimated"** appears once on `TestMeSpeakingFeedback`, on the summary card.
- **Grammar IDs** (`G3-*`) stay in the underlying data and spec only and never render to the learner.

## 2. Data

- **Session state:** `sessionId`, `level` (`3..7`), `activePart` (`1 | 2 | 3`), `itemIndex`, `phase` (`"ready" | "playing" | "prep" | "recording" | "done"`), `deadline` (timestamp ms from which remaining seconds are derived via `remainingSeconds(deadline, now)` on a 1000 ms tick; Part 3 also keeps `pausedPrepMs` while on the speaking panel so "Back to prep" resumes paused prep time or resets to full prep if expired), `notesByIdx` (Part 3 per-question scratchpad, ephemeral, not graded).
- **Item bank (HSK 3):**
  - Part 1: 8 spoken Mandarin sentences (`1..3` words only, each targeting an HSK 3 `grammarId` in data), played as audio only (no text during attempt), 10 s capture window.
  - Part 2: 5 distinct scene illustrations (`imageAsset`, `topic`, `targetGrammarIds[]`), Chinese-only HSK 1–3 prompt with no pinyin, 15 s capture window.
  - Part 3: 2 Chinese-only HSK 3 prompts with no pinyin, 180 s prep timer each (360 s total prep) and 90 s capture window each.
- **Feedback payload:** `partChecks[]` (`part`, `state: "done" | "partly" | "not_yet"`, `note`), `fixes[]` (`wrongZh`, `wrongPy`, `rightZh`, `rightPy`, `note`, `grammarId` — includes any missed target grammar point), `grammarUsed[]` (`grammarId`, `pattern`, `note` — only patterns used cleanly, never duplicating `fixes`), `practicePhrases[]` (`word`, `pinyin`, `reason`, `note`), `words[]` (`word`, `pinyin`, `meanings`, `level` — saved words enter Vocabulary SRS as new items, `reps = 0`).
- **Privacy invariant:** Live ASR streams transcripts into the in-memory session object; raw microphone PCM/audio buffers are discarded immediately after transcription and never persisted.

---

## 3. Blueprints and prompt bank

### 3.1 Level Blueprints

| Level | Parts & Official Timings | Pinyin in Prompts | Total Time | Official Exam Reference |
|---|---|---|---|---|
| **HSK 1–2** | **None.** Test Me states that there is no speaking test at HSK 1–2. | — | — | `VERIFIED` (§8.4) |
| **HSK 3** *(fully prototyped)* | **Part 1 (`听后重复 · tīnghòu chóngfù`):** 8 items, 10 s each (audio only, hidden text)<br>**Part 2 (`看图说话 · kàntú shuōhuà`):** 5 pictures, 15 s each<br>**Part 3 (`回答问题 · huídá wèntí`):** 2 questions, 3 min prep each (6 min prep total), 1.5 min answer each | **No pinyin** (Chinese-only exam convention, §12.3) | ~15 min incl. 6m prep | `VERIFIED` (§8.4: 100 pts, pass 60 — app shows estimated coaching feedback, not an official score) |
| **HSK 4** | **Part 1:** Listen & retell (2 items, 40 s each)<br>**Part 2:** Describe a picture (3m prep, 2m speak)<br>**Part 3:** Answer 2 questions (3.5m prep, 2m speak) | No pinyin | ~20 min incl. 10m prep | Structure `VERIFIED`; pass mark 60/100 `UNVERIFIED` (§8.4) |
| **HSK 5** | **Part 1:** Listen & retell (2 items, 1.5m each)<br>**Part 2:** Describe a picture (3m prep, 2m speak)<br>**Part 3:** Answer 2 questions (3.5m prep, 2.5m speak) | No pinyin | ~23 min incl. 10m prep | `VERIFIED` (§8.4: 100 pts, pass 60) |
| **HSK 6** | Same 3-part structure as Level 5, harder material | No pinyin | ~23 min incl. 10m prep | `VERIFIED` (§8.4: 100 pts, pass 60) |
| **HSK 7–9** | Inside main paper (§7): **Speaking 1** (practical doc + role task, ~3m), **Speaking 2** (listen & answer 30s / 30s / 2m), **Speaking 3** (opinion ~3m), plus optional **Translation 2** (oral sight translation, 2 × ~2m) | No pinyin | ~20 min speaking (+ ~4 min oral translation) | `VERIFIED` (§7) |

### 3.2 HSK 3 Prototype Prompt Bank (Verified in `data/hsk/2025/hsk1–3.json`)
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

## 4. Audio needs

- **Part 1 prompts (`TestMeSpeaking`):** Pre-generated ElevenLabs clips for each Part 1 sentence, clear native Mandarin voice (female or male, standard Putonghua), natural exam speed (`1×`), played once per item during the attempt.
- **Feedback recasts (`TestMeSpeakingFeedback`, Fixes to try):** On-demand / cached ElevenLabs clips of each corrected Chinese sentence (`rightZh`), native Mandarin female voice, natural speed (`1×`).
- **Shadowing phrases (`TestMeSpeakingFeedback`, Practise saying these):** On-demand / cached ElevenLabs clips of each phrase (`word`), native Mandarin female voice, played at `0.75×` (`SLOW_RATE`).

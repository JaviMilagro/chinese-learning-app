# HSK Speaking practice — Test Me

Moved from `docs/talk-to-me.md` on 6 Dec 2026 (simplicity round 1, `docs/simplicity-report-1.md` §2.1): Talk To Me is a free conversation with a native speaker, and timed exam practice lives in Test Me. The four screens were renamed from `TalkToMeSpeaking*` to `TestMeSpeaking*`. Shared rules still come from `docs/talk-to-me.md` §1 (privacy, no tone grading), `docs/hsk-exam-format.md` §8.4 and `docs/test-me.md`.

## 1. Screens

| Screen | File | Purpose | Links Out |
|---|---|---|---|
| **HSK Speaking 3 · Part 1** | `design/TestMeSpeaking.dc.html` | Exam-shaped **Listen & repeat** (`听后重复 · tīnghòu chóngfù`): 8 items, 10 s recording window each, hidden transcript during attempt, `Play prompt` (`"Playing…"`), live deadline-derived 10 s countdown (1000 ms tick; orange ≤ 5 s, red ≤ 3 s) + `NeuralOrb` (`recording`), privacy note (`No audio stored`). | Back → `TalkToMe.dc.html`<br>Stepper / Next → `TestMeSpeakingPicture.dc.html` (or Part 3) |
| **HSK Speaking 3 · Part 2** | `design/TestMeSpeakingPicture.dc.html` | Exam-shaped **Describe a picture** (`看图说话 · kàntú shuōhuà`): 5 items, 15 s speaking window each, Chinese-only HSK 1–3 prompt (`请看这张照片，说一说你看到了什么。`) with no pinyin, 5 distinct HSK 3 scene illustrations, live deadline-derived 15 s countdown (1000 ms tick; orange ≤ 5 s, red ≤ 3 s) + `NeuralOrb`, privacy note. | Back → `TestMeSpeaking.dc.html`<br>Stepper / Next → `TestMeSpeakingQuestions.dc.html` |
| **HSK Speaking 3 · Part 3** | `design/TestMeSpeakingQuestions.dc.html` | Exam-shaped **Answer 2 questions** (`回答问题 · huídá wèntí`): Chinese-only HSK 3 prompts with no pinyin, deadline-derived 3:00 prep timer per question (6 min prep total; 1000 ms tick; orange ≤ 30 s, red ≤ 10 s) with per-question optional non-graded prep notes scratchpad (`notesByIdx`), transitions into 1:30 answer recording (orange ≤ 30 s, red ≤ 10 s) with `NeuralOrb`, privacy note. | Back → `TestMeSpeakingPicture.dc.html`<br>Finish & view feedback → `TestMeSpeakingFeedback.dc.html` |
| **HSK Speaking 3 · Feedback** | `design/TestMeSpeakingFeedback.dc.html` | Post-practice coaching with explicit `"Practice feedback · Not an official score · No audio stored"` notice: **Can-Do check by part** (`Done / Partly / Not yet`), **Target Grammar · HSK 3** (`G3-067`, `G3-086`, `G3-087`), **Mistakes to fix** (`1×`), **Practise saying these** (`0.75×`, no tone grading), and **Save to Vocabulary**. | Back / Back to setup → `TalkToMe.dc.html`<br>Practise again → `TestMeSpeaking.dc.html`<br>Done → `Main.dc.html` |

## 2. Data

- **Session state:** `sessionId`, `level` (`3..7`), `activePart` (`1 | 2 | 3`), `itemIndex`, `phase` (`"ready" | "playing" | "prep" | "recording" | "done"`), `deadline` (timestamp ms from which remaining seconds are derived via `remainingSeconds(deadline, now)` on a 1000 ms tick; Part 3 also keeps `pausedPrepMs` while on the speaking panel so "Back to prep" resumes paused prep time or resets to full prep if expired), `notesByIdx` (Part 3 per-question scratchpad, ephemeral, not graded).
- **Item bank (HSK 3):**
  - Part 1: 8 spoken Mandarin sentences (`1..3` words only, each targeting an HSK 3 `grammarId`), played as audio only (no text during attempt), 10 s capture window.
  - Part 2: 5 distinct scene illustrations (`imageAsset`, `topic`, `targetGrammarIds[]`), Chinese-only HSK 1–3 prompt with no pinyin, 15 s capture window.
  - Part 3: 2 Chinese-only HSK 3 prompts with no pinyin, 180 s prep timer each (360 s total prep) and 90 s capture window each.
- **Privacy invariant:** Live ASR streams transcripts into the in-memory session object; raw microphone PCM/audio buffers are discarded immediately after transcription and never persisted.

---

## 3. Blueprints and prompt bank

### 3.1 Level Blueprints

| Level | Parts & Official Timings | Pinyin in Prompts | Total Time | Official Exam Reference |
|---|---|---|---|---|
| **HSK 1–2** | **None.** Tab shows `"No HSK Speaking test at HSK 1–2"` and links back to syllabus scenarios. | — | — | `VERIFIED` (§8.4) |
| **HSK 3** *(fully prototyped)* | **Part 1 (`听后重复 · tīnghòu chóngfù`):** 8 items, 10 s each (audio only, hidden text)<br>**Part 2 (`看图说话 · kàntú shuōhuà`):** 5 pictures, 15 s each<br>**Part 3 (`回答问题 · huídá wèntí`):** 2 questions, 3 min prep each (6 min prep total), 1.5 min answer each | **No pinyin** (Chinese-only exam convention, §12.3) | ~15 min incl. 6m prep | `VERIFIED` (§8.4: 100 pts, pass 60 — app shows Can-Do & grammar feedback, not an official score) |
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

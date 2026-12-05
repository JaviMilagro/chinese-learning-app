# Breaker Report 2 — HSK Alignment & 6-Section Rework

Adversarial review of the last 7 commits (`4a179ff..fa26fd5`) across all 50 prototype screens (`design/*.dc.html`), `design/canvas.json`, and all 6 section specs (`docs/account.md`, `docs/vocabulary.md`, `docs/writing.md`, `docs/listening.md`, `docs/talk-to-me.md`, `docs/test-me.md`), verified against `docs/hsk-alignment.md`, `docs/agent-brief.md`, `docs/fix-round-1.md`, `docs/srs.md`, `docs/architecture.md`, `docs/code-standards.md`, `docs/hsk-exam-format.md`, `docs/hsk-curriculum.md`, `docs/breaker-report.md`, `data/hsk/2025/*.json`, and `data/strokes/*.json`.

**Totals:** **4 Critical**, **18 Major**, **9 Minor** (**31 findings**). Includes **3 regressions** from Round 1 (`docs/breaker-report.md` #26, #28, #29).

---

## Critical

### C1 — `TestMe.dc.html` shows a passing `234/300` HSK 3 Mock score while linking to `168/300` and keeping HSK 4 locked
- **Severity:** Critical
- **Section:** Test Me
- **File & line:** `design/TestMe.dc.html:196-209` (vs `design/TestMeMockResults.dc.html:128-131`, `design/Profile.dc.html:261-267`, `docs/test-me.md:131`)
- **What breaks:** The "Last HSK 3 Mock" card on `TestMe.dc.html` displays a green passing score of **`234/300`** (`L 83 · R 77 · W 74`). Because the HSK 3 pass line is `180 / 300`, a `234/300` score would already unlock HSK 4 — directly contradicting line 209 right below it (`Pass the HSK 3 mock (≥ 180 / 300) to unlock HSK 4`), `HIGHEST_UNLOCKED = 3` (`:227`), `Profile.dc.html`, and the exact report screen the card links to (`TestMeMockResults.dc.html`), which shows `168 / 300` (`L 63 · R 57 · W 48`, `12 pts to pass`).
- **Evidence / reproduction:**
  ```html
  <!-- design/TestMe.dc.html:196-202 -->
  <a href="TestMeMockResults.dc.html" ...>
  <span style="... background: #E3F4EB; color: #1F7A55 ...">234/300</span>
  <span ...>Last HSK 3 Mock · Estimated</span>
  <span ...>L 83 · R 77 · W 74 · View report &amp; AI writing</span>
  ```
  Tap the `234/300` card on `TestMe.dc.html` → lands on `TestMeMockResults.dc.html` displaying `168 / 300 (Est.)`, `L 63 · R 57 · W 48`, `12 pts to pass`.
- **Suggested fix:** Update `design/TestMe.dc.html:198-201` to match Maya's single shared HSK 3 mock attempt: `168/300` (amber/orange pill, not green), `L 63 · R 57 · W 48 · 12 pts to pass · View report & AI writing`.

---

### C2 — Listening Exam mode permanently locks audio on Q2/Q3 where the question itself is audio-only
- **Severity:** Critical
- **Section:** Listening
- **File & line:** `design/ListeningQuiz.dc.html:124,140,249-254,331-334`
- **What breaks:** `goNext()` advances `qIdx` and resets `picked`, `playing`, and `sec`, but never resets `examDone`, `examPlayNum`, or `examGapLeft`. In Exam mode, once the 2 plays complete on Q1 (`examDone: true`) and the learner moves to Q2, Q2 hides the question prompt behind `Listen to the spoken question (问：…)` while the Play button stays permanently disabled (`2 of 2 played · replay locked`). The learner can neither hear nor read Q2. If the learner advances during the inter-play pause (`examGapLeft > 0`), `examGapLeft` stays non-zero while `playing` is `false`, displaying `Pause before play 2 of 2…` while stuck paused.
- **Evidence / reproduction:**
  ```js
  // design/ListeningQuiz.dc.html:249-254
  this.goNext = () => {
    if (this.state.qIdx < CLIP.questions.length - 1) {
      this.stopTimer();
      this.setState({ qIdx: this.state.qIdx + 1, picked: null, playing: false, sec: 0 });
    }
  };
  ```
  Reproduce: Toggle **Exam** mode → let Q1 finish both plays (or click Next during the pause) → answer Q1 → click `Next question` → Q2 shows `Listen to the spoken question (问：…)` with Play disabled (`2 of 2 played · replay locked`).
- **Suggested fix:** Reset `examPlayNum: 0`, `examGapLeft: 0`, and `examDone: false` inside `goNext()` (or, if Q1–Q3 share one clip playing twice per dialogue rather than per question, keep the spoken question audio separate and playable per question and don't hide Q2 behind locked dialogue playback).

---

### C3 — `VocabularyReview` retry cards (`Again`) violate `docs/srs.md` and schedule failed cards up to 7 days out
- **Severity:** Critical
- **Section:** Vocabulary
- **File & line:** `design/VocabularyReview.dc.html:434-449,475` (vs `docs/srs.md:38`)
- **What breaks:** `docs/srs.md:38` specifies: *"A card rated Again is also shown again later in the same session (after 3 more cards); that does not change its schedule."* (Its schedule stays fixed at `1 day`.) In `VocabularyReview.dc.html`, rating a card `Again` re-inserts the same `wordIdx` into `queue` without mutating or locking its schedule, and `renderVals()` still calls `this.previewIntervals(w.srs)` on the original `w.srs`. When Card 3 (`选择`, `reps: 1, intervalDays: 2, ease: 2.5`) is rated `Again` and reappears as `Retry · Again (1/3)`, the rating buttons still show `Hard: 3 days`, `Good: 5 days`, `Easy: 7 days`, and tapping `Easy` toasts `"选择 (xuǎnzé) · Easy · next review in 7 days"` — directly contradicting `docs/srs.md:38` (and impossible after a lapse even under normal SM-2, since `Again` resets `reps = 0`).
- **Evidence / reproduction:**
  ```js
  // design/VocabularyReview.dc.html:434-449 & 475
  if (rating === 'again') {
    var tries = (nextRetries[wordIdx] || 0) + 1;
    nextRetries[wordIdx] = tries;
    if (tries <= 3) {
      var insertAt = Math.min(nextQueue.length, st.pos + 4);
      nextQueue.splice(insertAt, 0, wordIdx);
      ...
  // line 475:
  var ints = this.previewIntervals(w.srs);
  ```
  Reproduce: Reveal and rate Card 3 (`选择`) as `Again` → finish Cards 4–5 → Card 3 returns with badge `Retry · Again (1/3)` → tap `Easy` → toast says `next review in 7 days` instead of keeping `1 day`.
- **Suggested fix:** When `isRetry` is true (`st.retries[wordIdx] > 0`), display fixed `1 day` (or `"No change · 1 day"`) on Hard/Good/Easy and keep the toast/schedule locked to `1 day` per `docs/srs.md:38`.

---

### C4 — `WritingSentence` wraps at 2/5 forever, fabricates pinyin for custom input, and counts punctuation as `字`
- **Severity:** Critical
- **Section:** Writing
- **File & line:** `design/WritingSentence.dc.html:102,130,156-175,187,196`
- **What breaks:** Three defects break the new `WritingSentence` screen:
  1. **Uncompletable progression:** `TOTAL_PROMPTS = 5`, but `PROMPTS` has only 2 entries (`安静`, `决定`). Tapping `Next prompt →` uses `(this.state.idx + 1) % PROMPTS.length`, cycling `1 / 5 → 2 / 5 → 1 / 5` forever; prompts 3–5 cannot be reached and there is no finish/summary transition.
  2. **Fake feedback & mismatched pinyin:** `ok` checks only `trimmed.indexOf(prompt.word) !== -1 && trimmed.length >= 6`. Typing any custom sentence — or even `安静1234` — receives `"Estimated · Strong sentence"` and prints `prompt.samplePinyin` (the hardcoded library sample's pinyin) directly beneath as though it were the learner's sentence.
  3. **Wrong character count:** `charCount: trimmed.length` counts punctuation (`，`, `。`) as `字`, reporting `19 字` for the 17-character sample `图书馆里很安静，同学们都在认真地读书。`.
- **Evidence / reproduction:**
  ```js
  // design/WritingSentence.dc.html:130,156-175,196
  var TOTAL_PROMPTS = 5;
  var PROMPTS = [ /* only 2 items */ ];
  this.nextPrompt = () => {
    var nextIdx = (this.state.idx + 1) % PROMPTS.length;
    this.setState({ idx: nextIdx, text: PROMPTS[nextIdx].sample, checked: false });
  };
  var trimmed = (st.text || '').replace(/\s+/g, '');
  var ok = (trimmed.indexOf(prompt.word) !== -1) && (trimmed.length >= 6);
  // line 196:
  samplePinyin: prompt.samplePinyin,
  ```
- **Suggested fix:** Either populate all 5 HSK 3 prompts (with matching SVGs) or set `TOTAL_PROMPTS = PROMPTS.length` and show a `"Finish"` link to `WritingSummary.dc.html` on the last prompt; clearly label `prompt.sample` + `prompt.samplePinyin` as **"Model sentence"** rather than feedback on arbitrary text; and strip punctuation/non-CJK chars when counting `字` (`(st.text || '').replace(/[^\u4e00-\u9fff]/g, '').length`).

---

## Major

### M1 — `Vocabulary.dc.html` pinyin search breaks for every `ü` query (`lü`, `lüyou`, `lǚyo`)
- **Severity:** Major
- **Section:** Vocabulary
- **File & line:** `design/Vocabulary.dc.html:490-503`
- **What breaks:** `searchKey(str)` joins `vForm` and `uForm` with a space (`return vForm === uForm ? uForm : (vForm + ' ' + uForm)`). For `q = 'lü'`, `qKey` becomes `'lv lu'`. For `w.pinyin = 'lǚyóu'`, `searchKey(w.pinyin)` becomes `'lvyou luyou'`. `matchesQuery` checks `'lvyou luyou'.indexOf('lv lu') !== -1`, which is `false` (and `w.pinyin.toLowerCase().indexOf('lü')` is also `false` because `w.pinyin` has the tone mark `ǚ`). Searching `lü`, `lüyou`, or `lǚyo` returns **0 results** for `旅游 (lǚyóu)`.
- **Evidence / reproduction:**
  ```js
  // design/Vocabulary.dc.html:490-501
  searchKey(str) {
    var base = String(str || '').toLowerCase().normalize('NFD');
    var vForm = base.replace(/u\u0308/g, 'v').replace(/[\u0300-\u036f]/g, '').replace(/[-\s]+/g, '');
    var uForm = base.replace(/[\u0300-\u036f]/g, '').replace(/[-\s]+/g, '');
    return vForm === uForm ? uForm : (vForm + ' ' + uForm);
  }
  // line 501:
  if (this.searchKey(w.pinyin).indexOf(qKey) !== -1) return true;
  ```
  Reproduce: Select HSK 2 in `Vocabulary.dc.html`, type `lü` or `lüyou` in Search → `"No words match"` despite `旅游 (lǚyóu)` being in `ALL_WORDS`.
- **Suggested fix:** Normalize `ü`/`ǖ`/`ǘ`/`ǚ`/`ǜ` (via `u\u0308`) and `v` to a single canonical form (or test `qV` against `wV` and `qU` against `wU` separately) instead of concatenating both forms into `qKey`.

---

### M2 — Invalid SRS state on `伞` and `VocabularyLearn` → `VocabularySummary` shows wrong session's words
- **Severity:** Major
- **Section:** Vocabulary
- **File & line:** `design/VocabularyReview.dc.html:292-294`, `design/VocabularyLearn.dc.html:124-129`, `design/VocabularySummary.dc.html:158-165`
- **What breaks:**
  1. **Invalid SRS tuple:** `伞` is marked `dueTag: 'Overdue · 2d'` with `srs: { reps: 0, intervalDays: 0, ease: 2.5, lapses: 1 }`. Under `docs/srs.md:20`, a lapse (`lapses: 1`) resets `reps = 0`, sets `intervalDays = 1` (never `0`, which is exclusively for unstudied new cards), and reduces `ease` by `0.20` (`2.5 → 2.3`).
  2. **Mismatched summary flow:** Finishing a **Learn** session (`过去/见面/字典/决定/环境`) on `VocabularyLearn.dc.html:124-129` (`Already know` / `Finish session`) navigates to `VocabularySummary.dc.html`, which displays `"5 words reviewed"`, Again/Hard/Good/Easy rating bars, and the 5 *Review* words (`伞/地图/选择/解决/简单`).
- **Evidence / reproduction:**
  ```js
  // design/VocabularyReview.dc.html:292-294
  word: '伞', pinyin: 'sǎn', level: 3, ..., dueTag: 'Overdue · 2d', overdue: true,
  srs: { reps: 0, intervalDays: 0, ease: 2.5, lapses: 1 },
  ```
  And `design/VocabularyLearn.dc.html:128`: `<a href="VocabularySummary.dc.html">Finish session</a>` → lands on `VocabularySummary.dc.html` listing `伞/地图/选择/解决/简单`.
- **Suggested fix:** Set `伞`'s `srs` to `{ reps: 0, intervalDays: 1, ease: 2.3, lapses: 1 }` in `VocabularyReview.dc.html` (and verify the previewed intervals match `docs/srs.md` Table 1). Add a `Learn` summary mode (or separate summary state) so `VocabularyLearn` ends with the 5 learned words rather than review ratings.

---

### M3 — `WritingChoose` `ü → v` pinyin search is dead code
- **Severity:** Major
- **Section:** Writing
- **File & line:** `design/WritingChoose.dc.html:241-249` (vs `docs/writing.md:54`, `docs/code-standards.md:18`)
- **What breaks:** `stripTone(s)` runs `.normalize('NFD').replace(/[\u0300-\u036f]/g, '')`, which strips the combining diaeresis `\u0308` as well as tone marks, turning every `ü`/`ǖ`/`ǘ`/`ǚ`/`ǜ` into plain `u`. Lines 246–247 (`ascii.replace(/ü/g, 'v')`) can never match anything because `ascii` contains zero `ü` characters. Searching `v`-style pinyin (e.g. `lv` for `绿`, `nv` for `女`) fails, contradicting `docs/writing.md:54` (`ü`/`v`/`u`) and `docs/code-standards.md:18`.
- **Evidence / reproduction:**
  ```js
  // design/WritingChoose.dc.html:241-249
  function stripTone(s) {
    return (s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  }
  function pinyinMatches(pinyin, q) {
    var ascii = stripTone(pinyin);
    var alt = ascii.replace(/ü/g, 'v');
    var altU = ascii.replace(/ü/g, 'u');
    return pinyin.toLowerCase().indexOf(q) !== -1 || ascii.indexOf(q) !== -1 || alt.indexOf(q) !== -1 || altU.indexOf(q) !== -1;
  }
  ```
- **Suggested fix:** Replace `u\u0308` with `v` *before* stripping `[\u0300-\u036f]` (just as `Vocabulary.dc.html:492` does for `vForm`), and normalize both `pinyin` and `q` consistently.

---

### M4 — `Listening.dc.html` exam-part chips contradict `docs/hsk-exam-format.md` for HSK 1 and HSK 2
- **Severity:** Major
- **Section:** Listening
- **File & line:** `design/Listening.dc.html:171,176` (vs `docs/hsk-exam-format.md:38,61-63`)
- **What breaks:** Two catalog clips carry official exam-part chips that do not match the real HSK 3.0 parts:
  1. `hsk2-trip` (`ANNOUNCEMENT`, `monologue`, `1 speaker · Narrator`, 24s) is tagged **`HSK 2 · Listening 1`**, but `docs/hsk-exam-format.md:61` defines HSK 2 L1 as *"Hears one sentence; 3 pictures (Pick A/B/C)"*. HSK 2 has no monologue listening part at all (L1 = 1 sentence + 3 pics, L2 = short dialogues + 6 pics, L3 = dialogue + spoken Q).
  2. `hsk1-fruit` (`Q&A DIALOGUE`, `2 speakers · Female & Male`) is tagged **`HSK 1 · Listening 2`**, but `docs/hsk-exam-format.md:38` defines HSK 1 L2 as *"Hears a question; sees 3 short printed replies"* (1 speaker asks a question; the candidate picks the reply). A 2-speaker dialogue belongs to `HSK 1 · Listening 3` (short 2-line dialogue).
- **Evidence / reproduction:**
  ```js
  // design/Listening.dc.html:171 & 176
  { id: 'hsk1-fruit', type: 'dialogue', typeLabel: 'Q&A DIALOGUE', examChip: 'HSK 1 · Listening 2', ..., speakers: '2 speakers · Female & Male', ... }
  { id: 'hsk2-trip', type: 'monologue', typeLabel: 'ANNOUNCEMENT', examChip: 'HSK 2 · Listening 1', ..., speakers: '1 speaker · Narrator', ... }
  ```
- **Suggested fix:** Change `hsk1-fruit` to `HSK 1 · Listening 3` (or make it a 1-speaker question drill for L2), and change `hsk2-trip` to a non-exam teaching clip (`Teaching · Monologue`) or replace it with an HSK 2 L1/L3-faithful item.

---

### M5 — `ListeningQuiz` Q2 evidence slices the Chinese quote to 1 sentence while printing 2 sentences of pinyin
- **Severity:** Major
- **Section:** Listening
- **File & line:** `design/ListeningQuiz.dc.html:112,145-146,181-188`
- **What breaks:** For Q2 (`evidenceLineIds: [3], evidenceRange: [8, 23]`), `buildEvidence(q)` slices `ln.zh` to characters `8..23` (`下午喝咖啡的话，我晚上就睡不好。`), dropping the first sentence (`我点一杯绿茶吧。`), but returns the full unsliced `ln.py` (`Wǒ diǎn yī bēi lǜchá ba. Xiàwǔ hē kāfēi dehuà, wǒ wǎnshang jiù shuì bu hǎo.`). The learner sees mismatched Chinese and pinyin in the feedback box.
- **Evidence / reproduction:**
  ```js
  // design/ListeningQuiz.dc.html:181-188
  function buildEvidence(q) {
    if (q.evidenceLineIds.length === 1 && q.evidenceRange) {
      var ln = lineById(q.evidenceLineIds[0]);
      return {
        quote: ln.zh.slice(q.evidenceRange[0], q.evidenceRange[1]) + '。',
        quotePy: ln.py
      };
    }
  ```
- **Suggested fix:** Store `evidenceQuotePy` explicitly on Q2 (`'Xiàwǔ hē kāfēi dehuà, wǒ wǎnshang jiù shuì bu hǎo.'`) or display the full `ln.zh` matching `ln.py`.

---

### M6 — HSK 3 Speaking Part 2 prompt uses 4 out-of-level HSK 4–7 words without pinyin or English
- **Severity:** Major
- **Section:** Talk To Me
- **File & line:** `design/TalkToMeSpeakingPicture.dc.html:78` (checked against `data/hsk/2025/hsk1..7-9.json`)
- **What breaks:** Inside the HSK 3 Speaking Part 2 prompt card, the Chinese-only instruction reads **`请用 15 秒钟描述这张图片。`** with no pinyin and no English gloss. Four content words in that 10-word prompt are above HSK 3: **`秒`** (HSK 4), **`钟`** (HSK 7–9; `秒钟` is not in HSK 1–3), **`描述`** (HSK 5), and **`图片`** (HSK 4).
- **Evidence / reproduction:**
  ```html
  <!-- design/TalkToMeSpeakingPicture.dc.html:78 -->
  <span style="font-family: 'Noto Sans SC', sans-serif; font-size: 14px; font-weight: 500; color: #2A2640">请用 15 秒钟描述这张图片。</span>
  ```
  Verified against `data/hsk/2025/hsk1.json..hsk7-9.json`: `秒` = L4, `钟` = L7–9, `描述` = L5, `图片` = L4.
- **Suggested fix:** Keep the instruction in English (matching the English UI around it: `"Describe this picture in 15 seconds"`) or rewrite the Chinese prompt strictly within HSK 1–3 vocabulary (e.g. `请用15秒说一说这张照片。` — noting `照片` is HSK 2, and if `秒` is kept as exam metalanguage, pair it with English).

---

### M7 — `TalkToMeSpeakingPicture` hardcodes Picture 1's SVG across all 5 picture items
- **Severity:** Major
- **Section:** Talk To Me
- **File & line:** `design/TalkToMeSpeakingPicture.dc.html:49-76,97-103`
- **What breaks:** `PICTURE_ITEMS` defines 5 different HSK 3 scenes (`Health & Leisure`, `Dining`, `Modern Transport`, `Workplace`, `Housing`). Tapping `Next picture` advances `Item 1 / 5` → `Item 2 / 5` and updates `sceneTag` and `sceneAria` (e.g. *"Illustration: a customer ordering dumplings at a restaurant table"*), but the visible `<svg>` at lines 51–75 is hardcoded to Picture 1 (two people jogging in a park) for every item.
- **Evidence / reproduction:**
  `design/TalkToMeSpeakingPicture.dc.html:50-75` has a single unconditional `<svg>` (park trees, sun, jogging figures) with no `<sc-if>` switching by `st.idx`. Click `Next picture` → header says `DINING` and `aria-label` says `"ordering dumplings"`, while the screen still shows two people jogging in the park.
- **Suggested fix:** Render a matching `<svg>` per item using `<sc-if>` (as `WritingSentence.dc.html` does) or clearly limit `PICTURE_ITEMS` to the illustrations actually drawn.

---

### M8 — `TalkToMeSpeakingQuestions` `Back to prep` immediately bounces back to recording once prep hits `0`, and switching questions wipes notes
- **Severity:** Major
- **Section:** Talk To Me
- **File & line:** `design/TalkToMeSpeakingQuestions.dc.html:198,205-209,219-224,232-240`
- **What breaks:**
  1. **Stuck timer bounce:** When the 3:00 prep countdown reaches `0`, `runPrepClock()` sets `prepLeft: 0, phase: 'recording'`. If the learner then taps `Back to prep`, `backToPrep()` sets `phase: 'prep'` without resetting `prepLeft` and restarts `runPrepClock()`. One second later, `if (self.state.prepLeft <= 1)` triggers immediately (`0 <= 1`) and forces the screen straight back into `recording`.
  2. **Notes destroyed on switch:** `switchQuestion()` unconditionally resets `notes: ''`, so toggling Q1 → Q2 → Q1 permanently deletes Q1's notes (including the pre-populated sample notes).
- **Evidence / reproduction:**
  ```js
  // design/TalkToMeSpeakingQuestions.dc.html:205-209 & 220-223 & 233-236
  this.backToPrep = () => {
    this.clearTimer();
    this.setState({ phase: 'prep' });
    this.runPrepClock();
  };
  // in runPrepClock():
  if (self.state.prepLeft <= 1) {
    self.clearTimer();
    self.setState({ prepLeft: 0, phase: 'recording', speakLeft: SPEAK_SECONDS });
    self.runSpeakClock();
  }
  ```
- **Suggested fix:** In `backToPrep()`, reset `prepLeft` to `PREP_SECONDS` when `this.state.prepLeft <= 0` (or pause the prep timer at `0:00` instead of auto-starting it). Store `notes` as a map keyed by question index (`notesByIdx: { 0: '...', 1: '' }`).

---

### M9 — Wrong grammar IDs `G2-031` and `G3-073` cited in Talk To Me screens and spec
- **Severity:** Major
- **Section:** Talk To Me
- **File & line:** `design/TalkToMe.dc.html:231`, `docs/talk-to-me.md:181`, `design/TalkToMeSpeaking.dc.html:101`, `docs/talk-to-me.md:217` (vs `data/hsk/2025/grammar.json`)
- **What breaks:** Two grammar IDs do not match what they are cited for in `grammar.json`:
  1. **`G2-031` for medicine doses/frequency:** `TalkToMe.dc.html:231` (`l2_doctor`, *"Explain symptoms and how often to take medicine"*) and `docs/talk-to-me.md:181` cite `G2-031`, which in `grammar.json` is `动态助词: 过` (experiential particle). Frequency/doses (`一天吃三次`) is **`G2-013`** (`动量词: 次`).
  2. **`G3-073` for `比以前方便多了`:** `TalkToMeSpeaking.dc.html:101` (Item 6) and `docs/talk-to-me.md:217` cite `G3-073` for `坐高铁去旅游，比以前方便多了。`. In `grammar.json`, `G3-073` is `比较句2: （1）A比B+更/还+形容词` (requires `更`/`还` before the adjective), whereas `A比B+形容词+多了` (degree complement after the adjective) is **`G2-062`** (`比较句1: （2）A比B+形容词+数量补语/程度补语`).
- **Evidence / reproduction:**
  - `grammar.json`: `G2-031` = `{"category": "词类", "name": "助词", "detail": "动态助词", "content": "过"}`; `G2-013` = `{"detail": "动量词", "content": "次"}`.
  - `grammar.json`: `G3-073` = `{"detail": "比较句2", "content": "（1）A比B+更/还+形容词"}`; `G2-062` = `{"detail": "比较句1", "content": "（2）A比B+形容词+数量补语/程度补语"}`.
- **Suggested fix:** Replace `G2-031` with `G2-013` in `TalkToMe.dc.html:231` and `docs/talk-to-me.md:181`. For Speaking Part 1 Item 6, either rewrite the sentence to use `G3-073` (`坐高铁去旅游，比以前更方便了。`) or re-tag it `G2-062`.

---

### M10 — `TestMeMockPicMatch` displays impossible counter `第 26 / 25 题` (and mock denominators disagree across screens)
- **Severity:** Major
- **Section:** Test Me
- **File & line:** `design/TestMeMockPicMatch.dc.html:32,175-179` (and `design/TestMeMockWordBank.dc.html:32`, `design/TestMeMockReading.dc.html:32`, `design/TestMeMockOrder.dc.html:32`, `design/TestMeMockWriteChar.dc.html:33`, `design/TestMeMockEssay.dc.html:32`)
- **What breaks:** `TestMeMockPicMatch.dc.html` (HSK 2 Reading Part 1) numbers its items globally (`26..30`, after 25 Listening items) but prints `/ 25` (Reading's section length) in the header, literally rendering **`第 26 / 25 题`** through **`第 30 / 25 题`**. Across the rest of the Mock screens, denominators are inconsistent: Reading screens use `L + R` (`TestMeMockWordBank:32` → `第 41 / 60 题` for a 70-item HSK 3 exam; `TestMeMockReading:32` → `第 51–52 / 64 题` for a 70-item HSK 4 exam; `TestMeMockOrder:32` → `第 46–50 / 70 题` for a 72-item HSK 5 exam) while Writing screens use the full exam total (`TestMeMockWriteChar:33` → `第 61 / 70 题`; `TestMeMockEssay:32` → `第 70 / 70 题`).
- **Evidence / reproduction:**
  ```html
  <!-- design/TestMeMockPicMatch.dc.html:31-32 -->
  <span ...>HSK 2 · 阅读 第一部分</span>
  <span ...>第 {{activeNum}} / 25 题</span> <!-- activeNum is 26..30 -->
  ```
- **Suggested fix:** Pick one consistent rule across all Mock screens — either global `第 {num} / {examTotal} 题` (`26 / 60` for HSK 2, `41 / 70` for HSK 3, `51–52 / 70` for HSK 4, `46–50 / 72` for HSK 5) or section-relative `阅读 第 {sectionIdx} / {sectionTotal} 题` — and apply it everywhere.

---

### M11 — `TestMeMockWriteChar` inserts correct answer `重` on a blank canvas and gives live stroke-snapping in Mock mode
- **Severity:** Major
- **Section:** Test Me
- **File & line:** `design/TestMeMockWriteChar.dc.html:130,159-164,180`
- **What breaks:** Two exam-fidelity bugs on the HSK 3 Writing Part 1 Mock screen (`Write from memory — no hints in Mock`):
  1. **Blank-canvas cheat:** Tapping `Save strokes` calls `recordWritten()` (`this.setState({ completed: true, ... })`), and `renderVals()` sets `slotChar = isPaper ? (st.completed ? '重' : '') : st.imeChar`. Tapping `Save strokes` on a completely empty canvas immediately reveals and fills the correct answer **`重`** into the sentence blank.
  2. **Instant grading during Mock:** Calling `HanziWriter.quiz()` rejects wrong strokes and snaps/reveals each correct stroke while showing `"Stroke 1 written…"`, giving instant stroke-by-stroke grading during a deferred-grading Mock.
- **Evidence / reproduction:**
  ```js
  // design/TestMeMockWriteChar.dc.html:130, 162, 180
  this.recordWritten = () => this.setState({ completed: true, status: 'Response recorded (graded after submission)', ok: true });
  // line 162:
  onCorrectStroke: (d) => this.setState({ status: 'Stroke ' + (d.strokeNum + 1) + ' written…', ok: true }),
  // line 180:
  var slotChar = isPaper ? (st.completed ? '重' : '') : st.imeChar;
  ```
- **Suggested fix:** In Paper Mock mode, capture freehand ink strokes (without revealing `重` or validating stroke-by-stroke against the target) and show a neutral `"Written ✓"` badge in the sentence slot until post-mock grading; disable `Save strokes` until at least one stroke has been drawn.

---

### M12 — `TestMeMockResults` cites wrong grammar ID `G3-004` (modal verbs) for missed item `发现`
- **Severity:** Major
- **Section:** Test Me
- **File & line:** `design/TestMeMockResults.dc.html:144-145` (vs `design/TestMeMockWordBank.dc.html:119-120`, `data/hsk/2025/grammar.json`)
- **What breaks:** Missed item `r2q45` is `发现` (`fāxiàn`, *"Picked 应该 (yīnggāi, should) instead of 发现 (fāxiàn, discover)"*), corresponding to Q45 in `TestMeMockWordBank.dc.html:120` (`我刚才____手机忘在教室里了。`). However, it is tagged **`R2 Q45 · G3-004`**. In `grammar.json`, `G3-004` is `能愿动词: 需要、该、应该、愿意、得` (modal verbs — which belongs to **Q44** `应该`, not Q45 `发现`).
- **Evidence / reproduction:**
  ```js
  // design/TestMeMockResults.dc.html:144-145
  { id: 'r2q45', word: '发现', pinyin: 'fāxiàn', part: 'R2 Q45 · G3-004', dest: 'retest',
    note: 'Picked 应该 (yīnggāi, should) instead of 发现 (fāxiàn, discover)' }
  ```
  `data/hsk/2025/grammar.json`: `G3-004` = `{"level": 3, "category": "词类", "name": "动词", "detail": "能愿动词", "content": "需要、该、应该、愿意、得"}`.
- **Suggested fix:** Either change the missed item to **Q44 `应该` (`yīnggāi`)** if testing `G3-004`, or remove `G3-004` from Q45 `发现` and route `发现` to Vocabulary (`Save to Vocabulary`) as a vocabulary miss per `docs/test-me.md:247`.

---

### M13 — `TestMeWritingFeedback` disagrees with Mock score (`84` vs `48`), miscounts essay length (`94` vs `96`), diverges from `TestMeMockEssay`, and shares save state across tabs
- **Severity:** Major
- **Section:** Test Me
- **File & line:** `design/TestMeWritingFeedback.dc.html:87,105,111,113,124-128`, `design/TestMeMockResults.dc.html:89`, `design/TestMeMockEssay.dc.html:83`, `docs/test-me.md:320,343`
- **What breaks:** Four inconsistencies on the AI Writing Feedback flow:
  1. **Score mismatch:** `TestMeMockResults.dc.html:89` links directly to `TestMeWritingFeedback.dc.html` with **`AI Writing Feedback · 48 / 100`**, yet `TestMeWritingFeedback.dc.html:87` opens on HSK 3 W2 showing **`84/100`** with no explanation of how it relates to the `48 / 100` Writing section score.
  2. **Wrong character count:** Both `TestMeWritingFeedback.dc.html:105,111` and `docs/test-me.md:320,343` report **`94`** characters (`94 / 80 字 ✓`), whereas `yourText` (`:113`) actually has **96** characters with punctuation (88 hanzi + 8 punctuation marks).
  3. **Draft mismatch:** `TestMeMockEssay.dc.html:83` (`INITIAL_DRAFT`, 104 chars incl. punctuation) already contains the polished phrases (`坚持下来以后`, `提高得很快`), whereas `TestMeWritingFeedback.dc.html:113` evaluates an earlier unpolished text (`坚持以后`, `提高很快`).
  4. **Shared save booleans across tabs:** `state.savedVocab` and `state.savedRetest` (`:124-128`) are single booleans not keyed by tab. Saving `比赛 (bǐsài)` on the HSK 3 tab immediately marks `效果 (xiàoguǒ)` as `"Saved to Vocabulary ✓"` on the HSK 4 tab.
- **Evidence / reproduction:**
  ```js
  // design/TestMeWritingFeedback.dc.html:105,113,124-128
  lengthBadge: '94 / 80 字 ✓',
  yourText: '我最喜欢每天早上听十分钟中文新闻，然后把不认识的词语记在本子上。晚上我会复习这些词，并用它们写句子。虽然刚开始遇到了困难，但是坚持以后，我的听力和阅读都提高很快。我觉得这种办法既简单又有效果。', // length === 96 (88 hanzi)
  this.state = { tab: 'sent', savedVocab: false, savedRetest: false };
  ```
- **Suggested fix:** Key `savedVocab` and `savedRetest` by `tab` (`{ sent: false, essay: false }`); use the exact same draft on `TestMeMockEssay` and `TestMeWritingFeedback` and compute the character count dynamically instead of hardcoding `94`; and reconcile HSK 3's feedback score with `TestMeMockResults`'s `48 / 100` (e.g. show `W2 Item 1: 84/100` alongside `Section average: 48/100` or align the sample score to Maya's `48/100` attempt).

---

### M14 — Regression of Breaker Report #29: `TestMeQuiz` still calls `冫` the "ice/water radical"
- **Severity:** Major
- **Section:** Test Me
- **File & line:** `design/TestMeQuiz.dc.html:203` (regression of `docs/breaker-report.md` #29)
- **What breaks:** The feedback for `净` (`jìng`) states `净 (jìng) has the ice/water radical 冫 (liǎngdiǎnshuǐ)`. `冫` is specifically the **ice** radical (two-dot ice, colloquially *liǎngdiǎnshuǐ*), never the water radical (which is `氵`, three dots). Calling it `"ice/water radical"` teaches learners to conflate `冫` and `氵`, directly regressing Round 1 finding #29.
- **Evidence / reproduction:**
  ```js
  // design/TestMeQuiz.dc.html:203
  fb: '净 (jìng) has the ice/water radical 冫 (liǎngdiǎnshuǐ) and forms 干净 (gānjìng, clean). It is on the HSK 3 handwriting list (8 strokes).'
  ```
- **Suggested fix:** Change `"ice/water radical 冫 (liǎngdiǎnshuǐ)"` to `"ice radical 冫 (liǎngdiǎnshuǐ, two dots)"`.

---

### M15 — Mock Listening screens loop audio infinitely (breaking "plays ONCE only") and Q21 is never spoken
- **Severity:** Major
- **Section:** Test Me
- **File & line:** `design/TestMeMockListenPic.dc.html:158-161`, `design/TestMeMockListenText.dc.html:63,144-147,159-167`
- **What breaks:**
  1. **Infinite replay loop:** Both `TestMeMockListenPic` (`if (nextTick > 26) nextTick = 1`) and `TestMeMockListenText` (`if (nextTick > 36) nextTick = 1`) wrap `tick` back to `1` forever. On `TestMeMockListenText`, a screen labelled **`HSK 4 · plays ONCE only`** replays the monologue from `0:01` every 36 seconds, and `Answer now` never finishes or locks.
  2. **Missing Q21 spoken question:** `TestMeMockListenText` covers shared monologue questions `Q20–Q21`, but lines 159–162 only ever show `Spoken question · 第20题 问：…` (`stepTimer = 'Q20'`) and skip speaking Q21 entirely before entering a single 15-second answer window for both questions.
- **Evidence / reproduction:**
  ```js
  // design/TestMeMockListenText.dc.html:144-145 & 159-162
  var nextTick = self.state.tick + 1;
  if (nextTick > 36) nextTick = 1;
  // ...
  if (st.tick > 18 && st.tick <= 21) {
    phaseBadge = 'Playing 1 of 1'; statusLine = 'Spoken question · 第20题 问：…';
    stepTimer = 'Q20'; barPct = '100%';
  }
  ```
- **Suggested fix:** Stop the playback timer at the end of the answer window (showing a `"Locked · Advancing…"` state instead of looping back to `Playing 1 of 1`), and add a second spoken-question phase for `第21题 问：…` (with its own answer window) on `TestMeMockListenText`.

---

### M16 — `Profile` vocabulary count disagrees with `Vocabulary.dc.html` (`420` vs `516`) and empty name save silently no-ops
- **Severity:** Major
- **Section:** Account / Home / Canvas
- **File & line:** `design/Profile.dc.html:260,279-283`, `docs/account.md:87` (vs `design/Vocabulary.dc.html:353,508`)
- **What breaks:**
  1. **Cross-section progress mismatch:** `docs/account.md:87` defines `Profile`'s `vocabFamiliar` as *"distinct words with `kind = 'word'` and `level <= profiles.hsk_level` where `reps >= 1`"*, and `Profile.dc.html:260` shows **`420 / 1,000`**. On `Vocabulary.dc.html:353,508`, however, Maya has `mastered: 420` **plus** `learning: 96` = **`516 / 1,000`** words started (`reps >= 1`); `420` is mastered-only.
  2. **Silent no-op on empty name:** In `Profile.dc.html:279-283`, `saveEditName` returns silently when `validateDisplayName(draftName)` fails, with no inline error message and no disabled button styling (unlike `Onboarding.dc.html:63-65,92`). Clearing the input and tapping `Save name` gives zero feedback.
- **Evidence / reproduction:**
  ```js
  // design/Profile.dc.html:260 & 279-283
  vocabFamiliar: 420,
  this.saveEditName = () => {
    var valid = this.validateDisplayName(this.state.draftName);
    if (!valid) return;
    this.setState({ displayName: valid, draftName: valid, editingName: false });
  };
  ```
  Compare `design/Vocabulary.dc.html:353,508`: `3: { mastered: 420, learning: 96, due: 18, ... }`, `var started = curProg.mastered + curProg.learning; // 516`.
- **Suggested fix:** Either align `Profile.dc.html:260` to `516` (`reps >= 1`) or change `docs/account.md:87` and `Profile.dc.html` to explicitly report `"420 mastered · 516 started / 1,000"`. Add disabled state + inline validation hint (`1–40 characters`) to `Profile.dc.html`'s `Save name` control.

---

### M17 — Regression of Breaker Report #28: Spanish titles and raw `&amp;` entities remain in `design/canvas.json`
- **Severity:** Major
- **Section:** Account / Home / Canvas
- **File & line:** `design/canvas.json:1` (regression of `docs/breaker-report.md` #28)
- **What breaks:** `design/canvas.json` still ships Spanish screen titles and unescaped HTML entities that were flagged in Round 1: `"title": "App de chino — Home"`, `"Writing · Inicio"` (`Writing.dc.html`), `"Writing · Calca"` (`WritingTrace.dc.html`), `"Writing · De memoria"` (`WritingRecall.dc.html`), `"Test Me · Gap Fill &amp; Feedback"` (`TestMeFeedback.dc.html`), and `"Test Me · Listen &amp; Choose"` (`TestMeListen.dc.html`).
- **Evidence / reproduction:**
  ```json
  "title": "App de chino — Home"
  {"src": "Writing.dc.html", "title": "Writing · Inicio"}
  {"src": "WritingTrace.dc.html", "title": "Writing · Calca"}
  {"src": "WritingRecall.dc.html", "title": "Writing · De memoria"}
  {"src": "TestMeFeedback.dc.html", "title": "Test Me · Gap Fill &amp; Feedback"}
  {"src": "TestMeListen.dc.html", "title": "Test Me · Listen &amp; Choose"}
  ```
- **Suggested fix:** Update all 6 strings in `design/canvas.json` to plain English matching each file's `<title>` (`"Chinese Learning App — Home"`, `"Writing · Home"`, `"Writing · Trace"`, `"Writing · Recall"`, `"Test Me · Grammar Gap-Fill & Feedback"`, `"Test Me · Listen & Choose"`).

---

### M18 — Partial regression of Breaker Report #26: 16 interactive tap targets are below the 44px minimum
- **Severity:** Major
- **Section:** Cross-section
- **File & line:**
  - **Writing:** `design/WritingTrace.dc.html:46` (`24px` `0.75×`), `design/WritingRecall.dc.html:49,59` (`28px` `Meaning hint`, `24px` `0.75×`), `design/Writing.dc.html:55-56` (`36px` Mock link, `32px` dismiss), `design/WritingChoose.dc.html:54,168,190` (`30px` dismiss, `36px` `Pick group` & `Pick pair`), `design/WritingSentence.dc.html:103` (`36px` `Clear`).
  - **Talk To Me:** `design/TalkToMeSpeaking.dc.html:39-40`, `design/TalkToMeSpeakingPicture.dc.html:38,40`, `design/TalkToMeSpeakingQuestions.dc.html:38-39` (`34px` Part 1/2/3 stepper links across all 3 screens).
  - **Test Me:** `design/TestMeQuiz.dc.html:70` (`36px` placed-word remove buttons in Q3 word-order box).
- **What breaks:** Violates `docs/agent-brief.md:40` (*"Buttons and tap targets: at least 44px tall"*) and `docs/test-me.md:114` (*"≥44px tap targets"*), reintroducing small `24px–36px` controls on touch screens.
- **Evidence / reproduction:**
  ```html
  <!-- design/WritingTrace.dc.html:46 -->
  <button type="button" onClick="{{playSlow}}" ... style="height: 24px; padding: 0 7px; ...">0.75×</button>
  <!-- design/TalkToMeSpeaking.dc.html:39 -->
  <a href="TalkToMeSpeakingPicture.dc.html" style="height: 34px; ...">2 · Picture</a>
  <!-- design/TestMeQuiz.dc.html:70 -->
  <button type="button" onClick="{{pt.remove}}" ... style="height: 36px; ...">{{pt.word}}</button>
  ```
- **Suggested fix:** Raise `height` (or `min-height`) of all 16 controls to `44px` (and width to `44px` for square icon dismiss buttons).

---

## Minor

### m1 — Missing tone-marked pinyin on Chinese inside English UI/feedback (`docs/fix-round-1.md` §6)
- **Severity:** Minor
- **Section:** Cross-section
- **File & line:**
  - `design/VocabularyLearn.dc.html:49,170` (`离合词` lacks `líhécí`; `insert 过/了` lacks `guò/le`; `我们只见过一次面 (jiàn guo yī cì miàn)` omits `wǒmen zhǐ`) and `design/Vocabulary.dc.html:255` (`离合词`).
  - `design/Writing.dc.html:157-159` (`形近字`, `人/八, 几/儿, 口/日`, `心/必, 力/办`), `design/WritingChoose.dc.html:349-351` (`心 → 必`, `力 → 办`, `日`, `目`), `design/WritingSentence.dc.html:138,145` (`在`, `地`, `走一走`).
  - `design/ListeningQuiz.dc.html:131,132,148,157,168,169` & `design/ListeningReview.dc.html:132` (`A跟B一样`, `"我跟你一样，也喝绿茶"`, `……的话，就……`, `先……，然后……`, `先去旁边的书店看看新书，然后一起去吃晚饭`).
  - `design/TalkToMe.dc.html:229` (`Compare colour, size and price with 比`).
  - `design/TestMeFeedback.dc.html:93` (`我不知道去爬山还是看电影`), `design/TestMeQuiz.dc.html:192,216` (`形近字`, `连词成句`), `design/TestMeResults.dc.html:110` (`形近字`), `design/TestMeMockTransition.dc.html:59,92` (`听力`, `阅读`).
- **What breaks:** `docs/fix-round-1.md` §6 and `docs/test-me.md:259` require every Chinese word/example inside English explanations, feedback, and tips to carry tone-marked pinyin.
- **Evidence / reproduction:**
  - `design/VocabularyLearn.dc.html:170`: `'Separable verb: insert 过/了 or a measure word inside — 我们只见过一次面 (jiàn guo yī cì miàn).'`
  - `design/TestMeFeedback.dc.html:93`: `Direct or embedded choice questions (我不知道去爬山还是看电影)`
  - `design/TalkToMe.dc.html:229`: `canDo: 'Compare colour, size and price with 比'`
- **Suggested fix:** Add tone-marked pinyin beside each Chinese run in those English UI/feedback strings (e.g., `比 (bǐ)`, `形近字 (xíngjìnzì)`, `我不知道去爬山还是看电影 (wǒ bù zhīdào qù páshān háishi kàn diànyǐng)`).

---

### m2 — Locked levels in `Listening.dc.html` are silent dead ends, and `docs/listening.md` miscounts Clip 1 characters
- **Severity:** Minor
- **Section:** Listening
- **File & line:** `design/Listening.dc.html:39,220` (vs `docs/account.md` §4), `docs/listening.md:161`
- **What breaks:**
  1. Level chips 4–7 on `Listening.dc.html` have `disabled` and `if (locked) return;`, offering no locked-level notice, read-only preview, or link to `TestMe.dc.html` (inconsistent with Vocabulary, Writing, Talk To Me, Test Me, and `docs/account.md` §4 *"Never a dead end"*).
  2. `docs/listening.md:161` states Clip 1 (`在咖啡店`) has `128 chars`, whereas the actual script in `ListeningPlayer.dc.html` / `ListeningQuiz.dc.html` has **119** hanzi (137 chars including punctuation). Clips 2 (`133`) and 3 (`115`) report exact hanzi counts.
- **Evidence / reproduction:**
  - `design/Listening.dc.html:39`: `<button type="button" ... disabled="{{lv.locked}}">` + `:220`: `if (locked) return;`
  - Clip 1 lines 1–6 hanzi count = `23 + 17 + 21 + 17 + 19 + 22 = 119` (not `128`).
- **Suggested fix:** Make locked level chips tappable on `Listening.dc.html` to show a `"Pass the HSK 3 mock to unlock"` banner linking to `TestMe.dc.html` (matching `Writing.dc.html` / `Vocabulary.dc.html`), and fix `128 chars` → `119 chars` in `docs/listening.md:161`.

---

### m3 — Saved-word set from Talk To Me disagrees between `TalkToMeFeedback` and `Vocabulary`
- **Severity:** Minor
- **Section:** Talk To Me
- **File & line:** `design/TalkToMeFeedback.dc.html:185` (vs `design/Vocabulary.dc.html:430-433`)
- **What breaks:** `TalkToMeFeedback.dc.html:185` pre-selects `碗`, `菜单`, and `饮料` (leaving `辣` unchecked), while `Vocabulary.dc.html:430-433` displays `辣`, `菜单`, and `碗` (without `饮料`) as Maya's saved words `From Talk To Me`.
- **Evidence / reproduction:**
  - `design/TalkToMeFeedback.dc.html:185`: `picked: { '碗': true, '菜单': true, '饮料': true }`
  - `design/Vocabulary.dc.html:430-432`: `辣`, `菜单`, `碗` (`sourceLabel: 'From Talk To Me'`).
- **Suggested fix:** Align the pre-selected set on `TalkToMeFeedback.dc.html:185` to `{ '碗': true, '菜单': true, '辣': true }` (or add `饮料` to `Vocabulary.dc.html`).

---

### m4 — `docs/test-me.md` states UNVERIFIED HSK Speaking 4 pass mark as official; `TestMeMockIntro` omits UNVERIFIED note on iBT typing
- **Severity:** Minor
- **Section:** Test Me
- **File & line:** `docs/test-me.md:21`, `design/TestMeMockIntro.dc.html:113-114` (vs `docs/hsk-exam-format.md:229,239`)
- **What breaks:**
  1. `docs/hsk-exam-format.md:239` marks HSK Speaking **Level 4**'s pass mark (`60`) as `UNVERIFIED` (*"by analogy with L3/5/6; L4 page not fetched"*), yet `docs/test-me.md:21` states flatly: `HSK Speaking 3–6: separate official test (100 points, pass 60)`.
  2. `docs/hsk-exam-format.md:229` marks computer-based (iBT) pinyin input for HSK 2–3 character writing as `UNVERIFIED`, yet `TestMeMockIntro.dc.html:113-114` presents `Computer (iBT): Type pinyin · no transfer` for HSK 2–3 without noting that iBT character-item mechanics are estimated/unverified.
- **Evidence / reproduction:**
  - `docs/test-me.md:21`: `- **HSK Speaking 3–6:** separate official test (100 points, pass 60); handled inside **Talk To Me**`
  - `design/TestMeMockIntro.dc.html:113-114`: `Computer (iBT)` / `Type pinyin · no transfer`.
- **Suggested fix:** Add `(L4 pass mark by analogy — UNVERIFIED)` to `docs/test-me.md:21` (matching `docs/talk-to-me.md:22`), and note `(iBT W1/W2 input unverified)` on `TestMeMockIntro.dc.html` when HSK 2–3 is selected.

---

### m5 — Non-interactive item strips on `WriteChar` / `WriteSentence` and awkward `+0m transfer` copy on `TestMeMockIntro`
- **Severity:** Minor
- **Section:** Test Me
- **File & line:** `design/TestMeMockWriteChar.dc.html:46-52`, `design/TestMeMockWriteSentence.dc.html:44-50`, `design/TestMeMockIntro.dc.html:110`
- **What breaks:**
  1. `TestMeMockWriteChar` (`61–65`, `34×34px`) and `TestMeMockWriteSentence` (`66–70`, `36px` tall) render static `<span>` chips styled like the clickable tabs on Reading Mock screens, even though `docs/test-me.md:275` states candidates can jump freely via numbered item strips in Writing.
  2. On `TestMeMockIntro.dc.html:110`, selecting HSK 7–9 sets `transferMin = 0`, rendering `Handwrite · +0m transfer` on the greyed-out `Paper-style` button instead of `"Not offered for HSK 7–9"`, and the button lacks `disabled`.
- **Evidence / reproduction:**
  - `design/TestMeMockWriteChar.dc.html:47-51`: `<span ...>61</span> ... <span ...>65</span>`
  - `design/TestMeMockIntro.dc.html:110,153`: `Handwrite · +{{transferMin}}m transfer` with `7: { ..., transfer: 0, ibtOnly: true }`.
- **Suggested fix:** Wire the numbered strips on `WriteChar`/`WriteSentence` as `44px` interactive `<button role="tab">` controls (or visually distinguish them as a non-clickable progress bar), and render `"Unavailable (iBT only)"` with `disabled="{{cur.ibtOnly}}"` for Paper-style on HSK 7–9.

---

### m6 — Sandhi pinyin inconsistency on HSK 1 `不客气` (`Bù kèqi` vs `hsk1.json` `búkèqi`)
- **Severity:** Minor
- **Section:** Test Me
- **File & line:** `design/TestMeMockReplyMatch.dc.html:111` (vs `data/hsk/2025/hsk1.json` and `design/TestMeMockPicMatch.dc.html:176`)
- **What breaks:** `TestMeMockReplyMatch.dc.html:111` writes `{ py: 'Bù kèqi', zh: '不客气' }` (base tone `bù`), whereas `data/hsk/2025/hsk1.json` lists `búkèqi` (with tone sandhi before 4th-tone `kè`) and sibling HSK 2 screen `TestMeMockPicMatch.dc.html:176` uses tone sandhi (`yìqǐ` for `一起`).
- **Evidence / reproduction:**
  `design/TestMeMockReplyMatch.dc.html:111`: `{ letter: 'C', tokens: [{ py: 'Bù kèqi', zh: '不客气' }, ...] }` vs `data/hsk/2025/hsk1.json`: `{"word": "不客气", "pinyin": "búkèqi"}`.
- **Suggested fix:** Change `'Bù kèqi'` to `'Bú kèqi'` (or standardize HSK 1–2 ruby pinyin policy consistently across all screens).

---

### m7 — `WritingRecall` keeps `选` visible after `Start over`, and `WritingChoose` component groups cite unlisted characters
- **Severity:** Minor
- **Section:** Writing
- **File & line:** `design/WritingRecall.dc.html:194,230`, `design/WritingChoose.dc.html:323,327`
- **What breaks:**
  1. In `WritingRecall.dc.html`, after tapping `"I don't remember"` (`this.gaveUp = true`), tapping `"Start over"` hides the character on the grid (`hideCharacter()`) but sets `result: this.gaveUp ? 'again' : null`. Because `slotChar` checks `r ? ITEM.char : ''` (`:230`), **`选` stays visible** right above the blank grid while the learner tries to write it from memory.
  2. In `WritingChoose.dc.html:323,327`, `COMPONENT_GROUPS[1]` includes `叫` (`Mouth 口`) and `COMPONENT_GROUPS[2]` includes `可`, `同` (`Mouth 口`), none of which appear in `CHARS_BY_LEVEL[1]` or `[2]` — tapping `Pick group` silently ignores those characters.
- **Evidence / reproduction:**
  - `design/WritingRecall.dc.html:194,230`: `this.setState({ ..., result: this.gaveUp ? 'again' : null });` and `slotChar: r ? ITEM.char : ''`.
  - `design/WritingChoose.dc.html:323,327`: `chars: ['吃', '喝', '叫', '听', '和']` (HSK 1 lacks `叫`); `chars: ['呢', '吧', '吗', '可', '同']` (HSK 2 lacks `可`, `同`).
- **Suggested fix:** Track `activeQuiz: true` (or `revealedSlot: boolean`) separately from `result` so `"Start over"` hides `slotChar` until the character is written again; and list only characters actually present in `CHARS_BY_LEVEL[level]` inside `COMPONENT_GROUPS`.

---

### m8 — `VocabularyReview` `HSK 3 · Reading 2` mode omits the summary exit link and doesn't track used bank letters
- **Severity:** Minor
- **Section:** Vocabulary
- **File & line:** `design/VocabularyReview.dc.html:165,480-495`
- **What breaks:** Switching from `Recall` mode to `HSK 3 · Reading 2` mode removes the `"End session & view summary"` link (`:165` only renders inside the Recall `<sc-if>`), and tapping a word A–F in the 6-word bank does not track which letters were already assigned to previous gaps in the 5-card set.
- **Evidence / reproduction:**
  `design/VocabularyReview.dc.html:165` sits inside `<sc-if value="{{isRecall}}">`; the `<sc-if value="{{isExam}}">` branch has no link to `VocabularySummary.dc.html`.
- **Suggested fix:** Place `"End session & view summary"` outside the mode-specific `<sc-if>` so both modes can exit to summary, and optionally badge already-used bank letters `#1..#5` like `TestMeMockWordBank.dc.html`.

---

### m9 — Dead CSS `.talk:hover .ring` and unpersonalized Home greeting in `Main.dc.html`
- **Severity:** Minor
- **Section:** Account / Home / Canvas
- **File & line:** `design/Main.dc.html:18,25` (vs `docs/account.md:50`, `docs/code-quality-report.md` L1)
- **What breaks:** `Main.dc.html:18` still contains the dead CSS selector `.talk:hover .ring{opacity:1}` (no `.ring` element exists in the DOM), and line 25 still displays `你好 · nǐ hǎo` instead of Maya's personalized greeting `你好，Maya · nǐ hǎo` specified in `docs/account.md:50`.
- **Evidence / reproduction:**
  ```html
  <!-- design/Main.dc.html:18 & 25 -->
  .talk:hover .ring{opacity:1}
  <span ...>你好 · nǐ hǎo</span>
  ```
- **Suggested fix:** Remove `.talk:hover .ring{opacity:1}` and update line 25 to `你好，Maya · nǐ hǎo` (matching `docs/account.md:50` and `Profile.dc.html`).

---

## Summary Table by Section and Severity

| Section | Critical | Major | Minor | Total |
| :--- | :---: | :---: | :---: | :---: |
| **Account / Home / Canvas** | 0 | 2 | 1 | **3** |
| **Vocabulary** | 1 | 2 | 1 | **4** |
| **Writing** | 1 | 1 | 1 | **3** |
| **Listening** | 1 | 2 | 1 | **4** |
| **Talk To Me** | 0 | 4 | 1 | **5** |
| **Test Me** | 1 | 6 | 3 | **10** |
| **Cross-section** | 0 | 1 | 1 | **2** |
| **Total** | **4** | **18** | **9** | **31** |

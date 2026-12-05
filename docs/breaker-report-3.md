# Breaker Report — Round 3

Adversarial review of the Chinese-learning app after commits `0363bd5` (critical fixes C1–C4), `27344e8` (removal of 2021 word lists), and `6a44361` ("Fix round 2") against `data/hsk/2025/` (words, `characters.json`, `grammar.json`, `levels.json`), `data/strokes/`, `docs/hsk-exam-format.md`, `docs/srs.md`, `docs/hsk-alignment.md`, and all six section specs.

**Round-2 disposition:** 30 Fixed · 1 Partly fixed (`M3`, tracked below as Round-3 `M1`) · 0 Not fixed / Regressed (31 total).
**Round-3 new/remaining findings:** **0 Critical · 8 Major · 5 Minor** (13 total).

---

## Round-2 Findings Status

| Round-2 ID | Severity | Section | Status | Verification Evidence |
|---|---|---|---|---|
| **C1** | Critical | Test Me / Profile | **Fixed** | `design/TestMe.dc.html:367-370,465-470` now uses `L 63 · R 57 · W 48 = 168/300` (`12 pts to pass`), matching `Profile.dc.html` and `TestMeMockResults.dc.html`. |
| **C2** | Critical | Listening | **Fixed** | `design/ListeningQuiz.dc.html:292` resets `examPlayNum: 0, examGapLeft: 0, examDone: false` in `goNext()` so each question gets its own 2-play allowance. |
| **C3** | Critical | Vocabulary | **Fixed** | `design/VocabularyReview.dc.html:436-438,472-474` locks retry-card button previews and scheduling to `1 day` / `Tomorrow` per `docs/srs.md`. |
| **C4** | Critical | Writing | **Fixed** | `design/WritingSentence.dc.html` derives total from `PROMPTS.length` (`2`), swaps to `Finish` on 2/2, grades only the model sentence, and counts hanzi only (`[^\u4e00-\u9fff]`). *(Note: `Finish` now hits a mismatched summary screen — see Round-3 `M2`.)* |
| **M1** | Major | Vocabulary | **Fixed** | `design/Vocabulary.dc.html:488-507` runs `normalize('NFD')` before `.replace(/u\u0308/g, 'v')` and maps `v → u` on `pKey`, so `lǚyóu` matches `lvyou`, `luyou`, `lǚ`, `lü`. |
| **M2** | Major | Vocabulary | **Fixed** | `伞` uses `{ reps: 0, intervalDays: 1, ease: 2.3, lapses: 1 }` in `VocabularyReview.dc.html:268` and `VocabularySummary.dc.html:150`; `VocabularyLearn.dc.html` now renders an inline Learn Summary for its 5 learned words. |
| **M3** | Major | Writing | **Partly fixed** | `design/WritingChoose.dc.html:244-251` runs `.replace(/ü/g, 'v')` *before* `normalize('NFD')` and applies `.replace(/v/g, 'u')` to the query — `searchKey('nǚ')` returns `'nu'` instead of `'nv'`, `'v'`/`'lv'` falsely match every `u`-pinyin char, and punctuation queries match everything. Tracked as **Round-3 `M1`**. |
| **M4** | Major | Listening | **Fixed** | `design/Listening.dc.html:191,196` fixes `hsk1-fruit` to 1-speaker spoken questions (`HSK 1 · Listening 2`) and labels `hsk2-trip` `TEACHING · ANNOUNCEMENT` with `examChip: null`. |
| **M5** | Major | Listening | **Fixed** | `design/ListeningQuiz.dc.html:161,225` (and `ListeningPlayer`/`ListeningReview`) pairs `evidenceRange` with explicit slice-matched `evidenceQuotePy`. |
| **M6** | Major | Talk To Me | **Fixed** | `design/TalkToMeSpeakingPicture.dc.html:197` rewritten to HSK 1–2 words (`请看这张照片，说一说你看到了什么。`). |
| **M7** | Major | Talk To Me | **Fixed** | `design/TalkToMeSpeakingPicture.dc.html:50-194` now renders 5 distinct inline SVGs matching all 5 items (autumn park, dumplings/rice, high-speed rail, office meeting, moving boxes). |
| **M8** | Major | Talk To Me | **Fixed** | `design/TalkToMeSpeakingQuestions.dc.html:195,210-213` stores per-question `notesByIdx` and resets prep clock to `3:00` when returning after `0:00`. |
| **M9** | Major | Talk To Me | **Fixed** | `design/TalkToMe.dc.html:232` and `docs/talk-to-me.md:182` cite `G2-013` (`次`); `docs/talk-to-me.md:218` rewrote Repeat Item 6 to `坐高铁去旅游，比以前更方便了。` matching `G3-073`. |
| **M10** | Major | Test Me | **Fixed** | All Mock screens (`PicMatch`, `ReplyMatch`, `WordBank`, `Reading`, `Order`, `WriteChar`, `WriteSentence`, `Essay`, `ListenPic`, `ListenText`) now show global `第 {num} / {examTotal} 题`. |
| **M11** | Major | Test Me | **Fixed** | `design/TestMeMockWriteChar.dc.html` replaced HanziWriter quiz with a freehand ink `<canvas>`, disables `Save strokes` until ≥1 stroke is drawn, and displays neutral `Written ✓` in the slot. *(See Round-3 `m1` for cross-mode tab bleed.)* |
| **M12** | Major | Test Me | **Fixed** | `design/TestMeMockResults.dc.html:152-153` updated the missed item to `R2 Q44 · G3-004` (`应该`, modal verb). |
| **M13** | Major | Test Me | **Fixed** | `design/TestMeWritingFeedback.dc.html` keys save/retest state per tab, dynamically counts `88` hanzi (matching `TestMeMockEssay.dc.html` and `docs/test-me.md:320`), and distinguishes `Q66 · 84/100` from `Section avg 48/100`. *(See Round-3 `M3` for rubric mismatch on `开心`.)* |
| **M14** | Major | Test Me | **Fixed** | `design/TestMeQuiz.dc.html:209,212,217` and `TestMeResults.dc.html:113` correctly describe `净` as having the ice radical `冫 (liǎngdiǎnshuǐ, two dots)`. |
| **M15** | Major | Test Me | **Fixed** | `design/TestMeMockListenPic.dc.html` and `TestMeMockListenText.dc.html` stop looping and lock options after the answer window; `TestMeMockListenText` speaks both Q20 and Q21 with separate 15 s windows. |
| **M16** | Major | Account / Profile | **Fixed** | `design/Profile.dc.html:264,348,384` shows `516 / 1,000` vocab started (`420 + 96`) matching `Vocabulary.dc.html`, and displays inline validation error + muted save CTA on blank name. |
| **M17** | Major | Canvas | **Fixed** | `design/canvas.json` now uses clean English titles with zero `&amp;` entities or Spanish strings across all 50 screens. |
| **M18** | Major | All sections | **Fixed** | All 16 previously undersized controls were raised to `≥ 44px`; automated scan found zero interactive controls with explicit dimensions `< 44px`. |
| **m1** | Minor | All sections | **Fixed** | Strict per-run scan across all 50 screens confirmed tone-marked pinyin was added to Chinese inside English UI/feedback strings (remaining bare Chinese is limited to HSK 3–4 no-pinyin mock chrome). |
| **m2** | Minor | Listening | **Fixed** | `design/Listening.dc.html` locked levels 4–7 open an unlock notice linking to `TestMe.dc.html` and `ProfilePreview.dc.html`; `docs/listening.md:162` updated Clip 1 length to `119 chars` (verified exact hanzi count = 119). |
| **m3** | Minor | Talk To Me | **Fixed** | `design/TalkToMeFeedback.dc.html:187` pre-selects `辣`, `菜单`, `碗`, matching `Vocabulary.dc.html`. |
| **m4** | Minor | Test Me | **Fixed** | `docs/test-me.md:21` marks HSK Speaking L4 pass mark `UNVERIFIED`; `design/TestMeMockIntro.dc.html:324,328` flags iBT W1/W2 input as unverified for HSK 2–3. |
| **m5** | Minor | Test Me | **Fixed** | `TestMeMockWriteChar` and `TestMeMockWriteSentence` now have interactive 44px Q-tab strips; `TestMeMockIntro.dc.html:108,319` disables Paper on HSK 7–9 (`Unavailable (iBT only)`). |
| **m6** | Minor | Test Me | **Fixed** | `design/TestMeMockReplyMatch.dc.html:128` updated to `Bú kèqi`. |
| **m7** | Minor | Writing | **Fixed** | `design/WritingRecall.dc.html:232,246` clears `slotChar` during `writing` phase after `Start over`; `WritingChoose.dc.html:271-273` includes `叫, 可, 同`. |
| **m8** | Minor | Vocabulary | **Fixed** | `design/VocabularyReview.dc.html:205-207` keeps `"End session & view summary"` visible in both modes and badges bank letters `#1`–`#5`. |
| **m9** | Minor | Home | **Fixed** | `design/Main.dc.html` removed dead `.talk:hover .ring` CSS and greets `你好，Maya · nǐ hǎo`. |

---

## Round-3 Findings

### Critical

None.

---

### Major

#### M1 — `WritingChoose` pinyin search still mishandles toned `ü` (`女`), causes `'v'`/`'lv'` to match unrelated `u` characters, and matches all characters on punctuation queries
- **Severity:** Major
- **Section:** Writing
- **Location:** `design/WritingChoose.dc.html:244-251`
- **What breaks:** Round-2 `M3` was only partly fixed. Unlike `Vocabulary.dc.html:488-505`, `WritingChoose.dc.html` runs `.replace(/ü/g, 'v')` **before** `.normalize('NFD')`, directly contradicting its own comment on line 244. Toned `ǚ` (`U+01DA` in `女 nǚ`) is not literal `ü` (`U+00FC`), so `.replace(/ü/g, 'v')` misses it and NFD turns `nǚ` into `'nu'` instead of `'nv'`. Worse, line 250 runs `.replace(/v/g, 'u')` on **`query`** (not just on `key`), so:
  1. Searching `'v'` matches every character whose pinyin contains `'u'` (`选 xuǎn`, `化 huà`, `活 huó`, `收 shōu`, `受 shòu`, `遇 yù`, `学 xué`, `说 shuō`, `读 dú`, etc.).
  2. Searching `'lv'` or `'lü'` falsely matches `'lu'` characters (`lù`, etc.).
  3. Searching whitespace/punctuation like `'-'` or `"'"` strips `query` to `''`, and `key.indexOf('') !== -1` returns `true` for **every** character in the level.
- **Evidence:**
  ```js
  // design/WritingChoose.dc.html:244-251
  // Search key: map ü to v BEFORE stripping tone marks (NFD turns ü into u + U+0308), drop spaces and apostrophes.
  function searchKey(s) {
    return (s || '').toLowerCase().replace(/[\s'’-]/g, '').replace(/ü/g, 'v').normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  }
  function pinyinMatches(pinyin, q) {
    var key = searchKey(pinyin), query = searchKey(q);
    return key.indexOf(query) !== -1 || key.replace(/v/g, 'u').indexOf(query.replace(/v/g, 'u')) !== -1;
  }
  ```
  Verified in Node: `searchKey('nǚ') === 'nu'`; `pinyinMatches('xuǎn', 'v') === true`; `pinyinMatches('ān', '-') === true`.
- **Suggested fix:** Copy the working pattern from `design/Vocabulary.dc.html:488-505`: normalize NFD first, then replace `u\u0308` with `'v'`, then strip combining marks `[\u0300-\u036f]`; guard `if (!query) return false;` in `pinyinMatches`; and only map `v → u` on `key`, never on `query`:
  ```js
  function searchKey(s) {
    return (s || '').toLowerCase().replace(/[\s'’-]/g, '').normalize('NFD').replace(/u\u0308/g, 'v').replace(/[\u0300-\u036f]/g, '');
  }
  function pinyinMatches(pinyin, q) {
    var query = searchKey(q);
    if (!query) return false;
    var key = searchKey(pinyin);
    return key.indexOf(query) !== -1 || key.replace(/v/g, 'u').indexOf(query) !== -1;
  }
  ```

---

#### M2 — Finishing `WritingSentence` (HSK 3 Writing 2) lands on a 5-character handwriting Trace/Recall summary, and `docs/writing.md` contradicts itself
- **Severity:** Major
- **Section:** Writing
- **Location:** `design/WritingSentence.dc.html:129`, `design/WritingSummary.dc.html:39-55,175-182`, `docs/writing.md:58,73-74`
- **What breaks:** After completing the 2-prompt HSK 3 Writing 2 sentence practice (`安静`, `公园`), tapping `Finish` navigates to `WritingSummary.dc.html`, which hardcodes a 5-character handwriting Trace/Recall session (`5 / 5`, `5 handwriting characters · HSK 3`, `Clean recall 2 / 5`, `Trace hints 3`, `Pace: 22 chars/min`, characters `安/选/定/答/练`) and offers a `"Try Writing 2"` CTA as if the learner hadn't just completed Writing 2. This is the exact flow mismatch fixed in Round 2 for `VocabularyLearn` (`M2`). In addition, `docs/writing.md` contradicts itself: the screen table (line 58) says `WritingSentence` ends with `Finish → WritingSummary`, while the Navigation Graph (lines 73–74) only lists `Back → Writing.dc.html`.
- **Evidence:**
  ```html
  <!-- design/WritingSentence.dc.html:128-130 -->
  <sc-if value="{{isLast}}" hint-placeholder-val="{{ false }}">
  <a href="WritingSummary.dc.html" ...>Finish</a>
  </sc-if>
  ```
  ```js
  // design/WritingSummary.dc.html:175-182
  var SESSION_ITEMS = [
    { char: '安', pinyin: 'ān', meaning: 'safe, calm', traceMistakes: 0, ... },
    { char: '选', pinyin: 'xuǎn', meaning: 'choose, pick', traceMistakes: 0, ... },
    { char: '定', pinyin: 'dìng', meaning: 'fix, decide', traceMistakes: 2, ... },
    { char: '答', pinyin: 'dá', meaning: 'answer, reply', traceMistakes: 2, ... },
    { char: '练', pinyin: 'liàn', meaning: 'practice, train', traceMistakes: 2, ... }
  ];
  var SESSION_PACE_CPM = 22;
  ```
  ```markdown
  <!-- docs/writing.md:58 vs 73-74 -->
  The session has as many prompts as the prompt list (2 in the prototype) and ends with Finish → `WritingSummary`.
  ├── "Sentence writing" card ───────► WritingSentence.dc.html
  │                                       └── Back ─────────────────► Writing.dc.html
  ```
- **Suggested fix:** Add an inline Sentence Practice Summary view inside `WritingSentence.dc.html` (mirroring the inline Learn Summary added to `VocabularyLearn.dc.html` in Round 2) showing the 2 completed prompts (`安静`, `公园`), the learner's drafted sentences, and links to `Back to Writing` (`Writing.dc.html`) and `Practise handwriting` (`WritingTrace.dc.html`). Update `docs/writing.md:58` and the Navigation Graph at lines 73–74 to match.

---

#### M3 — `TestMeWritingFeedback` HSK 3 Q66 rubric praises `开心 (kāixīn)`, a word the learner never wrote
- **Severity:** Major
- **Section:** Test Me
- **Location:** `design/TestMeWritingFeedback.dc.html:109,112,115`
- **What breaks:** In the `HSK 3 · Sentence (Q66)` sample feedback, the `Vocabulary` rubric criterion praises the learner for using `开心 (kāixīn)`, but the learner's actual submission (`yourText`) uses `高兴` (`gāoxìng`), not `开心`. The word `开心` only appears in the AI's `POLISHED VERSION` (`corrAfter`).
- **Evidence:**
  ```js
  // design/TestMeWritingFeedback.dc.html:109-115
  { name: 'Vocabulary', score: 21, max: 25, note: 'Natural HSK 1–3 words: 下午 (xiàwǔ), 学校 (xuéxiào), 同学们 (tóngxuémen), 开心 (kāixīn).' },
  ...
  yourText: '今天下午我们学校有足球比赛，同学们都很高兴。',
  corrBefore: '今天下午我们学校有足球比赛，同学们都',
  corrHighlight: '来参加了',
  corrAfter: '，大家非常开心。',
  ```
- **Suggested fix:** Replace `开心 (kāixīn)` with `高兴 (gāoxìng)` (or `足球 (zúqiú)` / `比赛 (bǐsài)`) in `criteria[2].note` so the rubric only credits words actually present in `yourText`.

---

#### M4 — `ListeningReview` hides missed-question explanation and SRS reschedule card for Q1 and Q3
- **Severity:** Major
- **Section:** Listening
- **Location:** `design/ListeningReview.dc.html:85,145,188,303,314-324`
- **What breaks:** Every missed transcript line computes `missHeader`, `missPhrase`, `missExplanation`, and `missSchedule` from `missQ` (lines 309–323), regardless of whether `evidenceRange` is set. However, the template gates the entire red feedback card on `<sc-if value="{{ln.hasHighlight}}">` (line 85), where `hasHighlight = Boolean(missQ && missQ.evidenceRange)` (line 303). Only Q2 defines `evidenceRange: [8, 23]`; Q1 (`evidenceRange: null`, line 145) and Q3 (`evidenceRange: null`, line 188) do not. Consequently, whenever a learner misses Q1 or Q3, the line is tagged `Missed · Q1` / `Missed · Q3` in red, yet its explanation, grammar note, and SRS schedule card silently disappear.
- **Evidence:**
  ```html
  <!-- design/ListeningReview.dc.html:85-91 -->
  <sc-if value="{{ln.hasHighlight}}" hint-placeholder-val="{{ false }}">
  <div style="background: #FFFFFF; border-radius: 12px; border: 1px solid #F3C4BC; padding: 10px 12px; ...">
  <span ...>{{ln.missHeader}}</span>
  <span ...><strong>{{ln.missPhrase}}</strong>{{ln.missExplanation}}</span>
  <span ...>{{ln.missSchedule}}</span>
  </div>
  </sc-if>
  ```
  ```js
  // design/ListeningReview.dc.html:145,188,303,314-315
  evidenceRange: null, // Q1 (L145) & Q3 (L188)
  var hasHighlight = Boolean(missQ && missQ.evidenceRange);
  missed: Boolean(missQ),
  hasHighlight: hasHighlight,
  ```
- **Suggested fix:** Gate the feedback card on `<sc-if value="{{ln.missed}}">` (and expose `missed: row.missed` in the mapped `lines` object at lines 332–348), keeping `hasHighlight` solely for inline `<mark>` slicing on the Chinese transcript line.

---

#### M5 — `docs/listening.md` Clip 3 cites wrong grammar ID `G3-022` for time adverb `才1` (`现在十点半才开`)
- **Severity:** Major
- **Section:** Listening
- **Location:** `docs/listening.md:219,225,232`
- **What breaks:** Clip 3 Line 2 (`这班火车应该十点十分开，现在十点半才开。` — "will now leave at 10:30" / *not until 10:30*, expressing lateness) cites `G3-022` (`才`) in both the clip header (line 219) and Q2's evidence (line 232). In `data/hsk/2025/grammar.json`, `G3-022` is **mood/tone adverbs (`语气副词`: `当然、其实、终于、才2、才3、就4`)**, whereas the **time adverb `才1`** ("late / not until") belongs to **`G3-018` (`时间副词`: `才1、马上、先、一会儿、刚、刚刚、一直`)**.
- **Evidence:**
  ```markdown
  <!-- docs/listening.md:219,225,232 -->
  - **Target HSK 3 Grammar (`grammar.json`):** `G3-012` (`班`), `G3-004` (`应该`), `G3-022` (`才`), `G3-018` (`先`, `一会儿`), ...
  | 2 | Male PA | 这班火车应该十点十分开，现在十点半才开。 | ...
  2. `问：火车现在几点开？` → A `十点十分` · B `十点二十分` · **C `十点半`** *(correct)* (Line 2, `G3-004` & `G3-022`)
  ```
  ```json
  // data/hsk/2025/grammar.json
  { "id": "G3-018", "level": 3, "category": "词类", "name": "副词", "detail": "时间副词", "content": "才1、马上、先、一会儿、刚、刚刚、一直" }
  { "id": "G3-022", "level": 3, "category": "词类", "name": "副词", "detail": "语气副词", "content": "当然、其实、终于、才2、才3、就4" }
  ```
- **Suggested fix:** Replace `G3-022` with `G3-018` (`才1`, already listed on line 219 for `先` and `一会儿`) at `docs/listening.md:219` and `docs/listening.md:232`.

---

#### M6 — `TestMeMockIntro` still adds Paper transfer minutes when `Computer (iBT)` is selected
- **Severity:** Major
- **Section:** Test Me
- **Location:** `design/TestMeMockIntro.dc.html:312,316,356`
- **What breaks:** `totalMin` always calls `sumMinutes(bp.sections, bp.transferMin)`, ignoring `isPaper`. When a candidate switches Delivery Mode to **Computer (iBT)** (which explicitly says `"no transfer"` and skips the 3- or 5-minute answer-sheet transfer pause per `docs/test-me.md:271` and `docs/hsk-exam-format.md:227,352`), the header still displays Paper's total duration (`70 items · 78m` instead of `73m` for HSK 3; `35m` vs `32m` for HSK 1; `55m` vs `52m` for HSK 2; `80m` vs `75m` for HSK 4; `105m` vs `100m` for HSK 5; `120m` vs `115m` for HSK 6).
- **Evidence:**
  ```js
  // design/TestMeMockIntro.dc.html:312,316,320-325,356
  var isPaper = st.delivery === 'paper' && !bp.ibtOnly;
  ...
  var totalMin = sumMinutes(bp.sections, bp.transferMin);
  ...
  var paperSub = bp.ibtOnly ? 'Unavailable (iBT only)' : (... + ' · +' + bp.transferMin + 'm transfer');
  var compSub = bp.ibtOnly ? 'iBT only · no transfer' : ... 'no transfer';
  ...
  totalInfo: totalItems + ' items · ' + (bp.ibtOnly ? '~' : '') + totalMin + 'm',
  ```
- **Suggested fix:** Compute `var totalMin = sumMinutes(bp.sections, isPaper ? bp.transferMin : 0);` so toggling between Paper and Computer (iBT) updates `totalInfo` accurately (`78m` Paper vs `73m` iBT on HSK 3), and mention `+{transferMin}m transfer` in `timersLine` when `isPaper && bp.transferMin > 0`.

---

#### M7 — Pass-badge colour uses rounded percentage (`≥ 60%`) while pass verdict uses exact score (`≥ 180` / `≥ 120`), painting a failing `179/300` or `119/200` green
- **Severity:** Major
- **Section:** Cross-section (Account & Test Me)
- **Location:** `design/Profile.dc.html:342-346,375-377`, `design/TestMe.dc.html:466-470`, `design/TestMeMockResults.dc.html:215-216,220-222`
- **What breaks:** All three screens check whether the learner passed using the exact score (`total >= passScore`), but pick the badge/card colour by passing `Math.round((total / max) * 100)` into `scoreTone(pct)` (`pct >= 60` → green `#E3F4EB` / `#1F7A55`). For a failing score of **`179 / 300`** (`59.67%`) or **`119 / 200`** (`59.5%`), `Math.round` yields **`60`**, so `scoreTone(60)` renders a **green passing badge** whose text says `"1 pts to pass"` (which also fails singular pluralization: `1 pts` instead of `1 pt`).
- **Evidence:**
  ```js
  // design/Profile.dc.html:342-346,375-377
  var mockPctNum = exam.max ? Math.round((mockTotal / exam.max) * 100) : 0;
  var mockTone = this.scoreTone(mockPctNum);
  var ptsLeft = exam.pass ? Math.max(0, exam.pass - mockTotal) : 0;
  var passed = exam.pass ? mockTotal >= exam.pass : false;
  mockBadgeText: !exam.pass ? 'No pass line' : (passed ? 'Passed' : (ptsLeft + ' pts to pass')),
  ```
  ```js
  // design/TestMeMockResults.dc.html:215-216,220
  var passed = totalScore >= bp.passScore;
  var verdictTone = scoreTone(Math.round((totalScore / bp.maxScore) * 100));
  verdict: passed ? unlockLabel : ((bp.passScore - totalScore) + ' pts to pass'),
  ```
  (Same pattern at `design/TestMe.dc.html:466-470`.)
- **Suggested fix:** Derive pass/fail badge tone directly from `passed` (`scoreTone(passed ? 100 : 0)` or a dedicated pass/fail tone) whenever `passScore` exists, rather than from the rounded percentage; pluralize `pt` vs `pts` (`ptsLeft === 1 ? '1 pt to pass' : ptsLeft + ' pts to pass'`).

---

#### M8 — Divergent SRS `lapses` rule in Writing vs Vocabulary & Listening breaks shared `docs/srs.md` contract
- **Severity:** Major
- **Section:** Cross-section (Writing / SRS)
- **Location:** `design/WritingRecall.dc.html:114-115`, `design/WritingReview.dc.html:135-136`, `design/WritingSummary.dc.html:155-156` vs `design/VocabularyLearn.dc.html:279`, `design/VocabularyReview.dc.html:370`, `design/VocabularySummary.dc.html:168`, `design/ListeningReview.dc.html:220`
- **What breaks:** `docs/srs.md:12,20` defines `lapses` as *"Times rated Again after being learned"*. Vocabulary and Listening check `reps > 0` (`state.reps >= 1`), whereas all three Writing screens check `var wasLearned = state.reps > 0 || state.intervalDays > 0`. That disagrees in two real scenarios:
  1. A brand-new item (`reps: 0, intervalDays: 0`) rated `Again` on Day 1 becomes `{ reps: 0, intervalDays: 1, ease: 2.3, lapses: 0 }` (still never learned). If rated `Again` on Day 2, Vocabulary & Listening keep `lapses: 0`, whereas Writing sees `intervalDays === 1 > 0` and falsely increments `lapses` to `1`.
  2. An unrated `Add to review` word from `VocabularyLearn` enters SRS as `{ reps: 0, intervalDays: 1, ease: 2.5, lapses: 0 }` (`docs/vocabulary.md:114`). Under Writing's rule, failing that brand-new word on its very first review would count as a lapse.
- **Evidence:**
  ```js
  // design/WritingRecall.dc.html:114-115 (identical in WritingReview:135-136 & WritingSummary:155-156)
  var wasLearned = state.reps > 0 || state.intervalDays > 0;
  return { reps: 0, intervalDays: 1, ease: clampEase(state.ease - 0.2), lapses: lapses + (wasLearned ? 1 : 0) };
  ```
  ```js
  // design/VocabularyReview.dc.html:370 (identical in VocabularyLearn:279, VocabularySummary:168, ListeningReview:220)
  return { reps: 0, intervalDays: 1, ease: clampEase(e - 0.20), lapses: l + (r > 0 ? 1 : 0) };
  ```
- **Suggested fix:** Align `WritingRecall`, `WritingReview`, and `WritingSummary` to `state.reps > 0` (matching Vocabulary, Listening, and `docs/srs.md`), and note explicitly in `docs/srs.md:20` that *"if it had been learned"* means `reps >= 1`.

---

### Minor

#### m1 — `TestMeMockWriteChar` leaks completion (`✓`) across Paper and Computer (IME) tabs
- **Severity:** Minor
- **Section:** Test Me
- **Location:** `design/TestMeMockWriteChar.dc.html:289`
- **What breaks:** The Q61–Q65 navigation strip marks an item complete via `var done = !!st.savedPaper[i] || !!st.imePicks[i];`. If a candidate selects an IME candidate on the Computer tab, switches to Paper, draws strokes, and then taps `Clear canvas`, `savedPaper[i]` is cleared yet the question tab still stays green with `✓` because the hidden `imePicks[i]` remains set (and vice versa).
- **Evidence:**
  ```js
  // design/TestMeMockWriteChar.dc.html:287-293
  var navItems = ITEMS.map(function (it, i) {
    var on = i === st.idx;
    var done = !!st.savedPaper[i] || !!st.imePicks[i];
    return { num: it.num, ans: done ? '✓' : '—', ... };
  });
  ```
- **Suggested fix:** Compute `done` for the active delivery mode (`isPaper ? !!st.savedPaper[i] : !!st.imePicks[i]`), or clear the other mode's state on `Clear canvas` / mode switch.

---

#### m2 — `Vocabulary` Saved tab attributes `干净 (gānjìng)` to Test Me, but Test Me routes `净`/`干净` to Writing (not Vocabulary)
- **Severity:** Minor
- **Section:** Cross-section (Vocabulary & Test Me)
- **Location:** `design/Vocabulary.dc.html:433`, `docs/vocabulary.md:144` vs `design/TestMeResults.dc.html:112-113`, `docs/test-me.md:247-248`
- **What breaks:** `Vocabulary.dc.html` displays `干净 (gānjìng)` in Maya's Saved tab with `sourceLabel: 'From Test Me'`. However, across all Test Me screens (`TestMeQuiz`, `TestMeResults`, `TestMeMockResults`, `TestMeWritingFeedback`), `干净` only appears inside Q2's `形近字` confusable-character item (`净`), which strictly routes to **Writing** (`Add to Writing`, per `docs/test-me.md:248`). Test Me's actual `Save to Vocabulary` sample words are `决定 (juédìng)` (Quick Quiz) and `提高 (tígāo)` (HSK 3 Mock).
- **Evidence:**
  ```js
  // design/Vocabulary.dc.html:433
  { word: '干净', pinyin: 'gānjìng', level: 3, meanings: ['clean, neat'], measureWords: [], source: 'test', sourceLabel: 'From Test Me' }
  ```
  ```js
  // design/TestMeResults.dc.html:112-115
  { id: 'jing', word: '净', pinyin: 'jìng', tag: '形近字 (xíngjìnzì) · W1', dest: 'writing',
    note: 'Picked 静 (jìng, quiet) — 干净 (gānjìng, clean) uses 净 ...' },
  { id: 'jueding', word: '决定', pinyin: 'juédìng', tag: 'HSK 3 · Reading 2', dest: 'vocab',
    note: 'to decide — picked 解决 (jiějué, to solve)' }
  ```
- **Suggested fix:** Replace `干净` in `Vocabulary.dc.html:433` (and `docs/vocabulary.md:144`) with `提高 (tígāo)` (from Maya's last HSK 3 Mock `TestMeMockResults.dc.html:148`, `dest: 'vocab'`) or `决定 (juédìng)` (`TestMeResults.dc.html:114`, `dest: 'vocab'`) so Maya's cross-section saved-word story matches `docs/test-me.md` §5.4.

---

#### m3 — `TestMeMockPicMatch` and `TestMeMockReplyMatch` provide no way to clear an assigned answer back to unanswered
- **Severity:** Minor
- **Section:** Test Me
- **Location:** `design/TestMeMockPicMatch.dc.html:201-206`, `design/TestMeMockReplyMatch.dc.html:182-187`
- **What breaks:** Unlike `TestMeMockWordBank.dc.html:86,143` (which includes a `Clear` button), neither `TestMeMockPicMatch` nor `TestMeMockReplyMatch` has a `Clear` control, and tapping the currently selected letter A–F simply re-assigns `next[idx] = letter` instead of toggling it off. Once a candidate assigns a picture or reply to a question, they cannot undo it to unanswered (they can only reassign it to a different question).
- **Evidence:**
  ```js
  // design/TestMeMockPicMatch.dc.html:201-206 (same pattern in TestMeMockReplyMatch:182-187)
  this.pick = (letter) => {
    if (this.remainingSec(Date.now()) === 0) return;
    var next = Object.assign({}, this.state.answers);
    Object.keys(next).forEach((k) => { if (next[k] === letter) next[k] = null; });
    next[this.state.idx] = letter;
    this.setState({ answers: next });
  };
  ```
- **Suggested fix:** Toggle off when tapping the already-assigned letter (`var wasCur = next[this.state.idx] === letter; ... next[this.state.idx] = wasCur ? null : letter;`) or add a `Clear` button matching `TestMeMockWordBank.dc.html:86`.

---

#### m4 — `TestMeMockResults` labels HSK 3 Listening Parts 2–3 as `"L2–L3 Dialogues"`, misdescribing Part 3
- **Severity:** Minor
- **Section:** Test Me
- **Location:** `design/TestMeMockResults.dc.html:143`
- **What breaks:** The per-part accuracy table combines HSK 3 Listening Parts 2 and 3 under the label `L2–L3 Dialogues` (`11 / 20`). Per `docs/hsk-exam-format.md:87-88`, HSK 3 `L2` (10 items) consists of dialogues, while `L3` (10 items) consists of **short monologues/passages**, not dialogues.
- **Evidence:**
  ```js
  // design/TestMeMockResults.dc.html:141-145
  var PART_ACCURACY = [
    { label: 'L1 Picture match', correct: 8, total: 10 },
    { label: 'L2–L3 Dialogues', correct: 11, total: 20 },
    { label: 'R2 Word-bank gaps', correct: 5, total: 10 },
    { label: 'W1–W2 Char & Photo', estScore: 48 }
  ];
  ```
- **Suggested fix:** Rename the row to `'L2–L3 Dialogues & talks'` (or `'L2–L3 Dialogues & passages'`), or split `L2` and `L3` into separate rows.

---

#### m5 — `TestMeWritingFeedback` saved-word `aria-label` reads `"Remove … to Vocabulary"`
- **Severity:** Minor
- **Section:** Test Me
- **Location:** `design/TestMeWritingFeedback.dc.html:208`
- **What breaks:** When a suggested word is toggled to saved, `vocabAria` evaluates to `"Remove 比赛 (bǐsài) to Vocabulary"` (`to` instead of `from`). Compare `TestMeResults.dc.html:156` which correctly flips the preposition (`on ? ' from ' : ' to '`).
- **Evidence:**
  ```js
  // design/TestMeWritingFeedback.dc.html:208
  vocabAria: (savedVocab ? 'Remove ' : 'Save ') + t.vocabWord + ' to ' + ROUTE_LABELS.vocab.name,
  ```
- **Suggested fix:** Change `' to '` to `(savedVocab ? ' from ' : ' to ')`.

---

## Round-3 Summary by Section and Severity

| Section | Critical | Major | Minor | Total |
|---|---:|---:|---:|---:|
| **Account & Home** | 0 | 0 | 0 | **0** |
| **Vocabulary** | 0 | 0 | 0 | **0** |
| **Writing** | 0 | 2 (`M1`, `M2`) | 0 | **2** |
| **Listening** | 0 | 2 (`M4`, `M5`) | 0 | **2** |
| **Talk To Me** | 0 | 0 | 0 | **0** |
| **Test Me** | 0 | 2 (`M3`, `M6`) | 4 (`m1`, `m3`, `m4`, `m5`) | **6** |
| **Cross-section** | 0 | 2 (`M7`, `M8`) | 1 (`m2`) | **3** |
| **Total** | **0** | **8** | **5** | **13** |

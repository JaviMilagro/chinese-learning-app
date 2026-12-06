# Breaker Report — Round 5

Adversarial review of the Chinese-learning app after commits `0de4042` (Round-4 fixes `M1`–`M4` and `m1`–`m6`), `d1b0ca2` (`TestMeMockIntro` HSK 5–6 locked-level hint), and `ddbdc8d` (Code-quality round-5 fixes: one byte-identical pass-rule block and `EXAM_PASS` table across the 8 verdict/pass-rule screens, top-level `LAST_MOCK` in `Profile`, `TestMeMockResults` graded by `EXAM_PASS[LAST_MOCK.level]`, per-task `level` in `TestMeWritingFeedback`, derived `TRANSFER_MIN` in `TestMeMockTransition`, `isRecogOnly` in `WritingChoose`, `lockedLevel: null` in `Listening` and `Vocabulary`) against `data/hsk/2025/` (words, `characters.json`, `grammar.json`, `levels.json`), `data/strokes/`, `docs/hsk-exam-format.md`, `docs/srs.md`, `docs/hsk-alignment.md`, `docs/code-standards.md`, and all six section specs.

**Round-4 disposition:** 10 Fixed · 0 Partly fixed · 0 Not fixed / Regressed (10 total).
**Round-5 new/remaining findings:** **0 Critical · 3 Major · 6 Minor** (9 total).

**Checks that passed cleanly:**
- All 50 `.dc.html` screens parse and render without exceptions, missing template bindings (top-level or `<sc-for>`), broken `.dc.html` `href` links, or literal `null`/`undefined`/`NaN` leaks in default or tested multi-level states.
- All 14 copied pass-rule units (`EXAM_PASS`, `LAST_MOCK`, `TONE_PASS`, `TONE_BELOW`, `TONE_NEUTRAL`, `passPctOf`, `scoreTone`, `passMark`, `passRuleWords`, `hasPassed`, `gapText`, `resultTone`, `scoreOutOf`, `unlockRule`) and `EXAM_BLUEPRINTS` are byte-identical across every copy, with zero undeclared references and zero unused declarations.
- `Listening.dc.html` and `Vocabulary.dc.html` `lockedLevel: null` notices open, switch between locked levels, dismiss, and clear on unlocked level selection cleanly; `WritingChoose.dc.html` `isRecogOnly` filters, badges, and prunes hidden recognition-only selections cleanly.
- All 593 `grammar.json` references, `WritingChoose` / `ProfilePreview` character/word/stroke entries, all 10 `TestMeMock*` `EXAM_SECTIONS` slices, and all 7 SRS schedulers match their sources of truth; zero `1.0×` strings remain in screens or section specs.

---

## Round-4 Findings Status

| Round-4 ID | Severity | Section | Status | Verification Evidence |
|---|---|---|---|---|
| **M1** | Major | Account & Home | **Fixed** | `design/ProfileLevels.dc.html:139,143,148` uses `this.lockedFocus = (highest) => highest < this.maxLevel ? highest + 1 : null` in both initial state and `cancelFocus`. Verified in Node: `{ currentLevel: 3, highestUnlocked: 7, focusLevel: 2 }` → `cancelFocus()` → `{ focusLevel: null, showSwitchCard: false, showLockedCard: false }`. |
| **M2** | Major | Test Me | **Fixed** | `design/TestMe.dc.html:578-588` uses `passRuleWords(bp).label`, `passRuleWords(bp).tone.text`, `scoreOutOf(lastBp, lastTotal)`, `gapText(lastBp, lastTotal)`, and `unlockRule`; `unlockHint` is removed. *(See Round-5 `M2` for `lockedBtnText` on levels above `HIGHEST_UNLOCKED + 1` and `m5` for repeated `"benchmark"`.)* |
| **M3** | Major | Account & Home | **Fixed** | `design/Profile.dc.html:370-385,412-424` uses `passRuleWords`, `gapText`, `resultTone`, `scoreOutOf`, guards `mockAriaLabel` on `exam.maxScore`, and uses mean section score at HSK 7–9. `design/ProfilePreview.dc.html:38,92,210-211` uses `passRuleWords(curExam).short` and `unlockSentence`. *(See Round-5 `M3` for `Profile` using `hskLevel` for `next`, and `m2` for `ProfilePreview`.)* |
| **M4** | Major | Test Me | **Fixed** | `design/TestMeMockResults.dc.html:268-280` uses `hasPassed`, `resultTone`, `gapText`, and `passRuleWords(bp)` (`rulePill`, `rulePillBg`, `rulePillCol`), stopping `null >= 0` coercion and HSK 5–6 pass/fail labels. `design/TestMeResults.dc.html:219-221` guards `PASS_PCT === null`. *(See Round-5 `M1` for HSK 1 crash and HSK 7–9 `"325 Band est."`, and `m3` for `TestMeResults`.)* |
| **m1** | Minor | Cross-section | **Fixed** | `design/TestMeMockResults.dc.html:224` now initializes `sent: { tigao: true, zhong: false, r2q44: true }`, matching `Vocabulary.dc.html:433` and `docs/vocabulary.md:144`. |
| **m2** | Minor | Test Me | **Fixed** | `design/TestMeMockIntro.dc.html:278-285,367-368` passes `isPaper ? bp.transferMin : 0` to `formatTimersLine` (appending `· +3m transfer` / `· +5m transfer` in Paper mode and omitting it in Computer mode) and derives `freeSections` from `bp.sections` (`Reading` on HSK 1, `Reading & Writing` on HSK 2–6). |
| **m3** | Minor | Talk To Me | **Fixed** | `design/TalkToMeSpeaking.dc.html:294`, `design/TalkToMeSpeakingPicture.dc.html:413`, and `design/TalkToMeSpeakingQuestions.dc.html:316` apply `timerColor` only when `isRecording` is true and fall back to `TIMER_IDLE` (`#2A2640`) once stopped/done. Verified in Node at `0:00` across all phases. |
| **m4** | Minor | Writing | **Fixed** | `design/WritingChoose.dc.html:364,384-395` defines `isRecogOnly(c)` and prunes recognition-only keys from `state.picked` when `toggleRecog` turns `includeRecog` off. Verified in Node: picking `选` + `遇` then toggling off leaves `picked: { '答': true, '练': true }` with zero hidden selections. |
| **m5** | Minor | Test Me | **Fixed** | All five Reading mock screens (`TestMeMockPicMatch`, `TestMeMockReplyMatch`, `TestMeMockWordBank`, `TestMeMockReading`, `TestMeMockOrder`) now bind `disabled="{{expired}}"` and `answerCursor` (`'default'` when expired) on every answer, clear, reorder, and reset button. |
| **m6** | Minor | Cross-section | **Fixed** | `docs/listening.md`, `docs/vocabulary.md`, and `docs/writing.md` replaced every `1.0×` with `1×`; full scan of `design/` and section specs finds zero remaining `1.0×` / `1.0x` strings. |

---

## Round-5 Findings

### Critical

None.

---

### Major

#### M1 — `TestMeMockResults` crashes on HSK 1 mocks (`Unknown mock section: W`), prints a fake summed total (`"325 Band est."`) on HSK 7–9, and keeps a hardcoded `HSK 3` header
- **Severity:** Major
- **Section:** Test Me
- **Location:** `design/TestMeMockResults.dc.html:30, 41-42, 48, 85-94, 239, 276-277, 281`
- **What breaks:** Commit `ddbdc8d` changed `TestMeMockResults` to grade `LAST_MOCK` dynamically against `EXAM_PASS[LAST_MOCK.level]` (`:228`) so the screen works for any level, yet four places still hardcode a 3-section HSK 3 mock:
  1. **Runtime crash on HSK 1:** HSK 1 (`EXAM_PASS[1]`) has only Listening (`L`) and Reading (`R`) — no Writing (`W`) section. Both `PART_ACCURACY` (`:157, 239`, `{ sectionId: 'W' }`) and `writingScore: mockSectionById('W').score` (`:281`) unconditionally call `mockSectionById('W')`, which throws **`Error: Unknown mock section: W`** and crashes `renderVals()` on any HSK 1 attempt. The `AI Writing Feedback` link card (`:85-94`) is also shown unconditionally.
  2. **Fake summed total on HSK 7–9:** Lines `41-42` always render `<span ...>{{totalScore}}</span>` directly beside `<span ...>{{outOfText}}</span>`. For HSK 7–9 (`maxScore: null`), `outOfText` is `'Band est.'` while `totalScore` is the raw sum of the 5 section scores (`325`), rendering **`"325 Band est."`** — contradicting `docs/test-me.md:298` (no total score; 5 section bars + mean-derived band) and diverging from `Profile` and `TestMe` (which show `Band est.` with no summed number).
  3. **Hardcoded 3-column grid & `HSK 3` eyebrow:** Line `48` hardcodes `grid-template-columns: repeat(3, minmax(0, 1fr))` (unlike `Profile.dc.html:91`'s `repeat({{sectionCols}}, minmax(0, 1fr))`), and line `30` hardcodes `HSK 3 · FULL MOCK · 71M 15S` even though `curLv` is derived from `LAST_MOCK.level` (`:230`), so any non-HSK-3 mock shows `HSK 3` in the header above an `HSK 5` / `HSK 7–9` score card.
- **Evidence:**
  ```html
  <!-- design/TestMeMockResults.dc.html:30, 41-42, 48 -->
  <span ...>HSK 3 · FULL MOCK · 71M 15S</span>
  ...
  <span ...>{{totalScore}}</span>
  <span ...>{{outOfText}}</span>
  ...
  <div style="display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 7px">
  ```
  ```js
  // design/TestMeMockResults.dc.html:239, 276-281
  var estScore = pt.sectionId ? mockSectionById(pt.sectionId).score : null;
  ...
  totalScore: totalScore,
  outOfText: bp.maxScore ? ('/ ' + bp.maxScore + ' (Est.)') : 'Band est.',
  ...
  writingScore: mockSectionById('W').score,
  ```
  Verified in Node: `LAST_MOCK.level = 1` (`L` + `R`) throws `Error: Unknown mock section: W`; `LAST_MOCK.level = 7` (5 sections summing to `325`) renders `totalScore: 325, outOfText: "Band est."` under `HSK 3 · FULL MOCK · 71M 15S`.
- **Suggested fix:** Look up the optional Writing section safely (`var writingSec = LAST_MOCK.sections.find(s => s.id === 'W') || null;`), filter out Writing rows from `PART_ACCURACY` and hide the `AI Writing Feedback` card with `<sc-if value="{{hasWriting}}">` when `!writingSec`. When `!bp.maxScore`, show `Band est.` (or mean band) as the primary headline without printing the summed `totalScore`; bind `grid-template-columns: repeat({{sectionCols}}, minmax(0, 1fr))`; and template the header eyebrow from `curLv.label.toUpperCase()`.

---

#### M2 — `TestMe` and `TestMeMockIntro` display the HSK 4 unlock button while previewing HSK 5, HSK 6, or HSK 7–9 (and overflow the fixed-height CTA)
- **Severity:** Major
- **Section:** Test Me
- **Location:** `design/TestMe.dc.html:108, 192, 495, 502, 551`, `design/TestMeMockIntro.dc.html:129, 322, 342, 362`
- **What breaks:** Live interactive bug in both Test Me level pickers. Commit `ddbdc8d` updated the dropdown rows so only `HIGHEST_UNLOCKED + 1` (HSK 4) shows the full `unlockRule` sentence while levels further up show `"Unlocks after HSK 4"` / `"Unlocks after HSK 5"` / `"Unlocks after HSK 6"`. However, the locked CTA button (`lockedBtnText`) at `TestMe.dc.html:551` and `TestMeMockIntro.dc.html:362` still renders `'Locked · ' + hintText` for **every** locked level:
  1. Selecting **HSK 5**, **HSK 6**, or **HSK 7–9** displays **`HSK 5 · Full Mock`** / **`HSK 7–9 Full Mock`** at the top of the card while the button directly below reads **`"Locked · Score 180 / 300 on the HSK 3 mock to unlock HSK 4"`** — giving the wrong level's unlock condition and contradicting the dropdown's `"Unlocks after HSK 4/5/6"`.
  2. Both screens render `lockedBtnText` inside a fixed-height button with zero horizontal padding (`height: 52px` at `TestMe:108, 192`; `height: 54px` at `TestMeMockIntro:129`). Even on `HIGHEST_UNLOCKED + 1`, the 58-character HSK 3→4 label wraps flush against the edges, and at `HIGHEST_UNLOCKED = 5` the 74-character string **`"Locked · Score 180 / 300 on the HSK 5 mock (app benchmark) to unlock HSK 6"`** wraps to 3 lines and clips inside `52px`.
- **Evidence:**
  ```js
  // design/TestMe.dc.html:495, 502, 551 (same pattern in TestMeMockIntro.dc.html:322, 342, 362)
  var hintText = nextLv ? unlockRule(highestBp, highestLv.label, nextLv.label) : '';
  ...
  sub: locked ? (lv.level === HIGHEST_UNLOCKED + 1 ? hintText : ('Unlocks after ' + levelById(lv.level - 1).label)) : (fmtCount(lv.words) + ' cumulative words'),
  ...
  lockedBtnText: 'Locked · ' + hintText,
  ```
  Verified in Node: selecting `level: 5`, `6`, or `7` with `HIGHEST_UNLOCKED = 3` renders `opt.sub: "Unlocks after HSK 4/5/6"` in the dropdown but `lockedBtnText: "Locked · Score 180 / 300 on the HSK 3 mock to unlock HSK 4"` on the button; at `HIGHEST_UNLOCKED = 5, level = 6`, `lockedBtnText` is 74 characters inside a `height: 52px` button with no padding.
- **Suggested fix:** Match the dropdown rule on the locked button:
  `lockedBtnText: 'Locked · ' + (lvObj.level === HIGHEST_UNLOCKED + 1 ? hintText : ('Unlocks after ' + levelById(lvObj.level - 1).label))`,
  use `min-height: 52px; padding: 8px 14px; line-height: 1.3` instead of fixed `height: 52px`/`54px` so long `unlockRule` strings never clip, and update `docs/test-me.md:381` to note the two locked-button states.

---

#### M3 — `Profile` derives its "Next level" unlock card and "Preview" link from `hskLevel` instead of `highestUnlocked`, showing already-unlocked levels as locked when a learner moves down
- **Severity:** Major
- **Section:** Account & Home
- **Location:** `design/Profile.dc.html:121-136, 367-369, 390-395, 430-432`
- **What breaks:** Commit `ddbdc8d` separated `LAST_MOCK.level` from `pf.hskLevel` so `Profile` handles cases where a learner's practice level differs from their mock/unlocked level (matching `ProfileLevels`, which lets learners move down freely while keeping `highestUnlocked`). However, line `369` still computes `var next = this.findLevel(cur.level + 1);` from `pf.hskLevel` instead of `highest.level + 1`, and line `394` computes `unlockRule(EXAM_PASS[cur.level], cur.label, next.label)`:
  1. When Maya has `highestUnlocked: 3` and moves down to practise HSK 2 (`hskLevel: 2`), `Profile` tells her **`"Next level: HSK 3 (1,000 words)"`**, **`"Score 180 / 300 on the HSK 2 mock to unlock HSK 3."`**, and displays **`"Preview HSK 3 · Read-only · Browse what's coming next without unlocking"`** — directly contradicting `"Switch freely up to HSK 3"` right below it (`:432`), because HSK 3 is already unlocked.
  2. When a learner has unlocked HSK 7–9 (`highestUnlocked: 7`) and practises HSK 3 (`hskLevel: 3`), `Profile` still renders `"Next level: HSK 4"` and `"Preview HSK 4 · Read-only"` instead of `"Top level unlocked · HSK 7–9 (11,000 words)"` with the Preview row hidden (breaking `docs/account.md:168`).
- **Evidence:**
  ```js
  // design/Profile.dc.html:367-369, 390-395, 430-432
  var cur = this.levelById(pf.hskLevel);
  var highest = this.levelById(pf.highestUnlocked);
  var next = this.findLevel(cur.level + 1);
  ...
  var nextTitle = next
    ? ('Next level: ' + next.label + ' (' + next.words.toLocaleString('en-US') + ' words)')
    : ('Top level unlocked · ' + cur.label + ' (' + cur.words.toLocaleString('en-US') + ' words)');
  var nextRule = next
    ? (unlockRule(EXAM_PASS[cur.level], cur.label, next.label) + '.')
    : ('Take a ' + cur.label + ' mock any time to check your estimated band.');
  ```
  Verified in Node: `{ hsk: 2, hu: 3 }` outputs `nextTitle: "Next level: HSK 3 (1,000 words)"`, `nextRule: "Score 180 / 300 on the HSK 2 mock to unlock HSK 3."`, `nextLabel: "HSK 3"`; `{ hsk: 3, hu: 7 }` outputs `nextTitle: "Next level: HSK 4 (2,000 words)"`, `hasNextLevel: true`.
- **Suggested fix:** Compute `var next = this.findLevel(highest.level + 1);`, build `nextTitle` / `nextRule` from `highest` (`unlockRule(EXAM_PASS[highest.level], highest.label, next.label)` and `'Top level unlocked · ' + highest.label + ...` when `!next`), and align the mock CTA label (`Take {{highestLabel}} mock` or clarify practice vs unlock mock) with `ProfileLevels`.

---

### Minor

#### m1 — `docs/account.md` and `docs/code-standards.md` still quote removed identifiers and pre-`ddbdc8d` screen wording
- **Severity:** Minor
- **Section:** Cross-section
- **Location:** `docs/account.md:24, 26, 86, 116`, `docs/code-standards.md:13`
- **What breaks:** After commit `ddbdc8d` unified pass-rule copy and removed `this.examPass` and `unlockHint`, two specs still describe old wording and removed functions:
  - `docs/account.md:24` quotes `Profile.dc.html` as *"168 / 300 · Estimated · Pass line 180 / 300"*, whereas `Profile.dc.html:73-88, 412-424` now shows `Last HSK 3 mock · Estimated`, `168 / 300`, `12 pts to pass`, and `Pass ≥ 180 · not CTI`.
  - `docs/account.md:26` quotes `ProfilePreview.dc.html`'s footer as *"Pass 180 / 300"*, whereas `ProfilePreview.dc.html:92, 210` now renders `passRuleWords(curExam).short` (`Pass ≥ 180`, `Benchmark ≥ 180`, or `Band only`).
  - `docs/account.md:86` says `Profile` reads the mock row *"at `level = profiles.hsk_level`"* and colours the mock badge with *"the shared `theme.scoreTone(pct)` rule … at or above the 60% pass line"*, whereas `Profile.dc.html:245, 370-385` grades `LAST_MOCK` by its own `LAST_MOCK.level` and uses `resultTone(exam, mockTotal)` on the exact score.
  - `docs/account.md:116` still references the removed `examPass` config (`driven by highest_unlocked_level and examPass config`), and `docs/code-standards.md:13` still lists the removed `unlockHint(profile)` under `levels` (now `format.unlockRule` at line `20`).
- **Evidence:**
  ```markdown
  <!-- docs/account.md:24, 26, 86, 116 -->
  (*"168 / 300 · Estimated · Pass line 180 / 300"* ...
  Footer shows the real exam pass bar (*"Pass 180 / 300"*).
  ... `mode = 'mock'` row at `level = profiles.hsk_level` ... Section scores and the mock badge use the shared `theme.scoreTone(pct)` rule ...
  2. **Clear, encouraging copy (driven by `highest_unlocked_level` and `examPass` config):**
  ```
  ```markdown
  <!-- docs/code-standards.md:13 -->
  ... `canSwitchTo(target, { hskLevel, highestUnlocked })`, `unlockHint(profile)`.
  ```
- **Suggested fix:** Update `docs/account.md:24, 26, 86, 116` to quote the current screen strings (`Pass ≥ 180 · not CTI`, `Pass ≥ 180`, `EXAM_PASS` / `levels.exam`, `resultTone`, and `LAST_MOCK.level`), and remove `unlockHint(profile)` from `docs/code-standards.md:13`.

---

#### m2 — `ProfilePreview` hardcodes purple on its pass-rule label (ignoring `passRuleWords().tone`) and produces a self-unlock loop at HSK 7–9
- **Severity:** Minor
- **Section:** Account & Home
- **Location:** `design/ProfilePreview.dc.html:38, 91-95, 113-121, 188, 210-211`
- **What breaks:**
  1. `ProfilePreview` copies `TONE_PASS` and `TONE_NEUTRAL` into `passRuleWords(bp)` (`:113-121`), yet line `92` hardcodes `color: #5B4FD9` instead of `passRuleWords(curExam).tone.text`. The same rule label is green (`#1F7A55`) on `TestMe` and `TestMeMockResults` for HSK 1–6 and neutral grey (`#57526B`) for HSK 7–9 (`docs/test-me.md:297`), but stays purple on `ProfilePreview` across all levels (including `Band only` at HSK 7–9).
  2. Line `188` falls back to `var preview = this.findLevel(cur.level + 1) || cur;` at HSK 7–9 (`currentLevel = 7`), which feeds `cur.label` and `preview.label` (both `'HSK 7–9'`) into `unlockRule`, rendering **`"Practice is locked. Take the HSK 7–9 mock to unlock HSK 7–9"`** (`:38, 211`) and **`"Ready to unlock HSK 7–9?"`** / **`"Take HSK 7–9 mock to unlock"`** (`:91, 95`).
- **Evidence:**
  ```html
  <!-- design/ProfilePreview.dc.html:91-95 -->
  <span ...>Ready to unlock {{previewLabel}}?</span>
  <span style="font-size: 12px; font-weight: 600; color: #5B4FD9">{{passLabel}}</span>
  ```
  Verified in Node at `currentLevel = 7`: `passLabel: "Band only"` (hardcoded `#5B4FD9`), `unlockSentence: "Take the HSK 7–9 mock to unlock HSK 7–9"`.
- **Suggested fix:** Bind `color: {{passColor}}` from `passRuleWords(curExam).tone.text` (matching `TestMe` and `TestMeMockResults`), and guard the top-level fallback (`!next`) so `ProfilePreview` does not generate `"unlock HSK 7–9"` copy when already at HSK 7–9.

---

#### m3 — `TestMeResults` bypasses `passRuleWords` at HSK 7–9 (`"No pass line (band estimate)"`) and writes `"Above"` when the score equals the pass mark (`60%`)
- **Severity:** Minor
- **Section:** Test Me
- **Location:** `design/TestMeResults.dc.html:219-221`
- **What breaks:**
  1. When `QUIZ_LEVEL = 7` (`PASS_PCT === null`), line `220` returns a hardcoded **`"No pass line (band estimate)"`** instead of `passRuleWords(QUIZ_PASS).met` (`"Band estimate"`), disagreeing with `TestMe`, `TestMeMockResults`, and `Profile` (which all show `"Band estimate"` in neutral colours).
  2. When a learner scores **exactly 60%** (`6 of 10`, `scorePct === PASS_PCT`), line `221` evaluates `scorePct >= PASS_PCT ? 'Above ' : 'Below '` and prints **`"Above HSK 3 pass mark (60%)"`**, even though `60%` is at — not above — `60%`.
- **Evidence:**
  ```js
  // design/TestMeResults.dc.html:219-221
  benchmarkLabel: PASS_PCT === null
    ? 'No pass line (band estimate)'
    : ((scorePct >= PASS_PCT ? 'Above ' : 'Below ') + levelById(QUIZ_LEVEL).label + ' ' + passRuleWords(QUIZ_PASS).label.toLowerCase() + ' (' + PASS_PCT + '%)'),
  ```
  Verified in Node: `QUIZ_LEVEL = 7` → `"No pass line (band estimate)"`; `QUIZ_LEVEL = 3` with `6 / 10` (`scorePct: 60`) → `"Above HSK 3 pass mark (60%)"`.
- **Suggested fix:** Return `passRuleWords(QUIZ_PASS).met` when `PASS_PCT === null`, and use `'At or above '` (or `scorePct > PASS_PCT ? 'Above ' : scorePct === PASS_PCT ? 'Meets ' : 'Below '`) for the `===` case.

---

#### m4 — `TestMeMockTransition` prints `"No pinyin at HSK 1"` / `"No pinyin at HSK 2"` when `MOCK_LEVEL` is 1 or 2
- **Severity:** Minor
- **Section:** Test Me
- **Location:** `design/TestMeMockTransition.dc.html:105, 132-134, 180`
- **What breaks:** Commit `ddbdc8d` parameterized `TestMeMockTransition` with `TRANSFER_MIN_BY_LEVEL = { 1: 3, 2: 3, 3: 5, 4: 5, 5: 5, 6: 5, 7: 0 }` and `mockLevelLabel = levelById(MOCK_LEVEL).label`, then interpolated `{{mockLevelLabel}}` into the Reading-rules chip at line `105` (`No pinyin at {{mockLevelLabel}}`). At `MOCK_LEVEL = 1` or `2` (the only paper levels with a `3:00` transfer pause), this renders **`"No pinyin at HSK 1"`** or **`"No pinyin at HSK 2"`**, contradicting `docs/hsk-exam-format.md` and `EXAM_BLUEPRINTS[1..2]` (`"Pinyin everywhere"`).
- **Evidence:**
  ```html
  <!-- design/TestMeMockTransition.dc.html:105 -->
  <span ...>No pinyin at {{mockLevelLabel}}</span>
  ```
  ```js
  // design/TestMeMockTransition.dc.html:132-134, 180
  var TRANSFER_MIN_BY_LEVEL = { 1: 3, 2: 3, 3: 5, 4: 5, 5: 5, 6: 5, 7: 0 };
  var MOCK_LEVEL = 3; // demo fixture: Maya's HSK 3 paper mock
  ...
  mockLevelLabel: levelById(MOCK_LEVEL).label,
  ```
- **Suggested fix:** Derive the pinyin chip from `MOCK_LEVEL` (`MOCK_LEVEL <= 2 ? ('Pinyin shown at ' + label) : ('No pinyin at ' + label)`), matching `EXAM_BLUEPRINTS[MOCK_LEVEL].pinyinRule`.

---

#### m5 — HSK 5–6 blueprint and score-report lines repeat `"benchmark"` twice
- **Severity:** Minor
- **Section:** Test Me
- **Location:** `design/TestMe.dc.html:177-178, 578-579`, `design/TestMeMockResults.dc.html:272`
- **What breaks:** Pairing `passRuleWords(bp).label` (`'App benchmark'`) with `passMark(bp)` (`'180 / 300 benchmark (no official pass)'`) repeats `"benchmark"` immediately in both screens:
  - `TestMe.dc.html` (live when picking **HSK 5** or **HSK 6**): **`App benchmark`** beside **`180 / 300 benchmark (no official pass)`**.
  - `TestMeMockResults.dc.html:272` (at `LAST_MOCK.level = 5` or `6`): **`HSK 5 app benchmark: 180 / 300 benchmark (no official pass).`**
- **Evidence:**
  ```js
  // design/TestMe.dc.html:578-579
  passLabel: passRuleWords(bp).label,
  passText: passMark(bp),
  // design/TestMeMockResults.dc.html:272
  passRuleLine: curLv.label + ' ' + rule.label.toLowerCase() + ': ' + passMark(bp) + '.',
  ```
  Verified in Node at HSK 5 and HSK 6 on both screens.
- **Suggested fix:** Keep `passMark(bp)` concise when paired with `rule.label`, or write `curLv.label + ': ' + passMark(bp) + '.'` on `TestMeMockResults` and `180 / 300 (no official pass)` when `App benchmark` is already the row label.

---

#### m6 — `TestMeWritingFeedback` hardcodes `"HSK 3 · Photo sentence"` on the first tab and throws at load if `LAST_MOCK` has no Writing section
- **Severity:** Minor
- **Section:** Test Me
- **Location:** `design/TestMeWritingFeedback.dc.html:37, 130, 134`
- **What breaks:** Commit `ddbdc8d` gave `TASKS.sent` a `level: LAST_MOCK.level` field and derived `eyebrow` and `grammarBadge` from `LAST_MOCK.level`, but line `37` still hardcodes **`HSK 3 · Photo sentence`** on the tab button (so changing `LAST_MOCK.level` to `5` renders `HSK 5 WRITING · SECTION 55 / 100` in the header right above a tab labelled `HSK 3 · Photo sentence`), and top-level line `130` (`var WRITING_SCORE = mockSectionById('W').score;`) throws **`Error: Unknown mock section: W`** at script evaluation if `LAST_MOCK` is an HSK 1 attempt.
- **Evidence:**
  ```html
  <!-- design/TestMeWritingFeedback.dc.html:37 -->
  <button type="button" role="tab" aria-selected="{{isSent}}" onClick="{{showSent}}" ...>HSK 3 · Photo sentence</button>
  ```
  ```js
  // design/TestMeWritingFeedback.dc.html:130-135
  var WRITING_SCORE = mockSectionById('W').score;
  var LAST_LEVEL_LABEL = levelById(LAST_MOCK.level).label;
  ```
  Verified in Node: `LAST_MOCK.level = 5` renders `eyebrow: "HSK 5 WRITING · SECTION 55 / 100"` over hardcoded `"HSK 3 · Photo sentence"`; `LAST_MOCK.level = 1` crashes with `Unknown mock section: W`.
- **Suggested fix:** Template the tab labels from `levelById(TASKS.sent.level).label` and `levelById(TASKS.essay.level).label` (matching `eyebrow`), and guard `WRITING_SCORE` when `LAST_MOCK.sections` has no `'W'` section (or note the Writing-only precondition).

---

## Round-5 Summary by Section and Severity

| Section | Critical | Major | Minor | Total |
|---|---:|---:|---:|---:|
| **Account & Home** | 0 | 1 (`M3`) | 1 (`m2`) | **2** |
| **Vocabulary** | 0 | 0 | 0 | **0** |
| **Writing** | 0 | 0 | 0 | **0** |
| **Listening** | 0 | 0 | 0 | **0** |
| **Talk To Me** | 0 | 0 | 0 | **0** |
| **Test Me** | 0 | 2 (`M1`, `M2`) | 4 (`m3`, `m4`, `m5`, `m6`) | **6** |
| **Cross-section** | 0 | 0 | 1 (`m1`) | **1** |
| **Total** | **0** | **3** | **6** | **9** |

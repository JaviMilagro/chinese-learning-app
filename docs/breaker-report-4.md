# Breaker Report — Round 4

Adversarial review of the Chinese-learning app after commits `c62131e` (SRS contract & Writing lapse fix), `7edfca0` (Round-3 fixes M1–M8 and m1–m5), `aceeaba`, `c678a0f`, `2542242`, and `6f80b43` (shared `levelById`/`findLevel`, unified deadline countdowns across Test Me and Talk To Me, `LAST_MOCK`, pass-rule shape & `passMark`/`passPctOf`/`scoreTone`/`verdictTone`, HSK 5–6 benchmark unlock rule, `fmtRate`) against `data/hsk/2025/` (words, `characters.json`, `grammar.json`, `levels.json`), `data/strokes/`, `docs/hsk-exam-format.md`, `docs/srs.md`, `docs/hsk-alignment.md`, and all six section specs.

**Round-3 disposition:** 13 Fixed · 0 Partly fixed · 0 Not fixed / Regressed (13 total).
**Round-4 new/remaining findings:** **0 Critical · 4 Major · 6 Minor** (10 total).

---

## Round-3 Findings Status

| Round-3 ID | Severity | Section | Status | Verification Evidence |
|---|---|---|---|---|
| **M1** | Major | Writing | **Fixed** | `design/WritingChoose.dc.html:244-254` runs `.normalize('NFD')` before `.replace(/u\u0308/g, 'v')`, guards `if (!query) return false;`, and maps `v → u` only on `key`. Verified in Node: `nǚ` matches `nv`/`nǚ`/`nü`/`nu`, `v`/`lv` do not match `xuǎn`/`lù`, and `-`/`'` match nothing. |
| **M2** | Major | Writing | **Fixed** | `design/WritingSentence.dc.html:137-159,207-242` renders its own inline Sentence Practice summary (`Format OK` / `Needs revision` / `Not written`, `Practise again`, `Back to Writing`) instead of linking to `WritingSummary.dc.html`; `docs/writing.md:58,74-75` matches. |
| **M3** | Major | Test Me | **Fixed** | `design/TestMeWritingFeedback.dc.html:152` now credits `高兴 (gāoxìng)` (which is in `yourText` at line 155) instead of `开心`. |
| **M4** | Major | Listening | **Fixed** | `design/ListeningReview.dc.html:85,335` exposes `missed: row.missed` and gates the missed-question explanation/SRS card on `<sc-if value="{{ln.missed}}">`, so Q1 and Q3 show feedback without requiring `evidenceRange`. |
| **M5** | Major | Listening | **Fixed** | `docs/listening.md:219,232` now cites `G3-018` (`才` "not until", time adverb) matching `data/hsk/2025/grammar.json`. |
| **M6** | Major | Test Me | **Fixed** | `design/TestMeMockIntro.dc.html:315` computes `sumMinutes(bp.sections, isPaper ? bp.transferMin : 0)` so switching to Computer (iBT) drops transfer time (`78m` → `73m` on HSK 3). *(See Round-4 `m2` for Paper `timersLine` still omitting `+5m transfer`.)* |
| **M7** | Major | Cross-section | **Fixed** | `design/Profile.dc.html:248-250,369-370,399`, `design/TestMe.dc.html:393-395,476-480`, and `design/TestMeMockResults.dc.html:191-193,241-247` use `verdictTone(passed)` on exact scores (`179/300` and `119/200` stay orange with `1 pt to pass`; `180/300` and `120/200` turn green). *(See Round-4 `M2`–`M4` for HSK 5–6 benchmark and HSK 7–9 edge cases.)* |
| **M8** | Major | Cross-section | **Fixed** | `design/WritingRecall.dc.html:114`, `design/WritingReview.dc.html:135`, and `design/WritingSummary.dc.html:155` all use `state.reps >= 1`, matching `docs/srs.md:12,20`, Vocabulary, and Listening across all 32 tested SRS cases. |
| **m1** | Minor | Test Me | **Fixed** | `design/TestMeMockWriteChar.dc.html:296` computes `done = isPaper ? !!st.savedPaper[i] : !!st.imePicks[i]`; switching between Computer and Paper no longer leaks `✓` badges. |
| **m2** | Minor | Cross-section | **Fixed** | `design/Vocabulary.dc.html:433` and `docs/vocabulary.md:144` replaced `干净` with `提高 (tígāo)` from Maya's HSK 3 mock. *(See Round-4 `m1` for `TestMeMockResults` still starting with `tigao: false`.)* |
| **m3** | Minor | Test Me | **Fixed** | `design/TestMeMockPicMatch.dc.html:218-222` and `design/TestMeMockReplyMatch.dc.html:196-200` clear the current answer back to `null` (`Unanswered`) when tapping the already-assigned letter. |
| **m4** | Minor | Test Me | **Fixed** | `design/TestMeMockResults.dc.html:146` renamed the row to `'L2–L3 Dialogues & talks'`. |
| **m5** | Minor | Test Me | **Fixed** | `design/TestMeWritingFeedback.dc.html:251` flips the preposition via `(savedVocab ? ' from ' : ' to ')`. |

---

## Round-4 Findings

### Critical

None.

---

### Major

#### M1 — `ProfileLevels` `Keep HSK N` cancel button traps learners who unlocked HSK 7–9 and moved down to a lower level
- **Severity:** Major
- **Section:** Account & Home
- **Location:** `design/ProfileLevels.dc.html:138-141, 243`
- **What breaks:** Commit `6f80b43` fixed the post-switch crash by setting `focusLevel: null` in `confirmSwitch`, but left `cancelFocus` (bound to the `Keep {{curLevelLabel}}` button on the level-switch confirmation card) setting `focusLevel: Math.min(this.state.highestUnlocked + 1, this.maxLevel)`. When a learner has unlocked the top level (`highestUnlocked === 7`, HSK 7–9) and moved down to practise an earlier level (e.g., `currentLevel === 3`), tapping any other unlocked level (e.g., HSK 2) opens `"Move down to HSK 2?"`. Tapping **`Keep HSK 3`** computes `Math.min(7 + 1, 7) === 7`; because `7 !== currentLevel (3)` and `canSwitchTo(7, 7)` is `true`, `showSwitchCard` immediately stays `true` and flips the card to **`"Switch back to HSK 7–9?"`**. The user can never dismiss the switch confirmation card with `Keep HSK 3`.
- **Evidence:**
  ```js
  // design/ProfileLevels.dc.html:138-141, 243
  this.cancelFocus = () => {
    this.clearToastTimer();
    this.setState({ focusLevel: Math.min(this.state.highestUnlocked + 1, this.maxLevel), toast: '' });
  };
  ...
  var showSwitchCard = !!focus && focus.level !== cur.level && this.canSwitchTo(focus.level, highest.level);
  ```
  Verified in Node (`currentLevel: 3, highestUnlocked: 7, focusLevel: 2` → call `cancelFocus()` → `focusLevel: 7`, `showSwitchCard: true`, `switchTitle: "Switch back to HSK 7–9?"`).
- **Suggested fix:** Set `focusLevel: null` in `cancelFocus` (matching `confirmSwitch` at line 149) so tapping `Keep {{curLevelLabel}}` always dismisses the card cleanly at every unlocked level, including HSK 7–9.

---

#### M2 — `TestMe` blueprint card labels HSK 5–6's app benchmark as `"Pass mark"` beside `"(no official pass)"`, and `LAST_MOCK` / `unlockHint` mishandle HSK 5–6 and HSK 7–9
- **Severity:** Major
- **Section:** Test Me
- **Location:** `design/TestMe.dc.html:434-436, 474-480, 569-571, 574, 578`
- **What breaks:**
  1. **Live interactive regression on HSK 5 and HSK 6:** Picking **HSK 5** or **HSK 6** in the Test Me level dropdown renders `passLabel` as `bp.passScore ? 'Pass mark' : 'Result'` → **`Pass mark`** right next to `passText` → **`180 / 300 benchmark (no official pass)`**. Calling the row `"Pass mark"` directly contradicts both the adjacent `"(no official pass)"` text and `docs/test-me.md:297` (*"It is never presented as an official pass/fail"*).
  2. **`LAST_MOCK` card & `unlockHint` edge cases:** `lastGapText` (line 480) checks only `lastPtsGap > 0`, so if `LAST_MOCK` is HSK 5 or HSK 6 (`official: false`) it outputs `"12 pts to pass"` / `"Passed"`, and if `LAST_MOCK` is HSK 7–9 (`maxScore: null, passScore: null`) `lastPtsGap` is `0`, rendering **`"Passed"`** next to **`"168/null"`** (`lastMockBadge` at line 574). Similarly, `unlockHint(highest)` (line 435) hardcodes `'Pass the HSK N mock to unlock'`, which contradicts the app-benchmark wording at HSK 5–6.
- **Evidence:**
  ```js
  // design/TestMe.dc.html:434-436, 476-480, 569-574
  function unlockHint(highest) {
    return 'Pass the ' + levelById(highest).label + ' mock to unlock';
  }
  ...
  var lastPassed = lastBp.passScore ? lastTotal >= lastBp.passScore : false;
  var lastTone = lastBp.passScore ? verdictTone(lastPassed) : TONE_NEUTRAL;
  var lastPtsGap = lastBp.passScore ? Math.max(0, lastBp.passScore - lastTotal) : 0;
  var lastGapText = lastPtsGap > 0 ? (lastPtsGap + (lastPtsGap === 1 ? ' pt' : ' pts') + ' to pass') : 'Passed';
  ...
  passLabel: bp.passScore ? 'Pass mark' : 'Result',
  passText: passMark(bp),
  ...
  lastMockBadge: lastTotal + '/' + lastBp.maxScore,
  ```
  Verified in Node: selecting `level: 5` or `level: 6` renders `passLabel: "Pass mark"` alongside `passText: "180 / 300 benchmark (no official pass)"`.
- **Suggested fix:** Set `passLabel: !bp.passScore ? 'Result' : (bp.official ? 'Pass mark' : 'App benchmark')`; guard `lastMockBadge` (`lastBp.maxScore ? (lastTotal + '/' + lastBp.maxScore) : 'Band est.'`) and `lastGapText` on `lastBp.passScore` and `lastBp.official` (`'Estimated band'` for HSK 7–9, `'Benchmark met'` / `'N pts to benchmark'` for HSK 5–6); and make `unlockHint(highest)` check `EXAM_BLUEPRINTS[highest].official`.

---

#### M3 — `Profile` and `ProfilePreview` present HSK 5–6 as an official pass/fail verdict and interpolate literal `null` into `Profile`'s HSK 7–9 `aria-label`
- **Severity:** Major
- **Section:** Account & Home
- **Location:** `design/Profile.dc.html:366, 399-407`, `design/ProfilePreview.dc.html:38, 92, 200`
- **What breaks:** After commit `6f80b43` standardized HSK 5–6 as `{ maxScore: 300, passScore: 180, official: false }` (app unlock benchmark, never an official pass/fail per `docs/test-me.md:297` and `docs/account.md:162-163`) and HSK 7–9 as `{ maxScore: null, passScore: null, official: false }`:
  1. In `Profile.dc.html:399, 407`, `mockBadgeText` and `passCaption` check only `!exam.passScore` and ignore `exam.official`. At **HSK 5** and **HSK 6**, the card displays a green **`"Passed"`** or orange **`"1 pt to pass"`** badge and caption **`"Pass line: 180 / 300 benchmark (no official pass) (not CTI)"`** (calling it `"Pass line:"` with double parentheticals).
  2. In `Profile.dc.html:404`, at **HSK 7–9**, `mockAriaLabel` interpolates `exam.maxScore` and `exam.passScore` without checking for `null`, emitting **`"Last HSK 7–9 mock estimated score, 179 of null, pass line null"`** (and `mockPctNum` at line 366 collapses to `0%` even with section scores present).
  3. In `ProfilePreview.dc.html:92`, the footer template hardcodes `Pass {{passLabel}}`, which produces **`"Pass 180 / 300 benchmark (no official pass)"`** at HSK 5–6 and **`"Pass Band only"`** at HSK 7–9; line 38 likewise hardcodes `"until you pass the {{curLabel}} mock"`.
- **Evidence:**
  ```js
  // design/Profile.dc.html:399-407
  mockBadgeText: !exam.passScore ? 'No pass line' : (passed ? 'Passed' : (ptsLeft + (ptsLeft === 1 ? ' pt' : ' pts') + ' to pass')),
  ...
  mockAriaLabel: 'Last ' + cur.label + ' mock estimated score, ' + mockTotal + ' of ' + exam.maxScore + ', pass line ' + exam.passScore,
  ...
  passCaption: exam.passScore ? ('Pass line: ' + passShort + ' (not CTI)') : '5 section scores · estimated band',
  ```
  ```html
  <!-- design/ProfilePreview.dc.html:38, 92 -->
  <span>... Practice is locked until you pass the {{curLabel}} mock ...</span>
  <span ...>Pass {{passLabel}}</span>
  ```
  Verified in Node across levels 1, 3, 5, 6, 7 (`L5 score=180: badge="Passed" caption="Pass line: 180 / 300 benchmark (no official pass) (not CTI)"`; `L7: aria="Last HSK 7–9 mock estimated score, 179 of null, pass line null"`).
- **Suggested fix:** Branch `Profile.dc.html`'s badge, caption, and `mockAriaLabel` on `exam.passScore` and `exam.official` (e.g., HSK 5–6: `"Benchmark met"` / `"N pts to benchmark"` and `"App benchmark: 180 / 300 (no official pass · not CTI)"`; HSK 7–9: `"Last HSK 7–9 mock estimated band"` and mean section score for `mockPctNum`). In `ProfilePreview.dc.html`, move `"Pass "` into JS so it renders `"Pass 180 / 300"` for official levels, `"Unlock at 180 / 300 (app benchmark)"` for HSK 5–6, and `"Band only"` for HSK 7–9.

---

#### M4 — `TestMeMockResults` still treats HSK 5–6 as pass/fail and coerces HSK 7–9's `passScore: null` to `0`, falsely rendering `"Passed"`
- **Severity:** Major
- **Section:** Test Me
- **Location:** `design/TestMeMockResults.dc.html:42, 45, 241-252` (and `design/TestMeResults.dc.html:191`)
- **What breaks:** Although `TestMeMockResults.dc.html` shares the new `passPctOf` / `scoreTone` / `verdictTone` / `passMark` helpers built to handle `official: false` (HSK 5–6) and `passScore: null` (HSK 7–9), its own score-card header and verdict code break on both:
  1. Line 45 hardcodes `<span ...>Pass ≥ {{passLine}}</span>` in green, and line 247 renders `ptsLeft + ' pts to pass'` whenever `totalScore < bp.passScore`, turning HSK 5–6 into a pass/fail verdict.
  2. Line 241 evaluates `var passed = totalScore >= bp.passScore;`. For HSK 7–9 (`passScore: null, maxScore: null`), JavaScript coerces `null` to `0`, so `totalScore >= 0` evaluates to **`true`**, painting a green **`"Passed"`** verdict next to `"/ null (Est.)"` and `"Pass ≥ null"`. (`TestMeResults.dc.html:191` has the same `scorePct >= PASS_PCT` coercion if `PASS_PCT === null`, outputting `"Above HSK 3 pass line (null%)"` even though `scoreTone` returns `TONE_NEUTRAL`.)
- **Evidence:**
  ```html
  <!-- design/TestMeMockResults.dc.html:42, 45 -->
  <span ...>/ {{maxScore}} (Est.)</span>
  <span style="... background: #E3F4EB; color: #1F7A55; ...">Pass ≥ {{passLine}}</span>
  ```
  ```js
  // design/TestMeMockResults.dc.html:241-252
  var passed = totalScore >= bp.passScore;
  var vTone = verdictTone(passed);
  var ptsLeft = bp.passScore - totalScore;
  var unlockLabel = nextLv ? (nextLv.label + ' unlocked') : 'Passed';
  return {
    passRuleLine: (bp.official ? ('Official ' + curLv.label + ' pass line is ') : (curLv.label + ': ')) + passMark(bp) + '.',
    verdict: passed ? unlockLabel : (ptsLeft + (ptsLeft === 1 ? ' pt' : ' pts') + ' to pass'),
    ...
    maxScore: bp.maxScore,
    passLine: bp.passScore,
  ```
- **Suggested fix:** Check `bp.passScore !== null` before comparing (`var passed = bp.passScore !== null && totalScore >= bp.passScore; var vTone = bp.passScore !== null ? verdictTone(passed) : TONE_NEUTRAL;`), drive the top-right pill label and colours from JS (`Pass ≥ 180` / `Benchmark ≥ 180` / `Band only`), and format HSK 5–6 shortfalls as `pts to unlock` rather than `pts to pass`. Guard `TestMeResults.dc.html:191` with `PASS_PCT === null ? 'No pass line (band estimate)' : ...`.

---

### Minor

#### m1 — Cross-section Saved-word state mismatch: `TestMeMockResults` starts with `提高` unsaved while `Vocabulary` already shows `提高` saved from that mock
- **Severity:** Minor
- **Section:** Cross-section
- **Location:** `design/TestMeMockResults.dc.html:151, 197` vs `design/Vocabulary.dc.html:433`, `docs/vocabulary.md:144`
- **What breaks:** Round-3 `m2` updated Maya's `Vocabulary → Saved` tab to include `提高 (tígāo)` with `sourceLabel: 'From Test Me'`, documented in `docs/vocabulary.md:144` as *"saved from the HSK 3 mock"*. However, `TestMeMockResults.dc.html:197` (Maya's same `168/300` HSK 3 mock report) initializes `sent: { tigao: false, zhong: false, r2q44: true }`, showing `提高` as **not yet saved** (`Save to Vocabulary`). Compare `TalkToMeFeedback.dc.html:188`, which pre-selects `{ '辣': true, '菜单': true, '碗': true }` to stay consistent with `Vocabulary.dc.html:430-432`.
- **Evidence:**
  ```js
  // design/TestMeMockResults.dc.html:151, 197
  { id: 'tigao', word: '提高', pinyin: 'tígāo', part: 'R2 Q42', dest: 'vocab', ... }
  this.state = { sent: { tigao: false, zhong: false, r2q44: true } };
  ```
  ```js
  // design/Vocabulary.dc.html:433
  { word: '提高', pinyin: 'tígāo', level: 3, meanings: ['to raise, to improve'], measureWords: [], source: 'test', sourceLabel: 'From Test Me' }
  ```
- **Suggested fix:** Set `tigao: true` in `TestMeMockResults.dc.html:197` so `提高` starts as `Saved to Vocabulary ✓`, matching `Vocabulary.dc.html` and `docs/vocabulary.md:144`.

---

#### m2 — `TestMeMockIntro` Paper `timersLine` omits the transfer pause (`73m` vs `78m`) and mentions Writing on HSK 1
- **Severity:** Minor
- **Section:** Test Me
- **Location:** `design/TestMeMockIntro.dc.html:75-76, 278-280, 315, 355, 358`
- **What breaks:**
  1. When Paper mode is active (default for HSK 1–6), `totalInfo` at the top of the rules card includes `bp.transferMin` (e.g., **`70 items · 78m`** on HSK 3), while `timersLine` in the same card renders `formatTimersLine(bp.sections)` → **`L ≈23m · R 30m · W 20m`**, which sums to **73m** without mentioning `+5m transfer` (same 3m/5m gap across HSK 1–6).
  2. Switching the level dropdown to **HSK 1** (Listening + Reading only, no Writing section) still displays hardcoded copy **`"Listening is locked · Reading & Writing free"`** and **`"In Reading & Writing you can jump between items…"`** on lines 75–76.
- **Evidence:**
  ```html
  <!-- design/TestMeMockIntro.dc.html:75-76 -->
  <span ...>Listening is locked · Reading &amp; Writing free</span>
  <span ...>You cannot go back in Listening. In Reading &amp; Writing you can jump between items until the timer hits 0:00.</span>
  ```
  ```js
  // design/TestMeMockIntro.dc.html:278-280, 315, 355, 358
  function formatTimersLine(secs) {
    return secs.map(function (s) { return s.id + ' ' + (s.approx ? '≈' : '') + s.min + 'm'; }).join(' · ');
  }
  ...
  var totalMin = sumMinutes(bp.sections, isPaper ? bp.transferMin : 0);
  ...
  totalInfo: totalItems + ' items · ' + (bp.ibtOnly ? '~' : '') + totalMin + 'm',
  timersLine: formatTimersLine(bp.sections),
  ```
- **Suggested fix:** Pass `isPaper ? bp.transferMin : 0` into `formatTimersLine` to append `' · +' + transferMin + 'm transfer'` in Paper mode, and compute the free-navigation section label from `bp.sections` (`Reading` on HSK 1, `Reading & Writing` on HSK 2–6).

---

#### m3 — `TalkToMeSpeaking`, `TalkToMeSpeakingPicture`, and `TalkToMeSpeakingQuestions` leave completed `0:00` recordings styled in urgent red beside `"Recorded ✓"`
- **Severity:** Minor
- **Section:** Talk To Me
- **Location:** `design/TalkToMeSpeaking.dc.html:291-294`, `design/TalkToMeSpeakingPicture.dc.html:410-413`, `design/TalkToMeSpeakingQuestions.dc.html:314-316`
- **What breaks:** Commit `c678a0f` replaced `isRecording ? '#C43440' : '#2A2640'` with unconditional `timerColor(secLeft, WARN_SECONDS, RED_SECONDS)`. Once a learner finishes speaking and the timer stops at `0:00` (or when they stop early in the final red/orange seconds), `phase` becomes `'done'` with a green status dot (`#1F9E80`) and `"Recorded ✓"` / `"Description recorded ✓"` / `"Answer recorded ✓"`, yet the frozen clock stays bright urgent red (`#C43440`) as if an error or time-out occurred.
- **Evidence:**
  ```js
  // design/TalkToMeSpeaking.dc.html:291-294 (same pattern in SpeakingPicture:410-413 & SpeakingQuestions:314-316)
  statusDot: isRecording ? '#C43440' : isPlaying ? '#5B4FD9' : isDone ? '#1F9E80' : '#9A96AE',
  timerText: fmtTime(secLeft),
  timerColor: timerColor(secLeft, WARN_SECONDS, RED_SECONDS),
  statusLabel: isRecording ? 'Recording…' : isPlaying ? 'Listening…' : isDone ? 'Recorded ✓' : RECORD_SECONDS + ' s window',
  ```
- **Suggested fix:** Apply warning colours only while the countdown is actively running: `timerColor: isRecording ? timerColor(secLeft, WARN_SECONDS, RED_SECONDS) : '#2A2640'`.

---

#### m4 — `WritingChoose` keeps hidden recognition-only characters counted in the selection after unchecking `Include recognition-only`
- **Severity:** Minor
- **Section:** Writing
- **Location:** `design/WritingChoose.dc.html:382, 390-393, 528, 562-563`
- **What breaks:** If a learner turns on `Include recognition-only`, selects one or more recognition-only characters (e.g., `遇`, `环`, `境`, `择` at HSK 3), and then turns `Include recognition-only` back off, `toggleRecog` hides those characters from the grid without removing them from `state.picked`. Because `count = Object.keys(st.picked).length`, the footer and primary CTA still show those hidden characters as selected (e.g., `1 selected` and an enabled `Practise 1 character` link when zero visible tiles are checked).
- **Evidence:**
  ```js
  // design/WritingChoose.dc.html:382, 528, 562-563
  this.toggleRecog = () => this.setState({ includeRecog: !this.state.includeRecog });
  ...
  var count = Object.keys(st.picked).length;
  ...
  summaryText: count ? (count + ' selected') : (filtered.length + ' shown'),
  practiseLabel: 'Practise ' + plural(count, 'character', 'characters')
  ```
  Verified in Node: selecting `遇` with `includeRecog: true`, then calling `toggleRecog()`, renders `summaryText: "1 selected"` and `practiseLabel: "Practise 1 character"` with `0` visible tiles selected.
- **Suggested fix:** When turning `includeRecog` off in `toggleRecog`, prune any character in `state.picked` whose `CHAR_BY_KEY[ch].handwriteLevel === null`.

---

#### m5 — Five Reading mock screens omit `disabled="{{expired}}"` and keep `cursor: pointer` on answer/clear/reset buttons after `0:00`
- **Severity:** Minor
- **Section:** Test Me
- **Location:** `design/TestMeMockPicMatch.dc.html:75-156`, `design/TestMeMockReplyMatch.dc.html:74`, `design/TestMeMockWordBank.dc.html:65, 86`, `design/TestMeMockReading.dc.html:76`, `design/TestMeMockOrder.dc.html:84`
- **What breaks:** Unlike `TestMeMockEssay`, `TestMeMockWriteSentence`, `TestMeMockWriteChar`, `TestMeMockListenPic`, and `TestMeMockListenText` — which disable inputs and switch to `cursor: default` once `expired === true` — these five Reading mock screens only return early in JS handlers while leaving `disabled` unset and `cursor: pointer` on option, word-bank, `Clear`, and `Reset order` buttons after `"Time’s up — section submitted"`.
- **Evidence:**
  ```html
  <!-- design/TestMeMockWordBank.dc.html:65, 86 -->
  <button type="button" role="radio" onClick="{{w.pick}}" aria-checked="{{w.isCur}}" style="... cursor: pointer; ...">
  <button type="button" onClick="{{clearCur}}" style="... cursor: pointer">Clear</button>
  <!-- design/TestMeMockOrder.dc.html:84 -->
  <button type="button" onClick="{{resetOrder}}" style="... cursor: pointer">Reset order</button>
  ```
- **Suggested fix:** Add `disabled="{{expired}}"` and `cursor: expired ? 'default' : 'pointer'` to answer, clear, and reset buttons across all five Reading mock screens (matching `TestMeMockEssay.dc.html:75`).

---

#### m6 — `docs/listening.md`, `docs/vocabulary.md`, and `docs/writing.md` still write `1.0×` instead of the standardized `1×`
- **Severity:** Minor
- **Section:** Cross-section
- **Location:** `docs/listening.md:76, 309-310, 333`, `docs/vocabulary.md:209-210`, `docs/writing.md:14, 56, 183-184`
- **What breaks:** Every `.dc.html` screen, `docs/code-standards.md`, and `docs/talk-to-me.md` were standardized on `fmtRate(1) === "1×"` (never `"1.0×"`), while these three section specs still document normal playback speed as `1.0×`.
- **Evidence:**
  ```markdown
  <!-- docs/listening.md:309-310 -->
  ### 7.5 Speed Variants (`1.0×` and `0.75×`)
  - **Normal (`1.0×`):** Generated at the level's Table 7.2 `speed` setting.
  <!-- docs/writing.md:56 -->
  | **Trace** | `design/WritingTrace.dc.html` | ... normal (`1.0×`) and slow (`0.75×`) audio controls ... |
  ```
- **Suggested fix:** Replace `1.0×` with `1×` in `docs/listening.md`, `docs/vocabulary.md`, and `docs/writing.md` so all specs match `docs/code-standards.md` and the screens.

---

## Round-4 Summary by Section and Severity

| Section | Critical | Major | Minor | Total |
|---|---:|---:|---:|---:|
| **Account & Home** | 0 | 2 (`M1`, `M3`) | 0 | **2** |
| **Vocabulary** | 0 | 0 | 0 | **0** |
| **Writing** | 0 | 0 | 1 (`m4`) | **1** |
| **Listening** | 0 | 0 | 0 | **0** |
| **Talk To Me** | 0 | 0 | 1 (`m3`) | **1** |
| **Test Me** | 0 | 2 (`M2`, `M4`) | 2 (`m2`, `m5`) | **4** |
| **Cross-section** | 0 | 0 | 2 (`m1`, `m6`) | **2** |
| **Total** | **0** | **4** | **6** | **10** |

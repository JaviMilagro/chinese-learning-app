# Breaker Report — Round 6

Adversarial review of the Chinese-learning app after commits `6a9ae64` (pass-rule sync script), `b695051` (simplicity round 1 across all six sections, Talk To Me free-chat launcher redesign, HSK Speaking move to Test Me, Vocabulary Word Quiz, standardized §6 disclosures, grammar IDs removed from UI), and `19a052d` (code-quality round 7 fixes and product-owner updates) against `data/hsk/2025/` (`hsk1.json`–`hsk7-9.json`, `characters.json`, `grammar.json`, `levels.json`), `data/strokes/`, `docs/hsk-exam-format.md`, `docs/srs.md`, `docs/code-standards.md`, `docs/simplicity.md`, `docs/simplicity-fix-1.md`, and all seven section specs (`docs/account.md`, `docs/vocabulary.md`, `docs/writing.md`, `docs/listening.md`, `docs/talk-to-me.md`, `docs/test-me.md`, `docs/test-me-speaking.md`).

**Round-5 disposition:** 8 Fixed · 1 Partly fixed (`m6`) · 0 Not fixed / Regressed (9 total).
**Round-6 new/remaining findings:** **0 Critical · 3 Major · 7 Minor** (10 total).

**Checks that passed cleanly:**
- `python3 scripts/dc_check.py design/*.dc.html` (all 52 screens) and `python3 scripts/passrule.py --check` exit 0 with zero missing bindings, zero `null`/`undefined`/`NaN` leaks, zero broken `.dc.html` links, and a 1-to-1 match with `design/canvas.json`.
- **Vocabulary Word Quiz data & core loop:** All 15 questions × 4 options (60 distinct words) in `design/VocabularyQuiz.dc.html` match `data/hsk/2025/hsk1.json`–`hsk3.json` on hanzi, tone-marked pinyin, and HSK level with zero duplicates and zero overlapping/synonymous distractors in either direction (`zh-en` or `en-zh`). Answer locking, score counting, pinyin toggle, Q1 immediate direction switch, mid-round next-question direction switch, and Q15 completion link to `VocabularyQuizResults.dc.html` all verified in Node; all 4 missed words on `VocabularyQuizResults.dc.html` (`坚持`, `行李`, `习惯`, `照顾`) match `QUIZ_QUESTIONS` exactly.
- **Talk To Me free chat & cross-section sync:** "Start talking" lands in free chat (`TOPIC_ID = null`, header `小雅 · HSK 3`); free-chat Mandarin, tone-marked pinyin (including `yì`/`bú` tone sandhi), and the `两碗米饭` (`G3-013`) tip are natural and accurate; `辣`, `菜单`, `碗` stay synced with `Vocabulary.dc.html` Saved list (`辣`, `菜单`, `碗`, `提高`); with `TOPIC_ID = 'dining'`, `TalkToMeLive`, `TalkToMeFeedback`, and `TalkToMeOffline` match `TalkToMe`'s topic title (`Ordering food & takeout · 点菜和外卖`) verbatim; unknown `TOPIC_ID` falls back cleanly to free chat.
- **Grammar IDs, caveats, and tap targets:** Zero `G\d+-\d+` IDs render in HTML across all 52 screens; every `grammarId` left in JS data exists in `data/hsk/2025/grammar.json` at the documented level and pattern. `"Estimated"` / not-official-score caveats remain present on `TestMe`, `TestMeMockResults`, `TestMeWritingFeedback`, `TestMeSpeakingFeedback`, `WritingSentence`, and `Profile`; the tone-grading caveat remains present on `TalkToMeFeedback` and `TestMeSpeakingFeedback`; `"No microphone audio is stored"` remains on `TalkToMeMicDenied`, `SignIn`, and `Profile`. Zero `<button>` elements omit `type=`, and zero explicit tap targets are below `44 px`.
- **Regressions (earlier rounds) & shared facts:** `ListeningQuiz` resets exam play counts on `goNext` (C2); `VocabularyReview` keeps retried `Again` cards fixed at `Tomorrow` (C3); `ListeningReview` maps every missed question in `MISSED_IDS` to its evidence lines (M4 r3); `ProfileLevels` `cancelFocus` clears pending focus without trapping (M1 r4); `TestMeSpeaking*` timers only warn while actively recording and return to `#2A2640` at `0:00` once done (m3 r4); `TestMe` Speaking tab shows the HSK 1–2 notice and locked HSK 4–7–9 hints cleanly. Shared facts match everywhere: Maya, HSK 3, `highest_unlocked_level = 3`, last mock `168 / 300` (`L 63 · R 57 · W 48`), Vocabulary `516 / 1,000`, Saved words `辣, 菜单, 碗, 提高`.

---

## Round-5 Findings Status

| Round-5 ID | Severity | Section | Status | Verification Evidence |
|---|---|---|---|---|
| **M1** | Major | Test Me | **Fixed** | `design/TestMeMockResults.dc.html:32, 41-52, 92-104, 241-290` uses safe `findMockSection('W')`, filters `PART_ACCURACY` by existing sections, guards the Writing Feedback link with `<sc-if value="{{hasWriting}}">`, computes `headlineScore()` + `'/ 100 mean'` on HSK 7–9, uses `repeat({{sectionCols}}, minmax(0, 1fr))`, and templates `{{mockLevelLabel}}`. Verified in Node across HSK 1, 3, 5, and 7–9. |
| **M2** | Major | Test Me | **Fixed** | `design/TestMe.dc.html:108, 174, 213, 552` uses shared `lockHint(...)` and `min-height: 52px; padding: 8px 14px; line-height: 1.3` across Quick Quiz, HSK Mock, and HSK Speaking. `TestMeMockIntro.dc.html` removed its duplicate level picker and inherits `MOCK_LEVEL` / `MOCK_LENGTH`. |
| **M3** | Major | Account & Home | **Fixed** | `design/Profile.dc.html:390, 412-417, 432` derives `next`, `nextTitle`, `nextRule`, and `unlockMockLabel` from `highest` (`highestUnlocked`). Verified in Node: `{ hskLevel: 1, highestUnlocked: 3 }` renders `nextTitle: "Next level: HSK 4 (2,000 words)"`, `nextRule: "Score 180 / 300 on the HSK 3 mock to unlock HSK 4."`, `unlockMockLabel: "HSK 3"`. |
| **m1** | Minor | Cross-section | **Fixed** | `docs/account.md:24, 26, 86, 116` and `docs/code-standards.md:13, 20` updated to current screen wording, `EXAM_PASS` / `resultTone` / `LAST_MOCK.level`, and `format.unlockRule` (with removed `unlockHint` deleted). |
| **m2** | Minor | Account & Home | **Fixed** | `design/ProfilePreview.dc.html:77, 190-194` binds `color: {{passColor}}` from `passRuleWords(curExam).tone.text` and guards `!next` at HSK 7–9. |
| **m3** | Minor | Test Me | **Fixed** | `design/TestMeResults.dc.html:233-235` uses `passRuleWords(QUIZ_PASS).met` (`"Band estimate"`) at HSK 7–9 and `'At or above '` at `scorePct >= PASS_PCT`. Verified in Node at 60% (`6/10`) for HSK 3, 5, and 7–9. |
| **m4** | Minor | Test Me | **Fixed** | `design/TestMeMockTransition.dc.html:101-109, 157` derives `pinyinNote` from `PAPER_RULES[MOCK_LEVEL].readingPinyin`. Verified in Node: `'pinyin shown'` for HSK 1–2, `'no pinyin'` for HSK 3 and 7–9. |
| **m5** | Minor | Test Me | **Fixed** | `passRuleWords(bp)` now returns `value: '180 / 300 (no official pass)'` (and `scripts/passrule.py --check` verifies all copies match), removing the doubled `"benchmark"` wording on HSK 5–6. |
| **m6** | Minor | Test Me | **Partly fixed** | Tab buttons at `design/TestMeWritingFeedback.dc.html:249-250` are now templated from `TASKS.*.level`, **but** top-level `var WRITING_SCORE = mockSectionById('W').score;` (`:153`) still throws `Error: Unknown mock section: W` at load if `LAST_MOCK` has no `'W'` section (carried over as Round-6 `m7`). |

---

## Round-6 Findings

### Critical

None.

---

### Major

#### M1 — `TalkToMeMicDenied` traps HSK Speaking learners on `Back` (both `Back` and `Try again` loop back to `TestMeSpeaking.dc.html` with no escape to `TestMe.dc.html`)
- **Severity:** Major
- **Section:** Test Me
- **Location:** `design/TalkToMeMicDenied.dc.html:21, 63-64, 70, 171-175`, `docs/talk-to-me.md:60, 122`, `docs/test-me-speaking.md:21, 28`
- **What breaks:** When a learner taps **Start HSK Speaking 3** from `TestMe.dc.html` with microphone permission denied, the app routes to `TalkToMeMicDenied.dc.html` with `RETURN_TO = 'TestMeSpeaking.dc.html'`. Unlike Talk To Me — where `Back` goes to the mic-free launcher (`TalkToMe.dc.html`) and `Try again` retries the live call (`TalkToMeLive.dc.html`) — lines `174-175` wire **all three exits** (the header `<` back arrow, the footer `Back` button, and the footer `Try again` button) to `TestMeSpeaking.dc.html`:
  - Tapping **Back** sends the learner straight back into `TestMeSpeaking.dc.html`, which requires the microphone and bounces them back to `TalkToMeMicDenied.dc.html`.
  - There is no route back to `TestMe.dc.html` to switch to Quick Quiz or HSK Mock if the learner cannot or does not want to grant microphone permission right now.
  - Both `docs/talk-to-me.md:60, 122` and `docs/test-me-speaking.md:21` currently document this exact looping behavior.
- **Evidence:**
  ```js
  // design/TalkToMeMicDenied.dc.html:70, 171-175
  var RETURN_TO = 'TalkToMe.dc.html'; // session fixture: set by TalkToMe.dc.html or TestMeSpeaking.dc.html
  ...
  var isTalkToMe = RETURN_TO === 'TalkToMe.dc.html';
  return {
    backHref: RETURN_TO,
    retryHref: isTalkToMe ? 'TalkToMeLive.dc.html' : RETURN_TO,
  ```
  Verified in Node: with `RETURN_TO = 'TestMeSpeaking.dc.html'`, `renderVals()` outputs `{ backHref: 'TestMeSpeaking.dc.html', retryHref: 'TestMeSpeaking.dc.html' }`.
- **Suggested fix:** Set `RETURN_TO` to the mic-free launcher (`'TalkToMe.dc.html'` or `'TestMe.dc.html'`), and derive `retryHref` as `isTalkToMe ? 'TalkToMeLive.dc.html' : 'TestMeSpeaking.dc.html'` (or accept separate `BACK_HREF` and `RETRY_HREF` fixtures). Update `docs/talk-to-me.md:60, 122` and `docs/test-me-speaking.md:21, 28` to match.

---

#### M2 — `TalkToMe` Conversation settings sheet places the full 58–74-char `lockHint` inside a `flex-shrink: 0` right-hand span on a single horizontal row, crushing `HSK 4 · 2,000 words` or overflowing the `390px` sheet
- **Severity:** Major
- **Section:** Talk To Me
- **Location:** `design/TalkToMe.dc.html:110-116, 342`
- **What breaks:** Live interactive layout bug when tapping the Settings gear on `TalkToMe.dc.html`. Each level option in the `HSK LEVEL` radiogroup is a single horizontal flex row (`display: flex; align-items: center; justify-content: space-between; gap: 8px`) inside a `325 px` inner width (`390 px` screen − `36 px` sheet padding − `2 px` scrollbar gutter − `24 px` button padding − `3 px` border). For `HIGHEST_UNLOCKED + 1` (HSK 4 for Maya), line `342` puts the full shared `lockHint` sentence — **`"Locked · Score 180 / 300 on the HSK 3 mock to unlock HSK 4"`** (58 characters; 74 characters at HSK 5 → HSK 6: `"Locked · Score 180 / 300 on the HSK 5 mock (app benchmark) to unlock HSK 6"`) — into a right-hand `<span>` styled with **`flex-shrink: 0; text-align: right`** (`:115`). Because `flex-shrink: 0` prevents the right span from shrinking below its ~`310–395 px` single-line width, it crushes the left-hand `HSK 4 · 2,000 words` column (`min-width: 0`) to unreadable vertical fragments or pushes past the right edge of the button. Every other level picker in the app (`Vocabulary.dc.html:41-50`, `Listening.dc.html:36-44`, `TestMe.dc.html:39-46`) stacks `lockHint` on a second line below the level name.
- **Evidence:**
  ```html
  <!-- design/TalkToMe.dc.html:110-116 -->
  <button type="button" role="radio" ... style="min-height: 44px; padding: 8px 12px; ... display: flex; align-items: center; justify-content: space-between; gap: 8px; text-align: left">
    <div style="display: flex; align-items: center; gap: 8px; min-width: 0">
      <span>{{lv.label}}</span>
      <span style="font-size: 11.5px; font-weight: 500; color: {{lv.subColor}}">{{lv.wordsText}}</span>
    </div>
    <span style="font-size: 11px; font-weight: 600; color: {{lv.badgeColor}}; flex-shrink: 0; text-align: right">{{lv.statusText}}</span>
  </button>
  ```
  Verified in Node: `HIGHEST_UNLOCKED = 3` → HSK 4 `statusText` is 58 chars; `HIGHEST_UNLOCKED = 5` → HSK 6 `statusText` is 74 chars.
- **Suggested fix:** Stack the locked hint onto a full-width second line beneath the `HSK N · N words` + short `Locked` badge row (matching `Vocabulary.dc.html:41-50` and `TestMe.dc.html:39-46`), removing `flex-shrink: 0` from the long hint text.

---

#### M3 — `Vocabulary` Today tab clips the bottom progress card when a locked-level notice is open
- **Severity:** Major
- **Section:** Vocabulary
- **Location:** `design/Vocabulary.dc.html:19, 59-74, 86, 123-149`
- **What breaks:** Live interactive layout clipping bug caused by adding the `68 px` **Word quiz · 15 words** card (`:123-132`) to the Today tab while keeping a fixed `height: 844px; overflow: hidden` root (`:19`) and a non-scrolling Today container (`:86`, which has `flex-grow: 1; min-height: 0` but lacks `overflow-y: auto`). Inside the `776 px` usable height (`844 - 48 - 20`), the header (`~47 px`), tab bar (`52 px`), two gaps (`22 px`), and Today's four cards + three gaps (`~147 + 193 + 68 + 87 + 33 = ~528 px`) fit with `~127 px` to spare when closed. When a learner taps a locked level (e.g. **HSK 4**) in the level dropdown, the `hasLockedNotice` banner (`:59-74`) inserts `~140 px` (3 lines of text + `44 px` action row + `11 px` gap; `~158 px` at HSK 5→6), pushing total content height to `~668–686 px > 655 px` and clipping the bottom of the `HSK 3 word list` progress card and its `mastered / learning / new` legend off the bottom of the screen with no way to scroll.
- **Evidence:**
  ```html
  <!-- design/Vocabulary.dc.html:19, 85-86 -->
  <div style="position: relative; isolation: isolate; overflow: hidden; width: 390px; height: 844px; ... padding: 48px 20px 20px; gap: 11px">
  ...
  <sc-if value="{{isToday}}" hint-placeholder-val="{{ true }}">
  <div style="display: flex; flex-direction: column; gap: 11px; flex-grow: 1; min-height: 0">
  ```
  Compare Saved (`:161`) and Browse (`:214`), which wrap their lists in `overflow-y: auto; min-height: 0`.
- **Suggested fix:** Add `overflow-y: auto; padding-right: 2px` (with the existing `.v-scroll` class) to the Today container at `design/Vocabulary.dc.html:86` and set `flex-shrink: 0` on its four cards so opening `hasLockedNotice` scrolls cleanly instead of clipping the progress card.

---

### Minor

#### m1 — `docs/srs.md` does not specify the Word Quiz's `"pull dueAt to now"` rule, and `VocabularyQuizResults` prints `"missed words are due today"` on a `15 / 15` clean sweep
- **Severity:** Minor
- **Section:** Cross-section
- **Location:** `docs/srs.md:3-15`, `docs/vocabulary.md:121-126`, `design/VocabularyQuizResults.dc.html:51, 83, 164`
- **What breaks:**
  1. `docs/srs.md` states *"One rule for every item the app schedules"* and defines only the four-rating `schedule(state, rating)` function. `docs/vocabulary.md:121-126` and `VocabularyQuizResults.dc.html:164` now introduce a second scheduling operation for the Word Quiz: *"correct words stay on schedule; missed words are due today"* (`dueAt = now` without altering `reps`, `lapses`, or `ease`), but `docs/srs.md` never mentions the Word Quiz or a non-rating `dueAt` pull-forward — leaving the single SRS source of truth out of sync with Vocabulary.
  2. On a perfect `15 / 15` round (`QUIZ_RESULT.missed = []`), `VocabularyQuizResults.dc.html:51, 164` still renders `"Practice only — correct words stay on schedule; missed words are due today."` directly above the `"No missed words — Every word in this round was answered right. Your review schedule stays unchanged."` card (`:82-83`), creating a mildly contradictory double statement.
- **Evidence:** Verified in Node with `QUIZ_RESULT = { total: 15, missed: [] }`: `renderVals()` outputs `isPerfect: true`, `resultHeading: 'Clean sweep!'`, and `srsRuleLine: 'Practice only — correct words stay on schedule; missed words are due today.'`.
- **Suggested fix:** Document the Word Quiz pull-forward rule (`dueAt = now` on miss, `reps`/`ease`/`lapses` untouched, no change on correct) in `docs/srs.md` (and note what happens if a missed word is `unseen` vs already scheduled), and conditionalize `srsRuleLine` on `VocabularyQuizResults.dc.html:164` when `!hasMissed` (e.g., `"Practice only — your review schedule stays unchanged."`).

---

#### m2 — `VocabularyQuiz` direction switch on Question 15 visually selects the new direction with no effect and no notice
- **Severity:** Minor
- **Section:** Vocabulary
- **Location:** `design/VocabularyQuiz.dc.html:41-42, 47-49, 307-315, 363, 416-423`
- **What breaks:** Mid-round direction switching (`中文 → EN` ↔ `EN → 中文`) sets `nextDir` so the change applies from the next question and displays a banner (`pendingDirNote`) while `nextDir !== activeDir`. On Question 15 (`isLast === true`, `idx === 14`), `hasPendingDir` is suppressed (`!isLast && st.nextDir !== st.activeDir` at `:363`) because there is no Question 16 — yet the direction toggle buttons stay enabled and highlight `nextDir` (`isNextZhToEn` / `isNextEnToZh` at `:416-423`). Tapping the other direction on Question 15 switches the white active pill and `aria-pressed="true"` to the other mode while the prompt stays in `activeDir` and no notice explains why nothing changed.
- **Evidence:** Verified in Node on Question 15 (`idx = 14`, `activeDir = 'en-zh'`): calling `pickZhToEn()` produces `{ activeDir: 'en-zh', nextDir: 'zh-en', isNextZhToEn: true, zhEnBg: '#FFFFFF', enZhBg: 'transparent', hasPendingDir: false }`.
- **Suggested fix:** On `isLast`, either show `"Applies to your next round"` in the status note, or disable the direction switch once Question 15 is reached (and keep the highlight bound to `activeDir`).

---

#### m3 — `ListeningReview` breaks its `0 missed (3/3)` spec state (still prints `"Added to missed-clip review"`, keeps `"Good listening!"`, and exposes an empty `Missed (0)` tab)
- **Severity:** Minor
- **Section:** Listening
- **Location:** `design/ListeningReview.dc.html:37, 55, 295`, `docs/listening.md:324`
- **What breaks:** `docs/listening.md:324` specifies that on `0` missed questions (`3/3`), `ListeningReview` must *"hide the missed-phrase badge and `Missed (0)` filter, show `3/3 · Perfect listening!`, and swap the secondary CTA to **Next clip**"*. In `design/ListeningReview.dc.html`:
  1. Line `295` unconditionally builds `scheduleText = 'Added to missed-clip review · due ' + formatDue(nextSrs.intervalDays)` — so a `3/3` perfect attempt with no missed questions still tells the learner **`"Added to missed-clip review · due in 4 days"`**.
  2. Line `37` hardcodes `<h1>Good listening!</h1>` instead of `"Perfect listening!"` when `missedCount === 0`.
  3. Line `55` always renders the `Missed (0)` tab button; tapping it switches to a completely blank transcript pane with zero empty-state copy.
- **Evidence:** Verified in Node with `ATTEMPT.missedQuestionIds = []`: `scoreText: '3/3'`, `missedBtn: 'Missed (0)'`, `scheduleText: 'Added to missed-clip review · due in 4 days'`, and `showMissed()` yields `lines: []`.
- **Suggested fix:** Derive `scheduleText` from `missedCount > 0` (`'Added to missed-clip review · due tomorrow'` vs `'Scheduled for review · due ' + formatDue(nextSrs.intervalDays)`), template the heading (`missedCount === 0 ? 'Perfect listening!' : 'Good listening!'`), hide the `Missed (0)` filter when `!hasMissed`, and swap the secondary CTA label to `Next clip` when `!hasMissed`.

---

#### m4 — `TalkToMe` sheet triggers omit `aria-controls`, and `SignIn` / `Profile` dialogs omit the dismissible backdrop scrim
- **Severity:** Minor
- **Section:** Cross-section
- **Location:** `design/TalkToMe.dc.html:37, 54, 62, 92`, `design/SignIn.dc.html:109`, `design/Profile.dc.html:185, 199, 212`
- **What breaks:**
  1. On `TalkToMe.dc.html`, both buttons that open sheets — the Settings button (`:37`, `aria-expanded="{{showSettings}}"`) and `"Give me a topic"` (`:54`, `aria-expanded="{{showTopics}}"`) — omit `aria-controls`, and their dialogs (`:62`, `:92`) have no `id`. Contrast `WritingChoose.dc.html:72, 190` (`aria-controls="filter-sheet"` → `id="filter-sheet"`).
  2. `docs/code-standards.md` §1 (`Sheet`) and §6.4 standardize bottom sheets with a clickable scrim button behind the dialog so tapping outside closes the sheet. `TalkToMe.dc.html:61, 91` and `WritingChoose.dc.html:189` include that scrim button, whereas `SignIn.dc.html:109` (Privacy sheet) and `Profile.dc.html:185, 199, 212` (Privacy, Sign out, Delete account dialogs) use a plain non-interactive `<div>` backdrop with no scrim button.
- **Evidence:** Automated scan of all 7 `role="dialog"` containers and all 28 `aria-expanded` buttons across all 52 `.dc.html` screens.
- **Suggested fix:** Add `id="topics-sheet"` / `id="settings-sheet"` and matching `aria-controls` on `TalkToMe.dc.html:37, 54, 62, 92`, and add the dismissible scrim `<button type="button" onClick="{{closeModal}}" aria-label="Close ...">` behind the non-destructive sheets in `SignIn.dc.html` and `Profile.dc.html` (keeping `Delete account` explicit if desired).

---

#### m5 — `TalkToMeFeedback` free chat reuses a restaurant-ordering correction (`我不要很辣 → 不要太辣`), and `TalkToMeOffline` hardcodes `"5 TURNS KEPT"`
- **Severity:** Minor
- **Section:** Talk To Me
- **Location:** `design/TalkToMeFeedback.dc.html:151-154, 167`, `design/TalkToMeLive.dc.html:180-189, 229`, `design/TalkToMeOffline.dc.html:54`
- **What breaks:**
  1. `TalkToMeFeedback` splits `TAKEAWAYS` between `free` (*"you talked about your weekend meal"*) and `dining` (*"you ordered food"*), but shares one `FIXES` list across both modes. In `free` mode (`TOPIC_ID = null`, the default), `TalkToMeLive`'s 小雅 asks about a past meal (`那家饭馆的菜辣不辣？`) and its own free-chat help suggests `不太辣，我们只喝了水。` (`:229`). Yet `TalkToMeFeedback` (`:167`) shows `fix2: 我不要很辣 → 不要太辣` (*"Use 太 after 不要 for 'not too spicy'"*), which is an imperative ordering request ("don't make it too spicy") carried over from the `dining` scenario rather than a natural answer about how spicy a past restaurant meal was (`不太辣`).
  2. `TalkToMeOffline.dc.html:54` hardcodes `LAST SAVED TURN · 5 TURNS KEPT` regardless of the 3-turn `TalkToMeLive` transcript (or fixture state).
- **Evidence:**
  ```js
  // design/TalkToMeFeedback.dc.html:167
  { id: 'fix2', wrongZh: '我不要很辣', wrongPy: 'wǒ búyào hěn là', rightZh: '不要太辣', rightPy: 'búyào tài là', note: 'Use 太 (tài, too) after 不要 (búyào) for "not too spicy".', grammarId: 'G1-015' }
  ```
- **Suggested fix:** Key `fix2` by `modeKey` (use `不太辣` / `那家菜不很辣 → 那家菜不太辣` for `free`, keeping `不要太辣` for `dining`), and drive the kept-turn count in `TalkToMeOffline.dc.html:54` from a top-level fixture constant matching the transcript.

---

#### m6 — `TestMe` vs `TestMeSpeaking*` disagree on the HSK 7–9 speaking title, and `TestMeSpeakingFeedback` hardcodes `"15 items"`
- **Severity:** Minor
- **Section:** Test Me
- **Location:** `design/TestMe.dc.html:489`, `design/TestMeSpeaking.dc.html:270`, `design/TestMeSpeakingPicture.dc.html:389`, `design/TestMeSpeakingQuestions.dc.html:291`, `design/TestMeSpeakingFeedback.dc.html:28, 236`
- **What breaks:**
  1. On `TestMe.dc.html:489`, level 7 renders **`"HSK 7–9 Speaking"`** (matching the official fact that speaking is part of the main HSK 7–9 exam rather than a separate "HSK Speaking 7–9" test), whereas all four `TestMeSpeaking*.dc.html` screens compute `'HSK Speaking ' + (SPEAKING_LEVEL === 7 ? '7–9' : SPEAKING_LEVEL)` → **`"HSK Speaking 7–9"`**.
  2. `TestMeSpeakingFeedback.dc.html:28` hardcodes `{{speakingLabel}} · 15 items · 3 parts`, which is accurate only for HSK 3 (8 + 5 + 2 = 15 items) and would misstate item counts if `SPEAKING_LEVEL` is changed to 4–7–9 (HSK 7–9 has 5 speaking items).
- **Evidence:** Verified in Node at `level = 7` / `SPEAKING_LEVEL = 7`: `TestMe.dc.html` outputs `spkTitle: "HSK 7–9 Speaking"` while all four `TestMeSpeaking*` screens output `speakingLabel: "HSK Speaking 7–9"`, and `TestMeSpeakingFeedback.dc.html:28` prints `HSK Speaking 7–9 · 15 items · 3 parts`.
- **Suggested fix:** Use the same helper (`SPEAKING_LEVEL === 7 ? 'HSK 7–9 Speaking' : ('HSK Speaking ' + SPEAKING_LEVEL)`) across `TestMe` and `TestMeSpeaking*`, and derive the item/part count on `TestMeSpeakingFeedback.dc.html:28` from `SPEAKING_BLUEPRINTS` or a fixture-linked summary.

---

#### m7 — `TestMeWritingFeedback` still throws `Error: Unknown mock section: W` at load if `LAST_MOCK` has no `'W'` section (Round-5 `m6` carry-over)
- **Severity:** Minor
- **Section:** Test Me
- **Location:** `design/TestMeWritingFeedback.dc.html:153`
- **What breaks:** Round-5 `m6` fixed the hardcoded `"HSK 3 · Photo sentence"` tab label, but top-level line `153` (`var WRITING_SCORE = mockSectionById('W').score;`) still throws an uncaught `Error: Unknown mock section: W` at script evaluation if `LAST_MOCK` is an HSK 1 attempt (which has only `L` and `R` sections), with neither a fallback guard nor a Writing-only precondition comment.
- **Evidence:** Verified in Node: evaluating `design/TestMeWritingFeedback.dc.html` with an HSK 1 `LAST_MOCK` (`sections: [L, R]`) throws `Error: Unknown mock section: W`.
- **Suggested fix:** Look up `'W'` safely (`var writingSec = LAST_MOCK.sections.find(function (s) { return s.id === 'W'; }); var WRITING_SCORE = writingSec ? writingSec.score : null;`) or document the `level >= 2` precondition explicitly alongside the fixture.

---

## Round-6 Summary by Section and Severity

| Section | Critical | Major | Minor | Total |
|---|---:|---:|---:|---:|
| **Account & Home** | 0 | 0 | 0 | **0** |
| **Vocabulary** | 0 | 1 (`M3`) | 1 (`m2`) | **2** |
| **Writing** | 0 | 0 | 0 | **0** |
| **Listening** | 0 | 0 | 1 (`m3`) | **1** |
| **Talk To Me** | 0 | 1 (`M2`) | 1 (`m5`) | **2** |
| **Test Me** | 0 | 1 (`M1`) | 2 (`m6`, `m7`) | **3** |
| **Cross-section** | 0 | 0 | 2 (`m1`, `m4`) | **2** |
| **Total** | **0** | **3** | **7** | **10** |

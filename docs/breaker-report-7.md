# Breaker Report — Round 7

Adversarial review of the Chinese-learning app after commits `9c8e64c` (Round-6 fixes, Word Quiz SRS rule in `docs/srs.md`, Talk To Me free-chat opening + rotating conversation starters), `cfa40f9` (Talk To Me settings lock-hint stacking, sheet `aria-controls`, mode-keyed feedback fixes, data-driven offline turn count, `canvas.json` tidy), `3b9a093` (Code-quality round 8 report, `docs/code-standards.md` §6 rules 6–8, single round-completion quiz schedule trigger), and `31b629b` (Code-quality round 8 fixes: `canCycle` starter guard, `topicById` throwing lookup, `FEEDBACK_BY_MODE`, `ELAPSED_SEC` + `formatDuration`, `QUIZ_DIRECTION`, score-tiered quiz results heading, shared `SPEAKING_PARTS`, aligned specs) against `data/hsk/2025/` (`hsk1.json`–`hsk7-9.json`, `characters.json`, `grammar.json`, `levels.json`), `docs/hsk-exam-format.md`, `docs/srs.md`, `docs/code-standards.md`, and all seven section specs (`docs/account.md`, `docs/vocabulary.md`, `docs/writing.md`, `docs/listening.md`, `docs/talk-to-me.md`, `docs/test-me.md`, `docs/test-me-speaking.md`).

**Round-6 disposition:** 10 Fixed · 0 Partly fixed · 0 Not fixed / Regressed (10 total).
**Round-7 new findings:** **0 Critical · 0 Major · 6 Minor** (6 total).

**Checks that passed cleanly:**
- **Tooling, links, and structural sweep:** `python3 scripts/dc_check.py design/*.dc.html` (all 52 screens) and `python3 scripts/passrule.py --check` exit 0 with zero missing bindings, zero unused keys, zero `undefined`/`NaN` leaks across all 52 `renderVals()` outputs, zero dead `.dc.html` links, a 52-to-52 match with `design/canvas.json` (`boards` and `order`), zero `<button>` elements without `type=`, zero broken `aria-controls` targets, zero explicit tap targets `< 44 px`, and zero `G\d+-\d+` IDs rendered in HTML.
- **Conversation starters (`design/TalkToMeLive.dc.html`):** All 49 starters (7 per level × 7 levels) segment cleanly inside `data/hsk/2025/` levels `1..N` with accurate tone sandhi (`yí`/`yì`/`shuōshuo`/`tántan`). Tested in Node under both synchronous and deferred (batched) `setState` stubs: typing (`75 ms`/char), hold (`3000 ms`), advance + wrap, mute/unmute pause and resume, tap-to-pick mid-typing (appends full question as 小雅's next turn, hides starters, updates `I'm stuck`), initial and live `prefers-reduced-motion` (`3500 ms` whole-starter rotation), topic mode (`TOPIC_ID = 'dining'`) showing no starters and scheduling zero starter timers, and zero timers or `matchMedia` listeners remaining after `componentWillUnmount` (one edge case noted in `m1`, and three minor copy/pinyin polish items in `m2`). Vertical layout on `390 × 844` keeps `.transcript` (`flex-grow: 1; min-height: 0; overflow-y: auto`) at `488 px` (`273 px` with `#help-panel` open) so starters never overlap the transcript or push footer controls off screen; all starter greys (`#615C78`, `#66617C`, `#6B6680`) pass WCAG AA ≥ 4.5:1 across `#F3F0FF → #E1ECFF` (minimums `5.33`, `4.95`, `4.60`).
- **Free chat coherence & grammar IDs:** `TalkToMeLive` opening (`你好！最近怎么样？周末去哪儿玩了？`), `I'm stuck` help, `TalkToMeOffline` (`SAVED_TURNS.free`, 5 turns kept), `TalkToMeFeedback` (`FEEDBACK_BY_MODE.free`: weekend-meal takeaway, `点了两个米饭 → 点了两碗米饭`, `那家饭馆的菜不很辣 → 那家饭馆的菜不太辣`, `G3-082`, `G2-026`, `饭馆`, `菜单`, words `辣`/`菜单`/`碗` preselected + `周末`), and `Vocabulary.dc.html` Saved list (`辣`, `菜单`, `碗`, `提高`) all agree cleanly. `topicById` returns `null` for `null` and throws `Unknown topic: …` in `TalkToMeLive`, `TalkToMeFeedback`, and `TalkToMeOffline`. Every `grammarId` in JS data across all 52 screens exists in `data/hsk/2025/grammar.json` at an appropriate level.
- **HSK Speaking part names (`levels 3, 4–6, 7–9`):** `SPEAKING_PARTS`, `speakingPartsOf`, and `speakingTitleOf` are byte-identical across `TestMe.dc.html` and all four `TestMeSpeaking*.dc.html` screens. Test Me's summary, step navigation (longest pill 21 chars wraps cleanly into 2 lines ≈ `26.4 px` inside `44 px`), `"Next: Part N"` links, and `TestMeSpeakingFeedback`'s `PART_CHECKS` labels agree at levels `3`, `4`–`6`, and `7` (`HSK 7–9 Speaking`); levels `1`–`2` throw cleanly on `TestMeSpeaking*` and show `"No speaking test at HSK 1/2"` on `TestMe` (minor styling/fixture details in `m5`).
- **Word Quiz & Results:** Switching direction on Questions 1, 7, and 15 always queues for the next question (or next round on Q15) without revealing the current prompt's answer; `QUIZ_DIRECTION = 'en-zh'` starts in `EN → 中文`. `VocabularyQuizResults` renders the right heading and schedule line across `15/15` (`Clean sweep!`, *"Practice only — your review schedule stays the same."*), `11/15` & `9/15` (`Nice work!`, *"Practice only — correct words stay on schedule; missed words are due today."*), `8/15` (`Round complete`), and `0/15` (`Round complete`, *"Practice only — missed words are due today."*), matching `docs/srs.md:53` and `docs/vocabulary.md:121-127, 234` (one Q15 note clarity detail in `m3`).
- **Older regressions & shared facts:** `ListeningQuiz` resets `examPlayNum` and `examDone` on `goNext`; `VocabularyReview` keeps retried `Again` cards fixed at `Tomorrow` on all four rating buttons; `ListeningReview` maps every missed question (`Q1`–`Q3`) to its evidence lines; `ProfileLevels` `cancelFocus` clears `focusLevel` without trapping; pass-rule wording at HSK 5–6 (`App benchmark`, `180 / 300 (no official pass)`, `Benchmark ≥ 180`, `N pts to benchmark`, `Benchmark met`) and HSK 7–9 (`Result`, `Band only`, `Band estimate`, `/ 100 mean`) matches across all screens. Shared facts agree everywhere: Maya, HSK 3, `highest_unlocked_level = 3`, last mock `168 / 300` (`L 63 · R 57 · W 48`), Vocabulary `516 / 1,000` (`420 mastered`, `96 learning`), Saved list `辣, 菜单, 碗, 提高`.

---

## Round-6 Findings Status

| Round-6 ID | Severity | Section | Status | Verification Evidence |
|---|---|---|---|---|
| **M1** | Major | Test Me | **Fixed** | `design/TalkToMeMicDenied.dc.html:70-86, 187-195` replaces `RETURN_TO` with `MIC_ORIGIN` + `MIC_ORIGINS` (throws on unknown origin). Verified in Node: `'speaking'` outputs `backHref: 'TestMe.dc.html'`, `retryHref: 'TestMeSpeaking.dc.html'`, `backLabel: 'Back to Test Me'`, `headerTitle: 'HSK Speaking'`; `'talk'` routes to `TalkToMe.dc.html` / `TalkToMeLive.dc.html`. Specs updated in `docs/talk-to-me.md:60, 131-134` and `docs/test-me-speaking.md:21, 28`. |
| **M2** | Major | Talk To Me | **Fixed** | `design/TalkToMe.dc.html:110-121, 348-349` renders a compact `Locked` badge on the level row and stacks `lockHintText` onto a full-width second line (`line-height: 1.35`) inside the scrollable settings sheet. Verified in Node for HSK 4 and HSK 5. |
| **M3** | Major | Vocabulary | **Fixed** | `design/Vocabulary.dc.html:86, 88, 102, 123, 134` adds `.v-scroll` with `overflow-y: auto; padding-bottom: 4px` to the Today container and `flex-shrink: 0` on all four cards so opening `hasLockedNotice` scrolls cleanly without clipping the progress card. |
| **m1** | Minor | Cross-section | **Fixed** | `docs/srs.md:53` documents the Vocabulary Word Quiz pull-forward rule (single round-completion trigger, `dueAt = now` on miss, SRS fields untouched, mid-round exit writes nothing), aligned with `docs/vocabulary.md:121-127, 234`; `design/VocabularyQuizResults.dc.html:83, 167-171` prints `"Practice only — your review schedule stays the same."` on `15/15` without repeating it in the `"No missed words"` card. |
| **m2** | Minor | Vocabulary | **Fixed** | `design/VocabularyQuiz.dc.html:358-363` keeps the Q15 pill highlight bound to `activeDir` (`isShownZhToEn`), displays the next-round status note, and adds the `QUIZ_DIRECTION` session fixture (`:136`). (See Round-7 `m3` for naming the queued direction in the Q15 note.) |
| **m3** | Minor | Listening | **Fixed** | `design/ListeningReview.dc.html:37, 44-46, 56-60, 107, 265-267, 300, 304-306, 361-372` hides the missed badge and `All / Missed` tabs (`toolbarCols: 1`) on `0` missed (`3/3`), renders `"Perfect listening!"` and `"Scheduled for review · due in 4 days"`, guards `showMissed`, and swaps the secondary CTA label to `"Next clip"`. Verified in Node with `missedQuestionIds: []`. |
| **m4** | Minor | Cross-section | **Fixed** | `design/TalkToMe.dc.html:37, 54, 62, 92` wires `aria-controls="settings-sheet"` / `aria-controls="topics-sheet"` to matching dialog IDs; `design/SignIn.dc.html:110` and `design/Profile.dc.html:186, 201` add full-bleed dismissible backdrop scrim buttons behind Privacy and Sign-out sheets (intentionally omitting scrim on destructive Delete account confirmation per `docs/account.md:24, 189`). |
| **m5** | Minor | Talk To Me | **Fixed** | `design/TalkToMeFeedback.dc.html:165-208` keys the entire payload by mode (`FEEDBACK_BY_MODE[MODE_KEY]`), using `那家饭馆的菜不很辣 → 那家饭馆的菜不太辣` (`G1-015`) in free chat; `design/TalkToMeOffline.dc.html:100-115, 213-227` derives `keptTurnsText`, last saved turn, and `canViewFeedback` from `SAVED_TURNS[MODE_KEY]`. |
| **m6** | Minor | Test Me | **Fixed** | Byte-identical `speakingTitleOf(level)` in `TestMe.dc.html:454-456` and all four `TestMeSpeaking*.dc.html` screens produces `"HSK 7–9 Speaking"` at level 7; `design/TestMeSpeakingFeedback.dc.html:28` removes the hardcoded `"15 items · 3 parts"` from the header. |
| **m7** | Minor | Test Me | **Fixed** | `design/TestMeWritingFeedback.dc.html:153` and `docs/test-me.md:136, 318` document the `LAST_MOCK` `'W'` section precondition guarded by `hasWriting` on `TestMeMockResults.dc.html`. |

---

## Round-7 Findings

### Critical

None.

---

### Major

None.

---

### Minor

#### m1 — `TalkToMeLive` freezes a truncated starter with caret visible and hidden pinyin/English for 3.5 s if `prefers-reduced-motion` turns on while muted and the learner then unmutes
- **Severity:** Minor
- **Section:** Talk To Me
- **Location:** `design/TalkToMeLive.dc.html:492-503, 521-522, 555-557`
- **What breaks:** When `prefers-reduced-motion: reduce` activates while the learner is muted mid-typing (for example at `typedLen = 3`), `onMotionChange` updates `this.reducedMotion = true` and returns early because `!canCycle(self.state)` (`:494`). When the learner later unmutes, `componentDidUpdate` sees `canCycle(this.state) === true` and calls `scheduleStarterTick(this.state)`, which schedules the `3500 ms` (`STARTER_REDUCED_MS`) reduced-motion wait while leaving `this.state.typedLen` at `3`. Because `renderVals()` (`:555-557`) computes `starterComplete`, `starterZh`, and `showCaret` solely from `st.typedLen` without checking `this.reducedMotion`, the screen displays a cut-off 3-character fragment (`"说说你"`), renders the typing caret element (`showCaret: true`), and leaves pinyin and English invisible (`starterSubOpacity: 0`) for 3.5 seconds under reduced motion.
- **Evidence:** Verified in Node with both synchronous and deferred `setState` stubs: mount (`reducedMotion: false`) → advance `150 ms` (`typedLen: 3`) → `toggleMute()` → `matchMedia` change `{ matches: true }` → `toggleMute()` yields:
  ```js
  { reducedMotion: true, typedLen: 3, starterZh: '说说你', showCaret: true, starterSubOpacity: 0, timerDelayMs: 3500 }
  ```
- **Suggested fix:** Derive completion in `renderVals()` as `var starterComplete = this.reducedMotion || st.typedLen >= currentStarter.zh.length;` and `var starterZh = starterComplete ? currentStarter.zh : currentStarter.zh.slice(0, st.typedLen);` (or snap `typedLen` to `currentStarter.zh.length` when `this.reducedMotion` becomes true even while muted).

---

#### m2 — `CONVERSATION_STARTERS` has one pleonastic HSK 2 phrase (`每天晚上经常`), one inconsistent `关系` tone (`guānxi` vs `guānxì`), and a verbatim duplicate starter across HSK 2 and HSK 3
- **Severity:** Minor
- **Section:** Talk To Me
- **Location:** `design/TalkToMeLive.dc.html:252, 256, 262, 291, 299`
- **What breaks:**
  1. **`s2_5` (`:256`):** `你每天晚上经常做什么？` (*Nǐ měitiān wǎnshang jīngcháng zuò shénme?*) pairs `每天晚上` ("every evening") with `经常` ("often") in the same clause, which is redundant/awkward in Mandarin (natural: `你晚上经常做什么？` or `你每天晚上都做什么？`).
  2. **`s7_3` (`:299`) vs `s6_4` (`:291`):** `关系` is tone-marked `guānxì` (4th tone, matching `data/hsk/2025/hsk3.json`) in `s6_4`, but `rénjì guānxi` (neutral tone) in `s7_3`.
  3. **`s2_1` (`:252`) vs `s3_2` (`:262`):** Both HSK 2 and HSK 3 repeat the exact same sentence `介绍一下你的家。` (*Jièshào yíxià nǐ de jiā.*), glossed `"Describe your home."` at HSK 2 and `"Describe your house."` at HSK 3 (`家` is "home/family" rather than specifically "house").
- **Evidence:** Automated segmentation and pinyin alignment of all 49 starters against `data/hsk/2025/hsk1.json`–`hsk7-9.json` confirmed every word falls within levels `1..N`, flagging only `关系` (`['guānxì']` vs `guānxi` in `s7_3`) and manual Chinese/English review caught `s2_5` and the `s2_1`/`s3_2` duplication.
- **Suggested fix:** Change `s2_5` to `你晚上经常做什么？` (*Nǐ wǎnshang jīngcháng zuò shénme?*); align `s7_3` to `rénjì guānxì` (matching `s6_4` and `hsk3.json`); replace `s2_1` with a distinct HSK 1–2 starter (e.g., `介绍一下你的好朋友。` *Jièshào yíxià nǐ de hǎo péngyou.* — `"Tell me about a close friend."`) and gloss `s3_2` as `"Describe your home."`.

---

#### m3 — `VocabularyQuiz` Question 15 status banner (`"Applies to your next round"`) omits which direction is queued while the toggle pill remains on the active direction
- **Severity:** Minor
- **Section:** Vocabulary
- **Location:** `design/VocabularyQuiz.dc.html:358-363`
- **What breaks:** On Questions 1–14, tapping the inactive direction moves the white highlight to `nextDir` and displays `"Switches to EN → 中文 from next question"` (or `"Switches to 中文 → EN from next question"`). On Question 15 (`isLast === true`), `isShownZhToEn` keeps the active pill highlighted (`activeDir`) and `pendingDirNote` shows only `"Applies to your next round"` — without naming the direction (`EN → 中文` or `中文 → EN`). Because neither the pill nor the banner names the queued direction, a learner checking the banner on Q15 cannot tell which direction will start the next round.
- **Evidence:** Verified in Node at `idx = 14`, `activeDir = 'zh-en'`: calling `pickEnToZh()` yields `{ isShownZhToEn: true, isShownEnToZh: false, hasPendingDir: true, pendingDirNote: 'Applies to your next round' }`.
- **Suggested fix:** Include the queued direction in the Q15 note: `(isNextZhToEn ? '中文 → EN' : 'EN → 中文') + ' applies to your next round'`.

---

#### m4 — `ListeningReview` still shows `"Good listening!"` on `0/3` or `1/3`, and its `3/3` `"Next clip"` CTA links back to `Listening.dc.html`
- **Severity:** Minor
- **Section:** Listening
- **Location:** `design/ListeningReview.dc.html:107, 361, 372`
- **What breaks:**
  1. Line `361` uses `resultHeading: hasMissed ? 'Good listening!' : 'Perfect listening!'`, so a learner who gets `0/3` (`0%`) or `1/3` (`33%`) is still greeted with `"Good listening!"` (compare `VocabularyQuizResults.dc.html:161-163`, which switches to a neutral `"Round complete"` heading below 60%).
  2. When `hasMissed === false` (`3/3`), `secondaryCtaLabel` (`:372`) swaps from `"All clips"` to `"Next clip"`, yet line `107` keeps `<a href="Listening.dc.html">` (the clip list) instead of a clip player screen.
- **Evidence:** Verified in Node with `ATTEMPT.missedQuestionIds = ['q1', 'q2', 'q3']`: `renderVals()` outputs `{ scoreText: '0/3', scorePct: '0%', resultHeading: 'Good listening!' }`. With `missedQuestionIds = []`: `secondaryCtaLabel: 'Next clip'` on `<a href="Listening.dc.html">`.
- **Suggested fix:** Tier `resultHeading` by score (`!hasMissed ? 'Perfect listening!' : (score * 2 >= totalQ ? 'Good listening!' : 'Listening review')`), and either link `"Next clip"` to `ListeningPlayer.dc.html` (standing in for the next clip) or keep `"All clips"` when linking to `Listening.dc.html`.

---

#### m5 — `TestMeSpeaking*` step-navigation pills have a 2 px height mismatch (`44 px` vs `46 px`), and card headings stay hardcoded to HSK 3 Chinese when `SPEAKING_LEVEL` is `4`–`7`
- **Severity:** Minor
- **Section:** Test Me
- **Location:** `design/TestMeSpeaking.dc.html:38-40, 45, 48`, `design/TestMeSpeakingPicture.dc.html:38-40, 45`, `design/TestMeSpeakingQuestions.dc.html:38-40, 45`
- **What breaks:**
  1. In all three step-navigation bars, the active `<span aria-current="step">` has `height: 44px` with no border (`44 px` rendered), whereas the inactive `<a>` pills have `height: 44px; border: 1px solid ...` without `box-sizing: border-box` (`46 px` rendered), making the active pill 2 px shorter than its neighbours.
  2. When `SPEAKING_LEVEL` is set to `4`–`6` or `7`, `SPEAKING_PARTS` updates the step-navigation pills and `Next: Part N` button (`1 · Listen & retell`, `1 · Role task`, `2 · Listen & answer`, `3 · Opinion`), while line `45` of each screen directly underneath still hardcodes the HSK 3 Chinese part names (`第一部分 · 听后重复`, `第二部分 · 看图说话`, `第三部分 · 回答问题`, plus `"Listen, then repeat after the beep."` at `TestMeSpeaking.dc.html:48`), visibly contradicting the step nav above.
- **Evidence:** Verified in Node at `SPEAKING_LEVEL = 7`: `TestMeSpeaking.dc.html` outputs `part1Nav: '1 · Role task'` and `nextPartLabel: 'Next: Part 2 · Listen & answer →'` directly above hardcoded `第一部分 · 听后重复`.
- **Suggested fix:** Add `box-sizing: border-box` to the three nav pills on `TestMeSpeaking`, `TestMeSpeakingPicture`, and `TestMeSpeakingQuestions`, and derive the Chinese part heading from `SPEAKING_LEVEL` (or document beside `SPEAKING_LEVEL` that the task card body is an HSK 3 prototype fixture).

---

#### m6 — Two stale spec/standard references remain after earlier moves and wording updates
- **Severity:** Minor
- **Section:** Cross-section
- **Location:** `docs/code-standards.md:24`, `docs/vocabulary.md:240`
- **What breaks:**
  1. `docs/code-standards.md:24` (`countdown`) still cites `docs/talk-to-me.md` for HSK Speaking's per-item warning thresholds (*"and the per-item thresholds in `docs/talk-to-me.md` for HSK Speaking"*); HSK Speaking and its thresholds moved to `docs/test-me-speaking.md` §1 (`:14-16`), and `docs/talk-to-me.md` no longer contains them.
  2. `docs/vocabulary.md:240` (§7) still quotes the superseded lock wording `("Pass the HSK N mock to unlock")`, whereas `Vocabulary.dc.html` and `docs/vocabulary.md:151` use the shared `lockHint` (`"Score 180 / 300 on the HSK 3 mock to unlock HSK 4"` / `"Unlocks after HSK 4"` — avoiding `"Pass"` for HSK 5–6 which have no official pass line).
- **Evidence:** Direct inspection of `docs/code-standards.md:24`, `docs/talk-to-me.md`, `docs/test-me-speaking.md:14-16`, and `docs/vocabulary.md:151, 240`.
- **Suggested fix:** Point `docs/code-standards.md:24` to `docs/test-me-speaking.md`, and update `docs/vocabulary.md:240` to reference `lockHint` (matching `:151`).

---

## Round-7 Summary by Section and Severity

| Section | Critical | Major | Minor | Total |
|---|---:|---:|---:|---:|
| **Account & Home** | 0 | 0 | 0 | **0** |
| **Vocabulary** | 0 | 0 | 1 (`m3`) | **1** |
| **Writing** | 0 | 0 | 0 | **0** |
| **Listening** | 0 | 0 | 1 (`m4`) | **1** |
| **Talk To Me** | 0 | 0 | 2 (`m1`, `m2`) | **2** |
| **Test Me** | 0 | 0 | 1 (`m5`) | **1** |
| **Cross-section** | 0 | 0 | 1 (`m6`) | **1** |
| **Total** | **0** | **0** | **6** | **6** |

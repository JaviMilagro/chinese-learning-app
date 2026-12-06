# Breaker Report — Round 8 (design round 9)

Adversarial review of the Chinese-learning app after commits `ccf7587` (Round 9: every pick carried through `readSession` / `writeSession` / `watchSession`, real HSK 1–3 content in every section), `bc911a6` (C31: stale hand copies removed, sync check fails on them) and `656c849` (code-quality round 9 fixes: one master for levels, SRS and formatters; sync script hardened), against `data/hsk/2025/` (`hsk1.json`–`hsk7-9.json`, `characters.json`, `grammar.json`), `docs/hsk-exam-format.md`, `docs/pipeline.md` step 3, `docs/code-standards.md` §6 rules 1, 2 and 7, and the six section specs (`docs/listening.md`, `vocabulary.md`, `writing.md`, `test-me.md`, `test-me-speaking.md`, `talk-to-me.md`).

**Method.** Every flow was walked as a learner in Node: each screen's `<script type="text/x-dc" data-dc-script>` was loaded with a stub `DCLogic` (constructor sets props and state, `setState` merges synchronously and calls `componentDidUpdate`), a fake `window.localStorage` and `window.addEventListener`, and fake timers. Picks were made by calling the real handlers the hub returns from `renderVals()` (`levels[i].pick`, `clips[i].pick`, `startQuick`, `startMock`, …), and the next screen was constructed on the storage those handlers wrote. Each hub was walked at HSK 1, HSK 2 and HSK 3 with the first, a middle and the last item of every list. The files under review changed while I worked (the coordinator was fixing C32–C34); every finding below was re-run on the final state of the files.

**Round-7 disposition:** 5 Fixed · 1 Partly fixed · 0 Not fixed / Regressed (6 total).
**Round-8 new findings:** **0 Critical · 6 Major · 8 Minor** (14 total).

**Checks that passed cleanly:**
- **Tooling.** `python3 scripts/dc_check.py design/*.dc.html` prints `ok` for all 52 screens with no missing bindings or unused keys. `python3 scripts/passrule.py --check design/*.dc.html` exits 0 (no drift, no second declaration of a shared unit).
- **Screens opened on their own and with garbage in storage.** All 52 screens render with empty storage and with each of 18 garbage values (`{not json`, `"x"`, `null`, `0`, `-1`, `99`, `'3'`, `3.5`, `{}`, `[]`, `true`, `NaN`, `{level:'x'}`, an unknown topic id, `__proto__`, out-of-range quiz results, …) written to all 13 handoff keys at once, with no exception and no `undefined` / `NaN` / `[object …]` in any `renderVals()` output. A second pass of key-specific values (`'constructor'`, `'toString'`, `'hasOwnProperty'`, `2.5`, `'MINI'`, `15`, a topic from another level, a word at the wrong level, duplicate or fractional missed indices) also passed everywhere except one case (`m8`).
- **Live handoff.** For 42 screen/key pairs (every screen that calls `watchSession`), changing the key while the screen is mounted and firing a `storage` event moves the screen from HSK 3 to HSK 1 (or to the HSK 1 clip).
- **Listening, every clip at every level.** HSK 1 (`在饭店`, `今天的天气`, `买水果`), HSK 2 (`坐地铁`, `问路`, `坐飞机去旅游`) and HSK 3 (`在咖啡店`, `在办公室`, `去上海的火车`): Player, Quiz and Review all show the picked clip and its level (`LISTEN · HSK 1`, `QUESTIONS · HSK 1`, `REVIEW · HSK 1`, …). Practice playback runs to `Clip finished` on its silent timer with `audio: null`. Exam conditions go `Playing… 1 of 2 → Pause before play 2 of 2… → Playing… 2 of 2 → 2 of 2 played` at HSK 1–3. No interval is left running after unmount. Every `evidenceRange` slices exactly the quoted phrase (for example `[4, 9]` → `我要一杯水`), and Review highlights it. The Review line replay falls back to its timer and resets. Quiz options show pinyin at HSK 1–2 and none at HSK 3.
- **Vocabulary, every flow at every level.** Learn (`HSK N NEW WORDS`, the level's five words), Learn → Review → Summary (`All 5 HSK N words reviewed!`, ratings handed over through `vocabulary.reviewSession`), Summary → Learn, Quiz (10 / 12 / 15 questions) → Results (missed indices handed over through `vocabulary.quizResult`) → Play again, Browse (first, middle and last word of 13 / 13 / 25 open as a `1 / 1` word card), Saved rows and the saved deck. The gap-fill exam mode shows pinyin above the sentence and bank at HSK 1–2 and none at HSK 3.
- **Writing level and character.** Quick start, WritingChoose (first, middle and last character of the HSK 1, 2 and 3 pools), WritingReview (due and upcoming) and Summary → Practise tricky all carry `writing.level` and `writing.char` into Trace and Recall (`TRACE · HSK 1`, the picked character, its pinyin, example word and recall sentence). WritingSentence shows `喜欢`/`天气` with pinyin at HSK 1, `一起`/`因为` with pinyin at HSK 2, and `安静`/`决定` without pinyin at HSK 3.
- **Talk To Me, every level.** Free chat and the first, middle and last topic at HSK 1 (6 topics), HSK 2 (6) and HSK 3 (8). Live, Offline and Feedback all agree on the level, the topic and the opener (`你好！你今天忙吗？`, `你好！今天天气不错，你准备做什么？`, `你好！最近怎么样？周末去哪儿玩了？`). An uncatalogued or other-level topic id falls back to free chat.
- **Test Me routing and exam fidelity.** For HSK 1, 2 and 3, full and mini, the mock follows `TESTME_MOCK_FLOWS` screen by screen from the Intro to Results, with no dead link. Intro totals match the blueprint (`40 questions · ~35 min`, `60 · ~55`, `70 · ~78`; mini `12 · ~10`, `17 · ~15`, `20 · ~20`). Section order is L → transfer → R → W. Full-mock item numbers are continuous inside each section (HSK 1: 21–25, 26–30, 31–35, 36; HSK 2: 26–30, 31–35, 36–40, 46, 56–60; HSK 3: 31–35, 41–45, 57–58, 61–65, 66–70). Pinyin is above every printed word at HSK 1–2 and appears at HSK 3 only above the W1 gap. Listening plays twice. Every A–F bank has exactly one spare. No English appears in mock items, and no HSK 4 item can be reached (levels above 3 now fall back to the profile level). Quick Quiz carries level and size (`1 / 5`, `1 / 20`). HSK Speaking shows the "No speaking test at HSK 1 / HSK 2" card at HSK 1–2 and `HSK Speaking 3` at HSK 3.
- **Every button.** Every handler in every `renderVals()` (top level and list items) was called on all 52 screens at HSK 1, 2 and 3 with timers flushed. No reachable state throws, and none shows `undefined` / `NaN`. The two handlers that throw when called out of turn (`TestMeQuiz.nextQ` after the last question, `VocabularyReview` rating and play buttons after the last card) are hidden at that point by `canNextLocal` / `isNotDone`.
- **New Chinese, level.** Every line was segmented against `data/hsk/2025/` (maximum match over all levels) and checked word by word against its level: 9 Listening clips (lines, questions, Chinese options), the Vocabulary catalogue examples and notes, review sentences and all 148 quiz options, the 44 Writing characters' sentences and example words, the Writing sentence models, the 20 Talk To Me topics with their openers and the three free-chat openers, and every Test Me mock and Quick Quiz item, including the `docs/test-me.md` §9.2 audio scripts and the HSK 3 monologue. Every word is at or below its level except `贵姓` (`m6`). The only other flags were segmentation artefacts (`不下`, `十分`, `就是`, `天下`).
- **New Chinese, pinyin and tone changes.** All 162 `{ py, zh }` token pairs in the screens match `data/hsk/2025/` apart from the expected tone changes (`bú`, `yì`) and neutral tones (`guo`, `qiánmian`). A scan of every pinyin string for `不`/`一` sandhi found no error. A manual read of all the new lines found correct `yí gè`, `yì bēi`, `bú guì`, `búcuò`, `Bù hǎoyìsi`, `shì bu shì`, `zhǎo bu dào`, `shuì bu hǎo`, `yíhuìr` and `búyòng`.
- **Answerability.** Each of the 27 Listening questions is answerable from its own lines, with exactly one right option. The HSK 1–3 reply-match, word-bank, ★-reading and picture-match sets each have one correct letter per item and one spare. The HSK 1 / HSK 2 picture sets (`rain, apple, airplane, tea, cat, book` / `rain, soccer, airplane, coffee, bus, swimming`) match their sentences. The §9.2 scripts answer their questions (`她下午想做什么？` → `看电影`; `他们明天几点见？` → `早上九点`).

---

## Round-7 Findings Status

| Round-7 ID | Severity | Section | Status | Verification Evidence |
|---|---|---|---|---|
| **m1** | Minor | Talk To Me | **Fixed** | `design/TalkToMeLive.dc.html:753` now reads `var starterComplete = this.reducedMotion \|\| st.typedLen >= currentStarter.zh.length;`, so under reduced motion the whole starter shows with its pinyin and English. |
| **m2** | Minor | Talk To Me | **Fixed** | `s2_5` is now `你晚上经常做什么？` (`:385`), `s7_3` uses `rénjì guānxì` (`:428`), and only `s3_2` keeps `介绍一下你的家。`, glossed "Describe your home." (`:391`). |
| **m3** | Minor | Vocabulary | **Fixed** | `design/VocabularyQuiz.dc.html:739` builds the Q15 note as `nextDirLabel + ' applies to your next round'`. |
| **m4** | Minor | Listening | **Fixed** | `design/ListeningReview.dc.html` tiers the heading (`'Perfect listening!'` / `'Good listening!'` when `score * 2 >= totalQ` / `'Listening review'`), and the secondary CTA always reads `All clips`. |
| **m5** | Minor | Test Me | **Partly fixed** | The active step pill now has `box-sizing: border-box` (`design/TestMeSpeaking.dc.html:62`). The Chinese part heading `第一部分 · 听后重复` and `"Listen, then repeat after the beep."` (`:69`, `:72`) are still typed for HSK 3. They can no longer be reached at HSK 4–7 because the Speaking readers now accept only unlocked levels (1–3), so this is closed until HSK 4 unlocks. |
| **m6** | Minor | Cross-section | **Fixed** | `docs/code-standards.md:24` points to `docs/test-me-speaking.md`, and `docs/vocabulary.md` no longer quotes "Pass the HSK N mock to unlock". |

---

## Round-8 Findings

### Critical

None.

---

### Major

#### M1 — The Listening and Talk To Me hubs forget the picked level: every way back lands on HSK 3
- **Severity:** Major
- **Section:** Cross-section (Listening, Talk To Me)
- **Location:** `design/Listening.dc.html:996`, `design/TalkToMe.dc.html:344`
- **How to reproduce:**
  1. Listening → level `HSK 1` → `今天的天气` → Player (`LISTEN · HSK 1`) → `Answer questions (3)` → Quiz → Review (`REVIEW · HSK 1`) → `All clips` (or the back arrow on Player or Review).
  2. Talk To Me → settings `HSK 1` → topic `认识新同学` → Live (`HSK 1`) → back arrow (`TalkToMeLive.dc.html:31`), or Offline → back arrow (`TalkToMeOffline.dc.html:23`).
- **What happens:** `Listening.dc.html` opens with `level: PROFILE_LEVEL` and has no handoff key, so it shows `HSK 3 · ALL CLIPS` (`在咖啡店 / 在办公室 / 去上海的火车`) and "Review missed clips · At the coffee shop". `TalkToMe.dc.html` opens with `level: HIGHEST_UNLOCKED` (not even the profile level) and never reads `talkToMe.session`. In Node, with `{ level: 1, topic: null }` stored, the hub renders `levelLabel: 'HSK 3'` and the HSK 3 topic list. Vocabulary, Writing and Test Me restore their hub level (`vocabulary.level`, `writing.level`, `testMe.level`), so these are the only two hubs that drop the pick.
- **What should happen:** The hub reopens on the level the learner was working at. For Listening, add `listening.level` (written on pick, read and watched by the hub), or derive the hub level from the handed-over clip's `level`. For Talk To Me, start from `ttmSessionFrom(readSession('talkToMe.session')).level`, watch the key, and list the key in each spec.

---

#### M2 — Writing: the session size, the chosen characters and the due-mistake count never reach Trace, Recall or Summary
- **Severity:** Major
- **Section:** Writing
- **Location:** `design/Writing.dc.html:319-325`, `design/WritingTrace.dc.html:267-268, 414`, `design/WritingRecall.dc.html:325-326, 478`, `design/WritingSummary.dc.html:272-305`
- **How to reproduce:**
  1. Writing → `HSK 1` → session size `20` → `Start tracing` → Trace shows `1 / 5`, and Recall shows `1 / 5`.
  2. WritingChoose (`HSK 1`) → `Clear` → pick `儿`, `口`, `女` → `Practise 3 characters` → Trace `女 · 1 / 5` → Recall → `Finish` → Summary `All characters (5)`: `女 好 家 说 写`.
  3. WritingReview (`HSK 2`) → `Practise 2 mistakes` → Trace `1 / 5`.
- **What happens:** The size pick lives only in the hub's state (`pick: function () { self.setState({ size: n }); }`) and is never written. Trace and Recall print the constants `SESSION_POS = 1` / `SESSION_TOTAL = 5`, which carry no `// session fixture` comment (§6 rule 2), whatever the learner picked. `WritingChoose` hands over only the most recent character (`writing.char`), so `儿` and `口` are never practised. `WritingSummary` builds its list from the fixed `SESSION_ITEMS_BY_LEVEL[level]` and only swaps the handed-over character into slot 0 (`:304`). The summary therefore reports `好 家 说 写`, which the learner never picked, and leaves out two of the three they did pick.
- **What should happen:** Hand over the session itself: `writing.session = { level, chars: [...], size }`, written by Quick start (the first `size` characters of the pool, or of the due set), by `Practise N characters` (the picked set), and by `Practise N mistakes` (the due set). Trace and Recall show `pos / chars.length` and step through `chars`. Summary lists exactly those characters. Per §6 rule 2, a destination never ignores a pick.

---

#### M3 — Writing: "Next character" reopens the same character, so a session can never move on
- **Severity:** Major
- **Section:** Writing
- **Location:** `design/WritingRecall.dc.html:99, 363-366`
- **How to reproduce:** Writing → `HSK 1` → `Start tracing` (Trace `学 · 1 / 5`) → `Now from memory` → Recall (`学 · 1 / 5`) → `Next character` → Trace → Recall → `Next character` …
- **What happens:** `Next character` links to `WritingTrace.dc.html` with `onClick="{{keepSession}}"`, and `keepSession` writes the current `writing.char` back. In Node the loop gives `学 1/5 → 学 1/5 → 学 1/5`. The learner can only repeat one character or tap `Finish`. This is a button that does nothing real (pipeline step 3).
- **What should happen:** `Next character` advances to the next character of the handed-over session (see `M2`) and goes to Summary after the last one, with its label changed to `Finish` on the last character.

---

#### M4 — Vocabulary: "Review these" opens the level's fixed due set, not the words just missed
- **Severity:** Major
- **Section:** Vocabulary
- **Location:** `design/VocabularyQuizResults.dc.html:89, 630`, `design/VocabularyReview.dc.html:907, 940`
- **How to reproduce:** Vocabulary → `HSK 3` → `Word quiz · 15 words` → finish the round → Results lists the missed words (by default `坚持`, `行李`, `习惯`, `照顾`) → `Review these`.
- **What happens:** `openReview` writes only `vocabulary.level`, and VocabularyReview builds its queue from `vocabReviewSet(level)`. The review is `HSK 3 REVIEW · 1 / 5` over `地图, 伞, 选择, 解决, 简单`, and none of the four missed words appears. At HSK 1, missing `朋友, 睡觉, 衣服, …` leads to a review of `说话, 饺子, 衣服, 天气, 学习`. `docs/vocabulary.md:125` says Review opens "with those now-due missed words at the front".
- **What should happen:** VocabularyReview reads `vocabulary.quizResult` when it arrives from Results and puts those words (as rating cards, without their gap-fill if they have none) at the front of the queue, or the button is relabelled to say what it opens.

---

#### M5 — Test Me: the Mini Mock score report shows the full mock's part counts
- **Severity:** Major
- **Section:** Test Me
- **Location:** `scripts/units/testme.js:170-246` (`TESTME_LAST_MOCKS[*].parts`), `design/TestMeMockResults.dc.html`
- **How to reproduce:** Test Me → `HSK 1` → `HSK Mock` → `Mini mock` → Start → Intro (`12 questions · ~10 min`) → go through all six screens → Score report.
- **What happens:** The header says `Mini Mock` and the elapsed time changes (`8m 20s`), but the part breakdown is the full mock's: `Listening · pictures 8 / 10`, `Listening · Q&A 7 / 10`, `Reading · matching 8 / 10`, `Reading · gaps & ★ 6 / 10`, which is 40 items for a 12-question mock. The section scores (`75 / 70`, total `145`) are the full mock's too. It is the same at HSK 2 mini (17 questions; parts `12 / 15, 7 / 10, 14 / 20, 4 / 5`) and HSK 3 mini (20 questions; `8 / 10, 11 / 20, 5 / 10`). The fixtures already carry `elapsedMiniSec`, so the screen honours the length pick for the time but not for the counts.
- **What should happen:** Mini-length parts and scores for each level (for example HSK 1 mini: Listening 6, Reading 6), chosen by `testMeReadMockLength()`. This is separate from the known R16 point that answers are not handed over: here the report contradicts the length the learner picked.

---

#### M6 — Test Me: Quick Quiz skill toggles are not handed over, and unticked skills are still served
- **Severity:** Major
- **Section:** Test Me
- **Location:** `design/TestMe.dc.html:670-673` (`startQuiz`), `:776-790` (skills)
- **How to reproduce:** Test Me → `HSK 1` → `Quick Quiz` → untick `Sentences` and `Listening` (`2 of 4 selected`) → `Start 10-question HSK 1 quiz`.
- **What happens:** `startQuiz` writes only `testMe.level` and `testMe.quizSize`. The quiz then runs TestMeQuiz → `Next: Grammar gap-fill` (TestMeFeedback, skill header `Sentences`) → TestMeListen (Listening), so both unticked skills are asked.
- **What should happen:** Hand over `testMe.skills` and skip the screens whose skill is off (and their items inside TestMeQuiz), or remove the toggle until the quiz honours it.

---

### Minor

#### m1 — Vocabulary: two of the five HSK 1 gap-fill sentences have more than one right answer in the shared bank
- **Severity:** Minor
- **Section:** Vocabulary
- **Location:** `scripts/units/vocabulary.js:447, 463` (`VOCAB_REVIEW_BY_LEVEL[1]`)
- **How to reproduce:** Vocabulary → `HSK 1` → Review → switch to the exam gap-fill → card `说话`: `他们正在房间里___。`, then card `衣服`: `妈妈去商店买___。`, bank `A 说话 · B 衣服 · C 饺子 · D 天气 · E 学习 · F 茶`.
- **What happens:** `他们正在房间里学习。` (E) is as correct as `说话` (A). `妈妈去商店买茶 / 饺子。` (F / C) is as correct as `衣服` (B). Each card is checked against one letter, so a correct answer is marked wrong. In the real HSK 1 R3 the five gaps together have one solution, but here each card is shown on its own, so elimination cannot help.
- **What should happen:** Sentences where only the target fits, for example `他在电话里跟妈妈___。` (`说话`, all HSK 1) and `妈妈给我买了一件新___。` (`件` forces `衣服`).

---

#### m2 — Test Me: the HSK 2 Quick Quiz ordering item rejects an equally correct order
- **Severity:** Minor
- **Section:** Test Me
- **Location:** `design/TestMeQuiz.dc.html:465` (HSK 2 `order` item)
- **How to reproduce:** Test Me → `HSK 2` → Quick Quiz → third question, pool `高 · 哥哥 · 我 · 比` → build `我比哥哥高` → `Check word order`.
- **What happens:** Only `['哥哥', '比', '我', '高']` is accepted. `我比哥哥高` ("I am taller than my brother") is grammatical, and the English `My older brother is taller than me.` appears only after answering (`revealEnglish` sits under `{{answered}}`).
- **What should happen:** Show the English meaning before the answer, or accept both orders.

---

#### m3 — Test Me: the Mini Mock listening card mixes mini and full item numbers
- **Severity:** Minor
- **Section:** Test Me
- **Location:** `design/TestMeMockListenText.dc.html:410, 427, 444, 687, 699, 715`
- **How to reproduce:** Test Me → `HSK 1` → `HSK Mock` → `Mini mock` → Start → second screen.
- **What happens:** The card shows `itemRangeText: '第 6'` next to `cardTitle: '第 16 题 · 听句子，回答问题'`, `第 16 题` (`q1Num`) and `第 16 题 · 请选择正确答案`, in a 12-question mock. HSK 2 mini shows `第 6` / `第 16 题` (of 17), and HSK 3 mini shows `第 7` / `第 21 题` (of 20). `cardTitle`, `q1Num` and `header` ignore `miniNum`.
- **What should happen:** Build the title, the question number and the question header from the length-aware number (`miniProgressNum` / `miniNum`) in mini mode.

---

#### m4 — Test Me: each mock skips whole exam parts, and the HSK 2 Writing report grades a part the mock never showed
- **Severity:** Minor
- **Section:** Test Me
- **Location:** `scripts/units/testme.js` (`TESTME_MOCK_FLOWS`), `design/TestMeMockResults.dc.html` (HSK 2 `writingSub`), `design/TestMeWritingFeedback.dc.html` (HSK 2 `Components`)
- **How to reproduce:** Walk the full mock at each level.
- **What happens:** Against `docs/hsk-exam-format.md` §1–3, HSK 1 runs L1 (item 1) and then jumps to L4 (`第 16 题`), skipping L2 (hear a question → printed reply) and L3 (dialogue → picture matching). HSK 2 skips L2 (dialogue → 6 pictures) and W1 (pick the missing component; the flow runs Reading → `书写 第二部分`). HSK 3 opens at `听力 第三部分 · 第 21 题`, skipping L1 (picture matching) and L2. The HSK 2 report still says `Writing · Characters & components review`, and TestMeWritingFeedback at HSK 2 grades a `Components` task (`请`) the learner never saw. `docs/test-me.md` §3.2 lists these types as "Reuses …" / "Planned for HSK 2 W1", so this gap is known on paper, but the mock is presented as a full paper (`40 / 60 / 70 questions`).
- **What should happen:** Build the missing part screens (types 2, 3 and 12 in §3.2), or label the walk-through as a sample of parts and drop W1 from the HSK 2 writing report until it exists.

---

#### m5 — Test Me: the HSK 3 score report's part breakdown accounts for only one third of Reading
- **Severity:** Minor
- **Section:** Test Me
- **Location:** `scripts/units/testme.js:230-235`
- **How to reproduce:** Test Me → `HSK 3` → full mock → Score report → `Part breakdown`.
- **What happens:** Reading scores `57` (about 17 / 30), but the breakdown lists only `Reading · word bank 5 / 10`. R1 (reply match) and R3 (★ reading) are missing, so the parts do not add up. HSK 1 (`15 / 20`, `14 / 20` → `75 / 70`) and HSK 2 (`19 / 25`, `18 / 25` → `76 / 72`) do add up.
- **What should happen:** List all three HSK 3 reading parts, with correct counts that sum to the section score (for example `Reading · reply match 6 / 10`, `word bank 5 / 10`, `★ reading 6 / 10`).

---

#### m6 — New Chinese: one word above its level and four unnatural lines
- **Severity:** Minor
- **Section:** Cross-section (Vocabulary, Talk To Me, Test Me)
- **Location:** `scripts/units/vocabulary.js:235`, `scripts/units/talktome.js:22, 24, 31`, `design/TestMeQuiz.dc.html:477`
- **What happens:**
  1. **HSK 2 `姓` example (`vocabulary.js:235`):** `请问您贵姓？` uses `贵姓`, which is HSK 5 in `hsk5.json`, and the target blank falls inside that word (`贵【姓】`).
  2. **HSK 2 topic `买衣服比颜色` (`talktome.js:22`):** `比` alone does not read as "compare colours" here; the title sounds like "buy clothes, colour comparison".
  3. **HSK 2 topic `家人和帮忙做饭` (`:24`):** joins a noun and a verb phrase with `和`.
  4. **HSK 2 opener `你怎么叫他？` (`:31`):** means "how do you call him over / summon him". The intended "what do you call him?" is `你叫他什么？`.
  5. **HSK 3 Quick Quiz (`TestMeQuiz.dc.html:477`):** `下个星期我决定去图书馆准备考试。` puts `下个星期` before `决定`, so it reads as "next week I decided". The English shows the clash: "Next week I decided to go…".
- **What should happen:** `你姓什么？我姓王。` (all ≤ HSK 2); `买什么颜色的衣服`; `在家帮忙做饭`; `你叫他什么？`; `我决定下个星期去图书馆准备考试。`

---

#### m7 — Listening: four questions carry grammar IDs that do not match their own grammar summary
- **Severity:** Minor
- **Section:** Listening
- **Location:** `scripts/units/listening.js:81, 364, 404, 708`
- **What happens:** `hsk2-way` q1 (`旁边有…`) carries `G2-001` (the suffix `面`). `hsk2-way` q3 (`在……后面`) carries `G2-002` (`左、右`). `hsk3-monologue-train` q1 (`因为……晚二十分钟开`) carries only `G3-012` (measure words such as `班`). `hsk1-rest` q3 (`在 + 地方`) pairs `G1-021` with `G1-008` (question words). These IDs feed grammar mastery tracking (`docs/test-me.md` §5.3), so a missed question would be counted against the wrong point.
- **What should happen:** The ID of the pattern the question tests: `G1-055` alone for q1; `G1-003` (方位名词, which covers `后面`) for q3; `G2-070` (`因为……`) for the train question; `G1-021` alone for `hsk1-rest` q3.

---

#### m8 — Vocabulary: VocabularyLearn crashes on a stored word whose level is an inherited object key
- **Severity:** Minor
- **Section:** Vocabulary
- **Location:** `scripts/units/vocabulary.js:969-970` (`vocabWordPickFrom`)
- **How to reproduce:** Set `localStorage['hskApp.vocabulary.word'] = '{"word":"x","level":"constructor"}'` and open `VocabularyLearn.dc.html`.
- **What happens:** `VOCAB_CATALOG_BY_LEVEL['constructor']` is `Object`, which is truthy, so `.find` throws `VOCAB_CATALOG_BY_LEVEL[val.level].find is not a function` and the screen does not render. Every other reader passed the same test (`listeningClipIdFrom` and `writingCharByKey` already use own-property checks).
- **What should happen:** Validate the level first (`val.level === 1 || val.level === 2 || val.level === 3`, or `Object.prototype.hasOwnProperty.call(VOCAB_CATALOG_BY_LEVEL, val.level)`), and fall back to the daily set.

---

## Round-8 Summary by Section and Severity

| Section | Critical | Major | Minor | Total |
|---|---:|---:|---:|---:|
| **Account & Home** | 0 | 0 | 0 | **0** |
| **Vocabulary** | 0 | 1 (`M4`) | 2 (`m1`, `m8`) | **3** |
| **Writing** | 0 | 2 (`M2`, `M3`) | 0 | **2** |
| **Listening** | 0 | 0 | 1 (`m7`) | **1** |
| **Talk To Me** | 0 | 0 | 0 | **0** |
| **Test Me** | 0 | 2 (`M5`, `M6`) | 4 (`m2`, `m3`, `m4`, `m5`) | **6** |
| **Cross-section** | 0 | 1 (`M1`, Listening + Talk To Me) | 1 (`m6`) | **2** |
| **Total** | **0** | **6** | **8** | **14** |

---

## Coordinator response (fixes applied)

| ID | Status | Fix |
|---|---|---|
| **M1** | Fixed | `listening.level` (written on level pick and clip tap, read and watched by the hub, `listeningLevelFrom`); the Talk To Me launcher opens on `talkToMe.session`'s level, writes it on a settings pick and watches it. |
| **M2** | Fixed | `writing.queue = { level, chars }` from Quick start (size 5/10/20), Choose, Review and Summary; Trace and Recall show `pos / chars.length`; Summary lists exactly the session's characters. `SESSION_POS` / `SESSION_TOTAL` deleted. |
| **M3** | Fixed | Recall's `Next character` hands over the next session character; on the last one it reads `Finish` and goes to Summary. Walked in Node: a 20-character session visits each character once. |
| **M4** | Fixed | `vocabulary.reviewFocus` from `Review these`; Review puts the missed words first as flashcards (no gap-fill), and Summary rebuilds the same set. 便宜, 坚持 and 照顾 got catalogue cards (with example sentences) so every quiz answer can be reviewed. |
| **M5** | Fixed | Each level's last-mock fixture has a `mini` attempt whose parts add up to the mini's items (HSK 1: 3+3 / 3+3); the score report uses it when `testMe.mockLength` is `mini`. |
| **M6** | Fixed | `testMe.skills` is handed over; TestMeQuiz serves only ticked skills' questions and `testMeQuizFlow` skips the grammar or listening screen when its skill is off (Start, Next and Back links follow the flow). |
| **m1** | Fixed | `他在电话里跟妈妈___。` (说话) and `妈妈给我买了一件新___。` (衣服). |
| **m2** | Fixed | The order item now shows its meaning in the instruction ("My older brother is taller than me."). |
| **m3** | Fixed | Card title, question number and header are built from the length-aware number (mini: 第 6 题 of 12). New HSK 1–2 spoken questions will be recorded without a number so they fit both lengths; the recorded HSK 3 Q21 still says 第21题 in the mini (known). |
| **m4** | Fixed (labelled) | The mock intro now says it is a prototype walk-through with one sample screen per part built so far; HSK 2's report and writing feedback no longer grade the components task (W1) the mock never shows. Building the missing part types (§3.2 types 2, 3, 12) is open. |
| **m5** | Fixed | HSK 3 lists reply match 6/10, word bank 5/10, ★ reading 6/10 (17/30). |
| **m6** | Fixed | 你姓什么？; 买什么颜色的衣服; 在家帮忙做饭; 你叫他什么？; 我决定下个星期去图书馆准备考试。 |
| **m7** | Fixed | `hsk1-rest` q3 `G1-021`; `hsk2-way` q1 `G1-055`, q3 `G1-003` + `G2-001` (后面 uses the 面 suffix); train q1 `G2-070`. |
| **m8** | Fixed | `vocabWordPickFrom` checks the level with `hasOwnProperty`. |

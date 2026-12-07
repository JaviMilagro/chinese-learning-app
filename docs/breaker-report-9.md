# Breaker Report — Round 9 (design round 9b)

Adversarial review of the Chinese-learning app at `0b627d5` (one app-wide level: every level pick goes through `writeProfileLevel`), on top of `c8891e0` (ElevenLabs recordings on every Listen button at HSK 1–3, HSK 1–2 content in every section, round 9b review fixes), against `data/hsk/2025/`, `assets/audio/README.md`, `docs/pipeline.md` step 3, `docs/code-standards.md` §6 rules 1, 2 and 7, `docs/account.md` "Prototype session handoff" and the six section specs.

The product owner's rule under test: *"when you select HSK 1 in the App, its important that everything stays in HSK 1 until switched back."*

**Method.** Every screen's `<script type="text/x-dc" data-dc-script>` was run in Node (one `vm` context per screen) with a stub `DCLogic` (constructor sets props and state; `setState` merges synchronously and calls `componentDidUpdate`), one `localStorage` shared by all screens, a separate `addEventListener` list per screen, and fake timers, `Audio`, canvas and `requestAnimationFrame`. A write from one screen delivered a `storage` event `{ key, newValue }` to every other mounted screen, as a browser does. A small template renderer evaluated `sc-if` / `sc-for` so that only *visible* text and *visible* buttons were checked, and each button was pressed through the real handler `renderVals()` binds to it. Clicking a link mounted the target screen fresh while every other screen stayed mounted (the canvas). Each finding below was reproduced on the final state of the files. The test scripts lived in a scratch folder outside the repo.

**Round-8 disposition:** 12 Fixed · 1 Partly fixed (`M6`) · 1 Fixed but its new sentence brings an HSK 2 word into HSK 1 (`m1`) — see the table below.
**Round-9 new findings:** **0 Critical · 4 Major · 6 Minor** (10 total).

**Checks that passed cleanly:**
- **Tooling.** `python3 scripts/dc_check.py design/*.dc.html` prints `ok` for all 52 screens, with no missing bindings or unused keys. `python3 scripts/passrule.py --check design/*.dc.html` exits 0.
- **Level lock, live switch.** All 52 screens mounted at once, then each of the 8 pickers (OnboardingLevel, ProfileLevels confirm, and the Listening, Vocabulary, Writing, WritingChoose, TalkToMe and TestMe menus) switched from each start level to each target level (1, 2, 3 → 1, 2, 3; 72 switches). Every one of the 51 other open screens rendered the same visible text as a fresh mount at the target level (3,672 comparisons), and so did every screen opened afresh after the switch (3,744). The only wrong content found this way is `M1`, which is wrong in the fresh mount too.
- **Level lock, mid-flow switch.** Each screen was driven 2, 6, 15 or 40 random taps into its flow (3 seeds each) at one level, then the level was switched from a hub (6 start/target pairs, about 3,700 scenarios). No screen threw. Apart from `M1`, none kept the old level's label or content.
- **Level lock, learner walks.** 630 random walks (60 taps each) and 252 walks biased forward (90 taps each), from Home, the five hubs and Profile, at HSK 1, 2 and 3, crossing screens by their links: 15,621 distinct screen states. After every tap, every opened screen was checked for an HSK label the fresh screen does not show, for sentences that exist only in another level's content, and for `undefined` / `NaN` / `[object …]`. Storage was also checked for any level key, clip, character, queue, word, quiz result or review focus belonging to another level. Apart from `M1`–`M4`, nothing left the picked level. Locked previews (HSK 4–7–9) in the TestMe, Writing and Vocabulary menus change no storage, and leaving them returns to the learner's level.
- **Flows walked to the end at HSK 1 and HSK 2 (and HSK 3).** Listening: each of the three clips → exam conditions (`2 of 2 played`) → all three questions → Review → `All clips` back to the same level's hub. Vocabulary: Learn → Review → Summary; Quiz (10 / 12 / 15 questions) → Results → `Review these` (missed words first). Writing: Quick start (size 5) Trace → Recall ×5 → Summary → `Practise 2 tricky characters`; Choose first, middle and last character → `Practise 4 characters` → Summary listing exactly those four. Test Me: full and mini mock at each level through every section to the score report (HSK 1: Intro → ListenPic → ListenText → Transition → PicMatch → ReplyMatch → WordBank → Reading → Results). Talk To Me: free chat and the first and last topic at each level, Live → Offline → Feedback. Every screen stayed on the picked level.
- **Every pick carries through.** Vocabulary Browse first, middle and last word, WritingChoose first, middle and last character, and the Talk To Me first and last topic, at HSK 1–3 (18 checks), plus every clip at HSK 1–2. All carry through except the Quick Quiz size and skills on the results screen (`M2`).
- **Garbage in storage.** 29 garbage values (`{not json`, `"x"`, `null`, `0`, `-1`, `99`, `"3"`, `3.5`, `{}`, `[]`, `true`, `"__proto__"`, `"constructor"`, `"toString"`, HSK 4 and HSK 7 levels, foreign topics, out-of-range indices, an empty queue, …) were written to all 20 handoff keys at once, and every visible button on all 52 screens was pressed: no exception, and no `undefined` / `NaN` / `[object …]`.
- **Audio, ids.** All 300 recordings in `assets/audio/README.md` exist on disk. All 301 `/_blob/` ids referenced from code are in the manifest (the 301st is the stroke-order script) and none is unused. All 741 `'text': '/_blob/…'` pairs match the manifest text character for character.
- **Audio, what each button plays.** Every Listening clip at HSK 1–3: each line's recording matches its line, and each full clip's length equals the player's timeline (13, 12, 13, 19, 16, 18, 42, 34 and 29 s). Speech detection on the nine full files puts every line's speech inside its own `startSec`–`endSec` slot. Vocabulary: all 54 word cards, word and sentence buttons (no sentence button is shown without a recording). Writing: all 55 trace and 55 recall cards play their own character or sentence. Talk To Me: 792 replay presses over every level, topic and free chat all play a recording. TestMeListen and the mock ListenPic / ListenText items at HSK 1–3 play the text on screen. No HSK 1–2 item plays an HSK 3 recording, and the only lookups without a recording are two HSK 3 Browse-only sentences whose button is hidden, as `docs/vocabulary.md` says.
- **Chinese, pinyin and tone changes.** 1,085 `{ zh, pinyin }` pairs (505 in `scripts/units/`, 580 in screen data, including `{ py, zh }` token rows) were aligned word by word against `data/hsk/2025/`. Every 不 / 一 tone change was checked by rule. One false alarm (`谁 shéi`) and no errors.
- **Chinese, level.** Every visible state collected in the walks was segmented against `data/hsk/2025/` (maximum match). Apart from `m2` and `m3`, every word above the level is UI chrome (`听力`, `词汇`, `测试`), official exam instructions (`请选择正确答案`, `选词填空`), the HSK 4 preview, Saved words (`M4`), IME candidate characters on the WriteChar item, or a segmentation artefact (`不下`, `十分钟`, `就是`).
- **Answerability.** Each of the 18 new HSK 1–2 Listening questions is answered by its script with one right option, and each `男的` / `女的` matches the speaker's voice. The HSK 1 / HSK 2 mock picture items (`他在喝茶。` → tea; `每天晚上睡觉前，他都喜欢看书。` → reading) match one picture each.

---

## Round-8 Findings Status

| Round-8 ID | Severity | Section | Status | Verification Evidence |
|---|---|---|---|---|
| **M1** | Major | Listening, Talk To Me | **Fixed** | The Listening hub reopens on `listening.level`, and the Talk To Me launcher on `talkToMe.session`'s level, at HSK 1, 2 and 3. Their *player* screens still fall back to HSK 3 (`M1` below). |
| **M2** | Major | Writing | **Fixed** | WritingChoose HSK 1 with the default set plus `字` hands over `{ level: 1, chars: ['学','写','说','字'] }`. Trace and Recall count `1 / 4 … 4 / 4`, and Summary lists those four. |
| **M3** | Major | Writing | **Fixed** | Quick start, size 5, at HSK 1: `学 → 写 → 说 → 好 → 人` (HSK 2: `比 → 地 → 过 → 为 → 长`), then Summary. |
| **M4** | Major | Vocabulary | **Fixed** | `Review these` at HSK 1 opens `REVIEW 1 / 9` on `睡觉`, the first missed word. |
| **M5** | Major | Test Me | **Fixed** | HSK 1 mini score report: `Listening · pictures 2 / 3`, `Q&A 2 / 3`, `matching 3 / 3`, `gaps & ★ 2 / 3`. |
| **M6** | Major | Test Me | **Partly fixed** | TestMeQuiz now serves only the ticked skills (`reading`, `pinyin` → two questions). TestMeResults still ignores the size and the skills (`M2` below). |
| **m1** | Minor | Vocabulary | **Fixed, new issue** | The bank is now unambiguous, but `他在电话里跟妈妈___。` uses `跟`, an HSK 2 word, at HSK 1 (`m2` below). |
| **m2** | Minor | Test Me | **Fixed** | The HSK 2 order item says `"My older brother is taller than me."` |
| **m3** | Minor | Test Me | **Fixed** | Mini mock HSK 1: `第 6 / 12 题`, HSK 2: `第 6 / 17 题` (the HSK 3 recording's `第21题` is known). |
| **m4** | Minor | Test Me | **Fixed (labelled)** | The intro labels the walk-through. Missing part types are known. |
| **m5** | Minor | Test Me | **Fixed** | HSK 3 report: reply match 6/10, word bank 5/10, ★ reading 6/10. |
| **m6** | Minor | Cross-section | **Fixed** | `你姓什么？`, `买什么颜色的衣服`, `在家帮忙做饭`, `你叫他什么？` and `我决定下个星期去图书馆准备考试。` are in place. |
| **m7** | Minor | Listening | **Fixed** | `G1-021`, `G1-055`, `G1-003` + `G2-001` and `G2-070` exist in `grammar.json` and fit their questions. |
| **m8** | Minor | Vocabulary | **Fixed** | `{"word":"x","level":"constructor"}` opens the daily set without throwing. |

---

## Round-9 Findings

### Critical

None.

---

### Major

#### M1 — Listening: Player, Quiz and Review fall back to the HSK 3 café clip, and every level switch sends them there
- **Severity:** Major (level escape)
- **Section:** Listening (cross-section trigger)
- **Location:** `scripts/units/listening.js:832-836` (`listeningClipIdFrom` returns `'hsk3-dialogue-cafe'` for anything not a clip id); read at `design/ListeningPlayer.dc.html:1062, 1214`, `design/ListeningQuiz.dc.html:1046, 1166`, `design/ListeningReview.dc.html:1060, 1099`; the clip is cleared by `writeProfileLevel` in `scripts/passrule.py:117-126`.
- **How to reproduce:**
  1. **Open screen, level switch.** Listening → `HSK 2` → `坐地铁` → Player (`LISTEN · HSK 2 · Taking the subway`). Leave Player, Quiz and Review open on the canvas. In Vocabulary (or any level menu, OnboardingLevel or ProfileLevels) pick `HSK 1`.
  2. **Fresh screen.** Pick `HSK 1` anywhere, then open `ListeningPlayer.dc.html`, `ListeningQuiz.dc.html` or `ListeningReview.dc.html` on the canvas.
  3. **Stays on HSK 3.** At HSK 3 open `在咖啡店` in the Player, then pick `HSK 1` in another hub.
- **What happens:** In step 1, `writeProfileLevel(1)` removes `listening.clip`. Each Listening screen's `watchSession` receives `null`, `listeningClipIdFrom(null)` returns `'hsk3-dialogue-cafe'`, and all three jump to HSK 3: `LISTEN · HSK 3 · At the coffee shop 在咖啡店`, `QUESTIONS · HSK 3 … 他们最后决定喝什么？`, `REVIEW · HSK 3 … 这里不但很安静，而且环境特别干净`. `Play clip` plays `cafe_full.mp4`, while the Listening hub beside them says `HSK 1`. In step 2, every fresh Player, Quiz and Review at HSK 1 or HSK 2 shows the HSK 3 café clip. In step 3, the screens stay on the café clip at HSK 1. In the mid-flow test, Player, Quiz and Review showed HSK 3 in 48, 48 and 38 of their switch scenarios. Every other section's player follows the switch.
- **What should happen:** With no clip handed over, a Listening screen opens the first clip of the app-wide level (`listeningClipsForLevel(listeningLevelFrom(readSession('listening.level')))[0]`). It also follows `listening.level` while mounted, so a level switch moves it to that level's clip. A fixed fallback to one HSK 3 record also breaks §6 rule 7 ("a lookup never falls back to a different record").

---

#### M2 — Test Me: Quick Quiz results ignore the quiz just taken (size and skills)
- **Severity:** Major (pick not carried through)
- **Section:** Test Me
- **Location:** `design/TestMeResults.dc.html:380-420` (renders `TESTME_LAST_QUIZZES[level]` whatever was handed over), `scripts/units/testme.js:291` (`TESTME_LAST_QUIZZES`); spec `docs/test-me.md:140, 162-163` (TestMeResults is not among the readers of `testMe.quizSize` or `testMe.skills`).
- **How to reproduce:**
  1. Test Me → `HSK 1` → `Quick Quiz` → size `5` → `Start 5-question HSK 1 quiz` → finish.
  2. Test Me → `HSK 1` → `Quick Quiz` → untick `Sentences` and `Listening` → `Start 10-question HSK 1 quiz`.
  3. Test Me → `HSK 2` → `Quick Quiz` → `5` → leave only `Grammar` ticked → Start → finish.
- **What happens:** In step 1, Results says `8 of 10 correct · 2 missed` after a 5-question quiz, and it says the same after a 20-question quiz. In step 2, the quiz counts `1 / 10`, `2 / 10` and then jumps straight to Results after two questions. Results again says `8 of 10 correct` and lists a missed `没有 méiyǒu · Sentences` item, from a skill the learner switched off. In step 3, Results lists `7 of 10` with missed `过 · Character` and `比 · Word` items from unticked skills.
- **What should happen:** Results reads `testMe.quizSize` and `testMe.skills` (and follows them while mounted). It shows a score out of the questions actually asked and only missed items from ticked skills. The quiz counter shows the number of questions that will actually be served.

---

#### M3 — Profile: at HSK 1–2 the mock card and its button say "HSK 3", and the button opens the HSK 1 mock
- **Severity:** Major (level consistency; a button that does not do what it says)
- **Section:** Account (Profile) → Test Me
- **Location:** `design/Profile.dc.html:74, 127-128` (template), `:358-365` (`LAST_MOCK.level = 3`), `:476` (`unlockMockLabel: highest.label`)
- **How to reproduce:** Pick `HSK 1` (or `HSK 2`) anywhere → open Profile → `View breakdown` → `Take HSK 3 mock`.
- **What happens:** Under `CURRENT LEVEL HSK 1 · 300 words`, Profile shows `Last HSK 3 mock · Estimated 168 / 300 · 12 pts to pass` with HSK 3 section bars, and the button reads `Take HSK 3 mock`. It links to `TestMe.dc.html` with no handoff, so Test Me opens on `HSK 1 · Full Mock · 40 questions` (`testMe.level = 1`). The learner is promised an HSK 3 mock and gets an HSK 1 mock. If the link did open the HSK 3 mock, it would break the level lock instead.
- **What should happen:** This is the product owner's call, and either way the card and the button must agree. Option one: while the learner practises below the highest unlocked level, the card says so (*"You're practising HSK 1. Switch to HSK 3 to take the mock that unlocks HSK 4"*) and the button goes to ProfileLevels. Option two: the card shows the learner's current level's last mock, and the button opens that mock.

---

#### M4 — Vocabulary: at HSK 1–2 the Saved tab is an HSK 3 learner's list (HSK 3–4 words), and opens HSK 4 word cards
- **Severity:** Major (another level's content reachable in one tap; conflicts with the product owner's rule, though `docs/vocabulary.md:10` allows above-level saved words)
- **Section:** Vocabulary (cross-section with Talk To Me and Test Me)
- **Location:** `scripts/units/vocabulary.js:444-470` (`VOCAB_SAVED_WORDS`, one list for every level), `design/Vocabulary.dc.html:1610-1626` (Saved tab), `VocabularyLearn` (saved deck and single saved word)
- **How to reproduce:** Pick `HSK 1` → Vocabulary → `Saved 4` → tap `辣`, or `Learn 4 saved words`.
- **What happens:** The HSK 1 Saved tab lists `辣 HSK 4`, `菜单 HSK 3`, `碗 HSK 3` ("From Talk To Me") and `提高 HSK 3` ("From Test Me", the HSK 3 mock). Tapping a row writes `vocabulary.word = { word: '提高', level: 3, source: 'saved' }` and opens an `HSK 4` / `HSK 3` word card. The HSK 1 sections save other words: the HSK 1 mock report says `本 běn … Saved to Vocabulary ✓`, and HSK 1 Talk To Me feedback offers `饺子`, `苹果`, `牛奶`. None of those appear in Saved, while `提高` (HSK 3 mock) does. In the walks, 862 HSK 1–2 states showed or handed over these words.
- **What should happen:** Make Saved match the level the learner practises: a saved-word fixture per level, built from what that level's Talk To Me feedback and Test Me reports save. Saved words can still keep their own badge, as the spec says. If the product owner wants above-level saved words to stay visible at HSK 1, record that decision in `docs/vocabulary.md` next to the app-wide level rule, so the two do not contradict each other.

---

### Minor

#### m1 — Picking the level you are already on wipes the Talk To Me topic
- **Severity:** Minor
- **Section:** Talk To Me (shared `writeProfileLevel`)
- **Location:** `scripts/passrule.py:117-126` (always writes `talkToMe.session = { level, topic: null }`, even when the level does not change)
- **How to reproduce:** HSK 1 → Talk To Me → `Give me a topic` → `Ask prices at a shop · 在超市买东西` → Live (`你好！今天想买什么东西？`). Then, in any hub's level menu (or Onboarding), tap `HSK 1` again.
- **What happens:** `talkToMe.session` becomes `{ level: 1, topic: null }`, and the open Live screen drops the topic mid-conversation and restarts free chat (`你好！你今天忙吗？`). Clips, characters and words are only cleared when the level changes. The topic is the one pick cleared on every tap, which contradicts `docs/account.md` ("When the level changes it also clears the picks…").
- **What should happen:** Write `talkToMe.session` inside the same "level changed" branch as the other picks. When the level is unchanged, leave the session alone.

---

#### m2 — HSK 1 Vocabulary review sentence uses the HSK 2 word 跟
- **Severity:** Minor
- **Section:** Vocabulary
- **Location:** `scripts/units/vocabulary.js:495` (`VOCAB_REVIEW_BY_LEVEL[1]`, item `说话`, introduced by the round-8 `m1` fix)
- **How to reproduce:** HSK 1 → Vocabulary → `Start review` → switch to gap-fill → card `说话`.
- **What happens:** `他在电话里跟妈妈___。 (Tā zài diànhuà lǐ gēn māma …)`. `跟` is HSK 2 in `data/hsk/2025/hsk2.json`, and every other word in the HSK 1 review sets is HSK 1.
- **What should happen:** Use the HSK 1 `和`: `他在电话里和妈妈___。` (`Tā zài diànhuà lǐ hé māma shuōhuà.`). Keep the bank as it is, and re-record the sentence clip if it has one.

---

#### m3 — Listening grammar notes at HSK 1–2 use Chinese grammar terms above the level, without pinyin
- **Severity:** Minor
- **Section:** Listening
- **Location:** `scripts/units/listening.js:70, 90, 137, 157, 246, 266, 335, 424` (`grammarSummary`)
- **How to reproduce:** HSK 1 → Listening → any clip → Quiz → answer → explanation, or Review.
- **What happens:** The notes read `不 + 动词`, `在 + 地方`, `很 + 形容词`, `数词 + 个 + 名词`, `钱数表示法` (HSK 1) and `A比B + 形容词`, `往 + 方向 + 走` (HSK 2). `动词`, `名词` and `词` are HSK 2, `地方` and `方向` HSK 3, `数` and `表示` HSK 4, and `形容` HSK 5 in `data/hsk/2025/`. Unlike every other HSK 1–2 line, these terms carry no pinyin, and `钱数表示法` has only an English gloss.
- **What should happen:** At HSK 1–2, write the slot in English (`不 + verb`, `在 + place`, `number + 个 + noun`, `prices: 三块钱`), or give each Chinese term pinyin with an English gloss.

---

#### m4 — Profile: "Vocabulary started 516 / 300" at HSK 1
- **Severity:** Minor
- **Section:** Account (Profile)
- **Location:** `design/Profile.dc.html:374` (`vocab: { mastered: 420, learning: 96 }`, fixed), `:492` (`vocabSummary` divides by the current level's words)
- **How to reproduce:** Pick `HSK 1` → Profile → `View breakdown`.
- **What happens:** `Vocabulary started 516 / 300` at HSK 1 and `516 / 500` at HSK 2: more words started than the level has. The Vocabulary hub at HSK 1 says `HSK 1 word list 228 / 300 · 180 mastered · 48 learning`.
- **What should happen:** Read the counts for the current level from the same fixture as the Vocabulary hub (`VOCAB_LEVEL_PROGRESS[level]`), so both screens show `228 / 300` at HSK 1.

---

#### m5 — Test Me: "Retest missed" on the mock score report opens a Quick Quiz question, not the mock's missed items
- **Severity:** Minor
- **Section:** Test Me
- **Location:** `design/TestMeMockResults.dc.html:128` (`href="TestMeFeedback.dc.html"`, no handoff)
- **How to reproduce:** HSK 1 → Test Me → full or mini mock → score report (missed `本`, `下雨`, `书店`) → `Retest missed`.
- **What happens:** TestMeFeedback opens `HSK 1 · Sentences 4 / 10` on the Quick Quiz grammar item `昨天我没有去学校。` (`没有` vs `不`). That item is not among the mock's missed items, and `4 / 10` is a quiz position. At HSK 2 it opens `虽然…但是` `4 / 10`, while the HSK 2 report's missed items are `介绍`, `长` and `但是`.
- **What should happen:** Hand over the retest set (the mock's missed items) and show `1 / N` over that set. Alternatively, label the button for what it opens (`Practise a grammar question`).

---

#### m6 — Mock screens look up their item with a fallback to another level's item (§6 rule 7)
- **Severity:** Minor (no visible wrong content today)
- **Section:** Test Me
- **Location:** `design/TestMeMockListenPic.dc.html:491` (`ITEMS_BY_LEVEL[lv] || ITEMS_BY_LEVEL[1]`), `design/TestMeMockPicMatch.dc.html:527` (`|| ITEMS_BY_LEVEL[2]`), `design/TestMeMockWriteChar.dc.html:471, 653` (`|| ITEMS_BY_LEVEL[3]`)
- **How to reproduce:** Open `TestMeMockListenPic.dc.html` at HSK 3.
- **What happens:** The screen shows its "Skipped in HSK 3 mock" notice, but `itemTotalSec()` and the render timings are computed from the HSK 1 item. At HSK 1, WriteChar builds its HSK 3 item spec behind the notice. Nothing wrong is visible now, but a later change that shows any of these values would show another level's item, which is the fallback rule 7 forbids.
- **What should happen:** Look the item up only when the level has one (`ITEMS_BY_LEVEL[lv]` or `null`), and compute timings only inside the in-flow branch.

---

## Round-9 Summary by Section and Severity

| Section | Critical | Major | Minor | Total |
|---|---:|---:|---:|---:|
| **Account & Home** | 0 | 1 (`M3`) | 1 (`m4`) | **2** |
| **Vocabulary** | 0 | 1 (`M4`) | 1 (`m2`) | **2** |
| **Writing** | 0 | 0 | 0 | **0** |
| **Listening** | 0 | 1 (`M1`) | 1 (`m3`) | **2** |
| **Talk To Me** | 0 | 0 | 1 (`m1`) | **1** |
| **Test Me** | 0 | 1 (`M2`) | 2 (`m5`, `m6`) | **3** |
| **Total** | **0** | **4** | **6** | **10** |

Known items not re-reported (as instructed): Yun quieter than Zen in dialogues; the HSK 3 mock recordings saying 第20题 / 第21题 in the mini mock; unrecorded spoken questions in the Listening quiz; mock part types §3.2 types 2, 3, 12; S54, C39, L20; `HIGHEST_UNLOCKED = 3`.

---

## Coordinator fixes (2026-12-07)

| Finding | Status | Fix |
|---|---|---|
| **M1** | Fixed (in `5850537`, written while this round ran) | `listeningClipIdFrom` accepts only a clip of the current Listening level and otherwise opens that level's first clip; Player, Quiz and Review also watch `listening.level`, because a switch with nothing picked leaves `listening.clip` unchanged. |
| **M2** | Fixed | Results reads and watches `testMe.quizSize` and `testMe.skills` and renders `testMeQuizResult(level, size, skills)`: the size spread over the ticked skills, only their misses, time scaled. The sample screens are numbered by `testMeQuizSampleNum`, so the last one shown reads `N / N` before Results. Checked over HSK 1–3 × sizes 5/10/20 × six skill sets (216 checks). |
| **M3** | Fixed (decided: the card follows the level being practised) | Profile's card shows `TESTME_LAST_MOCKS[current level]` (Profile's own copy of the HSK 3 attempt is gone) and the button reads `Take HSK N mock` for that level, which is the mock Test Me opens. The unlock line still names the mock that unlocks the next level. |
| **M4** | Fixed (decided: Saved follows the app-wide level) | `VOCAB_SAVED_WORDS` → `VOCAB_SAVED_WORDS_BY_LEVEL`: HSK 1 饺子, 苹果 (Talk To Me) and 本 (HSK 1 mock report); HSK 2 准备, 运动 (Talk To Me) and 介绍 (HSK 2 mock report); HSK 3 unchanged. `vocabWordPickFrom(val, level)` resolves saved picks in the level's list. Every word and sentence has a recording except the word 本 (its sentence is recorded). Recorded in `docs/vocabulary.md`. |
| **m1** | Fixed | `writeProfileLevel` rewrites `talkToMe.session` only when the level changes (or the stored session is for another level). |
| **m2** | Fixed | `他在电话里和妈妈___。` (`hé`). The sentence had no recording. |
| **m3** | Fixed | HSK 1–2 notes name the slot in English: `不 + verb`, `在 + place`, `很 + adjective`, `number + 个 + noun`, `prices: 三块钱`, `A比B + adjective`, `往 + direction + 走`. |
| **m4** | Fixed | Profile's vocabulary line reads `VOCAB_LEVEL_PROGRESS[level]`, the Vocabulary hub's counts (`228 / 300` at HSK 1). |
| **m5** | Fixed (relabelled) | The button reads **Practise grammar** and hands over the hub's retest handoff (`quizSize 10`, all skills). A screen that retests the mock's own missed items is not built. |
| **m6** | Not changed | The documented C33 exception: the fallback items sit behind the "not in this mock" notice and are never shown. |

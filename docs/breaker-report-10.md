# Breaker Report — Round 10 (full HSK 1–3 word catalogue)

Adversarial review of `cc59fd5` ("Full HSK 1-3 vocabulary: 993 word cards with recorded words and sentences") against `docs/vocabulary.md` §3.4, §3.6, §5, §7a, `docs/account.md` (the app-wide level), `assets/audio/README.md` "Round 11", `data/vocab_gen/BRIEF.md` and `data/hsk/2025/`.

The rules under test: at HSK N, Vocabulary builds up over HSK 1..N and never shows anything above N; every card's word and sentence plays its own recording; the Chinese is correct and natural.

**Method.** I used the round-9 harness, rebuilt in a scratch folder outside the repo. Every screen's `data-dc-script` ran in Node (one `vm` context per screen), with a stub `DCLogic` whose `setState` merges synchronously, one `localStorage` shared by all screens, `storage` events delivered to every other mounted screen, and fake timers and `Audio`. The `Audio` fake records every `src`. A template renderer evaluates `sc-if` / `sc-for`, so I checked only visible text and visible buttons, and each button was pressed through the handler `renderVals()` binds to it. I extracted the catalogue by evaluating `scripts/units/vocabulary.js` and checked it in Python against `data/hsk/2025/`, `scripts/vocab_check.py`'s own segmenter and word lists, and `assets/audio/r11/manifest.json` / `blobmap.json`. I transcribed twenty recordings with ElevenLabs Scribe and measured pitch on the two single-syllable clips whose transcript was a homophone. Each finding below was reproduced on the files at `cc59fd5`.

**Round-11 new findings:** **0 Critical · 2 Major · 9 Minor** (11 total).

---

## Round-11 Findings

### Critical

None. Every clip I transcribed says its own line, every card text resolves to a clip that says exactly that text, and no screen shows a word above the learner's level.

---

### Major

#### M1 — The build drops the hand cards' separable-verb, grammar-note and new-meaning data: Learn's `Separable · 离合词` and `New meaning at HSK N` callouts and their notes are gone
- **Severity:** Major (spec'd learning content silently removed; regression from `1fedb1b`)
- **Section:** Vocabulary (build → VocabularyLearn)
- **Location:** `scripts/vocab_build.py:29-30` (`FIELDS` has no `separable`, `grammarId`, `grammarNote`, `noteTone` or `newSenseAt`) and `:67` (`card = {k: src[k] for k in FIELDS …}`); read by `design/VocabularyLearn.dc.html:3539-3553` (callout) and `:3616-3620` (note); spec `docs/vocabulary.md:81-83` (§3.4 V3), `:97-98` (§3.6 V5), `:191-192` (§5.2).
- **How to reproduce:**
  1. `HSK 1` → Vocabulary → `Learn 5 new words` → card 3 `睡觉`, or Browse → `睡觉`.
  2. `HSK 2` → Browse → `游泳` or `帮忙`; `HSK 3` → Browse → `见面` or `洗澡`.
  3. `grep -c "separable\|newSenseAt\|grammarNote" scripts/units/vocabulary.js` prints `0`. The same grep on `git show 1fedb1b:scripts/units/vocabulary.js` finds 6 `separable: true`, 2 `newSenseAt` and 8 notes.
- **What happens:** The card shows `HSK 1 · verb · Daily Life | 睡觉 | shuìjiào | to sleep, go to bed` with no badge and no note. `data/vocab_gen/existing.json` still carries `separable: true`, `grammarId: 'G1-007'` and the note "Separable verb: put 了 (le) or a duration inside — 我睡了八个小时觉…". The build copies only `FIELDS`, so all six separable cards (睡觉, 说话, 帮忙, 游泳, 见面, 洗澡) lose the callout and the split-usage example. The two `newSenseAt: 3` cards lose `New meaning at HSK 3` (see `M2`). The 940 generated cards carry no separable flag at all. The other HSK 1–3 separable verbs that §3.6 lists from `grammar.json` (`看病、上课、下课、上班、下班、生病`, `跳舞、跑步`, `放假、结婚`…) never had the flag. The harness confirms it: on all five cards in step 2, `Separable`, `New meaning` and the note text appear nowhere.
- **What should happen:** The build should keep these fields (add them to `FIELDS`), and the separable flag should be set for every word in G1-007 / G2-005 / G3-005 / G3-006, as §3.6 says. `vocab_build.py --check` should fail when a hand card's field is dropped. If the product owner dropped V3/V5 on purpose, record that in `docs/vocabulary.md`, which still promises both.

---

#### M2 — HSK 2 shows the HSK 3 meanings of 站 and 过去; the HSK 2 "station" card is silently dropped
- **Severity:** Major (content above the learner's level, via meaning; a hand card lost)
- **Section:** Vocabulary
- **Location:** `scripts/vocab_build.py:52` (`hand = {(c['word'], c['level']): c for c in existing}`: a later card with the same key replaces the earlier one); `data/vocab_gen/existing.json:459` (`站`, HSK 2, noun "station, stop") and `:857` (`站`, HSK 2, `newSenseAt: 3`, verb "to stand"); `:822` (`过去`, HSK 2, `newSenseAt: 3`, noun "the past"); output `scripts/units/vocabulary.js:2377, 2379`; `VOCAB_LEARN_ORDER` `:3085-3086`; docs `docs/vocabulary.md:171`.
- **How to reproduce:**
  1. `HSK 2` → Vocabulary → `Learn 5 new words`: card 1 is `站`.
  2. `HSK 2` → Browse → search `guoqu` → `过去`.
  3. `python3 -c "import json; ex=json.load(open('data/vocab_gen/existing.json')); print(len(ex), len({(c['word'],c['level']) for c in ex}))"` prints `54 53`.
- **What happens:** The HSK 2 daily set opens `站 zhàn · verb · to stand · 请大家站起来。`. That is the sense the old data badged `New meaning at HSK 3`, with the note "Earlier at HSK 2: noun 'station, stop'". The HSK 2 noun card (`前面就是地铁站。`, recorded) was overwritten in the build's dict and is gone. `过去` at HSK 2 shows only the HSK 3 noun sense "the past", and the HSK 2 sense "to go over, pass by" appears nowhere. At HSK 3 neither word has a "new meaning" card any more, so the HSK 3 daily set silently changed from `过去` to `相信`. `docs/vocabulary.md:171` still lists `站 (noun)` for HSK 2 and `过去 (New meaning at HSK 3)` for HSK 3, and §7a still says "the 54 hand-made cards".
- **What should happen:** At HSK 2 the learner gets the HSK 2 sense (`站` station, `过去` to go over). The HSK 3 sense either comes back as its own `New meaning at HSK 3` card in `VOCAB_CATALOG_BY_LEVEL[3]` (§3.4), or the decision to drop it is documented. The build should fail on a duplicate `(word, level)` key instead of keeping the last one, and the §5.0 table should match `VOCAB_LEARN_ORDER`.

---

### Minor

#### m1 — The HSK 1 word card 吧 plays "走吧", and 走 is an HSK 2 word
- **Severity:** Minor (above-level word, audio only)
- **Location:** `scripts/vocab_build.py:25` (`SAY_PARTICLES['吧'] = '走吧'`); `scripts/units/vocabulary.js:2079`; clip `assets/audio/r11/vsay_12.mp4`.
- **How to reproduce:** `HSK 1` → Browse → `吧` → `Listen`.
- **What happens:** The recording `/_blob/f3b4a521…` says `走吧`. `走` is in `hsk2.json`, not in HSK 1. No check catches it: `vocab_check.py` only checks that a writer's `wordSay` contains the word, and never checks its level, and the build-side `SAY_PARTICLES` texts are checked by nothing. All 23 other `say` texts are at or below their card's level.
- **What should happen:** Use an HSK 1 phrase such as `好吧` or `去吧`, record it, and have the build segment every `say` text against the word lists like a sentence.

#### m2 — The hub and Profile counts don't match the catalogue the learner can now browse
- **Severity:** Minor
- **Location:** `design/Vocabulary.dc.html:4172-4173` (`unseen = LEVELS[level].words − (mastered + learning)`); `VOCAB_LEVEL_PROGRESS` and `STATUS_TARGETS` (`scripts/vocab_build.py:27`); `LEVELS` (`300 / 500 / 1,000`).
- **How to reproduce:** At each level, compare Today's `HSK N word list` card and its due card with Browse's status badges.
- **What happens:**

  | Level | Hub says | Browse cards | Today's due card | Browse `Due` + `Mistake` badges |
  |---|---|---|---|---|
  | HSK 1 | 220 / 50 / **30 new** of 300 | 300 cards, 30 New | `5 DUE` | 31 |
  | HSK 2 | 310 / 100 / **90 new** of 500 | **497** cards, **87** New | `5 DUE` | 61 |
  | HSK 3 | 370 / 180 / **450 new** of 1,000 | **993** cards, **443** New | `5 DUE` | 108 |

  Mastered and learning agree (Profile reads the same object). The `new` figure comes from the nominal syllabus size, not from the cards. Today says 5 words are due while Browse badges more than a hundred as `Due` or `Mistake`.
- **What should happen:** Derive `new` from the cards (or show the official 497 / 993 counts), and give `Due` / `Mistake` only to the review set's words, or make the due card count the same words Browse badges.

#### m3 — The word quiz asks words that Browse marks `New` (pre-existing statuses, now visible)
- **Severity:** Minor (rule conflict)
- **Location:** `VOCAB_QUIZ_BY_LEVEL` (`scripts/units/vocabulary.js:3246`) against the statuses kept from `existing.json`; rule `docs/vocabulary.md:123` and §5.5 "never unseen `new` words".
- **What happens:** HSK 1 quiz: `朋友` and `睡觉` are `New` in Browse and are also today's Learn words. HSK 2 quiz: `旅游`, `帮忙`, `准备` (today's Learn set) and the HSK 1 words `老师` and `工作` are `New`. Before this round the statuses could not be seen. Browse now shows the contradiction on the same screen.
- **What should happen:** Either the quiz uses only words the learner has met, or those cards get a met status.

#### m4 — Saved keeps its own copies of catalogue words, so one word has two different cards
- **Severity:** Minor
- **Location:** `scripts/units/vocabulary.js:3022-3080` (`VOCAB_SAVED_WORDS_BY_LEVEL`: full records for 苹果, 本, 运动, 菜单, 碗, 提高). The comment at `:3027` says full records are kept "only for words outside" the catalogue.
- **How to reproduce:** `HSK 3` → Saved → `碗`; then Browse → `碗`.
- **What happens:** Saved: `bowl (also measure word)`, no measure word, `我要两碗米饭。`. Browse: `bowl; bowl of (measure word)`, measure words `只 / 个`, `吃完饭以后，我来洗碗。`. `运动` is `verb / noun` in Saved and `noun / verb` with different meanings in Browse. All six words have a different example sentence depending on where they are opened.
- **What should happen:** Keep only `{ word, level, source }` for these six, as the comment says, so Saved reads the catalogue card. Their recorded sentences could replace the generated ones if they are preferred.

#### m5 — English search matches inside words with no ranking; with 993 words the intended word is buried
- **Severity:** Minor (usability)
- **Location:** `design/Vocabulary.dc.html:4147-4160` (`meanings.join('; ').indexOf(q)`); results keep catalogue order (HSK 3 first).
- **How to reproduce:** `HSK 3` → Browse → type `he`, `ten`, `go`, `one`.
- **What happens:** `he` gives 171 results, with `他` at position 119. `ten` gives 20 results, with `十` last, after "attention" and "often". `go` puts `去` at 32 of 45, and `one` puts `一` last of 30. Hanzi and pinyin search are fine (see the checks below).
- **What should happen:** Rank whole-word English matches (and hanzi or pinyin matches) first, or match English on word boundaries.

#### m6 — `HSK 3 only` + `Basic Info` is always empty
- **Severity:** Minor
- **Location:** `scripts/units/vocabulary.js:2008-2012` (`VOCAB_TOPICS_BY_LEVEL[3]` includes `Basic Info`; `vocab_check.py` TOPICS gives HSK 3 cards no such topic).
- **How to reproduce:** `HSK 3` → Browse → `HSK 3 only` → `Basic Info`.
- **What happens:** `HSK 3 · BASIC INFO · 0 words · No words found`. The chip can never return a word in this scope. In `HSK 1–3` scope it returns 167 lower-level words.
- **What should happen:** Hide topic chips that have no words in the current scope (or keep `Basic Info` out of the HSK 3 chip row when `HSK 3 only` is on).

#### m7 — Card data nits found in the sample
- **Severity:** Minor
- **Location:** `scripts/units/vocabulary.js:2671` (`音乐`), `:2732` (`结婚`), `:2911` (`复习`), `:2613` (`卡`), plus the sentences named below.
- **What happens:**
  - `音乐` has measure word `张` (Learn badge `Measure word: 张 (zhāng)`). `一张音乐` is not said; `段` / `首` are.
  - The verbs `结婚` and `复习` carry `次`, so their verb cards show the badge `Measure word: 次 (cì)`. `次` here is a verbal measure, not a noun classifier.
  - The `卡` part gloss "card; to block" mixes in the `qiǎ` reading.
  - Four sentences highlight the target inside another word: `出` in `不想【出】门` (出门), `面` in `后【面】`, `子` in `桌【子】`, `员` in `服务【员】`.
  - `上海` appears in three HSK 3 sentences (`船`, `听说`, `出生`), although the brief allows only its 16 names.
  - Many countable HSK 1 nouns have no measure word (`学校`, `电影`, `电脑`, `朋友`, `桌子`…), because the usual one is above HSK 1. That is acceptable, but it is inconsistent with `杯子`, `包子` and others that show `个`.
- **What should happen:** Fix these on the cards and rebuild.

#### m8 — `vocab_check.py` passes some cards by luck
- **Severity:** Minor (no wrong card found, but the checks are weaker than §7a says)
- **Location:** `scripts/vocab_check.py:25` (`NAMES`), `:142-155` (`segment`), `:204` and `:333` (the card's word is not forced as a segment), `:264` (neutral tone allowed on any non-first syllable).
- **What happens:**
  - A proper noun outside `NAMES` passes when it splits into HSK words (`上海` = `上` + `海`).
  - The card's own word is not forced to be a segment, so its pinyin is checked against whatever longest match covers it: `把手|机关|机` for `关机`, `不同|意` for `同意`, `你好|久` for `好久`, `出门` for `出`. These four sentences' pinyin happens to be right.
  - The build's `say` texts are never checked (`m1`).
  - Any dictionary reading of a polyphone passes in any context. Reviewers had to catch context errors, and I found none (see "Chinese" below).
- **What should happen:** Segment around the card's word (fix it as one token), warn on any hanzi run that is not in the word lists or `NAMES` unless it is accepted, and run the level check on `say`.

#### m9 — Quiz and Quiz results look up the word recording with the learner's level, not the word's
- **Severity:** Minor (latent)
- **Location:** `design/VocabularyQuiz.dc.html:3641` and `design/VocabularyQuizResults.dc.html:3623` (`vocabSayText(word, this.state.level)`); Browse uses the word's own level (`design/Vocabulary.dc.html:4263`).
- **What happens:** Nothing wrong is heard today: none of the 37 quiz words is a `say` card or a word with cards at two levels. The five words that do have cards at two levels are `还` (HSK 1 hái / HSK 3 huán), `只`, `地`, `得` and `长`. If one of them is added as an HSK 1–2 question to the HSK 3 quiz, its Listen button will play the HSK 3 reading (`还书`, `只有`, `地上`, `我得走`, `长大`).
- **What should happen:** Pass `q.level` (or the missed word's `level`) to `vocabSayText`.

---

## Checks that passed

- **Tooling.**
  - `python3 scripts/vocab_check.py data/vocab_gen/existing.json data/vocab_gen/out/*.json` reports `994 cards, 0 with errors`. I read all 23 warnings, and each one is a correct reading: `一个人`, `就是` = 就 + 是, `只要不下雨`, `把手机关机`, `我家用了很多电`, and the `越…越`, `一边…一边` repeats.
  - `python3 scripts/vocab_build.py --check` exits 0, as do `python3 scripts/passrule.py --check design/*.dc.html` and `python3 scripts/dc_check.py design/*.dc.html` (`ok` for all 52 screens).
- **One card per official word.**
  - HSK 1: 300 official words and 300 cards; HSK 2: 197 and 197; HSK 3: 496 and 496. No word is missing or extra, the order is the official list order, and every card's `pinyin` equals the official pinyin.
  - The 940 generated cards have no duplicate `(word, level)` and none collides with a hand card. The one collision is inside `existing.json` (`M2`).
  - Five words have a card at two levels, each with its own reading: 还, 只, 地, 得, 长.
- **Statuses and progress.**
  - Card statuses give HSK 1 = 220 mastered / 50 in progress, HSK 2 = 90 / 50 and HSK 3 = 60 / 80.
  - Cumulatively that is 220/50, 310/100 and 370/180, which equals `VOCAB_LEVEL_PROGRESS` and what the hub and Profile show (`550 / 1,000` at HSK 3).
  - Learn sets are all `new` (except 站 `learning`), and review sets are all `due` / `mistake`.
- **Measure words.** All 27 measure words used on cards have a `VOCAB_MW_PINYIN` entry, and every one is at or below its card's level.
- **Audio ids and texts.**
  - `assets/audio/r11` has 1,885 `.mp4` files, and `manifest.json` and `blobmap.json` both have the same 1,885 ids, with no duplicate blob URL and no unreferenced clip.
  - Every one of the 1,986 card texts (993 `say`-or-word texts and 993 sentences) has a `VOCAB_AUDIO_SRC` entry. 96 resolve to the hand-kept recordings from earlier rounds, which were checked in round 9. All the rest resolve to an r11 clip whose manifest text equals the key character for character, with a `vw_` / `vsay_` clip for words and a `vs_` clip for sentences.
  - All 24 `say` cards play their phrase.
- **Audio, what each button plays.**
  - Every Browse row's Listen button, at HSK 1, 2 and 3 (1,790 presses), plays `VOCAB_AUDIO_SRC[say || word]` of that row's own level card. The HSK 1 `还` row at HSK 3 plays `还没有`, not `还书`.
  - I opened every Browse row in Learn at HSK 1, 2 and 3 (1,790 opens). Each showed `HSK n WORD CARD` with its own level, word and pinyin, and its `Listen`, `0.75× Slow` and sentence `Listen` played that card's word and sentence clips.
- **Recordings transcribed (ElevenLabs Scribe, 20 clips chosen at random, seed 20261207):**

  | Clip | Manifest text | Transcript | Verdict |
  |---|---|---|---|
  | vs_05_08 | 这家店的包子很好吃。 | 这家店的包子很好吃 | ✓ |
  | vs_26_27 | 我们的校园里有很多树，非常漂亮。 | identical | ✓ |
  | vs_03_14 | 我今天非常忙。 | 我今天非常忙 | ✓ |
  | vs_31_23 | 小王站在大家面前，有点儿不好意思。 | 小王站在大家面前有点不好意思。 | ✓ (erhua written without 儿) |
  | vs_23_27 | 从这儿坐船去上海要两天。 | identical | ✓ |
  | vs_04_28 | 小张生病了，今天在医院。 | identical | ✓ |
  | vs_04_26 | 现在还很早，你再睡一下吧。 | identical | ✓ |
  | vs_22_01 | 外面好像下雨了，你听！ | 外面好像下雨了，你听。 | ✓ |
  | vs_11_06 | 外面没有那么冷。 | 外面没有那么冷 | ✓ |
  | vs_10_18 | 这个字是这样写的。 | 这个字是这样写的 | ✓ |
  | vw_05_06 | 这么 | 这吗？ | ✓ homophone. The pitch falls 360 → 133 Hz, the same falling contour as 那么 (296 → 163 Hz), so it is zhème, not a rising question. |
  | vw_01_25 | 学生 | 学生 | ✓ |
  | vw_00_25 | 后 | 后 | ✓ |
  | vw_01_23 | 号 | 好 | ✓ homophone. The pitch falls 317 → 163 Hz, a 4th tone like 后 / 对 / 是, while the 好 clip vw_16_00 dips and rises (176 → 129 → 252 Hz). So it is hào. |
  | vw_10_21 | 鞋 | 邪 | ✓ homophone (both xié) |
  | vw_10_06 | 附近 | 附近 | ✓ |
  | vsay_10 | 我的 | 我的？ | ✓ |
  | vsay_04 | 好吗 | 好吗？ | ✓ |
  | vsay_07 | 很长 | 很长 | ✓ |
  | vsay_00 | 一只猫 | 一只猫 | ✓ |

  No clip says a different line, is cut off, or contains part of a neighbour: each transcript's words fill the clip, with no extra syllable at either end.
- **Build-up and search.**
  - Browse lists 300, 497 and 993 words at HSK 1, 2 and 3, with this level's words first and the 0, 300 and 497 lower-level words badged with their level. No row is above the level.
  - The scope chips read `HSK 1–2` / `HSK 2 only` and `HSK 1–3` / `HSK 3 only`. `HSK 2 only` gives 197 words and `HSK 3 only` gives 496. HSK 1 has no chips.
  - I searched every one of the 993 words by hanzi, tone-marked pinyin, toneless pinyin and first meaning at each level (11,916 queries). No query returned a word above the level, and every word at or below the level was found by all four of its queries.
  - Spot checks: `lv` → 绿色 / 绿茶 / 旅游 / 红绿灯; `nǚ` → 女…; `Zhōngguó` and `zhongguo` → 中国; `shei` → 谁; padded `  朋友 ` works.
- **Saved.** HSK 1: 饺子, 苹果, 本. HSK 2 adds 准备, 运动, 介绍. HSK 3 adds 菜单, 碗, 提高 and 辣 (HSK 4, the documented saved-word exception in `docs/architecture.md:32`).
- **Level lock with screens open.**
  - All 52 screens were mounted at once, and each of the 8 pickers (Listening, OnboardingLevel, ProfileLevels, TalkToMe, TestMe, Vocabulary through its real menu item, Writing, WritingChoose) switched from each level to each level. Before the switch, the hub was on Browse with `HSK N only` and a query.
  - That gave 432 Vocabulary-screen comparisons. After every switch to a new level, each of the six Vocabulary screens rendered exactly what a fresh mount at the target level renders, with no word or label above it. The only differences are same-level picks from other hubs, where the Vocabulary hub keeps its own query and scope, which is expected.
- **Level lock mid-flow.** I set up six scenarios at a start level and then switched level: Learn open on a lower-level word, the daily set at card 3, the Saved deck, a review card rated, a quiz question answered, and Browse with a scope, a topic and a query. Over 5 level pairs (30 runs), every open screen matched a fresh mount at the new level.
- **Random walks.** 360 walks of 50 taps from each of the six Vocabulary screens at HSK 1–3, following links with the canvas kept mounted and typing queries, covered 18,000 states. None threw, showed `undefined` / `NaN` / `[object …]`, showed an HSK label above the level, or showed a multi-character catalogue word above the level.
- **Garbage in storage.** 24 garbage values were written to all five `vocabulary.*` handoff keys at once:
  - malformed JSON;
  - `null`, `0`, `-1`, `99`, `"3"`, `3.5`, `{}`, `[]`, `true`;
  - `"__proto__"`, `"constructor"`;
  - words at the wrong level (`{"word":"还","level":4}`, `{"word":"着","level":3}`, `{"word":"还","level":2}`), with a string level, or named `"toString"`;
  - foreign saved sources;
  - bad focus lists, ratings and missed indices.

  With these, all six screens at HSK 1–3 rendered 10,694 states while pressing buttons, with no exception and no `undefined` / `NaN`. A stale pick above the level (`还` at level 4 while at HSK 3, `着` at level 3 while at HSK 2) opens the daily set instead.
- **About 1,000 rows.** Browse at HSK 3 renders 993 rows (2,002 clickable elements) with no empty word, pinyin, meaning or status, and the count label reads `993 words`.
- **Chinese.**
  - I read about 420 cards in full: every fifth card of the catalogue, every `say` card, and a second sample at another offset. They span HSK 1–3 and all ten batches plus the hand cards, and I checked word, pinyin, part of speech, meanings, measure words, character glosses, sentence, sentence pinyin and English.
  - The sentences are natural and at the level, the English matches, and the word is used in its first meaning (apart from `M2` and `m7`).
  - I listed every polyphonic character in every example sentence by the syllable its exPinyin gives it: 923 occurrences of 还, 得, 长, 地, 着, 行, 种, 只, 为, 好, 觉, 了, 都, 重, 便, 少, 教, 数, 假, 空, 当, 相, 应, 发, 乐, 干, 差, 调, 分, 处, 难, 正, 要, 没, 系, 结, 场, 看, 中, 和, 给, 兴 and 几. All are correct in context, for example 还书 huán, 我得回家 děi, 长得真快 zhǎng, 银行 háng, 自行车 xíng, 要求 yāo, 几乎 jī and 不太了解 liǎo.
  - The 一 / 不 tone changes are enforced by the checker, and the ones I read were right, for example 一个人 yí gè, 一本 yì běn, 第一天 dì yī and 不太 bú tài.
  - All 24 `say` texts read the card's reading, and all except 走吧 (`m1`) are at the level.

**Credits spent:** I made 20 Scribe transcriptions on the user's ElevenLabs account. The per-generation prices sum to about **175 credits** (3.7–18.1 each), and the account's usage counter moved from 9,558 to 9,699 (**+141**) when I checked after the last one. I also ran one free `estimate_only` call. The flow is "Breaker round 10 r11 clip check".

---

## Round-11 Summary by Area and Severity

| Area | Critical | Major | Minor | Total |
|---|---:|---:|---:|---:|
| **Card data & build** | 0 | 2 (`M1`, `M2`) | 3 (`m1`, `m4`, `m7`) | **5** |
| **Validator** | 0 | 0 | 1 (`m8`) | **1** |
| **Vocabulary screens** | 0 | 0 | 5 (`m2`, `m3`, `m5`, `m6`, `m9`) | **5** |
| **Audio** | 0 | 0 | 0 (`m1` is a text choice, the clip itself is right) | **0** |
| **Total** | **0** | **2** | **9** | **11** |

## Round 11 breaker fixes (coordinator)

M1, M2, m2, m4, m6 and m9 were fixed by code-quality round 11 (`0a6d552`). The rest:

| Finding | Fix |
|---|---|
| m1 吧 plays 走吧 | `SAY_PARTICLES['吧']` is now 好吧 (HSK 1), recorded as `vsay_18` (3 credits). The build runs `vocab_check.say_errors` on every say text and stops on a word above the card's level; the validator does the same for `wordSay`. The old `vsay_12` clip stays in the folder but no card plays it. |
| m3 quiz asks `New` words | `deck_refs` collects the quiz answers; the build gives each quizzed word at least `learning`. Browse no longer shows a quiz word as New. |
| m5 English search unranked | Browse ranks results (`queryRank`): exact hanzi or a whole English meaning first (each "a, b" alternative counts, "to " ignored), then whole toneless pinyin, then the start of the hanzi or pinyin or a whole English word, then anything inside. `he` → 他 first, `ten` → 十, `go` → 行 走 去, `one` → 一. |
| m7 card nits | 音乐: measure words 首 / 段 (首 is HSK 4, so 段 shows). 结婚, 复习: no measure word; the build now drops measure words on any card without a noun or measure-word sense. 卡: gloss "card". 上海 is accepted as the one place name outside the lists (added to `NAMES`). The four bound-morpheme sentences (出门, 后面, 桌子, 服务员) are kept on purpose: 出, 面, 子 and 员 are cards for the part they play inside such words. HSK 1 nouns without a measure word stay as they are (the usual one is above HSK 1). |
| m8 validator passes by luck | `segment_card` keeps the card's word as one segment for the pinyin and level checks; any segment that is not a list word warns (26 warnings, all bound characters such as 杯 / 儿 / 没 or longest-match splits such as 一下\|午, all read correctly); `say_errors` checks say texts. New tests in `scripts/tests/test_vocab_check.py`. |

Checks after the fixes: `vocab_check` 995 cards, 0 errors; `vocab_build --check`; `passrule --check`; `dc_check`; `test_vocab_check` all passed; `vocab_dupes` 0 pairs; screen suites sweep 156, walk 310, r9b 35, m2q 216, lq_exam 81, lock (6 level pairs), needs: 0 failures.

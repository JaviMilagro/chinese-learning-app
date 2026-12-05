# Breaker Report

Adversarial audit of all 25 screens in `design/*.dc.html`, `design/canvas.json`, and all 5 section specifications in `docs/`.

**Summary counts**
- **Critical:** 8
- **Major:** 17
- **Minor:** 6
- **Total:** 31

---

## Critical

### 1. Acoustic tone coaching promised on a stack that cannot perform acoustic tone scoring
- **Severity:** critical
- **File & line:** `design/TalkToMeFeedback.dc.html:91-119`, `design/TalkToMeMicDenied.dc.html:45`, `docs/talk-to-me.md:137,173,216-233,315`, `README.md:7,29`
- **What is wrong:** Talk To Me ships a full "Tones to work on" diagnostic card, a mic-permission promise to "give tone feedback", and an ElevenLabs system prompt instructing the LLM to track subtle tone pronunciation errors silently during conversation. The planned stack (`README.md:29`, ElevenLabs Conversational AI) relies on ASR-to-text transcription that normalizes slightly off tones to Chinese characters; an LLM reading text transcripts cannot hear pitch contours or tell that `饺` sounded "close to 2nd tone (`jiáo`)". Even `docs/talk-to-me.md:315` acknowledges this limitation in Open Question #1, yet the approved screens and agent prompt promise the capability anyway.
- **Concrete evidence:**
  - `design/TalkToMeFeedback.dc.html:100`: `Sounded close to 2nd tone (jiáo). Dip low on 饺 (jiǎo) before light 子 (zi).`
  - `design/TalkToMeFeedback.dc.html:113`: `Keep 单 (dān) high and flat after the sharp fall on 菜 (cài).`
  - `design/TalkToMeMicDenied.dc.html:45`: `Talk To Me needs your microphone so your AI tutor can hear your Mandarin and give tone feedback.`
  - `docs/talk-to-me.md:137`: `Note recurring tone issues silently in your session memory so they appear in the post-session feedback`
  - `docs/talk-to-me.md:315`: `Standard LLM + ASR pipelines transcribe Mandarin to characters and often auto-correct slightly off tones, meaning they cannot reliably tell whether a learner pronounced 饺 as 2nd tone (jiáo) instead of 3rd (jiǎo).`
- **Proposed fix:** Either add an explicit Mandarin acoustic pronunciation/tone assessment service (e.g. Azure Pronunciation Assessment or SpeechSuper on the raw user audio stream) to the architecture and `README.md` stack, OR remove acoustic pitch claims from `TalkToMeFeedback.dc.html`, `TalkToMeMicDenied.dc.html`, and the ElevenLabs system prompt in v1, replacing "Tones to work on" with transcript-grounded "Phrases to practise aloud" (words the learner hesitated on or ASR misheard).

### 2. Phonologically wrong pitch-contour diagram for `饺子 (jiǎozi)` (3rd + neutral tone)
- **Severity:** critical
- **File & line:** `design/TalkToMeFeedback.dc.html:95-100`
- **What is wrong:** The SVG tone diagram for `饺子 (jiǎozi, 3rd + neutral)` draws a single continuous dipping-and-rising **full citation 214 third-tone contour** instead of a two-syllable `half-third (21) + neutral` contour. In Standard Mandarin, a 3rd tone before a neutral tone (`轻声`) is realized as a **half-third tone (low falling/flat `21`)** and never rises; the neutral tone `子 (zi)` is then articulated as a separate short mid-high target (`4`). Showing a sweeping rise up to `y=7` actively teaches the most common L2 Mandarin 3rd-tone pronunciation error, and clashes with `菜单` (`TalkToMeFeedback.dc.html:109`), which properly draws two separate syllable strokes.
- **Concrete evidence:**
  - `design/TalkToMeFeedback.dc.html:96`: `<svg width="32" height="24" viewBox="0 0 32 24" fill="none"><path d="M4 11 C10 19, 18 21, 28 7" stroke="#5B4FD9" stroke-width="2.6" stroke-linecap="round"></path></svg>` (starts at `y=11`, dips to `y=21`, rises to high `y=7` in one unbroken stroke).
  - `design/TalkToMeFeedback.dc.html:99`: `饺子 · jiǎozi 3rd + neutral · dumplings`
- **Proposed fix:** Replace the SVG path with two distinct elements matching Standard Mandarin phonetics: a low falling/flat half-third curve (`21`, e.g. `M3 15 Q9 20 16 19`) for `饺 (jiǎo)` and a separate mid-high dot (`<circle cx="25" cy="11" r="2.2">`) for neutral `子 (zi)`. Update the coaching copy to clarify that `饺` stays low without rising back up before `子`.

### 3. False grammatical rule and defensible second answer on `或者` vs `还是` gap-fill
- **Severity:** critical
- **File & line:** `design/TestMeFeedback.dc.html:46,90-97,114-126`, `design/TestMeResults.dc.html:101-102`, `docs/test-me.md:104-112`
- **What is wrong:** Two compounding Chinese content errors affect Q4 (`周末我们去爬山，___ 在家看电影都可以。`):
  1. **Defensible second answer:** Because the sentence ends in `都可以` ("either is fine"), the free-choice concessive pattern `（不管）A 还是 B 都可以` is productive and natural in spoken Mandarin (e.g., `去爬山还是在家看电影都可以`). Marking `还是` flatly wrong on a `…都可以` sentence creates a disputable item for learners with real-world Mandarin exposure.
  2. **False grammar rule taught in feedback:** Both `TestMeFeedback` and `TestMeResults` teach the absolute rule `"还是 = 'or' in questions"` vs `"或者 = 'or' in statements"`. In Mandarin, `还是` is **mandatory** in declarative statements containing indirect/embedded questions (e.g., `我不知道去爬山还是看电影。`) and standard in `不管/无论 A 还是 B，都…` statements.
- **Concrete evidence:**
  - `design/TestMeFeedback.dc.html:46`: `周末我们去爬山，{{blankText}}在家看电影都可以。`
  - `design/TestMeFeedback.dc.html:91-96`: `还是 · háishi — “or” in questions` / `或者 · huòzhě — “or” in statements`
  - `design/TestMeFeedback.dc.html:116`: `还是 (háishi) is for questions ("hiking or a movie?"). Because this sentence is a statement ("either is fine"), use 或者 (huòzhě).`
  - `design/TestMeResults.dc.html:102`: `Picked 还是 — use 或者 for "or" in statements, 还是 in questions.`
- **Proposed fix:** Rewrite the sentence without `都可以` so `还是` is unambiguously ungrammatical (e.g., `周末我们打算去爬山，___ 在家看电影。`, *"This weekend we plan to go hiking or watch a movie at home."*). Qualify the explanation so it does not teach a falsehood: explain that `或者` presents open alternatives in ordinary statements, while `还是` is used in direct/indirect choice questions (e.g., `你去爬山还是看电影？` / `我不知道去爬山还是看电影。`).

### 4. Multiple Chinese words misclassified at the wrong HSK level (HSK 2.0 standard)
- **Severity:** critical
- **File & line:** `design/Vocabulary.dc.html:174-175`, `design/WritingSummary.dc.html:40,123`, `docs/writing.md:202`, `design/Listening.dc.html:139`, `docs/listening.md:119,139,145,245`, `docs/talk-to-me.md:102,159`
- **What is wrong:** Checked against the official **Hanban HSK 2.0 (2012, Levels 1–6)** vocabulary list (the standard explicitly referenced by `docs/vocabulary.md:186`, `docs/test-me.md:189`, and `docs/listening.md:245`; high confidence):
  1. `design/Vocabulary.dc.html:174` places **`鼓励` (`gǔlì`)** and **`适应` (`shìyìng`)** in **HSK 5**, when both are officially **HSK 4** in HSK 2.0.
  2. `design/Vocabulary.dc.html:175` places **`启发` (`qǐfā`)**, **`趋势` (`qūshì`)**, and **`平衡` (`pínghéng`)** in **HSK 6**, when all three are officially **HSK 5** in HSK 2.0.
  3. `design/WritingSummary.dc.html:40,123` includes **`缘` (`yuán`, fate, destiny)** inside `"5 characters practised · HSK 3"`. Under HSK 2.0, `缘分` is **not listed in Levels 1–6 at all** (and under HSK 3.0 it is **Bands 7–9**). Moreover, `docs/writing.md:202` makes two false claims about its level (*"HSK 5/6 in HSK 2.0 (and HSK 4 in HSK 3.0)"*).
  4. `docs/listening.md:119,245` claims its 3 sample scripts *"strictly fit HSK 1–3 under the classic HSK 2.0 list"*, yet Clip 2 uses **`散步` (`sànbù`)** (`docs/listening.md:145`, officially **HSK 4** in HSK 2.0) and titles Clip 2 **`日常句子` (`rìcháng jùzi`)** (`design/Listening.dc.html:139`, `docs/listening.md:139`), where **`日常`** is officially **HSK 5** in HSK 2.0 (HSK 4 in HSK 3.0).
  5. `docs/talk-to-me.md:159` uses **`欢迎光临`** in the **HSK 1–2** first message (`光临` is **HSK 5** in both HSK 2.0 and HSK 3.0), while `docs/talk-to-me.md:102` assigns **`虽然…但是`** (HSK 2) and **`如果…就`** (HSK 3) as **HSK 4** connectors.
- **Concrete evidence:**
  - `design/Vocabulary.dc.html:174`: `5: { ..., preview: [['鼓励','gǔlì'],['效率','xiàolǜ'],['珍惜','zhēnxī'],['挑战','tiǎozhàn'],['适应','shìyìng']] }`
  - `design/Vocabulary.dc.html:175`: `6: { ..., preview: [['启发','qǐfā'],['弥补','míbǔ'],['趋势','qūshì'],['平衡','pínghéng'],['突破','tūpò']] }`
  - `design/WritingSummary.dc.html:40,123`: `5 characters practised · HSK 3` / `h: '缘', p: 'yuán', m: 'fate, destiny'`
  - `docs/writing.md:202`: `use 缘 (yuán, as in yuánfèn), which is HSK 5/6 in HSK 2.0 (and HSK 4 in HSK 3.0).`
  - `docs/listening.md:139,145,245`: `日常句子` / `我们去公园散步吧。` / `The 3 sample scripts above strictly fit HSK 1–3 under the classic HSK 2.0 list`
  - `docs/talk-to-me.md:102,159`: `HSK 4 ... connectors (虽然…但是, 如果…就)` / `HSK 1–2 ... 你好！欢迎光临。你想吃什么？`
- **Proposed fix:** Pick one HSK standard (HSK 2.0 or HSK 3.0) app-wide and validate every sample word against its official wordlist. Replace `鼓励`/`适应` in HSK 5 and `启发`/`趋势`/`平衡` in HSK 6 with true HSK 5/6 words; replace `缘` in the HSK 3 Writing session with an HSK 3 character (e.g., `解` or `择`); replace `日常句子` and `散步` in HSK 3 Listening with HSK 1–3 equivalents (e.g., `每天的句子` / `走一走`); simplify the HSK 1–2 Talk To Me greeting to `你好！欢迎！你想吃什么？` and fix `docs/talk-to-me.md:102` to cite true HSK 4 connectors (e.g., `不仅…而且`, `既然…就`).

### 5. Vocabulary Browse search input is completely non-functional
- **Severity:** critical
- **File & line:** `design/Vocabulary.dc.html:122,162,218`
- **What is wrong:** The search bar on the Browse tab has no `value`, `onInput`, or `onChange` bindings, no `query` state in `this.state`, and `renderVals()` only filters `catalog` by `st.topic`. Typing hanzi, pinyin, or English into the input does nothing.
- **Concrete evidence:**
  - `design/Vocabulary.dc.html:122`: `<input placeholder="Search hanzi, pinyin or meaning" aria-label="Search vocabulary words" style="...">`
  - `design/Vocabulary.dc.html:162`: `this.state = { tab: 'today', level: 3, levelOpen: false, topic: 'All', playing: '' };`
  - `design/Vocabulary.dc.html:218`: `var filtered = catalog.filter(function (w) { return st.topic === 'All' || w.topic === st.topic; });`
- **Proposed fix:** Add `query: ''` to state, wire `value="{{query}}" onInput="{{onQuery}}" onChange="{{onQuery}}"` plus a clear button and empty-search state (matching `WritingChoose.dc.html:42-47,92-101`), and filter `catalog` against `w.h`, tone-marked `w.p`, ASCII pinyin, and `w.m`.

### 6. "Send to Vocabulary" and "Send to Review" actions have no receiving screen or contract
- **Severity:** critical
- **File & line:** `design/TalkToMeFeedback.dc.html:123,142,178`, `design/TestMeQuiz.dc.html:88`, `design/TestMeFeedback.dc.html:86`, `design/TestMeListen.dc.html:128`, `design/TestMeResults.dc.html:80,86`, `design/Vocabulary.dc.html`, `docs/vocabulary.md:132`, `docs/test-me.md:190`, `docs/talk-to-me.md:320`
- **What is wrong:** Two sections promise cross-section routing that no receiving screen implements:
  1. `TalkToMeFeedback.dc.html` offers `"Send 3 words to Vocabulary"` (including `辣`, tagged **HSK 4**, during an HSK 3 call). Yet `Vocabulary.dc.html` has no inbox, badge, or `"From Talk To Me"` deck, and `docs/vocabulary.md:132` explicitly restricts discovery to words from the active HSK level.
  2. All four Test Me exercise/results screens offer `+ Review` and `"Send all missed items to Review"` for mixed item types (grammar gap-fills like `或者/还是`, pinyin items like `选择`, listening clips). No receiving Review screen exists: `VocabularyReview` only handles word flashcards, `WritingReview` only handles single characters, `ListeningReview` only handles full clips, and none of them mention or link with Test Me.
- **Concrete evidence:**
  - `design/TalkToMeFeedback.dc.html:123,178,200`: `NEW WORDS FOR VOCABULARY` / `{ zh: '辣', ..., hsk: 'HSK 4' }` / `'Send ' + count + ' words to Vocabulary'`
  - `design/TestMeResults.dc.html:149`: `'Send all missed items to Review'`
  - `docs/vocabulary.md:132`: `Only words from the active HSK level are queued for daily discovery.`
  - `docs/test-me.md:190`: `2. Where does "Send to Review" route?`
- **Proposed fix:** Define and design the receiving contract: (a) add a `"Saved from Talk To Me & Quizzes"` queue/filter in `Vocabulary.dc.html` (explicitly allowing out-of-band words like HSK 4 `辣` alongside their HSK badge), and (b) specify exact routing for non-vocabulary Test Me items (grammar/sentence & listening items route to Test Me's own `"Retest missed items"` queue, and rename the Test Me button accordingly to `"+ Retest queue"` or `"+ Vocabulary"` per item type so learners know where items actually go).

### 7. Two Talk To Me screens are completely unreachable (0 inbound links)
- **Severity:** critical
- **File & line:** `design/TalkToMeMicDenied.dc.html`, `design/TalkToMeOffline.dc.html`, `design/TalkToMe.dc.html`, `design/TalkToMeLive.dc.html`
- **What is wrong:** Static link analysis across all 25 `.dc.html` files shows **0 inbound `<a href>` links** to `TalkToMeMicDenied.dc.html` and `TalkToMeOffline.dc.html`. While both have outbound links back to `TalkToMe.dc.html` / `TalkToMeLive.dc.html` / `TalkToMeFeedback.dc.html`, a reviewer or tester clicking through the app from `Main.dc.html` can never reach either error/recovery screen.
- **Concrete evidence:**
  - Inbound link scan across all 25 `design/*.dc.html` files:
    - `UNREACHABLE (0 inbound links): TalkToMeMicDenied.dc.html`
    - `UNREACHABLE (0 inbound links): TalkToMeOffline.dc.html`
- **Proposed fix:** Add subtle prototype/state preview triggers (or a documented dev-state link in the footer of `TalkToMe.dc.html` → `TalkToMeMicDenied.dc.html` and `TalkToMeLive.dc.html` → `TalkToMeOffline.dc.html`) if the canvas prototype is meant to be navigated end-to-end, or clearly annotate them in `design/canvas.json` as system-triggered states.

### 8. Mathematically impossible SRS intervals in `VocabularyReview.dc.html` and conflicting SRS rules across Writing & Vocabulary
- **Severity:** critical
- **File & line:** `design/VocabularyReview.dc.html:220,238`, `docs/vocabulary.md:28-60`, `docs/writing.md:83,87-116`, `design/WritingRecall.dc.html:68,90,95`
- **What is wrong:** Three separate spaced-repetition contradictions break the shared SRS claim:
  1. **Impossible numbers in `VocabularyReview.dc.html`:** Card 5 (`简单`, line 238) displays `Hard: 3 days`, `Good: 7 days`, `Easy: 12 days`. Under `docs/vocabulary.md:53-55` (`Hard = max(1, round(intervalDays * 1.2))`, `Good = round(intervalDays * ease)`, `Easy = round(intervalDays * ease * 1.3)`, integer `intervalDays`, `ease ∈ [1.3, 2.8]`), an exhaustive search over all integer `intervalDays` and `ease ∈ [1.30, 2.80]` yields **0 valid solutions** (`intervalDays = 2` gives `Hard = 2, Easy ≤ 7`; `intervalDays = 3` gives `Hard = 4, Easy ≤ 11`). Similarly, Card 3 (`选择`, line 220: `2 days, 4 days, 7 days`) requires `ease ≥ 2.51` at `reps = 1`, which is unreachable from initial `ease = 2.3` after 1 review (`max 2.45 → Easy = round(2 * 2.45 * 1.3) = 6 days`).
  2. **Vocabulary and Writing specs contradict each other while claiming a shared function (`docs/vocabulary.md:60`):**
     - `Again`: `10 min` in-session re-queue + `1d` (`docs/vocabulary.md:52`) vs `1 day` only (`docs/writing.md:106`).
     - `Hard` at `reps = 1`: `max(1, round(intervalDays * 1.2))` (`docs/vocabulary.md:53`) vs `1 day` (`docs/writing.md:107`).
     - `Good` at `reps = 1`: **4 days** (`docs/vocabulary.md:54`) vs **6 days** (`docs/writing.md:108`).
     - `Easy` at `reps = 1` & ease bonus: `round(intervalDays * ease * 1.3)` and `+0.15` (`docs/vocabulary.md:55`) vs **10 days** and `+0.10` (`docs/writing.md:109`).
     - Max interval cap: **180 days** (`docs/vocabulary.md:59`) vs **90 days** (`docs/writing.md:111`).
     - Mastery threshold: `reps >= 4 && intervalDays >= 21` (`docs/vocabulary.md:58`) vs `reps >= 2 && intervalDays >= 6` (`docs/writing.md:116`).
  3. **Writing's own script contradicts `docs/writing.md`:** `WritingRecall.dc.html:90` maps `m >= 3` to `'hard'` forever (never `'again'` for `>= 5` mistakes per `docs/writing.md:93`), and `this.restart` (`WritingRecall.dc.html:68`) resets HanziWriter mistakes to 0 instead of accumulating `recallMistakes` per `docs/writing.md:83`.
- **Concrete evidence:**
  - `design/VocabularyReview.dc.html:238`: `ints: ['10 min', '3 days', '7 days', '12 days']` (0 solutions under `docs/vocabulary.md:53-55`).
  - `design/VocabularyReview.dc.html:220`: `ints: ['10 min', '2 days', '4 days', '7 days']`.
  - `docs/vocabulary.md:60`: `Writing and Vocabulary can share the exact same SRS calculation function (nextSchedule(record, rating))`
  - `design/WritingRecall.dc.html:68,90`: `this.restart = () => this.quiz();` / `result: m === 0 ? 'easy' : m < 3 ? 'good' : 'hard'`
- **Proposed fix:** Define one canonical `nextSchedule(record, rating, config)` spec (with explicit per-section config only where intentionally different, such as `maxIntervalDays`), recompute the sample intervals in `VocabularyReview.dc.html` from that formula (e.g. `intervalDays=3, ease=2.3 → Hard: 4 days, Good: 7 days, Easy: 9 days`), and update `WritingRecall.dc.html` to accumulate mistakes across restarts and rate `>= 5` mistakes as `again`.

---

## Major

### 9. `WritingSummary.dc.html` shows `1 mistake · 1 auto-hint`, impossible under `showHintAfterMisses: 2`
- **Severity:** major
- **File & line:** `design/WritingSummary.dc.html:132`, `design/WritingTrace.dc.html:92`, `docs/writing.md:16,79`
- **What is wrong:** The breakdown for `环 (huán)` claims `1 mistake · 1 auto-hint` in Trace. Because Hanzi Writer is configured with `showHintAfterMisses: 2`, at least **2** mistakes on the same stroke are required to trigger a single auto-hint.
- **Concrete evidence:**
  - `design/WritingSummary.dc.html:132`: `traceDetail: '1 mistake · 1 auto-hint',`
  - `design/WritingTrace.dc.html:92`: `this.w.quiz({ showHintAfterMisses: 2, highlightOnComplete: true,`
  - `docs/writing.md:16`: `After 2 wrong attempts on a stroke, Hanzi Writer automatically flashes a stroke hint (showHintAfterMisses: 2)`
- **Proposed fix:** Change `环`'s `traceDetail` in `WritingSummary.dc.html:132` to `'2 mistakes · 1 auto-hint'` (matching `选` on line 139).

### 10. Progress bar widths contradict `1 / 5` labels on `WritingTrace.dc.html` and `WritingRecall.dc.html`
- **Severity:** major
- **File & line:** `design/WritingTrace.dc.html:26-27`, `design/WritingRecall.dc.html:26-27`
- **What is wrong:** Both screens display `1 / 5` in the header, yet `WritingTrace` fills the progress bar to **40%** (`2 / 5`) and `WritingRecall` fills it to **80%** (`4 / 5`). Even if meant as sub-progress within character 1 of 5, 40% and 80% imply the session is nearly finished on the first character.
- **Concrete evidence:**
  - `design/WritingTrace.dc.html:26-27`: `<span>TRACE</span><span>1 / 5</span>` with `<div style="width: 40%; ...">`
  - `design/WritingRecall.dc.html:26-27`: `<span>FROM MEMORY</span><span>1 / 5</span>` with `<div style="width: 80%; ...">`
- **Proposed fix:** Set `WritingTrace` (`1 / 5`) to `width: 10%` (halfway through character 1 of 5) and `WritingRecall` (`1 / 5`) to `width: 20%` (completing character 1 of 5), matching the `(index * 2 + phase) / (total * 2)` progression.

### 11. `WritingReview.dc.html` contradicts its own empty-state copy, its spec, and `WritingChoose.dc.html`
- **Severity:** major
- **File & line:** `design/WritingReview.dc.html:34-35,46,121-122`, `design/WritingChoose.dc.html:124-132,156`, `docs/writing.md:91-94,149`
- **What is wrong:** `WritingReview` displays `Due now (0)` with copy *"No mistakes to review... Any character you miss or reveal while writing from memory will wait for you here"*, yet its own `Scheduled (4)` tab lists `境` (*"Last: revealed answer in Recall"*) and `选` (*"Last: 3 mistakes in Recall"*). Meanwhile `docs/writing.md:93-94,149` defines `dueMistakes[]` as characters with `inMistakesQueue` (which includes `again` and `hard`) or overdue, and `WritingChoose.dc.html:124-132` shows **6** active due/mistake items (`境`, `择` as `mistake`; `环`, `选`, `解`, `简` as `due`).
- **Concrete evidence:**
  - `design/WritingReview.dc.html:34-35,46`: `Due now (0)` / `Scheduled (4)` / `Any character you miss or reveal while writing from memory will wait for you here.`
  - `design/WritingReview.dc.html:121-122`: `{ h: '境', ..., note: 'Last: revealed answer in Recall', due: 'Tomorrow' }`, `{ h: '选', ..., note: 'Last: 3 mistakes in Recall', due: 'Tomorrow' }`
  - `design/WritingChoose.dc.html:125,127`: `{ h: '境', ..., st: 'mistake' }`, `{ h: '择', ..., st: 'mistake' }`
- **Proposed fix:** Align the prototype state across `WritingChoose` and `WritingReview` (either show `境` and `择` in `Due now (2)` with a toggle to preview the empty first-use state, or clarify in the copy that mistakes from today's session appear in `Due now` starting tomorrow).

### 12. Dead unreachable `Choose` tab markup and handler left inside `Writing.dc.html`
- **Severity:** major
- **File & line:** `design/Writing.dc.html:36,77-94,104`
- **What is wrong:** Line 36 turned the `Choose` tab into `<a href="WritingChoose.dc.html">`, but lines 77–94 still contain an entire inline Choose UI (`<sc-if value="{{isChoose}}">`, including an unwired `<input>` on line 81) and `this.showChoose` (line 104) that can never be triggered.
- **Concrete evidence:**
  - `design/Writing.dc.html:36`: `<a href="WritingChoose.dc.html" role="tab" aria-selected="{{isChoose}}" ...>Choose</a>`
  - `design/Writing.dc.html:77,81,104`: `<sc-if value="{{isChoose}}" ...>` / `<input placeholder="Search character, pinyin or meaning" ...>` (no `onInput`/`onChange`) / `this.showChoose = () => this.setState({ tab: 'choose' });`
- **Proposed fix:** Remove the unreachable `<sc-if value="{{isChoose}}">` block and unused `showChoose`/`picked`/`chars` state from `Writing.dc.html`, letting `WritingChoose.dc.html` own the Choose screen cleanly.

### 13. Dead buttons with no `onClick` handlers across `Main` and `Writing`
- **Severity:** major
- **File & line:** `design/Main.dc.html:28`, `design/Writing.dc.html:29`, `design/WritingChoose.dc.html:30`, `design/WritingTrace.dc.html:37`, `design/WritingRecall.dc.html:38`
- **What is wrong:** Five interactive `<button>` elements have no `onClick` handler and do nothing when tapped: the Home `Profile` button (and no Profile/onboarding HSK-selection screen exists anywhere), the `HSK 3 ▾` level selectors in `Writing` and `WritingChoose` (unlike `Vocabulary`, `TestMe`, `Listening`, and `TalkToMe` whose HSK buttons work), and the pronunciation speaker buttons in `WritingTrace` and `WritingRecall` (unlike `VocabularyLearn`, `VocabularyReview`, and `TalkToMeFeedback` which give UI feedback on tap).
- **Concrete evidence:**
  - `design/Main.dc.html:28`: `<button aria-label="Profile" style="...">` (no `onClick`)
  - `design/Writing.dc.html:29`: `<button aria-label="Change level, current HSK 3" style="...">HSK 3` (no `onClick`)
  - `design/WritingChoose.dc.html:30`: `<button aria-label="Change level, current HSK 3" style="...">HSK 3` (no `onClick`)
  - `design/WritingTrace.dc.html:37`: `<button aria-label="Play pronunciation" style="...">` (no `onClick`)
  - `design/WritingRecall.dc.html:38`: `<button aria-label="Play pronunciation" style="...">` (no `onClick`)
- **Proposed fix:** Wire interactive level selectors on `Writing` and `WritingChoose`, add visual playing-state feedback to the speaker buttons on `WritingTrace` and `WritingRecall`, and design/link a Profile/HSK-picker sheet from `Main.dc.html:28`.

### 14. `Vocabulary.dc.html` Browse list ignores HSK level changes, `~4 min` is static, and `方便` contradicts its own status
- **Severity:** major
- **File & line:** `design/Vocabulary.dc.html:72,170-175,198-218`
- **What is wrong:** Three internal data contradictions occur on `Vocabulary.dc.html`:
  1. Switching the HSK dropdown to HSK 1, 2, 4, 5, or 6 updates the Browse heading (`HSK 1 WORD LIST`, `All HSK 1`), yet `catalog` (lines 198–211) is hardcoded to 12 HSK 3 words (`地图`, `字典`, `护照`, `环境`, etc.).
  2. The review time estimate `~4 min` (line 72) is hardcoded even as `dueTotal` changes from `6` (HSK 1) to `20` (HSK 6).
  3. On HSK 3, `方便` is listed under `"Today's new words"` (line 172), yet in the Browse `catalog` on the same screen (line 205), `方便` has `status: 'Learning'` (already started, not `'New'`).
- **Concrete evidence:**
  - `design/Vocabulary.dc.html:72`: `~4 min` (hardcoded literal)
  - `design/Vocabulary.dc.html:172`: `preview: [['字典','zìdiǎn'],['决定','juédìng'],['环境','huánjìng'],['方便','fāngbiàn'],['习惯','xíguàn']]`
  - `design/Vocabulary.dc.html:205`: `{ h: '方便', p: 'fāngbiàn', m: 'convenient', topic: 'Daily life', status: 'Learning' },`
  - `design/Vocabulary.dc.html:250`: `browseHeading: st.topic === 'All' ? 'HSK ' + st.level + ' WORD LIST' : st.topic.toUpperCase()`
- **Proposed fix:** Change `方便`'s Browse status to `'New'`, compute estimated review minutes dynamically from `cur.due` (e.g. `Math.max(1, Math.round(cur.due / 3))`), and key `catalog` by `st.level` (or show a per-level sample set when switching HSK levels).

### 15. `VocabularyReview.dc.html` never re-queues `Again` cards, and session counts contradict `Vocabulary.dc.html` & `VocabularySummary.dc.html`
- **Severity:** major
- **File & line:** `design/Vocabulary.dc.html:60,172`, `design/VocabularyReview.dc.html:182-192,194-240`, `design/VocabularySummary.dc.html:33,48,54-67,79-87,134-141`
- **What is wrong:**
  1. In `VocabularyReview.dc.html:182-192`, tapping `Again` shows a toast saying `"re-queued in 10 min"`, yet `rate()` unconditionally increments `idx` and sets `done: true` at card 5 — an `Again` card is never re-queued in the session as specified by `docs/vocabulary.md:57`.
  2. `Vocabulary.dc.html:172` advertises `12 DUE` (`3 overdue`, `9 due today`), `VocabularyReview.dc.html` only runs `5` cards (`1 overdue`), and `VocabularySummary.dc.html` displays `12 / 12` (`12 HSK 3 words reviewed · 4 min`, `1 Again + 2 Hard + 5 Good + 4 Easy = 12`, and `3 words Tomorrow`), yet its own `WORDS IN THIS SESSION` list (lines 134–141) contains only **6** words and only **2** items marked `soon: true` (`Tomorrow`), contradicting `"3 words Tomorrow"` directly above it on the same screen.
- **Concrete evidence:**
  - `design/VocabularyReview.dc.html:186-190`: `var msg = cur.hanzi + ' · ' + label + ' (' + (label === 'Again' ? 're-queued in 10 min' : 'next review ' + interval) + ')'; if (nextIdx >= words.length) { this.setState({ done: true, ... }); }`
  - `design/VocabularySummary.dc.html:79`: `3 words` / `Tomorrow` vs `design/VocabularySummary.dc.html:134-141`: only 6 items total, only 2 with `soon: true` (`伞`, `地图`).
- **Proposed fix:** In `VocabularyReview.dc.html`, maintain a mutable queue in state so rating `Again` appends the card back to the queue (up to the spec's 3-retry cap). In `VocabularySummary.dc.html`, align the `WORDS IN THIS SESSION` array with the header and bucket counts (either list all 12 words with 3 marked `Tomorrow`, or adjust the prototype summary counts to match the 5–6 words actually listed).

### 16. Measure word `个 (gè)` attached to verbs and abstract nouns in `VocabularyLearn` & `VocabularyReview`, contradicting `Vocabulary.dc.html` and `docs/vocabulary.md`
- **Severity:** major
- **File & line:** `design/VocabularyLearn.dc.html:138,145,159`, `design/VocabularyReview.dc.html:214`, `design/Vocabulary.dc.html:201,202,204`, `docs/vocabulary.md:138,178`
- **What is wrong:** `docs/vocabulary.md:138` states that measure words are *"Omitted cleanly for verbs, adjectives, adverbs, and abstract nouns without a specific classifier."* Yet `VocabularyLearn` displays `Measure word: 个 (gè)` on `决定` (verb/noun), `环境` (abstract mass noun, where `个` is unnatural unless modified like `一个好的环境`), and `习惯` (noun/verb), and `VocabularyReview` displays `mw: 个 (gè)` on `选择` (verb/noun). Meanwhile `Vocabulary.dc.html:201,202,204` omits `mw` for `决定`, `环境`, and `习惯`, creating an intra-section inconsistency.
- **Concrete evidence:**
  - `design/VocabularyLearn.dc.html:138,145,159`: `hanzi: '决定', ..., mw: '个 (gè)'`, `hanzi: '环境', ..., mw: '个 (gè)'`, `hanzi: '习惯', ..., mw: '个 (gè)'`
  - `design/VocabularyReview.dc.html:214`: `hanzi: '选择', ..., mw: '个 (gè)'`
  - `docs/vocabulary.md:138`: `Omitted cleanly for verbs, adjectives, adverbs, and abstract nouns without a specific classifier.`
- **Proposed fix:** Set `mw: ''` for `决定`, `环境`, `习惯`, and `选择` so the measure-word badge appears only for concrete nouns with specific classifiers (`本` for `字典`, `张` for `地图`, `把` for `伞`), matching `Vocabulary.dc.html` and `docs/vocabulary.md`.

### 17. `Listening.dc.html` drops HSK 5–6, ignores HSK level changes, and routes "Review missed clips" to the wrong clip and back-target
- **Severity:** major
- **File & line:** `design/Listening.dc.html:80-89,98,121-159`, `design/ListeningReview.dc.html:22,38,125-136`, `docs/listening.md:55,113`
- **What is wrong:** Three broken flows on `Listening.dc.html` / `ListeningReview.dc.html`:
  1. `this.levels = ['HSK 1', 'HSK 2', 'HSK 3', 'HSK 4']` (`Listening.dc.html:98`) completely omits **HSK 5** and **HSK 6**, violating `docs/agent-brief.md:7` and `docs/listening.md:55,113`.
  2. Cycling the HSK pill updates the list heading (`HSK 1 · ALL CLIP TYPES`) while displaying the exact same 3 HSK 3 clips (`在咖啡店`, `日常句子`, `去上海的火车`).
  3. On `Listening.dc.html:155`, **`The train to Shanghai`** (`去上海的火车`) is the clip with a missed question (`2 / 3 · Review`), whereas **`At the coffee shop`** (`在咖啡店`) has `status: 'Recommended'` (unplayed). Yet tapping `"Review missed clips · 1 clip with a missed phrase"` opens `ListeningReview.dc.html`, which displays `2/3` for **`At the coffee shop`** instead—and tapping the Back button (`ListeningReview.dc.html:22`) dumps the user into `ListeningQuiz.dc.html` rather than returning to `Listening.dc.html`.
- **Concrete evidence:**
  - `design/Listening.dc.html:98`: `this.levels = ['HSK 1', 'HSK 2', 'HSK 3', 'HSK 4'];`
  - `design/Listening.dc.html:131,155`: `At the coffee shop` (`status: 'Recommended'`) vs `The train to Shanghai` (`status: '2 / 3 · Review'`)
  - `design/ListeningReview.dc.html:22,38`: `<a href="ListeningQuiz.dc.html" aria-label="Back to Questions">` / `At the coffee shop · 在咖啡店`
- **Proposed fix:** Add `'HSK 5'` and `'HSK 6'` to `this.levels`, filter or tag sample clips by level, reconcile which clip has the `2 / 3 · Review` missed phrase (`At the coffee shop` vs `The train to Shanghai`), and have `ListeningReview`'s Back link return to the entry caller (`Listening.dc.html` when opened from `"Review missed clips"`).

### 18. `ListeningPlayer.dc.html` logic bugs: "Replay line" never starts playback, stale-state speed timer, static duration
- **Severity:** major
- **File & line:** `design/ListeningPlayer.dc.html:54,134,145-155,168-179`
- **What is wrong:**
  1. `replaySentence` (lines 150–155) updates `sec` and sets `note: 'Replaying line ' + (s + 1)`, but **never sets `playing: true` and never calls `startTimer()`**. From the initial paused state (`playing: false`), tapping `Line` displays `"Replaying line 2"` while playback remains paused and the Play icon remains unpressed.
  2. `toggleSpeed` (lines 145–149) calls `this.setState({ slow: nextSlow, ... })` and immediately calls `this.startTimer()`, which reads `this.state.slow` (line 170) rather than taking `nextSlow` as an argument. In any async/batched `setState` implementation, toggling `0.75×` while playing restarts the interval at the stale previous speed.
  3. Total clip duration (`0:28`, line 54) never adjusts when `0.75×` slow speed is toggled on (unlike `TestMeListen.dc.html:206`, which adjusts `0:04` → `0:05`).
- **Concrete evidence:**
  - `design/ListeningPlayer.dc.html:145-149`: `this.setState({ slow: nextSlow, ... }); if (this.state.playing) { this.stopTimer(); this.startTimer(); }` + line 170: `var stepMs = this.state.slow ? 1330 : 1000;`
  - `design/ListeningPlayer.dc.html:150-155`: `this.setState({ sec: start, note: 'Replaying line ' + (s + 1) });` (missing `playing: true` and `this.startTimer()`).
- **Proposed fix:** Pass `slow` explicitly into `startTimer(isSlow)`, have `replaySentence` start playback (`playing: true`, `stopTimer()`, `startTimer(this.state.slow)`), and compute displayed total duration (`0:37` at `0.75×` vs `0:28` at `1×`).

### 19. `ListeningQuiz.dc.html` bugs: invented speaker names, unlocked answers, and finishing Q3 unanswered
- **Severity:** major
- **File & line:** `design/ListeningQuiz.dc.html:74-76,93,157,186-187`
- **What is wrong:**
  1. Line 93 explains Q1 with `"Both Ming and Lin order green tea (lǜchá)."` — neither "Ming" nor "Lin" exists anywhere in `ListeningPlayer.dc.html`, `ListeningReview.dc.html`, or `docs/listening.md` (which strictly label speakers `A` and `B`).
  2. `choose` (line 157) never checks `if (hasAnswered) return;`, so after selecting a wrong answer and seeing the green correct option + transcript quote, the user can click the right option to change their answer to `"Correct!"`.
  3. Line 187 sets `showFinishLink: isLast` unconditionally, displaying the solid green `"See results & transcript"` CTA on Q3 **before the learner has answered Q3**.
- **Concrete evidence:**
  - `design/ListeningQuiz.dc.html:93`: `note: 'Both Ming and Lin order green tea (lǜchá).'`
  - `design/ListeningQuiz.dc.html:157`: `choose: function () { self.setState({ picked: i }); }`
  - `design/ListeningQuiz.dc.html:186-187`: `showNextBtn: !isLast, showFinishLink: isLast,`
- **Proposed fix:** Replace `"Ming and Lin"` with `"both speakers (A and B)"`, lock `choose` once `hasAnswered` is true, and gate `showFinishLink` on `isLast && hasAnswered` (or show a muted skip state when unanswered).

### 20. `ListeningReview.dc.html` hardcodes Q2's explanation inside the `<sc-for>` line loop
- **Severity:** major
- **File & line:** `design/ListeningReview.dc.html:85-91`
- **What is wrong:** Inside `<sc-for list="{{lines}}" as="ln">`, the `<sc-if value="{{ln.hasHighlight}}">` feedback card hardcodes Q2's title (`MISSED IN Q2 · WHY HE SKIPS COFFEE`) and explanation (`睡不着 (shuì bu zháo)...`) instead of reading fields from `ln`. If any other line or multiple lines were missed, every missed line would render Q2's coffee explanation.
- **Concrete evidence:**
  - `design/ListeningReview.dc.html:85-89`: `<sc-if value="{{ln.hasHighlight}}"> ... MISSED IN Q2 · WHY HE SKIPS COFFEE ... 睡不着 (shuì bu zháo) means "unable to fall asleep".`
- **Proposed fix:** Move `missHeader`, `missPhrase`, `missExplanation`, and `missSchedule` onto each line object in `raw[]` and bind the card template to `{{ln.*}}`.

### 21. `TestMe.dc.html` HSK Mock card ignores HSK level changes; Mock & Retest links route to 10-question Quick Quiz
- **Severity:** major
- **File & line:** `design/TestMe.dc.html:93,128-160`, `docs/test-me.md:138`
- **What is wrong:** Cycling the level pill on `TestMe.dc.html` updates the Mock card title to `HSK 1 Mini-Mock` through `HSK 6 Mini-Mock`, yet all Mock details below remain hardcoded to HSK 3 (`20 questions`, `Part 1 · Listening: 10 items`, `Part 2 · Reading & Gaps: 10 items · no pinyin hints`, `Pass benchmark: 60% (12 / 20)`, `Exam timer (15 min)`), directly contradicting `docs/test-me.md:138` (HSK 1–2 = 15 Q, 8 Listening + 7 Reading, 10 min, pinyin helper; HSK 5–6 = 25 Q, 10 Listening + 15 Reading & Cloze, 20 min). In addition, `Start HSK Mock` (whose Part 1 is Listening with deferred feedback) and `Retest missed items` (4 items) both link straight to `TestMeQuiz.dc.html` (10-question Meaning Quick Quiz with instant feedback).
- **Concrete evidence:**
  - `design/TestMe.dc.html:128-152`: `{{level}} Mini-Mock` followed by hardcoded `20 questions`, `10 items · 2 plays each`, `10 items · no pinyin hints`, `60% (12 / 20)`, `Exam timer (15 min)`.
  - `design/TestMe.dc.html:93,160`: both link to `href="TestMeQuiz.dc.html"`.
- **Proposed fix:** Drive the Mock blueprint fields (`totalQ`, `listeningCount`, `readingCount`, `pinyinNote`, `passCount`, `minutes`) from `st.levelIdx` matching `docs/test-me.md:138`. Note clearly in the spec/prototype that Mock starts on `TestMeListen` (Part 1) with deferred feedback, or add a Mock mode state toggle.

### 22. Interactive logic bugs in `TestMeFeedback.dc.html`, `TestMeListen.dc.html`, and `TestMeResults.dc.html`
- **Severity:** major
- **File & line:** `design/TestMeFeedback.dc.html:103,128,147,171`, `design/TestMeListen.dc.html:163-167,207`, `design/TestMeResults.dc.html:107-112`
- **What is wrong:**
  1. `TestMeFeedback.dc.html:147`: `pick` does not guard with `if (!answered)`, letting the learner overwrite an answered question (inconsistent with `TestMeQuiz.dc.html:226` and `TestMeListen.dc.html:188`). Also `this.reset` (line 128) does not reset `saved`, and when `picked === null` the button relabels to `'Clear'` (line 171), which is a complete no-op when tapped.
  2. `TestMeListen.dc.html:163-167`: Initializes with `plays: 1` while `playing: false` (claiming `"Played 1×"` before the user ever presses Play), and `togglePlay` increments `plays` every time the user unpauses—meaning pausing and resuming once burns the official HSK Mock 2-play limit!
  3. `TestMeResults.dc.html:107-112`: `sendAll` acts as an all-off toggle when `allSent` is true—clicking `"All 2 missed items sent to Review ✓"` silently **removes** every missed item from the review queue.
- **Concrete evidence:**
  - `design/TestMeFeedback.dc.html:128,147,171`: `this.reset = () => this.setState({ picked: null });` / `pick: function () { self.setState({ picked: i }); }` / `resetLabel: answered ? 'Try fresh' : 'Clear'`
  - `design/TestMeListen.dc.html:163,166`: `this.state = { playing: false, slow: false, plays: 1, ... }` / `plays: nextPlaying ? this.state.plays + 1 : this.state.plays`
  - `design/TestMeResults.dc.html:108-111`: `var all = this.missedDefs.every((m) => !!this.state.sent[m.id]); ... next[m.id] = !all;`
- **Proposed fix:** Lock answers once picked in `TestMeFeedback` (until `"Try fresh"` is tapped, and hide/disable `"Clear"` when unanswered); in `TestMeListen`, start at `plays: 0` (or increment `plays` only when starting from the beginning, not resuming from pause); in `TestMeResults`, make `sendAll` idempotent (disabled when `allSent` is true, letting users uncheck individual items if desired).

### 23. `TalkToMeOffline.dc.html` violates its own spec by offering Feedback after only 1 learner turn; `TalkToMeFeedback` credits the learner for the tutor's words
- **Severity:** major
- **File & line:** `design/TalkToMeOffline.dc.html:28,54,57,72`, `design/TalkToMeLive.dc.html:52,64,84`, `design/TalkToMeFeedback.dc.html:49`, `docs/talk-to-me.md:91,276-277`
- **What is wrong:**
  1. `TalkToMeOffline.dc.html:28,54,57` freezes the exact session shown in `TalkToMeLive.dc.html` (`01:24 paused`, `3 TURNS KEPT`, last saved turn = Turn 3 `好的，一份饺子，两碗米饭。您要喝点什么吗？`). Those 3 turns contain only **1** learner turn (`我要一份饺子和两个米饭。`), yet line 72 shows `"End & view feedback so far"`, violating `docs/talk-to-me.md:91,276` (*"if >= 2 learner turns exist; if < 2 turns, hide the feedback button and show Return to setup"*).
  2. `TalkToMeFeedback.dc.html:49` praises the learner under **WHAT WENT WELL**: *"Used 你好 (nǐ hǎo) and 请问 (qǐngwèn, excuse me) smoothly."* In `TalkToMeLive.dc.html:52`, it was the **tutor** who said `你好！欢迎光临。请问今天想吃点什么？`, while the learner never said `你好` or `请问`.
- **Concrete evidence:**
  - `design/TalkToMeOffline.dc.html:54,72`: `LAST SAVED TURN · 3 TURNS KEPT` / `<a href="TalkToMeFeedback.dc.html">End &amp; view feedback so far</a>`
  - `docs/talk-to-me.md:276`: `if >= 2 learner turns exist; if < 2 turns, hide the feedback button and show Return to setup`
  - `design/TalkToMeLive.dc.html:52` (Tutor): `你好！欢迎光临。请问今天想吃点什么？` vs `design/TalkToMeFeedback.dc.html:49`: `Used 你好 (nǐ hǎo) and 请问 (qǐngwèn, excuse me) smoothly.`
- **Proposed fix:** Either update `TalkToMeOffline.dc.html` to reflect at least 4–5 turns (≥ 2 learner turns) so `"End & view feedback so far"` is legal under the spec, and align `TalkToMeFeedback`'s "What went well" items with utterances the learner actually produced (e.g. `我要一份饺子` / `不用了，只要水就好`).

### 24. Missing tone-marked pinyin on Chinese text across Test Me, Listening, and Writing (brief violation)
- **Severity:** major
- **File & line:** `design/TestMeQuiz.dc.html:129,167`, `design/TestMeFeedback.dc.html:119,122,125`, `design/TestMeListen.dc.html:152,155,158,194-195`, `design/TestMeResults.dc.html:102,104`, `design/ListeningQuiz.dc.html:92,106,120`, `design/ListeningReview.dc.html:38`, `design/WritingRecall.dc.html:51`, `design/WritingChoose.dc.html:98`
- **What is wrong:** `docs/agent-brief.md:7` mandates: *"Chinese always appears with pinyin (tone marks, never tone numbers) and an English meaning where it helps a learner."* Excluding intentional quiz/recall prompts where hiding pinyin is the test itself, multiple feedback cards, headers, and helper strings display Chinese characters without pinyin:
  - `TestMeQuiz.dc.html:129`: `Example: 我决定学中文 (I decided to study Chinese).`
  - `TestMeQuiz.dc.html:167`: `Easy to mix up with 干净 (clean).`
  - `TestMeFeedback.dc.html:119,122,125`: `"去爬山还是看电影？"`, `都可以`, `(都可以)`
  - `TestMeListen.dc.html:152,155,158,194-195`: `人太多了`, `骑自行车`, `地铁人太多了`, `打算骑自行车`, `公共汽车`, `去公司`
  - `TestMeResults.dc.html:102,104`: `还是` (no pinyin anywhere on screen), `选`
  - `ListeningQuiz.dc.html:92,106,120`: full Chinese quotes (`我喝绿茶吧。· 那我也点一杯绿茶`, `下午喝咖啡的话，我晚上常常睡不着。`, `喝完茶我们去旁边的书店看看新书。`) only receive partial pinyin fragments in `note`
  - `ListeningReview.dc.html:38`: `At the coffee shop · 在咖啡店` (missing `zài kāfēidiàn`)
  - `WritingRecall.dc.html:51`: `Next review of 缘:`
  - `WritingChoose.dc.html:98`: `Try a character (环), pinyin (huan)` (`环` lacks tone-marked `huán`)
- **Proposed fix:** Add tone-marked pinyin inline for every Chinese word/sentence outside intentional test prompts (e.g., `在咖啡店 · zài kāfēidiàn`, `我决定学中文 (wǒ juédìng xué Zhōngwén)`, full pinyin lines below `fbQuote` in `ListeningQuiz.dc.html`).

### 25. HSK word-count and syllabus inconsistencies between `Vocabulary` and `Talk To Me`
- **Severity:** major
- **File & line:** `design/Vocabulary.dc.html:170-175`, `design/TalkToMe.dc.html:183-190`, `docs/talk-to-me.md:99-104`
- **What is wrong:** `Vocabulary.dc.html` labels each HSK level with **per-level** HSK 2.0 word counts (`HSK 2: 150 words`, `HSK 3: 300 words`, `HSK 4: 600 words`, `HSK 5: 1300 words`, `HSK 6: 2500 words`), whereas `TalkToMe.dc.html` labels the exact same levels with **cumulative** word counts (`HSK 2: ~300 words`, `HSK 3: ~600 words`, `HSK 4: ~1,200 words`, `HSK 5: ~2,500 words`, `HSK 6: 5,000+ words`) without clarifying "new" vs "cumulative". A learner switching from Vocabulary (`HSK 3 · 300 words`) to Talk To Me (`HSK 3 · ~600 words`) sees conflicting numbers. Additionally, `TalkToMe.dc.html:187` describes HSK 4 as `"~1,200 words · Opinions & idioms"`, whereas `docs/talk-to-me.md:102-103` places idioms (`成语`) at **HSK 5**.
- **Concrete evidence:**
  - `design/Vocabulary.dc.html:172`: `3: { words: 300, ... }`
  - `design/TalkToMe.dc.html:186-187`: `3: { ..., desc: '~600 words · Everyday topics & follow-ups' }`, `4: { ..., desc: '~1,200 words · Opinions & idioms' }`
  - `docs/talk-to-me.md:103`: `HSK 5 | ~2,500 words; idioms (成语)`
- **Proposed fix:** Label Vocabulary counts explicitly as `"300 new words"` (or `"300 HSK 3 words"`) and Talk To Me counts as `"~600 cumulative words"`, and remove `"idioms"` from HSK 4 in `TalkToMe.dc.html:187` (or align `docs/talk-to-me.md:102-103`).

---

## Minor

### 26. Tap targets under 44px in Writing screens (brief violation)
- **Severity:** minor
- **File & line:** `design/Writing.dc.html:29,35-36`, `design/WritingChoose.dc.html:36-37`, `design/WritingReview.dc.html:34-35`, `design/WritingSummary.dc.html:60-61`
- **What is wrong:** `docs/agent-brief.md:40` requires `"Tap targets at least 44px."` Eight interactive buttons/tabs across four Writing screens are 36px or 40px tall.
- **Concrete evidence:**
  - `design/Writing.dc.html:29`: `<button aria-label="Change level, current HSK 3" style="height: 36px; ...">`
  - `design/Writing.dc.html:35-36`: `Random` / `Choose` tabs `height: 40px`
  - `design/WritingChoose.dc.html:36-37`: `Random` / `Choose` tabs `height: 40px`
  - `design/WritingReview.dc.html:34-35`: `Due now (0)` / `Scheduled (4)` tabs `height: 40px`
  - `design/WritingSummary.dc.html:60-61`: `All characters (5)` / `Back tomorrow (2)` tabs `height: 40px`
- **Proposed fix:** Increase all listed buttons and tabs to `height: 44px` (matching `Vocabulary`, `TestMe`, `Listening`, and `TalkToMe`).

### 27. Failing WCAG AA color contrast on buttons and labels (brief violation)
- **Severity:** minor
- **File & line:** `design/ListeningQuiz.dc.html:75,189`, `design/ListeningPlayer.dc.html:122`, `design/ListeningReview.dc.html:99`, `design/TalkToMeFeedback.dc.html:202`, `design/WritingTrace.dc.html:47`, `design/WritingChoose.dc.html:75,114`
- **What is wrong:** `docs/agent-brief.md:40` requires `"Contrast must stay readable."` Several interactive buttons and numeric badges fall well below WCAG 2.1 AA (`4.5:1` for normal text under 18.67px bold):
- **Concrete evidence (computed WCAG 2.1 luminance ratios):**
  - `design/ListeningQuiz.dc.html:189`: `#FFFFFF` on `#7BC5B1` (`Skip to next question`) = **2.01:1**
  - `design/TalkToMeFeedback.dc.html:202`: `#FFFFFF` on `#A7B8CC` (`Select words to save`) = **2.02:1**
  - `design/WritingTrace.dc.html:47`: `#A39FB5` on `#FFFFFF` (stroke step numbers) = **2.57:1**
  - `design/ListeningPlayer.dc.html:122`, `design/ListeningQuiz.dc.html:75`, `design/ListeningReview.dc.html:99`: `#FFFFFF` on `#1F9E80` (primary CTAs, 15–16px) = **3.35:1**
  - `design/WritingChoose.dc.html:75`: `#8A85A0` on `#FFFFFF` (stroke counts) = **3.53:1**; line 114: `#6B6680` on `#D8D2F2` = **3.76:1**
- **Proposed fix:** Darken Listening primary CTA fills to `#157A62` (`5.14:1` with white text), use dark `#2A2640` text on light disabled/secondary buttons (`#CFEAE0`, `#DCE4EE`, `#D8D2F2`), and darken muted numeric labels to `#6B6680` (`5.35:1` on `#FFFFFF`).

### 28. Spanish UI titles and raw HTML entities in `design/canvas.json`
- **Severity:** minor
- **File & line:** `design/canvas.json:1`
- **What is wrong:** `docs/agent-brief.md:7` specifies `"The app's UI language is English"`. `design/canvas.json` still has Spanish titles on the canvas root and three Writing boards, plus HTML-escaped `&amp;` entities inside JSON strings for two Test Me boards.
- **Concrete evidence:**
  - `design/canvas.json:1`: `"title": "App de chino — Home"`, `"Writing.dc.html": { ..., "title": "Writing · Inicio" }`, `"WritingTrace.dc.html": { ..., "title": "Writing · Calca" }`, `"WritingRecall.dc.html": { ..., "title": "Writing · De memoria" }`, `"TestMeFeedback.dc.html": { ..., "title": "Test Me · Gap Fill &amp; Feedback" }`, `"TestMeListen.dc.html": { ..., "title": "Test Me · Listen &amp; Choose" }`
- **Proposed fix:** Rename to `"Chinese Learning App — Home"`, `"Writing · Home"`, `"Writing · Trace"`, `"Writing · Recall"`, `"Test Me · Gap Fill & Feedback"`, and `"Test Me · Listen & Choose"`.

### 29. Misleading single-character glosses and radical description (`照`, `担`, `净`, `决`)
- **Severity:** minor
- **File & line:** `design/WritingChoose.dc.html:129,137,139`, `design/TestMeQuiz.dc.html:129,162`, `design/VocabularyLearn.dc.html:139`, `design/VocabularyReview.dc.html:225`
- **What is wrong:**
  1. `WritingChoose.dc.html:137` glosses single character `照 (zhào)` as `'care for, shine'` (putting the compound-only meaning from `照顾` first, ahead of its actual meaning "shine / illuminate / photograph"), and line 139 glosses `担 (dān)` as `'worry, carry'` (`担` means "carry / bear / undertake"; "worry" only arises in `担心`).
  2. `TestMeQuiz.dc.html:162` states `净 has the ice/water radical 冫`. `冫` (`两点水`) is specifically the **ice** radical, distinct from `氵` (`三点水`, the **water** radical); calling `冫` "ice/water" teaches learners to conflate two separate radicals.
  3. Cross-section gloss drift for `决 (jué)`: `"decide"` (`WritingChoose.dc.html:129`), `"resolve"` (`VocabularyLearn.dc.html:139`), `"decide, settle"` (`VocabularyReview.dc.html:225`), `"determine"` (`TestMeQuiz.dc.html:129`).
- **Concrete evidence:**
  - `design/WritingChoose.dc.html:137,139`: `{ h: '照', ..., m: 'care for, shine' }`, `{ h: '担', ..., m: 'worry, carry' }`
  - `design/TestMeQuiz.dc.html:162`: `净 has the ice/water radical 冫.`
- **Proposed fix:** Gloss `照` as `'shine; care (照顾)'` and `担` as `'carry; worry (担心)'`, change `TestMeQuiz.dc.html:162` to `'the ice radical 冫'`, and standardize character morpheme glosses across sections from one shared dictionary table.

### 30. Non-dismissible preview banners, inconsistent replay speed, and stale action banner in `TalkToMe` & `VocabularyLearn`
- **Severity:** minor
- **File & line:** `design/TalkToMeLive.dc.html:94-96,170-171`, `design/TalkToMeFeedback.dc.html:35-37,167-170`, `design/TalkToMeMicDenied.dc.html:50-61,70-72,91`, `design/VocabularyLearn.dc.html:125-126,181`, `docs/talk-to-me.md:90,299`
- **What is wrong:**
  1. `TalkToMeLive.dc.html:170-171`: `replayLine1` plays at `'0.85× speed'` on first tap while `replayLine2` plays at normal speed, contradicting `docs/talk-to-me.md:299` (`1.0×` default, `0.80×` slow on second tap); `replayText` can never be cleared.
  2. `TalkToMeFeedback.dc.html:35-37,167-170`: `playNotice` renders at the top of the scrolling container (above the fold when the user taps audio buttons under "Tones to work on") and can never be dismissed.
  3. `TalkToMeMicDenied.dc.html:50-61,91`: `settingsOpened` can never be reset, and the Settings path (`Settings → Learn Chinese → Microphone`) is hardcoded to iOS despite `docs/talk-to-me.md:90` requiring Android path adaptation.
  4. `VocabularyLearn.dc.html:125-126,181`: `lastAction` carries onto the *next* card without naming the previous word, making the newly displayed card appear already added (`'Added to review · returns tomorrow'`).
- **Concrete evidence:**
  - `design/TalkToMeLive.dc.html:170-171`: `this.replayLine1 = () => this.setState({ replayText: 'Replaying audio at 0.85× speed (UI preview)' });` vs `docs/talk-to-me.md:299`: `1.0× (default replay) and 0.80× slow playback on second tap`
  - `design/VocabularyLearn.dc.html:125`: `this.addReview = () => this.setState({ idx: Math.min(4, this.state.idx + 1), playing: '', lastAction: 'Added to review · returns tomorrow' });`
- **Proposed fix:** Align TalkToMe replay speed with `docs/talk-to-me.md:299` (`1.0×` first tap, `0.80×` second tap), pin or auto-clear `playNotice`/`replayText` banners with a close/toggle state, include the previous word in `VocabularyLearn`'s `lastAction` (e.g. `'字典 added to review · returns tomorrow'`), and add an OS-variant toggle or neutral path wording on `TalkToMeMicDenied`.

### 31. Invalid WAI-ARIA `role="radiogroup"` markup across 6 screens
- **Severity:** minor
- **File & line:** `design/TestMeQuiz.dc.html:57-59`, `design/TestMeFeedback.dc.html:56-58`, `design/TestMeListen.dc.html:98-100`, `design/ListeningQuiz.dc.html:53-55`, `design/TalkToMe.dc.html:41-45,89-91`
- **What is wrong:** Six containers declare `role="radiogroup"`, but every child `<button>` omits `role="radio"` and sets `aria-pressed` instead of `aria-checked`, violating the WAI-ARIA `radiogroup` specification and causing inconsistent screen-reader announcements.
- **Concrete evidence:**
  - `design/TestMeQuiz.dc.html:57-59`: `<div role="radiogroup" ...><sc-for ...><button onClick="{{opt.pick}}" aria-pressed="{{opt.selected}}" ...>` (same pattern in all 5 other locations).
- **Proposed fix:** Add `role="radio"` and `aria-checked="{{...}}"` on child buttons inside `role="radiogroup"`, or change the container role to `role="group"` when keeping toggle-button `aria-pressed` semantics.

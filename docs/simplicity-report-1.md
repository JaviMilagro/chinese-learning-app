# Simplicity Report — Round 1

**Scope:** All 50 screens in `design/*.dc.html` evaluated for Maya (HSK 3, `highest_unlocked_level = 3`) on a `390 × 844` mobile viewport, following [`docs/simplicity.md`](/Users/javiermilagrocaro/Documents/chinese-learning-app/docs/simplicity.md).  
**Method:** Every `.dc.html` template and `<script type="text/x-dc" data-dc-script>` was read in full and evaluated through `renderVals()` with `<sc-if>` / `<sc-for>` expanded (counting what renders, not raw template lines, and collapsing ruby `pinyin + hanzi` word tokens into single sentence/item blocks so HSK 1–2 pinyin is never penalized as clutter).

---

## Executive Summary & Verification of Coordinator Claims

The product owner's impression—*"hard to navigate, way too much information going on"*—is confirmed as **per-screen cognitive load**, not deep navigation:

1. **Home (`Main.dc.html`) is clean — Confirmed.** Six clear targets (4 corner tiles, central Talk To Me orb, Profile button), 0 chips, 0 scroll, 31 words. Sections are 1 tap from Home and flows are mostly linear.
2. **133 internal grammar IDs (`G\d+-\d+`) — Confirmed.** Exact count across `design/*.dc.html` is **133 occurrences across 14 screens** (`TalkToMe` 48, `TestMeFeedback` 13, `TalkToMeSpeaking` 8, `Vocabulary` 8, `ListeningPlayer` 7, `ListeningQuiz` 7, `ListeningReview` 7, `TestMeWritingFeedback` 7, `TalkToMeFeedback` 6, `TalkToMeSpeakingFeedback` 5, `TestMeQuiz` 5, `TalkToMeLive` 4, `WritingSentence` 3, `TestMeMockResults` 2, `TestMeResults` 2, `VocabularyLearn` 1). **49 G-IDs render immediately** on default screen loads (24 on `TalkToMe` alone), with the rest appearing on secondary tabs and revealed feedback states.
3. **Exam codes & engineering jargon on learner screens — Confirmed.** Examples rendered to Maya today:
   - `"OFFICIAL-STYLE ESTIMATE (NOT CTI SCALING)"`, `"Section estimate · W1 chars + W2 Q66–Q70 rubric"`, `"L1 Picture match"`, `"L2–L3 Dialogues & talks"`, `"R2 Word-bank gaps"`, `"W1–W2 Char & Photo"`, `"Teaching layer"`, `"R2 Q44 · G3-004"` (`TestMeMockResults`).
   - `"W2 Q66 RUBRIC · SECTION AVG 48/100"`, `"(W1 chars 2/5 pulled section to 48/100)"`, `"W2 Q70 RUBRIC · ESTIMATED SCORE"` (`TestMeWritingFeedback`).
   - `"iBT W1/W2 char input unverified"` and `"Type pinyin (iBT W1/W2 unverified)"` (`TestMeMockIntro` — internal research status leaked twice to learners).
   - `"Supabase Auth"` (`Onboarding`, `SignIn` & `Profile` privacy sheets), `"Route remaining 2 items"` and `"形近字 (xíngjìnzì) · W1"` (`TestMeResults`), `"Try Writing 2"` (`WritingSummary`).
4. **Caveats repeated multiple times per screen and per flow — Confirmed.**
   - `"No audio stored"` / `"No microphone audio is stored"` repeats across **7 Talk To Me screens** (`TalkToMe` both tabs, `TalkToMeSpeaking`, `TalkToMeSpeakingPicture`, `TalkToMeSpeakingQuestions`, `TalkToMeSpeakingFeedback`, `TalkToMeMicDenied`, `TalkToMeOffline`).
   - `"No tone grading"` / `"doesn't grade tones"` appears **twice on `TalkToMeSpeakingFeedback`** alone, plus `TalkToMe` and `TalkToMeFeedback`.
   - `"Estimated / not CTI / not official"` appears **5 times on `TestMeMockResults`** (`OFFICIAL-STYLE ESTIMATE (NOT CTI SCALING)`, `Estimated` badge, `/ 300 (Est.)`, `48 est.`, `Section estimate`), **3 times on `WritingSentence`**, and **twice on `Profile`**.
5. **Densest screens — Partially confirmed, with an important correction.** The coordinator named `Vocabulary`, `VocabularyReview`, `TalkToMe`, `Profile`, and `WritingChoose`. `WritingChoose` (#1) and `TalkToMe` (#2) are indeed the two heaviest screens, and `Vocabulary` (#7, peaking much higher on `Browse`) and `Profile` (#8) are in the worst 10. **However, four post-session/review screens carry heavier rendered load than `VocabularyReview` (#24):** `TalkToMeSpeakingFeedback` (#3), `TalkToMeFeedback` (#4), `TestMeMockResults` (#5), and `ListeningReview` (#6), alongside `VocabularySummary` (#9) and `TestMe` (#10).

---

## 1. Load Table — All 50 Screens (Worst First)

**Column definitions (default HSK 3 rendered state on `390 × 844`):**
- **Text els:** Rendered logical text blocks (after expanding `<sc-for>`/`<sc-if>` and collapsing ruby `pinyin+hanzi` tokens into 1 item per sentence/phrase).
- **Decisions:** Interactive controls or choices shown before/around the main action (level pickers, tabs, filters, toggles, selectable list items).
- **Chips:** Visible pills, badges, status tags, and meta chips (excluding primary buttons and circular icon buttons).
- **IDs / Jargon / Cav:** Rendered internal grammar IDs (`G3-*`), exam/dev codes (`W1`, `Q66`, `CTI`, `iBT`, `UNVERIFIED`, `Supabase`, `Teaching layer`), and caveat repetitions (`No audio stored`, `Estimated`, `No tone grading`). Format: `G / Code / Cav`.
- **Scroll:** `Y` if the screen scrolls on `390 × 844` (`Y*` if secondary lists scroll while primary CTA stays pinned; `N` if fixed single viewport).

| Rank | Screen | Section | Text els | Decisions | Chips | IDs / Jargon / Cav | Scroll | Primary Load Problem |
|---:|---|---|---:|---:|---:|---:|:---:|---|
| 1 | [`WritingChoose`](/Users/javiermilagrocaro/Documents/chinese-learning-app/design/WritingChoose.dc.html) | Writing | 133 | 43 | 12 | `0 / 0 / 0` | `Y*` | 6 stacked chrome rows (level, Random/Choose, 3 modes, search, 4 status filters, Recog toggle + Clear/Pick due) above 27-char grid + 4-item legend |
| 2 | [`TalkToMe`](/Users/javiermilagrocaro/Documents/chinese-learning-app/design/TalkToMe.dc.html) | Talk To Me | 59 | 16 | 28 | `24 / 0 / 2` | `Y*` | 4 setup gates before talking (tabs, level, 8 scenario cards × 5 fields w/ 24 G-IDs & Can-do paragraphs, 3-way English help) + repeated caveats |
| 3 | [`TalkToMeSpeakingFeedback`](/Users/javiermilagrocaro/Documents/chinese-learning-app/design/TalkToMeSpeakingFeedback.dc.html) | Talk To Me | 73 | 13 | 12 | `5 / 1 / 4` | `Y*` | 6 stacked cards (353 words); `G3-087` error duplicated in Grammar + Mistakes; `"no tone grading"` repeated twice; `CTI` jargon |
| 4 | [`TalkToMeFeedback`](/Users/javiermilagrocaro/Documents/chinese-learning-app/design/TalkToMeFeedback.dc.html) | Talk To Me | 65 | 13 | 10 | `6 / 0 / 2` | `Y*` | 5 stacked cards (267 words); `G3-013` rice-bowl error duplicated in Grammar + Mistakes; G-IDs inside word meanings; 4 exit actions |
| 5 | [`TestMeMockResults`](/Users/javiermilagrocaro/Documents/chinese-learning-app/design/TestMeMockResults.dc.html) | Test Me | 47 | 7 | 6 | `2 / 19 / 5` | `N` | 5 dense cards crammed into 844px; 19 exam/dev codes (`CTI`, `W1`, `W2`, `Q66–Q70`, `L1–L3`, `R2`, `Teaching layer`); 5 estimate caveats |
| 6 | [`ListeningReview`](/Users/javiermilagrocaro/Documents/chinese-learning-app/design/ListeningReview.dc.html) | Listening | 48 | 12 | 10 | `2 / 4 / 0` | `Y*` | 302 words across 6 dialogue cards; each card repeats speaker + Context/Caught/Missed badge + 3 text layers + nested `MISSED IN Q2` G-ID box |
| 7 | [`Vocabulary`](/Users/javiermilagrocaro/Documents/chinese-learning-app/design/Vocabulary.dc.html) | Vocabulary | 41 *(Browse: 103)* | 8 *(63)* | 9 *(40+)* | `0 / 0 / 0` *(2 G on Browse)* | `Y*` | `Today` stacks 4 cards + redundant `Saved words` banner (duplicates `Saved` tab); `Browse` shows 25 rows with up to 4 chips/row incl. `G3-005` |
| 8 | [`Profile`](/Users/javiermilagrocaro/Documents/chinese-learning-app/design/Profile.dc.html) | Account | 35 | 8 | 4 | `0 / 1 / 3` | `N` | Mega level card mixes HSK badge, last mock score, pass bar, `not CTI`, vocab count, 3 section boxes, next-level lock box, and CTA in one viewport |
| 9 | [`VocabularySummary`](/Users/javiermilagrocaro/Documents/chinese-learning-app/design/VocabularySummary.dc.html) | Vocabulary | 48 | 5 | 12 | `0 / 0 / 0` | `Y*` | Summarizes the same 5 words 3 separate ways (4 rating tiles + 3-bucket schedule + 5-row scrollable list) plus unrelated `HSK 3 · Reading 1–2` chip |
| 10 | [`TestMe`](/Users/javiermilagrocaro/Documents/chinese-learning-app/design/TestMe.dc.html) | Test Me | 30 | 8 | 6 | `0 / 4 / 2` | `N` | Full blueprint + 3 rule chips (`W1` code) duplicated on `TestMeMockIntro`, plus Last Mock card + footer pointing to Talk To Me |
| 11 | [`ProfileLevels`](/Users/javiermilagrocaro/Documents/chinese-learning-app/design/ProfileLevels.dc.html) | Account | 36 | 10 | 7 | `0 / 0 / 0` | `Y*` | Info banner + 7 dense level rows + bottom `HSK 4 is locked` action card permanently open before the learner taps anything |
| 12 | [`WritingSummary`](/Users/javiermilagrocaro/Documents/chinese-learning-app/design/WritingSummary.dc.html) | Writing | 43 | 11 | 8 | `0 / 1 / 0` | `Y*` | 3 stat tiles + pace row + `All/Tricky` tabs + 5 expandable rows + `Try Writing 2` exam code |
| 13 | [`TestMeMockIntro`](/Users/javiermilagrocaro/Documents/chinese-learning-app/design/TestMeMockIntro.dc.html) | Test Me | 22 | 5 | 4 | `0 / 11 / 2` | `N` | Duplicates `TestMe`'s level picker and blueprint; leaks `"iBT W1/W2 char input unverified"` twice to learners |
| 14 | [`TestMeWritingFeedback`](/Users/javiermilagrocaro/Documents/chinese-learning-app/design/TestMeWritingFeedback.dc.html) | Test Me | 27 | 5 | 5 | `0 / 5 / 1` *(Essay: 7 G)* | `N` | 4 rubric bars + submission + polished box + 2 tabs packed into 844px; `W2 Q66 RUBRIC`, `W1 chars 2/5`, and 7 G-IDs on Essay tab |
| 15 | [`TestMeResults`](/Users/javiermilagrocaro/Documents/chinese-learning-app/design/TestMeResults.dc.html) | Test Me | 36 | 7 | 4 | `2 / 2 / 0` | `N` | Score ring + benchmark pill + 4 skill bars + 3 missed items (`G3-029`, `形近字 · W1`) + `"Route remaining 2 items"` dev wording |
| 16 | [`TestMeFeedback`](/Users/javiermilagrocaro/Documents/chinese-learning-app/design/TestMeFeedback.dc.html) | Test Me | 26 | 7 | 4 | `8 / 1 / 0` | `N` | 8 G-IDs rendered on one screen (`G3-029`, `G2-056` repeated across badge, explanation, comparison cards, and pills); dual comparison boxes repeat `fbBody` |
| 17 | [`VocabularyLearn`](/Users/javiermilagrocaro/Documents/chinese-learning-app/design/VocabularyLearn.dc.html) | Vocabulary | 28 | 6 | 5 | `0 / 0 / 0` *(Card 2: 1 G)* | `Y*` | Card header stacks 4–6 pills (`HSK 3`, topic, pos, New meaning / `G3-005`, measure word) + persistent schedule banner below card |
| 18 | [`ProfilePreview`](/Users/javiermilagrocaro/Documents/chinese-learning-app/design/ProfilePreview.dc.html) | Account | 45 | 4 | 9 | `0 / 0 / 1` | `Y*` | Header + info banner + search + 8 word rows each with repeated `Preview` lock pill + bottom unlock card |
| 19 | [`Listening`](/Users/javiermilagrocaro/Documents/chinese-learning-app/design/Listening.dc.html) | Listening | 32 | 9 | 8 | `0 / 0 / 0` | `Y*` | Level picker + 3 clip-type tabs + 3 clip cards with 2–3 badges each (`6-TURN DIALOGUE`, `HSK 3 · Listening 2`, status) + Review missed card |
| 20 | [`OnboardingLevel`](/Users/javiermilagrocaro/Documents/chinese-learning-app/design/OnboardingLevel.dc.html) | Account | 31 | 10 | 2 | `0 / 0 / 0` | `N` | Placement card + 7 level pills + detail card with 3 sample words all stacked in one viewport |
| 21 | [`Writing`](/Users/javiermilagrocaro/Documents/chinese-learning-app/design/Writing.dc.html) | Writing | 25 | 11 | 4 | `0 / 0 / 0` | `N` | 4 stacked elements: `Random \| Choose` tab bar + Quick session (with pace target) + Sentence card + redundant `Components & look-alikes` card + Review card |
| 22 | [`ListeningPlayer`](/Users/javiermilagrocaro/Documents/chinese-learning-app/design/ListeningPlayer.dc.html) | Listening | 24 | 17 | 4 | `0 / 0 / 0` | `Y*` | `Exam conditions` toggle + 4 transport controls + 4 transcript stage buttons + 6 clickable waveform segments + card chips (`HSK 3 · Listening 2`, `Line 3/6`) |
| 23 | [`TalkToMeLive`](/Users/javiermilagrocaro/Documents/chinese-learning-app/design/TalkToMeLive.dc.html) | Talk To Me | 23 | 10 | 3 | `4 / 0 / 0` | `Y*` | Top `Can-do: ... G3-013 · G3-082` syllabus banner during a live voice call + expanded `Gentle tip · G3-013` card competing with transcript |
| 24 | [`VocabularyReview`](/Users/javiermilagrocaro/Documents/chinese-learning-app/design/VocabularyReview.dc.html) | Vocabulary | 16 *(Back: 28)* | 8 *(10)* | 4 *(6)* | `0 / 0 / 0` | `N` | Mid-session `Recall cards \| HSK 3 · Reading 2` switcher; duplicate `Flip` + `Show answer` triggers; 3 front chips + instructional text |
| 25 | [`TestMeMockWordBank`](/Users/javiermilagrocaro/Documents/chinese-learning-app/design/TestMeMockWordBank.dc.html) | Test Me (Mock) | 38 | 15 | 2 | `0 / 0 / 0` | `N` | Mostly exam content (6-word bank + 5 gaps); trim redundant helper line & per-screen `"No pinyin"` reminder |
| 26 | [`TestMeMockReplyMatch`](/Users/javiermilagrocaro/Documents/chinese-learning-app/design/TestMeMockReplyMatch.dc.html) | Test Me (Mock) | 31 | 14 | 1 | `0 / 0 / 0` | `N` | Mostly exam content (6 replies + 5 questions w/ HSK 1 pinyin); trim redundant English instruction subtitle |
| 27 | [`TestMeMockOrder`](/Users/javiermilagrocaro/Documents/chinese-learning-app/design/TestMeMockOrder.dc.html) | Test Me (Mock) | 32 | 13 | 1 | `0 / 0 / 0` | `N` | Mostly exam content (5 paragraphs A–E + ↑/↓ controls); sequence bar + instruction line can be tighter |
| 28 | [`TestMeMockWriteChar`](/Users/javiermilagrocaro/Documents/chinese-learning-app/design/TestMeMockWriteChar.dc.html) | Test Me (Mock) | 25 | 12 | 2 | `0 / 1 / 0` | `N` | Mid-exam `Handwrite (Paper) \| Pinyin IME (iBT)` switcher duplicates choice already made on Intro; `"No instant grading"` note |
| 29 | [`TestMeMockPicMatch`](/Users/javiermilagrocaro/Documents/chinese-learning-app/design/TestMeMockPicMatch.dc.html) | Test Me (Mock) | 26 | 14 | 1 | `0 / 0 / 0` | `N` | Mostly exam content (6 SVG pictures + 5 HSK 2 sentences); light wording trim only |
| 30 | [`TestMeMockTransition`](/Users/javiermilagrocaro/Documents/chinese-learning-app/design/TestMeMockTransition.dc.html) | Test Me (Mock) | 29 | 3 | 3 | `0 / 2 / 0` | `N` | 105 words between sections: Completed card + 5-min Transfer card + Next section card + 2 rule chips (`R1–R3` code) |
| 31 | [`TalkToMeSpeaking`](/Users/javiermilagrocaro/Documents/chinese-learning-app/design/TalkToMeSpeaking.dc.html) | Talk To Me | 18 | 8 | 2 | `0 / 0 / 1` *(8 G in data)* | `N` | Repeats `"No audio stored"` footer; verbose stage instructions; lives in Talk To Me instead of Test Me |
| 32 | [`TestMeMockListenText`](/Users/javiermilagrocaro/Documents/chinese-learning-app/design/TestMeMockListenText.dc.html) | Test Me (Mock) | 26 | 8 | 2 | `0 / 0 / 1` | `N` | Exam content (shared HSK 4 monologue + Q20/Q21 + A–D); verbose locked-audio banner |
| 33 | [`WritingReview`](/Users/javiermilagrocaro/Documents/chinese-learning-app/design/WritingReview.dc.html) | Writing | 21 | 5 | 4 | `0 / 0 / 0` | `Y*` | Clean list, but `Due now` + `Scheduled` pills repeat section headers; overlaps with `WritingChoose`'s `Mistakes` filter |
| 34 | [`TestMeMockReading`](/Users/javiermilagrocaro/Documents/chinese-learning-app/design/TestMeMockReading.dc.html) | Test Me (Mock) | 22 | 9 | 2 | `0 / 1 / 0` | `N` | Mostly exam content (passage + Q51/Q52 + A–D); minor header code (`R2`) trim |
| 35 | [`TestMeMockWriteSentence`](/Users/javiermilagrocaro/Documents/chinese-learning-app/design/TestMeMockWriteSentence.dc.html) | Test Me (Mock) | 23 | 10 | 2 | `0 / 0 / 1` | `N` | Mostly exam content (Q66–Q70 strip + SVG + textarea); repeated `"No instant grading"` / `"No pinyin"` note |
| 36 | [`TalkToMeSpeakingPicture`](/Users/javiermilagrocaro/Documents/chinese-learning-app/design/TalkToMeSpeakingPicture.dc.html) | Talk To Me | 16 | 7 | 2 | `0 / 0 / 2` | `N` | Repeats `"No audio stored"` + `"no tone grading"` micro-copy; belongs under Test Me |
| 37 | [`WritingTrace`](/Users/javiermilagrocaro/Documents/chinese-learning-app/design/WritingTrace.dc.html) | Writing | 22 | 6 | 1 | `0 / 0 / 0` | `N` | Fairly focused; header repeats `Writing 1` tag and `3rd tone` label alongside pinyin + audio + stroke strip |
| 38 | [`WritingSentence`](/Users/javiermilagrocaro/Documents/chinese-learning-app/design/WritingSentence.dc.html) | Writing | 15 | 7 | 2 | `0 / 0 / 1` *(Check: 3 G, 3 Cav)* | `N` | Clean prompt, but `"Estimated · AI check — Not an official HSK score"` repeats across 3 states and reveals 3 G-IDs on check |
| 39 | [`TalkToMeMicDenied`](/Users/javiermilagrocaro/Documents/chinese-learning-app/design/TalkToMeMicDenied.dc.html) | Talk To Me | 18 | 6 | 1 | `0 / 0 / 1` | `N` | 78 words: `PERMISSION NEEDED` pill + 3-step OS guide + privacy box + 3 buttons (`Try again`, `Switch to text`, `Back`) |
| 40 | [`ListeningQuiz`](/Users/javiermilagrocaro/Documents/chinese-learning-app/design/ListeningQuiz.dc.html) | Listening | 17 | 8 | 2 | `0 / 0 / 0` *(Check: 7 G in file)* | `N` | Duplicate `Exam` toggle (already set on `ListeningPlayer`); reveals raw `G3-090 · G3-061` on check |
| 41 | [`WritingRecall`](/Users/javiermilagrocaro/Documents/chinese-learning-app/design/WritingRecall.dc.html) | Writing | 15 | 8 | 1 | `0 / 0 / 0` | `N` | Well-focused; minor wording trim on `HSK 3 · Writing 1` chip and `Meaning hint` / `I don't remember` chrome |
| 42 | [`TestMeListen`](/Users/javiermilagrocaro/Documents/chinese-learning-app/design/TestMeListen.dc.html) | Test Me | 16 | 7 | 1 | `0 / 0 / 0` | `N` | Clean active question; minor trim on exam part chip and audio hint |
| 43 | [`TestMeQuiz`](/Users/javiermilagrocaro/Documents/chinese-learning-app/design/TestMeQuiz.dc.html) | Test Me | 15 | 5 | 2 | `0 / 0 / 0` *(Q3: 5 G in file)* | `N` | Clean prompt; removes `3 Chinese options · no pinyin` meta pill and Q3 `G3-067` code |
| 44 | [`SignIn`](/Users/javiermilagrocaro/Documents/chinese-learning-app/design/SignIn.dc.html) | Account | 16 | 4 | 4 | `0 / 0 / 0` *(Modal: Supabase)* | `N` | Clean, except 4 decorative feature chips (`Writing · Vocab · Listening · Mock`) and `"Supabase Auth"` inside Privacy sheet |
| 45 | [`TalkToMeSpeakingQuestions`](/Users/javiermilagrocaro/Documents/chinese-learning-app/design/TalkToMeSpeakingQuestions.dc.html) | Talk To Me | 14 | 7 | 1 | `0 / 0 / 1` | `N` | Compact exam task; repeats `"No audio stored"` footer; belongs under Test Me |
| 46 | [`TestMeMockListenPic`](/Users/javiermilagrocaro/Documents/chinese-learning-app/design/TestMeMockListenPic.dc.html) | Test Me (Mock) | 15 | 5 | 1 | `0 / 0 / 1` | `N` | Clean exam task; shorten locked-audio notice |
| 47 | [`TalkToMeOffline`](/Users/javiermilagrocaro/Documents/chinese-learning-app/design/TalkToMeOffline.dc.html) | Talk To Me | 13 | 4 | 0 | `0 / 0 / 1` | `N` | 86 words for an offline state; repeats `"No audio stored"` and explains all 4 offline sections |
| 48 | [`Onboarding`](/Users/javiermilagrocaro/Documents/chinese-learning-app/design/Onboarding.dc.html) | Account | 13 | 4 | 0 | `0 / 1 / 0` | `N` | Exposes `"Supabase Auth"` and adds a redundant Home greeting preview card for a single text input |
| 49 | [`TestMeMockEssay`](/Users/javiermilagrocaro/Documents/chinese-learning-app/design/TestMeMockEssay.dc.html) | Test Me (Mock) | 12 | 4 | 0 | `0 / 0 / 0` | `N` | Very clean exam writing screen; minor footer rule trim |
| 50 | [`Main`](/Users/javiermilagrocaro/Documents/chinese-learning-app/design/Main.dc.html) | Home | 16 | 6 | 0 | `0 / 0 / 0` | `N` | **Clean benchmark — keep as is.** |

---

## 2. Section-Level Changes

### 2.1 Talk To Me — Redesign Proposal (Priority #1)

**The problem:** The owner's original intent is *"a free space to hold a free conversation with a Chinese native speaker."* Today [`TalkToMe.dc.html`](/Users/javiermilagrocaro/Documents/chinese-learning-app/design/TalkToMe.dc.html) is a 4-decision lesson planner and exam router: before Maya can speak a single word, she faces a level picker, a `Scenarios | HSK Speaking` tab bar, an 8-card scrollable syllabus with 24 grammar IDs and `Can-do:` objectives, a 3-way `English help` selector with a `Recommended` badge and note, and two repeated caveats. Meanwhile, [`TestMe.dc.html`](/Users/javiermilagrocaro/Documents/chinese-learning-app/design/TestMe.dc.html) carries an apologetic footer telling learners that HSK Speaking is over in Talk To Me.

#### The Simplest Version That Preserves HSK 3 Alignment

1. **One calm launcher screen (`TalkToMe.dc.html`):**
   - **Above the fold, zero scroll, zero gates:** Large animated Neural Orb, warm 1-line greeting (`"Chat with 小雅 (Xiǎoyǎ) in Mandarin"`), and one primary button: **`Start talking`**.
   - **Defaults over choices (Rule 2):** 小雅 automatically uses Maya's profile level (`HSK 3` — ceiling `1..N`, natural HSK 3 pace and turn length) and defaults English help to `When stuck` (inline `"I'm stuck"` button during the call). Level override and English help preference (`Off / When stuck / Always`) move behind a subtle top-right **Settings/Tune icon** (`aria-label="Conversation settings"`), never blocking start.
   - **Optional topic inspiration, not a mandatory 8-card syllabus:** Below `Start talking`, show **one** lightweight pill: **`Give me a topic`** (tapping either suggests a random HSK 3 topic like `点菜 · Ordering food` with a one-tap `Shuffle` / `Browse topics` sheet, or Maya simply taps `Start talking` for open chat). In the optional `Browse topics` sheet, keep only the Chinese + English title and 1-line scene—**cut** `Can-do:` paragraphs and `G3-*` chips completely. HSK 3 syllabus alignment (`S1`) lives in 小雅's system prompt and gentle conversational steering, not in labels Maya must read before speaking.
   - **Say caveats once:** Remove `"No audio stored"` and `"no tone grading"` from the launcher footer. Microphone privacy belongs in `SignIn` + `Profile → Privacy` + the first-use mic permission sheet (`TalkToMeMicDenied`); the speech-recognition / no-tone-grading note belongs once in post-call `Practise saying these`.

2. **Move HSK Speaking 3–6 (4 screens) to Test Me:**
   - Move entry to [`TalkToMeSpeaking.dc.html`](/Users/javiermilagrocaro/Documents/chinese-learning-app/design/TalkToMeSpeaking.dc.html), [`TalkToMeSpeakingPicture.dc.html`](/Users/javiermilagrocaro/Documents/chinese-learning-app/design/TalkToMeSpeakingPicture.dc.html), [`TalkToMeSpeakingQuestions.dc.html`](/Users/javiermilagrocaro/Documents/chinese-learning-app/design/TalkToMeSpeakingQuestions.dc.html), and [`TalkToMeSpeakingFeedback.dc.html`](/Users/javiermilagrocaro/Documents/chinese-learning-app/design/TalkToMeSpeakingFeedback.dc.html) out of Talk To Me and into [`TestMe.dc.html`](/Users/javiermilagrocaro/Documents/chinese-learning-app/design/TestMe.dc.html) (as a card/tab alongside `HSK Mock` and `Quick Quiz`, replacing Test Me's current footer note *"HSK Speaking 3–6 practice is in Talk To Me"*).
   - **Why:** Timed, 3-part mock speaking exams (Repeat → Picture description → Questions) with countdown timers and pass/fail scoring are exam simulation, not free conversation. Moving them gives both sections one clear job (Rule 7).

3. **Keep `TalkToMeLive.dc.html` calm and voice-first:**
   - **Cut** the top `Can-do: ... G3-013 · G3-082` banner during the call. Show only the topic title if Maya picked one (or `小雅 · HSK 3` in free chat).
   - **Behind a tap:** Collapse the expanded `Gentle tip · MEASURE WORD · G3-013` card into a quiet 1-line tap-to-expand banner (`Tip: 两碗米饭 (liǎng wǎn mǐfàn) · Tap to see why`), with zero grammar IDs.
   - **Keep:** Animated orb, live transcript, `Pinyin` toggle, single-tap audio replay (`1×`, with `0.75×` tucked into a tap/secondary pill), `Mute`, `"I'm stuck"`, and `End`.

4. **What post-call feedback (`TalkToMeFeedback.dc.html`) should keep vs. cut/collapse:**
   - **Keep visible (3 compact cards, no duplicate errors):**
     1. **One-line takeaway:** Warm confirmation of what Maya did (`"Nice 4-minute chat — you ordered food and handled follow-up questions"`). Replaces the heavy `CAN-DO GOAL · HSK 3` rubric card.
     2. **Fixes to try (2–3 items):** Each item shows what Maya said → natural Chinese recast + tone-marked pinyin + `1×` audio + 1-line plain tip (e.g., *"Use 碗 (wǎn) for bowls of rice"*). **Merges** missed grammar points here so `两个米饭 → 两碗米饭` is not reported twice (once in `Target Grammar` and again in `Mistakes to fix`). Zero `G3-*` IDs.
     3. **Save new words (3–4 words):** Clean word + pinyin + plain meaning (cutting `(also measure word, G3-013)` from `碗`) + checkboxes → `Save to Vocabulary`.
   - **Behind a tap (collapsed accordions):**
     - `Practise saying these (2)` — expands to the `0.75×` slow shadowing clips, carrying **one** concise honesty note: *"Speech recognition doesn't grade tones — listen and compare."*
     - `Grammar used (2)` — optional positive reinforcement showing the Chinese pattern (`先……，然后……`, `太……了`), never bare `G3-082` chips.
   - **Exits:** Keep 2 clear actions (`Talk again` primary + `Done` in header), cutting the 4-way exit pile (`Back to setup`, `Done`, `New topic`, `Practise again`).

#### What This Redesign Costs (Specs, Links, Breaker Fixes)

| Dependency | What Changes / Could Break | How to Handle Safely |
|---|---|---|
| **Specs** | [`docs/talk-to-me.md`](/Users/javiermilagrocaro/Documents/chinese-learning-app/docs/talk-to-me.md) (§1, §3, §4.1–4.3, §6, §7.1, §8), [`docs/test-me.md`](/Users/javiermilagrocaro/Documents/chinese-learning-app/docs/test-me.md) (§1, §4), [`docs/hsk-alignment.md`](/Users/javiermilagrocaro/Documents/chinese-learning-app/docs/hsk-alignment.md) (`S1`–`S3`). | Update `docs/talk-to-me.md` to make scenarios optional/agent-guided and remove HSK Speaking; move §6 HSK Speaking spec into `docs/test-me.md`; update `S3` in `docs/hsk-alignment.md` so `grammar.json` IDs stay in backend/data payloads rather than learner UI chips. |
| **Navigation links** | `TalkToMe` drops links to `TalkToMeSpeaking*.dc.html`. `TestMe` adds entry link to `TalkToMeSpeaking.dc.html`. `TalkToMeSpeaking` and `TalkToMeSpeakingFeedback` back-links switch from `TalkToMe.dc.html` → `TestMe.dc.html`. `TalkToMeMicDenied` / `TalkToMeOffline` reword `"Back to setup"` → `"Back"`. | Keep the 4 `TalkToMeSpeaking*.dc.html` filenames initially (or rename to `TestMeSpeaking*.dc.html` in a dedicated routing pass) so no links break mid-iteration. |
| **Breaker fixes to preserve** | 1. **HSK 1–2 `"no speaking test"` guard & locked-level check** (`TalkToMe.dc.html`, Round 2–3 fixes): must move to `TestMe.dc.html` when HSK Speaking moves there.<br>2. **Timer colour & deadline countdowns** (Round 4 `m3`: `timerColor` only while `isRecording`, `remainingSeconds` from deadline on `TalkToMeSpeaking*`): untouched if those 4 screens move intact.<br>3. **Cross-section saved-word sync** (Round 4 `m1`: `辣`, `菜单`, `碗` synced with `Vocabulary.dc.html`): untouched because `Save new words` stays visible on `TalkToMeFeedback`.<br>4. **Honesty rules** (`fix-round-1.md` §4 `"no tone grading"`, `architecture.md` `"no audio stored"`): preserved by stating each once where it matters instead of 2–7 times. | Verify HSK 1–2 speaking notice and locked HSK 4+ notice in `TestMe` after the move. |

---

### 2.2 Other Section-Level Simplifications

- **Writing (`7 screens`):**
  - **Cut the redundant `Random | Choose` tab switcher and duplicate `Components & look-alikes` card** across `Writing.dc.html` and `WritingChoose.dc.html`. Today `Writing` has both a `Choose` tab at the top *and* a `Components & look-alikes` card in the body that both open `WritingChoose`. Keep `Writing` as a clean 3-card launcher (`Quick handwriting`, `Sentence writing`, `Review mistakes` + one secondary `"Choose characters"` link) and let `WritingChoose` own custom picking with a simple header Back button (no top `Random | Choose` tabs).
  - **Consider merging `WritingReview` into `WritingChoose` (or keeping `WritingReview` dead-simple):** Both list characters by SRS status (`Mistakes` / `Due now`). Keeping `WritingReview` as a focused 1-tap `Practise 2 mistakes` screen is fine if we cut its redundant status pills and move `Scheduled` behind a tap; alternatively, linking `Review mistakes` straight into `WritingTrace` (with a small `"See list"` link) saves a whole step.
- **Vocabulary (`4 screens`):**
  - **Cut the `Saved words` banner on `Vocabulary.dc.html`'s `Today` tab** — it sits right beneath a `Saved 4` tab in the segmented control.
  - **Move `HSK 3 · Reading 2` out of the `VocabularyReview` card header:** Don't ask Maya to switch review formats mid-card. Default to `Recall cards` and offer `Exam-style gap-fill` either as a secondary link on `Vocabulary` (`Today`) or behind a subtle top-right mode icon inside `VocabularyReview`.
  - **Slim `VocabularySummary`:** Replace 3 redundant summaries of the same 5 words with 1 calm completion header + a single word list showing each word's next review date (with the 4-tile rating breakdown and `All / Soonest` filter tucked behind a tap or removed).
- **Test Me (`19 screens`):**
  - **Eliminate `TestMe` ↔ `TestMeMockIntro` blueprint duplication:** Right now `TestMe` (`HSK Mock` tab) displays the full level picker, Full/Mini toggle, section counts, timers, pass mark, and 3 rule chips — and tapping `Start HSK 3 Mock` opens `TestMeMockIntro`, which displays *another* level picker, *another* section breakdown, and *another* rules box (plus leaked `"iBT W1/W2 unverified"` warnings). Keep `TestMe` light (choose Quick Quiz, HSK Mock, or HSK Speaking; pick Full/Mini on Mock), and let `TestMeMockIntro` be the single concise pre-flight checklist (no second level picker).
  - **Remove the mid-exam `Handwrite (Paper) | Pinyin IME (iBT)` switcher on `TestMeMockWriteChar`:** Delivery format (`Paper` vs `Computer`) is already chosen on `TestMeMockIntro`; offering a mode toggle inside an active exam question breaks exam immersion and adds chrome.
  - **Strip internal exam/dev jargon across all 4 results/feedback screens** (`TestMeMockResults`, `TestMeWritingFeedback`, `TestMeFeedback`, `TestMeResults`): replace `W1/W2/L1–L3/R2/Q66–Q70/CTI/Teaching layer/G3-*` with plain English (`Listening`, `Reading`, `Writing`, `Sentences`, `把 sentence`, `Estimated score`).
- **Listening (`4 screens`):**
  - **Set `Exam conditions` once on `ListeningPlayer`**, not again on `ListeningQuiz`. Removing the duplicate `Exam` toggle from `ListeningQuiz` removes mid-quiz mode confusion and keeps the quiz header clean.
  - **Hide `G3-*` grammar IDs** on `ListeningQuiz` and `ListeningReview`; show only the plain Chinese pattern (`……的话，就……` / `睡不好`).
- **Account (`6 screens`):**
  - **Trim `Onboarding.dc.html`** to a clean single-purpose name screen (drop the redundant Home greeting preview card and `"Supabase Auth"` sentence).
  - **De-crowd `Profile.dc.html`** by keeping the Level card to 3 items (Current level, Last mock total + pass marker, and `Take HSK 3 mock`), moving the 3 per-section boxes, vocab progress line, and unlock explanation behind a tap (`View score details`), and cutting the duplicate `"not CTI"` caption.
  - **Collapse `ProfileLevels.dc.html`'s bottom locked-level card by default** so it only appears when Maya actually taps a locked level.

---

## 3. Per-Screen Proposals (All 50 Screens, Worst First)

Tags used: **`cut`** (remove), **`behind a tap`** (collapse/move to sheet or accordion), **`merge`** (combine duplicate elements/screens), **`reword`** (shorten or remove jargon/codes).  
Counts show **Before → After** as: `Text els`, `Decisions`, `Chips`, `IDs/Jargon/Cav`, `Scroll`.

---

### 1. [`WritingChoose.dc.html`](/Users/javiermilagrocaro/Documents/chinese-learning-app/design/WritingChoose.dc.html)
- **`cut`** Top `Random | Choose` segmented tab bar (lines 18–25) — duplicates the Back button to `Writing.dc.html`. *Could break:* `docs/writing.md` §4 nav graph (`"Random" tab -> Writing.dc.html`); Back arrow already returns to `Writing.dc.html`.
- **`behind a tap`** `All chars | Components | Look-alikes` mode strip, 4 status filter pills (`All/New/Learning/Mistakes`), `Include recognition-only` toggle, and `Clear` / `Pick due` buttons (lines 48–92) — consolidate into a single compact row beside Search: a **`Filter`** button (opening a bottom sheet with Mode, Status, and `Include recognition-only`) plus one quick **`Pick due`** action. *Could break:* W3/W4 quick discoverability (`docs/writing.md` §2.3, §4); keep Components & Look-alikes 1 tap away in the Filter sheet or a single compact 3-segment strip if preferred.
- **`cut`** 4-item colour legend footer (`New / Learning / Mistake / Mastered`) — status dots are self-evident or shown inside the Filter sheet. *Could break:* Nothing functional; colour contrast stays accessible via `aria-label` on each tile.
- **`cut`** Stroke count number (`9画`) on every grid tile — learners don't choose characters by stroke count; stroke order appears in `WritingTrace`. *Could break:* Nothing (`WritingTrace` derives stroke count from `strokes.length`).
- **Before → After:** Text els `133 → 86` · Decisions `43 → 31` (chrome before grid `14 → 3`) · Chips `12 → 2` · IDs/Jargon/Cav `0/0/0 → 0/0/0` · Scroll `Y* → Y*`

### 2. [`TalkToMe.dc.html`](/Users/javiermilagrocaro/Documents/chinese-learning-app/design/TalkToMe.dc.html)
- **`cut`** `Scenarios | HSK Speaking` tab bar and entire HSK Speaking tab (lines 42–48, 134–188) — move HSK Speaking to `TestMe.dc.html`. *Could break:* `docs/talk-to-me.md` §6, `docs/test-me.md` §1, and HSK 1–2 `"no speaking test"` check (must migrate to `TestMe.dc.html`).
- **`behind a tap`** Header level picker (`HSK 3 ▾`) and 3-way `English help` selector (`Off / When stuck / Always` + `Recommended` pill + helper note) — default to Maya's profile level (`HSK 3`) and `When stuck`, moving both into a top-right gear/tune sheet. *Could break:* `docs/talk-to-me.md` §4.1 (direct setup controls) and locked-level notice flow (moves inside the settings sheet).
- **`behind a tap`** 8-card scrollable scenario list — replace with one primary **`Start talking`** CTA under the animated Neural Orb + one optional **`Give me a topic`** button opening a lean topic picker. *Could break:* `docs/talk-to-me.md` §4.1, §7.1 (prompt template must allow open conversation without a fixed scenario).
- **`cut`** All 48 `G*-*` grammar IDs (24 rendered in default HSK 3 list) and `Can-do:` syllabus paragraphs on scenario cards. *Could break:* `docs/hsk-alignment.md` S3 (update S3 so IDs stay in data/prompt, not UI).
- **`cut`** Repeated footer caveats (`"No audio stored"`, `"no tone grading"`, pace stats). *Could break:* `docs/fix-round-1.md` §4 & privacy rules (preserved by stating once in Privacy + mic sheet + post-call shadowing accordion).
- **Before → After:** Text els `59 → 7` · Decisions `16 → 3` (0 gates before `Start talking`) · Chips `28 → 1` · IDs/Jargon/Cav `24/0/2 → 0/0/0` · Scroll `Y* → N`

### 3. [`TalkToMeSpeakingFeedback.dc.html`](/Users/javiermilagrocaro/Documents/chinese-learning-app/design/TalkToMeSpeakingFeedback.dc.html)
- **`cut`** Duplicate `"no tone grading"` caveat (keep once inside `Practise saying these`, remove from top banner) and remove `"No audio stored"` from this screen. *Could break:* `docs/fix-round-1.md` §4 — honesty is preserved because the remaining single note is right beside the pronunciation clips.
- **`reword`** `"Estimated · not an official CTI score"` → `"Estimated score"` (cutting `CTI`). *Could break:* Nothing; `docs/hsk-exam-format.md` honesty rule is preserved.
- **`merge`** `Target Grammar` missed item (`G3-087`) into `Fixes to try` so the same mistake isn't explained twice; **`cut`** all 5 `G3-*` IDs (`G3-087`, `G3-082`, etc.), keeping only the Chinese pattern (`不但……，而且……`). *Could break:* `docs/talk-to-me.md` §6.3 feedback payload display (keep `grammarIds` in data, hide from learner pills).
- **`behind a tap`** `Part-by-part breakdown` (3 parts) and `Practise saying these` slow shadowing clips — collapse under accordions so the score, 1-line summary, and 2 fixes fit cleanly above the fold. *Could break:* Nothing functional.
- **`reword`** Back-link target from `TalkToMe.dc.html` → `TestMe.dc.html` once HSK Speaking moves.
- **Before → After:** Text els `73 → 26` · Decisions `13 → 6` · Chips `12 → 3` · IDs/Jargon/Cav `5/1/4 → 0/0/1` · Scroll `Y* → Y*` (main CTA & summary visible without scroll)

### 4. [`TalkToMeFeedback.dc.html`](/Users/javiermilagrocaro/Documents/chinese-learning-app/design/TalkToMeFeedback.dc.html)
- **`reword`** Replace the formal `CAN-DO GOAL · HSK 3` + `Done ✓` rubric card with a warm 1-line session takeaway. *Could break:* `docs/talk-to-me.md` §4.3 (`canDoMet` can still drive the takeaway copy without showing exam-rubric chrome).
- **`merge`** Missed `Target Grammar` item (`G3-013`, `两个米饭 → 两碗米饭`) into `Fixes to try` so it is not shown twice; **`cut`** all 6 `G3-*` IDs (including `(also measure word, G3-013)` inside `碗`'s meaning). *Could break:* `docs/hsk-alignment.md` S3 (keep IDs in backend telemetry).
- **`behind a tap`** `Practise saying these` (slow `0.75×` shadowing + single `"Speech recognition doesn't grade tones"` note) and positive `Grammar used` patterns (`先……，然后……`). *Could break:* Nothing; Round-4 `m1` saved-word sync (`辣`, `菜单`, `碗`) stays visible and untouched.
- **`cut`** Redundant exits (`Back to setup`, `New topic` — keep `Talk again` primary + `Done` in header). *Could break:* None.
- **Before → After:** Text els `65 → 24` · Decisions `13 → 7` · Chips `10 → 2` · IDs/Jargon/Cav `6/0/2 → 0/0/1` · Scroll `Y* → Y*`

### 5. [`TestMeMockResults.dc.html`](/Users/javiermilagrocaro/Documents/chinese-learning-app/design/TestMeMockResults.dc.html)
- **`reword`** Collapse 5 repetitions of `"Estimated / not CTI"` into **one** calm subtitle below the score: `"Estimated score · Pass 180"` (cutting `"OFFICIAL-STYLE ESTIMATE (NOT CTI SCALING)"`, `"Estimated"` pill, `"(Est.)"`, `"48 est."`, and `"Section estimate"`). *Could break:* `docs/hsk-exam-format.md` §12.3 rule 7 — honesty is fully preserved by the single clear `"Estimated score"` label (and HSK 5–6 keeps `"Benchmark 180"`).
- **`reword`** Replace all 19 exam/dev codes (`L1 Picture match`, `L2–L3 Dialogues & talks`, `R2 Word-bank gaps`, `W1–W2 Char & Photo`, `W1 chars + W2 Q66–Q70 rubric`, `Teaching layer`, `R2 Q42`, `W1 Q61`, `R2 Q44 · G3-004`) with plain English (`Pictures`, `Dialogues & talks`, `Gap-fill`, `Writing`, `Missed items`). **`cut`** both `G3-*` IDs from learner pills. *Could break:* `docs/test-me.md` §4/§5.3 (keep `grammarId` in `retest_items` data).
- **`behind a tap`** Per-part breakdown rows (`Pictures`, `Dialogues`, `Gap-fill`, etc.) — show the 3 section bars (`Listening 63`, `Reading 57`, `Writing 48`) and put sub-part accuracy behind a `"See part breakdown"` toggle so the screen breathes instead of cramming 5 cards into 844px. *Could break:* None.
- **Before → After:** Text els `47 → 24` · Decisions `7 → 6` · Chips `6 → 2` · IDs/Jargon/Cav `2/19/5 → 0/0/1` · Scroll `N → N`

### 6. [`ListeningReview.dc.html`](/Users/javiermilagrocaro/Documents/chinese-learning-app/design/ListeningReview.dc.html)
- **`cut`** Per-line `Context · Line N` / `Caught · Q1` pills on every dialogue card — only badge the actually **missed** line (`Missed · Q2`) so the learner's eye lands straight on what they missed. *Could break:* Nothing functional (`docs/listening.md` §3 requires missed phrase highlight + per-line replay, both kept).
- **`cut`** `MISSED IN Q2 · HSK 3 · LISTENING 2` header jargon and `G3-090` / `G3-061` IDs; **`reword`** into a plain 1-line note (`"……的话，就…… (if… then) · 睡不好 (can't sleep well)"`). *Could break:* `docs/listening.md` §4.2 (`grammarIds` stays on `ClipDocument` data).
- **`behind a tap`** Default the `All / Missed` filter to show missed highlights prominently and tuck English translations behind the existing `Hanzi only / Pinyin + EN` toggle (default `Hanzi + Pinyin`, EN behind tap or toggle) so 6 full 3-layer dialogue cards don't form a 302-word wall. *Could break:* None.
- **`cut`** Secondary header pill `"No transcript used"` (already implicit in score/SRS). *Could break:* None.
- **Before → After:** Text els `48 → 28` · Decisions `12 → 9` · Chips `10 → 2` · IDs/Jargon/Cav `2/4/0 → 0/0/0` · Scroll `Y* → Y*`

### 7. [`Vocabulary.dc.html`](/Users/javiermilagrocaro/Documents/chinese-learning-app/design/Vocabulary.dc.html)
- **`cut`** `Saved words` banner card on the `Today` tab (lines 120–138) — completely duplicates the `Saved 4` tab directly above it. *Could break:* `docs/vocabulary.md` §5.1 item 3 (banner is only a shortcut to the `Saved` tab; the tab badge `Saved 4` already surfaces count).
- **`cut`** Redundant chips on `Today` cards: `HSK 3 · Reading 1–2` exam chip, `CURRICULUM ORDER` eyebrow, and separate `overdue` + `due today` pills (merge into one subtitle: `"5 due · ~2 min"`). *Could break:* `docs/vocabulary.md` §5.1 (overdue count still drives queue priority in `srs`, just doesn't need 2 extra pills).
- **`cut`** `G3-005` / `G3-013` IDs in `Browse` and `Saved` rows (`离合词 (líhécí) · G3-005` → `Separable`; remove `(also measure word, G3-013)` from `碗`). *Could break:* `docs/vocabulary.md` §3.6 (keep `grammarId` in data, show plain label).
- **`behind a tap`** On `Browse` rows, keep only `word`, `pinyin`, `meaning`, `status` dot/tag, and audio button; move `Measure word`, `New meaning at HSK 3`, and `Separable` details onto `VocabularyLearn` when tapped. *Could break:* `docs/vocabulary.md` §3.4–3.6 (V3/V4/V5 flags remain visible on the full word card in `VocabularyLearn`, cutting 20–30 chips from Browse).
- **Before → After:** `Today` Text els `41 → 22` · Decisions `8 → 6` · Chips `9 → 2` · IDs/Jargon/Cav `0/0/0 → 0/0/0` (`Browse` Chips `40+ → 8`, G-IDs `2 → 0`) · Scroll `Y* → N` on `Today`

### 8. [`Profile.dc.html`](/Users/javiermilagrocaro/Documents/chinese-learning-app/design/Profile.dc.html)
- **`behind a tap`** Move the 3 per-section score boxes (`Listening 63`, `Reading 57`, `Writing 48`), the `516 / 1,000 words started` row, and the `Next level` lock box behind a tap on the `Last mock` row (`"View breakdown"`). Keep the main Level card to: **HSK 3**, **Last mock: 168 / 300 (Estimated · Pass 180)** with progress bar, and **`Take HSK 3 mock`**. *Could break:* `docs/account.md` §3.4 (all data remains 1 tap away; `LAST_MOCK.level` pass rule & `scoreTone` stay intact inside the breakdown sheet).
- **`cut`** `Chosen` pill (`level_source` is internal metadata Maya doesn't act on), duplicate `"not CTI"` caption (keep single `"Estimated"` word), and `Read-only` pill on `Preview HSK 4` (already clear on `ProfilePreview`). *Could break:* `docs/account.md` §2.4 (cosmetic badges only).
- **`reword`** Privacy modal: replace `"Supabase Auth"` with `"your sign-in account"`. *Could break:* None.
- **Before → After:** Text els `35 → 18` · Decisions `8 → 7` · Chips `4 → 0` · IDs/Jargon/Cav `0/1/3 → 0/0/1` · Scroll `N → N`

### 9. [`VocabularySummary.dc.html`](/Users/javiermilagrocaro/Documents/chinese-learning-app/design/VocabularySummary.dc.html)
- **`cut`** `Coming back next` 3-bucket card (`Tomorrow / In 2–6 days / In 1+ week`) and `HSK 3 · Reading 1–2` chip — the word list right below already shows the exact next-review pill on every single word. *Could break:* `docs/vocabulary.md` §5.4 (next-review dates remain visible per word via `srs.schedule()`).
- **`behind a tap`** Collapse the 4-tile rating breakdown (`Again / Hard / Good / Easy`) or merge into one single-line stat (`"5 words reviewed · 2 due tomorrow"`), and cut the `All / Soonest` filter for a 5-word list (only show filter when `> 10` words). *Could break:* None.
- **`cut`** `mw:` pills in the summary list (measure words were already studied on the card; summary's job is confirming completion and schedule). *Could break:* None.
- **Before → After:** Text els `48 → 22` · Decisions `5 → 3` · Chips `12 → 5` · IDs/Jargon/Cav `0/0/0 → 0/0/0` · Scroll `Y* → N`

### 10. [`TestMe.dc.html`](/Users/javiermilagrocaro/Documents/chinese-learning-app/design/TestMe.dc.html)
- **`merge`** Add **HSK Speaking** entry (moved from `TalkToMe.dc.html`, including the HSK 1–2 `"no speaking test"` guard) and **`cut`** the footer banner `"HSK Speaking 3–6 practice is in Talk To Me"`. *Could break:* `docs/test-me.md` §1, `docs/talk-to-me.md` §6 (see §2.1 cost table).
- **`cut`** Duplicate `EXAM BLUEPRINT` section rows + 3 rule chips (`Pinyin on W1 gap only`, `3 options (A–C) · A–F match`, `Chinese-only items`) on the `HSK Mock` tab — these already appear on `TestMeMockIntro`. Replace with a clean 1-line summary (`"70 questions · ~78 min · Listening, Reading, Writing"`). *Could break:* `docs/test-me.md` §4 (keep Full/Mini toggle and locked-level read-only preview intact).
- **`reword`** Last Mock summary line: replace `"L 63 · R 57 · W 48"` with `"Last mock: 168 / 300 (Estimated)"` (details live in `TestMeMockResults` / `Profile`). *Could break:* None.
- **Before → After:** Text els `30 → 16` · Decisions `8 → 6` · Chips `6 → 1` · IDs/Jargon/Cav `0/4/2 → 0/0/1` · Scroll `N → N`

### 11. [`ProfileLevels.dc.html`](/Users/javiermilagrocaro/Documents/chinese-learning-app/design/ProfileLevels.dc.html)
- **`behind a tap`** Hide the bottom `HSK 4 is locked` action card on initial load — only open it as a bottom sheet/card when Maya taps a locked level. *Could break:* `docs/account.md` §4.3 ("never a dead end" still holds when tapping any locked row).
- **`cut`** Top info banner explaining downward/upward switching and the 3-day placement cooldown — move the 3-day cooldown note into the locked-level sheet right next to `Take placement test`, where it first matters (Rule 4). *Could break:* `docs/account.md` §2.5 (rule still shown before launching placement).
- **`reword`** Shorten row subtitles (e.g., `"Unlocked · tap to switch"` instead of verbose multi-clause rules on every row). *Could break:* None.
- **Before → After:** Text els `36 → 22` · Decisions `10 → 8` · Chips `7 → 7` (1 status tag per level) · IDs/Jargon/Cav `0/0/0 → 0/0/0` · Scroll `Y* → Y*`

### 12. [`WritingSummary.dc.html`](/Users/javiermilagrocaro/Documents/chinese-learning-app/design/WritingSummary.dc.html)
- **`cut`** Optional pace line (`chars/min` target) from default view (move behind tap or drop; `docs/writing.md` §5.2 notes pace is non-punitive and never affects SRS). *Could break:* `docs/writing.md` W5 (non-functional benchmark).
- **`cut`** `All / Tricky` filter tabs when session size is `≤ 5` characters (all 5 fit in one glance). *Could break:* None.
- **`reword`** `"Try Writing 2"` button → `"Practise sentences"` (cut exam code `Writing 2`). *Could break:* `docs/writing.md` §4 nav label only.
- **Before → After:** Text els `43 → 26` · Decisions `11 → 8` · Chips `8 → 5` · IDs/Jargon/Cav `0/1/0 → 0/0/0` · Scroll `Y* → N`

### 13. [`TestMeMockIntro.dc.html`](/Users/javiermilagrocaro/Documents/chinese-learning-app/design/TestMeMockIntro.dc.html)
- **`cut`** Duplicate header level picker (`HSK 3 ▾`) — Maya just picked the level on `TestMe.dc.html` one tap ago. *Could break:* `docs/test-me.md` §4 (if someone deep-links, Back returns to `TestMe`).
- **`cut`** Both leaked internal verification warnings: `"iBT W1/W2 char input unverified"` and `"Type pinyin (iBT W1/W2 unverified)"`. *Could break:* `docs/hsk-exam-format.md` §11 — keep `UNVERIFIED` in `docs/`, never show internal QA tags to learners. Replace with plain `"Type with pinyin"` vs `"Write by hand"`.
- **`reword`** Exam codes in blueprint (`"Pinyin on W1 gap only"`, `"W2 sentences"`, `"L ≈23m · R 30m · W 20m · +5m transfer"`) → plain English (`"Listening ~23m · Reading 30m · Writing 20m"`, `"Pinyin only on character gaps"`). *Could break:* None — preserves every exam rule (`docs/simplicity.md` "What is never cut").
- **Before → After:** Text els `22 → 14` · Decisions `5 → 3` · Chips `4 → 1` · IDs/Jargon/Cav `0/11/2 → 0/0/0` · Scroll `N → N`

### 14. [`TestMeWritingFeedback.dc.html`](/Users/javiermilagrocaro/Documents/chinese-learning-app/design/TestMeWritingFeedback.dc.html)
- **`reword`** Strip exam codes from headers and tabs: `"W2 Q66 RUBRIC · SECTION AVG 48/100"`, `"HSK 3 · W2"`, `"(W1 chars 2/5 pulled section to 48/100)"`, `"W2 Q70 RUBRIC · ESTIMATED SCORE"` → `"Sentence feedback · Estimated"` / `"Essay feedback · Estimated"`. *Could break:* `docs/test-me.md` §4 (score math unchanged).
- **`cut`** All 7 `G*-*` IDs on the Essay tab (`G2-052 · G3-060 · G4-067`); show only the Chinese grammar pattern in plain tips. *Could break:* `docs/test-me.md` §5.3 (keep IDs in stored payload).
- **`behind a tap`** Collapse the 4 individual rubric criterion bars behind a `"Score breakdown"` toggle so Maya's sentence vs. the polished version has breathing room on 844px. *Could break:* None.
- **Before → After:** Text els `27 → 16` · Decisions `5 → 5` · Chips `5 → 1` · IDs/Jargon/Cav `0/5/1 (Essay 7/3/1) → 0/0/1` · Scroll `N → N`

### 15. [`TestMeResults.dc.html`](/Users/javiermilagrocaro/Documents/chinese-learning-app/design/TestMeResults.dc.html)
- **`cut`** `G3-029` and `形近字 (xíngjìnzì) · W1` / `Reading 2` jargon pills on missed items; replace with plain skill tag (`Grammar`, `Character`, `Word`). *Could break:* `docs/test-me.md` §5.3 (keep `grammarId` in `retest_items`).
- **`reword`** `"Route remaining 2 items to Vocab / Writing / Retest"` → `"Save all missed items"` (cut developer verb `"Route"`). *Could break:* `docs/test-me.md` §5.4 (each individual item still keeps its explicit `Save to Vocabulary` / `Add to Writing` / `Add to Retest` button).
- **`behind a tap`** Collapse the 4 horizontal skill bars behind `"By skill"` when the quiz is only 5–10 questions (1–2 items per skill isn't statistically meaningful). *Could break:* None.
- **Before → After:** Text els `36 → 22` · Decisions `7 → 6` · Chips `4 → 0` · IDs/Jargon/Cav `2/2/0 → 0/0/0` · Scroll `N → N`

### 16. [`TestMeFeedback.dc.html`](/Users/javiermilagrocaro/Documents/chinese-learning-app/design/TestMeFeedback.dc.html)
- **`cut`** All 8 rendered `G*-*` IDs (`G3-029`, `G2-056` across badge, explanation, and comparison boxes) — show the contrast cleanly as `或者 (huòzhě) — statements` vs `还是 (háishi) — questions`. *Could break:* `docs/test-me.md` §5.3 (keep `grammarId` in data).
- **`merge`** Eliminate the redundant dual comparison cards that repeat the exact same explanation already stated in `fbBody`. Keep one concise 2-line contrast card. *Could break:* None.
- **`reword`** Replace `HSK 3 · Reading 2` + `Grammar · G3-029` chips with a single `Grammar` label. *Could break:* None.
- **Before → After:** Text els `26 → 14` · Decisions `7 → 6` · Chips `4 → 1` · IDs/Jargon/Cav `8/1/0 → 0/0/0` · Scroll `N → N`

### 17. [`VocabularyLearn.dc.html`](/Users/javiermilagrocaro/Documents/chinese-learning-app/design/VocabularyLearn.dc.html)
- **`cut`** Persistent bottom schedule banner (`"First review tomorrow · Already know checks in 4 days"`) — the two buttons (`Already know · 4d` / `Add to review · 1d`) already state the schedule directly. *Could break:* `docs/vocabulary.md` §5.2 (keep transient confirmation toast only after advancing).
- **`cut`** `G3-005` inside `Separable · 离合词 (líhécí, G3-005)` → reword to `Separable verb (离合词)` and merge the top-of-card chip cluster (`HSK 3`, topic, pos, New meaning, Separable, Measure word) from 4–6 pills down to max 2 (plain `pos · topic` text line + 1 conditional callout badge when applicable). *Could break:* `docs/vocabulary.md` §3.4–3.6 (all V3/V4/V5 teaching notes remain intact).
- **`behind a tap`** Collapse `Character breakdown` on 2-character compounds by default (`"Character meanings ▾"`), keeping hanzi, pinyin, meaning, audio, and example sentence prominent. *Could break:* `docs/vocabulary.md` §3.7 (passive character exposure is still recorded automatically by the word's chars).
- **Before → After:** Text els `28 → 17` · Decisions `6 → 5` · Chips `5 → 1` · IDs/Jargon/Cav `0/0/0 (Card 2: 1 G) → 0/0/0` · Scroll `Y* → N`

### 18. [`ProfilePreview.dc.html`](/Users/javiermilagrocaro/Documents/chinese-learning-app/design/ProfilePreview.dc.html)
- **`cut`** Repeated `Preview` lock pill on every single word row (7+ identical badges) — the screen title (`Preview HSK 4`) and top note already establish read-only preview. Keep only the meaningful `Saved · open` badge on exception words (`辣`). *Could break:* `docs/account.md` §4.4 (exception badge preserved; absence of practice buttons already makes read-only clear).
- **`reword`** Shorten the top info banner and bottom unlock card into 1 line each (avoid repeating `"HSK 4"` and `"180 / 300"` twice on the same screen). *Could break:* None.
- **Before → After:** Text els `45 → 34` · Decisions `4 → 4` · Chips `9 → 1` · IDs/Jargon/Cav `0/0/1 → 0/0/1` · Scroll `Y* → Y*`

### 19. [`Listening.dc.html`](/Users/javiermilagrocaro/Documents/chinese-learning-app/design/Listening.dc.html)
- **`cut`** `HSK 3 · Listening 2` / `Listening 3` exam-part chips on clip cards (keep only clip type like `Dialogue` / `Monologue`, duration, and speaker count — cut `6-TURN DIALOGUE` uppercase shouting). *Could break:* `docs/listening.md` §3 (`examPart` is already marked optional in the spec).
- **`cut`** Duplicate speaker count when clip type already implies it (`Dialogue · 0:42 · 3 questions`). *Could break:* None.
- **Before → After:** Text els `32 → 22` · Decisions `9 → 9` · Chips `8 → 2` · IDs/Jargon/Cav `0/0/0 → 0/0/0` · Scroll `Y* → Y*`

### 20. [`OnboardingLevel.dc.html`](/Users/javiermilagrocaro/Documents/chinese-learning-app/design/OnboardingLevel.dc.html)
- **`reword`** Slim the `"Not sure? Take a placement test"` card to a compact 1-row banner (instead of a tall card competing with the 7 level buttons) so the 7 levels, selected level preview, and primary `Start at HSK N` CTA breathe comfortably without crowding. *Could break:* `docs/account.md` §2.3 (placement test stays prominently above the fold).
- **`cut`** Cumulative word-count pill (`1,000 words`) — fold into the 1-line subtitle (`"HSK 3 · ~1,000 words"`). *Could break:* None.
- **Before → After:** Text els `31 → 24` · Decisions `10 → 10` · Chips `2 → 0` · IDs/Jargon/Cav `0/0/0 → 0/0/0` · Scroll `N → N`

### 21. [`Writing.dc.html`](/Users/javiermilagrocaro/Documents/chinese-learning-app/design/Writing.dc.html)
- **`cut`** Top `Random | Choose` tab bar AND the separate `Components & look-alikes` card — replace with one clean secondary link `"Choose characters, radicals & look-alikes"` under the `Quick handwriting` card (both previously led to `WritingChoose.dc.html`). *Could break:* `docs/writing.md` §4 nav graph (all destinations remain 1 tap away).
- **`cut`** `HSK 3 · Writing 1` chip, `HSK 3 · Writing 2` chip, and optional `≥20 chars/min` pace caption from the entry cards. *Could break:* `docs/writing.md` W5 (non-functional pace label).
- **Before → After:** Text els `25 → 15` · Decisions `11 → 7` · Chips `4 → 1` (`2 due`) · IDs/Jargon/Cav `0/0/0 → 0/0/0` · Scroll `N → N`

### 22. [`ListeningPlayer.dc.html`](/Users/javiermilagrocaro/Documents/chinese-learning-app/design/ListeningPlayer.dc.html)
- **`cut`** `HSK 3 · Listening 2` chip and `Line 3 / 6` pill above the waveform. *Could break:* None.
- **`behind a tap`** Replace the 4-button transcript ladder (`Hidden | Hanzi | Pīnyīn | EN`) with one single progressive button (`Show Hanzi` → `Add Pinyin` → `Add English` → `Hide`) so Maya only sees the next step she might need instead of 4 persistent tabs. *Could break:* `docs/listening.md` §2.2 (preserves the exact 4-layer progressive scaffolding with 3 fewer buttons).
- **`reword`** Shorten `Exam conditions` helper copy to 1 brief line (`"Plays twice · no pause or text"`). *Could break:* None.
- **Before → After:** Text els `24 → 16` · Decisions `17 → 13` · Chips `4 → 0` · IDs/Jargon/Cav `0/0/0 → 0/0/0` · Scroll `Y* → N` (when transcript hidden)

### 23. [`TalkToMeLive.dc.html`](/Users/javiermilagrocaro/Documents/chinese-learning-app/design/TalkToMeLive.dc.html)
- **`cut`** Top `Can-do: ... G3-013 · G3-082` banner during the live call. *Could break:* `docs/talk-to-me.md` §4.2 (replace with just topic name if chosen, or `小雅 · HSK 3`).
- **`behind a tap`** Collapse the live `Gentle tip · MEASURE WORD · G3-013` card into a quiet 1-line pill (`Tip: 两碗米饭 · Tap for note`), removing `G3-013` and `MEASURE WORD`. *Could break:* None — keeps live recasting without blocking the transcript.
- **Before → After:** Text els `23 → 14` · Decisions `10 → 9` · Chips `3 → 1` · IDs/Jargon/Cav `4/0/0 → 0/0/0` · Scroll `Y* → Y*`

### 24. [`VocabularyReview.dc.html`](/Users/javiermilagrocaro/Documents/chinese-learning-app/design/VocabularyReview.dc.html)
- **`behind a tap`** Move the `Recall cards | HSK 3 · Reading 2` 2-tab switcher out of the active card header into a subtle top-right mode button (`aria-label="Switch review format"`), defaulting to `Recall cards`. *Could break:* `docs/vocabulary.md` §5.3 (both modes stay accessible without cluttering every card).
- **`cut`** Duplicate `Flip` affordance on the card when `Show answer` CTA sits directly below it; cut the `Overdue` / `HSK 3` / `Topic` chip trio on the front of the card (keep just the large hanzi, `Listen`, and `Pinyin hint`). *Could break:* None; `Retry` badge stays only when re-queued.
- **`cut`** Explanatory sub-line on the Exam tab (`选词填空 (xuǎncí tiánkòng) · 6 words, 1 spare · No pinyin`) → replace with 4 words: `"Pick a word (1 spare)"`. *Could break:* None (exam conventions §12.3 remain strictly enforced).
- **Before → After:** Text els `16 → 9` (Front) · Decisions `8 → 5` · Chips `4 → 0` · IDs/Jargon/Cav `0/0/0 → 0/0/0` · Scroll `N → N`

### 25. [`TestMeMockWordBank.dc.html`](/Users/javiermilagrocaro/Documents/chinese-learning-app/design/TestMeMockWordBank.dc.html)
- **`reword`** Shorten the English instruction line above the 6-word bank (exam content itself stays untouched per `docs/simplicity.md`). *Could break:* None.
- **Before → After:** Text els `38 → 35` · Decisions `15 → 15` · Chips `2 → 1` · IDs/Jargon/Cav `0/0/0 → 0/0/0` · Scroll `N → N`

### 26. [`TestMeMockReplyMatch.dc.html`](/Users/javiermilagrocaro/Documents/chinese-learning-app/design/TestMeMockReplyMatch.dc.html)
- **`reword`** Tighten the English instruction subtitle; keep all 6 replies (with HSK 1 pinyin) and 5 questions untouched. *Could break:* None.
- **Before → After:** Text els `31 → 29` · Decisions `14 → 14` · Chips `1 → 1` · IDs/Jargon/Cav `0/0/0 → 0/0/0` · Scroll `N → N`

### 27. [`TestMeMockOrder.dc.html`](/Users/javiermilagrocaro/Documents/chinese-learning-app/design/TestMeMockOrder.dc.html)
- **`reword`** Shorten top instruction copy; keep the 5 paragraphs A–E, sequence bar, and 44px ↑/↓ controls untouched. *Could break:* None.
- **Before → After:** Text els `32 → 30` · Decisions `13 → 13` · Chips `1 → 1` · IDs/Jargon/Cav `0/0/0 → 0/0/0` · Scroll `N → N`

### 28. [`TestMeMockWriteChar.dc.html`](/Users/javiermilagrocaro/Documents/chinese-learning-app/design/TestMeMockWriteChar.dc.html)
- **`cut`** Mid-exam `Handwrite (Paper) | Pinyin IME (iBT)` switcher — honor the Paper/Computer choice already made on `TestMeMockIntro`. *Could break:* `docs/test-me.md` §4 prototype demo convenience (note: in the prototype, keep a dev-only comment or let `TestMeMockIntro` drive it).
- **`cut`** Repeated `"No instant grading in HSK Mock"` caption (already stated once on `TestMeMockIntro`). *Could break:* None.
- **Before → After:** Text els `25 → 20` · Decisions `12 → 10` · Chips `2 → 1` · IDs/Jargon/Cav `0/1/0 → 0/0/0` · Scroll `N → N`

### 29. [`TestMeMockPicMatch.dc.html`](/Users/javiermilagrocaro/Documents/chinese-learning-app/design/TestMeMockPicMatch.dc.html)
- **`reword`** Tighten 1-line instruction above the 6 SVG pictures; keep all HSK 2 pinyin sentences and exam rules untouched. *Could break:* None.
- **Before → After:** Text els `26 → 25` · Decisions `14 → 14` · Chips `1 → 1` · IDs/Jargon/Cav `0/0/0 → 0/0/0` · Scroll `N → N`

### 30. [`TestMeMockTransition.dc.html`](/Users/javiermilagrocaro/Documents/chinese-learning-app/design/TestMeMockTransition.dc.html)
- **`merge`** Combine the 3 stacked cards (`Listening done`, `5:00 transfer timer`, `Up next: Reading`) into 2 clean blocks: a 1-line completion header + a single `Reading` card with the countdown and `Start Reading now` CTA. *Could break:* `docs/test-me.md` §4 (keeps live 5:00 paper-transfer countdown + `Skip wait` intact).
- **`reword`** Replace `"R1–R3"` / `"No pinyin at HSK 3"` / `"Auto-submits at 0:00"` chips with one plain sentence (`"30 questions · 30 min · no pinyin"`). *Could break:* None.
- **Before → After:** Text els `29 → 14` · Decisions `3 → 2` · Chips `3 → 0` · IDs/Jargon/Cav `0/2/0 → 0/0/0` · Scroll `N → N`

### 31. [`TalkToMeSpeaking.dc.html`](/Users/javiermilagrocaro/Documents/chinese-learning-app/design/TalkToMeSpeaking.dc.html)
- **`reword`** Re-home back-link to `TestMe.dc.html` (Part 1 of HSK Speaking mock).
- **`cut`** Repeated `"No audio stored"` footer and trim stage instructions from 2 sentences to 1 crisp line (`"Listen, then repeat after the beep"`). *Could break:* `docs/talk-to-me.md` §6 (audio privacy already stated in Privacy & mic sheet; Round-4 `m3` timer fix untouched).
- **Before → After:** Text els `18 → 13` · Decisions `8 → 8` · Chips `2 → 1` · IDs/Jargon/Cav `0/0/1 → 0/0/0` · Scroll `N → N`

### 32. [`TestMeMockListenText.dc.html`](/Users/javiermilagrocaro/Documents/chinese-learning-app/design/TestMeMockListenText.dc.html)
- **`reword`** Shorten the locked-audio status banner to `"Plays once · locked"` (cutting redundant explanation already on `TestMeMockIntro`). Keep Q20–Q21 shared stimulus and A–D options untouched. *Could break:* None.
- **Before → After:** Text els `26 → 23` · Decisions `8 → 8` · Chips `2 → 1` · IDs/Jargon/Cav `0/0/1 → 0/0/0` · Scroll `N → N`

### 33. [`WritingReview.dc.html`](/Users/javiermilagrocaro/Documents/chinese-learning-app/design/WritingReview.dc.html)
- **`cut`** Per-row `Due now` pill inside the `Due now` section (repeats the section heading). *Could break:* None.
- **`behind a tap`** Collapse the `Scheduled` upcoming list behind `"Upcoming (3) ▾"` so the screen stays laser-focused on `Practise 2 mistakes`. *Could break:* `docs/writing.md` §4 (still accessible in 1 tap).
- **Before → After:** Text els `21 → 11` · Decisions `5 → 4` · Chips `4 → 0` · IDs/Jargon/Cav `0/0/0 → 0/0/0` · Scroll `Y* → N`

### 34. [`TestMeMockReading.dc.html`](/Users/javiermilagrocaro/Documents/chinese-learning-app/design/TestMeMockReading.dc.html)
- **`reword`** Replace header code `HSK 4 · R2` with `Reading · Part 2`. Keep passage, Q51/Q52 switcher, and A–D options untouched. *Could break:* None.
- **Before → After:** Text els `22 → 22` · Decisions `9 → 9` · Chips `2 → 1` · IDs/Jargon/Cav `0/1/0 → 0/0/0` · Scroll `N → N`

### 35. [`TestMeMockWriteSentence.dc.html`](/Users/javiermilagrocaro/Documents/chinese-learning-app/design/TestMeMockWriteSentence.dc.html)
- **`cut`** Repeated `"No instant grading"` / `"No pinyin"` helper caption (already stated on `TestMeMockIntro`). Keep Q66–Q70 strip, scene SVG, given word, and textarea untouched. *Could break:* None.
- **Before → After:** Text els `23 → 20` · Decisions `10 → 10` · Chips `2 → 1` · IDs/Jargon/Cav `0/0/1 → 0/0/0` · Scroll `N → N`

### 36. [`TalkToMeSpeakingPicture.dc.html`](/Users/javiermilagrocaro/Documents/chinese-learning-app/design/TalkToMeSpeakingPicture.dc.html)
- **`cut`** Repeated `"No audio stored"` and `"no tone grading"` micro-copy (already covered once in Privacy / feedback). Keep prep timer, recording timer (Round-4 `m3` fix), and picture untouched. *Could break:* None.
- **Before → After:** Text els `16 → 13` · Decisions `7 → 7` · Chips `2 → 1` · IDs/Jargon/Cav `0/0/2 → 0/0/0` · Scroll `N → N`

### 37. [`WritingTrace.dc.html`](/Users/javiermilagrocaro/Documents/chinese-learning-app/design/WritingTrace.dc.html)
- **`cut`** `HSK 3 · Writing 1` chip and redundant `3rd tone` text (the tone mark is already on `xuǎn` and spoken by audio). *Could break:* `docs/writing.md` §2.1 (minor wording only; pinyin, example word, audio, and stroke-order strip stay intact).
- **Before → After:** Text els `22 → 18` · Decisions `6 → 6` · Chips `1 → 0` · IDs/Jargon/Cav `0/0/0 → 0/0/0` · Scroll `N → N`

### 38. [`WritingSentence.dc.html`](/Users/javiermilagrocaro/Documents/chinese-learning-app/design/WritingSentence.dc.html)
- **`cut`** Repeated `"Estimated · AI check — Not an official HSK score"` caveat from the prompt state and inline done summary — show it **once**, on the AI feedback card right where feedback appears (Rule 4), shortened to `"Estimated AI feedback"`. *Could break:* `docs/writing.md` §2.4 (honesty preserved right on the feedback itself).
- **`cut`** All 3 `G3-*` IDs in feedback (`G3-074`, etc.); keep the plain Chinese pattern and tone-marked pinyin. *Could break:* `docs/writing.md` §6.2 (keep `grammarIds` in API response, hide from UI).
- **`reword`** Replace `HSK 3 · Writing 2` chip with `Sentence`. *Could break:* None.
- **Before → After:** Text els `15 → 12` · Decisions `7 → 7` · Chips `2 → 1` · IDs/Jargon/Cav `0/0/1 (Check: 3/0/3) → 0/0/0 (Check: 0/0/1)` · Scroll `N → N`

### 39. [`TalkToMeMicDenied.dc.html`](/Users/javiermilagrocaro/Documents/chinese-learning-app/design/TalkToMeMicDenied.dc.html)
- **`cut`** `PERMISSION NEEDED` badge (redundant with heading `"Microphone access is off"`), and tighten the 3-step OS instructions into 1 short line (`"Allow microphone access in your browser settings, then tap Try again."`). Keep the single honest `"No audio is stored"` privacy note here (where mic permission is first requested) and reword `"Back to setup"` → `"Back"`. *Could break:* None.
- **Before → After:** Text els `18 → 10` · Decisions `6 → 4` · Chips `1 → 0` · IDs/Jargon/Cav `0/0/1 → 0/0/1` · Scroll `N → N`

### 40. [`ListeningQuiz.dc.html`](/Users/javiermilagrocaro/Documents/chinese-learning-app/design/ListeningQuiz.dc.html)
- **`cut`** Duplicate `Exam` toggle in the mini audio bar — inherit `Exam conditions` from `ListeningPlayer.dc.html`. *Could break:* `docs/listening.md` §3 (learner still controls Exam conditions on Player before entering Quiz; play allowance still resets per question when Exam conditions are active).
- **`cut`** `HSK 3 · Listening 2` chip and raw `G3-*` IDs in post-answer feedback (7 IDs in file) — show plain Chinese pattern only. *Could break:* `docs/listening.md` §4.2 (keep IDs in data).
- **Before → After:** Text els `17 → 14` · Decisions `8 → 7` · Chips `2 → 0` · IDs/Jargon/Cav `0/0/0 (Check: 2 G) → 0/0/0` · Scroll `N → N`

### 41. [`WritingRecall.dc.html`](/Users/javiermilagrocaro/Documents/chinese-learning-app/design/WritingRecall.dc.html)
- **`cut`** `HSK 3 · Writing 1` chip (keep gap sentence with pinyin above gap only, blank grid, `Meaning hint`, `Start over`, `I don't remember`, and `Finish`). *Could break:* None.
- **Before → After:** Text els `15 → 14` · Decisions `8 → 8` · Chips `1 → 0` · IDs/Jargon/Cav `0/0/0 → 0/0/0` · Scroll `N → N`

### 42. [`TestMeListen.dc.html`](/Users/javiermilagrocaro/Documents/chinese-learning-app/design/TestMeListen.dc.html)
- **`reword`** Replace `HSK 3 · Listening 3` chip with `Listening` (or cut — the audio player makes it obvious). *Could break:* None.
- **Before → After:** Text els `16 → 15` · Decisions `7 → 7` · Chips `1 → 0` · IDs/Jargon/Cav `0/0/0 → 0/0/0` · Scroll `N → N`

### 43. [`TestMeQuiz.dc.html`](/Users/javiermilagrocaro/Documents/chinese-learning-app/design/TestMeQuiz.dc.html)
- **`cut`** `3 Chinese options · no pinyin` meta pill (self-evident from the 3 Chinese options directly below), `HSK 3 · Reading 2` exam chip, and the 5 `G3-*` IDs (`G3-067` on Q3) in feedback/data labels. *Could break:* None (exam conventions §12.3 remain enforced).
- **Before → After:** Text els `15 → 12` · Decisions `5 → 5` · Chips `2 → 0` · IDs/Jargon/Cav `0/0/0 (Q3: 1 G) → 0/0/0` · Scroll `N → N`

### 44. [`SignIn.dc.html`](/Users/javiermilagrocaro/Documents/chinese-learning-app/design/SignIn.dc.html)
- **`cut`** 4 decorative marketing pills (`Writing · Vocab · Listening · Mock`) — they aren't interactive and add visual noise above the sign-in buttons. *Could break:* None.
- **`reword`** Privacy sheet: replace `"Supabase Auth"` with `"our sign-in service"`. Keep the 7-day transcript deletion and `"no audio stored"` statements intact. *Could break:* None.
- **Before → After:** Text els `16 → 12` · Decisions `4 → 4` · Chips `4 → 0` · IDs/Jargon/Cav `0/0/0 → 0/0/0` · Scroll `N → N`

### 45. [`TalkToMeSpeakingQuestions.dc.html`](/Users/javiermilagrocaro/Documents/chinese-learning-app/design/TalkToMeSpeakingQuestions.dc.html)
- **`cut`** Repeated `"No audio stored"` footer. Keep question prompt, timers (Round-4 `m3` fix), and recording controls intact; screen moves under `TestMe`. *Could break:* None.
- **Before → After:** Text els `14 → 12` · Decisions `7 → 7` · Chips `1 → 1` · IDs/Jargon/Cav `0/0/1 → 0/0/0` · Scroll `N → N`

### 46. [`TestMeMockListenPic.dc.html`](/Users/javiermilagrocaro/Documents/chinese-learning-app/design/TestMeMockListenPic.dc.html)
- **`reword`** Shorten locked-audio caption to `"Plays twice · locked"`. Keep A/B/C SVG pictures and auto-play timing untouched. *Could break:* None.
- **Before → After:** Text els `15 → 14` · Decisions `5 → 5` · Chips `1 → 1` · IDs/Jargon/Cav `0/0/1 → 0/0/0` · Scroll `N → N`

### 47. [`TalkToMeOffline.dc.html`](/Users/javiermilagrocaro/Documents/chinese-learning-app/design/TalkToMeOffline.dc.html)
- **`cut`** Repeated `"No audio stored"` note and trim the 86-word explanation to 2 short lines (`"Voice chat needs an internet connection. Vocabulary, Writing, and downloaded Listening still work offline."`) + `Try again` and `Back`. *Could break:* None.
- **Before → After:** Text els `13 → 7` · Decisions `4 → 3` · Chips `0 → 0` · IDs/Jargon/Cav `0/0/1 → 0/0/0` · Scroll `N → N`

### 48. [`Onboarding.dc.html`](/Users/javiermilagrocaro/Documents/chinese-learning-app/design/Onboarding.dc.html)
- **`cut`** Live Home greeting preview card (`你好，Maya · nǐ hǎo`) — Maya doesn't need a preview card just to confirm her own first name. *Could break:* `docs/account.md` §2.2 (cosmetic preview only; name validation and `Main` greeting stay unchanged).
- **`cut`** Duplicate privacy line exposing `"Supabase Auth"` (already covered on `SignIn.dc.html` one tap earlier). *Could break:* None.
- **Before → After:** Text els `13 → 7` · Decisions `4 → 4` · Chips `0 → 0` · IDs/Jargon/Cav `0/1/0 → 0/0/0` · Scroll `N → N`

### 49. [`TestMeMockEssay.dc.html`](/Users/javiermilagrocaro/Documents/chinese-learning-app/design/TestMeMockEssay.dc.html)
- **`reword`** Trim 1-line footer reminder; keep prompt, `X / 80 字` counter, progress bar, `Clear`, and timer untouched. *Could break:* None.
- **Before → After:** Text els `12 → 11` · Decisions `4 → 4` · Chips `0 → 0` · IDs/Jargon/Cav `0/0/0 → 0/0/0` · Scroll `N → N`

### 50. [`Main.dc.html`](/Users/javiermilagrocaro/Documents/chinese-learning-app/design/Main.dc.html)
- **Keep as is — 0 changes.** Cleanest screen in the app (6 targets, 0 chips, 0 scroll, 31 words).

---

## 4. Top 10 Changes Ranked by Load Reduction vs. Risk

Ranked by **maximum reduction in learner reading & decision load** for the **lowest engineering/correctness risk**:

| Rank | Change | Screens Affected | Load Reduced | Risk | Why High-Leverage |
|---:|---|---|---|:---:|---|
| 1 | **Strip all 133 internal `G*-*` grammar IDs from learner UI** (keep IDs in data/JSON, show plain Chinese patterns like `把 sentence` or `不但……，而且……`) | 14 screens (biggest wins: `TalkToMe`, `TestMeFeedback`, `TalkToMeFeedback`, `TalkToMeSpeakingFeedback`, `TestMeWritingFeedback`, `ListeningReview`, `Vocabulary`) | −133 internal codes (−49 on default views alone) | **Very low** | Zero flow changes; instant relief across every section without losing any grammar teaching. |
| 2 | **Replace exam & engineering jargon with plain English** (`CTI`, `OFFICIAL-STYLE ESTIMATE`, `W1/W2/L1–L3/R2/Q66–Q70`, `iBT W1/W2 unverified`, `Teaching layer`, `Supabase Auth`, `Route remaining`, `Try Writing 2`) | 9 screens (`TestMeMockResults`, `TestMeMockIntro`, `TestMeWritingFeedback`, `TestMeResults`, `Profile`, `SignIn`, `Onboarding`, `WritingSummary`, `ListeningReview`) | −45+ jargon strings; removes leaked internal `UNVERIFIED` tags | **Very low** | Pure copy cleanup; preserves 100% of exam rules and honesty while sounding like an app, not a spec. |
| 3 | **Say each caveat once, where it first matters** (deduplicate `"No audio stored"` from 7 Talk To Me screens, `"no tone grading"` from 4 places, and `"Estimated / not CTI"` from 5 places on `TestMeMockResults` + 3 on `WritingSentence`) | 12 screens | −18 repeated caveat blocks | **Very low** | Preserves every honesty rule (`docs/simplicity.md`) while removing defensive repetition added across fix rounds. |
| 4 | **Collapse `TalkToMe.dc.html` into a 1-tap voice launcher** (Orb + `Start talking`, adaptive 小雅 at Maya's HSK 3 level, `Give me a topic` optional, level & English help in gear sheet) | `TalkToMe`, `TalkToMeLive` | `TalkToMe`: 59 → 7 text els, 16 → 3 decisions, 28 → 1 chips, removes scroll | **Medium** | Directly restores the owner's vision ("free space to talk to a native speaker"); requires updating `docs/talk-to-me.md`. |
| 5 | **Move HSK Speaking 3–6 (4 screens) from Talk To Me to Test Me** (and remove `TestMe`'s cross-section footer workaround) | `TalkToMe`, `TestMe`, `TalkToMeSpeaking*` | Removes entire second job/tab from `TalkToMe`; gives `TestMe` all timed exams | **Medium** | Cleanly fixes section boundaries (Rule 7); requires moving the HSK 1–2 `"no speaking test"` guard into `TestMe`. |
| 6 | **Flatten `WritingChoose.dc.html`'s 6 stacked chrome rows** (cut duplicate `Random \| Choose` tab bar, move Mode/Status/Recog filters into one `Filter` sheet + `Pick due`, drop legend & tile stroke counts) | `WritingChoose`, `Writing` | `WritingChoose`: 133 → 86 text els, chrome before grid 14 → 3, chips 12 → 2; `Writing`: 25 → 15 text els | **Low** | Cuts the single heaviest screen in the app without removing any radical, look-alike, or search capability. |
| 7 | **Deduplicate & collapse post-call feedback cards** (merge missed grammar into `Fixes to try`, drop `Can-do` rubric chrome, put slow shadowing & positive grammar behind accordions, keep 2 exits) | `TalkToMeFeedback`, `TalkToMeSpeakingFeedback` | `TalkToMeFeedback`: 65 → 24 text els, 10 → 2 chips; `SpeakingFeedback`: 73 → 26 text els, 12 → 3 chips | **Low** | Eliminates the 2nd and 3rd wordiest screens in the app while keeping every recast, audio clip, and saved-word sync intact. |
| 8 | **De-crowd `Vocabulary.dc.html` & `VocabularySummary.dc.html`** (cut redundant `Saved words` banner on `Today`, merge overdue/due pills, move Browse `V3/V4/V5` chips to `VocabularyLearn`, drop redundant `Coming back next` card on `VocabularySummary`) | `Vocabulary`, `VocabularySummary`, `VocabularyLearn` | `Vocabulary Today`: 41 → 22 text els (no scroll); `Browse`: 40+ → 8 chips; `Summary`: 48 → 22 text els | **Low** | Removes pure duplication across the learner's highest-frequency daily section. |
| 9 | **Trim `TestMe` ↔ `TestMeMockIntro` duplication & `TestMeMockResults` crowding** (cut repeated blueprint/rules on `TestMe`, drop 2nd level picker on `TestMeMockIntro`, drop mid-exam Paper/iBT switcher on `TestMeMockWriteChar`, collapse sub-part rows on `TestMeMockResults`) | `TestMe`, `TestMeMockIntro`, `TestMeMockResults`, `TestMeMockWriteChar` | `TestMe`: 30 → 16 text els; `MockIntro`: 22 → 14; `MockResults`: 47 → 24 | **Low** | Makes the mock exam flow feel crisp and authentic without cutting a single exam rule or question. |
| 10 | **Slim `Profile.dc.html` & `ProfileLevels.dc.html`** (move section score boxes + vocab line + lock box behind `"View breakdown"`, hide `ProfileLevels`'s bottom locked card until a locked level is tapped, cut `Chosen` / `Read-only` pills) | `Profile`, `ProfileLevels`, `ProfilePreview`, `Onboarding` | `Profile`: 35 → 18 text els, 4 → 0 chips; `ProfileLevels`: 36 → 22 text els; `ProfilePreview`: 9 → 1 chips | **Low** | Turns Account screens from a dense dashboard back into calm, clear settings screens matching `Main.dc.html`. |

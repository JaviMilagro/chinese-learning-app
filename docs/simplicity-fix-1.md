# Simplicity round 1: coordinator decisions

The coordinator's ruling on `docs/simplicity-report-1.md`, written for the section designers who apply it. The product owner approved going ahead on 6 Dec 2026. Where this file and the report disagree, this file wins. Where a cut would undo a correctness fix from a breaker report, keep the fix and say so in your reply.

## Already done by the coordinator (commit 8e8a61d)

- HSK Speaking moved from Talk To Me to Test Me. The four screens are now `design/TestMeSpeaking.dc.html`, `TestMeSpeakingPicture`, `TestMeSpeakingQuestions` and `TestMeSpeakingFeedback`. Their spec is `docs/test-me-speaking.md`, and `docs/talk-to-me.md` §4.4 and §6 now point there.
- `docs/hsk-alignment.md`: grammar ids stay in specs and screen data and are never shown to the learner. Talk To Me is a free conversation whose partner adapts to the learner's level.

## Rules for every screen

1. **Grammar ids never render.** Keep them in the data (`grammarId`, `grammarIds`, `targetGrammarIds`) and show the pattern instead: `把 sentence`, `不但……，而且……`, `A跟B一样`. This also covers ids inside meanings, as in "(also measure word, G3-013)".
2. **No internal codes on screen.** Cut `W1`, `W2`, `L1–L3`, `R2`, `Q66–Q70` as part names, `CTI`, `iBT`, `UNVERIFIED`, `Supabase`, `Teaching layer`, "Route" and spec terms. Name a part in plain words, such as "Listening", "Reading · part 2", "Sentences" or "Character gaps". Practice screens drop exam-part chips like `HSK 3 · Listening 2`. Inside a mock exam, a question number shown on the item itself (Q51) is exam content and stays.
3. **Each caveat appears once, where it matters.**
   - "No audio is stored" appears on the microphone-permission screen (`TalkToMeMicDenied`) and in the privacy sheets (SignIn, Profile), nowhere else.
   - "Speech recognition doesn't grade tones" appears once, beside "Practise saying these".
   - "Estimated" appears once on each screen that shows a score, next to the score ("Estimated score").
   - The HSK 5–6 benchmark and HSK 7–9 band wording are pass-rule content, not caveats, so they stay.
4. **Shared pass-rule block.** Do not edit the shared units at the top of a script: `EXAM_PASS`, `TONE_*`, `passPctOf`, `scoreTone`, `passMark`, `passRuleWords`, `hasPassed`, `gapText`, `resultTone`, `scoreOutOf`, `unlockRule`, `lockHint` and `headlineScore`. They are byte-identical copies across screens. If a screen stops calling one, leave it in place; the coordinator re-syncs the block afterwards. Keep `lockHint` wherever a level picker stays.
5. **Behind a tap** means a disclosure control: a button at least 44 px tall, with `aria-expanded`, collapsed by default. It holds the full content, because nothing behind a tap is lost.
6. **Never cut** correct Chinese (characters, tone-marked pinyin, meanings), the rules of an exam inside a mock, `aria-label`s and 44 px tap targets, or an honest caveat where the learner would otherwise be misled (`docs/simplicity.md`).
7. **Shared facts don't change.**
   - The learner is Maya, at HSK 3, with `highest_unlocked_level` 3.
   - Her last HSK 3 mock scored 168 / 300 (L 63 · R 57 · W 48).
   - Vocabulary shows 516 / 1,000.
   - The Saved list is 辣, 菜单, 碗, 提高.
8. **Specs follow the screens.** Edit your section's spec in place, so it describes the new screens and not the old ones.

## Per section

Each section applies the report's proposals for its screens (report §2 and §3) except where noted below.

**Talk To Me** (`TalkToMe`, `TalkToMeLive`, `TalkToMeFeedback`, `TalkToMeMicDenied`, `TalkToMeOffline`, `docs/talk-to-me.md`)
- `TalkToMe` becomes a launcher: the orb, one line ("Chat with 小雅 in Mandarin"), **Start talking**, and an optional **Give me a topic**.
  - Give me a topic opens a sheet with the level's syllabus topics, each showing its Chinese and English title and a one-line scene. There are no can-do paragraphs and no ids. Picking a topic starts the call.
  - A settings button (gear, `aria-label="Conversation settings"`) opens a sheet with the level (defaulting to the profile level, with locked levels using `lockHint`) and English help (defaulting to the level's value from §5.1).
  - The Scenarios | HSK Speaking tabs and the HSK Speaking tab go.
- `TalkToMeLive`: the can-do banner goes. The header shows the topic title, or "小雅 · HSK 3" in a free chat. The gentle tip becomes a one-line tap-to-expand item.
- `TalkToMeFeedback`:
  - Visible: a one-line takeaway, "Fixes to try" (with the missed grammar merged in, never reported twice), and "Save new words". The saved-word sync with Vocabulary stays: 辣, 菜单, 碗 preselected.
  - Behind a tap: "Practise saying these" (holding the single tone caveat) and "Grammar used", shown as patterns.
  - Exits: **Talk again** and **Done**.
- `TalkToMeMicDenied` and `TalkToMeOffline`: trim them as the report says. The mic screen keeps the one privacy note. "Back to setup" becomes "Back".
- In the spec, the §7.1 system prompt must allow an open conversation without a topic, and the partner steers gently towards the level's syllabus.

**Test Me: home and mock** (`TestMe`, `TestMeMock*`, `TestMeWritingFeedback`, `docs/test-me.md`)
- `TestMe` gets a third entry, **HSK Speaking**, linking to `TestMeSpeaking.dc.html`.
  - At HSK 1–2 it says that there is no speaking test at these levels. Locked levels use `lockHint`.
  - The footer note "HSK Speaking … is in Talk To Me" goes.
  - The mock tab keeps the level picker and the Full/Mini choice, and replaces the blueprint rows and rule chips with one line (questions · minutes · sections).
  - The last mock reads "168 / 300 · Estimated".
- `TestMeMockIntro` stays the single pre-flight screen.
  - The second level picker goes; the level is shown as text.
  - The Paper or Computer choice stays here, with the "unverified" text removed.
  - The exam rules stay, in plain words.
- `TestMeMockWriteChar`: the mid-exam Handwrite | Pinyin IME switch goes. The delivery comes from the Intro (a fixture constant in the prototype, noted in the spec).
- `TestMeMockResults`:
  - "Estimated" appears once, the section names are in plain words, and no ids.
  - The part breakdown goes behind a tap.
  - `headlineScore`, `LAST_MOCK`, and the Writing card guard (`hasWriting`) stay.
- The mock screens get only the wording trims the report lists; exam content and rules are untouched.
- `docs/test-me.md` links to `docs/test-me-speaking.md` for HSK Speaking.

**Test Me: HSK Speaking and Quick Quiz** (`TestMeSpeaking*`, `TestMeQuiz`, `TestMeListen`, `TestMeFeedback`, `TestMeResults`, `docs/test-me-speaking.md`)
- Speaking screens:
  - Back links go to `TestMe.dc.html` ("Back to Test Me"), and the feedback exits go to Test Me.
  - The repeated privacy and tone notes go, keeping the single tone caveat beside "Practise saying these" on the feedback screen.
  - "not an official CTI score" becomes "Estimated".
  - On the feedback screen, the missed grammar merges into the fixes, and the part breakdown and "Practise saying these" go behind a tap.
  - The round-4 timer behaviour (warning colours only while recording, deadlines) stays.
- Quick Quiz screens:
  - No ids; plain skill tags.
  - `TestMeFeedback` keeps one contrast card.
  - `TestMeResults`: "Route remaining 2 items" becomes "Save all missed items", and the skill bars go behind a tap.
  - Every missed item keeps its own save button.
- Rewrite `docs/test-me-speaking.md` for the new home (entry from Test Me, back links, feedback).

**Writing** (`Writing*`, `docs/writing.md`)
- `Writing` is a launcher with three cards (Quick handwriting, Sentences, Review mistakes) plus one "Choose characters" link.
  - The Random | Choose tabs and the separate Components card go.
  - The level chips and the pace caption go.
- `WritingChoose`:
  - It keeps the Back button and search, plus one **Filter** button that opens a sheet with the mode, status, recognition-only toggle and the colour legend, and one **Pick due** action.
  - Stroke counts leave the tiles.
  - Each tile's `aria-label` still says its status, since colour alone must not carry meaning.
  - The round-3 search fix (toned ü, empty query) stays.
- `WritingReview`: the "Scheduled" list goes behind a tap, and the repeated "Due now" pills go.
- `WritingSummary`: "Try Writing 2" becomes "Practise sentences". The pace line and the All/Tricky tabs go when there are 5 or fewer characters.
- `WritingSentence`: "Estimated" appears once, on the feedback card. No ids. The chip reads "Sentence". Its own summary (round-4 M2) stays.
- `WritingTrace` and `WritingRecall`: the level chips and the "3rd tone" text go.

**Vocabulary** (`Vocabulary*`, `docs/vocabulary.md`)
- `Vocabulary` Today:
  - The Saved words banner goes, since the Saved tab already has it.
  - The overdue and due pills merge into one line, and the exam chip and the "curriculum order" eyebrow go.
- Browse rows keep the word, pinyin, meaning, status and audio. Measure word, new-meaning and separable details move to the word card (`VocabularyLearn`).
- `VocabularyLearn`:
  - The header becomes at most one line of text plus one callout badge.
  - The character breakdown goes behind a tap.
  - The schedule banner goes, because the buttons already state the schedule.
- `VocabularyReview`:
  - Recall cards is the default. The exam-style gap-fill sits behind a mode button in the header.
  - There is one way to reveal the answer.
  - The front of the card keeps the hanzi, Listen and the pinyin hint.
  - The round-1 C3 retry schedule stays.
- `VocabularySummary`: one completion header and one word list with each word's next review. The rating tiles go behind a tap or are cut; the All/Soonest filter and the `mw:` pills go.

**Listening** (`Listening*`, `docs/listening.md`)
- `Listening`: the exam-part chips go, and the clip cards show type · length · questions.
- `ListeningPlayer`:
  - The chips go.
  - The four transcript buttons become one progressive control (show hanzi → add pinyin → add English → hide). A simpler two-control form is fine if it keeps all four layers.
  - The Exam conditions line becomes one short line.
- `ListeningQuiz`: the Exam toggle goes and the mode comes from the Player. The plays-left indicator stays when exam conditions are on, so the round-1 C2 reset per question stays. No ids.
- `ListeningReview`:
  - Only missed lines are badged, and there are no ids or codes.
  - English sits behind the existing toggle, and the "No transcript used" pill goes.
  - Every missed question keeps its explanation (round-3 M4).

**Account** (`SignIn`, `Onboarding*`, `Profile*`, `docs/account.md`)
- `SignIn`: the four decorative pills go. In the privacy sheet, "Supabase Auth" becomes "our sign-in provider"; the privacy statements stay.
- `Onboarding`: the preview card and the Supabase line go.
- `OnboardingLevel`: the placement card shrinks to a one-row banner, and the word count joins the subtitle.
- `Profile`:
  - The level card shows the HSK level, the last mock with its pass marker ("Estimated" once) and **Take HSK 3 mock**.
  - The section boxes, the vocabulary line and the next-level box move behind "View breakdown".
  - The Chosen and Read-only pills and the "not CTI" caption go.
- `ProfileLevels`:
  - The locked-level card is closed until a locked row is tapped, and Keep or cancel closes it again (round-4 M1 stays fixed: never reopen it on cancel).
  - The top banner goes; its 3-day placement wait moves into the locked card beside "Take placement test".
- `ProfilePreview`: the per-row Preview pills go, keeping the "Saved · open" exception on 辣. The top note and the unlock card become one line each.

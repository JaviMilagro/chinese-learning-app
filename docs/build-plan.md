# Build plan

How agents build the real app (`app/`, `server/`, `supabase/`) from the specs and prototypes. `docs/pipeline.md` describes the earlier design work, and `docs/coordinator.md` holds the rules for whoever runs this plan.

## Progress

| Phase | State | Evidence |
|---|---|---|
| 1. Contracts | Done, 24 Dec 2026 | Schema test: 55 checks pass on plain Postgres 16. `passrule.py --check`, `dc_check.py`, `vocab_build.py --check` and the vocabulary validator's tests pass |
| 2. Foundation | Done, 25 Dec 2026 | CI is green on `main` (`web`, `data`, `database`, `server`) and required for every merge. On the real Supabase project (Frankfurt, free plan) `supabase/check_project.py` ends with `ALL PASSED`, and the owner signed in with a real email link and loaded the HSK 1 words |
| 3. Pilot | Done, 26 Dec 2026 | A learner can learn, review, quiz, save, search and hear the words of HSK 1 to 3, with and without a connection, in the design of the prototypes. Every pull request passed CI and two independent reviews with no Blocker or Major open. The app opens offline, and Home has its design. The contracts hold what the pilot taught (`docs/contracts/app.md`, Building a section). Left out: the gap-fill of word review. Not tried: Safari, Firefox, a real phone, a screen reader |
| 4. First wave | Done, 27 Dec 2026 | Writing (trace, recall, mistakes, choosing characters, sentence practice), Listening (nine clips, practice and exam conditions, review), Quick Quiz and Retest with every kind of question at HSK 1 to 3, and Account (sign-in, first steps, profile, change of level, preview, deleting the account) work online and offline. Every pull request passed CI and two independent reviews with no Blocker or Major open. Every recording was checked by two speech models and the bad cuts were repaired; twelve words or sentences need a new recording. `docs/simplicity-report-3.md` judges the screens. Left out: the AI check of sentences (no budget yet), and the mock exam papers, which are written at the start of phase 5. Not tried: a real phone, Safari, Firefox, a screen reader, a native speaker, the deletion of an account on the real project |
| 5. Second wave | Done, 27 Dec 2026 | A learner can sit the mock exams of HSK 1 to 3 (two full papers and a mini one a level, all recorded and with their pictures), see the score, the missed items and the feedback on the writing, and unlock the next level. Talk To Me holds a spoken talk at the learner's level with pinyin, help, tips and conversation starters, and ends in feedback. HSK Speaking 3 is built and stays closed until the owner has tried it with their own voice (`SPEAKING_OPEN`). The owner's five simpler screens and the small points of `docs/simplicity-report-4.md` are in. Every pull request passed CI and two independent reviews with no Blocker or Major open. All AI services were stand-ins: no real call has been made. Not tried: a real phone, Safari, Firefox, a screen reader, a native speaker |
| 6. Hardening | Done, 28 Dec 2026 | The flows across sections, offline use, privacy and running costs were each looked at by an agent of its own, and every Blocker and Major found is settled. Real calls have been made: talks, their feedback, the marking of a mock and the transcription of spoken answers work with ElevenLabs and Anthropic, and what each costs is measured ("What it costs", below). The whole app now has daily limits besides each learner's own, a recording is measured by the server before it is paid for, a full or refused storage on the device is said and survived, a talk whose connection is cut ends in 20 seconds, and an account deleted elsewhere is wiped from the device. Every pull request passed CI and two independent reviews with no Blocker or Major open. HSK Speaking stays closed (`SPEAKING_OPEN`) until the owner has tried it. Not tried: a real phone, Safari, Firefox, a screen reader, a native speaker, a device whose storage is really full |
| 7. More to practise | In progress | **In the app on 1 Jan 2027:** long audio works on the owner's iPhone, who tried the games, the mock and Listening there on 31 Dec; the four games in Vocabulary (Build the sentence, Tones, Pairs, Bubbles; `vocabulary.md` §5.7); 1,137 sentences (348, 312 and 477 at HSK 1 to 3) that grow to long ones, all recorded, where every order judged good is accepted; 303 listening clips (103, 100 and 100) and a Listening screen that always has a next clip; answer options that are harder to pick by matching words alone (`listening.md` §5.3); words that become mastered by playing, "Words I know", and rounds drawn at random from the whole level (`srs.md`, `vocabulary.md` §5.1 and 5.5 to 5.7); a pop-up that offers a new version (`contracts/app.md`, A new version). Every pull request passed CI and two independent reviews. **Not done:** nobody has listened to the recordings; two speech programs compared each with its text. No native speaker has read the texts. The new screens were not run in WebKit or with a screen reader. The owner ran migration `0007_right_days.sql` on 1 Jan. The same day they saw on their iPhone that the rounds vary and that the pop-up shows in the middle. **Open:** the owner's try of a word that becomes mastered, which takes three days |

## Agents

| # | Agent | Owns | Starts after |
|---|---|---|---|
| 0 | Coordinator | Specs, `docs/contracts/`, merges | – |
| 1 | Platform | `supabase/`, the base of `server/`, access rules, level unlocking | Phase 1 |
| 2 | App core | `app/` setup, CI, `lib/`, `ui/`, `data/`, `routes.tsx`, Home | Phase 1 |
| 3 | Content | `data/content/`, `shared/schemas/`, export scripts, validators, new content | Phase 1 |
| 4 | Vocabulary (pilot) | `features/vocabulary` | 1, 2 and the word export of 3 |
| 5 | Writing | `features/writing`, stroke canvas, sentence checking | Pilot |
| 6 | Listening | `features/listening` | Pilot |
| 7 | Account | `features/account`, account deletion. Starts from what App core left there: signing in and out, onboarding, refused changes | Pilot |
| 8 | Quizzes | `features/testme` (paths under `/test`): hub, Quick Quiz, retest | Pilot |
| 9 | Mock exam | `features/mock`: exam session, its screens, scoring and AI marking | 5, 6 and 8 |
| 10 | Talk To Me | `features/talk`: live voice, feedback, transcript deletion | Pilot |
| 11 | HSK Speaking | `features/speaking` | 8 and 10 |
| R1 | Breaker | Uses the app as a learner would (`docs/pipeline.md`, step 3). Reports only | Each merge |
| R2 | Code quality | Checks every change against `docs/code-standards.md` §5. Reports only | Each merge |

The simplicity reviewer (`docs/simplicity.md`) runs once per phase.

## Phases

| Phase | Agents | Done when |
|---|---|---|
| 1. Contracts | 0 | The specs agree with each other and with `docs/contracts/`, and the schema passes its test |
| 2. Foundation | 1, 2, 3 | CI is green; a test user can sign in and load the HSK 1 words |
| 3. Pilot | 4; App core adds offline use of the app and the designed Home | Vocabulary works end to end, online and offline. The contracts are corrected with what it taught us |
| 4. First wave | 5, 6, 7, 8; Content writes the quiz and exam items | Each section passes its gate |
| 5. Second wave | 9, 10, then 11 | Each section passes its gate |
| 6. Hardening | 0, R1, R2, owners fix | Flows across sections, offline use, privacy and running costs are checked |

**Needed from the product owner**

| Before | What |
|---|---|
| The end of phase 2 | A Supabase project, with its keys in the `.env` files Platform prepares. Work that needs no project comes first |
| Whenever the owner wants it | An Anthropic API key with a budget, for Writing's sentence checking. The rest of Writing works without it |
| Phase 5, the first real call | Done, 27 Dec 2026: keys for the server, one of the owner's ElevenLabs plan and an Anthropic one with a budget |
| The next start of the server | Migration `0006_limits.sql`, run in the Supabase SQL editor. The server of phase 6 needs it |
| The next version on the owner's phone | Migration `0007_right_days.sql`, run in the Supabase SQL editor. The app before it goes on working |
| Release | At ElevenLabs: "Improve the models for everyone" off (Terms and privacy, Data use), no usage billing or top-up, and a credit limit on the key. At Anthropic: auto-reload off and a monthly limit |
| Release | In Supabase, Authentication, Audit Logs: stop writing them to the database. They keep the email of a deleted account |
| Release | The accounts, keys and steps of `publishing.md`, and the final yes |
| Release | Supabase, as `account.md` §2.1 says: sign-ups off, and each invited person added with a password |
| Release | The yes to the privacy words of the version for invited people (`account.md` §9) and to the icon |
| Opening to everybody | A Google sign-in client. Until then the app is tested with email links |
| Opening to everybody | An email sender of our own. Supabase's built-in one writes only to members of its organization, and its email cannot be changed. The mail filter case in `docs/account.md` needs one too |

## Rules

1. **As many builders at once as the work and the computer allow** (the owner lifted the limit of four on 26 Dec 2026). Each checkout is about 500 MB. Tests become unreliable when the computer is overloaded.
2. **One worktree per builder**, and it edits only the folders it owns. A change to `lib/`, `ui/`, `data/`, the schema or a contract goes through its owner.
3. **Prototypes are reference only.** Nothing is pasted from `design/`.
4. **A merge needs** green CI, a browser test of the flow, and both reviews. The agent that fixes a finding does not sign it off.
5. **No agent generates audio or uses a paid service** without the product owner's approval. **Images and new visual design come from Antigravity**, never from Claude (`docs/coordinator.md`, Images and visual design).
6. **A spec that is wrong or silent is fixed first.** The builder asks the coordinator, who edits the spec in place; it never decides quietly in code.

## Handoffs

One owner per flow that crosses sections. The owner writes its end-to-end test.

| Flow | Owner |
|---|---|
| A level change updates every section | App core |
| A saved word reaches Vocabulary | Vocabulary |
| A missed character reaches Writing | Writing |
| A passed full mock unlocks the next level | Mock exam, with Platform's database trigger |
| Deleting the account clears every table and the device | Account |

## Phase 2 briefs

- **Platform:** the schema is `supabase/migrations/` (first file `0001_init.sql`), tested in CI by `supabase/tests/schema_test.py`. Test it on a real Supabase project; so far it has only run on plain Postgres 16 with a stand-in for Supabase's users and roles. Then the `server/` base: token check, error shape, caps.
- **App core:** `app/` with the tooling in `docs/code-standards.md` §3, `lib/` with its tests, the components `docs/contracts/app.md` lists for the pilot, the outbox, and sign-in (Google and email link) with a bare screen that Account replaces.
- **Content:** schemas first, then the word export, because the pilot waits for it. Then characters (48 need a reading), clips, topics and exam formats.

The gap-fill of word review was left out of the pilot (26 December 2026): four readings kept finding example sentences that take a second word. It comes back only with sentences written for it, each checked to have one right answer.

## What it costs

Measured with the real services on 27 December 2026.

| One of each | ElevenLabs credits | Anthropic |
|---|---|---|
| A minute of talk | 440 | – |
| A talk of 5 minutes and its feedback | 2,233 | $0.04 to 0.06 |
| Marking the 5 sentences of a mock | – | $0.08 |
| An HSK Speaking practice, 4 short answers | 5 | $0.08 |

An ordinary learner (20 talks of 5 minutes, 8 speaking practices and 2 mocks a month) costs about 53,000 credits and $2.50 a month, so the owner's ElevenLabs plan of 121,000 credits carries about two. The app-wide limits of `contracts/api.md` hold the worst month at about 120,000 credits and $8.50, whoever signs up.

## Left after phase 6

- **HSK Speaking:** the owner's trial with their own voice, also on a real iPhone and in Firefox. It takes WebM with Opus only, which an iPhone records from iOS 18.4 on.
- **Talk To Me:** what `talk-to-me.md` lists under Later, and no play button beside the corrections (`POST /tts` is not built). The pinyin of a live talk is made by rules: about 95 of 100 sentences are right throughout. At HSK 1 the tutor's lines had 6 to 15 characters in the real test, and 4 to 12 are asked since. A learner who walks away pays until the app ends the talk, after 2 minutes without a word of theirs.
- **Limits:** two talks at once, with room for one feedback that day, end with one of them without feedback.
- **Tests:** a few have failed once on a loaded computer and passed again. One browser tab crashed once in a full HSK 2 sitting and never again.
- **Before release:** limits on uploads, the host's headers, an app icon and entry by invitation are built (`publishing.md`, `account.md` §2). Nothing is published. Before it is: DeepSeek's marking is compared with Claude's on the same answers (`server/judge/`), and the owner says yes.

## Decisions

**Product owner, 24 Dec 2026**

1. v1 covers HSK 1–3. HSK 4 and above show "Coming later".
2. The placement test comes after v1.
3. Word lists ship with the app; progress and unlocks are enforced on the server.
4. Only a full mock unlocks the next level.
5. Each level gets **two full mocks and one mini mock**. Two, so that a retake is not the same paper.
6. Pictures are **flat illustrations made with Antigravity (Nano Banana)**, and most of the mock papers' with ElevenLabs (the owner's yes of 27 Dec 2026), in the palette of the prototypes: one style, no text inside, and only one possible answer per picture. The prototypes' SVG pictures are placeholders.
7. **Claude Opus 5.6** (`claude-opus-5-6`, medium effort) marks writing and writes conversation feedback.
8. **ElevenLabs Scribe v3** transcribes HSK Speaking answers, after a trial with real learner recordings.
9. The daily caps in `docs/contracts/api.md` apply. The spending limit is in `docs/coordinator.md`: €0, but for the recordings and the real tests the owner allowed on 27 Dec 2026, and the recordings allowed on 29 Dec 2026.
10. Version 1 teaches writing only the **250 handwriting characters** of HSK 1 to 3. The switch "Include recognition-only characters" of the prototype is left out for now (26 December 2026).

**Product owner, 29 Dec 2026**

11. The app must never run out of things to do at a level.
12. Sentences get long at HSK 2 and 3.
13. The two games as designed (`vocabulary.md` §5.7): fewer sentences in a round of long ones, tone progress kept on the device only, and new sentences recorded once their text is checked.
14. Up to 60,000 more credits of the owner's existing ElevenLabs plan, for the recordings of the new listening clips and of the new game sentences. Nothing is bought. About 26,200 used by 1 Jan 2027.
15. Gemini 4 Neon helps with all design work and checks it, besides Claude.

**Product owner, 30 Dec 2026**

16. The second reader of the Chinese texts is Gemini 4 Neon, not Codex.
17. The new Listening screen and the games Bubbles and Pairs are built as proposed (`listening.md`, `vocabulary.md` §5.7).

**Product owner, 31 Dec 2026**

18. The second reader of the Chinese texts may be another Claude model that has not seen them, or a better one. Gemini's weekly allowance is used sparingly.
19. Where two readers differ on the order of a sentence, both orders are probably right: a sentence is left out only for a reason of its own.
20. A word answered right on three different days in Bubbles, Pairs or the Word quiz is mastered, the third day in Pairs or the quiz. Tones and Build the sentence do not count (`srs.md`).
21. The next level opens only by passing the full mock, never by choice.
22. Words are offered 10 at a time, and the Word quiz has 10 questions at every level. Today's bar counts the words of the learner's own level only.
23. A new version is offered in a pop-up in the middle of the screen.
24. Once the main part is finished and the owner likes it, their Chinese teacher tries the app, free of charge. Where it is published is still to be decided, with the owner's yes.

**Product owner, 1 Jan 2027**

25. Every round of every game and of the Word quiz is drawn at random from the whole level. Mastered words almost never come, and missed words come more often. A word close to mastered gets no extra chance: that would make mastering it too easy (`srs.md`, Which words a round takes).

**Product owner, 2 Jan 2027**

26. A first version is published for a few invited people, free of charge: the app on Cloudflare Pages, the server on Render's free plan (it sleeps, and the app says that it wakes), the same Supabase project. Both follow the branch `release`. It goes out only with the owner's final yes.
27. People enter it with an email and a password that the owner creates. There are no sign-ups.
28. Its AI features are open, with a limit on what they can spend.
29. It uses DeepSeek for everything Claude does, as Claude may not be used in some countries. Without that setting the app goes on with Claude. Its voice agent was made and tried on 2 Jan 2027, with 2,990 ElevenLabs credits of the real tests allowed on 27 Dec 2026 (about 13,000 of the 20,000 used).
30. No button to report a mistake.
31. The home-screen icon is the white card with 中, chosen by the owner.

**Coordinator, open to change.** Each is stated in the spec it belongs to.

| Decision | Where |
|---|---|
| Any level up to the highest unlocked can be practised, and one level applies to the whole app | `architecture.md` |
| A full mock passed at HSK 3 is remembered, and opens HSK 4 when its content ships | `account.md` §4 |
| Retest is a plain list: a right answer removes the item | `test-me.md` §5.4 |
| Words from lower levels stay in the daily review | `vocabulary.md` §10 |
| Progress counts word cards (300 / 497 / 993), not the rounded syllabus numbers | `vocabulary.md` §5.1 |
| A handwritten mock character is right with at most 2 wrong strokes and no hints, which is stricter than the real exam | `test-me.md` §3.2 |
| A mock that ends offline is kept on the phone and scored later | `test-me.md` §10 |
| Slow audio is the normal clip at 0.75× | `listening.md` §7.5 |
| 6 seconds between the two plays in exam conditions | `listening.md` §9 |
| A mock is stored and scored at once; the AI marking is a second call, so that a slow or failed marking never holds back other changes | `contracts/api.md`, Mock results |
| The spoken part instructions of a mock are four recordings for all papers, and there are no worked examples | `test-me.md` §6, §9 |
| A mock says nothing about right or wrong before its end, also in the writing box | `test-me.md` §6 |
| A talk whose connection is lost ends in its feedback; there is no automatic retry in v1 | `talk-to-me.md` §8 |
| After a passed HSK 3 mock, HSK 4 is the level previewed and named next, though it is coming later | `account.md` §4 |
| The owner's six smaller changes and two privacy sentences (27 Dec 2026): no strikethrough on "You said", starters only before the first words, a three-step bar in HSK Speaking, "Practice feedback", one number of words for a level, "Estimated scores" once on writing feedback; where the name goes, and HSK Speaking under AI services | `talk-to-me.md` §4.3, §5; `test-me-speaking.md`; `test-me.md` §8; `account.md` §9, decision 8 |
| The owner's five simpler screens (27 Dec 2026): repeated labels, Change level, the mock bar on Profile, the skills of Test Me, Finish in Recall | `simplicity-report-3.md` |
| The small points of the fourth simplicity report were built at the end of phase 5. Those that change a drawing wait for the owner | `simplicity-report-4.md` |
| Content data stores no derivable display text, names every picture `image` and every recording path without "id"; HSK 7–9 has no mini mock | `content.md`, `test-me.md` §2.2 |
| App core takes part in the pilot: the app opens offline, and Home gets its design. The refused changes stay on Home | Phases, above |
| The gap-fill of word review waits for sentences written for it (the owner's choice, 26 Dec 2026); review is flashcards until then | `vocabulary.md` §5.3 |
| A queue is the due words, shortest interval first, then saved words never studied; 20 a session | `vocabulary.md` §9 |
| HSK Speaking takes Opus in WebM only, and the server sends on a file of its own that holds just the sound it has counted: no reading of an uploaded file was safe from hidden sound | `contracts/api.md`, HSK Speaking |
| A talk says "Reconnecting" after 4 seconds of silence on the line and "The connection is lost" after 10, and ends after 20 | `talk-to-me.md` §8 |
| The whole app has daily limits besides each learner's own, set in the server's settings | `contracts/api.md` |
| The tutor's language model in a talk is Anthropic's (`claude-haiku-5-5`), with no fallback to another company | `server/talk_agent/README.md` |
| The owner's four answers (28 Dec 2026): 4 to 12 characters for the tutor at HSK 1; a talk ends after 2 minutes without a word of the learner's; a learner's day is 300 seconds of talk, 3 talk starts and 3 feedbacks; the new words on what is kept and how long Anthropic keeps requests | `talk-to-me.md` §5.1, §8; `contracts/api.md`, Caps; `account.md` §9, decision 8 |

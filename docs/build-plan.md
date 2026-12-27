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
| Phase 5, the first real call | Keys for the server: one of the owner's ElevenLabs plan, and an Anthropic one with a budget. Until then Talk To Me and the marking run against stand-ins |
| Release | In Supabase, Authentication, Audit Logs: stop writing them to the database. They keep the email of a deleted account |
| Release | A Google sign-in client. Until then the app is tested with email links |
| Release | An email sender of our own. Supabase's built-in one writes only to members of its organization, and its email cannot be changed. The mail filter case in `docs/account.md` needs one too |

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

## Phase 6 list

What phase 5 left to look at. The flows, offline use, privacy and running costs of the Phases table come on top.

- **First real calls, once the server has its keys:** how ElevenLabs ends a talk at the time limit; whether a finish right after hanging up is taken; how long a token lives and whether it opens one talk only; whether the cues for help and starters stay out of what the learner said; whether the tutor ever writes a stand-in for the name (`server/talk_agent/README.md`). What a talk and a marking really cost.
- **HSK Speaking:** the owner's trial with their own voice, also on a real iPhone, where a long answer may pass the size limit and be stopped early.
- **Talk To Me, later:** what `talk-to-me.md` lists under Later, and no play button beside the corrections (`POST /tts` is not built). The pinyin of a live talk is made by rules: about 95 of 100 sentences are right throughout.
- **Offline:** a mock that never gets an answer from the server holds back the later ones in the outbox.
- **Tests:** four that failed once on a loaded computer (the clips in the build, a cap whose time is past, a marking that fails, the mock in the browser with two workers). One browser tab crashed once in a full HSK 2 sitting and never again.
- **Before release:** limits on the size and number of uploads at the host, its headers for `sw.js`, an app icon, and use of ElevenLabs stopped at the plan's limit.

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
9. The daily caps in `docs/contracts/api.md` apply. The spending limit is in `docs/coordinator.md`: €0, but for the recordings the owner allowed on 27 Dec 2026.
10. Version 1 teaches writing only the **250 handwriting characters** of HSK 1 to 3. The switch "Include recognition-only characters" of the prototype is left out for now (26 December 2026).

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

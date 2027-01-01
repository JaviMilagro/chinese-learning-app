# Architecture

The plan the designs and the code follow. The exact database contract is `supabase/migrations/`, the content, backend and app contracts are in `docs/contracts/`; who builds what, and what is built so far, is in `docs/build-plan.md`.

## Stack

| Part | Choice | Why |
|---|---|---|
| App | React web app, installable on the phone (PWA) | Hanzi Writer and the ElevenLabs web SDK run in the browser as they are; one codebase for phone and desktop |
| Sign-in | Supabase Auth: Google and an email link, or, in the published app, an email and password given by invitation (`docs/account.md` §2.1) | Built in; the published app needs no email sender and no Google |
| Database | Supabase Postgres with row-level security | The database itself decides what each user may read and change, so progress and level unlocks can't be faked from the client |
| Backend | Python (FastAPI) | Holds the ElevenLabs and AI keys (never in the app); AI feedback on writing and conversations, mock exam scoring, account deletion |
| Voice | ElevenLabs (text-to-speech clips, Conversational AI agent for Talk To Me) | See each section's "Audio needs" |

## Data

**Content is static files; the database holds only what a learner did.** Words, characters, clips, topics, quiz and exam items and audio ship with the app (`docs/contracts/content.md`), so practice works offline.

The database (`supabase/migrations/`) has one row set per learner:

- `profiles`: display name, current level, highest unlocked level. From Google we store the name only; the email stays in Supabase Auth for login.
- `review_items`: one row per word, character or clip, with the state from `docs/srs.md` and where it came from (`level`, `saved_from_talk`, `saved_from_test`).
- `test_results` and `writing_submissions`: quiz and mock scores, and the mock answers the AI marks. A quiz result keeps the ids of the questions it asked.
- `retest_items`: Test Me's own list of missed questions. It is not scheduled.
- `talk_sessions`: conversation transcript and feedback, deleted after 7 days.
- `ai_usage`: what each learner used today of the paid services.

## Level rules

1. **What you can practise:** every level up to `highest_unlocked_level` that has content. v1 has content for **HSK 1–3**; HSK 4 and above show "Coming later". The word lists are not secret and are not locked in the database. What it protects is progress: it refuses a new review item above the unlocked level.
2. **Exception: saved words.** A word saved from Talk To Me or Test Me (e.g. 辣, HSK 4, met during an HSK 3 conversation) is practisable even above the learner's level, through their own `review_items` row.
3. **Preview, not practice:** the next level's word list can be browsed read-only, so learners see what's coming.
4. **Choosing a level:** at onboarding the learner picks HSK 1, 2 or 3. A placement test comes after v1 (`docs/account.md` §5).
5. **Levelling up:** passing a **full** mock exam (pass mark per `docs/hsk-exam-format.md`) unlocks the level after it. A mini mock never does. The database does this itself when the backend stores the result. Learners can move down at any time and back up freely to `highest_unlocked_level`.

## Privacy (EU)

- Store the minimum: display name, level, learning data.
- Google and email sign-in with the same verified address are one account.
- A short privacy note at sign-in; "Delete my account" in the profile removes the profile and all learning data.
- No microphone audio is stored by the app; Talk To Me transcripts and their feedback are deleted after 7 days.

## Screens this needs

Sign-in, onboarding (name, level), and profile (level, progress, sign out, delete account). Home's Profile button opens the profile.

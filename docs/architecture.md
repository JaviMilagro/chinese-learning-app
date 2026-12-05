# Architecture (planned)

Nothing here is built yet. This is the plan the designs and the first code should follow.

## Stack

| Part | Choice | Why |
|---|---|---|
| App | React web app, installable on the phone (PWA) | Hanzi Writer and the ElevenLabs web SDK run in the browser as they are; one codebase for phone and desktop |
| Sign-in | Supabase Auth with Google (email magic link as a fallback) | Built-in Google login; no passwords to store |
| Database | Supabase Postgres with row-level security | The database itself decides what each user may read, so level limits can't be bypassed from the client |
| Backend | Python (FastAPI) | Holds the ElevenLabs and AI keys (never in the app); exercise generation, Talk To Me feedback, later the planner/tutor/generator agents |
| Voice | ElevenLabs (text-to-speech clips, Conversational AI agent for Talk To Me) | See each section's "Audio needs" |

## Data

- `profiles` — `id` (= auth user), `display_name`, `hsk_level` (1–6, 7 = HSK 7–9), `highest_unlocked_level`, `level_source` (`chosen` or `placement`), `last_placement_at`, `onboarded`, `created_at`. From Google we store the name only; the email stays in Supabase Auth for login.
- `words` — loaded from `data/hsk/2025/*.json`: word, pinyin, meanings, measure words, `level`.
- `review_items` — one row per user per word or character: the state from `docs/srs.md` (`reps`, `interval_days`, `ease`, `lapses`, `due_at`), `kind` (`word` / `character`), `source` (`level`, `saved_from_talk`, `saved_from_test`).
- `test_results` — user, level, mode (quiz / mock), score per section, total, passed, date.
- `retest_items` — Test Me's own list of missed sentence and listening questions.

## Level rules

1. **What you can practise:** your level and every level below it. Enforced by a row-level security policy, not only hidden in the UI:

   ```sql
   create policy "words up to my level" on words for select
   using (level <= (select hsk_level from profiles where id = auth.uid()));
   ```

2. **Exception: saved words.** A word saved from Talk To Me or Test Me (e.g. 辣, HSK 4, met during an HSK 3 conversation) is practisable even above the learner's level, through their own `review_items` row.
3. **Preview, not practice:** the next level's word list can be browsed read-only, so learners see what's coming.
4. **Choosing a level:** at onboarding the learner either picks any level or takes a short placement test in Test Me; from HSK 4 upward the app suggests (does not require) the test. If the test disagrees with a picked level, the app suggests the tested one. The placement test can be retaken at most once every 3 days.
5. **Levelling up:** passing a mock exam at the current level (pass mark per `docs/hsk-exam-format.md`) unlocks the next level. Learners can move down at any time and back up freely to `highest_unlocked_level`.

## Privacy (EU)

- Store the minimum: display name, level, learning data.
- Google and email sign-in with the same verified address are one account.
- A short privacy note at sign-in; "Delete my account" in the profile removes the profile and all learning data.
- No microphone audio is stored by the app; Talk To Me transcripts are kept only to build the feedback screen, then deleted after 7 days.

## Screens this needs

Sign-in, onboarding (name, level or placement test), and profile (level, progress, sign out, delete account). Home's Profile button opens the profile.

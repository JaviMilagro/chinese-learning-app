# Account (`Sign-in`, `Onboarding`, `Profile`) — Section Spec

## 1. Purpose

The **Account** flow owns everything around identity, starting level, level progression, and EU-compliant privacy controls:

1. **Sign-in (`SignIn.dc.html`)** — Entry by **Google**, an **email magic link** or an **email and password**, as the build says (§2.1), using Supabase Auth (Google and email link on the same verified email are one account), paired with a plain-language EU privacy note. The published app takes an email and password, by invitation.
2. **Onboarding (`Onboarding.dc.html`, `OnboardingLevel.dc.html`)** — First-time setup: confirm or edit the display name from Google, then pick an **HSK 3.0 (2025 syllabus)** starting level with concrete word samples before landing on Home (`Main.dc.html`). In v1 HSK 1–3 can be picked and HSK 4 and above show **Coming later**. The prototype's **placement test** banner and suggestion are not built in v1 (§5).
3. **Profile (`Profile.dc.html`, `ProfileLevels.dc.html`, `ProfilePreview.dc.html`)** — Opened from Home's Profile button. Shows the learner's name, current HSK level, last estimated mock score against the pass line and **Take HSK N mock** CTA (with per-section scores, vocabulary familiarity and next-level unlock rule tucked behind **View breakdown**), a read-only **Preview HSK N+1** word browser, level-switching rules (switching freely to any level up to `highest_unlocked_level`; going above requires passing a full mock), privacy summary (7-day transcript deletion), sign out, and permanent account deletion.

Unlike the five learning sections, Account screens do **not** use a coloured section gradient. They share the **Home palette** (`#F6F5FB` page background, `#FFFFFF` cards with `22–28px` radii, `#2A2640` primary text, `#6B6680` secondary text, `#5B4FD9` / `#6A5AE0` purple accents, `#B5333A` destructive actions).

---

## 2. Screens & Navigation Flow

All six screens are `390 × 844` Design Canvas files using the Home visual language.

| Screen | File | Role | Outbound Links |
| :--- | :--- | :--- | :--- |
| **1. Sign-in** | `design/SignIn.dc.html` | First screen for unauthenticated visitors. Clean title header (no decorative feature pills), primary **"Continue with Google"** CTA, inline **email magic-link** fallback (zero password fields, native `type="email"` validation, noting Google and email links with the same verified email share one account) with an interactive *"Check your inbox"* confirmation state, and a one-line EU privacy note opening an in-screen dismissible **Privacy details** sheet (closes via backdrop scrim tap, `×`, or **Got it**). The note and the sheet say the approved text of §9, decision 8. | Continue with Google → `Onboarding.dc.html` (first sign-in) or `Main.dc.html` (returning user)<br>Open sign-in link (demo) → `Onboarding.dc.html` |
| **2. Onboarding · Name** | `design/Onboarding.dc.html` | Step 1 of 2 after first sign-in. Single-purpose screen confirming the display name supplied by Google (editable, clearable, 1–40 chars validated). Privacy details are already covered on Sign-in, so no preview card or second privacy banner is shown here; in the app one approved sentence under the name says where the name goes (decision 8). Back on this step signs out, which leads to sign-in. | Back → `SignIn.dc.html`<br>Continue → `OnboardingLevel.dc.html` |
| **3. Onboarding · Level** | `design/OnboardingLevel.dc.html` | Step 2 of 2. Offers a compact one-row **"Not sure? Take a 5-min placement test"** banner (not in v1, §5) above the 7-level **HSK 3.0 (2025)** selector (`level: 1..7`, `HSK 1–6` and `HSK 7–9`). Selecting any level updates a detail card whose subtitle combines the band and cumulative word count (e.g. *"Lower intermediate · 1,000 words"*), *"You can…"* summary, and 3 verified sample words (`data/hsk/2025/`, using `word`/`pinyin`/`meanings`). Choosing HSK 4–7–9 shows an optional inline suggestion to take the 5-min placement test without blocking direct start. | Back → `Onboarding.dc.html`<br>Take placement test → `TestMe.dc.html`<br>Start learning at HSK N → `Main.dc.html` |
| **4. Profile** | `design/Profile.dc.html` | Opened from Home's Profile button. Displays grapheme-safe avatar initial and inline-editable display name (1–40 chars validated with inline error and disabled save styling when blank), current HSK level, **last mock score graded against the pass rule of the level the mock was taken at** (`LAST_MOCK.level`; *"Last HSK 3 mock · Estimated"* — *"Estimated"* appears once, with no *"not CTI"* jargon — *"168 / 300"*, pass-line marker on the bar, *"Pass ≥ 180"* and *"12 pts to pass"* coloured by `resultTone`; HSK 5–6 say *"Benchmark ≥ 180"* / *"pts to benchmark"* / *"Benchmark met"*, HSK 7–9 *"5 sections · Band only"* / *"Band estimate"*), a **View breakdown** disclosure button (`aria-expanded`, collapsed by default) holding the Listening/Reading/Writing scores out of 100 coloured by `scoreTone`, vocabulary started (`516 / 1,000`), and the next-level unlock box (following `highest_unlocked_level`), and the **Take HSK 3 mock** CTA (also following `highest_unlocked_level`). Below: links to **Preview HSK 4** and **Change level**, plus dismissible **Privacy & stored data** sheet (the approved text of §9, decision 8) and **Sign out** sheet (both close on backdrop scrim tap or button), and **Delete account** two-step confirmation dialog (`Type DELETE`, closable only via its explicit buttons — no backdrop scrim dismiss so a stray tap cannot close a destructive confirmation). | Back → `Main.dc.html`<br>Take HSK 3 mock → `TestMe.dc.html`<br>Preview HSK 4 → `ProfilePreview.dc.html`<br>Change level → `ProfileLevels.dc.html`<br>Sign out (confirmed) → `SignIn.dc.html`<br>Delete forever (confirmed) → `SignIn.dc.html` |
| **5. Change Level & Locked State** | `design/ProfileLevels.dc.html` | Full 7-level HSK picker using the shared `LEVELS` config (no top info banner). In `app/` the header names no level, and the levels above the first one without lessons (HSK 5 and above in v1) are one line, `HSK 5 and above · Coming later`, which opens nothing. Lets the learner switch freely to **any level up to `highest_unlocked_level`** (*"Open"*, subtitle *"Unlocked · tap to switch"*, inline confirmation and auto-dismissing toast), marks the active level (*"Current"*), and locks only levels **above `highest_unlocked_level`** (*"Locked"* with the shared `lockHint`; in `app/` a level without lessons has no pill). No bottom sheet is open until a row is tapped; **Keep**, **Close (`×`)** and a tap outside close it. Tapping a locked row opens its sheet, offering the mock, read-only `N+1` preview, or, after v1, the placement test (stating the **3-day wait** for placement retakes right beside *"Take placement test"*). | Back → `Profile.dc.html`<br>Take HSK N mock → `TestMe.dc.html`<br>Take placement test → `TestMe.dc.html`<br>Preview HSK N+1 → `ProfilePreview.dc.html` |
| **6. Preview HSK N+1** | `design/ProfilePreview.dc.html` | Read-only sneak peek of the next level's word list (`HSK 4`, its own words) with a one-line top note counting the words listed, the level's own (*"Read-only · 996 new words · saved words stay open"*), search/filter (hanzi, tone-marked or toneless pinyin including `ü`/`u`/`v`, and English) across verified 2025 HSK 4 words (`word`/`pinyin`/`meanings`), and no per-row `Preview` lock pills. Each word shows all its meanings, cleaned of what the dictionary writes for itself: square brackets, notes of pronunciation and measure words (`CL:`) are left out, `sth` and `sb` are written out, and of a traditional and simplified pair only the simplified is shown; search reads both the shown and the raw text. *"N of M shown"* is there only while something is typed. Saved words from higher levels (e.g. `辣 là`, saved from Talk To Me) keep their `Saved · open` badge linking to Vocabulary. A line under the list gives the unlock rule (the shared `lockHint`: *"Score 180 / 300 on the HSK 2 mock to unlock HSK 3"*, or *"Coming later"*), with **Unlock via HSK 3 mock** (or **Take HSK 7–9 mock** at the top level). | Back → `Profile.dc.html`<br>Saved word pill (`辣`) → `Vocabulary.dc.html`<br>Unlock via HSK 3 mock → `TestMe.dc.html` |

### Navigation Graph

```text
SignIn.dc.html (unauthenticated entry)
   ├── (returning user, profiles.onboarded = true) ──► Main.dc.html
   └── (first sign-in, profiles.onboarded = false) ──► Onboarding.dc.html (Step 1: Name)
                                                          └──► OnboardingLevel.dc.html (Step 2: Level)
                                                                  └──► Main.dc.html (Home greets learner by name)

Main.dc.html (Profile button — wired by coordinator)
   └──► Profile.dc.html
           ├──► TestMe.dc.html (Take HSK N mock)
           ├──► ProfilePreview.dc.html (Read-only Preview HSK N+1)
           │       ├──► Vocabulary.dc.html (Saved exception word, e.g. 辣 là)
           │       └──► TestMe.dc.html (Take HSK N mock to unlock)
           ├──► ProfileLevels.dc.html (Change level + Locked content state)
           │       ├──► ProfilePreview.dc.html (Preview HSK N+1)
           │       └──► TestMe.dc.html (Mock exam)
           └──► SignIn.dc.html (After Sign out or Delete account)
```

> **Coordinator wiring note for `Main.dc.html`:** When wiring Home to Account, (1) connect the top-right Profile button on `Main.dc.html` to `Profile.dc.html`, and (2) personalise Home's top-left greeting from `你好 · nǐ hǎo` to `你好，{display_name} · nǐ hǎo` (falling back to `你好 · nǐ hǎo` if `display_name` is somehow blank).

### 2.1 Ways of signing in, and invitation

The build setting `VITE_SIGN_IN` names what sign-in shows: `google`, `email` (a link) and `password`, with commas between. Empty or not set: Google and the email link. A build with any other word in it, or with a `VITE_AI_PROVIDER` other than `anthropic` or `deepseek`, fails and says so. What is not shown is not mentioned.

The published app is built with `password`. Supabase's built-in sender writes only to members of the project's organization, so no link would arrive, and Google cannot be reached from every country. The screen has the email address, the password with **Show**, **Sign in**, and *"Forgot it? Ask the person who invited you."* The two boxes are named `username` and `current-password`, so that a phone offers to save them.

**Only people the owner adds get an account.** These are the owner's steps in the Supabase dashboard. They follow Supabase's documentation and the source of Supabase Auth as they were on 2 Jan 2027; they were not run on the hosted project, so try them with one made-up person before sending the link.

1. **Authentication > Sign In / Providers**: **Allow new users to sign up** off; **Email** on (a password is part of it: off, nobody can sign in); **Anonymous sign-ins** off; a minimum password length of 8 or more. Sign-ups off stop new accounts only: the password of an added person is taken as ever. Look through **Authentication > Users** for accounts made while sign-ups were on.
2. **Authentication > Users > Add user > Create new user**: the email address, a long password of its own, **Auto Confirm User** ticked. No email is sent. Send the link, the address and the password to the person in private.
3. **Levels 1 to 3 for a reviewer:** on *"Where are you starting?"* they choose **HSK 3**, which opens all three. If they chose lower, run this in the **SQL Editor**, and they find the levels under **Change level** the next time they open the app:

   ```sql
   update public.profiles set highest_unlocked_level = 3
    where onboarded and highest_unlocked_level < 3
      and id = (select id from auth.users where email = lower('<their email>'));
   ```

4. **A password for an account that has none** (the owner's own, made by email link), or a forgotten one. The dashboard can only send a recovery email, so set it in the **SQL Editor**. The account stays the same one, with its progress. Do not delete it and add it again: deleting erases the progress. Do not save the query, and delete it from the editor's history.

   ```sql
   update auth.users
      set encrypted_password = extensions.crypt('<new password>', extensions.gen_salt('bf', 10)), updated_at = now()
    where email = lower('<their email>');
   ```

Where Google or the email link is shown and sign-ups are off, someone not added comes back to *"This app is by invitation for now. Ask the person who sent you the link."*

A password cannot be changed in the app.

### 2.2 The home screen

`app/public/` holds what a phone is given: `manifest.webmanifest` (name **Learn Chinese**, **Chinese** under the icon, standalone) and the icons, which `npm run icons` draws from the white tilted card of the Vocabulary screens with 中. The top bar takes the page's colour. The build copies the folder as it is, and the service worker stores it with the app, but for the two 512 pixel icons: the phone takes its own copy when the app is installed.

An app opened from an iPhone's home screen keeps its own storage, apart from Safari's: the learner signs in there once more. With a password this needs no other app or page.

---

## 3. Data Requirements (Mapped to `docs/architecture.md`)

All reads and writes go through Supabase Auth and Supabase Postgres with Row-Level Security (RLS), plus FastAPI for privileged account deletion.

### 3.1 `SignIn.dc.html`
- **Writes / Auth calls:**
  - `supabase.auth.signInWithOAuth({ provider: 'google', options: { redirectTo } })`
  - `supabase.auth.signInWithOtp({ email, options: { emailRedirectTo } })`
  - `supabase.auth.signInWithPassword({ email, password })`, given up after 15 seconds
- **Reads on callback:**
  - `auth.users` session (`id`, `user_metadata.full_name` / `given_name`, and the access token's `amr`)
  - `profiles` row (`onboarded`, `display_name`, `hsk_level`) to route to `Main.dc.html` (`onboarded = true`) or `Onboarding.dc.html` (`onboarded = false` or row missing).
- **Email & identity linking:** The user's email stays inside Supabase Auth (`auth.users`) and is **never** copied into `profiles`. Signing in via Google and via email magic link with the same verified email resolves to **one account** (Supabase automatic identity linking on verified email). Email validation relies on native `<input type="email">` and Supabase Auth errors (no ad-hoc string parser).

### 3.2 `Onboarding.dc.html`
- **Reads:**
  - `auth.users.user_metadata` (`given_name` preferred, falling back to first token of `full_name`, then empty string if none or magic-link login).
  - Existing `profiles.display_name` if the user quit mid-onboarding and resumed.
- **Writes:**
  - Upserts `profiles`: `{ id: auth.uid(), display_name: trimmedName, onboarded: false }`.

### 3.3 `OnboardingLevel.dc.html`
- **Reads:**
  - Shared `levels` config (`app/src/lib/levels.ts`, reading counts from `data/hsk/2025/levels.json`) and 3 curated representative sample words per level (`word`, `pinyin`, `meanings`, `level` from `data/hsk/2025/hsk1.json` … `hsk7-9.json`; see Section 6). The 21 onboarding sample words are static app data.
- **Writes (manual choice):**
  - Calls `complete_onboarding(level)` (`supabase/migrations/`), which sets `hsk_level` and `highest_unlocked_level` to the picked level and `onboarded` to true, once. The server accepts HSK 1–3 in v1 (`content_max_level()`); `7` represents **HSK 7–9**. Where it was already done with another level (a lost answer, or another device), the app sets the picked level if it is unlocked; if it is not, it says which level is kept.
### 3.4 `Profile.dc.html`
- **Reads:**
  - `profiles`: `display_name`, `hsk_level` (`1..7`), `highest_unlocked_level` (`1..7`), `created_at`.
  - How this session signed in, `google`, `password` or `email` (`useAuthUser()`: read from the access token's `amr`, where Google is `oauth`; `app_metadata.provider` names the account's first provider and is not used), for the subtle *"Signed in with Google"* / *"Signed in with password"* / *"Signed in with email link"* caption (no unnecessary PII displayed).
  - `test_results`: the newest mock at any level (`useLatestResult("mock")`), with per-section estimated scores (`listening`, `reading`, `writing`, plus `translation` & `speaking` at HSK 7–9, each `0–100` computed as `round(100 × correct / items in section)` per `docs/hsk-exam-format.md` §12.3 rule 7), total (`/200` at HSK 1, `/300` at HSK 2–6, or band at HSK 7–9), `passed`, and `created_at`. The headline score and pass-line bar appear on the Level card, labelled **"Estimated"** once next to the score (no `"CTI"` jargon in learner UI). Section scores use `theme.scoreTone(pct, passPct)` and the gap label uses `theme.resultTone(exam, total)` on the exact total, the same as Test Me: at or above the line green `#1F7A55`, below it orange `#A8451B`, neutral when the level has no pass line (HSK 7–9). The per-section boxes, vocabulary count, and next-level unlock box sit inside the collapsed **View breakdown** disclosure (`aria-expanded`).
  - `review_items` aggregate: count of words started (`kind = 'word'`, `level <= profiles.hsk_level`, `started_at` set), the same `mastered + learning` count as Vocabulary's progress bar, out of the number of word cards up to `hsk_level` (300 / 497 / 993), shown inside **View breakdown**.
- **Writes:**
  - Inline name edit → validated via `profile.validateDisplayName()` (trimmed, 1–40 chars); an empty or whitespace-only name shows muted save styling (`aria-disabled`) and an inline validation message (`Enter 1–40 characters for your display name.`) rather than failing silently → `update profiles set display_name = $1 where id = auth.uid()`.
  - Sign out → ends this device's session and clears the local offline cache for this user, also with no connection (the server is told when it can be, `scope: local`, and is not waited for). Unsent or refused changes are warned about first. Other devices stay signed in.
  - Delete account → authenticated call to FastAPI (`DELETE /account`), which deletes the auth user with the Supabase service role. Every user table references `auth.users` with `on delete cascade`, so the database clears the user, all learning data and Talk To Me transcripts in the same step. The sign-in provider keeps its own log, with the email, in its audit log and platform logs: that is a setting of the project, open until release. The app then signs out and wipes local PWA storage.

### 3.5 `ProfileLevels.dc.html`
- **Reads:**
  - `profiles`: `hsk_level` (`1..7`), `highest_unlocked_level` (`1..7`).
  - `test_results` (to verify passed mocks; server-side trigger/function is the source of truth for advancing `highest_unlocked_level`).
- **Writes:**
  - **Switching within unlocked range (`targetLevel <= profiles.highest_unlocked_level`):** allowed freely (both moving down and returning back up) via `set_level(level)`, the only way any screen changes the level. `highest_unlocked_level`, `review_items`, and `test_results` are preserved — never lowered or deleted.
  - **Unlocking above `highest_unlocked_level` (`targetLevel > profiles.highest_unlocked_level`):** blocked by the database. Only a passed **full** mock raises it: when the backend stores the result, a trigger sets `highest_unlocked_level` to the mock's level + 1 if that is higher. A mini mock never does. The learner cannot write a mock result or the column.

### 3.6 `ProfilePreview.dc.html`
- **Reads:**
  - Read-only word list for `level = profiles.highest_unlocked_level + 1` (unavailable at 7, i.e. HSK 7–9), from the static file `data/hsk/2025/hskN.json`: canonical fields `word`, `pinyin`, `meanings`, `level` (matching `data/hsk/2025/`). Client-side filtering uses `pinyin.searchKey()` / `pinyin.matches()` (`docs/code-standards.md` §1) so tone-marked pinyin, toneless pinyin, `ü`/`u`/`v`, hanzi, and English all match without hand-typed toneless fields.
  - `review_items` for `auth.uid()` where `source in ('saved_from_talk', 'saved_from_test')` and the word's `level` is the previewed one, so any already-saved word (like `辣 là`) is badged `Saved · open` and links to Vocabulary.
- **No level lock in the database for reading words:** the lists ship with the app (`docs/architecture.md`, Level rules). The preview is read-only because the screen has no practice buttons, and `put_reviews` refuses a new item above `highest_unlocked_level`.

---

## 4. Locked Content State (Reusable Pattern Across the App)

Learners can meet locked higher levels in two places: inside **Profile → Change level (`ProfileLevels.dc.html`)** and inside any section's header level switcher (**Writing**, **Vocabulary**, **Listening**, **Test Me**, **Talk To Me**).

The shared visual & behavioural pattern demonstrated in `ProfileLevels.dc.html` and `ProfilePreview.dc.html`:

1. **Row styling:** Softly muted card (`#FBFBFF`, `border: 1.5px solid #E7E4F3`) with a neutral rounded lock badge (`#EFEFF6`, `#6B6680` lock icon) and a `Locked` pill (in `app/` a level without lessons has no pill: its line reads `Coming later`). Text stays ≥ 4.5:1 contrast (`#4A4560` title, `#5B4FD9` or `#6B6680` helper line) — never washed-out grey.
2. **Clear, encouraging copy (driven by `highest_unlocked_level` and the per-level pass rule, `levels.exam`; `EXAM_PASS` in the prototypes):**
   - For any unlocked level up to `highest_unlocked_level`: **`Unlocked · tap to switch`**.
   - For the immediate next locked level (`highest_unlocked_level + 1`): **`Score 180 / 300 on the HSK N mock to unlock HSK N+1`** (`120 / 200` at HSK 1; at HSK 5–6 `Score 180 / 300 on the HSK N mock (app benchmark) to unlock HSK N+1`, since those levels have no official pass line; highlighted in `#5B4FD9`). The rule itself is printed with the shared `passRuleWords` wording: `Pass mark · 180 / 300`, `App benchmark · 180 / 300 (no official pass)`, or `Result · Band only` (short form `Pass ≥ 180`, `Benchmark ≥ 180`, `Band only`).
   - For levels beyond `highest_unlocked_level + 1`: the shared `lockHint` **`Unlocks after HSK (target-1)`**.
   - For levels without content (HSK 4 and above in v1), whatever the learner has unlocked: **`Coming later`**, in place of the two lines above.
3. **Never a dead end, closed until tapped:** On `ProfileLevels.dc.html`, nothing is open on initial load. Tapping any locked row opens an explanation in the shared bottom sheet (close with `×` or a tap outside) offering:
   - **For `highest_unlocked_level + 1`:** **Take HSK N mock** (primary) + **Preview HSK N+1** (secondary, read-only).
   - **For `highest_unlocked_level + 2` and above:** **Take HSK N mock** for the highest unlocked level.
   - **For a level that is coming later:** only **Preview**, and only when it is the next level. This also applies after a passed HSK 3 mock: the pass is kept, and HSK 4 opens when its content ships. In `app/` the next level, everywhere it is named (**Preview**, **View breakdown**), is the next one the learner cannot study yet: after a passed HSK 3 mock that is HSK 4, not HSK 5. Under **View breakdown** its box says `Next level`, and `Next to unlock` for a learner who has moved below the highest level with lessons open to them. Its row on Change level reads `Coming later · your pass is kept`. HSK 5 and above are a line that opens nothing.
4. **Saved-word exception visibility:** On `ProfilePreview.dc.html`, the title and one-line top note establish read-only preview (no per-row `Preview` lock pills and no practice buttons), while a word previously saved from Talk To Me or Test Me (such as `辣 là`, HSK 4) displays a warm `Saved · open` pill linking to `Vocabulary.dc.html`, reinforcing that saved words are always practisable. In `app/`, Vocabulary lists what was saved at the current level or below: a word saved at a higher one has the same pill without a link, reading `Saved at HSK N`. A level with content is previewed from the words the app ships; a list of a level without content is loaded when asked for, and needs a connection.

---

### Prototype session handoff

The level picks on these screens are handed over (`docs/code-standards.md` §6 rule 2), through the shared units in `scripts/passrule.py`:

| Key | Value | Written by | Read by |
|---|---|---|---|
| `profile.level` | Integer `1..7` (`profileLevelFrom(v)`; anything else means HSK 3) | Every level pick, all through `writeProfileLevel(level)`: `OnboardingLevel.dc.html` (each level pick), `ProfileLevels.dc.html` (a confirmed switch), and the level menu of each section hub (`Listening`, `Vocabulary`, `Writing`, `WritingChoose`, `TalkToMe`, `TestMe`) | `OnboardingLevel` (reopens on it), `Profile` and `ProfileLevels` (current level, followed while mounted), and every screen through `PROFILE_LEVEL` |

- **The level is app-wide.** `writeProfileLevel` is the only writer of the section level keys: `passrule.py --check` fails on a `writeSession('<section>.level', …)` anywhere else. Picking HSK 1 anywhere puts every section on HSK 1, and it stays there until the learner picks another level. `writeProfileLevel(level)` writes the level to each section's key (`listening.level`, `vocabulary.level`, `writing.level`, `testMe.level`, and `talkToMe.session` as `{ level, topic: null }`, rewritten only when the level changes, so picking the same level again keeps an open conversation's topic), so open screens follow it and fresh ones open on it. When the level changes it also clears the picks that name one level's content (`listening.clip`, `listening.attempt`, `listening.transcriptStage`, `writing.char`, `writing.queue`, `vocabulary.word`, `vocabulary.quizResult`, `vocabulary.reviewSession`, `vocabulary.reviewFocus`, `testMe.skills`), so no open screen keeps the old level's clip, character, word or topic. Previewing a locked level (HSK 4+) in a hub changes nothing; leaving the preview returns to the learner's level.
- `PROFILE_LEVEL` is the handed-over level capped at `HIGHEST_UNLOCKED`. The prototype has content for HSK 1–3 only and `HIGHEST_UNLOCKED = 3` stays a session fixture (no screen passes a mock), so an onboarding pick of HSK 4–7–9 is kept in `profile.level` but the sections open at HSK 3. OnboardingLevel says so before the learner starts (*"Start learning at HSK 3 for now"* and a one-line note in the HSK 4+ suggestion box). In `app/` HSK 4 and above cannot be picked in v1 (§3.3).
- `ProfilePreview` previews the level above `HIGHEST_UNLOCKED`, not above the current level.

## 5. Placement Test (after v1)

**Not in v1** (product owner, 24 Dec 2026): learners pick their level by hand. The section below is the starting point for its own spec, which must also define its screens in Test Me and add `last_placement_at` to `profiles`. The 3-day wait has to count from finishing the test, not from accepting its result, and accepting a result must never lower `highest_unlocked_level`.

In the current design prototypes, choosing **"Take a placement test"** on `OnboardingLevel.dc.html` or `ProfileLevels.dc.html` links directly to `TestMe.dc.html`. Because another agent owns **Test Me**, here is the contract Account needs when Placement mode is added to Test Me:

1. **Entry points, optional suggestion & cooldown:**
   - Launched from **Onboarding** (`source = 'onboarding'`, optional `selfEstimateLevel` if the learner already tapped a level before choosing placement — suggested automatically from HSK 4 upward, never required) or from **Profile → Change level** (`source = 'profile'`, passing current `hsk_level` and `highest_unlocked_level`).
   - **3-day retake cooldown from Profile:** before launching from Profile, check `profiles.last_placement_at`. If fewer than 3 days have elapsed, disable retake and display when the next placement attempt unlocks (e.g. *"Placement retake available in 2 days"*).
   - Cancel / Back returns cleanly to `OnboardingLevel.dc.html` or `ProfileLevels.dc.html` without changing `profiles.hsk_level` or `last_placement_at`.
2. **Length & feel:**
   - Target **~5 minutes (12–15 questions)** — short enough to finish during first-launch onboarding, broad enough to place across **HSK 1, 2, 3, 4, 5, 6, and 7–9** (`data/hsk/2025/`).
   - Mix of fast diagnostic items Test Me already supports: **Hanzi → Meaning**, **Fill-the-Gap Sentence**, and **2–3 short Listen & Choose** items (with a *"Can't listen right now — skip audio"* fallback so learners in quiet places aren't blocked during onboarding).
   - **Honest "I don't know" button** on every question (essential for placement so beginners aren't forced to guess their way into HSK 4).
3. **Adaptive routing:**
   - Start at HSK 2 (or `selfEstimateLevel` if given). Two quick correct answers step up a level; two misses or *"I don't know"* taps step down, converging on the highest level where the learner sustains ≥ 60% accuracy.
   - Defer teaching explanations until the end (keep placement brisk); no SRS writes to `review_items` or `retest_items`.
4. **Result & disagreement handling (per `docs/architecture.md`):**
   - Output `{ recommendedLevel: 1..7, confidence: 'high' | 'medium', breakdownBySkill }`.
   - Show a calm result screen: *"We recommend **HSK 3** (1,000 cumulative words)"* with 3 sample words and **"Start at HSK 3"** CTA.
   - If the learner had previously picked a different level (or came from Profile), explain kindly: *"You picked HSK 4, and your placement points to HSK 3 — we recommend starting at HSK 3."* Allow accepting the tested level (sets `hsk_level = recommendedLevel`, `highest_unlocked_level = max(highest_unlocked_level, recommendedLevel)`, `level_source = 'placement'`, `last_placement_at = now()`, `onboarded = true`) or picking any level **at or below** `recommendedLevel`.
   - From Onboarding, completing placement finishes on `Main.dc.html` greeting the learner by name; from Profile, it updates `profiles.hsk_level`, `highest_unlocked_level`, and `last_placement_at` and returns to `Profile.dc.html`.

---

## 6. HSK 3.0 (2025 Syllabus) Adaptation, Sample Words & Exam Pass Lines

All level lists use the 7 official HSK 3.0 (2025) levels (`level: 1..7`, never `'7-9'`). In the prototypes, every screen uses the exact `LEVELS` syllabus cumulative word counts (`300 / 500 / 1,000 / 2,000 / 3,600 / 5,400 / 11,000`); in the real app, `app/src/lib/levels.ts` reads from `data/hsk/2025/levels.json` the number of words up to each level that progress counts (HSK 2: 497), not the syllabus's 504, and every screen shows that one (owner, 27 Dec 2026; `docs/code-standards.md` §1).

Mock progress and unlock thresholds follow `docs/hsk-exam-format.md` §8.1 and §12.3 rule 7. Every displayed mock score is computed as `round(100 × correct / items in section)` and labelled **Estimated** once next to the score (internal CTI scaling terminology stays in specs, not learner UI):

| Level | `profiles.hsk_level` | Cumulative words | One-line "You can…" summary | Sample words (verified exclusive to level in `data/hsk/2025/`) | Exam sections & pass line (`docs/hsk-exam-format.md`) |
| :--- | :---: | :---: | :--- | :--- | :--- |
| **HSK 1** | `1` | 300 | Greet people, introduce yourself, and handle basic daily phrases. | `你好` (`nǐ hǎo`, hello), `朋友` (`péngyou`, friend), `学习` (`xuéxí`, to learn) | L + R · Max 200 · **Pass 120 / 200** (VERIFIED) |
| **HSK 2** | `2` | 500 | Talk about daily routines, plans and travel, and ask simple questions. | `旅游` (`lǚyóu`, trip/travel), `准备` (`zhǔnbèi`, to prepare), `希望` (`xīwàng`, to hope) | L + R + W · Max 300 · **Pass 180 / 300** (VERIFIED) |
| **HSK 3** | `3` | 1,000 | Hold everyday conversations, share opinions, and travel independently. | `决定` (`juédìng`, to decide), `环境` (`huánjìng`, environment), `习惯` (`xíguàn`, habit) | L + R + W · Max 300 · **Pass 180 / 300** (VERIFIED) |
| **HSK 4** | `4` | 2,000 | Discuss work, society and news, and read straightforward articles. | `经验` (`jīngyàn`, experience), `社会` (`shèhuì`, society), `幽默` (`yōumò`, humorous) | L + R + W · Max 300 · **Pass 180 / 300** (VERIFIED) |
| **HSK 5** | `5` | 3,600 | Follow Chinese media, debates and stories, and express nuanced ideas. | `设计` (`shèjì`, to design), `效率` (`xiàolǜ`, efficiency), `趋势` (`qūshì`, trend) | L + R + W · Max 300 · **No official pass mark** (180 / 300 common benchmark, UNVERIFIED as official; used by app to unlock HSK 6) |
| **HSK 6** | `6` | 5,400 | Read complex articles and reports and discuss abstract topics with ease. | `探索` (`tànsuǒ`, to explore), `潜力` (`qiánlì`, potential), `政策` (`zhèngcè`, policy) | L + R + W · Max 300 · **No official pass mark** (180 / 300 common benchmark, UNVERIFIED as official; used by app to unlock HSK 7–9) |
| **HSK 7–9** | `7` | 11,000 | Engage with academic, professional and literary Chinese, including idioms. | `战略` (`zhànlüè`, strategy), `缘分` (`yuánfèn`, fate/affinity), `循序渐进` (`xúnxù-jiànjìn`, step by step) | L + R + W + T + S (0–100 each) · **Estimated band** (`<7 / 7 / 8 / 9`), no fixed pass mark (VERIFIED) |

- **Speaking exams (`HSK Speaking 3–6`):** Separate 100-point speaking tests (pass 60 / 100 at L3/L5/L6; L4 pass mark UNVERIFIED per `docs/hsk-exam-format.md` §8.4), practised in Test Me (`docs/test-me-speaking.md`); they do not gate level unlocks in Account.
- **Boundary behaviour at HSK 1:** On `ProfileLevels.dc.html`, when `highest_unlocked_level = 1`, HSK 1 is `Current` and HSK 2–7–9 are `Locked`.
- **Boundary behaviour at HSK 7–9:** On `Profile.dc.html`, hide the **"Preview HSK N+1"** row, show the estimated band headline (no pass/fail verdict), keep the 5 estimated section bars and *"Top level unlocked · HSK 7–9 (11,000 words)"* inside **View breakdown**, and offer a *"Take HSK 7–9 mock"* self-check CTA.
- **No mock taken yet:** On `Profile.dc.html`, show *"No HSK N mock taken yet"* with an empty progress bar carrying the pass-line marker (`120 / 200` or `180 / 300`), keeping vocabulary familiarity inside **View breakdown**. In `app/` none of this (the line, the bar and the pass rule) is shown while the app ships no mock paper of that level, full or mini (`data/content/exams`); it comes back with the first one. A mock not sent yet has no score, and one whose Writing is not marked has no total: the card says so and makes up no number. **Take HSK N mock** is for the highest unlocked level with content. A learner who has moved down is switched to that level first, and a line above the button says so; while a mock is under way the button continues it and switches nothing. How the next level opens (`Score 180 / 300 on the HSK N mock to unlock …`, inside **View breakdown**, and on Change level and the preview) stays with or without a paper: it is the rule.

---

## 7. Audio Needs

**None.** Account screens (`SignIn`, `Onboarding`, `OnboardingLevel`, `Profile`, `ProfileLevels`, `ProfilePreview`) are text- and UI-only and do not require ElevenLabs TTS or voice clips. (If a future enhancement adds tap-to-hear audio on `ProfilePreview.dc.html` or `OnboardingLevel.dc.html` sample words, it should simply reuse the pre-generated word-level audio clips already specified in `docs/vocabulary.md`.)

---

## 8. Edge Cases

| Edge Case | Handling |
| :--- | :--- |
| **Google sign-in cancelled or fails** | User closes the Google OAuth sheet or denies consent → return cleanly to `SignIn.dc.html` with a calm, non-alarming inline banner (*"Google sign-in was cancelled. Try again or use an email sign-in link."*; where Google is not shown: *"Sign-in did not work. Try again."*). No partial `profiles` row is created. |
| **A password that does not sign in** | A wrong pair, or an address with no account: *"That email and password do not match."*, never which of the two. Too many tries: *"Too many tries. Wait a few minutes and try again."* No answer from the server: *"The server could not be reached. Check your connection and try again."* A right pair of an address that is not confirmed: *"This account cannot sign in. Ask the person who invited you."* A banned account reads as a wrong pair, since Supabase answers that before it looks at the password. An error of the server itself (500): *"Sign-in did not work. Try again."* |
| **Not invited** | §2.1: no account and no profile are made, and another account or address may be tried at once. |
| **Returning user** | After Google OAuth or email magic-link verification, if `profiles.onboarded = true`, skip `Onboarding` completely and land directly on `Main.dc.html` greeting them by `display_name`. If `profiles.onboarded = false` (e.g. closed the app mid-onboarding), resume at Step 1 (`Onboarding.dc.html`) if `display_name` is empty, or Step 2 (`OnboardingLevel.dc.html`) if `display_name` is already saved. |
| **User with no Google name (or email magic-link user)** | When `user_metadata.given_name` and `full_name` are absent (always true for fresh email magic-link accounts, and possible for minimal Google profiles), `Onboarding.dc.html` opens with an empty input (`placeholder="Your first name"`), badge changed from `From Google` to `Required`, and in the app no subtitle of its own: the sentence under the name (decision 8) says what the name is used for. Continue stays disabled until at least 1 non-whitespace character is entered. |
| **Very long or non-Latin display name** | The input takes any length and `validateDisplayName` holds the 40 characters, counted as the database counts them: a longer name is kept in the box, not saved, and says *"Enter 1–40 characters for your display name."* A tab or line break in a pasted name counts as a space. On `Main.dc.html` and `Profile.dc.html`, display name uses `text-overflow: ellipsis` so long names never break the header layout. Unicode/Chinese/accented names are supported cleanly; avatar circle renders the first grapheme uppercased. |
| **Email magic-link expired, mistyped, or opened on another device** | Show inline email validation before sending. On *"Check your inbox"*, allow **Resend link** (rate-limited, e.g. 60s cooldown in production) and **Use another method**. Another method keeps the address: asking for the same one within the 60s sends nothing and returns to the inbox, and another address may be sent at once (only the last is remembered, so two addresses in turn can send the first one twice, accepted). A new link removes the message about an old link and cleans the page's address. If the user taps an expired link, land on `SignIn.dc.html` with *"That sign-in link has expired — enter your email for a fresh one."* A bad link opened while signed in says only what happened and that the learner is already signed in, with a link to continue to the app. A link opened on another device or in another browser does not sign in: land on `SignIn.dc.html` with *"Open the link in the same browser you asked from, or enter your email for a fresh one."* *"Check your inbox"* says to open the link on this device, in this browser. |
| **A mail filter opens the link first** | Some mail filters open every link in an email to check it (seen on 25 Dec 2026, 2 to 3 seconds after sending). The link works once, so the learner always gets *"expired"* and cannot sign in that way. It has to be solved before release, for example with an email that holds a code to type **instead of** the link: both are the same one-time token, so an email with the two would still fail. |
| **Same verified email across Google and email link** | Supabase Auth automatically links identities on a verified email address, so signing in with Google one day and an email link another day always opens the same account and learning history. |
| **Deleting an account** | Guarded by a two-step confirmation dialog in `Profile.dc.html` requiring the user to type `DELETE` to unlock the red **Delete forever** CTA. Unlike the non-destructive **Privacy** and **Sign out** sheets, the **Delete account** dialog has no dismissible backdrop scrim and a tap beside it does nothing, so a stray tap cannot dismiss a destructive confirmation; Escape, and Android's back gesture where the browser hands it to the dialog, do what Cancel does. Deletion runs server-side in FastAPI (`DELETE /account`, §3.4) and removes the user and every learning table's rows in one step (not the sign-in provider's own log, §3.4). Clear local IndexedDB/localStorage/service-worker user caches before redirecting to `SignIn.dc.html` with a brief confirmation banner (*"Your account and learning data have been deleted."*). If deletion fails mid-request, keep the user signed in, show an error with **Retry**, and never claim deletion succeeded. An answer can be lost after the account is gone, so the error says that deletion could not be confirmed, never that it failed; a sign-in that has ended is told apart. The device notes that deletion was asked for this account before asking: if its session is then refused, its copy is wiped, unsent changes included, and sign-in says *"We could not confirm that your account was deleted. Sign in again to check."* Only the session that is refused counts: if another account takes its place without a sign-out, the note and the copy are kept and nothing is said to them. The note goes once the profile is read a minute or more after asking (a server that deleted later than that would leave the copy on the device, accepted). A confirmed deletion wipes that account's copy whoever is signed in by then, and signs nobody else out. Back closes the dialog with the screen, also while the request is on its way: the request carries on, and what became of it is told wherever the learner is. A failed deletion not yet dismissed is forgotten when the learner signs out. |
| **Offline** | - **Sign-in / Magic link:** Disable OAuth and magic-link actions with an inline banner (*"You're offline — connect to the internet to sign in."*).<br>- **Onboarding:** Allow browsing the 7 level descriptions/sample words offline if cached, but show *"Connect to save your profile and start"* before submitting.<br>- **Profile:** Render cached `display_name`, `hsk_level`, `highest_unlocked_level`, and mock progress normally with a subtle *"Offline"* pill. **Switch level** works within the unlocked levels and is sent when the connection returns. **Edit name** is disabled with clear feedback (*"Needs internet to update your account"*). **Delete account** is strictly blocked while offline (*"Connect to the internet to permanently delete your account"*) so local wipe never diverges from server data. |
| **Moving down, then returning up to a previously reached level** | Switching to any level `<= highest_unlocked_level` is always free and preserves `highest_unlocked_level`, `review_items`, and `test_results`. Only levels above `highest_unlocked_level` stay locked until a passed full mock. |

---

## 9. Decisions (product owner, 5, 24 and 26 Dec 2026)

Decided by the product owner; the rest of this spec follows them.

1. **Moving down and back up:** the app stores `highest_unlocked_level`. Returning to any level up to it is free; going above it needs a passed full mock.
2. **Levels at onboarding:** v1 offers HSK 1–3; HSK 4 and above show "Coming later".
3. **Talk To Me transcripts:** deleted 7 days after the session. Both privacy sheets say "7 days" (decision 8).
4. **Google and email link with the same address:** one account (Supabase identity linking on a verified email).
5. **Placement test:** after v1. When it is built, at most once every 3 days.
6. **Unlocking:** only a full mock unlocks the next level, never a mini mock.
7. **Word lists** ship with the app; progress and unlocks are enforced on the server.
8. **The privacy text** (approved on 26 Dec 2026; the owner approved the sentence of the name's step and "HSK Speaking" under AI services on 27 Dec 2026, and the sentence under the sign-in buttons and the 2 years on 28 Dec 2026). These are the exact words; a change to them is a change of a promise and is the owner's decision.
   - Under the sign-in buttons: "We keep your name, email, HSK level, study progress and answers, and how much you use the AI features."
   - First steps, under the name: "We use this to greet you. In Talk To Me, your tutor uses it too, so it goes to our voice service."
   - Behind **Privacy details**, and in the profile's sheet:
     - **Account:** Your display name, HSK level and study progress. Our sign-in provider, Supabase, keeps your email address and, if you use Google, the name and picture Google sends. Google and email links with the same verified email share one account.
     - **Voice:** The app never stores microphone audio. Talk To Me transcripts and their feedback are deleted after 7 days.
     - **AI services:** When you use Talk To Me, HSK Speaking or AI feedback, what you say or write is processed by AI services. Anthropic keeps requests to its AI model for 30 days, or up to 2 years if its safety checks flag them. ElevenLabs, which provides the voice, also keeps a copy for a while.
     - **This device:** A copy of your progress is kept on this device and removed when you sign out.
     - **Delete:** Delete account in your profile permanently removes your account and learning data from our database. AI services delete their copies on their own schedule.
     - **Hosting** (in the published build only, the one with `VITE_AI_PROVIDER=deepseek`; added on 2 Jan 2027, approved by the owner that day): Cloudflare serves the app and Render runs its server, so what you send to that server passes through them.
   - **In the sign-in card, just above Sign in** (above the buttons where no password is shown), in a build with `VITE_AI_PROVIDER=deepseek` only, one more sentence (approved by the owner on 2 Jan 2027), with no tick box: *"By signing in you agree that what you say or write in the AI features is sent to DeepSeek in China, which may keep it."*
   - The **Account** entry says what the ways of §2.1 leave with Supabase (approved by the owner on 2 Jan 2027): with a password, *"keeps your email address and a scrambled copy of your password"*; Google's name and picture only where Google is shown, and the sentence about one account only where Google and the email link both are.
9. **A build whose server uses DeepSeek** (the version for invited people, because Claude may not be used in some countries; `VITE_AI_PROVIDER=deepseek`; approved by the owner on 2 Jan 2027, who gave the final yes to publish that day) has these two entries instead, and its screens name neither Anthropic nor Claude:
   - **AI services:** When you use Talk To Me, HSK Speaking or AI feedback, what you say or write is processed by AI services. Our AI feedback is written by DeepSeek's AI and can be wrong. What it receives goes to China. DeepSeek may keep it, with no fixed time for deleting it, and may use it to train its models. ElevenLabs, which provides the voice and the conversation in Talk To Me, also keeps a copy for a while.
   - **Delete:** Delete account in your profile permanently removes your account and learning data from our database. AI services keep their copies under their own rules.

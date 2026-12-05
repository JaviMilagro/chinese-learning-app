# Account (`Sign-in`, `Onboarding`, `Profile`) — Section Spec

## 1. Purpose

The **Account** flow owns everything around identity, starting level, level progression, and EU-compliant privacy controls:

1. **Sign-in (`SignIn.dc.html`)** — Passwordless entry via **Google** (primary) or **email magic link** (fallback) using Supabase Auth, paired with a plain-language EU privacy note.
2. **Onboarding (`Onboarding.dc.html`, `OnboardingLevel.dc.html`)** — First-time setup: confirm or edit the display name from Google, then either pick an **HSK 3.0 (2025 syllabus)** starting level with concrete word samples or launch a short **placement test** before landing on Home (`Main.dc.html`).
3. **Profile (`Profile.dc.html`, `ProfileLevels.dc.html`, `ProfilePreview.dc.html`)** — Opened from Home's Profile button. Shows the learner's name, current HSK level, progress toward unlocking the next level via a mock exam, a read-only **Preview HSK N+1** word browser, level-switching rules (moving down is free; moving up requires passing a mock or placement test), privacy summary, sign out, and permanent account deletion.

Unlike the five learning sections, Account screens do **not** use a coloured section gradient. They share the **Home palette** (`#F6F5FB` page background, `#FFFFFF` cards with `22–28px` radii, `#2A2640` primary text, `#6B6680` secondary text, `#5B4FD9` / `#6A5AE0` purple accents, `#B5333A` destructive actions).

---

## 2. Screens & Navigation Flow

All six screens are `390 × 844` Design Canvas files using the Home visual language.

| Screen | File | Role | Outbound Links |
| :--- | :--- | :--- | :--- |
| **1. Sign-in** | `design/SignIn.dc.html` | First screen for unauthenticated visitors. Primary **"Continue with Google"** CTA, inline **email magic-link** fallback (zero password fields) with an interactive *"Check your inbox"* confirmation state, and a one-line EU privacy note opening an in-screen **Privacy details** sheet. | Continue with Google → `Onboarding.dc.html` (first sign-in) or `Main.dc.html` (returning user)<br>Open sign-in link (demo) → `Onboarding.dc.html` |
| **2. Onboarding · Name** | `design/Onboarding.dc.html` | Step 1 of 2 after first sign-in. Confirms the display name supplied by Google (editable, clearable, validated if empty), previews how Home will greet the learner (`你好，Maya · nǐ hǎo`), and reassures that email stays in Supabase Auth only. | Back → `SignIn.dc.html`<br>Continue → `OnboardingLevel.dc.html` |
| **3. Onboarding · Level** | `design/OnboardingLevel.dc.html` | Step 2 of 2. Offers a prominent **"Not sure? Take a placement test"** card alongside a 7-level **HSK 3.0 (2025)** selector (`HSK 1–6` and `HSK 7–9`). Selecting any level updates a rich detail card showing cumulative word count, a one-line *"You can…"* capability summary, and 3 verified sample words (`data/hsk/2025/`) with hanzi, tone-marked pinyin, and English meaning. | Back → `Onboarding.dc.html`<br>Take placement test → `TestMe.dc.html`<br>Start learning at HSK N → `Main.dc.html` |
| **4. Profile** | `design/Profile.dc.html` | Opened from Home's Profile button. Displays avatar initial and inline-editable display name, current HSK level (`level_source` badge + vocabulary familiarity bar), next-level unlock requirement (*"Pass the HSK 3 mock exam · 60% · 12 / 20"*) with best mock score and **Take HSK 3 mock** CTA, links to **Preview HSK 4** (`Read-only`) and **Change level**, plus **Privacy & stored data** sheet, **Sign out** confirmation modal, and **Delete account** two-step confirmation modal (`Type DELETE`). | Back → `Main.dc.html`<br>Take HSK 3 mock → `TestMe.dc.html`<br>Preview HSK 4 → `ProfilePreview.dc.html`<br>Change level → `ProfileLevels.dc.html`<br>Sign out (confirmed) → `SignIn.dc.html`<br>Delete forever (confirmed) → `SignIn.dc.html` |
| **5. Change Level & Locked State** | `design/ProfileLevels.dc.html` | Full 7-level HSK picker demonstrating unlocked lower levels (*"Open"*, free one-tap move down with inline confirmation), current level (*"Current"*), and **locked higher levels** (*"Locked"* with lock icon and *"Pass the HSK 3 mock to unlock"*). Tapping any locked row reveals a kind bottom action card offering the current level's mock, read-only `N+1` preview, or placement test. | Back / Done → `Profile.dc.html`<br>Take HSK N mock → `TestMe.dc.html`<br>Take placement test → `TestMe.dc.html`<br>Preview HSK N+1 → `ProfilePreview.dc.html` |
| **6. Preview HSK N+1** | `design/ProfilePreview.dc.html` | Read-only sneak peek of the next level's word list (`HSK 4`, 2,000 cumulative words) with search/filter across verified 2025 HSK 4 words. Practice controls are deliberately absent (`Preview` lock pill), while saved words from higher levels (e.g., `辣 là`, saved from Talk To Me) show a `Saved · open` badge linking to Vocabulary to reflect the saved-word exception. | Back → `Profile.dc.html`<br>Saved word pill (`辣`) → `Vocabulary.dc.html`<br>Take HSK 3 mock to unlock → `TestMe.dc.html` |

### Navigation Graph

```text
SignIn.dc.html (unauthenticated entry)
   ├── (returning user, profiles.onboarded = true) ──► Main.dc.html
   └── (first sign-in, profiles.onboarded = false) ──► Onboarding.dc.html (Step 1: Name)
                                                          └──► OnboardingLevel.dc.html (Step 2: Level / Placement)
                                                                  ├──► TestMe.dc.html (Placement test)
                                                                  └──► Main.dc.html (Home greets learner by name)

Main.dc.html (Profile button — wired by coordinator)
   └──► Profile.dc.html
           ├──► TestMe.dc.html (Take HSK N mock)
           ├──► ProfilePreview.dc.html (Read-only Preview HSK N+1)
           │       ├──► Vocabulary.dc.html (Saved exception word, e.g. 辣 là)
           │       └──► TestMe.dc.html (Take HSK N mock to unlock)
           ├──► ProfileLevels.dc.html (Change level + Locked content state)
           │       ├──► ProfilePreview.dc.html (Preview HSK N+1)
           │       └──► TestMe.dc.html (Mock exam or Placement test)
           └──► SignIn.dc.html (After Sign out or Delete account)
```

> **Coordinator wiring note for `Main.dc.html`:** When wiring Home to Account, (1) connect the top-right Profile button on `Main.dc.html` to `Profile.dc.html`, and (2) personalise Home's top-left greeting from `你好 · nǐ hǎo` to `你好，{display_name} · nǐ hǎo` (falling back to `你好 · nǐ hǎo` if `display_name` is somehow blank).

---

## 3. Data Requirements (Mapped to `docs/architecture.md`)

All reads and writes go through Supabase Auth and Supabase Postgres with Row-Level Security (RLS), plus FastAPI for privileged account deletion.

### 3.1 `SignIn.dc.html`
- **Writes / Auth calls:**
  - `supabase.auth.signInWithOAuth({ provider: 'google', options: { redirectTo } })`
  - `supabase.auth.signInWithOtp({ email, options: { emailRedirectTo } })`
- **Reads on callback:**
  - `auth.users` session (`id`, `user_metadata.full_name` / `given_name`, `app_metadata.provider`)
  - `profiles` row (`onboarded`, `display_name`, `hsk_level`) to route to `Main.dc.html` (`onboarded = true`) or `Onboarding.dc.html` (`onboarded = false` or row missing).
- **Email handling:** The user's email stays inside Supabase Auth (`auth.users`) and is **never** copied into `profiles`.

### 3.2 `Onboarding.dc.html`
- **Reads:**
  - `auth.users.user_metadata` (`given_name` preferred, falling back to first token of `full_name`, then empty string if none or magic-link login).
  - Existing `profiles.display_name` if the user quit mid-onboarding and resumed.
- **Writes:**
  - Upserts `profiles`: `{ id: auth.uid(), display_name: trimmedName, onboarded: false }`.

### 3.3 `OnboardingLevel.dc.html`
- **Reads:**
  - Static / cached level metadata & sample words from `words` (3 curated representative words per level from `data/hsk/2025/hsk1.json` … `hsk7-9.json`; see Section 6). Note: because onboarding runs *before* `hsk_level` is finalised, the 21 onboarding sample words (3 per level) are static app metadata or served from a public read-only preview view so RLS on `words` is not weakened.
- **Writes (manual choice):**
  - Updates `profiles`: `{ hsk_level: 1..7, level_source: 'chosen', onboarded: true }` (where `7` represents **HSK 7–9** per `docs/architecture.md`).
- **Writes (placement test chosen):**
  - Launches Test Me in placement mode (`TestMe.dc.html` in prototype). `profiles.onboarded` becomes `true` once the learner accepts the placement result (or overrides/picks a level if they cancel out of placement).

### 3.4 `Profile.dc.html`
- **Reads:**
  - `profiles`: `display_name`, `hsk_level` (`1..7`), `level_source` (`chosen` | `placement`), `created_at`.
  - Auth session metadata: `app_metadata.provider` (`google` or `email`) for the subtle *"Signed in with Google"* / *"Signed in with email link"* caption (no unnecessary PII displayed).
  - `review_items` aggregate: count of distinct words with `kind = 'word'` and `level <= profiles.hsk_level` where `reps >= 1` (familiar/started words) against the cumulative word count for `hsk_level`.
  - `test_results`: best & most recent `mode = 'mock'` row at `level = profiles.hsk_level` (`score`, `total`, `passed`, `created_at`) to show *"Best mock so far: 11 / 20 (55%)"* or *"No HSK N mock taken yet"*.
- **Writes:**
  - Inline name edit → `update profiles set display_name = $1 where id = auth.uid()`.
  - Sign out → `supabase.auth.signOut()` + clear local offline cache for this user.
  - Delete account → authenticated call to FastAPI (`DELETE /account`), which uses the Supabase service role inside a transaction to delete `review_items`, `test_results`, `retest_items`, `profiles`, any retained Talk To Me transcripts, and finally `auth.admin.deleteUser(uid)`, then signs out and wipes local PWA storage.

### 3.5 `ProfileLevels.dc.html`
- **Reads:**
  - `profiles.hsk_level` (`1..7`).
  - `test_results` (to verify passed mocks; server-side trigger/function is the source of truth for level-ups).
- **Writes:**
  - **Moving down (`targetLevel < profiles.hsk_level`):** allowed directly via RLS / RPC (`update profiles set hsk_level = targetLevel`). Existing `review_items` are preserved — they are never deleted when lowering level.
  - **Moving up (`targetLevel > profiles.hsk_level`):** blocked at the database layer unless backed by a passing `test_results` row (`mode = 'mock'`, `level = profiles.hsk_level`, `passed = true`) or a completed placement test. Client UI reflects this with locked rows and kind guidance.

### 3.6 `ProfilePreview.dc.html`
- **Reads:**
  - Read-only word list for `level = profiles.hsk_level + 1` (unavailable when `profiles.hsk_level = 7`, i.e. HSK 7–9): `word`, `pinyin`, `meanings` (curated short gloss).
  - `review_items` for `auth.uid()` where `source in ('saved_from_talk', 'saved_from_test')` and word's `level = profiles.hsk_level + 1`, so any already-saved word (like `辣 là`) is badged `Saved · open` and links to Vocabulary.
- **RLS note for Preview:** Because `words` has `"words up to my level"` (`level <= profiles.hsk_level`), the `Preview HSK N+1` screen reads from a dedicated read-only Postgres view or RPC (`get_next_level_preview()`) that returns only `word`, `pinyin`, and `meanings` for `profiles.hsk_level + 1` while `review_items` insert policies continue to reject non-saved practice items above `profiles.hsk_level`.

---

## 4. Locked Content State (Reusable Pattern Across the App)

Learners can meet locked higher levels in two places: inside **Profile → Change level (`ProfileLevels.dc.html`)** and inside any section's header level switcher (**Writing**, **Vocabulary**, **Listening**, **Test Me**, **Talk To Me**).

The shared visual & behavioural pattern demonstrated in `ProfileLevels.dc.html` and `ProfilePreview.dc.html`:

1. **Row styling:** Softly muted card (`#FBFBFF`, `border: 1.5px solid #E7E4F3`) with a neutral rounded lock badge (`#EFEFF6`, `#6B6680` lock icon) and a `Locked` pill. Text stays ≥ 4.5:1 contrast (`#4A4560` title, `#5B4FD9` or `#6B6680` helper line) — never washed-out grey.
2. **Clear, encouraging copy:**
   - For the immediate next level (`N+1`): **`Pass the HSK N mock to unlock`** (highlighted in `#5B4FD9`).
   - For levels beyond `N+1`: **`Unlock HSK (target-1) first · or placement test`**.
3. **Never a dead end:** Tapping a locked row never silently does nothing and never throws an error toast. It opens a calm explanation card offering:
   - **For `N+1`:** **Take HSK N mock** (primary) + **Preview HSK N+1** (secondary, read-only).
   - **For `N+2` and above:** **Take placement test** (primary, for learners who already know more Chinese) + **Take HSK N mock** (secondary).
4. **Saved-word exception visibility:** On `ProfilePreview.dc.html`, words above the learner's level are tagged `Preview` (with lock icon and no practice buttons), while a word previously saved from Talk To Me or Test Me (such as `辣 là`, HSK 4) displays a warm `Saved · open` pill linking to `Vocabulary.dc.html`, reinforcing that saved words are always practisable.

---

## 5. Placement Test Needs (Handoff to the Test Me Agent)

In the current design prototypes, choosing **"Take a placement test"** on `OnboardingLevel.dc.html` or `ProfileLevels.dc.html` links directly to `TestMe.dc.html`. Because another agent owns **Test Me**, here is the contract Account needs when Placement mode is added to Test Me:

1. **Entry points & context:**
   - Launched from **Onboarding** (`source = 'onboarding'`, optional `selfEstimateLevel` if the learner already tapped a level before choosing placement) or from **Profile → Change level** (`source = 'profile'`, passing current `hsk_level`).
   - Cancel / Back returns cleanly to `OnboardingLevel.dc.html` or `ProfileLevels.dc.html` without changing `profiles.hsk_level`.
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
   - If the learner had previously picked a different level (or came from Profile), explain kindly: *"You picked HSK 4, and your placement points to HSK 3 — we recommend starting at HSK 3."* Allow accepting the tested level (sets `hsk_level = recommendedLevel`, `level_source = 'placement'`, `onboarded = true`) or picking any level **at or below** `recommendedLevel`.
   - From Onboarding, completing placement finishes on `Main.dc.html` greeting the learner by name; from Profile, it updates `profiles.hsk_level` and returns to `Profile.dc.html`.

---

## 6. HSK 3.0 (2025 Syllabus) Adaptation & Sample Words

All level lists use the 7 official HSK 3.0 (2025) levels (`data/hsk/2025/`) and cumulative word counts:

| Level | `profiles.hsk_level` | Cumulative words | One-line "You can…" summary | Sample words (verified exclusive to level in `data/hsk/2025/`) | Mock pass bar (`docs/test-me.md`) |
| :--- | :---: | :---: | :--- | :--- | :--- |
| **HSK 1** | `1` | 300 | Greet people, introduce yourself, and handle basic daily phrases. | `你好` (`nǐ hǎo`, hello), `朋友` (`péngyou`, friend), `学习` (`xuéxí`, to learn) | 60% (9 / 15) |
| **HSK 2** | `2` | 500 | Talk about daily routines, plans and travel, and ask simple questions. | `旅游` (`lǚyóu`, trip/travel), `准备` (`zhǔnbèi`, to prepare), `希望` (`xīwàng`, to hope) | 60% (9 / 15) |
| **HSK 3** | `3` | 1,000 | Hold everyday conversations, share opinions, and travel independently. | `决定` (`juédìng`, to decide), `环境` (`huánjìng`, environment), `习惯` (`xíguàn`, habit) | 60% (12 / 20) |
| **HSK 4** | `4` | 2,000 | Discuss work, society and news, and read straightforward articles. | `经验` (`jīngyàn`, experience), `社会` (`shèhuì`, society), `幽默` (`yōumò`, humorous) | 60% (12 / 20) |
| **HSK 5** | `5` | 3,600 | Follow Chinese media, debates and stories, and express nuanced ideas. | `设计` (`shèjì`, to design), `效率` (`xiàolǜ`, efficiency), `趋势` (`qūshì`, trend) | 60% (15 / 25) |
| **HSK 6** | `6` | 5,400 | Read complex articles and reports and discuss abstract topics with ease. | `探索` (`tànsuǒ`, to explore), `潜力` (`qiánlì`, potential), `政策` (`zhèngcè`, policy) | 60% (15 / 25) |
| **HSK 7–9** | `7` | 11,000 | Engage with academic, professional and literary Chinese, including idioms. | `战略` (`zhànlüè`, strategy), `缘分` (`yuánfèn`, fate/affinity), `循序渐进` (`xúnxù-jiànjìn`, step by step) | 60% (18 / 30) |

- **Boundary behaviour at HSK 1:** On `ProfileLevels.dc.html`, there are no lower levels to move down to; HSK 1 is `Current` and HSK 2–7–9 are `Locked`.
- **Boundary behaviour at HSK 7–9:** On `Profile.dc.html`, hide the **"Preview HSK N+1"** row and replace the "Next level" lock box with *"Top level unlocked · HSK 7–9 (11,000 words)"* plus a *"Take HSK 7–9 mock"* self-check button.

---

## 7. Audio Needs

**None.** Account screens (`SignIn`, `Onboarding`, `OnboardingLevel`, `Profile`, `ProfileLevels`, `ProfilePreview`) are text- and UI-only and do not require ElevenLabs TTS or voice clips. (If a future enhancement adds tap-to-hear audio on `ProfilePreview.dc.html` or `OnboardingLevel.dc.html` sample words, it should simply reuse the pre-generated word-level audio clips already specified in `docs/vocabulary.md`.)

---

## 8. Edge Cases

| Edge Case | Handling |
| :--- | :--- |
| **Google sign-in cancelled or fails** | User closes the Google OAuth sheet or denies consent → return cleanly to `SignIn.dc.html` with a calm, non-alarming inline banner (*"Google sign-in was cancelled. Try again or use an email sign-in link."*). No partial `profiles` row is created. |
| **Returning user** | After Google OAuth or email magic-link verification, if `profiles.onboarded = true`, skip `Onboarding` completely and land directly on `Main.dc.html` greeting them by `display_name`. If `profiles.onboarded = false` (e.g. closed the app mid-onboarding), resume at Step 1 (`Onboarding.dc.html`) if `display_name` is empty, or Step 2 (`OnboardingLevel.dc.html`) if `display_name` is already saved. |
| **User with no Google name (or email magic-link user)** | When `user_metadata.given_name` and `full_name` are absent (always true for fresh email magic-link accounts, and possible for minimal Google profiles), `Onboarding.dc.html` opens with an empty input (`placeholder="Your first name"`), badge changed from `From Google` to `Required`, and subtitle *"What should we call you? We use this only to greet you."* Continue stays disabled until at least 1 non-whitespace character is entered. |
| **Very long or non-Latin display name** | Input caps at 40 characters (`maxlength="40"`). On `Main.dc.html` and `Profile.dc.html`, display name uses `text-overflow: ellipsis` so long names never break the header layout. Unicode/Chinese/accented names are supported cleanly; avatar circle renders the first grapheme uppercased. |
| **Email magic-link expired, mistyped, or opened on another device** | Show inline email validation before sending. On *"Check your inbox"*, allow **Resend link** (rate-limited, e.g. 60s cooldown in production) and **Use another method**. If the user taps an expired link, land on `SignIn.dc.html` with *"That sign-in link has expired — enter your email for a fresh one."* |
| **Deleting an account** | Guarded by a two-step modal in `Profile.dc.html` requiring the user to type `DELETE` to unlock the red **Delete forever** CTA. Deletion runs server-side in FastAPI (`DELETE /account`) so `review_items`, `test_results`, `retest_items`, `profiles`, any temporary Talk To Me transcripts, and `auth.users` are all removed atomically. Clear local IndexedDB/localStorage/service-worker user caches before redirecting to `SignIn.dc.html` with a brief confirmation banner (*"Your account and learning data have been deleted."*). If deletion fails mid-request, keep the user signed in, show an error with **Retry**, and never claim deletion succeeded. |
| **Offline** | - **Sign-in / Magic link:** Disable OAuth and magic-link actions with an inline banner (*"You're offline — connect to the internet to sign in."*).<br>- **Onboarding:** Allow browsing the 7 level descriptions/sample words offline if cached, but show *"Connect to save your profile and start"* before submitting.<br>- **Profile:** Render cached `display_name`, `hsk_level`, and progress normally with a subtle *"Offline"* pill. Queue or disable **Edit name** and **Move down** with clear feedback (*"Needs internet to update your account"*). **Delete account** is strictly blocked while offline (*"Connect to the internet to permanently delete your account"*) so local wipe never diverges from server data. |
| **Moving down, then wanting to return to a previously reached level** | Moving down is always free and preserves all `review_items` and `test_results`. Behaviour when moving *back up* to a previously unlocked level depends on Product Owner decision #1 below; until decided, `ProfileLevels.dc.html` enforces the strict rule (mock pass or placement test to move up). |

---

## 9. Open Questions for the Product Owner

1. **Moving down and back up ("high-water mark"):** If a learner is at HSK 3 (either chosen at onboarding or earned by passing the HSK 2 mock) and temporarily moves down to HSK 2 to review basics, should moving *back up* to HSK 3 be free (tracking a `highest_unlocked_level` alongside `hsk_level`), or should moving up *always* require passing the HSK 2 mock / placement test?
2. **Initial level choice at Onboarding vs. level gating:** At onboarding, can a learner freely pick any level up to HSK 7–9 without a placement test (trusting their self-assessment once, then requiring mocks to go higher afterward), or should picking HSK 4+ at onboarding prompt/require a quick placement check so learners don't accidentally bypass the progression rule on day one?
3. **Talk To Me transcript retention window:** `docs/architecture.md` notes Talk To Me transcripts are deleted after a fixed period *(to decide)*. Once that exact duration is chosen (e.g., 24 hours, 7 days, or 30 days), we should replace *"a short retention window"* in `SignIn.dc.html` and `Profile.dc.html`'s Privacy sheets with the exact number of days for EU GDPR clarity.
4. **Magic-link sign-in for existing Google users (account linking):** If a learner originally signed up with Google (`maya@gmail.com`) and later uses the email magic-link fallback with the same address, Supabase automatically links identities by default — confirm we want automatic linking enabled so learners never end up with two separate accounts.
5. **Re-taking the placement test from Profile:** Should there be a cooldown (e.g., once per 7 days) on taking the placement test from `ProfileLevels.dc.html` to jump multiple levels, so learners still feel motivated to pass level mocks rather than repeatedly retrying placement?

## Decisions (product owner, 5 Dec 2026)

These answer the open questions above and override anything that disagrees.

1. **Moving down and back up:** the app stores `highest_unlocked_level`. Returning to any level up to it is free; going above it needs a passed mock or placement test.
2. **High levels at onboarding:** any level can be chosen. From HSK 4 upward the app suggests the placement test, but does not require it.
3. **Talk To Me transcripts:** deleted 7 days after the session. Both privacy sheets say "7 days".
4. **Google and email link with the same address:** one account (Supabase identity linking on a verified email).
5. **Placement re-test from Profile:** at most once every 3 days.

# Simplicity Report: Round 5 (Phase 6)

**Scope:** the 24 screens that phase 6 changed or added, at 390 px, with made-up learner data. By Gemini 4 Neon (`docs/simplicity.md`), 28 December 2026. File names are those of the pictures it was given.

## What was done with it

Coordinator, 28 December 2026.

- **Taken:** the sign-out question has its own heading; one paragraph when the speaking feedback is not available, with a button; one line about unmarked Writing in the mock report; "Try another browser" where one cannot record; no starters while a talk has no connection.
- **Left, because the owner chose them:** "Practice feedback", the privacy text, the starters before the learner's first words, the level list of Change level.
- **Left, small:** the badges of the name step, and contractions (the app writes "cannot").
- **Mistakes of the review:** the pinyin in `r3-390` comes from the test's stand-in, not from the app, and `after-first-level` is the name step.

## Verdict
Core practice screens (`mock-writing`, `talk-feedback`, `speaking-part1`) and two storage-error screens (`device-full`, `storage-blocked`) are clean and fit 390×844 without scroll. The main simplicity debt is in trouble messages—missing next steps, repeated phrasing, and a wrong heading/scary CTA on sign-out confirmation—plus clipped Privacy copy, repetitive level cards, and live-talk topic clutter. Note also two capture/data issues: `after-first-level-390` shows the empty name step (Step 1), not the level picker, and `r3-390` shows mismatched pinyin.

## Load table (worst first)
| Screen | Main action | Text elements | Choices | Scroll | Main issue |
|---|---|---:|---:|---|---|
| `after-privacy-390` | Done | 11 | 2 | Yes | 5 dense bullets (~145 words); last bullet clips behind `Done` |
| `after-profile-390` | Choose row | 18 | 8 | No | `View breakdown` shown open; HSK 4 teaser duplicates `Preview HSK 4` |
| `after-change-level-390` | Pick level | 17 | 3 | No | Check + `Unlocked` + `Open` repeat 3×; dead HSK 4 card repeats footer |
| `after-390-lost` | End | 11 | 4 | No | `The connection is lost` gives no next step; dead talk controls stay visible |
| `sign-out-asked-390` | Cancel / Sign out | 4 | 2 | No | Wrong heading (`Storage is blocked.`); primary `Sign out and delete` scares |
| `after-talk-first-words-390` | Speak / End | 11 | 4 | No | `Or talk about...` adds a 2nd topic while tutor asks a question; overlaps `I'm stuck` |
| `r3-390` | Speak / End | 9 | 4 | No | Same `Or talk about...` clutter (bare `介绍`); pinyin doesn't match Chinese |
| `after-speaking-feedback-not-available-390` | Back to Test Me | 4 | 1 | No | Repeats `not available now` twice; clunky phrasing; plain link not button |
| `after-mock-report-390` | Done | 8 | 2 | No | Unmarked-Writing notice split in two, repeats `marked` 4×, no next step |
| `not-saved-after-390` | OK | 3 | 1 | No | Vague `last change`, passive `could not be sent`, no action to take |
| `after-talk-held-390` | Done | 4 | 1 | No | Stilted passive `No talk can be started just now`; faint bottom `Done` |
| `after-talk-start-390` | Done | 4 | 1 | No | Dead-end `Talk To Me is not available now.` gives no next step |
| `after-cannot-record-390` | Back to Test Me | 3 | 1 | No | Only gives iPhone advice; no next step for non-iPhone browsers |
| `after-390-ended` | Try again | 4 | 1 | No | Repeats offline/connection lost and `again` twice |
| `mock-offline-after-390` | Try again | 12 | 3 | No | Offline line repeats `connection`/`Connect to the internet` (exam rules kept) |
| `after-speaking-feedback-390` | Practise again | 15 | 4 | No | `PRACTICE FEEDBACK` repeats screen title `HSK 3 Speaking feedback` |
| `after-first-name-390` | Continue | 8 | 2 | No | `Edited` badge adds visual noise |
| `after-first-level-390` | Continue (off) | 8 | 1 | No | Mis-captured (shows empty Step 1 name screen); `Required` repeats CTA |
| `mock-not-kept-390` | OK (banner) | 2 | 1 | No | Right as it is (banner copy clear; audio-pause state unclear) |
| `after-talk-feedback-390` | New talk | 14 | 4 | No | Right as it is |
| `after-mock-writing-390` | Done | 12 | 3 | No | Right as it is |
| `storage-blocked-after-390` | Reload | 4 | 2 | No | Right as it is |
| `device-full-390` | Reload | 4 | 2 | No | Right as it is |
| `after-speaking-part1-390` | Play sentence | 5 | 1 | No | Right as it is |

## Proposals worth doing
- **`after-privacy-390` — reword:** Tighten the 5 bullets so all fit above `Done` without clipping:
  `Account: Display name, HSK level and progress. Supabase stores your email (and Google name/photo if used); matching verified emails share one account.` / `Voice: Microphone audio is never stored. Talk To Me transcripts and feedback are deleted after 7 days.` / `AI services: Speech and writing are processed by Anthropic (kept 30 days) and ElevenLabs (kept briefly).` / `This device: A local copy is removed on sign-out.` / `Delete: Deleting your account removes our copy; AI services delete theirs on their own schedule.`
  *Could break:* Privacy/breaker copy checks if exact vendor phrasing is required.
- **`after-profile-390` — behind a tap + cut:** Start `View breakdown` collapsed (Rule 5) and **cut** its inner `Next to unlock: HSK 4 (1,989 words) / Coming later` box (`Preview HSK 4` sits right below).
  *Could break:* Hides HSK 4 word count until `Preview HSK 4` is opened; if `View breakdown` already defaults closed, apply only the cut.
- **`after-change-level-390` — cut + merge:** **Cut** the two `Open` chips; **reword** `Unlocked · tap to switch` → `Tap to switch`; **merge** the locked `HSK 4 1,989 words / Coming later` card into the footer as `HSK 4 and above · Coming later`.
  *Could break:* If the HSK 4 card opens `Preview HSK 4` on tap, learners must use Profile instead.
- **`after-390-lost` — cut + reword:** **Cut** (hide) `Mute`, `I'm stuck`, and `Or talk about...` while disconnected. **Reword** `The connection is lost` → `Connection lost. Tap End to finish and keep your talk.`
  *Could break:* Misleading unless `End` keeps the talk for later feedback (as shown in `after-390-ended`); if auto-reconnect exists, say so instead.
- **`sign-out-asked-390` — reword:** **Reword** heading `Storage is blocked.` → `Sign out?`; body `Changes not sent yet will be deleted from this device.` → `Unsent progress on this device will be lost.`; button `Sign out and delete` → `Sign out anyway` (keep `Cancel` visually primary so `delete` isn't mistaken for `Delete account`).
  *Could break:* Tests targeting the primary button or exact copy; must preserve honesty that unsent local progress is lost.
- **`after-talk-first-words-390` & `r3-390` — behind a tap:** Move `Or talk about...` (and its prompt) **behind a tap** in `I'm stuck` so it doesn't compete with the tutor's live question. (Fix `r3-390` pinyin mismatch separately.)
  *Could break:* One extra tap for learners who want a new topic mid-talk.
- **`after-speaking-feedback-not-available-390` — merge + reword:** **Merge** both paragraphs into: `HSK Speaking is unavailable right now, so this practice ended early. These answers won't be reviewed.` Style `Back to Test Me` as a primary button (matching `after-cannot-record-390`).
  *Could break:* Nothing; preserves honesty that answers won't be reviewed.
- **`after-mock-report-390` — merge + reword:** **Merge** the two Writing notices into one line inside the score card: `Writing couldn't be marked right now. Open this report again later for your total and result.` (If deferred marking does not exist, say `Writing couldn't be marked, so only Listening and Reading are shown.`)
  *Could break:* Honesty if deferred marking isn't supported; spec wording if `yet` is asserted.
- **`not-saved-after-390` — reword:** **Reword** `Your last change could not be saved.` / `This device cannot store it, and it could not be sent.` → `Couldn't save your progress` / `Not saved on this device or online. Check your connection or free up space, then try again.`
  *Could break:* If the flashcard already advanced past `着`, "try again" may need going back one card.
- **`after-talk-held-390` & `after-talk-start-390` — reword:** **Reword** `No talk can be started just now. Try again later.` → `Can't start a talk right now. Try again later.` (or `You've reached today's talk limit. Try again tomorrow.` if caused by a daily limit). **Reword** `Talk To Me is not available now.` → `Talk To Me isn't available right now. Try again later.`
  *Could break:* `Try again later` misleads if Talk To Me is closed indefinitely; only mention a daily limit if true.
- **`after-cannot-record-390` — reword:** **Reword** `This browser cannot record for HSK Speaking. An iPhone needs iOS 18.4 or later.` → `This browser can't record audio for HSK Speaking. Try another browser (iPhone needs iOS 18.4 or later).`
  *Could break:* Keep the iPhone note (all iOS < 18.4 browsers share WebKit) and keep the accessible focus ring.
- **`after-390-ended` & `mock-offline-after-390` — reword:** **Reword** `after-390-ended` → `You're offline. Your talk is still here—reconnect, then tap Try again.` **Reword** `mock-offline-after-390` → `Connect to the internet to download this mock, then tap Try again.`
  *Could break:* Nothing; preserves `still here` honesty and leaves all mock rules untouched.
- **`after-first-name-390`, `after-first-level-390`, `after-speaking-feedback-390` — cut:** **Cut** `Required` and `Edited` badges on the name step; **cut** `PRACTICE FEEDBACK` eyebrow on `after-speaking-feedback-390`.
  *Could break:* Keep `required`/`aria-required` in markup so accessibility is unchanged.

## Could not judge
- **First-time level picker (Step 2 of 2):** `after-first-level-390` captured the empty Step 1 name screen instead.
- **Behind-a-tap views:** `Part breakdown` (`mock-report`), `Score breakdown` (`mock-writing`), `Part-by-part breakdown` (`speaking-feedback`), `I'm stuck` (`talk-*`), and Profile rows (`Preview HSK 4`, `Credits`, `Delete account`).
- **Runtime behavior:** Whether `View breakdown` starts open by default; whether `mock-not-kept` pauses Listening audio (`Playing 1 of 2`); whether `after-390-lost` auto-reconnects; whether `mock-report` retries Writing marking later; whether `talk-held` is a daily limit; and scroll load on feedback screens with many items.

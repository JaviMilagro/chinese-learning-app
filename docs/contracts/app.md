# App contract

How the parts of `app/` meet. `docs/code-standards.md` says what each shared module does; this page says what one section may expect from another. Owner: App core.

## Routes

Each feature exports its routes from `features/<name>/routes.tsx` (Account also from `profileRoutes.tsx`, so that the profile's screens stay out of the first download, which its `routes.tsx` is part of); App core's `routes.tsx` only joins them, so features never edit it: App core adds a section's entry. A section's list of routes is flat, with no nesting, and each path is written in full, starting with the section's one base. A section's screens are fetched when one is first opened, so the first download does not grow with each section: `routes.tsx` names each section once, with that base. An address under that path with no screen leads Home, and if the screens cannot be fetched the app offers a reload. The build stores them with the rest, so they open offline. State that names an item is in the URL, which replaces the prototypes' `readSession` keys. What else another part of the app may use from a feature, it exports from `features/<name>/index.ts`.

These are the only paths another feature may link to. Everything below them is private to its feature.

| Path                                              | Owner        | Linked from                            |
| ------------------------------------------------- | ------------ | -------------------------------------- |
| `/`                                               | App core     | all                                    |
| `/sign-in`, `/onboarding`                         | Account      | App core's sign-in guard               |
| `/profile`, `/profile/levels`, `/profile/preview` | Account      | Home; locked-level notices             |
| `/vocabulary`, `/vocabulary?tab=saved`            | Vocabulary   | Home; "Saved" confirmations            |
| `/writing`, `/writing/review`                     | Writing      | Home; "Added to Writing" confirmations |
| `/listening`                                      | Listening    | Home                                   |
| `/test?tab=quiz\|mock\|speaking`                  | Quizzes      | Home; locked-level notices             |
| `/test/mock/:length`                              | Mock exam    | Test Me hub                            |
| `/test/mock/results/:id`                          | Mock exam    | the mock; Profile                      |
| `/test/mock/results/:id/review`                   | Mock exam    | the mock's results                     |
| `/test/mock/results/:id/writing`                  | Mock exam    | the mock's results                     |
| `/test/speaking`                                  | HSK Speaking | Test Me hub                            |
| `/talk`                                           | Talk To Me   | Home; HSK Speaking                     |

The Test Me hub belongs to Quizzes. Its Mock and Speaking tabs render a component exported by those features and passed in by `routes.tsx`, because features may not import each other.

## Data functions (`app/src/data/`)

The only code that talks to Supabase or the backend. App core writes them; a feature asks for a new one instead of calling Supabase.

**The backend.** `api` (`data/api.ts`) makes the calls of `docs/contracts/api.md` with the learner's token; so far `api.deleteAccount()`. A call for a new route is App core's to add. Its types, what each route takes and gives included, are generated from the server's OpenAPI. A route may have path parameters and a JSON body, and answers nothing, JSON or a file; the generator stops at anything else. After a change to a route, `uv run python ../app/scripts/openapi.py` in `server/`, then `npm run types` in `app/`; CI checks both. Every failure is an `ApiError` with the server's `code` (and `resetsAt` with `cap_reached`); `provider_unavailable` also stands for no connection, no server set (`VITE_API_URL`) and an answer that is not the server's. A call is not queued and is given up after 15 seconds, or after the longer time its function gives it.

| Function                                                                                                                                                      | Does                                                                                                                                | Used by                                      |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------- |
| `useProfile()`                                                                                                                                                | Name, `hskLevel`, `highestUnlockedLevel`, `onboarded`                                                                               | all                                          |
| `setLevel(level)`                                                                                                                                             | Changes the app-wide level                                                                                                          | every level picker                           |
| `signInWithGoogle()`, `sendSignInLink(email)`, `signInProblem(address)`, `codeFailed(address)`                                                                | Sign-in (`data/account.ts`)                                                                                                         | Account                                      |
| `completeOnboarding(name, level)`                                                                                                                             | Name and first level. Needs a connection; not queued                                                                                | Account                                      |
| `useAuthUser()`, `saveName(name)`                                                                                                                             | First name sign-in knows (or `""`) and `google` or `email`; creates or renames the profile. The save needs a connection; not queued | Account                                      |
| `countUnsaved()`, `signOut()`                                                                                                                                 | Signs this device out and removes what it kept; ask for the count first                                                             | Account                                      |
| `noteDeletionAsked(id)`, `wipeLearner(id)`, `sayFarewell(what)`, `currentFarewell()`, `subscribeFarewell(tell)`, `subscribeView(listener)`, `currentUserId()` | Deleting the account (`data/learner.ts`): notes what was asked, removes one learner's copy, and holds what sign-in says once        | Account                                      |
| `useRefused()`, `dismissRefused(ids)`                                                                                                                         | Changes the server refused. The list names each kind once, with one Dismiss for those shown; one that arrives meanwhile is kept     | Account                                      |
| `useReviewItems(kind)`                                                                                                                                        | The learner's items of one kind                                                                                                     | Vocabulary, Writing, Listening, Account      |
| `putReviews(items)`                                                                                                                                           | Stores states computed by `lib/srs`                                                                                                 | Vocabulary, Writing, Listening               |
| `saveWords(words, from)`                                                                                                                                      | "Save to Vocabulary"                                                                                                                | Talk To Me, Quizzes, Mock exam, HSK Speaking |
| `saveCharacters(chars, from)`                                                                                                                                 | "Add to Writing"                                                                                                                    | Quizzes, Mock exam                           |
| `addToRetest(itemIds)`, `clearRetest(itemId)`, `useRetest()`                                                                                                  | The retest list                                                                                                                     | Quizzes, Mock exam                           |
| `saveQuizResult(result)`, `useLatestResult(mode, level)`, `useAskedItems(level)`                                                                              | Results                                                                                                                             | Quizzes, Mock exam, Account                  |
| `api.*`                                                                                                                                                       | Backend calls, generated from OpenAPI                                                                                               | feature that owns the router                 |

**Missed questions.** `useRouting()` (`data/missed.ts`) says which questions are already where `docs/test-me.md` §5.4 sends them (`sent`) and sends the others (`send`), for Quizzes and Mock exam. A screen that offers it calls `useCardLevels(highest)` on opening, so that a tap does not wait for a word list.

**Retest list and results.** `useRetest()` gives `{ itemId, level, addedAt }` for every level, oldest first. `addToRetest(itemIds)` takes the level from the `hskN-` prefix of each id and throws for an id without one; an item already listed keeps its place, and the items of one call have no order among themselves. A clear sent late from one device also removes a miss of that item made after it on another. `saveQuizResult({ id, level, totalItems, correctItems, missed, skills, asked })` stores a finished quiz under the `id`, a UUID, that the screen made with `crypto.randomUUID()` when the quiz started, so that saving it twice stores it once. `useLatestResult(mode, level)` gives the newest result of that mode at that level, or at any level without one, and `null` when there is none; the device holds the newest 100 quizzes and 100 mocks, so a level whose results are all older than those answers `null`. Each is `undefined` until the server's lists have been read once. A result still waiting to be sent counts as newer than every one read, whatever the clocks say; it has the device's time, and afterwards the server's. `asked` is the id of every question the quiz asked; a result stored before it was kept has `null`, and so has a mock. `useAskedItems(level)` gives the ids asked in every stored quiz of that level, each once, over the quizzes the device holds (the newest 100) and those still waiting to be sent: a quiz puts first the questions that are not among them.

**A finished mock.** `submitMock(request)` takes the body of `POST /mock/results` and resolves once it is stored on the device and the hooks show it: it goes through the outbox, with the same `id` on every try. **A mock holds nothing back**, and no order between a mock and other writes is kept. A round of sending is the other writes in their order, then each mock that waits for nothing, once. A mock the server cannot take now is passed by; when nothing comes back at all, the round ends there. The mocks left share one retry, set at the end of a round and doubling up to 5 minutes: a new write starts a round without them, and the connection coming back tries them at once. `useMockResult(id)` is `undefined` until known, `"waiting"` while the mock is still to be sent, `null` when there is no such mock (one the server refused for good is one), and otherwise the row. `markMock(id)` is not queued: it resolves once the marked row is stored and rejects with an `ApiError`, giving up after 100 seconds. `useWritingSubmissions(resultId)` gives `{ itemId, answerText, feedback }` for each Writing answer, `feedback` `null` until marked. `useSatForms(level)` gives the papers of the mocks sat at the level, oldest first: of the newest 100 mocks the device holds, of all levels together, and those still to be sent. `useMockResult` answers `null` for an older one. All are kept on the device, so they are read offline.

**The mock under way.** `useExamSession()` gives `[session, save]`: the learner's one running mock, kept only in their IndexedDB, so signing out wipes it and it works offline. It is plain JSON data of the Mock exam's own, `undefined` until the device is read and `null` when there is none. `save(session | null)` resolves once it is stored and shown. It is the same object until a different one is stored. Two tabs write the same one, and the last write wins.

**One learner per tree.** `App.tsx` keys the app tree by the signed-in user's id, so it remounts when the user changes: no screen keeps one learner's state for the next. A session that cannot be renewed, offline for example, is still signed in: only signing out, or a refresh token the server refuses, ends it.

**Sign-in and sign-out.** The email link signs in only the browser that asked for it (PKCE), and asking again or cancelling Google leaves an earlier link working. Tokens written into an address are ignored and removed from it. Signing out works offline: it ends this device's session, wipes what the device kept for the learner, and tells the server without waiting for it. A wipe cut short, or one that fails, is finished later.

**Guard.** Every path but `/sign-in` needs a signed-in user. A user without onboarding goes to `/onboarding`, since the database refuses their reviews.

**Screens.** Each screen sets `document.title` and moves the focus to its heading; a new message takes the focus too (`ui/focus`). `ScreenHeader` does the first two with its own title, or with `documentTitle` when the title alone does not name the page, so a screen that uses it does not call `useScreenHeading`. The focus moves only on arrival: a title that changes while the learner stays, after a level picker in the header for instance, renames the page and leaves the focus where it is. A screen that shows another item in place, and should be read out again, is keyed by that item. If a part of the app can no longer be fetched, as after a new version, the app says so and offers a reload. A screen keeps typed text in its own state, not in the address: with `BrowserRouter`, a text box bound to the address loses letters. While a screen waits for data it shows `Loading`, which after 10 seconds offers a reload as well. Home's Profile button leads to `/profile`, where signing out is; a section without a screen reads "Coming soon" and is no link; it gets its link when App core adds the section to `routes.tsx` and to `BUILT` in `Home.tsx`, which its builder asks for.

**Offline.** `setLevel`, `putReviews`, `saveWords` and `saveCharacters` go through one outbox in IndexedDB, the retest functions, `saveQuizResult` and `submitMock`: the change shows at once, is kept if the app closes, and is sent in order when the connection returns (a mock aside: A finished mock). A write the server refuses for good is dropped and reported, so it never blocks the ones behind it. Refused for good means, for a mock, the server's `invalid`, `conflict` or `level_locked`; for the rest a 422, a database code of class `21` (one statement named the same row twice), or a 400, 403 or 409 whose database code says the write itself is wrong: `P0001` (what our functions raise, such as `not_onboarded`, `level_locked` or `bad_kind_or_source`), `42501` (not allowed), or class `22` or `23` (a bad value or a broken rule). A write counts as sent only on the answer its database function really gives: 204 for one that returns nothing, 200 with the number of rows for the others, so a login portal's page, or an empty 404 or 200 from a proxy, is retried. A read is a list, and so is the answer to a write straight to a table (the name at onboarding and in Profile, the retest list, a quiz result): 200 or 201 with the rows written, none when they were already there. Everything else is kept and retried: no connection, 401, 404, 429, any other 409 or 5xx, and a 400 or 403 without such a code (the server is behind the app, or a proxy answered). While a retry is waiting, a new write does not start another request (a new mock is sent, as its retry is its own); the connection coming back sends at once. Two open tabs never send at the same time. A write can arrive twice, if the app closes before the answer, so every write must be safe to repeat: every queued insert ignores duplicates on the key that makes the row unique, and no write names the same row twice. A write is only ever sent with the session of the learner who made it; while someone else is signed in, or nobody, it waits. After a write is sent, the rows it touched are read back and replace the ones on the device, so the device holds what the server stored and not what it sent: otherwise a phone whose clock once ran ahead could overwrite a newer review from another device. `put_reviews` also refuses a write made from a copy that was behind (`docs/srs.md`, State per item), and reports nothing: **Every state computed from a stored one says which, in `basedOn`: that state's `lastReviewedAt`** (not the newest one's). `schedule`, `addToReview` and `pullForward` of `lib/srs` set it, so a section writes what they return, a quiz's pull-forward included; a state made any other way sets it itself. After each `put_reviews` the device reads the rows back. Where the stored progress (start, reps, interval, ease, lapses, rating) is not what it sent, it marks that state as not taken, and sends nothing computed from it, waiting or written later, in any tab; the marks stay until signing out. The database refuses for good more than 2,000 items in one `put_reviews` or `save_items` call, a saved word's snapshot over 8,000 bytes and a result's `missed` over 100,000 bytes. Signing out with unsent changes warns first. The outbox belongs to one user and is wiped with their local data.

## Offline start

The build writes a service worker (`app/sw/`); the development server has none. It is registered once a page has loaded, and on that first visit it stores the whole build: the page, the screens, the fonts, the words of HSK 1 to 3 (all three levels because changing level works offline) and the strokes of their 250 handwriting characters (about 7 MB in all). It does so all or nothing (what an install cut short left behind is deleted by the next), and stores the page only as this build's own, not redirected, so an app that has been stored once opens without a connection; a browser that cannot store it, for lack of room for instance, works online as before.

Never stored or answered by it (clips and images are kept by rules of their own): the word lists above level 3, anything on another host, Supabase included, and a sign-in link or a provider's answer (`/sign-in?...`, or any address with `code` or `error`). It holds nothing of the learner's, so signing out leaves it.

**Strokes** (`lib/strokes`). The build puts the strokes of the characters in `data/content/characters/` into one script of its own, taken from `data/strokes/`, so they are stored with the app and nothing is copied into the repository twice. It ships their licence as `/licenses/strokes-ARPHICPL.txt`. Only those characters can be drawn: for any other, `lib/strokes` rejects. There is no `/strokes/` address.

**Licence notices.** The notices of the bundled packages are `/licenses/packages.html`, which Credits links to. The build makes it from the modules of its own code, and adds the four fonts, `vite` and `rolldown`, which ship without being a module of it, and what `app/notices/` holds by hand. A package with no `LICENSE`, `LICENCE` or `COPYING` file with text in it stops the build.

**Mock papers.** The alias `@exams` is `data/content/exams`, which a screen reads with `import.meta.glob("@exams/*.json")`: nothing while the folder is missing or empty, one file of the build for each paper otherwise, stored with the app. Papers above HSK 3 would be built but not stored with the app, as nothing of those levels is (Offline start); none exist yet. Know a paper by its file name; the rest of its key differs between builds. Made-up papers for the browser tests are in the folder named in `app/e2e/papers.ts` (from `app/`), which `playwright.config.ts` gives the test server as `EXAMS_DIR` in `webServer.env`: set for the whole process it would make `knip` fail. Only a build for the stand-in project takes it; any other fails.

**Images.** A file under `assets/images/` is copied to `/images/` (`.webp` only) and is not part of the first download: the worker keeps each one from its first use, and a new version of the app starts over with them only when an image was added, removed or changed.

A new version is downloaded in the background (a file under `/assets/` that did not change is taken from what is stored) while the old one goes on serving, and takes over only once every tab of the app is closed. No page is reloaded and nobody is asked, so an open screen keeps all its stored files, and the outbox is not touched. A reload of the only tab does not count as closing it. No code may call `skipWaiting`.

**What the host must send.** `sw.js` at the root, as JavaScript, with `Cache-Control: no-cache`, or a new version is noticed late. `/` answers 200 itself, not a redirect, or the app is never stored. A missing file under `/assets/` is a 404 that nobody caches for long; the app's page with 200 is refused too, but a cache could go on serving it under that name.

**Turning it off.** `sw.js` must never just be removed from the host: the browser would keep the last version for good. To publish a release without offline start, copy `app/sw/off.js` over `dist/sw.js` after the build. Once every tab of the app is closed, it deletes what was stored, clips too, and removes itself; the learner's own data (IndexedDB, `localStorage`) is not touched. Keep it published until a release with a worker takes its place, since a learner may come back at any time.

## Building a section

What the pilot taught. Vocabulary is the example to read.

- **Routes.** Export `<name>Routes` from `routes.tsx` (a second file, as Account's, only as above). Import your screens nowhere else, or they join the first download.
- **Offline.** Your screens are stored by the build, and so is a content file that they import, and the strokes. An image is kept only once it has been shown. Anything from another host is not stored: ask App core first.
- **Loading.** `useLoaded` and `WhenRead` (`ui/WhenRead`) show `Loading` while a file is read, and what to do when it cannot be.
- **Sessions.** Make the session once, from the rows as first read, and keep it in state, so later writes do not rebuild it. Key it by level. Call `prefetchClips` with all its clips at the start. An address with nothing to practise leads to the hub with `<Navigate replace>`.
- **Writes.** Store an answer as it is made, or once at the end where the spec says so. Write only what `lib/srs` returns (`schedule`, `addToReview`, `pullForward`), so that `basedOn` is set. The second tap of a double tap (`event.detail > 1`) does nothing.
- **Leaving.** `useLeave(fallback)` leads back to where the learner was, or to the hub when the app was opened on that address. A screen that takes another's place in a session starts at its top.
- **Exercises with one right answer.** Try the generated questions by script over the whole word list, and read a sample of a few hundred: a second right answer is the fault the reviews found most. An example sentence explains a word and does not test it, so another word often fits: use sentences written for the exercise.
- **Unit tests.** `setUpShell(name)` (`data/test-shell.ts`), with `fakeSupabase()` and `signIn` (`data/fake-supabase.ts`), stands in for Supabase; its `state` makes it offline, down or refusing. Never the real project. App core adds a new table or function to it.
- **Browser tests.** `signedIn(context, name)` (`e2e/learner.ts`) stands in for Supabase with a profile only: a section whose test needs rows asks App core. `e2e/text.ts` enlarges the text. `e2e/offline.spec.ts` runs the built app.

**Before you ask for a review**

1. Break or delete each rule you added: a test fails.
2. No constant, rule or list is written twice, the service worker included.
3. Every width from 320 px up, not only the round numbers, with long names and text twice its size.
4. Offline, a request that never answers, and a new version published under an open tab.
5. Two devices, or a wrong clock: nothing stored is overwritten by something older.
6. Odd input: spaces, quotes, punctuation, a very long pasted text.
7. A double tap, Back, a reload, and each screen opened by its address.
8. A test of content reads every level's file, not only HSK 1.
9. No test waits for a time: it waits for what the screen shows.
10. Beside the prototype at 390 px, each difference has a reason in a spec, in accessibility or in the real data.
11. The docs, the comments and the pull request say exactly what the code does.

## Recorded audio

A clip's address is `audioUrl(path)` from `lib/audio`, where `path` is what the content file holds. `useAudio()` and `AudioButton` take that address.

A clip is stored on the device from its first use and then plays without a connection; one that has not arrived in 30 seconds is given up. A screen that starts a session calls `prefetchClips(paths)` from `lib/audio` with the session's paths (a `null` is passed over): it fetches them ahead, and does nothing when the browser asks to save data. It never fails; a clip that could not be fetched is fetched when it is played. The stored clips stay across new versions until a clip changes; a release that adds or removes a clip empties the store too. On the very first visit, a clip used before the app has been stored is not kept, and the development server keeps none.

A screen that must have everything before it starts, as a mock, calls `downloadMedia({ audio, images }, onProgress)` from `lib/media` with the paths of the content files (`imageUrl` there is a picture's address). It stores every file, whatever the data saver says, tells `(done, total)` after each, and rejects with a `MediaError` unless all are stored. Its `reason` is `not-fetched` when a file did not come, so asking again may work, and `cannot-keep` when this page stores nothing, though it may reach the files with a connection: no service worker (the development server, a browser without them), one that does not hold the page (a hard reload; one still installing on a first visit is waited for 15 seconds), or no room. Only the built app can store, so a browser test of a download runs that (`e2e/built.ts`).

A clip not yet stored is passed to the player as it arrives, while it is being stored, so its first sound does not wait for the whole file; all who ask for it meanwhile share that one download. One whose size the server does not say is given when it is all there. For whoever builds a seek control: after a seek ahead to a part that has not arrived, a seek back waits too, until the download has got further (about 5 s at 40 kB/s on a long clip).

When a clip cannot be played and the device reports no connection, the app shows "Audio unavailable offline" itself, and the button keeps its failed icon: no section does either. A clip that breaks after it has begun to sound is treated the same: `useAudio()` shows the notice itself and says so with `broken`, which stays false for a clip that had not begun to sound, was stopped or was replaced. `AudioButton` then shows its failed icon. `useAudio()` also says `waiting` while the sound is held until more of the file arrives: say so in a line that does not move the screen. The notice is not seen behind an open sheet or dialog.

`synonymGroups()` from `lib/words` gives the groups of word ids that are never offered as each other's wrong option.

## Levels

- One app-wide level: `profiles.hsk_level`. No section keeps its own.
- Selectable levels are `1 .. min(highestUnlockedLevel, CONTENT_MAX_LEVEL)`. `CONTENT_MAX_LEVEL = 3` in v1.
- Above that, a level is either **locked** (the shared `lockHint`) or **coming later** (above `CONTENT_MAX_LEVEL`, whether or not it is unlocked). "Coming later" has no mock button.
- `LevelPicker` shows a locked row as "Locked", with `lockHint` in the screen's notice after the tap, and the levels that come later as one line.
- Changing level leaves item screens: their URL names an item of the old level, so the picker returns to the section's hub.

## Shared UI

App core builds a component when two features need it. Before the pilot: `ScreenHeader`, `ProgressHeader`, `LevelPicker`, `LevelBadge`, `SegmentedTabs`, `SearchField`, `EmptyState`, `AudioButton`, `WordRow`, `RatingBar`, `RatingPill`, `StatusTag`, `QuizOption`, `Toast`, `Sheet`, `ConfirmDialog`, `Disclosure`, `SectionBackground`, `Button`, `Loading`, `MiZiGrid`, `HubHeader` (the header of a section's hub, with its level picker and the notice for a locked level). Also there: `Reload` and `useStale`, `HeaderRow`, `CloseButton`, `useScreenHeading` and `useMessage` (`ui/focus`), `useSettled` (`ui/press`).

`SectionBackground` draws the page, colours and backdrop of Writing, Vocabulary, Listening, Test Me and Account; any other screen asks App core. HSK Speaking wears the purple of Talk To Me, not `testme`. `section` is `writing`, `vocabulary`, `listening`, `testme` or `account`. On Listening and Test Me, the hub adds `hub`: Listening then draws 听 and Test Me the dot in the target's middle. Account is Home's purple on the plain page and draws nothing behind, except with `art="sign-in"` or `art="onboarding"`. There is one drawing for each section: the rings on the Listening and Test Me hubs are those of their inner screens, a few pixels off the prototypes' hubs, on purpose. Secondary or accent text placed straight on the lower part of these backgrounds, or over the rings, falls under 4.5:1 (to 3.4 on Test Me): there it stands on a card, or the screen is checked as `e2e/looks.spec.ts` checks the showcase.

Moved there from a section once another needed them: `Chips` (one choice of a row of filters: `label` names the group, `options` are `[value, text]` pairs with `null` for a value such as "All", `value` is the picked one and `onPick` is told the one tapped, the current one too; the screen says what a long row does), `useLeave(fallback)` (out of a session: back, or to `fallback` if the app was opened in it), `useNow(data)` (the time that statuses and due dates are told by, taken again when `data` changes, when the app is seen again and when the day turns) and, in `ui/WhenRead`, `useLoaded`, `Loaded` and `WhenRead` (what needs a file read first; `failure` is what is said when it cannot be; `useLoaded`'s `load` must keep its identity, with `useCallback` or outside the component, as a new one starts a new read). `CardLink` is a card of one row: an `icon` (a line icon, which takes `.lineIcon`), a `title` over a `text`, and the arrow. `to` may be left out: the card then leads nowhere and has no arrow. `trailing` stands before the arrow, or below the words where there is no room beside them, and `tone` colours the icon's tile. `className` adds the screen's own look to the card, such as an edge. `Replay` is the arrow that comes round again. `Sentence` (`ui/Sentence`) is Chinese with its pinyin above each word where `pinyin` says so, and the one gap it may have: `filled` is what stands in the gap, `gapPinyin` what is printed over it before that. `.card` and `.cardHead` of `ui/shared.module.css` are a white card and its title over its line of text. A rule that overrides one taken with `composes … from` another file, that one or any other, has a higher specificity than one class: the build puts the files' rules in any order, and the built app can differ from the development server. `ui/styles.test.ts` fails on such a rule. `shownWord`, in `lib/`, shows a stored word from its `itemKey` and `snapshot`, with its card or without one.

A `WordRow` that opens something (`onOpen`) cuts its meaning to one line with an ellipsis, and its accessible name keeps the whole meaning; one that opens nothing shows it whole. With `tinted` it is a pale section fill without a shadow.

`QuizOption` says the result of a marked question to a screen reader, once, so no screen does; the screen marks the right option and the one picked.

A screen shows no toast while a `Sheet` or `ConfirmDialog` is open, as it would be neither seen nor heard. A `ConfirmDialog` whose action takes time is shown as `busy` until it ends.

A `Button` takes one variant:

- `primary`: the one thing the screen is for.
- `secondary`: another way on, such as "Review due words".
- `neutral`: says no or goes back, such as "Already know" or "Cancel".
- `tinted`: does it again or shows more of the same, such as "Play again".
- `ghost`: a quiet link, on white or the light end of a gradient.
- `danger`: removes something for good, or signs out leaving unsent changes behind.

A finished deck turns green when the screen puts `toneVariables(statusTone.mastered)` on an element round its `ProgressHeader`: the count and the bar take the tone.

For a screen that needs less than the default: `SegmentedTabs` with `fill` gives its panel the rest of a phone's screen, and `Disclosure` with `plain` draws no box, only a line on top (a rating breakdown, the feedback of a section).

`HanziWriterBox` with `useHanziWriter(char, options)` is built (Writing). Another section, Quizzes and Mock exam, may expect this of it:

- `mode` is `trace`, over the outline, with a stroke flashed from the second miss on it, or `recall`, from memory. The box's `label` is the screen's, and must not give away what is asked from memory.
- `onCorrect`, `onMistake(stroke, hinted)` and `onComplete` report each stroke, counted from 0. What a screen counts is the screen's: the hook keeps no totals.
- `state` is `loading`, `ready` or `failed`, and `strokes` the outlines once ready. The box shows the loading and the failure itself.
- `restart()` starts the character again, and `animate()` does so after showing the stroke order. Strokes already drawn are then reported again, and the misses behind a hint start over, so a screen that counts hinted strokes keeps their numbers, once each. `reveal()` shows the character and takes no more strokes.
- Only the finger that began a stroke in the box draws it, and a touch the system takes away is not counted.

`WriteChar` (`ui/WriteChar`) is that box with the Clear button and the marking of `docs/test-me.md` §3.2, for Quizzes and Mock exam. `onAnswer` is told the character, or `""` when it took more than two wrong strokes, once the last stroke is drawn; `onClear` when Clear is tapped, after which there is no answer. The quiz sets `answered` (the character stands there, without Clear) and `tellsWrong` (the line that counts the wrong strokes). A mock sets neither: an exam says nothing of right or wrong before the end. It sets `finished` for an item already drawn to the end, right or not, which shows the character with Clear under it; an unfinished drawing is not kept, and the item stays unanswered. Key it by the item.

Built later by the first feature that needs it, inside `ui/` through an App core review:

| Component                                          | Builder    | Next user             |
| -------------------------------------------------- | ---------- | --------------------- |
| `AudioPlayer`, `TranscriptLine`, `useExamPlayback` | Listening  | Mock exam, Talk To Me |
| `RouteButton`                                      | Quizzes    | Mock exam             |
| `SectionTimer`                                     | Mock exam  | HSK Speaking          |
| `NeuralOrb`, `ConversationFeedback`, `MicDenied`   | Talk To Me | HSK Speaking          |

`AudioPlayer` draws the state `useClipPlayer({ clip, lines, plays, question?, examFirst? })` gives: practice, or Exam conditions on `useExamPlayback`.

`useExamPlayback` tells a `phase`: `ready`, `playing`, `quiet`, `interrupted`, `failed` or `done`. A failed clip uses up no play, and a cut-off one goes on where it was, as does one whose file broke after its sound had begun: the next tap goes on from there, or the phase is then `failed`. In the background the plays and the quiet wait. Its six seconds between plays are those of Listening and the Quick Quiz; a mock passes its form's gap as `gapSec` (`docs/test-me.md` §6), and as `done` the plays heard before a reload, which are not given again. The hook's `done` says how many have been heard to their end.

`NeuralOrb` is needed earlier by Home, which uses a still image until Talk To Me delivers it.

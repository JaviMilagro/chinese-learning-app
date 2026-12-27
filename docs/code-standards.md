# Code standards

Every change must meet these rules before it is merged. The code-quality reviewer (`docs/pipeline.md`, step 4) applies the checklist in §5 to every PR. `docs/code-quality-report.md` lists what the prototypes currently break.

## 1. Single sources of truth

Each rule and each piece of data lives in exactly one place, and everything else imports it. If a module below does not exist yet, the first PR that needs it creates it. Nobody writes a local copy "for now".

### Shared logic: `app/src/lib/`

| Module | Owns | Must have tests for |
|---|---|---|
| `levels` | The level list: `id` 1–7 (7 = HSK 7–9), `label` ("HSK 7–9"), cumulative words (`officialCumulativeWords` from the generated `data/hsk/2025/levels.json`; any rounding for display is done by `format`, never stored), handwriting characters per level (`handwritingCharacters` in `levels.json`, counted by `scripts/build_hsk.py`, so that no screen loads `characters.json` for a count), `exam` per level (sections and mini-mock sections, items, minutes, `transferMin`, `listenPlays`, `computerOnly`, pinyin rule, writing minimums, `maxScore`, `passScore`, `official`, `passRatio` derived from them or `null` when there is no pass line, and `speaking`: the HSK Speaking part names and the total minutes, or `null` at HSK 1–2 (the sources give only the total time, so parts carry no minutes); all read from `data/content/exam-formats.json`, built from `docs/test-me.md` §2, `docs/test-me-speaking.md` §3.1 and `docs/account.md` §6), `recommendedHelp` for Talk To Me, and sample words. Functions: `byId` (throws on an unknown id; no silent fallback to another level), `find(id)` (returns `null`; used only for an optional neighbour, such as the level above the top or below the bottom), `prev`, `next`, `levelState(id, highestUnlocked)` (selectable, locked or coming later; above `CONTENT_MAX_LEVEL` is coming later whether or not unlocked), `selectable(profile)`, `passes(exam, total)` (the one pass rule, `null` without a pass line), `canSwitchTo(target, { hskLevel, highestUnlocked })`. The unlock sentence is `format.unlockRule`. "No level selected" is `null`, never `0` or another sentinel id, and a caller checks for `null` before calling `byId` | Level rules 1, 3 and 5 in `docs/architecture.md`; PO decision 1 in `docs/account.md`; that each sample word exists at its level in `data/hsk/2025/`; that each exam's item and minute totals equal the sum of its sections; `byId` throws on 0 and 8; `next(7)` and `prev(1)` are `null`; `passRatio` is `null` for HSK 7–9; `speaking` is `null` at HSK 1–2 |
| `srs` | `docs/srs.md`, all of it: `schedule(state, rating, now)`, `previewIntervals(state)`, `status(state, now)` (new / learning / due / mistake / mastered), `isMastered(state)`, `NEW_STATE`, `addToReview(state, now)`, `pullForward(state, now)`, `requeue(queue, index)`, `writingRating({ recallMistakes, gaveUp, traceNeededHelp })`, `traceNeededHelp`, `listeningRating`, `formatDue(dueAt, now)`, `formatDays(days)` | Every cell of the worked-examples table; round half up; the 180-day cap; ease clamped to 1.3–2.8; lapses counted only after an item was learned; mastered at 21 days; every row of the Writing rating rule; Vocabulary's in-session re-queue (after 3 cards, at most 3 retries, per `docs/vocabulary.md`) |
| `words` | Loading word cards by level and by id from the static files (`docs/contracts/content.md`), and the raw list for the next-level preview. The types are generated from `shared/schemas/` | Lookup by id, including a later sense (`站\|zhàn@3`) and a saved word with no card |
| `characters` | The Writing character list from the generated `characters.json`: `char`, `level`, `strokeCount`; `charactersByLevel(1)` returns the 100 characters that HSK 1 and 2 share; `countHanzi(text)`, the one definition of "a hanzi" for every length rule, using the same range as `scripts/build_hsk.py` | Lookup by level; `strokeCount` matches the stroke file; `countHanzi` ignores punctuation, Latin and spaces and counts a CJK Extension A character |
| `strokes` | `load(char)`, the strokes of one of the 250 handwriting characters, from the build's stroke script (`docs/contracts/app.md`, Offline start). It is used as Hanzi Writer's `charDataLoader` | Every handwriting character loads; any other is refused |
| `pinyin` | `toneless`, `searchKey(word)` (ü → both `v` and `u`), `matches(query, word)` for hanzi, pinyin with or without tones, and English, which includes a card's `gloss`; `ranking(query)` for how well a match does (the hanzi or a whole sense, the whole pinyin, the start of the hanzi or of the pinyin, or a whole word of a meaning, anywhere inside). Both read the query alike: punctuation around it is dropped, an apostrophe or hyphen in front is kept only for an ending such as `'s` or `-ing`, a tone may be a number (`ni3`), and only the first 100 characters are read. A query with no letter, digit or hanzi counts as empty, digits search the English meanings, and notes in square brackets are not searched; `pinyinByRecording(pinyin, recordings)`, a mock question's pinyin split between its recording and its spoken question | 旅游 matches "lvyou", "luyou", "lüyou" and "lǚyóu"; 女 matches "nv"; 选择 matches "xuan ze"; 一路平安 matches "yilupingan" and "yi lu"; uppercase input. Note that NFD strips the diaeresis, so ü must be mapped before stripping marks (`docs/code-quality-report.md` C13) |
| `audio` | One active `HTMLAudioElement`; `play(src, { rate, from })`, `resume`, `seek` and a change of rate; `SLOW_RATE = 0.75` (the owner's choice; every label such as "0.75×" is formatted from it, never typed); `playing` derived from `play`, `pause`, `ended` and `error` events; stop on unmount, after which `play` and `resume` do nothing. `play` resolves to `played`, `blocked` (autoplay refused), `failed` (missing or unplayable file) or `cancelled` (stopped, replaced or unmounted first, or nothing to resume). Exposed through `useAudio()`, which also tells the clip's `position`, `state`, whether its file `broken` half way and whether it is `waiting` for more of it; `useAudio(shown)` gives up a clip that is not the one shown | That only one clip plays at a time; that the state follows the element's events; each result of `play` |
| `format` | `duration(sec)` as m:ss, `count(n)`, `plural(n, word)`, `capitalize(s)`, `rate(r)` for every speed label (`0.75` → "0.75×", `1` → "1×"), `passRule(exam)`, the one set of words for a level's rule (`docs/test-me.md` §7): `label` and `value`, always shown together ("Pass mark" · "180 / 300", "App benchmark" · "180 / 300 (no official pass)", "Result" · "Band only"), `short` ("Pass ≥ 180", "Benchmark ≥ 180", "Band only"), and the gap and met text ("N pts to pass" / "Passed", "N pts to benchmark" / "Benchmark met", "Band estimate"); `scoreOutOf(exam, total)`, including the HSK 7–9 headline (mean section score), which never carries its own "est." (the screen adds "Estimated" once, `docs/simplicity-fix-1.md` rule 3); `examSummary(sections, transferMin)`, the one "N questions · ~M min" line; `unlockRule(exam, next)`, the one unlock sentence for the next locked level; `laterFrom(level)`, the one line for a level without lessons and all above it ("HSK 5 and above · Coming later"); `lockHint(level, highest)`, the one hint for any level that cannot be picked (the unlock sentence for the next locked one, one shared sentence for the locked levels above it, "Coming later" above `CONTENT_MAX_LEVEL`). No screen branches on `official`, `passScore` or `maxScore` to pick its own words | 75 s → "1:15"; 0 s and 1 s; thousands separators; `rate` for 0.75, 0.8 and 1; `passRule`, `scoreOutOf`, `unlockRule` and `lockHint` for HSK 1, 3, 5 and 7–9, including 179 and 180 / 300 and a level coming later |
| `mocks` | `hasMock(level)`: whether the app ships a mock paper of the level, full or mini, told by the file names under `data/content/exams` (`docs/contracts/app.md`, Mock papers); `paperIds(level, length)`, the names of those of a level and length, and `loadForm(formId)`, the paper of that name, undefined if the app has none | A full and a mini paper; a level without one |
| `profile` | `validateDisplayName` (trim, 1–40 characters, at least one of them visible; a tab or line break becomes a space, every other control character is refused), `initialOf(name)` (first visible grapheme in upper case, using `Intl.Segmenter`) | Emoji, CJK names, names that are only spaces or only invisible characters, control characters |
| `config` | Product constants that are not about levels, such as `transcriptRetentionDays = 7` and `CONTENT_MAX_LEVEL = 3`, which must equal `content_max_level()` in the database | That each constant has the value the docs give, and that `CONTENT_MAX_LEVEL` equals `content_max_level()` in `supabase/migrations/` |
| `theme` | Colour, radius and shadow tokens; section colours from `docs/agent-brief.md`; `ratingTone` and `statusTone`, which give each rating and status the same colours in every section; `scoreTone(pct, exam)`, the one rule that colours a score or section bar, with the threshold taken from `exam.passRatio` (never a typed 60) and a neutral tone when `passRatio` is `null`; `verdictTone(passed)` for a pass verdict, which follows the exact score rather than the rounded percentage; `resultTone(exam, total)`, the colour of a result badge (the verdict tone, or neutral when the level has no pass line). `theme` is the only source of colours: at start-up it writes its values as CSS custom properties on the root element, and components use them as `var(--…)` in CSS Modules | `scoreTone` at, just below and just above the pass ratio, and with no pass line; `verdictTone` for 179 and 180 / 300; `resultTone` neutral at HSK 7–9; every value; text colours at 4.5:1 or more |
| `countdown` | `useCountdown(deadline)`: stores the deadline and derives the remaining seconds with `remainingSeconds(deadline, now)` (`max(0, ceil((deadline − now) / 1000))`) on a 1 s tick, and stops ticking at 0; a deadline that is not a finite number throws. `onExpire` from `docs/test-me.md` fires once per deadline in the running app, however many screens use it, and a deadline counts as fired only when a handler ran. `SectionTimer` takes the warning thresholds as props, with one palette: 5:00 and 1:00 for exam sections (`docs/test-me.md`), and the per-item thresholds in `docs/test-me-speaking.md` for HSK Speaking. An exam section's deadline is set once when the section starts and kept in the exam session, so every screen of that section reads the same deadline; a screen never creates its own. A mock cuts a deadline that is further away than its full length, as after the clock is set back (`docs/test-me.md` §6) | Remaining time is right after the tab sleeps; the remaining time is the same after moving to the next screen of a section; `onExpire` fires exactly once; the timer is cleared on unmount |

### Backend and data

- `scripts/build_hsk.py` is the only writer of `data/hsk/2025/`. It emits the per-level word files, `characters.json` and `levels.json`.
  - The frontend `levels` module and the FastAPI backend read the counts from those files. Nobody types them in.
  - The README counts table is generated from them or removed.
- `data/strokes/` is kept as one copy; the build takes the handwriting characters' strokes from it.
- If Python ever needs a rule that TypeScript already implements, such as SRS, it is still implemented once, in one place. The other side uses it through the API. If both sides really must implement it, they both run the same test vectors from `shared/test-vectors/<rule>.json`.

### Shared UI components: `app/src/ui/`

The prototypes already imply these components. Build each one once, before the second screen that needs it.

| Component | Used by (prototype screens) |
|---|---|
| `ScreenHeader` (back button, section label, title, trailing slot) | All screens |
| `ProgressHeader` (step label, n / total, bar) | WritingTrace, WritingRecall, WritingSummary, VocabularyLearn, VocabularyReview, ListeningQuiz, TestMe screens |
| `LevelPicker` (lists the levels up to `CONTENT_MAX_LEVEL`. Only `levels.selectable(profile)`, up to `min(highestUnlockedLevel, CONTENT_MAX_LEVEL)`, can be picked; a locked row reads "HSK 3 · Locked" with a padlock and reports `onLocked(level)`, and the screen's notice then shows `lockHint`. The levels that come later are one line at the end, not a button: "HSK 4 and above · Coming later") | Writing, WritingChoose, Vocabulary, Listening, TestMe, TalkToMe (settings sheet). OnboardingLevel and ProfileLevels show their own lists from the same `levelState` |
| `LevelBadge` | Vocabulary (saved), VocabularyLearn, VocabularyReview, WritingReview, TalkToMeFeedback, ProfilePreview |
| `SegmentedTabs` | Listening, Vocabulary, WritingSummary, TestMe, TestMeWritingFeedback, TalkToMe (English help, settings sheet) |
| `SearchField` | WritingChoose, Vocabulary, ProfilePreview |
| `EmptyState` | WritingChoose, WritingReview, Vocabulary, ProfilePreview |
| `AudioButton` (normal and slow, using `useAudio`; a pill with words, or `compact`, the round one of a list row, or `small`, beside a sentence or an answer; never `compact` and `small`; `Clips` is the normal and slow pair) | WritingTrace, WritingRecall, Vocabulary, VocabularyLearn, VocabularyReview, ListeningQuiz, ListeningReview, TalkToMeLive, TalkToMeFeedback |
| `AudioPlayer` (segments, play/pause, speed, replay line) | ListeningPlayer, ListeningQuiz (mini), TestMeListen |
| `WordRow` (hanzi, pinyin, meaning, optional `badge`, `tags` under the meaning, trailing slot; with `onOpen` the meaning is cut to one line, without it whole; `tinted`: a pale section fill without a shadow, for the list after a session) | Vocabulary, VocabularySummary, ProfilePreview, TalkToMeFeedback, WritingReview, OnboardingLevel |
| `RatingBar`, `RatingPill` | VocabularyReview, VocabularySummary, WritingSummary, WritingReview |
| `StatusTag` / `StatusDot` | WritingChoose, Vocabulary |
| `MiZiGrid` (米字格) | Writing, WritingTrace, WritingRecall, WritingReview, WritingSummary |
| `HanziWriterBox` + `useHanziWriter(char, opts)` | WritingTrace, WritingRecall |
| `SectionTimer` (uses `useCountdown`) | TestMeMock* screens, TestMeSpeaking* screens |
| `useExamPlayback({ clip, question?, plays })` | ListeningPlayer, ListeningQuiz, TestMeMockListenPic, TestMeMockListenText |
| `RouteButton` (`dest`: vocabulary, writing or retest; `sent`) | TestMeQuiz, TestMeResults, TestMeMockResults, TestMeFeedback, TestMeListen, TestMeWritingFeedback |
| `StrokeOrderStrip` | WritingTrace |
| `NeuralOrb` (`size`, `mode`) | Main, TalkToMe, TalkToMeLive, TalkToMeMicDenied, TalkToMeOffline, TestMeSpeaking, TestMeSpeakingQuestions, TestMeSpeakingPicture |
| `TranscriptLine` (speaker, zh, py, en, highlight range) | ListeningPlayer, ListeningReview, TalkToMeLive |
| `QuizOption` (A–D or a bank's letters, a picture in place of the text, correct and wrong states) | ListeningQuiz, TestMe screens |
| `Toast` + `useToast()` | VocabularyLearn, VocabularyReview, TalkToMe, TalkToMeMicDenied, ProfileLevels |
| `Sheet` (`role="dialog"`, `aria-modal="true"`, `aria-label`, a scrim that closes it, a labelled close button, focus returned to the opener; what is in it takes no press that began before it could be read), `ConfirmDialog` | SignIn (privacy), Profile (privacy, sign out, delete), TalkToMe (topics, conversation settings), WritingChoose (filter) |
| `Disclosure` (`label`, optional `count`, `children`): a button at least 44 px tall with `aria-expanded` and `aria-controls`, collapsed by default, one chevron that turns 180° when open, a label that does not change with the state | Profile, TalkToMeLive, TalkToMeFeedback, TestMeSpeakingFeedback, TestMeMockResults, TestMeResults, TestMeWritingFeedback, VocabularyLearn, VocabularySummary, WritingReview, ListeningReview |
| `ConversationFeedback` (Fixes to try, Practise saying these, Grammar used, Save new words; one payload, `docs/talk-to-me.md` §4.3 = `docs/test-me-speaking.md` §2) | TalkToMeFeedback, TestMeSpeakingFeedback |
| `PrivacySheet`, in `features/account` (uses `config.transcriptRetentionDays`) | SignIn, Profile |
| `SectionBackground` | All Writing, Vocabulary, Listening, Test Me and Account screens |
| `Button` (primary, secondary, neutral, tinted, ghost, danger; `docs/contracts/app.md`, Shared UI, says when each) | All screens |

Who builds each component, and which must exist before the pilot, is in `docs/contracts/app.md`.

## 2. Project structure

```
app/                         React PWA (Vite, TypeScript)
  src/
    lib/                     shared logic from §1, each module with a *.test.ts next to it
    ui/                      shared components from §1
    features/
      writing/  vocabulary/  listening/  talk/  testme/  mock/  speaking/  account/
                             screens, hooks and routes.tsx of one section only
    data/                    Supabase and backend calls, offline outbox (docs/contracts/app.md)
    routes.tsx               joins the routes each feature exports
server/                      FastAPI
  app/
    main.py  settings.py     settings read from env; keys never reach the client
    routers/                 planned: account.py, writing.py, mock.py, talk.py, speaking.py
    services/                ElevenLabs, LLM and agent calls
    schemas/                 Pydantic models
  tests/
supabase/migrations/         SQL, including RLS policies; the database contract
scripts/                     build_hsk.py and its tests in scripts/tests/
shared/schemas/              JSON Schema of every content file; the TypeScript types come from it
shared/test-vectors/         JSON cases for any rule tested in both languages
data/                        built data (see data/hsk/README.md)
  content/                   what the app ships (docs/contracts/content.md)
design/                      prototypes: reference only, never imported
docs/
```

Imports point one way:
- `features/*` may import from `ui/`, `lib/` and `data/`.
- `ui/` imports only from `lib/`.
- `app/src/data/` imports only from `lib/` and content or generated types.
- `lib/` imports nothing else from the app; it may read the JSON in the repository's `data/`.
- One feature never imports from another feature. When two features need the same thing, it moves to `ui/` or `lib/`.
- Components are styled with CSS Modules, and colours come from the custom properties that `lib/theme` writes (§1), so hover, focus and media queries need no second copy.

## 3. Tooling (CI runs all of it on every PR)

### Frontend

- **TypeScript:** `"strict": true` plus `noUncheckedIndexedAccess`, `noImplicitOverride` and `noFallthroughCasesInSwitch`. No `any` unless a comment explains why. No `@ts-ignore`; `@ts-expect-error` is allowed only with a reason.
- **Browsers:** the app supports the browsers in Vite's default build target (with Vite 8.4: Chrome and Edge 111, Safari and iOS 16.4), with Firefox from 125 (the target says 114, which lacks `Intl.Segmenter`). Vite adds no polyfills, so code uses only what these have.
- **ESLint:** `typescript-eslint` strict-type-checked, `react-hooks` (exhaustive-deps as an error), `jsx-a11y` (with `control-has-associated-label`; lint does not check inputs, text areas, selects, or buttons and links whose content is a component or an expression, so component tests find each of these by its accessible name), `react/button-has-type`, `import/no-cycle`, and `import/no-restricted-paths` to enforce the import directions in §2.
- **Prettier:** default config, checked in CI.
- **Tests:** Vitest with React Testing Library. Every `lib/` module has 100% line, function, statement and branch coverage, so a module without a test fails.
- **Browser tests:** Playwright, in `app/e2e/`, run with `npm run e2e`: the installed Edge on this computer, Chromium in CI. `E2E_PORT` picks another port when 5199 is taken.
- **`knip`:** fails on unused files, exports and dependencies. Reason for adding it: dead code is the most common problem in the prototypes.
- **`jscpd`:** fails on duplicated blocks over a small threshold. Reason for adding it: "no copy in a second place" has to be checkable.

### Backend and scripts

- **Python:** 3.12.
- **ruff:** used for lint (rules E, F, I, B, UP and SIM) and for formatting.
- **mypy:** `--strict`.
- **pytest.**

### Tests `scripts/build_hsk.py` needs

- `parse_level`: `2（6）`, `1（2）（4）`, `7-9`, and a malformed cell (must raise an error that names the file and row).
- `split_items`: `CL:` parsing, noise filtering and deduplication.
- `norm`.
- Sense selection: 花 skips the surname reading Huā; 血 xiě falls back to all readings; 标识 keeps the "variant of" note.
- Output invariants: `(word, pinyin)` is unique across levels; `level` is an int from 1 to 7; no 2025 entry has empty `meanings`; counts match `levels.json`.
- Idempotence: running the build twice gives identical bytes.

### CI jobs

| Job | Steps |
|---|---|
| `checks` | `npm ci` → `types:check` → `typecheck` → `lint` → `format:check` → `test` → `knip` → `jscpd` → `build` |
| `browser` | In three parts side by side: `npm ci` → the cached Chromium → one third of `e2e` |
| `web` | The required check for the two above: green only when `checks` and every part of `browser` succeeded |
| `server` | `ruff check` → `ruff format --check` → `mypy` → `pytest` |
| `data` | `pytest scripts/tests` → `python scripts/build_hsk.py` → content export and validators → `git status --porcelain data` is empty |
| `database` | Apply the migrations to an empty Postgres → run the schema test (RLS, unlocks, caps, deletion) |

## 4. Rules

1. **Delete, don't comment out.** Git keeps the history. No commented-out code, no unused exports, no `_old` or `v2` files, and no dead CSS.
2. **Extract on the second use.** The PR that would add a second copy of a rule, a constant, a data list or a component extracts it to `lib/` or `ui/` and makes the first copy use it.
3. **No hardcoded product data in components.** Words, levels, counts, intervals, pass marks and clip scripts come from `data/`, the database or `lib/` config. Inline sample data is allowed only in tests and fixtures.
4. **Derive, don't store.** Do not keep in state what can be computed from other state or props. Do not mirror state in instance fields or refs, except for a ref that is synced in an effect for an animation loop.
5. **Clean up every side effect.** Every timer, listener, subscription, audio element and animation frame is released in the effect's cleanup. Do not poll for a library; import it. A countdown stores its deadline and derives what is left; it never decrements state on every tick.
6. **Every rule from `docs/` that the code implements has a test.** The test name or a comment cites the doc and section, for example `// docs/srs.md, Next review`. When a doc changes, the tests change in the same PR.
7. **Docs are edited in place.** When a decision changes a rule, update the sentence that states it. Do not append an override at the end of the file.
8. **No new dependency without a reason in the PR description:** what it does, why the platform or an existing dependency can't do it, and its licence. Pin exact versions in the lockfile.
9. **Small PRs.** Each PR does one thing, usually under about 400 changed lines excluding generated data. Refactors and behaviour changes go in separate PRs.
10. **No designer-only controls in the app.** States such as "empty", "offline" or "muted" are triggered by real events in the app and by fixtures in tests.
11. **Naming.**
    - Use the data's field names (`word`, `pinyin`, `meanings`).
    - A level is always an integer id; the label comes from `levels`.
    - Ratings are `again | hard | good | easy`.
    - Statuses are the `srs.status` enum.
12. **Accessibility from the brief:** tap targets at least 44 px, an `aria-label` on every icon-only button, and `type` on every `<button>`. Colour is never the only sign of a result, a rating or a status: a word, a number or a marker goes with it. Every control has a visible focus ring, decorative movement stops with `prefers-reduced-motion` (an animation the learner starts, such as stroke order, still plays; `ui/base.css` stops every one, so the first such animation brings its own opt-out there), and text is at least 4.5:1.
13. **Secrets** live only in server env vars. The client never receives an ElevenLabs or LLM key.

## 5. Review checklist (applied to every PR)

A PR is merged only if every answer is yes, or the PR explains why an item does not apply.

- [ ] CI is green: types, lint, format, tests, knip, jscpd and the data diff.
- [ ] No logic, constant, data list or component in this diff already exists elsewhere (search for the key literals, such as `'1 day'`, `'HSK '`, `0.75` and `charAt(0)`).
- [ ] Any second use was extracted to `lib/` or `ui/`, and the first copy now imports it.
- [ ] No commented-out code, no unused exports, state, props or CSS, and no leftover TODOs without an issue link.
- [ ] No product data is hardcoded in a component (words, counts, intervals, pass marks, clip text).
- [ ] Each rule from `docs/` touched here has a test that cites the doc, and the doc and the code agree.
- [ ] State is minimal: nothing derivable is stored, and nothing is mirrored.
- [ ] Every timer, listener, audio element and animation frame is cleaned up.
- [ ] Levels use integer ids and get their labels from `levels`. Ratings and statuses use the shared enums.
- [ ] Any new dependency has a stated reason and licence and is pinned.
- [ ] The PR does one thing, and its size is reviewable.
- [ ] Docs changed by the PR were edited in place, with no appended overrides.

## 6. Prototype conventions (`design/*.dc.html`)

The prototypes cannot import, so these rules keep their copies checkable until `app/` exists. The code-quality reviewer checks them on every design round.

1. **Shared units are byte-identical and have one master in the repo.** A unit copied into several screens (the pass-rule block today) is generated from one committed source and re-synced by a committed script: `scripts/passrule.py` holds the cross-section units (the pass-rule block; the HSK `LEVELS`, `levelById`, `findLevel`, `PROFILE_LEVEL` and `HIGHEST_UNLOCKED`; the session handoff `readSession` / `writeSession` / `watchSession`; the SRS rule `srsSchedule`, `previewIntervals`, `formatDue`, `RATING_TONES`; the formatters `fmtDuration`, `fmtRate`, `remainingSeconds`, `plural`, `capitalize`, `countHanzi`; and the audio helpers `playRecorded`, `makeTrack`, `syncTrack`, `scheduleCues`). Never re-declare one of these in a screen or under a section prefix: `--check` fails on a second declaration, and `scripts/units/<section>.js` holds each section's own shared data, such as a catalogue that several of its screens read, one master per unit, each starting with `// @unit NAME` (`python3 scripts/passrule.py design/*.dc.html` to sync, `--check` to fail on drift). A data table copied by hand into a second screen is a finding. A screen gets a unit only if it calls the unit or reads it as a value, never because a local variable has the same name. No local name may shadow a shared unit's name.
2. **Session fixtures stand in for state set by an earlier screen.** Each one is a single top-level constant named after the session field it stands for (`MOCK_LEVEL`, `MOCK_LENGTH`, `DELIVERY_MODE`, `PRIOR_SRS`, `SPEAKING_LEVEL`, `QUIZ_LEVEL`), never `DEFAULT_*`, with the comment `// session fixture: set by <Screen>.dc.html`, and the section spec names it. A value the screen shows comes from the fixture, never typed again in markup. **A choice the learner makes in the canvas is not a fixture: it is handed over.** Every canvas screen keeps its own state, so a screen with a picker or a list (HSK level, clip, topic, word, character, mock length) writes the pick with `writeSession('<section>.<name>', value)` as the learner taps, and every screen after it reads it with `readSession(key)` when it loads and follows `watchSession(key, onChange)` while mounted. The three units are shared (rule 1, in `scripts/passrule.py`); keys are listed in the section's spec. The reader validates what it gets and falls back to the profile level or the section's default when nothing (or nothing valid) was handed over, so a screen opened on its own still renders. A destination never ignores a pick: if the picked level or item has no content, that is a missing-content finding, not a reason to show another level's fixture.
3. **Disclosure.** State `<name>Open: false`, handler `toggle<Name>`, render keys `<name>Open` and `<name>Chevron: open ? 'rotate(180deg)' : 'none'`, one chevron path (`M6 9l6 6 6-6`), a fixed label with an optional count, `aria-expanded` and `aria-controls` on a button at least 44 px tall. The same section uses the same control on every screen that shows it.
4. **Sheet.** `role="dialog"`, `aria-modal="true"`, an `aria-label`, a scrim button and a close button, both labelled.
5. **Removing a visible element removes what fed it**: its render keys, state and handlers, and any data field that no screen and no documented data model reads.
6. **Timer-driven state machines decide in one place.** A cycle driven by `setTimeout` (typing, rotating, auto-advance) has one guard function that takes the state it checks as an argument, and it is started only from `componentDidMount`, from its own timer callbacks, or after a state change has been applied. No method reads `this.state` in the same call stack as a `setState` it depends on, and no parameter is added to work around one stale read while another stays. Every such timer is cleared on unmount and whenever the guard turns false. Checked by running the screen in Node with `setState` deferred until the handler returns. The canvas runtime calls `componentDidUpdate(prevProps)` with no `prevState`, so a screen that reacts to its own state changes keeps the last values it acted on on the instance (as `TalkToMeLive` keeps `lastCycleKey`) and never reads a second argument.
7. **Fixture lookups by id fail loudly.** A lookup of a fixture record by a session id (a topic, a clip, a mock section) returns `null` only for a `null` id, and throws for an unknown one, as `levelById` does. A lookup never falls back to a different record (`X[id] || X.free`). The stated exception is a Talk To Me topic without its own script: the call opens with 小雅's first message for it (or a generic line naming the topic), and its feedback shows the free-chat sample, both documented in `docs/talk-to-me.md`.
8. **Session values are stored as data, not display text.** A fixture for a time, a count or a score is a number (`ELAPSED_SEC = 84`), formatted by the screen's one formatter, never a typed string such as `'01:24'` or `'3m 40s'`.

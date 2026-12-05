# Fix round 1: decisions from the coordinator

The breaker's report is `docs/breaker-report.md`. The coordinator checked it; the decisions below settle every question that touches more than one section. They override anything in your section's spec that disagrees, and you update your spec to match.

## 1. HSK standard: HSK 3.0, 2025 syllabus

- The word lists are in `data/hsk/2025/` (`hsk1.json` … `hsk6.json`, `hsk7-9.json`); read `data/hsk/README.md`. Ignore the breaker's HSK 2.0 levels: check against these files instead.
- Every Chinese word your screens or spec label with an HSK level must be in that level's file or a lower one. Sample content for "HSK N" uses only words from levels 1..N (a level-N item should include at least one word from level N itself). Words not in any list (like 缘分 outside 7-9, or two-word phrases) need a reason or a replacement.
- Level pickers offer **HSK 1, 2, 3, 4, 5, 6 and 7–9** (7–9 is one level in the syllabus).
- When a screen shows how many words a level has, use cumulative counts: HSK 1 = 300, 2 = 500, 3 = 1,000, 4 = 2,000, 5 = 3,600, 6 = 5,400, 7–9 = 11,000.
- Remove any "HSK 2.0" wording from screens and specs.

## 2. Spaced repetition: one shared rule

`docs/srs.md` is the only rule. Every interval shown on a screen must come out of it (its worked examples give ready numbers). Delete the section-specific formulas from your spec and point to `docs/srs.md`.

## 3. Where "send to review" items go

- **Words** (from Talk To Me's feedback, or Test Me questions about a word's meaning or pinyin) go to **Vocabulary**, into a "Saved" list shown on `Vocabulary.dc.html`. A saved word keeps its own HSK badge even if it is above the learner's level, and starts as a new item.
- **Characters** missed in Writing stay in Writing's review list.
- **Sentence/grammar and listening questions** from Test Me go to Test Me's own **"Retest missed"** list.
- Buttons say where the item goes: "Save to Vocabulary" or "Add to Retest", never a vague "Send to Review".

## 4. Talk To Me v1 does not grade tones

The planned speech-to-text cannot hear tones, so v1 makes no claim to. Replace "Tones to work on" with a section that is honest about what the app knows (for example "Practise saying these": words the learner hesitated on, asked for help with, or that the speech recognition did not understand), and remove tone-feedback promises from every screen, the system prompt and the spec. Keep a short note in the spec's open questions that a pronunciation-scoring service could be added later. Any pitch drawing that stays must be phonetically correct: a 3rd tone before a neutral tone is a low "half third" that does not rise.

## 5. Error-state screens are not bugs

`TalkToMeMicDenied` and `TalkToMeOffline` are shown by the app when the microphone is refused or the connection drops; nothing links to them on purpose. Do not add links to them.

## 6. Pinyin rule, clarified

Chinese shown to the learner carries tone-marked pinyin, except where hiding it is the exercise (a quiz prompt, Recall, a hidden transcript). Feedback, explanations, headers and helper text always show it.

## How to work

1. Read `docs/agent-brief.md` again (its rules still apply), this file, `docs/srs.md`, and every finding in `docs/breaker-report.md` that names one of your files.
2. Check each finding against the files before changing anything. Fix those that are right. If one is wrong, leave the file as it is and say why in your reply.
3. Keep your boundaries: only your section's files (`design/<Section>*.dc.html`, `docs/<section>.md`). Do not edit `docs/breaker-report.md`, `docs/srs.md`, this file, `Main.dc.html` or `canvas.json`.
4. Reply with a table: finding number, fixed / rejected, one line on what changed or why not.

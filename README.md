# Chinese Learning App

A mobile app to learn Chinese at any level. The user picks their level (HSK) when they first open the app, and every section adapts to it. Main language of the app: **English**.

## Home

- **Talk To Me** (centre): voice conversation in Chinese with an ElevenLabs agent that understands you, corrects you and tells you what to improve.
- **Writing** (top left): character writing practice.
- **Vocabulary** (top right): word practice.
- **Listening** (bottom left): listening comprehension (audio generated with ElevenLabs).
- **Test Me** (bottom right): quizzes.

## Writing

- **Random** session (5, 10 or 20 characters from the user's level) or **Choose** the characters to practise.
- **Trace**: English meaning + pinyin with audio, stroke-order strip (two rows when there are many strokes), pink character to trace. Every stroke is checked for order and direction.
- **Recall**: English meaning + pinyin only. No character, no outline, no stroke strip.
- **Spaced repetition**: each character comes back sooner or later depending on how it went.

## Folders

- `design/` — the screen designs (Design canvas files: `Main`, `Writing`, `WritingTrace`, `WritingRecall`).
- `data/hsk/` — HSK 3.0 word lists, levels 1–6 and 7–9 (2025 syllabus by default; see `data/hsk/README.md`).
- `data/strokes/` — stroke-order data for 9,574 characters (hanzi-writer-data / Make Me a Hanzi, Arphic Public License).
- `docs/` — notes and decisions. The app is not built yet: `docs/build-plan.md` says who builds what, `docs/coordinator.md` how the build is run, `docs/contracts/` holds the content, backend and app contracts, and `supabase/migrations/` is the database.

## Stack (so far)

- Stroke animation and checking: [Hanzi Writer](https://hanziwriter.org/) (MIT) + `data/strokes/`.
- Voice: ElevenLabs agent (Talk To Me, Listening).

Design canvas: https://claude.ai/artifact/Y85tWwQbLsGJKNts2Bqi71

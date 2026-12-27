# HSK alignment round: brief from the coordinator

Goal: every section becomes **HSK practice**: what a learner at level N does in the app is what the HSK syllabus asks of level N, and what the exam tests. This round also removes the code-quality problems in your files, so the screens get cleaner as they change, not one more layer on top.

Sources, already checked by the coordinator:
- `docs/hsk-curriculum.md`: what each level teaches (topics, can-do goals, grammar, handwriting, textbooks). Section 4 lists requirements per app section (V1–V6, W1–W5, L1–L5, T1–T4, S1–S3). Each section's brief below says which of them apply.
- `docs/hsk-exam-format.md`: how the exam works (used by Test Me; Listening and Talk To Me borrow from it where noted).
- `docs/code-quality-report.md` and `docs/code-standards.md`: findings that name your files, and the rules.

Still in force: `docs/agent-brief.md`, `docs/fix-round-1.md`, `docs/srs.md`.

## 1. Data you must use

All in `data/hsk/2025/` (read `data/hsk/README.md`):

| File | Use it for |
|---|---|
| `hsk1.json` … `hsk6.json`, `hsk7-9.json` | Words, one entry per word and reading, filed at the lowest level. `level` is a number; **HSK 7–9 is `7`**. `alsoInLevels` = levels that add another sense. |
| `characters.json` | Characters: `level` (recognise), `handwriteLevel` (write by hand; HSK 1–2 share one list → `2`; `null` = never handwritten), `strokes`, `readings`, `examples`. |
| `grammar.json` | The 593 grammar points with ids like `G3-012`. Grammar named in a spec or in screen data cites its id. A screen shows the learner the pattern (`把 sentence`, `不但……，而且……`), never the id (`docs/simplicity.md` rule 3). |
| `levels.json` | Per-level counts. |

Sample content for HSK N uses only words from levels 1..N, and at least one item comes from level N itself. A character practised in Writing at level N has `handwriteLevel ≤ N`.

## 2. One way to show levels

Every screen that shows levels uses exactly this list, labels and counts (cumulative words, from the syllabus), and the same field names. The app's screens show one number of words for a level instead, the one progress counts (HSK 2: 497; owner, 27 Dec 2026):

```js
var LEVELS = [
  { level: 1, label: 'HSK 1', words: 300 },
  { level: 2, label: 'HSK 2', words: 500 },
  { level: 3, label: 'HSK 3', words: 1000 },
  { level: 4, label: 'HSK 4', words: 2000 },
  { level: 5, label: 'HSK 5', words: 3600 },
  { level: 6, label: 'HSK 6', words: 5400 },
  { level: 7, label: 'HSK 7–9', words: 11000 }
];
```

The sample learner is at **HSK 3 with `highest_unlocked_level` 3** (`docs/architecture.md`, `docs/account.md`). Pickers show HSK 1–3 as selectable, and HSK 4 and above as coming later (`docs/contracts/app.md`, Levels); a level may offer a read-only preview where the section has one. Never write the level as the text `'7-9'`.

The prototype has no shared imports, so copies of this list are allowed for now, but they must be **identical** to the block above. The real app will have one `levels` module (`docs/code-standards.md`).

## 3. Clean as you change

- Fix every finding in `docs/code-quality-report.md` that names one of your files, or say why it is wrong.
- Remove anything your screen no longer uses: state fields, `renderVals()` keys, handlers, CSS rules, hidden branches, designer-only preview buttons, leftover colours from the old cream palette.
- No interval typed by hand: every review interval shown comes from `docs/srs.md` (worked examples).
- Audio: one behaviour everywhere. A play button shows "Playing…" while the clip plays, the slow speed is **0.75×**, and timers are cleared in `componentWillUnmount`.
- Edit specs in place: when a rule changes, change the sentence that states it. Don't append a contradicting section.

## 4. Per section

### Vocabulary: V1–V6
- Browse by the syllabus **topics** of the learner's level (topic names from `docs/hsk-curriculum.md`), not invented ones.
- New words come in curriculum order: survival/function words first, then topic clusters from concrete to abstract, by frequency within a cluster.
- A word with `alsoInLevels` shows only the senses of the learner's level; the higher sense appears as "New meaning at HSK N" when reached (V3).
- Show only measure words introduced at or below the learner's level (V4). Flag separable verbs (离合词) at HSK 1–3 (V5).
- Spec: how topics and order will be assigned to all 10,940 entries (an AI-tagging job, checked by sampling), and the V6 recognition-coverage plan.

### Writing: W1–W5
- The practice pool is the **handwriting list** (`handwriteLevel`), not every character in the level's words. **遇 is recognition-only** (`handwriteLevel: null`), so it can't stay the sample: replace it with an HSK 3 handwriting character from `characters.json`, embed that character's stroke data exactly as 遇 is embedded today, and use one of its `examples` for the "as in" line.
- HSK 1 is "Starter 100 (shared with HSK 2)", Trace-first (W2).
- Choose mode may add recognition-only characters, badged "Recognition only — not on the handwriting list" (W3). Not in version 1 (`docs/build-plan.md`, Decisions).
- Add practice by shared component and look-alike characters (形近字) for HSK 1–4 (W4); pace benchmarks are optional and never punitive (W5).

### Listening: L1–L5
- Clip types per level as in L1. The three HSK 3 sample clips become 6–8-turn dialogues or short daily-life monologues; check that they still fit levels 1–3.
- Spec: speech rate and length caps per level (L2) and voice realism per level (L3), as settings for ElevenLabs.
- Question types by level as in L5. Listening stays a practice mode (replay and 0.75× allowed); add an optional "Exam conditions" toggle that applies the exam's play rule for the level (twice at HSK 1–3, once from HSK 4, no pause), per `docs/hsk-exam-format.md` §12.3.

### Talk To Me: S1–S3
Talk To Me is a free conversation with a native speaker (product owner, 6 Dec 2026). The syllabus shapes what the partner says, not what the learner has to read or choose before speaking.
- The partner adapts to the learner's level without asking (S2): per level, vocabulary ceiling, turn length, speech rate and register, in the spec. Syllabus topics (S1) are optional suggestions ("Give me a topic"), not a required choice.
- The feedback after a conversation checks the can-do goal and the level's target grammar in the data (S3), and shows the learner plain takeaways: fixes with the corrected Chinese, the grammar as patterns, "Practise saying these" with no tone grading, words to save.

### Test Me: HSK Speaking (moved from Talk To Me, `docs/test-me-speaking.md`)
- An **HSK Speaking practice** mode (the separate speaking test, `docs/hsk-exam-format.md` §8.4), designed for HSK 3: listen & repeat (8 items, 10 s each), describe a picture (5 items, 15 s each), answer 2 questions (prep timer, then 1.5 min each). HSK 1–2 have no speaking test, so the mode says so instead of appearing. Same feedback rules as conversations: can-do and grammar, "Practise saying these", no tone grading and no score presented as official. No audio is stored (`docs/architecture.md`, Privacy).

### Account
- `ProfileLevels` must let the learner move freely to any level up to `highest_unlocked_level`, lock only the levels above it, and show the 3-day wait for a placement retake.
- Apply section 2 to the onboarding and profile level lists.

### Test Me: T1–T4
- The HSK Mock (14 screens) is approved; keep its exam rules.
- Quick Quiz stays a teaching quiz, built around the exam: mix the level's exam item types (`docs/hsk-exam-format.md` §12.2) with the T1 workbook exercise types, following section 5.
- T2: every grammar or sentence item cites its `grammar.json` id in its data; a missed one goes to Retest with a one-line explanation. T3: the routing contract (`docs/fix-round-1.md`). T4: spec the automatic level check (words 1..N, at least one level-N word or grammar point) and make the sample items pass it.
- Fix every finding in `docs/code-quality-report.md` and `docs/code-standards.md` that applies to the TestMe files (the audit skipped them; apply its rules to them yourself).

## 5. The exam is the main thing in mind

Product owner, 5 Dec 2026: in every section, the main thing in mind is the HSK test of the learner's level. This is a direction, not a rule that every question must copy an exam item. A section should still teach in the way that works best (Learn cards, Trace, meaning recall, conversation); what changes is that each section knows which parts of the exam it prepares for, and its practice clearly builds toward them.

- **Map it.** The spec lists, per level, which exam parts the section prepares for (`docs/hsk-exam-format.md` §1–7 and §12.2) and which of its question types train each one. Where the exam has nothing to copy, use the level's workbook exercise types (`docs/hsk-curriculum.md`, "Typical Workbook Exercise Types" and T1).
- **Use exam-shaped questions where they fit naturally**, alongside the section's own teaching questions. A question that does mirror an exam part may show a small chip in this format: `HSK 3 · Listening 2`, `HSK 3 · Reading 2`, `HSK 3 · Writing 1`, `HSK Speaking 3 · Part 2`. The chip is optional; use it where it helps the learner see the link.
- **Exam conventions apply to the exam-shaped questions** (§12.3): Chinese-only options from HSK 3 up, pinyin above printed Chinese at HSK 1–2 and none from HSK 3 (except above a Writing 1 gap), 3 options at HSK 1–3 and 4 from HSK 4, matching banks of 6 with one spare. Teaching questions may keep English and pinyin.
- **Suggestions for the HSK 3 sample** (adopt what fits, say why you skipped the rest):
  - Vocabulary review: add one or two exam-shaped formats, e.g. shared 6-word bank gap-fill (Reading 2) or sentence ↔ reply matching (Reading 1).
  - Writing: a Recall prompt can be a sentence with a gap and the pinyin above it (Writing 1, "write the character"). Optionally a Sentences step: photo + given word → write one sentence (Writing 2), AI-checked and labelled as an estimate.
  - Listening: quiz questions that follow the level's listening parts (dialogue → picture, dialogue or monologue + spoken question + 3 printed options).
  - Talk To Me: scenarios train the can-do goals; HSK Speaking practice trains the speaking test (section 4).
  - Test Me: section 4.
- Don't invent exam facts. If `docs/hsk-exam-format.md` marks something UNVERIFIED, say so in the spec rather than present it as the real exam.

## How to work

1. Read this file, then the sources it names, then your own files.
2. Check every requirement and finding against the files before changing anything. If a requirement is wrong for your section, don't apply it; say why.
3. Boundaries: only your section's `design/<Section>*.dc.html` and `docs/<section>.md`. Do not edit `data/`, `scripts/`, other docs, `Main.dc.html` or `canvas.json`. Don't run git or generate audio.
4. Reply with a table: requirement or finding id → done / rejected → one line on what changed or why.

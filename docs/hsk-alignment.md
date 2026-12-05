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
| `grammar.json` | The 593 grammar points with ids like `G3-012`. Grammar named on a screen or in a spec cites its id. |
| `levels.json` | Per-level counts. |

Sample content for HSK N uses only words from levels 1..N, and at least one item comes from level N itself. A character practised in Writing at level N has `handwriteLevel ≤ N`.

## 2. One way to show levels

Every screen that shows levels uses exactly this list, labels and counts (cumulative words, from the syllabus), and the same field names:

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

The sample learner is at **HSK 3 with `highest_unlocked_level` 3** (`docs/architecture.md`, `docs/account.md`). Pickers show HSK 1–3 as selectable, and HSK 4 and above as locked ("Pass the HSK 3 mock to unlock"); a locked level may offer a read-only preview where the section has one. Never write the level as the text `'7-9'`.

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
- Choose mode may add recognition-only characters, badged "Recognition only — not on the handwriting list" (W3).
- Add practice by shared component and look-alike characters (形近字) for HSK 1–4 (W4); pace benchmarks are optional and never punitive (W5).

### Listening: L1–L5
- Clip types per level as in L1. The three HSK 3 sample clips become 6–8-turn dialogues or short daily-life monologues; check that they still fit levels 1–3.
- Spec: speech rate and length caps per level (L2) and voice realism per level (L3), as settings for ElevenLabs.
- Question types by level as in L5. Listening stays a practice mode (replay and 0.75× allowed); add an optional "Exam conditions" toggle that applies the exam's play rule for the level (twice at HSK 1–3, once from HSK 4, no pause), per `docs/hsk-exam-format.md` §12.3.

### Talk To Me: S1–S3
- The setup screen offers the syllabus scenarios for the learner's level (S1); design the HSK 3 set fully and show that other levels have their own.
- Spec: per level, the agent's vocabulary ceiling, turn length, speech rate and register (S2).
- The feedback screen checks the scenario's **can-do goal** (done / partly / not yet), lists the level's target grammar points the learner used or missed, with their `grammar.json` ids, and keeps "Practise saying these" with no tone grading (S3).
- Spec: note that the new exam has a separate speaking test (HSK Speaking 3–6, `docs/hsk-exam-format.md` §8.4) as a possible future "speaking exam practice" mode. Don't design it now.

### Account
- `ProfileLevels` must let the learner move freely to any level up to `highest_unlocked_level`, lock only the levels above it, and show the 3-day wait for a placement retake.
- Apply section 2 to the onboarding and profile level lists.

### Test Me
Its exam redesign is running now; T1–T4 come in its next round.

## How to work

1. Read this file, then the sources it names, then your own files.
2. Check every requirement and finding against the files before changing anything. If a requirement is wrong for your section, don't apply it; say why.
3. Boundaries: only your section's `design/<Section>*.dc.html` and `docs/<section>.md`. Do not edit `data/`, `scripts/`, other docs, `Main.dc.html` or `canvas.json`. Don't run git or generate audio.
4. Reply with a table: requirement or finding id → done / rejected → one line on what changed or why.

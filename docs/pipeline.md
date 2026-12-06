# Multi-agent design pipeline

How the section designs in this repo are produced.

1. **Section designers** (5 agents, Gemini 4 Neon): one per section (Vocabulary, Test Me, Writing, Listening, Talk To Me). They run in parallel, all reading the shared brief in `docs/agent-brief.md`, and each may only write its own files: `design/<Section>*.dc.html` and `docs/<section>.md`.
2. **Coordinator and reviewer** (Claude Opus 5.5): reviews every output against the brief (format, visual language, correctness of the Chinese content, learning method, edge cases), sends rejected work back to its designer with concrete findings, and wires approved screens into `design/Main.dc.html` and `design/canvas.json`. Only the coordinator touches shared files.
3. **Breaker** (Gemini 4 Neon): receives only work the coordinator approved, and its sole job is to break it: wrong Chinese, dead links, broken states, inconsistencies between sections, flows a real learner would get stuck in. Its findings go back through the coordinator.
   Every round it must also walk the app as a learner would, not only check the screens one by one:
   - **Every choice carries through.** On each screen with a picker or a list (HSK level, topic, clip, word, character, mock length), pick each option, including the non-default ones (HSK 1, HSK 2, the last item), follow every link out, and check that the next screen shows what was picked. A screen that always opens the same fixture (an HSK 3 clip after choosing an HSK 1 one) is a Major finding, even when each screen is correct on its own.
   - **Level consistency.** The level shown in a header, the content's level and the level the learner picked must agree on every screen of a flow.
   - **Every button does something real.** A Listen button with no recording, a link that lands on an unrelated screen, or a control that only changes its own label is a finding.
4. **Code-quality reviewer** (Claude Opus 5.5): checks every change for dead code, duplicated logic and patch-on-patch, against `docs/code-standards.md`. Nothing is merged with a shared rule or piece of data copied into a second place. Findings go back through the coordinator, like the breaker's.
5. **Simplicity reviewer** (Gemini 4 Neon): the only role whose job is to take things away. It reviews every screen for what the learner must read and decide before the main action, and proposes cuts, details behind a tap, merges and rewording, following `docs/simplicity.md`. It reports only; findings go back through the coordinator, who weighs them against the breaker's correctness findings.
6. **Researchers** (Claude Opus 5.5 for the exam format, Gemini 4 Neon for the syllabus and textbooks): web research written to `docs/hsk-exam-format.md` and `docs/hsk-curriculum.md`, checked by the coordinator before any design uses it.
7. **Audio** (ElevenLabs): no agent generates audio on its own. Each spec lists its "Audio needs", and the product owner is asked before anything is voiced.

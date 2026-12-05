# Multi-agent design pipeline

How the section designs in this repo are produced.

1. **Section designers** (5 agents, Gemini 4 Neon): one per section (Vocabulary, Test Me, Writing, Listening, Talk To Me). They run in parallel, all reading the shared brief in `docs/agent-brief.md`, and each may only write its own files: `design/<Section>*.dc.html` and `docs/<section>.md`.
2. **Coordinator and reviewer** (Claude Opus 5.5): reviews every output against the brief (format, visual language, correctness of the Chinese content, learning method, edge cases), sends rejected work back to its designer with concrete findings, and wires approved screens into `design/Main.dc.html` and `design/canvas.json`. Only the coordinator touches shared files.
3. **Breaker** (Gemini 4 Neon): receives only work the coordinator approved, and its sole job is to break it: wrong Chinese, dead links, broken states, inconsistencies between sections, flows a real learner would get stuck in. Its findings go back through the coordinator.
4. **Audio** (ElevenLabs): no agent generates audio on its own. Each spec lists its "Audio needs", and the product owner is asked before anything is voiced.

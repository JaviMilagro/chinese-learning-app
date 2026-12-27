# Pictures

WebP, 1024 px wide at most. The people in them are made up: none is a real person, and none shows
text. Recipe and style: `scripts/pictures/style.txt`. What each picture of a mock paper
and speaking set was to show, so that it can be made again: `scripts/pictures/scenes.json`.

| Folder | What | Made with |
|---|---|---|
| `writing/` | the HSK 3 writing tasks | Antigravity's image generator, 26 December 2026 |
| `exams/` | the mock papers | 15 with Antigravity's image generator, 26–27 December 2026. The rest with ElevenLabs' image tool (model `gemini-3.1-flash-lite-image`, one Antigravity picture as style reference), 27 December 2026, as the product owner allowed |
| `speaking/` | the HSK Speaking set | all five from the ElevenLabs set (model `gemini-3.1-flash-lite-image`, one Antigravity picture as style reference), 27 December 2026. Picture 1 was cropped to remove a drawn border |

The incomplete characters of HSK 2 Writing 1, under `exams/`, are not generated pictures:
`scripts/draw_components.py` draws them from `data/strokes/`.

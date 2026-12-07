# Vocabulary audio: recording brief

You record Vocabulary audio with the ElevenLabs connector and cut it into one clip per line. Work folder:
`data/vocab_gen/audio_work/` (not committed). Clips go to `data/vocab_gen/audio_work/out/<id>.mp4`.

## Rules

- Speech: `creative_generate_speech` with `model_id: "eleven_v4"`, `voice_id: "4AfodMgwXps9oZFhHzoj"` (Yun, the voice of
  every Vocabulary recording), `generations_count: 1`. The prompt is the batch's lines, each text followed by `。` (unless
  it already ends with 。？！), one per line, joined with `\n`, in the batch file's order. Nothing else in the prompt.
- **Never call creative_generate_speech twice for the same batch** (every call is charged). If a call fails, report it;
  do not retry. If a call fails or is refused because the account has no credits left, stop at once and report which
  batches are done and which are not.
- Poll `creative_get_flow_run_status` (flow_id and session_ids from the generate call) until `all_completed`, waiting
  ~10 s between polls. Take `media[0].url` (the plain content.mp3 URL, not `master_url`).
- Cut: `python3 data/vocab_gen/audio_work/cutdp.py "<url>" data/vocab_gen/audio_work/<batch>.json data/vocab_gen/audio_work/out`
  It prints `ok`, or `CHECK: <text> <len> (expected ...)` for lines whose length looks wrong; those clips are written but
  must be re-recorded. Collect every flagged line's `id` and `text` in `data/vocab_gen/audio_work/redo.json`
  (a list of `{id, text}`; keep entries already there).
- Keep a running total of the credits each call reports (`credit_costs`).

## Final reply

Batches recorded and cut, the flagged lines, the credits spent in total, and anything that went wrong.

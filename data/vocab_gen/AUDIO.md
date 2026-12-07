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
- Cut: `python3 scripts/audio_cut.py "<url>" data/vocab_gen/audio_work/<batch>.json data/vocab_gen/audio_work/out`
  (macOS only: it uses `afconvert`; it also needs numpy). It writes `<id>.mp4` per line and `<batch>.cut.json`, and
  prints `ok`, or `CHECK: <text> <len> (expected ...)` for lines whose length looks wrong; those clips are written but
  must be re-recorded. Collect every flagged line's `id` and `text` in `data/vocab_gen/audio_work/redo.json`
  (a list of `{id, text}`; keep entries already there).
- Keep a running total of the credits each call reports (`credit_costs`).

## Final reply

Batches recorded and cut, the flagged lines, the credits spent in total, and anything that went wrong.

## From clips to the app (after recording; not for audio agents)

The cut clips reach the app through two maps in `assets/audio/r11/`, which `scripts/vocab_build.py` reads to write
`VOCAB_AUDIO_SRC`:

- **Clips:** every `data/vocab_gen/audio_work/out/<id>.mp4` is copied to `assets/audio/r11/<id>.mp4`. A re-recorded
  line (`redo*.json`, `vwredo1.json`) keeps its original id, so its clip replaces the first take.
- **`manifest.json`** (clip id → text): the `{id, text}` entries of every batch file in `data/vocab_gen/audio_work/`
  (`vs*.json`, `vw*.json`, `vsay.json` and the redo files), merged in file-name order. No id has two different texts,
  so the order does not change the result:

  ```sh
  python3 -c "import glob, json; m = {}
  for f in sorted(glob.glob('data/vocab_gen/audio_work/*.json')): m.update((x['id'], x['text']) for x in json.load(open(f)))
  json.dump(dict(sorted(m.items())), open('assets/audio/r11/manifest.json', 'w'), ensure_ascii=False, indent=0)"
  ```

- **`blobmap.json`** (clip id → canvas URL): the clips are uploaded to the app's Artifact asset store (Artifact
  publish with `asset: true`, up to 25 files per call). Each upload result gives the asset's `url`
  (`/_blob/<32 hex>`); `blobmap.json` records it under the file's id. It cannot be rebuilt offline: a new upload gives
  new URLs, so re-upload only new or re-recorded clips and add or replace just their entries.

`manifest.json` and `blobmap.json` must have the same ids, one per `.mp4` in the folder.

## Near-duplicate sentences

The example sentences are checked for near-duplicates (sentences that differ by a word or two):
`python3 scripts/vocab_dupes.py` compares every card's full sentence (exBefore + word + exAfter) across
`data/vocab_gen/existing.json` and `data/vocab_gen/out/*.json` with `difflib.SequenceMatcher` and lists each pair with a
ratio of 0.8 or more (exit 1 if any). The 33 pairs the first pass found (4 of them identical sentences) are in
`data/vocab_gen/near_duplicates.json`; the sentence marked `rewrite` in each pair was rewritten, and the script now
finds none.

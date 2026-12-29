# The words of the game Tones

A learner who hears a wrong tone learns it wrong, so `data/content/games/tones.json` holds only
the recordings whose pitch was read and found to have the tone the word card writes.

```
word cards ── tones_pool.py ──▶ the words the rules allow (805)
recordings ── tone_check.py ──▶ checked.json: the pitch of each syllable, by file hash
both ──────── tones_export.py ▶ tones.json, and left_out.md (to record again)
```

Every recording left out, with its numbers, is in
[left_out.md](left_out.md). `scripts/tests/test_tones.py` fails when a recording is new or
changed and not measured, or when either file is not what the script builds. To measure, see
`scripts/tone_check.py`; the other two need no audio tool. No recording is changed or made.

## Which words are allowed

The rules of `docs/vocabulary.md` §5.7. Before any recording is checked they leave, up to HSK 1,
2 and 3, 128/96, 204/179 and 323/482 words of one/two syllables.

## How a recording is judged

All 805 clips are one voice (Yun). Heights are on her own range: the 5th to the 95th percentile
of all the pitch read in these clips. A forced aligner (torchaudio MMS_FA) places the start of the
second syllable; before a syllable written from a vowel, which it hears late (可爱), the start goes
back to where the voice restarts. Each syllable's contour is kept as ten points.

| | First measure | Second measure |
|---|---|---|
| Pitch | Praat, cross-correlation | Praat, subharmonic summation (reads the spectrum) |
| Judge | distance to the median shape of that tone, in that place, beside that neighbour | the textbook description of each tone; it learns nothing from the clips |

- **clear:** the first is near the tone's usual shape and clearly nearer than to any other, and
  the second accepts the tone.
- **settled:** the first leans to the tone without being sure, and the second finds that tone and
  no other.
- **other:** both find the same other tone. It is a reason to listen, not proof of a wrong clip.
- **doubtful:** everything else, including a syllable with too little pitch to read.

Only clear and settled are used; a two-syllable word needs both its syllables.

A second tone that the textbook reading also takes for a third is not clear unless it rises by 0.29
of the range within 12 dB of the syllable's loudest point: a rise in the fading tail alone is hardly
heard (变成, 中学, 坚持 rise 0.17 to 0.27 there; the other such words that are clear rise 0.31 or
more). The limit was set on those clips after a second review.

The speaker's range and the tone shapes are taken from all the measured clips together. Recording
some words again can therefore move words whose sound did not change: read the difference in
`tones.json` after measuring.

**Thresholds** (`tones_judge.py`) were set on the 1,084 syllables that the textbook reading alone
gives their written tone and no other. Their distance to that tone's shape has a median of 0.08
and a 90th percentile of 0.20 (limit 0.22); 1,015 are nearer to it than to any other tone by the
margin asked for, 0.05. The result depends little on them: a distance limit from 0.18 to 0.30 and
a margin from 0 to 0.10 move the list between 594 and 602 words.

The textbook constants (in `textbook()`) were set by hand from each tone's description on the
0 to 1 height scale; the two cases named under "What it has not had" came from the pitch plots.
Moving any one constant by 0.05 either way gives 584 to 602 words.

## How sure it is

- **A wrong tone that would pass.** Each syllable was judged again as if its card wrote each of
  the other tones. It passed 41 times in 3,717 (1.1%): 0 of 969 for one-syllable words, 0 of 1,392
  for a first syllable, **41 of 1,356 (3.0%) for a second syllable**, mostly a low fall read as a
  third tone or the other way round. So second syllables are the weak place.
- **Against earlier hand checks.** Of 15 clips whose tone someone had looked at before (the notes
  of `scripts/audio/checked.json` and `assets/audio/README.md`), 14 pass; 哪 is doubtful.
- **What it has not had.** No person has listened. The figures above are not an error rate
  against a native ear. The method was corrected while it was built, after looking at pitch
  plots: the pitch tracker (Praat's usual one lost most of a fast fall), the lowered fourth tone
  after a fourth, and a second tone that starts on the way down from the tone before; and, after a second review, the
  late start of a syllable written from a vowel and the second tone that rises only as it fades.
- **Left out is not proved wrong.** Many are second syllables said light, low and short, as
  speech often says them (夏天, 这边), against a card that writes a full tone. Others are thirds
  too creaky to read.

## Tools

Listed in `requirements.txt`; CI installs none of them and the app ships none. The aligner's model
weights are CC BY-NC 4.0: they only place syllable boundaries here, on this computer.

# The cuts of Build the sentence

`hsk<N>.txt` is written by hand, `hsk<N>.read.json` by `scripts/sentences_read.py`, and
`data/content/games/sentences/hsk<N>.json` by `scripts/sentences_build.py`. Change a cut, then run
the reader (it asks only about what changed), then the build.

## A line

```
011 不 = Who:我 When:今天 Can:不想 Does:上班 % want-first | 1023
239 生病 = Who:小明 Does:生病了 // When:今天 Not:没有 Does:来上课 % le-end@Why, not-before@So
035 现在 drop: only two parts
```

- The number is the sentence's id (`hsk1-s-011`). It is never reused or given to another sentence.
- The word is the card whose recorded example is cut (`@<itemId>` for an `order_words` quiz item).
- Tiles are `Role:text`, in the order of the sentence; they spell it, without punctuation. Pinyin is
  taken from the sentence's own pinyin. Roles: the keys of `ROLES` in `sentences_build.py`.
- `//` separates two clauses. After `%` comes one why-line of `rules.json` per clause, with
  `@label` when there are two.
- Each `| 1023` is one more neutral order, as tile indexes from 0.
- `| +23401` is a right order a review settled: it is written though the second reader did not call
  it neutral. `| ~0132` is a spoken order a review listed, which the rule below does not make.
- `| no 两个包子: <reason>` says that this part is odd in front as the topic (see below).
- A sentence is dropped when it has fewer than three parts.
- A level starts at a step of its own (HSK 2 at step 2, HSK 3 at step 3). A cut that is easier than
  that is kept here, but it is not asked about and not written.
- `released.json` keeps the word and the text of every id that was written: no id may change its
  sentence, so a changed example takes a new number.

## New sentences

`hsk<N>.new.txt` holds the sentences written for the game, one a line:

```
1001 | 我和妈妈下午去超市买水果。 | wǒ hé māma xiàwǔ qù chāoshì mǎi shuǐguǒ | In the afternoon …
```

Each is cut in `hsk<N>.txt` as `1001 +1001 = …`. The number is written, not counted, so it starts at
1001 and no line above it can change it. They have no word card and no recording. The build refuses
one that is anywhere in the app's content already.

A new sentence that the second reader has not been asked about, and that was never written, waits:
the build leaves it out and says how many there are. `python scripts/sentences_build.py --waiting N`
prints them as their writer has them. `content_check`'s rules are tried on them by a test, so
running the reader and then the build is all that is left to do.

## Right orders

`orders` in the content are the neutral written sentences a teacher would offer: listed here and
called neutral by the second reader too. The reader first lists orders without seeing these, then
judges every one-tile move and swap. `python scripts/sentences_build.py --variants N` prints where
the two differ: settle each, by adding the order here if it is right.

`spoken` orders are not written by hand. The build makes them, the same way for every sentence, from
the right ones: one part goes to the front of its clause (after a greeting or a link) as the topic.
The part is

- a place said before the verb, where another part stands behind the verb;
- a destination (`To:`); or
- the thing the action is done to, with the words saying whose or which, unless the verb is 有 or
  是 or a number or amount belongs to it.

A question word that asks (the sentence ends in ？) never goes in front. A clause takes one topic.
Nor does a part that a measure word of its verb counts (换个 新的), one that goes on to do the next
thing (看到 孩子们 玩), or one that would leave who does it alone behind the verb.

The build also refuses a `Link` tile that is more than linking words, a `When` tile that names no
time, and a spoken order that starts with an amount.

Where a spoken order is odd in its sentence, the cut says so with `| no <part>: <reason>`. Every
other order is wrong.

## Moves reviews keep finding

`python scripts/sentences_build.py --moves N` prints, by the labels, every order that is in neither
list and that moves the person before or after the time, the place or 因为, 虽然, 如果; the time
before or after the place; either before or after 想 and the like; or the person of one clause into
the other, which has none. A time is not moved behind 就, nor behind the 要 of 要 … 了. Decide each
order of a new batch: a right one (`| +…`), a spoken one (`| ~…`), or not Chinese (leave it).

The build refuses a tile ending 的时候 or 以后 that is not `When`, a 比 … tile that is not `Than`,
and a 正在 tile that is not `How`.

## Recordings

A sentence cut from a card has the card's recording. One written for the game is recorded to
`assets/audio/games/<id>.mp4`, with `"<id>": "<the sentence>"` in `assets/audio/games/manifest.json`;
the build then sets `audio`, and refuses a line that is not the sentence. The script that records
them is a change of its own.

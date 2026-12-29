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
- Each `| 1023` is one more neutral order, as tile indexes from 0; `| ~ 2013` is a spoken one;
  `| x 3012` is one that is plainly wrong although the second reader accepted it.
- A sentence is dropped when it has fewer than three parts.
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

## Right orders

`orders` in the content are the neutral written sentences a teacher would offer: listed here and
called neutral by the second reader too. `spoken` are all others that either of the two accepts:
object first, a part added at the end, or any doubt. The reader first lists orders without seeing
these, then judges every one-tile move and swap. `python scripts/sentences_build.py --variants N`
prints where the two differ: check it, to treat equal shapes alike.

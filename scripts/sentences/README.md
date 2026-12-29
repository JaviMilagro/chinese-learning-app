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
- Each `| 1023` is one more right order, as tile indexes from 0. `| en: …` replaces the English.
- A sentence is dropped when it has fewer than three parts, or when a doubt about an order stays.

## Right orders

An order counts only when the writer and the second reader both accept it. The reader first lists
the orders without seeing the writer's, then judges every one-tile move and swap. Where they
differ, the build fails until the tiles are glued, the English is made exact or the sentence is
dropped. `python scripts/sentences_build.py --variants N` prints where they differ.

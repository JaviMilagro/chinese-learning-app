# The cuts of Build the sentence

`hsk<N>.txt` is written by hand, `hsk<N>.read.json` by `scripts/sentences_read.py`, and
`data/content/games/sentences/hsk<N>.json` by `scripts/sentences_build.py`. Change a cut, then run
the reader (it asks only about what changed), then the build.

The second reader is a model other than the writer: `python scripts/sentences_read.py LEVEL MODEL JOBS`
asks a `claude-…` model through `claude -p` and any other through `agy`, in a new conversation that
sees only the prompt. `read.json` keeps the model of each sentence. With no MODEL named, a sentence is
judged by the model that listed it, and a new one is asked with the default, `claude-opus-5-6`.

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
  `~` also marks a spoken order that the build does make but the test of the shipped orders does
  not know: in `hsk2` 1161, `~1234056` has 篮球 in front of 我妹妹, who has moved into its clause.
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
1001 and no line above it can change it. They have no word card; their recordings are made by
`audio_sentences.py` (below). The build refuses
one that is anywhere in the app's content already.

A new sentence that the second reader has not been asked about, and that was never written, waits:
the build leaves it out and says how many there are. `python scripts/sentences_build.py --waiting N`
prints them as their writer has them. `content_check`'s rules are tried on them by a test.

To finish: run `sentences_read.py`, settle where the reader differs, run the build and add the counts
to `content_check.py`. Then change the first line of `hsk<N>.new.txt`, which says that the
sentences wait for a second reader. `waiting.json` is left with no entry.

## Right orders

`orders` in the content are the neutral written sentences a teacher would offer: listed here and
called neutral by the second reader too. The reader first lists orders without seeing these, then
judges every one-tile move and swap. `python scripts/sentences_build.py --variants N` prints where
the two differ: settle each, by adding the order here if it is right.

The build makes `spoken` orders, the same way for every sentence, from the right ones: one part goes
to the front of its clause (after a greeting or a link) as the topic. The part is

- a place said before the verb, where another part stands behind the verb;
- a destination (`To:`); or
- the thing the action is done to, with the words saying whose or which, unless the verb is 有 or
  是 or a number or amount belongs to it.

A question word that asks (the sentence ends in ？) never goes in front. A clause takes one topic.
Nor does a part that a measure word of its verb counts (换个 新的), one that goes on to do the next
thing (看到 孩子们 玩), or one that would leave who does it alone behind the verb.

The build also refuses a `Link` tile that is more than linking words, a `When` tile that names no
time, and a spoken order that starts with an amount.

Where a spoken order is odd in its sentence, the cut says so with `| no <part>: <reason>`; a review
lists with `| ~…` a spoken order that the build does not make. Every other order is wrong.

## Which list, by shape

The rule of `docs/vocabulary.md` §5.7, for every level and every new batch:

- **Right** (`| +…` where the reader does not have it):
  - the time, or the time and then the place, before the person; the person before or after 因为,
    虽然, 如果 or 只要; the person and then the time before 因为 or 虽然, where only one time stands
    there; the person named in only one of the two clauses, whichever, where both have the same
    person; the time before 想, 打算 or 都要;
  - 给 and who, before the verb or behind what is handed over or sent (给我买了书, 买了书给我,
    打了两次电话给你);
  - two things said side by side, in either order, where the English gives none (一边 … 一边 …,
    又唱又跳, 多走路多休息, 大得多也安静得多);
  - 已经 before or behind the place; a 比 part before the first verb or before the 得 one
    (开车比妈妈开得快, 比妈妈开车开得快);
  - a reminder before or behind the occasion it is for (记得出门穿雨衣, 出门记得穿雨衣); 要 before
    the action that takes the time or before the time (坐车要一个小时, 要坐车一个小时); what
    one has a view of, before or behind 觉得 (妹妹觉得学跳舞很有意思, 妹妹学跳舞觉得很有意思).
- **Spoken** (`| ~…`):
  - place, then time, then person; the time after 想, 打算 or 都要; a time that asks, before the
    person; two times stacked before 因为 or 虽然; any part put in front for stress;
  - a suggestion, request or reason said second (see **Neither** for where it cannot be);
  - an activity said first as the topic, in front of every right order (做饭我哥哥做得比我姐姐
    好多了, 开车我爸爸开得比妈妈快);
  - 已经 between the verb and the length of time (住了已经两个星期了);
  - 给 and who behind something done for them (做早饭给我们, 唱歌给我和姐姐, 介绍 … 给你);
  - the time behind a verb of liking or not forgetting (喜欢, 别忘了), as behind 想;
  - 都 behind 给 and who (我给你都拿过来了).
- **Neither**:
  - a time taken away from its 就 or 才; a time behind 就, or inside 要 … 了;
  - a clause whose missing person the reader would take for someone else, and a 说 moved behind
    a 他 it covers (他很忙哥哥说 …);
  - anything moved behind its verb (已经 before a length of time is the one exception), and a
    part moved to the very end as an afterthought (… 很方便现在);
  - two clauses the other way round where a linking word forbids it: 如果 or 虽然 said second;
    但是, 所以, 就 or 还是 said first.
- A time does not cross 让 or 叫: before it, it is the time of the asking. Where one order of the
  two is right (老师每天让我们读), a review lists it for that sentence alone.

What the third reader said of each order it was asked about is in `judge.json`, with its model and
its prompt: A written, B spoken, C another meaning, D not Chinese.

- **An order rated A is accepted.** It is Right where a shape above says so and the sentence does
  not have six, else Spoken, which has no limit. It stays out only where it is a **Neither** shape,
  named under `left_out` (`"Neither: …"`).
- A listed order rated C or D is named under `overruled`, with why.
- An answer about an order that the tiles can no longer make (the cut has since joined them) says
  nothing about the game. Where the answers of one sentence grow too many, join tiles.

A test holds the built files to both.

A sentence holds six right orders at most. Where the shapes give more, join tiles (the person with
what is said of them, the day with the time, the place with what is done there). Where no join
keeps them all, the less usual of two that are alike is listed as spoken.

`python scripts/sentences_moves.py` prints, for the sentences waiting for the second reader, the
orders in neither list that a few moves give; with ids (`hsk2-s-157`), for those sentences. It does
not say which list one belongs in: decide each by the rule, and leave what is neither.

The build refuses a tile ending 的时候 or 以后 that is not `When`, a 比 … tile that is not `Than`,
and a 正在 tile that is not `How`.

`waiting.json` is written by the build: the sentences waiting for the second reader, with both
lists, as their writer has them. A test holds it to the cuts, so a changed line shows there.

## Recordings

A sentence cut from a card has the card's recording. The others (those written for the game and
those from `order_words` quiz items) are recorded by `scripts/audio_sentences.py`:

```
python scripts/audio_sentences.py TAKES --plan [ID ...]            what a run would spend
python scripts/audio_sentences.py TAKES --limit CREDITS [ID ...]   record and release
```

It takes every sentence whose `audio` is null, or the ids named. The takes folder, the saved takes,
the two listening models, `picks.json`, `--retake`, the price and the one run at a time are those of
`scripts/audio_clips.py`. **Yun** reads the sentence as written, as the cards' examples are read: no
tag, and no slowing (`PACE` in the script is the one setting; the takes are kept, so for another pace
set it, empty `assets/audio/games/` and run again, which costs nothing).

A run first builds the game's files from what is there, so a run that was broken off is finished by
the same command, and it removes each recording and manifest line that no sentence names any more (a
changed or removed sentence). `scripts/content_check.py` names one that is left.

A release writes `assets/audio/games/<id>.mp4` and `"<id>": "<the sentence>"` in
`assets/audio/games/manifest.json`, builds the game's files and checks them. The build sets `audio`
only where the file is there and the manifest says the sentence's present text, punctuation
included: a changed text gives null again, and the next run records it. A text the models do not
hear as written stays without `audio` and is listed.

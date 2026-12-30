"""Assemble data/content/games/sentences/ from the cuts of scripts/sentences/ and the word cards.

usage: python scripts/sentences_build.py              write hsk<N>.json for every level with cuts
       python scripts/sentences_build.py --sources N  the sentences of level N still to be cut
       python scripts/sentences_build.py --variants N where the second reader and the writer differ
       python scripts/sentences_build.py --waiting N  the new sentences no second reader has read
       (exit 1 on any error)

docs: the cut format and the two lists of orders are in scripts/sentences/README.md. `orders` are
the neutral written ones that the writer (the cut file) and the second reader (hsk<N>.read.json,
from sentences_read.py) both accept. `spoken` are made from those by one shape only: a place or the
thing the action is done to, put in front as the topic; the writer marks where that is odd, with
the reason. Every other order is wrong. Nothing is written for a sentence the reader has not been
asked about: a new sentence without an id yet waits, left out, and any other is an error.
An order a review settled is written whatever the reader said of it.
hsk<N>.new.txt holds the sentences written for the game, under numbers of their own.
released.json keeps the word and text of every id ever written, so that no id changes its sentence.
"""

import json
import re
import sys
from collections.abc import Iterable, Sequence
from pathlib import Path
from typing import Any, NamedTuple

import vocab_check as V
from console import utf8_output
from content_check import PLAYED, read, step_for
from items_check import GAP
from paper_check import _filled as filled

ROOT = Path(__file__).resolve().parent.parent
CUTS = ROOT / "scripts" / "sentences"
CONTENT = ROOT / "data" / "content"
OUT = CONTENT / "games" / "sentences"
ASSETS = ROOT / "assets"

ROLES = {
    "Who": "Who", "When": "When", "Where": "Where", "With": "With whom", "How": "How",
    "Does": "Does", "Goes": "Goes", "Happens": "Happens", "Is": "Is", "Not": "Not",
    "Can": "Want/can", "What": "What", "To": "Where to", "Long": "How long",
    "Often": "How often", "Much": "How much", "Link": "Link", "Still": "Still",
    "Also": "Also", "Ba": "把 + thing", "Bei": "被 + who", "Than": "Than", "End": "Ending",
    "Call": "Call", "For": "To whom", "Aim": "What for", "About": "To what",
    "Whose": "Whose", "Which": "Which",
}  # fmt: skip
MAX_ORDERS = 6
# a level starts at this step (docs/vocabulary.md §5.7), so what is easier is never played there
FIRST_PLAYED = {1: 1, 2: 2, 3: 3}
VERBS = {"Does", "Goes", "Happens", "Is"}
# a question word is no topic, and 有 and 是 do nothing to what follows them
ASKING = ("什么", "谁", "哪", "几", "多少")
NO_ACTION = ("有", "是")
OPENERS = {"Link", "Call"}  # these stay in front of a topic
BOUND = {"Whose", "Which", "How much"}  # what follows one of these cannot leave it
# the measure words of the syllabus (data/hsk/2025/grammar.json) and the common ones it leaves out
MEASURES = (
    "公斤|屋子|桌子|部分|本|个|家|口|块|件|只|元|杯|日|号|岁|点|分|年|天|条|位|间|名|包|次|把|双|张|种|层|封|页|辆|节|所|班|段|头|"
    "句|斤|角|毛|刻|米|碗|盘|回|遍|声|打|袋|棵|台|幅|脸|手|盒|场|顿|趟|册|朵|届|颗|匹|行|架|群|支|根|批|束|副|集|周|眼|串|滴|枝|"
    "扇|卷|番|若|重|截|缕|码|枚|摊|丸|则|幢|宗|通|人|门|堂|瓶|罐|壶|桶|箱|车|盆|勺|片|株|丛|套|对|份|项|类|首|篇|部|面|艘|列|任|"
    "期|户|道|顶|床|盏|些|下"
)
# a number with its measure word, or another amount, inside a tile
AMOUNT = re.compile(
    f"(?:很|太|好|许|那么|这么)多|不少|[〇零一二两三四五六七八九十百千万几半][多来]?(?:{MEASURES})"
)
# a verb that ends in a measure word (换个, 喝点): what follows it is counted by it
COUNTING = re.compile("(?:个|点|些|件|条|张|本|杯|碗|瓶|双|只|次)$")
# what a Link tile may be: linking words and nothing else, or a frame round its own words
LINKING = re.compile(
    "(?:因为|所以|虽然|但是|可是|不过|只是|如果|要是|的话|只要|只有|才能|不但|而且|然后|还是|或者|一边|看来|直到|比如|当然|其实|好像|越来越|"
    "但|或|和|又|就要|就|才|要|也|都|还|再|先|越)+|(?:除了|比如|像).+|在.+中"
)
# what a When tile must hold one of
TIME = re.compile(
    "天|年|月|日|点|时|早|晚|午|周|星期|学期|现在|最近|刚才|过去|从小|以前|以后|后来|前|后$|候|夏|冬|春|秋|季|节|假|分钟|次|马上|"
    "先|完|课|放学|下班|会儿"
)


class Source(NamedTuple):
    """A sentence there is to cut."""

    key: str  # the card's word, the quiz item's id behind @, or a new sentence's number behind +
    hanzi: str  # without punctuation
    text: str  # as written
    pinyin: str
    english: str
    word_id: str | None
    audio: str | None


class Tile(NamedTuple):
    hanzi: str
    pinyin: str
    role: str
    clause: int


class Cut(NamedTuple):
    number: int
    key: str
    tiles: list[Tile]  # in the order of the source sentence
    orders: list[tuple[int, ...]]  # the neutral orders the writer accepts, the source's first
    kept_back: dict[int, str]  # tiles that would be odd in front, and why
    rules: list[tuple[str, str | None]]  # (ruleId, label) of each clause
    source: Source
    settled: tuple[tuple[int, ...], ...] = ()  # right orders a review settled, after the reader
    heard: tuple[tuple[int, ...], ...] = ()  # spoken orders a review listed


def hanzi_of(text: str) -> str:
    return "".join(V.HAN.findall(text))


NEW_FROM = 1001  # numbers below are the places of the recorded examples and quiz items


def texts(value: Any) -> Iterable[str]:
    """Every string of a content file."""
    if isinstance(value, str):
        yield value
    elif isinstance(value, dict | list):
        for item in value.values() if isinstance(value, dict) else value:
            yield from texts(item)


def in_app(content: Path) -> str:
    """The hanzi of everything the app says, the games apart. What is stored in parts is joined
    first: a card's example, a character card's sentence, an order_words answer, a gapped item."""
    found = []
    for path in content.rglob("*.json"):
        if "games" in path.relative_to(content).parts:
            continue
        doc = read(path)
        found += list(texts(doc))
        if path.parent.name == "words":
            found += [c["example"]["before"] + c["word"] + c["example"]["after"]
                      for c in doc if "example" in c]  # fmt: skip
        if path.parent.name == "characters":
            found += [c["recall"]["before"] + c["char"] + c["recall"]["after"]
                      for c in doc if "recall" in c]  # fmt: skip
        if not isinstance(doc, dict):
            continue
        stimuli = {x["stimulusId"]: x for x in doc.get("stimuli", [])}
        for item in doc.get("items", []):
            answer, prompt = item.get("answer") or {}, item.get("prompt") or {}
            found.append("".join(answer.get("correctOrder") or []))
            if GAP in str(prompt.get("hanzi")):
                found.append(filled(item, stimuli.get(item.get("stimulusId")) or {}))
    return " ".join(hanzi_of(t) for t in found)


def new_sources(level: int, content: Path, cuts: Path) -> dict[str, Source]:
    """The sentences written for the game. None may be in the app already."""
    path = cuts / f"hsk{level}.new.txt"
    if not path.is_file():
        return {}
    held = in_app(content)
    found: dict[str, Source] = {}
    for line in path.read_text(encoding="utf-8").splitlines():
        if not line.strip() or line.startswith("#"):
            continue
        number, text, pinyin, english = (part.strip() for part in line.split("|"))
        key = f"+{number}"
        if int(number) < NEW_FROM or key in found:
            raise ValueError(f"{path.name}: {number} is below {NEW_FROM} or comes twice")
        if hanzi_of(text) in held:
            raise ValueError(f"{path.name}: {text} is in the app already")
        found[key] = Source(key, hanzi_of(text), text, pinyin, english, None, None)
    return found


def sources(level: int, content: Path = CONTENT, cuts: Path = CUTS) -> dict[str, Source]:
    """The recorded examples of the level's word cards, its order_words quiz items, then the new
    sentences."""
    found: dict[str, Source] = {}
    cards = read(content / "words" / f"hsk{level}.json")
    for card in cards:
        example = card["example"]
        text = example["before"] + card["word"] + example["after"]
        key = card["word"] + (f"@{card['sense']}" if card["sense"] else "")
        if key in found:  # two cards of one word (长 cháng and zhǎng)
            key = card["id"]
        found[key] = Source(
            key, hanzi_of(text), text, example["pinyin"], example["english"], card["id"],
            card["audio"]["example"],
        )  # fmt: skip
    recorded = {s.hanzi for s in found.values()}
    quiz = content / "quiz" / f"hsk{level}.json"
    for item in read(quiz)["items"] if quiz.is_file() else []:
        if item["type"] != "order_words":
            continue
        by_text = {t["hanzi"]: t["pinyin"] for t in item["prompt"]["tiles"]}
        order = item["answer"]["correctOrder"]
        text = "".join(order)
        if hanzi_of(text) not in recorded:  # else it is cut from the recording
            found[f"@{item['itemId']}"] = Source(
                f"@{item['itemId']}", hanzi_of(text), text, " ".join(by_text[t] for t in order),
                item["prompt"]["english"], None, None,
            )  # fmt: skip
    return found | new_sources(level, content, cuts)


def proper_names(content: Path = CONTENT) -> set[str]:
    """Hanzi that keep their capital inside a sentence: what the cards write so mid-sentence."""
    names = set(V.NAMES) | {"中秋"}
    for level in (1, 2, 3):
        names |= {c["word"] for c in read(content / "words" / f"hsk{level}.json")
                  if c["pinyin"][:1].isupper()}  # fmt: skip
    return names


def spans(pinyin: str) -> list[tuple[int, int]]:
    """Where each syllable of a pinyin string starts and ends in it."""
    out, at = [], 0
    for syllable in V.tokenize(pinyin):
        start = pinyin.lower().index(syllable.lower(), at)
        at = start + len(syllable)
        out.append((start, at))
    return out


def label_of(hanzi: str) -> str | None:
    """The one label a tile can have, where its words say which."""
    if hanzi.endswith(("的时候", "以后")):
        return "When"
    if hanzi.startswith("比") and not hanzi.startswith(("比赛", "比较", "比如")):
        return "Than"
    return "How" if hanzi == "正在" else None


def split_pinyin(source: Source, parts: Sequence[str], names: set[str]) -> list[str]:
    """The source's own pinyin cut where the tiles are cut."""
    where = spans(source.pinyin)
    if len(where) != len(source.hanzi):
        raise ValueError(f"{len(where)} syllables for {len(source.hanzi)} characters")
    out, i = [], 0
    for part in parts:
        piece = source.pinyin[where[i][0] : where[i + len(part) - 1][1]]
        piece = " ".join(re.sub(r"[^\w\s'’\-]", " ", piece).split())
        if not any(part.startswith(name) for name in names):
            piece = piece[:1].lower() + piece[1:]
        if part.endswith("了"):  # written apart, as most cards do
            piece = re.sub(r"(?<=\S)le$", " le", piece)
        out.append(piece)
        i += len(part)
    return out


LINE = re.compile(r"^(\d{3,}) (\S+) = (.+?) % ([^|]+?)((?: \| [^|]+)*)$")


def parse(level: int, content: Path = CONTENT, cuts: Path = CUTS) -> tuple[list[Cut], list[str]]:
    """The cut file of a level: its sentences (dropped ones left out) and what is wrong with it."""
    known, names = sources(level, content, cuts), proper_names(content)
    found: list[Cut] = []
    errors: list[str] = []
    seen: set[str] = set()
    numbers: set[int] = set()
    path = cuts / f"hsk{level}.txt"
    for row, line in enumerate(path.read_text(encoding="utf-8").splitlines(), 1):
        line = line.strip()
        if not line or line.startswith("#"):
            continue
        where = f"{path.name}:{row}"
        dropped = re.match(r"^(\d{3,}) (\S+) drop: \S", line)
        match = None if dropped else LINE.match(line)
        if not (dropped or match):
            errors.append(f"{where}: cannot read the line")
            continue
        number, key = int((dropped or match)[1]), (dropped or match)[2]  # type: ignore[index]
        if key.startswith("+") and key != f"+{number}":
            errors.append(f"{where}: {number} {key}: a new sentence keeps its own number")
            continue
        if number in numbers or key in seen or key not in known:
            errors.append(f"{where}: {number} {key}: repeated, or no such sentence")
            continue
        numbers.add(number)
        seen.add(key)
        if match:
            try:
                found.append(_cut(known[key], number, match, names))
            except (ValueError, KeyError) as why:
                errors.append(f"{where}: {key}: {why}")
    errors += [f"{path.name}: {key} is neither cut nor dropped" for key in known.keys() - seen]
    return found, errors


def _cut(source: Source, number: int, match: re.Match[str], names: set[str]) -> Cut:
    clauses = [c.split() for c in match[3].split(" // ")]
    roles, parts, clause_of = [], [], []
    for clause, words in enumerate(clauses):
        for word in words:
            role, _, part = word.partition(":")
            roles.append(ROLES[role])
            parts.append(part)
            clause_of.append(clause)
    if "".join(parts) != source.hanzi:
        raise ValueError(f"tiles spell {''.join(parts)}, the sentence is {source.hanzi}")
    if len(set(parts)) != len(parts) or len(parts) < 3:
        raise ValueError("three tiles at least, and no two with the same text")
    pinyin = split_pinyin(source, parts, names)
    tiles = [Tile(*t) for t in zip(parts, pinyin, roles, clause_of, strict=True)]
    for tile in tiles:
        if tile.role == "Link" and not LINKING.fullmatch(tile.hanzi):
            raise ValueError(f"{tile.hanzi} is no linking word: give it its own role")
        if tile.role == "When" and not TIME.search(tile.hanzi):
            raise ValueError(f"{tile.hanzi} is no time")
        if (role := label_of(tile.hanzi)) and tile.role != role:
            raise ValueError(f"{tile.hanzi} is {role}, not {tile.role}")
    rules = []
    for field in match[4].split(", "):
        rule, _, label = field.strip().partition("@")
        rules.append((rule, label or None))
    if len(rules) != len(clauses) or len(clauses) > 2:
        raise ValueError("one why-line per clause, two clauses at most")
    orders = [tuple(range(len(parts)))]
    kept_back: dict[int, str] = {}
    added: dict[str, list[tuple[int, ...]]] = {"+": [], "~": []}
    for extra in match[5].split(" | ")[1:]:
        if extra.startswith("no "):
            part, _, why = extra[3:].partition(": ")
            if (
                part not in parts
                or parts.index(part) not in fronts(tiles, source.text)
                or not why.strip()
            ):
                raise ValueError(f"{extra}: no part that could go in front, or no reason")
            kept_back[parts.index(part)] = why.strip()
            continue
        mark = extra[0] if extra[0] in added else ""
        order = tuple(int(c) for c in extra[len(mark) :])
        listed = [*orders, *added["+"], *added["~"]]
        if sorted(order) != list(range(len(parts))) or order in listed:
            raise ValueError(f"{extra} is not another order of the tiles")
        (added[mark] if mark else orders).append(order)
    if len(orders) + len(added["+"]) > MAX_ORDERS:
        raise ValueError(f"more than {MAX_ORDERS} right orders: cut it again")
    settled, heard = tuple(added["+"]), tuple(added["~"])
    return Cut(number, source.key, tiles, orders, kept_back, rules, source, settled, heard)


def candidates(tiles: Sequence[Tile], text: str) -> list[tuple[tuple[int, ...], str | None]]:
    """Every part that could be put in front of its clause as the topic (a place, a destination,
    an object with the words saying whose or which), each with why it may not, or None."""
    out = []
    for i, tile in enumerate(tiles):
        clause = [j for j, t in enumerate(tiles) if t.clause == tile.clause]
        verbs = [j for j in clause if tiles[j].role in VERBS]
        if tile.role not in ("Where", "Where to", "What", "Who"):
            continue
        if tile.role == "Who" and not (verbs and i > verbs[0]):
            continue  # who does it, not what it is done to
        start = i
        while tile.role != "Where" and start - 1 in clause and tiles[start - 1].role in BOUND:
            start -= 1
        block = tuple(range(start, i + 1))
        out.append((block, refusal(tiles, block, clause, verbs, text)))
    return out


def refusal(
    tiles: Sequence[Tile], block: tuple[int, ...], clause: list[int], verbs: list[int], text: str
) -> str | None:
    """Why the block may not stand in front of its clause, whatever the sentence."""
    head = tiles[block[-1]]
    if not verbs:
        return "its clause has no verb"
    if tiles[block[0]].hanzi.startswith(("和", "跟", "或")):
        return "it hangs on the words before it"
    if any(tiles[j].role == "How much" or AMOUNT.search(tiles[j].hanzi) for j in block):
        return "a number of them stays with its verb"
    before = [j for j in verbs if j < block[0]]
    if before and COUNTING.search(tiles[before[-1]].hanzi):
        return "the measure word of its verb counts it"
    if head.role == "Who" and any(j > block[-1] for j in verbs):
        return "it does what follows"
    if "？" in text and any(word in tiles[j].hanzi for j in block for word in ASKING):
        return "it asks the question"
    if head.role == "Where":
        if block[0] - 1 in clause and tiles[block[0] - 1].role in BOUND:
            return "it would be cut off from the word saying whose or which"
        if block[-1] > verbs[0]:
            return "this place belongs behind the verb"
        if not any(j > verbs[0] and tiles[j].role != "Ending" for j in clause):
            return "nothing is left after the verb, so the place alone in front sounds unfinished"
    elif head.role != "Where to":
        if tiles[verbs[0]].role != "Does":
            return "nothing is done to it"
        if any(word in tiles[verbs[0]].hanzi for word in NO_ACTION):
            return "有 and 是 do nothing to it"
    return None


def fronts(tiles: Sequence[Tile], text: str) -> dict[int, tuple[int, ...]]:
    """The blocks that may go in front, by the tile that names them."""
    return {block[-1]: block for block, why in candidates(tiles, text) if why is None}


def fronted(cut: Cut, order: tuple[int, ...], block: tuple[int, ...]) -> tuple[int, ...]:
    """The order with the block first in its clause, after a greeting or a link."""
    clause = cut.tiles[block[-1]].clause
    at = next(n for n, i in enumerate(order) if cut.tiles[i].clause == clause)
    while cut.tiles[order[at]].role in OPENERS:
        at += 1
    rest = [i for i in order if i not in block]
    return (*rest[:at], *block, *rest[at:])


def not_here(cut: Cut, order: tuple[int, ...], block: tuple[int, ...]) -> str | None:
    """Why the block may not go in front in this one order."""
    clause = cut.tiles[block[-1]].clause
    said_in = [i for i in order if cut.tiles[i].clause == clause]
    first = next(i for i in said_in if cut.tiles[i].role not in OPENERS)
    if cut.tiles[first].role in ("Where", "Where to"):
        return "a place is the topic there already: one topic only"
    behind = said_in[next(n for n, i in enumerate(said_in) if cut.tiles[i].role in VERBS) :]
    if cut.tiles[block[-1]].role == "Who" and any(
        cut.tiles[i].role == "Who" and i not in block for i in behind
    ):
        return "who stands behind the verb there would be left alone"
    if cut.tiles[block[-1]].role == "Where":
        verb = next(n for n, i in enumerate(said_in) if cut.tiles[i].role in VERBS)
        if said_in.index(block[-1]) > verb:
            return "this place is behind the verb there"
    at = order.index(block[0])
    if order[at : at + len(block)] != block:
        return "its words are not together there"
    return None


def topics(cut: Cut, orders: Iterable[tuple[int, ...]]) -> list[tuple[int, ...]]:
    """The spoken orders: each right order with a part in front, where the writer did not say
    that it is odd there."""
    right = list(orders)
    found = fronts(cut.tiles, cut.source.text)
    blocks = [block for head, block in found.items() if head not in cut.kept_back]
    out = {fronted(cut, o, b) for o in right for b in blocks if not not_here(cut, o, b)}
    out -= set(right)
    return sorted(out, key=lambda o: said(cut, o))


def said(cut: Cut, order: Iterable[int]) -> str:
    """An order as the text the readers compare."""
    return " ".join(cut.tiles[i].hanzi for i in order)


def read_key(cut: Cut) -> str:
    """What the second reader was asked about: a change to it means asking again."""
    return f"{' '.join(t.hanzi for t in cut.tiles)} | {cut.source.english}"


def variants(cut: Cut, orders: Iterable[str]) -> list[str]:
    """Every one-tile move and swap of the orders, and the two clauses the other way round."""
    place = {t.hanzi: i for i, t in enumerate(cut.tiles)}
    listed = {tuple(place[w] for w in order.split()) for order in orders}
    out: set[tuple[int, ...]] = set()
    for order in listed:
        for i in range(len(order)):
            for j in range(len(order)):
                moved = list(order)
                moved.insert(j, moved.pop(i))
                swapped = list(order)
                swapped[i], swapped[j] = swapped[j], swapped[i]
                out |= {tuple(moved), tuple(swapped)}
        if len(cut.rules) == 2:
            out.add(tuple(sorted(order, key=lambda i: -cut.tiles[i].clause)))
    return sorted(said(cut, o) for o in out - listed)


def reader_of(level: int, cuts: Path = CUTS) -> dict[str, Any]:
    path = cuts / f"hsk{level}.read.json"
    return read(path) if path.is_file() else {}


def verdicts(read: dict[str, Any]) -> dict[str, str]:
    """What the second reader said of each order; only "neutral" counts as right."""
    return {**read["listed"], **read["judged"]}


def unasked(cut: Cut, read: dict[str, Any]) -> list[str]:
    """The orders the second reader still has to judge: the moves of what either calls neutral."""
    said_by = verdicts(read)
    orders = {said(cut, o) for o in cut.orders}
    orders |= {o for o, verdict in said_by.items() if verdict == "neutral"}
    return sorted((orders | set(variants(cut, orders))) - set(said_by))


# the links a subject is said before or after
SUBJECT_LINKS = ("因为", "虽然", "如果", "只要", "要是")


def held(tiles: Sequence[Tile], ahead: Sequence[int], clause: int) -> bool:
    """Whether a time cannot follow these tiles of its clause: 就 among them, or the 要 of a
    要 ... 了 that says something is about to happen."""
    ends = [t for t in tiles if t.clause == clause][-1].hanzi.endswith("了")
    words = [tiles[i] for i in ahead if tiles[i].clause == clause and tiles[i].role != "When"]
    return any(("就" in t.hanzi and t.hanzi != "就是") or (ends and t.hanzi.endswith("要"))
               for t in words)  # fmt: skip


def parted(tiles: Sequence[Tile], order: Sequence[int]) -> bool:
    """Whether a time is taken away from the 就 or 才 it is said with."""
    return any(
        t.role == "When"
        and tiles[i + 1].hanzi.startswith(("就", "才"))
        and order.index(i + 1) != order.index(i) + 1
        for i, t in enumerate(tiles[:-1])
    )


def shape_of(tiles: Sequence[Tile], order: Sequence[int], ahead: set[int]) -> str | None:
    """Which list the shape of an order puts it in, by the person, time and place said before the
    verb of each clause: "+" right, "~" spoken, None neither."""
    mark = "+"
    for clause in {t.clause for t in tiles}:
        said_first = [i for i in order if i in ahead and tiles[i].clause == clause]
        roles = [tiles[i].role for i in said_first if tiles[i].role in ("Who", "When", "Where")]
        if "Where" not in roles:
            continue
        place = roles.index("Where")
        if "When" in roles[place:]:  # place, then time, then person is heard; no other way is
            if "Who" not in roles[roles.index("When", place) :]:
                return None
            mark = "~"
        elif "Who" in roles[place:] and "When" not in roles:
            mark = "~"
    return mark


def heard_only(tiles: Sequence[Tile], order: Sequence[int]) -> bool:
    """A time that asks, said before the person; or the second clause said first."""
    clauses = [tiles[i].clause for i in order]
    if clauses[0] > clauses[-1] and not any(t.role == "Link" for t in tiles):
        return True
    return any(
        tiles[a].role == "When"
        and tiles[b].role == "Who"
        and tiles[a].clause == tiles[b].clause
        and any(word in tiles[a].hanzi for word in ASKING)
        for n, a in enumerate(order)
        for b in order[n:]
    )


def label_moves(cut: Cut, orders: Iterable[tuple[int, ...]]) -> dict[tuple[int, ...], str]:
    """The orders the rule of README.md makes by shape from the right ones, each with the list it
    goes in. Only what stands before its verb moves."""
    tiles = cut.tiles
    ahead = set()
    for clause in range(len(cut.rules)):
        for i, t in enumerate(tiles):
            if t.clause == clause:
                if t.role in VERBS:
                    break
                ahead.add(i)
    out: dict[tuple[int, ...], str] = {}

    def add(order: tuple[int, ...], mark: str | None) -> None:
        if mark and not parted(tiles, order) and out.get(order) != "+":
            out[order] = mark

    for order in orders:
        # the suggestion, request or reason said second, where no linking word forbids it
        if len(cut.rules) == 2 and not any(t.role == "Link" for t in tiles):
            add(tuple(sorted(order, key=lambda i: -tiles[i].clause)), "~")
        for i in order:
            t = tiles[i]
            if i not in ahead or t.role not in ("Who", "When", "Where"):
                continue
            rest = [j for j in order if j != i]
            places: list[tuple[int, bool]] = []  # where to, and whether it goes behind 想
            for n, j in enumerate(rest):
                u = tiles[j]
                if j not in ahead or u.clause != t.clause:
                    continue
                pair = {t.role, u.role}
                if pair in ({"Who", "When"}, {"Who", "Where"}, {"When", "Where"}) or (
                    t.role == "Who" and u.hanzi in SUBJECT_LINKS
                ):
                    places += [(n, False), (n + 1, False)]
                elif t.role == "When" and u.role == "Want/can":
                    places += [(n, False), (n + 1, True)]
            other = [n for n, j in enumerate(rest) if tiles[j].clause != t.clause]
            if (
                t.role == "Who"
                and other
                and not any(tiles[j].role == "Who" and tiles[j].clause != t.clause for j in ahead)
            ):
                at = other[0]
                places.append((at, False))
                while at < len(rest) and tiles[rest[at]].role in ("Link", "When"):
                    at += 1
                    places.append((at, False))
            for n, behind in places:
                moved = (*rest[:n], i, *rest[n:])
                if t.role == "When" and held(tiles, rest[:n], t.clause):
                    continue
                # nothing of who does it goes behind 想 and the like
                if any(
                    tiles[a].role == "Want/can" and tiles[b].role == "Who" and b < a
                    for x, a in enumerate(moved)
                    for b in moved[x:]
                    if tiles[a].clause == tiles[b].clause
                ):
                    continue
                mark = shape_of(tiles, moved, ahead)
                add(moved, "~" if mark and (behind or heard_only(tiles, moved)) else mark)
    return out


def unlisted(
    level: int, cut: Cut, read: dict[str, Any] | None
) -> list[tuple[str, tuple[int, ...]]]:
    """The moves by shape that are in neither list of a sentence, and the right ones that are only
    heard in it: each is to be decided."""
    if read is None:  # waiting: as its writer has it
        read = {"listed": {}, "judged": {said(cut, o): "neutral" for o in cut.orders}}
    orders, spoken = split(cut, read)
    return sorted(
        (mark, order)
        for order, mark in label_moves(cut, orders).items()
        if order not in orders and (mark == "+" or order not in spoken)
    )


def recording(ident: str, hanzi: str, assets: Path) -> str | None:
    """The recording made for a sentence the cards have none of: its line is in the manifest."""
    path = assets / "audio" / "games" / "manifest.json"
    line = read(path).get(ident) if path.is_file() else None
    if line is None:
        return None
    if hanzi_of(line) != hanzi:
        raise ValueError(f"{ident} is recorded saying {line}")
    return f"games/{ident}.mp4"


def split(cut: Cut, read: dict[str, Any]) -> tuple[list[tuple[int, ...]], list[tuple[int, ...]]]:
    """The two lists that are written. The sentence as written is right without being asked."""
    said_by = verdicts(read)
    orders = [cut.orders[0]]
    orders += [o for o in cut.orders[1:] if said_by.get(said(cut, o)) == "neutral"]
    orders += cut.settled
    spoken = {*topics(cut, orders), *cut.heard} - set(orders)
    return orders, sorted(spoken, key=lambda o: said(cut, o))


def amount_in_front(
    cut: Cut, orders: Sequence[tuple[int, ...]], spoken: Sequence[tuple[int, ...]]
) -> str | None:
    """A spoken order that starts a clause with an amount no right order starts it with."""

    def heads(order: tuple[int, ...]) -> set[int]:
        first: dict[int, int] = {}
        for i in order:
            if cut.tiles[i].role not in OPENERS:
                first.setdefault(cut.tiles[i].clause, i)
        return set(first.values())

    usual = {i for o in orders for i in heads(o)}
    for order in spoken:
        for i in heads(order) - usual:
            if cut.tiles[i].role == "How much" or AMOUNT.search(cut.tiles[i].hanzi):
                return f"an amount in front: {said(cut, order)}"
    return None


def differences(cut: Cut, read: dict[str, Any]) -> tuple[list[str], list[str]]:
    """Orders the second reader calls neutral and the writer did not list, and the neutral orders
    of the writer it does not take as neutral."""
    said_by = verdicts(read)
    listed = {said(cut, o) for o in cut.orders}
    theirs = [o for o, verdict in said_by.items() if verdict == "neutral" and o not in listed]
    mine = [said(cut, o) for o in cut.orders[1:] if said_by.get(said(cut, o)) != "neutral"]
    return sorted(theirs), sorted(mine)


def entry(level: int, cut: Cut, read: dict[str, Any], assets: Path = ASSETS) -> dict[str, Any]:
    chars = len(cut.source.hanzi)
    orders, spoken = split(cut, read)
    if why := amount_in_front(cut, orders, spoken):
        raise ValueError(why)
    ident = f"hsk{level}-s-{cut.number:03}"
    return {
        "id": ident,
        "level": level,
        "step": step_for(chars, len(cut.tiles), len(cut.rules)),
        "wordId": cut.source.word_id,
        "english": cut.source.english,
        "tiles": [t._asdict() for t in cut.tiles],
        "orders": [list(o) for o in orders],
        "spoken": [list(o) for o in spoken],
        "clauses": [{"label": label, "ruleId": rule} for rule, label in cut.rules],
        "audio": cut.source.audio or recording(ident, cut.source.hanzi, assets),
    }


def as_lines(entries: Iterable[dict[str, Any]]) -> str:
    """Entries as a file is written, one a line."""
    lines = ",\n".join(json.dumps(e, ensure_ascii=False) for e in entries)
    return f"[\n{lines}\n]\n"


def kept_waiting() -> str:
    """The sentences that wait for the second reader as their writer has them, so that a changed
    cut does not pass unseen (waiting.json)."""
    return as_lines(as_its_writer_has_it(n, c) for n in levels() for c in waiting(n))


def released(cuts: Path = CUTS) -> dict[str, str]:
    """What each released id stands for: the card's word and the sentence."""
    path = cuts / "released.json"
    found: dict[str, str] = read(path) if path.is_file() else {}
    return found


def played(level: int, cut: Cut) -> bool:
    """Whether the level plays the sentence: an easier one is not written, nor asked about."""
    try:
        step = step_for(len(cut.source.hanzi), len(cut.tiles), len(cut.rules))
    except ValueError:
        return True  # fits no step, which the build reports
    return step >= FIRST_PLAYED[level]


def waits(level: int, cut: Cut, ids: dict[str, str]) -> bool:
    """A new sentence that was never written may wait for the second reader."""
    return cut.source.key.startswith("+") and f"hsk{level}-s-{cut.number:03}" not in ids


def waiting(level: int, content: Path = CONTENT, cuts: Path = CUTS) -> list[Cut]:
    """The new sentences the level plays that only their writer has read."""
    reader, ids = reader_of(level, cuts), released(cuts)
    return [
        c
        for c in parse(level, content, cuts)[0]
        if played(level, c) and waits(level, c, ids) and read_key(c) not in reader
    ]


def as_its_writer_has_it(level: int, cut: Cut) -> dict[str, Any]:
    """What would be written if the second reader accepted every order: for review and checks."""
    judged = {said(cut, o): "neutral" for o in cut.orders}
    return entry(level, cut, {"listed": {}, "judged": judged})


def stands_for(cut: Cut) -> str:
    """What an id is released for: a changed example needs a new id."""
    return f"{cut.key} {cut.source.hanzi}"


def same(released: str, what: str) -> bool:
    """A sentence written for the game is its text, whatever number it is given."""
    if released.startswith("+") and what.startswith("+"):
        return released.split()[1] == what.split()[1]
    return released == what


def moved(ids: dict[str, str], new: str, what: str) -> str | None:
    """Why the id `new` may not stand for `what`."""
    if ids.get(new, what) != what:
        return f"{new} was released for {ids[new]}"
    level = new.split("-")[0]
    other = [i for i, w in ids.items() if i != new and i.startswith(f"{level}-") and same(w, what)]
    return f"released as {other[0]}" if other else None


def build(
    level: int, content: Path = CONTENT, cuts: Path = CUTS, assets: Path = ASSETS
) -> tuple[str, list[str]]:
    """The file of a level as text, and why it cannot be written."""
    found, errors = parse(level, content, cuts)
    reader, ids = reader_of(level, cuts), released(cuts)
    entries = []
    for cut in sorted(found, key=lambda c: c.number):
        if not played(level, cut):
            continue
        answers = reader.get(read_key(cut))
        if answers is None and waits(level, cut, ids):
            continue
        if answers is None or unasked(cut, answers):
            errors.append(f"{cut.key}: the second reader has not been asked (sentences_read.py)")
            continue
        try:
            made = entry(level, cut, answers, assets)
        except ValueError as why:
            errors.append(f"{cut.key}: {why}")
            continue
        if made["step"] > PLAYED[level]:
            errors.append(f"{cut.key}: HSK {level} plays up to step {PLAYED[level]}")
        elif why_not := moved(ids, made["id"], stands_for(cut)):
            errors.append(f"{cut.key}: {why_not}")
        else:
            entries.append(made)
    return as_lines(entries), errors


def levels(cuts: Path = CUTS) -> list[int]:
    return [n for n in PLAYED if (cuts / f"hsk{n}.txt").is_file()]


def release(level: int, text: str, cuts: Path = CUTS) -> None:
    """Keep the id of every sentence that is written."""
    found = {f"hsk{level}-s-{c.number:03}": stands_for(c) for c in parse(level, cuts=cuts)[0]}
    ids = released(cuts) | {e["id"]: found[e["id"]] for e in json.loads(text)}
    text = json.dumps(ids, ensure_ascii=False, indent=0, sort_keys=True)
    (cuts / "released.json").write_text(text + "\n", encoding="utf-8", newline="\n")


def to_cut(level: int, content: Path = CONTENT, cuts: Path = CUTS) -> list[str]:
    """The sentences neither cut nor dropped, numbered by their place among the sources."""
    path = cuts / f"hsk{level}.txt"
    lines = path.read_text(encoding="utf-8").splitlines() if path.is_file() else []
    done = {line.split()[1] for line in lines if line[:1].isdigit()}
    out = []
    for place, s in enumerate(sources(level, content, cuts).values(), 1):
        number = int(s.key[1:]) if s.key.startswith("+") else place
        if s.key not in done:
            out.append(f"{number:03} {s.key} = {s.text} | {s.english}")
    return out


def main(args: list[str]) -> int:
    if args[:1] == ["--sources"]:
        print("\n".join(to_cut(int(args[1]))))
        return 0
    if args[:1] == ["--variants"]:
        level = int(args[1])
        found, errors = parse(level)
        reader = reader_of(level)
        for c in found:
            answers = reader.get(read_key(c))
            if answers and any(differences(c, answers)):
                theirs, mine = differences(c, answers)
                print(f"{c.number:03} {c.source.english} | second only {theirs} | mine {mine}")
        print("\n".join(errors))
        return 1 if errors else 0
    if args[:1] == ["--moves"]:
        level = int(args[1])
        reader = reader_of(level)
        for c in parse(level)[0]:
            if played(level, c) and (found_moves := unlisted(level, c, reader.get(read_key(c)))):
                print(c.number, " ".join(f"{i}{t.hanzi}" for i, t in enumerate(c.tiles)))
                for mark, o in found_moves:
                    text = "".join(c.tiles[i].hanzi for i in o)
                    print(f"   {mark}{''.join(map(str, o))} {text}")
        return 0
    if args[:1] == ["--waiting"]:
        level = int(args[1])
        for c in waiting(level):
            e = as_its_writer_has_it(level, c)
            parts = [t["hanzi"] for t in e["tiles"]]
            print(f"{c.number} step {e['step']} {c.source.english}")
            print("  tiles  " + " | ".join(parts))
            for name in ("orders", "spoken"):
                for order in e[name]:
                    print(f"  {name:6} " + "".join(parts[i] for i in order))
            print("  why    " + ", ".join(f"{r}@{label}" if label else r for r, label in c.rules))
        return 0
    failed = 0
    OUT.mkdir(parents=True, exist_ok=True)
    for level in levels():
        text, errors = build(level)
        for error in errors:
            print(f"HSK {level}: {error}")
        failed += len(errors)
        (OUT / f"hsk{level}.json").write_text(text, encoding="utf-8", newline="\n")
        if not errors:
            release(level, text, CUTS)
        held = len(waiting(level))
        note = f", {held} waiting for the second reader" if held else ""
        print(f"HSK {level}: {text.count(chr(10)) - 2} sentences{note}, {len(errors)} errors")
    if not failed:
        (CUTS / "waiting.json").write_text(kept_waiting(), encoding="utf-8", newline="\n")
    return 1 if failed else 0


if __name__ == "__main__":
    utf8_output()
    sys.exit(main(sys.argv[1:]))

"""Assemble data/content/games/sentences/ from the cuts of scripts/sentences/ and the word cards.

usage: python scripts/sentences_build.py              write hsk<N>.json for every level with cuts
       python scripts/sentences_build.py --sources N  the sentences of level N still to be cut
       python scripts/sentences_build.py --variants N orders nobody has been asked about yet
       (exit 1 on any error)

docs: the cut format is in scripts/sentences/README.md. A sentence is written only when the writer
(the cut file) and the second reader (hsk<N>.read.json, from sentences_read.py) accept the same
orders; anything else is an error, so no doubtful order is ever shipped.
"""

import json
import re
import sys
from collections.abc import Iterable, Sequence
from pathlib import Path
from typing import Any, NamedTuple

import vocab_check as V
from console import utf8_output
from content_check import PLAYED, step_for

ROOT = Path(__file__).resolve().parent.parent
CUTS = ROOT / "scripts" / "sentences"
CONTENT = ROOT / "data" / "content"
OUT = CONTENT / "games" / "sentences"

ROLES = {
    "Who": "Who", "When": "When", "Where": "Where", "With": "With whom", "How": "How",
    "Does": "Does", "Goes": "Goes", "Happens": "Happens", "Is": "Is", "Not": "Not",
    "Can": "Want/can", "What": "What", "To": "Where to", "Long": "How long",
    "Often": "How often", "Much": "How much", "Link": "Link", "Still": "Still",
    "Also": "Also", "Ba": "把 + thing", "Bei": "被 + who", "Than": "Than", "End": "Ending",
    "Call": "Call", "For": "To whom",
}  # fmt: skip
MAX_ORDERS = 6


class Source(NamedTuple):
    """A sentence there is to cut."""

    key: str  # the card's word, or the quiz item's id behind @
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
    orders: list[tuple[int, ...]]  # every right order the writer accepts, the source's first
    rules: list[tuple[str, str | None]]  # (ruleId, label) of each clause
    english: str
    source: Source


def read_json(path: Path) -> Any:
    return json.loads(path.read_text(encoding="utf-8"))


def hanzi_of(text: str) -> str:
    return "".join(V.HAN.findall(text))


def sources(level: int, content: Path = CONTENT) -> dict[str, Source]:
    """The recorded examples of the level's word cards, then its order_words quiz items."""
    found: dict[str, Source] = {}
    cards = read_json(content / "words" / f"hsk{level}.json")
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
    for item in read_json(quiz)["items"] if quiz.is_file() else []:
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
    return found


def proper_names(content: Path = CONTENT) -> set[str]:
    """Hanzi that keep their capital inside a sentence: what the cards write so mid-sentence."""
    names = set(V.NAMES) | {"中国", "中文", "汉语", "汉字", "中秋"}
    for level in (1, 2, 3):
        names |= {c["word"] for c in read_json(content / "words" / f"hsk{level}.json")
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
        out.append(piece)
        i += len(part)
    return out


LINE = re.compile(r"^(\d{3,}) (\S+) = (.+?) % ([^|]+?)((?: \| [^|]+)*)$")


def parse(level: int, content: Path = CONTENT, cuts: Path = CUTS) -> tuple[list[Cut], list[str]]:
    """The cut file of a level: its sentences (dropped ones left out) and what is wrong with it."""
    known, names = sources(level, content), proper_names(content)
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
    rules, english = [], source.english
    for field in match[4].split(", "):
        rule, _, label = field.strip().partition("@")
        rules.append((rule, label or None))
    if len(rules) != len(clauses) or len(clauses) > 2:
        raise ValueError("one why-line per clause, two clauses at most")
    orders = [tuple(range(len(parts)))]
    for extra in match[5].split(" | ")[1:]:
        if extra.startswith("en: "):
            english = extra.removeprefix("en: ")
            continue
        order = tuple(int(c) for c in extra)
        if sorted(order) != list(range(len(parts))) or order in orders:
            raise ValueError(f"{extra} is not another order of the tiles")
        orders.append(order)
    if len(orders) > MAX_ORDERS:
        raise ValueError(f"more than {MAX_ORDERS} right orders: cut it again")
    return Cut(number, source.key, tiles, orders, rules, english, source)


def said(cut: Cut, order: Iterable[int]) -> str:
    """An order as the text the readers compare."""
    return " ".join(cut.tiles[i].hanzi for i in order)


def read_key(cut: Cut) -> str:
    """What the second reader was asked about: a change to it means asking again."""
    return f"{' '.join(t.hanzi for t in cut.tiles)} | {cut.english}"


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
    return read_json(path) if path.is_file() else {}


def unasked(cut: Cut, read: dict[str, Any]) -> list[str]:
    """The orders the second reader still has to judge."""
    orders = {said(cut, o) for o in cut.orders} | set(read["listed"])
    known = set(read["listed"]) | set(read["judged"])
    return sorted((orders | set(variants(cut, orders))) - known)


def doubts(cut: Cut, read: dict[str, Any]) -> tuple[list[str], list[str]]:
    """Orders only the second reader accepts, and orders only the writer does."""
    theirs = set(read["listed"]) | {o for o, right in read["judged"].items() if right}
    mine = {said(cut, o) for o in cut.orders}
    return sorted(theirs - mine), sorted(mine - theirs)


def entry(level: int, cut: Cut) -> dict[str, Any]:
    chars = len(cut.source.hanzi)
    return {
        "id": f"hsk{level}-s-{cut.number:03}",
        "level": level,
        "step": step_for(chars, len(cut.tiles), len(cut.rules)),
        "wordId": cut.source.word_id,
        "english": cut.english,
        "tiles": [t._asdict() for t in cut.tiles],
        "orders": [list(o) for o in cut.orders],
        "clauses": [{"label": label, "ruleId": rule} for rule, label in cut.rules],
        "audio": cut.source.audio,
    }


def build(level: int, content: Path = CONTENT, cuts: Path = CUTS) -> tuple[str, list[str]]:
    """The file of a level as text, and why it cannot be written."""
    found, errors = parse(level, content, cuts)
    reader = reader_of(level, cuts)
    entries = []
    for cut in sorted(found, key=lambda c: c.number):
        read = reader.get(read_key(cut))
        if read is None or unasked(cut, read):
            errors.append(f"{cut.key}: the second reader has not been asked (sentences_read.py)")
            continue
        theirs, mine = doubts(cut, read)
        if theirs or mine:
            errors.append(
                f"{cut.key}: the readers differ: only the second accepts {theirs}, "
                f"only the writer accepts {mine}"
            )
            continue
        try:
            made = entry(level, cut)
        except ValueError as why:
            errors.append(f"{cut.key}: {why}")
            continue
        if made["step"] > PLAYED[level]:
            errors.append(f"{cut.key}: HSK {level} plays up to step {PLAYED[level]}")
            continue
        entries.append(made)
    lines = ",\n".join(json.dumps(e, ensure_ascii=False) for e in entries)
    return f"[\n{lines}\n]\n", errors


def levels(cuts: Path = CUTS) -> list[int]:
    return [n for n in PLAYED if (cuts / f"hsk{n}.txt").is_file()]


def main(args: list[str]) -> int:
    if args[:1] == ["--sources"]:
        level = int(args[1])
        cut = set()
        if (CUTS / f"hsk{level}.txt").is_file():
            cut = {c.key for c in parse(level)[0]}
        for number, source in enumerate(sources(level).values(), 1):
            if source.key not in cut:
                print(f"{number:03} {source.key} = {source.text} | {source.english}")
        return 0
    if args[:1] == ["--variants"]:
        level = int(args[1])
        found, errors = parse(level)
        reader = reader_of(level)
        for c in found:
            read = reader.get(read_key(c)) or {"listed": [], "judged": {}}
            theirs, mine = doubts(c, read) if read["listed"] else ([], [])
            if theirs or mine:
                print(f"{c.number:03} {c.key} | {c.english} | second only {theirs} | mine {mine}")
        print("\n".join(errors))
        return 1 if errors else 0
    failed = 0
    OUT.mkdir(parents=True, exist_ok=True)
    for level in levels():
        text, errors = build(level)
        for error in errors:
            print(f"HSK {level}: {error}")
        failed += len(errors)
        (OUT / f"hsk{level}.json").write_text(text, encoding="utf-8", newline="\n")
        print(f"HSK {level}: {text.count(chr(10)) - 2} sentences, {len(errors)} errors")
    return 1 if failed else 0


if __name__ == "__main__":
    utf8_output()
    sys.exit(main(sys.argv[1:]))

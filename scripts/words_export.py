"""Build data/content/words/ from the sources. The output is byte-identical on every run and system.

Sources: the cards of data/vocab_gen/, the word lists and grammar of data/hsk/2025/, the recordings
listed in assets/audio/, and the reviewed files of scripts/words/ (what a person or model writes).
Never edit the output.

  python scripts/words_export.py            write the files
  python scripts/words_export.py --report   also list the measure words left out
"""

import argparse
import itertools
import json
import re
import sys
from collections.abc import Iterable
from pathlib import Path
from typing import Any

import vocab_build as B
import vocab_check as V

ROOT = Path(__file__).resolve().parent.parent
REVIEWED = ROOT / "scripts" / "words"
OUT = ROOT / "data" / "content" / "words"
LEVELS = (1, 2, 3)
# docs/vocabulary.md 3.2: Tier 0, then the topics in the order of the syllabus.
TOPICS = [
    "Basic Info",
    "Daily Life",
    "Education",
    "Workplace",
    "Nature & Environment",
    "Science & Technology",
    "Contemporary Society",
    "Culture & Traditions",
]
CORE_POS = {
    "pronoun",
    "numeral",
    "numeral + measure word",
    "time word",
    "particle",
    "conjunction",
    "adverb / conjunction",
    "interjection",
}
NUMERALS = "零一二三四五六七八九十百千万"
# Words that do not tell two glosses apart.
FILLER = {"a", "an", "the", "sth", "sb"}
# Two glosses are nearly the same when this share of their words is common.
NEAR = 0.75
# A bracket says which sense is meant; it is not part of the answer.
BRACKETS = re.compile(r"\(.*?\)")

Card = dict[str, Any]


def load(path: Path) -> Any:
    return json.loads(path.read_text(encoding="utf-8"))


def lines(path: Path) -> list[str]:
    """The lines of a reviewed file, without blank lines and comments."""
    text = path.read_text(encoding="utf-8")
    return [line for line in text.splitlines() if line.strip() and not line.startswith("#")]


def sources() -> dict[int, list[Card]]:
    """The source cards by the level whose list shows them: later senses first, then list order."""
    made, hand, senses = B.load_sources()
    found = {}
    for level in LEVELS:
        listed = [(entry["word"], level) for entry in V.LISTS[level]]
        found[level] = senses[level] + [hand.get(key) or made[key] for key in listed]
    return found


def clips() -> dict[str, str]:
    """Recorded text -> path under assets/audio/: round 11, then the older clips of the README."""
    paths = {text: f"r11/{clip}.mp4" for text, clip in B.recorded_clips().items()}
    for name, voice, text, _ in readme_rows():
        if voice == "Yun":
            paths.setdefault(text, name)
    return paths


def readme_rows(folder: Path = ROOT / "assets" / "audio") -> list[tuple[str, str, str, str]]:
    """(file, voice, text, screens) of every clip in a table of the audio folder's README.md."""
    path = folder / "README.md"
    readme = path.read_text(encoding="utf-8") if path.is_file() else ""
    cell = r" (.*?) \|"
    return re.findall(rf"^\| `([\w/-]+\.mp4)` \|{cell}{cell}{cell}", readme, re.M)


def recordings(folder: Path) -> dict[str, set[str]]:
    """Path under the audio folder -> what its manifests say it records."""
    said: dict[str, set[str]] = {}
    for name, _, text, _ in readme_rows(folder):
        said.setdefault(name, set()).add(text)
    manifest = folder / "r11" / "manifest.json"
    if manifest.is_file():
        for clip, text in json.loads(manifest.read_text(encoding="utf-8")).items():
            said.setdefault(f"r11/{clip}.mp4", set()).add(text)
    return said


def rank_key(level: int, card: Card, order: int, core: set[str]) -> tuple[int, int, int, int]:
    """Tier 0 or topic, then frequency (descending). A word the list gives no frequency goes after
    the others of its group, numbers among them by value. Every other tie goes by list order."""
    entry = next(
        e
        for lv in LEVELS
        for e in V.LISTS[lv]
        if (e["word"], e["pinyin"]) == (card["word"], card["pinyin"])
    )
    is_core = card["pos"] in CORE_POS or bool(
        core & {card["word"], f"{card['word']}|{card['pinyin']}"}
    )
    group = 0 if is_core else 1 + TOPICS.index(card["topic"])
    frequency = entry["frequency"]
    number = (
        NUMERALS.index(card["word"])
        if not frequency and card["word"] in NUMERALS
        else len(NUMERALS)
    )
    return group, -frequency, number, order


def core_words(level: int) -> set[str]:
    """Tier 0 whatever the part of speech: modals (grammar.json 能愿动词) and core words."""
    words = set(lines(REVIEWED / "core_words.txt"))
    for item in load(ROOT / "data" / "hsk" / "2025" / "grammar.json"):
        if item.get("detail") == "能愿动词" and item["level"] == level:
            words.update(item["content"].split("、"))
    return words


def export_card(
    card: Card, level: int, found: dict[int, list[Card]], audio: dict[str, str]
) -> Card:
    """One card of shared/schemas/words.schema.json. build() sets the rank and the gloss."""
    sense = card.get("newSenseAt")
    sentence = card["exBefore"] + card["word"] + card["exAfter"]
    say = card.get("say")
    return {
        "id": f"{card['word']}|{card['pinyin']}" + (f"@{sense}" if sense else ""),
        "word": card["word"],
        "pinyin": card["pinyin"],
        "level": level,
        "sense": sense,
        "rank": 0,
        "pos": card["pos"],
        "topic": card["topic"],
        "meanings": card["meanings"],
        "gloss": "",
        "measureWords": [
            {"word": m, "pinyin": B.measure_word_pinyin(m, found)} for m in card["measureWords"]
        ],
        "parts": [{"char": p["c"], "pinyin": p["p"], "meaning": p["g"]} for p in card["parts"]],
        "example": {
            "before": card["exBefore"],
            "after": card["exAfter"],
            "pinyin": card["exPinyin"],
            "english": card["exEnglish"],
        },
        "say": say,
        "separable": bool(card.get("separable")),
        "grammarId": card.get("grammarId"),
        "note": card.get("grammarNote"),
        "audio": {"word": audio.get(say or card["word"]), "example": audio.get(sentence)},
    }


def build() -> dict[int, list[Card]]:
    """Every exported card by level, in rank order."""
    raw = sources()
    separable = B.separable_verbs()
    found = {
        level: [B.card_from(src, level, separable, set(), False) for src in raw[level]]
        for level in LEVELS
    }
    audio = clips()
    built: dict[int, list[Card]] = {}
    for level in LEVELS:
        core = core_words(level)
        ordered = sorted(
            enumerate(found[level]), key=lambda pair: rank_key(level, pair[1], pair[0], core)
        )
        built[level] = [export_card(card, level, found, audio) for _, card in ordered]
        for rank, card in enumerate(built[level], 1):
            card["rank"] = rank
    cards = [card for level in LEVELS for card in built[level]]
    glosses = reviewed_glosses(cards)
    for card in cards:
        card["gloss"] = glosses[card["id"]]
    return built


def resolve(token: str, cards: list[Card]) -> str:
    """The id a reviewed file means: an id, or a word that has one card."""
    ids = [c["id"] for c in cards if c["id"] == token]
    ids = ids or [c["id"] for c in cards if c["word"] == token]
    if len(ids) != 1:
        raise SystemExit(f"{token}: {len(ids)} cards; write the id of one")
    return str(ids[0])


def reviewed_glosses(cards: list[Card]) -> dict[str, str]:
    """id -> gloss from glosses.txt: one line for every card."""
    glosses: dict[str, str] = {}
    for line in lines(REVIEWED / "glosses.txt"):
        token, _, gloss = line.partition(" = ")
        card = resolve(token, cards)
        if card in glosses or not gloss.strip():
            raise SystemExit(f"glosses.txt: {token} is empty or written twice")
        if V.HAN.search(gloss):
            raise SystemExit(f"glosses.txt: {token} has Chinese, which gives the answer away")
        glosses[card] = gloss.strip()
    missing = [c["id"] for c in cards if c["id"] not in glosses]
    if missing:
        raise SystemExit(f"glosses.txt: no gloss for {', '.join(missing)}")
    return glosses


def reviewed_synonyms(cards: list[Card]) -> list[list[str]]:
    """The groups of synonyms.txt as ids, in the order of the cards."""
    order = {c["id"]: n for n, c in enumerate(cards)}
    groups = []
    for line in lines(REVIEWED / "synonyms.txt"):
        group = sorted({resolve(token, cards) for token in line.split()}, key=order.__getitem__)
        if len(group) < 2 or len(group) != len(line.split()):
            raise SystemExit(f"synonyms.txt: '{line}' needs two or more different cards")
        groups.append(group)
    if len({tuple(g) for g in groups}) != len(groups):
        raise SystemExit("synonyms.txt: a group is written twice")
    return sorted(groups, key=lambda group: [order[i] for i in group])


def reviewed_swaps(cards: list[Card]) -> list[list[str]]:
    """The lines of swaps.txt as ids, in the order of the file. A card on no line has not been
    read for the gap-fill."""
    groups = []
    for line in lines(REVIEWED / "swaps.txt"):
        group = [resolve(token, cards) for token in line.split()]
        if len(set(group)) != len(group):
            raise SystemExit(f"swaps.txt: '{line[:20]}' has a card twice")
        groups.append(group)
    if len({frozenset(group) for group in groups}) != len(groups):
        raise SystemExit("swaps.txt: a line is written twice")
    alone = {group[0] for group in groups if len(group) == 1}
    if both := sorted(alone & {i for group in groups if len(group) > 1 for i in group}):
        raise SystemExit(f"swaps.txt: alone on a line and in a group: {', '.join(both)}")
    listed = {i for group in groups for i in group}
    missing = [c["id"] for c in cards if c["id"] not in listed]
    if missing:
        raise SystemExit(f"swaps.txt: no line for {', '.join(missing)}")
    return groups


def gloss_words(text: str) -> frozenset[str]:
    plain = BRACKETS.sub(" ", text.lower())
    return frozenset(re.findall(r"[a-z0-9']+", plain)) - FILLER


def nearly_same(a: str, b: str) -> bool:
    """One of the meanings (split at ; , / and "or") is the same, or most words are. Brackets
    do not count: "two (of something)" and "two (the number)" are the same answer."""
    split = r"[;,/]|\bor\b"
    meanings = [{gloss_words(p) for p in re.split(split, BRACKETS.sub(" ", t))} for t in (a, b)]
    x, y = gloss_words(a), gloss_words(b)
    share = len(x & y) / len(x | y) if x | y else 0.0
    return (
        a.lower() == b.lower() or bool((meanings[0] & meanings[1]) - {frozenset()}) or share >= NEAR
    )


def gloss_errors(cards: list[Card], groups: list[list[str]]) -> list[str]:
    """Every pair of cards with nearly the same gloss must share a synonym group."""
    together = {(a, b) for group in groups for a in group for b in group}
    return [
        f'{a["id"]} "{a["gloss"]}" and {b["id"]} "{b["gloss"]}": reword or group them'
        for a, b in itertools.combinations(cards, 2)
        if (a["id"], b["id"]) not in together and nearly_same(a["gloss"], b["gloss"])
    ]


def released_errors(ids: Iterable[str], released: list[str], folder: str = "words") -> list[str]:
    """A released id never disappears, and every exported id is in the list of released ids."""
    now = set(ids)
    errors = [
        f"{i}: released id is gone; a learner's progress points at it"
        for i in sorted(set(released) - now)
    ]
    errors += [
        f"{i}: new id; add it to scripts/{folder}/released_ids.txt"
        for i in sorted(now - set(released))
    ]
    return errors


def dropped_measure_words() -> list[str]:
    """The measure words of the sources that no exported card shows, with the reason."""
    found = []
    for level, cards in sources().items():
        for src in cards:
            for word in src.get("measureWords", []):
                if reason := B.measure_word_drop(word, src):
                    found.append(f"HSK {level} {src['word']} {word}: {reason}")
    return found


def render(cards: list[Any]) -> str:
    """A JSON array with one item per line."""
    body = ",\n".join(json.dumps(card, ensure_ascii=False) for card in cards)
    return f"[\n{body}\n]\n" if cards else "[]\n"


def main() -> int:
    parser = argparse.ArgumentParser(description=(__doc__ or "").splitlines()[0])
    parser.add_argument("--report", action="store_true", help="list the measure words left out")
    args = parser.parse_args()
    built = build()
    cards = [card for level in LEVELS for card in built[level]]
    groups = reviewed_synonyms(cards)
    swaps = reviewed_swaps(cards)
    ids = [card["id"] for card in cards]
    errors = released_errors(ids, lines(REVIEWED / "released_ids.txt"))
    errors += gloss_errors(cards, groups)
    if errors:
        print("\n".join(errors), file=sys.stderr)
        return 1
    OUT.mkdir(parents=True, exist_ok=True)
    for level in LEVELS:
        (OUT / f"hsk{level}.json").write_bytes(render(built[level]).encode("utf-8"))
    (OUT / "synonyms.json").write_bytes(render(groups).encode("utf-8"))
    (OUT / "swaps.json").write_bytes(render(swaps).encode("utf-8"))
    print(f"{len(ids)} cards and {len(groups)} synonym groups and {len(swaps)} swap lines written")
    if args.report:
        print("\n".join(dropped_measure_words()))
    return 0


if __name__ == "__main__":
    sys.exit(main())

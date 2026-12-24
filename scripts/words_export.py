"""Build data/content/words/ from the sources. The output is byte-identical on every run and system.

Sources: the cards of data/vocab_gen/, the word lists and grammar of data/hsk/2025/, the recordings
listed in assets/audio/, and the reviewed files of scripts/words/ (what a person or model writes).
Never edit the output.

  python scripts/words_export.py            write the files
  python scripts/words_export.py --report   also list the measure words left out
"""

import argparse
import glob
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

Card = dict[str, Any]


def load(path: Path) -> Any:
    return json.loads(path.read_text(encoding="utf-8"))


def lines(path: Path) -> list[str]:
    """The lines of a reviewed file, without blank lines and comments."""
    text = path.read_text(encoding="utf-8")
    return [line for line in text.splitlines() if line.strip() and not line.startswith("#")]


def sources() -> dict[int, list[Card]]:
    """The source cards by the level whose list shows them: later senses first, then list order."""
    gen = ROOT / "data" / "vocab_gen"
    made: dict[tuple[str, int], Card] = {}
    for name in sorted(glob.glob(str(gen / "out" / "*.json"))):
        for card in load(Path(name)):
            made.setdefault((card["word"], card["level"]), card)
    hand: dict[tuple[str, int], Card] = {}
    found: dict[int, list[Card]] = {level: [] for level in LEVELS}
    for card in load(gen / "existing.json"):
        if card.get("newSenseAt"):
            found[card["newSenseAt"]].append(card)
        else:
            hand[card["word"], card["level"]] = card
    for level in LEVELS:
        for entry in V.LISTS[level]:
            key = (entry["word"], level)
            found[level].append(hand.get(key) or made[key])
    return found


def clips() -> dict[str, str]:
    """Recorded text -> path under assets/audio/: round 11, then the older clips of the README."""
    audio = ROOT / "assets" / "audio"
    paths: dict[str, str] = {}
    manifest = load(audio / "r11" / "manifest.json")
    for clip in sorted(manifest):
        paths.setdefault(manifest[clip], f"r11/{clip}.mp4")
    readme = (audio / "README.md").read_text(encoding="utf-8")
    for name, text in re.findall(r"^\| `([\w/-]+\.mp4)` \| Yun \| (.*?) \|", readme, re.M):
        paths.setdefault(text, name)
    return paths


def measure_word_pinyin(word: str, found: dict[int, list[Card]]) -> str:
    """The pinyin of the word's own card, or the one reading of a character without a card (杯)."""
    for level in LEVELS:
        for card in found[level]:
            if card["word"] == word and not card.get("newSenseAt"):
                return str(card["pinyin"])
    readings = sorted(V.CHARS.get(word, (0, set()))[1])
    if len(readings) != 1:
        raise SystemExit(f"measure word {word} has no card and no single reading")
    return readings[0]


def rank_key(level: int, card: Card, order: int, core: set[str]) -> tuple[int, int, int, int, int]:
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
    return group, 0 if frequency else 1, -frequency, number, order


def core_words(level: int) -> set[str]:
    """Tier 0 whatever the part of speech: modal verbs (grammar.json 能愿动词) and the core words."""
    words = set(lines(REVIEWED / "core_words.txt"))
    for item in load(ROOT / "data" / "hsk" / "2025" / "grammar.json"):
        if item.get("detail") == "能愿动词" and item["level"] == level:
            words.update(item["content"].split("、"))
    return words


def export_card(
    card: Card, level: int, found: dict[int, list[Card]], audio: dict[str, str]
) -> Card:
    """One card of shared/schemas/words.schema.json. build() sets the rank."""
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
        "gloss": card["meanings"][0],
        "measureWords": [
            {"word": m, "pinyin": measure_word_pinyin(m, found)} for m in card["measureWords"]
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
    return built


def released_errors(ids: Iterable[str], released: list[str]) -> list[str]:
    """A released id never disappears, and every exported id is in the list of released ids."""
    now = set(ids)
    errors = [
        f"{i}: released id is gone; a learner's progress points at it"
        for i in sorted(set(released) - now)
    ]
    errors += [
        f"{i}: new id; add it to scripts/words/released_ids.txt"
        for i in sorted(now - set(released))
    ]
    return errors


def dropped_measure_words() -> list[str]:
    """The measure words of the sources that no exported card shows, with the reason."""
    separable = B.separable_verbs()
    found = []
    for level, cards in sources().items():
        for src in cards:
            kept = B.card_from(src, level, separable, set(), False)["measureWords"]
            for word in src.get("measureWords", []):
                if word not in kept:
                    above = V.word_level(word) > src["level"]
                    reason = "above the card's level" if above else "the card is not a noun"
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
    ids = [card["id"] for level in LEVELS for card in built[level]]
    errors = released_errors(ids, lines(REVIEWED / "released_ids.txt"))
    if errors:
        print("\n".join(errors), file=sys.stderr)
        return 1
    OUT.mkdir(parents=True, exist_ok=True)
    for level in LEVELS:
        (OUT / f"hsk{level}.json").write_bytes(render(built[level]).encode("utf-8"))
    (OUT / "synonyms.json").write_bytes(render([]).encode("utf-8"))
    print(f"{len(ids)} cards written")
    if args.report:
        print("\n".join(dropped_measure_words()))
    return 0


if __name__ == "__main__":
    sys.exit(main())

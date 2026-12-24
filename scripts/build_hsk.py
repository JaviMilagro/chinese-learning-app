"""Build clean HSK 3.0 word lists (JSON) from the raw files in data/hsk/raw/.

Source: https://github.com/krmanik/HSK-3.0 (commit in data/hsk/raw/SOURCE_COMMIT).
Run from the repo root:  python3 scripts/build_hsk.py

Output, in data/hsk/2025/ (the 2025 revised syllabus):
  hsk1.json … hsk6.json, hsk7-9.json   one entry per word and reading, filed under the
                                        lowest level that introduces it (HSK 7–9 is level 7)
  levels.json                           per-level counts, the only place counts come from: words,
                                        and characters written by hand
"""

import csv
import html
import json
import re
import sys
from collections.abc import Iterable, Iterator
from pathlib import Path
from typing import Any

ROOT = Path(__file__).resolve().parent.parent
RAW = ROOT / "data" / "hsk" / "raw"
OUT = ROOT / "data" / "hsk"
FILES = {"1": 1, "2": 2, "3": 3, "4": 4, "5": 5, "6": 6, "7-9": 7}  # file suffix -> level number
LABELS = {n: f"HSK {s.replace('-', '–')}" for s, n in FILES.items()}

csv.field_size_limit(2**31 - 1)  # sys.maxsize overflows on Windows

LI = re.compile(r"<li>(.*?)</li>", re.S)
TAG = re.compile(r"<[^>]+>")
CL = re.compile(r"([㐀-鿿]+)(?:\|[㐀-鿿]+)?\[[a-z]+\d\]")
NOISE = re.compile(
    r"^(old |archaic |erhua )?variant of |^also pr\. |^see [㐀-鿿]|^used in [㐀-鿿]", re.I
)


# a word, character or grammar entry as written to the JSON files
Entry = dict[str, Any]


def clean(text: str) -> str:
    return html.unescape(TAG.sub("", text)).strip()


def norm(pinyin: str) -> str:
    """Compare readings ignoring spaces, hyphens, apostrophes and stray tone digits."""
    return re.sub(r"[\s\d'’-]", "", pinyin)


def to_level(text: str) -> int:
    text = text.strip()
    return 7 if text.startswith("7") else int(text)


def parse_level(cell: str) -> tuple[int, list[int]]:
    """'2（6）' -> (2, [6]); '1（2）（4）' -> (1, [2, 4]); '7-9' -> (7, [])."""
    m = re.match(r"\s*(\d+(?:-\d+)?)", cell)
    if not m:
        raise ValueError(f"unreadable level cell {cell!r}")
    extra = [
        to_level(x)
        for group in re.findall(r"（([^）]+)）", cell)
        for x in re.split(r"[、,，]", group)
        if x.strip()
    ]
    return to_level(m.group(1)), extra


def split_items(items: list[str]) -> tuple[list[str], list[str]]:
    """Separate CC-CEDICT 'CL:' entries (measure words) from real meanings."""
    meanings: list[str] = []
    measure: list[str] = []
    for it in items:
        if it.startswith("CL:"):
            measure += [w for w in CL.findall(it) if w not in measure]
        elif it and not NOISE.search(it) and it not in meanings:
            meanings.append(it)
    return meanings, measure


def read_2025(suffix: str) -> Iterator[Entry]:
    path = RAW / "2025" / f"hsk{suffix}.tsv"
    with open(path, encoding="utf-8") as tsv:
        rows = list(csv.reader(tsv, delimiter="\t", quoting=csv.QUOTE_NONE))
    for n, row in enumerate(rows, 1):
        if len(row) < 8 or row[0].startswith("#"):
            continue
        word, _trad, pinyin, _zhuyin, lvl, pos, freq, body = row[:8]
        # body = several CC-CEDICT entries, each: pinyin span + <ul>…</ul>
        senses = re.findall(r'class="pinYinWrapper">(.*?)<ul>(.*?)</ul>', body, re.S)
        wanted: list[str] = []
        fallback: list[str] = []
        for py, ul in senses:
            items = [clean(x) for x in LI.findall(ul)]
            fallback += items
            # same reading; case kept so surnames (Huā) are skipped
            if norm(clean(py)) == norm(pinyin):
                wanted += items
        meanings, measure = split_items(wanted)
        if not meanings:  # e.g. 血 xiě only says "see 血[xue4]": use every reading
            meanings, measure = split_items(fallback)
        if not meanings:  # e.g. 标识 is only "variant of 标志": keep that note rather than nothing
            meanings = [x for x in fallback if not x.startswith("CL:")]
        try:
            level, extra = parse_level(lvl)
        except ValueError as err:
            raise ValueError(f"{path.name}:{n}: {err}") from None
        yield {
            "word": word,
            "pinyin": pinyin,
            "level": level,
            "alsoInLevels": extra,
            "pos": [p.strip("（）()") for p in pos.split("、") if p.strip("（）()")],
            "frequency": int(freq) if freq.isdigit() else None,
            "meanings": meanings,
            "measureWords": measure,
        }


def merge(entries_by_file: Iterable[tuple[int, Entry]]) -> list[Entry]:
    """One entry per (word, reading), filed under the lowest level that introduces it.

    The source lists a word again in every level that adds a sense (好 hǎo is in HSK 1, 2
    and 4); different readings stay separate entries (还 hái HSK 1, 还 huán HSK 3).
    """
    merged: dict[tuple[str, str], tuple[Entry, set[int]]] = {}
    for file_level, entry in entries_by_file:
        key = (entry["word"], norm(entry["pinyin"]))
        levels = {file_level, entry["level"], *entry["alsoInLevels"]}
        if key not in merged:
            merged[key] = (entry, levels)
            continue
        first, seen = merged[key]
        seen |= levels
        for field in ("meanings", "measureWords", "pos"):
            first[field] += [x for x in entry[field] if x not in first[field]]
    result = []
    for entry, levels in merged.values():
        entry["level"] = min(levels)
        entry["alsoInLevels"] = sorted(levels - {entry["level"]})
        result.append(entry)
    return result


def official_counts() -> dict[int, int]:
    """Cumulative size of the official 2025 word list (homographs numbered separately,
    e.g. 花1, 花2)."""
    total = 0
    counts: dict[int, int] = {}
    for suffix, level in FILES.items():
        words = (RAW / "2025-words" / f"hsk{suffix}.txt").read_text(encoding="utf-8")
        total += sum(1 for line in words.split("\n") if line.strip())
        counts[level] = total
    return counts


def handwriting_counts(characters: list[Entry]) -> dict[int, int]:
    """Characters written by hand at each level. HSK 1 has no list of its own: it shares the one of
    HSK 1–2."""
    return {
        level: sum(c["handwriteLevel"] == max(level, 2) for c in characters)
        for level in FILES.values()
    }


def write(
    version: str,
    entries: list[Entry],
    official: dict[int, int] | None = None,
    handwriting: dict[int, int] | None = None,
) -> list[Entry]:
    folder = OUT / version
    folder.mkdir(parents=True, exist_ok=True)
    levels: list[Entry] = []
    cumulative = 0
    for suffix, level in FILES.items():
        rows = [e for e in entries if e["level"] == level]
        (folder / f"hsk{suffix}.json").write_text(
            json.dumps(rows, ensure_ascii=False, indent=1) + "\n", encoding="utf-8", newline="\n"
        )
        cumulative += len(rows)
        info = {
            "level": level,
            "label": LABELS[level],
            "file": f"hsk{suffix}.json",
            "entries": len(rows),
            "cumulativeEntries": cumulative,
        }
        if official:
            info["officialCumulativeWords"] = official[level]
        if handwriting:
            info["handwritingCharacters"] = handwriting[level]
        levels.append(info)
    (folder / "levels.json").write_text(
        json.dumps(levels, ensure_ascii=False, indent=1) + "\n", encoding="utf-8", newline="\n"
    )
    return levels


def hanzi_list(name: str) -> list[str]:
    text = (RAW / "2025-hanzi" / name).read_text(encoding="utf-8")
    return [c for c in text if "㐀" <= c <= "鿿"]


def build_characters(words: list[Entry]) -> list[Entry]:
    """Characters of the 2025 syllabus: when each is to be recognised and when handwritten.

    The syllabus lists handwriting for HSK 1–2 together, so those characters get
    handwriteLevel 2. Readings come from the character's own entries in the word list
    (most common first); characters that are never a word on their own have none yet.
    """
    single: dict[str, list[Entry]] = {}
    for e in sorted(words, key=lambda e: (e["level"], -(e.get("frequency") or 0))):
        if len(e["word"]) == 1:
            single.setdefault(e["word"], []).append(
                {"pinyin": e["pinyin"], "level": e["level"], "meanings": e["meanings"][:5]}
            )
    chars: dict[str, Entry] = {}
    for suffix, level in FILES.items():
        for c in hanzi_list(f"recognition{suffix}.txt"):
            chars.setdefault(c, {"char": c, "level": level, "handwriteLevel": None})
    for suffix, level in (("1-2", 2), ("3", 3), ("4", 4), ("5", 5), ("6", 6), ("7-9", 7)):
        for c in hanzi_list(f"handwritten{suffix}.txt"):
            if c not in chars:
                raise ValueError(f"handwritten character {c} is missing from the recognition lists")
            chars[c]["handwriteLevel"] = chars[c]["handwriteLevel"] or level
    examples: dict[str, list[Entry]] = {}
    for e in sorted(words, key=lambda e: (e["level"], -(e.get("frequency") or 0))):
        for c in set(e["word"]):
            if c in chars and len(examples.setdefault(c, [])) < 3 and len(e["word"]) > 1:
                examples[c].append(
                    {
                        "word": e["word"],
                        "pinyin": e["pinyin"],
                        "level": e["level"],
                        "meaning": e["meanings"][0],
                    }
                )
    for c, info in chars.items():
        stroke_file = ROOT / "data" / "strokes" / f"{c}.json"
        info["strokes"] = (
            len(json.loads(stroke_file.read_text(encoding="utf-8"))["strokes"])
            if stroke_file.exists()
            else None
        )
        info["readings"] = single.get(c, [])
        info["examples"] = examples.get(c, [])
    return list(chars.values())


def build_grammar() -> list[Entry]:
    """Grammar points of the 2025 syllabus, with a stable id per level and position."""
    points = []
    for suffix, level in FILES.items():
        for n, row in enumerate(
            json.loads((RAW / "2025-grammar" / f"hsk{suffix}.json").read_text(encoding="utf-8")), 1
        ):
            points.append(
                {
                    "id": f"G{level}-{n:03d}",
                    "level": level,
                    "category": row["类别"],
                    "name": row["类别名称"],
                    "detail": row["细目"],
                    "content": row["语法内容"],
                }
            )
    return points


def main() -> None:
    words_2025 = merge((level, e) for suffix, level in FILES.items() for e in read_2025(suffix))
    characters = build_characters(words_2025)
    levels = write("2025", words_2025, official_counts(), handwriting_counts(characters))
    empty = sum(1 for e in words_2025 if not e["meanings"])
    print("2025", [(row["label"], row["entries"]) for row in levels], "no meaning:", empty)

    for name, rows in (("characters.json", characters), ("grammar.json", build_grammar())):
        (OUT / "2025" / name).write_text(
            json.dumps(rows, ensure_ascii=False, indent=1) + "\n", encoding="utf-8", newline="\n"
        )
        print(name, len(rows))


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")  # type: ignore[union-attr]
    main()

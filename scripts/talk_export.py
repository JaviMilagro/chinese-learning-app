"""Build data/content/talk/ from the sources. Byte-identical on every system.

Sources: the openers and topics of the prototypes (scripts/units/talktome.js), the conversation
starters in scripts/talk/starters.txt, and the recordings of assets/audio/. Never edit the output.
"""

import json
import sys
from typing import Any

import prototype_units as P
import words_export as W

REVIEWED = W.ROOT / "scripts" / "talk"
OUT = W.ROOT / "data" / "content" / "talk"
UNIT = W.ROOT / "scripts" / "units" / "talktome.js"
Line = dict[str, Any]


def line(line_id: str, hanzi: str, pinyin: str, english: str, clips: dict[str, str]) -> Line:
    return {
        "id": line_id,
        "hanzi": hanzi,
        "pinyin": pinyin,
        "english": english,
        "audio": clips.get(hanzi),
    }


def starters(clips: dict[str, str]) -> dict[int, list[Line]]:
    found: dict[int, list[Line]] = {level: [] for level in W.LEVELS}
    for row in W.lines(REVIEWED / "starters.txt"):
        level, line_id, hanzi, pinyin, english = (part.strip() for part in row.split("|"))
        found[int(level)].append(line(line_id, hanzi, pinyin, english, clips))
    return found


def build() -> dict[int, dict[str, Any]]:
    clips = W.clips()
    openers, topics = P.table(UNIT, "[TTM_FREE_OPENERS, TTM_TOPICS_BY_LEVEL]")
    said = starters(clips)
    built = {}
    for level in W.LEVELS:
        o = openers[str(level)]
        built[level] = {
            "opener": line(o["id"], o["zh"], o["pinyin"], o["en"], clips),
            "starters": said[level],
            "topics": [
                {
                    "id": t["id"],
                    "title": t["title"],
                    "hanzi": t["zh"],
                    "pinyin": t["pinyin"],
                    "scene": t["scene"],
                    "targetGrammarIds": t["targetGrammarIds"],
                    "firstMessage": line(
                        f"{t['id']}_open",
                        t["firstMessage"]["zh"],
                        t["firstMessage"]["pinyin"],
                        t["firstMessage"]["en"],
                        clips,
                    ),
                }
                for t in topics[str(level)]
            ],
        }
    return built


def ids_of(talk: dict[str, Any]) -> list[str]:
    openings = [t["firstMessage"]["id"] for t in talk["topics"]]
    said = [talk["opener"], *talk["starters"]]
    return [n["id"] for n in said] + [t["id"] for t in talk["topics"]] + openings


def render(talk: dict[str, Any]) -> str:
    """One line or topic per line of the file."""

    def one(value: Any) -> str:
        return json.dumps(value, ensure_ascii=False)

    def rows(values: list[Any]) -> str:
        return "[\n" + ",\n".join(one(v) for v in values) + "\n]"

    return (
        f'{{\n"opener": {one(talk["opener"])},\n'
        f'"starters": {rows(talk["starters"])},\n'
        f'"topics": {rows(talk["topics"])}\n}}\n'
    )


def main() -> int:
    built = build()
    ids = [i for talk in built.values() for i in ids_of(talk)]
    errors = W.released_errors(ids, W.lines(REVIEWED / "released_ids.txt"), "talk")
    if errors:
        print("\n".join(errors))
        return 1
    OUT.mkdir(parents=True, exist_ok=True)
    for level, talk in built.items():
        (OUT / f"hsk{level}.json").write_text(render(talk), encoding="utf-8", newline="\n")
    lines = sum(1 + len(t["starters"]) + len(t["topics"]) for t in built.values())
    silent = [i for t in built.values() for i in silent_lines(t)]
    print(f"{lines} talk lines written, {len(silent)} without a recording: {' '.join(silent)}")
    return 0


def silent_lines(talk: dict[str, Any]) -> list[str]:
    said = [talk["opener"], *talk["starters"], *(t["firstMessage"] for t in talk["topics"])]
    return [n["id"] for n in said if n["audio"] is None]


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")  # type: ignore[union-attr]
    sys.exit(main())

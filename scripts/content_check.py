"""Validate the content files against shared/schemas and the rules a schema cannot express.

usage: python scripts/content_check.py [data/content]   (exit 1 on any error)

Contract: docs/contracts/content.md. Level and segmentation logic come from vocab_check.py.
"""

import json
import re
import sys
from collections.abc import Iterator
from pathlib import Path
from typing import Any

from jsonschema import Draft202012Validator
from referencing import Registry, Resource

import vocab_check as V

ROOT = Path(__file__).resolve().parent.parent
HSK = ROOT / "data" / "hsk" / "2025"
SCHEMAS = ROOT / "shared" / "schemas"

# Order matters: a file is read after the files its rules refer to.
FILES = [
    (r"exam-formats\.json", "exam-formats"),
    (r"words/hsk([1-7])\.json", "words"),
    (r"words/synonyms\.json", "synonyms"),
    (r"characters/hsk([23])\.json", "characters"),
    (r"characters/groups\.json", "groups"),
    (r"writing/sentences\.json", "writing-sentences"),
    (r"listening/clips\.json", "listening-clips"),
    (r"talk/hsk([1-7])\.json", "talk"),
    (r"speaking/(hsk[3-7]-[1-9][0-9]*)\.json", "speaking"),
]


def read(path: Path) -> Any:
    return json.loads(path.read_text(encoding="utf-8"))


def schema_validator(name: str) -> Draft202012Validator:
    resources = [(p.name, Resource.from_contents(read(p))) for p in SCHEMAS.glob("*.json")]
    registry: Registry[Any] = Registry().with_resources(resources)
    return Draft202012Validator({"$ref": f"{name}.schema.json"}, registry=registry)


def strings(node: Any) -> Iterator[str]:
    if isinstance(node, str):
        yield node
    elif isinstance(node, dict | list):
        for child in node.values() if isinstance(node, dict) else node:
            yield from strings(child)


class Checker:
    def __init__(self, assets: Path) -> None:
        self.assets = assets
        self.errors: list[str] = []
        self.where = ""
        self.ids: set[tuple[str, str]] = set()
        self.words: set[str] = set()
        self.formats: dict[int, Any] = {}
        self.grammar = {g["id"]: g["level"] for g in read(HSK / "grammar.json")}
        self.chars = {c["char"]: c for c in read(HSK / "characters.json")}

    def need(self, ok: bool, message: str) -> None:
        if not ok:
            self.errors.append(f"{self.where}: {message}")

    # content.md rule 1: one id per item
    def unique(self, kind: str, item_id: str) -> None:
        self.need((kind, item_id) not in self.ids, f"duplicate {kind} id {item_id}")
        self.ids.add((kind, item_id))

    # content.md rule 3: a level-N text uses words of levels 1..N only
    def segments(self, segs: list[str], level: int, own: str = "") -> None:
        for seg in segs:
            hard = V.word_level(seg) > level
            # as vocab_check: longest match may glue two easy words into a harder one
            if seg != own and hard and not (len(seg) > 1 and V.decomposable(seg, level)):
                self.need(False, f"{seg} is above HSK {level}")

    def text(self, level: int, *texts: str | None) -> None:
        for text in texts:
            for run in re.findall(f"{V.HAN.pattern}+", text or ""):
                self.segments(V.segment(run), level)

    # docs/test-me.md §5.5 rule 4
    def grammar_ids(self, level: int, ids: list[str | None]) -> None:
        for gid in filter(None, ids):
            self.need(self.grammar.get(gid, 99) <= level, f"{gid} is not grammar of HSK 1-{level}")

    # content.md rule 6 and "Character card": every audio and picture path exists
    def paths(self, doc: Any) -> None:
        for value in strings(doc):
            for suffix, folder in ((".mp4", "audio"), (".webp", "images")):
                if value.endswith(suffix):
                    found = (self.assets / folder / value).is_file()
                    self.need(found, f"missing file assets/{folder}/{value}")

    def exam_formats(self, doc: Any, _: str) -> None:
        self.need([f["level"] for f in doc["levels"]] == list(range(1, 8)), "levels must be 1..7")
        for fmt in doc["levels"]:
            self.formats[fmt["level"]] = fmt
            self.need((fmt["passScore"] or 0) <= fmt["maxScore"], "passScore above maxScore")
            for sections in (fmt["sections"], fmt["miniSections"] or []):
                parts = [p["id"] for s in sections for p in s["parts"]]
                self.need(len(parts) == len(set(parts)), f"repeated part at HSK {fmt['level']}")
                for s in sections:
                    ok = all(p["id"].startswith(s["id"]) for p in s["parts"])
                    self.need(ok, f"part outside section {s['id']} at HSK {fmt['level']}")

    def words_file(self, doc: Any, level: str) -> None:
        ranks = sorted(c["rank"] for c in doc)
        self.need(ranks == list(range(1, len(doc) + 1)), "rank must run 1..number of cards")
        for c in doc:
            lv, word, sense = c["level"], c["word"], c["sense"]
            self.unique("word", c["id"])
            self.words.add(c["id"])
            suffix = f"@{sense}" if sense else ""
            self.need(c["id"] == f"{word}|{c['pinyin']}{suffix}", f"id {c['id']} does not match")
            self.need(lv == int(level) and sense in (None, lv), f"{c['id']}: wrong level")
            self.need("".join(p["char"] for p in c["parts"]) == word, f"{c['id']}: wrong parts")
            ex = c["example"]
            self.segments(V.segment_card(ex["before"], word, ex["after"]), lv, own=word)
            self.text(lv, *(m["word"] for m in c["measureWords"]))
            if c["say"]:
                self.need(word in c["say"], f"{c['id']}: say must contain the word")
                self.errors += V.say_errors(c["say"], word, lv)
            self.grammar_ids(lv, [c["grammarId"]])

    def synonyms(self, doc: Any, _: str) -> None:
        for word_id in (i for group in doc for i in group):
            self.need(word_id in self.words, f"no word card {word_id}")

    def characters(self, doc: Any, level: str) -> None:
        for c in doc:
            char, lv = c["char"], c["level"]
            self.unique("character", char)
            listed = self.chars.get(char, {})
            hand = listed.get("handwriteLevel")
            self.need(lv == int(level) and hand in ((1, 2) if lv == 2 else (3,)), f"{char}: level")
            self.need(c["firstLevel"] == listed.get("level"), f"{char}: wrong firstLevel")
            # content.md "Character card": stroke counts come from data/strokes/
            self.need((ROOT / "data" / "strokes" / f"{char}.json").is_file(), f"{char}: no strokes")
            self.need(char in c["exampleWord"]["word"], f"{char}: not in its example word")
            r = c["recall"]
            self.text(lv, r["before"] + char + r["after"], c["exampleWord"]["word"])

    def groups(self, doc: Any, _: str) -> None:
        for g in doc["components"]:
            self.unique("component", g["component"])

    def writing_sentences(self, doc: Any, _: str) -> None:
        for t in doc:
            self.unique("writing task", t["id"])
            model = t["modelSentence"]["hanzi"]
            self.text(t["level"], t["word"], model)
            # docs/writing.md, Sentence Practice: the model passes the learner's own checks
            self.need(t["word"] in model, f"{t['id']}: model sentence lacks the word")
            self.need(len(V.HAN.findall(model)) >= t["minHanzi"], f"{t['id']}: model too short")

    # docs/listening.md §4.2
    def listening_clips(self, doc: Any, _: str) -> None:
        for clip in doc:
            cid, lv = clip["id"], clip["level"]
            self.unique("clip", cid)
            self.need(cid.startswith(f"hsk{lv}-"), f"{cid}: id and level differ")
            lines = {n["id"] for n in clip["lines"]}
            self.need(len(lines) == len(clip["lines"]), f"{cid}: repeated line id")
            self.need(set(clip["audio"]["lines"]) == set(map(str, lines)), f"{cid}: line audio")
            self.text(lv, clip["titleZh"], *(n["zh"] for n in clip["lines"]))
            self.grammar_ids(lv, clip["grammarIds"])
            for q in clip["questions"]:
                self.unique("clip question", q["id"])
                self.need(q["id"].startswith(f"{cid}/"), f"{q['id']}: not in clip {cid}")
                self.need(q["correct"] < len(q["options"]), f"{q['id']}: no such option")
                self.need(set(q["evidenceLineIds"]) <= lines, f"{q['id']}: no such line")
                self.text(lv, q.get("promptZh"), q["grammarSummary"], q["explanation"])
                self.text(lv, *(o["text"] for o in q["options"]))
                self.grammar_ids(lv, q["grammarIds"])

    def talk(self, doc: Any, level: str) -> None:
        lv = int(level)
        lines = [doc["opener"], *doc["starters"]]
        for topic in doc["topics"]:
            self.unique("topic", topic["id"])
            lines.append(topic["firstMessage"])
            self.text(lv, topic["hanzi"], topic["scene"])
            self.grammar_ids(lv, topic["targetGrammarIds"])
        for line in lines:
            self.unique("talk line", line["id"])
            self.text(lv, line["hanzi"])

    def speaking(self, doc: Any, set_id: str) -> None:
        lv = doc["level"]
        self.need(doc["setId"] == set_id and set_id.startswith(f"hsk{lv}-"), "setId, level, name")
        for item in [*doc["repeat"], *doc["pictures"], *doc["questions"]]:
            self.unique("speaking item", item["id"])
            self.need(item["id"].startswith(f"{set_id}/"), f"{item['id']}: not in {set_id}")
            self.text(lv, item.get("hanzi"))
            self.grammar_ids(lv, item.get("grammarIds", []))


def check(content: Path, assets: Path = ROOT / "assets") -> tuple[int, list[str]]:
    """Returns (files checked, errors)."""
    checker = Checker(assets)
    left = {p.relative_to(content).as_posix(): p for p in content.rglob("*") if p.is_file()}
    count = len(left)
    for pattern, schema in FILES:
        validator = schema_validator(schema)
        for name in sorted(left):
            match = re.fullmatch(pattern, name)
            if not match:
                continue
            checker.where = name
            doc = read(left.pop(name))
            problems = list(validator.iter_errors(doc))
            for e in problems:
                checker.need(False, f"{e.json_path}: {e.message[:200]}")
            if not problems:  # the rules assume the shape
                rules = getattr(
                    checker, {"words": "words_file"}.get(schema, schema.replace("-", "_"))
                )
                rules(doc, match[1] if match.groups() else "")
                checker.paths(doc)
    checker.errors += [f"{name}: not a content file of docs/contracts/content.md" for name in left]
    return count, checker.errors


def main(args: list[str]) -> int:
    content = Path(args[0]) if args else ROOT / "data" / "content"
    count, errors = check(content)
    for e in errors:
        print(e)
    print(f"{count} content files, {len(errors)} errors")
    return 1 if errors else 0


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")  # type: ignore[union-attr]
    sys.exit(main(sys.argv[1:]))

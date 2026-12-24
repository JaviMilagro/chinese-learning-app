"""Validate the content files against shared/schemas and the rules a schema cannot express.

usage: python scripts/content_check.py [data/content]   (exit 1 on any error)

Contract: docs/contracts/content.md. Level and segmentation logic come from vocab_check.py.
"""

import json
import os
import re
import sys
import unicodedata
from collections.abc import Iterator
from pathlib import Path
from typing import Any, NamedTuple

from jsonschema import Draft202012Validator
from referencing import Registry, Resource

import vocab_check as V

ROOT = Path(__file__).resolve().parent.parent
HSK = ROOT / "data" / "hsk" / "2025"
SCHEMAS = ROOT / "shared" / "schemas"

# The content files that have been exported, each with its number of entries (see size()). Add a
# file here in the pull request that exports it: after that it cannot disappear or change size
# without a change to this list.
EXPECTED: dict[str, int] = {}

# docs/test-me-speaking.md §3.1: repeat (or retell) items, pictures, questions. There is no
# speaking test at HSK 1-2, and HSK 7-9 has no set of this shape.
SPEAKING_COUNTS = {3: (8, 5, 2), 4: (2, 1, 2), 5: (2, 1, 2), 6: (2, 1, 2)}

# (word, pinyin) -> alsoInLevels, per list level
Lists = dict[int, dict[tuple[str, str], list[int]]]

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


def unique_keys(pairs: list[tuple[str, Any]]) -> dict[str, Any]:
    keys = [k for k, _ in pairs]
    if len(keys) != len(set(keys)):
        raise ValueError(f"duplicate key {max(keys, key=keys.count)!r}")
    return dict(pairs)


def no_constant(name: str) -> None:
    raise ValueError(f"{name} is not JSON")


def read(path: Path) -> Any:
    text = path.read_text(encoding="utf-8")
    return json.loads(text, object_pairs_hook=unique_keys, parse_constant=no_constant)


def word_lists() -> Lists:
    names = {level: f"hsk{level}.json" for level in range(1, 7)} | {7: "hsk7-9.json"}
    return {
        level: {(w["word"], w["pinyin"]): w["alsoInLevels"] for w in read(HSK / name)}
        for level, name in names.items()
    }


def exact_file(root: Path, relative: str) -> bool:
    """is_file() that also compares the case of every part, on every system."""
    for part in relative.split("/"):
        if not root.is_dir() or part not in os.listdir(root):
            return False
        root = root / part
    return root.is_file()


def size(doc: Any) -> int:
    """Entries of a content file: the list itself, or the lengths of its top-level lists."""
    if isinstance(doc, list):
        return len(doc)
    return sum(len(v) for v in doc.values() if isinstance(v, list))


def schema_validator(name: str) -> Draft202012Validator:
    resources = [(p.name, Resource.from_contents(read(p))) for p in SCHEMAS.glob("*.json")]
    registry: Registry[Any] = Registry().with_resources(resources)
    return Draft202012Validator({"$ref": f"{name}.schema.json"}, registry=registry)


def letters(pinyin: str) -> str:
    """Pinyin without spaces, punctuation and capitals, to find a quote in a line."""
    return "".join(c for c in pinyin.lower() if c.isalpha())


def parts_read(parts: list[str], reading: str) -> bool:
    """vocab_check.py's rule: one part per syllable, with its citation tone where the word's is
    neutral."""
    try:
        syllables = V.tokenize(reading)
    except ValueError:
        return False
    if len(syllables) != len(parts):  # 谁 and the like: nothing to line up
        return len(parts) == 1
    return all(V._part_ok(p, s) for p, s in zip(parts, syllables, strict=True))


def strings(node: Any) -> Iterator[str]:
    if isinstance(node, str):
        yield node
    elif isinstance(node, dict | list):
        for child in node.values() if isinstance(node, dict) else node:
            yield from strings(child)


class Checker:
    def __init__(self, assets: Path, lists: Lists) -> None:
        self.assets = assets
        self.errors: list[str] = []
        self.lists = lists
        self.easy: list[str] = []
        self.warnings: list[str] = []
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

    # content.md rule 3 and docs/test-me.md §5.5 rule 1: a level-N text uses words of levels 1..N
    def text(self, level: int, *texts: str | None, alone: str = "") -> None:
        """`alone` is a character card's own character: standing alone it is what is taught."""
        for text in texts:
            for run in re.findall(f"{V.HAN.pattern}+", text or ""):
                piece: list[str] = []
                for seg in [*V.segment(run), None]:
                    if seg is None or seg == alone:
                        self.piece(level, piece)
                        piece = []
                    else:
                        piece.append(seg)

    def piece(self, level: int, segs: list[str]) -> None:
        hard = [s for s in segs if V.word_level(s) > level]
        easy = [s for s in hard if len(s) > 1 and V.decomposable(s, level)]
        # longest match is one reading of the run: any split within the level will do
        if hard and not V.decomposable("".join(segs), level):
            for seg in (s for s in hard if s not in easy):
                self.need(False, f"{seg} is above HSK {level}")
        else:
            self.easy += [f"{self.where}: {s} is above HSK {level}" for s in easy]

    def pinyin(self, hanzi: str, pinyin: str, word: str = "", after: str = "") -> None:
        """Syllables and tones of `hanzi + word + after`, by the rules of vocab_check.py."""
        card = {"exBefore": hanzi, "word": word, "exAfter": after, "exPinyin": pinyin}
        errors: list[str] = []
        warnings: list[str] = []
        V.check_pinyin(card, errors, warnings)
        text = hanzi + word + after
        self.errors += [f"{self.where}: {text}: {e}" for e in errors]
        self.warnings += [f"{self.where}: {text}: {w}" for w in warnings]

    # docs/test-me.md §5.5 rule 4
    def grammar_ids(self, level: int, ids: list[str | None]) -> None:
        for gid in filter(None, ids):
            self.need(self.grammar.get(gid, 99) <= level, f"{gid} is not grammar of HSK 1-{level}")

    # content.md rule 6 and "Character card": every audio and picture path exists
    def paths(self, doc: Any) -> None:
        for value in strings(doc):
            for suffix, folder in ((".mp4", "audio"), (".webp", "images")):
                if value.endswith(suffix):
                    found = exact_file(self.assets / folder, value)
                    self.need(found, f"missing file assets/{folder}/{value}")

    # content.md "Ids": an id must not pass as new because of its encoding or a stray space
    def clean(self, doc: Any) -> None:
        for value in strings(doc):
            ok = value == value.strip() and unicodedata.is_normalized("NFC", value)
            self.need(ok, f"not NFC, or with outer spaces: {value!r}")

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
        plain = {(c["word"], c["pinyin"]) for c in doc if not c["sense"]}
        for word, pinyin in self.lists[int(level)].keys() - plain:
            self.need(False, f"no card for {word}|{pinyin} of the HSK {level} list")
        for c in doc:
            lv, word, sense = c["level"], c["word"], c["sense"]
            key = (word, c["pinyin"])
            self.unique("word", c["id"])
            self.words.add(c["id"])
            suffix = f"@{sense}" if sense else ""
            self.need(c["id"] == f"{word}|{c['pinyin']}{suffix}", f"id {c['id']} does not match")
            self.need(lv == int(level) and sense in (None, lv), f"{c['id']}: wrong level")
            if sense:  # a later sense: listed lower, and again at this level in alsoInLevels
                listed = any(lv in self.lists[n].get(key, []) for n in range(1, lv))
            else:
                listed = key in self.lists[lv]
            self.need(listed, f"{c['id']}: not in the word list of HSK {lv}")
            self.need("".join(p["char"] for p in c["parts"]) == word, f"{c['id']}: wrong parts")
            ex = c["example"]
            # every Chinese field; word, id and parts.char are the card's own word
            rest = {k: v for k, v in c.items() if k not in ("id", "word", "parts", "example")}
            self.text(lv, ex["before"] + word + ex["after"], ex["english"], *strings(rest))
            self.text(lv, *(p["meaning"] for p in c["parts"]))
            readings = c["pinyin"].split("/")  # the list writes 谁 as shéi/shuí
            for reading in readings:
                self.pinyin("", reading, word)
            parts = [p["pinyin"] for p in c["parts"]]
            ok = any(parts_read(parts, reading) for reading in readings)
            self.need(ok, f"{c['id']}: parts pinyin {parts} does not read the word")
            for m in c["measureWords"]:
                self.pinyin(m["word"], m["pinyin"])
            self.pinyin(ex["before"], ex["pinyin"], word, ex["after"])
            if c["say"]:
                self.need(word in c["say"], f"{c['id']}: say must contain the word")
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
            r, example = c["recall"], c["exampleWord"]
            sentence = r["before"] + char + r["after"]
            rest = {k: v for k, v in c.items() if k not in ("char", "recall")}
            self.text(lv, sentence, r["english"], *strings(rest), alone=char)
            self.pinyin("", c["pinyin"], char)
            self.pinyin(example["word"], example["pinyin"])
            self.pinyin(sentence, f"{r['pinyinBefore']} {c['pinyin']} {r['pinyinAfter']}")

    def groups(self, doc: Any, _: str) -> None:
        for g in doc["components"]:  # single characters: no word ceiling (test-me.md §5.5)
            self.unique("component", g["component"])
            self.pinyin("", g["pinyin"], g["component"])

    def writing_sentences(self, doc: Any, _: str) -> None:
        for t in doc:
            self.unique("writing task", t["id"])
            model = t["modelSentence"]["hanzi"]
            self.text(t["level"], *strings(t))
            self.pinyin(model, t["modelSentence"]["pinyin"])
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
            self.text(lv, *strings(clip))
            self.pinyin(clip["titleZh"], clip["titlePinyin"])
            zh = {n["id"]: n["zh"] for n in clip["lines"]}
            said = {n["id"]: letters(n["pinyin"]) for n in clip["lines"]}
            for n in clip["lines"]:
                self.pinyin(n["zh"], n["pinyin"])
                self.need(
                    n["endSec"] > n["startSec"], f"{cid}: line {n['id']} ends before it starts"
                )
            self.grammar_ids(lv, clip["grammarIds"])
            for q in clip["questions"]:
                self.unique("clip question", q["id"])
                self.need(q["id"].startswith(f"{cid}/"), f"{q['id']}: not in clip {cid}")
                self.need(q["correct"] < len(q["options"]), f"{q['id']}: no such option")
                self.need(set(q["evidenceLineIds"]) <= lines, f"{q['id']}: no such line")
                for o in q["options"]:
                    if "pinyin" in o:
                        self.pinyin(o["text"], o["pinyin"])
                evidence = [i for i in q["evidenceLineIds"] if i in lines]
                if q["evidenceRange"]:  # [charStart, charEnd] into an evidence line
                    start, end = q["evidenceRange"]
                    longest = max((len(zh[i]) for i in evidence), default=0)
                    self.need(start < end <= longest, f"{q['id']}: evidenceRange outside its line")
                if quote := q["evidenceQuotePy"]:
                    found = any(letters(quote) in said[i] for i in evidence)
                    self.need(found, f"{q['id']}: evidenceQuotePy is not in its evidence line")
                self.grammar_ids(lv, q["grammarIds"])

    def talk(self, doc: Any, level: str) -> None:
        lv = int(level)
        lines = [doc["opener"], *doc["starters"]]
        for topic in doc["topics"]:
            self.unique("topic", topic["id"])
            lines.append(topic["firstMessage"])
            self.text(lv, *strings({k: v for k, v in topic.items() if k != "firstMessage"}))
            self.pinyin(topic["hanzi"], topic["pinyin"])
            self.grammar_ids(lv, topic["targetGrammarIds"])
        for line in lines:
            self.unique("talk line", line["id"])
            self.text(lv, *strings(line))
            self.pinyin(line["hanzi"], line["pinyin"])

    def speaking(self, doc: Any, set_id: str) -> None:
        lv = doc["level"]
        self.need(doc["setId"] == set_id and set_id.startswith(f"hsk{lv}-"), "setId, level, name")
        counts = tuple(len(doc[part]) for part in ("repeat", "pictures", "questions"))
        wanted = SPEAKING_COUNTS.get(lv)
        self.need(counts == wanted, f"items per part {counts}, test-me-speaking.md says {wanted}")
        self.text(lv, *strings(doc))
        for item in doc["repeat"]:
            self.pinyin(item["hanzi"], item["pinyin"])
        for item in [*doc["repeat"], *doc["pictures"], *doc["questions"]]:
            self.unique("speaking item", item["id"])
            self.need(item["id"].startswith(f"{set_id}/"), f"{item['id']}: not in {set_id}")
            self.grammar_ids(lv, item.get("grammarIds", []))


class Result(NamedTuple):
    files: int
    errors: list[str]
    easy: list[str]  # words above the level that pass because their characters are easy
    warnings: list[str]


def check(
    content: Path,
    assets: Path = ROOT / "assets",
    expected: dict[str, int] | None = None,
    lists: Lists | None = None,
) -> Result:
    expected = EXPECTED if expected is None else expected
    checker = Checker(assets, lists or word_lists())
    if not content.is_dir():
        return Result(0, [f"{content.as_posix()}: folder is missing"], [], [])
    left = {p.relative_to(content).as_posix(): p for p in content.rglob("*") if p.is_file()}
    count = len(left)
    for name in sorted(expected.keys() - left.keys()):
        checker.errors.append(f"{name}: expected file is missing")
    for pattern, schema in FILES:
        validator = schema_validator(schema)
        for name in sorted(left):
            match = re.fullmatch(pattern, name)
            if not match:
                continue
            checker.where = name
            path = left.pop(name)
            try:
                doc = read(path)
            except ValueError as why:  # bad JSON, encoding, BOM, duplicate key, NaN
                checker.need(False, f"cannot read: {why}")
                continue
            checker.need(name in expected, "add it to EXPECTED in content_check.py")
            checker.clean(doc)
            problems = list(validator.iter_errors(doc))
            for e in problems:
                checker.need(False, f"{e.json_path}: {e.message[:200]}")
            if not problems:  # the rules assume the shape
                if name in expected:
                    have, want = size(doc), expected[name]
                    checker.need(have == want, f"has {have} entries, EXPECTED says {want}")
                rules = getattr(
                    checker, {"words": "words_file"}.get(schema, schema.replace("-", "_"))
                )
                rules(doc, match[1] if match.groups() else "")
                checker.paths(doc)
    checker.errors += [f"{name}: not a content file of docs/contracts/content.md" for name in left]
    return Result(count, checker.errors, checker.easy, checker.warnings)


def main(args: list[str]) -> int:
    content = Path(args[0]) if args else ROOT / "data" / "content"
    result = check(content)
    for e in result.errors:
        print(e)
    for w in result.warnings:
        print(f"warning: {w}")
    for w in result.easy:
        print(f"warning: {w}, its characters are not")
    print(
        f"{result.files} content files, {len(result.errors)} errors, "
        f"{len(result.easy)} above-level words with easy characters, "
        f"{len(result.warnings)} other warnings"
    )
    return 1 if result.errors else 0


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")  # type: ignore[union-attr]
    sys.exit(main(sys.argv[1:]))

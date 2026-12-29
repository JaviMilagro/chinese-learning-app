"""Every constraint of shared/schemas, by breaking good examples one field at a time.

Each node of a full example is dropped, emptied, nulled, retyped and pushed past its limits. The
schema must refuse every such change, except those listed in schema_accepts.json (free text, an
optional field, a nullable one). A constraint removed from a schema makes a change pass that the
list does not have, and a list entry that no longer passes must be deleted.
"""

import copy
import json
import re
from collections.abc import Iterator
from pathlib import Path
from typing import Any

import pytest
from test_content_check import GOOD
from test_items_check import audio, mock, quiz, tokens

import content_check as C

ACCEPTS = Path(__file__).with_name("schema_accepts.json")


def full_examples() -> dict[str, Any]:
    """The good examples with every optional field present and nothing null."""
    docs = copy.deepcopy(GOOD)
    word = docs["words/hsk1.json"][0]
    word.update(sense=1, say="喝茶", grammarId="G1-001", note="x", id="喝|hē@1")
    word.update(measureWords=[{"word": "杯", "pinyin": "bēi"}])
    word["audio"] = {"word": "r11/w.mp4", "example": "r11/w.mp4"}
    docs["characters/hsk2.json"][0]["audio"] = {"char": "w.mp4", "sentence": "w.mp4"}
    clip = docs["listening/clips.json"][0]
    clip.update(examPart="L2", topics=["x"], grammarIds=["G1-001"])
    clip["audio"] = {"full": "w.mp4", "lines": {"1": "w.mp4"}}
    clip["lines"][0]["bars"] = [1]
    clip["questions"][0].update(
        promptZh="茶", promptEn="x", spoken={"src": "w.mp4", "sec": 1}, evidenceRange=[0, 1],
        evidenceQuotePy="hē", grammarIds=["G1-001"],
    )  # fmt: skip
    clip["questions"][0]["options"][0].update(pinyin="chá", image="tea.webp")
    talk = docs["talk/hsk1.json"]
    for line in (talk["opener"], talk["starters"][0], talk["topics"][0]["firstMessage"]):
        line["audio"] = "w.mp4"
    sentence = docs["games/sentences/hsk1.json"][0]
    sentence["audio"] = "w.mp4"
    sentence["clauses"][0]["label"] = "So"
    sentence["spoken"] = [[2, 0, 1]]
    docs["games/tones.json"][0]["note"] = "low3"
    repeat = docs["speaking/hsk3-1.json"]["repeat"][0]
    repeat.update(audio="w.mp4", grammarIds=["G1-001"])
    formats = docs["exam-formats.json"]["levels"]
    for fmt in formats:
        fmt["writingMinChars"] = [{"part": "W1", "minChars": 80}]
    docs["quiz/hsk3.json"], docs["exams/hsk2-full-1.json"] = full_items()
    instruction = {
        "part": "L1",
        "script": "茶",
        "tokensWithPinyin": tokens("茶:chá"),
        "path": "w.mp4",
    }
    docs["exam-instructions.json"] = {"listening": [instruction] * 4}
    return docs


def full_items() -> tuple[dict[str, Any], dict[str, Any]]:
    """A quiz and a mock with one stimulus and item that have every field."""
    spoken = {**audio(), "introScript": "x", "durationSec": 1}
    words = {"hanzi": "茶", "tokensWithPinyin": tokens("茶:chá")}
    entry = {"letter": "A", "isSpare": False, "word": "茶", "image": "p1.webp",
             "tokensWithPinyin": tokens("茶:chá"), "alt": "x"}  # fmt: skip
    stimulus = {
        "stimulusId": "hsk2-full-1/R2/s1", "level": 2, "section": "reading", "part": "R2",
        "kind": "bank_words", "audio": spoken, "passage": words, "bank": [entry] * 4,
        "mediaAssets": ["p1.webp"],
    }  # fmt: skip
    form = mock("hsk2-full-1")
    item = next(i for i in form["items"] if i["part"] == "L1")
    item.update(audio=spoken, stimulusId=stimulus["stimulusId"], grammarId="G2-001")
    item["prompt"] = {
        "hanzi": "茶", "tokensWithPinyin": tokens("茶:chá"), "gapPinyin": "chá",
        "givenWord": "茶", "image": "p1.webp", "minChars": 1, "alt": "x",
    }  # fmt: skip
    item["answer"] = {
        "correctKey": "A", "correctOrder": ["茶"], "targetChar": "茶", "strokeDataRef": "茶",
    }  # fmt: skip
    item["review"] = {
        "destination": "retest", "vocabWordId": "x", "targetChar": "茶", "grammarId": "G2-001",
        "transcriptPinyin": "x", "oneLineExplanation": "x",
    }  # fmt: skip
    taught = quiz()
    # the fields only a quiz has
    asked = next(i for i in taught["items"] if i["options"])
    asked["prompt"].update(english="x", tiles=[{"hanzi": "茶", "pinyin": "chá"}] * 3)
    asked["answer"]["otherOrders"] = [["茶"]]
    item["options"][0]["alt"] = "x"
    taught["stimuli"] = [stimulus]
    form["stimuli"], form["items"] = [stimulus], [item]
    return taught, form


def schema_of(name: str) -> str:
    return next(s for pattern, s in C.FILES if re.fullmatch(pattern, name))


Path_ = tuple[str | int, ...]


def nodes(value: Any, path: Path_ = ()) -> Iterator[tuple[Path_, Any]]:
    yield path, value
    if isinstance(value, dict | list):
        children = value.items() if isinstance(value, dict) else enumerate(value)
        for key, child in children:
            yield from nodes(child, (*path, key))


DROP = object()


def changes(value: Any) -> Iterator[tuple[str, Any]]:
    if value is None:  # already null: only nullable fields hold it
        yield "text", "x"
        yield "number", 5
        return
    yield "null", None
    if isinstance(value, dict):
        yield "extra field", {**value, "zz": 1}
        yield "array", []
    elif isinstance(value, list):
        yield "object", {}
        yield "empty", []
        if value:
            yield "first only", value[:1]
            yield "first repeated", value[:1] * len(value)
            yield "one more", [*value, value[0]]
            if isinstance(value[0], str):
                yield "one new", [*value, "新"]
    elif isinstance(value, str):
        yield "number", 5
        yield "empty", ""
        yield "junk", "!"
        yield "twice", value + value
    elif isinstance(value, bool):
        yield "text", "x"
    else:
        yield "text", "x"
        yield "negative", -1
        yield "zero", 0
        yield "huge", 999
        yield "half", value + 0.5


def changed(doc: Any, path: Path_, value: Any) -> Any:
    if not path:
        return value
    out = copy.copy(doc)
    if value is DROP and len(path) == 1:
        del out[path[0]]
    else:
        out[path[0]] = changed(doc[path[0]], path[1:], value)
    return out


def accepted() -> dict[str, list[str]]:
    """Field of a schema -> the changes to it that the schema lets through."""
    found: dict[str, set[str]] = {}
    for name, doc in full_examples().items():
        schema = schema_of(name)
        validator = C.schema_validator(schema)
        done: set[tuple[str, str]] = set()
        for path, value in nodes(doc):
            field = f"{schema}: " + ".".join("*" if isinstance(k, int) else k for k in path)
            tries = list(changes(value))
            if path and isinstance(path[-1], str):
                tries.append(("dropped", DROP))
            for change, new in tries:
                # list items share a schema: one of each is enough
                if (field, change) not in done and validator.is_valid(changed(doc, path, new)):
                    found.setdefault(field, set()).add(change)
                    done.add((field, change))
    return {field: sorted(found[field]) for field in sorted(found)}


@pytest.mark.parametrize("name", sorted(full_examples()))
def test_full_examples_are_valid(name: str) -> None:
    validator = C.schema_validator(schema_of(name))
    assert [e.message for e in validator.iter_errors(full_examples()[name])] == []


def test_schemas_refuse_every_other_change() -> None:
    assert accepted() == json.loads(ACCEPTS.read_text(encoding="utf-8"))

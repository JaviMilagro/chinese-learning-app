"""The hand-reviewed files of data/content/listening/ and talk/: what content_check.py cannot see."""

import json
from typing import Any

import pytest

import words_export as W

CONTENT = W.ROOT / "data" / "content"


def load(name: str) -> Any:
    return json.loads((CONTENT / name).read_text(encoding="utf-8"))


def clip_ids() -> list[str]:
    clips = load("listening/clips.json")
    return [c["id"] for c in clips] + [q["id"] for c in clips for q in c["questions"]]


def talk_ids() -> list[str]:
    found: list[str] = []
    for level in (1, 2, 3):
        talk = load(f"talk/hsk{level}.json")
        lines = [talk["opener"], *talk["starters"], *(t["firstMessage"] for t in talk["topics"])]
        found += [n["id"] for n in lines] + [t["id"] for t in talk["topics"]]
    return found


@pytest.mark.parametrize(("folder", "ids"), [("listening", clip_ids), ("talk", talk_ids)])
def test_released_ids(folder: str, ids: Any) -> None:
    """content.md rule 1: a learner's progress points at these."""
    released = W.lines(W.ROOT / "scripts" / folder / "released_ids.txt")
    assert W.released_errors(ids(), released, folder) == []

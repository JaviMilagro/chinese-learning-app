"""The hand-reviewed listening, talk and writing files: what the validator cannot see."""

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


def writing_ids() -> list[str]:
    return [t["id"] for t in load("writing/sentences.json")]


@pytest.mark.parametrize(
    ("folder", "ids"), [("listening", clip_ids), ("talk", talk_ids), ("writing", writing_ids)]
)
def test_released_ids(folder: str, ids: Any) -> None:
    """content.md rule 1: a learner's progress points at these."""
    released = W.lines(W.ROOT / "scripts" / folder / "released_ids.txt")
    assert W.released_errors(ids(), released, folder) == []


# where each line of a clip starts, and where the last one ends, as measured from the recordings
TIMES = {
    "hsk1-rest": [0, 3, 6, 9, 13],
    "hsk1-weather": [0, 4, 8, 12],
    "hsk1-fruit": [0, 3, 7, 10, 13],
    "hsk2-subway": [0, 5, 10, 14, 19],
    "hsk2-way": [0, 4, 9, 12, 16],
    "hsk2-trip": [0, 4, 9, 14, 18],
    "hsk3-dialogue-cafe": [0, 7, 14, 21, 28, 35, 42],
    "hsk3-dialogue-office": [0, 5, 11, 17, 22, 27, 34],
    "hsk3-monologue-train": [0, 7, 12, 18, 24, 29],
}


def test_the_measured_times_stay() -> None:
    """listening.md 7: a moved boundary lights the wrong line, and no check can hear it. These
    are the clips timed by hand; audio_clips.py measures the later ones."""
    found = {
        c["id"]: [n["startSec"] for n in c["lines"]] + [c["lines"][-1]["endSec"]]
        for c in load("listening/clips.json")
        if c["id"] in TIMES
    }
    assert found == TIMES

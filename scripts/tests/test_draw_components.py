import json
from pathlib import Path

import pytest

import draw_components as components

SQUARE = "M 100 100 L 900 100 L 900 300 L 100 300 Z"  # low on the page: the data's y points up
DOT = "M 100 800 Q 200 900 300 800 C 300 700 100 700 100 800 Z"


def test_leaves_out_the_named_strokes_and_turns_the_page_up() -> None:
    image = components.draw([SQUARE, DOT], [1])
    assert image.size == (1024, 768)
    left, top, right, bottom = image.point(lambda v: 255 - v).getbbox() or (0, 0, 0, 0)
    assert top > 768 / 2  # the bar is low, and the dot above it is gone


@pytest.mark.parametrize("missing", [[], [0, 1], [2]])
def test_refuses_a_character_with_nothing_or_everything_left_out(missing: list[int]) -> None:
    with pytest.raises(ValueError):
        components.draw([SQUARE, DOT], missing)


def test_every_drafted_component_item_is_in_the_list() -> None:
    listed = json.loads(components.LIST.read_text(encoding="utf-8"))
    asked = {}
    for draft in Path(components.ROOT / "data" / "drafts" / "exams").glob("*.json"):
        for item in json.loads(draft.read_text(encoding="utf-8"))["items"]:
            if item["type"] == "write_component":
                asked[item["prompt"]["image"]] = item["answer"]["targetChar"]
    assert asked == {name: entry["char"] for name, entry in listed.items()}

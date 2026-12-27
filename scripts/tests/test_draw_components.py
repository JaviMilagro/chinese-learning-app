import json
from pathlib import Path

import pytest
from PIL import Image, ImageChops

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


def test_every_component_item_is_in_the_list_drafted_or_not() -> None:
    listed = json.loads(components.LIST.read_text(encoding="utf-8"))
    asked = {}
    for folder in ("content", "drafts"):
        for paper in Path(components.ROOT / "data" / folder / "exams").glob("*.json"):
            for item in json.loads(paper.read_text(encoding="utf-8"))["items"]:
                if item["type"] == "write_component":
                    asked[item["prompt"]["image"]] = item["answer"]["targetChar"]
    assert asked == {name: entry["char"] for name, entry in listed.items()}


def test_the_committed_pictures_are_the_drawn_ones() -> None:
    for name, drawn in components.drawings().items():
        with Image.open(components.target(name)) as committed:
            difference = ImageChops.difference(drawn, committed.convert("L"))
        # an edge may be a shade apart on another computer; a stroke more or less is black
        assert difference.point(lambda v: 255 if v > 64 else 0).getbbox() is None, name


def test_a_picture_goes_beside_its_paper(tmp_path: Path) -> None:
    name = "exams/hsk2-full-1/p34.webp"
    assert components.target(name, tmp_path) == tmp_path / "data" / "drafts" / "images" / name
    paper = tmp_path / "data" / "content" / "exams" / "hsk2-full-1.json"
    paper.parent.mkdir(parents=True)
    paper.write_text("{}", encoding="utf-8")
    assert components.target(name, tmp_path) == tmp_path / "assets" / "images" / name


def bar(left: int, right: int) -> str:
    return f"M {left} 100 L {right} 100 L {right} 700 L {left} 700 Z"


@pytest.mark.parametrize("missing", [0, 1])
def test_a_box_stands_on_the_side_of_the_part_left_out(missing: int) -> None:
    strokes = [bar(100, 300), bar(500, 900)]
    where = components.box(strokes, [missing])
    assert where is not None
    rest = components.extent(strokes, {1 - missing})
    assert where[2] < rest[0] if missing == 0 else where[0] > rest[2]
    assert (where[1], where[3]) == (rest[1], rest[3])  # its height says nothing of the part
    image = components.draw(strokes, [missing])
    assert ImageChops.invert(image.crop(where)).getbbox()  # something is drawn in it


def test_no_box_for_a_part_that_goes_around_the_rest() -> None:
    assert components.box([bar(100, 900), bar(400, 600)], [0]) is None


def test_no_box_for_a_part_over_or_under_the_rest() -> None:
    low, high = (f"M 100 {y} L 900 {y} L 900 {y + 200} L 100 {y + 200} Z" for y in (100, 500))
    assert components.box([low, high], [0]) is None
    assert components.box([low, high], [1]) is None

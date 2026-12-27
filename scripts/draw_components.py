"""Draw the incomplete characters of HSK 2 Writing 1 from data/strokes/ (content.md).

pictures/components.json names each picture, its character and the strokes left out, from 0.
From the repository root: python scripts/draw_components.py
"""

import json
import re
import tarfile
from pathlib import Path

from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[1]
LIST = ROOT / "scripts" / "pictures" / "components.json"
STROKES = ROOT / "data" / "strokes" / "strokes.tar.gz"

SIZE = (1024, 768)
GLYPH = 640  # side of the character's square on the picture
UNITS = 1024  # side of the square the stroke data is drawn on
BASELINE = 900  # the data's y axis points up, from this far below the top
OVERSAMPLE = 3  # drawn larger and scaled down, for smooth edges
CURVE_POINTS = 16
# The dashed box where the left-out part goes, in pixels of the picture.
BOX_WIDTH = 200
BOX_GAP = 12  # between the box and what is left of the character
BOX_LINE = 5
DASH, SPACE = 24, 18
FAINT = 165  # its grey, on white


def outline(path: str) -> list[tuple[float, float]]:
    """The points of one stroke's SVG path, curves flattened. Knows M, L, Q, C and Z."""
    points: list[tuple[float, float]] = []
    for command, numbers in re.findall(r"([A-Za-z])([^A-Za-z]*)", path):
        values = [float(n) for n in numbers.split()]
        pairs = list(zip(values[::2], values[1::2], strict=True))
        if command in "ML":
            points += pairs
        elif command in "QC":
            curve = [points[-1], *pairs]
            for step in range(1, CURVE_POINTS + 1):
                t = step / CURVE_POINTS
                reduced = curve
                while len(reduced) > 1:  # de Casteljau
                    reduced = [
                        (a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t)
                        for a, b in zip(reduced, reduced[1:], strict=False)
                    ]
                points.append(reduced[0])
        elif command != "Z":
            raise ValueError(f"unknown path command {command}")
    return points


def place(point: tuple[float, float]) -> tuple[float, float]:
    """Where a point of the stroke data is on the picture."""
    scale = GLYPH / UNITS
    x, y = point
    return (SIZE[0] - GLYPH) / 2 + x * scale, (SIZE[1] - GLYPH) / 2 + (BASELINE - y) * scale


def extent(strokes: list[str], numbers: set[int]) -> tuple[float, float, float, float]:
    """Left, top, right and bottom of those strokes on the picture."""
    xs, ys = zip(*(place(p) for n in numbers for p in outline(strokes[n])), strict=True)
    return min(xs), min(ys), max(xs), max(ys)


def box(strokes: list[str], missing: list[int]) -> tuple[float, float, float, float] | None:
    """The box beside what is left, on the side the left-out part was, as high as
    what is left: it says where the part goes and nothing of its shape. None for a
    part that goes around the rest or over or under it, which no such box shows."""
    gone = extent(strokes, set(missing))
    left, top, right, bottom = extent(strokes, set(range(len(strokes))) - set(missing))
    if min(gone[2], right) - max(gone[0], left) > min(gone[2] - gone[0], right - left) / 2:
        return None
    if gone[0] + gone[2] < left + right:
        return left - BOX_GAP - BOX_WIDTH, top, left - BOX_GAP, bottom
    return right + BOX_GAP, top, right + BOX_GAP + BOX_WIDTH, bottom


def dashed(pen: ImageDraw.ImageDraw, corners: tuple[float, float, float, float]) -> None:
    left, top, right, bottom = (v * OVERSAMPLE for v in corners)
    step = (DASH + SPACE) * OVERSAMPLE
    ends = [(left, top), (right, top), (right, bottom), (left, bottom), (left, top)]
    for (x0, y0), (x1, y1) in zip(ends, ends[1:], strict=False):
        length = abs(x1 - x0) + abs(y1 - y0)
        at = 0.0
        while at < length:
            to = min(at + DASH * OVERSAMPLE, length)
            pen.line(
                [(x0 + (x1 - x0) * t / length, y0 + (y1 - y0) * t / length) for t in (at, to)],
                fill=FAINT,
                width=BOX_LINE * OVERSAMPLE,
            )
            at += step


def draw(strokes: list[str], missing: list[int]) -> Image.Image:
    """The character without the strokes of `missing`, centred, black on white,
    with a faint dashed box where they go when a box can show it."""
    if not missing or not set(missing) < set(range(len(strokes))):
        raise ValueError(f"cannot leave out {missing} of {len(strokes)} strokes")
    image = Image.new("L", (SIZE[0] * OVERSAMPLE, SIZE[1] * OVERSAMPLE), 255)
    pen = ImageDraw.Draw(image)
    where = box(strokes, missing)
    if where:
        dashed(pen, where)
    for number, path in enumerate(strokes):
        if number not in missing:
            points = (place(p) for p in outline(path))
            pen.polygon([(x * OVERSAMPLE, y * OVERSAMPLE) for x, y in points], fill=0)
    return image.resize(SIZE, Image.Resampling.LANCZOS)


def target(name: str, root: Path = ROOT) -> Path:
    """Where the picture `name` (exams/<form>/pNN.webp) goes: beside its paper, in assets/ once
    the paper is in data/content/, in data/drafts/ until then."""
    paper = root / "data" / "content" / "exams" / f"{name.split('/')[1]}.json"
    folder = root / "assets" if paper.is_file() else root / "data" / "drafts"
    return folder / "images" / name


def drawings() -> dict[str, Image.Image]:
    """The picture of every entry of the list, by name."""
    entries = json.loads(LIST.read_text(encoding="utf-8"))
    wanted = {f"strokes/{entry['char']}.json" for entry in entries.values()}
    data: dict[str, list[str]] = {}
    with tarfile.open(STROKES) as archive:
        for member in archive:
            if member.name in wanted:
                file = archive.extractfile(member)
                assert file is not None
                data[member.name] = json.load(file)["strokes"]
    return {
        name: draw(data[f"strokes/{entry['char']}.json"], entry["missing"])
        for name, entry in entries.items()
    }


def main() -> None:
    images = drawings()
    for name, image in images.items():
        path = target(name)
        path.parent.mkdir(parents=True, exist_ok=True)
        image.save(path, "WEBP", lossless=True)
    print(f"drew {len(images)} pictures")


if __name__ == "__main__":
    main()

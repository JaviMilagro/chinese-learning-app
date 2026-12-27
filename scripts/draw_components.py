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


def draw(strokes: list[str], missing: list[int]) -> Image.Image:
    """The character without the strokes of `missing`, centred, black on white."""
    if not missing or not set(missing) < set(range(len(strokes))):
        raise ValueError(f"cannot leave out {missing} of {len(strokes)} strokes")
    image = Image.new("L", (SIZE[0] * OVERSAMPLE, SIZE[1] * OVERSAMPLE), 255)
    pen = ImageDraw.Draw(image)
    scale = GLYPH / UNITS * OVERSAMPLE
    left = (SIZE[0] - GLYPH) / 2 * OVERSAMPLE
    top = (SIZE[1] - GLYPH) / 2 * OVERSAMPLE
    for number, path in enumerate(strokes):
        if number not in missing:
            pen.polygon(
                [(left + x * scale, top + (BASELINE - y) * scale) for x, y in outline(path)], fill=0
            )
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

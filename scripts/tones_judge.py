"""Judge the tone of each syllable from the pitch that tones_measure.py read. No audio tools,
so CI can judge the kept measurements again.

A height is a pitch on the speaker's own range: 0 is the 5th percentile of everything they said in
the measured clips, 1 the 95th. Two measures, with different ways of finding the pitch and of
judging it:

- The first compares the shape (Praat's cross-correlation) with what this speaker does for each
  tone in the same place: the median of all the syllables written with that tone, there and beside
  the same neighbour.
- The second reads the shape (subharmonic summation) by the textbook description of each tone, and
  learns nothing from the recordings.

A syllable is "clear" when the first is sure and the second accepts the tone. It is "settled" when
the first only leans to the tone and the second finds that tone and no other. It is "other" when
both find the same other tone, and "doubtful" otherwise. Only clear and settled pass. A second
tone whose shape also reads as a third is not clear unless it rises before the voice fades.
"""

from collections import defaultdict
from statistics import median
from typing import Any, NamedTuple

TONES = (1, 2, 3, 4)
LOW_PERCENTILE, HIGH_PERCENTILE = 0.05, 0.95
# the edges of a syllable glide from and into the sounds beside them
WEIGHTS = (0.5, 0.75, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 0.75, 0.5)
MIN_GROUP = 8  # syllables before a neighbour gets a shape of its own
MIN_VOICED = 0.5  # of a syllable's length with a pitch: less and the shape is a guess
# See scripts/tones/README.md for how these were set.
FAR = 0.22  # no further than this from the expected shape
MARGIN = 0.05  # and at least this much nearer to it than to any other tone's
OTHER = 0.08  # another tone's shape is nearer by this much: it may be that tone
RISE = 0.29  # of the speaker's range: the rise a second tone that reads as a third too must have

Contour = list[float]
Measured = dict[str, Any]  # a clip as tones_measure.py gives it, with its `tones`


class Syllable(NamedTuple):
    verdict: str  # "clear", "settled", "doubtful" or "other"
    distance: float | None  # from the expected shape, first measure
    margin: float | None  # how much nearer than the nearest other tone's
    textbook: list[int]  # the tones the second measure accepts
    why: str  # empty when it passes


def percentile(ordered: list[float], share: float) -> float:
    at = share * (len(ordered) - 1)
    low = int(at)
    high = min(low + 1, len(ordered) - 1)
    return ordered[low] + (ordered[high] - ordered[low]) * (at - low)


def speaker_range(clips: list[Measured], tracker: str) -> tuple[float, float]:
    said = sorted(x for c in clips for s in c[tracker] if s for x in s["points"])
    return percentile(said, LOW_PERCENTILE), percentile(said, HIGH_PERCENTILE)


def heights(shape: dict[str, Any], of: tuple[float, float]) -> Contour:
    low, high = of
    return [(x - low) / (high - low) for x in shape["points"]]


def context(tones: list[int], i: int) -> tuple[str, int]:
    """Where a syllable stands and the tone beside it."""
    if len(tones) == 1:
        return "single", 0
    return ("first", tones[1]) if i == 0 else ("last", tones[0])


def rises(shape: Contour) -> float:
    return shape[-1] - min(shape)


def median_shape(shapes: list[Contour]) -> Contour:
    return [median(point) for point in zip(*shapes, strict=True)]


def prototypes(clips: list[Measured]) -> dict[tuple[str, int, int], list[Contour]]:
    """(place, tone, neighbour) -> the shapes that tone takes there; neighbour 0 is any. A third
    tone at the end of a word, or alone, may stay low or turn up again, so it has both."""
    of = speaker_range(clips, "praat")
    groups: defaultdict[tuple[str, int, int], list[Contour]] = defaultdict(list)
    for clip in clips:
        for i, (tone, shape) in enumerate(zip(clip["tones"], clip["praat"], strict=True)):
            if shape:
                place, beside = context(clip["tones"], i)
                for neighbour in {0, beside}:
                    groups[place, tone, neighbour].append(heights(shape, of))
    found = {}
    for (place, tone, neighbour), shapes in groups.items():
        if neighbour and len(shapes) < MIN_GROUP:
            continue
        kept = [median_shape(shapes)]
        if tone == 3 and place != "first":
            for half in (
                [s for s in shapes if rises(s) < 0.12],
                [s for s in shapes if rises(s) >= 0.12],
            ):
                if len(half) >= MIN_GROUP:
                    kept.append(median_shape(half))
        found[place, tone, neighbour] = kept
    return found


def distance(a: Contour, b: Contour) -> float:
    total = sum(w * (x - y) ** 2 for w, x, y in zip(WEIGHTS, a, b, strict=True))
    return float((total / sum(WEIGHTS)) ** 0.5)


def textbook(shape: Contour, place: str, after: int) -> list[int]:
    """The tones whose textbook description this shape fits. A first third tone only falls low; a
    fourth tone after a fourth starts lower. `after` is the tone before, 0 for none."""
    body = shape[1:-1]  # the edges glide
    start, end, top, bottom = body[0], body[-1], max(body), min(body)
    mean = sum(body) / len(body)
    low_at = body.index(bottom)
    found = []
    # high and level
    if mean >= 0.55 and top - bottom <= 0.22:
        found.append(1)
    # goes up: ends well above its lowest point, and higher than it began
    # the second syllable of a word may start on the way down from the tone before it
    if end - bottom >= 0.2 and (end - start >= 0.08 or place == "last" and end >= 0.4):
        found.append(2)
    # low: stays or gets to the bottom of the range
    if bottom <= 0.2 and mean <= 0.4 and start <= 0.6:
        rise = end - bottom
        # a rise that ends high is a second tone's, unless it starts from the very bottom
        if (place != "first" or rise < 0.2) and (end <= 0.45 or bottom <= 0.02):
            found.append(3)
    # falls from high
    high = 0.4 if after == 4 else 0.6
    if start - end >= 0.25 and top >= high and low_at >= len(body) // 2:
        found.append(4)
    return found


def judge(
    clip: Measured,
    shapes: dict[tuple[str, int, int], list[Contour]],
    ranges: dict[str, tuple[float, float]],
) -> list[Syllable]:
    found = []
    for i, (tone, first, second) in enumerate(
        zip(clip["tones"], clip["praat"], clip["shs"], strict=True)
    ):
        place, beside = context(clip["tones"], i)
        after = beside if place == "last" else 0
        other = textbook(heights(second, ranges["shs"]), place, after) if second else []
        if not first:
            found.append(Syllable("doubtful", None, None, other, "no pitch to read"))
            continue
        shape = heights(first, ranges["praat"])
        # a fourth tone is lowered after a fourth, but need not be: both shapes are its own
        usual = {
            t: (shapes[place, t, 0] if t == 4 else [])
            + (shapes.get((place, t, beside)) or shapes[place, t, 0])
            for t in TONES
            if (place, t, 0) in shapes
        }
        far = {t: min(distance(shape, p) for p in usual[t]) for t in usual}
        away = far[tone]
        margin = min(d for t, d in far.items() if t != tone) - away
        nearest = min(far, key=lambda t: far[t])
        sure = away <= FAR and margin >= MARGIN
        low, high = ranges["praat"]
        flat = tone == 2 and 3 in other and first["rise"] / (high - low) < RISE
        if first["voiced"] < MIN_VOICED:
            verdict, why = "doubtful", "too little of it has a pitch"
        elif sure and flat:
            verdict, why = "doubtful", "it rises only as the voice fades"
        elif sure and tone in other:
            verdict, why = "clear", ""
        elif other == [tone] and margin > 0:
            verdict, why = "settled", ""
        elif margin <= -OTHER and tone not in other and nearest in other:
            verdict, why = "other", f"both measures read tone {nearest}"
        elif sure:
            read = " or ".join(map(str, other)) or "none"
            verdict, why = "doubtful", f"the textbook reading finds {read}"
        else:
            verdict, why = "doubtful", f"not clearly tone {tone}; nearest is tone {nearest}"
        found.append(Syllable(verdict, round(away, 3), round(margin, 3), other, why))
    return found


def judge_all(clips: list[Measured]) -> list[list[Syllable]]:
    ranges = {name: speaker_range(clips, name) for name in ("praat", "shs")}
    shapes = prototypes(clips)
    return [judge(clip, shapes, ranges) for clip in clips]


def passes(syllables: list[Syllable]) -> bool:
    return all(s.verdict in ("clear", "settled") for s in syllables)

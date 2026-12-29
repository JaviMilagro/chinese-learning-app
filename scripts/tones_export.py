"""Build data/content/games/tones.json from the word cards and the kept pitch measurements, and
scripts/tones/left_out.md, the recordings it leaves out. The output is byte-identical on every run
and system.

  python scripts/tones_export.py
"""

import itertools
import json
import sys
from collections import defaultdict
from typing import Any

import tone_check as T
import tones_judge as J
import tones_pool as P
import vocab_check as V
import words_export as W
from console import utf8_output

OUT = W.ROOT / "data" / "content" / "games" / "tones.json"
LEFT = W.ROOT / "scripts" / "tones" / "left_out.md"

Judged = list[tuple[P.Word, list[J.Syllable]]]


def judged(words: list[P.Word], record: dict[str, T.Entry]) -> Judged:
    stale = [w.card["id"] for w in words if not T.current(w, record.get(w.card["id"]))]
    if stale:
        sys.exit(f"not measured: {', '.join(stale)}; run python scripts/tone_check.py")
    clips = [record[w.card["id"]] | {"tones": w.tones} for w in words]
    return list(zip(words, J.judge_all(clips), strict=True))


def entries(found: Judged) -> str:
    lines = [
        json.dumps({"wordId": w.card["id"], "tones": w.tones, "note": w.note}, ensure_ascii=False)
        for w, syllables in found
        if J.passes(syllables)
    ]
    return "[\n" + ",\n".join(lines) + "\n]\n"


def partners(words: list[P.Word], level: int) -> tuple[int, int, dict[str, int]]:
    """Among the one-syllable words up to a level: how many have a word of the same sound in
    another tone, how many sounds that is, and the pairs of words' tones."""
    sounds: defaultdict[str, defaultdict[int, int]] = defaultdict(lambda: defaultdict(int))
    for w in words:
        if len(w.tones) == 1 and w.card["level"] <= level:
            sounds[V.syl(w.syllables[0])[0]][w.tones[0]] += 1
    paired = [tones for tones in sounds.values() if len(tones) > 1]
    pairs = {f"{a}-{b}": 0 for a, b in itertools.combinations(J.TONES, 2)}
    for tones in paired:
        for a, b in itertools.combinations(sorted(tones), 2):
            pairs[f"{a}-{b}"] += 1
    return sum(sum(tones.values()) for tones in paired), len(paired), pairs


def table(head: list[str], rows: list[list[Any]]) -> list[str]:
    ruled = [head, ["---"] * len(head), *rows]
    return ["| " + " | ".join(map(str, row)) + " |" for row in ruled]


def counts(found: Judged) -> list[str]:
    words = [w for w, _ in found]
    kept = [w for w, syllables in found if J.passes(syllables)]
    said = [s.verdict for _, syllables in found for s in syllables]
    rows = []
    for level in W.LEVELS:
        row: list[Any] = [f"HSK {level}"]
        for n in (1, 2):
            of = [sum(len(w.tones) == n and w.card["level"] <= level for w in x) for x in
                  (kept, words)]  # fmt: skip
            row.append(f"{of[0]} of {of[1]}")
        rows.append(row)
    lines = ["## What remains", ""]
    lines += table(["Up to", "One syllable", "Two syllables"], rows)
    lines += ["", "Syllables of each tone in the words that remain (one-syllable + two):", ""]
    lines += table(
        ["Up to", *(f"Tone {t}" for t in J.TONES)],
        [
            [f"HSK {level}"]
            + [
                " + ".join(
                    str(
                        sum(
                            w.tones.count(t)
                            for w in kept
                            if len(w.tones) == n and w.card["level"] <= level
                        )
                    )  # fmt: skip
                    for n in (1, 2)
                )
                for t in J.TONES
            ]
            for level in W.LEVELS
        ],
    )
    lines += ["", "One-syllable words with a partner of the same sound in another tone:", ""]
    pairs = []
    for level in W.LEVELS:
        having, sounds, by_tones = partners(kept, level)
        total = sum(by_tones.values())
        pairs.append([f"HSK {level}", having, sounds, total, *by_tones.values()])
    lines += table(["Up to", "Words", "Sounds", "Pairs", *partners([], 1)[2]], pairs)
    lines += ["", "Verdicts. A word takes the worst one of its syllables:", ""]
    verdicts = ["clear", "settled", "doubtful", "wrong"]
    worst = [max((x.verdict for x in syllables), key=verdicts.index) for _, syllables in found]
    lines += table(
        ["", *verdicts, "all"],
        [
            [name, *(of.count(v) for v in verdicts), len(of)]
            for name, of in (("Words", worst), ("Syllables", said))
        ],
    )
    return lines


def left_out(found: Judged) -> str:
    out = [(w, s) for w, s in found if not J.passes(s)]
    rows = []
    for word, syllables in sorted(
        out, key=lambda x: (not any(s.verdict == "wrong" for s in x[1]), x[0].card["level"])
    ):
        for i, (tone, s) in enumerate(zip(word.tones, syllables, strict=True), 1):
            if s.verdict in ("doubtful", "wrong"):
                rows.append(
                    [
                        word.card["word"],
                        word.card["pinyin"],
                        word.card["level"],
                        word.card["audio"]["word"],
                        i,
                        tone,
                        s.verdict,
                        "" if s.distance is None else f"{s.distance:.3f}",
                        "" if s.margin is None else f"{s.margin:+.3f}",
                        " ".join(map(str, s.textbook)) or "-",
                        s.why,
                    ]
                )
    head = ["Word", "Pinyin", "HSK", "Clip", "Syllable", "Tone", "Verdict", "Distance", "Margin",
            "Textbook", "Why"]  # fmt: skip
    lines = [
        "<!-- Written by scripts/tones_export.py. Do not edit. -->",
        "",
        "# Recordings the game Tones leaves out",
        "",
        f"{len(out)} of {len(found)} words. A syllable marked `wrong` is one both measures hear as",
        "the same other tone; `doubtful` is not shown to be wrong, only not shown to be right.",
        "Listen before recording again. The method and its limits: [README.md](README.md).",
        "",
        *counts(found),
        "",
        "## Left out",
        "",
        *table(head, rows),
    ]
    return "\n".join(lines) + "\n"


def build() -> dict[str, str]:
    found = judged(P.pool(P.cards()), T.load())
    return {"tones": entries(found), "left_out": left_out(found)}


def main() -> None:
    built = build()
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(built["tones"], encoding="utf-8", newline="\n")
    LEFT.write_text(built["left_out"], encoding="utf-8", newline="\n")
    print("\n".join(built["left_out"].split("## Left out")[0].splitlines()))


if __name__ == "__main__":
    utf8_output()
    main()

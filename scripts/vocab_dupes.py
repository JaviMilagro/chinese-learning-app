"""Near-duplicate example sentences across the Vocabulary word cards.

usage: python3 scripts/vocab_dupes.py [files...]   (exit 1 if any pair is found)

Compares every card's full example sentence (exBefore + word + exAfter) with every other one,
across data/vocab_gen/existing.json and data/vocab_gen/out/*.json by default, and prints each pair
whose difflib.SequenceMatcher ratio is >= 0.8: two sentences that differ by a word or two
(我早上喝一杯咖啡。 / 早上我只喝了一杯咖啡。). This is the pass behind
data/vocab_gen/near_duplicates.json, whose pairs were rewritten.
"""

import difflib
import glob
import json
import os
import sys
from typing import Any

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
THRESHOLD = 0.8

# (file tag, word, level, sentence)
Sentence = tuple[str, str, int | None, str]


def default_paths() -> list[str]:
    gen = os.path.join(ROOT, "data", "vocab_gen")
    return [os.path.join(gen, "existing.json")] + sorted(
        glob.glob(os.path.join(gen, "out", "*.json"))
    )


def sentences(paths: list[str]) -> list[Sentence]:
    """(file tag, word, level, sentence) for every card that has an example sentence."""
    out: list[Sentence] = []
    for p in paths:
        with open(p, encoding="utf-8") as fh:
            cards: list[dict[str, Any]] = json.load(fh)
            for c in cards:
                if "exBefore" in c and "exAfter" in c:
                    out.append(
                        (
                            os.path.splitext(os.path.basename(p))[0],
                            c["word"],
                            c.get("level"),
                            c["exBefore"] + c["word"] + c["exAfter"],
                        )
                    )
    return out


def near_duplicates(
    items: list[Sentence], threshold: float = THRESHOLD
) -> list[tuple[float, int, int]]:
    """Pairs (ratio, i, j) of items whose sentences have a SequenceMatcher ratio >= threshold
    (identical ones included, at 1.0), highest first."""
    pairs: list[tuple[float, int, int]] = []
    for i in range(len(items)):
        sm = difflib.SequenceMatcher[str](None, autojunk=False)
        sm.set_seq2(items[i][3])
        for j in range(i + 1, len(items)):
            sm.set_seq1(items[j][3])
            if (
                sm.real_quick_ratio() >= threshold
                and sm.quick_ratio() >= threshold
                and sm.ratio() >= threshold
            ):
                pairs.append((sm.ratio(), i, j))
    return sorted(pairs, key=lambda p: -p[0])


def main(argv: list[str]) -> int:
    items = sentences(argv or default_paths())
    pairs = near_duplicates(items)
    for r, i, j in pairs:
        a, b = items[i], items[j]
        first = f"{a[0]} {a[1]} (HSK {a[2]}): {a[3]}"
        print(f"{r:.2f}  {first}  ~  {b[0]} {b[1]} (HSK {b[2]}): {b[3]}")
    print(f"{len(items)} sentences, {len(pairs)} near-duplicate pairs (ratio >= {THRESHOLD:.1f})")
    return 1 if pairs else 0


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")  # type: ignore[union-attr]
    sys.exit(main(sys.argv[1:]))

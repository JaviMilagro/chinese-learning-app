"""The orders a few moves give that are in neither list of a sentence. Whether one is right, spoken
or neither is for the person who reads to decide, by the rule in scripts/sentences/README.md.

usage: python scripts/sentences_moves.py                   the sentences waiting for a second reader
       python scripts/sentences_moves.py hsk2-s-157 [...]  these sentences

docs: a time or a person is put ahead in its clause; a person before or after 因为, 虽然, 如果 or
只要, and into the other clause; a time before or after 想 and the like; the two clauses the other
way round. A part is only put before the verb of the order it is moved in, and a time never leaves
its 就 or 才, nor goes behind 就 or inside 要 … 了.
"""

import sys
from collections.abc import Sequence

import sentences_build as S
from console import utf8_output

SUBJECT_LINKS = ("因为", "虽然", "如果", "只要")


def stuck(tiles: Sequence[S.Tile], before: Sequence[int], clause: int) -> bool:
    """Whether a time cannot follow these tiles of its clause: 就 among them, or the 要 of a
    要 ... 了 that says something is about to happen."""
    ends = [t for t in tiles if t.clause == clause][-1].hanzi.endswith("了")
    words = [tiles[i].hanzi for i in before if tiles[i].clause == clause]
    return any("就" in word or (ends and word.endswith("要")) for word in words)


def parted(tiles: Sequence[S.Tile], order: Sequence[int]) -> bool:
    """Whether a time is taken away from the 就 or 才 it is said with."""
    return any(
        t.role == "When"
        and tiles[i + 1].hanzi.startswith(("就", "才"))
        and order.index(i + 1) != order.index(i) + 1
        for i, t in enumerate(tiles[:-1])
    )


def moves(tiles: Sequence[S.Tile], order: Sequence[int]) -> set[tuple[int, ...]]:
    """The orders one move makes of this one."""
    clauses = {t.clause for t in tiles}
    out = {tuple(sorted(order, key=lambda i: -tiles[i].clause))}
    for i in order:
        role = tiles[i].role
        if role not in ("Who", "When"):
            continue
        rest = [j for j in order if j != i]
        for clause in clauses if role == "Who" else {tiles[i].clause}:
            here = [n for n, j in enumerate(rest) if tiles[j].clause == clause]
            if not here:
                continue
            front = next((n for n in here if tiles[rest[n]].role not in S.OPENERS), here[-1] + 1)
            places = {front}
            if role == "Who":
                links = [n for n in here if tiles[rest[n]].hanzi in SUBJECT_LINKS]
                places |= {n + after for n in links for after in (0, 1)}
                if clause != tiles[i].clause:
                    at = front
                    while at < len(rest) and tiles[rest[at]].role == "When":
                        at += 1
                    places.add(at)
            else:
                wishes = [n for n in here if tiles[rest[n]].role == "Want/can"]
                places |= {n + after for n in wishes for after in (0, 1)}
            verb = next((n for n in here if tiles[rest[n]].role in S.VERBS), len(rest))
            for n in places:
                if n <= verb and not (role == "When" and stuck(tiles, rest[:n], clause)):
                    out.add((*rest[:n], i, *rest[n:]))
    return {o for o in out if not parted(tiles, o)}


def unlisted(level: int, cut: S.Cut) -> list[tuple[int, ...]]:
    """The moves of the right orders that are in neither list. A sentence the second reader has not
    read is taken as its writer has it."""
    as_written = {"listed": {}, "judged": {S.said(cut, o): "neutral" for o in cut.orders}}
    orders, spoken = S.split(cut, S.reader_of(level).get(S.read_key(cut), as_written))
    found = set().union(*(moves(cut.tiles, o) for o in orders))
    return sorted(found - set(orders) - set(spoken))


def named(ident: str) -> tuple[int, S.Cut]:
    """The sentence of an id such as hsk2-s-157."""
    for level in S.levels():
        for cut in S.parse(level)[0]:
            if f"hsk{level}-s-{cut.number:03}" == ident:
                return level, cut
    raise ValueError(f"{ident}: no such sentence")


def main(args: list[str]) -> int:
    asked = [named(a) for a in args] or [(n, c) for n in S.levels() for c in S.waiting(n)]
    for level, cut in asked:
        if found := unlisted(level, cut):
            tiles = " ".join(f"{i}{t.hanzi}" for i, t in enumerate(cut.tiles))
            print(f"hsk{level}-s-{cut.number:03}", tiles)
            for order in found:
                digits = "".join(map(str, order))
                print(f"   {digits} " + "".join(cut.tiles[i].hanzi for i in order))
    return 0


if __name__ == "__main__":
    utf8_output()
    sys.exit(main(sys.argv[1:]))

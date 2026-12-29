"""Build data/content/games/tones.json from the word cards and the kept pitch measurements, and
scripts/tones/left_out.md, the recordings it leaves out. The output is byte-identical on every run
and system.

  python scripts/tones_export.py
"""

import json
import sys
from typing import Any

import tone_check as T
import tones_judge as J
import tones_pool as P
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


def table(head: list[str], rows: list[list[Any]]) -> list[str]:
    ruled = [head, ["---"] * len(head), *rows]
    return ["| " + " | ".join(map(str, row)) + " |" for row in ruled]


def left_out(found: Judged) -> str:
    out = [(w, s) for w, s in found if not J.passes(s)]
    rows = []
    for word, syllables in sorted(
        out, key=lambda x: (not any(s.verdict == "other" for s in x[1]), x[0].card["level"])
    ):
        for i, (tone, s) in enumerate(zip(word.tones, syllables, strict=True), 1):
            if s.verdict in ("doubtful", "other"):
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
        f"{len(out)} of {len(found)} words. No clip here is proved wrong: nobody has listened. A",
        "syllable marked `other` is one both measures read as the same other tone, so hear those",
        "first; `doubtful` is only not shown to be right. Listen before recording again.",
        "The method and its limits: [README.md](README.md).",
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
    print(f"{built['tones'].count('wordId')} words written")


if __name__ == "__main__":
    utf8_output()
    main()

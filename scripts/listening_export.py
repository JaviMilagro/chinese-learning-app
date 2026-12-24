"""Build data/content/listening/clips.json from the sources. Byte-identical on every system.

Sources: the clips of the prototypes (scripts/units/listening.js), the recording table of
assets/audio/README.md, and scripts/listening/reviewed.json for what the prototype lacks.
Never edit the output.
"""

import sys
from typing import Any

import prototype_units as P
import words_export as W

REVIEWED = W.ROOT / "scripts" / "listening"
OUT = W.ROOT / "data" / "content" / "listening" / "clips.json"
UNIT = W.ROOT / "scripts" / "units" / "listening.js"
# docs/listening.md §4.2 names the speakers A, B and N; the schema spells out the narrator.
SPEAKERS = {"A": "A", "B": "B", "N": "narrator"}
Clip = dict[str, Any]


def question(clip: Clip, raw: Clip, part: str, files: dict[str, str]) -> Clip:
    teaching = not raw["isChineseOptions"]
    made: Clip = {
        "id": f"{clip['id']}/{raw['id']}",
        "examPart": None if teaching else part,
        "format": "teaching_mcq" if teaching else "spoken_mcq",
    }
    if teaching:
        made["promptEn"] = raw["promptPractice"]
    else:
        made["promptZh"] = raw["promptPractice"]
        made["spoken"] = {"src": files[raw["spoken"]["src"]], "sec": raw["spoken"]["sec"]}
    pinyin = raw["optionPinyin"] or [None] * len(raw["options"])
    made["options"] = [
        {"text": text, "pinyin": py} if py else {"text": text}
        for text, py in zip(raw["options"], pinyin, strict=True)
    ]
    for key in ("correct", "evidenceLineIds", "evidenceRange", "evidenceQuotePy", "grammarIds"):
        made[key] = raw[key]
    made["grammarSummary"] = raw["grammarSummary"]
    # the prototype writes the explanation to follow "Because"
    made["explanation"] = raw["explanation"][0].upper() + raw["explanation"][1:]
    return made


def line(raw: Clip) -> Clip:
    return {
        "id": raw["id"],
        "speaker": SPEAKERS[raw["speaker"]],
        "startSec": raw["startSec"],
        "endSec": raw["endSec"],
        "bars": raw["bars"],
        "zh": raw["zh"],
        "pinyin": raw["py"],
        "english": raw["en"],
    }


def build() -> list[Clip]:
    reviewed = W.load(REVIEWED / "reviewed.json")
    files = P.canvas_files()
    clips = P.table(UNIT, "LISTENING_CLIPS")
    if set(clips) != set(reviewed):
        raise SystemExit(f"clips without a reviewed entry or the reverse: {set(clips) ^ set(reviewed)}")
    built = []
    for raw in clips.values():
        more = reviewed[raw["id"]]
        questions = [question(raw, q, more["examPart"], files) for q in raw["questions"]]
        asked = sorted({g for q in questions for g in q["grammarIds"]})
        built.append(
            {
                "id": raw["id"],
                "level": raw["level"],
                "type": raw["type"],
                "examPart": more["examPart"],
                "topics": more["topics"],
                "grammarIds": more.get("grammarIds", asked),
                "titleEn": raw["titleEn"],
                "titleZh": raw["titleZh"],
                "titlePinyin": raw["titlePinyin"],
                "speakerSummary": more["speakerSummary"],
                "audio": {
                    "full": files[raw["audio"]["full"]],
                    "lines": {k: files[v] for k, v in raw["audio"]["lines"].items()},
                },
                "lines": [line(n) for n in raw["lines"]],
                "questions": questions,
            }
        )
    return built


def main() -> int:
    clips = build()
    ids = [c["id"] for c in clips] + [q["id"] for c in clips for q in c["questions"]]
    errors = W.released_errors(ids, W.lines(REVIEWED / "released_ids.txt"), "listening")
    if errors:
        print("\n".join(errors))
        return 1
    OUT.write_text(W.render(clips), encoding="utf-8", newline="\n")
    print(f"{len(clips)} listening clips written")
    return 0


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")  # type: ignore[union-attr]
    sys.exit(main())

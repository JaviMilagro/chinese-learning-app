"""Test papers in the shape of shared/schemas/exam.schema.json, for scoring. They are not exams to sit."""

import json
from typing import Any

from app.services.mock_forms import CONTENT

PART_SECTIONS = {"L": "listening", "R": "reading", "W": "writing"}


def item(form_id: str, part: str, number: int, kind: str, key: str | None = None, char: str | None = None) -> Any:
    return {
        "itemId": f"{form_id}/{part}/{number}",
        "stimulusId": None,
        "itemNumber": number,
        "level": int(form_id[3]),
        "mode": "mock",
        "section": PART_SECTIONS[part[0]],
        "part": part,
        "type": kind,
        "grammarId": None,
        "showPinyin": "none",
        "prompt": dict.fromkeys(["hanzi", "tokensWithPinyin", "gapPinyin", "givenWord", "image", "minChars"]),
        "options": [],
        "answer": {"correctKey": key, "correctOrder": None, "targetChar": char, "strokeDataRef": char},
        "review": {
            "destination": "writing" if char else "retest",
            "vocabWordId": None,
            "targetChar": char,
            "grammarId": None,
            "transcriptPinyin": None,
            "oneLineExplanation": None,
        },
    }


def paper(form_id: str, parts: dict[str, list[tuple[str, str | None, str | None]]]) -> Any:
    """`parts` maps a part to its items as (type, correct letter, target character)."""
    level, length, _ = form_id.split("-")
    return {
        "formId": form_id,
        "level": int(level.removeprefix("hsk")),
        "length": length,
        "stimuli": [],
        "items": [
            item(form_id, part, number, *one) for part, items in parts.items() for number, one in enumerate(items, 1)
        ],
    }


def hsk3(form_id: str) -> Any:
    """Two Listening, two Reading, two characters and two sentences."""
    return paper(
        form_id,
        {
            "L2": [("listen_text_choice", "A", None), ("listen_text_choice", "B", None)],
            "R2": [("read_word_bank", "C", None), ("read_word_bank", "D", None)],
            "W1": [("write_char_pinyin", None, "重"), ("write_char_pinyin", None, "净")],
            "W2": [("write_photo_sentence", None, None), ("write_photo_sentence", None, None)],
        },
    )


# The type of each part's items (docs/test-me.md §3.2).
TYPES = {
    1: {
        "L1": "listen_pic_choice",
        "L2": "listen_q_reply",
        "L3": "listen_pic_match",
        "L4": "listen_text_choice",
        "R1": "read_pic_match",
        "R2": "read_reply_match",
        "R3": "read_word_bank",
        "R4": "read_star_mcq",
    },
    2: {
        "L1": "listen_pic_choice",
        "L2": "listen_pic_match",
        "L3": "listen_text_choice",
        "R1": "read_pic_match",
        "R2": "read_word_bank",
        "R3": "read_reply_match",
        "R4": "read_star_mcq",
        "W1": "write_component",
        "W2": "write_char_pinyin",
    },
    3: {
        "L1": "listen_pic_match",
        "L2": "listen_text_choice",
        "L3": "listen_text_choice",
        "R1": "read_reply_match",
        "R2": "read_word_bank",
        "R3": "read_star_mcq",
        "W1": "write_char_pinyin",
        "W2": "write_photo_sentence",
    },
}


def whole(level: int, length: str) -> Any:
    """Every part of the level's format, with as many items as it has. A right answer is "A" or "学"."""
    formats = json.loads((CONTENT / "exam-formats.json").read_text("utf-8"))
    exam = next(one for one in formats["levels"] if one["level"] == level)
    parts = {}
    for section in exam["sections" if length == "full" else "miniSections"]:
        for part in section["parts"]:
            kind = TYPES[level][part["id"]]
            key = None if kind in ("write_char_pinyin", "write_photo_sentence") else "A"
            # A component item names the whole character too.
            char = "学" if kind in ("write_char_pinyin", "write_component") else None
            parts[part["id"]] = [(kind, key, char)] * part["items"]
    return paper(f"hsk{level}-{length}-1", parts)

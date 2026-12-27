"""Small test papers in the shape of shared/schemas/exam.schema.json, for scoring. They are not exams to sit."""

from typing import Any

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

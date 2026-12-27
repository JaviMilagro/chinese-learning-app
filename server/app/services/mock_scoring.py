"""The one implementation of mock scoring (docs/test-me.md §7, docs/contracts/api.md, Mock results).

An answer is the option letter, the character, or the sentence; None is left blank and "" is a character drawn with
too many wrong strokes.
"""

from collections.abc import Mapping
from dataclasses import dataclass
from fractions import Fraction
from math import floor
from typing import Any

from app.errors import ApiError, Code

SECTIONS = "LRW"
# The question types of HSK 1-3 (docs/test-me.md §3.2). Any other is refused: it must not be scored by guess.
CHARACTER = "write_char_pinyin"
LETTER_TYPES = {
    "listen_pic_choice",
    "listen_pic_match",
    "listen_q_reply",
    "listen_text_choice",
    "read_pic_match",
    "read_reply_match",
    "read_word_bank",
    "read_star_mcq",
    # Its item also names the whole character; the learner picks the letter of the missing part.
    "write_component",
}
# Marked by the AI model, not from the form (docs/test-me.md §8).
AI_TYPES = {"write_photo_sentence"}
# The longest answer: a letter or a character, and a sentence.
OBJECTIVE_MAX = 4
SENTENCE_MAX = 500


@dataclass
class Scored:
    total_items: int
    # Of the objective items; an AI-marked one is neither right nor missed.
    correct_items: int
    missed: list[dict[str, str | None]]
    parts: list[dict[str, str | int]]
    # itemId to the sentence, for every AI-marked item that has one.
    sentences: dict[str, str]
    # Per section: right and all objective items, and the number of AI-marked ones.
    counts: dict[str, tuple[int, int, int]]


def sentences_of(form: Mapping[str, Any], answers: Mapping[str, str | None]) -> dict[str, str]:
    """itemId to the sentence, for every AI-marked item that has one."""
    marked = (item["itemId"] for item in form["items"] if item["type"] in AI_TYPES)
    return {item: given for item in marked if (given := answers.get(item)) and given.strip()}


def score(form: Mapping[str, Any], answers: Mapping[str, str | None]) -> Scored:
    items = form["items"]
    if answers.keys() - {item["itemId"] for item in items}:
        raise ApiError(Code.INVALID)
    missed: list[dict[str, str | None]] = []
    parts: dict[str, list[int]] = {}
    counts = {section: [0, 0, 0] for section in SECTIONS}
    for item in items:
        given = answers.get(item["itemId"])
        ai = item["type"] in AI_TYPES
        if not ai and item["type"] not in LETTER_TYPES | {CHARACTER}:
            raise ApiError(Code.INVALID)
        if given is not None and len(given) > (SENTENCE_MAX if ai else OBJECTIVE_MAX):
            raise ApiError(Code.INVALID)
        section = counts[item["part"][0]]
        if ai:
            section[2] += 1
            continue
        key = item["answer"]["targetChar" if item["type"] == CHARACTER else "correctKey"]
        right = given == key
        section[0] += right
        section[1] += 1
        part = parts.setdefault(item["part"], [0, 0])
        part[0] += right
        part[1] += 1
        if not right:
            missed.append({"itemId": item["itemId"], "answer": given})
    return Scored(
        total_items=len(items),
        correct_items=sum(right for right, _, _ in counts.values()),
        missed=missed,
        parts=[{"id": part, "correct": right, "items": all_} for part, (right, all_) in parts.items()],
        sentences=sentences_of(form, answers),
        counts={
            section: (right, objective, ai) for section, (right, objective, ai) in counts.items() if objective + ai
        },
    )


def round_half_up(value: Fraction) -> int:
    return floor(value + Fraction(1, 2))


def section_scores(scored: Scored, marks: Mapping[str, int]) -> list[dict[str, str | int]]:
    """`marks` holds the AI's 0-100 score of each marked sentence; a blank one scores 0.

    A section whose sentences are not all marked yet is left out. A section of both kinds is half one and half the
    other (HSK 3 Writing).
    """
    waiting = scored.sentences.keys() - marks.keys()
    sections: list[dict[str, str | int]] = []
    for section, (right, objective, ai) in scored.counts.items():
        halves = []
        if objective:
            halves.append(Fraction(100 * right, objective))
        if ai:
            if waiting:
                # The only AI-marked items of HSK 1-3 are in Writing.
                continue
            halves.append(Fraction(sum(marks.values()), ai))
        sections.append({"id": section, "score": round_half_up(sum(halves, Fraction()) / len(halves))})
    return sections

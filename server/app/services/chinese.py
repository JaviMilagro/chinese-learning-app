"""What docs/contracts/api.md, rule 7, checks in the model's feedback: pinyin has tone marks, grammar ids exist, and a
suggested word gets its level from the syllabus, not from the model."""

import json
import re
from functools import lru_cache
from pathlib import Path
from typing import Any

DATA = Path(__file__).parents[3] / "data" / "hsk" / "2025"

HANZI = "㐀-鿿"
TONE_MARKS = re.compile("[āáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜ]", re.IGNORECASE)
TONE_NUMBERS = re.compile("[A-Za-zü][1-5]")
# Words said with no tone, whose pinyin rightly has no mark.
NEUTRAL = set("的得地了吗呢吧啊么们着过呀嘛啦")
# A run of Chinese in an English sentence, with the punctuation inside it, and what follows it in brackets.
RUN = re.compile(rf"([{HANZI}][{HANZI}，。、！？；：…·《》]*)[\"'”’」』]*(\s*[(（]([^()（）]*)[)）])?")
GRAMMAR_ID = re.compile(r"\s*[(（]?G[1-7]-\d{3}[)）]?")


def toned(chinese: str, pinyin: str) -> bool:
    """Tone marks and no tone numbers; a phrase of toneless particles needs none."""
    if TONE_NUMBERS.search(pinyin):
        return False
    hanzi = re.findall(f"[{HANZI}]", chinese)
    return bool(TONE_MARKS.search(pinyin)) or (bool(hanzi) and set(hanzi) <= NEUTRAL)


def paired(text: str) -> bool:
    """Whether every run of Chinese in an English sentence is followed by its pinyin."""
    return all(found[2] and toned(found[1], found[3]) for found in RUN.finditer(text))


def without_ids(text: str) -> str:
    """Without grammar ids, which the learner never sees."""
    return GRAMMAR_ID.sub("", text).strip()


@lru_cache
def _read(name: str) -> Any:
    return json.loads((DATA / name).read_text("utf-8"))


def grammar(level: int) -> list[dict[str, Any]]:
    """The syllabus's grammar points up to a level."""
    return [point for point in _read("grammar.json") if point["level"] <= level]


def listed(word: str, pinyin: str) -> dict[str, Any] | None:
    """The word's entry in the syllabus, of the reading given when it has several."""
    entries = [
        entry
        for name in ("1", "2", "3", "4", "5", "6", "7-9")
        for entry in _read(f"hsk{name}.json")
        if entry["word"] == word
    ]
    said = pinyin.replace(" ", "").lower()
    same = [entry for entry in entries if entry["pinyin"].replace(" ", "").lower() == said]
    found: list[dict[str, Any]] = same or entries
    return found[0] if found else None

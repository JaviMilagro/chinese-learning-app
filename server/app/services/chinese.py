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
VOWELS = "aāáǎàeēéěèiīíǐìoōóǒòuūúǔùüǖǘǚǜ"
# One syllable of written pinyin; a lone "r" is 儿 ending the one before.
SYLLABLE = re.compile(
    rf"(?:zh|ch|sh|[bcdfghjklmnpqrstwxyz])?[{VOWELS}]+(?:ng(?![{VOWELS}])|n(?![{VOWELS}])|r(?![{VOWELS}]))?|r"
)
# Said with no tone, though no word of the syllabus shows it.
ALSO_TONELESS = {("过", "guo"), ("呀", "ya"), ("来", "lai"), ("起", "qi"), ("里", "li")}
# A run of Chinese in an English sentence, with the punctuation inside it, and what follows it in brackets.
RUN = re.compile(rf"([{HANZI}][{HANZI}，。、！？；：…·《》]*)[\"'”’」』]*(\s*[(（]([^()（）]*)[)）])?")
ID = r"G[1-7]-\d{3}"
# A bracket that holds nothing but grammar ids.
ID_BRACKET = re.compile(rf"\s*[(（]\s*{ID}(?:\s*(?:[,，、;/]|and)\s*{ID})*\s*[)）]")


def toned(chinese: str, pinyin: str) -> bool:
    """No tone numbers, and every syllable has a tone mark or is one a character of `chinese` is said with no tone."""
    syllables = SYLLABLE.findall(pinyin.lower())
    neutral = {syllable for character, syllable in _toneless() if character in chinese}
    marked = all(TONE_MARKS.search(one) or one in neutral for one in syllables)
    return bool(syllables) and not TONE_NUMBERS.search(pinyin) and marked


def paired(text: str) -> bool:
    """Whether every run of Chinese in an English sentence is followed by its pinyin."""
    return all(found[2] and toned(found[1], found[3]) for found in RUN.finditer(text))


def without_ids(text: str) -> str:
    """Without the brackets that hold only grammar ids, which the learner never sees."""
    return ID_BRACKET.sub("", text).strip()


def has_id(text: str) -> bool:
    return re.search(ID, text) is not None


@lru_cache
def _read(name: str) -> Any:
    return json.loads((DATA / name).read_text("utf-8"))


def _words() -> list[dict[str, Any]]:
    return [entry for name in ("1", "2", "3", "4", "5", "6", "7-9") for entry in _read(f"hsk{name}.json")]


@lru_cache
def _toneless() -> frozenset[tuple[str, str]]:
    """Each character with a syllable the syllabus writes for it without a tone, as 子 in 孩子 (háizi)."""
    found = set(ALSO_TONELESS)
    for entry in _words():
        syllables = SYLLABLE.findall(entry["pinyin"].lower())
        if len(syllables) == len(entry["word"]):
            found |= {pair for pair in zip(entry["word"], syllables, strict=True) if not TONE_MARKS.search(pair[1])}
    return frozenset(found)


def grammar(level: int) -> list[dict[str, Any]]:
    """The syllabus's grammar points up to a level."""
    return [point for point in _read("grammar.json") if point["level"] <= level]


def listed(word: str, pinyin: str) -> dict[str, Any] | None:
    """The word's entry in the syllabus, of the reading given when it has several."""
    entries = [entry for entry in _words() if entry["word"] == word]
    said = pinyin.replace(" ", "").lower()
    same = [entry for entry in entries if entry["pinyin"].replace(" ", "").lower() == said]
    found: list[dict[str, Any]] = same or entries
    return found[0] if found else None

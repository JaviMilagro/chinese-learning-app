"""What docs/contracts/api.md, rule 7, checks in the model's feedback: pinyin has tone marks, grammar ids exist, and a
suggested word gets its level from the syllabus, not from the model."""

import json
import re
from functools import lru_cache
from pathlib import Path
from typing import Any

DATA = Path(__file__).parents[3] / "data" / "hsk" / "2025"

HANZI = "㐀-鿿"
TONE_MARKS = re.compile("[āáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜńňǹ]", re.IGNORECASE)
TONE_NUMBERS = re.compile(r"[^\W\d_][1-5]")
VOWELS = "aāáǎàeēéěèiīíǐìoōóǒòuūúǔùüǖǘǚǜ"
# One syllable of written pinyin. The "r" that ends a word (儿) is a syllable of its own.
SYLLABLE = re.compile(
    rf"er(?![{VOWELS}])|(?:zh|ch|sh|[bcdfghjklmnpqrstwxyz])?[{VOWELS}]+(?:ng(?![{VOWELS}])|n(?![{VOWELS}]))?"
    rf"|ng(?![{VOWELS}])|r"
)
# The syllables that may stand with no tone mark at all: particles and endings, then complements said lightly.
# fmt: off
LIGHT = frozenset({
    "de", "le", "zhe", "guo", "ma", "ne", "ba", "bei", "a", "o", "ya", "wa", "yo", "la", "lou", "en", "ng",
    "men", "me", "ge", "zi", "tou", "r", "er",
    "lai", "qu", "qi", "shang", "xia", "li",
})
# fmt: on
# What may stand inside a run of Chinese, quoted or not.
WITHIN = f"{HANZI}，。、！？；：…·《》"
# A run of Chinese in an English sentence, with the punctuation inside it, and what follows it in brackets.
RUN = re.compile(rf"([{HANZI}][{WITHIN}]*)[\"'”’」』]*(\s*[(（]([^()（）]*)[)）])?")
ID = r"G[1-7]-\d{3}"
# What stands in square brackets after Chinese.
SQUARE = re.compile(rf"([{HANZI}》][，。、！？；：…·?!\"'”’」』]*\s*)[\[［【]([^][［］【】()（）]*)[\]］】]")
# A run of Chinese in quote marks.
QUOTED = re.compile(rf"[\"“「『'‘][{HANZI}《][{WITHIN}]*[\"”」』'’]")
BRACKET = re.compile(r"[(（]([^()（）]*)[)）]")
# What stands where the learner's name was (feedback.py), the exam's name and abbreviations, as KTV.
STAND_IN_NAME = re.compile("Name[A-Z](?![A-Za-zÀ-ɏ])")
NOT_ENGLISH = re.compile(rf"{STAND_IN_NAME.pattern}|[A-Z]{{2,}}(?![a-zÀ-ɏ])")
# A letter that stands for a word in a pattern.
SLOT = re.compile(r"\s*[A-Z]\s*")
# What makes a line a formula, as "A 比 (bǐ) B" or "很 (hěn) ≠ 是 (shì)": letters or a sign beside the Chinese.
FORMULA = re.compile(r"[A-Za-z+=≠≈→←×/<>]")
# More Chinese characters than this to each English word, outside what is quoted, and a sentence is no English one.
HANZI_A_WORD = 15
# A bracket that holds nothing but grammar ids.
ID_BRACKET = re.compile(rf"\s*[(（]\s*{ID}(?:\s*(?:[,，、;/]|and)\s*{ID})*\s*[)）]")


def toned(pinyin: str) -> bool:
    """A coarse check of the letters alone: no tone numbers, and either a tone mark somewhere or only syllables of
    LIGHT. It does not look for a mark on every syllable, since that lost right notes, as 看看 (kànkan)."""
    if TONE_NUMBERS.search(pinyin):
        return False
    letters = "".join(filter(str.isalpha, pinyin.lower()))
    if TONE_MARKS.search(letters):
        return True
    syllables = SYLLABLE.findall(letters)
    return bool(syllables) and "".join(syllables) == letters and LIGHT.issuperset(syllables)


# Latin letters and the number after them, the letters in one piece.
NUMBERED = re.compile("(?<![A-Za-zÀ-ɏ])([A-Za-zÀ-ɏ]+)[1-5]")


def numbered_pinyin(text: str) -> bool:
    """Whether a sentence has pinyin with a tone number, as "ni3". A digit after Chinese, or after letters that are
    not pinyin, as in "HSK3", is none."""
    for found in NUMBERED.finditer(text):
        letters = found[1].lower().replace("v", "ü")
        if "".join(SYLLABLE.findall(letters)) == letters:
            return True
    return False


def has_hanzi(text: str) -> bool:
    """Whether there is any Chinese in it."""
    return re.search(f"[{HANZI}]", text) is not None


def toned_brackets(text: str) -> bool:
    """Whether what stands in brackets after Chinese is pinyin that passes `toned`. Chinese may have no brackets."""
    return all(found[3] is None or toned(found[3]) for found in RUN.finditer(text))


def paired(text: str) -> bool:
    """Whether every run of Chinese in an English sentence is followed by its pinyin."""
    return all(found[2] and toned(found[3]) for found in RUN.finditer(text))


def round_brackets(text: str) -> str:
    """Pinyin in square brackets after Chinese, as "本 [běn]", in the round ones the checks and the screens read."""
    # A lone capital, as "越 [A]", stands for a word and is no pinyin.
    return SQUARE.sub(
        lambda found: f"{found[1]}({found[2]})" if toned(found[2]) and not SLOT.fullmatch(found[2]) else found[0], text
    )


def in_chinese(text: str) -> bool:
    """Whether a sentence meant to be English is in Chinese (docs/contracts/api.md, rule 7). Judged by what is left
    once the Chinese and the pinyin in brackets are taken out: no English word, or very few beside much Chinese that
    is neither quoted nor followed by its pinyin. A formula passes."""
    if not has_hanzi(text):
        return False
    text = round_brackets(text)
    rest = BRACKET.sub(lambda found: " " if toned(found[1]) else found[0], text)
    words = [
        word
        for word in re.findall(r"[^\W\d_]+", re.sub(f"[{HANZI}]", " ", NOT_ENGLISH.sub(" ", rest)))
        # Pinyin has letters with tone marks, or is a light syllable, as "le".
        if len(word) > 1 and word.isascii() and word.lower() not in LIGHT
    ]
    unpaired = RUN.sub(lambda found: " " if found[3] and toned(found[3]) else found[0], text)
    loose = len(re.findall(f"[{HANZI}]", QUOTED.sub(" ", unpaired)))
    if words:
        return loose > HANZI_A_WORD * len(words)
    # With no word at all, even Chinese followed by its pinyin is no explanation, unless it makes a formula.
    return has_hanzi(unpaired) or not FORMULA.search(STAND_IN_NAME.sub(" ", unpaired))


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

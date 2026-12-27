"""The pinyin of a turn of a talk (docs/contracts/api.md, Talk To Me): the reviewed HSK word lists first, and pypinyin
for what they do not hold. Words are written joined and sentences begin with a capital, as in data/content/."""

import json
import re
import unicodedata
from functools import lru_cache
from pathlib import Path

from pypinyin import Style, lazy_pinyin
from pypinyin.seg.mmseg import seg

WORDS = Path(__file__).parents[3] / "data" / "content" / "words"
HAN = re.compile("([㐀-鿿]+)")
# Read by what stands around them, so no list's one reading is taken for them on their own.
BY_PLACE = frozenset("得地长只还")
# Before "得", these make it "must" (děi) and not the particle.
SUBJECTS = frozenset({"", "我", "你", "他", "她", "我们", "你们", "他们", "就", "也", "都", "总", "还"})
NUMBERS = frozenset("一二两三四五六七八九十百千万几")
SURNAMES = {"王": "Wáng", "李": "Lǐ", "张": "Zhāng", "刘": "Liú", "陈": "Chén", "单": "Shàn", "解": "Xiè"}
TITLES = ("老师", "先生", "小姐", "女士", "医生", "经理")
# Names the content writes with their capital.
NAMES = {"小雅": "Xiǎoyǎ"}
PUNCTUATION = str.maketrans("，。！？、：；（）“”‘’《》…", ',.!?,:;()""\'\'""…')
# A Chinese mark that ends a clause takes a space after it, also before a letter or a figure.
UNSPACED = re.compile("([，。！？：；])(?=[A-Za-z0-9])")
TONES = {"\u0304": 1, "\u0301": 2, "\u030c": 3, "\u0300": 4}


@lru_cache
def _listed() -> dict[str, str]:
    """Each word of the lists with its pinyin. The few with two readings are all `BY_PLACE`."""
    words: dict[str, str] = {}
    for path in sorted(WORDS.glob("hsk*.json")):
        for entry in json.loads(path.read_text("utf-8")):
            words[entry["word"]] = entry["pinyin"]
    return words | NAMES


def _joined(syllables: list[str]) -> str:
    """One word: an apostrophe before a syllable that begins with a, o or e."""
    text = "".join(syllables[:1])
    for syllable in syllables[1:]:
        first = unicodedata.normalize("NFD", syllable)[:1]
        text += ("'" if first in ("a", "o", "e") else "") + syllable
    return text


def _words(run: str) -> list[str]:
    """A run of Chinese cut into words: the longest of the lists at each place, and what lies between as pypinyin's
    dictionary cuts it."""
    listed = _listed()
    longest = max(map(len, listed))
    words: list[str] = []
    rest = ""
    at = 0
    while at < len(run):
        for size in range(min(longest, len(run) - at), 1, -1):
            if run[at : at + size] in listed:
                words += [*seg.cut(rest), run[at : at + size]]
                rest = ""
                at += size
                break
        else:
            rest += run[at]
            at += 1
    return words + list(seg.cut(rest))


def _by_place(word: str, before: str, after: str) -> str:
    match word:
        case "得":
            return "děi" if before in SUBJECTS else "de"
        case "地":
            return "de"
        case "长":
            return "zhǎng" if after[:1] in ("大", "得", "高") and before not in ("很", "太", "不", "最") else "cháng"
        case "只":
            return "zhī" if before[-1:] in NUMBERS | {"这", "那", "每"} else "zhǐ"
        case _:
            return "hái"


def _said(word: str, before: str, after: str) -> str:
    if word in BY_PLACE:
        return _by_place(word, before, after)
    if word in SURNAMES and after.startswith(TITLES):
        return SURNAMES[word]
    return _listed().get(word) or _joined(lazy_pinyin(word, style=Style.TONE))


def _tone(pinyin: str) -> int:
    """The tone of the first syllable that has one marked."""
    return next((TONES[mark] for mark in unicodedata.normalize("NFD", pinyin) if mark in TONES), 0)


def _run(run: str) -> list[str]:
    words = _words(run)
    said = [_said(word, words[at - 1] if at else "", "".join(words[at + 1 :])) for at, word in enumerate(words)]
    # 不 and 一 change their tone before the next syllable, unless 一 is a number counted.
    for at in range(len(words) - 1):
        following = _tone(said[at + 1])
        if words[at] == "不":
            said[at] = "bú" if following == 4 else "bù"
        elif words[at] == "一":
            counted = (at and words[at - 1][-1] in NUMBERS | {"第"}) or words[at + 1][0] in NUMBERS | set("月号日")
            if not counted:
                said[at] = "yí" if following == 4 else "yì"
    return said


def of(text: str) -> str:
    """Tone-marked pinyin. What is not Chinese is kept as it is."""
    pieces: list[str] = []
    for at, part in enumerate(HAN.split(text)):
        # The odd ones are the Chinese.
        pieces += _run(part) if at % 2 else [UNSPACED.sub(r"\1 ", part).translate(PUNCTUATION).strip()]
    line = " ".join(piece for piece in pieces if piece)
    line = re.sub(r" ([,.!?:;)…])", r"\1", line)
    line = re.sub(r"([(]) ", r"\1", line)
    line = re.sub(r"\"\s*([^\"]*?)\s*\"", r'"\1"', line)
    # A capital where a sentence begins.
    return re.sub(r"(^|[.!?]\"? )(\W*)(\w)", lambda found: found[1] + found[2] + found[3].upper(), line)

"""The pinyin of a turn of a talk (docs/contracts/api.md, Talk To Me).

A run of Chinese is cut into words of the HSK lists, pypinyin reads what they do not hold, and a few rules decide the
characters whose reading or tone depends on what stands around them. Words are written joined and sentences begin with
a capital, as in data/content/."""

import re
import unicodedata
from functools import lru_cache
from typing import NamedTuple

from pypinyin import Style, lazy_pinyin
from pypinyin.seg.mmseg import seg

from app.services.chinese import HANZI, SYLLABLE, VOWELS
from app.services.content import read_data

HAN = re.compile(f"([{HANZI}]+)")
# The server's syllable, and 二 with its tone as one.
ONE = re.compile(rf"[ēéěè]r(?![{VOWELS}])|{SYLLABLE.pattern}", re.IGNORECASE)

# Listed words that are cut apart, as they are far more often two words.
NOT_ONE_WORD = frozenset({"的话", "得了", "大一", "地说", "地上"})
# Names, and words the content writes with their capital.
NAMES = {
    "小雅": "Xiǎoyǎ",
    "中国": "Zhōngguó",
    "北京": "Běijīng",
    "上海": "Shànghǎi",
    "广州": "Guǎngzhōu",
    "西安": "Xī'ān",
    "香港": "Xiānggǎng",
    "长城": "Chángchéng",
    "长江": "Chángjiāng",
    "小明": "Xiǎomíng",
    "长大": "zhǎngdà",
}
SURNAMES = {"王": "Wáng", "李": "Lǐ", "张": "Zhāng", "刘": "Liú", "陈": "Chén", "单": "Shàn", "解": "Xiè"}
TITLES = ("老师", "先生", "小姐", "女士", "医生", "经理")
# Characters on their own whose reading in a talk is not the lists' or pypinyin's first one.
ALONE = {"谁": "shéi", "为": "wèi", "教": "jiāo", "相": "xiàng", "熟": "shú"}

NUMERALS = "零一二两三四五六七八九十百千万亿"
# What a measure word follows.
COUNTERS = frozenset(NUMERALS + "这那哪几每各某半0123456789")
# Before "得", these leave it "must" (děi), though the lists call some of them verbs or adjectives too.
BEFORE_MUST = frozenset(
    {"我", "你", "您", "他", "她", "它", "我们", "你们", "他们", "她们", "大家", "自己"}
    | {"就", "也", "都", "总", "还", "又", "才", "那", "这", "先", "只", "可"}
)
# Verbs, and what can follow "不" after them as "cannot": there 不 is said lightly.
VERBS = frozenset("看听找睡吃喝买做说想记学拿走回进出来受写读搬打站坐跑开关洗穿用")
RESULTS = frozenset("见到懂完好了起下清动着住惯上")
# Verbs said twice, the second half lightly. Kept to a list: 天天 or 人人 are not said so.
DOUBLED = frozenset("看说走等想试听问聊玩找读写笑坐尝查学做帮洗算念讲逛")

PUNCTUATION = str.maketrans("，。！？、：；（）“”‘’《》「」『』…", ',.!?,:;()""\'\'""""""…')
# A Chinese mark that ends a clause takes a space after it, also before a letter, a figure or a quotation.
UNSPACED = re.compile("([，。！？、：；])(?=[A-Za-z0-9“「『])")


class Listed(NamedTuple):
    pinyin: str | None
    level: int
    pos: frozenset[str]


@lru_cache
def _lists() -> dict[str, Listed]:
    """Each word of the syllabus and of the reviewed lists. The reviewed pinyin goes before the syllabus's. A single
    character of the syllabus alone gives no reading: it lists one of several."""
    words: dict[str, Listed] = {}
    for name in ("1", "2", "3", "4", "5", "6", "7-9"):
        for entry in read_data(f"hsk/2025/hsk{name}.json"):
            word, level = entry["word"], entry["level"]
            said = entry["pinyin"].split("/")[0].replace("’", "'").replace("-", "")
            before = words.get(word)
            words[word] = Listed(
                before.pinyin if before else said if len(word) > 1 else None,
                before.level if before else level,
                (before.pos if before else frozenset()) | frozenset(entry["pos"]),
            )
    for level in (1, 2, 3):
        reviewed: set[str] = set()
        for entry in read_data(f"content/words/hsk{level}.json"):
            word = entry["word"]
            if word not in reviewed:
                reviewed.add(word)
                known = words.get(word, Listed(None, level, frozenset()))
                if level <= known.level or known.pinyin is None:
                    words[word] = Listed(entry["pinyin"].split("/")[0], min(level, known.level), known.pos)
    for word, said in NAMES.items():
        words[word] = Listed(said, 1, frozenset({"名"}))
    for word in NOT_ONE_WORD:
        words.pop(word, None)
    return words


def _cut(run: str) -> list[str]:
    """The cut with the fewest words, and of those the one of the easiest words: 有 + 时间, not 有时 + 间. A
    character no list holds is a word of its own here."""
    lists = _lists()
    # For each place, the best cost of what is left and the word that begins it.
    best: list[tuple[int, int, str]] = [(0, 0, "")] * (len(run) + 1)
    for at in range(len(run) - 1, -1, -1):
        found = []
        for end in range(at + 1, min(len(run), at + 8) + 1):
            word = run[at:end]
            # 三个人 is three people, not three "individuals".
            if len(word) > 1 and word[0] == "个" and run[at - 1 : at] in COUNTERS and at:
                continue
            if word in lists or end == at + 1:
                level = lists[word].level if word in lists else 10
                found.append((best[end][0] + 1, best[end][1] + level, word))
        best[at] = min(found, key=lambda one: (one[0], one[1], -len(one[2])))
    words: list[str] = []
    at = 0
    while at < len(run):
        words.append(best[at][2])
        at += len(best[at][2])
    return words


def _joined(syllables: list[str]) -> str:
    """One word: an apostrophe before a syllable that begins with a, o or e."""
    text = "".join(syllables[:1])
    for syllable in syllables[1:]:
        first = unicodedata.normalize("NFD", syllable)[:1]
        text += ("'" if first in ("a", "o", "e") else "") + syllable
    return text


def _known(word: str) -> str | None:
    if word in ALONE:
        return ALONE[word]
    listed = _lists().get(word)
    return listed.pinyin if listed else None


def _has_pos(word: str, *wanted: str) -> bool:
    listed = _lists().get(word)
    return listed is not None and not listed.pos.isdisjoint(wanted)


def _by_place(word: str, before: str, after: str, run: str) -> str | None:
    """The reading of a character that has two, by what stands around it."""
    match word:
        case "得":
            # "Get" before 了 and what is got; "must" unless a verb or an adjective is before it.
            if after.startswith(("病", "第", "奖")) or re.match("了(感冒|病|第|很多|一|个)", after):
                return "dé"
            described = before not in BEFORE_MUST and _has_pos(before, "动", "形")
            return "de" if described else "děi"
        case "地":
            return "dì" if before[-1:] in ("扫", "拖", "在", "块") or after.startswith(("上", "很", "板")) else "de"
        case "长":
            # 长得很 alone is "very long".
            grows = after[:1] in ("大", "得", "高") and before not in ("很", "太", "不", "最") and after != "得很"
            return "zhǎng" if grows else "cháng"
        case "只":
            return "zhī" if before[-1:] in COUNTERS else "zhǐ"
        case "种":
            return "zhǒng" if before[-1:] in COUNTERS else "zhòng"
        case "干":
            dry = before[-1:] in ("很", "太", "又", "真", "没", "最") or before in ("没有", "有点儿")
            return "gān" if dry else "gàn"
        case "还":
            if before.endswith("没"):
                return "huán"
            gives_back = (
                after.startswith(("给", "钱", "书", "你钱", "我钱", "他钱", "她钱"))
                or re.fullmatch("[我你他她]|了[吗吧么]?", after)
                or ("把" in run and after.startswith("了"))
                or (before in ("想", "要", "得", "记得", "去", "来") and after.startswith(("这", "那", "图书")))
            )
            return "huán" if gives_back else "hái"
        case _:
            return None


def _words(run: str) -> list[tuple[str, str]]:
    """The words of a run, each with its pinyin."""
    cut = _cut(run)
    words: list[tuple[str, str]] = []
    unlisted = ""

    def read_unlisted() -> None:
        # pypinyin reads them together, so that its own phrases hold.
        nonlocal unlisted
        said = lazy_pinyin(unlisted, style=Style.TONE)
        at = 0
        for word in seg.cut(unlisted):
            words.append((word, _joined(said[at : at + len(word)])))
            at += len(word)
        unlisted = ""

    for index, word in enumerate(cut):
        before = cut[index - 1] if index else ""
        after = "".join(cut[index + 1 :])
        if word == "儿" and index and not after.startswith(("子", "童")):
            # Erhua: one syllable with the word before it.
            read_unlisted()
            chars, said = words.pop()
            words.append((chars + word, said + "r"))
            continue
        said_as = _by_place(word, before, after, run)
        if word in SURNAMES and after.startswith(TITLES):
            said_as = SURNAMES[word]
        said_as = said_as or _known(word)
        if said_as is None:
            unlisted += word
            continue
        read_unlisted()
        words.append((word, said_as))
    read_unlisted()
    return words


def _tone_of(char: str) -> int:
    """A character's own tone, also where it is said lightly, as in 个."""
    syllable = lazy_pinyin(char, style=Style.TONE3)[0]
    return int(syllable[-1]) if syllable[-1].isdigit() else 0


def _light(syllable: str) -> str:
    """Without its tone mark: ü keeps its two dots."""
    marks = ("\u0304", "\u0301", "\u030c", "\u0300")
    plain = "".join(c for c in unicodedata.normalize("NFD", syllable) if c not in marks)
    return unicodedata.normalize("NFC", plain)


def _counted(run: str, at: int) -> bool:
    """Whether 一 at this place is a number said as one (yī) and not "a" or "one of"."""
    before, after = run[:at], run[at + 1 :]
    if not after or after[0] in NUMERALS[:-4] + "月号日":
        return True
    if before and before[-1] in NUMERALS + "第唯统之":
        return True
    if before.endswith(("星期", "礼拜", "周")) and after[0] not in "次个天":
        return True
    # A clock time, and not 一点 "a little".
    clock = before.endswith(("上午", "下午", "中午", "晚上", "早上", "凌晨")) and after.startswith("点")
    return (clock or after.startswith(("点半", "点钟"))) and not after.startswith(("点儿", "点东西"))


def _tone_rules(run: str, at: int, syllable: str, word: str, before: str) -> str:
    """The syllable of the character at this place of the run, with the tone it has there."""
    char, previous, following = run[at], run[at - 1 : at] if at else "", run[at + 1 : at + 2]
    doubled_verb = char in DOUBLED and (previous == char or (run[at - 2 : at - 1] == char and previous == "一"))
    # What the lists write lightly stays so.
    if _light(syllable) == syllable:
        return syllable
    if doubled_verb and len(word) < 3:
        return _light(syllable)
    if char == "一":
        if previous and previous == following and previous in DOUBLED:
            return "yi"
        if _counted(run, at):
            return "yī"
        return "yí" if _tone_of(following) == 4 else "yì"
    if char == "不":
        # 好不好 and 看不见. 银行不行 holds no such 不: there 不 begins a word of its own.
        twice = word == "不" and previous == following
        if previous and (twice or (previous in VERBS and following in RESULTS)):
            return "bu"
        return "bú" if following and _tone_of(following) == 4 else "bù"
    # The content writes 这个 lightly and 三个 in full.
    if word == "个" and previous in ("这", "那", "哪", "每"):
        return "ge"
    if word == "上" and _has_pos(before, "名") and following not in ("个", "次"):
        return _light(syllable)
    if word == "过" and _has_pos(before, "动"):
        return "guo"
    return syllable


def _run(run: str) -> list[str]:
    said: list[str] = []
    at = 0
    before = ""
    for word, pinyin in _words(run):
        spans = [found.span() for found in ONE.finditer(pinyin)]
        # A syllable for each character; where 儿 adds only "r" the spans still match them.
        if len(spans) == len(word):
            for index in range(len(word) - 1, -1, -1):
                start, end = spans[index]
                syllable = _tone_rules(run, at + index, pinyin[start:end], word, before)
                pinyin = (
                    pinyin[:start]
                    + (syllable if syllable != pinyin[start:end].lower() else pinyin[start:end])
                    + pinyin[end:]
                )
        # A number is one word: 十一, shíyī.
        if before and all(char in NUMERALS for char in before + word):
            said[-1] = _joined([said[-1], pinyin])
        else:
            said.append(pinyin)
        at += len(word)
        before = word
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
    # A capital where a sentence or a quoted one begins.
    begins = r"(^|[.!?]\"? |: (?=\"))(\W*)(\w)"
    return re.sub(begins, lambda found: found[1] + found[2] + found[3].upper(), line)

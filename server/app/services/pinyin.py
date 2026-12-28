"""The pinyin of a turn of a talk (docs/contracts/api.md, Talk To Me).

A run of Chinese is cut into words of the HSK lists. pypinyin reads what they do not hold, also a character left on its
own inside a longer word that pypinyin knows (班长). A few rules decide the characters whose reading or tone depends on
what stands around them. Words are written joined and sentences begin with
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
NOT_ONE_WORD = frozenset({"的话", "得了", "好不", "都会"})
# Names, and words the content writes with their capital.
NAMES = {
    "小雅": "Xiǎoyǎ",
    "北京": "Běijīng",
    "上海": "Shànghǎi",
    "广州": "Guǎngzhōu",
    "西安": "Xī'ān",
    "香港": "Xiānggǎng",
    "长城": "Chángchéng",
    "长江": "Chángjiāng",
    "小明": "Xiǎomíng",
    "长大": "zhǎngdà",
    "重来": "chónglái",
    "今晚": "jīnwǎn",
    "成都": "Chéngdū",
}
SURNAMES = {"王": "Wáng", "李": "Lǐ", "张": "Zhāng", "刘": "Liú", "陈": "Chén", "单": "Shàn", "解": "Xiè"}
TITLES = ("老师", "先生", "小姐", "女士", "医生", "经理")
# 照张相 and 教弟弟: pypinyin takes the other reading.
ALONE = {"相": "xiàng", "教": "jiāo"}
# Words of grammar keep their own reading, whatever longer word pypinyin sees them in (啤酒吧 is not a 酒吧).
BY_GRAMMAR = frozenset("得地还过了个上里吧吗呢啊呀啦嘛么的和会好都给")

NUMERALS = "零一二两三四五六七八九十百千万亿"
# What a measure word follows.
COUNTERS = frozenset(NUMERALS + "这那哪几每各某半0123456789")
# Before "得", these leave it "must" (děi), though the lists call some of them verbs or adjectives too.
BEFORE_MUST = frozenset({"总", "还"})
# After "得", these say how: 说得很好.
DEGREE = (
    "很",
    "太",
    "真",
    "更",
    "特别",
    "非常",
    "这么",
    "那么",
    "挺",
    "不",
    "越来越",
    "够",
    "还可以",
    "还行",
    "还好",
    "还不错",
)
# What after "得" begins something to be done, though it is no verb itself: 回家得给妈妈打电话, 开车得小心.
LEADS = ("把", "从", "给", "跟", "向", "在", "自己", "小心")
# An amount of time or of things: 上班得半个小时, 开车得几个钟头. Not 一般 or 一干二净.
AMOUNT = re.compile("[两三四五六七八九十几半]|一[个次]")
# Between an adverb and its verb: 早点儿起床, 安静地听.
A_LITTLE = frozenset({"点", "儿", "点儿", "一点", "一点儿", "地"})
# After these verbs 过 is a verb of its own (喜欢过周末), and before these words too (回家过年).
TAKES_A_VERB = frozenset({"喜欢", "打算", "想", "要", "准备", "会", "能", "可以", "应该", "希望", "决定", "开始"})
SPENT = ("年", "节", "春节", "生日", "周末", "马路")
# What one goes up to: 三点上飞机. Any other noun after 上 leaves it "on": 火车上人很多.
GONE_UP_TO = frozenset({"飞机", "山", "车", "船", "楼", "小学", "中学", "大学", "高中"})
# Verbs, and what can follow "不" after them as "cannot": there 不 is said lightly.
VERBS = frozenset("看听找睡吃喝买做说想记学拿走回进出来受写读搬打站坐跑开关洗穿用")
RESULTS = frozenset("见到懂完好了起下清动着住惯上")
# Verbs said twice, the second half lightly. Kept to a list: 天天 or 人人 are not said so.
DOUBLED = frozenset("看说走等想试听问聊玩找读写笑坐尝查学做帮洗算讲逛")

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
    character of the syllabus alone gives no reading: it lists one of several (好呀 is ya, not yā)."""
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
            # 试试用 is "try using", not 试 and "a trial"; in 考试试题 the first 试 is its own word's.
            twice = word[0] == "试" and at and run[at - 1] == "试"
            if len(word) > 1 and twice:
                ends = [run[at - long : at] for long in (2, 3) if at >= long]
                if not any(one in lists or one == "口试" for one in ends):
                    continue
            # 和好 is "make it up" before 了; 和好朋友 is "and good friends".
            if word == "和好" and run[end : end + 1] != "了":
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


def _plain_verb(word: str) -> bool:
    """A verb that is no adjective too, and not 像 or 比: 得像新娘 and 得比上次好 say how."""
    return word not in ("像", "好像", "比") and _has_pos(word, "动") and not _has_pos(word, "形")


def _must(before: str, earlier: str, after: str, following: list[str]) -> str:
    """得 between what is before and after it: "de" says how something is done, "děi" that it must be done.
    `following` is what is after it, in words."""
    if before in BEFORE_MUST or not _has_pos(before, "动", "形"):
        return "děi"
    # 说得, 热得, 高兴得. Not 去得, and not 不舒服得.
    if len(before) == 1 and before not in ("去", "来"):
        return "de"
    if (_has_pos(before, "形") and earlier != "不") or after.startswith(DEGREE):
        return "de"
    # 跟上次一样 is a comparison and 漂漂亮亮 a doubled adjective: both say how.
    if (after.startswith("跟") and "一样" in after) or re.match(r"(.)\1(.)\2", after):
        return "de"
    # After a longer verb it says how, too (复习得怎么样), unless something to be done follows: 上班得坐地铁.
    if after.startswith(LEADS) or AMOUNT.match(after) or (following and _plain_verb(following[0])):
        return "děi"
    # 好好准备, 早点儿起床: an adverb or an adjective directly before a verb.
    if following and _has_pos(following[0], "副", "形"):
        rest = [word for word in following[1:] if word not in A_LITTLE]
        if rest and _plain_verb(rest[0]):
            return "děi"
    return "de"


def _by_place(word: str, before: str, earlier: str, after: str, head: str, following: list[str]) -> str | None:
    """The reading of a character that has two, by what stands around it. `head` is the run before it."""
    match word:
        case "得":
            # "Get": 得第一, 得病, 得奖, and 了 with what was got.
            if after.startswith(("第", "病", "奖")) or re.match("了(感冒|病|第|奖|很多|一|个|什么)", after):
                return "dé"
            return _must(before, earlier, after, following)
        case "哇":
            # Alone it is the cry "wow"; after a word it is the light particle, as in 好哇.
            return None if head or after else "wā"
        case "地":
            return "dì" if not head or before[-1:] in ("扫", "拖", "在", "块") else "de"
        case "长":
            # 长得很 alone is "very long".
            grows = after[:1] in ("大", "得", "高") and before not in ("很", "太", "不", "最") and after != "得很"
            return "zhǎng" if grows else "cháng"
        case "只":
            return "zhī" if before[-1:] in COUNTERS else "zhǐ"
        case "种":
            return "zhǒng" if before[-1:] in COUNTERS else "zhòng"
        case "干":
            # 很干, 还没干. 没干什么 is "did nothing".
            dry = before[-1:] in ("很", "太", "又", "真", "最") or before == "有点儿"
            return "gān" if dry or (before.endswith("没") and after in ("", "呢", "吧")) else "gàn"
        case "还":
            if before.endswith("没"):
                return "huán"
            # 还给 gives back after 把 or 请, or with only the receiver behind it. 还给我们讲故事 is "also".
            receiver = re.fullmatch("给(.*?)[吧了吗呢啊的]*", after)
            gives_back = (
                after.startswith(("钱", "书", "你钱", "我钱", "他钱", "她钱"))
                or re.fullmatch("[我你他她]|了[吗吧么]?", after)
                or (after.startswith(("给", "了")) and ("把" in head or "请" in head))
                or (
                    receiver
                    and (receiver[1] in ("", "我们", "你们", "他们", "她们") or _has_pos(receiver[1], "代", "名"))
                )
                or (before in ("想", "要") and after.startswith(("这", "那")))
            )
            return "huán" if gives_back else "hái"
        case "假":
            # 请个假, 放两天假.
            return "jià" if before in ("个", "天") and ("请" in head or "放" in head) else None
        case _:
            return None


def _in_phrases(run: str, cut: list[str]) -> dict[int, str]:
    """The reading of each place that is part of a longer word pypinyin knows. Not of one that begins or ends inside
    a word of the lists: 和面 does not decide in 和面包."""
    inside: set[int] = set()
    at = 0
    for word in cut:
        inside.update(range(at + 1, at + len(word)))
        at += len(word)
    found: dict[int, str] = {}
    at = 0
    for phrase in seg.cut(run):
        end = at + len(phrase)
        said = lazy_pinyin(phrase, style=Style.TONE) if len(phrase) > 1 else []
        if len(said) == len(phrase) and not inside & {at, end}:
            found.update(enumerate(said, at))
        at = end
    return found


def _words(run: str) -> list[tuple[str, str]]:
    """The words of a run, each with its pinyin."""
    cut = _cut(run)
    phrases = _in_phrases(run, cut)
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

    at = 0
    for index, word in enumerate(cut):
        before = cut[index - 1] if index else ""
        earlier = cut[index - 2] if index > 1 else ""
        head, after = run[:at], run[at + len(word) :]
        at += len(word)
        if word == "儿" and index:
            # Erhua: one syllable with the word before it.
            read_unlisted()
            chars, said = words.pop()
            words.append((chars + word, said + "r"))
            continue
        phrase = phrases.get(len(head)) if len(word) == 1 and word not in BY_GRAMMAR | ALONE.keys() else None
        if word in SURNAMES and after.startswith(TITLES):
            said_as: str | None = SURNAMES[word]
        elif phrase:
            said_as = phrase
        else:
            said_as = _by_place(word, before, earlier, after, head, cut[index + 1 :]) or _known(word)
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
    if (before and before[-1] in NUMERALS + "第唯") or after.startswith("年级"):
        return True
    if before.endswith(("星期", "礼拜", "周")) and after[0] not in "次个天":
        return True
    # A clock time, and not 一点 "a little".
    clock = before.endswith(("上午", "下午", "中午", "晚上", "早上", "凌晨")) and after.startswith("点")
    # 晚上一点也不冷 is "not at all".
    return (clock or after.startswith(("点半", "点钟"))) and not after.startswith(("点儿", "点也", "点都", "点东西"))


def _tone_rules(run: str, at: int, syllable: str, word: str, before: str, following_word: str) -> str:
    """The syllable of the character at this place of the run, with the tone it has there. `following_word` is the
    one after its word."""
    char, previous, following = run[at], run[at - 1 : at] if at else "", run[at + 1 : at + 2]
    doubled_verb = char in DOUBLED and (previous == char or (run[at - 2 : at - 1] == char and previous == "一"))
    # What the lists write lightly stays so.
    if _light(syllable) == syllable:
        return syllable
    if doubled_verb:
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
    # The content writes 这个 lightly, as the lists do, and 三个 in full. 每个 is in no list.
    if word == "个" and previous == "每":
        return "ge"
    # 桌子上 and 书上, but not 三点上飞机. 马路上车很多 is about the road.
    after = run[at + 1 :]
    goes_up = following_word in GONE_UP_TO and not after[len(following_word) :].startswith(("很", "太", "都", "多"))
    # 上个月 and 上次 are "last", whatever is before them.
    if word == "上" and _has_pos(before, "名") and following not in ("个", "次") and not goes_up:
        return _light(syllable)
    if word == "过" and _has_pos(before, "动") and before not in TAKES_A_VERB and not after.startswith(SPENT):
        return "guo"
    return syllable


def _run(run: str) -> list[str]:
    said: list[str] = []
    at = 0
    before = ""
    words = _words(run)
    for place, (word, pinyin) in enumerate(words):
        following_word = words[place + 1][0] if place + 1 < len(words) else ""
        spans = [found.span() for found in ONE.finditer(pinyin)]
        # A syllable for each character; where 儿 adds only "r" the spans still match them.
        if len(spans) == len(word):
            for index in range(len(word) - 1, -1, -1):
                start, end = spans[index]
                syllable = _tone_rules(run, at + index, pinyin[start:end], word, before, following_word)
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

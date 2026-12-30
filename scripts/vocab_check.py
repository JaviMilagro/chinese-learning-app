"""Validate generated Vocabulary word cards (data/vocab_gen/out/*.json) before they enter the app.

usage: python3 scripts/vocab_check.py data/vocab_gen/out/L1_1.json [...]   (exit 1 on any error)

Each card is checked against data/hsk/2025/:
- shape: every field present, the example sentence contains the word exactly where
  exBefore/exAfter put it, the topic is one of the level's topics, parts follow the word character
  by character with the word's own syllables;
- level: the sentence, segmented by longest match over the HSK word lists, uses only words at or
  below the card's level (names in NAMES and the card's own word are allowed; a word listed in the
  card's `accept` is reported as a warning so a reviewer can confirm it);
- pinyin: exPinyin has one syllable per hanzi (儿 may be an -r), and each syllable matches the
  dictionary reading of the word it belongs to (or, for a lone character, one of its readings),
  with 一 and 不 tone changes checked exactly. A neutral tone is allowed only where the dictionary
  entry (or the lone character's readings) has it, on one of the SUFFIXES when it is not the first
  syllable of its word, or on a reduplicated character (看看 kànkan); see neutral_ok() for the
  narrow extensions real cards need;
- uniqueness: no sentence is used twice across all files given.

From another script: check_files(paths) -> (cards, errors) runs the same checks without printing.
"""

import json
import os
import re
import sys
import unicodedata
from collections.abc import Callable, Sequence
from typing import Any

from console import utf8_output

# a generated word card, a list entry or a character record, as read from JSON
Card = dict[str, Any]

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
D = os.path.join(ROOT, "data", "hsk", "2025")
TOPICS = {
    1: ["Basic Info", "Daily Life", "Education", "Workplace", "Culture & Traditions"],
    2: ["Basic Info", "Daily Life", "Education", "Workplace", "Culture & Traditions"],
    3: [
        "Daily Life",
        "Education",
        "Workplace",
        "Nature & Environment",
        "Contemporary Society",
        "Culture & Traditions",
    ],
}
NAMES = {
    "小明",
    "小红",
    "小王",
    "小李",
    "小张",
    "王老师",
    "李老师",
    "张老师",
    "王先生",
    "李先生",
    "张先生",
    "王小姐",
    "李小姐",
    "大卫",
    "玛丽",
    "安娜",
    "上海",
}  # 上海 (Shànghǎi): the one place name outside the lists, used by three HSK 3 sentences
CARD_POS = {
    "noun",
    "verb",
    "adjective",
    "adverb",
    "pronoun",
    "measure word",
    "numeral",
    "preposition",
    "conjunction",
    "particle",
    "interjection",
    "prefix",
    "suffix",
    "phrase",
    "numeral + measure word",
    "time word",
    "verb / noun",
    "noun / measure word",
    "noun / verb",
    "adjective / adverb",
    "verb / adjective",
    "adverb / conjunction",
    "preposition / verb",
}
HAN = re.compile(r"[㐀-鿿]")  # the range build_hsk.py uses (docs/code-standards.md §1)
TONES = {
    "ā": ("a", 1),
    "á": ("a", 2),
    "ǎ": ("a", 3),
    "à": ("a", 4),
    "ē": ("e", 1),
    "é": ("e", 2),
    "ě": ("e", 3),
    "è": ("e", 4),
    "ī": ("i", 1),
    "í": ("i", 2),
    "ǐ": ("i", 3),
    "ì": ("i", 4),
    "ō": ("o", 1),
    "ó": ("o", 2),
    "ǒ": ("o", 3),
    "ò": ("o", 4),
    "ū": ("u", 1),
    "ú": ("u", 2),
    "ǔ": ("u", 3),
    "ù": ("u", 4),
    "ǖ": ("v", 1),
    "ǘ": ("v", 2),
    "ǚ": ("v", 3),
    "ǜ": ("v", 4),
    "ü": ("v", 0),
    # syllabic nasals (嗯 ǹg, 呣 ḿ) and ê; ê̄ ê̌ (ê + combining macron/caron) have no precomposed
    # letter, so syl() reads their combining mark through COMBINING below
    "ń": ("n", 2),
    "ň": ("n", 3),
    "ǹ": ("n", 4),
    "ḿ": ("m", 2),
    "ế": ("e", 2),
    "ề": ("e", 4),
    "ê": ("e", 0),
}
COMBINING = {
    "\u0304": 1,
    "\u0301": 2,
    "\u030c": 3,
    "\u0300": 4,
}  # tone marks left over after NFC (ê̄ ê̌, m̄ m̀…)


def load(name: str) -> list[Card]:
    with open(os.path.join(D, name), encoding="utf-8") as fh:
        d = json.load(fh)
    return d if isinstance(d, list) else d.get("words", d)


WORDS: dict[str, list[tuple[int, str]]] = {}  # word -> list of (level, pinyin)
LISTS: dict[int, list[Card]] = {}  # level -> its list, as in the file
POS: dict[
    str, set[str]
] = {}  # word -> set of the list's part-of-speech tags (名 noun, 动 verb, 代 pronoun…)
for lv, f in (
    (1, "hsk1.json"),
    (2, "hsk2.json"),
    (3, "hsk3.json"),
    (4, "hsk4.json"),
    (5, "hsk5.json"),
    (6, "hsk6.json"),
    (7, "hsk7-9.json"),
):
    LISTS[lv] = load(f)
    for w in LISTS[lv]:
        WORDS.setdefault(w["word"], []).append((lv, w["pinyin"]))
        POS.setdefault(w["word"], set()).update(t.strip() for t in w.get("pos") or [])
# A character's standard reading where the word lists and characters.json lack it. Reviewed by
# hand: a new entry needs a source, here the listed word that reads it so.
CITATION_READINGS = {
    "子": "zǐ",  # the lists carry only the neutral suffix
    "处": "chù",  # 到处 dàochù
    "假": "jià",  # 假期 jiàqī
    "应": "yīng",  # 应该 yīnggāi
    "了": "liǎo",  # 了解 liǎojiě; 忘不了, 走不了
}
for char, reading in CITATION_READINGS.items():
    level = min((level for level, _ in WORDS.get(char, [])), default=9)  # 9: not in the lists
    WORDS.setdefault(char, []).append((level, reading))
CHARS: dict[str, tuple[int | None, set[str]]] = {}  # char -> (level, set of toned readings)
CHARACTERS = load("characters.json")
for ch in CHARACTERS:
    CHARS[ch["char"]] = (ch.get("level", 9), {r["pinyin"].lower() for r in ch.get("readings", [])})
MAXLEN = max(len(w) for w in WORDS)


def _fill_char_readings() -> None:
    """Characters whose entry in characters.json has no readings (没, 机, 杯…) take the syllables
    they carry in the HSK words that contain them."""
    for w, entries in WORDS.items():
        for _, p in entries:
            try:
                toks = tokenize(p)
            except ValueError:
                continue
            if len(toks) != len(w):
                continue
            for ch, s in zip(w, toks, strict=True):
                if syl(s)[1] and not _has_reading(ch):
                    EXTRA.setdefault(ch, set()).add(s.lower())


EXTRA: dict[str, set[str]] = {}


def _has_reading(ch: str) -> bool:
    return bool(CHARS.get(ch, (0, set()))[1])


def syl(s: str) -> tuple[str, int]:
    """Toneless syllable and tone (0 = neutral) of one toned syllable."""
    base, tone = "", 0
    for c in unicodedata.normalize("NFC", s.lower()):
        if c in TONES:
            b, t = TONES[c]
            base += b
            tone = t or tone
        elif c in COMBINING:
            tone = COMBINING[c]
        else:
            base += c
    return base, tone


SYLLABLES = set(
    """a ai an ang ao ba bai ban bang bao bei ben beng bi bian biao bie bin bing bo bu ca cai can cang cao ce cen ceng
cha chai chan chang chao che chen cheng chi chong chou chu chua chuai chuan chuang chui chun chuo ci cong cou cu cuan cui
cun cuo da dai dan dang dao de dei den deng di dia dian diao die ding diu dong dou du duan dui dun duo e ei en eng er fa
fan fang fei fen feng fo fou fu ga gai gan gang gao ge gei gen geng gong gou gu gua guai guan guang gui gun guo ha hai
han hang hao he hei hen heng hong hou hu hua huai huan huang hui hun huo ji jia jian jiang jiao jie jin jing jiong jiu ju
juan jue jun ka kai kan kang kao ke kei ken keng kong kou ku kua kuai kuan kuang kui kun kuo la lai lan lang lao le lei
leng li lia lian liang liao lie lin ling liu lo long lou lu luan lun luo lv lve ma mai man mang mao me mei men meng mi
mian miao mie min ming miu mo mou mu na nai nan nang nao ne nei nen neng ni nian niang niao nie nin ning niu nong nou nu
nuan nuo nv nve o ou pa pai pan pang pao pei pen peng pi pian piao pie pin ping po pou pu qi qia qian qiang qiao qie qin
qing qiong qiu qu quan que qun ran rang rao re ren reng ri rong rou ru rua ruan rui run ruo sa sai san sang sao se sen
seng sha shai shan shang shao she shei shen sheng shi shou shu shua shuai shuan shuang shui shun shuo si song sou su suan
sui sun suo ta tai tan tang tao te teng ti tian tiao tie ting tong tou tu tuan tui tun tuo wa wai wan wang wei wen weng
wo wu xi xia xian xiang xiao xie xin xing xiong xiu xu xuan xue xun ya yan yang yao ye yi yin ying yo yong you yu yuan
yue yun za zai zan zang zao ze zei zen zeng zha zhai zhan zhang zhao zhe zhei zhen zheng zhi zhong zhou zhu zhua zhuai
zhuan zhuang zhui zhun zhuo zi zong zou zu zuan zui zun zuo m n ng hm""".split()  # noqa: E501, SIM905 - the table reads best as one text
)


def marked_right(syllable: str) -> bool:
    """One tone mark at most, on the vowel pinyin puts it: a or e, else the o of ou, else the
    last vowel; on n or m in a syllable without one."""
    letters: list[str] = []
    marks: list[int] = []
    for c in unicodedata.normalize("NFD", syllable.lower()):
        if c in COMBINING:
            marks.append(len(letters) - 1)
        elif not unicodedata.combining(c):
            letters.append(c)
    if len(marks) != 1:
        return not marks
    base = "".join(letters)
    vowels = [i for i, c in enumerate(base) if c in "aeiouv"]
    if not vowels:
        return base[marks[0]] in "nm"
    for first in ("a", "e", "ou"):
        if first in base:
            return marks[0] == base.index(first)
    return marks[0] == vowels[-1]


def tokenize(py: str) -> list[str]:
    """Split a pinyin string into toned syllables. Inside a written word, a syllable after another
    never starts with a vowel (standard pinyin writes an apostrophe there), which settles splits
    like dàngāo = dàn + gāo; an erhua -r is its own token."""
    out: list[str] = []
    py = unicodedata.normalize("NFC", py)
    marks = "".join(TONES) + "".join(COMBINING)
    for chunk in re.split(r"[\s'’\-]+", re.sub(r"[^\w\s\'’\-" + marks + "]", " ", py)):
        if not chunk:
            continue
        parts = _parse(chunk, 0)
        if parts is None:
            raise ValueError(f"cannot read pinyin {chunk!r} in {py!r}")
        for part in parts:
            if not marked_right(part):
                raise ValueError(f"tone mark out of place in {part!r} of {py!r}")
        out += parts
    return out


def _parse(chunk: str, i: int) -> list[str] | None:
    if i == len(chunk):
        return []
    if i > 0 and syl(chunk[i])[0] in "aoeiuv":
        return None
    for j in range(min(len(chunk), i + 6), i, -1):
        piece = chunk[i:j]
        base = syl(piece)[0]
        if base in SYLLABLES or (base == "r" and i > 0):
            rest = _parse(chunk, j)
            if rest is not None:
                return [piece] + rest
    return None


_fill_char_readings()
for _ch, _rs in EXTRA.items():
    CHARS[_ch] = (CHARS.get(_ch, (9, set()))[0], _rs)


def changed_tone(nt: int | None) -> int:
    """The tone 一 and 不 take before a syllable of tone nt (不 is fourth tone anyway)."""
    return 2 if nt == 4 else 4


def segment(text: str) -> list[str]:
    """Longest-match segmentation of the hanzi in text over the HSK words and NAMES."""
    hz = "".join(HAN.findall(text))
    out: list[str] = []
    i = 0
    while i < len(hz):
        for j in range(min(len(hz), i + MAXLEN), i, -1):
            if hz[i:j] in WORDS or hz[i:j] in NAMES:
                out.append(hz[i:j])
                i = j
                break
        else:
            out.append(hz[i])
            i += 1
    return out


def segment_card(before: str, w: str, after: str) -> list[str]:
    """The sentence exBefore + w + exAfter segmented with the card's word kept as one token, so its
    pinyin is checked against its own reading (longest match alone can glue it to a neighbour:
    把手|机关|机 for 关机)."""
    return segment(before) + list(HAN.findall(w) and [w]) + segment(after)


def word_level(w: str) -> int:
    if w in NAMES:
        return 0
    if w in WORDS:
        return min(lv for lv, _ in WORDS[w])
    if len(w) == 1 and w in CHARS:
        return CHARS[w][0] or 9
    return 9


def readings_for(w: str, errors: list[str] | None = None) -> list[list[str]] | None:
    """Allowed toned syllable lists for a segmented word (None if it is not an HSK word). A
    dictionary reading this script cannot parse is skipped and, when `errors` is given, reported
    there instead of aborting the run."""
    if w not in WORDS:
        return None
    opts: list[list[str]] = []
    for _, p in WORDS[w]:
        try:
            toks = [s.lower() for s in tokenize(p)]
        except ValueError as e:
            if errors is not None:
                errors.append(f"dictionary reading of {w}: {e}")
            continue
        # some entries list alternative readings of one word in one string ("shéi/shuí")
        opts += (
            [toks[i : i + len(w)] for i in range(0, len(toks), len(w))]
            if len(toks) % len(w) == 0 and len(toks) > len(w)
            else [toks]
        )
    if w in NEUTRAL_VARIANTS:
        opts.append(tokenize(NEUTRAL_VARIANTS[w]))
    return opts


# Words the HSK list writes with full tones but that are standardly read with a neutral last
# syllable, as the cards do (the Xiandai Hanyu Cidian marks these xué·sheng, cōng·ming, xià·mian).
# Add a word here only for such a reading.
NEUTRAL_VARIANTS = {"学生": "xuésheng", "聪明": "cōngming", "下面": "xiàmian"}


def check_pinyin(card: dict[str, str], errors: list[str], warns: list[str]) -> None:
    sent = card["exBefore"] + card["word"] + card["exAfter"]
    hz = HAN.findall(sent)
    try:
        toks = [t.lower() for t in tokenize(card["exPinyin"])]
    except ValueError as e:
        errors.append(str(e))
        return
    # an erhua -r is its own token, so it lines up with its 儿
    if len(toks) != len(hz):
        errors.append(f"exPinyin has {len(toks)} syllables for {len(hz)} hanzi: {card['exPinyin']}")
        return
    words = segment_card(card["exBefore"], card["word"], card["exAfter"])
    read_words(words, hz, toks, errors, warns)


def read_words(
    words: Sequence[str],
    hz: Sequence[str],
    toks: list[str],
    errors: list[str],
    warns: list[str],
    only: int | None = None,
    split: bool = False,
) -> None:
    """The pinyin rule over one run of words: hz are its hanzi, toks one syllable for each. The
    dictionary is asked about each word; its neighbours in the run settle only the tone change of
    一 and 不 and the neutral tones. `only`: report on the word that holds this hanzi alone.
    `split`: the words are an item writer's, who may cut a dictionary word in two (学 生), so a
    neutral syllable may come from the word around it."""
    pos, last = 0, ""
    for w in words:
        n = len(w)
        got = toks[pos : pos + n]
        pos += n
        prev_seg, last = last, w
        if w in NAMES or (only is not None and not pos - n <= only < pos):
            continue
        options = readings_for(w, errors)
        if not options:
            options = [[r] for r in CHARS.get(w, (0, set()))[1]] if n == 1 else None
        if not options:
            warns.append(f"no reading data for {w}")
            continue
        if w in ("一", "不"):
            g = got[0]
            gb, gt = syl(g)
            nxt = toks[pos] if pos < len(toks) else None
            nt = syl(nxt)[1] if nxt else None
            if nt == 0 and pos < len(hz):
                tones = {syl(r)[1] for r in CHARS.get(hz[pos], (0, set()))[1]} - {0}
                if len(tones) == 1:
                    nt = tones.pop()  # 一个 yí ge: the tone change follows 个's own 4th tone
            before = hz[pos - 2] if pos >= 2 else ""
            where = "at the end of a clause" if nt is None else f"before tone {nt}"
            if w == "不":
                if gb != "bu" or gt not in (0, changed_tone(nt)):
                    errors.append(f"不 {where} must be {'bú' if nt == 4 else 'bù'}, not {g}")
            elif gt == 0 and gb == "yi" and pos < len(hz) and _doubled(hz, pos - 1):
                pass  # 看一看 kàn yi kàn: neutral inside a doubled verb
            elif gb != "yi" or (gt != 1 and gt != changed_tone(nt)):
                want = "yí" if nt == 4 else "yì"
                errors.append(f"一 {where} must be {want} (or yī as a number), not {g}")
            elif (
                gt == 1
                and nt not in (None, 0)
                and before not in "十第星期"
                and hz[pos : pos + 1] not in (["月"], ["号"], ["日"], ["点"])
            ):
                warns.append(
                    f"一 read yī before {nxt}: check it is a number, "
                    'not "one + measure word" (yí/yì)'
                )
            continue
        if split:
            start = pos - n
            options += [
                [g if syl(g)[1] == 0 and _beside(hz, start + k, g) else e
                 for k, (g, e) in enumerate(zip(got, opt, strict=True))]
                for opt in options
                if len(opt) == n
            ]  # fmt: skip
        if not any(match(got, opt, w, toks, pos - n, hz, prev_seg) for opt in options):
            known = " / ".join(" ".join(o) for o in options)
            errors.append(f"pinyin {' '.join(got)} for {w}; dictionary: {known}")


def _beside(hz: Sequence[str], i: int, neutral: str) -> bool:
    """Whether a dictionary word of the run that holds hanzi i reads it `neutral`."""
    run = "".join(hz)
    for a in range(max(0, i - MAXLEN + 1), i + 1):
        for b in range(max(i + 1, a + 2), min(len(run), a + MAXLEN) + 1):
            options = readings_for(run[a:b]) or []
            if any(len(o) == b - a and o[i - a] == neutral for o in options):
                return True
    return False


# Characters read neutral as a suffix, particle, measure word or directional/locative complement.
# Inside a word they may be neutral when they are not its first syllable (起来 qǐlai, 过去 guòqu);
# 上课 shangkè or a lone 去 qu is an error.
SUFFIXES = set("子么们的了着过吗呢吧啊个头上下里来去")
NUMS = set(
    "一二三四五六七八九十百千万两几半每这那哪某整上下"
)  # what a measure word 个 follows: 三个, 每个, 下个月


def _doubled(hz: Sequence[str], i: int) -> bool:
    """Whether hanzi i is the 一 of a doubled verb (看一看), not one of 一个一个."""
    if not 0 < i < len(hz) - 1 or hz[i] != "一" or hz[i - 1] != hz[i + 1]:
        return False
    return i < 2 or hz[i - 2] != "一"


def neutral_ok(w: str, k: int, hz: Sequence[str], i: int, prev: str) -> bool:
    """Whether character k of segment w (hanzi index i of the sentence hz; prev is the segment
    before w) may be read neutral although the dictionary entry gives it a tone."""
    ch = w[k]
    if k > 0 and ch in SUFFIXES:
        return True  # 起来 qǐlai, 过去 guòqu
    if (i > 0 and hz[i - 1] == ch) or (i > 1 and hz[i - 2] == ch and _doubled(hz, i - 1)):
        return True  # reduplication: 看看 kànkan, 试试 shìshi, 看一看 kàn yi kan
    # Longest-match segmentation leaves these three enclitics as one-character words, so "not the
    # first syllable of the word" means here: attached to the word before, in the one grammatical
    # role where it is standardly neutral.
    if len(w) == 1 and prev:
        if ch == "个" and prev[-1] in NUMS:
            return True  # measure word: 一个 yí ge, 三个 sān ge, 下个星期 xià ge
        if ch in "上里" and "名" in POS.get(prev, ()):
            return True  # locative after a noun: 桌子上 zhuōzi shang, 家里 jiā li
        if ch == "过" and "动" in POS.get(prev, ()):
            return True  # aspect particle after a verb: 去过 qù guo
    return False


def match(
    got: list[str],
    want: list[str],
    w: str,
    all_toks: list[str],
    start: int,
    hz: Sequence[str],
    prev: str = "",
) -> bool:
    """Whether the syllables got (from exPinyin) read the segment w, whose dictionary syllables
    are want; start is the index of w's first hanzi in the sentence hz (and of its first syllable
    in all_toks), prev the segment before."""
    if len(got) != len(want):
        return False
    for k, (g, e) in enumerate(zip(got, want, strict=True)):
        if g == "r" and w[k] == "儿":
            continue
        gb, gt = syl(g)
        eb, et = syl(e)
        if gb != eb:
            return False
        if gt == et:
            continue
        ch = w[k]
        i = start + k
        if gt == 1 and i > 0 and hz[i - 1] == ch and list(hz[i + 1 : i + 2]) == ["儿"]:
            continue  # 好好儿 hǎohāor: the second syllable of a doubled word before 儿
        nxt = all_toks[start + k + 1] if start + k + 1 < len(all_toks) else None
        nt = syl(nxt)[1] if nxt else None
        if ch == "一" and eb == "yi":
            want_t = 1 if nt in (None, 0) else changed_tone(nt)
            if gt != want_t and not (gt == 1 and (k > 0 or nt is None)):
                return False
            continue
        if ch == "不" and eb == "bu":
            if gt not in (0, changed_tone(nt)):
                return False
            continue
        if gt == 0 and neutral_ok(w, k, hz, start + k, prev):
            continue
        if et == 0 and gt != 0 and any(gt == syl(r)[1] for r in CHARS.get(ch, (0, set()))[1]):
            continue  # a toned reading of a character the dictionary writes neutral
        return False
    return True


def _part_ok(part: str, word_syl: str) -> bool:
    pb, pt = syl(part)
    wb, wt = syl(word_syl)
    return marked_right(part) and pb == wb and (pt == wt or wt == 0)


def parts_ok(parts: list[str], syllables: list[str]) -> bool:
    """One part per syllable of the word, with its citation tone allowed where the word's is
    neutral."""
    return len(parts) == len(syllables) and all(
        _part_ok(p, s) for p, s in zip(parts, syllables, strict=True)
    )


def decomposable(w: str, lv: int) -> bool:
    """Whether w splits into words at or below lv (longest match can glue 就 + 是 into the HSK 4
    word 就是)."""
    ok = [True] + [False] * len(w)
    for i in range(len(w)):
        if ok[i]:
            for j in range(i + 1, len(w) + 1):
                if word_level(w[i:j]) <= lv:
                    ok[j] = True
    return ok[len(w)]


def check_card(card: Card, seen: dict[str, str]) -> tuple[list[str], list[str]]:
    """Errors and warnings for one card; seen maps each sentence already checked to its word (and
    gets this one)."""
    errors: list[str] = []
    warns: list[str] = []
    for k in (
        "word",
        "level",
        "pinyin",
        "meanings",
        "pos",
        "measureWords",
        "topic",
        "parts",
        "exBefore",
        "exAfter",
        "exPinyin",
        "exEnglish",
    ):
        if k not in card:
            errors.append("missing " + k)
    if errors:
        return errors, warns
    w, lv = card["word"], card["level"]
    if lv not in TOPICS:
        return [f"level {lv!r} is not 1, 2 or 3"], warns
    if not (
        isinstance(card["meanings"], list)
        and 1 <= len(card["meanings"]) <= 3
        and all(card["meanings"])
    ):
        errors.append("meanings must be 1–3 short English glosses")
    if card["pos"] not in CARD_POS:
        errors.append(f"pos {card['pos']!r} not one of {sorted(CARD_POS)}")
    if card["topic"] not in TOPICS[lv]:
        errors.append(f"topic {card['topic']!r} not in {TOPICS[lv]}")
    if w not in WORDS or not any(listed == lv for listed, _ in WORDS[w]):
        errors.append(f"{w} is not an HSK {lv} word")
    sent = card["exBefore"] + w + card["exAfter"]
    if not re.search(r"[。？！]$", sent):
        errors.append("sentence must end with 。？ or ！")
    if (card["exBefore"] + card["exAfter"]).count(w):
        warns.append("word appears more than once in the sentence")
    n = len(HAN.findall(sent))
    if not (4 <= n <= (14 if lv == 1 else 18 if lv == 2 else 22)):
        errors.append(f"sentence length {n} hanzi out of range")
    if sent in seen:
        errors.append(f"sentence already used by {seen[sent]}")
    seen[sent] = w
    parts = card["parts"]
    try:
        wsyl = tokenize(card["pinyin"])
    except ValueError as e:
        wsyl = []
        errors.append(str(e))
    if [p.get("c") for p in parts] != list(w):
        errors.append(f"parts must list the characters of {w} in order")
    elif len(wsyl) == len(w) and not parts_ok([p.get("p") or "" for p in parts], wsyl):
        errors.append(
            f"parts pinyin {[p.get('p') for p in parts]} must be the word syllables {wsyl} "
            "(citation tone allowed for a neutral one)"
        )
    if any(not p.get("g") or len(p["g"]) > 30 for p in parts):
        errors.append("each part needs a short gloss (≤30 chars)")
    accept = set(card.get("accept", []))
    for seg in segment_card(card["exBefore"], w, card["exAfter"]):
        if seg == w or seg in NAMES:
            continue
        if seg not in WORDS and seg not in accept:
            warns.append(
                f"{seg} is not a word of the lists (a bound character or an unlisted name?): "
                "check it"
            )
        sl = word_level(seg)
        shown = sl if sl < 9 else "?"
        if sl > lv and len(seg) > 1 and decomposable(seg, lv):
            warns.append(
                f"{seg} (HSK {shown}) read as smaller HSK ≤ {lv} words; "
                f"confirm the sentence does not mean {seg}"
            )
        elif sl > lv:
            (warns if seg in accept else errors).append(f"{seg} is HSK {shown}, above HSK {lv}")
    if len(w) == 1 and len(CHARS.get(w, (0, set()))[1]) > 1 and not card.get("wordSay"):
        errors.append(
            "polyphonic single character: add wordSay (the text to record for the word card)"
        )
    if card.get("wordSay") and w not in card["wordSay"]:
        errors.append("wordSay must contain the word")
    errors += say_errors(card.get("wordSay") or "", w, lv)
    check_pinyin(card, errors, warns)
    return errors, warns


def say_errors(say: str, w: str, lv: int) -> list[str]:
    """Level errors for a word card's recorded text (wordSay, or the build's particle phrase):
    every other word in it must be at or below the card's level."""
    i = say.find(w)
    if not say or i < 0:
        return []
    return [
        f"say text {say}: {seg} is HSK {word_level(seg) if word_level(seg) < 9 else '?'}, "
        f"above HSK {lv}"
        for seg in segment_card(say[:i], w, say[i + len(w) :])
        if seg != w and word_level(seg) > lv
    ]


def _label(card: Card) -> str:
    lv = card.get("level")
    return f"{card.get('word')} (HSK {lv})" if lv is not None else str(card.get("word"))


def check_files(
    paths: list[str], out: Callable[[str], object] | None = None
) -> tuple[list[Card], list[str]]:
    """Check every card in the given JSON files (sentences must be unique across all of them).
    Returns (cards, errors): every card loaded, in file order, and one message per card with
    errors. Nothing is printed unless out (e.g. print) is given; warnings only go to out."""
    seen: dict[str, str] = {}
    cards: list[Card] = []
    errors: list[str] = []
    for p in paths:
        with open(p, encoding="utf-8") as fh:
            batch = json.load(fh)
        cards += batch
        for card in batch:
            errs, warns = check_card(card, seen)
            if errs:
                errors.append(f"✗ {_label(card)}: {'; '.join(errs)}")
                if out:
                    out(errors[-1])
            if out:
                for x in warns:
                    out(f"  ! {card.get('word')}: {x}")
    return cards, errors


def main(paths: list[str]) -> None:
    cards, errors = check_files(paths, out=print)
    print(f"{len(cards)} cards, {len(errors)} with errors")
    sys.exit(1 if errors else 0)


if __name__ == "__main__":
    utf8_output()
    main(sys.argv[1:])

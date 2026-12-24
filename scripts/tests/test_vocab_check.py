"""Tests for scripts/vocab_check.py (the word-card validator).

usage: python3 scripts/tests/test_vocab_check.py   (exit 1 on any failure)

The cards here are written for the tests; only the HSK lists in data/hsk/2025/ are read.
"""

import json
import os
import sys
import tempfile
import unicodedata
from typing import Any

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import vocab_check as V  # noqa: E402

sys.stdout.reconfigure(encoding="utf-8")  # type: ignore[union-attr]
FAILS: list[str] = []


def expect(name: str, cond: object, detail: str = "") -> None:
    if not cond:
        FAILS.append(f"{name} {detail}")
    print(f"{'ok  ' if cond else 'FAIL'} {name}")


def pinyin_errors(before: str, word: str, after: str, py: str) -> tuple[list[str], list[str]]:
    """Errors and warnings of the pinyin check alone for the sentence before + word + after read as
    py."""
    errors: list[str] = []
    warns: list[str] = []
    V.check_pinyin(
        {"word": word, "exBefore": before, "exAfter": after, "exPinyin": py}, errors, warns
    )
    return errors, warns


def accepts(name: str, before: str, word: str, after: str, py: str) -> None:
    errors, _ = pinyin_errors(before, word, after, py)
    expect(name, not errors, repr(errors))


def rejects(name: str, before: str, word: str, after: str, py: str, needle: str = "") -> None:
    errors, _ = pinyin_errors(before, word, after, py)
    expect(name, any(needle in e for e in errors), repr(errors))


def card(**kw: Any) -> dict[str, Any]:
    """A valid HSK 1 card for 喝; keyword arguments replace fields."""
    c = {
        "word": "喝",
        "level": 1,
        "pinyin": "hē",
        "meanings": ["to drink"],
        "pos": "verb",
        "measureWords": [],
        "topic": "Daily Life",
        "parts": [{"c": "喝", "p": "hē", "g": "drink"}],
        "exBefore": "我想",
        "exAfter": "茶。",
        "exPinyin": "Wǒ xiǎng hē chá.",
        "exEnglish": "I want to drink tea.",
    }
    c.update(kw)
    return c


# the baseline card is valid, so each test below fails for its own reason only
errors, _ = V.check_card(card(), {})
expect("baseline card passes", not errors, repr(errors))

# wrong tone
rejects("wrong tone on a word (hè for 喝)", "我想", "喝", "茶。", "Wǒ xiǎng hè chá.", "喝")
rejects("wrong tone in a two-syllable word (Hànyù)", "我学", "汉语", "。", "Wǒ xué Hànyù.", "汉语")

# 一 and 不 tone changes
accepts("一个 yí ge (个 is 4th tone, read neutral)", "我有", "一", "个哥哥。", "Wǒ yǒu yí ge gēge.")
rejects("一个 yì ge rejected", "我有", "一", "个哥哥。", "Wǒ yǒu yì ge gēge.", "一")
accepts("一天 yì tiān", "我", "一", "天没喝水。", "Wǒ yì tiān méi hē shuǐ.")
rejects("一天 yí tiān rejected", "我", "一", "天没喝水。", "Wǒ yí tiān méi hē shuǐ.", "一")
accepts("不是 bú shì", "我", "不", "是老师。", "Wǒ bú shì lǎoshī.")
rejects("不是 bù shì rejected", "我", "不", "是老师。", "Wǒ bù shì lǎoshī.", "不")
accepts("不好 bù hǎo", "这个", "不", "好。", "Zhège bù hǎo.")
rejects("不好 bú hǎo rejected", "这个", "不", "好。", "Zhège bú hǎo.", "不")

# a word above the card's level
assert V.word_level("锻炼") > 1
errors, _ = V.check_card(
    card(exBefore="我", exAfter="茶，也锻炼。", exPinyin="Wǒ hē chá, yě duànliàn."), {}
)
expect(
    "word above the level (锻炼 in an HSK 1 card)",
    any("锻炼 is HSK 3" in e for e in errors),
    repr(errors),
)
errors, warns = V.check_card(
    card(
        exBefore="我", exAfter="茶，也锻炼。", exPinyin="Wǒ hē chá, yě duànliàn.", accept=["锻炼"]
    ),
    {},
)
expect(
    "a word in accept is a warning, not an error",
    not errors and any("锻炼" in x for x in warns),
    repr(errors),
)

# syllable count
rejects("one syllable missing", "我想", "喝", "茶。", "Wǒ hē chá.", "syllables")
rejects("one syllable too many", "我想", "喝", "茶。", "Wǒ xiǎng hē chá le.", "syllables")

# neutral tones
rejects("Zhōngguo rejected (中国 is Zhōngguó)", "我去", "中国", "。", "Wǒ qù Zhōngguo.", "中国")
rejects(
    "shangkè rejected (neutral first syllable)", "我们", "上课", "吧。", "Wǒmen shangkè ba.", "上课"
)
rejects("a lone 去 read qu rejected", "我", "去", "学校。", "Wǒ qu xuéxiào.", "去")
accepts("kànkan accepted (reduplication)", "我", "看", "看。", "Wǒ kànkan.")
accepts("dictionary neutral (东西 dōngxi)", "我买", "东西", "。", "Wǒ mǎi dōngxi.")
accepts("directional complement 起来 qǐlai", "请大家站", "起来", "。", "Qǐng dàjiā zhàn qǐlai.")
accepts("locative 上 after a noun", "书在桌子", "上", "。", "Shū zài zhuōzi shang.")
accepts("measure word 个 after a numeral", "我有三", "个", "哥哥。", "Wǒ yǒu sān ge gēge.")
accepts("aspect 过 after a verb", "我去", "过", "中国。", "Wǒ qù guo Zhōngguó.")
accepts("学生 xuésheng (standard neutral variant)", "他是", "学生", "。", "Tā shì xuésheng.")
rejects("个 read ge after a non-numeral rejected", "", "个", "人很好。", "Ge rén hěn hǎo.", "个")

# 嗯 (ǹg) does not crash, and an unreadable dictionary reading is reported, not raised
try:
    errors, _ = pinyin_errors("", "嗯", "，好的。", "Ǹg, hǎo de.")
    expect("嗯 ǹg read and accepted", not errors, repr(errors))
except Exception as e:  # noqa: BLE001
    expect("嗯 ǹg does not crash", False, repr(e))
saved = V.WORDS.get("嗯")
V.WORDS["嗯"] = [(4, "q!x")]
try:
    errs: list[str] = []
    opts = V.readings_for("嗯", errs)
    expect("unreadable dictionary reading is reported", opts == [] and errs, repr((opts, errs)))
except Exception as e:  # noqa: BLE001
    expect("unreadable dictionary reading does not crash", False, repr(e))
finally:
    assert saved is not None
    V.WORDS["嗯"] = saved
for t, py in (("ń", "ńg"), ("ň", "ňg"), ("ǹ", "ǹg"), ("ḿ", "ḿ")):
    expect(f"tone letter {t} read", V.syl(py)[1] in (2, 3, 4), repr(V.syl(py)))

# 谁 has two readings in one dictionary entry
accepts("谁 shéi", "你是", "谁", "？", "Nǐ shì shéi?")
accepts("谁 shuí", "你是", "谁", "？", "Nǐ shì shuí?")
rejects("谁 shèi rejected", "你是", "谁", "？", "Nǐ shì shèi?", "谁")

# erhua
accepts("一点儿 yìdiǎnr", "我会说", "一点儿", "汉语。", "Wǒ huì shuō yìdiǎnr Hànyǔ.")
rejects(
    "一点儿 yídiǎnr rejected", "我会说", "一点儿", "汉语。", "Wǒ huì shuō yídiǎnr Hànyǔ.", "一点儿"
)

# input in decomposed form (a + combining grave) reads like the composed letter
accepts("NFD input normalised", "我", "看", "看。", unicodedata.normalize("NFD", "Wǒ kànkan."))

# the card's word is one segment (longest match alone reads 把手|机关|机 for 关机)
expect(
    "segment_card keeps the word",
    V.segment_card("请把手机", "关机", "。") == ["请", "把手", "机", "关机"],
    repr(V.segment_card("请把手机", "关机", "。")),
)

# say texts: every other word must be at or below the card's level (走 is HSK 2)
expect(
    "say 好吧 at HSK 1", V.say_errors("好吧", "吧", 1) == [], repr(V.say_errors("好吧", "吧", 1))
)
expect(
    "say 走吧 above HSK 1",
    len(V.say_errors("走吧", "吧", 1)) == 1,
    repr(V.say_errors("走吧", "吧", 1)),
)

# check_files: returns (cards, errors), checks uniqueness across files, prints nothing by default
with tempfile.TemporaryDirectory() as d:
    a, b = os.path.join(d, "a.json"), os.path.join(d, "b.json")
    bad = card(exPinyin="Wǒ xiǎng hè chá.", exAfter="茶吗？")
    for path, batch in ((a, [card()]), (b, [card(), bad])):
        with open(path, "w", encoding="utf-8") as fh:
            json.dump(batch, fh, ensure_ascii=False)
    cards, errors = V.check_files([a])
    expect("check_files: one valid file", len(cards) == 1 and errors == [], repr(errors))
    cards, errors = V.check_files([a, b])
    expect(
        "check_files: three cards, two with errors",
        len(cards) == 3 and len(errors) == 2,
        repr(errors),
    )
    expect(
        "check_files: repeated sentence across files",
        any("already used" in e for e in errors),
        repr(errors),
    )

print(f"{len(FAILS)} failed" if FAILS else "all passed")
sys.exit(1 if FAILS else 0)

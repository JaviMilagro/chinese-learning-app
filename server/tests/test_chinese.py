"""app/services/chinese.py: the checks of docs/contracts/api.md, rule 7."""

import pytest

from app.services.chinese import (
    has_hanzi,
    has_id,
    in_chinese,
    listed,
    numbered_pinyin,
    paired,
    round_brackets,
    toned,
    toned_brackets,
    without_ids,
)


@pytest.mark.parametrize(
    ("pinyin", "ok"),
    [
        # A tone mark anywhere is enough.
        ("bǐsài", True),
        ("bǐ sai", True),
        ("kànkan", True),  # 看看
        ("kàn le kan", True),  # 看了看
        ("ǹg", True),
        # Only the letters are judged.
        ("-le", True),
        ("-guo", True),
        ("-r", True),
        ("…de", True),
        ("de.", True),
        ("ma?", True),
        ('"le"', True),
        ("le!", True),
        ("LE", True),
        # Several light syllables, written apart or together.
        ("qilai", True),
        ("guo le", True),
        ("le ma", True),
        ("der", True),
        # No mark, and not all light.
        ("bisai", False),
        ("bi sai", False),
        ("hao", False),
        ("shi", False),
        ("shu", False),
        ("mao", False),
        ("fan", False),
        ("meng", False),  # one syllable, not "me" and "ng"
        ("le hao", False),
        ("lex", False),
        # Tone numbers, or nothing.
        ("bǐ sai4", False),
        ("hǎo3", False),
        ("hǎ3", False),  # the number right behind the marked vowel
        ("de5", False),
        ("", False),
        ("…", False),
    ],
)
def test_pinyin_has_a_tone_mark_or_only_light_syllables(pinyin: str, ok: bool) -> None:
    assert toned(pinyin) is ok


@pytest.mark.parametrize(
    "syllable",
    [
        *("de", "le", "zhe", "guo", "ma", "ne", "ba", "bei", "a", "o", "ya", "wa", "yo", "la", "lou", "en", "ng"),
        *("men", "me", "ge", "zi", "tou", "r", "er", "lai", "qu", "qi", "shang", "xia", "li"),
    ],
)
def test_each_light_syllable_stands_without_a_mark(syllable: str) -> None:
    assert toned(syllable)


@pytest.mark.parametrize(
    ("text", "ok"),
    [
        ("No Chinese at all (really).", True),
        ("Use 坚持 (jiānchí) and 提高得很快（tígāo de hěn kuài）.", True),
        ('Write "坚持" (jiānchí) here.', True),
        ("Add 得 (de) after the verb.", True),
        ("The pattern 既……又…… (jì…yòu…) fits.", True),
        ("Use 坚持 here.", False),
        ("Use 坚持 (persist) here.", False),
        ("Use 坚持 (jiānchí) before 提高.", False),
    ],
)
def test_every_piece_of_chinese_has_its_pinyin(text: str, ok: bool) -> None:
    assert paired(text) is ok


@pytest.mark.parametrize(
    ("text", "ok"),
    [
        ("You said 很好 nicely.", True),
        ("The pattern 很 (hěn) fits.", True),
        ("The pattern 很 (hen) fits.", False),
        ("Say 很好 (hen3 hao3) again.", False),
        ("Use 很（hěn） and then 好 (hao).", False),
    ],
)
def test_pinyin_given_in_brackets_is_checked(text: str, ok: bool) -> None:
    assert toned_brackets(text) is ok


def test_chinese_is_told_from_the_rest() -> None:
    assert has_hanzi("say 好") and not has_hanzi("say hǎo, please。")


def test_a_measure_word_is_explained() -> None:
    assert paired("Add the measure word 个 (ge).")


@pytest.mark.parametrize(
    ("text", "left"),
    [
        ("Use 把 (bǎ) here (G3-067).", "Use 把 (bǎ) here."),
        ("Use 把 (bǎ) (G3-067, G3-068).", "Use 把 (bǎ)."),
        ("Fits the rule（G3-029 and G3-030）.", "Fits the rule."),
    ],
)
def test_a_bracket_of_grammar_ids_is_taken_out(text: str, left: str) -> None:
    assert without_ids(text) == left
    assert not has_id(left)


@pytest.mark.parametrize(
    "text",
    ["The verb goes first (see G3-067).", "Use 把 (bǎ, G3-067).", "See grammar point G3-029 for this."],
)
def test_an_id_among_other_words_is_not_cut_out_of_them(text: str) -> None:
    assert without_ids(text) == text
    assert has_id(text)


def test_a_word_comes_from_the_syllabus_with_the_reading_given() -> None:
    long, grow = listed("长", "cháng"), listed("长", "zhǎng")
    assert long and grow and long["pinyin"] != grow["pinyin"]
    assert listed("踢足球赛", "tī") is None


@pytest.mark.parametrize(
    "sentence, numbered",
    [
        ("Say ni3 again.", True),
        ("Nihao3", True),
        ("hǎo3", True),
        ("lv4", True),
        ("nü3", True),
        ("我3点起床", False),
        ("Good HSK3 words", False),
        ("A 2 and room 12", False),
    ],
)
def test_a_tone_number_is_one_after_pinyin(sentence: str, numbered: bool) -> None:
    assert numbered_pinyin(sentence) is numbered


@pytest.mark.parametrize(
    "text",
    [
        # As DeepSeek wrote: whole explanations with no pinyin.
        "你用了很多好词，回答得很清楚。",
        "这里要用“没”，不用“不”。",
        "量词用错了，“书”的量词是“本”。",
        "NameA，你说得很好！",
        "你唱 KTV 唱得很好。",
        "过去的事情用 le 表示。",
        # Chinese throughout is no explanation with pinyin either.
        "你今天聊得很好 (nǐ jīntiān liáo de hěn hǎo)。",
        # One English word in a long sentence of Chinese.
        "你这次说得很清楚也很自然，量词和语序都用对了，继续加油 OK。",
    ],
)
def test_a_sentence_in_chinese_is_told_apart(text: str) -> None:
    assert in_chinese(text)


@pytest.mark.parametrize(
    "text",
    [
        "",
        "Nice chat.",
        "Used smoothly: 我们先看菜单，然后点了饺子 (wǒmen xiān kàn càidān, ránhòu diǎn le jiǎozi).",
        "Say 两碗米饭 (liǎng wǎn mǐfàn).",
        "Use 没 (méi), not 不 (bù).",
        "No 很 (hěn) here.",
        "“是” isn't used before 高.",
        "You said 我们昨天见面了。",
        "Great: 我们先看菜单，然后点了饺子。",
        "NameA said 我叫NameA (wǒ jiào NameA) well.",
        "先……再…… (xiān…, zài…) links two actions.",
        # Formulas an English reader can use.
        "很 (hěn) ≠ 是 (shì).",
        "把 (bǎ) + O + V.",
        "A 比 (bǐ) B 高 (gāo).",
        "SVO: 我爱你 (wǒ ài nǐ).",
        "e.g. 一本书 (yì běn shū).",
        "Great: 我们先看菜单然后点了很多好吃的饺子和面条 [wǒmen xiān kàn càidān ránhòu diǎn le hěn duō jiǎozi].",
        "“我昨天和朋友们一起看了《流浪地球》这个电影”, nice.",
    ],
)
def test_an_english_sentence_may_be_mostly_quoted_chinese(text: str) -> None:
    assert not in_chinese(text)


@pytest.mark.parametrize(
    "text, made",
    [
        ("One book is 一本 [běn].", "One book is 一本 (běn)."),
        ("Say “没有”［méiyǒu］.", "Say “没有”(méiyǒu)."),
        ("Use 书【shū】 here.", "Use 书(shū) here."),
        ("Ask with 你好吗？[nǐ hǎo ma?]", "Ask with 你好吗？(nǐ hǎo ma?)"),
        ("Say 饿 [è] here.", "Say 饿 (è) here."),
        # A lone letter stands for a word.
        ("Use 越 [A] 越 [B] here.", "Use 越 [A] 越 [B] here."),
        # Not pinyin after Chinese: left as it is.
        ("书 [a book]", "书 [a book]"),
        ("A list [see below]", "A list [see below]"),
    ],
)
def test_pinyin_in_square_brackets_gets_round_ones(text: str, made: str) -> None:
    assert round_brackets(text) == made


# Pinyin without its tones cannot be told from an English word: rule 7 says so.
def test_pinyin_without_tones_counts_as_a_word() -> None:
    assert not in_chinese("这里应该用 shi 字句。")

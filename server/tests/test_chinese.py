"""app/services/chinese.py: the checks of docs/contracts/api.md, rule 7."""

import pytest

from app.services.chinese import has_hanzi, has_id, listed, numbered_pinyin, paired, toned, toned_brackets, without_ids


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

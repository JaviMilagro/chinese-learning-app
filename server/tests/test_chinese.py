"""app/services/chinese.py: the checks of docs/contracts/api.md, rule 7."""

import pytest

from app.services.chinese import has_id, listed, paired, toned, without_ids


@pytest.mark.parametrize(
    ("pinyin", "ok"),
    [
        ("bǐsài", True),
        ("kànkan", True),  # 看看
        ("xiǎngxiang", True),  # 想想
        ("kàn yi kàn", True),  # 看一看
        ("kàn le kan", True),  # 看了看
        ("ge", True),  # 个
        ("de", True),
        ("bei", True),  # 呗
        ("wa", True),  # 哇
        ("o", True),  # 哦
        ("ǹg", True),  # 嗯
        ("bisai", False),
        ("bi sai", False),
        ("bǐ sai4", False),
        ("", False),
    ],
)
def test_pinyin_has_a_tone_mark_or_is_one_toneless_syllable(pinyin: str, ok: bool) -> None:
    assert toned(pinyin) is ok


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

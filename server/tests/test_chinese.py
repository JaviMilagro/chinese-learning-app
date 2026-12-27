"""app/services/chinese.py: the checks of docs/contracts/api.md, rule 7."""

import pytest

from app.services.chinese import listed, paired, toned, without_ids


@pytest.mark.parametrize(
    ("chinese", "pinyin", "ok"),
    [
        ("比赛", "bǐsài", True),
        ("的", "de", True),
        ("比赛", "bisai", False),
        ("比赛", "bǐ sai4", False),
        ("足球", "", False),
    ],
)
def test_pinyin_has_tone_marks(chinese: str, pinyin: str, ok: bool) -> None:
    assert toned(chinese, pinyin) is ok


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


def test_grammar_ids_are_taken_out() -> None:
    assert without_ids("Use 把 (bǎ) here (G3-067).") == "Use 把 (bǎ) here."


def test_a_word_comes_from_the_syllabus_with_the_reading_given() -> None:
    long, grow = listed("长", "cháng"), listed("长", "zhǎng")
    assert long and grow and long["pinyin"] != grow["pinyin"]
    assert listed("踢足球赛", "tī") is None

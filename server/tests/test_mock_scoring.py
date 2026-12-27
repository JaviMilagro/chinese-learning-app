"""docs/test-me.md §7, on small test papers."""

from typing import Any

import pytest

from app.errors import ApiError, Code
from app.services.mock_scoring import round_half_up, score, section_scores
from tests.papers import hsk3, paper, whole

PAPER = hsk3("hsk3-full-1")


def ids(*short: str) -> list[str]:
    return [f"hsk3-full-1/{one}" for one in short]


def answers(*given: str | None) -> dict[str, str | None]:
    return dict(zip(ids("L2/1", "L2/2", "R2/1", "R2/2", "W1/1", "W1/2", "W2/1", "W2/2"), given, strict=False))


def test_each_objective_item_is_right_or_missed_with_what_was_answered() -> None:
    scored = score(PAPER, answers("A", "C", None, "D", "重", ""))
    assert (scored.total_items, scored.correct_items) == (8, 3)
    assert scored.missed == [
        {"itemId": "hsk3-full-1/L2/2", "answer": "C"},
        {"itemId": "hsk3-full-1/R2/1", "answer": None},
        {"itemId": "hsk3-full-1/W1/2", "answer": ""},
    ]
    assert scored.parts == [
        {"id": "L2", "correct": 1, "items": 2},
        {"id": "R2", "correct": 1, "items": 2},
        {"id": "W1", "correct": 1, "items": 2},
    ]


def test_a_blank_paper_scores_nothing_and_has_nothing_to_mark() -> None:
    scored = score(PAPER, {})
    assert (scored.correct_items, len(scored.missed), scored.sentences) == (0, 6, {})
    assert section_scores(scored, {}) == [{"id": "L", "score": 0}, {"id": "R", "score": 0}, {"id": "W", "score": 0}]


def test_a_section_is_the_share_right_and_half_up() -> None:
    eighths = paper("hsk1-mini-1", {"L1": [("listen_pic_choice", "A", None)] * 8})
    for right, expected in [(1, 13), (3, 38), (5, 63), (8, 100)]:
        given: dict[str, str | None] = {f"hsk1-mini-1/L1/{n}": "A" for n in range(1, right + 1)}
        assert section_scores(score(eighths, given), {}) == [{"id": "L", "score": expected}]
    assert [round_half_up(one) for one in (0, 1, 2)] == [0, 1, 2]  # type: ignore[arg-type]


def test_writing_waits_for_its_marks_and_is_half_characters_half_sentences() -> None:
    scored = score(PAPER, answers("A", "B", "C", "D", "重", "清", "我很高兴。", "  "))
    assert scored.sentences == {"hsk3-full-1/W2/1": "我很高兴。"}
    assert [one["id"] for one in section_scores(scored, {})] == ["L", "R"]
    # Half of the characters' 50 and half of the mean of 75 and the blank one's 0, rounded up from 43.75.
    assert section_scores(scored, {ids("W2/1")[0]: 75})[2] == {"id": "W", "score": 44}


def test_blank_sentences_need_no_marking() -> None:
    scored = score(PAPER, answers("A", "B", "C", "D", "重", "净"))
    assert section_scores(scored, {})[2] == {"id": "W", "score": 50}


@pytest.mark.parametrize(
    "given",
    [{"hsk3-full-1/L2/9": "A"}, {"hsk3-full-1/L2/1": "ABCDE"}, {"hsk3-full-1/W2/1": "字" * 501}],
)
def test_an_answer_that_cannot_be_one_of_the_paper_is_refused(given: dict[str, Any]) -> None:
    with pytest.raises(ApiError) as error:
        score(PAPER, given)
    assert error.value.code == Code.INVALID


def right_answer(item: dict[str, Any]) -> str:
    if item["type"] == "write_photo_sentence":
        return "我很高兴。"
    key = item["answer"]["targetChar" if item["type"] == "write_char_pinyin" else "correctKey"]
    return str(key)


@pytest.mark.parametrize("length", ["full", "mini"])
@pytest.mark.parametrize("level", [1, 2, 3])
def test_a_whole_paper_of_each_level_answered_right_is_all_right(level: int, length: str) -> None:
    one = whole(level, length)
    scored = score(one, {item["itemId"]: right_answer(item) for item in one["items"]})
    assert scored.missed == []
    assert scored.correct_items == len(one["items"]) - len(scored.sentences)
    marks = dict.fromkeys(scored.sentences, 100)
    assert [section["score"] for section in section_scores(scored, marks)] == [100] * (2 if level == 1 else 3)


@pytest.mark.parametrize("kind", ["write_composition", "order_words"])
def test_a_type_the_scorer_does_not_know_is_refused_not_scored(kind: str) -> None:
    with pytest.raises(ApiError) as error:
        score(paper("hsk3-mini-1", {"W1": [(kind, None, None)]}), {})
    assert error.value.code == Code.INVALID

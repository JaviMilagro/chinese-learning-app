"""docs/listening.md §4.2: clips not yet recorded, in data/drafts/listening/."""

import copy
import json
import shutil
from pathlib import Path
from typing import Any

import pytest
from test_content_check import GOOD, LISTS, build

import content_check as C
import paper_check as P

L = "listening/clips.json"


def unrecorded() -> Any:
    """The fixture's clip as a draft, under its own ids and title."""
    clip = copy.deepcopy(GOOD[L][0])
    del clip["audio"]
    for field in ("startSec", "endSec", "bars"):
        del clip["lines"][0][field]
    del clip["questions"][0]["spoken"]
    clip |= {"id": "hsk1-draft", "titleZh": "喝水", "titlePinyin": "hē shuǐ"}
    clip["questions"][0] |= {
        "id": "hsk1-draft/q1",
        "promptZh": "问：喝茶",
        "promptPinyin": "Wèn: hē chá",
    }
    return clip


def errors_of(tmp_path: Path, clip: dict[str, Any]) -> list[str]:
    content = build(tmp_path, GOOD)
    path = tmp_path / "drafts" / L
    path.parent.mkdir(parents=True)
    path.write_text(json.dumps([clip], ensure_ascii=False), encoding="utf-8")
    expected = {n: C.size(d) for n, d in GOOD.items()}
    return C.check(content, tmp_path / "assets", expected, LISTS, tmp_path / "drafts").errors


def test_a_draft_clip_needs_no_recording(tmp_path: Path) -> None:
    assert errors_of(tmp_path, unrecorded()) == []


@pytest.mark.parametrize(
    ("field", "value", "message"),
    [
        ("audio", {"full": "w.mp4", "lines": {}}, "'audio' was unexpected"),
        ("id", "hsk1-tea", "duplicate clip id"),
        ("titleZh", "喝茶", "duplicate clip title"),
        ("topics", ["Education"], "no topic of HSK 1"),
    ],
)
def test_a_draft_clip_is_checked(tmp_path: Path, field: str, value: Any, message: str) -> None:
    errors = errors_of(tmp_path, unrecorded() | {field: value})
    assert any(message in e for e in errors), errors


def test_a_draft_clip_uses_no_word_above_the_level(tmp_path: Path) -> None:
    """Also one that another split of its run would let through."""
    clip = unrecorded()
    clip["lines"][0] |= {"zh": "不同学。", "pinyin": "Bù tóngxué."}
    assert any("above HSK 1" in e and "TRUE_SPLITS" in e for e in errors_of(tmp_path, clip))


def test_a_clip_has_a_length_cap(tmp_path: Path) -> None:
    clip = unrecorded()
    clip["lines"][0] |= {"zh": "喝" * 80 + "茶。", "pinyin": "Hē " + "hē " * 79 + "chá."}
    assert "drafts/listening/clips.json: hsk1-draft: 81 characters, over 80" in errors_of(
        tmp_path, clip
    )


def test_a_draft_clip_says_nothing_said_already(tmp_path: Path) -> None:
    """A sentence of six characters or more; a shorter one may come back."""
    for root, name, zh in (
        ("content", "old", "我想喝一杯茶。好的。"),
        ("drafts", "new", "好的。我想喝一杯茶！"),
    ):
        path = tmp_path / root / L
        path.parent.mkdir(parents=True)
        clip = {"id": f"hsk1-{name}", "lines": [{"zh": zh}]}
        path.write_text(json.dumps([clip], ensure_ascii=False), encoding="utf-8")

    def shaped(_: Any) -> bool:
        return True

    found = P.clip_repeats(tmp_path / "content", tmp_path / "drafts", shaped, shaped)
    assert found == ["drafts/hsk1-new: 我想喝一杯茶 is in hsk1-old already"]


def test_a_spoken_question_begins_with_wen(tmp_path: Path) -> None:
    clip = unrecorded()
    question = clip["questions"][0]
    question["promptZh"] = question["promptZh"].removeprefix("问：")
    assert any("begins with 问：" in e for e in errors_of(tmp_path, clip))


@pytest.mark.parametrize(
    ("record", "field", "value"),
    [
        ("lines", "startSec", 0),
        ("lines", "endSec", 2),
        ("lines", "bars", [1]),
        ("questions", "spoken", {"src": "w.mp4", "sec": 2}),
    ],
)
def test_a_draft_refuses_what_only_a_recording_gives(
    tmp_path: Path, record: str, field: str, value: Any
) -> None:
    clip = unrecorded()
    clip[record][0][field] = value
    errors = errors_of(tmp_path, clip)
    assert any(f"'{field}' was unexpected" in e for e in errors), errors


def test_every_rule_holds_across_the_draft_files(tmp_path: Path) -> None:
    content = build(tmp_path, GOOD)
    folder = tmp_path / "drafts" / "listening"
    folder.mkdir(parents=True)
    for name in ("one.json", "two.json"):
        (folder / name).write_text(json.dumps([unrecorded()], ensure_ascii=False), "utf-8")
    expected = {n: C.size(d) for n, d in GOOD.items()}
    errors = C.check(content, tmp_path / "assets", expected, LISTS, tmp_path / "drafts").errors
    for message in ("duplicate clip id", "duplicate clip title", "duplicate clip question"):
        assert any(e.startswith("drafts/listening/two.json") and message in e for e in errors)


def clips_at(root: Path, name: str, *lines: str) -> None:
    """A file that holds one clip of these lines, for the repeat rule alone."""
    path = root / "listening" / f"{name}.json"
    path.parent.mkdir(parents=True, exist_ok=True)
    clip = {"id": f"hsk1-{name}", "lines": [{"zh": zh} for zh in lines]}
    path.write_text(json.dumps([clip], ensure_ascii=False), encoding="utf-8")


def repeated(tmp_path: Path) -> list[str]:
    return P.clip_repeats(tmp_path / "content", tmp_path / "drafts", bool, bool)


def test_a_clip_says_no_sentence_twice(tmp_path: Path) -> None:
    clips_at(tmp_path / "drafts", "new", "我想喝一杯茶。", "我想喝一杯茶！")
    assert repeated(tmp_path) == ["drafts/hsk1-new: 我想喝一杯茶 comes twice in this clip"]


def test_two_draft_files_repeat_no_sentence(tmp_path: Path) -> None:
    for name in ("one", "two"):
        clips_at(tmp_path / "drafts", name, "我想喝一杯茶。")
    assert repeated(tmp_path) == ["drafts/hsk1-two: 我想喝一杯茶 is in hsk1-one already"]


def test_a_later_paper_or_quiz_repeats_no_released_clip(tmp_path: Path) -> None:
    clips_at(tmp_path / "content", "old", "我想喝一杯茶。")
    passage = {
        "stimulusId": "s",
        "audio": None,
        "bank": None,
        "passage": {"hanzi": "我想喝一杯茶。"},
    }
    quiz = tmp_path / "content" / "quiz" / "hsk1.json"
    quiz.parent.mkdir()
    quiz.write_text(json.dumps({"stimuli": [passage], "items": []}), encoding="utf-8")
    assert repeated(tmp_path) == ["listening/hsk1-old: 我想喝一杯茶 is in quiz/hsk1.json already"]


def test_the_run_fails_on_a_draft_that_repeats_a_quiz(
    tmp_path: Path, capsys: pytest.CaptureFixture[str]
) -> None:
    """Through main(), over a copy of the real content."""
    shutil.copytree(C.ROOT / "data" / "content", tmp_path / "content")
    clip = unrecorded() | {"topics": ["Daily Life: Dining"]}
    path = tmp_path / "drafts" / L
    path.parent.mkdir(parents=True)

    def run() -> tuple[int, str]:
        path.write_text(json.dumps([clip], ensure_ascii=False), encoding="utf-8")
        code = C.main([str(tmp_path / "content")])
        return code, capsys.readouterr().out

    code, out = run()
    assert code == 0, out
    said = {"id": 2, "speaker": "A", "english": "David lives outside the school."}
    clip["lines"].append(
        said | {"zh": "大卫住在学校外边。", "pinyin": "Dàwèi zhù zài xuéxiào wàibian."}
    )
    code, out = run()
    assert code == 1
    assert "drafts/hsk1-draft: 大卫住在学校外边 is in quiz/hsk1.json already" in out

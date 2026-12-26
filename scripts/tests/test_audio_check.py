"""The record of the recordings (scripts/audio_check.py): the committed one, and its rules. No model
runs here."""

from pathlib import Path

import pytest

import audio_check as A


def test_every_recording_is_checked_as_it_is_now() -> None:
    assert A.problems(A.AUDIO, A.load_record()) == []
    assert A.RECORD.read_bytes() == A.render(A.load_record()).encode("utf-8")


def folder_with_a_clip(tmp_path: Path) -> tuple[Path, dict[str, A.Entry]]:
    (tmp_path / "r11").mkdir()
    (tmp_path / "r11" / "vw_1.mp4").write_bytes(b"sound")
    (tmp_path / "r11" / "manifest.json").write_text('{"vw_1": "好"}', encoding="utf-8")
    sha, texts = A.clips(tmp_path)["r11/vw_1.mp4"]
    return tmp_path, {"r11/vw_1.mp4": {"sha256": sha, "texts": texts, "ok": True}}


@pytest.mark.parametrize(
    ("name", "content", "wanted"),
    [
        ("r11/vw_1.mp4", b"other sound", "vw_1.mp4: new or changed"),
        ("r11/manifest.json", '{"vw_1": "号"}'.encode(), "vw_1.mp4: new or changed"),
        ("r11/vw_2.mp4", b"sound", "vw_2.mp4: new or changed"),
    ],
)
def test_a_changed_clip_or_text_has_to_be_heard_again(
    name: str, content: bytes, wanted: str, tmp_path: Path
) -> None:
    folder, record = folder_with_a_clip(tmp_path)
    assert A.problems(folder, record) == []
    (folder / name).write_bytes(content)
    [error] = A.problems(folder, record)
    assert wanted in error


def test_a_clip_that_is_gone_leaves_the_record(tmp_path: Path) -> None:
    folder, record = folder_with_a_clip(tmp_path)
    record["r11/vw_9.mp4"] = record["r11/vw_1.mp4"]
    [error] = A.problems(folder, record)
    assert "vw_9.mp4: in the record" in error


def test_what_the_models_did_not_hear_needs_a_note(tmp_path: Path) -> None:
    folder, record = folder_with_a_clip(tmp_path)
    record["r11/vw_1.mp4"]["ok"] = False
    [error] = A.problems(folder, record)
    assert "write a note" in error
    record["r11/vw_1.mp4"]["note"] = "heard by a third way"
    assert A.problems(folder, record) == []


# A stand-in for the pinyin library: each character is its own syllable.
def reading(text: str) -> list[str]:
    return ["er2" if c == "儿" else c for c in text if not c.isascii()]


@pytest.mark.parametrize(
    ("text", "heard", "tone", "ok"),
    [
        ("好", ["好", "号"], None, True),
        ("好", ["号", "号"], None, False),
        ("好", ["好", "好"], "hao4", False),
        ("哪儿", ["哪", "那"], None, True),
        ("哪", ["哪儿", "哪儿"], None, False),
        ("一二三四五", ["一二三四五", "一二三四五"], None, True),
        ("一二三四五", ["一二三四五", "一二三四五六"], None, False),
        ("the lines of a clip", ["好", "好"], None, False),
    ],
)
def test_ok(text: str, heard: list[str], tone: str | None, ok: bool) -> None:
    assert A.is_ok([text], heard, tone, reading) is ok

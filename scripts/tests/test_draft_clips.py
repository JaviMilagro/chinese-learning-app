"""docs/listening.md §4.2: clips not yet recorded, in data/drafts/listening/."""

import copy
import json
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
    clip["questions"][0]["id"] = "hsk1-draft/q1"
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

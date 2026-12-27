"""Tests for how scripts/vocab_build.py stops and writes. docs/code-standards.md §4 rule 6."""

import builtins
import re
from pathlib import Path
from typing import Any

import pytest

import vocab_build as B
import vocab_check as V
import words_export as W


def test_cards_with_errors_stop_the_build(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(V, "check_files", lambda paths: ([], ["one", "two"]))
    with pytest.raises(SystemExit, match="2 cards with errors"):
        B.validate()


def test_the_unit_file_is_written_with_lf(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    """.gitattributes: `eol=lf`. The stand-in writes as Windows does, unless told a line ending."""

    def windows_open(file: str, mode: str = "r", **options: Any) -> Any:
        if "w" in mode:
            options.setdefault("newline", "\r\n")
        return builtins.open(file, mode, **options)

    unit = tmp_path / "vocabulary.js"
    unit.write_bytes(b"var A = 1;\n")
    monkeypatch.setattr(B, "UNIT", str(unit))
    monkeypatch.setattr(B, "validate", lambda: None)
    monkeypatch.setattr(B, "build", lambda text: ({1: [], 2: [], 3: []}, {}))
    monkeypatch.setattr(B, "apply", lambda text, catalog, refs: (text, []))
    monkeypatch.setattr(B, "open", windows_open, raising=False)
    B.main([])
    assert unit.read_bytes() == b"var A = 1;\n"


@pytest.mark.parametrize(
    ("missing", "passes"),
    [
        (["甲", "乙"], True),
        (["甲", "乙", "好"], False),
        (["乙"], False),
    ],
)
def test_exactly_the_named_words_lack_a_recording(
    missing: list[str], passes: bool, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setattr(B, "NOT_RECORDED", frozenset({"甲", "乙"}))
    monkeypatch.setattr(B, "validate", lambda: None)
    monkeypatch.setattr(B, "build", lambda text: ({1: [], 2: [], 3: []}, {}))
    monkeypatch.setattr(B, "apply", lambda text, catalog, refs: (text, missing))
    if passes:
        B.main(["--check"])
    else:
        with pytest.raises(SystemExit):
            B.main(["--check"])


def test_the_clip_of_every_hand_entry_says_its_text() -> None:
    """The entries of VOCAB_AUDIO_SRC above the marker, against the manifests."""
    unit = Path(B.UNIT).read_text(encoding="utf-8")
    above = unit.split("// @unit VOCAB_AUDIO_SRC")[1].split("// ---- ")[0]
    hand = re.findall(r"^  '((?:[^'\\]|\\.)*)': '(/_blob/[0-9a-f]{32})'", above, re.M)
    audio = W.ROOT / "assets" / "audio"
    readme = (audio / "README.md").read_text(encoding="utf-8")
    rows = re.findall(r"^\| `([\w/-]+\.mp4)` \|.*`(/_blob/[0-9a-f]{32})`", readme, re.M)
    clips = {blob: path for path, blob in rows}
    for clip, blob in B.read_json(str(audio / "r11" / "blobmap.json")).items():
        clips[blob] = f"r11/{clip}.mp4"
    said = W.recordings(audio)
    assert hand
    for text, blob in hand:
        assert text in said.get(clips.get(blob, ""), set()), text

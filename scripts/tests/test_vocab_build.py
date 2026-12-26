"""Tests for how scripts/vocab_build.py stops and writes. docs/code-standards.md §4 rule 6."""

import builtins
from pathlib import Path
from typing import Any

import pytest

import vocab_build as B
import vocab_check as V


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


@pytest.mark.parametrize(("missing", "passes"), [(["做", "中"], True), (["做", "好"], False)])
def test_only_the_named_words_may_lack_a_recording(
    missing: list[str], passes: bool, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setattr(B, "validate", lambda: None)
    monkeypatch.setattr(B, "build", lambda text: ({1: [], 2: [], 3: []}, {}))
    monkeypatch.setattr(B, "apply", lambda text, catalog, refs: (text, missing))
    if passes:
        B.main(["--check"])
    else:
        with pytest.raises(SystemExit):
            B.main(["--check"])

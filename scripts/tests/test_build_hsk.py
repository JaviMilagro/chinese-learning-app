"""The counts in data/hsk/2025/levels.json, which the app reads instead of the large files."""

import json
from pathlib import Path

BUILT = Path(__file__).resolve().parents[2] / "data" / "hsk" / "2025"


def test_each_level_counts_its_handwritten_characters() -> None:
    """docs/code-standards.md §1, `levels`: HSK 1 and 2 share one list of characters."""
    levels = json.loads((BUILT / "levels.json").read_text(encoding="utf-8"))
    characters = json.loads((BUILT / "characters.json").read_text(encoding="utf-8"))
    counted = [
        sum(c["handwriteLevel"] == max(level["level"], 2) for c in characters) for level in levels
    ]
    assert [level["handwritingCharacters"] for level in levels] == counted
    assert counted == [100, 100, 150, 150, 150, 150, 500]

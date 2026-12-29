"""Measure the pitch of the recordings the game Tones would use, and keep it by file hash.

  python scripts/tone_check.py          measure every clip that is new or has changed
  python scripts/tone_check.py --check  only say what is unmeasured (no audio tools; CI tests it)

Then `python scripts/tones_export.py` judges the measurements and writes the game's word list.

To measure (Python 3.12, a CPU is enough), from the repository's root, in an environment of its own:

  pip install torch==2.7.1 torchaudio==2.7.1 --index-url https://download.pytorch.org/whl/cpu
  pip install -r scripts/tones/requirements.txt

The first run downloads the aligner's model (1.2 GB); no recording is sent anywhere and no audio
file is changed. The 805 clips take about four minutes.
"""

import hashlib
import json
import os
import sys
from pathlib import Path
from typing import Any

import tones_pool as P
import words_export as W
from console import utf8_output

AUDIO = W.ROOT / "assets" / "audio"
RECORD = W.ROOT / "scripts" / "tones" / "checked.json"

Entry = dict[str, Any]


def digest(path: Path) -> str:
    return hashlib.sha256(path.read_bytes()).hexdigest()


def current(word: P.Word, entry: Entry | None) -> bool:
    """Whether the kept measurement is still of this recording, read as these syllables."""
    return (
        entry is not None
        and entry["syllables"] == word.syllables
        and entry["sha256"] == digest(AUDIO / word.card["audio"]["word"])
    )


def load(path: Path = RECORD) -> dict[str, Entry]:
    found: dict[str, Entry] = W.load(path) if path.is_file() else {}
    return found


def save(record: dict[str, Entry], path: Path = RECORD) -> None:
    lines = [
        f"{json.dumps(key, ensure_ascii=False)}: {json.dumps(entry, ensure_ascii=False)}"
        for key, entry in record.items()
    ]
    text = "{\n" + ",\n".join(lines) + "\n}\n"
    path.write_text(text, encoding="utf-8", newline="\n")


def measure(words: list[P.Word], record: dict[str, Entry]) -> None:
    if sys.platform == "win32":  # where msvc-runtime puts the C++ runtime, when Windows has none
        os.add_dll_directory(sys.prefix)
    import tones_measure as M

    aligner = M.Aligner()
    for n, word in enumerate(words, 1):
        path = AUDIO / word.card["audio"]["word"]
        found = M.measure(M.decode(path), word.syllables, aligner)
        head = {"syllables": word.syllables, "sha256": digest(path)}
        record[word.card["id"]] = head | found
        if n % 100 == 0 or n == len(words):
            print(f"{n} of {len(words)} measured", flush=True)


def main(args: list[str]) -> int:
    words = P.pool(P.cards())
    record = load()
    due = [w for w in words if not current(w, record.get(w.card["id"]))]
    if "--check" in args:
        for word in due:
            print(f"{word.card['id']}: new or changed; run python scripts/tone_check.py")
        return 1 if due else 0
    if due:
        measure(due, record)
    save({w.card["id"]: record[w.card["id"]] for w in words})
    print(f"{len(words)} clips measured, {len(due)} of them now")
    return 0


if __name__ == "__main__":
    utf8_output()
    sys.exit(main(sys.argv[1:]))

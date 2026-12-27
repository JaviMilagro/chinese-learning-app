"""Every sentence of data/content that has its reviewed pinyin, and how much of it a reading agrees with."""

import json
import re
import unicodedata
from collections.abc import Iterator
from difflib import SequenceMatcher
from typing import Any

from app.services.chinese import HANZI, SYLLABLE, VOWELS
from app.services.content import DATA

LEVELS = 4
# The server's syllable, and 二 with its tone as one.
ONE = re.compile(rf"[ēéěè]r(?![{VOWELS}])|{SYLLABLE.pattern}")
# Who speaks in a script of two, which its pinyin does not always repeat.
MARKS = re.compile("[男女问][：:]|(?:Nán|Nǚ|Wèn):")


def _dicts(node: Any) -> Iterator[dict[str, Any]]:
    if isinstance(node, dict):
        yield node
        node = list(node.values())
    if isinstance(node, list):
        for child in node:
            yield from _dicts(child)


def _pairs(document: Any) -> Iterator[tuple[str, str]]:
    nodes = list(_dicts(document))
    # An item with a recording of its own says that one, and else its stimulus's.
    scripts = {
        node["stimulusId"]: node["audio"]["script"]
        for node in nodes
        if "stimulusId" in node and "itemId" not in node and node.get("audio")
    }
    for node in nodes:
        if node.get("level", 1) > LEVELS:
            continue
        for key in ("hanzi", "zh", "promptZh"):
            said = node.get("promptPinyin" if key == "promptZh" else "pinyin")
            if isinstance(node.get(key), str) and isinstance(said, str):
                yield node[key], said
        if isinstance(example := node.get("example"), dict):
            yield example["before"] + node["word"] + example["after"], example["pinyin"]
        if tokens := node.get("tokensWithPinyin"):
            yield "".join(t["hanzi"] for t in tokens), " ".join(t["pinyin"] or "" for t in tokens)
        review = node.get("review") or {}
        audio = node.get("audio")
        script = (audio.get("script") if isinstance(audio, dict) else None) or scripts.get(node.get("stimulusId", ""))
        if review.get("transcriptPinyin") and script:
            yield script, review["transcriptPinyin"]


def sentences() -> dict[str, str]:
    """Chinese and its pinyin: what has four characters or more, each once."""
    found: dict[str, str] = {}
    for path in sorted((DATA / "content").rglob("*.json")):
        for said, pinyin in _pairs(json.loads(path.read_text("utf-8"))):
            said, pinyin = MARKS.sub("", said), MARKS.sub("", pinyin)
            characters = len(re.findall(f"[{HANZI}]", said))
            # A transcript with more or fewer syllables than the script is of something else than what it says.
            # A sentence with a gap is not said by anyone.
            if characters >= 4 and characters == len(syllables(pinyin)) and "__" not in said:
                found.setdefault(said, pinyin)
    return found


def syllables(pinyin: str) -> list[str]:
    """The syllables with their tones, however they are joined or capitalised."""
    text = unicodedata.normalize("NFC", pinyin).lower()
    return [one for chunk in re.findall(r"[^\W\d_]+", text) for one in ONE.findall(chunk)]


def differences(expected: str, got: str) -> tuple[int, int, list[tuple[list[str], list[str]]]]:
    """Syllables that agree, syllables expected, and where the two differ."""
    want, have = syllables(expected), syllables(got)
    match = SequenceMatcher(a=want, b=have, autojunk=False)
    same = sum(block.size for block in match.get_matching_blocks())
    wrong = [(want[a:b], have[c:d]) for tag, a, b, c, d in match.get_opcodes() if tag != "equal"]
    return same, len(want), wrong

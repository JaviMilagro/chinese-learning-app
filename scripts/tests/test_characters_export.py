"""The character export (scripts/characters_export.py): its decisions, and the committed files."""

import re
from pathlib import Path

import pytest

import characters_export as C
import vocab_check as V
import words_export as W

BUILT = C.build()
CARDS = [card for level in C.LEVELS for card in BUILT[level]]
CONTENT = W.ROOT / "data" / "content" / "characters"


def test_the_committed_files_are_the_build() -> None:
    for level in C.LEVELS:
        committed = (CONTENT / f"hsk{level}.json").read_bytes()
        assert committed == W.render(BUILT[level]).encode("utf-8")
    assert (CONTENT / "groups.json").read_bytes() == C.render_groups(C.groups()).encode("utf-8")


def test_one_card_per_handwriting_character() -> None:
    assert [len(BUILT[level]) for level in C.LEVELS] == [100, 150]
    assert [c["char"] for c in CARDS if c["firstLevel"] == 1 and c["level"] == 2]


def test_the_sentence_shows_the_character_only_at_the_gap() -> None:
    for card in CARDS:
        shown = card["recall"]["before"] + card["recall"]["after"]
        # 爸爸, 妈妈, 哥哥, 姐姐 show the twin: no word has the character once
        doubled = card["exampleWord"]["word"] == card["char"] * 2
        assert shown.count(card["char"]) == int(doubled), card["char"]


def test_a_level_3_sentence_has_a_level_3_word() -> None:
    """docs/writing.md 6.1. Level 2 is shared with HSK 1, so it has no such rule."""
    for card in BUILT[3]:
        sentence = card["recall"]["before"] + card["char"] + card["recall"]["after"]
        words = V.segment("".join(V.HAN.findall(sentence)))
        assert any(V.word_level(word) == 3 for word in words), sentence


def test_recordings_exist_and_the_prototype_ones_are_used() -> None:
    by_char = {card["char"]: card for card in CARDS}
    for card in CARDS:
        for path in card["audio"].values():
            assert path is None or (W.ROOT / "assets" / "audio" / path).is_file()
    for char in C.prototype_cards():
        if char in by_char:
            assert all(by_char[char]["audio"].values()), char


@pytest.mark.parametrize(
    ("sentence", "pinyin", "position", "wanted"),
    [
        ("我爱你。", "Wǒ ài nǐ.", 1, ("Wǒ", "ài", "nǐ.")),
        ("汉字。", "Hànzì.", 1, ("Hàn", "zì", "")),
        ("十二个", "shí'èr gè", 1, ("shí", "èr", "gè")),
        ("好！", "Hǎo!", 0, ("", "Hǎo", "")),
    ],
)
def test_split_pinyin(sentence: str, pinyin: str, position: int, wanted: tuple[str, ...]) -> None:
    assert C.split_pinyin(sentence, pinyin, position) == wanted


@pytest.mark.parametrize(
    "line",
    [
        "爱 | ài | love | 爱好",
        "爱 | ài | love | 爱好 | 我爱你。",
        "爱 | ài | love | 爱好 | 我_爱你。 | Wǒ ài ài nǐ. | x",
        "爱 | ài | love | 爱好 | 我很_你。",
        "爱 | ǎi | love | 爱好 | 我_你。 | Wǒ ài nǐ. | x",
    ],
)
def test_a_mistake_in_a_card_line_stops_the_build(line: str) -> None:
    with pytest.raises(SystemExit):
        C.written_card(line, C.Words())


def test_an_example_word_must_read_the_character() -> None:
    words = C.Words()
    assert words.pinyin_of("行李", 3, "李", "lǐ") == "xíngli"  # neutral in the word
    for word, level, char, pinyin in (("行李", 2, "李", "lǐ"), ("银行", 3, "行", "xíng")):
        with pytest.raises(SystemExit):
            words.pinyin_of(word, level, char, pinyin)


@pytest.mark.parametrize("line", ["亻 rén person 件", "= 人 人", "亻 rén person", "= 人"])
def test_a_mistake_in_a_group_stops_the_build(
    line: str, tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    (tmp_path / "groups.txt").write_text(line + "\n", encoding="utf-8")
    monkeypatch.setattr(C, "REVIEWED", tmp_path)
    with pytest.raises(SystemExit):
        C.groups()


def test_every_group_is_drawn_from_the_cards() -> None:
    chars = {card["char"] for card in CARDS}
    found = C.groups()
    assert all(set(g["chars"]) <= chars for g in found["components"])
    assert all(set(pair) <= chars for pair in found["lookalikes"])
    assert not re.search("_", "".join(g["name"] for g in found["components"]))

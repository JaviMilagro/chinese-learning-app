"""The character export (scripts/characters_export.py): its decisions, and the committed files."""

import re
from collections.abc import Callable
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
    """content.md "Character card"."""
    assert [len(BUILT[level]) for level in C.LEVELS] == [100, 150]
    assert [c["char"] for c in CARDS if c["firstLevel"] == 1 and c["level"] == 2]


def test_the_sentence_shows_the_character_only_at_the_gap() -> None:
    """content.md "Character card"."""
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


def test_recordings_exist_and_the_traced_ones_are_used() -> None:
    """content.md rule 6."""
    by_char = {card["char"]: card for card in CARDS}
    for card in CARDS:
        for path in card["audio"].values():
            assert path is None or (W.ROOT / "assets" / "audio" / path).is_file()
    traced = C.traced_clips()
    assert traced
    for char, clip in traced.items():
        if char in by_char:
            assert by_char[char]["audio"]["char"] == clip, char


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
    ("line", "message"),
    [
        ("爱 | ài | love | 爱好", "5 or 7 fields"),
        ("爱 | ài | love | 爱好 | 我爱你。", "one gap"),
        ("爱 | ài | love | 爱好 | 我很你。", "one gap"),
        ("爱 | ài | love | 爱好 | 我_你_。", "one gap"),
        ("爱 | ài | love | 爱好 | 我_爱你。 | Wǒ ài ài nǐ. | x", "must not show"),
        ("爱 | ài | love | 爱好 | 我很_你。", "add pinyin and english"),
        ("爱 | ài | love | 爱好 | 我_你。 | Wǒ nǐ. | x", "2 syllables for 3 characters"),
        ("爱 | ǎi | love | 爱好 | 我_你。 | Wǒ ài nǐ. | x", "the sentence reads it ài"),
        (
            "对 | duì | right | 对 | 跑步_身体很好。 | Pǎobù duì shēntǐ hěn hǎo. | x",
            "do not type it",
        ),
        ("爱 | ài | love | 爱好=àihào | 我_你。 | Wǒ ài nǐ. | x", "爱好 is a word card"),
    ],
)
def test_a_mistake_in_a_card_line_stops_the_build(line: str, message: str) -> None:
    """content.md "Character card"."""
    with pytest.raises(SystemExit, match=message):
        C.written_card(line, C.Words())


def with_cards(monkeypatch: pytest.MonkeyPatch, change: Callable[[list[str]], list[str]]) -> None:
    """Build from a changed cards.txt."""
    real = W.lines
    monkeypatch.setattr(W, "lines", lambda p: change(real(p)) if p.name == "cards.txt" else real(p))


@pytest.mark.parametrize(
    ("change", "message"),
    [
        (lambda rows: rows + rows[:1], "written twice or not on the list"),
        (lambda rows: rows[1:], "no card for 爸"),
        (lambda rows: [*rows, "猫 | māo | cat | 猫 | 小_。 | Xiǎo māo. | x"], "not on the list"),
    ],
)
def test_the_cards_are_the_handwriting_list(
    change: Callable[[list[str]], list[str]], message: str, monkeypatch: pytest.MonkeyPatch
) -> None:
    """content.md "Character card": one card per listed character."""
    with_cards(monkeypatch, change)
    with pytest.raises(SystemExit, match=message):
        C.build()


def test_a_typed_phrase_must_read_the_character(monkeypatch: pytest.MonkeyPatch) -> None:
    """content.md "Character card": the example shows the reading."""
    with_cards(monkeypatch, lambda rows: [r.replace("看海=kàn hǎi", "看海=kàn hài") for r in rows])
    with pytest.raises(SystemExit, match="does not read it"):
        C.build()


@pytest.mark.parametrize(
    ("old", "new"),
    [("There are eight people", "We have eight people"), ("bā kǒu rén.", "bā kǒu rén!")],
)
def test_a_sentence_is_typed_one_way(old: str, new: str, monkeypatch: pytest.MonkeyPatch) -> None:
    """One sentence has one pinyin and one English, however many cards use it."""

    def change(rows: list[str]) -> list[str]:
        first = next(i for i, row in enumerate(rows) if "Wǒ jiā yǒu bā kǒu rén." in row)
        return [r.replace(old, new) if i == first else r for i, r in enumerate(rows)]

    with_cards(monkeypatch, change)
    with pytest.raises(SystemExit, match="two different ways"):
        C.build()


def test_a_card_without_a_decomposition_stops_the_build(monkeypatch: pytest.MonkeyPatch) -> None:
    """content.md "Character card": groups come from the decompositions."""
    known = C.decompositions()
    del known["爱"]
    monkeypatch.setattr(C, "decompositions", lambda: known)
    with pytest.raises(SystemExit, match="nothing for 爱"):
        C.groups()


def test_a_word_card_recording_must_read_the_character_the_same() -> None:
    """content.md rule 6: 还 huán is not read by the recording of 还 hái."""
    words = C.Words()
    words.traced = {}
    assert words.audio_of_char("还", "hái")
    assert words.audio_of_char("还", "hài") is None


def test_a_word_card_without_a_recording_gives_the_character_none() -> None:
    words = C.Words()
    card = next(card for card in words.cards if card["word"] == "还" and card["pinyin"] == "hái")
    card["audio"] = {**card["audio"], "word": None}
    words.traced.pop("还", None)
    assert words.audio_of_char("还", "hái") is None


def test_the_export_stops_on_a_released_id_that_is_gone(
    monkeypatch: pytest.MonkeyPatch, tmp_path: Path, capsys: pytest.CaptureFixture[str]
) -> None:
    """content.md rule 1."""
    real = W.lines
    changed = [*real(C.REVIEWED / "released_ids.txt"), "猫"]
    monkeypatch.setattr(W, "lines", lambda p: changed if p.name == "released_ids.txt" else real(p))
    monkeypatch.setattr(C, "OUT", tmp_path)
    assert C.main() == 1
    assert "猫: released id is gone" in capsys.readouterr().err
    assert not list(tmp_path.iterdir())


def test_an_example_word_must_read_the_character() -> None:
    words = C.Words()
    assert words.pinyin_of("行李", 3, "李", "lǐ") == "xíngli"  # neutral in the word
    for word, level, char, pinyin in (("行李", 2, "李", "lǐ"), ("银行", 3, "行", "xíng")):
        with pytest.raises(SystemExit):
            words.pinyin_of(word, level, char, pinyin)


@pytest.mark.parametrize(
    ("line", "message"),
    [
        ("龠 yuè flute", "no card has it"),
        ("= 人 人", "two different characters"),
        ("= 人 件", "two different characters"),
        ("亻 rén", "cannot read"),
        ("= 人", "cannot read"),
        ("! 气", "one shape and its reason"),
        ("! 气曲 two shapes", "one shape and its reason"),
        ("% 复 日夂", "one shape and its reason"),
        ("% 龠 日 not in the extract", "one shape and its reason"),
    ],
)
def test_a_mistake_in_a_group_stops_the_build(
    line: str, message: str, tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    """content.md "Character card": groups."""
    (tmp_path / "groups.txt").write_text(line + "\n", encoding="utf-8")
    known = C.decompositions()
    monkeypatch.setattr(C, "decompositions", lambda: known)
    monkeypatch.setattr(C, "REVIEWED", tmp_path)
    with pytest.raises(SystemExit, match=message):
        C.groups()


def test_a_group_holds_every_card_that_visibly_has_the_component() -> None:
    """content.md "Character card": groups. Checked against the source extract."""
    known = C.decompositions()
    chars = {card["char"] for card in CARDS}
    found = C.groups()
    members = {g["component"]: set(g["chars"]) for g in found["components"]}
    # written as one unit (content.md), so what they decompose into does not count
    lines = W.lines(C.REVIEWED / "groups.txt")
    whole = {line.split()[1] for line in lines if line.startswith("! ")}
    # where the extract misreads a character
    known.update({f[1]: f[2] for f in (line.split() for line in lines) if f[0] == "%"})
    for component, has in members.items():
        forms = {"心", "忄"} if component == "心" else {component}
        # a card whose own decomposition names the component is in the group
        for char in chars:
            if forms & set(known[char]) and (char not in whole or char in forms):
                assert char in has, (component, char)
        # and no card is there unless the component is somewhere under it
        for char in has:
            below = [char]
            for part in below:
                below += [c for c in known.get(part, "") if c in known and c not in below]
            assert forms & set(below), (component, char)
    assert {"说"} <= members["讠"] and {"选"} <= members["辶"]
    assert set("假借信") <= members["亻"] and set("叫哥同合后向响") <= members["口"]
    assert set("务男") <= members["力"]
    assert "冬" not in members["冫"]
    assert not set("时是百") & members["口"]  # 日 and 白 are not taken apart
    assert all(set(pair) <= chars for pair in found["lookalikes"])
    assert not re.search("_", "".join(g["name"] for g in found["components"]))


def test_shapes_that_only_the_extract_sees_are_in_no_group() -> None:
    """The reader of a group must see the component in every member."""
    members = {g["component"]: set(g["chars"]) for g in C.groups()["components"]}
    for component, absent in {"亻": "汽复难", "口": "练典", "木": "练", "土": "选重"}.items():
        assert not set(absent) & members[component], component
    assert "复" in members["日"] and "丢" in members["土"]

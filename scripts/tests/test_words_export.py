"""The word export (scripts/words_export.py): its decisions, and the committed files."""

import json
import re
from pathlib import Path
from typing import Any

import pytest

import vocab_check as V
import words_export as W

BUILT = W.build()
CARDS = [card for level in W.LEVELS for card in BUILT[level]]
CONTENT = W.ROOT / "data" / "content" / "words"


def test_the_committed_files_are_the_build() -> None:
    for level in W.LEVELS:
        committed = (CONTENT / f"hsk{level}.json").read_bytes()
        assert committed == W.render(BUILT[level]).encode("utf-8")


def test_two_builds_give_the_same_bytes() -> None:
    again = W.build()
    assert [W.render(again[level]) for level in W.LEVELS] == [
        W.render(BUILT[level]) for level in W.LEVELS
    ]


def test_one_card_per_listed_word_and_the_later_senses() -> None:
    assert [len(BUILT[level]) for level in W.LEVELS] == [300, 197, 498]
    assert [c["id"] for c in CARDS if c["sense"]] == ["过去|guòqù@3", "站|zhàn@3"]
    assert len({c["id"] for c in CARDS}) == len(CARDS) == 995


def test_ranks_count_up_in_each_level() -> None:
    for level in W.LEVELS:
        assert [c["rank"] for c in BUILT[level]] == list(range(1, len(BUILT[level]) + 1))


def order_of(level: int, *words: str) -> list[str]:
    return [c["word"] for c in BUILT[level] if c["word"] in words]


def test_tier_zero_comes_before_every_topic() -> None:
    # 谢谢 (politeness), 能 (modal) and 吗 (particle) before 工作, a more frequent word than 谢谢
    assert order_of(1, "工作", "吗", "谢谢", "能")[-1] == "工作"


def test_the_words_a_sentence_needs_come_early() -> None:
    ranks = {c["id"]: c["rank"] for c in BUILT[1]}
    assert ranks["是|shì"] <= 15 and ranks["不|bù"] <= 15
    assert max(ranks[i] for i in ("年|nián", "星期|xīngqī", "点|diǎn", "分钟|fēnzhōng")) < 130


def is_core(level: int, card: dict[str, Any]) -> bool:
    names = {card["word"], f"{card['word']}|{card['pinyin']}"}
    return card["pos"] in W.CORE_POS or bool(names & W.core_words(level))


def test_tier_zero_then_topics_in_the_syllabus_order() -> None:
    for level in W.LEVELS:
        groups = [0 if is_core(level, c) else 1 + W.TOPICS.index(c["topic"]) for c in BUILT[level]]
        assert groups == sorted(groups)


def test_numbers_without_a_frequency_go_by_value() -> None:
    assert order_of(1, *"零一二三四五六七八九十百千") == list("零一二三四五六七八九十百千")


def test_older_recordings_are_the_ones_the_prototypes_play() -> None:
    unit = (W.ROOT / "scripts" / "units" / "vocabulary.js").read_text(encoding="utf-8")
    hand = dict(re.findall(r"^  '([^']*)': '(/_blob/[0-9a-f]{32})',?$", unit, re.M))
    readme = (W.ROOT / "assets" / "audio" / "README.md").read_text(encoding="utf-8")
    blob = dict(re.findall(r"^\| `([\w/-]+\.mp4)` \|.*`(/_blob/[0-9a-f]{32})`", readme, re.M))
    older = 0
    for card in CARDS:
        sentence = card["example"]["before"] + card["word"] + card["example"]["after"]
        for text, path in (
            (card["say"] or card["word"], card["audio"]["word"]),
            (sentence, card["audio"]["example"]),
        ):
            assert path is not None and (W.ROOT / "assets" / "audio" / path).is_file(), text
            if not path.startswith("r11/"):
                assert blob[path] == hand[text], text
                older += 1
    assert older


@pytest.mark.parametrize(
    ("ids", "released", "wanted"),
    [
        (["a", "b"], ["a", "b"], []),
        (["a"], ["a", "b"], ["b: released id is gone"]),
        (["a", "b"], ["a"], ["b: new id"]),
    ],
)
def test_released_ids(ids: list[str], released: list[str], wanted: list[str]) -> None:
    errors = W.released_errors(ids, released)
    assert len(errors) == len(wanted)
    assert all(error.startswith(start) for error, start in zip(errors, wanted, strict=True))


def test_no_measure_word_is_above_its_card() -> None:
    for card in CARDS:
        assert all(V.word_level(m["word"]) <= card["level"] for m in card["measureWords"]), card[
            "id"
        ]
    dropped = W.dropped_measure_words()
    assert "HSK 1 人 位: above the card's level" in dropped
    assert "HSK 3 复习 次: the card is not a noun" in dropped


def test_measure_words_follow_the_rule_of_the_document() -> None:
    """docs/vocabulary.md 3.5: a word of the lists, or named there, at or below the card's level."""
    section = (W.ROOT / "docs" / "vocabulary.md").read_text(encoding="utf-8")
    section = section.split("### 3.5")[1].split("Only concrete")[0]
    named: dict[str, int] = {}
    for line in section.splitlines():
        if found := re.match(r"- \*\*HSK (\d)", line):
            for group in re.findall(r"`([^`]*)`", line):
                for word in group.split("、"):
                    named.setdefault(word, int(found[1]))
    for card in CARDS:
        for measure in card["measureWords"]:
            word = measure["word"]
            listed = min((level for level, _ in V.WORDS.get(word, [])), default=9)
            assert min(listed, named.get(word, 9)) <= card["level"], (card["id"], word)


def test_the_files_hold_no_learner_state_or_prototype_names() -> None:
    cards: list[dict[str, Any]] = json.loads((CONTENT / "hsk1.json").read_text(encoding="utf-8"))
    assert not {"status", "noteTone", "exBefore", "alsoInLevels"} & set().union(*cards)


def test_the_committed_synonyms_are_the_reviewed_groups() -> None:
    groups = W.reviewed_synonyms(CARDS)
    assert (CONTENT / "synonyms.json").read_bytes() == W.render(groups).encode("utf-8")
    # docs/vocabulary.md 5.5: never offered against each other
    for a, b in (
        ("认为|rènwéi", "以为|yǐwéi"),
        ("帮助|bāngzhù", "帮忙|bāngmáng"),
        ("简单|jiǎndān", "容易|róngyì"),
    ):
        assert any({a, b} <= set(group) for group in groups), (a, b)


def test_no_two_cards_share_a_gloss_outside_a_group() -> None:
    assert W.gloss_errors(CARDS, W.reviewed_synonyms(CARDS)) == []
    assert all(card["gloss"] for card in CARDS)


@pytest.mark.parametrize(
    ("a", "b", "same"),
    [
        ("to look at", "To look at", True),
        ("big; old", "old", True),
        ("here (northern)", "here", True),
        ("sorry, excuse me", "excuse me or pardon", True),
        ("the big red bus", "big red bus", True),
        ("to go", "to go out", False),
        ("to come", "to go", False),
    ],
)
def test_nearly_the_same_gloss(a: str, b: str, same: bool) -> None:
    assert W.nearly_same(a, b) is same


def test_a_pair_with_the_same_gloss_needs_a_group() -> None:
    cards = [{"id": i, "word": i, "gloss": "small"} for i in ("a", "b")]
    assert len(W.gloss_errors(cards, [])) == 1
    assert W.gloss_errors(cards, [["a", "b"]]) == []


@pytest.mark.parametrize(
    ("name", "text"),
    [
        ("glosses.txt", "a = one\n"),
        ("glosses.txt", "a = one\na = two\nb = three\n"),
        ("glosses.txt", "a = one\nb = \n"),
        ("glosses.txt", "a = one\nb = two\nx = three\n"),
        ("glosses.txt", "a = one\nb = two, as in 二\n"),
        ("synonyms.txt", "a\n"),
        ("synonyms.txt", "a a\n"),
        ("synonyms.txt", "a x\n"),
        ("synonyms.txt", "a b\nb a\n"),
    ],
)
def test_a_mistake_in_a_reviewed_file_stops_the_build(
    name: str, text: str, tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    cards = [{"id": f"{w}|{w}", "word": w} for w in ("a", "b")]
    (tmp_path / name).write_text(text, encoding="utf-8")
    monkeypatch.setattr(W, "REVIEWED", tmp_path)
    read = W.reviewed_glosses if name == "glosses.txt" else W.reviewed_synonyms
    with pytest.raises(SystemExit):
        read(cards)

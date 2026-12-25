"""The word export (scripts/words_export.py): its decisions, and the committed files."""

import json
import re
from pathlib import Path
from typing import Any

import pytest

import vocab_build as B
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


# The expected words below are typed from docs/vocabulary.md 3.2, not taken from the code.
@pytest.mark.parametrize(
    ("level", "word"),
    [
        (1, "那儿"),  # pronoun
        (1, "一"),  # numeral
        (1, "一下"),  # numeral with a measure word
        (1, "中午"),  # time word
        (1, "吗"),  # particle
        (2, "虽然"),  # conjunction
        (2, "还是"),  # adverb and conjunction
        (1, "喂"),  # interjection
        (1, "谢谢"),  # core word
        (1, "能"),  # modal verb
        (2, "可能"),  # modal verb of HSK 2
    ],
)
def test_each_kind_of_tier_zero_comes_before_the_topics(level: int, word: str) -> None:
    """vocabulary.md 3.2 "Tier 0 is every card whose pos is ...". 个 and 就 open the topics."""
    first_of_the_topics = {1: "个", 2: "就"}[level]
    assert order_of(level, word, first_of_the_topics) == [word, first_of_the_topics]


def test_topics_come_in_the_order_of_the_syllabus() -> None:
    """vocabulary.md 3.2, Tier 1..K."""
    # Basic Info, Daily Life, Education, Workplace
    assert order_of(1, "工作", "对", "上", "个") == ["个", "上", "对", "工作"]
    # Daily Life, Education, Workplace, Nature, Contemporary Society, Culture
    wanted = ["中", "要求", "主要", "环境", "发展", "文化"]
    assert order_of(3, *reversed(wanted)) == wanted


def test_a_higher_frequency_comes_first(monkeypatch: pytest.MonkeyPatch) -> None:
    """vocabulary.md 3.2: by frequency, descending. The real lists are already in that order, so
    two made-up entries are listed the other way round."""
    entries = [
        {"word": "甲", "pinyin": "jiǎ", "frequency": 5},
        {"word": "乙", "pinyin": "yǐ", "frequency": 50},
    ]
    monkeypatch.setattr(V, "LISTS", {1: entries, 2: [], 3: []})
    cards = [{**entry, "pos": "verb", "topic": "Daily Life"} for entry in entries]
    keys = {c["word"]: W.rank_key(1, c, order, set()) for order, c in enumerate(cards)}
    assert keys["乙"] < keys["甲"]


def test_words_without_a_frequency_come_last_in_list_order() -> None:
    """vocabulary.md 3.2: frequency 0 goes after the others; other ties follow the word list."""
    assert order_of(1, "手机", "超市", "水", "面条儿") == ["水", "超市", "面条儿", "手机"]


def test_every_core_word_comes_before_the_first_topic_word() -> None:
    """vocabulary.md 3.2: the core words are Tier 0. 个, 就 and 中 open the topics."""
    listed = set(W.lines(W.REVIEWED / "core_words.txt"))
    firsts = {1: "个", 2: "就", 3: "中"}
    found: set[str] = set()
    for level, first in firsts.items():
        opening = next(c["rank"] for c in BUILT[level] if c["word"] == first)
        for card in BUILT[level]:
            if names := {card["word"], f"{card['word']}|{card['pinyin']}"} & listed:
                assert card["rank"] < opening, card["id"]
                found |= names
    assert listed - found == {"您好", "没"}  # no card of HSK 1-3


def test_the_words_a_sentence_needs_come_early() -> None:
    ranks = {c["id"]: c["rank"] for c in BUILT[1]}
    assert ranks["是|shì"] <= 15 and ranks["不|bù"] <= 15
    assert ranks["有|yǒu"] < 130 and ranks["很|hěn"] < 130
    assert max(ranks[i] for i in ("年|nián", "星期|xīngqī", "点|diǎn", "分钟|fēnzhōng")) < 130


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


def test_measure_words_left_out_say_why() -> None:
    dropped = W.dropped_measure_words()
    assert "HSK 1 人 位: above the card's level" in dropped
    assert "HSK 3 复习 次: the card is not a noun" in dropped


def test_measure_words_follow_the_rule_of_the_document() -> None:
    """docs/vocabulary.md 3.5: a word of the lists, or named there, at or below the card's level."""
    section = (W.ROOT / "docs" / "vocabulary.md").read_text(encoding="utf-8")
    section = section.split("### 3.5")[1].split("Only concrete")[0]
    named: dict[str, int] = {}
    stated: dict[int, list[str]] = {}
    for line in section.splitlines():
        if found := re.match(r"- \*\*HSK (\d)", line):
            level = int(found[1])
            # the backticked runs that are words, not grammar ids or pinyin
            runs = [r for r in re.findall(r"`([^`]*)`", line) if V.HAN.match(r)]
            words = [word for run in runs for word in run.split("、")]
            if level in B.NAMED_MEASURE_WORDS:
                stated[level] = words
            for word in words:
                named.setdefault(word, level)
    assert {lv: words.split() for lv, words in B.NAMED_MEASURE_WORDS.items()} == stated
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


def test_the_committed_swaps_are_the_reviewed_lines() -> None:
    groups = W.reviewed_swaps(CARDS)
    assert (CONTENT / "swaps.json").read_bytes() == W.render(groups).encode("utf-8")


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
        # only the filler words make these two the same
        ("a teacher", "the teacher", True),
        # only the brackets
        ("two (of something)", "two (the number)", True),
        # only the share of common words: four of five, and three of five
        ("to pick up the phone", "to pick up the phone quickly", True),
        ("to pick up", "to pick up the phone quickly", False),
        ("to go", "to go out", False),
        ("to come", "to go", False),
    ],
)
def test_nearly_the_same_gloss(a: str, b: str, same: bool) -> None:
    """content.md "Word card"."""
    assert W.nearly_same(a, b) is same


def test_a_pair_with_the_same_gloss_needs_a_group() -> None:
    cards = [{"id": i, "word": i, "gloss": "small"} for i in ("a", "b")]
    assert len(W.gloss_errors(cards, [])) == 1
    assert W.gloss_errors(cards, [["a", "b"]]) == []
    apart = [{**card, "level": level} for level, card in enumerate(cards, 1)]
    assert len(W.gloss_errors(apart, [])) == 1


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
        ("swaps.txt", "a b a\n"),
        ("swaps.txt", "a b x\n"),
        ("swaps.txt", "a b\nb a\n"),
        # asked as a card, yet in a bank with b
        ("swaps.txt", "a\nb\na b\n"),
        # b is on no line, so nobody read it
        ("swaps.txt", "a\n"),
    ],
)
def test_a_mistake_in_a_reviewed_file_stops_the_build(
    name: str, text: str, tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    cards = [{"id": f"{w}|{w}", "word": w} for w in ("a", "b")]
    (tmp_path / name).write_text(text, encoding="utf-8")
    monkeypatch.setattr(W, "REVIEWED", tmp_path)
    read = {
        "glosses.txt": W.reviewed_glosses,
        "synonyms.txt": W.reviewed_synonyms,
        "swaps.txt": W.reviewed_swaps,
    }[name]
    with pytest.raises(SystemExit):
        read(cards)


def test_a_character_level_alone_does_not_show_a_measure_word() -> None:
    """vocabulary.md 3.5: 瓶 is named at HSK 3, though no word list has it."""
    assert B.measure_word_level("瓶") == 3
    assert V.word_level("啤") <= 3  # the character has a level, but is no word and is not named
    assert B.measure_word_level("啤") == 9


def test_a_word_of_the_lists_takes_its_level_from_them() -> None:
    """vocabulary.md 3.5: 门 is in the HSK 2 list and is not one of the named measure words."""
    assert "门" not in " ".join(B.NAMED_MEASURE_WORDS.values()).split()
    assert B.measure_word_level("门") == min(level for level, _ in V.WORDS["门"])


def test_say_separable_grammar_and_note_reach_the_export() -> None:
    """content.md "Word card"."""
    cards = {c["id"]: c for c in CARDS}
    assert cards["长|cháng"]["say"] == "很长"
    assert (cards["见面|jiànmiàn"]["separable"], cards["见面|jiànmiàn"]["grammarId"]) == (
        True,
        "G3-005",
    )
    assert cards["过去|guòqù@3"]["note"].startswith("Earlier at HSK 2:")


def test_the_export_stops_on_a_released_id_that_changed(
    monkeypatch: pytest.MonkeyPatch, tmp_path: Path, capsys: pytest.CaptureFixture[str]
) -> None:
    """content.md rule 1."""
    released = W.lines(W.REVIEWED / "released_ids.txt")
    real = W.lines
    changed = ["gone|gone", *released[1:]]
    monkeypatch.setattr(W, "lines", lambda p: changed if p.name == "released_ids.txt" else real(p))
    monkeypatch.setattr(W, "OUT", tmp_path)
    monkeypatch.setattr("sys.argv", ["words_export.py"])
    assert W.main() == 1
    assert "gone|gone: released id is gone" in capsys.readouterr().err
    assert not list(tmp_path.iterdir())


def test_the_export_stops_on_two_cards_with_one_gloss(
    monkeypatch: pytest.MonkeyPatch, tmp_path: Path, capsys: pytest.CaptureFixture[str]
) -> None:
    """content.md "Word card". Without the groups, the grouped glosses collide."""
    monkeypatch.setattr(W, "reviewed_synonyms", lambda cards: [])
    monkeypatch.setattr(W, "OUT", tmp_path)
    monkeypatch.setattr("sys.argv", ["words_export.py"])
    assert W.main() == 1
    assert "reword or group them" in capsys.readouterr().err
    assert not list(tmp_path.iterdir())

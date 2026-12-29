import json
from typing import Any

import pytest

import content_check as C
import tone_check as T
import tones_export as E
import tones_judge as J
import tones_pool as P
import vocab_check as V
import words_export as W

CARDS = {c["id"]: c for c in P.cards()}


def card(pinyin: str, word: str = "词", say: str | None = None) -> dict[str, Any]:
    return {"id": f"{word}|{pinyin}", "word": word, "pinyin": pinyin, "say": say}


@pytest.mark.parametrize(
    ("given", "why"),
    [
        (card("hē"), None),
        (card("kěyǐ"), "3+3"),
        (card("péngyou"), "neutral"),
        (card("nǎr", "哪儿"), "neutral"),
        (card("zěnmeyàng"), "long"),
        (card("shéi/shuí"), "readings"),
        (card("cháng", say="很长"), "phrase"),
    ],
)
def test_the_rules_say_which_words_are_used(given: dict[str, Any], why: str | None) -> None:
    assert P.left_out(given) == why


@pytest.mark.parametrize(
    ("word", "pinyin", "note"),
    [
        ("不要", "búyào", "bu"),
        ("不好", "bùhǎo", "bu"),
        ("一起", "yìqǐ", "yi"),
        ("一", "yī", "yi"),
        ("老师", "lǎoshī", "low3"),
        ("好", "hǎo", None),
        ("中国", "Zhōngguó", None),
    ],
)
def test_the_note_names_what_the_answer_explains(word: str, pinyin: str, note: str | None) -> None:
    toned = P.syllables(pinyin)
    assert P.note(word, toned, [V.syl(s)[1] for s in toned]) == note


def test_a_recording_stands_for_one_card() -> None:
    words = P.pool(P.cards())
    clips = [w.card["audio"]["word"] for w in words]
    assert len(clips) == len(set(clips))
    # what the rules leave, before any recording is checked (one syllable, two)
    for level, one, two in ((1, 128, 96), (2, 204, 179), (3, 323, 482)):
        of = [len(w.tones) for w in words if w.card["level"] <= level]
        assert (of.count(1), of.count(2)) == (one, two)


def errors(entry: dict[str, Any]) -> list[str]:
    checker = C.Checker(W.ROOT / "assets", C.word_lists())
    checker.words = CARDS
    checker.tones([entry], "")
    return checker.errors


@pytest.mark.parametrize(
    ("word_id", "tones", "note", "message"),
    [
        ("喝|hē", [4], None, "has [1]"),
        ("喝|hē", [1, 4], None, "has [1]"),
        ("朋友|péngyou", [2, 3], None, "(neutral)"),
        ("怎么样|zěnmeyàng", [3, 4], None, "(long)"),
        ("可以|kěyǐ", [3, 3], None, "(3+3)"),
        ("的|de", [1], None, "(phrase)"),
        ("喝|hē", [1], "bu", "note 'bu', but it is None"),
        ("喝|hē", [1], "yi", "note 'yi', but it is None"),
        ("喝|hē", [1], "low3", "note 'low3', but it is None"),
        ("不要|búyào", [2, 4], None, "note None, but it is 'bu'"),
    ],
)
def test_an_entry_has_to_agree_with_its_card(
    word_id: str, tones: list[int], note: str | None, message: str
) -> None:
    found = errors({"wordId": word_id, "tones": tones, "note": note})
    assert len(found) == 1 and message in found[0], found


def test_every_recording_is_measured_and_the_list_is_the_build() -> None:
    assert T.main(["--check"]) == 0
    built = E.build()
    assert E.OUT.read_text(encoding="utf-8") == built["tones"]
    assert E.LEFT.read_text(encoding="utf-8") == built["left_out"]
    assert all(not errors(entry) for entry in json.loads(built["tones"]))


def test_check_fails_when_a_recording_is_due(
    monkeypatch: pytest.MonkeyPatch, capsys: pytest.CaptureFixture[str]
) -> None:
    record = T.load()
    word = P.pool(P.cards())[0]
    record[word.card["id"]]["sha256"] = "0" * 64
    monkeypatch.setattr(T, "load", lambda: record)
    assert T.main(["--check"]) == 1
    assert capsys.readouterr().out.startswith(f"{word.card['id']}: new or changed")


def test_a_changed_recording_is_measured_again() -> None:
    word = P.pool(P.cards())[0]
    entry = T.load()[word.card["id"]]
    assert T.current(word, entry)
    assert not T.current(word, entry | {"sha256": "0" * 64})
    assert not T.current(word, entry | {"syllables": ["mā"]})
    assert not T.current(word, None)


# heights on the speaker's range, as a syllable of each tone is said alone
SHAPES = {
    1: [0.78] * 10,
    2: [0.34, 0.3, 0.24, 0.2, 0.21, 0.26, 0.36, 0.5, 0.66, 0.78],
    3: [0.4, 0.28, 0.12, 0.02, -0.08, -0.1, -0.03, 0.14, 0.25, 0.34],
    4: [0.98, 0.96, 0.93, 0.88, 0.78, 0.65, 0.5, 0.33, 0.22, 0.18],
}


@pytest.mark.parametrize("tone", J.TONES)
def test_the_textbook_reading_finds_each_tone_alone(tone: int) -> None:
    assert J.textbook(SHAPES[tone], "single", 0) == [tone]


def clip(tone: int, said: int, voiced: float = 1.0) -> dict[str, Any]:
    """A one-syllable clip written with `tone` that sounds as `said`; 0 and 1 of height are 0 and 1
    semitone here."""
    shape = {"points": SHAPES[said], "voiced": voiced, "rise": 0.9}
    return {"tones": [tone], "praat": [shape], "shs": [shape]}


def verdict(given: dict[str, Any]) -> J.Syllable:
    shapes = {("single", t, 0): [SHAPES[t]] for t in J.TONES}
    return J.judge(given, shapes, {"praat": (0.0, 1.0), "shs": (0.0, 1.0)})[0]


def test_only_the_tone_that_is_said_passes() -> None:
    for tone in J.TONES:
        for said in J.TONES:
            found = verdict(clip(tone, said))
            assert found.verdict == ("clear" if tone == said else "other"), (tone, said, found)


def test_a_shape_that_cannot_be_read_is_doubtful() -> None:
    assert verdict(clip(1, 1, voiced=0.3)).verdict == "doubtful"
    silent = {"tones": [1], "praat": [None], "shs": [None]}
    assert verdict(silent).verdict == "doubtful"
    assert not J.passes([verdict(silent)])


def test_the_second_measure_can_keep_a_wrong_shape_out() -> None:
    mixed = clip(1, 1) | {"shs": clip(1, 4)["shs"]}
    assert verdict(mixed).verdict == "doubtful"


def test_a_contour_between_two_tones_is_settled_by_the_textbook() -> None:
    # far from the speaker's usual first tone, yet high and level, which only a first tone is
    high = {"points": [1.05] * 10, "voiced": 1.0, "rise": 0.0}
    assert verdict({"tones": [1], "praat": [high], "shs": [high]}).verdict == "settled"


def test_a_second_tone_that_reads_as_a_third_needs_a_rise_before_the_voice_fades() -> None:
    # low, then up: the textbook reading takes it for a second tone and for a third
    points = [0.3, 0.2, 0.1, 0.05, 0.05, 0.1, 0.2, 0.3, 0.4, 0.45]
    assert J.textbook(points, "single", 0) == [2, 3]
    shapes = {("single", t, 0): [points if t == 2 else SHAPES[t]] for t in J.TONES}
    for rise, expected in ((0.4, "clear"), (0.1, "doubtful")):
        shape = {"points": points, "voiced": 1.0, "rise": rise}
        given = {"tones": [2], "praat": [shape], "shs": [shape]}
        assert (
            J.judge(given, shapes, {"praat": (0.0, 1.0), "shs": (0.0, 1.0)})[0].verdict == expected
        )

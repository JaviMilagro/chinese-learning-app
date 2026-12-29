"""Cutting, asking the second reader and assembling the sentences of Build the sentence."""

import json
from pathlib import Path
from typing import Any

import pytest

import sentences_build as S
import sentences_read as R


def card(word: str, before: str, after: str, pinyin: str) -> dict[str, Any]:
    return {
        "id": f"{word}|x", "word": word, "sense": None, "pinyin": "x",
        "example": {"before": before, "after": after, "pinyin": pinyin, "english": f"about {word}"},
        "audio": {"word": "w.mp4", "example": "e.mp4"},
    }  # fmt: skip


def folders(tmp_path: Path, cuts: str) -> tuple[Path, Path]:
    content, out = tmp_path / "content", tmp_path / "cuts"
    cards = [card("喝", "我", "茶。", "Wǒ hē chá.")]
    for level in (1, 2, 3):
        path = content / "words" / f"hsk{level}.json"
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(json.dumps(cards if level == 1 else []), encoding="utf-8")
    out.mkdir()
    (out / "hsk1.txt").write_text(cuts, encoding="utf-8")
    return content, out


CUT = "001 喝 = Who:我 Does:喝 What:茶 % who-does-what\n"
KEY = "我 喝 茶 | about 喝"


def read(out: Path, listed: list[str], judged: dict[str, bool]) -> None:
    doc = {KEY: {"listed": listed, "judged": judged}}
    (out / "hsk1.read.json").write_text(json.dumps(doc, ensure_ascii=False), encoding="utf-8")


def everything(right: str) -> dict[str, bool]:
    orders = ["我 喝 茶", "我 茶 喝", "喝 我 茶", "喝 茶 我", "茶 我 喝", "茶 喝 我"]
    return {o: o == right for o in orders}


def test_a_sentence_both_readers_accept_is_written(tmp_path: Path) -> None:
    content, out = folders(tmp_path, CUT)
    read(out, ["我 喝 茶"], everything("我 喝 茶"))
    text, errors = S.build(1, content, out)
    assert errors == []
    [entry] = json.loads(text)
    assert entry == {
        "id": "hsk1-s-001", "level": 1, "step": 1, "wordId": "喝|x", "english": "about 喝",
        "tiles": [
            {"hanzi": "我", "pinyin": "wǒ", "role": "Who", "clause": 0},
            {"hanzi": "喝", "pinyin": "hē", "role": "Does", "clause": 0},
            {"hanzi": "茶", "pinyin": "chá", "role": "What", "clause": 0},
        ],
        "orders": [[0, 1, 2]], "clauses": [{"label": None, "ruleId": "who-does-what"}],
        "audio": "e.mp4",
    }  # fmt: skip


@pytest.mark.parametrize(
    ("listed", "judged", "said"),
    [
        (["我 喝 茶", "茶 我 喝"], everything("我 喝 茶"), "only the second accepts ['茶 我 喝']"),
        ([], everything(""), "only the writer accepts ['我 喝 茶']"),
        ([], {"我 喝 茶": True}, "has not been asked"),
    ],
    ids=["theirs", "mine", "unasked"],
)
def test_a_doubtful_order_is_never_written(
    tmp_path: Path, listed: list[str], judged: dict[str, bool], said: str
) -> None:
    content, out = folders(tmp_path, CUT)
    read(out, listed, judged)
    text, errors = S.build(1, content, out)
    assert json.loads(text) == []
    assert said in errors[0]


@pytest.mark.parametrize(
    ("cuts", "said"),
    [
        ("001 喝 = Who:我 Does:喝 % a", "tiles spell 我喝"),
        ("001 喝 = Who:我 Does:喝茶 % a", "three tiles at least"),
        ("001 喝 = Who:我 Verb:喝 What:茶 % a", "Verb"),
        ("001 喝 = Who:我 Does:喝 What:茶 % a, b", "one why-line per clause"),
        ("001 喝 = Who:我 Does:喝 What:茶 % a | 012", "not another order"),
        ("001 喝 = Who:我 Does:喝 What:茶 % a | 011", "not another order"),
        ("001 酒 drop: no card", "no such sentence"),
        ("", "neither cut nor dropped"),
        ("喝 = x", "cannot read"),
    ],
)
def test_a_wrong_cut_is_refused(tmp_path: Path, cuts: str, said: str) -> None:
    content, out = folders(tmp_path, cuts)
    assert any(said in e for e in S.parse(1, content, out)[1])


def test_a_dropped_sentence_is_left_out(tmp_path: Path) -> None:
    content, out = folders(tmp_path, "001 喝 drop: two parts only")
    assert S.parse(1, content, out) == ([], [])


def test_the_pinyin_is_cut_from_the_sentence() -> None:
    source = S.Source("k", "我们在中国", "", "Wǒmen zài Zhōngguó.", "", None, None)
    pinyin = S.split_pinyin(source, ["我们", "在", "中国"], {"中国"})
    assert pinyin == ["wǒmen", "zài", "Zhōngguó"]


def test_variants_hold_every_move_swap_and_clause_order(tmp_path: Path) -> None:
    content, out = folders(tmp_path, "001 喝 = Who:我 // Does:喝 What:茶 % a@x, b@y")
    [cut] = S.parse(1, content, out)[0]
    assert S.variants(cut, ["我 喝 茶"]) == sorted(
        ["喝 我 茶", "喝 茶 我", "茶 我 喝", "茶 喝 我", "我 茶 喝"]
    )


def test_the_reader_is_asked_blind_and_then_judges(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    content, out = folders(tmp_path, CUT)
    monkeypatch.setattr(S, "CUTS", out)
    parse = S.parse
    monkeypatch.setattr(S, "parse", lambda level: parse(level, content, out))
    reader = S.reader_of
    monkeypatch.setattr(S, "reader_of", lambda level: reader(level, out))
    asked: list[str] = []

    def ask(prompt: str, model: str) -> dict[str, Any]:
        asked.append(prompt)
        if len(asked) == 1:
            cut = parse(1, content, out)[0][0]
            return {"1": [[R.shuffled(cut).index(w) + 1 for w in "我喝茶"]]}
        return {"1": []}

    monkeypatch.setattr(R, "ask", ask)
    R.main(["1"])
    assert "我喝茶" not in asked[0].split("Item 1:")[1].replace(" ", "")
    assert len(S.reader_of(1)[KEY]["judged"]) == 5
    assert S.doubts(parse(1, content, out)[0][0], S.reader_of(1)[KEY]) == ([], [])


@pytest.mark.parametrize("reply", ['```json\n{"1": []}\n```', 'Here: {"1": []}'])
def test_a_wrapped_answer_is_read(reply: str) -> None:
    assert R.answer_of(reply) == {"1": []}


@pytest.mark.parametrize("level", S.levels())
def test_the_shipped_file_is_its_build(level: int) -> None:
    """content.md rule 8, and every shipped order was accepted by both readers."""
    text, errors = S.build(level)
    assert errors == []
    assert (S.OUT / f"hsk{level}.json").read_text(encoding="utf-8") == text

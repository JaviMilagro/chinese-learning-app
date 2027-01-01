"""Cutting, asking the second reader and assembling the sentences of Build the sentence."""

import json
import shutil
import subprocess
from pathlib import Path
from typing import Any

import pytest

import content_check as C
import sentences_build as S
import sentences_moves as M
import sentences_read as R


def card(
    word: str, before: str, after: str, pinyin: str, sense: str | None = None, ident: str = ""
) -> dict[str, Any]:
    return {
        "id": ident or f"{word}|x", "word": word, "sense": sense, "pinyin": "x",
        "example": {"before": before, "after": after, "pinyin": pinyin, "english": f"about {word}"},
        "audio": {"word": "w.mp4", "example": "e.mp4"},
    }  # fmt: skip


TEA = card("喝", "我", "茶。", "Wǒ hē chá.")
RICE = card("吃", "我", "饭。", "Wǒ chī fàn.")


def folders(
    tmp_path: Path, cuts: str, cards: list[dict[str, Any]] | None = None
) -> tuple[Path, Path]:
    content, out = tmp_path / "content", tmp_path / "cuts"
    for level in (1, 2, 3):
        path = content / "words" / f"hsk{level}.json"
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(json.dumps((cards or [TEA]) if level == 1 else []), encoding="utf-8")
    out.mkdir()
    (out / "hsk1.txt").write_text(cuts, encoding="utf-8")
    return content, out


CUT = "001 喝 = Who:我 Does:喝 What:茶 % who-does-what\n"
KEY = "我 喝 茶 | about 喝"
ALL = ["我 喝 茶", "我 茶 喝", "喝 我 茶", "喝 茶 我", "茶 我 喝", "茶 喝 我"]


def read(out: Path, **kinds: str) -> None:
    """A second reader that calls each of the six orders wrong unless told otherwise."""
    judged = {o: kinds.get(o.replace(" ", ""), "wrong") for o in ALL}
    doc = {KEY: {"model": "m", "listed": {}, "judged": judged}}
    (out / "hsk1.read.json").write_text(json.dumps(doc, ensure_ascii=False), encoding="utf-8")


def built(content: Path, out: Path) -> dict[str, Any]:
    text, errors = S.build(1, content, out)
    assert errors == []
    entries: list[dict[str, Any]] = json.loads(text)
    [entry] = entries
    return entry


def test_a_sentence_is_written(tmp_path: Path) -> None:
    content, out = folders(tmp_path, CUT)
    read(out, 我喝茶="neutral")
    assert built(content, out) == {
        "id": "hsk1-s-001", "level": 1, "step": 1, "wordId": "喝|x", "english": "about 喝",
        "tiles": [
            {"hanzi": "我", "pinyin": "wǒ", "role": "Who", "clause": 0},
            {"hanzi": "喝", "pinyin": "hē", "role": "Does", "clause": 0},
            {"hanzi": "茶", "pinyin": "chá", "role": "What", "clause": 0},
        ],
        "orders": [[0, 1, 2]], "spoken": [[2, 0, 1]],
        "clauses": [{"label": None, "ruleId": "who-does-what"}], "audio": "e.mp4",
    }  # fmt: skip


@pytest.mark.parametrize(
    ("extra", "kinds", "orders", "spoken"),
    [
        (" | 201", {"茶我喝": "neutral"}, [[0, 1, 2], [2, 0, 1]], []),
        (" | 201", {"茶我喝": "spoken"}, [[0, 1, 2]], [[2, 0, 1]]),
        (" | 201", {}, [[0, 1, 2]], [[2, 0, 1]]),
        ("", {"茶我喝": "neutral"}, [[0, 1, 2]], [[2, 0, 1]]),
        ("", {"喝我茶": "spoken", "我茶喝": "spoken"}, [[0, 1, 2]], [[2, 0, 1]]),
        (" | no 茶: odd here", {"茶我喝": "neutral"}, [[0, 1, 2]], []),
    ],
    ids=["both", "reader-doubts", "reader-refuses", "reader-only", "other-shapes", "kept-back"],
)  # fmt: skip
def test_the_two_lists(
    tmp_path: Path,
    extra: str,
    kinds: dict[str, str],
    orders: list[list[int]],
    spoken: list[list[int]],
) -> None:
    content, out = folders(tmp_path, CUT.strip() + extra)
    read(out, **kinds)
    entry = built(content, out)
    assert (entry["orders"], entry["spoken"]) == (orders, spoken)


def spoken_of(cut: str, orders: str = "", text: str = "？") -> list[str]:
    """The spoken orders of a cut written as "Role:text …"."""
    words = [w.partition(":") for w in cut.split() if w != "//"]
    clause, tiles = 0, []
    for word in cut.split():
        if word == "//":
            clause += 1
            continue
        role, _, part = word.partition(":")
        tiles.append(S.Tile(part, "", S.ROLES[role], clause))
    every = [tuple(range(len(words)))]
    place = [w[2] for w in words]
    every += [tuple(place.index(w) for w in o.split()) for o in orders.split(";") if o]
    source = S.Source("k", "", text, "", "", None, None)
    made = S.Cut(1, "k", tiles, every, {}, [], source)
    return [S.said(made, o) for o in S.topics(made, every)]


@pytest.mark.parametrize(
    ("cut", "orders", "spoken"),
    [
        ("Who:他们 Where:在饭店 Does:吃 What:午饭", "",
         ["午饭 他们 在饭店 吃", "在饭店 他们 吃 午饭"]),
        ("Who:我 When:今天 Does:买了 What:那些衣服", "今天 我 买了 那些衣服",
         ["那些衣服 今天 我 买了", "那些衣服 我 今天 买了"]),
        ("Who:我 Does:买了 What:两件衣服", "", []),
        ("Who:我 Does:买了 What:很多衣服", "", []),
        ("Who:我 Does:认识 Who:许多人", "", []),
        ("Call:喂 Who:你 Does:认识 Who:他", "", ["喂 他 你 认识"]),
        ("Who:我 Where:在家 Does:看书 End:呢", "", []),
        ("Where:在家 Who:我 Does:看 What:书", "", []),
        ("Who:我 Does:认识 Whose:他的 What:朋友", "", ["他的 朋友 我 认识"]),
        ("Who:妈妈 Does:做了 Much:很多 What:米饭", "", []),
        ("Who:你 Does:吃 What:什么", "", []),
        ("Who:我 Does:有 What:书", "", []),
        ("Who:我 Goes:回 What:家", "", []),
        ("What:这 Is:是 Who:老师", "", []),
        ("Who:你 Is:好 End:吗", "", []),
        ("Who:我 Does:请在 Where:这里 What:名字", "", ["名字 我 请在 这里"]),
        ("Who:我 Is:很忙 // Who:你 Does:看 What:书", "", ["我 很忙 书 你 看"]),
    ],
    ids=["place-and-object", "time-on-either-side", "number-in-the-object", "many-in-the-object",
         "very-many-in-the-object", "after-a-greeting",
         "place-and-bare-verb",
         "one-topic", "with-its-owner", "counted", "question", "having", "going", "being",
         "no-object",
         "place-behind-the-verb", "in-its-clause"],
)  # fmt: skip
def test_only_a_topic_in_front_is_spoken(cut: str, orders: str, spoken: list[str]) -> None:
    assert spoken_of(cut, orders) == spoken


@pytest.mark.parametrize(
    ("cut", "orders", "text", "spoken"),
    [
        ("Who:我们 How:坐飞机 Goes:去 To:中国", "", "。", ["中国 我们 坐飞机 去"]),
        ("Who:我 Does:听见 What:你说什么", "", "。", ["你说什么 我 听见"]),
        ("Who:你 Can:可以 Does:开 What:电视", "你 开 电视 可以", "。",
         ["电视 你 可以 开", "电视 你 开 可以"]),
        ("Link:请 Who:你 Where:在这里 Does:写 What:名字", "请 你 名字 写 在这里", "。",
         ["请 名字 你 写 在这里", "请 名字 你 在这里 写", "请 在这里 你 写 名字"]),
        ("Who:我 Does:放 Where:在这里 What:书", "我 在这里 放 书", "。",
         ["书 我 在这里 放", "书 我 放 在这里"]),
        ("To:中国 Who:我 Does:带 What:书 Goes:去", "", "。", []),
        ("Who:我 Whose:他的 Where:家里 Does:看 What:书", "", "。", ["书 我 他的 家里 看"]),
        ("Who:我 When:今天 Does:看 Whose:他的 What:书", "今天 他的 我 看 书", "。",
         ["他的 书 我 今天 看"]),
    ],
    ids=["destination", "question-word-that-asks-nothing", "each-order-as-it-is",
         "place-behind-the-verb-there", "place-recorded-behind-its-verb",
         "destination-already-the-topic", "place-without-its-owner-words", "words-apart"],
)  # fmt: skip
def test_a_topic_in_front_of_each_right_order(
    cut: str, orders: str, text: str, spoken: list[str]
) -> None:
    assert spoken_of(cut, orders, text) == spoken


def moved_forward(order: list[int], usual: list[int], tiles: list[dict[str, Any]]) -> bool:
    """Whether `order` is `usual` with one run of tiles taken forward inside its clause."""
    for i in range(len(usual)):
        for j in range(i + 1, len(usual) + 1):
            run, rest = usual[i:j], usual[:i] + usual[j:]
            if len({tiles[t]["clause"] for t in run}) > 1:
                continue
            for at in range(i):
                same = tiles[rest[at]]["clause"] == tiles[run[0]]["clause"]
                if same and rest[:at] + run + rest[at:] == order:
                    return True
    return False


@pytest.mark.parametrize("level", S.levels())
def test_a_shipped_spoken_order_only_takes_a_part_forward(level: int) -> None:
    by_hand = {f"hsk{level}-s-{c.number:03}": c.heard for c in S.parse(level)[0]}
    for entry in json.loads((S.OUT / f"hsk{level}.json").read_text(encoding="utf-8")):
        for order in entry["spoken"]:
            if tuple(order) in by_hand[entry["id"]]:
                continue  # a review listed it in the cut
            assert any(moved_forward(order, usual, entry["tiles"]) for usual in entry["orders"]), (
                entry["id"],
                order,
            )


def test_nothing_is_written_before_the_reader_is_asked(tmp_path: Path) -> None:
    content, out = folders(tmp_path, CUT)
    text, errors = S.build(1, content, out)
    assert json.loads(text) == []
    assert "has not been asked" in errors[0]


@pytest.mark.parametrize(("level", "asked"), [(1, True), (2, False), (3, False)])
def test_a_sentence_below_the_first_step_of_its_level_is_not_written_or_asked(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch, level: int, asked: bool
) -> None:
    content, out = folders(tmp_path, CUT)
    wire(monkeypatch, content, out)
    (content / "words" / f"hsk{level}.json").write_text(json.dumps([TEA]), encoding="utf-8")
    (out / f"hsk{level}.txt").write_text(CUT, encoding="utf-8")
    text, errors = S.build(level)
    assert (json.loads(text), bool(errors)) == ([], asked)
    prompts: list[str] = []

    def ask(prompt: str, model: str) -> dict[str, Any]:
        prompts.append(prompt)
        return {}

    monkeypatch.setattr(R, "ask", ask)
    R.listing(level, "m")
    assert bool(prompts) == asked


def test_the_differences_name_both_sides(tmp_path: Path) -> None:
    content, out = folders(tmp_path, CUT.strip() + " | 201")
    read(out, 茶喝我="neutral")
    [cut] = S.parse(1, content, out)[0]
    assert S.differences(cut, S.reader_of(1, out)[KEY]) == (["茶 喝 我"], ["茶 我 喝"])


@pytest.mark.parametrize(
    ("cuts", "said"),
    [
        ("001 喝 = Who:我 Does:喝 % a", "tiles spell 我喝"),
        ("001 喝 = Who:我 Does:喝茶 % a", "three tiles at least"),
        ("001 喝 = Who:我 Verb:喝 What:茶 % a", "Verb"),
        ("001 喝 = Who:我 Does:喝 What:茶 % a, b", "one why-line per clause"),
        ("001 喝 = Who:我 // Does:喝 // What:茶 % a, b, c", "two clauses at most"),
        ("001 喝 = Who:我 Does:喝 What:茶 % a | 012", "not another order"),
        ("001 喝 = Who:我 Does:喝 What:茶 % a | 011", "not another order"),
        ("001 喝 = Who:我 Does:喝 What:茶 % a | 201 | 201", "not another order"),
        ("001 喝 = Who:我 Does:喝 What:茶 % a | no 我: x", "no part that could go in front"),
        ("001 喝 = Who:我 Does:喝 What:茶 % a | no 茶", "or no reason"),
        (CUT + CUT.replace("001", "002"), "repeated"),
        (CUT + "001 酒 drop: x", "repeated"),
        ("001 酒 drop: no card", "no such sentence"),
        ("", "neither cut nor dropped"),
        ("喝 = x", "cannot read"),
    ],
)
def test_a_wrong_cut_is_refused(tmp_path: Path, cuts: str, said: str) -> None:
    content, out = folders(tmp_path, cuts)
    assert any(said in e for e in S.parse(1, content, out)[1])


@pytest.mark.parametrize(
    ("sentence", "pinyin", "cut", "said"),
    [
        ("我我喝", "wǒ wǒ hē", "Who:我 Also:我 Does:喝", "no two with the same text"),
        ("我喝热茶", "wǒ hē chá", "Who:我 Does:喝 What:热茶", "3 syllables for 4 characters"),
        ("我也很想喝茶", "wǒ yě hěn xiǎng hē chá",
         "Who:我 Also:也 How:很 Can:想 Does:喝 What:茶 % a | 102345 | 120345 | 123045 | 123405"
         " | 123450 | 213450", "more than 6 right orders"),
    ],
    ids=["equal-tiles", "syllables", "too-many"],
)  # fmt: skip
def test_a_cut_that_cannot_be_an_item_is_refused(
    tmp_path: Path, sentence: str, pinyin: str, cut: str, said: str
) -> None:
    cut = cut if "%" in cut else f"{cut} % a"
    before, _, after = sentence.partition("喝")
    cards = [card("喝", before, after, pinyin)]
    content, out = folders(tmp_path, f"001 喝 = {cut}", cards)
    assert any(said in e for e in S.parse(1, content, out)[1])


def test_a_number_is_not_given_twice(tmp_path: Path) -> None:
    content, out = folders(tmp_path, CUT + "001 吃 = Who:我 Does:吃 What:饭 % a", [TEA, RICE])
    assert any("1 吃: repeated" in e for e in S.parse(1, content, out)[1])


def test_one_error_releases_no_id_of_the_level(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    content, out = folders(tmp_path, CUT + "002 吃 = Who:我 Does:吃 What:饭 % a", [TEA, RICE])
    wire(monkeypatch, content, out)
    read(out)  # the second sentence has not been asked about
    assert S.main([]) == 1
    assert len(json.loads((out / "made" / "hsk1.json").read_text(encoding="utf-8"))) == 1
    assert S.released(out) == {}


def test_the_moves_of_an_order_only_the_reader_accepts_are_judged(tmp_path: Path) -> None:
    cards = [card("喝", "我", "热茶。", "Wǒ hē rè chá.")]
    content, out = folders(tmp_path, "001 喝 = Who:我 Does:喝 How:热 What:茶 % a", cards)
    [cut] = S.parse(1, content, out)[0]
    mine = S.said(cut, cut.orders[0])
    judged = dict.fromkeys([mine, *S.variants(cut, [mine])], "wrong")
    assert S.unasked(cut, {"listed": {}, "judged": judged}) == []
    asked = S.unasked(cut, {"listed": {"茶 热 喝 我": "neutral"}, "judged": judged})
    assert asked
    assert set(asked) <= set(S.variants(cut, ["茶 热 喝 我"]))


@pytest.mark.parametrize(("kinds", "said"), [({}, ""), ({"茶我喝": "neutral"}, "茶 我 喝")])
def test_the_variants_command_prints_where_the_two_differ(
    tmp_path: Path,
    monkeypatch: pytest.MonkeyPatch,
    capsys: pytest.CaptureFixture[str],
    kinds: dict[str, str],
    said: str,
) -> None:
    content, out = folders(tmp_path, CUT)
    wire(monkeypatch, content, out)
    read(out, **kinds)
    assert S.main(["--variants", "1"]) == 0
    printed = capsys.readouterr().out
    assert said in printed
    assert ("about 喝" in printed) == bool(said)


NEW = "1001 | 我喝水。 | wǒ hē shuǐ | I drink water.\n"
NEW_CUT = "1001 +1001 = Who:我 Does:喝 What:水 % who-does-what\n"


def test_a_new_sentence_is_cut_under_its_own_number(tmp_path: Path) -> None:
    content, out = folders(tmp_path, "001 喝 drop: x\n")
    (out / "hsk1.new.txt").write_text("# a comment\n\n" + NEW, encoding="utf-8")
    assert S.to_cut(1, content, out) == ["1001 +1001 = 我喝水。 | I drink water."]
    (out / "hsk1.txt").write_text("001 喝 drop: x\n" + NEW_CUT, encoding="utf-8")
    [cut], errors = S.parse(1, content, out)
    assert errors == []
    entry = S.entry(1, cut, {"listed": {}, "judged": {}})
    assert (entry["id"], entry["wordId"], entry["audio"]) == ("hsk1-s-1001", None, None)


@pytest.mark.parametrize(
    ("new", "said"),
    [
        (NEW.replace("1001", "999"), "below 1001"),
        (NEW + NEW, "comes twice"),
        (NEW.replace("水", "茶"), "in the app already"),
    ],
    ids=["number", "twice", "already-there"],
)
def test_a_new_sentence_that_may_not_be_added_is_refused(
    tmp_path: Path, new: str, said: str
) -> None:
    content, out = folders(tmp_path, "001 喝 drop: x\n")
    (out / "hsk1.new.txt").write_text(new, encoding="utf-8")
    with pytest.raises(ValueError, match=said):
        S.sources(1, content, out)


@pytest.mark.parametrize(("released", "wrong"), [(False, False), (True, True)])
def test_a_new_sentence_nobody_has_read_waits_unless_it_was_written(
    tmp_path: Path,
    monkeypatch: pytest.MonkeyPatch,
    capsys: pytest.CaptureFixture[str],
    released: bool,
    wrong: bool,
) -> None:
    content, out = folders(tmp_path, "001 喝 drop: x\n" + NEW_CUT)
    (out / "hsk1.new.txt").write_text(NEW, encoding="utf-8")
    if released:
        (out / "released.json").write_text('{"hsk1-s-1001": "+1001 我喝水"}', encoding="utf-8")
    text, errors = S.build(1, content, out)
    assert (json.loads(text), bool(errors)) == ([], wrong)
    assert [c.number for c in S.waiting(1, content, out)] == ([] if released else [1001])
    wire(monkeypatch, content, out)
    monkeypatch.setattr(S, "released", lambda cuts=out: {})
    assert S.main(["--waiting", "1"]) == 0
    assert "我喝水" in capsys.readouterr().out


def test_the_waiting_sentences_would_pass_the_content_checks(tmp_path: Path) -> None:
    content = tmp_path / "content"
    shutil.copytree(S.CONTENT, content)
    for level in S.levels():
        path = content / "games" / "sentences" / f"hsk{level}.json"
        entries = json.loads(path.read_text(encoding="utf-8"))
        entries += [S.as_its_writer_has_it(level, c) for c in S.waiting(level)]
        path.write_text(json.dumps(entries, ensure_ascii=False), encoding="utf-8")
    errors = C.check(content, expected={}).errors
    assert [e for e in errors if "games/sentences" in e and "EXPECTED" not in e] == []


def test_a_new_sentence_keeps_its_number_in_the_cut(tmp_path: Path) -> None:
    content, out = folders(tmp_path, "001 喝 drop: x\n" + NEW_CUT.replace("1001 +", "1002 +"))
    (out / "hsk1.new.txt").write_text(NEW, encoding="utf-8")
    assert any("its own number" in e for e in S.parse(1, content, out)[1])


def test_two_cards_of_one_word_are_two_sentences(tmp_path: Path) -> None:
    cards = [
        card("长", "很", "。", "hěn cháng", ident="长|cháng"),
        card("长", "不", "。", "bù zhǎng", ident="长|zhǎng"),
    ]
    content, out = folders(tmp_path, "", cards)
    assert list(S.sources(1, content, out)) == ["长", "长|zhǎng"]


@pytest.mark.parametrize(
    ("tiles", "said"),
    [(7, "HSK 1 plays up to step 3"), (11, "fit no step")],
)
def test_a_sentence_above_the_level_is_refused(tmp_path: Path, tiles: int, said: str) -> None:
    chars = "我喝茶很好吃的人都是"[: tiles - 1] + "吗"
    cards = [card("我", "", chars[1:], " ".join("a" * len(chars)))]
    cut = " ".join(f"Who:{c}" for c in chars)
    content, out = folders(tmp_path, f"001 我 = {cut} % a", cards)
    [made] = S.parse(1, content, out)[0]
    key = S.read_key(made)
    answers = {key: {"model": "m", "listed": {}, "judged": dict.fromkeys(
        [S.said(made, made.orders[0]), *S.variants(made, [S.said(made, made.orders[0])])],
        "wrong")}}  # fmt: skip
    (out / "hsk1.read.json").write_text(json.dumps(answers, ensure_ascii=False), encoding="utf-8")
    assert said in S.build(1, content, out)[1][0]


@pytest.mark.parametrize(
    ("ids", "said"),
    [
        ({"hsk1-s-001": "酒 我喝酒"}, "hsk1-s-001 was released for 酒"),
        ({"hsk1-s-001": "喝 你喝茶"}, "hsk1-s-001 was released for 喝 你喝茶"),
        ({"hsk1-s-007": "喝 我喝茶"}, "released as hsk1-s-007"),
    ],
    ids=["id-reused", "example-changed", "id-changed"],
)
def test_a_released_id_keeps_its_sentence(tmp_path: Path, ids: dict[str, str], said: str) -> None:
    content, out = folders(tmp_path, CUT)
    read(out)
    (out / "released.json").write_text(json.dumps(ids), encoding="utf-8")
    assert said in S.build(1, content, out)[1][0]


def test_a_changed_example_takes_a_new_id(tmp_path: Path) -> None:
    content, out = folders(tmp_path, CUT.replace("001", "002"))
    read(out)
    (out / "released.json").write_text('{"hsk1-s-001": "喝 你喝茶"}', encoding="utf-8")
    assert S.build(1, content, out)[1] == []


def test_a_dropped_sentence_is_left_out_and_is_not_left_to_cut(tmp_path: Path) -> None:
    content, out = folders(tmp_path, "001 喝 drop: two parts only")
    assert S.parse(1, content, out) == ([], [])
    assert S.to_cut(1, content, out) == []
    (out / "hsk1.txt").write_text("", encoding="utf-8")
    assert S.to_cut(1, content, out) == ["001 喝 = 我喝茶。 | about 喝"]


def test_the_pinyin_is_cut_from_the_sentence() -> None:
    source = S.Source("k", "我们在中国吃了", "", "Wǒmen zài Zhōngguó chīle.", "", None, None)
    pinyin = S.split_pinyin(source, ["我们", "在", "中国", "吃了"], {"中国"})
    assert pinyin == ["wǒmen", "zài", "Zhōngguó", "chī le"]


def test_variants_hold_every_move_swap_and_clause_order(tmp_path: Path) -> None:
    content, out = folders(tmp_path, "001 喝 = Who:我 // Does:喝 What:茶 % a@x, b@y")
    [cut] = S.parse(1, content, out)[0]
    assert S.variants(cut, ["我 喝 茶"]) == sorted(ALL[1:])


def wire(monkeypatch: pytest.MonkeyPatch, content: Path, out: Path) -> None:
    parse, reader, make = S.parse, S.reader_of, S.build
    monkeypatch.setattr(S, "CUTS", out)
    monkeypatch.setattr(S, "OUT", out / "made")
    monkeypatch.setattr(S, "parse", lambda level, *_, **__: parse(level, content, out))
    monkeypatch.setattr(S, "reader_of", lambda level, *_: reader(level, out))
    monkeypatch.setattr(S, "levels", lambda: [1])
    monkeypatch.setattr(S, "build", lambda level: make(level, content, out))
    monkeypatch.setattr(S, "kept_waiting", lambda: "[]\n")


def numbers(sentence: str) -> list[int]:
    cut = S.parse(1)[0][0]
    return [R.shuffled(cut).index(w) + 1 for w in sentence]


def test_the_reader_is_asked_blind_then_judges_and_is_not_asked_again(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    content, out = folders(tmp_path, CUT)
    wire(monkeypatch, content, out)
    (out / "hsk1.read.json").write_text("{}", encoding="utf-8")
    asked: list[str] = []

    def ask(prompt: str, model: str) -> dict[str, Any]:
        asked.append(prompt)
        if len(asked) == 1:
            order = numbers("我喝茶")
            return {"1": {"neutral": [order], "spoken": []}}
        return {"1": {"neutral": [], "spoken": []}}

    monkeypatch.setattr(R, "ask", ask)
    R.main(["1"])
    assert "我喝茶" not in asked[0].split("Item 1:")[1].replace(" ", "")
    answers = S.reader_of(1)[KEY]
    assert answers["model"] == R.MODEL
    assert answers["listed"] == {"我 喝 茶": "neutral"}
    assert len(answers["judged"]) == 5
    calls = len(asked)
    R.main(["1"])
    assert len(asked) == calls


@pytest.mark.parametrize(
    "answer",
    [
        {"neutral": [[1, 1, 2]], "spoken": []},
        {"neutral": [[1, 2]], "spoken": []},
        {"spoken": []},
    ],
)
def test_a_list_that_is_not_of_the_tiles_is_not_kept(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch, answer: dict[str, Any]
) -> None:
    content, out = folders(tmp_path, CUT)
    wire(monkeypatch, content, out)
    monkeypatch.setattr(R, "ask", lambda prompt, model: {"1": answer})
    R.listing(1, "m")
    assert S.reader_of(1) == {}


@pytest.mark.parametrize("given", [[0], [7], ["1"]])
def test_a_judgement_of_no_candidate_is_not_kept(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch, given: list[Any]
) -> None:
    content, out = folders(tmp_path, CUT)
    wire(monkeypatch, content, out)
    doc = {KEY: {"model": "m", "listed": {}, "judged": {}}}
    (out / "hsk1.read.json").write_text(json.dumps(doc, ensure_ascii=False), encoding="utf-8")
    monkeypatch.setattr(R, "ask", lambda p, m: {"1": {"neutral": given, "spoken": []}})
    R.judging(1, "m")
    assert S.reader_of(1)[KEY]["judged"] == {}


def test_only_the_model_that_listed_a_sentence_judges_it(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    content, out = folders(tmp_path, CUT)
    wire(monkeypatch, content, out)
    doc = {KEY: {"model": "m", "listed": {}, "judged": {}}}
    (out / "hsk1.read.json").write_text(json.dumps(doc, ensure_ascii=False), encoding="utf-8")
    monkeypatch.setattr(R, "ask", lambda p, m: {"1": {"neutral": [1], "spoken": []}})
    R.judging(1, "another")
    assert S.reader_of(1)[KEY]["judged"] == {}


@pytest.mark.parametrize(
    ("listed_by", "asked"), [("claude-x", "claude-x"), (None, R.MODEL)], ids=["listed", "new"]
)
def test_with_no_model_named_a_sentence_is_asked_with_the_one_that_listed_it(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch, listed_by: str | None, asked: str
) -> None:
    content, out = folders(tmp_path, CUT)
    wire(monkeypatch, content, out)
    doc = {KEY: {"model": listed_by, "listed": {}, "judged": {}}} if listed_by else {}
    (out / "hsk1.read.json").write_text(json.dumps(doc, ensure_ascii=False), encoding="utf-8")
    models: list[str] = []

    def ask(prompt: str, model: str) -> dict[str, Any]:
        models.append(model)
        return {"1": {"neutral": []}}

    monkeypatch.setattr(R, "ask", ask)
    R.main(["1"])
    assert set(models) == {asked}
    assert S.reader_of(1)[KEY]["model"] == asked
    assert S.reader_of(1)[KEY]["judged"]


def test_answers_about_a_cut_that_is_gone_are_left_out(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    content, out = folders(tmp_path, CUT)
    wire(monkeypatch, content, out)
    old = {"我 喝 酒 | about 喝": {"model": "m", "listed": {}, "judged": {}}}
    (out / "hsk1.read.json").write_text(json.dumps(old, ensure_ascii=False), encoding="utf-8")
    monkeypatch.setattr(R, "ask", lambda p, m: {"1": {"neutral": [], "spoken": []}})
    R.listing(1, "m")
    assert list(S.reader_of(1)) == [KEY]


def test_old_answers_go_also_when_there_is_nothing_to_ask(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    content, out = folders(tmp_path, CUT)
    wire(monkeypatch, content, out)
    now = {"model": "m", "listed": {}, "judged": {}}
    doc = {KEY: now, "我 喝 酒 | about 喝": now}
    (out / "hsk1.read.json").write_text(json.dumps(doc, ensure_ascii=False), encoding="utf-8")
    monkeypatch.setattr(R, "ask", lambda p, m: pytest.fail("nothing to ask"))
    R.listing(1, "m")
    assert list(S.reader_of(1)) == [KEY]


def test_the_orders_are_listed_once_and_judged_in_three_rounds(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    done: list[str] = []
    monkeypatch.setattr(R, "listing", lambda level, model: done.append("list"))
    monkeypatch.setattr(R, "judging", lambda level, model: done.append("judge"))
    R.main(["1"])
    assert done == ["list", "judge", "judge", "judge"]


@pytest.mark.parametrize("status", ["SUCCESS", "ERROR"])
def test_an_answer_of_agy_counts_only_when_it_succeeded(
    monkeypatch: pytest.MonkeyPatch, status: str
) -> None:
    reply = json.dumps({"status": status, "response": "{}"})
    monkeypatch.setattr("shutil.which", lambda name: "agy")
    monkeypatch.setattr("subprocess.run", lambda *a, **k: subprocess.CompletedProcess(a, 0, reply))
    if status == "SUCCESS":
        assert R.ask("p", "m") == {}
    else:
        with pytest.raises(ValueError, match="ERROR"):
            R.ask("p", "m")


@pytest.mark.parametrize(
    ("changed", "said"),
    [
        ({}, None),
        ({"subtype": "error_during_execution"}, "error_during_execution"),
        ({"is_error": True}, "success"),
        ({"modelUsage": {"claude-small": {}}}, "did not answer"),
    ],
)
def test_claude_is_asked_alone_and_its_answer_checked(
    monkeypatch: pytest.MonkeyPatch, changed: dict[str, Any], said: str | None
) -> None:
    reply = {"subtype": "success", "is_error": False, "result": "{}"}
    reply |= {"modelUsage": {"claude-x": {}}} | changed
    calls: list[tuple[list[str], dict[str, Any]]] = []

    def run(command: list[str], **how: Any) -> subprocess.CompletedProcess[str]:
        assert list(Path(how["cwd"]).iterdir()) == []
        calls.append((command, how))
        return subprocess.CompletedProcess(command, 0, json.dumps(reply))

    monkeypatch.setattr("shutil.which", lambda name: name)
    monkeypatch.setattr("subprocess.run", run)
    if said is None:
        assert R.ask("p", "claude-x") == {}
    else:
        with pytest.raises(ValueError, match=said):
            R.ask("p", "claude-x")
    [(command, how)] = calls
    assert command[:4] == ["claude", "-p", "--model", "claude-x"]
    assert command[command.index("--tools") + 1] == ""
    assert command[command.index("--setting-sources") + 1] == ""
    assert {"--safe-mode", "--strict-mcp-config", "--no-session-persistence"} <= set(command)
    assert how["input"] == "p"


@pytest.mark.parametrize(("asked", "code"), [(True, 0), (False, 1)])
def test_the_build_exits_with_an_error_and_releases_no_id(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch, asked: bool, code: int
) -> None:
    content, out = folders(tmp_path, CUT)
    wire(monkeypatch, content, out)
    if asked:
        read(out)
    assert S.main([]) == code
    assert S.released(out) == ({"hsk1-s-001": "喝 我喝茶"} if asked else {})
    assert (out / "waiting.json").exists() is asked


@pytest.mark.parametrize("reply", ['```json\n{"1": []}\n```', 'Here: {"1": []}'])
def test_a_wrapped_answer_is_read(reply: str) -> None:
    assert R.answer_of(reply) == {"1": []}


@pytest.mark.parametrize("level", S.levels())
def test_the_shipped_file_is_its_build(level: int) -> None:
    """content.md rule 8: every shipped order comes from the cuts and the two readers, and every
    shipped id is released for its sentence."""
    text, errors = S.build(level)
    assert errors == []
    assert (S.OUT / f"hsk{level}.json").read_text(encoding="utf-8") == text
    assert {e["id"] for e in json.loads(text)} <= set(S.released())


def made_of(text: str, tiles: list[str]) -> bool:
    """Whether the tiles, each used once, can be put in an order that reads as the text."""
    if not tiles:
        return not text
    return any(
        text.startswith(tile) and made_of(text[len(tile) :], tiles[:n] + tiles[n + 1 :])
        for n, tile in enumerate(tiles)
    )


@pytest.mark.parametrize("level", S.levels())
def test_the_lists_agree_with_the_third_reader(level: int) -> None:
    """judge.json: a listed order rated C or D is overruled with a reason, and an order rated A that
    the tiles can make is listed, or left out under a "Neither" shape."""
    judge = json.loads((S.CUTS / "judge.json").read_text(encoding="utf-8"))
    unexplained = []
    for item in json.loads((S.OUT / f"hsk{level}.json").read_text(encoding="utf-8")):
        tiles = [t["hanzi"] for t in item["tiles"]]
        listed = {"".join(tiles[i] for i in o) for o in item["orders"] + item["spoken"]}
        overruled = judge["overruled"].get(item["id"], {})
        left_out = judge["left_out"].get(item["id"], {})
        for order, said in judge["answers"].get(item["id"], {}).items():
            if said in ("C", "D") and order in listed and not overruled.get(order):
                unexplained.append((item["id"], order, said, "listed"))
            missed = said == "A" and order not in listed and made_of(order, tiles)
            if missed and not left_out.get(order, "").startswith("Neither"):
                unexplained.append((item["id"], order, said, "in neither list"))
    assert unexplained == []


@pytest.mark.parametrize(
    "amount",
    [
        "一把伞",
        "一门课",
        "一号线",
        "两场雨",
        "三趟车",
        "几瓶水",
        "十多个",
        "一百多名",
        "很多书",
        "许多人",
        "太多糖",
        "不少钱",
    ],
)
def test_every_kind_of_amount_is_one(amount: str) -> None:
    assert S.AMOUNT.search(amount)


@pytest.mark.parametrize("words", ["一样", "一起", "一直", "这些书", "那本书"])
def test_what_only_looks_like_an_amount_is_none(words: str) -> None:
    assert not S.AMOUNT.search(words)


def parsed(tmp_path: Path, line: str, text: str, pinyin: str) -> tuple[list[S.Cut], list[str]]:
    word = line.split()[1]
    content, out = folders(tmp_path, line + "\n", [card(word, "", text[len(word) :], pinyin)])
    return S.parse(1, content, out)


@pytest.mark.parametrize(
    ("line", "text", "pinyin", "said"),
    [
        ("001 我 = Who:我 Link:喝牛奶 What:茶 % x", "我喝牛奶茶", "Wǒ hē niúnǎi chá", "no linking"),
        ("001 我 = Who:我 When:出门 Does:喝茶 % x", "我出门喝茶", "Wǒ chūmén hē chá", "no time"),
    ],
)
def test_a_label_that_cannot_be_true_is_refused(
    tmp_path: Path, line: str, text: str, pinyin: str, said: str
) -> None:
    assert said in parsed(tmp_path, line, text, pinyin)[1][0]


@pytest.mark.parametrize(
    ("line", "text", "pinyin"),
    [
        ("001 想 = Does:想换个 What:新的 Who:我 % x", "想换个新的我", "xiǎng huàn ge xīn de wǒ"),
        ("001 看到 = Does:看到 Who:他 Does:玩 % x", "看到他玩", "kàndào tā wán"),
        ("001 我 = Who:我 Does:找 What:和他 % x", "我找和他", "wǒ zhǎo hé tā"),
    ],
)
def test_a_part_that_would_change_the_meaning_stays_behind(
    tmp_path: Path, line: str, text: str, pinyin: str
) -> None:
    [cut], errors = parsed(tmp_path, line, text, pinyin)
    assert errors == []
    assert S.topics(cut, cut.orders) == []


def test_a_review_adds_a_right_order_and_a_spoken_one(tmp_path: Path) -> None:
    content, out = folders(tmp_path, CUT.rstrip() + " | +102 | ~021\n")
    read(out)
    entry = built(content, out)
    assert entry["orders"] == [[0, 1, 2], [1, 0, 2]]
    assert [0, 2, 1] in entry["spoken"]


def test_a_spoken_order_that_starts_with_an_amount_is_refused(tmp_path: Path) -> None:
    line = "001 我 = Who:我 Does:喝 What:两杯茶 % who-does-what | ~201"
    [cut], _ = parsed(tmp_path, line, "我喝两杯茶", "Wǒ hē liǎng bēi chá")
    assert S.amount_in_front(cut, cut.orders, cut.heard) == "an amount in front: 两杯茶 我 喝"


def test_the_build_refuses_a_listed_spoken_order_with_an_amount_in_front(tmp_path: Path) -> None:
    two = card("喝", "我", "两杯茶。", "Wǒ hē liǎng bēi chá.")
    line = "001 喝 = Who:我 Does:喝 What:两杯茶 % who-does-what | ~201\n"
    content, out = folders(tmp_path, line, [two])
    doc = {"我 喝 两杯茶 | about 喝": {"model": "m", "listed": {}, "judged": {}}}
    orders = [
        "我 喝 两杯茶",
        "我 两杯茶 喝",
        "喝 我 两杯茶",
        "喝 两杯茶 我",
        "两杯茶 我 喝",
        "两杯茶 喝 我",
    ]
    doc["我 喝 两杯茶 | about 喝"]["judged"] = dict.fromkeys(orders, "wrong")
    (out / "hsk1.read.json").write_text(json.dumps(doc, ensure_ascii=False), encoding="utf-8")
    _, errors = S.build(1, content, out)
    assert errors == ["喝: an amount in front: 两杯茶 我 喝"]


@pytest.mark.parametrize(
    ("added", "said"),
    [
        (" | +012", "not another order"),
        (" | +102 | ~102", "not another order"),
        (" | 102 | ~102", "not another order"),
    ],
)
def test_one_order_is_listed_once(tmp_path: Path, added: str, said: str) -> None:
    content, out = folders(tmp_path, CUT.rstrip() + added + "\n")
    assert said in S.parse(1, content, out)[1][0]


def test_the_most_right_orders_counts_those_a_review_added(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    content, out = folders(tmp_path, CUT.rstrip() + " | 021 | +102\n")
    assert S.parse(1, content, out)[1] == []
    monkeypatch.setattr(S, "MAX_ORDERS", 2)
    assert "more than 2 right orders" in S.parse(1, content, out)[1][0]


def test_an_order_a_review_made_right_is_not_also_spoken(tmp_path: Path) -> None:
    content, out = folders(tmp_path, CUT.rstrip() + " | +201\n")
    read(out)
    entry = built(content, out)
    assert [2, 0, 1] in entry["orders"]
    assert [2, 0, 1] not in entry["spoken"]


ITEM = {
    "itemId": "q1", "type": "read_gap_choice", "stimulusId": None,
    "prompt": {"hanzi": "我____水。"},
    "options": [{"key": "A", "word": "喝"}],
    "answer": {"correctKey": "A", "targetChar": None, "correctOrder": None},
}  # fmt: skip


@pytest.mark.parametrize(
    ("path", "doc"),
    [
        ("characters/hsk2.json", [{"char": "喝", "recall": {"before": "我", "after": "水。"}}]),
        ("quiz/hsk2.json", {"items": [ITEM]}),
        (
            "quiz/hsk2.json",
            {"items": [{"type": "order_words", "answer": {"correctOrder": ["我", "喝", "水"]}}]},
        ),
        (
            "exams/hsk2.json",
            {
                "items": [
                    ITEM
                    | {"prompt": {"hanzi": "____"}, "options": [{"key": "A", "word": "我喝水"}]}
                ]
            },
        ),
    ],
)
def test_what_the_app_stores_in_parts_is_no_new_sentence(
    tmp_path: Path, path: str, doc: Any
) -> None:
    content, out = folders(tmp_path, "001 喝 drop: x\n")
    (content / path).parent.mkdir(parents=True, exist_ok=True)
    (content / path).write_text(json.dumps(doc, ensure_ascii=False), encoding="utf-8")
    (out / "hsk1.new.txt").write_text(NEW, encoding="utf-8")
    with pytest.raises(ValueError, match="in the app already"):
        S.new_sources(1, content, out)


def test_the_games_own_files_do_not_count_as_said_already(tmp_path: Path) -> None:
    content, out = folders(tmp_path, "001 喝 drop: x\n")
    (content / "games").mkdir()
    (content / "games" / "made.json").write_text('["我喝水。"]', encoding="utf-8")
    (out / "hsk1.new.txt").write_text(NEW, encoding="utf-8")
    assert list(S.new_sources(1, content, out)) == ["+1001"]


@pytest.mark.parametrize(
    ("released", "said"),
    [
        ({"hsk1-s-1001": "+1001 我喝水"}, "released as hsk1-s-1001"),
        ({"hsk1-s-1001": "+1001 我喝水", "hsk1-s-2001": "+2001 我喝水"}, "released as hsk1-s-1001"),
    ],
)
def test_a_new_sentence_keeps_its_number(released: dict[str, str], said: str) -> None:
    assert S.moved(released, "hsk1-s-2001", "+2001 我喝水") == said


@pytest.mark.parametrize(
    ("line", "file", "said"),
    [
        ("我喝水。", True, "games/hsk1-s-1001.mp4"),
        (None, True, None),
        ("我喝水。", False, None),  # the manifest alone records nothing
        ("我喝茶。", True, None),  # the sentence has changed since
        ("我喝水？", True, None),  # so has its tune
    ],
)
def test_a_recorded_new_sentence_gets_its_audio(
    tmp_path: Path, line: str | None, file: bool, said: str | None
) -> None:
    folder = tmp_path / "audio" / "games"
    folder.mkdir(parents=True)
    lines = {"hsk1-s-1001": line} if line else {}
    (folder / "manifest.json").write_text(json.dumps(lines), encoding="utf-8")
    if file:
        (folder / "hsk1-s-1001.mp4").write_bytes(b"sound")
    assert S.recording("hsk1-s-1001", "我喝水。", tmp_path) == said


def test_a_recorded_sentence_passes_the_content_check(tmp_path: Path) -> None:
    content, out = folders(tmp_path, "001 喝 drop: x\n" + NEW_CUT)
    (out / "hsk1.new.txt").write_text(NEW, encoding="utf-8")
    audio = tmp_path / "assets" / "audio" / "games"
    audio.mkdir(parents=True)
    (audio / "manifest.json").write_text('{"hsk1-s-1001": "我喝水。"}', encoding="utf-8")
    (audio / "hsk1-s-1001.mp4").write_bytes(b"clip")
    [cut], _ = S.parse(1, content, out)
    entry = S.entry(1, cut, {"listed": {}, "judged": {}}, tmp_path / "assets")
    shipped = tmp_path / "shipped" / "games" / "sentences"
    shipped.mkdir(parents=True)
    rules = S.CONTENT / "games" / "sentences" / "rules.json"
    (shipped / "rules.json").write_bytes(rules.read_bytes())
    (shipped / "hsk1.json").write_text(json.dumps([entry], ensure_ascii=False), encoding="utf-8")
    counts = {"games/sentences/rules.json": len(C.read(rules)), "games/sentences/hsk1.json": 1}
    checked = C.check(tmp_path / "shipped", tmp_path / "assets", expected=counts)
    assert (entry["audio"], checked.errors) == ("games/hsk1-s-1001.mp4", [])


@pytest.mark.parametrize(
    ("hanzi", "role"),
    [("睡觉的时候", "When"), ("下课以后", "When"), ("比他", "Than"), ("正在", "How"),
     ("比赛", None), ("比较远", None), ("正在门口", None)],
)  # fmt: skip
def test_a_label_the_words_say_is_known(hanzi: str, role: str | None) -> None:
    assert S.label_of(hanzi) == role


def test_a_label_the_words_deny_is_refused(tmp_path: Path) -> None:
    line = "001 我 = Who:我 How:下课以后 Goes:回家 % x"
    errors = parsed(tmp_path, line, "我下课以后回家", "Wǒ xià kè yǐhòu huí jiā")[1]
    assert any("下课以后 is When, not How" in e for e in errors)


def test_the_waiting_sentences_are_as_they_were_settled() -> None:
    kept = (S.CUTS / "waiting.json").read_text(encoding="utf-8")
    assert S.kept_waiting() == kept, "run scripts/sentences_build.py and read what changed"


def one_move(tmp_path: Path, line: str, text: str, pinyin: str) -> set[str]:
    rules = "a@Why, b@So" if " // " in line else "x"
    [cut], errors = parsed(tmp_path, f"001 {text[0]} = {line} % {rules}", text, pinyin)
    assert errors == []
    return {"".join(cut.tiles[i].hanzi for i in o) for o in M.moves(cut.tiles, cut.orders[0])}


@pytest.mark.parametrize(
    ("line", "text", "pinyin", "found"),
    [
        ("Who:我 When:明天 Goes:回家", "我明天回家", "wǒ míngtiān huí jiā", "明天我回家"),
        ("Link:所以 Who:我 When:明天 Goes:回家", "所以我明天回家",
         "suǒyǐ wǒ míngtiān huí jiā", "所以明天我回家"),
        ("When:明天 Who:我 Goes:回家", "明天我回家", "míngtiān wǒ huí jiā", "我明天回家"),
        ("Link:因为 Who:我 Is:很忙", "因为我很忙", "yīnwèi wǒ hěn máng", "我因为很忙"),
        ("Who:我 When:今天 Link:虽然 Is:很忙", "我今天虽然很忙",
         "wǒ jīntiān suīrán hěn máng", "今天虽然我很忙"),
        ("Is:太累了 // Who:我 Does:睡觉了", "太累了我睡觉了",
         "tài lèi le wǒ shuìjiào le", "我太累了睡觉了"),
        ("When:昨天 Is:很累 // Who:我 Does:睡觉了", "昨天很累我睡觉了",
         "zuótiān hěn lèi wǒ shuìjiào le", "昨天我很累睡觉了"),
        ("Who:我 When:明天 Can:想 Goes:回家", "我明天想回家",
         "wǒ míngtiān xiǎng huí jiā", "我想明天回家"),
        ("Who:我 Can:想 When:明天 Goes:回家", "我想明天回家",
         "wǒ xiǎng míngtiān huí jiā", "我明天想回家"),
        ("Who:我 Does:喝茶 // Does:睡觉", "我喝茶睡觉", "wǒ hē chá shuìjiào", "睡觉我喝茶"),
    ],
    ids=["time-ahead", "after-the-link", "person-ahead", "before-because", "after-though",
         "other-clause", "other-clause-after-its-time", "behind-the-wish", "before-the-wish",
         "clauses-over"],
)  # fmt: skip
def test_a_move_is_proposed(tmp_path: Path, line: str, text: str, pinyin: str, found: str) -> None:
    assert found in one_move(tmp_path, line, text, pinyin)


@pytest.mark.parametrize(
    ("line", "text", "pinyin", "never"),
    [
        ("Who:我 Does:知道 When:明天 Can:能 Goes:回家", "我知道明天能回家",
         "wǒ zhīdào míngtiān néng huí jiā", "我知道能明天回家"),
        ("Who:我 When:六点 Does:就起床了", "我六点就起床了",
         "wǒ liù diǎn jiù qǐchuáng le", "六点我就起床了"),
        ("Who:我 When:六点 Does:才起床", "我六点才起床",
         "wǒ liù diǎn cái qǐchuáng", "六点我才起床"),
        ("When:明天 Who:我 Link:就 Can:能 Goes:回家", "明天我就能回家",
         "míngtiān wǒ jiù néng huí jiā", "我就能明天回家"),
        ("Who:我 When:明天 Can:要 Goes:回家 End:了", "我明天要回家了",
         "wǒ míngtiān yào huí jiā le", "我要明天回家了"),
    ],
    ids=["behind-the-verb", "leaves-jiu", "leaves-cai", "behind-jiu", "inside-about-to"],
)  # fmt: skip
def test_a_move_that_may_not_be_made_is_not_proposed(
    tmp_path: Path, line: str, text: str, pinyin: str, never: str
) -> None:
    assert never not in one_move(tmp_path, line, text, pinyin)


@pytest.mark.parametrize(
    ("line", "text", "pinyin", "found"),
    [
        ("Who:我 When:明天 Can:要 Goes:回家", "我明天要回家",
         "wǒ míngtiān yào huí jiā", "我要明天回家"),
        ("Who:我 Does:就走了 // Who:他 When:明天 Can:能 Goes:来", "我就走了他明天能来",
         "wǒ jiù zǒu le tā míngtiān néng lái", "我就走了他能明天来"),
    ],
    ids=["yao-without-le", "jiu-of-the-other-clause"],
)  # fmt: skip
def test_a_time_goes_where_no_guard_holds_it(
    tmp_path: Path, line: str, text: str, pinyin: str, found: str
) -> None:
    assert found in one_move(tmp_path, line, text, pinyin)


OLD_HOME = card("回", "我今天", "家。", "Wǒ jīntiān huí jiā.")
NEW_HOME = "1001 | 我明天回家。 | wǒ míngtiān huí jiā | I go home tomorrow.\n"


def home(tmp_path: Path, monkeypatch: pytest.MonkeyPatch, mark: str = "") -> Path:
    """A recorded sentence and a new one that waits, each with one move to make."""
    cuts = (
        "001 回 = Who:我 When:今天 Does:回 What:家 % x\n"
        f"1001 +1001 = Who:我 When:明天 Does:回 What:家 % x{mark}\n"
    )
    content, out = folders(tmp_path, cuts, [OLD_HOME])
    (out / "hsk1.new.txt").write_text(NEW_HOME, encoding="utf-8")
    wire(monkeypatch, content, out)
    monkeypatch.setattr(S, "released", lambda cuts=out: {})
    return out


@pytest.mark.parametrize(
    ("mark", "printed"), [("", True), (" | +1023", False), (" | ~1023", False)]
)
def test_only_an_order_in_neither_list_of_a_waiting_sentence_is_printed(
    tmp_path: Path,
    monkeypatch: pytest.MonkeyPatch,
    capsys: pytest.CaptureFixture[str],
    mark: str,
    printed: bool,
) -> None:
    home(tmp_path, monkeypatch, mark)
    assert M.main([]) == 0
    said = capsys.readouterr().out
    assert ("1023 明天我回家" in said, "hsk1-s-001" in said) == (printed, False)


@pytest.mark.parametrize(("judged", "printed"), [("wrong", True), ("neutral", False)])
def test_a_named_sentence_is_looked_at_with_what_the_reader_said(
    tmp_path: Path,
    monkeypatch: pytest.MonkeyPatch,
    capsys: pytest.CaptureFixture[str],
    judged: str,
    printed: bool,
) -> None:
    out = home(tmp_path, monkeypatch)
    cuts = (out / "hsk1.txt").read_text(encoding="utf-8")
    (out / "hsk1.txt").write_text(cuts.replace("家 % x\n1001", "家 % x | 1023\n1001"), "utf-8")
    answers = {"model": "m", "listed": {}, "judged": {"今天 我 回 家": judged}}
    doc = {"我 今天 回 家 | about 回": answers}
    (out / "hsk1.read.json").write_text(json.dumps(doc, ensure_ascii=False), encoding="utf-8")
    assert M.main(["hsk1-s-001"]) == 0
    said = capsys.readouterr().out
    assert ("1023 今天我回家" in said, "hsk1-s-1001" in said) == (printed, False)


def test_a_sentence_that_is_not_there_cannot_be_named(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    home(tmp_path, monkeypatch)
    with pytest.raises(ValueError, match="no such sentence"):
        M.main(["hsk1-s-002"])


@pytest.mark.parametrize("why", ["waits", "read", "not-played"])
def test_a_sentence_waits_only_while_it_is_played_and_not_read(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch, why: str
) -> None:
    content, out = folders(tmp_path, "001 喝 drop: x\n" + NEW_CUT)
    (out / "hsk1.new.txt").write_text(NEW, encoding="utf-8")
    if why == "read":
        (out / "hsk1.read.json").write_text('{"我 喝 水 | I drink water.": {}}', encoding="utf-8")
    if why == "not-played":
        monkeypatch.setitem(S.FIRST_PLAYED, 1, 2)
    assert len(S.waiting(1, content, out)) == (why == "waits")

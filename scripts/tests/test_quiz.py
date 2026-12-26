"""The Quick Quiz rules of items_check.py (docs/test-me.md §5.6), each broken once in the real
HSK 1 file, and the export that builds it."""

import copy
import json
import re
import shutil
from collections.abc import Callable
from pathlib import Path
from typing import Any, cast

import pytest

import content_check as C
import items_check as I
import quiz_export as Q
import vocab_check as V
import words_export as W

CONTENT = W.ROOT / "data" / "content"
QUIZ = "quiz/hsk1.json"
NAMES = ("exam-formats.json", "words/hsk1.json", "words/hsk2.json", "words/hsk3.json",
         "words/synonyms.json", QUIZ)  # fmt: skip
Doc = dict[str, Any]
SAME = "two options are the same"


@pytest.fixture(scope="module")
def doc() -> Doc:
    loaded: Doc = json.loads((CONTENT / QUIZ).read_text(encoding="utf-8"))
    return loaded


def run(
    tmp_path: Path,
    quiz: Doc,
    cards: Callable[[list[Doc]], None] | None = None,
    name: str = QUIZ,
) -> list[str]:
    names = tuple(dict.fromkeys((*NAMES, name)))
    for copied in names:
        (tmp_path / copied).parent.mkdir(exist_ok=True)
        shutil.copy(CONTENT / copied, tmp_path / copied)
    (tmp_path / name).write_text(Q.render(quiz), encoding="utf-8")
    if cards:
        path = tmp_path / "words" / "hsk1.json"
        listed = json.loads(path.read_text(encoding="utf-8"))
        cards(listed)
        path.write_text(json.dumps(listed, ensure_ascii=False), encoding="utf-8")
    expected = {n: C.size(json.loads((tmp_path / n).read_text("utf-8"))) for n in names}
    return C.check(tmp_path, expected=expected).errors


def item(quiz: Doc, slug: str) -> Doc:
    found: Doc = next(i for i in quiz["items"] if i["itemId"] == f"hsk1-qq-{slug}")
    return found


def stimulus(quiz: Doc, slug: str) -> Doc:
    found: Doc = next(s for s in quiz["stimuli"] if s["stimulusId"] == f"hsk1-qq-{slug}")
    return found


def right(found: Doc) -> Doc:
    picked: Doc = next(o for o in found["options"] if o["key"] == found["answer"]["correctKey"])
    return picked


def wrong(found: Doc) -> Doc:
    picked: Doc = next(o for o in found["options"] if o["key"] != found["answer"]["correctKey"])
    return picked


def on(slug: str, change: Callable[[Doc], object]) -> Callable[[Doc], None]:
    def apply(quiz: Doc) -> None:
        change(item(quiz, slug))

    return apply


MEANING, WORD = "word-meaning-ping2guo3-82f9679c", "meaning-word-fei1ji1-98de673a"
PINYIN, HEARD = "word-pinyin-shu1-4e66", "listen-word-pinyin-zhao3-627e"
BOOK, ORDER, REPLY = "measure-book", "order-mother", "reply-time"
TILES = ["我妈妈", "想", "去医院"]


def all_keys_a(quiz: Doc) -> None:
    for found in quiz["items"]:
        for o in found["options"]:
            if o["key"] == "A":
                o["key"], right(found)["key"] = found["answer"]["correctKey"], "A"
                found["answer"]["correctKey"] = "A"
                break
        found["options"].sort(key=lambda o: o["key"])
        for o in found["options"]:
            if o["key"] == "A":
                o.pop("why", None)
            else:
                o.setdefault("why", "No.")


def synonyms_in_a_gap(quiz: Doc) -> None:
    found = item(quiz, BOOK)
    right(found).update(word="你")
    wrong(found).update(word="您")


def all_tiles_reversed(quiz: Doc) -> None:
    for found in quiz["items"]:
        if found["type"] == "order_words":
            back = found["answer"]["correctOrder"][::-1]
            found["prompt"]["tiles"].sort(key=lambda t: back.index(t["hanzi"]))


def above_the_level(found: Doc) -> None:
    old, new = "想", {"hanzi": "愿意", "pinyin": "yuànyì"}
    next(t for t in found["prompt"]["tiles"] if t["hanzi"] == old).update(new)
    order = found["answer"]["correctOrder"]
    order[order.index(old)] = new["hanzi"]


def same_twice(found: Doc, field: str) -> None:
    first, second = [o for o in found["options"] if o["key"] != found["answer"]["correctKey"]]
    second[field] = first[field]


def asked_twice(slug: str) -> Callable[[Doc], None]:
    def apply(quiz: Doc) -> None:
        again = copy.deepcopy(item(quiz, slug))
        again["itemId"] += "-again"
        if again["stimulusId"]:
            again["stimulusId"] = None
        quiz["items"].append(again)

    return apply


BAD: list[tuple[str, Callable[[Doc], None], str]] = [
    ("no why", on(MEANING, lambda i: wrong(i).pop("why")), "needs why"),
    ("why on the answer", on(MEANING, lambda i: right(i).update(why="No.")), "has no why"),
    ("why without pinyin", on(MEANING, lambda i: wrong(i).update(why="It is 鸡蛋.")),
     "鸡蛋 has no pinyin"),
    ("hard why", on(MEANING, lambda i: wrong(i).update(why="锻炼 (duànliàn).")), "锻炼 is above"),
    ("key letter", all_keys_a, "too often"),
    ("skill of a type", on(PINYIN, lambda i: i.update(skill="reading")), "practises pinyin"),
    ("chip on a quiz type", on(PINYIN, lambda i: i.update(examChip="HSK 1 · Reading 1")),
     "no examChip"),
    ("pinyin shown", on(PINYIN, lambda i: i.update(showPinyin="all")), "showPinyin is none"),
    ("no english", on(WORD, lambda i: i["prompt"].pop("english")), "prompt.english is required"),
    ("english elsewhere", on(MEANING, lambda i: i["prompt"].update(english="x")),
     "prompt.english is for"),
    ("chinese english", on(WORD, lambda i: i["prompt"].update(english="飞机")), "no Chinese"),
    ("meaning with a word", on(MEANING, lambda i: wrong(i).update(word="鸡蛋")),
     "its meaning only"),
    ("meaning in chinese", on(MEANING, lambda i: wrong(i).update(meaning="鸡蛋")),
     "is not Chinese"),
    ("another gloss", on(MEANING, lambda i: right(i).update(meaning="egg")), "the meaning is"),
    ("made-up meaning", on(MEANING, lambda i: wrong(i).update(meaning="zebra")), "of no word"),
    ("synonym meaning", on("word-meaning-pian2yi-4fbf5b9c", lambda i: (
        i["prompt"].update(hanzi="和", tokensWithPinyin=[{"hanzi": "和", "pinyin": "hé"}]),
        i["review"].update(vocabWordId="和|hé"),
        right(i).update(meaning="and, together with"),
        wrong(i).update(meaning="with; to follow"))), "also means 和"),
    ("synonym word", on(WORD, lambda i: (
        i["prompt"].update(english="and, together with"),
        right(i).update(word="和", pinyin="hé"),
        i["review"].update(vocabWordId="和|hé"),
        wrong(i).update(word="跟", pinyin="gēn"))), "could also be the answer"),
    ("same reading", on(WORD, lambda i: wrong(i).update(pinyin="fēijī")), "could also be"),
    ("other english", on(WORD, lambda i: i["prompt"].update(english="train")),
     "prompt.english is airplane"),
    ("no card", on(MEANING, lambda i: i["review"].update(vocabWordId=None)), "names its word card"),
    ("word to retest", on(MEANING, lambda i: i["review"].update(destination="retest")),
     "goes to vocabulary"),
    ("other key pinyin", on(PINYIN, lambda i: right(i).update(pinyin="shú")),
     "right pinyin is shū"),
    ("other word printed", on(PINYIN, lambda i: i["prompt"].update(hanzi="水")),
     "prompt.hanzi is 书"),
    ("not pinyin", on(PINYIN, lambda i: wrong(i).update(pinyin="xyz")), "is not pinyin"),
    ("another reading", on("word-pinyin-che1-8f66", lambda i: wrong(i).update(pinyin="jū")),
     "also a reading of 车"),
    ("sounds the same", on(HEARD, lambda i: wrong(i).update(pinyin="zhǎo")), "sounds like"),
    ("says another word",
     lambda q: stimulus(q, HEARD)["audio"].update(script="早"), "the recording says 找"),
    ("silent", lambda q: stimulus(q, HEARD)["audio"].update(path=None), "no audio"),
    ("two plays", lambda q: stimulus(q, HEARD)["audio"].update(playCount=2), "playCount is 1"),
    ("no printed question", on("heard-dogs", lambda i: i["prompt"].update(
        hanzi=None, tokensWithPinyin=None)), "prompt.hanzi is required"),
    ("measure to retest", on(BOOK, lambda i: i["review"].update(destination="retest")),
     "names the card"),
    ("measure names another", on(BOOK, lambda i: i["review"].update(vocabWordId="书|shū")),
     "names the card"),
    ("gap of no skill", on(BOOK, lambda i: i.update(skill="pinyin")), "reading or grammar"),
    ("grammar to vocabulary", on(REPLY, lambda i: i["review"].update(destination="vocabulary")),
     "goes to retest"),
    ("answer printed", on(BOOK, lambda i: i["prompt"].update(
        hanzi="本____。", tokensWithPinyin=None)), "prints the answer"),
    ("tile missing", on(ORDER, lambda i: i["answer"].update(correctOrder=TILES[:2])),
     "every tile once"),
    ("order twice", on(ORDER, lambda i: i["answer"].update(otherOrders=[TILES])), "listed twice"),
    ("shown solved", on(ORDER, lambda i: i["prompt"]["tiles"].sort(
        key=lambda t: TILES.index(t["hanzi"]))), "already in a right order"),
    ("same tiles", on(ORDER, lambda i: i["prompt"]["tiles"].append(i["prompt"]["tiles"][0])),
     "two tiles"),
    ("four orders", on(ORDER, lambda i: i["answer"].update(otherOrders=[TILES[::-1]] * 3)),
     "is too long"),
    ("tile pinyin", on(ORDER, lambda i: i["prompt"]["tiles"][0].update(pinyin="hǎo")), "pinyin"),
    ("synonym of the answer", synonyms_in_a_gap, "is a synonym of the answer"),
    ("empty why", on(BOOK, lambda i: wrong(i).update(why="。")), "says nothing"),
    ("punctuation tile", on(ORDER, lambda i: i["prompt"]["tiles"][0].update(hanzi="，")),
     "only punctuation"),
    ("another meaning", on(WORD, lambda i: wrong(i).update(meaning="a thing")),
     "is not the meaning of"),
    ("tiles reversed", all_tiles_reversed, "mixed the same way"),
    ("another word printed", on(MEANING, lambda i: i["prompt"].update(hanzi="鸡蛋")),
     "prompt.hanzi is 苹果"),
    ("another right word", on(WORD, lambda i: right(i).update(word="火车")),
     "the right word is"),
    ("order above the level", on(ORDER, above_the_level), "above HSK 1"),
    ("no grammar point", on(ORDER, lambda i: i.update(grammarId=None)), "names its grammarId"),
    ("two meanings the same", on(MEANING, lambda i: same_twice(i, "meaning")), SAME),
    ("two readings the same", on(PINYIN, lambda i: same_twice(i, "pinyin")), SAME),
    ("meanings asked twice", asked_twice(MEANING), "the same question as"),
    ("readings asked twice", asked_twice(PINYIN), "the same question as"),
    ("a capital", on(PINYIN, lambda i: wrong(i).update(pinyin="Shú")), "not capitalised like"),
    ("meaning not the card's", on(BOOK, lambda i: wrong(i).update(meaning="zebra")),
     "is not the meaning of"),
    ("reading not the card's", on(BOOK, lambda i: wrong(i).update(pinyin="kuǎi")),
     "is not how a card reads"),
    ("order elsewhere", on(BOOK, lambda i: i["answer"].update(otherOrders=[])), "no otherOrders"),
]  # fmt: skip


def test_the_exported_file_passes(tmp_path: Path, doc: Doc) -> None:
    assert run(tmp_path, doc) == []


@pytest.mark.parametrize("change,message", [b[1:] for b in BAD], ids=[b[0] for b in BAD])
def test_a_broken_quiz_fails(
    tmp_path: Path, doc: Doc, change: Callable[[Doc], None], message: str
) -> None:
    quiz = copy.deepcopy(doc)
    change(quiz)
    errors = run(tmp_path, quiz)
    assert any(message in e for e in errors), errors


@pytest.mark.parametrize("skill", I.SKILLS[1])
def test_a_level_needs_enough_of_each_skill(tmp_path: Path, doc: Doc, skill: str) -> None:
    quiz = copy.deepcopy(doc)
    of_skill = [i for i in quiz["items"] if i["skill"] == skill]
    for dropped in of_skill[I.MIN_PER_SKILL - 1 :]:
        quiz["items"].remove(dropped)
    used = {i["stimulusId"] for i in quiz["items"]}
    quiz["stimuli"] = [s for s in quiz["stimuli"] if s["stimulusId"] in used]
    errors = run(tmp_path, quiz)
    assert any(f"{I.MIN_PER_SKILL - 1} {skill} questions" in e for e in errors), errors


def guessed(items: list[Doc], rank: Callable[[list[str], int], int], best: Any) -> float:
    """The share a learner gets who picks by looks alone; a tie is a guess among the tied."""
    total = 0.0
    for found in items:
        said = [o["word"] or o["pinyin"] or o["meaning"] for o in found["options"]]
        ranks = [rank(said, n) for n in range(len(said))]
        picked = [
            o["key"] for o, r in zip(found["options"], ranks, strict=True) if r == best(ranks)
        ]
        total += (found["answer"]["correctKey"] in picked) / len(picked)
    return total / len(items)


def unlike(said: list[str], n: int) -> int:
    return sum(Q.apart(said[n], other) for other in said)


def length(said: list[str], n: int) -> int:
    return len(said[n])


@pytest.mark.parametrize(
    "rank,best",
    [(unlike, min), (unlike, max), (length, max), (length, min)],
    ids=["the middle one", "the odd one", "the longest", "the shortest"],
)
@pytest.mark.parametrize("level", Q.LEVELS)
def test_looks_alone_do_no_better_than_chance(
    level: int, rank: Callable[[list[str], int], int], best: Any
) -> None:
    doc = json.loads((CONTENT / "quiz" / f"hsk{level}.json").read_text(encoding="utf-8"))
    choices = [i for i in doc["items"] if i["options"]]
    assert guessed(choices, rank, best) < 0.45
    readings = [i for i in choices if i["type"].endswith("word_pinyin")]
    # nor much worse: a rule that is nearly always wrong rules an option out
    if readings:  # HSK 3 practises no pinyin
        assert 0.2 < guessed(readings, rank, best) < 0.45


def test_a_distractor_with_the_same_gloss_fails(tmp_path: Path, doc: Doc) -> None:
    # no two HSK 1 words share a gloss, so the card list is changed to hold such a pair
    quiz = copy.deepcopy(doc)
    found = item(quiz, WORD)
    other = wrong(found)
    other["meaning"] = right(found)["meaning"]

    def share(cards: list[Doc]) -> None:
        next(c for c in cards if c["word"] == other["word"])["gloss"] = other["meaning"]

    errors = run(tmp_path, quiz, share)
    assert any("means the same as" in e for e in errors), errors


def test_the_card_reading_counts_without_the_dictionaries(
    tmp_path: Path, doc: Doc, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setattr(I, "_readings", lambda word: set())
    quiz = copy.deepcopy(doc)
    found = item(quiz, PINYIN)
    wrong(found)["pinyin"] = right(found)["pinyin"]
    errors = run(tmp_path, quiz)
    assert any("is also a reading of" in e for e in errors), errors


@pytest.mark.parametrize("source", ["characters", "words"])
def test_each_dictionary_gives_readings(source: str, monkeypatch: pytest.MonkeyPatch) -> None:
    if source == "characters":
        monkeypatch.setitem(V.CHARS, "啊", (1, {"á"}))
    else:
        monkeypatch.setattr(V, "readings_for", lambda word: [["á"]])
    assert "á" in I._readings("啊")


@pytest.mark.parametrize(
    "word,spelt,said",
    [("看一看", "kàn yi kàn", "kàn yī kàn"), ("差不多", "chàbuduō", "chàbùduō"),
     ("一点儿", "yīdiǎnr", "yìdiǎnr"), ("一下", "yīxià", "yíxià"), ("一半", "yībàn", "yíbàn"),
     ("不客气", "bù kèqi", "bú kèqi"), ("不要", "bùyào", "búyào")],
)  # fmt: skip
def test_one_and_not_read_the_same_in_either_tone(word: str, spelt: str, said: str) -> None:
    assert I._reading(word, spelt) == I._reading(word, said)
    assert I._sounds(word, spelt) == I._sounds(word, said)
    offered = [w for w, _ in Q.variants(word, said, heard=False, turn=0)]
    assert all(I._reading(word, w) != I._reading(word, said) for w in offered)


@pytest.mark.parametrize("turn", range(len(Q.SHAPES)))
def test_a_wrong_reading_keeps_the_capital(turn: int) -> None:
    for word, pinyin in (("中文", "Zhōngwén"), ("中国", "Zhōngguó"), ("汉语", "Hànyǔ")):
        offered = [w for w, _ in Q.variants(word, pinyin, heard=False, turn=turn)]
        assert all(w[0].isupper() for w in offered), offered


def test_homophones_get_their_own_ids() -> None:
    quiz = Q.Level(1, W.build(), {})
    for card in ("他|tā", "她|tā"):
        quiz.word_question("read_meaning_word", [card, "你|nǐ", "我|wǒ"])
    assert len({i["itemId"] for i in quiz.items}) == 2


def test_a_why_names_no_reading_the_learner_cannot_see() -> None:
    for level in Q.build().values():
        for found in level["items"]:
            if not found["type"].endswith("word_pinyin"):
                continue
            seen = " ".join(o["pinyin"] for o in found["options"])
            for o in found["options"]:
                said = o.get("why", "").partition("): ")[2]
                named = [w for w in re.findall(r"\w+", said) if any(V.syl(c)[1] for c in w)]
                assert all(w in seen for w in named), (found["itemId"], o["why"])


@pytest.mark.parametrize("turn", range(len(Q.SHAPES)))
def test_a_word_with_a_u_umlaut_gets_wrong_readings(turn: int) -> None:
    # V.syl writes ü as v, and the wrong readings must be written with ü again
    for word, pinyin in (("女儿", "nǚ'ér"), ("女", "nǚ"), ("绿色", "lǜsè"), ("旅游", "lǚyóu")):
        offered = [w for w, _ in Q.variants(word, pinyin, heard=False, turn=turn)]
        assert not any("v" in w for w in offered), offered
    assert Q.toned(V.syl("nǚ")[0], 3) == "nǚ"


def test_a_heard_word_is_offered_no_reading_that_sounds_like_it(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    near = [("níhǎo", 0, "nǐ", "x"), ("nīhǎo", 0, "nǐ", "x")]
    monkeypatch.setattr(Q, "changes", lambda said: near if said == "nǐhǎo" else [])
    assert len(Q.variants("你好", "nǐhǎo", heard=False, turn=0)) == 2
    with pytest.raises(ValueError, match="no two wrong readings"):
        Q.variants("你好", "nǐhǎo", heard=True, turn=0)


def test_a_word_with_two_cards_is_not_asked_by_ear() -> None:
    quiz = Q.Level(2, W.build(), {})
    quiz.words["药"] *= 2  # no HSK 1-2 word has two cards yet, so one is given a second
    with pytest.raises(ValueError, match="two cards"):
        quiz.word_question("listen_word_pinyin", ["药|yào"])


def test_two_cards_of_one_reading_get_their_own_ids() -> None:
    quiz = Q.Level(3, W.build(), {})
    for card in ("站|zhàn", "站|zhàn@3"):
        quiz.word_question("read_meaning_word", [card, "你|nǐ", "我|wǒ"])
    assert len({i["itemId"] for i in quiz.items}) == 2


def test_a_source_entry_that_is_no_card_id_says_what_to_write() -> None:
    with pytest.raises(ValueError, match="write 女儿"):
        Q.Level(1, W.build(), {}).word_question("read_word_pinyin", ["女儿"])


class Said:
    def __init__(self) -> None:
        self.errors: list[str] = []

    def need(self, ok: bool, message: str) -> None:
        if not ok:
            self.errors.append(message)


def ordered(*shown: str) -> list[Doc]:
    """Word-order items whose right order is 012, each shown in the given order."""
    return [
        {"prompt": {"tiles": [{"hanzi": t} for t in s]}, "answer": {"correctOrder": list("012")}}
        for s in shown
    ]


@pytest.mark.parametrize(
    "shown,ok",
    [
        (("120", "120", "120"), False),  # one pattern throughout, not the reverse
        (("120", "201", "102"), True),
        (("120",) * 4 + ("201",), True),  # under six, only "all of them" counts
        (("120",) * 4 + ("201", "102"), False),  # from six, more than half
        (("120",) * 3 + ("201", "102", "021"), True),
    ],
)
def test_the_tiles_are_not_mixed_one_way(shown: tuple[str, ...], ok: bool) -> None:
    said = Said()
    I._shuffled(cast(C.Checker, said), ordered(*shown))
    assert (not said.errors) == ok, said.errors


def test_the_file_is_what_the_export_builds() -> None:
    built = Q.build()
    for level, found in built.items():
        path = CONTENT / "quiz" / f"hsk{level}.json"
        assert path.read_bytes() == Q.render(found).encode("utf-8")
    ids = [i["itemId"] for found in built.values() for i in found["items"]]
    assert W.released_errors(ids, W.lines(Q.REVIEWED / "released_ids.txt"), "quiz") == []


@pytest.mark.parametrize(("base", "tone", "said"), [
    ("shu", 1, "shū"), ("shui", 3, "shuǐ"), ("liu", 4, "liù"), ("gou", 3, "gǒu"),
    ("xue", 2, "xué"), ("lv", 4, "lǜ"), ("nv", 3, "nǚ"), ("ma", 0, "ma"),
])  # fmt: skip
def test_tone_marks(base: str, tone: int, said: str) -> None:
    assert Q.toned(base, tone) == said


def test_a_wrong_reading_never_sounds_right_or_reads_the_word() -> None:
    # 你好 is said níhǎo: that spelling is no wrong option when the word is heard
    assert I._sounds("你好", "níhǎo") == I._sounds("你好", "nǐhǎo")
    for wrong_reading, why in Q.variants("车", "chē", heard=True, turn=0):
        assert wrong_reading not in ("chē", "jū") and why.startswith("车 (chē): chē ")


def test_hsk2_hears_a_question_as_listening_3(tmp_path: Path) -> None:
    """docs/test-me.md §5.6: the HSK 2 exam has no such question, so a quiz files it under
    Listening 3 with no examChip."""
    quiz = json.loads((CONTENT / "quiz/hsk2.json").read_text(encoding="utf-8"))
    asked = [i for i in quiz["items"] if i["type"] == "listen_q_reply"]
    assert asked and {i["part"] for i in asked} == {"L3"}
    assert run(tmp_path, quiz, name="quiz/hsk2.json") == []
    asked[0]["examChip"] = "HSK 2 · Listening 3"
    errors = run(tmp_path, quiz, name="quiz/hsk2.json")
    assert any("no examChip" in e for e in errors), errors


def test_x_stands_only_for_the_meaning_on_a_card() -> None:
    level = Q.Level(2, W.build(), W.clips())
    with pytest.raises(ValueError, match="has no card"):
        level.listed("打球", "dǎqiú", "x")

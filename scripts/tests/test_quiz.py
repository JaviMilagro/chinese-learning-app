"""The Quick Quiz rules of items_check.py (docs/test-me.md §5.6), each broken once in the real
HSK 1 file, and the export that builds it."""

import copy
import json
import shutil
from collections.abc import Callable
from pathlib import Path
from typing import Any

import pytest

import content_check as C
import items_check as I
import quiz_export as Q
import words_export as W

CONTENT = W.ROOT / "data" / "content"
QUIZ = "quiz/hsk1.json"
NAMES = ("exam-formats.json", "words/hsk1.json", "words/hsk2.json", "words/hsk3.json",
         "words/synonyms.json", QUIZ)  # fmt: skip
Doc = dict[str, Any]


@pytest.fixture(scope="module")
def doc() -> Doc:
    loaded: Doc = json.loads((CONTENT / QUIZ).read_text(encoding="utf-8"))
    return loaded


def run(tmp_path: Path, quiz: Doc) -> list[str]:
    for name in NAMES:
        (tmp_path / name).parent.mkdir(exist_ok=True)
        shutil.copy(CONTENT / name, tmp_path / name)
    (tmp_path / QUIZ).write_text(Q.render(quiz), encoding="utf-8")
    expected = {n: C.size(json.loads((tmp_path / n).read_text("utf-8"))) for n in NAMES}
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


MEANING, WORD = "word-meaning-ping2guo3", "meaning-word-fei1ji1"
PINYIN, HEARD = "word-pinyin-shu1", "listen-word-pinyin-zhao3"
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
    ("synonym meaning", on("word-meaning-pian2yi", lambda i: (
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
    ("another reading", on("word-pinyin-che1", lambda i: wrong(i).update(pinyin="jū")),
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
def test_looks_alone_do_no_better_than_chance(
    doc: Doc, rank: Callable[[list[str], int], int], best: Any
) -> None:
    choices = [i for i in doc["items"] if i["options"]]
    assert guessed(choices, rank, best) < 0.45
    readings = [i for i in choices if i["type"].endswith("word_pinyin")]
    # nor much worse: a rule that is nearly always wrong rules an option out
    assert 0.2 < guessed(readings, rank, best) < 0.45


def test_the_file_is_what_the_export_builds() -> None:
    built = Q.build()
    for level, found in built.items():
        path = CONTENT / "quiz" / f"hsk{level}.json"
        assert path.read_bytes() == Q.render(found).encode("utf-8")
    ids = [i["itemId"] for found in built.values() for i in found["items"]]
    assert W.released_errors(ids, W.lines(Q.REVIEWED / "released_ids.txt"), "quiz") == []


@pytest.mark.parametrize(("base", "tone", "said"), [
    ("shu", 1, "shū"), ("shui", 3, "shuǐ"), ("liu", 4, "liù"), ("gou", 3, "gǒu"),
    ("xue", 2, "xué"), ("lü", 4, "lǜ"), ("ma", 0, "ma"),
])  # fmt: skip
def test_tone_marks(base: str, tone: int, said: str) -> None:
    assert Q.toned(base, tone) == said


def test_a_wrong_reading_never_sounds_right_or_reads_the_word() -> None:
    # 你好 is said níhǎo: that spelling is no wrong option when the word is heard
    assert I._sounds("níhǎo") == I._sounds("nǐhǎo")
    for wrong_reading, why in Q.variants("车", "chē", heard=True, turn=0):
        assert wrong_reading not in ("chē", "jū") and why.startswith("车 (chē): chē ")

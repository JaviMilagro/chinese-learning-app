"""The quiz and mock rules of items_check.py, one broken example each.

Docs: docs/test-me.md §2, §3.2 and §5, docs/hsk-exam-format.md §12.3, docs/contracts/content.md.
"""

import copy
import json
import re
from collections.abc import Callable
from pathlib import Path
from typing import Any

import pytest
from test_content_check import GOOD, build

import content_check as C

PICTURES = [f"p{n}.webp" for n in range(1, 7)]
MOCK, MINI, QUIZ = "exams/hsk2-full-1.json", "exams/hsk2-mini-1.json", "quiz/hsk3.json"
# the parts of the small HSK 2 forms: a bank part has five items, three in the mini mock
PARTS = {"L1": "listen_pic_choice", "L2": "listen_pic_match", "L3": "listen_text_choice",
         "R1": "read_pic_match", "R2": "read_word_bank", "R3": "read_reply_match",
         "R4": "read_star_mcq", "W1": "write_component", "W2": "write_char_pinyin"}  # fmt: skip
BANKS = ("L2", "R1", "R2", "R3", "W1")
SECTION = {"L": "listening", "R": "reading", "W": "writing"}


def tokens(*pairs: str) -> list[dict[str, str]]:
    return [{"hanzi": h, "pinyin": p} for h, p in (pair.split(":") for pair in pairs)]


def audio(script: str = "我喝茶。") -> dict[str, Any]:
    return {"path": "w.mp4", "script": script, "introScript": None, "playCount": 2,
            "pauseBetweenPlaysSec": 3, "durationSec": None, "voices": ["yun"]}  # fmt: skip


def option(key: str, word: str, pinyin: str) -> dict[str, Any]:
    return {"key": key, "word": word, "pinyin": pinyin, "meaning": "x"}


DRINKS = [option("A", "茶", "chá"), option("B", "水", "shuǐ"), option("C", "米饭", "mǐfàn")]
PICTURE_OPTIONS = [
    {"key": k, "word": None, "pinyin": None, "meaning": None, "image": i}
    for k, i in zip("ABC", PICTURES, strict=False)
]


def item(item_id: str, number: int, part: str, kind: str, **over: Any) -> dict[str, Any]:
    base: dict[str, Any] = {
        "itemId": item_id, "stimulusId": None, "itemNumber": number, "level": 2, "mode": "mock",
        "section": SECTION[part[0]], "part": part, "type": kind, "grammarId": "G2-001",
        "showPinyin": "all",
        "prompt": {"hanzi": None, "tokensWithPinyin": None, "gapPinyin": None, "givenWord": None,
                   "image": None, "minChars": None},
        "options": [],
        "answer": {"correctKey": None, "correctOrder": None, "targetChar": None,
                   "strokeDataRef": None},
        "review": {"destination": "retest", "vocabWordId": None, "targetChar": None,
                   "grammarId": None, "transcriptPinyin": None, "oneLineExplanation": None},
    }  # fmt: skip
    prompt = over.pop("prompt", {})
    base["prompt"].update(prompt)
    answer = over.pop("answer", {})
    base["answer"].update(answer)
    return {**base, **over}


def stimulus(stimulus_id: str, part: str, kind: str, **over: Any) -> dict[str, Any]:
    return {"stimulusId": stimulus_id, "level": 2, "section": SECTION[part[0]], "part": part,
            "kind": kind, "audio": None, "passage": None, "bank": None, "mediaAssets": [],
            **over}  # fmt: skip


def entries(part: str, size: int) -> list[dict[str, Any]]:
    """A bank of `size` entries, the last one spare."""
    content: list[dict[str, Any]]
    if part in ("L2", "R1"):
        content = [{"image": image} for image in PICTURES]
    elif part == "R3":
        said = ["茶:chá", "水:shuǐ", "米饭:mǐfàn", "咖啡:kāfēi", "你好:nǐhǎo", "学校:xuéxiào"]
        content = [{"tokensWithPinyin": tokens(s)} for s in said]
    elif part == "R2":
        said = ["茶:chá", "水:shuǐ", "米饭:mǐfàn", "咖啡:kāfēi", "跑步:pǎobù", "游泳:yóuyǒng"]
        content = [{"word": s.split(":")[0], "tokensWithPinyin": tokens(s)} for s in said]
    else:
        content = [{"word": w} for w in "爫友冖女口日"]
    return [
        {"letter": letter, "isSpare": n == size - 1, **content[n]}
        for n, letter in enumerate("ABCDEF"[:size])
    ]


def part_of(form: str, part: str, first: int, count: int) -> tuple[list[Any], list[Any]]:
    """The stimuli and items of one part of a mock form."""
    kind, sid = PARTS[part], f"{form}/{part}/s1"
    stimuli: list[Any] = []
    items = []
    if part in BANKS:
        size = 6 if count == 5 else 4
        stimuli = [stimulus(sid, part, {"L2": "bank_pictures", "R1": "bank_pictures",
                                        "R3": "bank_replies"}.get(part, "bank_words"),
                            bank=entries(part, size))]  # fmt: skip
    elif part in ("L1", "L3"):
        stimuli = [stimulus(sid, part, "audio_sentence", audio=audio())]
    elif part == "R4":
        passage = {
            "hanzi": "我喝茶。",
            "tokensWithPinyin": tokens("我:wǒ", "喝:hē", "茶:chá", "。:"),
        }
        passage["tokensWithPinyin"][-1]["pinyin"] = None  # type: ignore[index]
        stimuli = [stimulus(sid, part, "reading_passage", passage=passage)]
    for n in range(count):
        over: dict[str, Any] = {"stimulusId": sid if stimuli else None}
        if part in ("L1", "L3", "R4"):
            over["options"] = copy.deepcopy(PICTURE_OPTIONS if part == "L1" else DRINKS)
            over["answer"] = {"correctKey": "A"}
        if part in BANKS:
            over["answer"] = {"correctKey": "ABCDEF"[n]}
        if part in ("L1", "L2"):
            over["showPinyin"] = "none"
        if part in ("L2", "L3"):
            over["audio"] = audio("喝茶")
        if part in ("R1", "R2", "R3", "R4"):
            over["prompt"] = {"hanzi": "你好！", "tokensWithPinyin": tokens("你好:nǐhǎo")}
        if part == "W1":
            over["prompt"] = {"image": PICTURES[0], "gapPinyin": "ài"}
            over["answer"]["targetChar"] = "爱"
        if part == "W2":
            over["prompt"] = {"hanzi": "我____喝茶。", "gapPinyin": "ài",
                              "tokensWithPinyin": tokens("我:wǒ", "喝茶:hēchá")}  # fmt: skip
            over["answer"] = {"targetChar": "爱", "strokeDataRef": "爱"}
        items.append(item(f"{form}/{part}/{n + 1}", first + n, part, kind, **over))
    return stimuli, items


def mock(form: str) -> dict[str, Any]:
    length = form.split("-")[1]
    doc: dict[str, Any] = {"formId": form, "level": 2, "length": length, "stimuli": [], "items": []}
    for part in PARTS:
        count = (5 if length == "full" else 3) if part in BANKS else 1
        stimuli, items = part_of(form, part, len(doc["items"]) + 1, count)
        doc["stimuli"] += stimuli
        doc["items"] += items
    return doc


def formats() -> dict[str, Any]:
    doc: dict[str, Any] = copy.deepcopy(GOOD["exam-formats.json"])
    for key, count in (("sections", 5), ("miniSections", 3)):
        doc["levels"][1][key] = [
            {"id": s, "minutes": 1,
             "parts": [{"id": p, "items": count if p in BANKS else 1} for p in PARTS if p[0] == s]}
            for s in "LRW"
        ]  # fmt: skip
    return doc


def spec_example(section: str) -> Any:
    """The JSON example of docs/test-me.md, with the changes docs/contracts/content.md makes."""
    text = (C.ROOT / "docs" / "test-me.md").read_text(encoding="utf-8")
    block = re.search(rf"### {section}.*?```json\n(.*?)```", text, re.S)
    assert block
    doc = json.loads(block[1])
    if "audio" in doc:
        doc["stimulusId"] = "hsk4-full-1/L2/s7"
        doc["audio"]["path"] = "mock/w.mp4"
        del doc["audio"]["assetId"]
    else:
        doc["prompt"]["image"] = doc["prompt"].pop("imageAssetId")
    return doc


def quiz() -> dict[str, Any]:
    """The item of docs/test-me.md §5.2 and a photo task, as a quiz file."""
    example = {**spec_example("5.2"), "skill": "grammar"}
    photo = item(
        "hsk3-qq-photo", 5, "W2", "write_photo_sentence", level=3, mode="quick_quiz",
        skill="chars", showPinyin="none", grammarId="G3-029",
        prompt={"image": PICTURES[0], "givenWord": "锻炼"},
    )  # fmt: skip
    return {"stimuli": [], "items": [example, photo]}


def docs() -> dict[str, Any]:
    good: dict[str, Any] = copy.deepcopy(GOOD)
    good |= {
        "exam-formats.json": formats(),
        MOCK: mock("hsk2-full-1"),
        MINI: mock("hsk2-mini-1"),
        QUIZ: quiz(),
    }
    return good


def run(tmp_path: Path, files: dict[str, Any]) -> list[str]:
    content = build(tmp_path, files)
    for name in PICTURES:
        (tmp_path / "assets" / "images" / name).write_bytes(b"")
    lists: C.Lists = {n: {} for n in range(1, 8)} | {1: {("喝", "hē"): [], ("茶", "chá"): []}}
    expected = {n: C.size(d) for n, d in files.items()}
    return C.check(content, tmp_path / "assets", expected, lists).errors


def test_good_quiz_and_mock_files_pass(tmp_path: Path) -> None:
    assert run(tmp_path, docs()) == []


@pytest.mark.parametrize("name,section", [("stimulus", "5.1"), ("item", "5.2")])
def test_the_spec_examples_match_the_schemas(name: str, section: str) -> None:
    validator = C.schema_validator("test-items").evolve(
        schema={"$ref": f"test-items.schema.json#/$defs/{name}"}
    )
    assert [e.message for e in validator.iter_errors(spec_example(section))] == []


Change = Callable[[dict[str, Any]], None]


def edit(file: str, *path: str | int, value: Any) -> Change:
    def change(files: dict[str, Any]) -> None:
        node = files[file]
        for key in path[:-1]:
            node = node[key]
        node[path[-1]] = value

    return change


def mock_item(part: str, *path: str | int, value: Any, file: str = MOCK, n: int = 1) -> Change:
    def change(files: dict[str, Any]) -> None:
        found = [i for i in files[file]["items"] if i["part"] == part][n - 1]
        edit("_", *path, value=value)({"_": found})

    return change


def mock_stim(part: str, *path: str | int, value: Any, file: str = MOCK) -> Change:
    def change(files: dict[str, Any]) -> None:
        found = next(s for s in files[file]["stimuli"] if s["part"] == part)
        edit("_", *path, value=value)({"_": found})

    return change


def both(*changes: Change) -> Change:
    def change(files: dict[str, Any]) -> None:
        for each in changes:
            each(files)

    return change


def extra(file: str, key: str, value: Any) -> Change:
    return lambda files: files[file][key].append(value)


def without(file: str, key: str, index: int) -> Change:
    def change(files: dict[str, Any]) -> None:
        del files[file][key][index]

    return change


ORPHAN = stimulus("hsk2-full-1/L3/s9", "L3", "audio_sentence", audio=audio())
NO_SPARE = [{**e, "isSpare": False} for e in entries("R1", 6)]
TWO_SPARES = [{**e, "isSpare": n >= 4} for n, e in enumerate(entries("R1", 6))]
REPEATED = [{**e, "letter": "A"} for e in entries("R1", 6)]
TWICE = "two options are the same"
BAD: list[tuple[str, Change, str]] = [
    # content.md "Quiz and exam items": ids, counts and a complete form
    ("form id", edit(MOCK, "formId", value="hsk2-full-2"), "formId differs"),
    ("form length", edit(MOCK, "length", value="mini"), "formId, level and length"),
    ("part count", without(MOCK, "items", 0), "exam-formats.json says"),
    ("item number", mock_item("R1", "itemNumber", value=1), "same itemNumber"),
    ("item id", mock_item("R1", "itemId", value="hsk2-full-1/R2/9"), "id must start with"),
    ("item twice", mock_item("R1", "itemId", value="hsk2-full-1/R1/2"), "duplicate item id"),
    ("item level", mock_item("R1", "level", value=1), "level or mode"),
    ("item mode", mock_item("R1", "mode", value="quick_quiz"), "level or mode"),
    ("stimulus id", mock_stim("R1", "level", value=1), "id or level"),
    ("stimulus twice", extra(MOCK, "stimuli", ORPHAN | {"stimulusId": "hsk2-full-1/L3/s1"}),
     "duplicate stimulus id"),
    ("orphan", extra(MOCK, "stimuli", ORPHAN), "no item uses"),
    ("skill in a mock", mock_item("R1", "skill", value="reading"), "skill is for quizzes"),
    # shapes: docs/test-me.md §3.2
    ("unknown type", mock_item("R1", "type", value="foo_bar"), "is not one of"),
    ("type of part", mock_item("R4", "type", value="read_word_bank"), "has no read_word_bank"),
    ("section", mock_item("R4", "section", value="writing"), "is not writing"),
    ("quiz type in a mock", mock_item("R4", "type", value="read_connector_gap"), "not an exam"),
    ("no stimulus", mock_item("L1", "stimulusId", value=None), "needs a stimulus"),
    ("wrong stimulus kind", mock_stim("L1", "kind", value="audio_dialogue"), "needs a stimulus"),
    ("stimulus of no use", mock_item("W2", "stimulusId", value="hsk2-full-1/R4/s1"),
     "has no stimulus"),
    ("stimulus of a part", mock_item("R4", "stimulusId", value="hsk2-full-1/R1/s1"),
     "of another part"),
    ("audio and bank", mock_stim("R1", "audio", value=audio()), "holds bank only"),
    ("no passage", mock_stim("R4", "passage", value=None), "holds passage only"),
    ("own audio missing", mock_item("L2", "audio", value=None), "is not of type"),
    ("no own audio", both(mock_item("L1", "audio", value=audio())), "own audio is for"),
    # audio: content.md and docs/test-me.md §6
    ("silent stimulus", mock_stim("L1", "audio", "path", value=None), "no audio"),
    ("silent item", mock_item("L2", "audio", "path", value=None), "no audio"),
    ("plays", mock_stim("L1", "audio", "playCount", value=1), "playCount is 2"),
    ("wrong recording", mock_stim("L1", "audio", "script", value="我喝水。"), "does not say"),
    ("digits in a script", mock_item("L2", "audio", "script", value="喝2茶"), "numbers"),
    # pinyin by level: docs/hsk-exam-format.md §12.3 rule 3
    ("pinyin off", mock_item("R1", "showPinyin", value="none"), "showPinyin is all"),
    ("pinyin on a picture", mock_item("L1", "showPinyin", value="all"), "showPinyin is none"),
    ("no tokens", mock_item("R1", "prompt", "tokensWithPinyin", value=None), "is needed where"),
    ("other tokens", mock_item("R1", "prompt", "tokensWithPinyin", value=tokens("好:hǎo")),
     "do not spell"),
    ("token pinyin", mock_item("R1", "prompt", "tokensWithPinyin", 0, "pinyin", value="nihao"),
     "pinyin"),
    ("token without", mock_item("R1", "prompt", "tokensWithPinyin", 0, "pinyin", value=None),
     "no pinyin over 你好"),
    ("passage tokens", mock_stim("R4", "passage", "tokensWithPinyin", value=None),
     "is needed where"),
    # docs/test-me.md §5.2: each type has its fields
    ("missing field", mock_item("W1", "prompt", "image", value=None), "prompt.image"),
    ("missing gap", mock_item("W2", "prompt", "gapPinyin", value=None), "prompt.gapPinyin"),
    ("extra field", mock_item("R1", "prompt", "givenWord", value="喝"), "prompt.givenWord"),
    # one right answer: docs/test-me.md §5.1 and docs/hsk-exam-format.md §12.3 rules 5 and 6
    ("two options", mock_item("R4", "options", value=DRINKS[:2]), "A, B and C"),
    ("repeated key", mock_item("R4", "options", 1, "key", value="A"), "A, B and C"),
    ("no answer", mock_item("R4", "answer", "correctKey", value=None), "no option None"),
    ("same option", mock_item("R4", "options", 1, "word", value="茶"), TWICE),
    ("same picture", mock_item("L1", "options", 1, "image", value="p1.webp"), TWICE),
    ("picture with words", mock_item("L1", "options", 0, "word", value="茶"), "a picture only"),
    ("option without pinyin", mock_item("R4", "options", 0, "pinyin", value=None), "needs word"),
    ("option tone", mock_item("R4", "options", 0, "pinyin", value="chā"), "pinyin chā"),
    ("options on a bank", mock_item("R1", "options", value=DRINKS), "letter of its bank"),
    ("no bank letter", mock_item("R1", "answer", "correctKey", value=None), "letter of its bank"),
    ("options on a character", mock_item("W2", "answer", "correctKey", value="A"),
     "no options and no correctKey"),
    ("an order", mock_item("R4", "answer", "correctOrder", value=["茶"]), "no correctOrder"),
    ("letters", mock_stim("R1", "bank", value=REPEATED), "letters run A, B, C"),
    ("short bank", mock_stim("R1", "bank", value=entries("R1", 4)), "bank has 6"),
    ("long mini bank", mock_stim("R1", "bank", value=entries("R1", 6), file=MINI), "bank has 4"),
    ("no spare", mock_stim("R1", "bank", value=NO_SPARE), "0 spare"),
    ("two spares", mock_stim("R1", "bank", value=TWO_SPARES), "2 spare"),
    ("spare answer", mock_item("R1", "answer", "correctKey", value="F"), "never the spare"),
    ("answer twice", mock_item("R1", "answer", "correctKey", value="B"), "its own letter"),
    ("letter not asked", both(without(MINI, "items", 3),
                              mock_stim("R1", "bank", value=entries("R1", 4), file=MINI)),
     "items for 3 letters"),
    ("picture entry", mock_stim("R1", "bank", 0, value={"letter": "A", "isSpare": False,
                                                        "word": "茶"}), "is its image"),
    ("word entry", mock_stim("R2", "bank", 0, "image", value="p1.webp"), "is its word"),
    ("same entry", mock_stim("R1", "bank", 1, "image", value="p1.webp"), "two entries"),
    ("component", mock_stim("W1", "bank", 0, "word", value="朋友"), "one character"),
    ("bank pinyin", mock_stim("R2", "bank", 0, "tokensWithPinyin", value=None),
     "is needed where"),
    # docs/contracts/content.md rule 3 and docs/test-me.md §5.5 rule 1: every Chinese field
    ("hard script", mock_stim("L1", "audio", "script", value="锻炼"), "锻炼 is above"),
    ("digits in a passage", mock_stim("R4", "passage", "hanzi", value="我喝茶2。"), "numbers"),
    ("digits in a prompt", mock_item("R1", "prompt", "hanzi", value="你好2！"), "numbers"),
    ("digits in an entry", mock_stim("R2", "bank", 0, "word", value="茶2"), "numbers"),
    ("digits in an option", mock_item("R4", "options", 0, "word", value="茶2"), "numbers"),
    # character items: docs/test-me.md §5.5 rules 2 and 3
    ("no target", mock_item("W1", "answer", "targetChar", value=None), "targetChar is"),
    ("target on reading", mock_item("R1", "answer", "targetChar", value="爱"), "targetChar is"),
    ("strokes ref", mock_item("W2", "answer", "strokeDataRef", value="nope"), "strokeDataRef is"),
    ("strokes on reading", mock_item("R1", "answer", "strokeDataRef", value="爱"),
     "strokeDataRef is None"),
    ("not handwritten", mock_item("W2", "answer", "targetChar", value="安"), "not written by"),
    ("gap reads another", mock_item("W2", "prompt", "gapPinyin", value="hē"), "pinyin hē"),
    # the level: docs/test-me.md §5.5 rules 1, 2, 4 and 5
    ("hard prompt", mock_item("W2", "prompt", "hanzi", value="我____锻炼。"), "锻炼 is above"),
    ("hard passage", mock_stim("R4", "passage", "hanzi", value="锻炼"), "锻炼 is above"),
    ("hard entry", mock_stim("R2", "bank", 0, "word", value="锻炼"), "锻炼 is above"),
    ("nothing of the level", mock_item("R4", "grammarId", value=None), "nothing from HSK 2"),
    ("later grammar", mock_item("R4", "grammarId", value="G3-029"), "not grammar of"),
    ("chinese alone", mock_item("R4", "review", "oneLineExplanation",
                                value="学校 means school."), "学校 has no pinyin"),
    ("no tone marks", mock_item("R4", "review", "oneLineExplanation",
                                value="学校 (xuexiao) means school."), "pinyin"),
    # docs/test-me.md §3.1 and §5.2: the chip of an exam-shaped quiz question
    ("chip", edit(QUIZ, "items", 0, "examChip", value="HSK 3 · Reading 1"), "examChip is"),
    ("chip in a mock", mock_item("R4", "examChip", value="HSK 2 · Reading 4"), "in a quiz"),
    ("quiz id", edit(QUIZ, "items", 0, "itemId", value="hsk2-qq-x"), "id must start with"),
    ("later level", edit(QUIZ, "items", 0, "level", value=4), "level or mode"),
]  # fmt: skip


@pytest.mark.parametrize("change,message", [b[1:] for b in BAD], ids=[b[0] for b in BAD])
def test_a_broken_file_fails(tmp_path: Path, change: Change, message: str) -> None:
    files = docs()
    change(files)
    errors = run(tmp_path, files)
    assert any(message in e for e in errors), errors


@pytest.mark.parametrize("prompts", [1, 2])
def test_a_small_mini_part_keeps_four_entries(tmp_path: Path, prompts: int) -> None:
    """docs/test-me.md §2.2: the entries a part does not use are spare."""
    files = docs()
    form = files[MINI]
    drop = [i for i in form["items"] if i["part"] == "R1"][prompts:]
    form["items"] = [i for i in form["items"] if i not in drop]
    bank = next(s for s in form["stimuli"] if s["part"] == "R1")["bank"]
    for n, entry in enumerate(bank):
        entry["isSpare"] = n >= prompts
    next(p for p in files["exam-formats.json"]["levels"][1]["miniSections"][1]["parts"]
         if p["id"] == "R1")["items"] = prompts  # fmt: skip
    assert run(tmp_path, files) == []


def test_a_level_without_rules_is_refused(tmp_path: Path) -> None:
    """docs/test-me.md §3.2: HSK 4 and above use types whose rules are not written."""
    files = docs()
    form = {**mock("hsk2-full-1"), "formId": "hsk4-full-1", "level": 4}
    files["exams/hsk4-full-1.json"] = form
    assert any("no rules yet for HSK 4" in e for e in run(tmp_path, files))


def test_an_explanation_with_pinyin_passes(tmp_path: Path) -> None:
    """docs/test-me.md §5.5 rule 5 and §8.3: a pattern is read as one run."""
    files = docs()
    said = "虽然……也…… (suīrán…yě…) is a pattern; 喝茶 （hē chá） is to drink tea."
    mock_item("R4", "review", "oneLineExplanation", value=said)(files)
    assert run(tmp_path, files) == []

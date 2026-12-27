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
from test_content_check import GOOD, build, webp

import content_check as C
import items_check as I

PICTURES = [f"p{n}.webp" for n in range(1, 7)]
MOCK, MINI, QUIZ = "exams/hsk2-full-1.json", "exams/hsk2-mini-1.json", "quiz/hsk3.json"
# other recordings the broken examples play: an HSK 2 word, and a question in the recording
HEARD = ("我比你好。", "我喝茶。问：他喝什么？")
# the parts of the small HSK 2 forms: a bank part has five items, three in the mini mock
# one for each item of a part, so that no question is asked twice
SCRIPTS = ("喝茶", "喝水", "茶", "水", "米饭")
PROMPTS = (
    ("你好！", ("你好:nǐhǎo",)),
    ("我很好。", ("我:wǒ", "很:hěn", "好:hǎo")),
    ("你好吗？", ("你好:nǐhǎo", "吗:ma")),
    ("他很好。", ("他:tā", "很:hěn", "好:hǎo")),
    ("我们好。", ("我们:wǒmen", "好:hǎo")),
)
GAPS = (
    ("我爱____。", ("我:wǒ", "爱:ài")),
    ("你喝____。", ("你:nǐ", "喝:hē")),
    ("他买____。", ("他:tā", "买:mǎi")),
    ("我想____。", ("我:wǒ", "想:xiǎng")),
    ("我们看____。", ("我们:wǒmen", "看:kàn")),
)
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
            over["answer"] = {"correctKey": {"L1": "A", "L3": "B", "R4": "C"}[part]}
        if part in BANKS:  # not in the order of the letters
            over["answer"] = {"correctKey": "ABCDEF"[count - 1 - n]}
        if part in ("L1", "L2"):
            over["showPinyin"] = "none"
        if part in ("L2", "L3"):
            over["audio"] = audio(SCRIPTS[n])
        if part in ("R1", "R2", "R3", "R4"):
            said, words = (GAPS if part == "R2" else PROMPTS)[n]
            over["prompt"] = {"hanzi": said, "tokensWithPinyin": tokens(*words)}
        if part == "W1":
            over["prompt"] = {"image": PICTURES[n], "gapPinyin": "ài"}
            over["answer"]["targetChar"] = "爱"
        if part in ("W1", "W2"):
            over["review"] = item("", 0, "W1", kind)["review"] | {
                "destination": "writing",
                "targetChar": "爱",
            }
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
    # a paper's pictures are under exams/
    for holder in [*doc["stimuli"], *doc["items"]]:
        entries = [*(holder.get("bank") or []), *holder.get("options", []), holder.get("prompt")]
        for entry in entries:
            if entry and entry.get("image"):
                entry["image"] = "exams/" + entry["image"]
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
    example = spec_example("5.2")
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
    with (tmp_path / "assets" / "audio" / "README.md").open("a", encoding="utf-8") as manifest:
        manifest.writelines(
            f"| `w.mp4` | Yun | {said} | test |\n" for said in (*SCRIPTS[1:], *HEARD)
        )
    for name in PICTURES:
        (tmp_path / "assets" / "images" / name).write_bytes(b"")
        (tmp_path / "assets" / "images" / "exams").mkdir(exist_ok=True)
        (tmp_path / "assets" / "images" / "exams" / name).write_bytes(webp())
    lists: C.Lists = {n: {} for n in range(1, 8)} | {1: {("喝", "hē"): [], ("茶", "chá"): []}}
    expected = {n: C.size(d) for n, d in files.items()}
    return C.check(content, tmp_path / "assets", expected, lists).errors


@pytest.fixture(autouse=True)
def small_quiz(monkeypatch: pytest.MonkeyPatch) -> None:
    """The quiz here has two questions; test_quiz.py holds a real one to the minimum."""
    monkeypatch.setattr(I, "MIN_PER_SKILL", 0)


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
    ("skill in a mock", mock_item("R1", "skill", value="reading"), "a mock item has no skill"),
    # shapes: docs/test-me.md §3.2
    ("unknown type", mock_item("R1", "type", value="foo_bar"), "is not one of"),
    ("type of part", mock_item("R4", "type", value="read_word_bank"), "has no read_word_bank"),
    ("section", mock_item("R4", "section", value="writing"), "section of R4 is reading"),
    ("quiz type in a mock", mock_item("R4", "type", value="read_connector_gap"), "not an exam"),
    ("quiz placement in a mock", mock_item("L3", "type", value="listen_q_reply"),
     "has no listen_q_reply questions"),
    ("no stimulus", mock_item("L1", "stimulusId", value=None), "needs a stimulus"),
    ("wrong stimulus kind", mock_stim("L1", "kind", value="audio_dialogue"), "needs a stimulus"),
    ("stimulus of no use", mock_item("W2", "stimulusId", value="hsk2-full-1/R4/s1"),
     "has no stimulus"),
    ("stimulus of a part", mock_item("R4", "stimulusId", value="hsk2-full-1/R1/s1"),
     "of another part"),
    ("audio and bank", mock_stim("R1", "audio", value=audio()), "holds bank only"),
    ("no passage", mock_stim("R4", "passage", value=None), "holds passage only"),
    ("own audio missing", mock_item("L2", "audio", value=None), "is not of type"),
    ("no own audio", mock_item("L1", "audio", value=audio()), "has no audio of its own"),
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
    ("same picture", mock_item("L1", "options", 1, "image", value="exams/p1.webp"), TWICE),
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
    ("word entry", mock_stim("R2", "bank", 0, "image", value="exams/p1.webp"), "is its word"),
    ("same entry", mock_stim("R1", "bank", 1, "image", value="exams/p1.webp"), "two entries"),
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
    for n, asked in enumerate(i for i in form["items"] if i["part"] == "R1"):
        asked["answer"]["correctKey"] = "ABCD"[prompts - 1 - n]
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


def change_item(file: str, part: str, change: Callable[[Any], None], n: int = 1) -> Change:
    def apply(files: dict[str, Any]) -> None:
        change([i for i in files[file]["items"] if i["part"] == part][n - 1])

    return apply


def explained(part: str, text: str) -> Change:
    return mock_item(part, "review", "oneLineExplanation", value=text)


def review(part: str, **fields: Any) -> Change:
    return change_item(MOCK, part, lambda i: i["review"].update(fields))


def prompt(part: str, hanzi: str, *words: str, **fields: Any) -> Change:
    shown = tokens(*words) if words else None
    return change_item(
        MOCK,
        part,
        lambda i: i["prompt"].update(fields, hanzi=hanzi, tokensWithPinyin=shown),
    )


def gap(sentence: str, char: str, pinyin: str, *words: str) -> Change:
    """The W2 item with another sentence and character."""

    def change(found: Any) -> None:
        shown = tokens(*words) if words else None
        found["prompt"].update(hanzi=sentence, gapPinyin=pinyin, tokensWithPinyin=shown)
        found["answer"].update(targetChar=char, strokeDataRef=char)
        found["review"]["targetChar"] = char

    return change_item(MOCK, "W2", change)


def bank_word(part: str, n: int, word: str, *words: str) -> Change:
    said = {"tokensWithPinyin": tokens(*words)} if words else {}

    def change(files: dict[str, Any]) -> None:
        bank = next(s for s in files[MOCK]["stimuli"] if s["part"] == part)["bank"]
        bank[n] = {"letter": "ABCDEF"[n], "isSpare": bank[n]["isSpare"], "word": word, **said}

    return change


def option_word(n: int, word: str, pinyin: str) -> Change:
    return change_item(MOCK, "R4", lambda i: i["options"][n].update(word=word, pinyin=pinyin))


def again(change: Callable[[Any], None]) -> Change:
    """The quiz question a second time, under another id."""

    def apply(files: dict[str, Any]) -> None:
        copied = copy.deepcopy(files[QUIZ]["items"][0]) | {"itemId": "hsk3-qq-again"}
        change(copied)
        files[QUIZ]["items"].append(copied)

    return apply


def renamed(files: dict[str, Any]) -> None:
    for node in [*files[MOCK]["stimuli"], *files[MOCK]["items"]]:
        if node["stimulusId"] == "hsk2-full-1/R1/s1":
            node["stimulusId"] = "hsk2-full-1/R2/s9"


def no_image(files: dict[str, Any]) -> None:
    del next(i for i in files[MOCK]["items"] if i["part"] == "L1")["options"][0]["image"]


def two_askers(files: dict[str, Any]) -> None:
    mock_stim("L3", "audio", "script", value=HEARD[1])(files)
    first = next(i for i in files[MOCK]["items"] if i["part"] == "L3")
    del first["audio"]
    second = copy.deepcopy(first) | {"itemId": first["itemId"] + "0", "itemNumber": 99}
    second["options"][0] = option("A", "米饭", "mǐfàn")
    second["options"][2] = option("C", "茶", "chá")
    files[MOCK]["items"].append(second)


NO_GRAMMAR = {"grammarId": None}
RULES: list[tuple[str, Change, str]] = [
    # docs/test-me.md §5.5 rule 1: every Chinese field
    ("hard item audio", mock_item("L2", "audio", value=audio("锻炼")), "锻炼 is above"),
    ("hard explanation", explained("R4", "经济 (jīngjì)"), "经济 is above"),
    ("hard option", option_word(1, "经济", "jīngjì"), "经济 is above"),
    ("hard given word", edit(QUIZ, "items", 1, "prompt", "givenWord", value="经济"),
     "经济 is above HSK 3"),
    ("latin instruction", mock_stim("L1", "audio", "introScript", value="Part two"),
     "is in Chinese"),
    ("digits in an instruction", mock_stim("L1", "audio", "introScript", value="第2部分"),
     "numbers"),
    ("review grammar", review("R4", grammarId="G3-029"), "not grammar of"),
    # docs/test-me.md §5.4
    ("character not to writing", review("W2", destination="retest"), "reviewed in writing"),
    ("component not to writing", review("W1", destination="retest"), "reviewed in writing"),
    ("another character", review("W2", targetChar="好"), "reviewed in writing"),
    ("writing what", review("R4", destination="writing", targetChar="xx"), "character to write"),
    ("character unasked", review("R4", targetChar="爱"), "for the writing destination"),
    ("nothing to save", review("R4", destination="vocabulary"), "needs review.vocabWordId"),
    ("unknown word", review("R4", vocabWordId="nonsense"), "is no word card"),
    # other files and fields
    ("mini silent", mock_stim("L1", "audio", "path", value=None, file=MINI), "no audio"),
    ("mini plays", mock_stim("L1", "audio", "playCount", value=1, file=MINI), "playCount is 2"),
    ("stimulus prefix", renamed, "the id starts with hsk2-full-1/R1/s"),
    ("empty entry", mock_stim("R2", "bank", 0, value={"letter": "A", "isSpare": False}),
     "is its word"),
    ("two characters", mock_item("W1", "answer", "targetChar", value="爱好"), "targetChar is"),
    ("character options", mock_item("W2", "options", value=DRINKS), "no options and no"),
    ("picture without one", no_image, "a picture only"),
    ("word with picture", mock_item("R4", "options", 0, "image", value="exams/p1.webp"),
     "needs word"),
    # one tone change for the sentence, as in the word cards
    ("bu before a fourth tone", prompt("R1", "不是。", "不:bù", "是:shì"), "must be bú"),
    ("gap bu", gap("我____是。", "不", "bù"), "must be bú"),
    # one question once, one reading of each choice
    ("prompt twice", change_item(MOCK, "R1", lambda i: i["prompt"].update(
        hanzi="你好！", tokensWithPinyin=tokens("你好:nǐhǎo")), n=2), "the same question as"),
    ("question twice", again(lambda i: i["answer"].update(correctKey="A")), "the same question"),
    ("unseen mark", option_word(1, "茶\u200b", "chá"), TWICE),
    ("full stop", option_word(1, "茶。", "chá"), TWICE),
    ("only a mark", option_word(1, "。", "chá"), "must be a Chinese word"),
    ("not Chinese", option_word(1, "の", "chá"), "must be a Chinese word"),
    ("reply twice", mock_stim("R3", "bank", 1, "tokensWithPinyin",
                              value=[*tokens("茶:chá"), {"hanzi": "。", "pinyin": None}]),
     "two entries"),
    # the gap
    ("no gap", prompt("W2", "我喝茶。", "我:wǒ", "喝:hē", "茶:chá"), "one gap, written"),
    ("two gaps", gap("我____喝____。", "爱", "ài"), "one gap, written"),
    ("short gap", gap("我__喝茶。", "爱", "ài"), "one gap, written"),
    ("character beside", gap("我爱喝____。", "爱", "ài"), "prints the answer 爱"),
    ("word beside", prompt("R2", "跑步____。", "跑步:pǎobù"), "prints the answer 跑步"),
    ("connector beside", edit(QUIZ, "items", 0, "prompt", "hanzi", value="或者____。"),
     "prints the answer 或者"),
    # shown text is Chinese
    ("latin given word", edit(QUIZ, "items", 1, "prompt", "givenWord", value="exercise 123"),
     "is Chinese"),
    ("mark as given word", edit(QUIZ, "items", 1, "prompt", "givenWord", value="。"),
     "is Chinese"),
    ("extra token", prompt("R1", "你好！", "你好:nǐhǎo", "(B) 2:x"), "do not spell"),
    ("unread character", prompt("R1", "你好𪚥！", "你好:nǐhǎo", "𪚥:x"), "no word list or level"),
    ("script not printed", mock_item("L1", "prompt", "tokensWithPinyin", value=tokens("茶:chá")),
     "where no sentence is printed"),
    ("entry not Chinese", bank_word("R2", 0, "の"), "its word is Chinese"),
    ("latin beside a given word", edit(QUIZ, "items", 1, "prompt", "givenWord", value="锻炼abc"),
     "Latin letters"),
    ("unknown stimulus", mock_item("L1", "stimulusId", value="hsk2-full-1/L1/s9"),
     "is not among the stimuli"),
    ("component reads another", mock_item("W1", "prompt", "gapPinyin", value="hē"), "pinyin hē"),
    # the recording asks, the skill is offered, the right answers move
    ("nobody asks", change_item(MOCK, "L3", lambda i: i.pop("audio")), "needs its own audio"),
    ("no matching audio", change_item(MOCK, "L2", lambda i: i.pop("audio")), "needs its own"),
    ("skill of no level", edit(QUIZ, "items", 0, "skill", value="pinyin"), "quiz item has one of"),
    ("one place", both(mock_item("L3", "answer", "correctKey", value="A"),
                       mock_item("R4", "answer", "correctKey", value="A")), "vary them"),
    ("plain order in a mini mock", both(*[
        mock_item("R1", "answer", "correctKey", value="ABC"[n], n=n + 1, file=MINI)
        for n in range(3)]), "shuffle them"),
    # one question in a shared recording serves one item
    # text printed with no pinyin is still Chinese
    ("digits in a passage", mock_stim("R4", "passage", value={"hanzi": "我喝茶2。",
                                      "tokensWithPinyin": None}), "numbers"),
    ("digits in an entry", bank_word("R2", 0, "茶2"), "numbers"),
    ("digits in a sentence", edit(QUIZ, "items", 0, "prompt", "hanzi", value="我2____。"),
     "numbers"),
    ("long pause", mock_item("L2", "audio", "pauseBetweenPlaysSec", value=10**12),
     "greater than the maximum"),
    ("one question for two", two_askers, "the script asks 1"),
    ("transcript of nothing", review("R4", transcriptPinyin="zzz qqq"), "transcriptPinyin"),
    ("transcript too short", review("R4", transcriptPinyin="wǒ"), "spells no text"),
    ("transcript misread", review("R4", transcriptPinyin="Wǒ hē chā."), "pinyin chā for 茶"),
    ("plain order", both(*[mock_item("R1", "answer", "correctKey", value="ABCDE"[n], n=n + 1)
                           for n in range(5)]), "shuffle them"),
]  # fmt: skip


@pytest.mark.parametrize("change,message", [r[1:] for r in RULES], ids=[r[0] for r in RULES])
def test_a_rule_of_the_content_fails(tmp_path: Path, change: Change, message: str) -> None:
    files = docs()
    change(files)
    errors = run(tmp_path, files)
    assert any(message in e for e in errors), errors


GOOD_CHANGES: list[tuple[str, Change]] = [
    ("sandhi over two words", prompt("R1", "不是。", "不:bú", "是:shì")),
    ("yi before ge", prompt("R1", "一个。", "一:yí", "个:ge")),
    ("gap bu", gap("我____是。", "不", "bú", "我:wǒ", "是:shì")),
    ("neutral gap", gap("我晚____喝茶。", "上", "shang", "我:wǒ", "晚:wǎn", "喝茶:hēchá")),
    ("an instruction above the level", mock_stim("L1", "audio", "introScript", value="锻炼")),
    ("a word to save", review("R4", destination="vocabulary", vocabWordId="喝|hē")),
    ("a confusable character", review("R4", destination="writing", targetChar="爱")),
    # docs/test-me.md §5.5: what a character item teaches has no ceiling
    ("the character alone", both(gap("我____以喝茶。", "可", "kě", "我:wǒ", "以:yǐ", "喝茶:hēchá"),
                                 explained("W2", "可 (kě)"))),
    ("a component", both(bank_word("W1", 5, "被"), explained("W1", "被 (bèi)"))),
    ("a transcript of the passage", review("R4", transcriptPinyin="Wǒ hē chá.")),
    ("a transcript of the sentence filled", review("W2", transcriptPinyin="Wǒ ài hē chá.")),
    ("a transcript of the recording", review("L1", transcriptPinyin="Wǒ hē chá.")),
    # the only HSK 2 thing in the item is the character written
    ("a character of the level", both(
        gap("____很好。", "我", "wǒ", "很:hěn", "好:hǎo"),
        mock_item("W2", "grammarId", value=None),
        explained("W2", "好 (hǎo)"))),
    ("the recording asks", both(mock_stim("L3", "audio", "script", value=HEARD[1]),
                                change_item(MOCK, "L3", lambda i: i.pop("audio")))),
]  # fmt: skip


@pytest.mark.parametrize("change", [g[1] for g in GOOD_CHANGES], ids=[g[0] for g in GOOD_CHANGES])
def test_what_the_rules_allow(tmp_path: Path, change: Change) -> None:
    files = docs()
    change(files)
    assert run(tmp_path, files) == []


# docs/test-me.md §5.5 rule 2: each source of an item can hold its level-2 word
SOURCES: list[tuple[str, str, Change]] = [
    ("prompt", "R1", prompt("R1", "我比你好。", "我:wǒ", "比:bǐ", "你:nǐ", "好:hǎo")),
    ("answer entry", "R2", lambda files: None),
    ("stimulus script", "L1", mock_stim("L1", "audio", "script", value=HEARD[0])),
    ("passage", "R4", mock_stim("R4", "passage", value={
        "hanzi": HEARD[0], "tokensWithPinyin": tokens("我:wǒ", "比:bǐ", "你:nǐ", "好:hǎo")})),
    ("item audio", "L2", mock_item("L2", "audio", "script", value=HEARD[0])),
]  # fmt: skip


@pytest.mark.parametrize("part,change", [s[1:] for s in SOURCES], ids=[s[0] for s in SOURCES])
def test_a_word_of_the_level_counts(tmp_path: Path, part: str, change: Change) -> None:
    files = docs()
    both(mock_item(part, "grammarId", value=NO_GRAMMAR["grammarId"]), change)(files)
    assert not any("nothing from HSK" in e for e in run(tmp_path, files))


@pytest.mark.parametrize("part", ["R1", "R4", "L1"])
def test_without_one_there_is_nothing_of_the_level(tmp_path: Path, part: str) -> None:
    files = docs()
    mock_item(part, "grammarId", value=None)(files)
    assert any("nothing from HSK 2" in e for e in run(tmp_path, files))


def test_a_message_says_which_item(tmp_path: Path) -> None:
    """A form has up to 70 items."""
    files = docs()
    option_word(1, "经济", "jīngjī")(files)
    errors = run(tmp_path, files)
    assert errors
    assert all(e.startswith(f"{MOCK}: hsk2-full-1/R4/1: ") for e in errors), errors


def test_the_lists_of_types_agree() -> None:
    """docs/test-me.md §3.2: the schema, the table of the checker and the listening rules."""
    schema = json.loads((C.SCHEMAS / "test-items.schema.json").read_text(encoding="utf-8"))
    item_types = schema["$defs"]["item"]["properties"]["type"]["enum"]
    stimulus_kinds = schema["$defs"]["stimulus"]["properties"]["kind"]["enum"]
    assert sorted(item_types) == sorted(I.TYPES)
    assert {k for kind in I.TYPES.values() for k in kind.stimuli} <= set(stimulus_kinds)
    for level, parts in C.SPOKEN_PARTS.items():
        spoken = [I.TYPES[t].parts.get(level, ()) for t in ("listen_q_reply", "listen_text_choice")]
        assert parts == {p for group in spoken for p in group}


@pytest.mark.parametrize(
    "change",
    [
        mock_item("L2", "audio", "pauseBetweenPlaysSec", value=10**12),
        mock_item("L2", "audio", "durationSec", value=10**12),
        mock_item("R1", "itemNumber", value=10**12),
        mock_item("R1", "prompt", "minChars", value=10**12),
    ],
)
def test_a_number_has_an_upper_limit(tmp_path: Path, change: Change) -> None:
    files = docs()
    change(files)
    assert any("maximum" in e for e in run(tmp_path, files))


class Heard:
    """What the pinyin checks of items_check.py ask of a Checker."""

    def __init__(self) -> None:
        self.errors: list[str] = []
        self.warnings: list[str] = []

    def need(self, ok: object, message: str) -> None:
        if not ok:
            self.errors.append(message)

    def chinese(self, text: str) -> None:
        pass

    def lettered(self, text: str) -> bool:
        return False

    def report(self, text: str, errors: list[str], warnings: list[str]) -> None:
        self.errors += errors
        self.warnings += warnings


def printed(sentence: str, words: str, answer: str = "") -> Heard:
    """Printed pinyin, `words` as the writer split them; `answer` fills the gap."""
    check: Any = Heard()
    filled = [(t["hanzi"], t["pinyin"]) for t in tokens(*answer.split())]
    I._tokens(check, sentence, tokens(*words.split()), True, filled)
    return check  # type: ignore[no-any-return]


# right pinyin: sentence, the writer's words, the answer in the gap
SAID_SO = [
    ("不，是老师。", "不:bù ，: 是:shì 老师:lǎoshī", ""),
    ("不，这是我的。", "不:bù 这:zhè 是:shì 我:wǒ 的:de", ""),
    ("不！再见。", "不:bù 再见:zàijiàn", ""),
    ("不，谢谢。", "不:bù 谢谢:xièxie", ""),
    ("我们都会说。", "我们:wǒmen 都:dōu 会:huì 说:shuō", ""),
    ("一个人。", "一:yí 个:ge 人:rén", ""),
    ("两个人。", "两:liǎng 个:ge 人:rén", ""),
    ("看一看。", "看一看:kànyikàn", ""),
    ("看一看。", "看:kàn 一:yi 看:kan", ""),
    ("想一想。", "想:xiǎng 一:yi 想:xiang", ""),
    ("好好儿看。", "好好儿:hǎohāor 看:kàn", ""),
    ("好好儿看。", "好好儿:hǎohǎor 看:kàn", ""),
    ("我们去哪儿。", "我们:wǒmen 去:qù 哪儿:nǎr", ""),
    ("这儿很好。", "这:zhè 儿:r 很:hěn 好:hǎo", ""),
]
# the same with a gap; with no printed words the gap's own pinyin is read too
GAP_SAID_SO = [
    ("我不____。", "我:wǒ 不:bú", "看:kàn"),
    ("我有一____书。", "我:wǒ 有:yǒu 一:yí 书:shū", "个:ge"),
    ("他有一____。", "他:tā 有:yǒu 一:yí", "个:gè"),
    ("我是____生。", "我:wǒ 是:shì 生:sheng", "学:xué"),
    ("我是学____。", "我:wǒ 是:shì 学:xué", "生:sheng"),
    ("我有一____中国朋友。", "我:wǒ 有:yǒu 一:yí 中国:Zhōngguó 朋友:péngyou", "个:gè"),
    ("一____学生。", "一:yí 学生:xuésheng", "个:ge"),
    ("他不____看。", "他:tā 不:bù 看:kàn", "能:néng"),
    ("我不____中国菜。", "我:wǒ 不:bú 中国:Zhōngguó 菜:cài", "爱:ài"),
    ("我们去哪儿____饭？", "我们:wǒmen 去:qù 哪儿:nǎr 饭:fàn", "吃:chī"),
    ("这儿有很多____。", "这儿:zhèr 有:yǒu 很:hěn 多:duō", "人:rén"),
    ("我想喝一点儿____。", "我:wǒ 想:xiǎng 喝:hē 一点儿:yìdiǎnr", "水:shuǐ"),
    ("他在那儿看____。", "他:tā 在:zài 那儿:nàr 看:kàn", "书:shū"),
    ("你____哪儿？", "你:nǐ 哪儿:nǎr", "在:zài"),
    ("这儿的水很____。", "这儿:zhèr 的:de 水:shuǐ 很:hěn", "好:hǎo"),
    ("我____一点儿。", "我:wǒ 一点儿:yìdiǎnr", "有:yǒu"),
    ("你在哪____？", "你:nǐ 在:zài 哪:nǎ", "儿:r"),
    ("____是老师。", "是:shì 老师:lǎoshī", "他:tā"),
    ("____个人。", "个:ge 人:rén", "一:yí"),
    ("____，谢谢。", "谢谢:xièxie", "不:bù"),
    ("我____是。", "我:wǒ 是:shì", "不:bú"),
    ("我喝茶，不____。", "我:wǒ 喝:hē 茶:chá 不:bù", "好:hǎo"),
]


@pytest.mark.parametrize("sentence,words,answer", SAID_SO + GAP_SAID_SO)
def test_right_pinyin_is_accepted(sentence: str, words: str, answer: str) -> None:
    assert printed(sentence, words, answer).errors == []


@pytest.mark.parametrize("sentence,words,answer", GAP_SAID_SO)
def test_right_gap_pinyin_is_accepted(sentence: str, words: str, answer: str) -> None:
    char, said = answer.split(":")
    check: Any = Heard()
    at = len(I.hanzi(sentence.split("____")[0]))
    I._gap_pinyin(check, sentence.replace("____", char), at, said, char)
    assert check.errors == []


@pytest.mark.parametrize(
    "sentence,words,answer,message",
    [
        ("不，是老师。", "不:bú 是:shì 老师:lǎoshī", "", "不 at the end of a clause must be bù"),
        ("一个人。", "一:yì 个:ge 人:rén", "", "一 before tone 4"),
        ("他不____看。", "他:tā 不:bú 看:kàn", "能:néng", "不 before tone 2 must be bù"),
        ("我有一____书。", "我:wǒ 有:yǒu 一:yì 书:shū", "个:ge", "一 before tone 4 must be yí"),
        ("我喝____。", "我:wǒ 喝:hē", "茶:hē", "pinyin hē for 茶"),
        ("我爱你。", "我:wǒ 爱:ài 你:ni", "", "pinyin ni for 你"),
        ("我爱你。", "我:wǒ 爱:àide 你:nǐ", "", "has 2 syllables for 1 hanzi"),
        ("看一看。", "看:kàn 一:yi 看:kān", "", None),  # 看 has the reading kān
        ("看一看。", "看:kàn 一:yi 看:kǎn", "", "pinyin kǎn for 看"),
        ("好好看。", "好好:hǎohāo 看:kàn", "", "for 好"),
        ("他很好。", "他:tā 很:hen 好:hǎo", "", "pinyin hen for 很"),
    ],
)
def test_wrong_pinyin_is_refused(
    sentence: str, words: str, answer: str, message: str | None
) -> None:
    errors = printed(sentence, words, answer).errors
    assert errors == [] if message is None else any(message in e for e in errors), errors


def test_the_gap_alone_is_judged_where_nothing_else_is_printed() -> None:
    check: Any = Heard()
    I._gap_pinyin(check, "我不去看书。", 4, "shū", "书")  # the dictionary's bù before qù is left
    assert check.errors == []
    I._gap_pinyin(check, "我喝一杯。", 2, "yī", "一")
    assert any("一 read yī" in w for w in check.warnings)
    I._gap_pinyin(check, "我喝茶。", 2, "hē", "茶")
    I._gap_pinyin(check, "我喝茶。", 2, "chá chá", "茶")
    I._gap_pinyin(check, "我喝茶。", 2, "cha9á", "茶")
    assert len(check.errors) == 3


@pytest.mark.parametrize(
    "sentence,answer,printed_too",
    [
        ("明天很聪明。白色的____很好。", "明白", False),
        ("明天很聪明，白色的____很好。", "明白", False),
        ("他很明白。____很好。", "明白", True),
        ("爸____好。", "爸", True),
    ],
)
def test_the_answer_is_searched_inside_a_clause(
    sentence: str, answer: str, printed_too: bool
) -> None:
    check: Any = Heard()
    found = {"prompt": {"hanzi": sentence}, "answer": {"correctKey": None}, "options": []}
    I._gap(check, found, [], answer)
    assert any("prints the answer" in e for e in check.errors) == printed_too


# a token over both sides of the gap is cut there
@pytest.mark.parametrize(
    "sentence,words,answer,message",
    [
        ("对____起。", "对起:duìqǐ", "不:bu", None),
        ("对____起。", "对起:duīqī", "不:bu", "pinyin duī"),
        ("对____起。", "对起:duìqǐ", "不:hǎo", "不 before tone 3"),
        ("对____起。", "对____起:duìqǐ", "不:hǎo", "不 before tone 3"),
        ("我打____话。", "我:wǒ 打话:dǎhuà", "电:hǎo", "pinyin hǎo for 电"),
        ("等一____儿。", "等:děng 一儿:yíhuìr", "会:huì", "has 3 syllables for 2 hanzi"),
        ("对____起。", "对起:duì", "不:bu", "has 1 syllables for 2 hanzi"),
        ("对____起。", "对起:qqq", "不:bu", "cannot read pinyin"),
    ],
)
def test_a_gap_inside_a_written_word(
    sentence: str, words: str, answer: str, message: str | None
) -> None:
    errors = printed(sentence, words, answer).errors
    assert errors == [] if message is None else any(message in e for e in errors), errors


def test_a_word_with_erhua_is_cut_at_a_gap() -> None:
    assert printed("一点____儿。", "一点儿:yìdiǎnr", "钟:zhōng").errors == []


@pytest.mark.parametrize(
    "text,tokens_,message",
    [
        ("我好", [("我", "wǒ")], "cannot be lined up"),
        ("我好", [("好", "hǎo"), ("我", "wǒ")], "cannot be lined up"),
        ("我好", [("我好", "wǒ")], "has 1 syllables for 2 hanzi"),
        ("我", [("我", "wǒ9q")], "cannot read pinyin"),
    ],
)
def test_nothing_is_passed_unchecked(
    text: str, tokens_: list[tuple[str, str]], message: str
) -> None:
    errors = I._read(text, tokens_)[0]
    assert any(message in e for e in errors), errors


def test_a_gap_is_checked_when_only_the_punctuation_has_pinyin(tmp_path: Path) -> None:
    files = docs()
    change = change_item(
        QUIZ,
        "R2",
        lambda i: i.update(
            type="write_char_pinyin",
            prompt={
                "hanzi": "我很____。",
                "gapPinyin": "hē",
                "tokensWithPinyin": [
                    {"hanzi": "我很", "pinyin": None},
                    {"hanzi": "。", "pinyin": "x"},
                ],
                "givenWord": None,
                "image": None,
                "minChars": None,
            },
        ),
    )
    change(files)
    item = next(i for i in files[QUIZ]["items"] if i["type"] == "write_char_pinyin")
    item["answer"]["targetChar"] = "好"
    assert any("gapPinyin hē is not read so" in e for e in run(tmp_path, files))


@pytest.mark.parametrize(
    "text,said,warned",
    [
        ("去银行", "qù yín xíng", True),
        ("他说你好。", "Tā shuō nǐ hào.", True),
        ("你为什么去？", "Nǐ wéi shénme qù?", True),
        ("去银行", "qù yínháng", False),
        ("不，是老师。", "Bù, shì lǎoshī.", False),
    ],
)
def test_a_plain_string_is_also_read_whole(text: str, said: str, warned: bool) -> None:
    errors, warns = I._plain(text, said)
    assert errors == []
    assert bool(warns) == warned, warns


DIALOGUE = "男：你想喝什么？女：我想喝茶。"
TOLD = "Nǐ xiǎng hē shénme? Wǒ xiǎng hē chá."


@pytest.mark.parametrize(
    "said,found",
    [
        (TOLD, True),
        (TOLD + " Nǚde xiǎng hē shénme?", True),
        ("Nǐ xiǎng hē shénme?", False),
        (TOLD + " Nǚde", False),
    ],
)
def test_a_transcript_may_leave_out_the_question(said: str, found: bool) -> None:
    asked = item("", 1, "L3", "listen_text_choice")
    heard = {"audio": {"script": DIALOGUE + "问：女的想喝什么？"}}
    check: Any = Heard()
    I._transcript(check, said, I._texts(asked, heard))
    assert (check.errors == []) == found, check.errors


@pytest.mark.parametrize(
    "sentence,words,accepted",
    [
        ("看一看。", "看:kàn 一:yi 看:kan", True),
        ("他看一看。", "他:tā 看:kàn 一:yi 看:kàn", True),
        ("一个一个。", "一:yí 个:ge 一:yi 个:ge", False),
        ("一个一个。", "一:yí 个:gè 一:yí 个:gè", True),
        ("一天一天。", "一:yì 天:tiān 一:yì 天:tian", False),
    ],
)
def test_the_neutral_yi_is_for_a_doubled_verb(sentence: str, words: str, accepted: bool) -> None:
    assert (printed(sentence, words).errors == []) == accepted


def test_a_paper_names_who_reads_its_recording(tmp_path: Path) -> None:
    files = docs()
    stimulus = next(s for s in files[MOCK]["stimuli"] if s["audio"])
    stimulus["audio"]["voices"] = ["zen"]  # the README says Yun reads w.mp4
    errors = run(tmp_path, files)
    assert any("voices is ['yun']: who reads w.mp4" in e for e in errors), errors


def test_a_released_paper_takes_its_pictures_from_exams(tmp_path: Path) -> None:
    files = docs()
    item = next(i for i in files[MOCK]["items"] if i["part"] == "L1")
    item["options"][0]["image"] = "p1.webp"
    errors = run(tmp_path, files)
    assert any("p1.webp: a paper's picture is under exams/" in e for e in errors), errors


def test_a_quiz_still_says_its_marks() -> None:
    check = C.Checker(C.ROOT / "assets", C.word_lists())
    heard = audio("男：你喝茶还是喝咖啡？") | {"path": "r11/vs_10_21.mp4", "playCount": 1}
    I._audio(check, heard, 2, "quick_quiz")
    assert any("does not say 男：" in e for e in check.errors), check.errors


@pytest.mark.parametrize(
    ("clip", "readers", "faults"),
    [
        ("女：你好。男：你好！", 2, 0),
        ("你好。 / 你好！, 3 s", 2, 0),
        ("女：你好。男：再见！", 2, 1),
        ("女：你好。男：你好！", 1, 1),
    ],
)
def test_a_two_voice_clip_is_told_by_its_lines_or_its_script(
    clip: str, readers: int, faults: int
) -> None:
    checker = C.Checker(C.ROOT / "assets", C.word_lists())
    checker.recorded["exams/a.mp4"] = {clip}
    checker.readers["exams/a.mp4"] = ["yun", "zen"][:readers]
    I._says_it(checker, "exams/a.mp4", "女：你好。男：你好！")
    assert len(checker.errors) == faults

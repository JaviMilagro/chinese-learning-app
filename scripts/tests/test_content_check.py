"""Good and bad examples for every schema, and one test per rule of content_check.py."""

import copy
import json
import re
from collections.abc import Callable
from pathlib import Path
from typing import Any

import pytest

import content_check as C

SENTENCE = {"hanzi": "我想喝一杯茶。", "pinyin": "Wǒ xiǎng hē yì bēi chá.", "english": "Some tea."}


def line(line_id: str) -> dict[str, Any]:
    return {"id": line_id, "hanzi": "你好！", "pinyin": "Nǐ hǎo!", "english": "Hi!", "audio": None}


WORD = {
    "id": "喝|hē", "word": "喝", "pinyin": "hē", "level": 1, "sense": None, "rank": 1,
    "pos": "verb", "topic": "Daily Life", "meanings": ["to drink"], "gloss": "drink",
    "measureWords": [], "parts": [{"char": "喝", "pinyin": "hē", "meaning": "drink"}],
    "example": {"before": "我想", "after": "茶。", "pinyin": "Wǒ xiǎng hē chá.", "english": "Tea."},
    "say": None, "separable": False, "grammarId": None, "note": None,
    "audio": {"word": "w.mp4", "example": None},
}  # fmt: skip
TEA = {
    **WORD, "id": "茶|chá", "word": "茶", "pinyin": "chá", "rank": 2, "pos": "noun",
    "parts": [{"char": "茶", "pinyin": "chá", "meaning": "tea"}],
    "example": {"before": "我喝", "after": "。", "pinyin": "Wǒ hē chá.", "english": "I drink tea."},
}  # fmt: skip
CHAR = {
    "char": "爱", "pinyin": "ài", "meaning": "love", "level": 2, "firstLevel": 1,
    "exampleWord": {"word": "爱好", "pinyin": "àihào"},
    "recall": {"before": "我", "after": "你。", "pinyinBefore": "Wǒ", "pinyinAfter": "nǐ.",
               "english": "I love you."},
    "audio": {"char": None, "sentence": None},
}  # fmt: skip
CLIP = {
    "id": "hsk1-tea", "level": 1, "type": "phrases", "examPart": None, "topics": ["Daily Life"],
    "grammarIds": [], "titleEn": "Tea", "titleZh": "喝茶", "titlePinyin": "hē chá",
    "speakerSummary": "1 speaker", "audio": {"full": "w.mp4", "lines": {"1": "w.mp4"}},
    "lines": [{"id": 1, "speaker": "A", "startSec": 0, "endSec": 2, "bars": [1], "zh": "我喝茶。",
               "pinyin": "Wǒ hē chá.", "english": "I drink tea."}],
    "questions": [{"id": "hsk1-tea/q1", "examPart": "L2", "format": "spoken_mcq",
                   "options": [{"text": "茶"}, {"text": "水"}], "correct": 0,
                   "evidenceLineIds": [1], "evidenceRange": None, "evidenceQuotePy": None,
                   "grammarIds": [], "grammarSummary": "喝 + noun", "explanation": "Tea."}],
}  # fmt: skip


def item(item_id: str, mode: str) -> dict[str, Any]:
    doc: dict[str, Any] = {
        "itemId": item_id, "stimulusId": None, "itemNumber": 1, "level": 1, "mode": mode,
        "section": "reading", "part": "R1", "type": "read_connector_gap", "grammarId": None,
        "showPinyin": "all",
        "prompt": {"hanzi": "我喝茶。", "tokensWithPinyin": None, "gapPinyin": None,
                   "givenWord": None, "image": None, "minChars": None},
        "options": [{"key": "A", "word": "茶", "pinyin": "chá", "meaning": "tea"}],
        "answer": {"correctKey": "A", "correctOrder": None, "targetChar": None,
                   "strokeDataRef": None},
        "review": {"destination": "retest", "vocabWordId": None, "targetChar": None,
                   "grammarId": None, "transcriptPinyin": None, "oneLineExplanation": None},
    }  # fmt: skip
    return {**doc, "skill": "reading"} if mode == "quick_quiz" else doc


def exam_format(level: int) -> dict[str, Any]:
    sections = [{"id": "R", "minutes": 1, "parts": [{"id": "R1", "items": 1}]}]
    return {
        "level": level, "listenPlays": 2, "transferMin": 0, "computerOnly": False, "pinyin": "all",
        "maxScore": 200, "passScore": 120, "official": True, "writingMinChars": [],
        "sections": sections, "miniSections": None if level == 7 else sections, "speaking": None,
    }  # fmt: skip


GOOD: dict[str, Any] = {
    "exam-formats.json": {"levels": [exam_format(n) for n in range(1, 8)]},
    "words/hsk1.json": [WORD, TEA],
    "words/synonyms.json": [["喝|hē", "茶|chá"]],
    "characters/hsk2.json": [CHAR],
    "characters/groups.json": {
        "components": [{"component": "爫", "name": "claw", "pinyin": "zhǎo", "chars": ["爱"]}],
        "lookalikes": [["人", "八"]],
    },
    "writing/sentences.json": [
        {"id": "tea", "level": 1, "word": "喝", "image": "tea.webp", "minHanzi": 6,
         "modelSentence": SENTENCE}
    ],
    "listening/clips.json": [CLIP],
    "talk/hsk1.json": {
        "opener": line("f1"), "starters": [line("s1")],
        "topics": [{"id": "l1_tea", "title": "Tea", "hanzi": "喝茶", "pinyin": "hē chá",
                    "scene": "Have tea.", "targetGrammarIds": ["G1-005"],
                    "firstMessage": line("l1_tea_open")}],
    },
    "quiz/hsk1.json": {"stimuli": [], "items": [item("hsk1-qq-tea", "quick_quiz")]},
    "exams/hsk1-full-1.json": {
        "formId": "hsk1-full-1", "level": 1, "length": "full", "stimuli": [],
        "items": [item("hsk1-full-1/R1/1", "mock")],
    },
    "speaking/hsk3-1.json": {
        "setId": "hsk3-1", "level": 3,
        "repeat": [{"id": "hsk3-1/S1/1", "hanzi": "我喝茶。", "pinyin": "Wǒ hē chá.",
                    "grammarIds": [], "audio": None}],
        "pictures": [{"id": "hsk3-1/S2/1", "image": "tea.webp", "alt": "A cup of tea."}],
        "questions": [{"id": "hsk3-1/S3/1", "hanzi": "你喜欢喝茶吗？"}],
    },
}  # fmt: skip


def run(tmp_path: Path, docs: dict[str, Any]) -> list[str]:
    for name in ("audio/w.mp4", "images/tea.webp"):
        path = tmp_path / "assets" / name
        path.parent.mkdir(parents=True, exist_ok=True)
        path.touch()
    for name, doc in docs.items():
        path = tmp_path / "content" / name
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(json.dumps(doc, ensure_ascii=False), encoding="utf-8")
    return C.check(tmp_path / "content", tmp_path / "assets")[1]


def test_good_examples_pass(tmp_path: Path) -> None:
    assert run(tmp_path, GOOD) == []


def first_object(doc: Any) -> dict[str, Any]:
    while isinstance(doc, list):
        doc = doc[0]
    assert isinstance(doc, dict)
    return doc


@pytest.mark.parametrize("name", [n for n in GOOD if n != "words/synonyms.json"])
def test_unknown_and_missing_fields_fail(tmp_path: Path, name: str) -> None:
    unknown, missing = copy.deepcopy(GOOD), copy.deepcopy(GOOD)
    first_object(unknown[name])["extra"] = 1
    target = first_object(missing[name])
    del target[next(iter(target))]
    assert any("extra" in e for e in run(tmp_path / "a", unknown))
    assert any("required property" in e for e in run(tmp_path / "b", missing))


Change = Callable[[Any], None]


def put(file: str, *path: str | int, value: Any) -> Change:
    def change(docs: Any) -> None:
        node = docs[file]
        for key in path[:-1]:
            node = node[key]
        node[path[-1]] = value

    return change


W, X, Q = "words/hsk1.json", "exams/hsk1-full-1.json", "quiz/hsk1.json"
T, L, S = "talk/hsk1.json", "listening/clips.json", "speaking/hsk3-1.json"
BAD: list[tuple[str, Change, str]] = [
    # schema: levels are integers 1..7, ids have a pattern, null only where allowed
    ("level 8", put(W, 0, "level", value=8), "not one of"),
    ("level as text", put(W, 0, "level", value="1"), "not of type"),
    ("word id", put(W, 0, "id", value="喝"), "does not match"),
    ("null gloss", put(W, 0, "gloss", value=None), "not of type"),
    ("synonym group of one", put("words/synonyms.json", 0, value=["喝|hē"]), "too short"),
    ("canvas url", put(W, 0, "audio", "word", value="/_blob/ab"), "not valid"),
    ("examPart label", put(L, 0, "questions", 0, "examPart", value="HSK 3 · Listening 2"), "match"),
    # content.md rule 1
    ("duplicate word", put(W, 1, value={**WORD, "rank": 2}), "duplicate word id"),
    ("duplicate line", put(T, "starters", 0, value=line("f1")), "duplicate talk line id"),
    ("id and word differ", put(W, 0, "id", value="喝|hè"), "does not match"),
    # content.md rule 3, docs/test-me.md §5.5 rule 1
    ("hard example", put(W, 0, "example", "after", value="茶，也锻炼。"), "锻炼 is above HSK 1"),
    ("hard option", put(X, "items", 0, "options", 0, "word", value="锻炼"), "above HSK 1"),
    ("hard clip line", put(L, 0, "lines", 0, "zh", value="我锻炼。"), "above HSK 1"),
    # content.md rule 6
    ("no audio file", put(W, 0, "audio", "word", value="no.mp4"), "missing file assets/audio"),
    ("no picture", put(S, "pictures", 0, "image", value="no.webp"), "missing file assets/images"),
    # docs/test-me.md §5.5 rules 2-4
    ("grammar above level", put(T, "topics", 0, "targetGrammarIds", value=["G3-029"]), "grammar"),
    ("unknown grammar", put(X, "items", 0, "grammarId", value="G1-999"), "grammar"),
    ("item level", put(Q, "items", 0, "level", value=2), "level or mode"),
    ("handwriting", put(Q, "items", 0, "type", value="write_char_pinyin"), "not handwritten"),
    # content.md "Quiz and exam items"
    ("part count", put(X, "items", value=[item(f"hsk1-full-1/R1/{n}", "mock") for n in (1, 2)]),
     "exam-formats.json says"),
    ("item id", put(X, "items", 0, "itemId", value="hsk1-full-2/R1/1"), "must start with"),
    ("no such answer", put(X, "items", 0, "answer", "correctKey", value="C"), "no option C"),
    ("text option with null", put(X, "items", 0, "options", 0, "meaning", value=None), "nulls"),
    ("skill in a mock", put(X, "items", 0, "skill", value="reading"), "skill"),
    ("no stimulus", put(X, "items", 0, "stimulusId", value="hsk1-full-1/R1/s1"), "no stimulus"),
    # content.md "Ids" and "Word card"
    ("rank gap", put(W, 1, "rank", value=3), "rank must run"),
    ("unknown synonym", put("words/synonyms.json", 0, 1, value="水|shuǐ"), "no word card"),
    ("hard say", put(W, 0, "say", value="喝锻炼"), "above HSK 1"),
    # content.md "Character card"
    ("first level", put("characters/hsk2.json", 0, "firstLevel", value=2), "firstLevel"),
    # docs/writing.md, Sentence Practice
    ("short model", put("writing/sentences.json", 0, "minHanzi", value=20), "too short"),
    # docs/listening.md §4.2
    ("line audio", put(L, 0, "audio", "lines", value={}), "line audio"),
    ("clip answer", put(L, 0, "questions", 0, "correct", value=2), "no such option"),
    # docs/test-me-speaking.md §2
    ("speaking id", put(S, "questions", 0, "id", value="hsk3-2/S3/1"), "not in hsk3-1"),
]  # fmt: skip


@pytest.mark.parametrize("change,message", [b[1:] for b in BAD], ids=[b[0] for b in BAD])
def test_bad_examples_fail(tmp_path: Path, change: Change, message: str) -> None:
    docs = copy.deepcopy(GOOD)
    change(docs)
    errors = run(tmp_path, docs)
    assert any(message in e for e in errors), errors


def stimulus(path: str | None) -> dict[str, Any]:
    return {
        "stimulusId": "hsk1-full-1/R1/s1", "level": 1, "section": "listening", "part": "R1",
        "kind": "audio_sentence", "passage": None, "bank": None, "mediaAssets": [],
        "audio": {"path": path, "script": "我喝茶。", "introScript": None, "playCount": 2,
                  "pauseBetweenPlaysSec": 3, "durationSec": None, "voices": []},
    }  # fmt: skip


def test_a_mock_has_no_silent_audio(tmp_path: Path) -> None:
    """docs/contracts/content.md, Quiz and exam items."""
    docs = copy.deepcopy(GOOD)
    docs[X]["stimuli"] = [stimulus(None)]
    assert any("no audio" in e for e in run(tmp_path / "a", docs))
    docs[X]["stimuli"] = [stimulus("w.mp4")]
    assert run(tmp_path / "b", docs) == []


def test_an_item_needs_a_target_of_its_level(tmp_path: Path) -> None:
    """docs/test-me.md §5.5 rule 2."""
    docs = copy.deepcopy(GOOD)
    docs["quiz/hsk2.json"] = {"stimuli": [], "items": [item("hsk2-qq-tea", "quick_quiz")]}
    docs["quiz/hsk2.json"]["items"][0]["level"] = 2
    assert run(tmp_path, docs) == ["quiz/hsk2.json: hsk2-qq-tea: nothing from HSK 2"]


def test_unlisted_file_fails(tmp_path: Path) -> None:
    """docs/contracts/content.md, Files."""
    assert any("not a content file" in e for e in run(tmp_path, {"words/hsk9.json": []}))


@pytest.mark.parametrize("section", ["5.1", "5.2"])
def test_spec_examples_match_the_schemas(section: str) -> None:
    """docs/test-me.md §5: the JSON examples are valid."""
    text = (C.ROOT / "docs" / "test-me.md").read_text(encoding="utf-8")
    block = re.search(rf"### {section}.*?```json\n(.*?)```", text, re.S)
    assert block
    name = "stimulus" if section == "5.1" else "item"
    validator = C.schema_validator("test-items").evolve(
        schema={"$ref": f"test-items.schema.json#/$defs/{name}"}
    )
    assert [e.message for e in validator.iter_errors(json.loads(block[1]))] == []

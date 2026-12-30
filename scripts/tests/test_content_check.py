"""Good and bad examples for every schema, and one test per rule of content_check.py."""

import copy
import json
import shutil
import struct
import sys
import unicodedata
from collections.abc import Callable
from pathlib import Path
from typing import Any

import pytest

import content_check as C
import vocab_check as V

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
CLIP: dict[str, Any] = {
    "id": "hsk1-tea", "level": 1, "type": "phrases", "examPart": None,
    "topics": ["Daily Life: Dining"], "grammarIds": [], "titleEn": "Tea", "titleZh": "喝茶",
    "titlePinyin": "hē chá",
    "speakerSummary": "1 speaker", "audio": {"full": "w.mp4", "lines": {"1": "w.mp4"}},
    "lines": [{"id": 1, "speaker": "A", "startSec": 0, "endSec": 2, "bars": [1], "zh": "我喝茶。",
               "pinyin": "Wǒ hē chá.", "english": "I drink tea."}],
    "questions": [{"id": "hsk1-tea/q1", "examPart": "L2", "format": "spoken_mcq",
                   "promptZh": "喝茶", "promptPinyin": "hē chá",
                   "spoken": {"src": "w.mp4", "sec": 2},
                   "options": [{"text": "茶", "pinyin": "chá"}, {"text": "水", "pinyin": "shuǐ"},
                               {"text": "我", "pinyin": "wǒ"}],
                   "correct": 0,
                   "evidenceLineIds": [1], "evidenceRange": None, "evidenceQuotePy": None,
                   "grammarIds": [], "grammarSummary": "喝 + noun (hē + noun)",
                   "explanation": "Tea."}],
}  # fmt: skip


def speaking_format(level: int) -> dict[str, Any]:
    counts = (8, 5, 2) if level == 3 else (2, 1, 2)
    return {
        "parts": [{"name": f"S{n}", "items": c} for n, c in enumerate(counts, 1)],
        "minutes": 15,
    }


def exam_format(level: int) -> dict[str, Any]:
    listening = [{"id": f"L{n}", "items": 1} for n in range(1, 5)]
    sections = [
        {"id": "R", "minutes": 1, "parts": [{"id": "R1", "items": 1}]},
        {"id": "L", "minutes": 1, "parts": listening},
    ]
    return {
        "level": level, "listenPlays": 2, "transferMin": 0, "computerOnly": False, "pinyin": "all",
        "maxScore": None if level == 7 else 200, "passScore": None if level == 7 else 120,
        "official": level < 5, "writingMinChars": [],
        "sections": sections, "miniSections": None if level == 7 else sections,
        "speaking": None if level <= 2 else speaking_format(level),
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
        {"id": "hsk1-he", "level": 1, "wordId": "喝|hē", "word": "喝", "minHanzi": 6,
         "image": "writing/task-01.webp", "alt": "A cup of tea.", "modelSentence": SENTENCE}
    ],
    "listening/clips.json": [CLIP],
    "talk/hsk1.json": {
        "opener": line("f1"), "starters": [line("s1_1")],
        "topics": [{"id": "l1_tea", "title": "Tea", "hanzi": "喝茶", "pinyin": "hē chá",
                    "scene": "Have tea.", "targetGrammarIds": ["G1-005"],
                    "firstMessage": line("l1_tea_open")}],
    },
    "speaking/hsk3-1.json": {
        "setId": "hsk3-1", "level": 3,
        "repeat": [{"id": f"hsk3-1/S1/{n}", "hanzi": "喝" * n + "茶。",
                    "pinyin": "Hē " + "hē " * (n - 1) + "chá.",
                    "grammarIds": [], "audio": "w.mp4"} for n in range(1, 9)],
        "pictures": [{"id": f"hsk3-1/S2/{n}", "image": f"speaking/tea{n}.webp",
                      "alt": f"Cup {n} of tea."} for n in range(1, 6)],
        "questions": [{"id": f"hsk3-1/S3/{n}", "hanzi": text}
                      for n, text in ((1, "你喜欢喝茶吗？"), (2, "你喝茶吗？"))],
    },
    "games/sentences/rules.json": [{"id": "who-does-what", "line": "Who, does, what."}],
    "games/sentences/hsk1.json": [
        {"id": "hsk1-s-001", "level": 1, "step": 1, "wordId": "喝|hē", "english": "I drink tea.",
         "tiles": [{"hanzi": "我", "pinyin": "wǒ", "role": "Who", "clause": 0},
                   {"hanzi": "喝", "pinyin": "hē", "role": "Does", "clause": 0},
                   {"hanzi": "茶", "pinyin": "chá", "role": "What", "clause": 0}],
         "orders": [[0, 1, 2]], "spoken": [],
         "clauses": [{"label": None, "ruleId": "who-does-what"}],
         "audio": None}
    ],
    "games/tones.json": [{"wordId": "喝|hē", "tones": [1], "note": None}],
}  # fmt: skip


# the word lists the fixtures are checked against: two HSK 1 words, nothing else
LISTS: C.Lists = {n: {} for n in range(1, 8)} | {1: {("喝", "hē"): [], ("茶", "chá"): []}}


def mp4(length: float) -> bytes:
    """The movie header of a recording that lasts `length` seconds."""
    return b"mvhd" + bytes(12) + struct.pack(">II", 1000, int(length * 1000))  # version 0


# what the fixtures' one recording says
# the last one names the full recording of the clip
SAID = (
    "我喝茶。", "喝茶", "你好！",
    *("喝" * n + "茶。" for n in range(1, 9)),  # the speaking set's sentences
    "the line of `hsk1-tea`",
)  # fmt: skip


def webp(width: int = 1024, height: int = 768) -> bytes:
    """The header of a lossy WebP picture of this size."""
    start = b"RIFF" + bytes(4) + b"WEBPVP8 " + bytes(10)
    return start + struct.pack("<HH", width, height)


def build(tmp_path: Path, docs: dict[str, Any]) -> Path:
    files = {
        "audio/w.mp4": mp4(2),
        "images/tea.webp": b"",
        **{f"images/speaking/tea{n}.webp": webp() for n in range(1, 6)},
        "images/writing/task-01.webp": webp(),
    }
    for name, data in files.items():
        path = tmp_path / "assets" / name
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_bytes(data)
    rows = "".join(f"| `w.mp4` | Yun | {text} | test |\n" for text in SAID)
    (tmp_path / "assets" / "audio" / "README.md").write_text(rows, encoding="utf-8")
    for name, doc in docs.items():
        path = tmp_path / "content" / name
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(json.dumps(doc, ensure_ascii=False), encoding="utf-8")
    return tmp_path / "content"


def result(
    tmp_path: Path,
    docs: dict[str, Any],
    expected: dict[str, int] | None = None,
    lists: C.Lists = LISTS,
) -> C.Result:
    content = build(tmp_path, docs)
    expected = {n: C.size(d) for n, d in docs.items()} if expected is None else expected
    return C.check(content, tmp_path / "assets", expected, lists)


def run(tmp_path: Path, docs: dict[str, Any]) -> list[str]:
    return result(tmp_path, docs).errors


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


W = "words/hsk1.json"
GS, GT = "games/sentences/hsk1.json", "games/tones.json"
T, L, S = "talk/hsk1.json", "listening/clips.json", "speaking/hsk3-1.json"
BAD: list[tuple[str, Change, str]] = [
    # schema: levels are integers 1..7, ids have a pattern, null only where allowed
    ("level 8", put(W, 0, "level", value=8), "not one of"),
    ("level as text", put(W, 0, "level", value="1"), "not of type"),
    ("word id", put(W, 0, "id", value="喝"), "does not match"),
    ("null gloss", put(W, 0, "gloss", value=None), "not of type"),
    ("synonym group of one", put("words/synonyms.json", 0, value=["喝|hē"]), "too short"),
    ("canvas url", put(W, 0, "audio", "word", value="/_blob/ab"), "does not match"),
    ("examPart label", put(L, 0, "questions", 0, "examPart", value="Listening 2"), "examPart"),
    # content.md rule 1
    ("duplicate word", put(W, 1, value={**WORD, "rank": 2}), "duplicate word id"),
    ("duplicate line", put(T, "starters", 0, value=line("f1")), "duplicate talk line id"),
    ("id and word differ", put(W, 0, "id", value="喝|hè"), "does not match"),
    # content.md rule 3, docs/test-me.md §5.5 rule 1
    ("hard example", put(W, 0, "example", "after", value="茶，也锻炼。"), "锻炼 is above HSK 1"),
    ("hard clip line", put(L, 0, "lines", 0, "zh", value="我锻炼。"), "above HSK 1"),
    # content.md rule 6
    ("no audio file", put(W, 0, "audio", "word", value="no.mp4"), "missing file assets/audio"),
    ("no picture", put(S, "pictures", 0, "image", value="no.webp"), "missing file assets/images"),
    # docs/test-me.md §5.5 rules 2-4
    ("grammar above level", put(T, "topics", 0, "targetGrammarIds", value=["G3-029"]), "grammar"),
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
    ("clip answer", put(L, 0, "questions", 0, "correct", value=3), "no such option"),
    # docs/test-me-speaking.md §2
    ("speaking id", put(S, "questions", 0, "id", value="hsk3-2/S3/1"), "not in hsk3-1"),
]  # fmt: skip


@pytest.mark.parametrize("change,message", [b[1:] for b in BAD], ids=[b[0] for b in BAD])
def test_bad_examples_fail(tmp_path: Path, change: Change, message: str) -> None:
    docs = copy.deepcopy(GOOD)
    change(docs)
    errors = run(tmp_path, docs)
    assert any(message in e for e in errors), errors


def test_unlisted_file_fails(tmp_path: Path) -> None:
    """docs/contracts/content.md, Files."""
    assert any("not a content file" in e for e in run(tmp_path, {"words/hsk9.json": []}))


# The breaker's inputs on pull request 4, each as it slipped through or was wrongly refused.


@pytest.mark.parametrize("text", ["二十分钟", "十分钟", "晚二十分钟开"])
def test_any_split_within_the_level_passes(text: str) -> None:
    checker = C.Checker(C.ROOT / "assets", LISTS)
    checker.text(1 if text != "晚二十分钟开" else 3, text)
    assert checker.errors == []


def test_no_split_within_the_level_fails() -> None:
    checker = C.Checker(C.ROOT / "assets", LISTS)
    checker.text(1, "钟")
    assert checker.errors == [": 钟 is above HSK 1"]


@pytest.mark.parametrize("word", ["教育", "信息", "爱情"])
def test_easy_characters_pass_with_a_warning(tmp_path: Path, word: str) -> None:
    docs = {"talk/hsk3.json": copy.deepcopy(GOOD["talk/hsk1.json"])}
    docs["talk/hsk3.json"]["opener"].update(hanzi=word, pinyin=PINYIN[word])
    docs["talk/hsk3.json"]["starters"][0]["id"] = "s3_1"
    checked = result(tmp_path, docs)
    assert checked.errors == []
    assert checked.resplit == [f"talk/hsk3.json: {word} is above HSK 3"]


PINYIN = {"教育": "jiàoyù", "信息": "xìnxī", "爱情": "àiqíng"}


def character(char: str, pinyin: str, word: str, before: str, pinyin_before: str) -> dict[str, Any]:
    return {
        "char": char, "pinyin": pinyin, "meaning": "x", "level": 3, "firstLevel": 3,
        "exampleWord": {"word": char, "pinyin": pinyin},
        "recall": {"before": before, "after": "。", "pinyinBefore": pinyin_before,
                   "pinyinAfter": "", "english": "x"},
        "audio": {"char": None, "sentence": None},
    }  # fmt: skip


@pytest.mark.parametrize(("char", "pinyin"), [("净", "jìng"), ("重", "zhòng")])
def test_a_character_standing_alone_has_no_ceiling(tmp_path: Path, char: str, pinyin: str) -> None:
    """docs/test-me.md §5.5: 净 is an HSK 6 word and 重 an HSK 4 word, both written at HSK 3."""
    docs = {"characters/hsk3.json": [character(char, pinyin, char, "很", "Hěn")]}
    assert run(tmp_path / "a", docs) == []
    docs["characters/hsk3.json"][0]["recall"].update(before="教育很", pinyinBefore="Jiàoyù hěn")
    assert any("教育" in w for w in result(tmp_path / "b", docs).resplit)
    docs["characters/hsk3.json"][0]["recall"].update(before="钟很", pinyinBefore="Zhōng hěn")
    assert any("钟 is above HSK 3" in e for e in run(tmp_path / "c", docs))


def test_a_component_standing_alone_has_no_ceiling(tmp_path: Path) -> None:
    docs = {"characters/groups.json": {
        "components": [{"component": "冫", "name": "ice", "pinyin": "bīng", "chars": ["净"]}],
        "lookalikes": [["净", "静"]],
    }}  # fmt: skip
    assert run(tmp_path, docs) == []


@pytest.mark.parametrize(
    ("word", "pinyin"), [("尽管", "jǐnguǎn"), ("钟", "zhōng"), ("猫狗", "māo gǒu")]
)
def test_a_word_card_must_be_in_the_list_of_its_level(
    tmp_path: Path, word: str, pinyin: str
) -> None:
    card = {**WORD, "id": f"{word}|{pinyin}", "word": word, "pinyin": pinyin, "rank": 3,
            "parts": [{"char": c, "pinyin": p, "meaning": "x"}
                      for c, p in zip(word, pinyin.split(), strict=False)],
            "example": {"before": "", "after": "。", "pinyin": pinyin, "english": "x"}}  # fmt: skip
    errors = run(tmp_path, {"words/hsk1.json": [WORD, TEA, card]})
    assert any("not in the word list of HSK 1" in e for e in errors), errors


def test_a_later_sense_is_listed_through_also_in_levels(tmp_path: Path) -> None:
    lists = {**LISTS, 1: {("喝", "hē"): [3], ("茶", "chá"): []}}
    sense = {**WORD, "id": "喝|hē@3", "level": 3, "sense": 3, "rank": 1}
    docs = {"words/hsk3.json": [sense]}
    assert result(tmp_path / "a", docs, lists=lists).errors == []
    assert any("not in the word list" in e for e in run(tmp_path / "b", docs))


def test_a_word_note_is_checked(tmp_path: Path) -> None:
    docs = copy.deepcopy(GOOD)
    docs[W][0]["note"] = "尽管"
    assert any("尽 is above" in e or "尽管 is above" in e for e in run(tmp_path, docs))


@pytest.mark.parametrize(
    ("file", "path"),
    [
        (W, (0, "pinyin")),
        (W, (0, "example", "pinyin")),
        (L, (0, "lines", 0, "pinyin")),
        (L, (0, "titlePinyin")),
        (T, ("opener", "pinyin")),
        (S, ("repeat", 0, "pinyin")),
        ("characters/hsk2.json", (0, "recall", "pinyinBefore")),
        ("writing/sentences.json", (0, "modelSentence", "pinyin")),
    ],
)
def test_pinyin_without_tone_marks_fails(
    tmp_path: Path, file: str, path: tuple[str | int, ...]
) -> None:
    docs = copy.deepcopy(GOOD)
    node: Any = docs[file]
    for key in path[:-1]:
        node = node[key]
    node[path[-1]] = "".join(
        c for c in unicodedata.normalize("NFD", node[path[-1]]) if not unicodedata.combining(c)
    )
    errors = run(tmp_path, docs)
    assert any("dictionary" in e for e in errors), errors


def test_option_pinyin_is_checked(tmp_path: Path) -> None:
    docs = copy.deepcopy(GOOD)
    docs[L][0]["questions"][0]["options"][0]["pinyin"] = "cha"
    assert any("dictionary" in e for e in run(tmp_path, docs))


def test_a_neutral_tone_is_correct_where_the_word_has_one() -> None:
    checker = C.Checker(C.ROOT / "assets", LISTS)
    checker.pinyin("他是我的朋友。", "Tā shì wǒ de péngyou.")
    assert checker.errors == []


def test_a_speaking_set_has_the_blueprint_counts(tmp_path: Path) -> None:
    docs = copy.deepcopy(GOOD)
    for part in ("repeat", "pictures", "questions"):
        del docs[S][part][1:]
    assert any("[1, 1, 1]" in e and "[8, 5, 2]" in e for e in run(tmp_path, docs))


def drafted_speaking(tmp_path: Path, change: Change) -> list[str]:
    """The errors with the speaking set moved from the content to the drafts."""
    docs = copy.deepcopy(GOOD)
    change(docs)
    drafted = docs.pop(S)
    content = build(tmp_path, docs)
    path = tmp_path / "drafts" / S
    path.parent.mkdir(parents=True)
    path.write_text(json.dumps(drafted, ensure_ascii=False), encoding="utf-8")
    expected = {n: C.size(d) for n, d in docs.items()}
    drafts = tmp_path / "drafts"
    return C.check(content, tmp_path / "assets", expected, LISTS, drafts).errors


def test_a_draft_speaking_set_may_wait_for_its_pictures(tmp_path: Path) -> None:
    change = put(S, "pictures", 0, "image", value="speaking/later.webp")
    assert drafted_speaking(tmp_path / "a", change) == []
    released = copy.deepcopy(GOOD)
    change(released)
    errors = run(tmp_path / "b", released)
    assert any("missing file assets/images/speaking/later.webp" in e for e in errors)


def test_a_draft_speaking_set_is_checked(tmp_path: Path) -> None:
    errors = drafted_speaking(tmp_path, put(S, "questions", 0, "hanzi", value="尽管"))
    assert any(e.startswith(f"drafts/{S}: ") and "尽管 is above" in e for e in errors)


def test_nothing_comes_twice_in_a_speaking_set(tmp_path: Path) -> None:
    fields = (
        ("sentence", "repeat", "hanzi"),
        ("picture", "pictures", "image"),
        ("description", "pictures", "alt"),
        ("question", "questions", "hanzi"),
    )
    for what, part, field in fields:
        docs = copy.deepcopy(GOOD)
        docs[S][part][1][field] = docs[S][part][0][field]
        assert any(f"the same {what} twice" in e for e in run(tmp_path / what, docs)), what


@pytest.mark.parametrize(
    "data, said",
    [(webp(640, 480), "not a WebP of 1024 x 768"), (webp() + bytes(200_000), "over 200000 bytes")],
    ids=["size", "weight"],
)
def test_a_wrong_speaking_picture_fails(tmp_path: Path, data: bytes, said: str) -> None:
    content = build(tmp_path, GOOD)
    (tmp_path / "assets" / "images" / "speaking" / "tea1.webp").write_bytes(data)
    expected = {n: C.size(d) for n, d in GOOD.items()}
    errors = C.check(content, tmp_path / "assets", expected, LISTS).errors
    assert errors == [f"{S}: speaking/tea1.webp: {said}"]


def test_a_speaking_set_is_a_draft_or_shipped_not_both(tmp_path: Path) -> None:
    content = build(tmp_path, GOOD)
    path = tmp_path / "drafts" / S
    path.parent.mkdir(parents=True)
    shutil.copy(content / S, path)
    expected = {n: C.size(d) for n, d in GOOD.items()}
    drafts = tmp_path / "drafts"
    errors = C.check(content, tmp_path / "assets", expected, LISTS, drafts).errors
    assert f"drafts/{S}: the file is in data/content/ already" in errors


def test_a_missing_folder_fails(tmp_path: Path) -> None:
    assert C.main([str(tmp_path / "contnet")]) == 1
    assert "folder is missing" in C.check(tmp_path / "contnet").errors[0]


def test_an_exported_file_cannot_disappear_or_shrink(tmp_path: Path) -> None:
    expected = {n: C.size(d) for n, d in GOOD.items()}
    docs = copy.deepcopy(GOOD)
    del docs["listening/clips.json"]
    docs["words/synonyms.json"] = []
    errors = result(tmp_path, docs, expected).errors
    assert "listening/clips.json: expected file is missing" in errors
    assert "words/synonyms.json: has 0 entries, EXPECTED says 1" in errors


def test_a_new_file_must_be_listed(tmp_path: Path) -> None:
    errors = result(tmp_path, {"words/synonyms.json": []}, {}).errors
    assert errors == ["words/synonyms.json: add it to EXPECTED in content_check.py"]


def test_a_word_list_cannot_be_cut(tmp_path: Path) -> None:
    errors = result(tmp_path, {"words/hsk1.json": [WORD]}, lists=C.word_lists()).errors
    assert sum("no card for" in e for e in errors) == 299


@pytest.mark.parametrize("name", ["W.mp4", "R11/w.mp4"])
def test_the_case_of_a_path_counts_on_every_system(tmp_path: Path, name: str) -> None:
    (tmp_path / "assets" / "audio" / "r11").mkdir(parents=True)
    (tmp_path / "assets" / "audio" / "r11" / "w.mp4").touch()
    docs = copy.deepcopy(GOOD)
    docs[W][0]["audio"]["word"] = name
    assert any("missing file" in e for e in run(tmp_path, docs))


@pytest.mark.parametrize(
    "raw",
    [b"[", b"\xef\xbb\xbf[]", b"\xff", b'[{"a": 1, "a": 2}]', b"[NaN]"],
    ids=["broken", "bom", "not-utf8", "duplicate-key", "nan"],
)
def test_an_unreadable_file_is_reported_by_name(tmp_path: Path, raw: bytes) -> None:
    content = build(tmp_path, {"talk/hsk1.json": {}})
    (content / "words").mkdir()
    (content / "words" / "synonyms.json").write_bytes(raw)
    errors = C.check(content, tmp_path / "assets", {}, LISTS).errors
    assert any(e.startswith("words/synonyms.json: cannot read") for e in errors), errors
    assert any(e.startswith("talk/hsk1.json") for e in errors), errors


@pytest.mark.parametrize(
    ("field", "value"),
    [
        ("pinyin", unicodedata.normalize("NFD", "hē")),
        ("id", "喝|hē "),
        ("gloss", "   "),
    ],
)
def test_text_is_normalised_and_trimmed(tmp_path: Path, field: str, value: str) -> None:
    docs = copy.deepcopy(GOOD)
    docs[W][0][field] = value
    assert any("not NFC" in e for e in run(tmp_path, docs))


@pytest.mark.parametrize(
    ("path", "value", "message"),
    [
        (("lines", 0, "endSec"), 0.5, "ends before it starts"),
        (("questions", 0, "evidenceRange"), [50, 99], "outside its line"),
        (("questions", 0, "evidenceQuotePy"), "hē shuǐ", "not in its evidence line"),
        # the app looks for the quote as it is written, so a lost comma or space finds no line
        (("questions", 0, "evidenceQuotePy"), "h ē", "not written as its line"),
    ],
)
def test_clip_times_and_evidence(
    tmp_path: Path, path: tuple[str | int, ...], value: Any, message: str
) -> None:
    docs = copy.deepcopy(GOOD)
    docs[L][0]["lines"][0].update(startSec=1, endSec=2)
    docs[L][0]["questions"][0]["evidenceQuotePy"] = "hē"  # a range needs its quote
    put(L, 0, *path, value=value)(docs)
    assert any(message in e for e in run(tmp_path, docs))


SECOND_LINE = CLIP["lines"][0] | {"id": 2, "startSec": 1, "endSec": 4}
SPOKEN = CLIP["questions"][0] | {"promptZh": "喝茶", "spoken": {"src": "w.mp4", "sec": 4}}


@pytest.mark.parametrize(
    ("change", "message"),
    [
        (put(L, 0, "lines", 0, "endSec", value=1), "line 1 does not fit"),
        (put(L, 0, "lines", 0, "endSec", value=3), "the lines end at 3 s"),
        (put(L, 0, "questions", 0, "spoken", value=SPOKEN["spoken"]), "spoken.sec is 4"),
        (put(L, 0, "questions", 0, "options", value=[{"text": "茶"}] * 2), "two options"),
    ],
)
def test_a_clip_that_does_not_match_itself(tmp_path: Path, change: Change, message: str) -> None:
    """docs/listening.md §4.2: measured times, one right answer. The fixture's recording is 2 s."""
    docs = copy.deepcopy(GOOD)
    change(docs)
    assert any(message in e for e in run(tmp_path, docs))


@pytest.mark.parametrize(
    ("level", "fields", "message"),
    [
        (1, {"promptPinyin": None}, "promptPinyin is for HSK 1-2"),
        (3, {}, "promptPinyin is for HSK 1-2"),
        (1, {"promptZh": None}, "promptPinyin is for HSK 1-2"),
        (1, {"promptPinyin": "hē chā"}, "喝茶: pinyin"),
        (1, {"grammarSummary": "喝 + noun"}, "grammarSummary without pinyin"),
        (1, {"grammarSummary": "喝 + noun (hè + noun)"}, "喝: pinyin"),
        (1, {"promptZh": None}, "needs promptZh"),
        (1, {"spoken": None}, "needs spoken"),
        (1, {"format": "teaching_mcq", "examPart": None}, "needs promptEn"),
        (1, {"options": [{"text": "茶"}, {"text": "水"}]}, "option pinyin"),
        (3, {}, "option pinyin"),
        (1, {"examPart": "L9"}, "examPart L9 is no spoken question of HSK 1"),
        (1, {"examPart": "L1"}, "examPart L1 is no spoken question"),
        (1, {"examPart": "R1"}, "examPart R1 is no spoken question"),
        (2, {"examPart": "L4"}, "examPart L4 is no spoken question"),
        (1, {"examPart": None}, "a spoken question has an examPart"),
        (1, {"format": "teaching_mcq"}, "a teaching question has no examPart"),
        (1, {"format": "picture_choice"}, "no rules yet for a picture_choice question"),
        (1, {"spoken": {"src": "w.mp4", "sec": 1}}, "spoken.sec is 1"),
        (2, {}, "no word of HSK 2"),
        (
            1,
            {"options": [{"text": "茶", "pinyin": "chá"}, {"text": "水", "pinyin": "shuǐ"}]},
            "has 3 options",
        ),
        (1, {"evidenceLineIds": []}, "no evidence line"),
        (1, {"evidenceRange": [0, 2]}, "evidenceRange without evidenceQuotePy"),
        (1, {"evidenceRange": [0, 9], "evidenceQuotePy": "Wǒ hē chá."}, "outside its line"),
        (1, {"promptZh": "我喝", "promptPinyin": "wǒ hē"}, "w.mp4 does not say 我喝"),
    ],
)
def test_the_shape_of_a_question(
    tmp_path: Path, level: int, fields: dict[str, Any], message: str
) -> None:
    """docs/listening.md §4.2, §5.1 and §5.2. A None field is left out."""
    docs = copy.deepcopy(GOOD)
    clip = docs[L][0]
    clip["level"] = level
    question = clip["questions"][0] | fields
    drop = {k for k, v in fields.items() if v is None and k != "examPart"}
    clip["questions"][0] = {k: v for k, v in question.items() if k not in drop}
    assert any(message in e for e in run(tmp_path, docs))


def test_a_clip_exam_part_is_of_its_level(tmp_path: Path) -> None:
    """docs/listening.md §4.2."""
    docs = copy.deepcopy(GOOD)
    docs[L][0]["examPart"] = "L3"
    assert any("hsk1-tea: examPart L3" in e for e in run(tmp_path, docs))


@pytest.mark.parametrize(
    ("change", "message"),
    [
        (put("talk/hsk1.json", "opener", "id", value="banana"), "banana: not the id"),
        (put("talk/hsk1.json", "opener", "id", value="f1_l2"), "f1_l2: not the id"),
        (put("talk/hsk1.json", "starters", 0, "id", value="s3_99"), "s3_99: not the id"),
        (put("talk/hsk1.json", "topics", 0, "firstMessage", "id", value="zzz"), "zzz: not the id"),
    ],
)
def test_a_talk_line_id_has_its_form(tmp_path: Path, change: Change, message: str) -> None:
    """docs/contracts/content.md "Ids"."""
    docs = copy.deepcopy(GOOD)
    change(docs)
    assert any(message in e for e in run(tmp_path, docs))


def test_lines_that_end_before_the_recording_does(tmp_path: Path) -> None:
    """docs/listening.md §4.2. The fixture's recording is 2 s."""
    docs = copy.deepcopy(GOOD)
    docs[L][0]["lines"][0]["endSec"] = 1
    assert any("the lines end at 1 s" in e for e in run(tmp_path, docs))


def test_a_recording_with_no_readable_length(tmp_path: Path) -> None:
    """docs/listening.md §4.2: the times are compared with the recordings."""
    content = build(tmp_path, GOOD)
    (tmp_path / "assets" / "audio" / "w.mp4").write_bytes(b"not a movie")
    expected = {n: C.size(d) for n, d in GOOD.items()}
    errors = C.check(content, tmp_path / "assets", expected, LISTS).errors
    assert any("cannot read the length" in e for e in errors)


def test_options_are_told_apart_by_their_picture(tmp_path: Path) -> None:
    """docs/listening.md §4.2."""
    docs = copy.deepcopy(GOOD)
    options = docs[L][0]["questions"][0]["options"]
    for option in options:
        option["image"] = "tea.webp"
    assert any("two options" in e for e in run(tmp_path, docs))


def test_several_grammar_patterns_are_read_one_by_one(tmp_path: Path) -> None:
    """docs/listening.md §4.2."""
    docs = copy.deepcopy(GOOD)
    docs[L][0]["questions"][0]["grammarSummary"] = "喝 (hē) · 茶 (chá)"
    assert run(tmp_path, docs) == []


def test_lines_are_in_time_order(tmp_path: Path) -> None:
    """docs/listening.md §4.2."""
    docs = copy.deepcopy(GOOD)
    docs[L][0]["lines"].append(SECOND_LINE)
    docs[L][0]["audio"]["lines"]["2"] = "w.mp4"
    assert any("does not start where the one before ends" in e for e in run(tmp_path, docs))


def test_the_evidence_pinyin_reads_the_marked_slice(tmp_path: Path) -> None:
    """docs/listening.md §4.2: evidenceQuotePy is the pinyin of the slice."""
    docs = copy.deepcopy(GOOD)
    docs[L][0]["questions"][0].update(evidenceRange=[0, 2], evidenceQuotePy="hē chá.")
    assert any("我喝" in e for e in run(tmp_path, docs))


@pytest.mark.parametrize(("version", "length"), [(0, 2.5), (1, 7.25)])
def test_the_length_of_a_recording(tmp_path: Path, version: int, length: float) -> None:
    """docs/listening.md §4.2: the lengths of both header versions."""
    head = bytes([version, 0, 0, 0])
    times = bytes(16) if version else bytes(8)
    form = ">IQ" if version else ">II"
    clip = tmp_path / "a.mp4"
    clip.write_bytes(b"mvhd" + head + times + struct.pack(form, 1000, int(length * 1000)))
    assert C.seconds(clip) == length


def test_a_file_without_a_movie_header_has_no_length(tmp_path: Path) -> None:
    """docs/listening.md §4.2: no header, no length."""
    clip = tmp_path / "a.mp4"
    clip.write_bytes(b"not a movie")
    assert C.seconds(clip) is None


@pytest.mark.parametrize(
    "data",
    [b"x" * 64, b"mvhd" + bytes(12) + struct.pack(">II", 0, 2000)],
    ids=["long file with no header", "no time scale"],
)
def test_a_header_that_cannot_be_read(tmp_path: Path, data: bytes) -> None:
    """docs/listening.md §4.2: a length is measured, never guessed."""
    clip = tmp_path / "a.mp4"
    clip.write_bytes(data)
    assert C.seconds(clip) is None


@pytest.mark.parametrize(
    ("word", "pinyin", "parts"),
    [
        ("清楚", "qīngchu", ["qīng", "chǔ"]),
        ("哪儿", "nǎr", ["nǎ", "r"]),
        ("谁", "shéi/shuí", ["shéi"]),
    ],
)
def test_parts_read_the_word(word: str, pinyin: str, parts: list[str]) -> None:
    assert all(C.parts_read(parts, reading) for reading in pinyin.split("/")[:1])
    assert not C.parts_read(["a"] * len(word), pinyin.split("/")[0])


def add_copy(file: str, *path: str | int) -> Change:
    """Append a second copy of the first entry of the list at `path`."""

    def change(docs: Any) -> None:
        node = docs[file]
        for key in path:
            node = node[key]
        node.append(copy.deepcopy(node[0]))

    return change


def fmt(level: int, *path: str | int, value: Any) -> Change:
    return put(F, "levels", level - 1, *path, value=value)


F, K, G = "exam-formats.json", "characters/hsk2.json", "characters/groups.json"
P = "writing/sentences.json"
TWICE = [{"id": "R1", "items": 1}, {"id": "R1", "items": 1}]
MAN = {"component": "人", "name": "person", "pinyin": "ren", "chars": ["你"]}

# one bad example per check, under the document that sets the rule
RULES: list[tuple[str, Change, str]] = [
    # docs/contracts/content.md, rule 1 (ids) and "Ids"
    ("two characters", add_copy(K), "duplicate character id"),
    ("two components", add_copy(G, "components"), "duplicate component id"),
    ("two writing tasks", add_copy(P), "duplicate writing task id"),
    ("two clips", add_copy("listening/clips.json"), "duplicate clip id"),
    ("two questions", add_copy(L, 0, "questions"), "duplicate clip question id"),
    ("two topics", add_copy(T, "topics"), "duplicate topic id"),
    ("two speaking items", add_copy(S, "questions"), "duplicate speaking item id"),
    ("two line ids", add_copy(L, 0, "lines"), "repeated line id"),
    ("question of another clip", put(L, 0, "questions", 0, "id", value="hsk1-x/q1"),
     "not in clip"),
    ("set id and file name", put(S, "setId", value="hsk3-2"), "setId, level, name"),
    # docs/contracts/content.md, rule 3
    ("digit with pinyin", put(T, "opener", "hanzi", value="我3。"), "write numbers"),
    ("digit in say", put(W, 0, "say", value="喝3"), "'喝3': write numbers"),
    ("digit in a task word", put(P, 0, "word", value="3"), "'3': write numbers"),
    ("digit in a prompt", put(L, 0, "questions", 0, "promptZh", value="茶3"),
     "'茶3': write numbers"),
    ("letter in an option", put(L, 0, "questions", 0, "options", 0, "text", value="茶A"),
     "'茶A': write numbers"),
    ("digit in a question", put(S, "questions", 0, "hanzi", value="茶3"), "'茶3': write numbers"),
    ("hard speaking question", put(S, "questions", 0, "hanzi", value="尽管"), "尽管 is above"),
    ("speaking picture place", put(S, "pictures", 0, "image", value="tea.webp"), "under speaking/"),
    ("speaking description", put(S, "pictures", 0, "alt", value="A cup of 茶."), "is in English"),
    ("speaking recording", put(S, "repeat", 0, value={
        "id": "hsk3-1/S1/1", "hanzi": "茶。", "pinyin": "Chá.", "grammarIds": [],
        "audio": "w.mp4"}), "does not say"),
    ("speaking unrecorded", put(S, "repeat", 0, "audio", value=None), "recording for each"),
    ("hard part meaning", put(W, 0, "parts", 0, "meaning", value="尽管"), "尽管 is above"),
    ("hard writing model", put(P, 0, "modelSentence", "english", value="尽管"), "尽管 is above"),
    ("hard topic scene", put(T, "topics", 0, "scene", value="尽管"), "尽管 is above"),
    ("hard first message", put(T, "topics", 0, "firstMessage", "hanzi", value="尽管"),
     "尽管 is above"),
    # docs/contracts/content.md, "Word card" and "Character card and writing"
    ("level of another file", put(W, 0, "level", value=2), "wrong level"),
    ("parts spell another word", put(W, 0, "parts", 0, "char", value="茶"), "wrong parts"),
    ("parts pinyin", put(W, 0, "parts", 0, "pinyin", value="he"), "does not read the word"),
    ("measure word pinyin",
     put(W, 0, "measureWords", value=[{"word": "杯", "pinyin": "bei"}]), "杯: pinyin"),
    ("say without the word", put(W, 0, "say", value="茶"), "say must contain"),
    ("card above handwriting", put(K, 0, "level", value=3), "爱: level"),
    ("no stroke file", put(K, 0, "char", value="龘"), "龘: no strokes"),
    ("example word", put(K, 0, "exampleWord", "word", value="茶"), "not in its example word"),
    ("character pinyin", put(K, 0, "pinyin", value="ai"), "爱: pinyin ai"),
    ("example word pinyin", put(K, 0, "exampleWord", "pinyin", value="aihao"), "爱好: "),
    ("component pinyin", put(G, "components", 0, value={**MAN}), "人: pinyin ren"),
    # docs/writing.md, Sentence Practice
    ("model without its word", put(P, 0, "word", value="水"), "lacks the word"),
    ("writing id level", put(P, 0, "id", value="hsk2-he"), "id must start with hsk1-"),
    ("word of another level", put(P, 0, "level", value=2), "no HSK 2 card"),
    ("word of no card", put(P, 0, "wordId", value="喝|he"), "no HSK 1 card"),
    ("part of a word", put(P, 0, "word", value="我喝"), "no HSK 1 card"),
    ("two tasks for a word", add_copy(P), "duplicate writing word"),
    ("two tasks for a picture", add_copy(P), "duplicate writing picture"),
    ("short answer asked", put(P, 0, "minHanzi", value=5), "less than the minimum"),
    ("two sentences", put(P, 0, "modelSentence", "hanzi", value="我喝茶。我喝茶。"),
     "model is one sentence"),
    ("chinese description", put(P, 0, "alt", value="A cup of 茶."), "description is in English"),
    ("picture elsewhere", put(P, 0, "image", value="tea.webp"), "is under writing/"),
    # docs/listening.md §4.2
    ("clip id and level", put(L, 0, "id", value="hsk2-tea"), "id and level differ"),
    ("evidence line", put(L, 0, "questions", 0, "evidenceLineIds", value=[9]), "no such line"),
    # the games
    ("sentence id of another level", put(GS, 0, "id", value="hsk2-s-001"), "id of another level"),
    ("level against the file", put(GS, 0, "level", value=2), "level 2 in the file of 1"),
    ("sentence word above", put("words/hsk1.json", 0, "level", value=2), "喝|hē is above"),
    ("latin tile", put(GS, 0, "tiles", 2, "hanzi", value="tea"), "not one tile of words"),
    ("digit tile", put(GS, 0, "tiles", 2, "hanzi", value="3"), "not one tile of words"),
    ("punctuation tile", put(GS, 0, "tiles", 2, "hanzi", value="。"), "not one tile of words"),
    ("hard tile", put(GS, 0, "tiles", 2, "hanzi", value="锻炼"), "锻炼 is above HSK 1"),
    ("tile pinyin", put(GS, 0, "tiles", 2, "pinyin", value="hē"), "for 茶; dictionary"),
    ("tiles alike", put(GS, 0, "tiles", 2, "hanzi", value="喝"), "two tiles with the same text"),
    ("wrong step", put(GS, 0, "step", value=2), "the step is 1, not 2"),
    ("sentence word", put(GS, 0, "wordId", value="水|shuǐ"), "no word card"),
    ("order twice over", put(GS, 0, "orders", value=[[0, 1, 1]]), "non-unique"),
    ("order short of a tile", put(GS, 0, "orders", value=[[0, 1, 3]]), "not of the tiles"),
    ("clause without tiles", put(GS, 0, "tiles", 0, "clause", value=1), "tile clauses"),
    ("label on one clause", put(GS, 0, "clauses", 0, "label", value="So"), "clause label"),
    ("unknown rule", put(GS, 0, "clauses", 0, "ruleId", value="none"), "no rule none"),
    ("unknown role", put(GS, 0, "tiles", 0, "role", value="Subject"), "not one of"),
    ("tone word", put(GT, 0, "wordId", value="水|shuǐ"), "no word card"),
    ("tone five", put(GT, 0, "tones", value=[5]), "greater than the maximum"),
    # docs/test-me.md §5.5 rule 4
    ("word grammar", put(W, 0, "grammarId", value="G3-029"), "G3-029 is not grammar"),
    ("clip grammar", put(L, 0, "grammarIds", value=["G3-029"]), "G3-029 is not grammar"),
    ("question grammar", put(L, 0, "questions", 0, "grammarIds", value=["G3-029"]),
     "G3-029 is not grammar"),
    ("speaking grammar", put(S, "repeat", 0, "grammarIds", value=["G7-001"]),
     "G7-001 is not grammar"),
    ("topic pinyin", put(T, "topics", 0, "pinyin", value="he cha"), "喝茶: pinyin"),
    # docs/test-me.md §2 and §2.2, docs/test-me-speaking.md §3.1
    ("levels out of order", fmt(1, "level", value=2), "levels must be 1..7"),
    ("pass above max", fmt(1, "passScore", value=201), "passScore above maxScore"),
    ("total at HSK 7", fmt(7, "maxScore", value=300), "maxScore at HSK 7"),
    ("no total at HSK 1", fmt(1, "maxScore", value=None), "maxScore at HSK 1"),
    ("mini mock at HSK 7", fmt(7, "miniSections", value=exam_format(1)["sections"]),
     "miniSections at HSK 7"),
    ("no mini mock at HSK 1", fmt(1, "miniSections", value=None), "miniSections at HSK 1"),
    ("speaking at HSK 1", fmt(1, "speaking", value=speaking_format(3)), "speaking at HSK 1"),
    ("no speaking at HSK 3", fmt(3, "speaking", value=None), "speaking at HSK 3"),
    ("repeated part", fmt(1, "sections", 0, "parts", value=TWICE), "repeated part"),
    ("part outside section", fmt(1, "sections", 0, "parts", 0, "id", value="L1"),
     "part outside section R"),
]  # fmt: skip


@pytest.mark.parametrize(("change", "message"), [b[1:] for b in RULES], ids=[b[0] for b in RULES])
def test_every_rule_has_a_bad_example(tmp_path: Path, change: Change, message: str) -> None:
    docs = copy.deepcopy(GOOD)
    change(docs)
    errors = run(tmp_path, docs)
    assert any(message in e for e in errors), errors


def test_a_reading_the_script_cannot_verify_is_a_warning(tmp_path: Path) -> None:
    """vocab_check.py warns where it has no reading data; 冫 has none."""
    group = {"component": "冫", "name": "ice", "pinyin": "bīng", "chars": ["净"]}
    docs = {"characters/groups.json": {"components": [group], "lookalikes": []}}
    assert any("no reading data for 冫" in w for w in result(tmp_path, docs).warnings)


def test_words_the_lists_write_with_letters(monkeypatch: pytest.MonkeyPatch) -> None:
    """docs/contracts/content.md, rule 3. No list of today has one, so this adds it."""
    monkeypatch.setitem(V.WORDS, "T恤", [(4, "T xù")])
    monkeypatch.setattr(C, "LETTER_WORDS", ["T恤"])
    checker = C.Checker(C.ROOT / "assets", LISTS)
    checker.text(4, "我的T恤")
    checker.pinyin("我的T恤", "Wǒ de T xù.")
    assert checker.errors == []
    assert any("not checked" in w for w in checker.warnings)
    checker.text(3, "T恤")
    assert checker.errors == [": T恤 is above HSK 3"]


def test_zi_has_its_dictionary_reading() -> None:
    """The breaker's N-m1: the lists carry only the suffix zi."""
    checker = C.Checker(C.ROOT / "assets", LISTS)
    checker.pinyin("", "zǐ", "子")
    checker.pinyin("", "zi", "子")
    assert checker.errors == []
    checker.pinyin("", "zì", "子")
    assert checker.errors


@pytest.mark.parametrize(("word", "pinyin"), [("上班", "shàngbān"), ("卫生间", "wèishēngjiān")])
def test_a_note_and_parts_name_pieces_of_the_word(word: str, pinyin: str) -> None:
    """docs/test-me.md §5.5: the notes of vocab_build.py for these two cards."""
    notes = {
        "上班": "Separable verb: 了, 过 or a measure word can go between 上 and 班.",
        "卫生间": "卫生 (hygiene) + 间 (room)",
    }
    level = 1 if word == "上班" else 3
    checker = C.Checker(C.ROOT / "assets", LISTS)
    checker.text(level, notes[word], pieces=C.pieces_of(word) | C.NOTE_MARKERS)
    assert checker.errors == []
    checker.text(level, notes[word] + " 尽管", pieces=C.pieces_of(word) | C.NOTE_MARKERS)
    assert checker.errors == [f": 尽管 is above HSK {level}"]


@pytest.mark.parametrize(("level", "text", "word"), [(1, "不同学", "不同"), (3, "相同学", "相同")])
def test_every_word_hidden_by_another_split_is_reported(level: int, text: str, word: str) -> None:
    checker = C.Checker(C.ROOT / "assets", LISTS)
    checker.text(level, text)
    assert checker.errors == []
    assert f": {word} is above HSK {level}" in checker.resplit


@pytest.mark.parametrize("char", ["㐀", "䶮"])
def test_hanzi_outside_the_basic_block_have_a_level(char: str) -> None:
    """docs/code-standards.md §1, `characters`: the range of build_hsk.py."""
    checker = C.Checker(C.ROOT / "assets", LISTS)
    checker.text(3, char)
    assert checker.errors == [f": {char} is above HSK 3"]


@pytest.mark.parametrize("name", ["words/hsk4.json", "words/hsk7.json", "talk/hsk4.json"])
def test_only_the_files_of_the_contract(tmp_path: Path, name: str) -> None:
    """docs/contracts/content.md, Files: HSK 1 to 3."""
    assert any("not a content file" in e for e in run(tmp_path, {name: []}))


@pytest.mark.parametrize(
    ("char", "right", "wrong"),
    [("处", "chù", "chú"), ("假", "jià", "jiá"), ("应", "yīng", "yǐng")],
)
def test_reviewed_readings_the_dictionary_lacks(char: str, right: str, wrong: str) -> None:
    checker = C.Checker(C.ROOT / "assets", LISTS)
    checker.pinyin("", right, char)
    assert checker.errors == []
    checker.pinyin("", wrong, char)
    assert checker.errors


@pytest.mark.parametrize("hand", [1, 3])
def test_a_character_is_in_the_file_of_its_handwriting_level(
    hand: int, tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    """content.md "Character card": `level` is `handwriteLevel`."""
    listed = [c | {"handwriteLevel": hand} if c["char"] == "爱" else c for c in V.CHARACTERS]
    monkeypatch.setattr(V, "CHARACTERS", listed)
    assert any("爱: level" in e for e in run(tmp_path, GOOD))


@pytest.mark.parametrize(
    ("change", "message"),
    [
        (put(L, 0, "lines", 0, "zh", value="我喝。"), "line 1: w.mp4 does not say 我喝。"),
        (put("talk/hsk1.json", "opener", "audio", value="w.mp4"), None),
        (put("talk/hsk1.json", "starters", 0, value=line("s1_1") | {"hanzi": "喝水。",
             "pinyin": "Hē shuǐ.", "audio": "w.mp4"}), "s1_1: w.mp4 does not say 喝水。"),
        (put(L, 0, "id", value="hsk1-water"), "not the full recording"),
        (put(L, 0, "lines", 0, "startSec", value=0.5), "does not start where"),
        (put(L, 0, "topics", value=["Nonsense"]), "Nonsense is no topic of HSK 1"),
        (put(L, 0, "topics", value=[]), "$[0].topics: [] should be non-empty"),
        (put(L, 0, "topics", value=["Daily Life: Knitting"]), "no tile for Daily Life: Knitting"),
        # the macro's tile takes a sub-topic the table does not name, and only the first counts
        (put(L, 0, "topics", value=["Daily Life: Dining", "Daily Life: Knitting"]), None),
        (put(L, 0, "topics", value=["Basic Information: Environment"]), "is no topic of HSK 1"),
        (put(L, 0, "topics", value=["Nature & Environment: Weather"]), "is no topic of HSK 1"),
    ],
)  # fmt: skip
def test_recordings_times_and_topics(tmp_path: Path, change: Change, message: str | None) -> None:
    """docs/listening.md §4.2 and §5.2, content.md rule 6."""
    docs = copy.deepcopy(GOOD)
    change(docs)
    errors = run(tmp_path, docs)
    assert errors == [] if message is None else any(message in e for e in errors), errors


@pytest.mark.parametrize("part", ["L1", "L2", "L3", "L4"])
@pytest.mark.parametrize(
    ("level", "spoken"), [(1, {"L2", "L4"}), (2, {"L3"}), (3, {"L2", "L3"}), (4, set())]
)
def test_the_spoken_parts_of_each_level(
    level: int, spoken: set[str], part: str, tmp_path: Path
) -> None:
    """docs/listening.md §4.2 names the parts of HSK 1-3, the levels v1 covers."""
    docs = copy.deepcopy(GOOD)
    docs[L][0]["level"] = level
    docs[L][0]["examPart"] = part
    refused = any("hsk1-tea: examPart" in e for e in run(tmp_path, docs))
    assert refused == (part not in spoken)


@pytest.mark.parametrize("level", [1, 2, 3])
def test_a_spoken_question_has_three_options(level: int, tmp_path: Path) -> None:
    """docs/listening.md §4.2."""
    docs = copy.deepcopy(GOOD)
    docs[L][0]["level"] = level
    docs[L][0]["questions"][0]["options"].pop()
    assert any("has 3 options" in e for e in run(tmp_path, docs))


@pytest.mark.parametrize("name", ["`hsk1-tea`", "喝茶 lines"])
def test_a_manifest_names_a_full_recording_by_id_or_title(
    name: str, tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    """content.md rule 6: the README says which clip a full recording is, in either way."""
    monkeypatch.setattr(sys.modules[__name__], "SAID", (*SAID[:-1], f"all of {name}"))
    assert run(tmp_path, GOOD) == []


@pytest.mark.parametrize("pinyin", ["shǔi", "haǒ", "hāǒ", "lìu", "gǔi"])
def test_a_tone_mark_has_one_place(pinyin: str) -> None:
    """docs/code-standards.md: tone-marked pinyin, one mark on its vowel."""
    with pytest.raises(ValueError, match="tone mark"):
        V.tokenize(pinyin)
    assert not V.parts_ok([pinyin], [pinyin])


@pytest.mark.parametrize("pinyin", ["shuǐ", "hǎo", "liú", "guì", "nǚ", "lüè", "dōu", "xióng"])
def test_a_tone_mark_in_its_place_is_read(pinyin: str) -> None:
    assert V.tokenize(pinyin) == [pinyin]


@pytest.mark.parametrize(
    ("text", "refused"), [("安安静静", False), ("清清楚楚", False), ("尽尽管管", True)]
)
def test_a_doubled_adjective_is_at_its_words_level(text: str, refused: bool) -> None:
    """content.md rule 3."""
    checker = C.Checker(C.ROOT / "assets", LISTS)
    checker.text(3, text)
    assert bool(checker.errors) == refused


@pytest.mark.parametrize(
    ("data", "message"),
    [
        (b"", "not a WebP"),
        (b"\xff\xd8\xff\xe0" + bytes(40), "not a WebP"),  # a JPEG
        (webp(4000, 3000), "not a WebP of 1024 x 768"),
        (webp(1024, 1024), "not a WebP of 1024 x 768"),
        (webp() + bytes(200_000), "over 200000 bytes"),
    ],
)
def test_a_writing_picture_is_a_light_webp(tmp_path: Path, data: bytes, message: str) -> None:
    """content.md, "Writing task"."""
    content = build(tmp_path, GOOD)
    (tmp_path / "assets" / "images" / "writing" / "task-01.webp").write_bytes(data)
    errors = C.check(
        content, tmp_path / "assets", {n: C.size(d) for n, d in GOOD.items()}, LISTS
    ).errors
    assert any(message in e for e in errors), errors


def test_a_picture_no_task_shows_is_reported(tmp_path: Path) -> None:
    content = build(tmp_path, GOOD)
    (tmp_path / "assets" / "images" / "writing" / "task-02.webp").write_bytes(webp())
    errors = C.check(
        content, tmp_path / "assets", {n: C.size(d) for n, d in GOOD.items()}, LISTS
    ).errors
    assert any("no task shows writing/task-02.webp" in e for e in errors), errors


def test_two_writing_ids_swapped_are_refused(tmp_path: Path) -> None:
    """content.md, "Ids": a task id is the pinyin of its word."""
    docs = copy.deepcopy(GOOD)
    first = docs["writing/sentences.json"][0]
    second = first | {"id": "hsk1-cha", "wordId": "茶|chá", "word": "茶"}
    second["image"] = "writing/task-02.webp"
    docs["writing/sentences.json"].append(second)
    content = build(tmp_path, docs)
    (tmp_path / "assets" / "images" / "writing" / "task-02.webp").write_bytes(webp())
    expected = {n: C.size(d) for n, d in docs.items()}
    assert C.check(content, tmp_path / "assets", expected, LISTS).errors == []
    first["id"], second["id"] = second["id"], first["id"]
    content = build(tmp_path, docs)
    errors = C.check(content, tmp_path / "assets", expected, LISTS).errors
    assert sum("the id of" in e for e in errors) == 2, errors


@pytest.mark.parametrize(
    ("word_id", "letters"),
    [("女|nǚ", "nv"), ("女儿|nǚ'ér", "nver"), ("一会儿|yí huìr", "yihuir")],
)
def test_a_writing_id_writes_u_umlaut_as_v(word_id: str, letters: str) -> None:
    """content.md, "Ids"."""
    assert C.toneless(word_id) == letters


@pytest.mark.parametrize(
    ("ids", "refused"),
    [
        (("hsk1-he", "hsk1-he-2"), False),  # 喝 and 和 differ only in tone
        (("hsk1-he-2", "hsk1-he-3"), True),  # nobody holds the plain id
        (("hsk1-he", "hsk1-he-x"), True),
    ],
)
def test_a_number_tells_words_spelt_alike_apart(
    tmp_path: Path, ids: tuple[str, str], refused: bool
) -> None:
    """content.md, "Ids"."""
    docs = copy.deepcopy(GOOD)
    first = docs["writing/sentences.json"][0]
    second = first | {"wordId": "和|hé", "word": "和"}
    first["id"], second["id"] = ids
    docs["writing/sentences.json"].append(second)
    assert any("the id of" in e for e in run(tmp_path, docs)) == refused


@pytest.mark.parametrize(("text", "errors"), [("不同学", 1), ("十分钟", 0)])
def test_in_a_paper_another_split_passes_only_where_it_is_the_true_one(
    text: str, errors: int
) -> None:
    checker = C.Checker(C.ROOT / "assets", LISTS)
    checker.paper = True
    checker.text(2 if errors == 0 else 1, text)
    assert len(checker.errors) == errors and not checker.resplit


@pytest.mark.parametrize(
    ("file", "kind"),
    [("games/sentences/rules.json", "sentence rule"), (GS, "sentence"), (GT, "tone word")],
)
def test_no_game_item_comes_twice(tmp_path: Path, file: str, kind: str) -> None:
    docs = copy.deepcopy(GOOD)
    docs[file].append(copy.deepcopy(docs[file][0]))
    assert any(f"duplicate {kind} id" in e for e in run(tmp_path, docs))


def test_a_sentence_does_not_come_twice(tmp_path: Path) -> None:
    docs = copy.deepcopy(GOOD)
    docs[GS].append(docs[GS][0] | {"id": "hsk1-s-002"})
    assert any("the sentence comes twice" in e for e in run(tmp_path, docs))


def test_a_sentence_does_not_come_twice_in_two_levels(tmp_path: Path) -> None:
    docs = copy.deepcopy(GOOD)
    docs["games/sentences/hsk2.json"] = [docs[GS][0] | {"id": "hsk2-s-001", "level": 2}]
    assert any("the sentence comes twice" in e for e in run(tmp_path, docs))


def test_an_empty_sentences_file_fails(tmp_path: Path) -> None:
    docs = copy.deepcopy(GOOD)
    docs[GS] = []
    assert any("non-empty" in e or "too short" in e for e in run(tmp_path, docs))


def test_a_sentence_recording_says_its_first_order(tmp_path: Path) -> None:
    """SAID holds "我喝茶。": the tiles 我 喝 茶 say it, punctuation aside, and 茶喝我 does not."""
    docs = copy.deepcopy(GOOD)
    docs[GS][0]["audio"] = "w.mp4"
    assert run(tmp_path / "a", docs) == []
    docs[GS][0]["orders"] = [[2, 1, 0]]
    assert any("w.mp4 does not say 茶喝我" in e for e in run(tmp_path / "b", docs))


@pytest.mark.parametrize(
    ("chars", "tiles", "clauses", "step"),
    [(8, 4, 1, 1), (9, 3, 1, 2), (8, 5, 1, 2), (15, 6, 1, 3), (18, 7, 1, 4), (18, 7, 2, 5)],
)
def test_the_step_holds_the_tiles_and_the_characters(
    chars: int, tiles: int, clauses: int, step: int
) -> None:
    assert C.step_for(chars, tiles, clauses) == step


def test_each_tile_has_the_pinyin_of_its_own_characters(tmp_path: Path) -> None:
    """Joined, "wǒ hē chá 。" reads 我喝茶 right: the tiles 喝 and 茶 must still not share it."""
    docs = copy.deepcopy(GOOD)
    for tile, pinyin in zip(docs[GS][0]["tiles"], ["wǒ", "hē chá", "。"], strict=True):
        tile["pinyin"] = pinyin
    errors = run(tmp_path, docs)
    assert any("'hē chá' does not fit 喝" in e for e in errors)
    assert any("'。' does not fit 茶" in e for e in errors)


@pytest.mark.parametrize(
    ("words", "error"),
    [
        (["我", "喝", "茶", "你", "他", "她", "们"], "HSK 1 plays up to step 3"),
        ([c * 12 for c in "我喝茶"], "3 tiles and 36 characters fit no step"),
    ],
)
def test_a_sentence_too_long_for_its_level_fails(
    tmp_path: Path, words: list[str], error: str
) -> None:
    docs = copy.deepcopy(GOOD)
    sentence = docs[GS][0]
    sentence["tiles"] = [{"hanzi": w, "pinyin": "wǒ", "role": "Who", "clause": 0} for w in words]
    sentence["orders"] = [list(range(len(words)))]
    sentence["step"] = 4
    assert any(error in e for e in run(tmp_path, docs))


@pytest.mark.parametrize(
    ("spoken", "error"),
    [([[0, 1, 2]], "an order in both lists"), ([[0, 1, 3]], "an order is not of the tiles")],
)
def test_a_spoken_order_is_of_the_tiles_and_in_one_list(
    tmp_path: Path, spoken: list[list[int]], error: str
) -> None:
    docs = copy.deepcopy(GOOD)
    docs[GS][0]["spoken"] = spoken
    assert any(error in e for e in run(tmp_path, docs))


def guess_clips(
    level: int = 1,
    heard: int = 40,
    longest: int | None = None,
    places: tuple[int, int, int] = (34, 33, 33),
) -> list[Any]:
    """Questions with one option heard each, as many as `places` sums to. The option heard is the
    right one in `heard` of them; with `longest`, the right one is the longest in that many."""
    clips = []
    rights = [place for place, count in enumerate(places) for _ in range(count)]
    for n, right in enumerate(rights):
        texts = ["米饭", "面包", "牛奶"]
        if longest is not None:
            long = right if n < longest else (right + 1) % 3
            texts[long] = "一个大" + texts[long]
        said = right if n < heard else (right + 2) % 3
        question = {
            "id": f"q{n}",
            "format": "spoken_mcq",
            "options": [{"text": t} for t in texts],
            "correct": right,
        }
        lines = [{"zh": f"我要{texts[said]}。"}]
        clips.append({"level": level, "lines": lines, "questions": [question]})
    return clips


@pytest.mark.parametrize(
    ("level", "least", "most"), [(1, 25, 69), (2, 25, 53), (3, 25, 53)], ids=["1", "2", "3"]
)
def test_how_often_the_only_option_heard_may_be_right(level: int, least: int, most: int) -> None:
    """docs/listening.md §5.3: each level's limits, at the limit and just past it."""
    for heard in (least, most):
        assert C.guessable(guess_clips(level, heard)) == []
    for heard in (least - 1, most + 1):
        [message] = C.guessable(guess_clips(level, heard))
        assert f"HSK {level}: the only option heard is right in {heard} of 100" in message


def test_how_often_the_longest_option_may_be_right() -> None:
    """docs/listening.md §5.3."""
    assert C.guessable(guess_clips(longest=45)) == []
    [message] = C.guessable(guess_clips(longest=46))
    assert "the longest option is right in 46 of 100 questions, outside 0% to 45%" in message
    assert message.endswith("e.g. q0, q1, q2, q3, q4")


@pytest.mark.parametrize(
    ("places", "message"),
    [
        ((39, 33, 28), None),
        ((40, 32, 28), "option A is right in 40%, outside 28% to 39%"),
        ((39, 34, 27), "option C is right in 27%, outside 28% to 39%"),
    ],
)
def test_the_place_of_the_right_option(places: tuple[int, int, int], message: str | None) -> None:
    """docs/listening.md §5.3."""
    found = C.guessable(guess_clips(places=places))
    assert found == ([f"HSK 1: {message}"] if message else [])


def test_too_few_cases_are_not_judged() -> None:
    assert C.guessable(guess_clips(heard=9, places=(9, 0, 0))) == []
    assert len(C.guessable(guess_clips(heard=10, places=(10, 0, 0)))) == 1
    assert len(C.guessable(guess_clips(heard=30, places=(30, 0, 0)))) == 4  # the places too


def test_the_content_check_reports_them(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(C, "PLACE_CASES", 1)
    assert any("HSK 1: option A" in e for e in run(tmp_path, GOOD))

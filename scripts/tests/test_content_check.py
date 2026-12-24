"""Good and bad examples for every schema, and one test per rule of content_check.py."""

import copy
import json
import unicodedata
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


def speaking_format(level: int) -> dict[str, Any]:
    counts = (8, 5, 2) if level == 3 else (2, 1, 2)
    return {
        "parts": [{"name": f"S{n}", "items": c} for n, c in enumerate(counts, 1)],
        "minutes": 15,
    }


def exam_format(level: int) -> dict[str, Any]:
    sections = [{"id": "R", "minutes": 1, "parts": [{"id": "R1", "items": 1}]}]
    return {
        "level": level, "listenPlays": 2, "transferMin": 0, "computerOnly": False, "pinyin": "all",
        "maxScore": 200, "passScore": 120, "official": True, "writingMinChars": [],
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
    "speaking/hsk3-1.json": {
        "setId": "hsk3-1", "level": 3,
        "repeat": [{"id": f"hsk3-1/S1/{n}", "hanzi": "我喝茶。", "pinyin": "Wǒ hē chá.",
                    "grammarIds": [], "audio": None} for n in range(1, 9)],
        "pictures": [{"id": f"hsk3-1/S2/{n}", "image": "tea.webp", "alt": "A cup of tea."}
                     for n in range(1, 6)],
        "questions": [{"id": f"hsk3-1/S3/{n}", "hanzi": "你喜欢喝茶吗？"} for n in (1, 2)],
    },
}  # fmt: skip


# the word lists the fixtures are checked against: two HSK 1 words, nothing else
LISTS: C.Lists = {n: {} for n in range(1, 8)} | {1: {("喝", "hē"): [], ("茶", "chá"): []}}


def build(tmp_path: Path, docs: dict[str, Any]) -> Path:
    for name in ("audio/w.mp4", "images/tea.webp"):
        path = tmp_path / "assets" / name
        path.parent.mkdir(parents=True, exist_ok=True)
        path.touch()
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
T, L, S = "talk/hsk1.json", "listening/clips.json", "speaking/hsk3-1.json"
BAD: list[tuple[str, Change, str]] = [
    # schema: levels are integers 1..7, ids have a pattern, null only where allowed
    ("level 8", put(W, 0, "level", value=8), "not one of"),
    ("level as text", put(W, 0, "level", value="1"), "not of type"),
    ("word id", put(W, 0, "id", value="喝"), "does not match"),
    ("null gloss", put(W, 0, "gloss", value=None), "not of type"),
    ("synonym group of one", put("words/synonyms.json", 0, value=["喝|hē"]), "too short"),
    ("canvas url", put(W, 0, "audio", "word", value="/_blob/ab"), "not valid"),
    ("examPart label", put(L, 0, "questions", 0, "examPart", value="HSK 3 · Listening 2"), "examPart"),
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
    ],
)
def test_clip_times_and_evidence(
    tmp_path: Path, path: tuple[str | int, ...], value: Any, message: str
) -> None:
    docs = copy.deepcopy(GOOD)
    docs[L][0]["lines"][0].update(startSec=1, endSec=2)
    put(L, 0, *path, value=value)(docs)
    assert any(message in e for e in run(tmp_path, docs))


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

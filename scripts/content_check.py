"""Validate the content files against shared/schemas and the rules a schema cannot express.

usage: python scripts/content_check.py [data/content]   (exit 1 on any error)

The drafts of the folder beside it, data/drafts/ (mock papers, speaking sets and listening clips),
are checked too.

Contract: docs/contracts/content.md. Level and segmentation logic come from vocab_check.py.
"""

import json
import os
import re
import struct
import sys
import unicodedata
from collections.abc import Collection, Iterator
from pathlib import Path
from typing import Any, NamedTuple

from jsonschema import Draft202012Validator, ValidationError
from referencing import Registry, Resource

import items_check as I
import paper_check
import tones_pool
import vocab_check as V
import words_export as W
from console import utf8_output

ROOT = Path(__file__).resolve().parent.parent
HSK = ROOT / "data" / "hsk" / "2025"
SCHEMAS = ROOT / "shared" / "schemas"
# docs/listening.md §3: the topics of the clips that each tile of the app holds
TILES = ROOT / "data" / "listening-topics.json"

# The content files that have been exported, each with its number of entries (see size()). Add a
# file here in the pull request that exports it: after that it cannot disappear or change size
# without a change to this list.
EXPECTED: dict[str, int] = {
    "characters/groups.json": 32,
    "characters/hsk2.json": 100,
    "characters/hsk3.json": 150,
    "exam-formats.json": 7,
    "exam-instructions.json": 4,
    "games/sentences/hsk1.json": 348,
    "games/sentences/hsk2.json": 198,
    "games/sentences/hsk3.json": 350,
    "games/sentences/rules.json": 74,
    "games/tones.json": 595,
    "speaking/hsk3-1.json": 15,
    "exams/hsk3-full-2.json": 104,
    "exams/hsk3-full-1.json": 104,
    "exams/hsk3-mini-1.json": 30,
    "exams/hsk2-full-2.json": 87,
    "exams/hsk2-full-1.json": 87,
    "exams/hsk2-mini-1.json": 27,
    "exams/hsk1-full-2.json": 64,
    "exams/hsk1-full-1.json": 64,
    "exams/hsk1-mini-1.json": 21,
    "listening/clips.json": 303,
    "quiz/hsk1.json": 168,
    "quiz/hsk2.json": 168,
    "quiz/hsk3.json": 158,
    "talk/hsk1.json": 13,
    "talk/hsk2.json": 13,
    "talk/hsk3.json": 15,
    "words/hsk1.json": 300,
    "words/hsk2.json": 197,
    "words/hsk3.json": 498,
    "words/synonyms.json": 285,
    "writing/sentences.json": 24,
}

# content.md rule 3: numbers are written in characters. Words the lists write with letters stay.
NOT_CHINESE = re.compile(r"[0-9A-Za-z０-９Ａ-Ｚａ-ｚ]")
LETTER_WORDS = sorted((w for w in V.WORDS if NOT_CHINESE.search(w)), key=len, reverse=True)
DOUBLED = re.compile(r"(.)\1(.)\2")  # AABB
# In a mock paper a word above the level is an error even when its run splits another way,
# except in these phrases, where the other split is the true reading.
TRUE_SPLITS = {
    "十分钟": "十 and 分钟, ten minutes: not 十分",
    "点十分": "ten past the hour: 十 and 分",
    "不下雨": "不 and 下雨: not 不下",
    "好多了": "好 and 多了, much better: not 好多",
    "唱歌唱": "唱歌 and the verb again before 得: not 歌唱",
    "有时间": "有 and 时间: not 有时",
    "走就是": "就 and 是 after 往前走: not 就是",
    "天下午": "天 and 下午, as in 明天下午: not 天下",
    "天上班": "天 and 上班, as in 第一天上班: not 天上",
    "一个人": "一个 and 人: not 个人",
    "两个人": "两个 and 人: not 个人",
    "三个人": "三个 and 人: not 个人",
    "六个人": "六个 and 人: not 个人",
    "每个人": "每个 and 人: not 个人",
    "找个人": "找 and 个人 is 一个人: not 个人",
    "不安静": "不 and 安静: not 不安",
    "写作业": "写 and 作业: not 写作",
    "要不要": "要, 不 and 要: not 要不",
    "环境也好": "也 and 好 after 对环境: not 也好",
    "很少见面": "很少 and 见面: not 少见",
    "五个人": "五个 and 人: not 个人",
    "每天上学": "每天 and 上学: not 天上",
    "走不过去": "走不 and 过去: not 不过",
    "穿过的衣服": "穿 and 过 before 的: not 穿过",
    "一口吃": "一口 and 吃: not 口吃",
}
# a Chinese character the level rules would not see: they read HAN alone
UNREAD = ("CJK UNIFIED", "CJK COMPATIBILITY IDEOGRAPH", "CJK RADICAL", "KANGXI RADICAL")
# docs/vocabulary.md §5.7: the most tiles and characters of each step, the last step of each level
STEPS = {1: (4, 8), 2: (5, 11), 3: (6, 15), 4: (7, 19), 5: (8, 25), 6: (10, 34)}
PLAYED = {1: 3, 2: 5, 3: 6}
# the English words a grammar pattern leaves open
PLACEHOLDERS = {"A", "B", "adj.", "verb", "noun", "number", "place", "direction"}
# docs/listening.md 4.2: the listening parts whose items are a spoken question with printed options.
# v1 covers HSK 1-3, so no part is accepted above it (docs/test-me.md 3.2 has the higher levels).
SPOKEN_PARTS = {1: {"L2", "L4"}, 2: {"L3"}, 3: {"L2", "L3"}}
# docs/listening.md 4.2: the question a format asks
ASKS = {"spoken_mcq": ("promptZh", "spoken"), "teaching_mcq": ("promptEn",)}
# docs/listening.md §7.2: the most Chinese characters the lines of a clip may hold
CLIP_CAPS = {1: 80, 2: 150, 3: 300}
# docs/listening.md 5.3: what a learner gets who does not understand but takes the only option that
# was heard, the longest one, or always the same place. A share is judged from GUESS_CASES cases on,
# the places from PLACE_CASES questions on. HSK 1 to 3: no level above has these questions.
GUESS_CASES = 10
PLACE_CASES = 30
HEARD_RIGHT = {1: (0.25, 0.69), 2: (0.25, 0.53), 3: (0.25, 0.53)}
LONGEST_RIGHT = 0.45
PLACE_SHARE = (0.28, 0.39)
# what only a recording gives a clip: a draft has none of it
RECORDED = {
    "clip": ["audio"],
    "clipLine": ["startSec", "endSec", "bars"],
    "clipQuestion": ["spoken"],
}
# docs/test-me.md §5.5: a note explains grammar, so it may name these at any level
NOTE_MARKERS = {"了", "着", "过"}

# (word, pinyin) -> alsoInLevels, per list level
Lists = dict[int, dict[tuple[str, str], list[int]]]

# Order matters: a file is read after the files its rules refer to.
FILES = [
    (r"exam-formats\.json", "exam-formats"),
    (r"exam-instructions\.json", "exam-instructions"),
    (r"words/hsk([1-3])\.json", "words"),
    (r"words/synonyms\.json", "synonyms"),
    (r"characters/hsk([23])\.json", "characters"),
    (r"characters/groups\.json", "groups"),
    (r"writing/sentences\.json", "writing-sentences"),
    (r"listening/clips\.json", "listening-clips"),
    (r"talk/hsk([1-3])\.json", "talk"),
    (r"speaking/([^/]+)\.json", "speaking"),
    (r"quiz/hsk([1-3])\.json", "quiz"),
    (r"exams/([^/]+)\.json", "exam"),
    (r"games/sentences/rules\.json", "sentence-rules"),
    (r"games/sentences/hsk([1-3])\.json", "sentences"),
    (r"games/tones\.json", "tones"),
]


def unique_keys(pairs: list[tuple[str, Any]]) -> dict[str, Any]:
    keys = [k for k, _ in pairs]
    if len(keys) != len(set(keys)):
        raise ValueError(f"duplicate key {max(keys, key=keys.count)!r}")
    return dict(pairs)


def no_constant(name: str) -> None:
    raise ValueError(f"{name} is not JSON")


def read(path: Path) -> Any:
    text = path.read_text(encoding="utf-8")
    return json.loads(text, object_pairs_hook=unique_keys, parse_constant=no_constant)


def word_lists() -> Lists:
    return {
        level: {(w["word"], w["pinyin"]): w["alsoInLevels"] for w in words}
        for level, words in V.LISTS.items()
    }


def exact_file(root: Path, relative: str, listed: dict[Path, set[str]]) -> bool:
    """is_file() that also compares the case of every part, on every system. `listed` keeps the
    names of each folder: listing the recordings again for every path is most of a run."""
    for part in relative.split("/"):
        names = listed.get(root)
        if names is None:
            names = listed[root] = set(os.listdir(root)) if root.is_dir() else set()
        if part not in names:
            return False
        root = root / part
    return root.is_file()


def seconds(path: Path) -> float | None:
    """How long an MP4 recording is, from its movie header."""
    data = path.read_bytes()
    at = data.find(b"mvhd")
    wide = data[at + 4 : at + 5] == b"\x01"  # version 1 has 64-bit times
    start, form = (at + 24, ">IQ") if wide else (at + 16, ">II")
    if at < 0 or len(data) < start + struct.calcsize(form):
        return None
    scale, length = struct.unpack_from(form, data, start)
    return length / scale if scale else None


def size(doc: Any) -> int:
    """Entries of a content file: the list itself, or the lengths of its top-level lists."""
    if isinstance(doc, list):
        return len(doc)
    return sum(len(v) for v in doc.values() if isinstance(v, list))


def causes(error: ValidationError) -> Iterator[ValidationError]:
    """What is wrong under "not valid under any of the given schemas": the errors of the shapes
    that have the value's type, or the error itself when none has."""
    inner = [
        e
        for e in error.context or []
        if error.validator in ("anyOf", "oneOf")
        and not (e.validator == "type" and e.json_path == error.json_path)
    ]
    if not inner:
        yield error
    for e in inner:
        yield from causes(e)


def schema_validator(name: str, schema: Any = None) -> Draft202012Validator:
    """The validator of shared/schemas/<name>.schema.json, or of a `schema` made from it."""
    resources = [(p.name, Resource.from_contents(read(p))) for p in SCHEMAS.glob("*.json")]
    registry: Registry[Any] = Registry().with_resources(resources)
    return Draft202012Validator(schema or {"$ref": f"{name}.schema.json"}, registry=registry)


def draft_clip_validator() -> Draft202012Validator:
    """The clip schema less what only a recording gives."""
    schema = read(SCHEMAS / "listening-clips.schema.json")
    for name, fields in RECORDED.items():
        shape = schema["$defs"][name]
        shape["required"] = [f for f in shape["required"] if f not in fields]
        for field in fields:
            del shape["properties"][field]
    return schema_validator("listening-clips", schema)


def letters(pinyin: str) -> str:
    """Pinyin without spaces, punctuation and capitals, to find a quote in a line."""
    return "".join(c for c in pinyin.lower() if c.isalpha())


def parts_read(parts: list[str], reading: str) -> bool:
    """Whether the parts' pinyin reads a word of this reading."""
    try:
        syllables = V.tokenize(reading)
    except ValueError:
        return False
    if len(syllables) != len(parts):  # 谁 and the like: nothing to line up
        return len(parts) == 1
    return V.parts_ok(parts, syllables)


def splits(text: str, level: int, free: Collection[str]) -> bool:
    """vocab_check.decomposable, where the `free` pieces are allowed at any level."""
    ok = [True] + [False] * len(text)
    for i in range(len(text)):
        if ok[i]:
            for j in range(i + 1, len(text) + 1):
                if text[i:j] in free or V.word_level(text[i:j]) <= level:
                    ok[j] = True
    return ok[len(text)]


def pieces_of(word: str) -> set[str]:
    return {word[i:j] for i in range(len(word)) for j in range(i + 1, len(word) + 1)}


def strings(node: Any) -> Iterator[str]:
    if isinstance(node, str):
        yield node
    elif isinstance(node, dict | list):
        for child in node.values() if isinstance(node, dict) else node:
            yield from strings(child)


PICTURE_SIZE, PICTURE_BYTES = (1024, 768), 200_000


def webp_size(data: bytes) -> tuple[int, int] | None:
    """Width and height from the header of a WebP file; None for anything else."""
    if len(data) < 30 or data[:4] != b"RIFF" or data[8:12] != b"WEBP":
        return None
    kind = data[12:16]
    if kind == b"VP8 ":
        w, h = struct.unpack("<HH", data[26:30])
        return w & 0x3FFF, h & 0x3FFF
    if kind == b"VP8L":
        bits = int.from_bytes(data[21:25], "little")
        return (bits & 0x3FFF) + 1, (bits >> 14 & 0x3FFF) + 1
    if kind == b"VP8X":
        w, h = int.from_bytes(data[24:27], "little"), int.from_bytes(data[27:30], "little")
        return w + 1, h + 1
    return None


def step_for(chars: int, tiles: int, clauses: int) -> int:
    """The lowest step that holds so many tiles and characters (docs/vocabulary.md §5.7)."""
    for step, (most_tiles, most_chars) in STEPS.items():
        if tiles <= most_tiles and chars <= most_chars:
            # 18 characters are enough for step 5 with two clauses
            return 5 if step == 4 and clauses == 2 and chars >= 18 else step
    raise ValueError(f"{tiles} tiles and {chars} characters fit no step")


def toneless(word_id: str) -> str:
    """The pinyin of a card id as a task id writes it: no tones, ü as v, letters only."""
    pinyin = word_id.partition("|")[2].lower()
    marks = unicodedata.normalize("NFD", pinyin).replace("u\u0308", "v")
    return re.sub("[^a-z]", "", marks)


def guessable(clips: list[Any]) -> list[str]:
    """The levels whose questions can be answered without understanding (listening.md 5.3)."""
    found: list[str] = []
    for level, (least, most) in HEARD_RIGHT.items():
        # where one option alone was heard, or is longest: was it the right one?
        heard: list[tuple[str, bool]] = []
        longest: list[tuple[str, bool]] = []
        places: list[int] = []
        for clip in (c for c in clips if c["level"] == level):
            lines = ["".join(V.HAN.findall(n["zh"])) for n in clip["lines"]]
            for q in (q for q in clip["questions"] if q["format"] == "spoken_mcq"):
                texts = ["".join(V.HAN.findall(o.get("text", ""))) for o in q["options"]]
                if not all(texts):  # pictures or English: nothing to match
                    continue
                places.append(q["correct"])
                said = [i for i, t in enumerate(texts) if any(t in line for line in lines)]
                if len(said) == 1:
                    heard.append((q["id"], said[0] == q["correct"]))
                top = [i for i, t in enumerate(texts) if len(t) == max(map(len, texts))]
                if len(top) == 1:
                    longest.append((q["id"], top[0] == q["correct"]))
        where = f"HSK {level}"
        for trick, cases, low, high in (
            ("only option heard", heard, least, most),
            ("longest option", longest, 0.0, LONGEST_RIGHT),
        ):
            right = [item for item, was_right in cases if was_right]
            if len(cases) >= GUESS_CASES and not low <= len(right) / len(cases) <= high:
                # the questions to mend: those it wins when it wins too often, else those it loses
                often = len(right) / len(cases) > high
                named = [item for item, was_right in cases if was_right == often]
                found.append(
                    f"{where}: the {trick} is right in {len(right)} of {len(cases)} questions, "
                    f"outside {low:.0%} to {high:.0%}, e.g. {', '.join(named[:5])}"
                )
        if len(places) >= PLACE_CASES:
            low, high = PLACE_SHARE
            for place in range(3):
                share = places.count(place) / len(places)
                if not low <= share <= high:
                    found.append(
                        f"{where}: option {'ABC'[place]} is right in {share:.0%}, "
                        f"outside {low:.0%} to {high:.0%}"
                    )
    return found


class Checker:
    def __init__(self, assets: Path, lists: Lists) -> None:
        self.assets = assets
        self.errors: list[str] = []
        self.lists = lists
        self.resplit: list[str] = []
        self.warnings: list[str] = []
        self.where = ""
        # a paper in data/drafts/ waits for its recordings and pictures
        self.draft = False
        self.paper = False  # the file being checked is a mock paper
        self.new_clip = False  # a draft clip: as strict about the level as a paper
        self.drafts = Path()
        self.pictured: set[str] = set()  # the pictures the drafts name
        self.released = False  # data/content/ has a mock paper
        self.ids: set[tuple[str, str]] = set()
        self.words: dict[str, Any] = {}  # id -> card
        self.alike: list[list[str]] = []  # the synonym groups
        self.formats: dict[int, Any] = {}
        self.tiled: set[str] = {t for of in read(TILES).values() for t in of}
        self.topics: dict[int, set[str]] = {}
        self.sentences_said: set[str] = set()  # one round mixes the levels
        self.sentence_audio: set[str] = set()  # the recordings the sentences name
        self.sentence_rule_ids: set[str] = set()
        self.recorded = W.recordings(assets / "audio")
        # who reads each clip: the README's column, and Yun for every clip of r11/
        self.readers = {
            name: [v.strip().lower() for v in voice.split("+")]
            for name, voice, _, _ in W.readme_rows(assets / "audio")
        }
        self.readers |= {name: ["yun"] for name in self.recorded if name.startswith("r11/")}
        self.grammar = {g["id"]: g["level"] for g in read(HSK / "grammar.json")}
        self.chars = {c["char"]: c for c in V.CHARACTERS}
        self.listed: dict[Path, set[str]] = {}  # for exact_file

    def need(self, ok: bool, message: str) -> None:
        if not ok and f"{self.where}: {message}" not in self.errors:
            self.errors.append(f"{self.where}: {message}")

    # content.md rule 1: one id per item
    def unique(self, kind: str, item_id: str) -> None:
        self.need((kind, item_id) not in self.ids, f"duplicate {kind} id {item_id}")
        self.ids.add((kind, item_id))

    # content.md rule 3: no digits or Latin letters in Chinese text
    def chinese(self, text: str) -> None:
        rest = text
        for word in LETTER_WORDS:
            rest = rest.replace(word, "")
        found = NOT_CHINESE.findall(rest)
        self.need(not found, f"{text!r}: write numbers in characters and use no Latin letters")
        for c in text:
            if unicodedata.name(c, "").startswith(UNREAD) and not V.HAN.match(c):
                self.need(False, f"{text!r}: {c} is a character no word list or level rule reads")

    # content.md rule 3 and docs/test-me.md §5.5 rule 1: a level-N text uses words of levels 1..N
    def text(
        self,
        level: int,
        *texts: str | None,
        alone: str = "",
        pieces: Collection[str] = (),
    ) -> None:
        """`alone` is a character card's own character: standing alone it is what is taught.
        `pieces` are what a word card's note and parts teach: they may be any part of a run."""
        for text in texts:
            rest = text or ""
            for word in (w for w in LETTER_WORDS if w in rest):
                self.need(V.word_level(word) <= level, f"{word} is above HSK {level}")
                rest = rest.replace(word, " ")
            for run in re.findall(f"{V.HAN.pattern}+", rest):
                piece: list[str] = []
                for seg in [*V.segment(run), None]:
                    if seg is None or seg == alone:
                        self.piece(level, piece, pieces)
                        piece = []
                    else:
                        piece.append(seg)

    def piece(self, level: int, segs: list[str], free: Collection[str]) -> None:
        hard = [s for s in segs if s not in free and V.word_level(s) > level]
        # a doubled adjective (安安静静) is its word, so it is at that word's level
        run = "".join(segs)
        for found in DOUBLED.finditer(run):
            if V.word_level(found[1] + found[2]) <= level:
                hard = [s for s in hard if s not in found[0]]
        if not hard:
            return
        # longest match is one reading of the run: any split within the level will do, but
        # every hard word it hides is reported for a reviewer
        if splits("".join(segs), level, free):
            for s in hard:
                message = f"{s} is above HSK {level}"
                if not (self.paper or self.new_clip):
                    self.resplit.append(f"{self.where}: {message}")
                elif not any(s in said and said in run for said in TRUE_SPLITS):
                    self.need(False, f"{message}: replace it, or add the phrase to TRUE_SPLITS")
            return
        for seg in hard:
            if not (len(seg) > 1 and splits(seg, level, free)):
                self.need(False, f"{seg} is above HSK {level}")

    def pinyin(self, hanzi: str, pinyin: str, word: str = "", after: str = "") -> None:
        """Syllables and tones of `hanzi + word + after`, by the rules of vocab_check.py."""
        card = {"exBefore": hanzi, "word": word, "exAfter": after, "exPinyin": pinyin}
        errors: list[str] = []
        warnings: list[str] = []
        text = hanzi + word + after
        self.chinese(text)
        if self.lettered(text):
            return
        V.check_pinyin(card, errors, warnings)
        self.report(text, errors, warnings)

    def lettered(self, text: str) -> bool:
        """Whether text holds a word with Latin letters, whose pinyin is not checked."""
        found = any(w in text for w in LETTER_WORDS)
        if found:
            self.warnings.append(f"{self.where}: {text}: pinyin of a lettered word not checked")
        return found

    def report(self, text: str, errors: list[str], warnings: list[str]) -> None:
        self.errors += [f"{self.where}: {text}: {e}" for e in errors]
        self.warnings += [f"{self.where}: {text}: {w}" for w in warnings]

    # docs/test-me.md §5.5 rule 4
    def grammar_ids(self, level: int, ids: list[str | None]) -> None:
        for gid in filter(None, ids):
            self.need(self.grammar.get(gid, 99) <= level, f"{gid} is not grammar of HSK 1-{level}")

    # content.md rule 6 and "Character card": every audio and picture path exists
    def paths(self, doc: Any) -> None:
        for value in strings(doc):
            if value.endswith(".mp4"):
                found = exact_file(self.assets / "audio", value, self.listed)
                self.need(found, f"missing file assets/audio/{value}")
            elif value.endswith(".webp"):
                self.image(value)

    def image(self, name: str) -> None:
        folders = [self.assets / "images"]
        if self.paper:
            self.need(name.startswith("exams/"), f"{name}: a paper's picture is under exams/")
        if self.draft:  # a draft keeps its new pictures beside it until it is complete
            folders.insert(0, self.drafts / "images")
            self.pictured.add(name)
        folder = next((f for f in folders if exact_file(f, name, self.listed)), None)
        if folder is None:
            self.need(self.draft, f"missing file assets/images/{name}")
        elif name.startswith(("exams/", "speaking/")):
            self.picture_file(folder / name, name)

    def picture_file(self, path: Path, name: str) -> None:
        data = path.read_bytes()
        self.need(webp_size(data) == PICTURE_SIZE, f"{name}: not a WebP of 1024 x 768")
        self.need(len(data) <= PICTURE_BYTES, f"{name}: over {PICTURE_BYTES} bytes")

    # content.md "Ids": an id must not pass as new because of its encoding or a stray space
    def clean(self, doc: Any) -> None:
        for value in strings(doc):
            ok = value == value.strip() and unicodedata.is_normalized("NFC", value)
            self.need(ok, f"not NFC, or with outer spaces: {value!r}")

    def exam_formats(self, doc: Any, _: str) -> None:
        self.need([f["level"] for f in doc["levels"]] == list(range(1, 8)), "levels must be 1..7")
        for fmt in doc["levels"]:
            self.formats[fmt["level"]] = fmt
            lv = fmt["level"]
            most, line = fmt["maxScore"], fmt["passScore"]
            # HSK 7-9 has five scores and a band, so no total (docs/account.md §6)
            self.need((most is None) == (lv == 7), f"maxScore at HSK {lv}")
            self.need(line is None or line <= (most or 0), "passScore above maxScore")
            # docs/test-me.md §2.2 and docs/test-me-speaking.md §3.1
            self.need((fmt["miniSections"] is None) == (lv == 7), f"miniSections at HSK {lv}")
            self.need((fmt["speaking"] is None) == (lv <= 2), f"speaking at HSK {lv}")
            for sections in (fmt["sections"], fmt["miniSections"] or []):
                parts = [p["id"] for s in sections for p in s["parts"]]
                self.need(len(parts) == len(set(parts)), f"repeated part at HSK {fmt['level']}")
                for s in sections:
                    ok = all(p["id"].startswith(s["id"]) for p in s["parts"])
                    self.need(ok, f"part outside section {s['id']} at HSK {fmt['level']}")

    # docs/test-me.md §6: the spoken instruction of each listening part, one set for every paper
    def exam_instructions(self, doc: Any, _: str) -> None:
        lines = doc["listening"]
        parts = [line["part"] for line in lines]
        self.need(parts == ["L1", "L2", "L3", "L4"], f"one instruction for L1 to L4, not {parts}")
        for line in lines:
            script, path = line["script"], line["path"]
            self.chinese(script)
            said = [(t["hanzi"], t["pinyin"]) for t in line["tokensWithPinyin"] if t["pinyin"]]
            spelt = "".join(t["hanzi"] for t in line["tokensWithPinyin"])
            self.need(spelt == script, f"tokensWithPinyin do not spell the text: {script}")
            I._heard(self, script, said)
            self.says("instruction", path, script)
            readers = self.readers.get(path or "")
            self.need(readers in (None, ["nostos"]), f"{line['part']}: nostos reads it: {readers}")
            missing = path is None and self.released
            self.need(
                not missing, f"{line['part']}: a paper is out, so its instruction is recorded"
            )

    def words_file(self, doc: Any, level: str) -> None:
        self.topics[int(level)] = {c["topic"] for c in doc}
        ranks = sorted(c["rank"] for c in doc)
        self.need(ranks == list(range(1, len(doc) + 1)), "rank must run 1..number of cards")
        plain = {(c["word"], c["pinyin"]) for c in doc if not c["sense"]}
        for word, pinyin in self.lists[int(level)].keys() - plain:
            self.need(False, f"no card for {word}|{pinyin} of the HSK {level} list")
        for c in doc:
            lv, word, sense = c["level"], c["word"], c["sense"]
            key = (word, c["pinyin"])
            self.unique("word", c["id"])
            self.words[c["id"]] = c
            suffix = f"@{sense}" if sense else ""
            self.need(c["id"] == f"{word}|{c['pinyin']}{suffix}", f"id {c['id']} does not match")
            self.need(lv == int(level) and sense in (None, lv), f"{c['id']}: wrong level")
            if sense:  # a later sense: listed lower, and again at this level in alsoInLevels
                listed = any(lv in self.lists[n].get(key, []) for n in range(1, lv))
            else:
                listed = key in self.lists[lv]
            self.need(listed, f"{c['id']}: not in the word list of HSK {lv}")
            self.need("".join(p["char"] for p in c["parts"]) == word, f"{c['id']}: wrong parts")
            ex = c["example"]
            # every Chinese field; word, id and parts.char are the card's own word
            skip = ("id", "word", "parts", "example", "note")
            rest = {k: v for k, v in c.items() if k not in skip}
            self.text(lv, ex["before"] + word + ex["after"], ex["english"], *strings(rest))
            # docs/test-me.md §5.5: in the note and parts, pieces of the word are what is taught
            self.text(lv, c["note"], pieces=pieces_of(word) | NOTE_MARKERS)
            self.text(lv, *(p["meaning"] for p in c["parts"]), pieces=pieces_of(word))
            readings = c["pinyin"].split("/")  # the list writes 谁 as shéi/shuí
            for reading in readings:
                self.pinyin("", reading, word)
            parts = [p["pinyin"] for p in c["parts"]]
            ok = any(parts_read(parts, reading) for reading in readings)
            self.need(ok, f"{c['id']}: parts pinyin {parts} does not read the word")
            for m in c["measureWords"]:
                self.pinyin(m["word"], m["pinyin"])
            self.pinyin(ex["before"], ex["pinyin"], word, ex["after"])
            if c["say"]:
                self.need(word in c["say"], f"{c['id']}: say must contain the word")
                self.chinese(c["say"])
            self.grammar_ids(lv, [c["grammarId"]])

    # content.md rule 6: a recording belongs to the line that plays it
    def says(self, item: str, audio: str | None, text: str) -> None:
        if audio:
            ok = text in self.recorded.get(audio, set())
            self.need(ok, f"{item}: {audio} does not say {text}")

    def synonyms(self, doc: Any, _: str) -> None:
        self.alike = doc
        for word_id in (i for group in doc for i in group):
            self.need(word_id in self.words, f"no word card {word_id}")

    # docs/contracts/content.md, "Games": the why-lines are read before the sentences naming them
    def sentence_rules(self, doc: Any, _: str) -> None:
        for rule in doc:
            self.unique("sentence rule", rule["id"])
            self.sentence_rule_ids.add(rule["id"])

    def sentences(self, doc: Any, level: str) -> None:
        for s in doc:
            item = s["id"]
            self.unique("sentence", item)
            self.need(
                s["level"] == int(level), f"{item}: level {s['level']} in the file of {level}"
            )
            self.need(item.startswith(f"hsk{level}-"), f"{item}: id of another level")
            count, clauses = len(s["tiles"]), len(s["clauses"])
            every = list(range(count))
            ordered = all(sorted(o) == every for o in s["orders"] + s["spoken"])
            self.need(ordered, f"{item}: an order is not of the tiles")
            self.need(
                {t["clause"] for t in s["tiles"]} == set(range(clauses)), f"{item}: tile clauses"
            )
            for c in s["clauses"]:
                self.need((c["label"] is None) == (clauses == 1), f"{item}: clause label")
                self.need(c["ruleId"] in self.sentence_rule_ids, f"{item}: no rule {c['ruleId']}")
            self.need(
                not any(o in s["orders"] for o in s["spoken"]), f"{item}: an order in both lists"
            )
            if ordered:
                self.sentence(int(level), s)
                words = [t["hanzi"] for t in s["tiles"]]
                said = "".join(words[i] for i in s["orders"][0])
                self.need(said not in self.sentences_said, f"{item}: the sentence comes twice")
                self.sentences_said.add(said)

    # the words, pinyin, word card, recording and step of one sentence
    def sentence(self, level: int, s: Any) -> None:
        item, tiles = s["id"], s["tiles"]
        words = [t["hanzi"] for t in tiles]
        self.need(len(set(words)) == len(words), f"{item}: two tiles with the same text")
        for word in words:
            rest = word
            for lettered in LETTER_WORDS:
                rest = rest.replace(lettered, "")
            self.need(
                all(V.HAN.match(c) for c in rest), f"{item}: {word!r} is not one tile of words"
            )
        for tile in tiles:
            self.tile_pinyin(item, tile["hanzi"], tile["pinyin"])
        said = "".join(words[i] for i in s["orders"][0])
        self.text(level, said)
        self.pinyin(said, " ".join(tiles[i]["pinyin"] for i in s["orders"][0]))
        if s["wordId"] is not None:
            card = self.words.get(s["wordId"])
            self.need(card is not None, f"{item}: no word card {s['wordId']}")
            self.need(card is None or card["level"] <= level, f"{item}: {s['wordId']} is above")
        if audio := s["audio"]:
            self.sentence_audio.add(audio)
            heard = {"".join(V.HAN.findall(text)) for text in self.recorded.get(audio, ())}
            self.need(said in heard, f"{item}: {audio} does not say {said}")
        most = PLAYED[level]
        try:
            step = step_for(len(said), len(tiles), len(s["clauses"]))
        except ValueError as why:
            self.need(False, f"{item}: {why}")
            return
        self.need(s["step"] == step, f"{item}: the step is {step}, not {s['step']}")
        self.need(step <= most, f"{item}: HSK {level} plays up to step {most}")

    def tile_pinyin(self, item: str, hanzi: str, pinyin: str) -> None:
        """One syllable for each character of the tile; the joined sentence checks the readings."""
        if any(word in hanzi for word in LETTER_WORDS):
            return
        try:
            syllables = len(V.tokenize(pinyin))
        except ValueError:
            syllables = 0
        self.need(syllables == len(hanzi), f"{item}: the pinyin {pinyin!r} does not fit {hanzi}")

    def tones(self, doc: Any, _: str) -> None:
        for t in doc:
            word_id = t["wordId"]
            self.unique("tone word", word_id)
            card = self.words.get(word_id)
            self.need(card is not None, f"no word card {word_id}")
            for why in tones_pool.problems(card, t["tones"], t["note"]) if card else []:
                self.need(False, f"{word_id}: {why}")

    def characters(self, doc: Any, level: str) -> None:
        for c in doc:
            char, lv = c["char"], c["level"]
            self.unique("character", char)
            listed = self.chars.get(char, {})
            hand = listed.get("handwriteLevel")
            self.need(lv == int(level) and hand == lv, f"{char}: level")
            self.need(c["firstLevel"] == listed.get("level"), f"{char}: wrong firstLevel")
            # content.md "Character card": stroke counts come from data/strokes/
            self.need((ROOT / "data" / "strokes" / f"{char}.json").is_file(), f"{char}: no strokes")
            self.need(char in c["exampleWord"]["word"], f"{char}: not in its example word")
            r, example = c["recall"], c["exampleWord"]
            sentence = r["before"] + char + r["after"]
            rest = {k: v for k, v in c.items() if k not in ("char", "recall")}
            self.text(lv, sentence, r["english"], *strings(rest), alone=char)
            self.pinyin("", c["pinyin"], char)
            self.pinyin(example["word"], example["pinyin"])
            self.pinyin(sentence, f"{r['pinyinBefore']} {c['pinyin']} {r['pinyinAfter']}")

    def groups(self, doc: Any, _: str) -> None:
        for g in doc["components"]:  # single characters: no word ceiling (test-me.md §5.5)
            self.unique("component", g["component"])
            self.pinyin("", g["pinyin"], g["component"])

    # docs/contracts/content.md, "Writing task"
    def writing_sentences(self, doc: Any, _: str) -> None:
        ids = {t["id"] for t in doc}
        for t in doc:
            tid, level, model = t["id"], t["level"], t["modelSentence"]["hanzi"]
            self.unique("writing task", tid)
            self.need(tid.startswith(f"hsk{level}-"), f"{tid}: id must start with hsk{level}-")
            named = f"hsk{level}-{toneless(t['wordId'])}"
            # words that differ only in tone share it: all but one take a number
            numbered = named in ids and re.fullmatch(f"{named}-([2-9]|[1-9][0-9]+)", tid)
            self.need(tid == named or bool(numbered), f"{tid}: the id of {t['wordId']} is {named}")
            self.unique("writing word", t["wordId"])
            self.unique("writing picture", t["image"])
            card = self.words.get(t["wordId"])
            known = card is not None and card["level"] == level and card["word"] == t["word"]
            self.need(known, f"{tid}: {t['wordId']} is no HSK {level} card of {t['word']}")
            self.text(level, t["word"], *strings(t["modelSentence"]))
            self.chinese(t["word"])
            self.pinyin(model, t["modelSentence"]["pinyin"])
            self.need(not V.HAN.search(t["alt"]), f"{tid}: the description is in English")
            # docs/writing.md, Sentence Practice: the model passes the learner's own checks
            self.need(t["word"] in model, f"{tid}: model sentence lacks the word")
            self.need(len(V.HAN.findall(model)) >= t["minHanzi"], f"{tid}: model too short")
            ends = re.findall("[。！？]", model)
            self.need(len(ends) == 1 and model.endswith(ends[0]), f"{tid}: model is one sentence")
            self.picture(t["image"])
        folder = self.assets / "images" / "writing"
        used = {t["image"] for t in doc}
        for path in sorted(folder.glob("*")):
            self.need(f"writing/{path.name}" in used, f"no task shows writing/{path.name}")

    def picture(self, name: str) -> None:
        """A writing picture: WebP, 1024 x 768 and light. paths() reports a missing file."""
        self.need(name.startswith("writing/"), f"{name}: a writing picture is under writing/")
        if exact_file(self.assets / "images", name, self.listed):
            self.picture_file(self.assets / "images" / name, name)

    # docs/listening.md §4.2
    def length(self, audio: str) -> float | None:
        """The length of a recording; None when the file is missing, which paths() reports."""
        if not exact_file(self.assets / "audio", audio, self.listed):
            return None
        found = seconds(self.assets / "audio" / audio)
        self.need(found is not None, f"cannot read the length of assets/audio/{audio}")
        return found

    # docs/listening.md §4.2: the times are measured from the recordings
    def clip_times(self, clip: Any) -> None:
        cid, lines, end = clip["id"], clip["lines"], 0
        for n in lines:
            joined = n["startSec"] == end
            self.need(joined, f"{cid}: line {n['id']} does not start where the one before ends")
            end = n["endSec"]
            slot = n["endSec"] - n["startSec"]
            own = self.length(clip["audio"]["lines"].get(str(n["id"]), ""))
            self.need(own is None or own <= slot + 0.1, f"{cid}: line {n['id']} does not fit")
        full = self.length(clip["audio"]["full"])
        self.need(
            full is None or abs(full - end) <= 0.5,
            f"{cid}: the lines end at {end} s, the recording lasts {full} s",
        )
        for q in clip["questions"]:
            if spoken := q.get("spoken"):
                real = self.length(spoken["src"])
                # the player's seconds, rounded up from the recording
                ok = real is None or real <= spoken["sec"] < real + 1.5
                self.need(ok, f"{q['id']}: spoken.sec is {spoken['sec']}, the recording {real} s")

    def listening_clips(self, doc: Any, _: str) -> None:
        if not self.draft:  # a draft is a part of a level
            for message in guessable(doc):
                self.need(False, message)
        for clip in doc:
            cid, lv = clip["id"], clip["level"]
            self.unique("clip", cid)
            self.need(cid.startswith(f"hsk{lv}-"), f"{cid}: id and level differ")
            self.unique("clip title", clip["titleZh"])
            lines = {n["id"] for n in clip["lines"]}
            self.need(len(lines) == len(clip["lines"]), f"{cid}: repeated line id")
            said_in_all = sum(len(V.HAN.findall(n["zh"])) for n in clip["lines"])
            cap = CLIP_CAPS.get(lv, said_in_all)
            self.need(said_in_all <= cap, f"{cid}: {said_in_all} characters, over {cap}")
            self.text(lv, *strings(clip))
            self.pinyin(clip["titleZh"], clip["titlePinyin"])
            # listening.md 5.2: the level's own topics
            for topic in clip["topics"]:
                macro = topic.split(":")[0]
                known = macro in self.topics.get(lv, set())
                self.need(known, f"{cid}: {macro} is no topic of HSK {lv}")
            # listening.md §3: the app sorts a clip by its first topic, "Macro: Sub"
            first = clip["topics"][0].split(": ", 1)
            self.need(bool(self.tiled & set(first)), f"{cid}: no tile for {clip['topics'][0]}")
            if not self.draft:
                self.recordings_of(clip)
            # listening.md 5.2
            words = (s for n in clip["lines"] for s in V.segment(n["zh"]))
            self.need(any(V.word_level(s) == lv for s in words), f"{cid}: no word of HSK {lv}")
            parts = self.spoken_parts(lv)
            self.exam_part(cid, clip["examPart"], lv, parts)
            zh = {n["id"]: n["zh"] for n in clip["lines"]}
            said = {n["id"]: n["pinyin"] for n in clip["lines"]}
            for n in clip["lines"]:
                self.pinyin(n["zh"], n["pinyin"])
            self.grammar_ids(lv, clip["grammarIds"])
            for q in clip["questions"]:
                self.unique("clip question", q["id"])
                self.need(q["id"].startswith(f"{cid}/"), f"{q['id']}: not in clip {cid}")
                self.need(q["correct"] < len(q["options"]), f"{q['id']}: no such option")
                if q["format"] == "spoken_mcq" and lv <= 3:  # listening.md 5.1
                    self.need(len(q["options"]) == 3, f"{q['id']}: a spoken question has 3 options")
                if self.draft and q["format"] == "spoken_mcq":  # listening.md 4.2
                    asked = q.get("promptZh", "").startswith("问：")
                    self.need(asked, f"{q['id']}: a spoken question begins with 问：")
                if spoken := q.get("spoken"):
                    self.says(q["id"], spoken["src"], q.get("promptZh", ""))
                said_options = [o.get("image") or o["text"] for o in q["options"]]
                distinct = len(set(said_options)) == len(said_options)
                self.need(distinct, f"{q['id']}: two options are the same")
                self.need(set(q["evidenceLineIds"]) <= lines, f"{q['id']}: no such line")
                self.question_shape(q, lv, parts)
                self.prompt(q, lv)
                self.grammar_summary(q["grammarSummary"])
                for o in q["options"]:
                    # listening.md 5.1: pinyin on every Chinese option at HSK 1-2, none above
                    wanted = lv <= 2 and bool(V.HAN.search(o["text"]))
                    said_right = ("pinyin" in o) == wanted
                    self.need(said_right, f"{q['id']}: option pinyin is for Chinese at HSK 1-2")
                    if "pinyin" not in o and V.HAN.search(o["text"]):  # not an English option
                        self.chinese(o["text"])
                    if "pinyin" in o:
                        self.pinyin(o["text"], o["pinyin"])
                self.evidence(q, zh, said)
                self.grammar_ids(lv, q["grammarIds"])

    # docs/listening.md §4.2 and content.md rule 6: a clip that is shipped is recorded
    def recordings_of(self, clip: Any) -> None:
        cid = clip["id"]
        ids = {str(n["id"]) for n in clip["lines"]}
        self.need(set(clip["audio"]["lines"]) == ids, f"{cid}: line audio")
        self.clip_times(clip)
        for n in clip["lines"]:
            audio = clip["audio"]["lines"].get(str(n["id"]))
            self.says(f"{cid} line {n['id']}", audio, n["zh"])
            self.need(n["endSec"] > n["startSec"], f"{cid}: line {n['id']} ends before it starts")
        full = clip["audio"]["full"]
        names = (f"`{cid}`", f"{clip['titleZh']} lines")
        named = any(n in t for t in self.recorded.get(full, set()) for n in names)
        self.need(named, f"{cid}: {full} is not the full recording of this clip")

    # listening.md 4.2: the lines that prove the answer, and the marked slice of one of them
    def evidence(self, q: Any, zh: dict[int, str], said: dict[int, str]) -> None:
        item, marked, quote = q["id"], q["evidenceRange"], q["evidenceQuotePy"]
        self.need(bool(q["evidenceLineIds"]), f"{item}: no evidence line")
        self.need(not marked or bool(quote), f"{item}: evidenceRange without evidenceQuotePy")
        if not quote:
            return
        lines = [i for i in q["evidenceLineIds"] if i in zh]
        holding = [i for i in lines if letters(quote) in letters(said[i])]
        self.need(bool(holding), f"{item}: evidenceQuotePy is not in its evidence line")
        # the app finds the line by this text, commas and spaces included (clips.ts markedLines)
        sought = re.sub(r"[.!?]$", "", quote.lower())
        exact = [i for i in holding if sought in said[i].lower()]
        self.need(not holding or bool(exact), f"{item}: evidenceQuotePy is not written as its line")
        holding = exact or holding
        if holding and marked:  # the quote is the pinyin of the slice of the line that holds it
            start, end = marked
            line = zh[holding[0]]
            inside = start < end <= len(line)
            self.need(inside, f"{item}: evidenceRange outside its line")
            if inside:
                self.pinyin(line[start:end], quote)

    def spoken_parts(self, level: int) -> set[str]:
        sections = self.formats.get(level, {}).get("sections", [])
        listening = {p["id"] for s in sections if s["id"] == "L" for p in s["parts"]}
        return SPOKEN_PARTS.get(level, set()) & listening

    def exam_part(self, item: str, part: str | None, level: int, parts: set[str]) -> None:
        ok = part is None or part in parts
        self.need(ok, f"{item}: examPart {part} is no spoken question of HSK {level}")

    # listening.md 4.2: what each format asks, and which exam part it practises
    def question_shape(self, q: Any, level: int, parts: set[str]) -> None:
        kind, part = q["format"], q["examPart"]
        for field in ASKS.get(kind, ()):
            if self.draft and field in RECORDED["clipQuestion"]:
                continue
            self.need(field in q, f"{q['id']}: a {kind} question needs {field}")
        # a format is refused until its rules are written
        self.need(kind in ASKS, f"{q['id']}: no rules yet for a {kind} question")
        if kind == "teaching_mcq":
            self.need(part is None, f"{q['id']}: a teaching question has no examPart")
        elif kind == "spoken_mcq":
            self.need(part is not None, f"{q['id']}: a spoken question has an examPart")
            self.exam_part(q["id"], part, level, parts)

    # listening.md 4.2: HSK 1-2 practice shows the pinyin of the spoken question, HSK 3 does not
    def prompt(self, q: Any, level: int) -> None:
        zh, said = q.get("promptZh"), q.get("promptPinyin")
        shown = zh is not None and level <= 2
        self.need(bool(said) == shown, f"{q['id']}: promptPinyin is for HSK 1-2 spoken questions")
        if zh and said:
            self.pinyin(zh, said)
        elif zh:
            self.chinese(zh)

    # listening.md 4.2: "pattern (pinyin)", several joined by " · "
    def grammar_summary(self, summary: str) -> None:
        for part in summary.split(" · "):
            found = re.fullmatch(r"(.+) \((.+)\)", part)
            if not found:
                self.need(not V.HAN.search(part), f"grammarSummary without pinyin: {part}")
                continue
            pattern, said = found.groups()
            words = [w for w in said.split() if w.strip(",") not in PLACEHOLDERS]
            self.pinyin("".join(V.HAN.findall(pattern)), " ".join(words))

    def talk(self, doc: Any, level: str) -> None:
        lv = int(level)
        lines = [doc["opener"], *doc["starters"]]
        # content.md "Ids": the three forms of a talk line id
        self.line_id(doc["opener"], rf"f1(_l{lv})?")
        for starter in doc["starters"]:
            self.line_id(starter, rf"s{lv}_[1-9][0-9]*")
        for topic in doc["topics"]:
            self.line_id(topic["firstMessage"], re.escape(f"{topic['id']}_open"))
            self.unique("topic", topic["id"])
            lines.append(topic["firstMessage"])
            self.text(lv, *strings({k: v for k, v in topic.items() if k != "firstMessage"}))
            self.pinyin(topic["hanzi"], topic["pinyin"])
            self.grammar_ids(lv, topic["targetGrammarIds"])
        for line in lines:
            self.unique("talk line", line["id"])
            self.text(lv, *strings(line))
            self.pinyin(line["hanzi"], line["pinyin"])
            self.says(line["id"], line["audio"], line["hanzi"])

    def line_id(self, line: Any, form: str) -> None:
        self.need(bool(re.fullmatch(form, line["id"])), f"{line['id']}: not the id of this line")

    def quiz(self, doc: Any, level: str) -> None:
        I.quiz(self, doc, level)

    def exam(self, doc: Any, form_id: str) -> None:
        I.exam(self, doc, form_id)

    def speaking(self, doc: Any, set_id: str) -> None:
        lv = doc["level"]
        self.need(doc["setId"] == set_id and set_id.startswith(f"hsk{lv}-"), "setId, level, name")
        counts = [len(doc[part]) for part in ("repeat", "pictures", "questions")]
        # one source for the counts: exam-formats.json, built from test-me-speaking.md §3.1
        speaking = self.formats.get(lv, {}).get("speaking")
        wanted = [p["items"] for p in speaking["parts"]] if speaking else None
        self.need(counts == wanted, f"items per part {counts}, exam-formats.json says {wanted}")
        for question in doc["questions"]:
            self.chinese(question["hanzi"])
        self.text(lv, *strings(doc))
        for item in doc["repeat"]:
            self.pinyin(item["hanzi"], item["pinyin"])
            self.says(item["id"], item["audio"], item["hanzi"])
            recorded = self.draft or item["audio"] is not None
            self.need(recorded, f"{item['id']}: a released set has a recording for each sentence")
        for item in doc["pictures"]:
            name, alt = item["image"], item["alt"]
            self.need(
                name.startswith("speaking/"), f"{name}: a speaking picture is under speaking/"
            )
            self.need(not V.HAN.search(alt), f"{item['id']}: the description is in English")
        for what, part, field in (
            ("sentence", "repeat", "hanzi"),
            ("picture", "pictures", "image"),
            ("description", "pictures", "alt"),
            ("question", "questions", "hanzi"),
        ):
            said = [item[field] for item in doc[part]]
            self.need(len(said) == len(set(said)), f"the same {what} twice")
        for item in [*doc["repeat"], *doc["pictures"], *doc["questions"]]:
            self.unique("speaking item", item["id"])
            self.need(item["id"].startswith(f"{set_id}/"), f"{item['id']}: not in {set_id}")
            self.grammar_ids(lv, item.get("grammarIds", []))


class Result(NamedTuple):
    files: int
    errors: list[str]
    resplit: list[str]  # words above the level accepted through another split of their run
    warnings: list[str]


def _check_file(
    checker: Checker,
    name: str,
    path: Path,
    schema: str,
    validator: Draft202012Validator,
    match: re.Match[str],
    expected: int | None,
) -> None:
    """One file against its schema and, when it has the shape, its rules. `expected` is its size
    in EXPECTED; a draft is not listed there."""
    checker.where = f"drafts/{name}" if checker.draft else name
    checker.paper = schema == "exam"
    checker.new_clip = checker.draft and schema == "listening-clips"
    try:
        doc = read(path)
    except ValueError as why:  # bad JSON, encoding, BOM, duplicate key, NaN
        checker.need(False, f"cannot read: {why}")
        return
    checker.need(checker.draft or expected is not None, "add it to EXPECTED in content_check.py")
    checker.clean(doc)
    problems = list(validator.iter_errors(doc))
    for e in (cause for problem in problems for cause in causes(problem)):
        checker.need(False, f"{e.json_path}: {e.message[:200]}")
    if not problems:  # the rules assume the shape
        if expected is not None:
            have = size(doc)
            checker.need(have == expected, f"has {have} entries, EXPECTED says {expected}")
        rules = getattr(checker, {"words": "words_file"}.get(schema, schema.replace("-", "_")))
        rules(doc, match[match.re.groups] if match.groups() else "")
        checker.paths(doc)


def _check_drafts(checker: Checker, content: Path, drafts: Path) -> int:
    """data/drafts/: papers and speaking sets not yet complete, with the pictures they have, and
    the listening clips not yet recorded. Every rule holds but that those files may be missing
    (and a clip has no recording at all). Returns how many files there are."""
    checker.draft, checker.drafts = True, drafts
    files = {
        p.relative_to(drafts).as_posix(): p
        for p in drafts.rglob("*")
        if p.is_file() and not p.name.startswith(".")  # .DS_Store and the like
    }
    validators = {
        "exams": ("exam", schema_validator("exam")),
        "speaking": ("speaking", schema_validator("speaking")),
        "listening": ("listening-clips", draft_clip_validator()),
    }
    pictures = []
    for name, path in sorted(files.items()):
        paper = re.fullmatch(r"(exams|speaking)/([^/]+)\.json", name)
        if match := paper or re.fullmatch(r"(listening)/[^/]+\.json", name):
            checker.where = f"drafts/{name}"
            # the draft clips stand beside the released ones: their ids must differ
            released = paper is not None and (content / name).exists()
            checker.need(not released, "the file is in data/content/ already")
            schema, validator = validators[match[1]]
            _check_file(checker, name, path, schema, validator, match, None)
        elif name.startswith("images/") and name.endswith(".webp"):
            pictures.append(name.removeprefix("images/"))
        else:
            checker.errors.append(f"drafts/{name}: not a draft paper or its picture")
    checker.errors += [
        f"drafts/images/{name}: no draft shows it" for name in set(pictures) - checker.pictured
    ]
    checker.draft = False
    return len(files)


def _leftover_recordings(checker: Checker, assets: Path) -> None:
    """A recording of games/, or a line of its manifest, that no sentence names would be shipped
    with the app, and judged without the pinyin of its sentence."""
    folder = assets / "audio" / "games"
    manifest = folder / "manifest.json"
    there = {p.stem for p in folder.glob("*.mp4")}
    there |= set(read(manifest)) if manifest.is_file() else set()
    for ident in sorted(there - {Path(a).stem for a in checker.sentence_audio}):
        checker.errors.append(
            f"assets/audio/games/{ident}: no sentence names this recording; "
            "scripts/audio_sentences.py removes it"
        )


def check(
    content: Path,
    assets: Path = ROOT / "assets",
    expected: dict[str, int] | None = None,
    lists: Lists | None = None,
    drafts: Path | None = None,
) -> Result:
    expected = EXPECTED if expected is None else expected
    checker = Checker(assets, lists or word_lists())
    if not content.is_dir():
        return Result(0, [f"{content.as_posix()}: folder is missing"], [], [])
    left = {p.relative_to(content).as_posix(): p for p in content.rglob("*") if p.is_file()}
    count = len(left)
    for name in sorted(expected.keys() - left.keys()):
        checker.errors.append(f"{name}: expected file is missing")
    checker.released = any(re.fullmatch(r"exams/[^/]+\.json", name) for name in left)
    sentences = any(re.fullmatch(r"games/sentences/hsk\d\.json", name) for name in left)
    for pattern, schema in FILES:
        validator = schema_validator(schema)
        for name in sorted(left):
            if match := re.fullmatch(pattern, name):
                wanted = expected.get(name)
                _check_file(checker, name, left.pop(name), schema, validator, match, wanted)
    checker.errors += [f"{name}: not a content file of docs/contracts/content.md" for name in left]
    if sentences:
        _leftover_recordings(checker, assets)
    if drafts and drafts.is_dir():
        count += _check_drafts(checker, content, drafts)
    return Result(count, checker.errors, checker.resplit, checker.warnings)


def main(args: list[str]) -> int:
    content = Path(args[0]) if args else ROOT / "data" / "content"
    drafts = content.parent / "drafts"
    result = check(content, drafts=drafts)
    # the rules of a whole paper, over every file that has its shape, so one run says all
    exam, quiz = (schema_validator(n).is_valid for n in ("exam", "quiz"))
    # without a sound exam-formats.json there is nothing to hold a paper against
    broken = any(e.startswith("exam-formats.json") for e in result.errors)
    if (content / "exam-formats.json").is_file() and not broken:
        papers = paper_check.check(content, drafts, exam, quiz)
        result = result._replace(errors=result.errors + papers)
    clips = (schema_validator("listening-clips").is_valid, draft_clip_validator().is_valid)
    repeated = paper_check.clip_repeats(content, drafts, *clips, exam, quiz)
    result = result._replace(errors=result.errors + repeated)
    for e in result.errors:
        print(e)
    for w in result.warnings:
        print(f"warning: {w}")
    for w in result.resplit:
        print(f"warning: {w}, another split is within the level")
    print(
        f"{result.files} content files, {len(result.errors)} errors, "
        f"{len(result.resplit)} above-level words passed by another split, "
        f"{len(result.warnings)} other warnings"
    )
    return 1 if result.errors else 0


if __name__ == "__main__":
    utf8_output()
    sys.exit(main(sys.argv[1:]))

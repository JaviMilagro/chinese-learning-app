"""The rules of a whole paper (paper_check.py), the draft papers, and the example paper.

fixtures/exams/hsk2-mini-99.json is a small complete paper, valid by every rule, for whoever
builds the mock screens. Its recordings and pictures are real files that stand in: the pictures
are Writing's and show none of what is said. other-types.json holds one item of each type that
HSK 2 lacks.
"""

import copy
import json
import shutil
from collections.abc import Callable
from pathlib import Path
from typing import Any

import pytest
from test_content_check import GOOD, build, webp
from test_items_check import MOCK, docs, run

import content_check as C
import items_check as I
import paper_check as P

FIXTURES = Path(__file__).with_name("fixtures") / "exams"
FORM = "hsk2-mini-99"
NAME = f"exams/{FORM}.json"
FORMATS = json.loads((C.ROOT / "data/content/exam-formats.json").read_text(encoding="utf-8"))


def load(name: str) -> Any:
    return json.loads((FIXTURES / name).read_text(encoding="utf-8"))


def sections(level: int, length: str = "mini") -> Any:
    return FORMATS["levels"][level - 1]["sections" if length == "full" else "miniSections"]


def test_the_example_paper_passes_every_rule(tmp_path: Path) -> None:
    content = tmp_path / "content"
    shutil.copytree(C.ROOT / "data" / "content", content)
    (content / "exams").mkdir(exist_ok=True)
    shutil.copy(FIXTURES / f"{FORM}.json", content / NAME)
    expected = dict(C.EXPECTED)
    expected[NAME] = C.size(load(f"{FORM}.json"))
    # the one exception: its pictures stand in from writing/, a real paper's are under exams/
    assert all("under exams/" in e for e in C.check(content, expected=expected).errors)
    assert P.check(content, tmp_path / "drafts") == []


@pytest.mark.parametrize("kind", ["listen_q_reply", "write_photo_sentence"])
def test_the_other_types_pass_the_item_rules(kind: str) -> None:
    doc = load("other-types.json")[kind]
    check = C.Checker(C.ROOT / "assets", C.word_lists())
    check.exam_formats(FORMATS, "")
    form = doc["items"][0]["itemId"].split("/")[0]
    exam = {"formId": form, "length": "mini", **doc}
    assert list(C.schema_validator("exam").iter_errors(exam)) == []
    I._file(check, doc, doc["level"], "mini", f"{form}/{{part}}/", f"{form}/{{part}}/s")
    check.paths(doc)
    assert check.errors == []
    assert [i["type"] for i in doc["items"]] == [kind]


def test_the_two_fixtures_hold_every_type_of_the_exam() -> None:
    held = {i["type"] for i in load(f"{FORM}.json")["items"]}
    held |= {i["type"] for d in load("other-types.json").values() for i in d["items"]}
    assert held == set(I.TYPES) - I.QUIZ_ONLY


Change = Callable[[dict[str, Any]], Any]


def of(doc: dict[str, Any], iid: str) -> Any:
    return next(i for i in doc["items"] if i["itemId"] == f"{FORM}/{iid}")


def stim(doc: dict[str, Any], sid: str) -> Any:
    return next(s for s in doc["stimuli"] if s["stimulusId"] == f"{FORM}/{sid}")


def swap(a: str, b: str) -> Change:
    def change(doc: dict[str, Any]) -> None:
        first, second = of(doc, a), of(doc, b)
        first["itemNumber"], second["itemNumber"] = second["itemNumber"], first["itemNumber"]

    return change


DIALOGUE = "女：明天是星期天，我们一起去踢足球吧？男：好啊，早上九点在学校门口见。"
BROKEN: list[tuple[str, Change, str]] = [
    ("a gap in the numbers", lambda d: of(d, "W2/1").update(itemNumber=30), "down the file"),
    ("parts out of order", swap("L1/1", "R4/1"), "in the exam's order"),
    ("a bank apart", lambda d: of(d, "L3/1").update(stimulusId=f"{FORM}/R1/s1"),
     "next to each other"),
    ("the file out of order", lambda d: d["items"].reverse(), "down the file"),
    ("two questions on a recording", lambda d: of(d, "L1/2").update(stimulusId=f"{FORM}/L1/s1"),
     "one question on a listening recording"),
    ("loose picture", lambda d: stim(d, "L2/s1").update(mediaAssets=["a.webp"]), "mediaAssets"),
    ("no explanation", lambda d: of(d, "R4/1")["review"].update(oneLineExplanation=None),
     "review.oneLineExplanation"),
    ("no transcript", lambda d: of(d, "L1/1")["review"].update(transcriptPinyin=None),
     "review.transcriptPinyin"),
    ("an unmarked line", lambda d: stim(d, "L3/s1")["audio"].update(script="明天见。男：好啊。"),
     "marks every line"),
    ("voices swapped", lambda d: stim(d, "L3/s1")["audio"].update(voices=["zen", "yun"]),
     "voices is ['yun', 'zen']"),
    ("the question's voice", lambda d: of(d, "L3/1")["audio"].update(voices=["yun"]),
     "voices is ['nostos']"),
    ("two voices for one", lambda d: stim(d, "L1/s1")["audio"].update(voices=["yun", "zen"]),
     "voices is ['yun']"),
    ("no alt", lambda d: of(d, "L1/1")["options"][0].pop("alt"), "has an alt"),
    ("an alt without picture", lambda d: of(d, "R4/1")["prompt"].update(alt="A man runs."),
     "only a picture"),
    ("Chinese in an alt", lambda d: stim(d, "L2/s1")["bank"][0].update(alt="A man reads 书."),
     "no Chinese"),
    ("a word for an alt", lambda d: of(d, "W1/1")["prompt"].update(alt="Character."),
     "one English sentence"),
    ("same alt", lambda d: stim(d, "R1/s1")["bank"][0].update(
        alt=stim(d, "R1/s1")["bank"][1]["alt"]), "the same alt"),
    ("two sentences in an alt", lambda d: stim(d, "R1/s1")["bank"][0].update(
        alt="A man reads. He is sad."), "one English sentence"),
    ("one marked line", lambda d: stim(d, "L3/s1")["audio"].update(script="女：明天见。好啊。"),
     "two lines or more"),
    ("a dialogue without marks", lambda d: stim(d, "L3/s1")["audio"].update(
        script="明天见。好啊。", voices=["yun"]), "marks every line"),
    ("a matched dialogue without marks", lambda d: of(d, "L2/1")["audio"].update(
        script="坐地铁吧。"), "marks every line"),
    ("a half-width colon", lambda d: stim(d, "L3/s1")["audio"].update(
        script="女:明天见。男:好啊。"), "full-width colon"),
    ("a question without its mark", lambda d: of(d, "L3/1")["audio"].update(
        script="他们明天几点见？", voices=["yun"]), "starts with 问："),
    ("a question in the narrator's voice", lambda d: stim(d, "L1/s1")["audio"].update(
        script="他喜欢看书。问：他喜欢做什么？", voices=["zen", "zen"]), "['zen', 'nostos']"),
    ("a question asked twice", lambda d: stim(d, "L3/s1")["audio"].update(
        script=DIALOGUE + "问：他们几点见？", voices=["yun", "zen", "nostos"]), "plays twice"),
    ("an order broken", swap("L1/1", "L1/2"), f"{FORM}/L1/1: items stand"),
    ("a number in two words", lambda d: of(d, "R4/1")["prompt"].update(tokensWithPinyin=[
        {"hanzi": "十", "pinyin": "shí"}, {"hanzi": "二", "pinyin": "èr"}]), "十二 is one number"),
    ("men apart", lambda d: of(d, "R4/1")["prompt"].update(tokensWithPinyin=[
        {"hanzi": "学生", "pinyin": "xuéshēng"}, {"hanzi": "们", "pinyin": "men"}]),
     "学生们 is one"),
]  # fmt: skip


@pytest.mark.parametrize("change,message", [b[1:] for b in BROKEN], ids=[b[0] for b in BROKEN])
def test_a_broken_paper_fails(change: Change, message: str) -> None:
    doc = load(f"{FORM}.json")
    assert P.paper(doc, sections(2)) == []
    change(doc)
    assert any(message in e for e in P.paper(doc, sections(2))), P.paper(doc, sections(2))


def test_a_dialogue_in_one_voice_lists_it_once() -> None:
    doc = load(f"{FORM}.json")
    audio = of(doc, "L2/1")["audio"]  # one of the named exceptions, P.ONE_VOICE
    audio.update(script="女：明天见。女：好啊。", voices=["yun"])
    assert P.paper(doc, sections(2)) == []


def test_a_dialogue_is_a_man_and_a_woman() -> None:
    doc = load(f"{FORM}.json")
    audio = stim(doc, "L3/s1")["audio"]
    assert audio["script"] == DIALOGUE
    audio.update(script="女：明天见。女：好啊。", voices=["yun"])
    assert any("a man and a woman" in e for e in P.paper(doc, sections(2)))


def quiz_with(hanzi: str) -> dict[str, Any]:
    passage = {"stimulusId": "s", "audio": None, "bank": None, "passage": {"hanzi": hanzi}}
    return {"quiz/hsk2.json": {"stimuli": [passage], "items": []}}


@pytest.mark.parametrize("said,found", [("明天见面", 0), ("明天再见面", 0), ("明天早上见面", 1)])
def test_a_sentence_counts_from_six_characters(said: str, found: int) -> None:
    doc = load(f"{FORM}.json")
    stim(doc, "L1/s1")["audio"]["script"] = said + "。"
    assert len(P.repeats({"a": doc}, quiz_with(said + "。"))) == found


@pytest.mark.parametrize("apart", ["Sān shí kuài.", "Shí èr diǎn.", "Háizi men hǎo."])
def test_running_pinyin_keeps_numbers_and_men_together(apart: str) -> None:
    doc = load(f"{FORM}.json")
    of(doc, "R4/1")["review"]["transcriptPinyin"] = apart
    assert any("written apart" in e for e in P.paper(doc, sections(2)))
    doc = load(f"{FORM}.json")
    of(doc, "L3/1")["options"][0]["pinyin"] = apart
    assert any("written apart" in e for e in P.paper(doc, sections(2)))


def test_a_sentence_printed_in_an_option_is_read() -> None:
    doc = load(f"{FORM}.json")
    of(doc, "L3/1")["options"][0]["word"] = "明天早上见面"
    assert P.repeats({"a": doc}, quiz_with("明天早上见面。")) == [
        "a: 明天早上见面 is in quiz/hsk2.json already"
    ]


def test_a_paper_of_no_known_shape_is_a_fault(tmp_path: Path) -> None:
    content, drafts = tmp_path / "content", tmp_path / "drafts"
    (drafts / "exams").mkdir(parents=True)
    content.mkdir()
    shutil.copy(C.ROOT / "data/content/exam-formats.json", content)
    doc = load(f"{FORM}.json") | {"level": 7}
    (drafts / NAME).write_text(json.dumps(doc), encoding="utf-8")
    assert P.check(content, drafts) == [
        f"drafts/{NAME}: exam-formats.json has no mini paper of level 7"
    ]


def test_broken_formats_end_in_an_error_line(
    tmp_path: Path, capsys: pytest.CaptureFixture[str]
) -> None:
    content = tmp_path / "content"
    shutil.copytree(C.ROOT / "data" / "content", content)
    (content / "exam-formats.json").write_text("{", encoding="utf-8")
    (tmp_path / "drafts" / "exams").mkdir(parents=True)
    shutil.copy(FIXTURES / f"{FORM}.json", tmp_path / "drafts" / NAME)
    assert C.main([str(content)]) == 1
    assert "exam-formats.json: " in capsys.readouterr().out


def test_every_clip_of_r11_is_read_by_yun() -> None:
    readers = C.Checker(C.ROOT / "assets", C.word_lists()).readers
    of_r11 = [voices for name, voices in readers.items() if name.startswith("r11/")]
    assert of_r11 and all(voices == ["yun"] for voices in of_r11)


@pytest.mark.parametrize("voice,found", [("nostos", 0), ("yun", 1)])
def test_nostos_reads_the_instructions(tmp_path: Path, voice: str, found: int) -> None:
    check = C.Checker(tmp_path / "assets", C.word_lists())
    doc = copy.deepcopy(INSTRUCTIONS)
    line = doc["listening"][0]
    line["path"] = "exams/one.mp4"
    check.recorded[line["path"]] = {line["script"]}
    check.readers[line["path"]] = [voice]
    check.exam_instructions(doc, "")
    assert len(check.errors) == found, check.errors


def test_a_paper_repeats_no_quiz_and_no_paper() -> None:
    doc, other = load(f"{FORM}.json"), load(f"{FORM}.json")
    assert P.repeats({"a": doc}, {}) == []
    assert P.repeats({"a": doc}, quiz_with("好的。他每天在家。")) == []  # under six characters
    said = P.repeats({"a": doc}, quiz_with("不要看手机了，快睡觉吧！"))
    assert said == ["a: 不要看手机了快睡觉吧 is in quiz/hsk2.json already"]
    both = P.repeats({"a": doc, "b": other}, {})
    assert any("b: 不要看手机了快睡觉吧 is in a already" in e for e in both)
    assert any("b: writing/task-07.webp is shown in a already" in e for e in both)


def test_a_dialogue_is_the_same_whoever_says_it() -> None:
    doc = load(f"{FORM}.json")
    said = P.repeats(
        {"a": doc}, quiz_with("明天是星期天，我们一起去踢足球吧？好啊，早上九点在学校门口见。")
    )
    assert len(said) == 2  # sentence by sentence


def test_a_spoken_question_may_come_back() -> None:
    doc = load(f"{FORM}.json")
    assert P.repeats({"a": doc}, quiz_with("问：他们明天几点见？")) == []


BEFORE_EIGHT = "明天早上八点在学校门口见"
SHARED = [
    ("before a spoken question", f"{BEFORE_EIGHT}。问：他们几点见？"),
    ("inside a longer text", f"好的。{BEFORE_EIGHT}。我们走吧。"),
    ("one line of a dialogue", f"女：你好。男：{BEFORE_EIGHT}。"),
]


@pytest.mark.parametrize("script", [s[1] for s in SHARED], ids=[s[0] for s in SHARED])
def test_a_shared_sentence_is_found_wherever_it_stands(script: str) -> None:
    said = P.repeats({"a": load(f"{FORM}.json")}, quiz_with(script))
    assert said == []  # not in the paper yet
    doc = load(f"{FORM}.json")
    stim(doc, "L1/s1")["audio"]["script"] = BEFORE_EIGHT + "。"
    assert P.repeats({"a": doc}, quiz_with(script)) == [
        f"a: {BEFORE_EIGHT} is in quiz/hsk2.json already"
    ]


def test_a_gap_is_filled_and_a_reply_is_read() -> None:
    doc = load(f"{FORM}.json")
    gap = next(i for i in doc["items"] if i["type"] == "read_word_bank")
    words = {b["letter"]: b.get("word") for b in stim(doc, "R2/s1")["bank"]}
    filled = gap["prompt"]["hanzi"].replace("____", words[gap["answer"]["correctKey"]])
    assert any("is in quiz" in e for e in P.repeats({"a": doc}, quiz_with(filled)))
    reply = "".join(t["hanzi"] for t in stim(doc, "R3/s1")["bank"][0]["tokensWithPinyin"])
    assert len([c for c in reply if "一" <= c <= "鿿"]) >= P.SENTENCE
    assert any("is in quiz" in e for e in P.repeats({"a": doc}, quiz_with(reply)))


def test_within_one_paper_nothing_comes_twice() -> None:
    doc = load(f"{FORM}.json")
    stim(doc, "L1/s2")["audio"]["script"] = stim(doc, "L1/s1")["audio"]["script"]
    of(doc, "L1/2")["options"][0]["image"] = of(doc, "L1/1")["options"][0]["image"]
    said = P.repeats({"a": doc}, {})
    picture = of(doc, "L1/1")["options"][0]["image"]
    assert said == [
        "a: 每天晚上睡觉前他都喜欢看书 comes twice in this paper",
        f"a: {picture} comes twice in this paper",
    ]


def test_two_pictures_are_not_described_alike() -> None:
    doc, other = load(f"{FORM}.json"), load(f"{FORM}.json")
    text = json.dumps(other, ensure_ascii=False).replace("writing/", "other/")
    said = P.repeats({"a": doc, "b": json.loads(text)}, {})
    assert any("describes a picture of a too" in e for e in said)


def test_the_spares_are_not_all_at_one_letter() -> None:
    doc = load(f"{FORM}.json")
    for s in doc["stimuli"]:
        for entry in s["bank"] or []:
            entry["isSpare"] = entry["letter"] == "D"
    assert any("every bank leaves D unused" in e for e in P.paper(doc, sections(2)))


@pytest.mark.parametrize(
    "keys,found",
    [("AAAA", 1), ("CABABA", 1), ("BACBA", 1), ("BCABCABCAB", 1), ("BACCAB", 0), ("ABCD", 0)],
)
def test_the_right_letters_run_in_no_pattern(keys: str, found: int) -> None:
    doc = load(f"{FORM}.json")
    doc["items"] = [
        doc["items"][0] | {"itemNumber": n, "answer": {"correctKey": k}} for n, k in enumerate(keys)
    ]
    assert bool(P._pattern(P._keys(doc)[doc["items"][0]["part"]])) == bool(found)


def test_two_papers_of_a_level_do_not_share_their_letters() -> None:
    doc = load(f"{FORM}.json")
    first = doc["items"][0]
    doc["items"] = [first | {"answer": {"correctKey": k}} for k in "BACC"]
    assert any("has the letters BACC, as in a" in e for e in P._alike({"a": doc, "b": doc}))
    assert not list(P._alike({"a": doc, "b": doc | {"level": 3, "stimuli": []}}))


def test_a_paper_with_patterned_letters_is_a_fault() -> None:
    doc = load(f"{FORM}.json")
    for item in doc["items"]:
        if item["part"] == "L3":
            item["answer"]["correctKey"] = "A"
    part = [i for i in doc["items"] if i["part"] == "L3"]
    doc["items"] += [part[-1] | {"itemId": f"{FORM}/L3/{n}"} for n in (8, 9)]
    assert any("run in a pattern: AAAA" in e for e in P.paper(doc, sections(2)))


def test_the_check_of_all_papers_compares_their_letters(tmp_path: Path) -> None:
    content = tmp_path / "content"
    (content / "exams").mkdir(parents=True)
    shutil.copy(C.ROOT / "data" / "content" / "exam-formats.json", content)
    for name in ("a.json", "b.json"):
        shutil.copy(FIXTURES / f"{FORM}.json", content / "exams" / name)
    said = P.check(content, tmp_path / "drafts")
    assert any("exams/b.json" in e and "has the letters" in e for e in said)


def test_one_run_reports_the_faults_of_every_kind(
    tmp_path: Path, capsys: pytest.CaptureFixture[str]
) -> None:
    content = tmp_path / "content"
    shutil.copytree(C.ROOT / "data" / "content", content)
    paper = load(f"{FORM}.json")
    of(paper, "R4/1")["review"]["oneLineExplanation"] = None  # a rule of the paper
    of(paper, "R4/1")["level"] = 3  # a rule of the item
    (tmp_path / "drafts" / "exams").mkdir(parents=True)
    text = json.dumps(paper, ensure_ascii=False).replace("writing/", "exams/")
    (tmp_path / "drafts" / NAME).write_text(text, encoding="utf-8")
    (tmp_path / "drafts" / ".DS_Store").write_bytes(b"x")
    assert C.main([str(content)]) == 1
    out = capsys.readouterr().out
    assert "review.oneLineExplanation" in out and "level or mode" in out
    assert "DS_Store" not in out


def drafted(tmp_path: Path, change: Change | None = None) -> tuple[Path, dict[str, Any], Path]:
    """The small content of test_items_check, its full mock moved to drafts, unrecorded and
    without pictures."""
    files = docs()
    form = files.pop(MOCK)
    text = json.dumps(form, ensure_ascii=False).replace('"w.mp4"', "null")
    form = json.loads(text)
    for holder in [*form["stimuli"], *form["items"]]:
        entries = [*(holder.get("bank") or []), *holder.get("options", []), holder.get("prompt")]
        for entry in entries:
            if entry and entry.get("image"):
                # names of their own: the draft's pictures are not in assets/images/
                entry["image"] = entry["image"].replace("exams/p", "exams/d")
    if change:
        change(form)
    drafts = tmp_path / "drafts"
    (drafts / "exams").mkdir(parents=True)
    (drafts / MOCK).write_text(json.dumps(form, ensure_ascii=False), encoding="utf-8")
    return build(tmp_path, files), files, drafts


def checked(tmp_path: Path, content: Path, files: dict[str, Any], drafts: Path) -> list[str]:
    run(tmp_path, files)  # the recordings and pictures of the small content
    lists: C.Lists = {n: {} for n in range(1, 8)} | {1: {("喝", "hē"): [], ("茶", "chá"): []}}
    expected = {n: C.size(d) for n, d in files.items()}
    return C.check(content, tmp_path / "assets", expected, lists, drafts).errors


@pytest.fixture(autouse=True)
def small_quiz(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(I, "MIN_PER_SKILL", 0)


def test_a_draft_waits_for_recordings_and_pictures(tmp_path: Path) -> None:
    assert checked(tmp_path, *drafted(tmp_path)) == []


def test_the_same_paper_is_not_shipped_so(tmp_path: Path) -> None:
    content, files, drafts = drafted(tmp_path)
    files[MOCK] = json.loads((drafts / MOCK).read_text(encoding="utf-8"))
    (drafts / MOCK).unlink()
    errors = checked(tmp_path, content, files, drafts)
    assert any("no audio" in e for e in errors)
    assert any("missing file assets/images/exams/d1.webp" in e for e in errors)


def test_every_other_rule_holds_for_a_draft(tmp_path: Path) -> None:
    errors = checked(tmp_path, *drafted(tmp_path, lambda form: form["items"].pop(0)))
    assert any(e.startswith(f"drafts/{MOCK}") and "exam-formats.json says" in e for e in errors)


def test_a_draft_names_only_recordings_that_exist(tmp_path: Path) -> None:
    def change(form: dict[str, Any]) -> None:
        next(s for s in form["stimuli"] if s["audio"])["audio"]["path"] = "gone.mp4"

    errors = checked(tmp_path, *drafted(tmp_path, change))
    assert any("missing file assets/audio/gone.mp4" in e for e in errors)


def test_a_draft_picture_is_under_exams(tmp_path: Path) -> None:
    def change(form: dict[str, Any]) -> None:
        item = next(i for i in form["items"] if i["part"] == "L1")
        item["options"][0]["image"] = "elsewhere.webp"

    errors = checked(tmp_path, *drafted(tmp_path, change))
    assert any("under exams/" in e for e in errors)


def test_the_pictures_of_drafts(tmp_path: Path) -> None:
    content, files, drafts = drafted(tmp_path)
    folder = drafts / "images" / "exams"
    folder.mkdir(parents=True)
    (folder / "d1.webp").write_bytes(webp())
    assert checked(tmp_path, content, files, drafts) == []
    (folder / "d2.webp").write_bytes(b"not a picture")
    (folder / "p9.webp").write_bytes(webp())
    (drafts / "notes.txt").write_text("x", encoding="utf-8")
    errors = checked(tmp_path, content, files, drafts)
    assert any("exams/d2.webp: not a WebP of 1024 x 768" in e for e in errors)
    assert "drafts/images/exams/p9.webp: no draft shows it" in errors
    assert "drafts/notes.txt: not a draft paper or its picture" in errors


def test_a_paper_is_a_draft_or_shipped_not_both(tmp_path: Path) -> None:
    content, files, drafts = drafted(tmp_path)
    (content / "exams").mkdir(exist_ok=True)
    shutil.copy(drafts / MOCK, content / MOCK)
    errors = checked(tmp_path, content, files, drafts)
    assert any("in data/content/ already" in e for e in errors)


def test_the_command_runs_the_rules_of_a_paper(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch, capsys: pytest.CaptureFixture[str]
) -> None:
    content = tmp_path / "content"
    shutil.copytree(C.ROOT / "data" / "content", content)
    paper = load(f"{FORM}.json")
    of(paper, "R4/1")["review"]["oneLineExplanation"] = None
    (tmp_path / "drafts" / "exams").mkdir(parents=True)
    # a draft's pictures are its own, under exams/
    text = json.dumps(paper, ensure_ascii=False).replace("writing/", "exams/")
    (tmp_path / "drafts" / NAME).write_text(text, encoding="utf-8")
    assert C.main([str(content)]) == 1
    assert "review.oneLineExplanation" in capsys.readouterr().out


INSTRUCTIONS = json.loads(
    (C.ROOT / "data/content/exam-instructions.json").read_text(encoding="utf-8")
)
# the tests below give a line its recording themselves
for said in INSTRUCTIONS["listening"]:
    said["path"] = None


@pytest.mark.parametrize(
    "change,released,message",
    [
        (lambda line: None, False, ""),
        (lambda line: None, True, "so its instruction is recorded"),
        (lambda line: line.update(part="L2"), False, "one instruction for L1 to L4"),
        (lambda line: line.update(script="第一部分。"), False, "do not spell"),
        (lambda line: line["tokensWithPinyin"][-3].update(pinyin="liàng"), False, "pinyin"),
        (lambda line: line.update(path="w.mp4"), False, "does not say"),
    ],
)
def test_the_instructions(tmp_path: Path, change: Change, released: bool, message: str) -> None:
    build(tmp_path, {"exam-formats.json": GOOD["exam-formats.json"]})
    check = C.Checker(tmp_path / "assets", C.word_lists())
    check.released = released
    doc = copy.deepcopy(INSTRUCTIONS)
    change(doc["listening"][0])
    check.exam_instructions(doc, "")
    if message:
        assert any(message in e for e in check.errors), check.errors
    else:
        assert check.errors == []


def test_the_app_never_reads_the_drafts() -> None:
    app = C.ROOT / "app"
    files = [app / "vite.config.ts", *app.glob("src/**/*.ts*"), *app.glob("sw/**/*.*")]
    assert not [f for f in files if "data/drafts" in f.read_text(encoding="utf-8")]


@pytest.mark.parametrize(
    ("said", "message"),
    [
        ("Wǒmen míngtiān jǐ diǎn jiàn?", "ends with"),
        ("Wèn: Tāmen míngtiān jǐ diǎn jiàn?", "ends with"),
        ("Hǎo. Wèn: Tāmen míngtiān jǐ diǎn qù?", "does not spell"),
        ("Hǎo. Wèn: Tāmen jǐ diǎn jiàn?", "does not spell"),
    ],
)
def test_a_spoken_question_is_spelled_after_wen(said: str, message: str) -> None:
    doc = load(f"{FORM}.json")
    of(doc, "L3/1")["review"]["transcriptPinyin"] = said
    found = P.paper(doc, sections(2))
    assert any(e.startswith(f"{FORM}/L3/1") and message in e for e in found), found

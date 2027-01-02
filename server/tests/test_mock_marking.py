"""POST /mock/results/{id}/mark against Postgres with the migrations, and the stand-in of tests/claude.py."""

# The fixtures of test_mock.py are imported, so a test's argument has the name of an import.
# ruff: noqa: F401, F811

import json
from pathlib import Path
from typing import Any
from uuid import UUID, uuid4

import httpx2
import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient

from app.services import mock_marking
from app.services.claude import ClaudeClient, get_model
from app.services.supabase import Supabase, get_supabase
from tests.claude import Claude
from tests.conftest import KEY, URL
from tests.test_caps import data_api, learner
from tests.test_mock import Send, content, highest, query, send, user

FIRST, SECOND = "hsk3-full-1/W2/1", "hsk3-full-1/W2/2"
SENTENCES = ("他们在看足球比赛。", "这里很安静。")


@pytest.fixture(autouse=True)
def pictures(content: Path) -> None:
    for path in (content / "exams").glob("*.json"):
        form = json.loads(path.read_text("utf-8"))
        given = iter([("比赛", "Two children play football."), ("安静", "A man reads in a library.")])
        for item in form["items"]:
            if item["part"] == "W2":
                word, alt = next(given)
                item["prompt"] |= {"givenWord": word, "alt": alt}
        path.write_text(json.dumps(form), "utf-8")


def marked(item: str, points: int = 20, **changed: Any) -> dict[str, Any]:
    criterion = {"score": points, "note": "Clear."}
    return {
        "itemId": item,
        "content": criterion,
        "grammar": criterion,
        "vocabulary": criterion,
        "characters": criterion,
        "grammarIds": [],
        "correctedText": "他们在看足球比赛。",
        "edits": [],
        "suggestedVocab": [],
    } | changed


def reply(*sentences: dict[str, Any]) -> str:
    return json.dumps({"sentences": list(sentences)}, ensure_ascii=False)


@pytest.fixture
def claude(app: FastAPI) -> Claude:
    claude = Claude(reply(marked(FIRST, 20), marked(SECOND, 15)))
    client = ClaudeClient("an-key", httpx2.MockTransport(claude.handle))
    app.dependency_overrides[get_model] = lambda: client
    return claude


@pytest.fixture
def result(send: Send) -> str:
    """A full mock with every objective item right and two sentences to mark."""
    return str(send(sentences=SENTENCES).json()["id"])


@pytest.fixture
def mark(app: FastAPI, result: str) -> Any:
    client = TestClient(app)
    return lambda id=result: client.post(f"/mock/results/{id}/mark")


def used(address: str, user: UUID) -> int:
    rows = query(address, "select units from public.ai_usage where user_id = %s and feature = 'mock_marking'", user)
    return int(rows[0][0]) if rows else 0


def stored(address: str, result: str) -> dict[str, Any]:
    sql = "select item_id, feedback from public.writing_submissions where test_result_id = %s"
    return dict(query(address, sql, result))


def test_the_sentences_are_marked_in_one_call_and_the_result_is_closed(
    mark: Any,
    claude: Claude,
    address: str,
    user: UUID,
    result: str,
) -> None:
    row = mark().json()
    # Characters 100, sentences 80 and 60: Writing is half of each.
    assert row["sections"] == [{"id": "L", "score": 100}, {"id": "R", "score": 100}, {"id": "W", "score": 85}]
    assert (row["status"], row["total"], row["passed"], row["band"]) == ("final", 285, True, None)
    assert highest(address, user) == 4
    assert (len(claude.sent), used(address, user)) == (1, 1)
    first = stored(address, result)[FIRST]
    assert first == {
        "estimatedScore": 80,
        "minCharsMet": None,
        "requiredWordUsed": True,
        "grammarIds": [],
        "criteria": [
            {"id": id, "label": label, "score": 20, "max": 25, "note": "Clear."}
            for id, label in mock_marking.CRITERIA.items()
        ],
        "correctedText": "他们在看足球比赛。",
        "edits": [],
        "suggestedVocab": [],
    }


def test_the_model_gets_the_task_and_nothing_of_who_wrote_it(mark: Any, claude: Claude, user: UUID) -> None:
    mark()
    [sent] = claude.sent
    assert "HSK 3 mock exam" in sent["system"] and "G3-029" in sent["system"] and "G4-067" not in sent["system"]
    [message] = sent["messages"]
    assert json.loads(message["content"])["tasks"][0] == {
        "itemId": FIRST,
        "requiredWord": "比赛",
        "pictureDescription": "Two children play football.",
        "submission": SENTENCES[0],
    }
    assert str(user) not in json.dumps(sent)


def test_asked_again_the_row_comes_back_without_a_call(mark: Any, claude: Claude, address: str, user: UUID) -> None:
    row = mark().json()
    assert mark().json() == row
    assert (len(claude.sent), used(address, user)) == (1, 1)


def test_a_blank_sentence_scores_nothing(send: Send, mark: Any, claude: Claude, address: str, user: UUID) -> None:
    claude.reply = reply(marked(FIRST, 20))
    result = send(sentences=(SENTENCES[0],)).json()["id"]
    # Characters 100, sentences 80 and 0.
    assert mark(result).json()["sections"][2] == {"id": "W", "score": 70}


def test_a_failed_full_mock_opens_nothing(send: Send, mark: Any, claude: Claude, address: str, user: UUID) -> None:
    claude.reply = reply(marked(FIRST, 5), marked(SECOND, 5))
    row = mark(send(0, sentences=SENTENCES).json()["id"]).json()
    assert (row["total"], row["passed"]) == (10, False)
    assert highest(address, user) == 3


def test_only_what_has_no_feedback_is_marked(mark: Any, claude: Claude, address: str, result: str) -> None:
    held = json.dumps({"estimatedScore": 40})
    set_one = (
        "update public.writing_submissions set feedback = %s where test_result_id = %s and item_id = %s returning 1"
    )
    query(address, set_one, held, result, FIRST)
    claude.reply = reply(marked(SECOND, 15))
    # Characters 100, sentences 40 and 60.
    assert mark().json()["sections"][2] == {"id": "W", "score": 75}
    [sent] = claude.sent
    assert [task["itemId"] for task in json.loads(sent["messages"][0]["content"])["tasks"]] == [SECOND]
    assert stored(address, result)[FIRST] == {"estimatedScore": 40}


def test_a_row_left_open_with_all_its_feedback_is_closed_for_free(
    mark: Any,
    claude: Claude,
    address: str,
    user: UUID,
    result: str,
) -> None:
    everything = "update public.writing_submissions set feedback = %s where test_result_id = %s returning 1"
    query(address, everything, json.dumps({"estimatedScore": 40}), result)
    assert mark().json()["status"] == "final"
    assert (claude.sent, used(address, user)) == ([], 0)


def test_a_model_not_reached_costs_nothing_and_is_asked_again(
    mark: Any,
    claude: Claude,
    address: str,
    user: UUID,
) -> None:
    claude.status = 529
    response = mark()
    assert (response.status_code, response.json()["error"]["code"]) == (503, "provider_unavailable")
    assert used(address, user) == 0
    claude.status = 200
    assert mark().json()["status"] == "final"
    assert used(address, user) == 1


@pytest.mark.parametrize(
    ("stop_reason", "answer"),
    [
        ("refusal", reply(marked(FIRST), marked(SECOND))),
        ("end_turn", reply(marked(FIRST))),
        ("end_turn", reply(marked(FIRST), marked(SECOND), marked(SECOND))),
        ("end_turn", reply(marked(FIRST), marked("hsk3-full-1/W2/9"))),
        ("end_turn", reply(marked(FIRST), marked(SECOND, 26))),
        ("end_turn", reply(marked(FIRST), marked(SECOND, content={"score": "20", "note": ""}))),
        ("end_turn", reply(marked(FIRST), marked(SECOND, content={"score": True, "note": ""}))),
        ("end_turn", reply(marked(FIRST), marked(SECOND, correctedText=""))),
        ("end_turn", reply(marked(FIRST), marked(SECOND, correctedText="The sentence is correct."))),
    ],
)
def test_a_reply_that_cannot_be_used_was_paid_for_and_marks_nothing(
    mark: Any,
    claude: Claude,
    address: str,
    user: UUID,
    result: str,
    stop_reason: str,
    answer: str,
) -> None:
    claude.stop_reason, claude.reply = stop_reason, answer
    assert mark().status_code == 503
    assert used(address, user) == 1
    assert stored(address, result) == {FIRST: None, SECOND: None}


def test_the_third_marking_of_a_day_waits(send: Send, mark: Any, claude: Claude) -> None:
    for _ in range(2):
        assert mark(send(sentences=SENTENCES).json()["id"]).status_code == 200
    response = mark()
    assert (response.status_code, response.json()["error"]["code"]) == (429, "cap_reached")
    assert response.json()["error"]["resetsAt"]
    assert len(claude.sent) == 2


def test_without_a_key_the_row_waits_and_nothing_is_used(mark: Any, address: str, user: UUID) -> None:
    assert mark().status_code == 503
    assert used(address, user) == 0


def test_a_row_without_its_sentences_is_not_closed_as_blank(
    mark: Any,
    claude: Claude,
    address: str,
    user: UUID,
    result: str,
) -> None:
    query(address, "delete from public.writing_submissions where test_result_id = %s returning 1", result)
    assert mark().status_code == 503
    assert query(address, "select status from public.test_results where id = %s", result) == [("marking",)]
    assert (claude.sent, used(address, user)) == ([], 0)


def test_a_result_being_marked_is_not_sent_to_the_model_twice(mark: Any, claude: Claude, result: str) -> None:
    mock_marking._marking.add(result)
    try:
        second = mark()
    finally:
        mock_marking._marking.discard(result)
    # No failure: the row as it is, still waiting.
    assert (second.status_code, second.json()["status"]) == (200, "marking")
    assert claude.sent == []
    assert mark().json()["status"] == "final"


def test_a_look_tells_a_marking_under_way_from_one_that_is_not(
    mark: Any,
    claude: Claude,
    app: FastAPI,
    result: str,
) -> None:
    def look(id: object = result) -> Any:
        return TestClient(app).get(f"/mock/results/{id}/mark")

    # Nothing marks it and it is not marked: the marking failed, or never started.
    assert look().status_code == 503
    mock_marking._marking.add(result)
    try:
        under_way = look()
    finally:
        mock_marking._marking.discard(result)
    assert (under_way.status_code, under_way.json()["status"]) == (200, "marking")
    assert claude.sent == []
    mark()
    assert (look().status_code, look().json()["status"]) == (200, "final")
    assert len(claude.sent) == 1
    assert look(uuid4()).status_code == 404


def test_a_marking_that_ends_during_a_look_is_no_failure(
    mark: Any, claude: Claude, app: FastAPI, result: str, user: UUID, monkeypatch: pytest.MonkeyPatch
) -> None:
    """The look asks what is under way before it reads the row: the other way round, it would read "marking", then
    find nothing marking it."""
    mock_marking._marking.add(result)
    select = Supabase.select

    def ends_after_the_read(db: Supabase, table: str, **filters: str) -> Any:
        rows = select(db, table, **filters)
        # The look's own read, and not the one that finds whose the result is.
        if table == "test_results" and set(filters) == {"id"}:
            mock_marking._marking.discard(result)
        return rows

    monkeypatch.setattr(Supabase, "select", ends_after_the_read)
    try:
        look = TestClient(app).get(f"/mock/results/{result}/mark")
    finally:
        mock_marking._marking.discard(result)
    assert (look.status_code, look.json()["status"]) == (200, "marking")


def test_someone_elses_result_is_not_found(mark: Any, claude: Claude) -> None:
    assert mark(uuid4()).status_code == 404
    assert claude.sent == []


def test_what_fails_a_check_is_left_out(mark: Any, claude: Claude, address: str, result: str) -> None:
    edit = {"original": "比赛看", "corrected": "看比赛", "grammarId": "G3-029"}
    claude.reply = reply(
        marked(
            FIRST,
            content={"score": 20, "note": "Say 看比赛 first."},
            grammar={"score": 20, "note": "Good use of 在 (zài). (G1-001)"},
            vocabulary={"score": 20, "note": "比赛 (bi3sai4) fits."},
            grammarIds=["G3-029", "G9-999", "G3-029"],
            edits=[
                edit | {"reason": "The verb 看 (kàn) comes first."},
                edit | {"reason": "The verb 看 comes first."},
                edit | {"reason": "The verb comes first.", "grammarId": "G3-999"},
                edit | {"original": "", "corrected": " ", "reason": "Nothing."},
                edit | {"reason": "It is taken first.", "grammarId": "G3-067"},
                edit | {"reason": "See point G3-029 for this."},
            ],
            suggestedVocab=[
                {"word": "足球", "pinyin": "zúqiú", "meanings": ["football", "soccer", "a ball", "more"]},
                {"word": "足球", "pinyin": "zuqiu", "meanings": ["football"]},
                {"word": "踢足球赛", "pinyin": "tī zúqiúsài", "meanings": ["not in the syllabus"]},
                {"word": "高兴", "pinyin": "gāoxìng", "meanings": []},
                *[{"word": "比赛", "pinyin": "bǐsài", "meanings": ["match"]}] * 3,
            ],
        ),
        marked(SECOND),
    )
    mark()
    first = stored(address, result)[FIRST]
    assert [one["note"] for one in first["criteria"]] == ["", "Good use of 在 (zài).", "", "Clear."]
    assert first["estimatedScore"] == 80
    assert first["correctedText"] == "他们在看足球比赛。"
    assert [(one["reason"], one["grammarId"]) for one in first["edits"]] == [
        ("The verb 看 (kàn) comes first.", "G3-029"),
        ("The verb comes first.", None),
        ("It is taken first.", "G3-067"),
    ]
    assert first["grammarIds"] == ["G3-029", "G3-067"]
    assert first["suggestedVocab"][0] == {
        "word": "足球",
        "pinyin": "zúqiú",
        "level": 2,
        "meanings": ["football", "soccer", "a ball"],
    }
    assert [one["word"] for one in first["suggestedVocab"]] == ["足球", "比赛", "比赛"]


def test_a_required_word_left_out_is_said(send: Send, mark: Any, claude: Claude, address: str) -> None:
    result = send(sentences=("他们在看足球。", SENTENCES[1])).json()["id"]
    mark(result)
    assert stored(address, result)[FIRST]["requiredWordUsed"] is False


def test_a_result_that_had_nothing_to_mark_is_answered_as_it_is(send: Send, mark: Any, claude: Claude) -> None:
    row = send().json()
    assert mark(row["id"]).json() == row
    assert claude.sent == []


@pytest.mark.parametrize(
    ("word", "sentence", "said"),
    [
        ("见面", "我们昨天见了面。", True),
        ("帮忙", "他帮了我一个大忙。", True),
        ("睡觉", "他睡了一个觉。", True),
        ("睡觉", "我觉得他睡了。", False),
        ("足球", "他们在看球。", False),
    ],
)
def test_a_split_verb_counts_as_used(word: str, sentence: str, said: bool) -> None:
    assert mock_marking.uses(word, sentence) is said


# Characters 3 of 6 right: Listening 100, Reading 50, and Writing half of the sentences' mean.
@pytest.mark.parametrize(("second", "total", "passed", "open_to"), [(15, 180, True, 4), (14, 179, False, 3)])
def test_the_pass_line_after_marking(
    send: Send, mark: Any, claude: Claude, address: str, user: UUID, second: int, total: int, passed: bool, open_to: int
) -> None:
    claude.reply = reply(marked(FIRST, 15), marked(SECOND, second))
    row = mark(send(3, sentences=SENTENCES).json()["id"]).json()
    assert (row["total"], row["passed"]) == (total, passed)
    assert highest(address, user) == open_to


def test_a_nul_from_the_model_is_not_stored(mark: Any, claude: Claude, address: str, result: str) -> None:
    claude.reply = reply(marked(FIRST, content={"score": 20, "note": "Clear.\x00"}), marked(SECOND))
    assert mark().status_code == 200
    assert stored(address, result)[FIRST]["criteria"][0]["note"] == "Clear."


@pytest.fixture
def faults(app: FastAPI, address: str, result: str) -> list[int]:
    """The first `faults[0]` writes of feedback answer 500; `faults[1]` counts every write."""
    left = [0, 0]
    database = data_api(address)

    def handle(request: httpx2.Request) -> httpx2.Response:
        written = request.method == "POST" and request.url.path.endswith("writing_submissions")
        left[1] += written
        if written and left[0]:
            left[0] -= 1
            return httpx2.Response(500)
        return database.handle_request(request)

    app.dependency_overrides[get_supabase] = lambda: Supabase(URL, KEY, httpx2.MockTransport(handle))
    return left


@pytest.mark.parametrize(("failures", "status", "writes"), [(0, 200, 1), (2, 200, 3), (3, 500, 3)])
def test_a_paid_marking_is_stored_whole_after_two_faults_or_not_at_all(
    mark: Any,
    claude: Claude,
    faults: list[int],
    address: str,
    user: UUID,
    result: str,
    failures: int,
    status: int,
    writes: int,
) -> None:
    faults[0] = failures
    assert mark().status_code == status
    assert (len(claude.sent), used(address, user), faults) == (1, 1, [0, writes])
    kept = [feedback is not None for feedback in stored(address, result).values()]
    assert kept == [status == 200] * 2


def test_an_item_gone_from_the_paper_costs_nothing(
    mark: Any, claude: Claude, content: Path, address: str, user: UUID, result: str
) -> None:
    paper = content / "exams" / "hsk3-full-1.json"
    paper.write_text(paper.read_text("utf-8").replace(FIRST, "hsk3-full-1/W2/7"), "utf-8")
    assert mark().status_code == 500
    assert (claude.sent, used(address, user)) == ([], 0)


def test_another_learners_sentence_is_not_read(mark: Any, claude: Claude, address: str, result: str) -> None:
    other = learner(address, highest=3)
    moved = "update public.writing_submissions set user_id = %s where test_result_id = %s and item_id = %s returning 1"
    query(address, moved, other, result, FIRST)
    claude.reply = reply(marked(SECOND))
    mark()
    [sent] = claude.sent
    assert [task["itemId"] for task in json.loads(sent["messages"][0]["content"])["tasks"]] == [SECOND]


def test_a_row_closed_meanwhile_is_left_as_it_is(
    app: FastAPI, mark: Any, claude: Claude, address: str, result: str
) -> None:
    close = "update public.test_results set status = 'final', total = 1, passed = false where id = %s returning 1"

    def meanwhile(request: httpx2.Request) -> httpx2.Response:
        query(address, close, result)
        return claude.handle(request)

    client = ClaudeClient("an-key", httpx2.MockTransport(meanwhile))
    app.dependency_overrides[get_model] = lambda: client
    assert mark().json()["total"] == 1


def test_the_learners_name_in_a_sentence_is_not_told_to_the_model(
    app: FastAPI, send: Send, claude: Claude, address: str, user: UUID
) -> None:
    query(address, "update public.profiles set display_name = '王小明' where id = %s returning id", user)
    result = str(send(sentences=("我叫王小明。", SENTENCES[1])).json()["id"])
    claude.reply = reply(marked(FIRST, correctedText="我叫NameA。"), marked(SECOND))
    assert TestClient(app).post(f"/mock/results/{result}/mark").json()["status"] == "final"
    [sent] = claude.sent
    assert "王小明" not in sent["messages"][0]["content"] and "NameA" in sent["messages"][0]["content"]
    assert stored(address, result)[FIRST]["correctedText"] == "我叫王小明。"


def test_a_marking_with_no_budget_leaves_the_writing_to_be_marked_later(
    mark: Any, claude: Claude, address: str, user: UUID, result: str
) -> None:
    claude.status = 401
    response = mark()
    assert (response.status_code, response.json()["error"]["code"]) == (503, "not_available")
    assert (used(address, user), stored(address, result)[FIRST]) == (0, None)
    claude.status = 200
    assert mark().json()["status"] == "final"


# docs/contracts/api.md, Writing feedback: a marking cut by a restart counts as failed, and can be asked again.
def test_a_marking_cut_by_a_restart_reads_as_failed_and_can_be_asked_again(
    mark: Any, claude: Claude, app: FastAPI, result: str, monkeypatch: pytest.MonkeyPatch
) -> None:
    # The server died with the marking under way: the next one holds nothing of it.
    monkeypatch.setattr(mock_marking, "_marking", set())
    assert TestClient(app).get(f"/mock/results/{result}/mark").status_code == 503
    assert mark().json()["status"] == "final"
    # A restart after it: the stored marks, and the model is not asked again.
    monkeypatch.setattr(mock_marking, "_marking", set())
    assert TestClient(app).get(f"/mock/results/{result}/mark").json()["status"] == "final"
    assert mark().json()["status"] == "final"
    assert len(claude.sent) == 1


def test_a_marking_mostly_in_chinese_is_no_marking(
    mark: Any, claude: Claude, address: str, user: UUID, result: str
) -> None:
    criterion = {"score": 20, "note": "句子很清楚 (jùzi hěn qīngchu)。"}
    names = ("content", "grammar", "vocabulary", "characters")
    chinese_notes: dict[str, Any] = dict.fromkeys(names, criterion)
    claude.reply = reply(marked(FIRST, **chinese_notes), marked(SECOND, **chinese_notes))
    assert mark().status_code == 503
    assert used(address, user) == 1
    assert stored(address, result) == {FIRST: None, SECOND: None}


def test_a_lone_note_in_chinese_is_left_empty(mark: Any, claude: Claude, address: str, result: str) -> None:
    grammar = {"score": 20, "note": "语法很好 (yǔfǎ hěn hǎo)。"}
    content = {"score": 20, "note": "Uses 比赛 [bǐsài] well."}
    claude.reply = reply(marked(FIRST, grammar=grammar, content=content), marked(SECOND))
    assert mark().status_code == 200
    notes = [one["note"] for one in stored(address, result)[FIRST]["criteria"]]
    assert notes == ["Uses 比赛 (bǐsài) well.", "", "Clear.", "Clear."]

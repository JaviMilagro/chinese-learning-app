"""The routes of /mock against Postgres with the migrations: what is stored, and what it unlocks."""

import json
from collections.abc import Callable
from pathlib import Path
from shutil import copy
from typing import Any
from uuid import UUID, uuid4

import psycopg
import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient

from app.auth import signed_in
from app.services.mock_forms import CONTENT, content_dir
from app.services.supabase import Supabase, get_supabase
from tests.conftest import KEY, URL
from tests.papers import hsk3, whole
from tests.test_caps import data_api, learner

Send = Callable[..., Any]


@pytest.fixture
def content(tmp_path: Path) -> Path:
    (tmp_path / "exams").mkdir()
    for form_id in ("hsk3-full-1", "hsk3-mini-1"):
        (tmp_path / "exams" / f"{form_id}.json").write_text(json.dumps(hsk3(form_id)), "utf-8")
    copy(CONTENT / "exam-formats.json", tmp_path)
    return tmp_path


@pytest.fixture
def user(address: str) -> UUID:
    return learner(address, highest=3)


@pytest.fixture
def send(app: FastAPI, address: str, content: Path, user: UUID) -> Send:
    app.dependency_overrides[signed_in] = lambda: user
    app.dependency_overrides[content_dir] = lambda: content
    app.dependency_overrides[get_supabase] = lambda: Supabase(URL, KEY, data_api(address))
    client = TestClient(app)

    def send(right: int = 6, form_id: str = "hsk3-full-1", sentences: tuple[str, ...] = (), **changed: Any) -> Any:
        keys = ["A", "B", "C", "D", "重", "净"]
        given = [*keys[:right], *[None] * (6 - right), *sentences]
        items = [item["itemId"] for item in hsk3(form_id)["items"]]
        body = {
            "id": str(uuid4()),
            "level": 3,
            "length": form_id.split("-")[1],
            "delivery": "paper",
            "formId": form_id,
            "answers": [{"itemId": item, "answer": answer} for item, answer in zip(items, given, strict=False)],
        }
        return client.post("/mock/results", json=body | changed)

    return send


def query(address: str, sql: str, *values: object) -> list[tuple[Any, ...]]:
    with psycopg.connect(address) as db:
        return db.execute(sql, values).fetchall()


def highest(address: str, user: UUID) -> int:
    return int(query(address, "select highest_unlocked_level from public.profiles where id = %s", user)[0][0])


def test_a_passed_full_mock_is_stored_and_opens_the_next_level(send: Send, address: str, user: UUID) -> None:
    result = send().json()
    # Blank sentences: Listening 100, Reading 100, Writing 50.
    assert (result["status"], result["total"], result["passed"]) == ("final", 250, True)
    assert result["sections"] == [{"id": "L", "score": 100}, {"id": "R", "score": 100}, {"id": "W", "score": 50}]
    assert (result["total_items"], result["correct_items"], result["missed"]) == (8, 6, [])
    assert highest(address, user) == 4


@pytest.mark.parametrize(("right", "total", "passed"), [(4, 200, True), (3, 150, False)])
def test_the_pass_mark_is_that_of_the_level(send: Send, address: str, user: UUID, right: int, total: int,
                                            passed: bool) -> None:  # fmt: skip
    result = send(right).json()
    assert (result["total"], result["passed"]) == (total, passed)
    assert highest(address, user) == (4 if passed else 3)


def test_a_passed_mini_mock_opens_nothing(send: Send, address: str, user: UUID) -> None:
    assert send(form_id="hsk3-mini-1").json()["passed"] is True
    assert highest(address, user) == 3


def test_the_same_id_again_answers_the_stored_row(send: Send, address: str, user: UUID) -> None:
    one = str(uuid4())
    first = send(id=one).json()
    assert send(id=one).json() == first
    assert query(address, "select count(*) from public.test_results where user_id = %s", user) == [(1,)]


@pytest.mark.parametrize("changed", [{"right": 3}, {"delivery": "computer"}, {"sentences": ("我很好。",)}])
def test_the_same_id_is_never_compared(send: Send, address: str, changed: dict[str, Any]) -> None:
    one = str(uuid4())
    first = send(id=one).json()
    again = send(id=one, **changed)
    assert (again.status_code, again.json()) == (200, first)
    kept = "select count(*) from public.writing_submissions where test_result_id = %s"
    assert query(address, kept, one) == [(0,)]


def test_a_repeat_is_answered_though_the_paper_has_changed(send: Send, content: Path) -> None:
    one = str(uuid4())
    first = send(id=one).json()
    (content / "exams" / "hsk3-full-1.json").unlink()
    assert send(id=one).json() == first


def test_another_learners_id_is_a_conflict(send: Send, app: FastAPI, address: str) -> None:
    one = str(uuid4())
    send(id=one)
    other = learner(address, highest=3)
    app.dependency_overrides[signed_in] = lambda: other
    answer = send(id=one)
    assert (answer.status_code, answer.json()["error"]["code"]) == (409, "conflict")


def test_the_id_of_a_quiz_result_is_a_conflict_and_is_not_marked(
    send: Send, app: FastAPI, address: str, user: UUID
) -> None:
    one = str(uuid4())
    with psycopg.connect(address, autocommit=True) as db:
        db.execute("set role migrator")
        db.execute(
            "insert into public.test_results (id, user_id, mode, level, status, total_items, correct_items, skills)"
            " values (%s, %s, 'quiz', 3, 'final', 5, 5, '{reading}')",
            (one, user),
        )
    assert send(id=one).status_code == 409
    assert TestClient(app).post(f"/mock/results/{one}/mark").status_code == 404


@pytest.mark.parametrize(
    ("level", "listening", "reading", "total", "passed"),
    [(1, 3, 3, 120, True), (1, 3, 2, 100, False), (3, 30, 24, 180, True), (3, 30, 21, 170, False)],
)
def test_the_pass_mark_is_reached_exactly_at_each_levels_own(
    send: Send, app: FastAPI, content: Path, address: str,
    level: int, listening: int, reading: int, total: int, passed: bool,
) -> None:  # fmt: skip
    length = "mini" if level == 1 else "full"
    one = whole(level, length)
    (content / "exams" / f"{one['formId']}.json").write_text(json.dumps(one), "utf-8")
    if level == 1:
        # Five items in each section, so that a fifth of its 100 is one item.
        for section in ("listening", "reading"):
            spare = [item for item in one["items"] if item["section"] == section][5:]
            one["items"] = [item for item in one["items"] if item not in spare]
        (content / "exams" / f"{one['formId']}.json").write_text(json.dumps(one), "utf-8")
    right = {"listening": listening, "reading": reading, "writing": 0}
    answers = []
    for item in one["items"]:
        if right[item["section"]] > 0:
            right[item["section"]] -= 1
            answers.append({"itemId": item["itemId"], "answer": "A"})
    result = send(level=level, length=length, formId=one["formId"], answers=answers).json()
    assert (result["total"], result["passed"]) == (total, passed)


def test_sentences_are_kept_for_marking_and_the_row_waits(send: Send, address: str, user: UUID) -> None:
    one = str(uuid4())
    for _ in range(2):
        result = send(id=one, sentences=("我很高兴。", "")).json()
        assert (result["status"], result["total"], result["passed"]) == ("marking", None, None)
        assert result["sections"] == [{"id": "L", "score": 100}, {"id": "R", "score": 100}]
    assert query(address, "select status, total, passed from public.test_results where id = %s", one) == [
        ("marking", None, None)
    ]
    assert send(id=one, sentences=("我很好。", "又一句。")).status_code == 200
    kept = "select item_id, answer_text, feedback from public.writing_submissions where test_result_id = %s"
    assert query(address, kept, one) == [("hsk3-full-1/W2/1", "我很高兴。", None)]
    assert highest(address, user) == 3


def test_a_request_cut_off_before_its_sentences_is_finished_by_the_next(send: Send, address: str) -> None:
    one = str(uuid4())
    send(id=one, sentences=("我很高兴。",))
    with psycopg.connect(address, autocommit=True) as db:
        db.execute("set role migrator")
        db.execute("delete from public.writing_submissions where test_result_id = %s", (one,))
    assert send(id=one, sentences=("我很高兴。",)).status_code == 200
    kept = "select count(*) from public.writing_submissions where test_result_id = %s"
    assert query(address, kept, one) == [(1,)]


def test_without_a_key_the_row_stays_waiting(send: Send, app: FastAPI, address: str) -> None:
    one = str(uuid4())
    send(id=one, sentences=("我很高兴。",))
    client = TestClient(app)
    answer = client.post(f"/mock/results/{one}/mark")
    assert (answer.status_code, answer.json()["error"]["code"]) == (503, "provider_unavailable")
    assert query(address, "select status from public.test_results where id = %s", one) == [("marking",)]


def test_marking_a_finished_result_answers_it(send: Send, app: FastAPI) -> None:
    result = send().json()
    assert TestClient(app).post(f"/mock/results/{result['id']}/mark").json() == result


def test_nobody_marks_anothers_result_or_one_that_is_not_there(send: Send, app: FastAPI, address: str) -> None:
    result = send().json()
    other = learner(address, highest=3)
    app.dependency_overrides[signed_in] = lambda: other
    for one in (result["id"], uuid4()):
        assert TestClient(app).post(f"/mock/results/{one}/mark").status_code == 404


@pytest.mark.parametrize(
    ("changed", "status", "code"),
    [
        ({"level": 4}, 403, "level_locked"),
        ({"level": 2}, 422, "invalid"),
        ({"length": "mini"}, 422, "invalid"),
        ({"formId": "hsk3-full-9"}, 404, "not_found"),
        ({"formId": "../exam-formats"}, 422, "invalid"),
        ({"answers": [{"itemId": "hsk3-full-1/L2/1", "answer": "A"}] * 2}, 422, "invalid"),
        ({"answers": [{"itemId": "hsk3-full-1/W2/1", "answer": "a\u0000"}]}, 422, "invalid"),
    ],
)
def test_a_request_that_is_not_of_an_open_paper_stores_nothing(
    send: Send, address: str, user: UUID, changed: dict[str, Any], status: int, code: str
) -> None:
    answer = send(**changed)
    assert (answer.status_code, answer.json()["error"]["code"]) == (status, code)
    assert query(address, "select count(*) from public.test_results where user_id = %s", user) == [(0,)]


# A repeat of a stored id is not compared with the paper, so only the limit itself can refuse it.
@pytest.mark.parametrize(
    "answers",
    [[{"itemId": "x" * 101, "answer": None}], [{"itemId": str(n), "answer": None} for n in range(201)]],
)
def test_a_request_past_a_limit_is_refused(send: Send, answers: list[dict[str, Any]]) -> None:
    one = str(uuid4())
    assert send(id=one).status_code == 200
    assert send(id=one, answers=answers).status_code == 422


# The header's case does not matter: the check is in the type of the field.
def test_a_nul_is_refused_and_no_row_is_left(send: Send, app: FastAPI, address: str, user: UUID) -> None:
    body = {
        "id": str(uuid4()),
        "level": 3,
        "length": "full",
        "delivery": "paper",
        "formId": "hsk3-full-1",
        "answers": [{"itemId": "hsk3-full-1/W2/1", "answer": "a\u0000"}],
    }
    headers = {"Content-Type": "application/JSON"}
    answer = TestClient(app).post("/mock/results", content=json.dumps(body), headers=headers)
    assert answer.status_code == 422
    assert query(address, "select count(*) from public.test_results where user_id = %s", user) == [(0,)]


def test_a_body_nested_too_deep_is_refused(send: Send, app: FastAPI) -> None:
    headers = {"Content-Type": "application/json"}
    answer = TestClient(app).post("/mock/results", content="[" * 100_000, headers=headers)
    assert answer.status_code == 422


def test_half_a_surrogate_pair_is_refused(send: Send, app: FastAPI) -> None:
    body = json.dumps(
        {
            "id": str(uuid4()),
            "level": 3,
            "length": "full",
            "delivery": "paper",
            "formId": "hsk3-full-1",
            "answers": [{"itemId": "hsk3-full-1/W2/1", "answer": "\ud800"}],
        }
    )
    answer = TestClient(app).post("/mock/results", content=body, headers={"Content-Type": "application/json"})
    assert answer.status_code == 422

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
from tests.papers import hsk3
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


@pytest.mark.parametrize("changed", [{"right": 5}, {"delivery": "computer"}, {"sentences": ("我很好。",)}])
def test_the_same_id_for_something_else_is_a_conflict(send: Send, changed: dict[str, Any]) -> None:
    one = str(uuid4())
    send(id=one)
    answer = send(id=one, **changed)
    assert (answer.status_code, answer.json()["error"]["code"]) == (409, "conflict")


def test_another_learners_id_is_not_answered(send: Send, app: FastAPI, address: str) -> None:
    one = str(uuid4())
    send(id=one)
    other = learner(address, highest=3)
    app.dependency_overrides[signed_in] = lambda: other
    assert send(id=one).status_code == 409


def test_sentences_are_kept_for_marking_and_the_row_waits(send: Send, address: str, user: UUID) -> None:
    one = str(uuid4())
    for _ in range(2):
        result = send(id=one, sentences=("我很高兴。", "")).json()
        assert (result["status"], result["total"], result["passed"]) == ("marking", None, None)
        assert result["sections"] == [{"id": "L", "score": 100}, {"id": "R", "score": 100}]
    assert query(address, "select status, total, passed from public.test_results where id = %s", one) == [
        ("marking", None, None)
    ]
    kept = "select item_id, answer_text, feedback from public.writing_submissions where test_result_id = %s"
    assert query(address, kept, one) == [("hsk3-full-1/W2/1", "我很高兴。", None)]
    assert highest(address, user) == 3
    assert send(id=one, sentences=("我很好。", "")).status_code == 409


def test_a_request_cut_off_before_its_sentences_is_finished_by_the_next(send: Send, address: str) -> None:
    one = str(uuid4())
    send(id=one, sentences=("我很高兴。",))
    with psycopg.connect(address, autocommit=True) as db:
        db.execute("set role migrator")
        db.execute("delete from public.writing_submissions where test_result_id = %s", (one,))
    assert send(id=one, sentences=("我很高兴。",)).status_code == 200
    kept = "select count(*) from public.writing_submissions where test_result_id = %s"
    assert query(address, kept, one) == [(1,)]


def test_marking_is_not_there_yet_so_the_row_stays_waiting(send: Send, app: FastAPI, address: str) -> None:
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

"""POST /speaking/feedback (docs/contracts/api.md, HSK Speaking and rules 3 to 7), against Postgres with the migrations,
a stand-in for Claude and a made-up set. No call reaches the real service."""

import json
import logging
from typing import Any
from uuid import UUID

import httpx2
import psycopg
import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient

from app.auth import signed_in
from app.services import speaking_feedback
from app.services.claude import ClaudeClient
from app.services.supabase import Supabase
from app.services.talk import read_data
from app.settings import Settings
from tests.claude import Claude
from tests.conftest import KEY, URL
from tests.test_caps import data_api, learner, today, usage

SET = {
    "setId": "hsk3-9",
    "level": 3,
    "repeat": [
        {"id": "hsk3-9/S1/1", "hanzi": "我喜欢喝茶。"},
        {"id": "hsk3-9/S1/2", "hanzi": "他去公园了。"},
    ],
    "pictures": [{"id": "hsk3-9/S2/1", "alt": "A family eats dumplings."}],
    "questions": [{"id": "hsk3-9/S3/1", "hanzi": "你周末做什么？"}],
}
FIX = {
    "wrongZh": "我喜欢喝一个茶",
    "wrongPy": "wǒ xǐhuan hē yí gè chá",
    "rightZh": "我喜欢喝一杯茶",
    "rightPy": "wǒ xǐhuan hē yì bēi chá",
    "note": "Tea comes in cups: 杯 (bēi).",
    "grammarId": "G3-999",
}
DRAFT: dict[str, Any] = {
    "takeaway": "You kept going in every part.",
    "grammarUsed": [],
    "fixes": [FIX, {**FIX, "wrongZh": "我从来没说过这个"}],
    "practicePhrases": [],
    "words": [],
    "part1": {"state": "done", "note": "You repeated the sentences."},
    "part2": {"state": "partly", "note": "You named what you saw."},
    "part3": {"state": "done", "note": "You answered the question."},
}
SAID = {
    "hsk3-9/S1/1": "我喜欢喝一个茶",
    "hsk3-9/S1/2": "他去公园了",
    "hsk3-9/S2/1": "一家人在吃饺子",
    "hsk3-9/S3/1": "我周末在家",
}


@pytest.fixture
def claude() -> Claude:
    return Claude(json.dumps(DRAFT))


@pytest.fixture
def user(address: str) -> UUID:
    return learner(address, 3)


@pytest.fixture
def api(
    app: FastAPI,
    client: TestClient,
    address: str,
    claude: Claude,
    user: UUID,
    monkeypatch: pytest.MonkeyPatch,
) -> TestClient:
    app.state.settings = Settings(_env_file=None, supabase_url=URL, supabase_secret_key=KEY)
    app.state.supabase = Supabase(URL, KEY, data_api(address))
    app.state.claude = ClaudeClient("an-key", httpx2.MockTransport(claude.handle))
    app.dependency_overrides[signed_in] = lambda: user
    monkeypatch.setattr(
        speaking_feedback,
        "read_data",
        lambda path: SET if path == "content/speaking/hsk3-9.json" else read_data(path),
    )
    return client


def attempt(api: TestClient, said: dict[str, str] = SAID, **changes: Any) -> httpx2.Response:
    answers = [{"itemId": item, "text": text, "uncertain": []} for item, text in said.items()]
    return api.post("/speaking/feedback", json={"level": 3, "setId": "hsk3-9", "answers": answers, **changes})


def used(address: str, user: UUID) -> int:
    return usage(address, user).get(("speaking_feedback", today()), 0)


def sent(claude: Claude) -> list[dict[str, Any]]:
    (request,) = claude.sent
    turns: list[dict[str, Any]] = json.loads(request["messages"][0]["content"])["turns"]
    return turns


def checks(response: httpx2.Response) -> list[tuple[int, str, str]]:
    return [(each["part"], each["state"], each["note"]) for each in response.json()["partChecks"]]


def test_an_attempt_gets_its_feedback(api: TestClient, claude: Claude, address: str, user: UUID) -> None:
    response = attempt(api)
    assert response.status_code == 200
    body = response.json()
    assert body.keys() == {
        "level",
        "takeaway",
        "grammarUsed",
        "fixes",
        "practicePhrases",
        "words",
        "partChecks",
    }
    # The correction of words never said is left out, and an unknown grammar id.
    assert body["fixes"] == [{**FIX, "id": "fix1", "grammarId": None}]
    assert checks(response) == [
        (1, "done", "You repeated the sentences."),
        (2, "partly", "You named what you saw."),
        (3, "done", "You answered the question."),
    ]
    assert used(address, user) == 1
    turns = sent(claude)
    assert [turn["speaker"] for turn in turns] == ["agent", "user"] * 4
    assert turns[0] == {"speaker": "agent", "part": 1, "zh": "我喜欢喝茶。"}
    assert turns[4] == {"speaker": "agent", "part": 2, "picture": "A family eats dumplings."}
    assert turns[1] == {
        "speaker": "user",
        "part": 1,
        "zh": "我喜欢喝一个茶",
        "asrLowConfidence": False,
        "unsure": [],
    }
    system = claude.sent[0]["system"]
    assert "never judge tones or pronunciation, give no score" in system
    assert "HSK 3" in system


def test_what_was_not_heard_well_is_said_to_the_model(api: TestClient, claude: Claude) -> None:
    answers = [{"itemId": "hsk3-9/S3/1", "text": "我周末在家", "uncertain": ["在家"]}]
    assert attempt(api, answers=answers).status_code == 200
    assert sent(claude)[-1]["asrLowConfidence"] is True
    assert sent(claude)[-1]["unsure"] == ["在家"]


def test_a_part_with_nothing_said_says_so_and_one_left_short_is_not_done(api: TestClient, claude: Claude) -> None:
    # Words with no Chinese in them are nothing said.
    response = attempt(api, {"hsk3-9/S1/1": "我喜欢喝茶", "hsk3-9/S2/1": "um okay"})
    assert checks(response) == [
        (1, "partly", "You repeated the sentences."),
        (2, "not_yet", "You said nothing in this part."),
        (3, "not_yet", "You said nothing in this part."),
    ]
    assert [turn["speaker"] for turn in sent(claude)] == ["agent", "user", "agent", "agent", "agent"]


@pytest.mark.parametrize("said", [{}, {"hsk3-9/S1/1": "hello"}])
def test_a_practice_with_nothing_said_calls_no_model(
    app: FastAPI,
    api: TestClient,
    claude: Claude,
    address: str,
    user: UUID,
    said: dict[str, str],
) -> None:
    app.state.claude = None
    response = attempt(api, said)
    assert response.status_code == 200
    assert response.json()["takeaway"].startswith("You said nothing")
    assert [state for _, state, _ in checks(response)] == ["not_yet"] * 3
    assert not claude.sent and used(address, user) == 0


def test_the_learners_name_is_not_sent_and_comes_back(
    api: TestClient, claude: Claude, address: str, user: UUID
) -> None:
    with psycopg.connect(address, autocommit=True) as db:
        db.execute("set role migrator")
        db.execute("update public.profiles set display_name='王小明' where id=%s", (user,))
    claude.reply = json.dumps({**DRAFT, "takeaway": "Well done, NameA (NameA)."})
    answers = [{"itemId": "hsk3-9/S3/1", "text": "我是王小明", "uncertain": ["王小明"]}]
    response = attempt(api, answers=answers)
    assert "王小明" not in claude.sent[0]["messages"][0]["content"]
    assert sent(claude)[-1]["zh"] == "我是NameA"
    assert sent(claude)[-1]["unsure"] == ["NameA"]
    assert "NameA" in claude.sent[0]["system"]
    assert response.json()["takeaway"] == "Well done, 王小明 (王小明)."


def test_the_day_has_its_feedbacks(api: TestClient, claude: Claude, address: str, user: UUID) -> None:
    assert [attempt(api).status_code for _ in range(3)] == [200] * 3
    response = attempt(api)
    assert response.status_code == 429
    assert response.json()["error"]["code"] == "cap_reached"
    assert response.json()["error"]["resetsAt"]
    assert len(claude.sent) == 3 and used(address, user) == 3


@pytest.mark.parametrize("fault, kept", [("status", 0), ("shape", 1), ("refusal", 1)])
def test_a_failure_keeps_the_unit_only_if_it_may_have_cost(
    api: TestClient,
    claude: Claude,
    address: str,
    user: UUID,
    caplog: pytest.LogCaptureFixture,
    fault: str,
    kept: int,
) -> None:
    if fault == "status":
        claude.status = 500
    elif fault == "shape":
        claude.reply = json.dumps({"takeaway": "secret detail"})
    else:
        claude.stop_reason = "refusal"
    with caplog.at_level(logging.DEBUG):
        response = attempt(api)
    assert response.status_code == 503
    assert response.json()["error"]["code"] == "provider_unavailable"
    assert used(address, user) == kept
    assert "secret detail" not in caplog.text + response.text
    assert not any(text in caplog.text for text in SAID.values())


def test_without_a_key_nothing_is_reserved(app: FastAPI, api: TestClient, address: str, user: UUID) -> None:
    app.state.claude = None
    assert attempt(api).status_code == 503
    assert used(address, user) == 0


def test_nothing_said_is_logged(api: TestClient, caplog: pytest.LogCaptureFixture) -> None:
    with caplog.at_level(logging.DEBUG):
        assert attempt(api).status_code == 200
    assert not any(text in caplog.text for text in SAID.values())


@pytest.mark.parametrize(
    "changes, status, code",
    [
        ({"level": 4}, 403, "level_locked"),
        ({"level": 2}, 422, "invalid"),
        ({"setId": "hsk3-8"}, 404, "not_found"),
        ({"setId": "../talk/hsk3"}, 422, "invalid"),
        ({"answers": [{"itemId": "hsk3-9/S1/9", "text": "好"}]}, 422, "invalid"),
        ({"answers": [{"itemId": "hsk3-9/S1/1", "text": "好"}] * 2}, 422, "invalid"),
        ({"answers": [{"itemId": "hsk3-9/S1/1", "text": "好" * 1001}]}, 422, "invalid"),
        ({"answers": [{"itemId": "hsk3-9/S1/1", "text": "好\0"}]}, 422, "invalid"),
    ],
)
def test_what_is_no_attempt_is_refused_unpaid(
    api: TestClient,
    claude: Claude,
    address: str,
    user: UUID,
    changes: dict[str, Any],
    status: int,
    code: str,
) -> None:
    response = attempt(api, **changes)
    assert (response.status_code, response.json()["error"]["code"]) == (status, code)
    assert not claude.sent and used(address, user) == 0


def test_a_stranger_is_refused(app: FastAPI, api: TestClient, claude: Claude) -> None:
    app.dependency_overrides.clear()
    assert attempt(api).status_code == 401
    assert not claude.sent

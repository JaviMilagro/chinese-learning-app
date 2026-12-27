"""docs/contracts/api.md, Talk To Me and rules 3, 4 and 6, against Postgres with the migrations and a stand-in for
ElevenLabs that answers as its API reference says (app/services/elevenlabs.py). No call reaches the real service."""

import json
import logging
import threading
from concurrent.futures import ThreadPoolExecutor
from datetime import UTC, datetime, timedelta
from pathlib import Path
from typing import Any
from uuid import UUID, uuid4

import httpx2
import psycopg
import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient

from app.auth import signed_in
from app.main import create_app
from app.services.elevenlabs import ElevenLabs
from app.services.feedback import Coach
from app.services.supabase import Supabase
from app.settings import Settings
from tests.claude import Claude
from tests.conftest import KEY, URL
from tests.test_caps import data_api, learner, today, used

SAID = "我很喜欢喝茶"
GRAMMAR = json.loads((Path(__file__).parents[2] / "data/hsk/2025/grammar.json").read_text("utf-8"))


class Voice:
    """ElevenLabs: gives tokens, and lists the conversations a test says were held."""

    def __init__(self) -> None:
        self.issued: list[str] = []
        self.held: dict[str, tuple[str, int]] = {}
        self.deleted: list[str] = []
        # Path ending or method, and the status answered instead.
        self.broken: dict[str, int] = {}
        self.lock = threading.Lock()

    def handle(self, request: httpx2.Request) -> httpx2.Response:
        assert request.url.host == "api.elevenlabs.io"
        assert request.headers["xi-api-key"] == "el-key"
        path = request.url.path.removeprefix("/v1/convai/")
        what = "token" if path == "conversation/token" else request.method
        if what in self.broken:
            return httpx2.Response(self.broken[what], json={"detail": "secret detail"})
        if what == "token":
            assert request.url.params["agent_id"] == "agent_1"
            with self.lock:
                self.issued.append(f"conv_{len(self.issued) + 1}")
                return httpx2.Response(
                    200, json={"token": f"tok_{len(self.issued)}", "conversation_id": self.issued[-1]}
                )
        call = path.removeprefix("conversations/")
        if request.method == "DELETE":
            self.deleted.append(call)
            return httpx2.Response(200, json={})
        if call not in self.held:
            return httpx2.Response(404, json={"detail": "not found"})
        status, seconds = self.held[call]
        return httpx2.Response(200, json={"status": status, "metadata": {"call_duration_secs": seconds}})


@pytest.fixture
def voice() -> Voice:
    return Voice()


@pytest.fixture
def user(address: str) -> UUID:
    return learner(address, 3)


def install(app: FastAPI, address: str, voice: Voice, user: UUID, day: int = 600, claude: Claude | None = None) -> None:
    app.state.settings = Settings(_env_file=None, supabase_url=URL, supabase_secret_key=KEY, cap_talk_seconds=day)
    app.state.supabase = Supabase(URL, KEY, data_api(address))
    app.state.elevenlabs = ElevenLabs("el-key", "agent_1", httpx2.MockTransport(voice.handle))
    app.state.coach = Coach("an-key", httpx2.MockTransport((claude or Claude()).handle))
    app.dependency_overrides[signed_in] = lambda: user


@pytest.fixture
def api(app: FastAPI, client: TestClient, address: str, voice: Voice, user: UUID) -> TestClient:
    install(app, address, voice, user)
    return client


def body(session: UUID | str, **changes: Any) -> dict[str, Any]:
    return {"id": str(session), "level": 1, "topicId": None, "englishHelp": "guided"} | changes


def start(api: TestClient, session: UUID, **changes: Any) -> httpx2.Response:
    return api.post("/talk/sessions", json=body(session, **changes))


def turns(learner_turns: int) -> list[dict[str, str]]:
    return [{"speaker": "agent", "zh": "你好！"}] + [{"speaker": "user", "zh": SAID}] * learner_turns


def finish(api: TestClient, session: UUID, spoken: int = 2, conversation: str | None = None) -> httpx2.Response:
    payload = {"conversationId": conversation, "turns": turns(spoken)}
    return api.post(f"/talk/sessions/{session}/finish", json=payload)


def rows(address: str, session: UUID) -> list[tuple[Any, ...]]:
    with psycopg.connect(address) as db:
        return db.execute(
            "select reserved_seconds, duration_seconds, conversation_ids, turns, topic_id from talk_sessions"
            " where id=%s",
            (session,),
        ).fetchall()


def code(response: httpx2.Response) -> tuple[int, str]:
    return response.status_code, response.json()["error"]["code"]


def test_a_start_reserves_a_call_and_says_how_to_connect(
    api: TestClient, address: str, voice: Voice, user: UUID
) -> None:
    session = uuid4()
    answer = start(api, session).json()
    assert (answer["sessionId"], answer["maxSeconds"]) == (str(session), 300)
    connection = answer["connection"]
    assert connection["conversationToken"] == "tok_1"
    assert (connection["firstMessage"], connection["speed"]) == ("你好！你今天忙吗？", 0.8)
    variables = connection["dynamicVariables"]
    grammar = variables.pop("target_grammar_ids").split(", ")
    assert len(set(grammar)) == 3 and set(grammar) <= {p["id"] for p in GRAMMAR if p["level"] == 1}
    assert variables.pop("level_syllabus_topics").count(";") == 5
    assert variables == {
        "session_id": str(session),
        "hsk_level": 1,
        "hsk_label": "HSK 1",
        "topic_title": "Open conversation",
        "topic_scene": "",
        "english_help_mode": "guided",
        "turn_length_rule": "1 short sentence (4–8 characters)",
        "register_rule": "Warm, slow, clear Putonghua; no slang or heavy érhuà",
        "learner_name": "x",
    }
    assert used(address, user) == 300
    # The id of the call is kept, never the token.
    assert rows(address, session) == [(300, None, ["conv_1"], None, None)]
    with psycopg.connect(address) as db:
        assert "tok_1" not in str(db.execute("select * from talk_sessions where id=%s", (session,)).fetchall())


def test_a_topic_gives_its_own_opening_and_grammar(api: TestClient) -> None:
    connection = start(api, uuid4(), level=3, topicId="dining").json()["connection"]
    assert connection["firstMessage"].startswith("你好！欢迎！")
    assert connection["speed"] == 0.95
    assert connection["dynamicVariables"]["topic_title"] == "Ordering food & takeout"
    assert connection["dynamicVariables"]["target_grammar_ids"] == "G3-013, G3-029, G3-082"


@pytest.mark.parametrize(
    "changes, expected",
    [
        ({"level": 4}, (403, "level_locked")),
        ({"topicId": "dining"}, (422, "invalid")),  # an HSK 3 topic at HSK 1
        ({"topicId": "../hsk1"}, (422, "invalid")),
        ({"level": 8}, (422, "invalid")),
        ({"englishHelp": "always"}, (422, "invalid")),
    ],
)
def test_a_start_that_cannot_be_reserves_nothing(
    api: TestClient, address: str, user: UUID, changes: dict[str, Any], expected: tuple[int, str]
) -> None:
    assert code(start(api, uuid4(), **changes)) == expected
    assert used(address, user) == 0


def test_without_keys_nothing_is_reserved(api: TestClient, app: FastAPI, address: str, user: UUID) -> None:
    app.state.elevenlabs = None
    assert code(start(api, uuid4())) == (503, "provider_unavailable")
    assert used(address, user) == 0


@pytest.mark.parametrize("status", [401, 429, 500])
def test_a_token_refused_gives_the_seconds_back(
    api: TestClient, address: str, voice: Voice, user: UUID, status: int
) -> None:
    voice.broken["token"] = status
    session = uuid4()
    assert code(start(api, session)) == (503, "provider_unavailable")
    assert used(address, user) == 0 and rows(address, session) == []


def test_a_talk_that_cannot_be_stored_gives_the_seconds_back(
    api: TestClient, app: FastAPI, address: str, user: UUID, monkeypatch: pytest.MonkeyPatch
) -> None:
    def fail(*args: object, **row: object) -> bool:
        raise httpx2.ConnectError("down")

    monkeypatch.setattr(app.state.supabase, "insert", fail)
    assert code(start(api, uuid4())) == (500, "internal")
    assert used(address, user) == 0


def test_the_day_limits_the_call(api: TestClient, address: str, voice: Voice, user: UUID) -> None:
    first, second = uuid4(), uuid4()
    start(api, first)
    voice.held["conv_1"] = ("done", 300)
    finish(api, first)
    start(api, second)
    voice.held["conv_2"] = ("done", 271)
    finish(api, second)
    # 29 seconds are left: too few for a call.
    refused = start(api, uuid4())
    assert code(refused) == (429, "cap_reached")
    tomorrow = datetime.now(UTC).date() + timedelta(days=1)
    assert refused.json()["error"]["resetsAt"] == f"{tomorrow}T00:00:00Z"
    assert used(address, user) == 571


def test_a_call_gets_what_is_left_of_the_day(app: FastAPI, api: TestClient, address: str, voice: Voice) -> None:
    other = learner(address, 1)
    install(app, address, voice, other, day=330)
    session = uuid4()
    start(api, session)
    voice.held["conv_1"] = ("done", 300)
    finish(api, session)
    assert start(api, uuid4()).json()["maxSeconds"] == 30


def test_the_same_start_again_gets_a_new_token_for_the_same_seconds(api: TestClient, address: str, user: UUID) -> None:
    session = uuid4()
    start(api, session)
    again = start(api, session).json()
    assert (again["connection"]["conversationToken"], again["maxSeconds"]) == ("tok_2", 300)
    assert used(address, user) == 300
    assert rows(address, session)[0][2] == ["conv_1", "conv_2"]


@pytest.mark.parametrize("status", ["initiated", "in-progress", "done"])
def test_no_new_token_once_a_call_has_begun(api: TestClient, voice: Voice, status: str) -> None:
    session = uuid4()
    start(api, session)
    voice.held["conv_1"] = (status, 5)
    assert code(start(api, session)) == (409, "conflict")
    assert voice.issued == ["conv_1"]


def test_no_new_token_for_a_finished_talk_another_request_or_another_learner(
    app: FastAPI, api: TestClient, address: str, voice: Voice, user: UUID
) -> None:
    session = uuid4()
    start(api, session)
    assert code(start(api, session, level=2)) == (409, "conflict")
    assert code(start(api, session, topicId="l1_food")) == (409, "conflict")
    install(app, address, voice, learner(address, 3))
    assert code(start(api, session)) == (409, "conflict")
    install(app, address, voice, user)
    finish(api, session, spoken=0)
    assert code(start(api, session)) == (409, "conflict")
    # A finished talk asks ElevenLabs for nothing.
    assert voice.issued == ["conv_1"]


def test_a_talk_takes_five_calls(api: TestClient) -> None:
    session = uuid4()
    for _ in range(5):
        assert start(api, session).status_code == 200
    assert code(start(api, session)) == (409, "conflict")


def test_two_starts_at_once_reserve_once(
    api: TestClient, address: str, voice: Voice, user: UUID, monkeypatch: pytest.MonkeyPatch
) -> None:
    session, together = uuid4(), threading.Barrier(2)
    handle = voice.handle

    def both(request: httpx2.Request) -> httpx2.Response:
        # Both have found no talk and reserved, before either stores one.
        if len(voice.issued) < 2 and "token" in request.url.path:
            together.wait(timeout=10)
        return handle(request)

    api.app.state.elevenlabs = ElevenLabs("el-key", "agent_1", httpx2.MockTransport(both))  # type: ignore[attr-defined]
    with ThreadPoolExecutor(2) as pool:
        answers = list(pool.map(lambda _: start(api, session).status_code, range(2)))
    assert answers == [200, 200]
    assert used(address, user) == 300
    # Every token given out is counted.
    stored = rows(address, session)[0][2]
    assert len(stored) == 2 and set(stored) <= set(voice.issued)


def test_the_finish_gives_the_unused_seconds_back_once(api: TestClient, address: str, voice: Voice, user: UUID) -> None:
    session = uuid4()
    start(api, session)
    voice.held["conv_1"] = ("done", 100)
    for _ in range(2):
        answer = finish(api, session, conversation="conv_1")
        assert (answer.status_code, answer.json()["reason"]) == (200, None)
    assert used(address, user) == 100
    assert voice.deleted == ["conv_1"]
    assert rows(address, session)[0][1] == 100


def test_two_finishes_at_once_give_back_once(
    api: TestClient, app: FastAPI, address: str, voice: Voice, user: UUID
) -> None:
    session, together = uuid4(), threading.Barrier(2)
    start(api, session)
    voice.held["conv_1"] = ("done", 100)
    handle = voice.handle

    def both(request: httpx2.Request) -> httpx2.Response:
        # Both have found the talk unfinished, and counted it, before either claims it.
        if request.method == "GET":
            together.wait(timeout=10)
        return handle(request)

    app.state.elevenlabs = ElevenLabs("el-key", "agent_1", httpx2.MockTransport(both))
    with ThreadPoolExecutor(2) as pool:
        assert list(pool.map(lambda _: finish(api, session).status_code, range(2))) == [200, 200]
    assert used(address, user) == 100


def test_the_finish_counts_every_call_of_the_talk(api: TestClient, address: str, voice: Voice, user: UUID) -> None:
    session = uuid4()
    start(api, session)
    start(api, session)
    # Both tokens were used, the older one too.
    voice.held = {"conv_1": ("done", 40), "conv_2": ("processing", 50)}
    finish(api, session, conversation="conv_2")
    assert used(address, user) == 90
    assert voice.deleted == ["conv_1", "conv_2"]


def test_a_call_that_ran_long_keeps_all_that_was_reserved(
    api: TestClient, address: str, voice: Voice, user: UUID
) -> None:
    session = uuid4()
    start(api, session)
    voice.held["conv_1"] = ("done", 500)
    assert finish(api, session).status_code == 200
    assert used(address, user) == 300


def test_a_call_never_made_returns_everything(api: TestClient, address: str, voice: Voice, user: UUID) -> None:
    session = uuid4()
    start(api, session)
    assert finish(api, session, spoken=0).json() == {"feedback": None, "reason": "too_short"}
    assert used(address, user) == 0 and voice.deleted == []


def test_one_turn_is_too_short(api: TestClient, voice: Voice) -> None:
    session = uuid4()
    start(api, session)
    voice.held["conv_1"] = ("done", 9)
    assert finish(api, session, spoken=1).json() == {"feedback": None, "reason": "too_short"}
    # What was kept answers again, not what is sent again.
    assert finish(api, session, spoken=5).json()["reason"] == "too_short"


@pytest.mark.parametrize(
    "held", [{}, {"conv_1": ("initiated", 0)}, {"conv_1": ("in-progress", 3)}], ids=["not listed", "new", "running"]
)
def test_a_call_not_yet_over_is_asked_again(
    api: TestClient, address: str, voice: Voice, user: UUID, held: dict[str, tuple[str, int]]
) -> None:
    session = uuid4()
    start(api, session)
    voice.held = held
    assert code(finish(api, session)) == (503, "provider_unavailable")
    assert used(address, user) == 300 and rows(address, session)[0][1] is None


def test_a_provider_that_fails_settles_nothing(api: TestClient, address: str, voice: Voice, user: UUID) -> None:
    session = uuid4()
    start(api, session)
    voice.broken["GET"] = 500
    assert code(finish(api, session)) == (503, "provider_unavailable")
    assert used(address, user) == 300 and rows(address, session)[0][1] is None


def test_a_call_added_while_counting_is_not_lost(
    api: TestClient, app: FastAPI, address: str, voice: Voice, user: UUID, monkeypatch: pytest.MonkeyPatch
) -> None:
    session = uuid4()
    start(api, session)
    voice.held["conv_1"] = ("done", 10)
    update = app.state.supabase.update

    def late(table: str, values: dict[str, object], **params: str) -> Any:
        app.state.supabase.rpc("add_talk_conversation", p_session=str(session), p_conversation="conv_9")
        return update(table, values, **params)

    monkeypatch.setattr(app.state.supabase, "update", late)
    assert code(finish(api, session)) == (503, "provider_unavailable")
    assert used(address, user) == 300 and voice.deleted == []


def test_only_the_talks_own_calls_and_learner(
    app: FastAPI, api: TestClient, address: str, voice: Voice, user: UUID
) -> None:
    session = uuid4()
    start(api, session)
    assert code(finish(api, session, conversation="conv_other")) == (409, "conflict")
    install(app, address, voice, learner(address, 3))
    assert code(finish(api, session)) == (404, "not_found")
    assert code(finish(api, uuid4())) == (404, "not_found")
    assert used(address, user) == 300


def test_seconds_go_back_to_the_day_they_were_booked(api: TestClient, address: str, voice: Voice, user: UUID) -> None:
    session, yesterday = uuid4(), today() - timedelta(days=1)
    start(api, session)
    with psycopg.connect(address, autocommit=True) as db:
        db.execute("set role migrator")
        db.execute("update ai_usage set used_on=%s where user_id=%s", (yesterday, user))
        db.execute("update talk_sessions set booked_day=%s where id=%s", (yesterday, session))
    voice.held["conv_1"] = ("done", 20)
    finish(api, session)
    assert used(address, user) == 20


def test_a_copy_that_cannot_be_deleted_does_not_fail_the_talk_and_nothing_said_is_logged(
    api: TestClient, voice: Voice, address: str, user: UUID, caplog: pytest.LogCaptureFixture
) -> None:
    caplog.set_level(logging.DEBUG)
    session = uuid4()
    start(api, session)
    voice.held["conv_1"] = ("done", 30)
    voice.broken["DELETE"] = 500
    assert finish(api, session).status_code == 200
    assert used(address, user) == 30
    assert f"talk not deleted at the provider {session}" in caplog.text
    for private in (SAID, "secret detail", "el-key", "tok_1"):
        assert private not in caplog.text


@pytest.mark.parametrize(
    "payload",
    [
        {"turns": [{"speaker": "xiaoya", "zh": "好"}]},
        {"turns": [{"speaker": "user", "zh": "好" * 501}]},
        {"turns": [{"speaker": "user", "zh": "好"}] * 201},
        {},
    ],
)
def test_a_transcript_that_is_none_is_refused(api: TestClient, payload: dict[str, Any]) -> None:
    assert code(api.post(f"/talk/sessions/{uuid4()}/finish", json=payload)) == (422, "invalid")


def test_no_connection_to_elevenlabs_is_a_failure_to_try_again(
    api: TestClient, app: FastAPI, address: str, user: UUID
) -> None:
    def down(request: httpx2.Request) -> httpx2.Response:
        raise httpx2.ConnectError("secret detail")

    app.state.elevenlabs = ElevenLabs("el-key", "agent_1", httpx2.MockTransport(down))
    assert code(start(api, uuid4())) == (503, "provider_unavailable")
    assert used(address, user) == 0


@pytest.mark.parametrize("answer", [b"<html>", b"{}", b'{"token": 1}'])
def test_an_answer_that_is_not_elevenlabs_is_a_failure(
    api: TestClient, app: FastAPI, address: str, user: UUID, answer: bytes
) -> None:
    portal = httpx2.MockTransport(lambda request: httpx2.Response(200, content=answer))
    app.state.elevenlabs = ElevenLabs("el-key", "agent_1", portal)
    assert code(start(api, uuid4())) == (503, "provider_unavailable")
    assert used(address, user) == 0


@pytest.mark.parametrize("key, agent, made", [("", "", False), ("k", "", False), ("", "a", False), ("k", "a", True)])
def test_voice_needs_both_the_key_and_the_agent(key: str, agent: str, made: bool) -> None:
    settings = Settings(
        _env_file=None, supabase_url=URL, supabase_secret_key=KEY, elevenlabs_api_key=key, elevenlabs_agent_id=agent
    )

    assert (create_app(settings).state.elevenlabs is not None) is made

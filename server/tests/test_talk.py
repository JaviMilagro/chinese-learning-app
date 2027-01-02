"""docs/contracts/api.md, Talk To Me and rules 3, 4 and 6, against Postgres with the migrations and a stand-in for
ElevenLabs that answers as its API reference says (app/services/elevenlabs.py). No call reaches the real service."""

import json
import logging
import threading
from collections import defaultdict
from collections.abc import Callable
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
from app.limits import AT_ONCE
from app.main import create_app
from app.services import feedback as coaching
from app.services import talk
from app.services.claude import ClaudeClient
from app.services.elevenlabs import ElevenLabs
from app.services.supabase import Supabase
from app.settings import Settings
from tests.claude import Claude
from tests.conftest import KEY, URL
from tests.test_caps import data_api, learner, today, usage

SAID = "我很喜欢喝茶"
# A reply of the model that finds nothing to say.
DRAFT: dict[str, Any] = {
    "takeaway": "You kept the chat going.",
    "grammarUsed": [],
    "fixes": [],
    "practicePhrases": [],
    "words": [],
}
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
        # By what is asked, or by that and the call it is asked of.
        of = f"{what} {path.removeprefix('conversations/')}"
        if what in self.broken or of in self.broken:
            return httpx2.Response(self.broken.get(what) or self.broken[of], json={"detail": "secret detail"})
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
            # One sent while the call is still being processed is answered 204 too, and the conversation stays:
            # seen on 27 Dec 2026.
            if self.held.get(call, ("",))[0] == "processing":
                return httpx2.Response(204)
            # A deletion it did is answered 204 with nothing, as the real service answered on 27 Dec 2026.
            return httpx2.Response(204) if self.held.pop(call, None) else httpx2.Response(404, json={})
        if call not in self.held:
            return httpx2.Response(404, json={"detail": "not found"})
        status, seconds = self.held[call]
        return httpx2.Response(200, json={"status": status, "metadata": {"call_duration_secs": seconds}})


@pytest.fixture
def voice() -> Voice:
    return Voice()


@pytest.fixture(autouse=True)
def waited(voice: Voice, monkeypatch: pytest.MonkeyPatch) -> list[float]:
    """No test waits: the waits asked for are kept, and a call being processed is done by the end of the first."""
    waits: list[float] = []

    def pause(seconds: float) -> None:
        waits.append(seconds)
        if seconds:
            voice.held.update(
                {call: ("done", length) for call, (at, length) in voice.held.items() if at == "processing"}
            )

    monkeypatch.setattr(talk, "pause", pause)
    # At once, where the test can see what it did.
    monkeypatch.setattr(talk, "spawn", lambda work: work())
    monkeypatch.setattr(talk, "_waiting", set())
    return waits


@pytest.fixture
def user(address: str) -> UUID:
    return learner(address, 3)


def install(app: FastAPI, address: str, voice: Voice, user: UUID, day: int = 600, claude: Claude | None = None) -> None:
    app.state.settings = Settings(_env_file=None, supabase_url=URL, supabase_secret_key=KEY, cap_talk_seconds=day)
    app.state.supabase = Supabase(URL, KEY, data_api(address))
    app.state.elevenlabs = ElevenLabs("el-key", "agent_1", httpx2.MockTransport(voice.handle))
    claude = claude or Claude(json.dumps(DRAFT))
    app.state.model = ClaudeClient("an-key", httpx2.MockTransport(claude.handle))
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


def used(address: str, user: UUID) -> int:
    """The seconds booked, on any day."""
    return sum(units for (feature, _), units in usage(address, user).items() if feature == "talk_seconds")


def given(address: str, user: UUID) -> int:
    """The tokens counted today."""
    return usage(address, user).get(("talk_starts", today()), 0)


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
    assert (connection["firstMessage"], connection["speed"]) == ("你好！你今天忙吗？(Hi! Are you busy today?)", 0.8)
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
        "turn_length_rule": "1 short sentence (4–12 characters)",
        "register_rule": "Warm, slow, clear Putonghua; no slang or heavy érhuà",
        "learner_name": "x",
    }
    assert used(address, user) == 300
    # The id of the call is kept, never the token.
    assert rows(address, session) == [(300, None, ["conv_1"], None, None)]
    with psycopg.connect(address) as db:
        assert "tok_1" not in str(db.execute("select * from talk_sessions where id=%s", (session,)).fetchall())


# docs/talk-to-me.md §7.2: the free-chat opener is sent with its English in Guided alone.
@pytest.mark.parametrize("mode", ["stuck", "none"])
def test_without_guided_help_the_opening_is_in_chinese_alone(api: TestClient, mode: str) -> None:
    body = {"id": str(uuid4()), "level": 1, "topicId": None, "englishHelp": mode}
    assert api.post("/talk/sessions", json=body).json()["connection"]["firstMessage"] == "你好！你今天忙吗？"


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
    assert used(address, user) == 0 and given(address, user) == 0 and rows(address, session) == []


def test_a_talk_that_cannot_be_stored_gives_the_seconds_back(
    api: TestClient, app: FastAPI, address: str, user: UUID, monkeypatch: pytest.MonkeyPatch
) -> None:
    def fail(*args: object, **row: object) -> None:
        raise httpx2.ConnectError("down")

    monkeypatch.setattr(app.state.supabase, "insert", fail)
    assert code(start(api, uuid4())) == (500, "internal")
    assert used(address, user) == 0 and given(address, user) == 0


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


def test_the_same_start_again_reserves_the_seconds_of_its_token(api: TestClient, address: str, user: UUID) -> None:
    session = uuid4()
    start(api, session)
    again = start(api, session).json()
    assert (again["connection"]["conversationToken"], again["maxSeconds"]) == ("tok_2", 300)
    assert used(address, user) == 600
    assert rows(address, session)[0][:3] == (600, None, ["conv_1", "conv_2"])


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
    over(address, session)
    finish(api, session, spoken=0)
    assert code(start(api, session)) == (409, "conflict")
    # A finished talk asks ElevenLabs for nothing.
    assert voice.issued == ["conv_1"]


def test_no_token_without_seconds_left_for_it(api: TestClient, voice: Voice, address: str, user: UUID) -> None:
    session = uuid4()
    start(api, session)
    start(api, session)
    assert code(start(api, session)) == (429, "cap_reached")
    assert voice.issued == ["conv_1", "conv_2"] and used(address, user) == 600
    # Finishing gives back what all of them did not use.
    voice.held["conv_2"] = ("done", 50)
    over(address, session)
    assert finish(api, session).status_code == 200
    assert used(address, user) == 50


def test_talks_never_finished_hold_no_more_than_is_booked(api: TestClient, voice: Voice) -> None:
    sessions = [uuid4(), uuid4()]
    answers = [start(api, session) for session in sessions for _ in range(3)]
    granted = [each.json()["maxSeconds"] for each in answers if each.status_code == 200]
    assert sum(granted) == 600 and len(voice.issued) == 2


def test_talks_finished_before_they_connect_get_no_more_than_the_days_tokens(
    api: TestClient, address: str, voice: Voice, user: UUID
) -> None:
    for _ in range(3):
        session = uuid4()
        assert start(api, session).status_code == 200
        over(address, session)
        assert finish(api, session, spoken=0).status_code == 200
    assert used(address, user) == 0
    refused = start(api, uuid4())
    assert code(refused) == (429, "cap_reached") and refused.json()["error"]["resetsAt"]
    assert len(voice.issued) == 3 and used(address, user) == 0 and given(address, user) == 3


def test_the_token_is_not_counted_when_its_seconds_cannot_be_reserved(
    api: TestClient, app: FastAPI, address: str, user: UUID, monkeypatch: pytest.MonkeyPatch
) -> None:
    rpc = app.state.supabase.rpc

    def fail(function: str, **args: object) -> Any:
        if args.get("p_feature") == "talk_seconds":
            raise httpx2.ConnectError("down")
        return rpc(function, **args)

    monkeypatch.setattr(app.state.supabase, "rpc", fail)
    assert code(start(api, uuid4())) == (500, "internal")
    assert given(address, user) == 0


def test_a_token_for_a_talk_finished_meanwhile_is_not_given_out(
    api: TestClient, app: FastAPI, address: str, user: UUID, monkeypatch: pytest.MonkeyPatch
) -> None:
    session = uuid4()
    start(api, session)
    rpc = app.state.supabase.rpc

    def finished_first(function: str, **args: object) -> Any:
        if function == "add_talk_conversation":
            admin(address, "update talk_sessions set duration_seconds = 0 where id=%s", session)
        return rpc(function, **args)

    monkeypatch.setattr(app.state.supabase, "rpc", finished_first)
    assert code(start(api, session)) == (409, "conflict")
    assert used(address, user) == 300 and given(address, user) == 1


def test_a_start_that_lost_to_its_twin_and_its_answer_gives_back(
    api: TestClient, app: FastAPI, address: str, user: UUID, monkeypatch: pytest.MonkeyPatch
) -> None:
    session = uuid4()
    insert = app.state.supabase.insert

    def beaten(table: str, rows: list[dict[str, Any]], on_conflict: str) -> None:
        # The same request, run at once, stored its own token first; this one's answer never comes.
        insert(table, [rows[0] | {"conversation_ids": ["conv_of_the_twin"]}], on_conflict)
        raise httpx2.ReadTimeout("lost")

    monkeypatch.setattr(app.state.supabase, "insert", beaten)
    assert code(start(api, session)) == (500, "internal")
    assert used(address, user) == 0 and given(address, user) == 0


def test_copies_kept_as_not_listed_hold_no_older_one_back(
    api: TestClient, app: FastAPI, address: str, voice: Voice
) -> None:
    # Five starts: more than a learner's day has.
    app.state.settings = app.state.settings.model_copy(update={"cap_talk_starts": 5})
    older = uuid4()
    recent = [uuid4() for _ in range(3)]
    for session in (*recent, older):
        start(api, session)
        over(address, session)
        finish(api, session, spoken=0)
    admin(address, "update talk_sessions set started_at = now() - interval '2 hours' where id=%s", older)
    voice.held["conv_4"] = ("done", 5)
    start(api, uuid4())
    assert "conv_4" not in voice.held and left(address, older)[0] == []


@pytest.mark.parametrize("committed", [True, False])
def test_a_further_token_whose_note_fails_gives_back_only_what_was_not_stored(
    api: TestClient, app: FastAPI, address: str, user: UUID, monkeypatch: pytest.MonkeyPatch, committed: bool
) -> None:
    session = uuid4()
    start(api, session)
    rpc = app.state.supabase.rpc

    def lost(function: str, **args: object) -> Any:
        if function != "add_talk_conversation":
            return rpc(function, **args)
        if committed:
            rpc(function, **args)
        raise httpx2.ReadTimeout("lost")

    monkeypatch.setattr(app.state.supabase, "rpc", lost)
    assert code(start(api, session)) == (500, "internal")
    assert used(address, user) == (600 if committed else 300)


def test_two_starts_at_once_reserve_one_for_each_token(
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
    assert used(address, user) == 600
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


def test_a_call_that_ran_long_is_booked_in_full(api: TestClient, address: str, voice: Voice, user: UUID) -> None:
    session = uuid4()
    start(api, session)
    voice.held["conv_1"] = ("done", 500)
    assert finish(api, session).status_code == 200
    assert used(address, user) == 500


def test_a_call_never_made_returns_everything(api: TestClient, address: str, voice: Voice, user: UUID) -> None:
    session = uuid4()
    start(api, session)
    over(address, session)
    assert finish(api, session, spoken=0).json() == {"feedback": None, "reason": "too_short"}
    # ElevenLabs is asked to delete it all the same, and answers that there is none.
    assert used(address, user) == 0 and voice.deleted == ["conv_1"]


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
        app.state.supabase.rpc(
            "add_talk_conversation",
            p_session=str(session),
            p_conversation="conv_9",
            p_seconds=0,
            p_day=today().isoformat(),
        )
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


def admin(address: str, statement: str, *values: object) -> None:
    with psycopg.connect(address, autocommit=True) as db:
        db.execute("set role migrator")
        db.execute(statement, values)


def over(address: str, session: UUID) -> None:
    """As if the talk was started long enough ago that no token of it works any more."""
    admin(address, "update talk_sessions set started_at = now() - interval '17 minutes' where id=%s", session)


def age(address: str, session: UUID) -> None:
    admin(address, "update talk_sessions set started_at = now() - interval '25 hours' where id=%s", session)


def left(address: str, session: UUID) -> tuple[list[str], dict[str, int | None]]:
    """The ids still to delete at ElevenLabs, and the lengths noted."""
    with psycopg.connect(address) as db:
        row = db.execute("select conversation_ids, call_seconds from talk_sessions where id=%s", (session,)).fetchone()
    assert row
    return row


def test_seconds_beyond_the_reservation_are_booked_past_the_cap(
    api: TestClient, address: str, voice: Voice, user: UUID
) -> None:
    sessions = [uuid4(), uuid4()]
    for session in sessions:
        assert start(api, session).status_code == 200
    voice.held = {f"conv_{number}": ("done", 900) for number in (1, 2)}
    for session in sessions:
        assert finish(api, session).status_code == 200
    assert used(address, user) == 1800
    assert code(start(api, uuid4())) == (429, "cap_reached")


def test_a_start_of_an_earlier_day_gets_no_new_token(api: TestClient, address: str, voice: Voice) -> None:
    session = uuid4()
    start(api, session)
    admin(address, "update talk_sessions set booked_day = booked_day - 1 where id=%s", session)
    assert code(start(api, session)) == (409, "conflict")
    assert voice.issued == ["conv_1"]


@pytest.mark.parametrize("listed", [{}, {"conv_1": ("failed", 0)}], ids=["none", "another"])
def test_a_named_call_not_listed_yet_is_waited_for_a_day(
    api: TestClient, address: str, voice: Voice, user: UUID, listed: dict[str, tuple[str, int]]
) -> None:
    session = uuid4()
    start(api, session)
    start(api, session)
    voice.held = dict(listed)
    named = {"conversationId": "conv_2", "turns": turns(0)}
    address_of = f"/talk/sessions/{session}/finish"
    assert code(api.post(address_of, json=named)) == (503, "provider_unavailable")
    assert used(address, user) == 600 and rows(address, session)[0][1] is None
    # A day on it is taken never to be listed: the talk is kept and nothing comes back.
    age(address, session)
    assert api.post(address_of, json=named).status_code == 200
    assert used(address, user) == 600
    assert rows(address, session)[0][1] == 600 and rows(address, session)[0][3] is not None


def test_a_late_finish_of_a_call_no_longer_listed_keeps_the_transcript(
    api: TestClient, address: str, user: UUID
) -> None:
    session = uuid4()
    start(api, session)
    age(address, session)
    assert finish(api, session).status_code == 200
    assert used(address, user) == 300 and len(rows(address, session)[0][3]) == 3


def test_a_copy_not_deleted_is_tried_again(api: TestClient, address: str, voice: Voice) -> None:
    session = uuid4()
    start(api, session)
    voice.held["conv_1"] = ("done", 30)
    voice.broken["DELETE"] = 500
    finish(api, session)
    assert left(address, session)[0] == ["conv_1"]
    voice.broken.clear()
    assert finish(api, session).status_code == 200
    assert voice.deleted == ["conv_1"] and left(address, session)[0] == []


@pytest.mark.parametrize("request_", ["start", "finish"])
def test_the_learners_other_talks_are_tidied(
    api: TestClient, address: str, voice: Voice, user: UUID, request_: str
) -> None:
    finished, abandoned, todays = uuid4(), uuid4(), uuid4()
    start(api, finished)
    voice.held["conv_1"] = ("done", 30)
    voice.broken["DELETE"] = 500
    finish(api, finished)
    voice.broken.clear()
    start(api, abandoned)
    voice.held["conv_2"] = ("done", 40)
    age(address, abandoned)
    start(api, todays)
    # Neither the other learner's requests, nor a talk of today's not finished, is touched.
    assert left(address, finished)[0] == [] and left(address, abandoned)[0] == []
    assert voice.deleted == ["conv_1", "conv_2"] and left(address, todays)[0] == ["conv_3"]
    # The length of the deleted call was noted first, so the finish still counts it.
    assert (
        api.post(f"/talk/sessions/{abandoned}/finish", json={"conversationId": "conv_2", "turns": turns(2)}).status_code
        == 200
    )
    assert rows(address, abandoned)[0][1] == 40
    if request_ == "finish":
        voice.held["conv_3"] = ("done", 5)
        voice.broken["DELETE"] = 500
        finish(api, todays)
        voice.broken.clear()
        finish(api, abandoned)
        assert left(address, todays)[0] == []


@pytest.mark.parametrize("ready", [True, False])
def test_a_call_is_deleted_only_once_it_has_been_processed(
    api: TestClient, address: str, voice: Voice, waited: list[float], monkeypatch: pytest.MonkeyPatch, ready: bool
) -> None:
    if not ready:
        monkeypatch.setattr(talk, "pause", waited.append)
    session = uuid4()
    start(api, session)
    voice.held["conv_1"] = ("processing", 30)
    assert finish(api, session).status_code == 200
    # Its length is counted at once, and the deletion waits for it to be done.
    assert rows(address, session)[0][1] == 30
    assert voice.deleted == (["conv_1"] if ready else [])
    assert left(address, session)[0] == ([] if ready else ["conv_1"])
    assert waited == list(talk.LATER)[: 1 if ready else None]


def test_a_call_still_going_is_not_deleted_by_the_tidying(api: TestClient, address: str, voice: Voice) -> None:
    abandoned = uuid4()
    start(api, abandoned)
    voice.held["conv_1"] = ("in-progress", 3)
    age(address, abandoned)
    start(api, uuid4())
    assert voice.deleted == [] and left(address, abandoned) == (["conv_1"], {})


def test_the_tidying_fails_quietly(
    api: TestClient, app: FastAPI, monkeypatch: pytest.MonkeyPatch, caplog: pytest.LogCaptureFixture
) -> None:
    def down(*args: object, **params: str) -> list[dict[str, Any]]:
        if params.get("conversation_ids"):
            raise httpx2.ConnectError("down")
        rows: list[dict[str, Any]] = select(*args, **params)
        return rows

    select = app.state.supabase.select
    monkeypatch.setattr(app.state.supabase, "select", down)
    assert start(api, uuid4()).status_code == 200
    assert "old talks not read ConnectError" in caplog.text


@pytest.mark.parametrize("answers", [True, False])
def test_deleting_the_account_deletes_the_copies_first(
    api: TestClient, app: FastAPI, voice: Voice, monkeypatch: pytest.MonkeyPatch, answers: bool
) -> None:
    session = uuid4()
    start(api, session)
    start(api, session)
    voice.held = {"conv_1": ("done", 3), "conv_2": ("done", 3)}
    if not answers:
        voice.broken["DELETE"] = 500
    order: list[list[str]] = []
    monkeypatch.setattr(app.state.supabase, "delete_user", lambda user: order.append(list(voice.deleted)))
    assert api.delete("/account").status_code == 204
    assert order == [["conv_1", "conv_2"] if answers else []]


def test_a_talk_stored_with_its_answer_lost_keeps_its_seconds(
    api: TestClient, app: FastAPI, address: str, user: UUID, monkeypatch: pytest.MonkeyPatch
) -> None:
    insert = app.state.supabase.insert

    def lost(table: str, rows: list[dict[str, Any]], on_conflict: str) -> None:
        insert(table, rows, on_conflict)
        raise httpx2.ReadTimeout("lost")

    monkeypatch.setattr(app.state.supabase, "insert", lost)
    assert code(start(api, uuid4())) == (500, "internal")
    assert used(address, user) == 300


def test_seconds_stay_booked_when_it_cannot_be_known_whether_the_talk_was_stored(
    api: TestClient, app: FastAPI, address: str, user: UUID, monkeypatch: pytest.MonkeyPatch
) -> None:
    select = app.state.supabase.select

    def unreadable(table: str, **params: str) -> Any:
        raise httpx2.ConnectError("down")

    def fail(*args: object, **row: object) -> None:
        monkeypatch.setattr(app.state.supabase, "select", unreadable)
        raise httpx2.ConnectError("down")

    monkeypatch.setattr(app.state.supabase, "insert", fail)
    assert code(start(api, uuid4())) == (500, "internal")
    monkeypatch.setattr(app.state.supabase, "select", select)
    assert used(address, user) == 300


def test_a_nul_character_is_taken_out(api: TestClient, address: str) -> None:
    session = uuid4()
    start(api, session)
    said = [{"speaker": "user", "zh": "a\0b"}]
    age(address, session)
    assert api.post(f"/talk/sessions/{session}/finish", json={"conversationId": None, "turns": said}).status_code == 200
    assert rows(address, session)[0][3][0]["zh"] == "ab"


def test_an_update_needs_a_filter(address: str) -> None:
    with pytest.raises(ValueError):
        Supabase(URL, KEY, data_api(address)).update("talk_sessions", {"turns": []})


def test_a_call_not_listed_yet_is_still_deleted_later(api: TestClient, address: str, voice: Voice) -> None:
    session = uuid4()
    start(api, session)
    start(api, session)
    voice.held["conv_1"] = ("failed", 0)
    over(address, session)
    assert finish(api, session, spoken=0).status_code == 200
    # conv_2 was in use and is not listed yet: its id is kept, and it is deleted once it is.
    assert left(address, session)[0] == ["conv_2"]
    voice.held["conv_2"] = ("done", 40)
    assert finish(api, session).status_code == 200
    assert left(address, session)[0] == [] and voice.held == {}


def test_a_call_never_listed_is_forgotten_after_a_day(api: TestClient, address: str) -> None:
    session = uuid4()
    start(api, session)
    finish(api, session, spoken=0)
    assert left(address, session)[0] == ["conv_1"]
    age(address, session)
    finish(api, session)
    assert left(address, session)[0] == []


def test_a_finish_and_the_tidying_of_one_talk_at_once_lose_no_length(
    api: TestClient, app: FastAPI, address: str, voice: Voice, monkeypatch: pytest.MonkeyPatch
) -> None:
    session = uuid4()
    start(api, session)
    voice.held["conv_1"] = ("done", 10)
    update = app.state.supabase.update

    def late(table: str, values: dict[str, object], **params: str) -> Any:
        app.state.supabase.rpc(
            "note_talk_call", p_session=str(session), p_conversation="conv_1", p_seconds=40, p_deleted=False
        )
        return update(table, values, **params)

    monkeypatch.setattr(app.state.supabase, "update", late)
    assert code(finish(api, session)) == (503, "provider_unavailable")
    assert rows(address, session)[0][1] is None


def test_the_tidying_touches_only_this_learners_talks(
    app: FastAPI, api: TestClient, address: str, voice: Voice, user: UUID
) -> None:
    other = learner(address, 3)
    install(app, address, voice, other)
    theirs = uuid4()
    start(api, theirs)
    voice.held["conv_1"] = ("done", 30)
    age(address, theirs)
    install(app, address, voice, user)
    start(api, uuid4())
    assert voice.deleted == [] and left(address, theirs)[0] == ["conv_1"]


def test_the_tidying_leaves_an_unfinished_talk_of_today(api: TestClient, address: str, voice: Voice) -> None:
    earlier = uuid4()
    start(api, earlier)
    voice.held["conv_1"] = ("done", 30)
    start(api, uuid4())
    assert voice.deleted == [] and left(address, earlier) == (["conv_1"], {})


def test_deleting_an_account_leaves_other_learners_copies(
    app: FastAPI, api: TestClient, address: str, voice: Voice, user: UUID, monkeypatch: pytest.MonkeyPatch
) -> None:
    other = learner(address, 3)
    install(app, address, voice, other)
    start(api, uuid4())
    install(app, address, voice, user)
    start(api, uuid4())
    monkeypatch.setattr(app.state.supabase, "delete_user", lambda user: None)
    assert api.delete("/account").status_code == 204
    assert voice.deleted == ["conv_2"]


@pytest.mark.parametrize("silent", [True, False])
def test_deleting_an_account_goes_on_after_an_error_and_stops_at_no_answer(
    app: FastAPI, api: TestClient, voice: Voice, monkeypatch: pytest.MonkeyPatch, silent: bool
) -> None:
    session = uuid4()
    start(api, session)
    start(api, session)
    asked: list[str] = []

    def failing(request: httpx2.Request) -> httpx2.Response:
        asked.append(request.url.path)
        if silent:
            raise httpx2.ReadTimeout("late")
        return httpx2.Response(500)

    app.state.elevenlabs = ElevenLabs("el-key", "agent_1", httpx2.MockTransport(failing))
    monkeypatch.setattr(app.state.supabase, "delete_user", lambda user: None)
    # What the answer waits for: the tries after it are not run.
    monkeypatch.setattr(talk, "spawn", lambda work: None)
    assert api.delete("/account").status_code == 204
    assert len(asked) == (1 if silent else 2)


def test_a_talk_that_never_connected_holds_its_seconds_while_its_token_works(
    api: TestClient, address: str, voice: Voice, user: UUID
) -> None:
    first, second = uuid4(), uuid4()
    start(api, first)
    assert code(finish(api, first, spoken=0)) == (503, "provider_unavailable")
    assert used(address, user) == 300
    # The day still has a second call in it.
    assert start(api, second).json()["maxSeconds"] == 300
    refused = start(api, uuid4())
    # Neither "tomorrow" nor a time: the first one's seconds may still come back.
    assert code(refused) == (429, "cap_reached") and "resetsAt" not in refused.json()["error"]
    over(address, first)
    assert finish(api, first, spoken=0).status_code == 200
    assert used(address, user) == 300 and start(api, uuid4()).status_code == 200


# docs/contracts/api.md, Caps.
def test_a_learners_day_is_five_minutes_three_starts_and_three_feedbacks() -> None:
    given_none = Settings(_env_file=None, supabase_url=URL, supabase_secret_key=KEY)
    assert (given_none.cap_talk_seconds, given_none.cap_talk_starts, given_none.cap_talk_feedback) == (300, 3, 3)


# A talk that never connected used the last start and still holds the day's seconds: no talk is left today, and the
# seconds that may come back change nothing about it.
def test_with_no_start_left_the_day_is_over_whatever_is_held(
    app: FastAPI, api: TestClient, address: str, voice: Voice, user: UUID
) -> None:
    install(app, address, voice, user, day=300)
    for _ in range(2):
        session = uuid4()
        start(api, session)
        over(address, session)
        finish(api, session, spoken=0)
    assert start(api, uuid4()).status_code == 200 and used(address, user) == 300
    refused = start(api, uuid4())
    assert code(refused) == (429, "cap_reached") and refused.json()["error"]["resetsAt"]
    assert given(address, user) == 3


def test_the_day_used_up_in_calls_opens_tomorrow(api: TestClient, voice: Voice) -> None:
    for number in (1, 2):
        session = uuid4()
        start(api, session)
        voice.held[f"conv_{number}"] = ("done", 300)
        assert finish(api, session).status_code == 200
    opens = datetime.fromisoformat(start(api, uuid4()).json()["error"]["resetsAt"])
    assert (opens.hour, opens.minute) == (0, 0)


def test_a_start_sent_again_later_gets_no_new_token(api: TestClient, address: str, voice: Voice) -> None:
    session = uuid4()
    start(api, session)
    admin(address, "update talk_sessions set started_at = now() - interval '90 seconds' where id=%s", session)
    assert code(start(api, session)) == (409, "conflict")
    assert voice.issued == ["conv_1"]


def test_a_call_is_waited_for_though_the_finish_fails(
    api: TestClient, app: FastAPI, address: str, voice: Voice, user: UUID, waited: list[float]
) -> None:
    install(app, address, voice, user, claude=Claude("not json"))
    session = uuid4()
    start(api, session)
    voice.held["conv_1"] = ("processing", 30)
    assert finish(api, session, spoken=2).status_code == 503
    assert waited == [talk.LATER[0]] and voice.held == {} and left(address, session)[0] == []


def test_a_request_that_fails_is_tried_again(
    api: TestClient, address: str, voice: Voice, monkeypatch: pytest.MonkeyPatch
) -> None:
    session = uuid4()
    start(api, session)
    voice.held["conv_1"] = ("processing", 30)
    waits: list[float] = []
    monkeypatch.setattr(talk, "pause", waits.append)
    finish(api, session)
    voice.held["conv_1"] = ("done", 30)
    voice.broken["GET"] = 500

    def recovers(seconds: float) -> None:
        waits.append(seconds)
        if seconds == talk.LATER[1]:
            voice.broken.clear()

    waits.clear()
    monkeypatch.setattr(talk, "pause", recovers)
    # Sent again: the talk is settled, and this asks only for the deletion.
    assert finish(api, session).status_code == 200
    assert waits == list(talk.LATER[:2]) and voice.held == {}


def test_a_talk_that_cannot_be_read_once_is_still_waited_for(
    api: TestClient, app: FastAPI, address: str, voice: Voice, monkeypatch: pytest.MonkeyPatch
) -> None:
    session = uuid4()
    start(api, session)
    voice.held["conv_1"] = ("processing", 30)
    select = app.state.supabase.select
    waits: list[float] = []

    def unreadable(table: str, **params: str) -> Any:
        monkeypatch.setattr(app.state.supabase, "select", select)
        raise httpx2.ConnectError("down")

    def pause(seconds: float) -> None:
        waits.append(seconds)
        if len(waits) == 1:
            monkeypatch.setattr(app.state.supabase, "select", unreadable)
        else:
            voice.held["conv_1"] = ("done", 30)

    monkeypatch.setattr(talk, "pause", pause)
    assert finish(api, session).status_code == 200
    assert waits == list(talk.LATER[:2]) and voice.held == {}


def test_one_call_that_fails_does_not_keep_the_others(api: TestClient, address: str, voice: Voice) -> None:
    session = uuid4()
    start(api, session)
    start(api, session)
    voice.held = {"conv_1": ("done", 3), "conv_2": ("done", 3)}
    voice.broken["DELETE conv_1"] = 500
    assert finish(api, session).status_code == 200
    assert left(address, session)[0] == ["conv_1"] and list(voice.held) == ["conv_1"]


def test_a_talk_is_waited_for_once_and_so_many_at_once(
    api: TestClient, voice: Voice, monkeypatch: pytest.MonkeyPatch
) -> None:
    asked: list[Callable[[], None]] = []
    monkeypatch.setattr(talk, "spawn", asked.append)
    sessions = [uuid4(), uuid4()]
    for number, session in enumerate(sessions, 1):
        start(api, session)
        voice.held[f"conv_{number}"] = ("processing", 30)
    for _ in range(3):
        finish(api, sessions[0])
    assert len(asked) == 1
    monkeypatch.setattr(talk, "MOST_WAITERS", 1)
    finish(api, sessions[1])
    assert len(asked) == 1
    # One that has ended leaves its place.
    asked[0]()
    voice.held["conv_2"] = ("processing", 30)
    finish(api, sessions[1])
    assert len(asked) == 2


def test_the_waiting_is_on_a_thread_of_its_own() -> None:
    where: list[int] = []
    done = threading.Event()

    def work() -> None:
        where.append(threading.get_ident())
        done.set()

    talk._spawn(work)
    assert done.wait(5) and where != [threading.get_ident()]


@pytest.mark.parametrize("ready", [True, False])
def test_an_account_deleted_over_a_call_being_processed_waits_for_it(
    api: TestClient,
    app: FastAPI,
    voice: Voice,
    waited: list[float],
    monkeypatch: pytest.MonkeyPatch,
    ready: bool,
) -> None:
    if not ready:
        monkeypatch.setattr(talk, "pause", waited.append)
    start(api, uuid4())
    voice.held["conv_1"] = ("processing", 30)
    monkeypatch.setattr(app.state.supabase, "delete_user", lambda user: None)
    assert api.delete("/account").status_code == 204
    assert list(voice.held) == ([] if ready else ["conv_1"])
    assert waited == list(talk.LATER)[: 1 if ready else None]


def restarted(address: str, voice: Voice, user: UUID, monkeypatch: pytest.MonkeyPatch) -> TestClient:
    """The server anew, as after it slept or was restarted: nothing of what the other held in memory."""
    for name, empty in (("_asked", {}), ("_waiting", set())):
        monkeypatch.setattr(talk, name, empty)
    monkeypatch.setattr(coaching, "_locks", defaultdict(threading.Lock))
    monkeypatch.setattr(coaching, "_failures", defaultdict(int))
    app = create_app(Settings(_env_file=None, supabase_url=URL, supabase_secret_key=KEY))
    install(app, address, voice, user)
    return TestClient(app)


# docs/contracts/api.md, A restart: a talk is held by the database.
def test_a_talk_its_finish_and_its_feedback_survive_a_restart(
    api: TestClient, address: str, voice: Voice, user: UUID, monkeypatch: pytest.MonkeyPatch
) -> None:
    session = uuid4()
    assert start(api, session).status_code == 200
    voice.held["conv_1"] = ("done", 45)
    finished = finish(restarted(address, voice, user, monkeypatch), session, conversation="conv_1").json()
    assert finished["feedback"]["takeaway"] == DRAFT["takeaway"]
    assert used(address, user) == 45
    # Sent again after another restart: the stored feedback, and nothing booked or paid twice.
    again = finish(restarted(address, voice, user, monkeypatch), session, conversation="conv_1").json()
    assert again == finished
    assert used(address, user) == 45
    assert usage(address, user)[("talk_feedback", today())] == 1


# docs/contracts/api.md, Upload limits: the pinyin of a talk's turns has its own limit.
def test_pinyin_is_not_counted_among_a_learners_requests(api: TestClient, user: UUID) -> None:
    assert isinstance(api.app, FastAPI)
    session = uuid4()
    assert start(api, session).status_code == 200
    api.app.state.in_flight[user] = AT_ONCE
    try:
        assert api.post(f"/talk/sessions/{session}/pinyin", json={"text": "你好"}).status_code == 200
        assert start(api, uuid4()).status_code == 503
    finally:
        del api.app.state.in_flight[user]

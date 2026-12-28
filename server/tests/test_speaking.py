"""docs/contracts/api.md, HSK Speaking and rules 3, 4 and 6, against Postgres with the migrations and a stand-in for
ElevenLabs that answers as its API reference says (app/services/elevenlabs.py). No call reaches the real service."""

import asyncio
import logging
from typing import Any
from uuid import UUID

import httpx2
import psycopg
import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient

from app.auth import signed_in
from app.errors import ApiError
from app.main import create_app
from app.routers.speaking import MEASURING, RECORDING_BYTES, recording
from app.services import audio as recordings
from app.services.claude import ClaudeClient
from app.services.elevenlabs import ElevenLabs
from app.services.supabase import Supabase
from app.settings import Settings
from tests.audio import mp4, ogg, webm
from tests.claude import Claude
from tests.conftest import KEY, URL
from tests.test_caps import data_api, learner, today, usage

AUDIO = webm(1.0)
SAID = "我喜欢喝茶"
KEPT = "transcript-7f3a"


def word(text: str, logprob: float = -0.01, kind: str = "word") -> dict[str, Any]:
    return {"text": text, "type": kind, "logprob": logprob, "start": 0.0, "end": 0.1}


class Scribe:
    """ElevenLabs: answers every recording with what a test says, and keeps what it was sent."""

    def __init__(self) -> None:
        self.sent: list[httpx2.Request] = []
        self.deleted: list[str] = []
        self.deletion: int | type[httpx2.TransportError] = 200
        self.answer: httpx2.Response | type[httpx2.TransportError] = httpx2.Response(
            200,
            json={"language_code": "zh", "text": SAID, "words": [word(c) for c in SAID], "transcription_id": KEPT},
        )

    def handle(self, request: httpx2.Request) -> httpx2.Response:
        request.read()
        if request.method == "DELETE":
            self.deleted.append(str(request.url))
            if isinstance(self.deletion, type):
                raise self.deletion("secret detail", request=request)
            return httpx2.Response(self.deletion, json={})
        self.sent.append(request)
        if isinstance(self.answer, type):
            raise self.answer("secret detail", request=request)
        return self.answer


@pytest.fixture
def scribe() -> Scribe:
    return Scribe()


@pytest.fixture
def user(address: str) -> UUID:
    return learner(address, 3)


@pytest.fixture
def api(app: FastAPI, client: TestClient, address: str, scribe: Scribe, user: UUID) -> TestClient:
    app.state.settings = Settings(
        _env_file=None, supabase_url=URL, supabase_secret_key=KEY, speaking_open=True, cap_speaking_transcripts=2
    )
    app.state.supabase = Supabase(URL, KEY, data_api(address))
    app.state.scribe = ElevenLabs("el-key", "", httpx2.MockTransport(scribe.handle))
    app.dependency_overrides[signed_in] = lambda: user
    return client


def send(api: TestClient, audio: bytes = AUDIO, media_type: str = "audio/webm;codecs=opus") -> httpx2.Response:
    return api.post("/speaking/transcribe", content=audio, headers={"content-type": media_type})


def used(address: str, user: UUID) -> int:
    return usage(address, user).get(("speaking_transcripts", today()), 0)


def test_a_recording_becomes_text(api: TestClient, scribe: Scribe, address: str, user: UUID) -> None:
    response = send(api)
    assert response.status_code == 200
    assert response.json() == {"text": SAID, "uncertain": []}
    assert used(address, user) == 1
    (request,) = scribe.sent
    assert str(request.url) == "https://api.elevenlabs.io/v1/speech-to-text"
    assert request.headers["xi-api-key"] == "el-key"
    assert request.headers["content-type"].startswith("multipart/form-data")
    fields = {
        "model_id": "scribe_v3",
        "language_code": "zh",
        "no_verbatim": "false",
        "tag_audio_events": "false",
        "numbers_format": "words",
    }
    for name, value in fields.items():
        assert f'name="{name}"\r\n\r\n{value}\r\n'.encode() in request.content
    assert b'filename="answer.webm"\r\nContent-Type: audio/webm\r\n\r\n' + AUDIO in request.content
    # Longer than the other calls: a recording of 90 s takes its time.
    assert request.extensions["timeout"]["read"] == 90


@pytest.mark.parametrize(
    "spent, status, expected",
    [(1, 200, (429, "cap_reached")), (0, 401, (503, "not_available"))],
    ids=["no-feedback-left-today", "model-not-available"],
)
def test_a_recording_that_could_not_be_reviewed_is_not_paid_for(
    app: FastAPI,
    api: TestClient,
    scribe: Scribe,
    address: str,
    user: UUID,
    spent: int,
    status: int,
    expected: tuple[int, str],
) -> None:
    app.state.settings = app.state.settings.model_copy(update={"app_cap_speaking_feedback": 1})
    claude = Claude()
    claude.status = status
    app.state.claude = ClaudeClient("an-key", httpx2.MockTransport(claude.handle))
    with psycopg.connect(address) as admin:
        admin.execute("delete from public.ai_usage_app")
        admin.execute(
            "insert into public.ai_usage_app (used_on, feature, units)"
            " values ((now() at time zone 'utc')::date,'speaking_feedback',%s)",
            (spent,),
        )
    response = send(api)
    assert (response.status_code, response.json()["error"]["code"]) == expected
    assert (scribe.sent, used(address, user)) == ([], 0)


def test_a_recording_is_measured_beside_the_other_requests(api: TestClient, monkeypatch: pytest.MonkeyPatch) -> None:
    measured: list[int] = []

    def seconds(audio: bytes, media_type: str) -> float:
        # On the event loop, where every other request would wait, a loop is running.
        with pytest.raises(RuntimeError):
            asyncio.get_running_loop()
        measured.append(MEASURING.borrowed_tokens)
        return 1.0

    monkeypatch.setattr(recordings, "seconds", seconds)
    assert send(api).status_code == 200
    assert measured == [1] and MEASURING.total_tokens == 2


def test_the_transcript_is_asked_to_be_deleted(api: TestClient, scribe: Scribe) -> None:
    assert send(api).status_code == 200
    assert scribe.deleted == [f"https://api.elevenlabs.io/v1/speech-to-text/transcripts/{KEPT}"]


@pytest.mark.parametrize(
    "deletion", [401, 404, 422, 500, httpx2.ConnectError, httpx2.ReadTimeout, httpx2.DecodingError]
)
def test_a_deletion_that_fails_costs_the_learner_nothing(
    api: TestClient,
    scribe: Scribe,
    caplog: pytest.LogCaptureFixture,
    deletion: int | type[httpx2.TransportError],
) -> None:
    scribe.deletion = deletion
    with caplog.at_level(logging.DEBUG):
        response = send(api)
    assert response.status_code == 200 and response.json()["text"] == SAID
    # With the status or the kind of failure, to tell them apart.
    told = str(deletion) if isinstance(deletion, int) else deletion.__name__
    assert f"was not deleted: {told}" in caplog.text
    assert KEPT not in caplog.text and SAID not in caplog.text and "secret detail" not in caplog.text


def test_a_transcript_without_an_id_is_noted(api: TestClient, scribe: Scribe, caplog: pytest.LogCaptureFixture) -> None:
    scribe.answer = httpx2.Response(200, json={"text": SAID, "words": []})
    assert send(api).status_code == 200
    assert not scribe.deleted and "was not deleted" in caplog.text


def test_punctuation_and_nul_are_no_unsure_words(api: TestClient, scribe: Scribe) -> None:
    words = [word("雨", -1), word("，", -2), word("伞", -1), word("。", -3), word("\0", -2), word("3", -2)]
    words += [word("放，", -2), word("OK", -2)]
    scribe.answer = httpx2.Response(200, json={"text": "雨，伞。", "words": words})
    assert send(api).json()["uncertain"] == ["雨", "伞", "放OK"]


def test_a_line_lost_in_the_middle_of_sending_is_no_crash(
    app: FastAPI, api: TestClient, scribe: Scribe, address: str, user: UUID, caplog: pytest.LogCaptureFixture
) -> None:
    messages = iter([{"type": "http.request", "body": AUDIO, "more_body": True}, {"type": "http.disconnect"}])
    scope = {
        "type": "http",
        "method": "POST",
        "path": "/speaking/transcribe",
        "query_string": b"",
        "headers": [(b"content-type", b"audio/webm")],
    }

    async def receive() -> Any:
        return next(messages)

    async def reply(message: Any) -> None:
        pass

    with caplog.at_level(logging.DEBUG):
        asyncio.run(app(scope, receive, reply))
    assert not [record for record in caplog.records if record.levelno >= logging.ERROR]
    assert not scribe.sent and used(address, user) == 0


def test_a_key_alone_is_enough_to_transcribe() -> None:
    settings = Settings(_env_file=None, supabase_url=URL, supabase_secret_key=KEY, elevenlabs_api_key="el-key")
    made = create_app(settings).state
    assert made.scribe is not None and made.elevenlabs is None


def test_unsure_words_that_stand_together_are_one(api: TestClient, scribe: Scribe) -> None:
    words = [word("我\0", -2), word("把"), word("雨", -1), word("伞", -0.9), word(" ", -3, "spacing"), word("放", -1.5)]
    words += [word("(cough)", -5, "audio_event"), word("好", -0.69), word("吗", -0.7)]
    scribe.answer = httpx2.Response(200, json={"text": " 我把雨伞\0 ", "words": words})
    assert send(api).json() == {"text": "我把雨伞", "uncertain": ["我", "雨伞", "放", "吗"]}


@pytest.mark.parametrize(
    "audio, media_type",
    [(mp4(), "audio/mp4"), (ogg(), "AUDIO/OGG; codecs=opus"), (ogg(), "audio/ogg ; codecs=opus")],
)
def test_what_a_recorder_makes_is_taken(api: TestClient, audio: bytes, media_type: str) -> None:
    assert send(api, audio, media_type).status_code == 200


@pytest.mark.parametrize(
    "audio, media_type",
    [
        (AUDIO, "application/json"),
        (AUDIO, "multipart/form-data; boundary=x"),
        (AUDIO, ""),
        (b"", "audio/webm"),
        (bytes(RECORDING_BYTES + 1), "audio/webm"),
    ],
)
def test_what_is_no_recording_is_refused_unpaid(
    api: TestClient, scribe: Scribe, address: str, user: UUID, audio: bytes, media_type: str
) -> None:
    response = send(api, audio, media_type)
    assert response.status_code == 422
    assert response.json()["error"]["code"] == "invalid"
    assert not scribe.sent and used(address, user) == 0


def test_a_recording_at_the_limit_is_taken(api: TestClient) -> None:
    audio = webm(90, size=RECORDING_BYTES)
    assert len(audio) == RECORDING_BYTES
    assert send(api, audio).status_code == 200


def test_a_body_over_the_limit_is_not_read_to_its_end() -> None:
    read = 0

    class Endless:
        headers = {"content-type": "audio/webm"}

        async def stream(self) -> Any:
            nonlocal read
            while True:
                read += 1
                yield bytes(100_000)

    with pytest.raises(ApiError):
        asyncio.run(recording(Endless()))  # type: ignore[arg-type]
    assert read == RECORDING_BYTES // 100_000 + 1


def test_without_a_key_nothing_is_reserved(
    app: FastAPI, api: TestClient, scribe: Scribe, address: str, user: UUID
) -> None:
    app.state.scribe = None
    response = send(api)
    assert response.status_code == 503
    assert response.json()["error"]["code"] == "provider_unavailable"
    assert used(address, user) == 0


def test_the_day_has_its_limit(api: TestClient, scribe: Scribe, address: str, user: UUID) -> None:
    assert [send(api).status_code for _ in range(2)] == [200, 200]
    response = send(api)
    assert response.status_code == 429
    assert response.json()["error"]["code"] == "cap_reached"
    assert response.json()["error"]["resetsAt"]
    assert len(scribe.sent) == 2 and used(address, user) == 2


@pytest.mark.parametrize(
    "answer, kept",
    [
        # Surely no work: the unit comes back.
        (httpx2.ConnectError, 0),
        (httpx2.ConnectTimeout, 0),
        (httpx2.Response(401, json={"detail": "secret detail"}), 0),
        (httpx2.Response(500, text="secret detail"), 0),
        (httpx2.Response(200, html="<p>secret detail</p>"), 0),
        # It may have been paid for.
        (httpx2.ReadTimeout, 1),
        (httpx2.RemoteProtocolError, 1),
        (httpx2.Response(200, json={"words": "secret detail"}), 1),
    ],
)
def test_a_failure_keeps_the_unit_only_if_it_may_have_cost(
    api: TestClient,
    scribe: Scribe,
    address: str,
    user: UUID,
    caplog: pytest.LogCaptureFixture,
    answer: httpx2.Response | type[httpx2.TransportError],
    kept: int,
) -> None:
    scribe.answer = answer
    with caplog.at_level(logging.DEBUG):
        response = send(api)
    assert response.status_code == 503
    assert response.json()["error"]["code"] == "provider_unavailable"
    assert used(address, user) == kept
    assert "secret detail" not in caplog.text + response.text


def test_nothing_said_or_recorded_is_logged(api: TestClient, caplog: pytest.LogCaptureFixture) -> None:
    with caplog.at_level(logging.DEBUG):
        assert send(api).status_code == 200
    assert SAID not in caplog.text and AUDIO.decode("latin-1") not in caplog.text


def test_a_stranger_is_refused(app: FastAPI, api: TestClient, scribe: Scribe) -> None:
    app.dependency_overrides.clear()
    assert send(api).status_code == 401
    assert not scribe.sent


def test_the_figure_zero_in_characters_is_a_character(api: TestClient, scribe: Scribe) -> None:
    said = "二〇二六"
    scribe.answer = httpx2.Response(200, json={"text": said, "words": [word(c, -2) for c in said]})
    assert send(api).json()["uncertain"] == [said]


def test_an_answer_that_cannot_be_read_is_still_asked_to_be_deleted(
    api: TestClient, scribe: Scribe, caplog: pytest.LogCaptureFixture
) -> None:
    scribe.answer = httpx2.Response(200, json={"words": "secret detail", "transcription_id": KEPT})
    with caplog.at_level(logging.DEBUG):
        assert send(api).status_code == 503
    assert scribe.deleted == [f"https://api.elevenlabs.io/v1/speech-to-text/transcripts/{KEPT}"]
    assert "could not be read" in caplog.text
    assert KEPT not in caplog.text and "secret detail" not in caplog.text


@pytest.mark.parametrize("status", [401, 402, 429])
def test_a_refusal_is_logged_with_its_status_alone(
    api: TestClient, scribe: Scribe, caplog: pytest.LogCaptureFixture, status: int
) -> None:
    scribe.answer = httpx2.Response(status, json={"detail": "secret detail"})
    with caplog.at_level(logging.DEBUG):
        assert send(api).status_code == 503
    assert f"ElevenLabs refused a transcription {status}" in caplog.text
    assert "secret detail" not in caplog.text


def test_the_deletion_is_asked_after_the_reply(app: FastAPI, api: TestClient, scribe: Scribe) -> None:
    happened: list[str] = []
    handle = scribe.handle

    def noted(request: httpx2.Request) -> httpx2.Response:
        if request.method == "DELETE":
            happened.append("deleted")
        return handle(request)

    app.state.scribe = ElevenLabs("el-key", "", httpx2.MockTransport(noted))

    async def watched(scope: Any, receive: Any, send: Any) -> None:
        async def replying(message: Any) -> None:
            if message["type"] == "http.response.body" and not message.get("more_body"):
                happened.append("replied")
            await send(message)

        await app(scope, receive, replying)

    assert send(TestClient(watched)).status_code == 200
    assert happened == ["replied", "deleted"]


@pytest.mark.parametrize(
    "path, sent",
    [
        ("transcribe", {"content": AUDIO, "headers": {"content-type": "audio/webm"}}),
        ("feedback", {"json": {"level": 3, "setId": "hsk3-1", "answers": []}}),
    ],
)
def test_while_the_section_is_closed_its_routes_are_too(
    app: FastAPI, api: TestClient, scribe: Scribe, address: str, user: UUID, path: str, sent: dict[str, Any]
) -> None:
    app.state.settings = Settings(_env_file=None, supabase_url=URL, supabase_secret_key=KEY)
    response = api.post(f"/speaking/{path}", **sent)
    assert (response.status_code, response.json()["error"]["code"]) == (503, "not_available")
    assert (scribe.sent, used(address, user)) == ([], 0)


@pytest.mark.parametrize(
    "audio, media_type", [(webm(96), "audio/webm"), (ogg(96), "audio/ogg"), (mp4(96, claimed=1), "audio/mp4")]
)
def test_a_recording_longer_than_the_longest_answer_is_refused_unpaid(
    api: TestClient, scribe: Scribe, address: str, user: UUID, audio: bytes, media_type: str
) -> None:
    response = send(api, audio, media_type)
    assert (response.status_code, response.json()["error"]["code"]) == (422, "invalid")
    assert (scribe.sent, used(address, user)) == ([], 0)


def test_a_transcript_deleted_with_a_204_is_no_failure(
    api: TestClient, scribe: Scribe, caplog: pytest.LogCaptureFixture
) -> None:
    scribe.deletion = 204
    assert send(api).status_code == 200
    assert scribe.deleted and "not deleted" not in caplog.text

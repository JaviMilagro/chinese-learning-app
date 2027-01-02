"""app/services/claude.py against the stand-in of tests/claude.py."""

import json
import logging
import time

import httpx2
import pytest
from pydantic import BaseModel

from app.errors import ApiError, Code, ProviderError
from app.main import create_app
from app.services.claude import ClaudeClient, Price, Spent
from app.settings import Settings
from tests.claude import Claude
from tests.conftest import KEY, URL

SAID = "我很喜欢看书。"


class Shape(BaseModel):
    note: str


def client(claude: Claude) -> ClaudeClient:
    return ClaudeClient("an-key", httpx2.MockTransport(claude.handle))


def ask(claude: Claude) -> Shape:
    return client(claude).ask("Read it.", {"text": SAID}, Shape)


def test_the_reply_comes_back_in_its_shape_and_the_text_goes_as_data() -> None:
    claude = Claude('{"note": "good"}')
    assert ask(claude) == Shape(note="good")
    [sent] = claude.sent
    assert (sent["model"], sent["system"]) == ("claude-opus-5-6", "Read it.")
    [message] = sent["messages"]
    assert (message["role"], json.loads(message["content"])) == ("user", {"text": SAID})
    # As written, not as \u escapes, which cost more to read.
    assert SAID in message["content"]
    assert sent["max_tokens"] == 16000
    assert sent["output_config"]["effort"] == "medium"
    schema = sent["output_config"]["format"]["schema"]
    assert (schema["required"], schema["additionalProperties"]) == (["note"], False)
    # A refused request is not run again on another model: the contract names the one.
    assert "fallbacks" not in sent


# The stand-in asks to be tried again in an hour: nothing waits, and nothing is sent twice.
@pytest.mark.parametrize("status", [400, 401, 408, 409, 429, 500, 529])
def test_an_error_status_is_a_provider_error_at_once(
    status: int, caplog: pytest.LogCaptureFixture, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setattr(time, "sleep", lambda seconds: pytest.fail(f"waited {seconds} s"))
    claude = Claude()
    claude.status = status
    with pytest.raises(ProviderError) as raised:
        ask(claude)
    assert len(claude.sent) == 1
    # The status error carries the body it came with.
    assert raised.value.__suppress_context__
    assert "secret detail" not in caplog.text and SAID not in caplog.text


def test_a_slow_model_is_given_90_seconds() -> None:
    assert client(Claude()).client.timeout == 90


def failing(error: type[httpx2.TransportError]) -> tuple[ClaudeClient, list[httpx2.Request]]:
    sent: list[httpx2.Request] = []

    def fail(request: httpx2.Request) -> httpx2.Response:
        sent.append(request)
        raise error("lost", request=request)

    return ClaudeClient("an-key", httpx2.MockTransport(fail)), sent


@pytest.mark.parametrize("error", [httpx2.ConnectError, httpx2.ConnectTimeout, httpx2.PoolTimeout])
def test_no_connection_is_a_provider_error(error: type[httpx2.TransportError]) -> None:
    model, sent = failing(error)
    with pytest.raises(ProviderError):
        model.ask("Read it.", {}, Shape)
    assert len(sent) == 1


@pytest.mark.parametrize(
    "error", [httpx2.ReadTimeout, httpx2.WriteTimeout, httpx2.ReadError, httpx2.RemoteProtocolError]
)
def test_an_answer_that_never_came_keeps_the_unit_and_is_not_asked_again(
    error: type[httpx2.TransportError],
) -> None:
    model, sent = failing(error)
    with pytest.raises(ApiError) as raised:
        model.ask("Read it.", {}, Shape)
    kept(raised)
    assert len(sent) == 1


def kept(raised: pytest.ExceptionInfo[ApiError]) -> None:
    """provider_unavailable that gives nothing back, and drags nothing said along."""
    assert raised.value.code is Code.PROVIDER_UNAVAILABLE
    assert not isinstance(raised.value, ProviderError)
    assert raised.value.__suppress_context__


def answering(response: httpx2.Response) -> ClaudeClient:
    return ClaudeClient("an-key", httpx2.MockTransport(lambda request: response))


def test_a_page_that_is_not_the_models_is_a_provider_error() -> None:
    page = httpx2.Response(200, html="<p>Log in to the network</p>")
    with pytest.raises(ProviderError):
        answering(page).ask("Read it.", {}, Shape)


@pytest.mark.parametrize(
    "body",
    [
        "",
        '{"id":"msg_1",',
        "[]",
        "{}",
        '{"type": "message", "stop_reason": "end_turn", "content": null}',
        '{"type": "message", "stop_reason": "end_turn", "content": []}',
        '{"type": "message", "stop_reason": "end_turn", "content": [null]}',
    ],
)
def test_a_body_that_cannot_be_read_keeps_the_unit(body: str) -> None:
    response = httpx2.Response(200, content=body, headers={"content-type": "application/json"})
    with pytest.raises(ApiError) as raised:
        answering(response).ask("Read it.", {}, Shape)
    kept(raised)


@pytest.mark.parametrize(
    ("stop_reason", "reply"),
    [
        ("refusal", '{"note": "good"}'),
        ("max_tokens", '{"note": "good"}'),
        ("schema_enforcement_failed", '{"note": "good"}'),
        ("end_turn", f'{{"other": "{SAID}"}}'),
        ("end_turn", SAID),
    ],
)
def test_a_reply_that_cannot_be_used_was_paid_for_and_nothing_said_is_logged(
    stop_reason: str, reply: str, caplog: pytest.LogCaptureFixture
) -> None:
    claude = Claude(reply)
    claude.stop_reason = stop_reason
    with caplog.at_level(logging.DEBUG), pytest.raises(ApiError) as raised:
        ask(claude)
    kept(raised)
    assert SAID not in caplog.text


def test_the_library_does_not_log_what_is_sent(caplog: pytest.LogCaptureFixture) -> None:
    logging.getLogger("anthropic").setLevel(logging.DEBUG)
    claude = Claude(f'{{"note": "{SAID}"}}')
    with caplog.at_level(logging.DEBUG):
        ask(claude)
    assert SAID not in caplog.text and "看书" not in caplog.text


@pytest.mark.parametrize(("key", "there"), [("", False), ("an-key", True)])
def test_the_server_has_a_model_only_with_a_key(key: str, there: bool) -> None:
    settings = Settings(_env_file=None, supabase_url=URL, supabase_secret_key=KEY, anthropic_api_key=key)
    assert (create_app(settings).state.claude is not None) is there


def test_the_price_and_what_a_call_reports_as_spent() -> None:
    model = client(Claude('{"note": "good"}'))
    billed: list[Spent] = []
    model.spent = billed.append
    model.ask("Read it.", {}, Shape)
    assert billed == [Spent(1, 0, 1)]
    assert model.price("marking") == Price(input=4.0, cached=0.2, output=20.0)

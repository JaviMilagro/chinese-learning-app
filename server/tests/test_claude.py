"""app/services/claude.py against the stand-in of tests/claude.py."""

import json
import logging

import httpx2
import pytest
from pydantic import BaseModel

from app.errors import ApiError, Code, ProviderError
from app.main import create_app
from app.services.claude import ClaudeClient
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
    assert sent["output_config"]["effort"] == "medium"
    schema = sent["output_config"]["format"]["schema"]
    assert (schema["required"], schema["additionalProperties"]) == (["note"], False)
    # A refused request is not run again on another model: the contract names the one.
    assert "fallbacks" not in sent


@pytest.mark.parametrize(("status", "requests"), [(400, 1), (401, 1), (429, 2), (500, 2), (529, 2)])
def test_a_model_that_did_no_work_is_a_provider_error(
    status: int, requests: int, caplog: pytest.LogCaptureFixture
) -> None:
    claude = Claude()
    claude.status = status
    with pytest.raises(ProviderError):
        ask(claude)
    assert len(claude.sent) == requests
    assert "secret detail" not in caplog.text and SAID not in caplog.text


def test_a_slow_model_is_given_45_seconds() -> None:
    assert client(Claude()).client.timeout == 45


def test_no_connection_is_a_provider_error() -> None:
    def refuse(request: httpx2.Request) -> httpx2.Response:
        raise httpx2.ConnectError("no network", request=request)

    with pytest.raises(ProviderError):
        ClaudeClient("an-key", httpx2.MockTransport(refuse)).ask("Read it.", {}, Shape)


def test_a_page_that_is_not_the_models_is_a_provider_error() -> None:
    page = httpx2.MockTransport(lambda request: httpx2.Response(200, html="<p>Log in to the network</p>"))
    with pytest.raises(ProviderError):
        ClaudeClient("an-key", page).ask("Read it.", {}, Shape)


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
    assert raised.value.code is Code.PROVIDER_UNAVAILABLE
    # A ProviderError would give the units back.
    assert not isinstance(raised.value, ProviderError)
    assert raised.value.__cause__ is None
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

"""app/services/deepseek.py against the stand-in of tests/deepseek.py: docs/contracts/api.md, Which model."""

import asyncio
import json
import logging
import re
import time
from collections.abc import AsyncIterator
from pathlib import Path

import anthropic
import httpx2
import pytest
from pydantic import BaseModel

from app.errors import ApiError, Code, NotAvailable, ProviderError
from app.main import create_app
from app.services import deepseek, mock_marking
from app.services.claude import ClaudeClient, Price, Spent
from app.services.deepseek import DeepSeekClient, model_of
from app.services.feedback import Draft
from app.settings import Settings
from tests.conftest import KEY, URL
from tests.deepseek import DeepSeek

SAID = "我很喜欢看书。"


class Shape(BaseModel):
    note: str


def client(stand: DeepSeek) -> DeepSeekClient:
    return DeepSeekClient("ds-key", transport=httpx2.MockTransport(stand.handle))


def answering(handle: httpx2.MockTransport) -> DeepSeekClient:
    return DeepSeekClient("ds-key", transport=handle)


def ask(model: DeepSeekClient) -> Shape:
    return model.ask("Read it.", {"text": SAID}, Shape)


def kept(raised: pytest.ExceptionInfo[ApiError]) -> None:
    """provider_unavailable that gives nothing back, and drags nothing said along."""
    assert raised.value.code is Code.PROVIDER_UNAVAILABLE
    assert not isinstance(raised.value, ProviderError)
    assert raised.value.__suppress_context__ or raised.value.__context__ is None


def test_the_reply_comes_back_in_its_shape_and_the_text_goes_as_data() -> None:
    stand = DeepSeek('{"note": "good"}')
    assert ask(client(stand)) == Shape(note="good")
    [sent] = stand.sent
    system, user = sent["messages"]
    # The form is told in the prompt, which the API holds the model to nothing of.
    assert system["content"].startswith("Read it.") and "JSON Schema" in system["content"]
    assert json.dumps(Shape.model_json_schema()) in system["content"]
    assert SAID not in system["content"]
    assert (user["role"], json.loads(user["content"])) == ("user", {"text": SAID})
    assert SAID in user["content"]
    assert (sent["model"], sent["response_format"]) == ("deepseek-flash", {"type": "json_object"})
    assert (sent["thinking"], sent["reasoning_effort"], sent["max_tokens"]) == ({"type": "enabled"}, "high", 16000)
    # Nothing that tells one learner from another.
    assert "user_id" not in sent
    assert sent["safety_check"] == {"level": "high"}


def test_marking_has_its_own_model() -> None:
    stand = DeepSeek('{"note": "good"}')
    model = DeepSeekClient("ds-key", "deepseek-flash", "deepseek-v4-pro", httpx2.MockTransport(stand.handle))
    billed: list[Spent] = []
    model.spent = billed.append
    ask(model)
    model.ask("Mark it.", {}, Shape, use="marking")
    assert [sent["model"] for sent in stand.sent] == ["deepseek-flash", "deepseek-v4-pro"]
    assert billed == [Spent(1000, 100, 500)] * 2
    assert billed[0].dollars(model.price("feedback")) == pytest.approx(0.0009006)


# The stand-in asks to be tried again in an hour: nothing waits, and nothing is sent twice.
@pytest.mark.parametrize("status", [400, 422, 429, 500, 503])
def test_an_error_status_is_a_provider_error_at_once(
    status: int, caplog: pytest.LogCaptureFixture, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setattr(time, "sleep", lambda seconds: pytest.fail(f"waited {seconds} s"))
    stand = DeepSeek()
    stand.status = status
    with pytest.raises(ProviderError) as raised:
        ask(client(stand))
    # Nothing of the body is dragged along.
    assert raised.value.code is Code.PROVIDER_UNAVAILABLE and raised.value.__context__ is None
    assert len(stand.sent) == 1
    assert "secret detail" not in caplog.text and SAID not in caplog.text


@pytest.mark.parametrize("status", [401, 402, 403])
def test_an_empty_balance_or_a_refused_key_is_not_available_and_costs_nothing(status: int) -> None:
    stand = DeepSeek()
    stand.status = status
    model = client(stand)
    with pytest.raises(NotAvailable):
        ask(model)
    with pytest.raises(NotAvailable):
        model.check()


def test_a_proxys_page_says_nothing_of_the_balance() -> None:
    page = httpx2.MockTransport(lambda request: httpx2.Response(403, text="<html>"))
    answering(page).check()
    with pytest.raises(ProviderError) as raised:
        ask(answering(page))
    assert raised.value.code is Code.PROVIDER_UNAVAILABLE
    page = httpx2.MockTransport(lambda request: httpx2.Response(200, html="<p>Log in to the network</p>"))
    with pytest.raises(ProviderError):
        ask(answering(page))


def test_the_look_asks_for_the_balance_and_not_the_model() -> None:
    stand = DeepSeek()
    model = client(stand)
    model.check()
    model.check()
    assert (stand.checked, stand.sent) == (1, [])
    stand.available = False
    model.answered = float("-inf")
    with pytest.raises(NotAvailable):
        model.check()


def test_a_look_that_cannot_tell_passes() -> None:
    def hangs(request: httpx2.Request) -> httpx2.Response:
        raise httpx2.ReadTimeout("slow", request=request)

    model = answering(httpx2.MockTransport(hangs))
    model.check()
    assert model.unsure > float("-inf") and model.answered == float("-inf")


@pytest.mark.parametrize("error", [httpx2.ConnectError, httpx2.ConnectTimeout, httpx2.PoolTimeout])
def test_no_connection_is_a_provider_error(error: type[httpx2.TransportError]) -> None:
    def fail(request: httpx2.Request) -> httpx2.Response:
        raise error("lost", request=request)

    with pytest.raises(ProviderError):
        ask(answering(httpx2.MockTransport(fail)))


@pytest.mark.parametrize(
    "error", [httpx2.ReadTimeout, httpx2.WriteTimeout, httpx2.ReadError, httpx2.RemoteProtocolError]
)
def test_an_answer_that_never_came_keeps_the_unit_and_is_not_asked_again(
    error: type[httpx2.TransportError],
) -> None:
    sent: list[httpx2.Request] = []

    def fail(request: httpx2.Request) -> httpx2.Response:
        sent.append(request)
        raise error("lost", request=request)

    with pytest.raises(ApiError) as raised:
        ask(answering(httpx2.MockTransport(fail)))
    kept(raised)
    assert len(sent) == 1


class Waiting(httpx2.AsyncByteStream):
    """The empty lines of a request that waits for its turn, and never gets it, or that then falls silent."""

    def __init__(self, lines: int | None) -> None:
        self.lines = lines

    async def __aiter__(self) -> AsyncIterator[bytes]:
        sent = 0
        while self.lines is None or sent < self.lines:
            sent += 1
            yield b"\n"
            await asyncio.sleep(0.01)
        await asyncio.sleep(3600)


@pytest.mark.parametrize("lines", [None, 0, 3])
def test_the_whole_wait_has_one_limit_silence_included(lines: int | None, monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(deepseek, "TOTAL_SECONDS", 0.2)
    held = httpx2.Response(200, stream=Waiting(lines), headers={"content-type": "application/json"})
    began = time.monotonic()
    with pytest.raises(ApiError) as raised:
        ask(answering(httpx2.MockTransport(lambda request: held)))
    assert time.monotonic() - began < 2
    assert raised.value.code is Code.PROVIDER_UNAVAILABLE and not isinstance(raised.value, ProviderError)


# A reply that comes after the app has given up is paid for and lost. Changing either side's limit breaks this.
def test_the_wait_ends_20_s_before_the_apps_shortest() -> None:
    data = Path(__file__).parents[2] / "app/src/data"
    found = [
        re.search(rf"const {name} = ([0-9_]+);", (data / file).read_text("utf-8"))
        for file, name in (("api.ts", "COACHING_MS"), ("functions.ts", "MARK_LIMIT_MS"))
    ]
    waits = [int(one[1]) for one in found if one]
    assert len(waits) == 2
    assert min(waits) / 1000 - 20 == deepseek.TOTAL_SECONDS


@pytest.mark.parametrize("body", ["", "[]", "{}", '{"choices": []}', '{"choices": [null]}', '{"choices": [{}]}'])
def test_a_body_that_cannot_be_read_keeps_the_unit(body: str) -> None:
    response = httpx2.Response(200, content=body, headers={"content-type": "application/json"})
    with pytest.raises(ApiError) as raised:
        ask(answering(httpx2.MockTransport(lambda request: response)))
    kept(raised)


@pytest.mark.parametrize(
    ("finish_reason", "refusal", "reply"),
    [
        ("length", None, '{"note": "good"}'),
        ("content_filter", None, '{"note": "good"}'),
        ("insufficient_system_resource", None, '{"note": "good"}'),
        ("aborted", None, '{"note": "good"}'),
        ("stop", "I cannot.", '{"note": "good"}'),
    ],
)
def test_a_reply_that_cannot_be_used_was_paid_for_and_is_not_asked_again(
    finish_reason: str, refusal: str | None, reply: str | None, caplog: pytest.LogCaptureFixture
) -> None:
    stand = DeepSeek(reply)
    stand.finish_reason, stand.refusal = finish_reason, refusal
    with caplog.at_level(logging.DEBUG), pytest.raises(ApiError) as raised:
        ask(client(stand))
    kept(raised)
    assert len(stand.sent) == 1
    assert SAID not in caplog.text and "看书" not in caplog.text


# Blank, out of its shape or not JSON, the last brace left off included.
UNUSABLE = [
    "",
    "    ",
    None,
    f'{{"other": "{SAID}"}}',
    f'```json\n{{"note": "{SAID}"}}\n```',
    SAID,
    f'{{"note": "{SAID}"',
]


@pytest.mark.parametrize("reply", UNUSABLE)
def test_a_reply_that_cannot_be_used_is_asked_for_once_more(
    reply: str | None, caplog: pytest.LogCaptureFixture
) -> None:
    stand = DeepSeek(reply)
    model = client(stand)
    billed: list[Spent] = []
    model.spent = billed.append
    with caplog.at_level(logging.DEBUG), pytest.raises(ApiError) as raised:
        ask(model)
    kept(raised)
    # Both calls were paid for, and there is no third.
    assert len(stand.sent) == len(billed) == 2 and stand.sent[0] == stand.sent[1]
    assert SAID not in caplog.text and "看书" not in caplog.text


class InTurn(DeepSeek):
    """Each call answered by the next of these: a reply, an error status, or an exception raised."""

    def __init__(self, *answers: str | int | Exception) -> None:
        super().__init__()
        self.answers = list(answers)

    def handle(self, request: httpx2.Request) -> httpx2.Response:
        answer = self.answers.pop(0)
        if isinstance(answer, Exception):
            self.sent.append({})
            raise answer
        self.reply, self.status = (answer, 200) if isinstance(answer, str) else (None, answer)
        return super().handle(request)


def test_the_second_reply_is_the_one_given() -> None:
    stand = InTurn('{"note": "cut"', '{"note": "good"}')
    assert ask(client(stand)) == Shape(note="good")
    assert len(stand.sent) == 2


# The first call was paid for: whatever becomes of the second, no unit comes back.
@pytest.mark.parametrize(
    ("second", "code"),
    [
        (500, Code.PROVIDER_UNAVAILABLE),
        (402, Code.NOT_AVAILABLE),
        (httpx2.ConnectError("down"), Code.PROVIDER_UNAVAILABLE),
        (httpx2.ReadTimeout("slow"), Code.PROVIDER_UNAVAILABLE),
    ],
)
def test_a_second_call_that_fails_gives_nothing_back(second: int | Exception, code: Code) -> None:
    stand = InTurn("", second)
    with pytest.raises(ApiError) as raised:
        ask(client(stand))
    assert raised.value.code is code and not isinstance(raised.value, ProviderError)
    assert len(stand.sent) == 2


@pytest.mark.parametrize("first", [500, 402, httpx2.ReadTimeout("slow")])
def test_nothing_is_asked_again_after_no_reply(first: int | Exception) -> None:
    stand = InTurn(first)
    with pytest.raises(ApiError):
        ask(client(stand))
    assert len(stand.sent) == 1


def test_the_second_call_has_only_what_is_left_of_the_wait(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(deepseek, "TOTAL_SECONDS", 1.0)
    monkeypatch.setattr(deepseek, "SECOND_SECONDS", 0.05)
    calls: list[int] = []

    def handle(request: httpx2.Request) -> httpx2.Response:
        calls.append(1)
        if len(calls) == 1:
            time.sleep(0.6)
            return DeepSeek("").handle(request)
        return httpx2.Response(200, stream=Waiting(None), headers={"content-type": "application/json"})

    began = time.monotonic()
    with pytest.raises(ApiError):
        ask(answering(httpx2.MockTransport(handle)))
    # 0.4 s were left: a second call with the whole wait would end after 1.6 s.
    assert len(calls) == 2 and time.monotonic() - began < 1.35


def test_with_too_little_of_the_wait_left_nothing_is_asked_again(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(deepseek, "SECOND_SECONDS", deepseek.TOTAL_SECONDS + 1)
    stand = DeepSeek("")
    with pytest.raises(ApiError):
        ask(client(stand))
    assert len(stand.sent) == 1


def test_a_practice_is_thought_over_less_than_a_talk_or_a_marking() -> None:
    stand = DeepSeek('{"note": "good"}')
    model = client(stand)
    for use in ("feedback", "speaking", "marking"):
        model.ask("Read it.", {}, Shape, use=use)
    assert [sent["reasoning_effort"] for sent in stand.sent] == ["high", "low", "high"]
    assert [sent["model"] for sent in stand.sent] == ["deepseek-flash"] * 3


def test_feedback_in_chinese_is_asked_for_once_more() -> None:
    draft = {"takeaway": "你聊得很好。", "grammarUsed": [], "fixes": [], "practicePhrases": [], "words": []}
    good = draft | {"takeaway": "Nice chat."}
    stand = InTurn(json.dumps(draft, ensure_ascii=False), json.dumps(good))
    assert client(stand).ask("Read it.", {}, Draft).takeaway == "Nice chat."
    assert len(stand.sent) == 2


def settings(**given: str) -> Settings:
    return Settings(_env_file=None, supabase_url=URL, supabase_secret_key=KEY, **given)  # type: ignore[arg-type]


BOTH = {"anthropic_api_key": "an-key", "deepseek_api_key": "ds-key"}
VOICE = {"elevenlabs_api_key": "xi", "elevenlabs_voice_id": "v", "elevenlabs_agent_id": "claude-agent"}


def test_the_provider_is_anthropic_unless_said(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.delenv("AI_PROVIDER", raising=False)
    made = create_app(settings(**BOTH, **VOICE, elevenlabs_deepseek_agent_id="other"))
    assert isinstance(made.state.model, ClaudeClient) and made.state.elevenlabs.agent_id == "claude-agent"


def test_with_deepseek_nothing_of_anthropic_is_used(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(anthropic, "Anthropic", lambda **given: pytest.fail("Anthropic's client was made"))
    chosen = settings(**BOTH, **VOICE, ai_provider="deepseek", elevenlabs_deepseek_agent_id="ds-agent")
    made = create_app(chosen)
    assert isinstance(made.state.model, DeepSeekClient) and made.state.elevenlabs.agent_id == "ds-agent"
    assert chosen.open_sections == ["talk", "marking"]


# There is no fallback from one provider to the other: its key or its agent missing closes what needs it.
def test_deepseek_without_its_own_key_or_agent_takes_neither_of_the_others() -> None:
    none = settings(**VOICE, anthropic_api_key="an-key", ai_provider="deepseek")
    assert create_app(none).state.model is None and none.open_sections == []
    no_agent = settings(**BOTH, **VOICE, ai_provider="deepseek")
    assert create_app(no_agent).state.elevenlabs is None and no_agent.open_sections == ["marking"]


@pytest.mark.parametrize("wrong", [{"ai_provider": "claude"}, {"deepseek_model": "deepseek-v4-flash"}])
def test_a_setting_that_names_something_else_stops_the_server(wrong: dict[str, str]) -> None:
    with pytest.raises(ValueError):
        settings(**wrong)


@pytest.mark.parametrize(
    ("given", "asked"),
    [
        ({}, ["deepseek-flash", "deepseek-flash"]),
        ({"deepseek_model": "deepseek-v4-pro"}, ["deepseek-v4-pro", "deepseek-flash"]),
        ({"deepseek_marking_model": "deepseek-v4-pro"}, ["deepseek-flash", "deepseek-v4-pro"]),
    ],
)
def test_the_models_in_the_settings_are_the_ones_asked(given: dict[str, str], asked: list[str]) -> None:
    stand = DeepSeek('{"note": "good"}')
    model = model_of(settings(ai_provider="deepseek", deepseek_api_key="ds-key", **given))
    assert isinstance(model, DeepSeekClient)
    model.transport = httpx2.MockTransport(stand.handle)
    ask(model)
    stand.reply = '{"sentences": []}'
    mock_marking.ask_marks(model, 3, [])
    assert [sent["model"] for sent in stand.sent] == asked


def test_a_balance_that_ran_out_is_seen_by_the_next_look() -> None:
    stand = DeepSeek('{"note": "good"}')
    model = client(stand)
    # It has just answered, so no look would be made.
    ask(model)
    stand.status = 402
    with pytest.raises(NotAvailable):
        ask(model)
    with pytest.raises(NotAvailable):
        model.check()


# https://api-docs.deepseek.com/quick_start/pricing, at peak hours.
def test_the_prices() -> None:
    assert {
        "deepseek-flash": Price(input=0.3, cached=0.006, output=1.2),
        "deepseek-v4-pro": Price(input=1.32, cached=0.044, output=3.96),
    } == deepseek.PRICES


def test_the_client_has_a_time_limit() -> None:
    limits: list[object] = []

    def handle(request: httpx2.Request) -> httpx2.Response:
        limits.append(request.extensions["timeout"])
        return DeepSeek('{"note": "good"}').handle(request)

    ask(answering(httpx2.MockTransport(handle)))
    assert limits == [{"connect": 10, "read": 80, "write": 80, "pool": 80}]


def test_the_last_thing_said_is_to_explain_in_english() -> None:
    stand = DeepSeek('{"note": "good"}')
    ask(client(stand))
    [sent] = stand.sent
    assert sent["messages"][0]["content"].endswith(deepseek.LANGUAGE)
    assert "Write every explanation in English" in deepseek.LANGUAGE

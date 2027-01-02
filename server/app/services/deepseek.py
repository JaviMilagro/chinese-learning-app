"""DeepSeek behind the door of claude.py, over plain HTTP: the model of the server when AI_PROVIDER=deepseek.

https://api-docs.deepseek.com/api/create-chat-completion, /guides/json_mode and /quick_start/error_codes. Its JSON
output promises JSON but no form, and may come back blank, so the form is told in the prompt and checked here. Strict
tool calls would hold a form, but only at a beta address, and a call can be forced only without thinking.
"""

import asyncio
import json
import logging
import time
from typing import Any

import httpx2
from pydantic import BaseModel, ValidationError

from app.errors import ApiError, Code, NotAvailable, ProviderError
from app.services.claude import LOOK_SECONDS, NEVER_SENT, ClaudeClient, ModelClient, Price, Spent, Use
from app.settings import DeepSeekModel, Settings

URL = "https://api.deepseek.com"
# The longest a reply is waited for in all, from the first byte sent: 20 s under the shortest time the app waits for
# its answer (a test ties the two), or a reply paid for would be lost. DeepSeek keeps a request it has not begun open
# with empty lines for up to 10 minutes, so no limit on silence would do.
TOTAL_SECONDS = 80
# A reply that cannot be used is asked for once more only with this much of that wait left, or the second call would be
# paid for and cut off.
SECOND_SECONDS = 30
# How long the model thinks. A practice's feedback took up to 55 s at "high" and 44 s at "low", and found all but a
# few of the same mistakes (2 Jan 2027). A talk's, at "low", now and then explained in Chinese or missed one; marking
# marked lower.
EFFORT: dict[Use, str] = {"feedback": "high", "speaking": "low", "marking": "high"}
CONNECT_SECONDS = 10
# At peak hours, off-peak being half: https://api-docs.deepseek.com/quick_start/pricing
PRICES: dict[DeepSeekModel, Price] = {
    "deepseek-flash": Price(input=0.3, cached=0.006, output=1.2),
    "deepseek-v4-pro": Price(input=1.32, cached=0.044, output=3.96),
}
# The end of every prompt: the prompts themselves are the same for both providers.
FORM = """

Answer with one JSON object and nothing else: no text before or after it and no code fence. It has every field of this
JSON Schema, and is an answer that fits the schema, not the schema itself:
"""
# Said last of all, where this model obeys it best: without it, it now and then explains in Chinese.
LANGUAGE = """

The learner reads English, not Chinese. Write every explanation in English: the takeaway, every note and reason, and
the meanings of words. Only the fields for Chinese, and the words you quote inside an English explanation, are in
Chinese, with their pinyin in round brackets."""

log = logging.getLogger("app")


def _closed(response: httpx2.Response) -> bool:
    """No balance left, or the key refused: asking again fails the same way until the owner acts. Only DeepSeek's own
    answer counts, not a proxy's page.
    """
    if response.status_code not in (401, 402, 403):
        return False
    try:
        return isinstance(response.json()["error"], dict)
    except (ValueError, TypeError, KeyError):
        return False


class _Unusable(ApiError):
    """A reply that came and was paid for, but is blank, cannot be read or is not in its shape: the one fault that is
    worth asking again."""

    def __init__(self) -> None:
        super().__init__(Code.PROVIDER_UNAVAILABLE)


def _own(response: httpx2.Response) -> bool:
    return response.status_code == 200 and "json" in response.headers.get("content-type", "")


class DeepSeekClient(ModelClient):
    def __init__(
        self,
        api_key: str,
        model: DeepSeekModel = "deepseek-flash",
        marking_model: DeepSeekModel = "deepseek-flash",
        transport: httpx2.MockTransport | None = None,
    ) -> None:
        super().__init__()
        self.attempts = 2
        self.models: dict[Use, DeepSeekModel] = {"feedback": model, "speaking": model, "marking": marking_model}
        self.headers = {"authorization": f"Bearer {api_key}"}
        self.transport = transport
        self.client = httpx2.Client(base_url=URL, headers=self.headers, transport=transport)

    def _look(self) -> bool:
        # Costs nothing: https://api-docs.deepseek.com/api/get-user-balance
        response = self.client.get("/user/balance", timeout=LOOK_SECONDS)
        there = response.json()["is_available"] if _own(response) else None
        if there is False or _closed(response):
            log.error("model not available %s", response.status_code)
            raise NotAvailable
        return there is True

    def model_for(self, use: Use) -> str:
        return self.models[use]

    def price(self, use: Use) -> Price:
        return PRICES[self.models[use]]

    def added(self, shape: type[BaseModel]) -> str:
        return FORM + json.dumps(shape.model_json_schema(), ensure_ascii=False) + LANGUAGE

    def ask[Shape: BaseModel](self, system: str, data: object, shape: type[Shape], use: Use = "feedback") -> Shape:
        # Built before the try: a fault in them is ours, not a reply that cannot be read.
        form = self.added(shape)
        body = {
            "model": self.models[use],
            "max_tokens": self.max_tokens,
            "messages": [
                {"role": "system", "content": system + form},
                {"role": "user", "content": json.dumps(data, ensure_ascii=False)},
            ],
            "response_format": {"type": "json_object"},
            "thinking": {"type": "enabled"},
            "reasoning_effort": EFFORT[use],
            # The level DeepSeek asks for where the public is served: https://api-docs.deepseek.com/guides/safety
            "safety_check": {"level": "high"},
        }
        deadline = time.monotonic() + TOTAL_SECONDS
        left: float = TOTAL_SECONDS
        tries = 1
        while True:
            try:
                return self._once(body, shape, left)
            except _Unusable:
                left = deadline - time.monotonic()
                if tries >= self.attempts or left < SECOND_SECONDS:
                    raise
                log.warning("model asked again")
                tries += 1
            except ProviderError as error:
                if tries == 1:
                    raise
                # The first call was paid for, so this one gives no unit back.
                raise ApiError(error.code) from None

    def _once[Shape: BaseModel](self, body: dict[str, Any], shape: type[Shape], seconds: float) -> Shape:
        try:
            # A request's own thread has no event loop. Only one of these can be cut off at a set time, whatever it is
            # doing.
            reply = asyncio.run(asyncio.wait_for(self._post(body), seconds))
            if self.spent:
                self.spent(_spent(reply["usage"]))
            choice = reply["choices"][0]
            # Only "stop" is a whole reply: "length" is cut off, "content_filter" and a refusal are refused, and the
            # others were interrupted.
            if choice["finish_reason"] != "stop" or choice["message"].get("refusal"):
                log.error("model gave no reply %s", choice["finish_reason"])
                raise ApiError(Code.PROVIDER_UNAVAILABLE)
            self.answered = time.monotonic()
            text = choice["message"]["content"] or ""
            # Seen with JSON output: only spaces.
            if not text.strip():
                log.error("model reply blank")
                raise _Unusable
            return shape.model_validate_json(text)
        # None is chained: an error may quote the reply, which may quote the learner.
        except NEVER_SENT as exc:
            log.error("model not reached %s", type(exc).__name__)
            raise ProviderError from None
        except TimeoutError:
            log.error("model reply too slow")
            raise ApiError(Code.PROVIDER_UNAVAILABLE) from None
        except httpx2.HTTPError as exc:
            log.error("model not reached %s", type(exc).__name__)
            raise ApiError(Code.PROVIDER_UNAVAILABLE) from None
        except ValidationError:
            log.error("model reply not in its shape %s", shape.__name__)
            raise _Unusable from None
        # A body that cannot be read, or lacks its content.
        except (ValueError, TypeError, KeyError, IndexError, AttributeError) as exc:
            log.error("model reply not read %s", type(exc).__name__)
            raise _Unusable from None

    async def _post(self, body: dict[str, Any]) -> Any:
        """The reply's JSON. ProviderError for an error status and for a page that is not DeepSeek's."""
        timeout = httpx2.Timeout(TOTAL_SECONDS, connect=CONNECT_SECONDS)
        async with httpx2.AsyncClient(
            base_url=URL, headers=self.headers, timeout=timeout, transport=self.transport
        ) as client:
            response = await client.post("/chat/completions", json=body)
        if not _own(response):
            log.error("model not reached %s", response.status_code)
            if _closed(response):
                self.answered = float("-inf")
                raise NotAvailable
            raise ProviderError
        return response.json()


def _spent(usage: dict[str, Any]) -> Spent:
    return Spent(usage["prompt_cache_miss_tokens"], usage["prompt_cache_hit_tokens"], usage["completion_tokens"])


def model_of(settings: Settings) -> ModelClient | None:
    """The client of the provider in use, or None without its key."""
    key = settings.model_key
    if not key:
        return None
    if settings.ai_provider == "deepseek":
        return DeepSeekClient(key, settings.deepseek_model, settings.deepseek_marking_model)
    return ClaudeClient(key)

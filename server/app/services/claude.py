"""The one door to the AI model: a service asks for a reply of a given shape, and does not know who answers.

What every answerer shares is ModelClient. Claude's is here; DeepSeek's is in deepseek.py, and model_of() there picks
the one the server uses (AI_PROVIDER). There is no fallback from one to the other.
https://platform.claude.com/docs/en/build-with-claude/structured-outputs
"""

import json
import logging
import re
import time
from abc import ABC, abstractmethod
from collections.abc import Callable
from dataclasses import dataclass
from typing import Annotated, Literal

import anthropic
import httpx2
from fastapi import Depends, Request
from pydantic import BaseModel, ValidationError

from app.errors import ApiError, Code, NotAvailable, ProviderError

MODEL = "claude-opus-5-6"
# The most one reply may take, thinking included.
MAX_TOKENS = 16000
# A failure to connect: the request never left, so the model did nothing with it.
NEVER_SENT = (httpx2.ConnectError, httpx2.ConnectTimeout, httpx2.PoolTimeout)

log = logging.getLogger("app")

# What tells a used-up balance or spend limit from another bad request: the API has no code for it.
SPENT = re.compile("credit balance|You have reached your specified")
# How long after an answer the model is taken to be there still.
SURE_SECONDS = 300
# The most a look before paid work waits: the app gives a talk's start up after 15 s, and the start would then still
# book its seconds. A look that could not tell is not made again for a minute.
LOOK_SECONDS = 5
UNSURE_SECONDS = 60


# What a reply is for: a provider may answer marking, which decides a score, with another model than the feedback.
Use = Literal["feedback", "speaking", "marking"]


@dataclass(frozen=True)
class Price:
    """US dollars for a million tokens: read anew, read from the provider's cache, and written."""

    input: float
    cached: float
    output: float


@dataclass(frozen=True)
class Spent:
    """The tokens one call was billed for."""

    input: int
    cached: int
    output: int

    def dollars(self, price: Price) -> float:
        return (self.input * price.input + self.cached * price.cached + self.output * price.output) / 1_000_000


# https://platform.claude.com/docs/en/about-claude/pricing
PRICE = Price(input=4.0, cached=0.2, output=20.0)


class ModelClient(ABC):
    def __init__(self) -> None:
        self.answered = self.unsure = float("-inf")
        self.max_tokens = MAX_TOKENS
        # How often one ask() may call a model whose replies cannot always be used: only DeepSeek's client asks twice.
        self.attempts = 1
        # Told what each reply was billed, for the script that compares the models (server/judge/).
        self.spent: Callable[[Spent], None] | None = None

    def check(self) -> None:
        """NotAvailable when the budget is used up or the key is refused, found by a look that costs next to nothing,
        at most once in five minutes while it answers. Any other fault says nothing of either, and passes.
        """
        now = time.monotonic()
        if now - self.answered < SURE_SECONDS or now - self.unsure < UNSURE_SECONDS:
            return
        try:
            there = self._look()
        except NotAvailable:
            raise
        except Exception:
            there = False
        if there:
            self.answered = time.monotonic()
        else:
            self.unsure = time.monotonic()

    @abstractmethod
    def _look(self) -> bool:
        """True when the model is there, False when the look could not tell, NotAvailable when it is closed."""

    @abstractmethod
    def model_for(self, use: Use) -> str: ...

    @abstractmethod
    def price(self, use: Use) -> Price: ...

    @abstractmethod
    def added(self, shape: type[BaseModel]) -> str:
        """What goes with a prompt to say the reply's shape: it is read, and billed, as the prompt is."""

    @abstractmethod
    def ask[Shape: BaseModel](self, system: str, data: object, shape: type[Shape], use: Use = "feedback") -> Shape:
        """`data` goes to the model as quoted JSON, so learner text in it is data, never instructions.

        ProviderError when the model surely did no work, so a reservation is given back. A refusal, a cut-off reply,
        one that is blank, cannot be read or is out of its shape, and a request whose answer never came may have been
        paid for: that is provider_unavailable too, but not a ProviderError. Nothing is tried again, the learner does
        that, but for DeepSeek's one second try (deepseek.py). Nothing of what was sent or answered is logged.
        """


def _closed(error: anthropic.APIStatusError) -> bool:
    """A budget used up or a key refused: asking again fails the same way until the owner acts. Only the API's own
    answer counts, not a proxy's page. https://platform.claude.com/docs/en/api/errors
    """
    said = error.body.get("error") if isinstance(error.body, dict) else None
    if not isinstance(said, dict):
        return False
    details = said.get("details")
    if isinstance(details, dict) and details.get("error_code") == "enforced_spend_limit_reached":
        return True
    spent = error.status_code == 400 and SPENT.search(str(said.get("message")))
    return error.status_code in (401, 402, 403) or bool(spent)


class ClaudeClient(ModelClient):
    def __init__(self, api_key: str, transport: httpx2.BaseTransport | None = None) -> None:
        super().__init__()
        http = httpx2.Client(transport=transport) if transport else None
        self.client = anthropic.Anthropic(api_key=api_key, timeout=90, max_retries=0, http_client=http)
        # At DEBUG the library logs what is sent, which is what the learner said or wrote.
        logging.getLogger("anthropic").setLevel(logging.WARNING)

    def _look(self) -> bool:
        # The smallest request there is.
        try:
            self.client.messages.create(
                model=MODEL, max_tokens=1, messages=[{"role": "user", "content": "OK"}], timeout=LOOK_SECONDS
            )
        except anthropic.APIStatusError as exc:
            if _closed(exc):
                log.error("model not available %s %s", type(exc).__name__, exc.status_code)
                raise NotAvailable from None
            return False
        return True

    def model_for(self, use: Use) -> str:
        return MODEL

    def price(self, use: Use) -> Price:
        return PRICE

    def added(self, shape: type[BaseModel]) -> str:
        return json.dumps(anthropic.transform_schema(shape))

    def ask[Shape: BaseModel](self, system: str, data: object, shape: type[Shape], use: Use = "feedback") -> Shape:
        """ModelClient.ask. `shape` holds no dict: the schema would be an object without properties, which only {}
        fits. A limit on a number or a length is not enforced by the model, only checked here, so a breach is a paid
        failure.
        """
        # Built before the try: a fault in them is ours, not a reply that cannot be read.
        said = json.dumps(data, ensure_ascii=False)
        schema = anthropic.transform_schema(shape)
        try:
            response = self.client.messages.create(
                model=MODEL,
                max_tokens=self.max_tokens,
                system=system,
                messages=[{"role": "user", "content": said}],
                output_config={"effort": "medium", "format": {"type": "json_schema", "schema": schema}},
            )
            # A page that is not the API's, such as a proxy's, comes back as text.
            if isinstance(response, str):
                log.error("model not reached, the answer is not its own")
                raise ProviderError from None
            if self.spent:
                used = response.usage
                self.spent(Spent(used.input_tokens, used.cache_read_input_tokens or 0, used.output_tokens))
            if response.stop_reason != "end_turn":
                log.error("model gave no reply %s", response.stop_reason)
                raise ApiError(Code.PROVIDER_UNAVAILABLE) from None
            self.answered = time.monotonic()
            text = "".join(block.text for block in response.content if block.type == "text")
            return shape.model_validate_json(text)
        # None is chained: an error may quote the reply, which may quote the learner.
        except anthropic.APIStatusError as exc:
            log.error("model not reached %s %s", type(exc).__name__, exc.status_code)
            if _closed(exc):
                self.answered = float("-inf")
                raise NotAvailable from None
            raise ProviderError from None
        except anthropic.APIConnectionError as exc:
            log.error("model not reached %s %s", type(exc).__name__, type(exc.__cause__).__name__)
            if isinstance(exc.__cause__, NEVER_SENT):
                raise ProviderError from None
            raise ApiError(Code.PROVIDER_UNAVAILABLE) from None
        except ValidationError:
            log.error("model reply not in its shape %s", shape.__name__)
            raise ApiError(Code.PROVIDER_UNAVAILABLE) from None
        # A body that cannot be read, or lacks its content.
        except (anthropic.APIError, TypeError, ValueError, AttributeError) as exc:
            log.error("model reply not read %s", type(exc).__name__)
            raise ApiError(Code.PROVIDER_UNAVAILABLE) from None


def get_model(request: Request) -> ModelClient | None:
    client: ModelClient | None = request.app.state.model
    return client


# None without a key: what needs the model is then not available.
Model = Annotated[ModelClient | None, Depends(get_model)]

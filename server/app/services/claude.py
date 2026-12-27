"""Claude, the one client of the AI model: a service asks it for a reply of a given shape.

https://platform.claude.com/docs/en/build-with-claude/structured-outputs
"""

import json
import logging
from typing import Annotated

import anthropic
import httpx2
from anthropic.types import Message
from fastapi import Depends, Request
from pydantic import BaseModel, ValidationError

from app.errors import ApiError, Code, ProviderError

MODEL = "claude-opus-5-6"

log = logging.getLogger("app")


class ClaudeClient:
    def __init__(self, api_key: str, transport: httpx2.BaseTransport | None = None) -> None:
        http = httpx2.Client(transport=transport) if transport else None
        self.client = anthropic.Anthropic(api_key=api_key, timeout=45, max_retries=1, http_client=http)
        # At DEBUG the library logs what is sent, which is what the learner said or wrote.
        logging.getLogger("anthropic").setLevel(logging.WARNING)

    def ask[Shape: BaseModel](self, system: str, data: object, shape: type[Shape]) -> Shape:
        """`data` goes to the model as quoted JSON, so learner text in it is data, never instructions.

        ProviderError when the model did not do the work, so a reservation is given back. A refusal, a cut-off reply
        or one out of its shape was paid for: it is provider_unavailable too, but not a ProviderError. Nothing of
        what was sent or answered is logged.
        """
        try:
            response = self.client.messages.create(
                model=MODEL,
                max_tokens=16000,
                system=system,
                messages=[{"role": "user", "content": json.dumps(data, ensure_ascii=False)}],
                output_config={
                    "effort": "medium",
                    "format": {"type": "json_schema", "schema": anthropic.transform_schema(shape)},
                },
            )
        except anthropic.APIError as exc:
            log.error("model not reached %s %s", type(exc).__name__, getattr(exc, "status_code", ""))
            raise ProviderError from None
        # A page that is not the API's, such as a proxy's, comes back as text.
        if not isinstance(response, Message):
            log.error("model not reached, the answer is not its own")
            raise ProviderError
        if response.stop_reason != "end_turn":
            log.error("model gave no reply %s", response.stop_reason)
            raise ApiError(Code.PROVIDER_UNAVAILABLE)
        try:
            return shape.model_validate_json("".join(block.text for block in response.content if block.type == "text"))
        except ValidationError:
            # Not chained: the error quotes the reply, which may quote the learner.
            log.error("model reply not in its shape %s", shape.__name__)
            raise ApiError(Code.PROVIDER_UNAVAILABLE) from None


def get_claude(request: Request) -> ClaudeClient | None:
    client: ClaudeClient | None = request.app.state.claude
    return client


# None without a key: what needs the model is then not available.
Claude = Annotated[ClaudeClient | None, Depends(get_claude)]

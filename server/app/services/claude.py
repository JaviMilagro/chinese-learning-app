"""Claude, the one client of the AI model: a service asks it for a reply of a given shape.

https://platform.claude.com/docs/en/build-with-claude/structured-outputs
"""

import json
import logging
from typing import Annotated

import anthropic
import httpx2
from fastapi import Depends, Request
from pydantic import BaseModel, ValidationError

from app.errors import ApiError, Code, ProviderError

MODEL = "claude-opus-5-6"
# A failure to connect: the request never left, so the model did nothing with it.
NEVER_SENT = (httpx2.ConnectError, httpx2.ConnectTimeout, httpx2.PoolTimeout)

log = logging.getLogger("app")


class ClaudeClient:
    def __init__(self, api_key: str, transport: httpx2.BaseTransport | None = None) -> None:
        http = httpx2.Client(transport=transport) if transport else None
        self.client = anthropic.Anthropic(api_key=api_key, timeout=90, max_retries=0, http_client=http)
        # At DEBUG the library logs what is sent, which is what the learner said or wrote.
        logging.getLogger("anthropic").setLevel(logging.WARNING)

    def ask[Shape: BaseModel](self, system: str, data: object, shape: type[Shape]) -> Shape:
        """`data` goes to the model as quoted JSON, so learner text in it is data, never instructions.

        ProviderError when the model surely did no work, so a reservation is given back. A refusal, a cut-off reply,
        one that cannot be read or is out of its shape, and a request whose answer never came may have been paid for:
        that is provider_unavailable too, but not a ProviderError. Nothing is tried again, the learner does that.
        Nothing of what was sent or answered is logged.

        `shape` holds no dict: the schema would be an object without properties, which only {} fits. A limit on a
        number or a length is not enforced by the model, only checked here, so a breach is a paid failure.
        """
        # Built before the try: a fault in them is ours, not a reply that cannot be read.
        said = json.dumps(data, ensure_ascii=False)
        schema = anthropic.transform_schema(shape)
        try:
            response = self.client.messages.create(
                model=MODEL,
                max_tokens=16000,
                system=system,
                messages=[{"role": "user", "content": said}],
                output_config={"effort": "medium", "format": {"type": "json_schema", "schema": schema}},
            )
            # A page that is not the API's, such as a proxy's, comes back as text.
            if isinstance(response, str):
                log.error("model not reached, the answer is not its own")
                raise ProviderError from None
            if response.stop_reason != "end_turn":
                log.error("model gave no reply %s", response.stop_reason)
                raise ApiError(Code.PROVIDER_UNAVAILABLE) from None
            text = "".join(block.text for block in response.content if block.type == "text")
            return shape.model_validate_json(text)
        # None is chained: an error may quote the reply, which may quote the learner.
        except anthropic.APIStatusError as exc:
            log.error("model not reached %s %s", type(exc).__name__, exc.status_code)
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


def get_claude(request: Request) -> ClaudeClient | None:
    client: ClaudeClient | None = request.app.state.claude
    return client


# None without a key: what needs the model is then not available.
Claude = Annotated[ClaudeClient | None, Depends(get_claude)]

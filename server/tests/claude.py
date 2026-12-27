"""A stand-in for Claude's Messages API, answering as anthropic's own types say. No call reaches the real service."""

import json
from typing import Any

import httpx2
from anthropic.types.beta import BetaMessage

DRAFT: dict[str, Any] = {
    "takeaway": "You kept the chat going.",
    "grammarUsed": [],
    "fixes": [],
    "practicePhrases": [],
    "words": [],
}


class Claude:
    def __init__(self) -> None:
        self.sent: list[dict[str, Any]] = []
        self.reply: str = json.dumps(DRAFT)
        self.stop_reason = "end_turn"
        # The status answered instead of a message.
        self.status = 200

    def handle(self, request: httpx2.Request) -> httpx2.Response:
        assert (request.url.host, request.url.path) == ("api.anthropic.com", "/v1/messages")
        assert request.headers["x-api-key"] == "an-key"
        self.sent.append(json.loads(request.content) | {"beta": request.headers["anthropic-beta"]})
        if self.status != 200:
            error = {"type": "error", "error": {"type": "api_error", "message": "secret detail"}}
            return httpx2.Response(self.status, json=error, headers={"retry-after": "0"})
        message = BetaMessage.model_validate(
            {
                "id": "msg_1",
                "type": "message",
                "role": "assistant",
                "model": "claude-opus-5-6",
                "content": [{"type": "text", "text": self.reply}],
                "stop_reason": self.stop_reason,
                "usage": {"input_tokens": 1, "output_tokens": 1},
            }
        )
        return httpx2.Response(200, json=message.model_dump(mode="json"))

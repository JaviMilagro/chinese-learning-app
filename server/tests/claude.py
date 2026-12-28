"""A stand-in for Claude's Messages API, answering as anthropic's own types say. No call reaches the real service.

https://platform.claude.com/docs/en/api/messages/create
"""

import json
from typing import Any

import httpx2
from anthropic.types import Message


class Claude:
    def __init__(self, reply: str = "{}") -> None:
        self.sent: list[dict[str, Any]] = []
        # The requests of one token that only ask whether the model is there (ClaudeClient.check).
        self.checked: list[dict[str, Any]] = []
        self.reply = reply
        self.stop_reason = "end_turn"
        # The status answered instead of a message.
        self.status = 200

    def handle(self, request: httpx2.Request) -> httpx2.Response:
        assert (request.url.host, request.url.path) == ("api.anthropic.com", "/v1/messages")
        assert request.headers["authorization"] == "Bearer an-key"
        asked = json.loads(request.content)
        (self.checked if asked["max_tokens"] == 1 else self.sent).append(asked)
        if self.status != 200:
            error = {"type": "error", "error": {"type": "api_error", "message": "secret detail"}}
            return httpx2.Response(self.status, json=error, headers={"retry-after": "3600"})
        message = Message.model_validate(
            {
                "id": "msg_1",
                "type": "message",
                "role": "assistant",
                "model": "claude-opus-5-6",
                # Thinking is always on for this model, so a reply starts with it.
                "content": [
                    {"type": "thinking", "thinking": "", "signature": "sig"},
                    {"type": "text", "text": self.reply},
                ],
                "stop_reason": self.stop_reason,
                "usage": {"input_tokens": 1, "output_tokens": 1},
            }
        )
        return httpx2.Response(200, json=message.model_dump(mode="json"))

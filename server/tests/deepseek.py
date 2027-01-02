"""A stand-in for DeepSeek's API, answering as its reference says. No call reaches the real service.

https://api-docs.deepseek.com/api/create-chat-completion and /api/get-user-balance
"""

import json
from typing import Any

import httpx2


class DeepSeek:
    def __init__(self, reply: str | None = "{}") -> None:
        self.sent: list[dict[str, Any]] = []
        # How often the balance was asked for.
        self.checked = 0
        self.reply = reply
        self.finish_reason = "stop"
        self.refusal: str | None = None
        self.available = True
        # The status answered instead of a reply.
        self.status = 200

    def handle(self, request: httpx2.Request) -> httpx2.Response:
        assert request.url.host == "api.deepseek.com"
        assert request.headers["authorization"] == "Bearer ds-key"
        if request.url.path == "/user/balance":
            self.checked += 1
        else:
            assert request.url.path == "/chat/completions"
            self.sent.append(json.loads(request.content))
        if self.status != 200:
            error = {"message": "secret detail", "type": "unknown_error", "param": None, "code": "x"}
            return httpx2.Response(self.status, json={"error": error}, headers={"retry-after": "3600"})
        if request.url.path == "/user/balance":
            return httpx2.Response(200, json={"is_available": self.available, "balance_infos": []})
        message = {"role": "assistant", "content": self.reply, "reasoning_content": "hm", "refusal": self.refusal}
        usage = {"prompt_cache_hit_tokens": 100, "prompt_cache_miss_tokens": 1000, "completion_tokens": 500}
        body = {"choices": [{"index": 0, "message": message, "finish_reason": self.finish_reason}], "usage": usage}
        # Empty lines come first while a request waits for its turn.
        return httpx2.Response(200, content="\n\n" + json.dumps(body), headers={"content-type": "application/json"})

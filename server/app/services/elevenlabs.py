"""The calls to ElevenLabs for Talk To Me, made from its API reference:
https://elevenlabs.io/docs/eleven-agents/api-reference/conversations/get-webrtc-token
https://elevenlabs.io/docs/eleven-agents/api-reference/conversations/get
https://elevenlabs.io/docs/eleven-agents/api-reference/conversations/delete

No call has been made to the real service: the tests answer as the reference says.
"""

from typing import Annotated, Any
from urllib.parse import quote

import httpx2
from fastapi import Depends, Request
from pydantic import BaseModel, ValidationError

from app.errors import ProviderError

URL = "https://api.elevenlabs.io/v1/convai/"


class NoAnswer(ProviderError):
    """ElevenLabs did not answer at all, or not in time."""


class Token(BaseModel):
    token: str
    conversation_id: str


class _Metadata(BaseModel):
    call_duration_secs: int


class Conversation(BaseModel):
    status: str
    metadata: _Metadata


class ElevenLabs:
    """Every failure is a ProviderError: the caller can try again, and nothing was done that it must pay for."""

    def __init__(self, api_key: str, agent_id: str, transport: httpx2.BaseTransport | None = None) -> None:
        self.agent_id = agent_id
        self.client = httpx2.Client(base_url=URL, headers={"xi-api-key": api_key}, timeout=8, transport=transport)

    def token(self) -> Token:
        """Lets the app start one call, and says which id that call will have."""
        response = self._send("GET", "conversation/token", params={"agent_id": self.agent_id})
        return _read(Token, response)

    def conversation(self, conversation_id: str) -> Conversation | None:
        """What became of a call, or None when there was none."""
        response = self._send("GET", _path(conversation_id), missing=True)
        return None if response.status_code == 404 else _read(Conversation, response)

    def delete(self, conversation_id: str) -> bool:
        """False when there was no such call to delete."""
        return self._send("DELETE", _path(conversation_id), missing=True).status_code != 404

    def _send(self, method: str, path: str, missing: bool = False, **kwargs: Any) -> httpx2.Response:
        try:
            response = self.client.request(method, path, **kwargs)
        except httpx2.TransportError:
            raise NoAnswer from None
        if response.status_code != 200 and not (missing and response.status_code == 404):
            raise ProviderError
        return response


def _path(conversation_id: str) -> str:
    return f"conversations/{quote(conversation_id, safe='')}"


def _read[Model: BaseModel](model: type[Model], response: httpx2.Response) -> Model:
    try:
        return model.model_validate_json(response.content)
    except ValidationError:
        # Its message would quote the answer, which holds what was said.
        raise ProviderError from None


def get_voice(request: Request) -> ElevenLabs | None:
    voice: ElevenLabs | None = request.app.state.elevenlabs
    return voice


Voice = Annotated[ElevenLabs | None, Depends(get_voice)]

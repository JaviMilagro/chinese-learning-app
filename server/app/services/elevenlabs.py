"""The calls to ElevenLabs, made from its API reference. Talk To Me's:
https://elevenlabs.io/docs/eleven-agents/api-reference/conversations/get-webrtc-token
https://elevenlabs.io/docs/eleven-agents/api-reference/conversations/get
https://elevenlabs.io/docs/eleven-agents/api-reference/conversations/delete
HSK Speaking's, with the model Scribe v3:
https://elevenlabs.io/docs/api-reference/speech-to-text/convert
https://elevenlabs.io/docs/api-reference/speech-to-text/delete

The real service was first called on 27 Dec 2026. The tests answer as it did then, and as the reference says where
it was not seen.
"""

import logging
from typing import Annotated, Any
from urllib.parse import quote

import httpx2
from fastapi import Depends, Request
from pydantic import BaseModel, ValidationError

from app.errors import ApiError, Code, NotAvailable, ProviderError
from app.services.claude import NEVER_SENT

log = logging.getLogger("app")
# The library logs each address it calls, and an address here ends in the id of a conversation or a transcript.
logging.getLogger("httpx2").setLevel(logging.WARNING)

URL = "https://api.elevenlabs.io/v1/convai/"
SPEECH_TO_TEXT = "https://api.elevenlabs.io/v1/speech-to-text"
# Fillers, false starts and mistakes stay as they were said; numbers are written in characters, as the content is.
TRANSCRIPTION = {
    "model_id": "scribe_v3",
    "language_code": "zh",
    "no_verbatim": "false",
    "tag_audio_events": "false",
    "numbers_format": "words",
}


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


class HeardWord(BaseModel):
    text: str
    type: str
    logprob: float


class _Kept(BaseModel):
    transcription_id: str | None = None


class Transcript(BaseModel):
    text: str
    words: list[HeardWord]
    # What ElevenLabs keeps this transcript under. Its reference lets the reply go without one.
    transcription_id: str | None = None


class ElevenLabs:
    """Every failure of a call of Talk To Me is a ProviderError: the caller can try again, and nothing was done that it
    must pay for. A transcription is paid for, so it has failures of its own."""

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

    def transcribe(self, audio: bytes, media_type: str) -> Transcript:
        """What was said. ProviderError when no work was surely done; a request whose answer never came, or one that
        cannot be read, may have been paid for, and is provider_unavailable but not that (api.md, rule 4).

        The audio is sent from memory and nothing of it or of the answer is logged.
        """
        name = f"answer.{media_type.partition('/')[2]}"
        try:
            response = self.client.post(
                SPEECH_TO_TEXT, data=TRANSCRIPTION, files={"file": (name, audio, media_type)}, timeout=90
            )
        # None is chained: an error may quote the answer, which holds what was said.
        except NEVER_SENT:
            raise ProviderError from None
        except httpx2.HTTPError:
            raise ApiError(Code.PROVIDER_UNAVAILABLE) from None
        # An error status, or a page that is not the API's, such as a proxy's.
        ours = response.headers.get("content-type", "").startswith("application/json")
        if response.status_code != 200 or not ours:
            log.warning("ElevenLabs refused a transcription %s", response.status_code)
            raise NotAvailable if _closed(response) else ProviderError
        try:
            return Transcript.model_validate_json(response.content)
        except ValidationError:
            log.warning("a transcription of ElevenLabs could not be read")
            # It may still be kept there: its id is read on its own.
            try:
                kept = _Kept.model_validate_json(response.content)
            except ValidationError:
                kept = _Kept()
            self.forget(kept.transcription_id)
            raise ApiError(Code.PROVIDER_UNAVAILABLE) from None

    def forget(self, transcription_id: str | None) -> None:
        """Asks ElevenLabs to delete the transcript it keeps of a recording. It never fails the caller, who has the
        text: what could not be deleted is logged, without its id."""
        if not transcription_id:
            log.warning("a transcript at ElevenLabs was not deleted: it has no id")
            return
        try:
            response = self.client.delete(f"{SPEECH_TO_TEXT}/transcripts/{quote(transcription_id, safe='')}")
        # An answer that cannot be decoded too. Its message is not logged: it may quote the address.
        except httpx2.HTTPError as exc:
            log.warning("a transcript at ElevenLabs was not deleted: %s", type(exc).__name__)
            return
        # The id has just come from the service, so a 404 means it was not deleted.
        if not response.is_success:
            log.warning("a transcript at ElevenLabs was not deleted: %s", response.status_code)

    def _send(self, method: str, path: str, missing: bool = False, **kwargs: Any) -> httpx2.Response:
        try:
            response = self.client.request(method, path, **kwargs)
        except httpx2.TransportError:
            raise NoAnswer from None
        # A deletion is answered 204, with nothing.
        if not response.is_success and not (missing and response.status_code == 404):
            raise NotAvailable if _closed(response) else ProviderError
        return response


def _closed(response: httpx2.Response) -> bool:
    """Credits used up or our key refused, in the API's own words and not a proxy's page. An older answer for used-up
    credits is a 401 with the status quota_exceeded. https://elevenlabs.io/docs/eleven-api/resources/errors
    """
    try:
        detail = response.json()["detail"]
    except (ValueError, KeyError, TypeError):
        return False
    if not isinstance(detail, dict):
        return False
    spent = {"quota_exceeded", "insufficient_credits"} & {str(detail.get("status")), str(detail.get("code"))}
    return response.status_code in (401, 402, 403) or bool(spent)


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


def get_scribe(request: Request) -> ElevenLabs | None:
    scribe: ElevenLabs | None = request.app.state.scribe
    return scribe


# The same service, which needs no agent.
Scribe = Annotated[ElevenLabs | None, Depends(get_scribe)]

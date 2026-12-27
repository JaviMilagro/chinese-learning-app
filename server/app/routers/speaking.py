"""POST /speaking/transcribe (docs/contracts/api.md, HSK Speaking).

The recording is the body itself, held in memory and nowhere else: a multipart upload would be spooled to disk.
"""

from typing import Annotated, NamedTuple

from fastapi import APIRouter, Depends, Request
from pydantic import BaseModel

from app.auth import UserId
from app.errors import ApiError, Code, ProviderError
from app.services.caps import Feature, reserved
from app.services.elevenlabs import Scribe
from app.services.speaking import uncertain
from app.services.supabase import Database
from app.settings import AppSettings

router = APIRouter()

# Far over the longest answer, 90 s of speech.
RECORDING_BYTES = 1_000_000
# What a browser's recorder makes.
RECORDING_TYPES = ("audio/webm", "audio/mp4", "audio/ogg")


class Recording(NamedTuple):
    audio: bytes
    media_type: str


async def recording(request: Request) -> Recording:
    """The body, read no further than the limit, so that a big one is never held whole."""
    media_type = request.headers.get("content-type", "").partition(";")[0].strip().lower()
    if media_type not in RECORDING_TYPES:
        raise ApiError(Code.INVALID)
    audio = bytearray()
    async for chunk in request.stream():
        if len(audio) + len(chunk) > RECORDING_BYTES:
            raise ApiError(Code.INVALID)
        audio += chunk
    if not audio:
        raise ApiError(Code.INVALID)
    return Recording(bytes(audio), media_type)


class Transcription(BaseModel):
    text: str
    # The words the recognition was not sure of.
    uncertain: list[str]


@router.post("/speaking/transcribe")
def transcribe(
    body: Annotated[Recording, Depends(recording)], user: UserId, db: Database, settings: AppSettings, scribe: Scribe
) -> Transcription:
    if scribe is None:
        raise ProviderError
    with reserved(db, settings, user, Feature.SPEAKING_TRANSCRIPTS, 1):
        heard = scribe.transcribe(body.audio, body.media_type)
    # The database and the model take no NUL character, and the app sends this text back for feedback.
    return Transcription(text=heard.text.replace("\0", "").strip(), uncertain=uncertain(heard.words))

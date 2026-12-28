"""POST /speaking/transcribe and /speaking/feedback (docs/contracts/api.md, HSK Speaking).

The recording is the body itself, held in memory and nowhere else: a multipart upload would be spooled to disk.
"""

from typing import Annotated, NamedTuple

import anyio
from fastapi import APIRouter, BackgroundTasks, Depends, Request
from pydantic import BaseModel, Field
from starlette.requests import ClientDisconnect

from app.auth import UserId
from app.errors import ApiError, Code, NotAvailable, ProviderError
from app.services import audio as recordings
from app.services import speaking_feedback
from app.services.caps import Feature, check_app_room, reserved
from app.services.claude import Claude
from app.services.elevenlabs import Scribe
from app.services.speaking import uncertain
from app.services.supabase import Database
from app.settings import AppSettings


def opened(user: UserId, settings: AppSettings) -> None:
    """While HSK Speaking is closed, its routes are too: before a byte of the body is read."""
    if not settings.speaking_open:
        raise NotAvailable


router = APIRouter(dependencies=[Depends(opened)])

# The longest answer, 90 s at the 32,000 bits a second the app records at, is about 360,000 bytes.
RECORDING_BYTES = 1_000_000
# The longest answer a part asks for is 90 s (docs/test-me-speaking.md), with a little room for a recorder that stops
# late. The transcription is paid by the second.
RECORDING_SECONDS = 95
# What a browser's recorder makes.
RECORDING_TYPES = ("audio/webm", "audio/mp4", "audio/ogg")
# The most recordings measured at once. Each is measured on a thread, so that no other request waits for it.
MEASURING = anyio.CapacityLimiter(2)


class Recording(NamedTuple):
    audio: bytes
    media_type: str


async def recording(request: Request) -> Recording:
    """The body, read no further than the limit, so that a big one is never held whole."""
    media_type = request.headers.get("content-type", "").partition(";")[0].strip().lower()
    if media_type not in RECORDING_TYPES:
        raise ApiError(Code.INVALID)
    audio = bytearray()
    try:
        async for chunk in request.stream():
            if len(audio) + len(chunk) > RECORDING_BYTES:
                raise ApiError(Code.INVALID)
            audio += chunk
    except ClientDisconnect:
        # The line was lost in the middle of sending: nothing went wrong here, and nobody reads the answer.
        raise ApiError(Code.INVALID) from None
    try:
        length = await anyio.to_thread.run_sync(recordings.seconds, bytes(audio), media_type, limiter=MEASURING)
    except ValueError:
        raise ApiError(Code.INVALID) from None
    if length > RECORDING_SECONDS:
        raise ApiError(Code.INVALID)
    return Recording(bytes(audio), media_type)


class Transcription(BaseModel):
    text: str
    # The words the recognition was not sure of.
    uncertain: list[str]


@router.post(
    "/speaking/transcribe",
    # The body is read from the request, so it is named here for the app's types.
    openapi_extra={
        "requestBody": {
            "required": True,
            "content": {
                media_type: {"schema": {"type": "string", "contentMediaType": "application/octet-stream"}}
                for media_type in RECORDING_TYPES
            },
        }
    },
)
def transcribe(
    body: Annotated[Recording, Depends(recording)],
    user: UserId,
    db: Database,
    settings: AppSettings,
    scribe: Scribe,
    claude: Claude,
    afterwards: BackgroundTasks,
) -> Transcription:
    if scribe is None:
        raise ProviderError
    # An answer is worth paying for only if its feedback can be made, today and at all.
    check_app_room(db, settings, Feature.SPEAKING_FEEDBACK)
    if claude is not None:
        claude.check()
    with reserved(db, settings, user, Feature.SPEAKING_TRANSCRIPTS, 1):
        heard = scribe.transcribe(body.audio, body.media_type)
    # After the reply, so that the learner does not wait for it.
    afterwards.add_task(scribe.forget, heard.transcription_id)
    # The database and the model take no NUL character, and the app sends this text back for feedback.
    return Transcription(text=heard.text.replace("\0", "").strip(), uncertain=uncertain(heard.words))


class SpeakingAttempt(BaseModel):
    level: int = Field(ge=1, le=7)
    # Never a path. HSK 3 sets only: the higher levels retell in part 1, which the prompt does not know of yet.
    setId: str = Field(pattern=r"^hsk3-[1-9][0-9]{0,3}$")
    answers: list[speaking_feedback.SpokenAnswer] = Field(max_length=50)


@router.post("/speaking/feedback")
def speaking_feedback_of(
    body: SpeakingAttempt, user: UserId, db: Database, settings: AppSettings, claude: Claude
) -> speaking_feedback.SpeakingFeedback:
    return speaking_feedback.of_practice(db, settings, claude, user, body.level, body.setId, body.answers)

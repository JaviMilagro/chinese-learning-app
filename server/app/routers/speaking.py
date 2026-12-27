"""POST /speaking/transcribe and /speaking/feedback (docs/contracts/api.md, HSK Speaking).

The recording is the body itself, held in memory and nowhere else: a multipart upload would be spooled to disk.
"""

from typing import Annotated, NamedTuple

from fastapi import APIRouter, BackgroundTasks, Depends, Request
from pydantic import BaseModel, Field
from starlette.requests import ClientDisconnect

from app.auth import UserId
from app.errors import ApiError, Code, ProviderError
from app.services import speaking_feedback
from app.services.caps import Feature, reserved
from app.services.claude import Claude
from app.services.elevenlabs import Scribe
from app.services.speaking import uncertain
from app.services.supabase import Database
from app.settings import AppSettings
from app.text import Text

router = APIRouter()

# The longest answer, 90 s at the 32,000 bits a second the app records at, is about 360,000 bytes.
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
    try:
        async for chunk in request.stream():
            if len(audio) + len(chunk) > RECORDING_BYTES:
                raise ApiError(Code.INVALID)
            audio += chunk
    except ClientDisconnect:
        # The line was lost in the middle of sending: nothing went wrong here, and nobody reads the answer.
        raise ApiError(Code.INVALID) from None
    if not audio:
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
    afterwards: BackgroundTasks,
) -> Transcription:
    if scribe is None:
        raise ProviderError
    with reserved(db, settings, user, Feature.SPEAKING_TRANSCRIPTS, 1):
        heard = scribe.transcribe(body.audio, body.media_type)
    # After the reply, so that the learner does not wait for it.
    afterwards.add_task(scribe.forget, heard.transcription_id)
    # The database and the model take no NUL character, and the app sends this text back for feedback.
    return Transcription(text=heard.text.replace("\0", "").strip(), uncertain=uncertain(heard.words))


class SpokenAnswer(BaseModel):
    """What one answer of a practice came to, as POST /speaking/transcribe gave it."""

    itemId: Annotated[Text, Field(max_length=60)]
    # 90 s of speech are about 450 characters.
    text: Annotated[Text, Field(max_length=1000)]
    uncertain: Annotated[list[Annotated[Text, Field(max_length=100)]], Field(max_length=100)] = []


class SpeakingAttempt(BaseModel):
    level: int = Field(ge=1, le=7)
    # As the schema of the sets has it, so that it is never a path.
    setId: str = Field(pattern=r"^hsk[3-6]-[1-9][0-9]{0,3}$")
    answers: list[SpokenAnswer] = Field(max_length=50)


@router.post("/speaking/feedback")
def speaking_feedback_of(
    body: SpeakingAttempt, user: UserId, db: Database, settings: AppSettings, claude: Claude
) -> speaking_feedback.SpeakingFeedback:
    answers = [speaking_feedback.Answer(**answer.model_dump()) for answer in body.answers]
    return speaking_feedback.of_practice(db, settings, claude, user, body.level, body.setId, answers)

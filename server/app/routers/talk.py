"""POST /talk/sessions and POST /talk/sessions/{id}/finish (docs/contracts/api.md)."""

from typing import Annotated, Literal
from uuid import UUID

from fastapi import APIRouter, Depends, Request
from pydantic import BaseModel, Field

from app.auth import UserId
from app.services import talk
from app.services.elevenlabs import ElevenLabs
from app.services.supabase import Database
from app.settings import AppSettings

router = APIRouter()

EnglishHelp = Literal["none", "stuck", "guided"]


def get_voice(request: Request) -> ElevenLabs | None:
    voice: ElevenLabs | None = request.app.state.elevenlabs
    return voice


Voice = Annotated[ElevenLabs | None, Depends(get_voice)]


class TalkStart(BaseModel):
    # Made on the device, so that sending the start again reserves nothing twice.
    id: UUID
    level: int = Field(ge=1, le=7)
    topicId: str | None = Field(default=None, max_length=40)
    englishHelp: EnglishHelp


class TalkConnection(BaseModel):
    conversationToken: str
    dynamicVariables: dict[str, str | int]
    firstMessage: str
    speed: float


class TalkStarted(BaseModel):
    sessionId: UUID
    connection: TalkConnection
    maxSeconds: int


class Turn(BaseModel):
    speaker: Literal["agent", "user"]
    zh: str = Field(max_length=500)
    asrLowConfidence: bool = False


class TalkFinish(BaseModel):
    # Null when the app never got as far as a call.
    conversationId: str | None = Field(default=None, max_length=100)
    turns: list[Turn] = Field(max_length=200)


class TalkFinished(BaseModel):
    feedback: None = None
    # Fewer than two turns of the learner's: nothing to give feedback on.
    reason: Literal["too_short"] | None = None


@router.post("/talk/sessions")
def start_talk(body: TalkStart, user: UserId, db: Database, settings: AppSettings, voice: Voice) -> TalkStarted:
    started = talk.start(db, settings, voice, user, body.id, body.level, body.topicId, body.englishHelp)
    connection = TalkConnection(**started.connection)
    return TalkStarted(sessionId=body.id, connection=connection, maxSeconds=started.seconds)


@router.post("/talk/sessions/{id}/finish")
def finish_talk(id: UUID, body: TalkFinish, user: UserId, db: Database, voice: Voice) -> TalkFinished:
    turns = talk.finish(db, voice, user, id, body.conversationId, [turn.model_dump() for turn in body.turns])
    spoken = sum(turn["speaker"] == "user" for turn in turns)
    return TalkFinished(reason="too_short" if spoken < 2 else None)

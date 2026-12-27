"""POST /talk/sessions and POST /talk/sessions/{id}/finish (docs/contracts/api.md)."""

from typing import Annotated, Literal
from uuid import UUID

from fastapi import APIRouter, BackgroundTasks
from pydantic import AfterValidator, BaseModel, Field

from app.auth import UserId
from app.services import talk
from app.services.elevenlabs import Voice
from app.services.supabase import Database
from app.settings import AppSettings
from app.text import Text

router = APIRouter()

EnglishHelp = Literal["none", "stuck", "guided"]


class TalkStart(BaseModel):
    # Made on the device, so that sending the start again reserves nothing twice.
    id: UUID
    level: int = Field(ge=1, le=7)
    topicId: Annotated[Text, Field(max_length=40)] | None = None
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
    # The database holds no NUL character.
    zh: Annotated[str, Field(max_length=500), AfterValidator(lambda said: said.replace("\0", ""))]
    asrLowConfidence: bool = False


class TalkFinish(BaseModel):
    # Null when the app never got as far as a call.
    conversationId: Annotated[Text, Field(max_length=100)] | None = None
    turns: list[Turn] = Field(max_length=200)


class TalkFinished(BaseModel):
    feedback: None = None
    # Fewer than two turns of the learner's: nothing to give feedback on.
    reason: Literal["too_short"] | None = None


@router.post("/talk/sessions")
def start_talk(
    body: TalkStart, user: UserId, db: Database, settings: AppSettings, voice: Voice, after: BackgroundTasks
) -> TalkStarted:
    started = talk.start(db, settings, voice, user, body.id, body.level, body.topicId, body.englishHelp)
    after.add_task(talk.delete_left_over, db, voice, user, body.id)
    connection = TalkConnection(**started.connection)
    return TalkStarted(sessionId=body.id, connection=connection, maxSeconds=started.seconds)


@router.post("/talk/sessions/{id}/finish")
def finish_talk(
    id: UUID, body: TalkFinish, user: UserId, db: Database, voice: Voice, after: BackgroundTasks
) -> TalkFinished:
    turns = talk.finish(db, voice, user, id, body.conversationId, [turn.model_dump() for turn in body.turns])
    after.add_task(talk.delete_left_over, db, voice, user, id)
    spoken = sum(turn["speaker"] == "user" for turn in turns)
    return TalkFinished(reason="too_short" if spoken < 2 else None)

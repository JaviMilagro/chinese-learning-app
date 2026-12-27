"""POST /talk/sessions and POST /talk/sessions/{id}/finish (docs/contracts/api.md)."""

from typing import Annotated, Literal
from uuid import UUID

from fastapi import APIRouter, Depends, Request
from pydantic import BaseModel, Field

from app.auth import UserId
from app.services import feedback as coaching
from app.services import talk
from app.services.elevenlabs import ElevenLabs
from app.services.supabase import Database
from app.settings import AppSettings

router = APIRouter()

EnglishHelp = Literal["none", "stuck", "guided"]


def get_voice(request: Request) -> ElevenLabs | None:
    voice: ElevenLabs | None = request.app.state.elevenlabs
    return voice


def get_coach(request: Request) -> coaching.Coach | None:
    coach: coaching.Coach | None = request.app.state.coach
    return coach


Voice = Annotated[ElevenLabs | None, Depends(get_voice)]
Coach = Annotated[coaching.Coach | None, Depends(get_coach)]
Said = Annotated[list[Annotated[str, Field(max_length=100)]], Field(max_length=50)]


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


class Signals(BaseModel):
    """What the learner asked help for, or stopped at, during the talk."""

    usedHelp: Said = []
    hesitated: Said = []


class TalkFinish(BaseModel):
    # Null when the app never got as far as a call.
    conversationId: str | None = Field(default=None, max_length=100)
    turns: list[Turn] = Field(max_length=200)
    signals: Signals = Signals()


class TalkFinished(BaseModel):
    feedback: coaching.ConversationFeedback | None = None
    # Why there is none: fewer than two turns of the learner's, or the day's feedbacks are used.
    reason: Literal["too_short", "cap_reached"] | None = None


@router.post("/talk/sessions")
def start_talk(body: TalkStart, user: UserId, db: Database, settings: AppSettings, voice: Voice) -> TalkStarted:
    started = talk.start(db, settings, voice, user, body.id, body.level, body.topicId, body.englishHelp)
    connection = TalkConnection(**started.connection)
    return TalkStarted(sessionId=body.id, connection=connection, maxSeconds=started.seconds)


@router.post("/talk/sessions/{id}/finish")
def finish_talk(
    id: UUID, body: TalkFinish, user: UserId, db: Database, settings: AppSettings, voice: Voice, coach: Coach
) -> TalkFinished:
    turns = [turn.model_dump() for turn in body.turns]
    row = talk.finish(db, voice, user, id, body.conversationId, turns)
    if sum(turn["speaker"] == "user" for turn in row["turns"]) < 2:
        return TalkFinished(reason="too_short")
    made = coaching.of_talk(db, settings, coach, user, row, body.signals.model_dump())
    return TalkFinished(feedback=made, reason=None if made else "cap_reached")

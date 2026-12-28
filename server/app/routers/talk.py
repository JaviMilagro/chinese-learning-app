"""The routes of Talk To Me under /talk/sessions (docs/contracts/api.md)."""

from typing import Annotated, Literal
from uuid import UUID

from fastapi import APIRouter, BackgroundTasks
from pydantic import AfterValidator, BaseModel, Field

from app.auth import UserId
from app.services import feedback as coaching
from app.services import pinyin, talk
from app.services.caps import Feature, check_app_room
from app.services.claude import Claude
from app.services.elevenlabs import Voice
from app.services.replies import without_nul
from app.services.supabase import Database
from app.settings import AppSettings
from app.text import Text

router = APIRouter()

EnglishHelp = Literal["none", "stuck", "guided"]


Said = Annotated[list[Annotated[Text, Field(max_length=100)]], Field(max_length=50)]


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
    zh: Annotated[str, Field(max_length=500), AfterValidator(without_nul)]
    asrLowConfidence: bool = False


class Signals(BaseModel):
    """What the learner asked help for, or stopped at, during the talk."""

    usedHelp: Said = []
    hesitated: Said = []


class TalkFinish(BaseModel):
    # Null when the app never got as far as a call.
    conversationId: Annotated[Text, Field(max_length=100)] | None = None
    turns: list[Turn] = Field(max_length=200)
    signals: Signals = Signals()


class PinyinAsked(BaseModel):
    text: Annotated[Text, Field(min_length=1, max_length=500)]


class Pinyin(BaseModel):
    pinyin: str


class TalkFinished(BaseModel):
    feedback: coaching.ConversationFeedback | None = None
    # Why there is none: fewer than two turns of the learner's, or the day's feedbacks are used.
    reason: Literal["too_short", "cap_reached"] | None = None


@router.post("/talk/sessions")
def start_talk(
    body: TalkStart,
    user: UserId,
    db: Database,
    settings: AppSettings,
    voice: Voice,
    claude: Claude,
    after: BackgroundTasks,
) -> TalkStarted:
    # A talk is not begun when its feedback could not be made, today or at all.
    check_app_room(db, settings, Feature.TALK_FEEDBACK)
    if claude is not None:
        claude.check()
    started = talk.start(db, settings, voice, user, body.id, body.level, body.topicId, body.englishHelp)
    after.add_task(talk.delete_left_over, db, voice, user, body.id)
    connection = TalkConnection(**started.connection)
    return TalkStarted(sessionId=body.id, connection=connection, maxSeconds=started.seconds)


@router.post("/talk/sessions/{id}/finish")
def finish_talk(
    id: UUID,
    body: TalkFinish,
    user: UserId,
    db: Database,
    settings: AppSettings,
    voice: Voice,
    claude: Claude,
    after: BackgroundTasks,
) -> TalkFinished:
    turns = [turn.model_dump() for turn in body.turns]
    row = talk.finish(db, voice, user, id, body.conversationId, turns)
    after.add_task(talk.delete_left_over, db, voice, user, id)
    if len(coaching.learner_turns(row["turns"])) < 2:
        return TalkFinished(reason="too_short")
    made = coaching.of_talk(db, settings, claude, user, row, body.signals.model_dump())
    return TalkFinished(feedback=made, reason=None if made else "cap_reached")


@router.post("/talk/sessions/{id}/pinyin")
def pinyin_of_turn(id: UUID, body: PinyinAsked, user: UserId, db: Database) -> Pinyin:
    talk.under_way(db, user, id)
    return Pinyin(pinyin=pinyin.of(body.text))

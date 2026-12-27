"""Talk To Me: starting and finishing a call (docs/contracts/api.md, Talk To Me; docs/talk-to-me.md)."""

import json
import logging
import random
from collections.abc import Callable
from dataclasses import dataclass
from datetime import UTC, date, datetime
from functools import lru_cache
from pathlib import Path
from typing import Any
from uuid import UUID

from app.errors import ApiError, Code, ProviderError
from app.services.caps import Feature, Reservation, give_back, next_day, reserve
from app.services.elevenlabs import ElevenLabs
from app.services.levels import require_level
from app.services.supabase import Supabase
from app.settings import Settings

log = logging.getLogger("app")

DATA = Path(__file__).parents[3] / "data"
# With less than this left of the day, a call is not worth starting.
SHORTEST_CALL = 30
TABLE = "talk_sessions"

# docs/talk-to-me.md §5.1, for the levels with content.
ADAPTATION: dict[int, tuple[float, str, str]] = {
    1: (0.8, "1 short sentence (4–8 characters)", "Warm, slow, clear Putonghua; no slang or heavy érhuà"),
    2: (0.88, "1–2 short sentences (8–16 characters)", "Friendly, clear everyday polite speech"),
    3: (0.95, "2 sentences and a natural follow-up (15–30 characters)", "Natural polite everyday Mandarin"),
}


@lru_cache
def _read(path: str) -> Any:
    return json.loads((DATA / path).read_text(encoding="utf-8"))


def _talk_of(db: Supabase, session: UUID) -> dict[str, Any] | None:
    rows = db.select(TABLE, id=f"eq.{session}")
    return rows[0] if rows else None


def _variables(
    db: Supabase, user: UUID, session: UUID, level: int, topic: dict[str, Any] | None, help_mode: str
) -> dict[str, str | int]:
    """The dynamic variables of the agent's prompt (docs/talk-to-me.md §7.1)."""
    content = _read(f"content/talk/hsk{level}.json")
    if topic:
        grammar = topic["targetGrammarIds"]
    else:
        ids = [point["id"] for point in _read("hsk/2025/grammar.json") if point["level"] == level]
        grammar = random.sample(ids, 3)
    name = db.select("profiles", select="display_name", id=f"eq.{user}")[0]["display_name"]
    _, turn_length, register = ADAPTATION[level]
    return {
        "session_id": str(session),
        "hsk_level": level,
        "hsk_label": f"HSK {level}",
        "topic_title": topic["title"] if topic else "Open conversation",
        "topic_scene": topic["scene"] if topic else "",
        "level_syllabus_topics": "; ".join(each["title"] for each in content["topics"]),
        "target_grammar_ids": ", ".join(grammar),
        "english_help_mode": help_mode,
        "turn_length_rule": turn_length,
        "register_rule": register,
        "learner_name": name,
    }


@dataclass
class Started:
    connection: dict[str, Any]
    seconds: int


def start(
    db: Supabase,
    settings: Settings,
    voice: ElevenLabs | None,
    user: UUID,
    session: UUID,
    level: int,
    topic_id: str | None,
    help_mode: str,
) -> Started:
    """Reserves the seconds of one call, once for each session id, and answers how to connect to it."""
    require_level(db, user, level)
    content = _read(f"content/talk/hsk{level}.json")
    topic = next((each for each in content["topics"] if each["id"] == topic_id), None)
    if topic_id is not None and topic is None:
        raise ApiError(Code.INVALID)

    def connection(token: str) -> dict[str, Any]:
        return {
            "conversationToken": token,
            "dynamicVariables": _variables(db, user, session, level, topic, help_mode),
            "firstMessage": (topic["firstMessage"] if topic else content["opener"])["hanzi"],
            "speed": ADAPTATION[level][0],
        }

    if row := _talk_of(db, session):
        return _again(db, voice, user, row, level, topic_id, connection)
    if voice is None:
        raise ProviderError

    today = datetime.now(UTC).date()
    booked = db.select(
        "ai_usage", select="units", user_id=f"eq.{user}", feature=f"eq.{Feature.TALK_SECONDS}", used_on=f"eq.{today}"
    )
    left = settings.cap_talk_seconds - (booked[0]["units"] if booked else 0)
    if left < SHORTEST_CALL:
        raise ApiError(Code.CAP_REACHED, resets_at=next_day())
    seconds = min(settings.talk_call_seconds, left)

    reservation = reserve(db, settings, user, Feature.TALK_SECONDS, seconds)
    try:
        token = voice.token()
        answer = connection(token.token)
        stored = db.insert(
            TABLE,
            id=str(session),
            user_id=str(user),
            level=level,
            topic_id=topic_id,
            reserved_seconds=seconds,
            booked_day=reservation.day.isoformat(),
            conversation_ids=[token.conversation_id],
        )
    except Exception:
        # The token never leaves the server, so no call can use these seconds.
        _give_back(db, reservation, seconds)
        raise
    if stored:
        return Started(answer, seconds)
    # The same request ran twice at once, and the other one stored it.
    _give_back(db, reservation, seconds)
    row = _talk_of(db, session)
    assert row is not None
    return _again(db, voice, user, row, level, topic_id, connection)


def _again(
    db: Supabase,
    voice: ElevenLabs | None,
    user: UUID,
    row: dict[str, Any],
    level: int,
    topic_id: str | None,
    connection: Callable[[str], dict[str, Any]],
) -> Started:
    """A start sent again: a new token for the same seconds, as long as no call of the session has begun."""
    if (
        row["user_id"] != str(user)
        or row["duration_seconds"] is not None
        or row["conversation_ids"] is None
        or (row["level"], row["topic_id"]) != (level, topic_id)
    ):
        raise ApiError(Code.CONFLICT)
    if voice is None:
        raise ProviderError
    if any(voice.conversation(each) for each in row["conversation_ids"]):
        raise ApiError(Code.CONFLICT)
    token = voice.token()
    answer = connection(token.token)
    if not db.rpc("add_talk_conversation", p_session=row["id"], p_conversation=token.conversation_id):
        raise ApiError(Code.CONFLICT)
    return Started(answer, row["reserved_seconds"])


def _give_back(db: Supabase, reservation: Reservation, seconds: int) -> None:
    try:
        give_back(db, reservation, seconds)
    except Exception as exc:
        log.error("units not returned %s %s %s", reservation.feature, seconds, type(exc).__name__)


def finish(
    db: Supabase,
    voice: ElevenLabs | None,
    user: UUID,
    session: UUID,
    conversation_id: str | None,
    turns: list[dict[str, Any]],
) -> list[dict[str, Any]]:
    """Settles the seconds of a talk, once, and keeps its transcript. Answers the transcript kept."""
    row = _talk_of(db, session)
    if row is None or row["user_id"] != str(user) or row["conversation_ids"] is None:
        raise ApiError(Code.NOT_FOUND)
    if row["duration_seconds"] is None:
        _settle(db, voice, user, row, conversation_id, turns)
        row = _talk_of(db, session)
        # Still not finished: a start added a call while this counted them.
        if row is None or row["duration_seconds"] is None:
            raise ProviderError
    kept: list[dict[str, Any]] = row["turns"]
    return kept


def _settle(
    db: Supabase,
    voice: ElevenLabs | None,
    user: UUID,
    row: dict[str, Any],
    conversation_id: str | None,
    turns: list[dict[str, Any]],
) -> None:
    ids: list[str] = row["conversation_ids"]
    if conversation_id is not None and conversation_id not in ids:
        raise ApiError(Code.CONFLICT)
    if voice is None:
        raise ProviderError
    calls = {each: call for each in ids if (call := voice.conversation(each))}
    # A call the learner spoke in may not be listed yet, and one still going has no length.
    if (not calls and any(turn["speaker"] == "user" for turn in turns)) or any(
        call.status in ("initiated", "in-progress") for call in calls.values()
    ):
        raise ProviderError
    seconds = sum(call.metadata.call_duration_secs for call in calls.values())

    # Only one request can claim the talk, so the seconds come back once; and only with the calls it counted.
    claimed = db.update(
        TABLE,
        {"duration_seconds": seconds, "turns": turns},
        id=f"eq.{row['id']}",
        duration_seconds="is.null",
        conversation_ids=f"eq.{json.dumps(ids)}",
    )
    if not claimed:
        return
    reservation = Reservation(
        user, Feature.TALK_SECONDS, row["reserved_seconds"], date.fromisoformat(row["booked_day"])
    )
    _give_back(db, reservation, reservation.units - seconds)
    for each in calls:
        try:
            voice.delete(each)
        except ProviderError:
            log.error("talk not deleted at the provider %s", row["id"])

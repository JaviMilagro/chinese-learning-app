"""Talk To Me: starting and finishing a call (docs/contracts/api.md, Talk To Me; docs/talk-to-me.md)."""

import json
import logging
import random
import threading
import time
from collections import deque
from collections.abc import Callable
from dataclasses import dataclass
from datetime import UTC, date, datetime, timedelta
from typing import Any
from uuid import UUID

from app.errors import ApiError, Code, ProviderError
from app.services.caps import Feature, Reservation, give_back, next_day, reserve
from app.services.content import read_data
from app.services.elevenlabs import ElevenLabs, NoAnswer, Token
from app.services.levels import require_level
from app.services.profiles import display_name
from app.services.supabase import Supabase
from app.settings import Settings

log = logging.getLogger("app")

# With less than this left of the day, a call is not worth starting.
SHORTEST_CALL = 30
# A call in one of these has no length yet.
ONGOING = ("initiated", "in-progress")
# A token can open a call for 15 minutes after it is given. A start sent again is given one only in the talk's first
# minute, so this long after its start no token of a talk works any more.
AGAIN_WITHIN = timedelta(minutes=1)
TOKENS_WORK = timedelta(minutes=15) + AGAIN_WITHIN
# Only a deletion of one in these lasts: one sent while a call is "processing" is answered 204 and the conversation
# stays (seen on 27 Dec 2026).
PROCESSED = ("done", "failed")
# A call just ended is still being processed: how long to wait, in seconds, before each new try to delete it.
LATER = (5, 15, 40)
pause = time.sleep
# The most talks and accounts waited for at once.
MOST_WAITERS = 20
# The ids of those being waited for.
_waiting: set[UUID] = set()
_waiters = threading.Lock()
# A call not listed after this long is taken never to be.
TOO_LONG = timedelta(days=1)
# How many of a learner's other talks one request tidies at ElevenLabs.
FEW = 3
TABLE = "talk_sessions"

# The pinyin of turns: how long after its start a talk is still under way, and how many a learner is given a minute.
UNDER_WAY = timedelta(minutes=15)
PINYIN_A_MINUTE = 60
# When each learner's last requests for pinyin came. Held by this process alone, and lost with it.
_asked: dict[UUID, deque[float]] = {}
_asking = threading.Lock()

# docs/talk-to-me.md §5.1, for the levels with content.
ADAPTATION: dict[int, tuple[float, str, str]] = {
    1: (0.8, "1 short sentence (4–12 characters)", "Warm, slow, clear Putonghua; no slang or heavy érhuà"),
    2: (0.88, "1–2 short sentences (8–16 characters)", "Friendly, clear everyday polite speech"),
    3: (0.95, "2 sentences and a natural follow-up (15–30 characters)", "Natural polite everyday Mandarin"),
}


def _talk_of(db: Supabase, session: UUID) -> dict[str, Any] | None:
    rows = db.select(TABLE, id=f"eq.{session}")
    return rows[0] if rows else None


def _variables(
    db: Supabase, user: UUID, session: UUID, level: int, topic: dict[str, Any] | None, help_mode: str
) -> dict[str, str | int]:
    """The dynamic variables of the agent's prompt (docs/talk-to-me.md §7.1)."""
    content = read_data(f"content/talk/hsk{level}.json")
    if topic:
        grammar = topic["targetGrammarIds"]
    else:
        ids = [point["id"] for point in read_data("hsk/2025/grammar.json") if point["level"] == level]
        grammar = random.sample(ids, 3)
    name = display_name(db, user)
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
    """Reserves the seconds of one call, for each token it gives, and answers how to connect to it."""
    require_level(db, user, level)
    content = read_data(f"content/talk/hsk{level}.json")
    topic = next((each for each in content["topics"] if each["id"] == topic_id), None)
    if topic_id is not None and topic is None:
        raise ApiError(Code.INVALID)

    def connection(token: str) -> dict[str, Any]:
        line = topic["firstMessage"] if topic else content["opener"]
        # With its English where every reply has it: left out, her first ones followed it and had none.
        opening = f"{line['hanzi']}({line['english']})" if help_mode == "guided" else line["hanzi"]
        return {
            "conversationToken": token,
            "dynamicVariables": _variables(db, user, session, level, topic, help_mode),
            "firstMessage": opening,
            "speed": ADAPTATION[level][0],
        }

    if row := _talk_of(db, session):
        return _again(db, settings, voice, user, row, level, topic_id, connection)
    if voice is None:
        raise ProviderError

    reservation, one = _book(db, settings, user)
    seconds = reservation.units
    token, answer = _token(db, voice, (reservation, one), connection)
    try:
        talk = {
            "id": str(session),
            "user_id": str(user),
            "level": level,
            "topic_id": topic_id,
            "reserved_seconds": seconds,
            "booked_day": reservation.day.isoformat(),
            "conversation_ids": [token.conversation_id],
        }
        stored = db.insert(TABLE, [talk], on_conflict="id")
    except Exception:
        # The talk may be stored and only the answer lost: its finish then gives the seconds back, not this. When
        # that cannot be read either, they stay booked.
        if not _kept(db, user, session, token):
            _give_back_all(db, (reservation, one))
        raise
    if stored:
        return Started(answer, seconds)
    # The same request ran twice at once, and the other one stored it.
    _give_back_all(db, (reservation, one))
    row = _talk_of(db, session)
    assert row is not None
    return _again(db, settings, voice, user, row, level, topic_id, connection)


def _book(db: Supabase, settings: Settings, user: UUID) -> tuple[Reservation, Reservation]:
    """Reserves what one token takes: the seconds of a call, its limit or what is left of the day, and one of the
    day's tokens. A talk finished before it connects gets its seconds back while its token still works, so the
    seconds alone would bound no number of tokens.
    """
    # First: with no token left, none of the day's talks is, whatever seconds are still held.
    one = reserve(db, settings, user, Feature.TALK_STARTS, 1)
    try:
        today = datetime.now(UTC).date()
        of_day = {"select": "units", "feature": f"eq.{Feature.TALK_SECONDS}", "used_on": f"eq.{today}"}
        mine = db.select("ai_usage", user_id=f"eq.{user}", **of_day)
        everyone = db.select("ai_usage_app", **of_day)
        # What is left of the learner's day, and of the app's.
        left = min(
            settings.cap_talk_seconds - (mine[0]["units"] if mine else 0),
            settings.app_cap_talk_seconds - (everyone[0]["units"] if everyone else 0),
        )
        if left < SHORTEST_CALL:
            raise _refusal(db, settings, user, today, mine, everyone)
        return reserve(db, settings, user, Feature.TALK_SECONDS, min(settings.talk_call_seconds, left)), one
    except Exception:
        _give_back(db, one, 1)
        raise


def _refusal(
    db: Supabase,
    settings: Settings,
    user: UUID,
    today: date,
    mine: list[dict[str, Any]],
    everyone: list[dict[str, Any]],
) -> ApiError:
    """Why no talk can be booked: the day is used up, or what would do is held for tokens that still work. No `resetsAt`
    goes with the second: the seconds come back only when their talk is finished, and they may be another learner's.
    """
    held = db.select(TABLE, booked_day=f"eq.{today}", duration_seconds="is.null")
    held = [row for row in held if _age(row) < TOKENS_WORK]
    left = min(
        settings.cap_talk_seconds
        - (mine[0]["units"] if mine else 0)
        + sum(row["reserved_seconds"] for row in held if row["user_id"] == str(user)),
        settings.app_cap_talk_seconds
        - (everyone[0]["units"] if everyone else 0)
        + sum(row["reserved_seconds"] for row in held),
    )
    if held and left >= SHORTEST_CALL:
        return ApiError(Code.CAP_REACHED)
    return ApiError(Code.CAP_REACHED, resets_at=next_day())


def _token(
    db: Supabase,
    voice: ElevenLabs,
    booked: tuple[Reservation, Reservation],
    connection: Callable[[str], dict[str, Any]],
) -> tuple[Token, dict[str, Any]]:
    """A token for what was reserved, and what the app connects with."""
    try:
        token = voice.token()
        return token, connection(token.token)
    except Exception:
        # No token leaves the server, so no call can use what it took.
        _give_back_all(db, booked)
        raise


def _again(
    db: Supabase,
    settings: Settings,
    voice: ElevenLabs | None,
    user: UUID,
    row: dict[str, Any],
    level: int,
    topic_id: str | None,
    connection: Callable[[str], dict[str, Any]],
) -> Started:
    """A start sent again: a new token, with its own seconds reserved, as long as no call of the session has begun."""
    if (
        row["user_id"] != str(user)
        or row["duration_seconds"] is not None
        or row["conversation_ids"] is None
        # Its seconds count against the day they were booked, so it starts no call on another.
        or row["booked_day"] != datetime.now(UTC).date().isoformat()
        or (row["level"], row["topic_id"]) != (level, topic_id)
        or _age(row) >= AGAIN_WITHIN
    ):
        raise ApiError(Code.CONFLICT)
    if voice is None:
        raise ProviderError
    if any(voice.conversation(each) for each in row["conversation_ids"]):
        raise ApiError(Code.CONFLICT)
    reservation, one = _book(db, settings, user)
    token, answer = _token(db, voice, (reservation, one), connection)
    try:
        added = db.rpc(
            "add_talk_conversation",
            p_session=row["id"],
            p_conversation=token.conversation_id,
            p_seconds=reservation.units,
            p_day=reservation.day.isoformat(),
        )
    except Exception:
        # As with the first token: given back only when it is known not to be stored.
        if not _kept(db, user, UUID(row["id"]), token):
            _give_back_all(db, (reservation, one))
        raise
    if not added:
        _give_back_all(db, (reservation, one))
        raise ApiError(Code.CONFLICT)
    return Started(answer, reservation.units)


def _kept(db: Supabase, user: UUID, session: UUID, token: Token) -> bool:
    """Whether the learner's talk holds this token's call: the insert or the note may have been done and only its
    answer lost.
    """
    row = _talk_of(db, session)
    return row is not None and row["user_id"] == str(user) and token.conversation_id in (row["conversation_ids"] or [])


def _give_back_all(db: Supabase, booked: tuple[Reservation, Reservation]) -> None:
    for reservation in booked:
        _give_back(db, reservation, reservation.units)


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
) -> dict[str, Any]:
    """Settles the seconds of a talk, once, and keeps its transcript. Answers the talk's row."""
    row = _talk_of(db, session)
    if row is None or row["user_id"] != str(user) or row["conversation_ids"] is None:
        raise ApiError(Code.NOT_FOUND)
    if row["duration_seconds"] is None:
        _settle(db, voice, user, row, conversation_id, turns)
        row = _talk_of(db, session)
        # Still not finished: a start added a call while this counted them.
        if row is None or row["duration_seconds"] is None:
            raise ProviderError
    # Now, so that it is done even when what follows fails.
    if _delete_calls(db, voice, row):
        _later(session, lambda: _still_there(db, voice, session))
    return row


def under_way(db: Supabase, user: UUID, session: UUID) -> None:
    """Refuses unless the learner's talk is under way and they may ask one more thing of it this minute."""
    row = _talk_of(db, session)
    if row is None or row["user_id"] != str(user):
        raise ApiError(Code.NOT_FOUND)
    if row["duration_seconds"] is not None or _age(row) > UNDER_WAY:
        raise ApiError(Code.CONFLICT)
    now = time.monotonic()
    with _asking:
        # Those who have asked nothing for a minute are forgotten.
        for other in [each for each, times in _asked.items() if now - times[-1] >= 60]:
            del _asked[other]
        times = _asked.setdefault(user, deque())
        while times and now - times[0] >= 60:
            times.popleft()
        if len(times) >= PINYIN_A_MINUTE:
            raise ApiError(Code.CAP_REACHED)
        times.append(now)


def _age(row: dict[str, Any]) -> timedelta:
    return datetime.now(UTC) - datetime.fromisoformat(row["started_at"])


def _old(row: dict[str, Any]) -> bool:
    return _age(row) >= TOO_LONG


def _settle(
    db: Supabase,
    voice: ElevenLabs | None,
    user: UUID,
    row: dict[str, Any],
    conversation_id: str | None,
    turns: list[dict[str, Any]],
) -> None:
    ids: list[str] = row["conversation_ids"]
    noted: dict[str, int | None] = row["call_seconds"]
    if conversation_id is not None and conversation_id not in ids and conversation_id not in noted:
        raise ApiError(Code.CONFLICT)
    if voice is None:
        raise ProviderError
    calls = {each: call for each in ids if (call := voice.conversation(each))}
    if any(call.status in ONGOING for call in calls.values()):
        raise ProviderError
    lengths = {each: seconds for each, seconds in noted.items() if seconds is not None}
    lengths |= {each: call.metadata.call_duration_secs for each, call in calls.items()}
    # The app had a call, or the learner spoke in one, that ElevenLabs does not list: it may not yet.
    unlisted = (conversation_id is not None and conversation_id not in lengths) or (
        not lengths and any(turn["speaker"] == "user" for turn in turns)
    )
    # A token never seen as a call may still open one: its seconds are not given back while it works.
    held = any(each not in lengths for each in ids) and _age(row) < TOKENS_WORK
    if (unlisted and not _old(row)) or held:
        raise ProviderError
    reserved = row["reserved_seconds"]
    # One never listed gives nothing back.
    seconds = max(sum(lengths.values()), reserved if unlisted else 0)

    # Only one request can claim the talk, so the seconds are booked once; and only with the calls it counted.
    claimed = db.update(
        TABLE,
        {"duration_seconds": seconds, "turns": turns},
        id=f"eq.{row['id']}",
        duration_seconds="is.null",
        conversation_ids=f"eq.{json.dumps(ids)}",
        call_seconds=f"eq.{json.dumps(noted)}",
    )
    if not claimed:
        return
    day = date.fromisoformat(row["booked_day"])
    if seconds <= reserved:
        _give_back(db, Reservation(user, Feature.TALK_SECONDS, reserved, day), reserved - seconds)
        return
    try:
        db.rpc("book_talk_overrun", p_user=str(user), p_units=seconds - reserved, p_day=day.isoformat())
    except Exception as exc:
        log.error("units not booked %s %s %s", Feature.TALK_SECONDS, seconds - reserved, type(exc).__name__)


def _delete_calls(db: Supabase, voice: ElevenLabs | None, row: dict[str, Any]) -> bool:
    """Deletes ElevenLabs' copies of a talk's calls. True when one is still to be tried again shortly: it is being
    processed, or a request for it failed.
    """
    if voice is None:
        return False
    waiting = False

    def note(conversation: str, seconds: int | None, deleted: bool) -> None:
        db.rpc("note_talk_call", p_session=row["id"], p_conversation=conversation, p_seconds=seconds, p_deleted=deleted)

    for each in row["conversation_ids"]:
        try:
            call = voice.conversation(each)
            waiting = waiting or bool(call and call.status == "processing")
            if call and call.status in ONGOING:
                continue
            # A talk not finished is still to be counted: the length is noted before the copy goes.
            if call and row["duration_seconds"] is None:
                note(each, call.metadata.call_duration_secs, False)
            if call and call.status not in PROCESSED:
                continue
            # One that is not there may only not be listed yet: its id is kept until the talk is a day old.
            if voice.delete(each) or _old(row):
                note(each, None, True)
        except Exception as exc:
            log.error("talk not deleted at the provider %s %s", row["id"], type(exc).__name__)
            waiting = True
    return waiting


def _still_there(db: Supabase, voice: ElevenLabs | None, session: UUID) -> bool:
    row = _talk_of(db, session)
    return row is not None and _delete_calls(db, voice, row)


def _spawn(work: Callable[[], None]) -> None:
    threading.Thread(target=work, daemon=True).start()


spawn = _spawn


def _later(key: UUID, again: Callable[[], bool]) -> None:
    """Tries `again` after each of LATER, until it answers that nothing is left. On a thread of its own, so that no
    answer waits, none drops it by failing, and no request's thread sleeps. One for a talk or an account and
    MOST_WAITERS in all; what is left goes with a later request or with the agent's own retention.
    """
    with _waiters:
        if key in _waiting or len(_waiting) >= MOST_WAITERS:
            return
        _waiting.add(key)

    def wait() -> None:
        try:
            for seconds in LATER:
                pause(seconds)
                try:
                    if not again():
                        return
                except Exception as exc:
                    log.error("talk not deleted at the provider %s %s", key, type(exc).__name__)
        finally:
            with _waiters:
                _waiting.discard(key)

    spawn(wait)


def delete_left_over(db: Supabase, voice: ElevenLabs | None, user: UUID, current: UUID) -> None:
    """Tries again to delete what is left of a few of the learner's other talks: finished ones, and ones a day old.

    Run after the answer: the learner neither waits for it nor fails with it.
    """
    if voice is None:
        return
    # The oldest first: an id kept because ElevenLabs did not list it is of a recent talk, and would hold back the rest.
    others = {"user_id": f"eq.{user}", "id": f"neq.{current}", "conversation_ids": "neq.[]", "limit": str(FEW)}
    others["order"] = "started_at.asc"
    try:
        rows = db.select(TABLE, duration_seconds="not.is.null", **others)
        day_ago = (datetime.now(UTC) - TOO_LONG).isoformat()
        rows += db.select(TABLE, duration_seconds="is.null", started_at=f"lt.{day_ago}", **others)
    except Exception as exc:
        log.error("old talks not read %s", type(exc).__name__)
        return
    for row in rows:
        _delete_calls(db, voice, row)


def _gone(voice: ElevenLabs, conversation: str) -> bool:
    """Deletes one copy. False where it is still there, as one not yet processed cannot be deleted."""
    call = voice.conversation(conversation)
    if call and call.status not in PROCESSED:
        return False
    voice.delete(conversation)
    return True


def delete_all(db: Supabase, voice: ElevenLabs | None, user: UUID) -> None:
    """Before an account goes: deletes every copy ElevenLabs still has. It lets the account go whatever it answers,
    and goes on trying those left for a little, by their ids, as the rows that hold them go with the account.
    """
    if voice is None:
        return
    try:
        rows = db.select(TABLE, user_id=f"eq.{user}", conversation_ids="neq.[]")
    except Exception as exc:
        log.error("talks not deleted at the provider %s", type(exc).__name__)
        return
    left = [each for row in rows for each in row["conversation_ids"]]

    def again() -> bool:
        for each in list(left):
            try:
                if _gone(voice, each):
                    left.remove(each)
            # One that does not answer is not asked for the rest.
            except NoAnswer:
                log.error("talks not deleted at the provider NoAnswer")
                break
            except Exception as exc:
                log.error("talks not deleted at the provider %s", type(exc).__name__)
        return bool(left)

    if again():
        _later(user, again)

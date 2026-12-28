"""The daily caps of docs/contracts/api.md, rule 4: reserve before a paid call, give back what was not used.

Each feature has a learner's cap and the whole app's. The database counts both in one step, so parallel requests
cannot pass either together.
"""

import logging
from collections.abc import Iterator
from contextlib import contextmanager
from dataclasses import dataclass
from datetime import UTC, date, datetime, time, timedelta
from enum import StrEnum
from uuid import UUID

from app.errors import ApiError, Code, ProviderError
from app.services.supabase import Supabase
from app.settings import Settings

log = logging.getLogger("app")


class Feature(StrEnum):
    TALK_SECONDS = "talk_seconds"
    TALK_STARTS = "talk_starts"
    WRITING_CHECK = "writing_check"
    MOCK_MARKING = "mock_marking"
    SPEAKING_FEEDBACK = "speaking_feedback"
    SPEAKING_TRANSCRIPTS = "speaking_transcripts"
    TTS_CHARACTERS = "tts_characters"
    TALK_FEEDBACK = "talk_feedback"


def next_day() -> datetime:
    """When today's caps are free again."""
    return datetime.combine(datetime.now(UTC).date() + timedelta(days=1), time(), UTC)


@dataclass
class Reservation:
    user: UUID
    feature: Feature
    units: int
    # The UTC day the units were booked to. A call that finishes later must give back to this day.
    day: date
    returned: int = 0


def reserve(db: Supabase, settings: Settings, user: UUID, feature: Feature, units: int) -> Reservation:
    cap: int = getattr(settings, f"cap_{feature}")
    app_cap: int = getattr(settings, f"app_cap_{feature}")
    day = db.rpc("reserve_ai", p_user=str(user), p_feature=feature, p_units=units, p_cap=cap, p_app_cap=app_cap)
    if day is None:
        raise ApiError(Code.CAP_REACHED, resets_at=next_day())
    return Reservation(user, feature, units, date.fromisoformat(day))


def give_back(db: Supabase, reservation: Reservation, units: int) -> None:
    """Returns unused units. Never more in all than were reserved, however often it is called."""
    units = min(units, reservation.units - reservation.returned)
    if units > 0:
        # Counted first: if the answer is lost, the units may be back already and must not come back again.
        reservation.returned += units
        db.rpc(
            "return_ai",
            p_user=str(reservation.user),
            p_feature=reservation.feature,
            p_units=units,
            p_day=reservation.day.isoformat(),
        )


def check_app_room(db: Supabase, settings: Settings, feature: Feature) -> None:
    """Before other paid work whose result a call of `feature` is to review: cap_reached when the app's day has none
    of it left. Nothing is reserved.
    """
    today = datetime.now(UTC).date()
    used = db.select("ai_usage_app", select="units", feature=f"eq.{feature}", used_on=f"eq.{today}")
    if (used[0]["units"] if used else 0) >= getattr(settings, f"app_cap_{feature}"):
        raise ApiError(Code.CAP_REACHED, resets_at=next_day())


@contextmanager
def reserved(db: Supabase, settings: Settings, user: UUID, feature: Feature, units: int) -> Iterator[Reservation]:
    """Around one paid call: if the provider did not do the work (ProviderError), all the units come back.

    Any other failure, such as a refusal or a reply that breaks the schema, was paid for and keeps them.
    """
    reservation = reserve(db, settings, user, feature, units)
    try:
        yield reservation
    except ProviderError:
        try:
            give_back(db, reservation, reservation.units)
        except Exception as exc:
            # The learner is still told to try again; the units stay used.
            log.error("units not returned %s %s %s", feature, units, type(exc).__name__)
        raise

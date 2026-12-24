"""The daily caps of docs/contracts/api.md, rule 4: reserve before a paid call, give back what was not used.

The database counts, so parallel requests cannot pass a cap together.
"""

from collections.abc import Iterator
from contextlib import contextmanager
from dataclasses import dataclass
from datetime import UTC, date, datetime, time, timedelta
from enum import StrEnum
from uuid import UUID

from app.errors import ApiError, Code, ProviderError
from app.services.supabase import Supabase
from app.settings import Settings


class Feature(StrEnum):
    TALK_SECONDS = "talk_seconds"
    WRITING_CHECK = "writing_check"
    MOCK_MARKING = "mock_marking"
    SPEAKING_FEEDBACK = "speaking_feedback"
    TTS_CHARACTERS = "tts_characters"


@dataclass(frozen=True)
class Reservation:
    user: UUID
    feature: Feature
    units: int
    # The UTC day the units were booked to. A call that finishes later must give back to this day.
    day: date


def reserve(db: Supabase, settings: Settings, user: UUID, feature: Feature, units: int) -> Reservation:
    cap: int = getattr(settings, f"cap_{feature}")
    day = db.rpc("reserve_ai", p_user=str(user), p_feature=feature, p_units=units, p_cap=cap)
    if day is None:
        tomorrow = datetime.now(UTC).date() + timedelta(days=1)
        raise ApiError(Code.CAP_REACHED, resets_at=datetime.combine(tomorrow, time(), UTC))
    return Reservation(user, feature, units, date.fromisoformat(day))


def give_back(db: Supabase, reservation: Reservation, units: int) -> None:
    """Call once per reservation: the database cannot tell a repeat from a second return."""
    units = min(units, reservation.units)
    if units > 0:
        db.rpc(
            "return_ai",
            p_user=str(reservation.user),
            p_feature=reservation.feature,
            p_units=units,
            p_day=reservation.day.isoformat(),
        )


@contextmanager
def reserved(db: Supabase, settings: Settings, user: UUID, feature: Feature, units: int) -> Iterator[Reservation]:
    """Around one paid call: if the provider fails, all the units come back."""
    reservation = reserve(db, settings, user, feature, units)
    try:
        yield reservation
    except ProviderError:
        give_back(db, reservation, reservation.units)
        raise

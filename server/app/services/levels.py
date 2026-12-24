"""docs/architecture.md, Level rules 1: a learner practises up to their highest unlocked level that has content."""

from uuid import UUID

from app.errors import ApiError, Code
from app.services.supabase import Supabase


def require_level(db: Supabase, user: UUID, level: int) -> None:
    rows = db.select("profiles", select="highest_unlocked_level", id=f"eq.{user}")
    # No profile, or onboarding not finished: nothing is open yet.
    highest = rows[0]["highest_unlocked_level"] if rows else None
    if highest is None or not 1 <= level <= min(highest, db.rpc("content_max_level")):
        raise ApiError(Code.LEVEL_LOCKED)

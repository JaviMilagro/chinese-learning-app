"""What the server reads of a learner's profile besides the level (levels.py)."""

from uuid import UUID

from app.services.supabase import Supabase


def display_name(db: Supabase, user: UUID) -> str:
    name: str = db.select("profiles", select="display_name", id=f"eq.{user}")[0]["display_name"]
    return name

"""DELETE /account (docs/contracts/api.md): the signed-in learner removes their account and all it holds."""

from fastapi import APIRouter

from app.auth import UserId
from app.services import talk
from app.services.elevenlabs import Voice
from app.services.supabase import Database

router = APIRouter()


@router.delete("/account", status_code=204)
def delete_account(user: UserId, db: Database, voice: Voice) -> None:
    # Whose account is the token's alone to say: nothing else of the request is read.
    # ElevenLabs' copies of their talks go first: the rows that say which are deleted with the account.
    talk.delete_all(db, voice, user)
    db.delete_user(user)

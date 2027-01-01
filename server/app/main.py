from collections import Counter

from fastapi import Depends, FastAPI
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

from app import errors
from app.auth import TokenVerifier, signed_in
from app.limits import BodyLimit, one_learner
from app.routers import account, mock, speaking, talk
from app.services.claude import ClaudeClient
from app.services.elevenlabs import ElevenLabs
from app.services.supabase import Supabase
from app.settings import Section, Settings


class Health(BaseModel):
    ok: bool
    # The sections that can be used on this server (docs/contracts/api.md).
    open: list[Section]


def create_app(settings: Settings | None = None) -> FastAPI:
    settings = settings or Settings()
    # The OpenAPI schema is read with app.openapi() when the client is generated, not served.
    # "function": a learner's place is given back once the route has answered, not after what runs behind the answer.
    dependencies = [Depends(signed_in), Depends(one_learner, scope="function")]
    app = FastAPI(openapi_url=None, dependencies=dependencies, responses=errors.RESPONSES)
    app.state.settings = settings
    app.state.supabase = Supabase(settings.supabase_url, settings.supabase_secret_key.get_secret_value())
    app.state.verifier = TokenVerifier(settings.supabase_url)
    key, agent = settings.elevenlabs_api_key.get_secret_value(), settings.elevenlabs_agent_id
    app.state.elevenlabs = ElevenLabs(key, agent) if key and agent else None
    app.state.scribe = ElevenLabs(key, agent) if key else None
    key = settings.anthropic_api_key.get_secret_value()
    app.state.claude = ClaudeClient(key) if key else None
    errors.install(app)
    app.state.in_flight = Counter()
    # Pinyin is asked for every turn of a talk at once, and has its own limit a minute.
    app.state.unbounded = {talk.pinyin_of_turn}
    app.add_middleware(BodyLimit)
    # Added last, so it is outermost: an error, a crash too, is readable by the app.
    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.origins,
        allow_methods=["GET", "POST", "DELETE"],
        allow_headers=["authorization", "content-type"],
    )

    # async, so it answers even while every worker thread is busy.
    @app.get("/health")
    async def health() -> Health:
        return Health(ok=True, open=settings.open_sections)

    app.state.public = {health}

    # Feature routers are registered here, with app.include_router(...); they are signed-in only. A router takes
    # what it needs as UserId, Database and AppSettings.
    app.include_router(account.router)
    app.include_router(mock.router)
    app.include_router(talk.router)
    app.include_router(speaking.router)

    return app

from fastapi import Depends, FastAPI

from app import errors
from app.auth import TokenVerifier, signed_in
from app.routers import account
from app.services.supabase import Supabase
from app.settings import Settings


def create_app(settings: Settings | None = None) -> FastAPI:
    settings = settings or Settings()
    # The OpenAPI schema is read with app.openapi() when the client is generated, not served.
    app = FastAPI(openapi_url=None, dependencies=[Depends(signed_in)])
    app.state.settings = settings
    app.state.supabase = Supabase(settings.supabase_url, settings.supabase_secret_key.get_secret_value())
    app.state.verifier = TokenVerifier(settings.supabase_url)
    errors.install(app)

    # async, so it answers even while every worker thread is busy.
    @app.get("/health")
    async def health() -> dict[str, str]:
        return {"status": "ok"}

    app.state.public = {health}

    # Feature routers are registered here, with app.include_router(...); they are signed-in only. A router takes
    # what it needs as UserId, Database and AppSettings.
    app.include_router(account.router)

    return app

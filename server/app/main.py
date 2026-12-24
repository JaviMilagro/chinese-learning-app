from fastapi import FastAPI

from app import errors
from app.auth import TokenVerifier
from app.settings import Settings


def create_app(settings: Settings | None = None) -> FastAPI:
    settings = settings or Settings()
    # The OpenAPI schema is read with app.openapi() when the client is generated, not served.
    app = FastAPI(openapi_url=None)
    app.state.verifier = TokenVerifier(settings.supabase_url)
    errors.install(app)

    @app.get("/health")
    def health() -> dict[str, str]:
        return {"status": "ok"}

    return app

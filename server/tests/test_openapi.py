"""What OpenAPI says, from which the app's types are generated, and who may read an answer."""

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient
from pydantic import BaseModel

from app.main import create_app
from app.settings import Settings
from tests.conftest import KEY, URL

APP = "https://app.example"


class Body(BaseModel):
    text: str


def configured(origins: str) -> FastAPI:
    return create_app(Settings(_env_file=None, supabase_url=URL, supabase_secret_key=KEY, app_origins=origins))


def test_every_route_announces_the_one_error_shape(app: FastAPI) -> None:
    # A route with a body, for which FastAPI would announce a 422 of its own.
    @app.post("/probe")
    def probe(body: Body) -> None:
        pass

    schema = app.openapi()
    operations = [operation for path in schema["paths"].values() for operation in path.values()]
    assert len(operations) >= 3
    for operation in operations:
        assert "422" not in operation["responses"]
        shape = operation["responses"]["default"]["content"]["application/json"]["schema"]
        assert shape == {"$ref": "#/components/schemas/ErrorResponse"}
    assert "HTTPValidationError" not in schema["components"]["schemas"]


def preflight(client: TestClient, origin: str) -> str | None:
    headers = {
        "Origin": origin,
        "Access-Control-Request-Method": "DELETE",
        "Access-Control-Request-Headers": "authorization",
    }
    return client.options("/account", headers=headers).headers.get("access-control-allow-origin")


def test_only_the_apps_own_addresses_may_read_an_answer() -> None:
    client = TestClient(configured(f"http://localhost:5173, {APP}"))
    assert preflight(client, APP) == APP
    assert preflight(client, "https://other.example") is None
    # An error is readable too, or the app cannot tell what went wrong.
    refused = client.delete("/account", headers={"Origin": APP})
    assert (refused.status_code, refused.headers["access-control-allow-origin"]) == (401, APP)


def test_a_crash_is_readable_too() -> None:
    app = configured(APP)

    @app.get("/probe")
    def probe() -> None:
        raise RuntimeError("boom")

    app.state.public.add(probe)
    answer = TestClient(app).get("/probe", headers={"Origin": APP})
    assert (answer.status_code, answer.headers["access-control-allow-origin"]) == (500, APP)


def test_no_address_is_allowed_unless_one_is_set(client: TestClient) -> None:
    assert preflight(client, APP) is None


@pytest.mark.parametrize("origins", ["*", "app.example", f"{APP}/", f"{APP}/path", f"{APP},*"])
def test_a_setting_that_is_no_origin_is_refused(origins: str) -> None:
    with pytest.raises(ValueError, match="origin"):
        configured(origins)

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


def preflight(client: TestClient, origin: str, method: str = "DELETE") -> tuple[int, str | None]:
    headers = {
        "Origin": origin,
        "Access-Control-Request-Method": method,
        "Access-Control-Request-Headers": "authorization, content-type",
    }
    answer = client.options("/account", headers=headers)
    return answer.status_code, answer.headers.get("access-control-allow-origin")


@pytest.mark.parametrize("method", ["GET", "POST", "DELETE"])
def test_the_app_may_send_its_calls(method: str) -> None:
    # A refused preflight names the origin too: the status is what a browser goes by.
    assert preflight(TestClient(configured(APP)), APP, method) == (200, APP)


def test_only_the_apps_own_addresses_may_read_an_answer() -> None:
    client = TestClient(configured(f"http://localhost:5173, {APP}"))
    assert preflight(client, APP) == (200, APP)
    assert preflight(client, "https://other.example") == (400, None)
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
    assert preflight(client, APP) == (400, None)


@pytest.mark.parametrize(
    "origins",
    [
        "*",
        "app.example",
        "ftp://app.example",
        "https://",
        f"{APP}/",
        f"{APP}/path",
        f"{APP},*",
        "https://*.app.example",
        "https://App.example",
        "http://LocalHost:5173",
        f"{APP}:443",
        "http://app.example:80",
        f"{APP}:0",
        f"{APP}:65536",
        f"{APP}:abc",
        "https://user@app.example",
        f"{APP}.",
    ],
)
def test_a_setting_that_is_no_origin_is_refused(origins: str) -> None:
    with pytest.raises(ValueError, match="origin"):
        configured(origins)


def test_the_origins_a_browser_sends_are_taken() -> None:
    origins = ["http://localhost:5173", "http://127.0.0.1", "http://[::1]:8080", APP, "https://app.example:8443"]
    assert (
        Settings(_env_file=None, supabase_url=URL, supabase_secret_key=KEY, app_origins=",".join(origins)).origins
        == origins
    )

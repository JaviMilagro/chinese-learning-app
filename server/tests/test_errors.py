"""docs/contracts/api.md, rule 2, and the health route."""

import re
from datetime import UTC, datetime
from pathlib import Path

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient
from pydantic import BaseModel, ValidationError

from app.errors import ERRORS, ApiError, Code
from app.settings import Settings
from tests.conftest import KEY, URL

CONTRACT = Path(__file__).parents[2] / "docs" / "contracts" / "api.md"


class Body(BaseModel):
    text: str


@pytest.fixture(autouse=True)
def routes(app: FastAPI) -> None:
    @app.get("/raise/{code}")
    def fail(code: Code) -> None:
        resets_at = datetime(2026, 12, 25, tzinfo=UTC) if code == Code.CAP_REACHED else None
        raise ApiError(code, resets_at)

    @app.post("/body")
    def body(body: Body) -> None:
        raise RuntimeError(f"secret learner text: {body.text}")


def test_every_code_of_the_contract_has_its_status() -> None:
    rows = re.findall(r"^\s*\| (\d{3}) \| `(\w+)` \|", CONTRACT.read_text("utf-8"), re.MULTILINE)
    table = {code: int(status) for status, code in rows}
    ours = {code.value: status for code, (status, _) in ERRORS.items()}
    # "internal" is the answer to a crash, which the table does not name.
    assert ours == table | {"internal": 500}


@pytest.mark.parametrize("code", Code)
def test_every_code_has_the_one_shape(client: TestClient, code: Code) -> None:
    response = client.get(f"/raise/{code}")
    status, message = ERRORS[code]
    expected = {"code": code.value, "message": message}
    if code == Code.CAP_REACHED:
        expected["resetsAt"] = "2026-12-25T00:00:00Z"
    assert (response.status_code, response.json()) == (status, {"error": expected})


@pytest.mark.parametrize(
    ("method", "path", "body", "status", "code"),
    [
        ("GET", "/nowhere", None, 404, "not_found"),
        ("DELETE", "/health", None, 404, "not_found"),
        ("POST", "/body", '{"text": 7}', 422, "invalid"),
        ("POST", "/body", '{"text": "secret', 422, "invalid"),
        ("GET", "/raise/secret", None, 422, "invalid"),
    ],
)
def test_framework_errors_have_the_one_shape(
    client: TestClient, method: str, path: str, body: str | None, status: int, code: str
) -> None:
    response = client.request(method, path, content=body, headers={"Content-Type": "application/json"})
    assert (response.status_code, response.json()["error"]["code"]) == (status, code)
    assert "secret" not in response.text


def test_a_crash_says_and_logs_nothing_private(client: TestClient, caplog: pytest.LogCaptureFixture) -> None:
    response = client.post("/body", json={"text": "我喜欢你"})
    assert (response.status_code, response.json()["error"]["code"]) == (500, "internal")
    assert "crash POST /body RuntimeError at " in caplog.text
    for private in ("我喜欢你", "secret learner text"):
        assert private not in caplog.text + response.text


def test_health_says_nothing_else(client: TestClient) -> None:
    assert client.get("/health").json() == {"status": "ok"}
    assert client.get("/openapi.json").status_code == 404
    assert client.get("/docs").status_code == 404


@pytest.mark.parametrize("url", ["", "http://project.supabase.co", "https://a.supabase.co/rest/v1", "a.supabase.co"])
def test_a_wrong_project_url_stops_the_start(url: str) -> None:
    with pytest.raises(ValidationError):
        Settings(_env_file=None, supabase_url=url, supabase_secret_key=KEY)


@pytest.mark.parametrize("key", ["", "sb_publishable_abc", "eyJhbGciOiJIUzI1NiJ9.e30.x"])
def test_only_a_secret_key_starts_and_is_not_repeated(key: str) -> None:
    with pytest.raises(ValidationError) as error:
        Settings(_env_file=None, supabase_url=URL, supabase_secret_key=key)
    assert not key or key not in str(error.value)


def test_a_trailing_slash_is_dropped() -> None:
    settings = Settings(_env_file=None, supabase_url="https://a.supabase.co/", supabase_secret_key=KEY)
    assert settings.supabase_url == "https://a.supabase.co"

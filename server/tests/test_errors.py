"""docs/contracts/api.md, rule 2, and the health route."""

import re
from datetime import UTC, datetime
from pathlib import Path
from typing import Any

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient
from pydantic import BaseModel, ValidationError

from app.errors import ERRORS, ApiError, Code
from app.main import create_app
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

    app.state.public |= {fail, body}


def test_every_code_of_the_contract_has_its_status() -> None:
    rows = re.findall(r"^\s*\| (\d{3}) \| `(\w+)` \|", CONTRACT.read_text("utf-8"), re.MULTILINE)
    table = {code: int(status) for status, code in rows}
    ours = {code.value: status for code, (status, _) in ERRORS.items()}
    assert ours == table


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


def test_the_log_names_the_route_not_what_was_asked(
    app: FastAPI, client: TestClient, caplog: pytest.LogCaptureFixture
) -> None:
    @app.get("/crash/{word}")
    def crash(word: str) -> None:
        raise RuntimeError(word)

    app.state.public.add(crash)
    assert client.get("/crash/privateword").status_code == 500
    assert "crash GET /crash/{word} RuntimeError at " in caplog.text
    # The test client logs the address it asked for under its own name.
    ours = [record.getMessage() for record in caplog.records if record.name == "app"]
    assert not any("privateword" in line for line in ours)


def test_health_says_nothing_else(client: TestClient) -> None:
    assert set(client.get("/health").json()) == {"ok", "open"}
    assert client.get("/openapi.json").status_code == 404
    assert client.get("/docs").status_code == 404


@pytest.mark.parametrize(
    "url",
    [
        "",
        "http://project.supabase.co",
        "http://localhost:54321",
        "https://a.supabase.co/rest/v1",
        "https://a.supabase.co?x=1",
        "https://a.supabase.co#x",
        "a.supabase.co",
    ],
)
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


SECRET = "sb_secret_PROBEVALUE123456"


@pytest.mark.parametrize("url", [None, "http://a.supabase.co", f"https://{SECRET}\uff03.co"])
def test_a_refused_start_repeats_no_part_of_a_key(url: str | None) -> None:
    values: dict[str, Any] = {"supabase_secret_key": SECRET} | ({} if url is None else {"supabase_url": url})
    with pytest.raises(ValidationError) as error:
        Settings(_env_file=None, **values)
    assert "PROBEVALUE" not in str(error.value)


def test_settings_are_read_from_the_env_file(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    assert Settings.model_config["env_file"] == Path(__file__).parents[1] / ".env"
    env = tmp_path / ".env"
    env.write_text(f"SUPABASE_URL=https://fromfile.supabase.co\nSOMETHING_ELSE=1\nSUPABASE_SECRET_KEY={KEY}\n", "utf-8")
    monkeypatch.setitem(Settings.model_config, "env_file", env)
    # An empty variable does not hide the file's value.
    monkeypatch.setenv("SUPABASE_URL", "")
    assert Settings().supabase_url == "https://fromfile.supabase.co"


# Given, so that no variable of the machine is read.
NOTHING: dict[str, Any] = dict.fromkeys(
    ["anthropic_api_key", "elevenlabs_api_key", "elevenlabs_agent_id", "elevenlabs_voice_id"], ""
)
NOTHING["speaking_open"] = "false"
KEYS: dict[str, Any] = {"anthropic_api_key": "sk-ant-private", "elevenlabs_api_key": "xi-private"}
AGENT: dict[str, Any] = {"elevenlabs_agent_id": "agent-private", "elevenlabs_voice_id": "voice-private"}


@pytest.mark.parametrize(
    ("settings", "sections"),
    [
        (KEYS | AGENT, ["talk", "marking"]),
        (KEYS | AGENT | {"speaking_open": "true"}, ["talk", "speaking", "marking"]),
        (KEYS | {"speaking_open": "true"}, ["speaking", "marking"]),
        (KEYS | {"elevenlabs_agent_id": "agent-private"}, ["marking"]),
        (KEYS | {"elevenlabs_voice_id": "voice-private"}, ["marking"]),
        (AGENT | {"anthropic_api_key": "sk-ant-private", "speaking_open": "true"}, ["marking"]),
        (AGENT | {"elevenlabs_api_key": "xi-private", "speaking_open": "true"}, []),
        ({"speaking_open": "true"}, []),
        ({}, []),
        # Blank is not set.
        (KEYS | AGENT | {"anthropic_api_key": " ", "speaking_open": "true"}, []),
        (KEYS | AGENT | {"elevenlabs_api_key": " ", "speaking_open": "true"}, ["marking"]),
        (KEYS | AGENT | {"elevenlabs_agent_id": " "}, ["marking"]),
        (KEYS | AGENT | {"elevenlabs_voice_id": " "}, ["marking"]),
    ],
)
def test_health_names_the_open_sections(settings: dict[str, Any], sections: list[str]) -> None:
    app = create_app(Settings(_env_file=None, supabase_url=URL, supabase_secret_key=KEY, **(NOTHING | settings)))
    response = TestClient(app).get("/health")
    # Without a token, and with no value of a setting in it.
    assert response.json() == {"ok": True, "open": sections}
    assert "private" not in response.text


def test_speaking_is_closed_unless_someone_opens_it(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.delenv("SPEAKING_OPEN", raising=False)
    given = NOTHING | KEYS
    del given["speaking_open"]
    assert "speaking" not in Settings(_env_file=None, supabase_url=URL, supabase_secret_key=KEY, **given).open_sections

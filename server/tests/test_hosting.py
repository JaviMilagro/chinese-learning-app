"""docs/contracts/api.md, Upload limits: what the server refuses by itself, as the hosts set no limit."""

import re
from collections.abc import Iterator
from pathlib import Path
from typing import Any
from uuid import uuid4

import anyio
import httpx2
import pytest
from fastapi import BackgroundTasks, FastAPI
from fastapi.routing import APIRoute
from fastapi.testclient import TestClient

from app.auth import signed_in
from app.limits import AT_ONCE, MAX_BODY_BYTES
from app.settings import Settings

USER = uuid4()


@pytest.fixture
def api(app: FastAPI, client: TestClient) -> TestClient:
    app.dependency_overrides[signed_in] = lambda: USER
    return client


def routes(app: FastAPI) -> list[tuple[str, str]]:
    schema = app.openapi()["paths"]
    return [(method.upper(), path.replace("{id}", str(uuid4()))) for path in schema for method in schema[path]]


def refused(response: httpx2.Response) -> None:
    assert (response.status_code, response.json()["error"]["code"]) == (422, "invalid")


def test_a_body_that_says_it_is_too_large_is_refused_on_every_route(app: FastAPI, api: TestClient) -> None:
    assert len(routes(app)) > 5
    for method, path in routes(app):
        # Nothing of it is read: only its length says how large it would be.
        refused(api.request(method, path, headers={"content-length": str(MAX_BODY_BYTES + 1)}))
    refused(api.get("/health", headers={"content-length": "many"}))


@pytest.mark.parametrize("path", ["/mock/results", "/speaking/transcribe"])
def test_a_body_without_a_length_is_read_no_further_than_the_limit(app: FastAPI, path: str) -> None:
    app.dependency_overrides[signed_in] = lambda: USER
    app.state.settings = app.state.settings.model_copy(update={"speaking_open": True})
    sent: list[int] = []
    answered: list[Any] = []

    async def receive() -> dict[str, Any]:
        sent.append(1)
        # Ten times the limit, if all of it were asked for.
        return {"type": "http.request", "body": b"1" * (MAX_BODY_BYTES // 10), "more_body": len(sent) < 100}

    async def send(message: Any) -> None:
        answered.append(message)

    kind = b"audio/webm" if path.startswith("/speaking") else b"application/json"
    scope = {
        "type": "http",
        "method": "POST",
        "path": path,
        "raw_path": path.encode(),
        "query_string": b"",
        "headers": [(b"content-type", kind)],
        "scheme": "https",
        "server": ("api.test", 443),
        "client": ("127.0.0.1", 1),
        "root_path": "",
    }
    anyio.run(app, scope, receive, send)
    assert answered[0]["status"] == 422
    assert len(sent) == 11


def test_a_body_at_the_limit_is_read(api: TestClient) -> None:
    # Refused for what it holds, by the route: 404 would be a body never looked at.
    refused(api.post("/mock/results", content=b" " * MAX_BODY_BYTES, headers={"content-type": "application/json"}))


def test_the_refusal_is_readable_by_the_app(app: FastAPI) -> None:
    from app.main import create_app

    served = create_app(app.state.settings.model_copy(update={"app_origins": "https://app.test"}))
    response = TestClient(served).post(
        "/mock/results", headers={"origin": "https://app.test", "content-length": str(MAX_BODY_BYTES + 1)}
    )
    assert response.headers["access-control-allow-origin"] == "https://app.test"


@pytest.fixture
def slow(app: FastAPI) -> Iterator[anyio.Event]:
    """A route that answers once it is let go."""
    app.dependency_overrides[signed_in] = lambda: USER
    let_go = anyio.Event()

    async def wait() -> None:
        await let_go.wait()

    app.add_api_route("/slow", wait)
    yield let_go
    app.router.routes = [
        route for route in app.router.routes if not (isinstance(route, APIRoute) and route.path == "/slow")
    ]


def test_one_learner_is_answered_only_so_often_at_once(app: FastAPI, slow: anyio.Event) -> None:
    async def run() -> list[int]:
        statuses: list[int] = []
        transport = httpx2.ASGITransport(app)
        async with httpx2.AsyncClient(transport=transport, base_url="https://api.test") as client:

            async def ask() -> None:
                statuses.append((await client.get("/slow")).status_code)

            async with anyio.create_task_group() as group:
                for _ in range(AT_ONCE):
                    group.start_soon(ask)
                while app.state.in_flight[USER] < AT_ONCE:
                    await anyio.sleep(0.01)
                # One more is refused.
                await ask()
                slow.set()
            # Their places are free again.
            await ask()
        return statuses

    async def in_time() -> list[int]:
        # Without the limit the last one waits for ever: it fails instead.
        with anyio.fail_after(30):
            return await run()

    statuses = anyio.run(in_time)
    assert statuses == [503] + [200] * (AT_ONCE + 1)
    assert not app.state.in_flight


def test_a_request_that_fails_gives_its_place_back(app: FastAPI, api: TestClient) -> None:
    for _ in range(AT_ONCE + 1):
        refused(api.post("/mock/results", json={}))
    assert not app.state.in_flight


def test_a_place_is_given_back_before_the_work_behind_the_answer(app: FastAPI, api: TestClient) -> None:
    held: list[int] = []

    def answer(tasks: BackgroundTasks) -> None:
        tasks.add_task(lambda: held.append(app.state.in_flight[USER]))

    app.add_api_route("/behind", answer)
    try:
        assert api.get("/behind").status_code == 200
    finally:
        app.router.routes = [r for r in app.router.routes if not (isinstance(r, APIRoute) and r.path == "/behind")]
    assert held == [0]


# render.yaml gives a value to a setting by its name in capitals: a name the settings do not read would do nothing,
# and the published server would keep the default.
def test_the_published_servers_settings_are_ones_the_server_reads() -> None:
    written = (Path(__file__).parents[2] / "render.yaml").read_text("utf-8")
    names = re.findall(r"^ +- key: (\w+)$", written, re.MULTILINE)
    assert {name for name in names if name != "PYTHON_VERSION"} <= {field.upper() for field in Settings.model_fields}
    plain = dict(re.findall(r'^ +- key: (APP_CAP_\w+)\n +value: "(\d+)"$', written, re.MULTILINE))
    assert {name: int(value) for name, value in plain.items()} == {
        "APP_CAP_TALK_SECONDS": 600,
        "APP_CAP_WRITING_CHECK": 40,
        "APP_CAP_MOCK_MARKING": 4,
        "APP_CAP_SPEAKING_FEEDBACK": 6,
        "APP_CAP_SPEAKING_TRANSCRIPTS": 120,
        "APP_CAP_TTS_CHARACTERS": 2000,
        "APP_CAP_TALK_FEEDBACK": 6,
    }

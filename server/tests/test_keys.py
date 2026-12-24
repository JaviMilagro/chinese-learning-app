"""The key set of app/keys.py, and what a request is answered when it cannot be had."""

import json
import threading
import time
from collections.abc import Iterator
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from typing import Any

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient

from app import keys as module
from app.auth import TokenVerifier
from app.keys import KeySet, KeysUnavailable
from tests.conftest import URL
from tests.test_auth import EC, get, jwk, token

GOOD = json.dumps({"keys": [jwk("ec", EC)]}).encode()


class Source:
    """A JWKS address that can be made to fail or to hang."""

    def __init__(self) -> None:
        self.calls = 0
        self.answer: bytes | Exception = GOOD
        self.open = threading.Event()
        self.open.set()
        self.now = 1000.0

    def fetch(self, url: str) -> bytes:
        self.calls += 1
        self.open.wait(10)
        if isinstance(self.answer, Exception):
            raise self.answer
        return self.answer

    def keys(self) -> KeySet:
        return KeySet("https://unused", self.fetch, lambda: self.now)


@pytest.fixture
def source() -> Iterator[Source]:
    source = Source()
    yield source
    source.open.set()


def settle(keys: KeySet) -> None:
    assert keys._done.wait(5)


BROKEN = {
    "a web page": b"<html>maintenance</html>",
    "a list": b"[]",
    "no keys": b'{"keys": []}',
    "an empty object": b"{}",
    "keys that are not keys": b'{"keys": [1]}',
    "cut off": ConnectionResetError(),
    "no answer": OSError(),
}


@pytest.mark.parametrize("answer", BROKEN.values(), ids=BROKEN.keys())
def test_no_usable_key_set_is_503_not_a_bad_token(
    app: FastAPI, client: TestClient, source: Source, answer: bytes | Exception
) -> None:
    source.answer = answer
    app.state.verifier = TokenVerifier(URL, source.keys())

    @app.get("/me")
    def me() -> None:
        return None

    response = get(client, token())
    assert (response.status_code, response.json()["error"]["code"]) == (503, "provider_unavailable")


def test_an_unknown_id_in_a_good_set_is_a_bad_token(source: Source) -> None:
    assert source.keys().get("gone") is None


def test_many_unknown_ids_against_a_failing_address_fetch_once(source: Source) -> None:
    source.answer = OSError()
    keys = source.keys()
    for number in range(200):
        with pytest.raises(KeysUnavailable):
            keys.get(f"gone-{number}")
    assert source.calls == 1
    source.now += module.COOLDOWN
    with pytest.raises(KeysUnavailable):
        keys.get("gone")
    assert source.calls == 2


def test_a_known_key_answers_while_a_fetch_hangs(source: Source, app: FastAPI, client: TestClient) -> None:
    keys = source.keys()
    assert keys.get("ec")
    source.open.clear()
    source.now += module.FRESH  # due for a refresh, which now hangs
    started = time.monotonic()
    assert keys.get("ec")
    source.now += module.COOLDOWN
    assert keys.get("ec")
    assert client.get("/health").status_code == 200
    assert time.monotonic() - started < 1


def test_an_old_key_is_refreshed_and_one_too_old_is_dropped(source: Source) -> None:
    keys = source.keys()
    assert keys.get("ec")
    source.answer = OSError()
    source.now += module.KEEP - 1
    assert keys.get("ec")
    settle(keys)
    source.now += 1
    with pytest.raises(KeysUnavailable):
        keys.get("ec")


def test_no_request_waits_for_a_fetch_past_the_time_limit(source: Source, monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(module, "TIME_LIMIT", 0.2)
    source.open.clear()
    keys = KeySet("https://unused", source.fetch)
    for _ in range(3):
        started = time.monotonic()
        with pytest.raises(KeysUnavailable):
            keys.get("ec")
        assert time.monotonic() - started < 1
    assert source.calls == 1


@pytest.fixture
def address(monkeypatch: pytest.MonkeyPatch) -> Iterator[Any]:
    """A real server on this machine, so the download's own limits are tried."""
    monkeypatch.setattr(module, "TIME_LIMIT", 0.5)
    servers = []

    def serve(status: int, body: bytes, pause: float = 0) -> str:
        class Handler(BaseHTTPRequestHandler):
            def do_GET(self) -> None:
                self.send_response(status)
                self.send_header("Content-Length", str(len(body)))
                self.end_headers()
                try:
                    for byte in [body[i : i + 1] for i in range(len(body))] if pause else [body]:
                        time.sleep(pause)
                        self.wfile.write(byte)
                except OSError:
                    pass

            def log_message(self, *args: Any) -> None:
                pass

        server = ThreadingHTTPServer(("127.0.0.1", 0), Handler)
        threading.Thread(target=server.serve_forever, daemon=True).start()
        servers.append(server)
        return f"http://127.0.0.1:{server.server_port}/jwks.json"

    yield serve
    for server in servers:
        server.shutdown()


def test_the_download(address: Any) -> None:
    assert module.download(address(200, GOOD)) == GOOD
    for status in (302, 500):
        with pytest.raises(KeysUnavailable):
            module.download(address(status, GOOD))
    with pytest.raises(KeysUnavailable):
        module.download(address(200, b" " * (module.MAX_BYTES + 1)))


@pytest.mark.parametrize(("body", "pause"), [(GOOD, 0.05), (b"x", 2)], ids=["a slow drip", "silence"])
def test_the_download_has_a_time_limit(address: Any, body: bytes, pause: float) -> None:
    started = time.monotonic()
    with pytest.raises(Exception):  # noqa: B017 - our own error for the drip, the client's timeout for silence
        module.download(address(200, body, pause))
    assert time.monotonic() - started < 1.5

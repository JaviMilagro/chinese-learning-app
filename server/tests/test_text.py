"""app/text.py on a route of its own: what no database or model can take is refused on every route."""

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient

from app.auth import signed_in


@pytest.fixture
def send(app: FastAPI) -> TestClient:
    @app.post("/said")
    def said(body: dict[str, object]) -> None:
        return None

    app.dependency_overrides[signed_in] = lambda: None
    return TestClient(app)


def post(send: TestClient, body: str) -> int:
    return send.post("/said", content=body, headers={"content-type": "application/json"}).status_code


@pytest.mark.parametrize(
    "body",
    [
        r'{"text": "a\ud800b"}',
        r'{"text": "a\udfffb"}',
        r'{"text": "a\u0000b"}',
        r'{"turns": [{"zh": "\ud800"}]}',
        r'{"\ud800": 1}',
    ],
)
def test_what_is_not_text_is_refused(send: TestClient, body: str) -> None:
    assert post(send, body) == 422


@pytest.mark.parametrize("body", [r'{"text": "好 \ud83d\ude00"}', '{"n": 1, "none": null}'])
def test_text_goes_through(send: TestClient, body: str) -> None:
    assert post(send, body) == 200


def test_a_body_that_is_not_json_is_the_routes_to_refuse(send: TestClient) -> None:
    assert post(send, "not json") == 422

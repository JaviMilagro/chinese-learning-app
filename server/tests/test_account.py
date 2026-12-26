"""DELETE /account. Supabase's Auth admin API is stood in for; supabase/tests/schema_test.py checks that deleting the
auth user clears every table.
"""

import logging
from collections.abc import Callable
from uuid import UUID

import httpx2
import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient

from app.services.supabase import Supabase
from tests.conftest import KEY, URL
from tests.test_auth import USER, Keys, keys, token

__all__ = ["keys"]  # the fixture that lets the app accept the tokens made here

OTHER = "00000000-0000-0000-0000-00000000000b"
TOKEN = token()


class Auth:
    """The admin API as far as deletion goes: what was asked, and who is still there."""

    def __init__(self) -> None:
        self.users = {USER, OTHER}
        self.asked: list[httpx2.Request] = []
        self.answer: Callable[[httpx2.Request], httpx2.Response] | None = None

    def __call__(self, request: httpx2.Request) -> httpx2.Response:
        self.asked.append(request)
        if self.answer:
            return self.answer(request)
        user = request.url.path.removeprefix("/auth/v1/admin/users/")
        if user not in self.users:
            body = {"code": 404, "error_code": "user_not_found", "msg": "User not found"}
            return httpx2.Response(404, json=body)
        self.users.remove(user)
        return httpx2.Response(200, json={})


@pytest.fixture
def auth(app: FastAPI, keys: Keys) -> Auth:
    auth = Auth()
    app.state.supabase = Supabase(URL, KEY, httpx2.MockTransport(auth))
    return auth


def delete(client: TestClient, value: str = TOKEN) -> httpx2.Response:
    return client.delete("/account", headers={"Authorization": f"Bearer {value}"})


def test_the_learner_of_the_token_is_deleted(client: TestClient, auth: Auth) -> None:
    response = delete(client)
    assert (response.status_code, response.content) == (204, b"")
    assert auth.users == {OTHER}
    [asked] = auth.asked
    assert (asked.method, str(asked.url)) == ("DELETE", f"{URL}/auth/v1/admin/users/{UUID(USER)}")
    # The key goes in apikey only, and nothing asks for the user to be kept (a soft delete).
    assert asked.headers["apikey"] == KEY
    assert "authorization" not in asked.headers
    assert asked.content == b""


def test_no_one_else_can_be_named(client: TestClient, auth: Auth) -> None:
    response = client.request(
        "DELETE",
        f"/account?id={OTHER}&user_id={OTHER}",
        headers={"Authorization": f"Bearer {TOKEN}"},
        json={"id": OTHER, "user_id": OTHER},
    )
    assert response.status_code == 204
    assert auth.users == {OTHER}
    assert client.delete(f"/account/{OTHER}", headers={"Authorization": f"Bearer {TOKEN}"}).status_code == 404


def test_nobody_is_deleted_without_a_token(client: TestClient, auth: Auth) -> None:
    assert client.delete("/account").status_code == 401
    assert delete(client, "abc").status_code == 401
    assert auth.asked == []


def test_asking_again_succeeds(client: TestClient, auth: Auth) -> None:
    assert [delete(client).status_code, delete(client).status_code] == [204, 204]


def cut(request: httpx2.Request) -> httpx2.Response:
    raise httpx2.ConnectError(f"no route to {request.url}")


def slow(request: httpx2.Request) -> httpx2.Response:
    raise httpx2.ReadTimeout("slow")


UNAVAILABLE = {
    "no connection": cut,
    "no answer": slow,
    "too many": lambda request: httpx2.Response(429),
    "server error": lambda request: httpx2.Response(500),
    "gateway": lambda request: httpx2.Response(503, text="<html>"),
}

# Nothing was deleted, and it must not be said that something was.
REFUSED = {
    "wrong address": lambda request: httpx2.Response(404, text="<html>no such page</html>"),
    "another 404": lambda request: httpx2.Response(404, json={"error_code": "not_found"}),
    # A user who is already gone is Auth's 404, and no other status.
    "not found, but not a 404": lambda request: httpx2.Response(400, json={"error_code": "user_not_found"}),
    "not an object": lambda request: httpx2.Response(404, json=["user_not_found"]),
    "bad key": lambda request: httpx2.Response(401, json={"msg": "Invalid API key"}),
    "forbidden": lambda request: httpx2.Response(403),
    "redirect": lambda request: httpx2.Response(302, headers={"location": "https://elsewhere.example"}),
    # A success that is not Auth's: only 200 with an object and no error in it says the user is gone.
    "login page": lambda request: httpx2.Response(200, text="<html>Sign in</html>"),
    "empty": lambda request: httpx2.Response(200),
    "not a JSON object": lambda request: httpx2.Response(200, json=[]),
    "error in a 200": lambda request: httpx2.Response(200, json={"error": "server_error"}),
    "error code in a 200": lambda request: httpx2.Response(200, json={"error_code": "unexpected_failure"}),
    "created": lambda request: httpx2.Response(201, json={}),
    "accepted": lambda request: httpx2.Response(202, json={}),
    "no content": lambda request: httpx2.Response(204),
}


@pytest.mark.parametrize(
    ("answer", "status", "code"),
    [(answer, 503, "provider_unavailable") for answer in UNAVAILABLE.values()]
    + [(answer, 500, "internal") for answer in REFUSED.values()],
    ids=[*UNAVAILABLE, *REFUSED],
)
def test_a_failed_deletion_says_so_and_tells_nothing(
    client: TestClient,
    auth: Auth,
    caplog: pytest.LogCaptureFixture,
    answer: Callable[[httpx2.Request], httpx2.Response],
    status: int,
    code: str,
) -> None:
    auth.answer = answer
    caplog.set_level(logging.WARNING)
    response = delete(client)
    assert (response.status_code, response.json()["error"]["code"]) == (status, code)
    # Once, and to Auth alone: a redirect that were followed would take the secret key with it.
    assert len(auth.asked) == 1
    for secret in (USER, TOKEN, KEY):
        assert secret not in response.text
        assert secret not in caplog.text
    assert auth.users == {USER, OTHER}

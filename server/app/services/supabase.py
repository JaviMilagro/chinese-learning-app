"""The database, through Supabase's Data API with the secret key, which acts as service_role; and the one call to its
Auth admin API, which deletes a learner.

The key is not a token, so it goes in the apikey header only (https://supabase.com/docs/guides/api/api-keys).
"""

from typing import Annotated, Any
from uuid import UUID

import httpx2
from fastapi import Depends, Request

from app.errors import ApiError, Code, ProviderError
from app.settings import auth_url


class Supabase:
    def __init__(self, url: str, secret_key: str, transport: httpx2.BaseTransport | None = None) -> None:
        self.auth = auth_url(url)
        self.client = httpx2.Client(
            base_url=f"{url}/rest/v1/", headers={"apikey": secret_key}, timeout=10, transport=transport
        )

    def rpc(self, function: str, **args: object) -> Any:
        response = self.client.post(f"rpc/{function}", json=args)
        response.raise_for_status()
        return response.json() if response.content else None

    def select(self, table: str, **params: str) -> list[dict[str, Any]]:
        response = self.client.get(table, params=params)
        response.raise_for_status()
        rows: list[dict[str, Any]] = response.json()
        return rows

    def insert(self, table: str, rows: list[dict[str, Any]], on_conflict: str) -> list[dict[str, Any]]:
        """Adds the rows and answers those added: one whose `on_conflict` columns are already taken is left as it is."""
        response = self.client.post(
            table,
            json=rows,
            params={"on_conflict": on_conflict},
            headers={"Prefer": "resolution=ignore-duplicates,return=representation"},
        )
        # The limit of rows per learner: asking again would fail the same way, so the app must not.
        body = _json_object(response)
        if response.status_code == 400 and body and body.get("message") == "row_limit":
            raise ApiError(Code.INVALID)
        response.raise_for_status()
        added: list[dict[str, Any]] = response.json()
        return added

    def update(self, table: str, values: dict[str, object], **params: str) -> list[dict[str, Any]]:
        """Changes the rows the filters name, in one statement, and answers them."""
        if not params:
            raise ValueError("an update needs a filter")
        response = self.client.patch(table, json=values, params=params, headers={"Prefer": "return=representation"})
        response.raise_for_status()
        rows: list[dict[str, Any]] = response.json()
        return rows

    def upsert(self, table: str, rows: list[dict[str, Any]], on_conflict: str) -> None:
        """Writes the rows in one statement, all or none; one whose `on_conflict` columns are taken is overwritten."""
        response = self.client.post(
            table,
            json=rows,
            params={"on_conflict": on_conflict},
            headers={"Prefer": "resolution=merge-duplicates,return=minimal"},
        )
        response.raise_for_status()

    def delete_user(self, user: UUID) -> None:
        """Deletes the auth user for good, and the database every row of theirs with it (on delete cascade).

        Only Auth's own answers count: 200 with a JSON object that carries no error, or its "user_not_found". So a
        user who is already gone counts as deleted, and a request whose answer was lost can be sent again while the
        token is valid. No connection, 429 or 5xx is a ProviderError; any other answer raises.
        """
        try:
            response = self.client.delete(f"{self.auth}/admin/users/{user}")
        except httpx2.TransportError:
            raise ProviderError from None
        if response.status_code == 429 or response.status_code >= 500:
            raise ProviderError
        # Anything else has deleted nothing that we know of: a login page or another 404 says nothing of the user.
        body = _json_object(response)
        if body is not None:
            if response.status_code == 200 and not body.keys() & {"error", "error_code"}:
                return
            if response.status_code == 404 and body.get("error_code") == "user_not_found":
                return
        response.raise_for_status()
        raise RuntimeError("Auth did not confirm the deletion")


def _json_object(response: httpx2.Response) -> dict[str, Any] | None:
    try:
        body = response.json()
    except ValueError:
        return None
    return body if isinstance(body, dict) else None


def get_supabase(request: Request) -> Supabase:
    supabase: Supabase = request.app.state.supabase
    return supabase


Database = Annotated[Supabase, Depends(get_supabase)]

"""The database, through Supabase's Data API with the secret key, which acts as service_role; and the one call to its
Auth admin API, which deletes a learner.

The key is not a token, so it goes in the apikey header only (https://supabase.com/docs/guides/api/api-keys).
"""

from typing import Annotated, Any
from uuid import UUID

import httpx2
from fastapi import Depends, Request

from app.errors import ProviderError


class Supabase:
    def __init__(self, url: str, secret_key: str, transport: httpx2.BaseTransport | None = None) -> None:
        self.auth = f"{url}/auth/v1"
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

    def delete_user(self, user: UUID) -> None:
        """Deletes the auth user for good, and the database every row of theirs with it (on delete cascade).

        A user who is already gone counts as deleted, so a request whose answer was lost can be sent again. No
        connection, 429 or 5xx is a ProviderError.
        """
        try:
            response = self.client.delete(f"{self.auth}/admin/users/{user}")
        except httpx2.TransportError:
            raise ProviderError from None
        if response.status_code == 429 or response.status_code >= 500:
            raise ProviderError
        # Auth's own words for it: any other 404, such as a wrong address, has deleted nothing.
        if response.status_code == 404 and _error_code(response) == "user_not_found":
            return
        response.raise_for_status()


def _error_code(response: httpx2.Response) -> object:
    try:
        body = response.json()
    except ValueError:
        return None
    return body.get("error_code") if isinstance(body, dict) else None


def get_supabase(request: Request) -> Supabase:
    supabase: Supabase = request.app.state.supabase
    return supabase


Database = Annotated[Supabase, Depends(get_supabase)]

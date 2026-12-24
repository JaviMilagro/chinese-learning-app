"""The database, through Supabase's Data API with the secret key, which acts as service_role.

The key is not a token, so it goes in the apikey header only (https://supabase.com/docs/guides/api/api-keys).
"""

from typing import Annotated, Any

import httpx2
from fastapi import Depends, Request


class Supabase:
    def __init__(self, url: str, secret_key: str, transport: httpx2.BaseTransport | None = None) -> None:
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


def get_supabase(request: Request) -> Supabase:
    supabase: Supabase = request.app.state.supabase
    return supabase


Database = Annotated[Supabase, Depends(get_supabase)]

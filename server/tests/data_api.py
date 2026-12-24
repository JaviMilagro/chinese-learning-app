"""Supabase's Data API as far as the tests need it: one request, one transaction, under the role its key gives."""

import json
from datetime import date
from typing import Any

import httpx2
import psycopg
from psycopg import sql

# The functions that answer with rows.
SETS = ("access_report", "purge_job")


def answer(address: str, request: httpx2.Request, role: str, claims: dict[str, Any]) -> httpx2.Response:
    name = request.url.path.removeprefix("/rest/v1/")
    body: dict[str, Any] = json.loads(request.content) if request.content else {}
    query: sql.Composable
    values = list(body.values())
    if name.startswith("rpc/"):
        function = name.removeprefix("rpc/")
        arguments = sql.SQL(",").join(sql.SQL("{} => %s").format(sql.Identifier(key)) for key in body)
        call = sql.SQL("{}({})").format(sql.Identifier("public", function), arguments)
        shape = "select to_jsonb(r) from {} r" if function in SETS else "select to_jsonb({})"
        query = sql.SQL(shape).format(call)
    elif request.method == "GET":
        params = dict(request.url.params)
        limit = int(params.pop("limit", "1000"))
        columns = params.pop("select", "*").split(",")
        wanted = [sql.SQL("{}::text = %s").format(sql.Identifier(column)) for column in params]
        values = [value.removeprefix("eq.") for value in params.values()]
        query = sql.SQL("select to_jsonb(r) from (select {} from {} where {} limit {}) r").format(
            sql.SQL(",").join(sql.SQL("*") if c == "*" else sql.Identifier(c) for c in columns),
            sql.Identifier("public", name),
            sql.SQL(" and ").join(wanted) if wanted else sql.SQL("true"),
            limit,
        )
    else:
        query = sql.SQL("insert into {} ({}) values ({})").format(
            sql.Identifier("public", name),
            sql.SQL(",").join(map(sql.Identifier, body)),
            sql.SQL(",").join(sql.Placeholder() * len(body)),
        )
    try:
        with psycopg.connect(address) as db:
            db.execute(sql.SQL("set local role {}").format(sql.Identifier(role)))
            db.execute("select set_config('request.jwt.claims', %s, true)", (json.dumps(claims),))
            cursor = db.execute(query, values)
            rows = [row[0] for row in cursor.fetchall()] if cursor.description else None
    except psycopg.Error as error:
        return httpx2.Response(403 if error.sqlstate == "42501" else 400, json={"code": error.sqlstate})
    if rows is None:
        return httpx2.Response(201)
    if name.startswith("rpc/") and name.removeprefix("rpc/") not in SETS:
        value = rows[0].isoformat() if isinstance(rows[0], date) else rows[0]
        return httpx2.Response(204) if value == "" else httpx2.Response(200, json=value)
    return httpx2.Response(200, json=rows)

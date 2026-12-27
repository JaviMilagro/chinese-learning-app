"""Supabase's Data API as far as the tests need it: one request, one transaction, under the role its key gives."""

import json
from datetime import date
from typing import Any

import httpx2
import psycopg
from psycopg import sql
from psycopg.types.json import Jsonb

# The functions that answer with rows.
SETS = ("access_report", "purge_job")


def _filters(params: dict[str, str]) -> tuple[list[sql.Composable], list[Any]]:
    """PostgREST's filters, as many as the server sends."""
    wanted: list[sql.Composable] = []
    values: list[Any] = []
    for column, value in params.items():
        name = sql.Identifier(column)
        if value in ("is.null", "not.is.null"):
            wanted.append(sql.SQL("{} is null" if value == "is.null" else "{} is not null").format(name))
            continue
        operator, _, operand = value.partition(".")
        compare = {"eq": "{} = %s", "neq": "{} <> %s", "lt": "{} < %s"}[operator]
        wanted.append(sql.SQL(compare).format(name))
        values.append(operand)
    return wanted, values


def answer(address: str, request: httpx2.Request, role: str, claims: dict[str, Any]) -> httpx2.Response:
    name = request.url.path.removeprefix("/rest/v1/")
    body: Any = json.loads(request.content) if request.content else {}
    query: sql.Composable
    # A list or an object is for a jsonb column, or a jsonb argument.
    values: list[Any] = []
    if isinstance(body, dict):
        values = [Jsonb(value) if isinstance(value, dict | list) else value for value in body.values()]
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
        column, _, way = params.pop("order", "").partition(".")
        assert way in ("", "asc")
        order = sql.SQL("order by {}").format(sql.Identifier(column)) if column else sql.SQL("")
        wanted, values = _filters(params)
        query = sql.SQL("select to_jsonb(r) from (select {} from {} where {} {} limit {}) r").format(
            sql.SQL(",").join(sql.SQL("*") if c == "*" else sql.Identifier(c) for c in columns),
            sql.Identifier("public", name),
            sql.SQL(" and ").join(wanted) if wanted else sql.SQL("true"),
            order,
            limit,
        )
    elif request.method == "PATCH":
        sets = sql.SQL(",").join(sql.SQL("{} = %s").format(sql.Identifier(key)) for key in body)
        wanted, filters = _filters(dict(request.url.params))
        query = sql.SQL("update {} as r set {} where {} returning to_jsonb(r)").format(
            sql.Identifier("public", name), sets, sql.SQL(" and ").join(wanted)
        )
        values += filters
    else:
        # As PostgREST does it: the columns named are written, the rest take their defaults.
        given = body if isinstance(body, list) else [body]
        named = sql.SQL(",").join(map(sql.Identifier, given[0]))
        table = sql.Identifier("public", name)
        query = sql.SQL("insert into {0} ({1}) select {1} from jsonb_populate_recordset(null::{0}, %s)").format(
            table, named
        )
        prefer = request.headers.get("prefer", "")
        if "resolution=" in prefer:
            taken = request.url.params["on_conflict"].split(",")
            target = sql.SQL(",").join(map(sql.Identifier, taken))
            query += sql.SQL(" on conflict ({}) do ").format(target)
            if "resolution=merge-duplicates" in prefer:
                new = [sql.SQL("{0} = excluded.{0}").format(sql.Identifier(c)) for c in given[0] if c not in taken]
                query += sql.SQL("update set {}").format(sql.SQL(",").join(new))
            else:
                query += sql.SQL("nothing")
        if "return=representation" in request.headers.get("prefer", ""):
            query += sql.SQL(" returning to_jsonb({})").format(sql.Identifier(name))
        values = [Jsonb(given)]
    try:
        with psycopg.connect(address) as db:
            db.execute(sql.SQL("set local role {}").format(sql.Identifier(role)))
            db.execute("select set_config('request.jwt.claims', %s, true)", (json.dumps(claims),))
            cursor = db.execute(query, values)
            rows = [row[0] for row in cursor.fetchall()] if cursor.description else None
    except psycopg.Error as error:
        return httpx2.Response(
            403 if error.sqlstate == "42501" else 400,
            json={"code": error.sqlstate, "message": error.diag.message_primary},
        )
    if rows is None:
        return httpx2.Response(201)
    if name.startswith("rpc/") and name.removeprefix("rpc/") not in SETS:
        value = rows[0].isoformat() if isinstance(rows[0], date) else rows[0]
        return httpx2.Response(204) if value == "" else httpx2.Response(200, json=value)
    return httpx2.Response(200, json=rows)

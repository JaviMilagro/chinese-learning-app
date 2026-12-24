"""supabase/check_project.py against a stand-in project: Postgres with the migrations, and a transport that answers as
Supabase Auth and the Data API do. Only a real project proves that the stand-in is right about them.
"""

import json
import tempfile
import time
from collections.abc import Iterator
from pathlib import Path
from typing import Any
from uuid import uuid4

import httpx2
import jwt
import psycopg
import pytest
from cryptography.hazmat.primitives.asymmetric import ec
from psycopg import sql

import check_project
from migrate import local_database, migrate
from tests.conftest import KEY, URL

PUBLIC = "sb_publishable_test"
SIGNING = ec.generate_private_key(ec.SECP256R1())
MIGRATIONS = Path(__file__).parents[2] / "supabase" / "migrations"


@pytest.fixture(scope="module")
def address() -> Iterator[str]:
    with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as directory:
        server, address = local_database(directory)
        with psycopg.connect(address, autocommit=True) as db:
            db.execute("create schema cron authorization migrator")
            db.execute("set role migrator")
            migrate(db)
            # No pg_cron here: stand-ins for its two tables, then the real function of 0002 over them.
            db.execute("create table cron.job (jobid int, jobname text, schedule text, command text, active boolean)")
            db.execute(
                "create table cron.job_run_details (jobid int, status text, start_time timestamptz,"
                " end_time timestamptz)"
            )
            db.execute(
                "insert into cron.job values"
                " (1, 'purge-expired-talks', '0 * * * *', 'select public.purge_expired_talks()', true)"
            )
            text = (MIGRATIONS / "0002_purge_talks_hourly.sql").read_text("utf-8")
            db.execute(text[text.index("-- The job and its last") :])
        yield address
        server.cleanup()


class Project:
    def __init__(self, address: str) -> None:
        self.address = address
        self.users: dict[str, str] = {}
        self.redirects = list(check_project.REDIRECTS)
        self.anonymous = False

    def admin(self, query: str) -> list[tuple[Any, ...]]:
        with psycopg.connect(self.address, autocommit=True) as db:
            db.execute("set role migrator")
            cursor = db.execute(query)
            return cursor.fetchall() if cursor.description else []

    def auth(self, request: httpx2.Request, path: str, body: Any) -> httpx2.Response:
        secret = request.headers.get("apikey") == KEY
        if path == ".well-known/jwks.json":
            public = jwt.algorithms.ECAlgorithm.to_jwk(SIGNING.public_key(), as_dict=True)
            return httpx2.Response(200, json={"keys": [public | {"kid": "k", "use": "sig"}]})
        if path == "settings":
            external = {"email": True, "anonymous_users": self.anonymous}
            return httpx2.Response(200, json={"external": external, "disable_signup": False})
        if path == "admin/users":
            assert secret
            user = str(uuid4())
            self.users[body["email"]] = user
            self.admin(f"insert into auth.users (id) values ('{user}')")
            return httpx2.Response(200, json={"id": user})
        if path.startswith("admin/users/"):
            assert secret and request.method == "DELETE"
            self.admin(f"delete from auth.users where id = '{path.removeprefix('admin/users/')}'")
            return httpx2.Response(200, json={})
        if path == "admin/generate_link":
            assert secret
            wanted = request.url.params["redirect_to"]
            allowed = wanted if wanted.split("?")[0] in self.redirects else "https://site.example"
            return httpx2.Response(200, json={"hashed_token": body["email"], "redirect_to": allowed})
        assert path == "verify"
        claims = {"iss": f"{URL}/auth/v1", "aud": "authenticated", "exp": int(time.time()) + 600}
        claims |= {"sub": self.users[body["token_hash"]], "role": "authenticated", "is_anonymous": False}
        token = jwt.encode(claims, SIGNING, algorithm="ES256", headers={"kid": "k"})
        return httpx2.Response(200, json={"access_token": token})

    def data(self, request: httpx2.Request, path: str, body: Any) -> httpx2.Response:
        token = request.headers.get("authorization", "").removeprefix("Bearer ")
        claims = jwt.decode(token, options={"verify_signature": False}) if token else {}
        role = "service_role" if request.headers["apikey"] == KEY else "authenticated" if token else "anon"
        params = dict(request.url.params)
        limit = int(params.pop("limit", "1000"))
        params.pop("select", None)
        filters = sql.SQL(" and ").join(sql.SQL("{}::text = %s").format(sql.Identifier(name)) for name in params)
        where = sql.SQL(" where ") + filters if params else sql.SQL("")
        values = [value.removeprefix("eq.") for value in params.values()]
        table = sql.Identifier("public", path.removeprefix("rpc/"))
        names = sql.SQL(",").join(map(sql.Identifier, body or {}))
        holders = sql.SQL(",").join(sql.Placeholder() * len(body or {}))
        query: sql.Composable
        if path == "rpc/purge_job":
            query = sql.SQL("select to_jsonb(j) from public.purge_job() j")
        elif path.startswith("rpc/"):
            args = sql.SQL(",").join(sql.SQL("{} => %s").format(sql.Identifier(name)) for name in body or {})
            query, values = sql.SQL("select to_jsonb({}({}))").format(table, args), list(body.values())
        elif request.method == "GET":
            query = sql.SQL("select to_jsonb(t) from {} t{} limit {}").format(table, where, limit)
        elif request.method == "POST":
            query, values = (
                sql.SQL("insert into {} ({}) values ({})").format(table, names, holders),
                list(body.values()),
            )
        elif request.method == "DELETE":
            query = sql.SQL("delete from {}{}").format(table, where)
        else:
            changes = sql.SQL(",").join(sql.SQL("{} = %s").format(sql.Identifier(name)) for name in body)
            query, values = sql.SQL("update {} set {}{}").format(table, changes, where), [*body.values(), *values]
        try:
            with psycopg.connect(self.address) as db:
                db.execute(sql.SQL("set local role {}").format(sql.Identifier(role)))
                db.execute("select set_config('request.jwt.claims', %s, true)", (json.dumps(claims),))
                cursor = db.execute(query, values)
                rows = [row[0] for row in cursor.fetchall()] if cursor.description else None
        except psycopg.Error as error:
            return httpx2.Response(403 if error.sqlstate == "42501" else 400, json={"code": error.sqlstate})
        if rows is None:
            return httpx2.Response(201 if request.method == "POST" else 204)
        if path.startswith("rpc/") and path != "rpc/purge_job":
            return httpx2.Response(204) if rows[0] == "" else httpx2.Response(200, json=rows[0])
        return httpx2.Response(200, json=rows)

    def handle(self, request: httpx2.Request) -> httpx2.Response:
        body = json.loads(request.content) if request.content else None
        path = request.url.path
        if path.startswith("/auth/v1/"):
            return self.auth(request, path.removeprefix("/auth/v1/"), body)
        return self.data(request, path.removeprefix("/rest/v1/"), body)


def run(project: Project, directory: Path, public: str = PUBLIC) -> int:
    app_env, server_env = directory / "app.env", directory / "server.env"
    app_env.write_text(f"VITE_SUPABASE_URL={URL}\nVITE_SUPABASE_PUBLISHABLE_KEY={public}\n", "utf-8")
    server_env.write_text(f"SUPABASE_URL={URL}\nSUPABASE_SECRET_KEY={KEY}\n", "utf-8")
    return check_project.main(app_env, server_env, httpx2.MockTransport(project.handle))


def users(project: Project) -> int:
    return len(project.admin("select id from auth.users"))


def test_a_good_project_passes_and_no_value_is_printed(
    address: str, tmp_path: Path, capsys: pytest.CaptureFixture[str]
) -> None:
    project = Project(address)
    assert run(project, tmp_path) == 0, capsys.readouterr().out
    out = capsys.readouterr().out
    assert "ALL PASSED" in out and "FAIL" not in out and "it has not run yet" in out
    assert users(project) == 0
    for value in (URL, "project.supabase.co", KEY, PUBLIC, "@example.com", "eyJ", *project.users.values()):
        assert value not in out


# What is wrong, the SQL that puts it right again, and the line the check must print.
BROKEN = {
    "a table without rules": (
        "alter table public.retest_items disable row level security",
        "alter table public.retest_items enable row level security",
        "FAIL each learner reads and changes only their own: a learner can read another's retest_items",
    ),
    "a table open to visitors": (
        "grant select on public.profiles to anon",
        "revoke select on public.profiles from anon",
        "FAIL nothing open without signing in: someone not signed in can ask for profiles",
    ),
    "learners set levels": (
        "grant update (highest_unlocked_level) on public.profiles to authenticated",
        "revoke update (highest_unlocked_level) on public.profiles from authenticated",
        "a learner can set their own level",
    ),
    "clean-up stopped": (
        "update cron.job set active = false",
        "update cron.job set active = true",
        "FAIL the hourly clean-up of old talks: the hourly clean-up was changed or stopped",
    ),
    "clean-up failing": (
        "insert into cron.job_run_details values (1, 'failed', now(), now())",
        "delete from cron.job_run_details",
        "the last clean-up failed",
    ),
    "rows outlive their user": (
        "alter table public.retest_items drop constraint retest_items_user_id_fkey",
        "delete from public.retest_items; alter table public.retest_items add constraint retest_items_user_id_fkey"
        " foreign key (user_id) references auth.users (id) on delete cascade",
        "rows stayed behind",
    ),
}


@pytest.mark.parametrize(("breaks", "repairs", "line"), BROKEN.values(), ids=BROKEN.keys())
def test_a_broken_project_fails_and_keeps_no_test_user(
    address: str, tmp_path: Path, capsys: pytest.CaptureFixture[str], breaks: str, repairs: str, line: str
) -> None:
    project = Project(address)
    # The stand-in's cron table belongs to the migrator, and so does everything in public.
    project.admin(breaks)
    try:
        assert run(project, tmp_path) == 1
    finally:
        project.admin(repairs)
    assert line in capsys.readouterr().out
    assert users(project) == 0


@pytest.mark.parametrize("setting", ["anonymous", "redirects"])
def test_wrong_sign_in_settings_fail(
    address: str, tmp_path: Path, capsys: pytest.CaptureFixture[str], setting: str
) -> None:
    project = Project(address)
    project.anonymous = setting == "anonymous"
    project.redirects = [] if setting == "redirects" else project.redirects
    assert run(project, tmp_path) == 1
    wanted = {"anonymous": "switch anonymous sign-ins off", "redirects": "to the Redirect URLs"}[setting]
    assert wanted in capsys.readouterr().out


def test_the_wrong_key_in_the_app_stops_before_anything_is_sent(
    address: str, tmp_path: Path, capsys: pytest.CaptureFixture[str]
) -> None:
    project = Project(address)
    assert run(project, tmp_path, public="sb_secret_pasted_in_the_app") == 1
    out = capsys.readouterr().out
    assert "must be the publishable key" in out and "pasted" not in out
    assert not project.users

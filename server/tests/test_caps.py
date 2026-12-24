"""docs/contracts/api.md, Caps and rule 4, and the level check, against Postgres with the migrations.

The Data API is replaced by a transport that does what it does with a secret key: one transaction per request, as
service_role. That Supabase really does this is checked on the real project.
"""

import json
import re
import tempfile
import threading
from collections.abc import Iterator
from concurrent.futures import ThreadPoolExecutor
from datetime import UTC, date, datetime, timedelta
from pathlib import Path
from uuid import UUID, uuid4

import httpx2
import psycopg
import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient
from psycopg import sql

from app.errors import ApiError, Code, ProviderError
from app.services.caps import Feature, give_back, reserve, reserved
from app.services.levels import require_level
from app.services.supabase import Database, Supabase
from app.settings import Settings
from migrate import local_database, migrate
from tests.conftest import KEY, URL

SETTINGS = Settings(_env_file=None, supabase_url=URL, supabase_secret_key=KEY, cap_writing_check=5)


@pytest.fixture(scope="module")
def address() -> Iterator[str]:
    with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as directory:
        server, address = local_database(directory)
        with psycopg.connect(address, autocommit=True) as db:
            db.execute("set role migrator")
            migrate(db)
        yield address
        server.cleanup()


def data_api(address: str) -> httpx2.MockTransport:
    def handle(request: httpx2.Request) -> httpx2.Response:
        assert request.headers["apikey"] == KEY
        assert "authorization" not in request.headers
        name = request.url.path.removeprefix("/rest/v1/")
        with psycopg.connect(address, autocommit=True) as db:
            db.execute("set role service_role")
            if name == "profiles":
                assert request.url.params["select"] == "highest_unlocked_level"
                user = request.url.params["id"].removeprefix("eq.")
                rows = db.execute("select highest_unlocked_level from public.profiles where id=%s", (user,))
                return httpx2.Response(200, json=[{"highest_unlocked_level": level} for (level,) in rows])
            args = json.loads(request.content)
            call = sql.SQL("select public.{}({})").format(
                sql.Identifier(name.removeprefix("rpc/")),
                sql.SQL(",").join(sql.SQL("{} => %s").format(sql.Identifier(arg)) for arg in args),
            )
            row = db.execute(call, list(args.values())).fetchone()
            assert row
        value = row[0]
        if value == "":  # a function that returns nothing
            return httpx2.Response(204)
        return httpx2.Response(200, json=value.isoformat() if isinstance(value, date) else value)

    return httpx2.MockTransport(handle)


@pytest.fixture
def db(address: str) -> Supabase:
    return Supabase(URL, KEY, data_api(address))


def learner(address: str, highest: int | None = None) -> UUID:
    user = uuid4()
    with psycopg.connect(address, autocommit=True) as db:
        db.execute("set role migrator")
        db.execute("insert into auth.users (id) values (%s)", (user,))
        if highest:
            db.execute(
                "insert into public.profiles (id, display_name, hsk_level, highest_unlocked_level, onboarded)"
                " values (%s, 'x', 1, %s, true)",
                (user, highest),
            )
    return user


def used(address: str, user: UUID) -> int:
    with psycopg.connect(address) as db:
        row = db.execute("select coalesce(sum(units), 0) from public.ai_usage where user_id=%s", (user,)).fetchone()
    assert row
    return int(row[0])


def test_the_caps_are_those_of_the_contract() -> None:
    text = (Path(__file__).parents[2] / "docs" / "contracts" / "api.md").read_text("utf-8")
    table = text.split("## Caps")[1]
    numbers = [int(n.replace(",", "")) for n in re.findall(r"^\| [^|]+ \| ([\d,]+)", table, re.MULTILINE)]
    defaults = Settings(_env_file=None, supabase_url=URL, supabase_secret_key=KEY)
    assert numbers == [
        getattr(defaults, f"cap_{feature}")
        for feature in ("talk_seconds", "writing_check", "mock_marking", "speaking_feedback", "tts_characters")
    ]


def test_parallel_requests_cannot_pass_the_cap(db: Supabase, address: str) -> None:
    user, start = learner(address), threading.Barrier(20)

    def request(_: int) -> bool:
        start.wait()
        try:
            reserve(db, SETTINGS, user, Feature.WRITING_CHECK, 1)
        except ApiError as error:
            assert error.code == Code.CAP_REACHED
            return False
        return True

    with ThreadPoolExecutor(20) as pool:
        assert sum(pool.map(request, range(20))) == 5
    assert used(address, user) == 5


def test_parallel_failures_give_every_unit_back(db: Supabase, address: str) -> None:
    user, start = learner(address), threading.Barrier(5)

    def request(_: int) -> None:
        with pytest.raises(ProviderError), reserved(db, SETTINGS, user, Feature.WRITING_CHECK, 1):
            start.wait()  # all five hold a unit at once
            raise ProviderError

    with ThreadPoolExecutor(5) as pool:
        list(pool.map(request, range(5)))
    assert used(address, user) == 0


def test_a_successful_call_keeps_its_units(db: Supabase, address: str) -> None:
    user = learner(address)
    with reserved(db, SETTINGS, user, Feature.WRITING_CHECK, 2):
        pass
    assert used(address, user) == 2


def test_the_unused_part_comes_back(db: Supabase, address: str) -> None:
    user = learner(address)
    call = reserve(db, SETTINGS, user, Feature.TALK_SECONDS, 300)
    give_back(db, call, 180)
    assert used(address, user) == 120


def test_never_more_than_was_reserved(db: Supabase, address: str) -> None:
    user = learner(address)
    reserve(db, SETTINGS, user, Feature.TALK_SECONDS, 300)
    second = reserve(db, SETTINGS, user, Feature.TALK_SECONDS, 100)
    give_back(db, second, 999)
    give_back(db, second, -5)
    assert used(address, user) == 300


def test_level_check(db: Supabase, address: str) -> None:
    two, four, new = learner(address, 2), learner(address, 4), learner(address)
    for user, level in ((two, 1), (two, 2), (four, 3)):
        require_level(db, user, level)
    # above the learner; above the content (HSK 3); no such level; not onboarded
    for user, level in ((two, 3), (four, 4), (two, 0), (new, 1)):
        with pytest.raises(ApiError) as error:
            require_level(db, user, level)
        assert error.value.code == Code.LEVEL_LOCKED


def test_a_route_answers_in_the_one_shape(app: FastAPI, client: TestClient, address: str) -> None:
    user = learner(address, 1)
    app.state.supabase = Supabase(URL, KEY, data_api(address))
    app.state.settings = SETTINGS

    @app.post("/paid")
    def paid(db: Database) -> None:
        with reserved(db, app.state.settings, user, Feature.WRITING_CHECK, 5):
            pass

    assert client.post("/paid").status_code == 200
    response = client.post("/paid")
    assert (response.status_code, response.json()["error"]["code"]) == (429, "cap_reached")
    tomorrow = datetime.now(UTC).date() + timedelta(days=1)
    assert response.json()["error"]["resetsAt"] == f"{tomorrow}T00:00:00Z"

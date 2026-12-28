"""docs/contracts/api.md, Caps, rules 4 and 9 and Rows: the whole app's day, what is told as not available, and the
limit of rows per learner. Against Postgres with the migrations."""

import tempfile
import threading
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from typing import Any
from uuid import UUID, uuid4

import httpx2
import psycopg
import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient
from pydantic import BaseModel

from app.errors import ApiError, Code, NotAvailable, ProviderError
from app.services.caps import Feature, give_back, reserve
from app.services.claude import ClaudeClient
from app.services.elevenlabs import ElevenLabs
from app.services.supabase import Supabase
from app.settings import Settings
from migrate import local_database
from tests.claude import Claude
from tests.conftest import KEY, URL
from tests.test_caps import data_api, learner, usage
from tests.test_talk import Voice, code, install, over, start

MIGRATIONS = Path(__file__).parents[2] / "supabase" / "migrations"


def settings(**given: int) -> Settings:
    return Settings(_env_file=None, supabase_url=URL, supabase_secret_key=KEY).model_copy(update=given)


@pytest.fixture
def db(address: str) -> Supabase:
    """A database with the app's day still untouched."""
    with psycopg.connect(address) as admin:
        admin.execute("delete from public.ai_usage_app")
    return Supabase(URL, KEY, data_api(address))


def of_app(address: str, feature: Feature) -> int:
    with psycopg.connect(address) as db:
        row = db.execute("select coalesce(sum(units),0) from public.ai_usage_app where feature=%s", (feature,))
        return int(row.fetchone()[0])  # type: ignore[index]


def refused(db: Supabase, given: Settings, user: UUID, feature: Feature, units: int) -> bool:
    try:
        reserve(db, given, user, feature, units)
    except ApiError as error:
        assert error.code is Code.CAP_REACHED
        return True
    return False


def test_the_app_has_its_own_day_over_all_learners(db: Supabase, address: str) -> None:
    given = settings(app_cap_writing_check=3)
    first, second = learner(address), learner(address)
    call = reserve(db, given, first, Feature.WRITING_CHECK, 2)
    assert refused(db, given, second, Feature.WRITING_CHECK, 2)
    assert (usage(address, second), of_app(address, Feature.WRITING_CHECK)) == ({}, 2)
    give_back(db, call, 2)
    assert not refused(db, given, second, Feature.WRITING_CHECK, 2)


def test_learners_at_once_cannot_pass_the_apps_day(db: Supabase, address: str) -> None:
    given, start_at = settings(app_cap_writing_check=5), threading.Barrier(20)
    users = [learner(address) for _ in range(20)]

    def request(user: UUID) -> bool:
        start_at.wait()
        return not refused(db, given, user, Feature.WRITING_CHECK, 1)

    with ThreadPoolExecutor(20) as pool:
        assert sum(pool.map(request, users)) == 5
    assert of_app(address, Feature.WRITING_CHECK) == 5


def test_a_deleted_account_gives_nothing_of_the_apps_day_back(db: Supabase, address: str) -> None:
    given = settings(app_cap_mock_marking=1)
    user = learner(address)
    reserve(db, given, user, Feature.MOCK_MARKING, 1)
    with psycopg.connect(address) as admin:
        admin.execute("set role migrator")
        admin.execute("delete from auth.users where id=%s", (user,))
    assert refused(db, given, learner(address), Feature.MOCK_MARKING, 1)


@pytest.fixture
def user(address: str) -> UUID:
    return learner(address, 3)


@pytest.fixture
def voice() -> Voice:
    return Voice()


@pytest.fixture
def claude() -> Claude:
    return Claude('{"sentences": []}')


@pytest.fixture
def api(
    app: FastAPI, client: TestClient, address: str, voice: Voice, user: UUID, claude: Claude, db: Supabase
) -> TestClient:
    install(app, address, voice, user, claude=claude)
    return client


def test_a_call_is_no_longer_than_what_is_left_of_the_apps_day(app: FastAPI, api: TestClient) -> None:
    app.state.settings = settings(app_cap_talk_seconds=100)
    assert start(api, uuid4()).json()["maxSeconds"] == 100
    assert code(start(api, uuid4())) == (429, "cap_reached")


class Reply(BaseModel):
    text: str


def answered(status: int, error: dict[str, Any]) -> httpx2.MockTransport:
    body = {"type": "error", "error": error}
    return httpx2.MockTransport(lambda request: httpx2.Response(status, json=body))


SPEND = {"type": "rate_limit_error", "message": "x", "details": {"error_code": "enforced_spend_limit_reached"}}


@pytest.mark.parametrize(
    "status, error, closed",
    [
        (401, {"type": "authentication_error", "message": "x"}, True),
        (402, {"type": "billing_error", "message": "x"}, True),
        (403, {"type": "permission_error", "message": "x"}, True),
        (429, SPEND, True),
        (400, {"type": "invalid_request_error", "message": "Your credit balance is too low"}, True),
        (400, {"type": "invalid_request_error", "message": "You have reached your specified API usage limits."}, True),
        (400, {"type": "invalid_request_error", "message": "max_tokens is too small"}, False),
        (429, {"type": "rate_limit_error", "message": "slow down"}, False),
        (529, {"type": "overloaded_error", "message": "x"}, False),
    ],
)
def test_a_budget_used_up_is_told_from_a_passing_fault(status: int, error: dict[str, Any], closed: bool) -> None:
    client = ClaudeClient("an-key", answered(status, error))
    with pytest.raises(ProviderError) as raised:
        client.ask("s", {}, Reply)
    assert isinstance(raised.value, NotAvailable) is closed
    if closed:
        with pytest.raises(NotAvailable):
            client.check()
    else:
        client.check()


def test_a_proxys_page_says_nothing_of_the_key() -> None:
    client = ClaudeClient("an-key", httpx2.MockTransport(lambda request: httpx2.Response(403, text="<html>")))
    client.check()


def test_the_model_is_asked_whether_it_is_there_once_in_a_while() -> None:
    claude = Claude()
    client = ClaudeClient("an-key", httpx2.MockTransport(claude.handle))
    client.check()
    client.check()
    assert [asked["max_tokens"] for asked in claude.checked] == [1]
    client.answered -= 301
    client.check()
    assert len(claude.checked) == 2


def test_a_look_is_short_and_one_that_could_not_tell_is_not_made_again_at_once() -> None:
    waited: list[float] = []

    def hangs(request: httpx2.Request) -> httpx2.Response:
        waited.append(request.extensions["timeout"]["read"])
        raise httpx2.ReadTimeout("x", request=request)

    client = ClaudeClient("an-key", httpx2.MockTransport(hangs))
    client.check()
    client.check()
    # Well within the 15 s after which the app gives a start up.
    assert waited == [5]
    client.unsure -= 61
    client.check()
    assert waited == [5, 5]


def use_up(address: str, feature: Feature, units: int) -> None:
    with psycopg.connect(address) as admin:
        admin.execute(
            "insert into public.ai_usage_app (used_on, feature, units) values ((now() at time zone 'utc')::date,%s,%s)",
            (feature, units),
        )


def test_no_talk_starts_when_the_app_has_no_feedback_left_today(
    api: TestClient, address: str, user: UUID, claude: Claude
) -> None:
    use_up(address, Feature.TALK_FEEDBACK, settings().app_cap_talk_feedback)
    response = start(api, uuid4())
    assert code(response) == (429, "cap_reached") and response.json()["error"]["resetsAt"]
    assert usage(address, user) == {} and claude.checked == []


# The other talk is under way, finished, or unfinished and so old that no token of it works any more.
@pytest.mark.parametrize("state, told_when", [("under way", False), ("finished", True), ("old", True)])
def test_the_apps_day_held_by_another_learner_promises_no_time(
    app: FastAPI, api: TestClient, address: str, state: str, told_when: bool
) -> None:
    # The learner has room of their own: it is the app's day that is held.
    app.state.settings = settings(app_cap_talk_seconds=300, cap_talk_seconds=600)
    with psycopg.connect(address) as admin:
        admin.execute("delete from public.talk_sessions")
    other = uuid4()
    start(api, other)
    with psycopg.connect(address) as admin:
        admin.execute("set role migrator")
        admin.execute("update public.talk_sessions set user_id=%s where id=%s", (learner(address, 3), other))
        if state == "finished":
            admin.execute("update public.talk_sessions set duration_seconds=300 where id=%s", (other,))
    if state == "old":
        over(address, other)
    response = start(api, uuid4())
    assert code(response) == (429, "cap_reached")
    assert ("resetsAt" in response.json()["error"]) is told_when


def test_no_talk_starts_when_its_feedback_could_not_be_made(
    api: TestClient, address: str, voice: Voice, user: UUID, claude: Claude
) -> None:
    claude.status = 401
    assert code(start(api, uuid4())) == (503, "not_available")
    assert usage(address, user) == {}


@pytest.mark.parametrize(
    "status, detail, told",
    [
        (401, {"status": "quota_exceeded"}, "not_available"),
        (402, {"code": "insufficient_credits"}, "not_available"),
        (401, {"status": "invalid_api_key"}, "not_available"),
        (429, {"code": "rate_limit_exceeded"}, "provider_unavailable"),
    ],
)
def test_used_up_credits_and_a_refused_key_are_told(
    app: FastAPI, api: TestClient, address: str, user: UUID, status: int, detail: dict[str, str], told: str
) -> None:
    transport = httpx2.MockTransport(lambda request: httpx2.Response(status, json={"detail": detail}))
    app.state.elevenlabs = ElevenLabs("el-key", "agent_1", transport)
    assert code(start(api, uuid4())) == (503, told)
    assert sum(usage(address, user).values()) == 0


def fill_talks(address: str, user: UUID, count: int) -> None:
    with psycopg.connect(address) as db:
        db.execute("set role migrator")
        db.execute(
            "insert into public.talk_sessions (user_id, level) select %s, 1 from generate_series(1, %s)", (user, count)
        )


def test_the_row_limit_is_a_refusal_no_retry_gets_past(api: TestClient, address: str, voice: Voice, user: UUID) -> None:
    fill_talks(address, user, 200)
    assert code(start(api, uuid4())) == (422, "invalid")
    assert sum(usage(address, user).values()) == 0


def test_the_migration_runs_on_a_project_that_holds_data() -> None:
    files = sorted(MIGRATIONS.glob("*.sql"))
    with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as directory:
        server, address = local_database(directory)
        with psycopg.connect(address, autocommit=True) as db:
            db.execute("set role migrator")
            cron = db.execute("select 1 from pg_available_extensions where name='pg_cron'").fetchone()

            def run(path: Path) -> None:
                sql = path.read_text("utf-8")
                if not cron:
                    sql = sql.replace("create extension if not exists pg_cron with schema pg_catalog;", "")
                db.execute(sql)

            for path in files[:5]:
                run(path)
            db.execute("reset role")
            user = learner(address, 3)
            db.execute("set role migrator")
            # More than the limit, as data from before it may be.
            db.execute(
                "insert into public.talk_sessions (user_id, level) select %s, 1 from generate_series(1, 201)", (user,)
            )
            db.execute("insert into public.ai_usage values (%s, 'writing_check', current_date, 4)", (user,))
            run(files[5])
            count = db.execute("select count(*) from public.talk_sessions").fetchone()
            of_today = db.execute("select units from public.ai_usage_app where feature='writing_check'").fetchone()
        server.cleanup()
    assert (count, of_today) == ((201,), (4,))

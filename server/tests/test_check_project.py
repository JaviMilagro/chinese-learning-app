"""supabase/check_project.py against a stand-in project: Postgres with the migrations, and a transport that answers as
Supabase Auth and the Data API do. Only a real project proves that the stand-in is right about them.
"""

import re
import time
from collections.abc import Iterator
from pathlib import Path
from typing import Any
from urllib.parse import urlsplit
from uuid import uuid4

import httpx2
import jwt
import psycopg
import pytest
from cryptography.hazmat.primitives.asymmetric import ec

import check_project
from tests.conftest import KEY, URL
from tests.data_api import answer

PUBLIC = "sb_publishable_test"
SIGNING = ec.generate_private_key(ec.SECP256R1())
TOKEN_START = "eyJ"
TYPED = "typed-into-a-rule"  # what the check must not repeat


class Project:
    def __init__(self, address: str) -> None:
        self.address = address
        self.users: dict[str, str] = {}
        self.site = check_project.SITE_URL
        self.allowed: tuple[str, ...] = ()  # the Redirect URLs list, as patterns
        self.external = {"email": True, "google": False, "phone": False, "anonymous_users": False}
        self.settings = {"disable_signup": False, "mailer_autoconfirm": False, "saml_enabled": False}
        self.signing = SIGNING
        self.subject = ""  # whose token is handed out, when not the one who asked
        self.fault: tuple[str, int | BaseException] | None = None  # a part of an address, and what happens there

    def admin(self, query: str) -> list[tuple[Any, ...]]:
        with psycopg.connect(self.address, autocommit=True) as db:
            db.execute("set role migrator")
            cursor = db.execute(query)
            return cursor.fetchall() if cursor.description else []

    def redirect(self, wanted: str) -> str:
        """Supabase Auth's rule: the Site URL's scheme and host, with any port on localhost, or the list."""
        site, url = urlsplit(self.site), urlsplit(wanted)
        same = (site.scheme, site.hostname) == (url.scheme, url.hostname)
        if same and (site.port == url.port or url.hostname == "localhost"):
            return wanted
        return wanted if any(re.fullmatch(entry, wanted) for entry in self.allowed) else self.site

    def auth(self, request: httpx2.Request, path: str, body: Any) -> httpx2.Response:
        secret = request.headers.get("apikey") == KEY
        if path == ".well-known/jwks.json":
            public = jwt.algorithms.ECAlgorithm.to_jwk(SIGNING.public_key(), as_dict=True)
            return httpx2.Response(200, json={"keys": [public | {"kid": "k", "use": "sig"}]})
        if path == "settings":
            return httpx2.Response(200, json=self.settings | {"external": self.external})
        if path == "admin/users":
            assert secret
            user, email = str(uuid4()), request.read().decode()
            self.users[body["email"]] = user
            self.admin(f"insert into auth.users (id) values ('{user}')")
            return httpx2.Response(200, json={"id": user, "sent": email})
        if path.startswith("admin/users/"):
            assert secret and request.method == "DELETE"
            self.admin(f"delete from auth.users where id = '{path.removeprefix('admin/users/')}'")
            return httpx2.Response(200, json={})
        if path == "admin/generate_link":
            assert secret
            target = self.redirect(request.url.params["redirect_to"])
            return httpx2.Response(200, json={"hashed_token": body["email"], "redirect_to": target})
        assert path == "verify"
        claims = {"iss": f"{URL}/auth/v1", "aud": "authenticated", "exp": int(time.time()) + 600}
        claims |= {
            "sub": self.subject or self.users[body["token_hash"]],
            "role": "authenticated",
            "is_anonymous": False,
        }
        token = jwt.encode(claims, self.signing, algorithm="ES256", headers={"kid": "k"})
        return httpx2.Response(200, json={"access_token": token})

    def handle(self, request: httpx2.Request) -> httpx2.Response:
        path = request.url.path
        if self.fault and self.fault[0] in path:
            if isinstance(self.fault[1], BaseException):
                raise self.fault[1]
            # An answer that quotes everything it must never make the check print.
            quoted = f"{URL} {KEY} {request.headers.get('authorization')} {list(self.users)}"
            return httpx2.Response(self.fault[1], json={"code": quoted, "message": quoted})
        if path.startswith("/auth/v1/"):
            body = httpx2.Response(200, content=request.content).json() if request.content else None
            return self.auth(request, path.removeprefix("/auth/v1/"), body)
        token = request.headers.get("authorization", "").removeprefix("Bearer ")
        claims = jwt.decode(token, options={"verify_signature": False}) if token else {}
        role = "service_role" if request.headers["apikey"] == KEY else "authenticated" if token else "anon"
        return answer(self.address, request, role, claims)


def run(project: Project, directory: Path, public: str = PUBLIC, app_url: str = URL, encoding: str = "utf-8") -> int:
    app_env, server_env = directory / "app.env", directory / "server.env"
    app_env.write_text(f"VITE_SUPABASE_URL={app_url}\nVITE_SUPABASE_PUBLISHABLE_KEY={public}\n", encoding)
    server_env.write_text(f"SUPABASE_URL={URL}\nSUPABASE_SECRET_KEY={KEY}\n", "utf-8")
    return check_project.main(app_env, server_env, httpx2.MockTransport(project.handle))


@pytest.fixture
def project(address: str) -> Iterator[Project]:
    project = Project(address)
    yield project
    assert not project.admin("select id from auth.users"), "a test user was left"


def output(capsys: pytest.CaptureFixture[str], project: Project) -> str:
    """What was printed, which never holds an address, a key, a token or an email."""
    out = capsys.readouterr().out
    for private in (
        URL,
        "project.supabase.co",
        KEY,
        PUBLIC,
        "@example.com",
        TOKEN_START,
        TYPED,
        *project.users.values(),
    ):
        assert private not in out
    return out


def test_a_good_project_passes(project: Project, tmp_path: Path, capsys: pytest.CaptureFixture[str]) -> None:
    assert run(project, tmp_path) == 0, capsys.readouterr().out
    out = output(capsys, project)
    assert "ALL PASSED" in out and "FAIL" not in out and "it has not run yet" in out


JOB_RUN = "insert into cron.job_run_details values (1, '{}', now() - interval '{}', {})"
NO_RUNS = "delete from cron.job_run_details"
OLD_JOB = "comment on function public.purge_job() is '2020-01-01'"
NEW_JOB = "do $$ begin execute format('comment on function public.purge_job() is %L', now()); end $$"


def policy(table: str, action: str, rule: str) -> tuple[str, str]:
    return f"create policy o on public.{table} for {action} to authenticated {rule}", f"drop policy o on public.{table}"


def grant(what: str, who: str) -> tuple[str, str]:
    return f"grant {what} to {who}", f"revoke {what} from {who}"


def no_row_security(table: str) -> tuple[str, str]:
    return (
        f"alter table public.{table} disable row level security",
        f"alter table public.{table} enable row level security",
    )


# What is wrong, the SQL that puts it right again, and what the check must print.
RULES = "FAIL the access rules are the expected ones"
BROKEN = {
    "no row security": (*no_row_security("review_items"), "not expected: table review_items"),
    "read by all": (*policy("writing_submissions", "select", "using (true)"), 'policy on writing_submissions "o"'),
    "a learner passes a mock": (*policy("test_results", "insert", "with check (true)"), 'policy on test_results "o"'),
    "learners set levels": (
        *grant("insert (highest_unlocked_level) on public.profiles", "authenticated"),
        "authenticated may INSERT profiles.highest_unlocked_level",
    ),
    "visitors write": (*grant("insert on public.retest_items", "anon"), "anon may INSERT retest_items"),
    "anyone purges": (
        *grant("execute on function public.purge_expired_talks()", "anon"),
        "anon may run purge_expired_talks()",
    ),
    "a new table": (
        "create table public.notes (); grant select on public.notes to anon",
        "drop table public.notes",
        "not expected: table notes",
    ),
    "a view over profiles": (
        "create view public.everyone as select * from public.profiles; grant select on public.everyone to anon",
        "drop view public.everyone",
        "not expected: view everyone",
    ),
    "a function changed": (
        "alter function public.purge_expired_talks() security invoker",
        "alter function public.purge_expired_talks() security definer",
        "not there: function purge_expired_talks()",
    ),
    "job stopped": ("update cron.job set active = false", "update cron.job set active = true", "changed or stopped"),
    "job changed": (
        "update cron.job set schedule = '0 0 1 1 *'",
        "update cron.job set schedule = '0 * * * *'",
        "changed or stopped",
    ),
    "job gone": ("update cron.job set jobname = 'x'", "update cron.job set jobname = 'purge-expired-talks'", "step 2"),
    "job failed": (JOB_RUN.format("failed", "1 minute", "now()"), NO_RUNS, "the last clean-up failed"),
    "job stale": (
        JOB_RUN.format("succeeded", "3 hours", "now()") + "; " + OLD_JOB,
        NO_RUNS + "; " + NEW_JOB,
        "over 2 hours",
    ),
    "job never ran": (OLD_JOB, NEW_JOB, "over 2 hours"),
    "job hangs": (
        JOB_RUN.format("running", "30 days", "null") + "; " + OLD_JOB,
        NO_RUNS + "; " + NEW_JOB,
        "over 2 hours",
    ),
    "visitors read": (*grant("select on public.profiles", "anon"), "someone not signed in can ask for profiles"),
    "learners read others": (*policy("retest_items", "select", "using (true)"), "a learner can read another's"),
    "own rows hidden": (
        'alter policy "own profile: read" on public.profiles using (false)',
        'alter policy "own profile: read" on public.profiles using (id = (select auth.uid()))',
        "a learner cannot read their own profiles",
    ),
    "a level too many": (
        "create function public.generous() returns trigger language plpgsql as"
        " $$ begin new.highest_unlocked_level := 3; return new; end $$;"
        " create trigger generous before update on public.profiles for each row execute function public.generous()",
        "drop function public.generous() cascade",
        "the server opens a level",
    ),
    "usage not given back": (
        "alter function public.return_ai rename to return_ai_kept; create function public.return_ai(p_user uuid,"
        " p_feature text, p_units int, p_day date) returns void language sql as 'select';"
        " grant execute on function public.return_ai to service_role",
        "drop function public.return_ai(uuid, text, int, date);"
        " alter function public.return_ai_kept rename to return_ai",
        "usage was not counted and given back",
    ),
    "a delete that stops short": (
        "alter table public.talk_sessions drop constraint talk_sessions_user_id_fkey, add constraint"
        " talk_sessions_user_id_fkey foreign key (user_id) references auth.users (id)",
        "alter table public.talk_sessions drop constraint talk_sessions_user_id_fkey, add constraint"
        " talk_sessions_user_id_fkey foreign key (user_id) references auth.users (id) on delete cascade",
        'not expected: constraint on talk_sessions "talk_sessions_user_id_fkey"',
    ),
    "a check dropped": (
        "alter table public.profiles drop constraint profiles_display_name_check",
        "alter table public.profiles add constraint profiles_display_name_check"
        " check (display_name = btrim(display_name) and char_length(display_name) between 1 and 40)",
        'not there: constraint on profiles "profiles_display_name_check"',
    ),
    "a trigger off": (
        "alter table public.test_results disable trigger unlock_next_level",
        "alter table public.test_results enable trigger unlock_next_level",
        'not expected: trigger on test_results "unlock_next_level"',
    ),
    "a trigger for every result": (
        "create or replace trigger unlock_next_level after insert or update on public.test_results"
        " for each row execute function public.unlock_next_level()",
        "create or replace trigger unlock_next_level after insert or update on public.test_results for each row"
        " when (new.mode = 'mock' and new.length = 'full' and new.status = 'final' and new.passed)"
        " execute function public.unlock_next_level()",
        'not there: trigger on test_results "unlock_next_level"',
    ),
    "an extension in public": (
        "reset role; create extension vector schema public",
        "reset role; drop extension vector",
        "not expected: extension vector has objects in public",
    ),
    "visitors create": (
        "reset role; grant create on schema public to anon",
        "reset role; revoke create on schema public from anon",
        "not expected: anon may create in schema public",
    ),
    "typed words": (*policy("profiles", "select", f"using ('{TYPED}' = '')"), 'not expected: policy on profiles "o"'),
    "rows outlive their user": (
        "alter table public.retest_items drop constraint retest_items_user_id_fkey",
        "delete from public.retest_items; alter table public.retest_items add constraint retest_items_user_id_fkey"
        " foreign key (user_id) references auth.users (id) on delete cascade",
        "rows stayed behind in retest_items",
    ),
}


@pytest.mark.parametrize(("breaks", "repairs", "line"), BROKEN.values(), ids=BROKEN.keys())
def test_a_broken_project_fails(
    project: Project, tmp_path: Path, capsys: pytest.CaptureFixture[str], breaks: str, repairs: str, line: str
) -> None:
    project.admin(breaks)
    try:
        assert run(project, tmp_path) == 1
    finally:
        project.admin(repairs)
    assert line in output(capsys, project)


SETTINGS: dict[str, tuple[str, dict[str, Any], str]] = {
    "email off": ("external", {"email": False}, "switch the Email sign-in on"),
    "no confirmation": ("settings", {"mailer_autoconfirm": True}, "switch Confirm email on"),
    "no sign-up": ("settings", {"disable_signup": True}, "allow new users to sign up"),
    "other ways in": (
        "external",
        {"phone": True, "google": True, "anonymous_users": True},
        "switch these sign-ins off: anonymous_users, google, phone",
    ),
    "saml": ("settings", {"saml_enabled": True}, "switch these sign-ins off: saml"),
    "any https address": ("allowed", {"": r"https://.*"}, "a stranger's address is let through"),
    "any http address": ("allowed", {"": r"http://.*"}, "a stranger's address is let through"),
    "any .com address": ("allowed", {"": r"https://[^./]+\.com/.*"}, "a stranger's address is let through"),
    "another site": ("site", {"": "http://localhost:3000"}, "set the Site URL to"),
    "old signing": ("signing", {"": ec.generate_private_key(ec.SECP256R1())}, "must not be HS256"),
    "another's token": ("subject", {"": str(uuid4())}, "FAIL the server accepts their sign-in"),
}


@pytest.mark.parametrize(("what", "change", "line"), SETTINGS.values(), ids=SETTINGS.keys())
def test_a_wrong_setting_fails(
    project: Project, tmp_path: Path, capsys: pytest.CaptureFixture[str], what: str, change: Any, line: str
) -> None:
    if what == "allowed":
        project.allowed = (change[""],)
    elif what in ("site", "signing", "subject"):
        setattr(project, what, change[""])
    else:
        getattr(project, what).update(change)
    assert run(project, tmp_path) == 1
    assert line in output(capsys, project)


SECRETS = f"{URL} {KEY}"
FAULTS: dict[str, tuple[str, int | BaseException, str]] = {
    "no connection": ("/settings", httpx2.ConnectError(SECRETS), "FAIL the project answers: no connection"),
    "paused": ("/settings", 540, "the project is paused"),
    "wrong key": ("/rpc/access_report", 401, "refused a key"),
    "step 2 skipped": ("/rpc/access_report", 404, "FAIL the tables are set up: the project answered 404"),
    "no clean-up answer": ("/rpc/purge_job", 500, "FAIL the hourly clean-up of old talks"),
    "users refused": ("/admin/users", 500, "FAIL make two test users: the project answered 500"),
    "no sign-in": ("/verify", 500, "FAIL the test users sign in"),
    "onboarding": ("/rest/v1/profiles", 500, "FAIL onboarding"),
    "a surprise": ("/verify", ValueError(SECRETS), "something unexpected went wrong (ValueError)"),
    "stopped": ("/verify", KeyboardInterrupt(), "Stopped. If test users were left"),
}


@pytest.mark.parametrize(("where", "what", "line"), FAULTS.values(), ids=FAULTS.keys())
def test_a_failing_request_is_explained_and_prints_nothing_private(
    project: Project,
    tmp_path: Path,
    capsys: pytest.CaptureFixture[str],
    where: str,
    what: int | BaseException,
    line: str,
) -> None:
    project.fault = (where, what)
    assert run(project, tmp_path) == 1
    assert line in output(capsys, project)


def test_a_missing_function_means_step_2(project: Project, tmp_path: Path, capsys: pytest.CaptureFixture[str]) -> None:
    def handle(request: httpx2.Request) -> httpx2.Response:
        if request.url.path.endswith("access_report"):
            return httpx2.Response(404, json={"code": "PGRST202"})
        return Project.handle(project, request)

    project.handle = handle  # type: ignore[method-assign]
    assert run(project, tmp_path) == 1
    out = output(capsys, project)
    assert "run the six files of step 2" in out and "make two test users" not in out


def test_only_the_second_file_missing(project: Project, tmp_path: Path, capsys: pytest.CaptureFixture[str]) -> None:
    project.admin("alter function public.purge_job() rename to kept; alter function public.kept() set schema cron")
    try:
        assert run(project, tmp_path) == 1
    finally:
        project.admin("alter function cron.kept() set schema public; alter function public.kept() rename to purge_job")
    out = output(capsys, project)
    assert "run only the second file of step 2" in out
    assert "run the five files" not in out and "FAILED: 1" in out


def test_only_the_third_file_missing(project: Project, tmp_path: Path, capsys: pytest.CaptureFixture[str]) -> None:
    first = (check_project.HERE / "migrations/0001_init.sql").read_text(encoding="utf-8")
    before = first[first.index("create function public.put_reviews(") :]
    before = before[: before.index("end $$;") + 7].replace("create function", "create or replace function")
    third = (check_project.HERE / "migrations/0003_review_overwrite.sql").read_text(encoding="utf-8")
    project.admin(before)
    try:
        assert run(project, tmp_path) == 1
    finally:
        project.admin(third)
    out = output(capsys, project)
    assert "run only the third file of step 2" in out and "FAILED: 1" in out


def test_the_second_and_third_files_missing(
    project: Project, tmp_path: Path, capsys: pytest.CaptureFixture[str]
) -> None:
    first = (check_project.HERE / "migrations/0001_init.sql").read_text(encoding="utf-8")
    before = first[first.index("create function public.put_reviews(") :]
    before = before[: before.index("end $$;") + 7].replace("create function", "create or replace function")
    third = (check_project.HERE / "migrations/0003_review_overwrite.sql").read_text(encoding="utf-8")
    project.admin(before)
    project.admin("alter function public.purge_job() rename to kept; alter function public.kept() set schema cron")
    try:
        assert run(project, tmp_path) == 1
    finally:
        project.admin("alter function cron.kept() set schema public; alter function public.kept() rename to purge_job")
        project.admin(third)
    out = output(capsys, project)
    assert "run the second and third files of step 2" in out and "FAILED: 1" in out


def test_only_the_fourth_file_missing(project: Project, tmp_path: Path, capsys: pytest.CaptureFixture[str]) -> None:
    fourth = (check_project.HERE / "migrations/0004_quiz_asked.sql").read_text(encoding="utf-8")
    project.admin("alter table public.test_results drop column asked")
    try:
        assert run(project, tmp_path) == 1
    finally:
        project.admin(fourth)
    out = output(capsys, project)
    assert "run only the fourth file of step 2" in out and "FAILED: 1" in out


def function_of(file: str, name: str) -> str:
    """One function as a file of step 2 makes it, to put it back that way."""
    sql = (check_project.HERE / f"migrations/{file}").read_text(encoding="utf-8")
    start = re.search(rf"create (or replace )?function public\.{name}\(", sql)
    assert start
    made = sql[start.start() : sql.index("$$;", sql.index("as $$", start.start()) + 5) + 3]
    return re.sub(r"^create function", "create or replace function", made)


def overrun_of_sixth() -> str:
    return ";" + function_of("0006_limits.sql", "book_talk_overrun")


def without_sixth() -> str:
    """The project as the fifth file left it."""
    tables = ("review_items", "test_results", "writing_submissions", "retest_items", "talk_sessions")
    triggers = "".join(f"drop trigger row_limit on public.{table};" for table in tables)
    old = "uuid, text, integer, integer"
    return (
        f"{triggers} drop function public.limit_rows_of_user(); drop table public.ai_usage_app;"
        " drop function public.reserve_ai(uuid, text, integer, integer, integer);"
        f"{function_of('0001_init.sql', 'reserve_ai')}"
        f"{function_of('0001_init.sql', 'return_ai').replace('$$;', '$$;', 1)};"
        f"{function_of('0005_talk.sql', 'book_talk_overrun')};"
        f" revoke execute on function public.reserve_ai({old}) from public, anon, authenticated;"
        f" grant execute on function public.reserve_ai({old}) to service_role"
    )


def before(project: Project, number: str) -> tuple[str, str]:
    """What takes the project back to before a file of step 2, and what undoes that."""
    sql = (check_project.HERE / f"migrations/{check_project.FILES[number]}").read_text(encoding="utf-8")
    if number == "second":
        away = "alter function public.purge_job() rename to kept; alter function public.kept() set schema cron"
        back = "alter function cron.kept() set schema public; alter function public.kept() rename to purge_job"
        return away, back
    if number == "fifth":
        columns = ("reserved_seconds", "booked_day", "conversation_ids", "call_seconds")
        drop = ", ".join(f"drop column {column}" for column in columns)
        functions = "add_talk_conversation, public.note_talk_call, public.book_talk_overrun"
        features = "'talk_seconds', 'writing_check', 'mock_marking', 'speaking_feedback', 'tts_characters'"
        check = f"add constraint ai_usage_feature_check check (feature in ({features}))"
        return (
            f"alter table public.talk_sessions {drop}; drop function public.{functions}; "
            f"alter table public.ai_usage drop constraint ai_usage_feature_check, {check}",
            sql + overrun_of_sixth(),
        )
    if number == "sixth":
        return without_sixth(), sql
    if number == "fourth":
        return "alter table public.test_results drop column asked", sql
    first = (check_project.HERE / "migrations/0001_init.sql").read_text(encoding="utf-8")
    old = first[first.index("create function public.put_reviews(") :]
    return old[: old.index("end $$;") + 7].replace("create function", "create or replace function"), sql


@pytest.mark.parametrize(
    "numbers, said",
    [
        ("second fourth", "run the second and fourth files of step 2"),
        ("third fourth", "run the third and fourth files of step 2"),
        ("second third fourth", "run the second, third and fourth files of step 2"),
        ("fifth", "run only the fifth file of step 2"),
        ("fourth fifth", "run the fourth and fifth files of step 2"),
        ("sixth", "run only the sixth file of step 2"),
    ],
)
def test_every_missing_file_is_named(
    project: Project, tmp_path: Path, capsys: pytest.CaptureFixture[str], numbers: str, said: str
) -> None:
    changes = [before(project, number) for number in numbers.split()]
    for away, _ in changes:
        project.admin(away)
    try:
        assert run(project, tmp_path) == 1
    finally:
        for _, back in changes:
            project.admin(back)
    out = output(capsys, project)
    assert said in out and "FAILED: 1" in out
    for number in numbers.split():
        assert check_project.FILES[number] in out


def test_a_refusal_by_the_database_is_not_a_wrong_key(
    project: Project, tmp_path: Path, capsys: pytest.CaptureFixture[str]
) -> None:
    def handle(request: httpx2.Request) -> httpx2.Response:
        if request.url.path.endswith("access_report"):
            return httpx2.Response(403, json={"code": "42501"})
        return Project.handle(project, request)

    project.handle = handle  # type: ignore[method-assign]
    assert run(project, tmp_path) == 1
    assert "the project answered 403 42501" in output(capsys, project)


def test_a_server_that_sees_no_level_fails(
    project: Project, tmp_path: Path, capsys: pytest.CaptureFixture[str]
) -> None:
    def handle(request: httpx2.Request) -> httpx2.Response:
        server = request.headers.get("apikey") == KEY
        if server and request.method == "GET" and request.url.path == "/rest/v1/profiles":
            return httpx2.Response(200, json=[])
        return Project.handle(project, request)

    project.handle = handle  # type: ignore[method-assign]
    assert run(project, tmp_path) == 1
    assert "the server cannot see the learner's level" in output(capsys, project)


def test_a_trailing_slash_is_no_fault(project: Project, tmp_path: Path, capsys: pytest.CaptureFixture[str]) -> None:
    project.site += "/"
    assert run(project, tmp_path, app_url=URL + "/") == 0, capsys.readouterr().out


@pytest.mark.parametrize("name", ["app.env", "server.env"])
@pytest.mark.parametrize(
    ("content", "line"),
    [(None, "is not there"), (b"\xef\xbb\xbfA=1\n", "starts with a hidden mark")],
    ids=["no file", "byte order mark"],
)
def test_a_file_that_cannot_be_used(
    project: Project,
    tmp_path: Path,
    capsys: pytest.CaptureFixture[str],
    name: str,
    content: bytes | None,
    line: str,
) -> None:
    files = {"app.env": tmp_path / "app.env", "server.env": tmp_path / "server.env"}
    for path in files.values():
        path.write_text("", "utf-8")
    files[name].unlink()
    if content:
        files[name].write_bytes(content)
    assert check_project.main(files["app.env"], files["server.env"], httpx2.MockTransport(project.handle)) == 1
    out = output(capsys, project)
    assert f"FAIL {name.replace('.', '/.')} {line}" in out and "something unexpected" not in out


def test_everything_missing_is_listed_at_once(
    project: Project, tmp_path: Path, capsys: pytest.CaptureFixture[str]
) -> None:
    (tmp_path / "empty.env").write_text("", "utf-8")
    empty = tmp_path / "empty.env"
    assert check_project.main(empty, empty, httpx2.MockTransport(project.handle)) == 1
    out = output(capsys, project)
    for name in ("VITE_SUPABASE_URL", "VITE_SUPABASE_PUBLISHABLE_KEY", "SUPABASE_URL ", "SUPABASE_SECRET_KEY"):
        assert f"fill in {name}" in out


def test_users_that_cannot_be_deleted_are_named_for_the_owner(
    project: Project, tmp_path: Path, capsys: pytest.CaptureFixture[str]
) -> None:
    project.fault = ("/admin/users/", 500)
    assert run(project, tmp_path) == 1
    assert "delete the users whose email starts with check-" in output(capsys, project)
    project.admin("delete from auth.users")


ENV_FILES: dict[str, tuple[dict[str, str], str]] = {
    "the secret key in the app": ({"public": "sb_secret_pasted"}, "needs the publishable key"),
    "two addresses": ({"app_url": "https://other.supabase.co"}, "name different projects"),
    "no app address": ({"app_url": ""}, "FAIL app/.env: fill in VITE_SUPABASE_URL"),
    "not UTF-8": ({"encoding": "utf-16"}, "FAIL app/.env: save it as UTF-8 text"),
    "a masked key": ({"public": "sb_publishable_\u2022\u2022\u2022"}, "a key has a strange character"),
}


@pytest.mark.parametrize(("files", "line"), ENV_FILES.values(), ids=ENV_FILES.keys())
def test_wrong_env_files_are_explained(
    project: Project, tmp_path: Path, capsys: pytest.CaptureFixture[str], files: dict[str, str], line: str
) -> None:
    assert run(project, tmp_path, **files) == 1
    assert line in output(capsys, project)
    assert not project.users


def test_the_readme_says_what_the_check_expects() -> None:
    readme = (check_project.HERE / "README.md").read_text("utf-8")
    assert f"**Site URL**: `{check_project.SITE_URL}`" in readme
    assert "python supabase/check_project.py" in readme

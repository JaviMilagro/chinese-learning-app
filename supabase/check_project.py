"""Checks a real Supabase project with the values in app/.env and server/.env. It prints none of them.

uv run --project server --locked --no-dev python supabase/check_project.py

It compares what the project allows with access_rules.txt, then makes two test users to prove the rules work over the
project's own API, with the server's token, level and cap code, and deletes them again. No email is sent.
"""

import codecs
import re
import sys
from collections.abc import Callable
from pathlib import Path
from typing import Any
from uuid import UUID, uuid4

HERE = Path(__file__).parent
ROOT = HERE.parent
sys.path.insert(0, str(ROOT / "server"))

import httpx2  # noqa: E402
from pydantic import ValidationError  # noqa: E402
from pydantic_settings import BaseSettings, SettingsConfigDict  # noqa: E402

from app.auth import TokenVerifier  # noqa: E402
from app.errors import ApiError  # noqa: E402
from app.keys import KeySet  # noqa: E402
from app.services.caps import Feature, give_back, reserve  # noqa: E402
from app.services.levels import require_level  # noqa: E402
from app.services.supabase import Supabase  # noqa: E402
from app.settings import Settings  # noqa: E402

# The app on your own computer (supabase/README.md).
SITE_URL = "http://localhost:5173"
RULES = (HERE / "access_rules.txt").read_text(encoding="utf-8").splitlines()
# Each table of the rules that holds rows of users, with the column that says whose row it is.
TABLES = {
    table: column
    for table, column in re.findall(r"^table (\S+) \| .*, rows of a user by (\S+)$", "\n".join(RULES), re.MULTILINE)
    if column != "nothing"
}
JOB = re.search(
    r"cron\.schedule\('[^']+', '([^']+)', '([^']+)'\)",
    (HERE / "migrations/0002_purge_talks_hourly.sql").read_text(encoding="utf-8"),
)
# The files of step 2 that came after the first.
FILES = {
    "second": "0002_purge_talks_hourly.sql",
    "third": "0003_review_overwrite.sql",
    "fourth": "0004_quiz_asked.sql",
    "fifth": "0005_talk.sql",
    "sixth": "0006_limits.sql",
    "seventh": "0007_right_days.sql",
}
RUN_AGAIN = "run the seven files of step 2 again in a new project, or report this"
LEFT_USERS = "delete the users whose email starts with check- in Authentication > Users"


class AppEnv(BaseSettings):
    model_config = SettingsConfigDict(env_ignore_empty=True, extra="ignore", hide_input_in_errors=True)

    vite_supabase_url: str
    vite_supabase_publishable_key: str


class Failed(Exception):
    """Its text is ours, so it may be printed."""


def expect(condition: object, problem: str) -> None:
    if not condition:
        raise Failed(problem)


def why(error: Exception) -> str:
    """One sentence on what to do. Never an error's own message: it can quote an address, a key or an email."""
    if isinstance(error, Failed):
        return str(error)
    if isinstance(error, UnicodeEncodeError):
        return "a key has a strange character: copy both keys again with the copy button"
    if isinstance(error, httpx2.TransportError):
        return "no connection: check the internet and the project URL in both .env files, and that it is not paused"
    if isinstance(error, httpx2.HTTPStatusError):
        status = error.response.status_code
        try:
            code = str(error.response.json().get("code", ""))
        except (ValueError, AttributeError):
            code = ""
        if status == 540:
            return "the project is paused: resume it in the Supabase dashboard, then run this again"
        if status in (401, 403) and not code.startswith("42"):
            return "the project refused a key: copy both keys again (README, step 4)"
        if code in ("PGRST202", "PGRST205"):
            return "the tables are not all there: run the seven files of step 2"
        code = code if re.fullmatch(r"[A-Za-z0-9_]{1,12}", code) else ""
        return f"the project answered {status} {code}".rstrip()
    return f"something unexpected went wrong ({type(error).__name__}): report this line"


def run_files(numbers: list[str]) -> str:
    """Says which files of the README's step 2 to run."""
    files = [f"supabase/migrations/{FILES[number]}" for number in numbers]
    if len(numbers) == 1:
        return f"run only the {numbers[0]} file of step 2, {files[0]}"
    names = f"{', '.join(numbers[:-1])} and {numbers[-1]}"
    return f"run the {names} files of step 2, {', '.join(files[:-1])} and {files[-1]}"


class Check:
    def __init__(self, url: str, public: str, secret: str, transport: httpx2.BaseTransport | None) -> None:
        self.url, self.public, self.secret = url, public, secret
        self.reserves = False
        self.http = httpx2.Client(base_url=url, timeout=20, transport=transport)
        self.db = Supabase(url, secret, transport)
        self.users: list[str] = []
        self.failed = 0

    def step(self, name: str, work: Callable[[], object]) -> bool:
        try:
            note = work()
        except Exception as error:
            self.failed += 1
            print(f"FAIL {name}: {why(error)}")
            return False
        print(f"ok   {name}" + (f" ({note})" if isinstance(note, str) else ""))
        return True

    def ask(self, method: str, path: str, key: str, token: str | None = None, **kwargs: Any) -> Any:
        headers = {"apikey": key} | ({"Authorization": f"Bearer {token}"} if token else {})
        response = self.http.request(method, path, headers=headers, **kwargs)
        response.raise_for_status()
        return response.json() if response.content else None

    def rows(self, table: str, user: str, token: str | None = None) -> list[Any]:
        """This user's rows, as the server sees them, or as whoever holds the token does."""
        params = {"select": "*", TABLES[table]: f"eq.{user}"}
        found: list[Any] = self.ask(
            "GET", f"/rest/v1/{table}", self.public if token else self.secret, token, params=params
        )
        return found

    # What the project is set to.

    def sign_in_settings(self, settings: dict[str, Any]) -> str:
        ways = settings["external"]
        expect(ways["email"], "switch the Email sign-in on")
        expect(not settings["mailer_autoconfirm"], "switch Confirm email on")
        # Google joins email when it ships.
        others = sorted(name for name, on in ways.items() if on and name != "email")
        others += ["saml"] if settings.get("saml_enabled") else []
        expect(not others, f"switch these sign-ins off: {', '.join(others)}")
        # Either is right: on while you set up, off once the app is published (docs/account.md §2.1).
        if settings["disable_signup"]:
            return "sign-ups are off: only people you add can sign in"
        return "sign-ups are on: anyone can make an account"

    def access_rules(self, found: set[str]) -> None:
        missing, extra = set(RULES) - found, found - set(RULES)
        changed = missing | extra
        # What the project lacks, or has otherwise, before each file after the first has run: the second adds a
        # function, the fourth adds two constraints, the fifth four and three functions, and replaces one constraint,
        # the sixth adds the app's usage and the limits of rows, and the seventh the right days of words. The third only
        # replaces put_reviews, which the seventh replaces again: whoever lacks the seventh needs no third.
        right_days = (
            'constraint on review_items "review_items_right_dates',
            'constraint on review_items "review_items_mastered',
            "function merged_days(",
        )
        seventh = {line for line in changed if line.startswith(right_days)}
        if seventh & missing:
            seventh |= {line for line in changed if line.startswith("function put_reviews(")}
        talk = (
            'constraint on talk_sessions "talk_sessions_call',
            "function add_talk_conversation(",
            "function note_talk_call(",
            "function book_talk_overrun(",
            'constraint on ai_usage "ai_usage_feature_check"',
        )
        fifth = {line for line in changed if line.startswith(talk)}
        # The sixth file replaces this one of the fifth's: there but otherwise, only the sixth is missing.
        replaced = {line for line in changed if line.startswith("function book_talk_overrun(")}
        replaced = replaced if replaced & extra else set()
        fifth -= replaced
        limits = (
            "table ai_usage_app",
            "constraint on ai_usage_app ",
            "function reserve_ai(",
            "function return_ai(",
            "function limit_rows_of_user(",
        )
        sixth = {line for line in changed if line.startswith(limits) or '"row_limit"' in line} | replaced
        lacking = {
            "second": {line for line in missing if line.startswith("function purge_job()")},
            "fourth": {line for line in missing if line.startswith('constraint on test_results "test_results_asked')},
            "fifth": fifth if fifth & missing else set(),
            "sixth": sixth if sixth & missing else set(),
            "seventh": seventh if seventh & missing else set(),
        }
        behind = [number for number, lines in lacking.items() if lines]
        # Only when those files explain every difference.
        if behind and set().union(*lacking.values()) == changed:
            raise Failed(run_files(behind))
        lines = [f"not there: {line}" for line in sorted(missing)]
        lines += [f"not expected: {line}" for line in sorted(found - set(RULES))]
        # Only the name of each thing: what is said about it can quote whatever someone typed into a rule.
        names = "".join(f"\n       {line.split(' | ')[0]}" for line in lines)
        expect(not lines, f"the project differs from supabase/access_rules.txt, {RUN_AGAIN}:{names}")

    def clean_up(self) -> str:
        assert JOB
        jobs = self.db.rpc("purge_job")
        expect(jobs, "the hourly clean-up is not scheduled: run the second file of step 2")
        job = jobs[0]
        right = (*JOB.groups(), True)
        expect((job["schedule"], job["command"], job["active"]) == right, "the hourly clean-up was changed or stopped")
        expect(job["last_status"] != "failed", "the last clean-up failed: report this line")
        since = job["hours_since_success"]
        if since is None and job["hours_scheduled"] < 2:
            return "it has not run yet: check again after the next full hour"
        stopped = "the hourly clean-up has not run for over 2 hours: check again after the next full hour"
        expect(since is not None and since < 2, stopped)
        return "it runs"

    # What two learners may do.

    def make_user(self) -> tuple[str, str]:
        email = f"check-{uuid4().hex}@example.com"
        user = self.ask("POST", "/auth/v1/admin/users", self.secret, json={"email": email, "email_confirm": True})
        self.users.append(user["id"])
        return user["id"], email

    def link(self, email: str, redirect: str) -> Any:
        """A sign-in link as the email would hold it, without sending one."""
        body = {"type": "magiclink", "email": email}
        return self.ask(
            "POST", "/auth/v1/admin/generate_link", self.secret, params={"redirect_to": redirect}, json=body
        )

    def redirects(self, email: str) -> None:
        """An address nobody listed must be answered with the Site URL, or a stranger can take sign-in links."""
        # One of each shape that a wide entry would let through. No probe finds a single listed address.
        hosts = ("https://not-allowed.invalid", "http://not-allowed.invalid", f"https://{uuid4().hex}.com")
        for stranger in (f"{host}/sign-in" for host in hosts):
            answer = self.link(email, stranger)["redirect_to"]
            expect(answer != stranger, "a stranger's address is let through: keep only the two Redirect URLs of step 3")
            expect(answer.rstrip("/") == SITE_URL, f"set the Site URL to {SITE_URL}")

    def sign_in(self, email: str) -> str:
        body = {"type": "email", "token_hash": self.link(email, SITE_URL)["hashed_token"]}
        token: str = self.ask("POST", "/auth/v1/verify", self.public, json=body)["access_token"]
        return token

    def server_accepts(self, user: str, token: str) -> None:
        def fetch(address: str) -> bytes:
            response = self.http.get(address)
            response.raise_for_status()
            return response.content

        verifier = TokenVerifier(self.url)
        verifier.keys = KeySet(verifier.keys.url, fetch)
        problem = (
            "the server cannot use the project's sign-in: in Settings > JWT Keys the current key must not be HS256"
        )
        try:
            found = verifier.user_id(token)
        except ApiError:
            raise Failed(problem) from None
        expect(found == UUID(user), problem)

    def onboard(self, learners: list[tuple[str, str]]) -> None:
        for user, token in learners:
            self.ask("POST", "/rest/v1/profiles", self.public, token, json={"id": user, "display_name": "Check"})
            self.ask("POST", "/rest/v1/rpc/complete_onboarding", self.public, token, json={"p_level": 1})

    def own_rows_only(self, a: str, token_a: str, token_b: str) -> None:
        visitor = self.http.get("/rest/v1/profiles", headers={"apikey": self.public}, params={"limit": "1"})
        expect(visitor.status_code in (401, 403), "someone not signed in can ask for profiles")
        self.ask("POST", "/rest/v1/retest_items", self.public, token_a, json={"item_id": "check", "level": 1})
        for table in ("profiles", "retest_items"):
            expect(self.rows(table, a, token_a), f"a learner cannot read their own {table}")
            expect(not self.rows(table, a, token_b), f"a learner can read another's {table}")

    def server_calls(self, a: str) -> None:
        try:
            require_level(self.db, UUID(a), 1)
        except ApiError:
            raise Failed("the server cannot see the learner's level: report this line") from None
        try:
            require_level(self.db, UUID(a), 2)
        except ApiError:
            pass
        else:
            raise Failed("the server opens a level the learner has not reached")
        # Without the sixth file the server cannot reserve, and the line above already says what to run.
        if not self.reserves:
            return
        settings = Settings(supabase_url=self.url, supabase_secret_key=self.secret)
        give_back(self.db, reserve(self.db, settings, UUID(a), Feature.TTS_CHARACTERS, 10), 10)
        expect([row["units"] for row in self.rows("ai_usage", a)] == [0], "usage was not counted and given back")

    def delete_users(self) -> None:
        left = []
        for user in self.users:
            try:
                self.ask("DELETE", f"/auth/v1/admin/users/{user}", self.secret)
                kept = [table for table in TABLES if self.rows(table, user)]
                expect(not kept, f"rows stayed behind in {', '.join(kept)}")
            except Exception as error:
                left.append(why(error))
        expect(not left, f"{left and left[0]}. Then {LEFT_USERS}")

    def learners(self) -> None:
        made: list[tuple[str, str]] = []
        if not self.step("make two test users", lambda: made.extend([self.make_user(), self.make_user()])):
            return
        (a, email_a), (b, email_b) = made
        self.step("only the app's address may receive sign-in links", lambda: self.redirects(email_a))
        tokens: list[str] = []
        sign_in = lambda: tokens.extend([self.sign_in(email_a), self.sign_in(email_b)])  # noqa: E731
        if not self.step("the test users sign in with an email link", sign_in):
            return
        token_a, token_b = tokens
        self.step("the server accepts their sign-in", lambda: self.server_accepts(a, token_a))
        if not self.step("onboarding", lambda: self.onboard([(a, token_a), (b, token_b)])):
            return
        self.step("learners see only their own, visitors nothing", lambda: self.own_rows_only(a, token_a, token_b))
        self.step("the server's level and daily limit checks", lambda: self.server_calls(a))

    def run(self) -> int:
        # Without an answer to this, or without the tables, every later line would only repeat it.
        settings: dict[str, Any] = {}
        found: set[str] = set()
        ask = lambda: settings.update(self.ask("GET", "/auth/v1/settings", self.public))  # noqa: E731
        if self.step("the project answers", ask):
            self.step("sign-in settings", lambda: self.sign_in_settings(settings))
            if self.step("the tables are set up", lambda: found.update(self.db.rpc("access_report"))):
                self.step("the access rules are the expected ones", lambda: self.access_rules(found))
                self.reserves = any("p_app_cap" in line for line in found)
                # Without the second file there is nothing to ask, and the line above already says what to run.
                if any(line.startswith("function purge_job()") for line in found):
                    self.step("the hourly clean-up of old talks", self.clean_up)
                try:
                    self.learners()
                finally:
                    if self.users:
                        self.step("delete the test users and everything of theirs", self.delete_users)
        print("ALL PASSED" if not self.failed else f"FAILED: {self.failed}")
        return 1 if self.failed else 0


def read_env[Env: BaseSettings](kind: type[Env], path: Path, name: str) -> Env | None:
    """The file's values, or None after saying what is wrong with it."""
    if not path.is_file():
        print(f"FAIL {name} is not there: make it as step 4 says (Notepad may have saved it as .env.txt)")
        return None
    # The check could read past it, but the app cannot.
    if path.read_bytes().startswith(codecs.BOM_UTF8):
        print(f"FAIL {name} starts with a hidden mark: in Notepad use Save as, with Encoding set to UTF-8, not BOM")
        return None
    try:
        return kind(_env_file=path, _env_file_encoding="utf-8")
    except ValidationError as errors:
        for error in errors.errors():
            print(f"FAIL {name}: fill in {str(error['loc'][0]).upper()} correctly ({error['msg']})")
    except UnicodeDecodeError:
        print(f"FAIL {name}: save it as UTF-8 text")
    return None


def main(
    app_env: Path = ROOT / "app/.env",
    server_env: Path = ROOT / "server/.env",
    transport: httpx2.BaseTransport | None = None,
) -> int:
    try:
        # Both are read before stopping, so that everything missing is listed at once.
        app = read_env(AppEnv, app_env, "app/.env")
        server = read_env(Settings, server_env, "server/.env")
        if app is None or server is None:
            return 1
        public, secret = app.vite_supabase_publishable_key, server.supabase_secret_key.get_secret_value()
        expect(app.vite_supabase_url.rstrip("/") == server.supabase_url, "the two .env files name different projects")
        expect(public.startswith("sb_publishable_"), "app/.env needs the publishable key, sb_publishable_...")
        return Check(server.supabase_url, public, secret, transport).run()
    except KeyboardInterrupt:
        print(f"Stopped. If test users were left, {LEFT_USERS}.")
    except Exception as error:
        print(f"FAIL {why(error)}")
    return 1


if __name__ == "__main__":
    sys.exit(main())

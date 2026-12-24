"""Checks a real Supabase project with the values in app/.env and server/.env. It prints none of them.

uv run --project server --locked python supabase/check_project.py

It makes two test users, tries what each may and may not do, and deletes them again. No email is sent. It runs the
server's own token, level and cap code, so it also proves that the server works with this project.
"""

import sys
from collections.abc import Callable
from pathlib import Path
from typing import Any
from uuid import UUID, uuid4

ROOT = Path(__file__).parents[1]
sys.path.insert(0, str(ROOT / "server"))

import httpx2  # noqa: E402
from pydantic import ValidationError  # noqa: E402
from pydantic_settings import BaseSettings, SettingsConfigDict  # noqa: E402

from app import keys  # noqa: E402
from app.auth import TokenVerifier  # noqa: E402
from app.errors import ApiError  # noqa: E402
from app.services.caps import Feature, give_back, reserve  # noqa: E402
from app.services.levels import require_level  # noqa: E402
from app.services.supabase import Supabase  # noqa: E402
from app.settings import Settings  # noqa: E402

# Every table, with the column that says whose row it is.
TABLES = {
    "profiles": "id",
    "review_items": "user_id",
    "test_results": "user_id",
    "writing_submissions": "user_id",
    "retest_items": "user_id",
    "talk_sessions": "user_id",
    "ai_usage": "user_id",
}
# Where a sign-in link may lead while the app runs on your own computer (supabase/README.md).
REDIRECTS = ("http://localhost:5173/sign-in", "http://localhost:4173/sign-in")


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
    """Never the message of an error we did not write: it can quote an address, a key or an email."""
    if isinstance(error, Failed):
        return str(error)
    if isinstance(error, httpx2.HTTPStatusError):
        try:
            code = str(error.response.json().get("code", ""))[:40]
        except (ValueError, AttributeError):
            code = ""
        return f"the project answered {error.response.status_code} {code}".rstrip()
    return type(error).__name__


class Check:
    def __init__(self, url: str, public: str, secret: str, transport: httpx2.BaseTransport | None) -> None:
        self.url, self.public, self.secret = url, public, secret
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

    def call(self, method: str, path: str, key: str, token: str | None = None, **kwargs: Any) -> httpx2.Response:
        headers = {"apikey": key} | ({"Authorization": f"Bearer {token}"} if token else {})
        return self.http.request(method, path, headers=headers, **kwargs)

    def ask(self, method: str, path: str, key: str, token: str | None = None, **kwargs: Any) -> Any:
        response = self.call(method, path, key, token, **kwargs)
        response.raise_for_status()
        return response.json() if response.content else None

    def rows(self, table: str, user: str, token: str | None = None) -> list[dict[str, Any]]:
        """This user's rows, as the server sees them, or as whoever holds the token does."""
        key = self.public if token else self.secret
        found: list[dict[str, Any]] = self.ask(
            "GET", f"/rest/v1/{table}", key, token, params={"select": "*", TABLES[table]: f"eq.{user}"}
        )
        return found

    # What the project is set to.

    def sign_in_settings(self) -> None:
        settings = self.ask("GET", "/auth/v1/settings", self.public)
        expect(settings["external"]["email"], "switch the Email sign-in on")
        expect(not settings["external"]["anonymous_users"], "switch anonymous sign-ins off")
        expect(not settings["disable_signup"], "allow new users to sign up")

    def signing_keys(self) -> None:
        keys.parse(self.fetch_keys(f"{self.url}/auth/v1/.well-known/jwks.json"))

    def fetch_keys(self, address: str) -> bytes:
        response = self.http.get(address)
        response.raise_for_status()
        return response.content

    def tables(self) -> None:
        for table in TABLES:
            self.ask("GET", f"/rest/v1/{table}", self.secret, params={"select": "*", "limit": "0"})

    def closed_to_visitors(self) -> None:
        for table in TABLES:
            status = self.call("GET", f"/rest/v1/{table}", self.public, params={"limit": "1"}).status_code
            expect(status in (401, 403), f"someone not signed in can ask for {table}")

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
        for address in REDIRECTS:
            # supabase-js adds a query like this one when the app asks for a link.
            asked = f"{address}?sb_flow_id=check"
            expect(self.link(email, asked)["redirect_to"] == asked, f"add {address}** to the Redirect URLs")

    def sign_in(self, email: str) -> str:
        body = {"type": "email", "token_hash": self.link(email, REDIRECTS[0])["hashed_token"]}
        token: str = self.ask("POST", "/auth/v1/verify", self.public, json=body)["access_token"]
        return token

    def server_accepts(self, user: str, token: str) -> None:
        verifier = TokenVerifier(self.url, keys.KeySet(f"{self.url}/auth/v1/.well-known/jwks.json", self.fetch_keys))
        expect(verifier.user_id(token) == UUID(user), "the server reads another user from the token")

    def onboard(self, user: str, token: str) -> None:
        self.ask("POST", "/rest/v1/profiles", self.public, token, json={"id": user, "display_name": "Check"})
        self.ask("POST", "/rest/v1/rpc/complete_onboarding", self.public, token, json={"p_level": 1})
        expect(self.rows("profiles", user, token)[0]["highest_unlocked_level"] == 1, "onboarding did not set the level")

    def refused(self, problem: str, method: str, path: str, token: str, **kwargs: Any) -> None:
        status = self.call(method, path, self.public, token, **kwargs).status_code
        expect(status in (400, 401, 403, 404), problem)

    def onboard_both(self, learners: list[tuple[str, str]]) -> None:
        for user, token in learners:
            self.onboard(user, token)

    def access_rules(self, a: str, token_a: str, token_b: str) -> None:
        self.ask("POST", "/rest/v1/retest_items", self.public, token_a, json={"item_id": "check", "level": 1})
        self.ask("POST", "/rest/v1/talk_sessions", self.secret, json={"user_id": a, "level": 1})
        for table in ("profiles", "retest_items", "talk_sessions"):
            expect(self.rows(table, a, token_a), f"a learner cannot read their own {table}")
            expect(not self.rows(table, a, token_b), f"a learner can read another's {table}")
        mine = {"user_id": f"eq.{a}"}
        self.call("DELETE", "/rest/v1/retest_items", self.public, token_b, params=mine)
        expect(self.rows("retest_items", a), "a learner can delete another's rows")
        self.call(
            "PATCH", "/rest/v1/profiles", self.public, token_b, params={"id": f"eq.{a}"}, json={"display_name": "B"}
        )
        expect(self.rows("profiles", a)[0]["display_name"] == "Check", "a learner can rename another")
        row = {"user_id": a, "item_id": "from-b", "level": 1}
        self.refused("a learner can add rows for another", "POST", "/rest/v1/retest_items", token_b, json=row)
        change = {"highest_unlocked_level": 7}
        own = {"id": f"eq.{a}"}
        problem = "a learner can set their own level"
        self.refused(problem, "PATCH", "/rest/v1/profiles", token_a, params=own, json=change)
        self.refused("a learner can read the usage counts", "GET", "/rest/v1/ai_usage", token_a)
        units = {"p_user": a, "p_feature": "writing_check", "p_units": 1, "p_day": "2000-01-01"}
        self.refused("a learner can give usage back", "POST", "/rest/v1/rpc/return_ai", token_a, json=units)

    def levels(self, a: str, token_a: str) -> None:
        require_level(self.db, UUID(a), 1)
        try:
            require_level(self.db, UUID(a), 2)
        except ApiError:
            pass
        else:
            raise Failed("the server opens a level the learner has not reached")
        self.refused("a learner can open a level", "POST", "/rest/v1/rpc/set_level", token_a, json={"p_level": 2})

    def caps(self, a: str) -> None:
        settings = Settings(supabase_url=self.url, supabase_secret_key=self.secret)
        call = reserve(self.db, settings, UUID(a), Feature.TTS_CHARACTERS, 10)
        give_back(self.db, call, 10)
        expect([row["units"] for row in self.rows("ai_usage", a)] == [0], "usage was not counted and given back")
        try:
            reserve(self.db, settings, UUID(a), Feature.TTS_CHARACTERS, settings.cap_tts_characters + 1)
        except ApiError:
            return
        raise Failed("a reservation above the daily limit was accepted")

    def clean_up(self) -> str:
        jobs = self.db.rpc("purge_job")
        expect(jobs, "the hourly clean-up is not scheduled: run 0002_purge_talks_hourly.sql")
        job = jobs[0]
        right = ("0 * * * *", "select public.purge_expired_talks()", True)
        expect((job["schedule"], job["command"], job["active"]) == right, "the hourly clean-up was changed or stopped")
        expect(job["last_status"] in (None, "succeeded"), "the last clean-up failed")
        return "it has not run yet: check again after the next full hour" if job["last_status"] is None else "it runs"

    def delete_users(self) -> None:
        left = []
        for user in self.users:
            try:
                self.ask("DELETE", f"/auth/v1/admin/users/{user}", self.secret)
                expect(not any(self.rows(table, user) for table in TABLES), "rows stayed behind")
            except Exception as error:
                left.append(why(error))
        expect(
            not left,
            f"{', '.join(left)}. In Authentication > Users, delete the users whose email starts with check-",
        )

    def learners(self) -> None:
        made: list[tuple[str, str]] = []
        if not self.step("make two test users", lambda: made.extend([self.make_user(), self.make_user()])):
            return
        (a, email_a), (b, email_b) = made
        self.step("sign-in links may lead to the app on your computer", lambda: self.redirects(email_a))
        tokens: list[str] = []
        sign_in = lambda: tokens.extend([self.sign_in(email_a), self.sign_in(email_b)])  # noqa: E731
        if not self.step("the test users sign in with an email link", sign_in):
            return
        token_a, token_b = tokens
        self.step("the server accepts their sign-in", lambda: self.server_accepts(a, token_a))
        if not self.step("onboarding", lambda: self.onboard_both([(a, token_a), (b, token_b)])):
            return
        self.step("each learner reads and changes only their own", lambda: self.access_rules(a, token_a, token_b))
        self.step("levels", lambda: self.levels(a, token_a))
        self.step("daily limits", lambda: self.caps(a))

    def run(self) -> int:
        self.step("sign-in settings", self.sign_in_settings)
        self.step("signing keys", self.signing_keys)
        if self.step("tables", self.tables):
            self.step("nothing open without signing in", self.closed_to_visitors)
            self.step("the hourly clean-up of old talks", self.clean_up)
            try:
                self.learners()
            finally:
                if self.users:
                    self.step("delete the test users and everything of theirs", self.delete_users)
        print("ALL PASSED" if not self.failed else f"FAILED: {self.failed}")
        return 1 if self.failed else 0


def main(
    app_env: Path = ROOT / "app/.env",
    server_env: Path = ROOT / "server/.env",
    transport: httpx2.BaseTransport | None = None,
) -> int:
    try:
        app = AppEnv(_env_file=app_env)
        server = Settings(_env_file=server_env)
    except ValidationError as errors:
        for error in errors.errors():
            name = str(error["loc"][0]).upper()
            print(f"FAIL {name}: {error['msg']}")
        return 1
    if app.vite_supabase_url.rstrip("/") != server.supabase_url:
        print("FAIL the .env files: VITE_SUPABASE_URL and SUPABASE_URL are not the same address")
        return 1
    if not app.vite_supabase_publishable_key.startswith("sb_publishable_"):
        print("FAIL app/.env: VITE_SUPABASE_PUBLISHABLE_KEY must be the publishable key (sb_publishable_...)")
        return 1
    secret = server.supabase_secret_key.get_secret_value()
    return Check(server.supabase_url, app.vite_supabase_publishable_key, secret, transport).run()


if __name__ == "__main__":
    sys.exit(main())

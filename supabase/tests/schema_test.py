"""Applies supabase/migrations to a throwaway database and checks levels, access rules and the hourly clean-up.

uv run --no-project --python 3.12 --with pgserver==0.1.4 --with "psycopg[binary]==3.3.11" supabase/tests/schema_test.py

It starts its own Postgres and adds stand_in.sql, unless SUPABASE_TEST_DB_URL names an empty, local database from
Supabase's Postgres image, as CI does. Only that image has pg_cron, so only there the hourly job is tested.
"""

import json
import os
import re
import sys
import tempfile
import time
from datetime import datetime
from pathlib import Path
from typing import Any

import psycopg
from psycopg.conninfo import conninfo_to_dict

from migrate import local_database, migrate

url = os.environ.get("SUPABASE_TEST_DB_URL")
if url:
    # This test creates and deletes users: never point it at a real project.
    if conninfo_to_dict(url).get("host") not in ("localhost", "127.0.0.1"):
        sys.exit("SUPABASE_TEST_DB_URL must be on localhost")
    db = psycopg.connect(url, autocommit=True)
    if db.execute("select 1 from pg_tables where schemaname='public'").fetchone():
        sys.exit("SUPABASE_TEST_DB_URL must be an empty database")
else:
    tmp = tempfile.TemporaryDirectory(ignore_cleanup_errors=True)
    srv, address = local_database(tmp.name)
    db = psycopg.connect(address, autocommit=True)
    db.execute("set role migrator")

# docs/srs.md, Right days: a learner's rows from before 0007, as the app of that time wrote them.
EARLIER = "00000000-0000-0000-0000-0000000000e1"
ROWS = "select to_jsonb(r) from review_items r where user_id=%s order by item_key"
earlier: list[Any] = []
before_0007: list[Any] = []


def keep_earlier_rows(migration: str) -> None:
    if not migration.startswith("0007"):
        return
    db.execute("insert into auth.users (id) values (%s)", (EARLIER,))
    db.execute(
        "insert into review_items (user_id,kind,item_key,level,started_at,reps,interval_days,last_rating,"
        "last_reviewed_at,due_at) values (%s,'word','爱|ài',1,now(),2,30,'good',now(),now()),"
        " (%s,'word','好|hǎo',1,now(),0,1,'again',now(),now())",
        (EARLIER, EARLIER),
    )
    # The app of 0007 against the database before it: a dates-only write must not replace a review there.
    with db.transaction():
        db.execute("set local role authenticated")
        claims = json.dumps({"role": "authenticated", "sub": EARLIER})
        db.execute("select set_config('request.jwt.claims',%s,true)", (claims,))
        db.execute("select set_config('request.jwt.claim.sub',%s,true)", (EARLIER,))
        db.execute("insert into profiles(id,display_name) values (%s,'Early')", (EARLIER,))
        db.execute("select complete_onboarding(1::smallint)")
        review_in_2099 = dict(kind="word", level=1, reps=9, interval_days=99, ease=2.5, lapses=0, last_rating="easy",
                     last_reviewed_at="2099-01-01T00:00Z", due_at="2099-02-01T00:00Z", right_dates=["2026-01-09"],
                     missed_date=None)  # fmt: skip
        only = review_in_2099 | dict(item_key="爱|ài", started_at="1970-01-01T00:00:00.000Z", days_only=True)
        new = review_in_2099 | dict(item_key="新|xīn", started_at="2026-01-01T00:00Z")
        stored = db.execute("select put_reviews(%s)", (json.dumps([only, new]),)).fetchone()
        before_0007.append(stored[0] if stored else None)
    earlier.extend(row[0] for row in db.execute(ROWS, (EARLIER,)).fetchall())


has_cron = migrate(db, keep_earlier_rows)
if url and not has_cron:
    sys.exit("the Supabase image must offer pg_cron")
A, B = "00000000-0000-0000-0000-00000000000a", "00000000-0000-0000-0000-00000000000b"
db.execute("insert into auth.users (id) values (%s),(%s)", (A, B))
fails = 0


# A statement's arguments, by place or by name.
Args = tuple[Any, ...] | dict[str, Any]


def one(sql: str, args: Args = ()) -> Any:
    """The first column of the first row, as the owner of the tables."""
    row = db.execute(sql, args).fetchone()
    assert row
    return row[0]


# Say what the database under test really is: the image moves on, and the stand-in must keep up with it.
print(one("select version()"))
print(one("select prosrc from pg_proc where oid='auth.uid()'::regprocedure").strip())


def run(role: str, uid: str | None, sql: str, args: Args = ()) -> Any:
    with db.transaction():
        db.execute(f"set local role {role}")
        # What the Data API sets from a verified token. The image's older auth.uid() reads claim.sub only.
        claims = {"role": role} | ({"sub": uid} if uid else {})
        db.execute("select set_config('request.jwt.claims',%s,true)", (json.dumps(claims),))
        if url:
            db.execute("select set_config('request.jwt.claim.sub',%s,true)", (uid or "",))
        cur = db.execute(sql, args)
        return cur.fetchall() if cur.description else cur.rowcount


def check(name: str, got: object, want: object) -> None:
    global fails
    ok = got == want
    fails += not ok
    print("ok  " if ok else "FAIL", name, "" if ok else f"got {got!r} want {want!r}")


def denied(name: str, role: str, uid: str | None, sql: str, args: Args = (), why: str | None = None) -> None:
    try:
        r = run(role, uid, sql, args)
    except psycopg.Error as e:
        check(name, why is None or why in str(e), True)
        return
    check(name, f"allowed: {r}", "denied")


def u(sql: str, args: Args = (), uid: str = A) -> Any:
    return run("authenticated", uid, sql, args)


def s(sql: str, args: Args = ()) -> Any:
    return run("service_role", None, sql, args)


def item(key: str, level: int | str = 1, kind: str = "word", **k: object) -> dict[str, object]:
    d: dict[str, object] = dict(
        kind=kind,
        item_key=key,
        level=level,
        started_at="2026-01-01T00:00Z",
        reps=0,
        interval_days=0,
        ease=2.5,
        lapses=0,
        last_rating=None,
        last_reviewed_at=None,
        due_at="2026-01-02T00:00Z",
    )
    d.update(k)
    return d


def put(*i: dict[str, object], uid: str = A) -> Any:
    return u("select put_reviews(%s)", (json.dumps(i),), uid)[0][0]


# docs/architecture.md, Level rules 1-4; docs/account.md §3.2 and §3.3: names and levels
u("insert into profiles(id,display_name) values (%s,%s)", (A, "Maya"))
u("insert into profiles(id,display_name) values (%s,%s)", (B, "李"), B)
denied(
    "cannot set own level by insert/update",
    "authenticated",
    A,
    "update profiles set highest_unlocked_level=7",
    why="permission denied",
)
denied(
    "level RPC before onboarding",
    "authenticated",
    A,
    "select set_level(1::smallint)",
    why="level_locked",
)
denied(
    "review before onboarding",
    "authenticated",
    A,
    "select put_reviews(%s)",
    (json.dumps([item("x")]),),
    "not_onboarded",
)
denied(
    "onboard above content",
    "authenticated",
    A,
    "select complete_onboarding(4::smallint)",
    why="level_not_available",
)
u("select complete_onboarding(2::smallint)")
u("select complete_onboarding(3::smallint)", (), B)
denied("onboard twice", "authenticated", A, "select complete_onboarding(3::smallint)", why="already")
u("select set_level(1::smallint)")
check("move down keeps unlock", u("select hsk_level,highest_unlocked_level from profiles"), [(1, 2)])
u("select set_level(2::smallint)")
denied("locked level", "authenticated", A, "select set_level(3::smallint)", why="level_locked")
check("sees only own profile", len(u("select * from profiles")), 1)
denied("blank name", "authenticated", A, "update profiles set display_name=' '", why="check")
check("rename", u("update profiles set display_name='小美'"), 1)
# docs/srs.md, State per item and Next review; docs/architecture.md, Level rules 1: replays and locked levels
check("add to review + rate", put(item("朋友|péngyou"), item("学", "2", kind="character")), 2)
check(
    "rate",
    put(
        item(
            "朋友|péngyou",
            reps=1,
            interval_days=2,
            last_rating="good",
            last_reviewed_at="2026-01-05T00:00Z",
            due_at="2026-01-07T00:00Z",
        )
    ),
    1,
)
check(
    "stale replay skipped",
    put(item("朋友|péngyou", last_rating="again", last_reviewed_at="2026-01-04T00:00Z")),
    0,
)
check("unrated replay skipped", put(item("朋友|péngyou")), 0)
check(
    "quiz pull-forward (same review time)",
    put(
        item(
            "朋友|péngyou",
            reps=1,
            interval_days=2,
            last_rating="good",
            last_reviewed_at="2026-01-05T00:00Z",
            due_at="2026-01-06T00:00Z",
        )
    ),
    1,
)
denied(
    "practise locked level",
    "authenticated",
    A,
    "select put_reviews(%s)",
    (json.dumps([item("决定|juédìng", 3)]),),
    "level_locked",
)
put(
    item(
        "书|shū",
        last_rating="easy",
        reps=1,
        interval_days=4,
        ease=2.65,
        last_reviewed_at="2099-01-01T00:00Z",
    )
)
check(
    "future clock capped",
    u("select last_reviewed_at<=now() from review_items where item_key='书|shū'"),
    [(True,)],
)
denied(
    "direct write to review_items",
    "authenticated",
    A,
    "update review_items set reps=9",
    why="permission denied",
)
denied(
    "ease out of range",
    "authenticated",
    A,
    "select put_reviews(%s)",
    (json.dumps([item("a", ease=3)]),),
    "check",
)


# docs/srs.md, State per item: a copy that is behind does not overwrite newer progress (0003)
STARTED, LATER = "2026-01-01T00:00Z", "2026-02-01T00:00Z"
STATE = "select started_at, reps, interval_days, last_reviewed_at, due_at from review_items where item_key=%s"


def state(key: str) -> Any:
    return u(STATE, (key,))[0]


def reviewed(key: str, at: str, reps: int = 1, **k: Any) -> dict[str, object]:
    d: dict[str, Any] = dict(reps=reps, interval_days=4, last_rating="good", last_reviewed_at=at, due_at=LATER)
    return item(key, **(d | k))


# An old tab, where a word long reviewed is still new.
put(reviewed("老|lǎo", "2026-01-20T00:00Z", reps=6, interval_days=90))
mature = state("老|lǎo")
new_copy: dict[str, Any] = dict(started_at=LATER, based_on=None)
check("old tab: already know", put(reviewed("老|lǎo", "2026-03-01T00:00Z", **new_copy)), 0)
check("old tab: add to review", put(item("老|lǎo", **new_copy)), 0)
check("...and the word is as it was", state("老|lǎo"), mature)
# The same tab on a card it still shows as due, reviewed elsewhere since.
old_card = reviewed("老|lǎo", "2026-03-01T00:00Z", reps=2, based_on="2026-01-10T00:00Z")
check("old tab: a rating of an old state", put(old_card), 0)
# Added and never reviewed: an overdue date stays.
put(item("久|jiǔ", due_at="2026-01-02T00:00Z"))
overdue = state("久|jiǔ")
check("old tab: add to review again", put(item("久|jiǔ", due_at=LATER, **new_copy)), 0)
check("...keeps the overdue date", state("久|jiǔ"), overdue)
# Another device has reviewed it: a first review from the copy that had not.
put(reviewed("久|jiǔ", "2026-01-05T00:00Z", based_on=None))
check("a first review of a reviewed item", put(reviewed("久|jiǔ", "2026-03-01T00:00Z", based_on=None)), 0)

# Two devices offline learn the same new word; the one that sends first wins, later answers of the other are dropped.
check("first device", put(reviewed("新|xīn", "2026-01-05T00:00Z", based_on=None)), 1)
check("second device", put(reviewed("新|xīn", "2026-01-06T00:00Z", **new_copy)), 0)
next_day: dict[str, Any] = dict(started_at=LATER, based_on="2026-01-06T00:00Z")
check("...and its next review", put(reviewed("新|xīn", "2026-01-07T00:00Z", reps=2, **next_day)), 0)

# A write sent twice.
check("add to review", put(item("两|liǎng", based_on=None)), 1)
check("...twice", put(item("两|liǎng", based_on=None)), 1)
review_once = reviewed("两|liǎng", "2026-01-05T00:00Z", based_on=None)
check("a review", put(review_once), 1)
once = state("两|liǎng")
check("...twice is refused", put(review_once), 0)
check("...and changes nothing", state("两|liǎng"), once)
# A quiz that only moves a due date: the review time is the stored one.
moved = reviewed("两|liǎng", "2026-01-05T00:00Z", based_on="2026-01-05T00:00Z", due_at="2026-01-06T00:00Z")
check("quiz moves a due date", put(moved), 1)
check("...twice", put(moved), 1)
put(reviewed("两|liǎng", "2026-01-08T00:00Z", reps=2, based_on="2026-01-05T00:00Z"))
check("a quiz from before a later review", put(moved), 0)

# A fast clock: its times are capped, so what it sent is later than what was stored, and its next review still counts.
put(reviewed("快|kuài", "2099-01-01T00:00Z", based_on=None))
follow = reviewed("快|kuài", "2099-01-02T00:00Z", reps=2, based_on="2099-01-01T00:00Z")
check("fast clock: its next review", put(follow), 1)
check("fast clock: stored", state("快|kuài")[1], 2)
# A slow clock keeps the stored time (lib/srs), with all its microseconds.
put(reviewed("慢|màn", "2026-01-05T00:00:00.123456Z", based_on=None))
slow = reviewed("慢|màn", "2026-01-05T00:00:00.123456Z", reps=2, based_on="2026-01-05T00:00:00.123456Z")
check("slow clock: its review", put(slow), 1)

# A saved word takes its first answer.
u("select save_items('word','saved_from_talk',%s)", (json.dumps([{"item_key": "存|cún", "level": 1}]),))
check("a saved word's first answer", put(reviewed("存|cún", "2026-01-05T00:00Z", based_on=None)), 1)

# An app from before sends no based_on: it is taken as it was, but a new copy still cannot restart an item.
put(reviewed("旧|jiù", "2026-01-05T00:00Z"))
check("old app: a review", put(reviewed("旧|jiù", "2026-01-08T00:00Z", reps=2)), 1)
check("old app: a new copy", put(reviewed("旧|jiù", "2026-03-01T00:00Z", started_at=LATER)), 0)


# docs/srs.md, Right days (0007). The rows from before are as they were, with no dates.
kept = [row[0] for row in db.execute(ROWS, (EARLIER,)).fetchall()]
check("before 0007 a new write is stored and a dates-only one changes no row", before_0007, [1])
NEW_COLUMNS: dict[str, Any] = {"right_dates": [], "missed_date": None, "mastered_by": None, "mastered_on": None}
check("rows from before 0007 are kept", kept, [row | NEW_COLUMNS for row in earlier])
db.execute("delete from auth.users where id=%s", (EARLIER,))

# The merge, by the cases the app's view of unsent writes runs too.
VECTORS = json.loads((Path(__file__).parents[2] / "shared/test-vectors/right-days.json").read_text(encoding="utf-8"))
# A learner of their own for each send, so that every case starts with no row.
merging = 0


def merged(writes: list[dict[str, Any]]) -> Any:
    global merging
    merging += 1
    uid = f"00000000-0000-0000-0001-{merging:012d}"
    db.execute("insert into auth.users (id) values (%s)", (uid,))
    u("insert into profiles(id,display_name) values (%s,'V')", (uid,), uid)
    u("select complete_onboarding(3::smallint)", (), uid)
    for write in writes:
        sent = {"kind": "word", "item_key": "词|cí", "level": 1} | VECTORS["item"] | write
        if sent.pop("olderApp", False):
            del sent["right_dates"], sent["missed_date"]
        put(sent, uid=uid)
    row = db.execute("select to_jsonb(r) from review_items r where user_id=%s", (uid,)).fetchone()
    db.execute("delete from auth.users where id=%s", (uid,))
    return row and row[0]


def instant(value: Any) -> Any:
    return datetime.fromisoformat(value) if isinstance(value, str) and "T" in value else value


for case in VECTORS["cases"]:
    orders = [case["writes"], case["writes"][::-1]] if case["anyOrder"] else [case["writes"]]
    for order, writes in zip(("", ", the other way round"), orders, strict=False):
        row, want = merged(case.get("base", []) + writes), case["expect"]
        if want is not None:
            row = row and {name: instant(row[name]) for name in want}
            want = {name: instant(value) for name, value in want.items()}
        check(case["name"] + order, row, want)

# A date nobody is on yet is taken as tomorrow's, so a clock that runs ahead stores one day, not three.
TOMORROW = one("select ((now() at time zone 'utc')::date + 1)::text")
DATES = "select right_dates::text[], missed_date::text from review_items where item_key=%s"
put(item("未|wèi", right_dates=["2099-01-01", "2099-01-02", "2099-01-03"], missed_date=None))
check("three days ahead of the date are one", u(DATES, ("未|wèi",))[0], ([TOMORROW], None))
put(item("未|wèi", right_dates=["2099-01-04"], missed_date=None))
check("...and no more the next time", u(DATES, ("未|wèi",))[0], ([TOMORROW], None))
# So the third write of such a clock masters nothing: its mastery has two days, not three.
for days in (1, 2, 3):
    ahead = [f"2099-02-0{day}" for day in range(1, days + 1)]
    write: dict[str, Any] = dict(right_dates=ahead, missed_date=None)
    if days == 3:
        write |= dict(reps=1, interval_days=21, last_rating="good", last_reviewed_at="2099-02-03T00:00Z",
                      mastered_by="days", mastered_on="2099-02-03")  # fmt: skip
    put(item("速|sù", **write))
STATE = "select interval_days, mastered_by from review_items where item_key=%s"
check("a clock that runs ahead masters nothing", u(STATE, ("速|sù",))[0], (0, None))
# A miss dated far ahead blocks no more than today and tomorrow.
put(item("知|zhī", mastered_by="known", mastered_on="2099-01-01", reps=1, interval_days=30, last_rating="good",
         last_reviewed_at="2026-01-01T00:00Z"))  # fmt: skip
check(
    "a mastery dated ahead is tomorrow's",
    u("select mastered_on::text from review_items where item_key='知|zhī'")[0][0],
    TOMORROW,
)
put(item("误|wù", right_dates=["2026-01-01"], missed_date="2099-01-01"))
check("a miss ahead of the date is tomorrow's", u(DATES, ("误|wù",))[0], ([], TOMORROW))
# The dates are settled inside the caller's rows: another learner has a row of their own for the same word.
BOTH = "select right_dates::text[], missed_date::text from review_items where user_id=%s and item_key='各|gè'"
put(item("各|gè", right_dates=["2026-01-01", "2026-01-02"]))
put(item("各|gè", right_dates=["2026-01-05"]), uid=B)
put(item("各|gè", missed_date="2026-01-03", days_only=True), uid=B)
check("B's miss leaves A's row", db.execute(BOTH, (A,)).fetchone(), (["2026-01-01", "2026-01-02"], None))
check("...and B's row is merged from its own", db.execute(BOTH, (B,)).fetchone(), (["2026-01-05"], "2026-01-03"))
db.execute("delete from review_items where user_id=%s", (B,))
put(item("限|xiàn", right_dates=["-infinity", "infinity", "2026-01-01"], missed_date="-infinity"))
check("an endless date is no day", u(DATES, ("限|xiàn",))[0], (["2026-01-01"], None))
denied(
    "a date that is none",
    "authenticated",
    A,
    "select put_reviews(%s)",
    (json.dumps([item("限|xiàn", right_dates=["soon"])]),),
    "invalid input syntax",
)
# An app from before says only that it rated Again: the miss is dated by the rating, in UTC.
put(item("忘|wàng", right_dates=["2026-01-02", "2026-01-07"], missed_date=None))
rated_again: dict[str, Any] = dict(reps=0, interval_days=1, last_rating="again", last_reviewed_at="2026-01-05T23:00Z")
put(item("忘|wàng", **rated_again))
check("old app: Again takes the days up to it", u(DATES, ("忘|wàng",))[0], (["2026-01-07"], "2026-01-05"))
put(item("忘|wàng", **(rated_again | dict(last_rating="good", last_reviewed_at="2026-01-09T00:00Z"))))
check("old app: any other rating takes none", u(DATES, ("忘|wàng",))[0], (["2026-01-07"], "2026-01-05"))
# Its date is that of the rating as the server keeps it: never ahead of now.
put(item("超|chāo", right_dates=["2026-01-02"], missed_date=None))
put(item("超|chāo", **(rated_again | dict(last_reviewed_at="2099-01-01T00:00Z"))))
TODAY = one("select (now() at time zone 'utc')::date::text")
check("old app: an Again from a clock ahead is today's", u(DATES, ("超|chāo",))[0], ([], TODAY))
check("right_dates null is no date", put(item("空|kōng", right_dates=None, missed_date=None)), 1)
check("...and stores none", u(DATES, ("空|kōng",))[0], ([], None))
# A learner reaches only their own dates.
check("another learner's write", put(item("忘|wàng", right_dates=["2026-01-09"], days_only=True), uid=B), 0)
check("...leaves them", u(DATES, ("忘|wàng",))[0], (["2026-01-07"], "2026-01-05"))
denied(
    "the merge is not the learner's to call",
    "authenticated",
    A,
    "select merged_days('{}','{}',null)",
    why="permission denied",
)


# docs/srs.md, How each section picks the rating, and docs/vocabulary.md §1: saved words and characters
def sv(*i: dict[str, object], src: str = "saved_from_talk", kind: str = "word") -> Any:
    return u("select save_items(%s,%s,%s)", (kind, src, json.dumps(i)))[0][0]


check(
    "save above level, with duplicate",
    sv(
        {"item_key": "辣|là", "level": 4, "snapshot": {"word": "辣"}},
        {"item_key": "辣|là", "level": 4},
    ),
    1,
)
check(
    "saved not started",
    u("select source,started_at,saved_at_level,snapshot->>'word' from review_items where item_key='辣|là'"),
    [("saved_from_talk", None, 2, "辣")],
)
check("saving twice keeps first", sv({"item_key": "辣|là", "level": 4}, src="saved_from_test"), 0)
check("saving a studied word", sv({"item_key": "朋友|péngyou", "level": 1}), 1)
check(
    "...keeps its schedule",
    u("select reps,interval_days,last_rating,source from review_items where item_key='朋友|péngyou'"),
    [(1, 2, "good", "saved_from_talk")],
)
check("study a saved word above level", put(item("辣|là", 4)), 1)
check(
    "add character to Writing",
    sv({"item_key": "长", "level": 2}, src="saved_from_test", kind="character"),
    1,
)
check("B sees none of A items", u("select count(*) from review_items", (), B), [(0,)])
# docs/architecture.md, Level rules 5; docs/test-me.md §7: only a passed full mock unlocks
Q = "11111111-1111-1111-1111-111111111111"
M = "22222222-2222-2222-2222-222222222222"
N = "33333333-3333-3333-3333-333333333333"
u(
    "insert into test_results(id,mode,level,status,total_items,correct_items,skills)"
    " values(%s,'quiz',2,'final',10,7,'{reading}')",
    (Q,),
)
check("quiz stored", u("select mode, correct_items from test_results"), [("quiz", 7)])
mock = (
    "insert into test_results(id,user_id,mode,level,status,total_items,correct_items,length,delivery,form_id,"
    "sections,parts,total,passed) values(%s,%s,'mock',%s,%s,60,40,%s,'paper','f1','[]','[]',%s,%s)"
)
denied(
    "client writes a mock",
    "authenticated",
    A,
    mock,
    (M, A, 2, "final", "full", 200, True),
    "row-level security",
)
denied(
    "quiz for someone else",
    "authenticated",
    A,
    "insert into test_results(id,user_id,mode,level,status,total_items,correct_items,skills)"
    " values(gen_random_uuid(),%s,'quiz',2,'final',10,7,'{}')",
    (B,),
    "row-level security",
)


def un() -> Any:
    return u("select highest_unlocked_level from profiles")[0][0]


s(mock, (N, A, 2, "final", "mini", 250, True))
check("mini mock never unlocks", un(), 2)
s(mock, (M, A, 2, "marking", "full", None, None))
check("no unlock while marking", un(), 2)
s(
    "insert into writing_submissions(test_result_id,user_id,item_id,answer_text) values(%s,%s,%s,%s)",
    (M, A, "i1", "我去比赛。"),
)
s("update test_results set status='final',total=180,passed=true where id=%s", (M,))
check("passed full mock unlocks", un(), 3)
s(mock, ("44444444-4444-4444-4444-444444444444", B, 3, "final", "full", 179, False))
check("failed mock", u("select highest_unlocked_level from profiles", (), B), [(3,)])
s(mock, ("55555555-5555-5555-5555-555555555555", B, 3, "final", "full", 200, True))
check(
    "pass at top content level is kept",
    u("select highest_unlocked_level from profiles", (), B),
    [(4,)],
)
denied(
    "...but HSK 4 stays closed",
    "authenticated",
    B,
    "select set_level(4::smallint)",
    why="level_not_available",
)
s(mock, ("66666666-6666-6666-6666-666666666666", B, 1, "final", "full", 130, True))
check("lower-level pass never lowers", u("select highest_unlocked_level from profiles", (), B), [(4,)])
check("own submission readable", len(u("select * from writing_submissions")), 1)
check("not by B", len(u("select * from writing_submissions", (), B)), 0)
# docs/test-me.md §5.4: the retest list
u("insert into retest_items(item_id,level) values('q1',2) on conflict do nothing")
u("insert into retest_items(item_id,level) values('q1',2) on conflict do nothing")
check("retest add twice, then clear", u("delete from retest_items where item_id='q1'"), 1)
# docs/architecture.md, Privacy: talks are deleted after 7 days. The number is the app's transcriptRetentionDays.
config = (Path(__file__).parents[2] / "app/src/lib/config.ts").read_text(encoding="utf-8")
found = re.search(r"transcriptRetentionDays = (\d+)", config)
assert found
days = int(found[1])
cutoff = f"now() - interval '{days} days'"
add_talk = "insert into talk_sessions(user_id,level,started_at) values(%s,2,{})"
s(add_talk.format(f"{cutoff} - interval '1 hour'"), (A,))
s(add_talk.format(f"{cutoff} + interval '1 hour'"), (A,))
s(add_talk.format("now()"), (A,))
old = f"select count(*) from talk_sessions where started_at < {cutoff}"
young = f"select count(*) from talk_sessions where started_at >= {cutoff}"
check("a talk just over its days goes", one("select purge_expired_talks()"), 1)
check("one just under its days, and a new one, stay", one(young), 2)
denied("client runs purge", "authenticated", A, "select purge_expired_talks()", why="permission denied")
denied(
    "client inserts talk",
    "authenticated",
    A,
    "insert into talk_sessions(user_id,level) values(%s,1)",
    (A,),
    "permission denied",
)
# docs/contracts/api.md, Talk To Me: every call of a talk is noted, with its seconds, while it is not finished
talk = one(
    "insert into talk_sessions(user_id,level,reserved_seconds,booked_day,conversation_ids)"
    " values(%s,1,300,'2026-01-02','[\"c1\"]') returning id",
    (A,),
)
add = "select add_talk_conversation(%s,%s,%s,%s)"
added = [one(add, (talk, f"c{n}", 100, day)) for n, day in ((2, "2026-01-02"), (3, "2026-01-02"), (9, "2026-01-03"))]
check("calls added to a talk of their day", added, [True, True, False])
kept = s("select conversation_ids, reserved_seconds from talk_sessions where id=%s", (talk,))[0]
check("their ids in order, and their seconds", kept, (["c1", "c2", "c3"], 500))
# A call's length is noted before it is deleted at ElevenLabs, and its id goes only once it is deleted.
note = "select note_talk_call(%s,%s,%s,%s)"
for noting in (("c1", 40, False), ("c1", None, True), ("c2", None, True)):
    s(note, (talk, *noting))
noted = s("select conversation_ids, call_seconds from talk_sessions where id=%s", (talk,))[0]
check("lengths noted, deleted ids gone", noted, (["c3"], {"c1": 40, "c2": None}))
s("update talk_sessions set duration_seconds=0, conversation_ids='[]' where id=%s", (talk,))
check("none is added to a finished talk", one(add, (talk, "c9", 100, "2026-01-02")), False)
denied("client adds a call", "authenticated", A, add, (talk, "x", 1, "2026-01-02"), "permission denied")
denied("client notes a call", "authenticated", A, note, (talk, "x", 0, True), "permission denied")
over = "select book_talk_overrun(%s,%s,%s)"
denied("client books seconds", "authenticated", A, over, (A, 1, "2026-01-01"), "permission denied")
s("insert into ai_usage(user_id,feature,used_on,units) values (%s,'talk_seconds','2026-01-01',300)", (A,))
for seconds in (900, -100):
    s(over, (A, seconds, "2026-01-01"))
booked = one("select units from ai_usage where user_id=%s and used_on='2026-01-01'", (A,))
check("seconds beyond a reservation are booked past any cap", booked, 1200)
s("delete from ai_usage where user_id=%s and used_on='2026-01-01'", (A,))
for bad, why in (
    ("reserved_seconds=-1", "talk_sessions_call_reserved_check"),
    ("conversation_ids='{}'", "talk_sessions_call_ids_check"),
    ("call_seconds='[]'", "talk_sessions_call_seconds_check"),
    ("booked_day=null", "talk_sessions_call_complete_check"),
):
    denied(f"a talk with {bad}", "service_role", None, f"update talk_sessions set {bad} where id=%s", (talk,), why)
s("delete from talk_sessions where id=%s", (talk,))
# docs/contracts/api.md, rule 4 and Caps: reserve and give back
today = one("select (now() at time zone 'utc')::date")
reserve = "select reserve_ai(%s,'writing_check',%s,3,1000000)"
check("cap", [s(reserve, (A, n))[0][0] for n in (2, 1, 1, 4)], [today, today, None, None])
# mock_marking has no row yet: these would be the day's first
for units, cap in ((4, 3), (999999, None), (None, 3), (0, 3), (-1, 3)):
    got = s("select reserve_ai(%s,'mock_marking',%s,%s,1000000)", (A, units, cap))
    check(f"reserves nothing for {units} units, cap {cap}", got, [(None,)])
tts = "select reserve_ai(%s,'tts_characters',%s,500,1000000)"
check("reserve over what is left", [s(tts, (A, n))[0][0] for n in (300, 201)], [today, None])
used = "select units from ai_usage where user_id=%s and feature='tts_characters'"
for units, days_earlier, left_over in ((100, 0, 200), (-50, 0, 200), (100, 1, 200), (999, 0, 0)):
    s("select return_ai(%s,'tts_characters',%s,%s::date - %s::int)", (A, units, today, days_earlier))
    check(f"give back {units}, {days_earlier} days earlier", one(used, (A,)), left_over)
# the booked day is the UTC day; one of these two zones is on another date at any hour
for zone, feature in (("Etc/GMT-14", "writing_check"), ("Etc/GMT+12", "mock_marking")):
    db.execute("select set_config('timezone', %s, false)", (zone,))
    check(f"books the UTC day in {zone}", s("select reserve_ai(%s,%s,1,3,1000000)", (B, feature)), [(today,)])
db.execute("reset timezone")
# a return touches one learner's one feature
other = "select reserve_ai(%s,%s,7,500,1000000)"
for learner_id, feature in ((B, "tts_characters"), (A, "speaking_feedback"), (A, "tts_characters")):
    s(other, (learner_id, feature))
s("select return_ai(%s,'tts_characters',5,%s)", (A, today))
usage = "select units from ai_usage where user_id=%s and feature=%s"
pairs = ((A, "tts_characters"), (B, "tts_characters"), (A, "speaking_feedback"))
check("a return leaves others alone", [s(usage, pair)[0][0] for pair in pairs], [2, 7, 7])
# docs/contracts/api.md, Caps: the whole app's day, counted with the learner's own
whole = "select units from ai_usage_app where feature='speaking_transcripts'"
of_app = "select reserve_ai(%s,'speaking_transcripts',%s,10,12)"
check("the app's cap, over two learners", [s(of_app, (who, 8))[0][0] for who in (A, B)], [today, None])
mine = "select count(*) from ai_usage where user_id=%s and feature='speaking_transcripts'"
check("what was refused is not counted", (one(whole), one(mine, (B,))), (8, 0))
check("a learner's own refusal leaves the app's count", (s(of_app, (A, 3))[0][0], one(whole)), (None, 8))
s("select return_ai(%s,'speaking_transcripts',5,%s)", (A, today))
check("a return frees the app's units too", (one(whole), s(of_app, (B, 9))[0][0]), (3, today))
denied("client reads the app's usage", "authenticated", A, "select * from ai_usage_app", why="permission denied")
before = one("select sum(units) from ai_usage_app where feature='talk_seconds'") or 0
s("select book_talk_overrun(%s,%s,%s)", (A, 40, today))
check(
    "an overrun on a day the app has no row for adds none",
    one("select sum(units) from ai_usage_app where feature='talk_seconds'") or 0,
    before,
)
s("select reserve_ai(%s,'talk_seconds',1,600,1000000)", (A,))
s("select book_talk_overrun(%s,%s,%s)", (A, 40, today))
check("on a day the app has", one("select units from ai_usage_app where feature='talk_seconds'"), before + 41)
for name, call in (
    ("client reserves usage", "select reserve_ai(%s,'writing_check',1,99,99)"),
    ("client gives usage back", "select return_ai(%s,'writing_check',1,current_date)"),
):
    denied(name, "authenticated", A, call, (A,), "permission denied")
denied("client reads usage", "authenticated", A, "select * from ai_usage", why="permission denied")
for t in (
    "profiles",
    "review_items",
    "test_results",
    "writing_submissions",
    "retest_items",
    "talk_sessions",
    "ai_usage",
    "ai_usage_app",
):
    denied("anon " + t, "anon", None, f"select * from {t}", why="permission denied")


# docs/architecture.md, Data: row-level security decides. Exactly these rights, whatever the project grants
relations = "relnamespace='public'::regnamespace and relkind in ('r','p','v','m','f')"


def rights(role: str) -> list[str]:
    """What the role may do in public: on a whole table or view, else on single columns of it, and on functions."""
    tables = db.execute(
        f"select relname, p from pg_class c, unnest(array['SELECT','INSERT','UPDATE','DELETE','TRUNCATE',"
        f"'REFERENCES','TRIGGER']) p where {relations} and has_table_privilege(%s, c.oid, p)",
        (role,),
    ).fetchall()
    columns = db.execute(
        f"select relname||'.'||attname, p from pg_class c join pg_attribute a on a.attrelid=c.oid and a.attnum>0"
        f" and not a.attisdropped, unnest(array['SELECT','INSERT','UPDATE','REFERENCES']) p where {relations}"
        " and has_column_privilege(%s, c.oid, a.attnum, p) and not has_table_privilege(%s, c.oid, p)",
        (role, role),
    ).fetchall()
    functions = db.execute(
        "select proname, 'EXECUTE' from pg_proc where pronamespace='public'::regnamespace"
        " and has_function_privilege(%s, oid, 'EXECUTE')",
        (role,),
    ).fetchall()
    return sorted(f"{name} {p}" for name, p in tables + columns + functions)


check("anon rights", rights("anon"), [])
check(
    "authenticated rights",
    rights("authenticated"),
    sorted(
        [
            "profiles SELECT",
            "profiles.id INSERT",
            "profiles.display_name INSERT",
            "profiles.display_name UPDATE",
            "review_items SELECT",
            "test_results SELECT",
            "test_results INSERT",
            "writing_submissions SELECT",
            "retest_items SELECT",
            "retest_items INSERT",
            "retest_items DELETE",
            "talk_sessions SELECT",
            "content_max_level EXECUTE",
            "complete_onboarding EXECUTE",
            "set_level EXECUTE",
            "put_reviews EXECUTE",
            "save_items EXECUTE",
        ]
    ),
)
# supabase/check_project.py compares a real project with this file. After a change to the schema, write it again with
# WRITE_ACCESS_RULES=1; Supabase's own image proves it in CI.
report = [line for (line,) in run("service_role", None, "select * from public.access_report()")]
rules_file = Path(__file__).parents[1] / "access_rules.txt"
if os.environ.get("WRITE_ACCESS_RULES"):
    rules_file.write_text("".join(f"{line}\n" for line in report), encoding="utf-8", newline="\n")
listed = rules_file.read_text(encoding="utf-8").splitlines()
check("access rules not in access_rules.txt", sorted(set(report) - set(listed)), [])
check("access_rules.txt lines not in the database", sorted(set(listed) - set(report)), [])
denied("a learner reads the rules", "authenticated", A, "select * from public.access_report()", why="permission denied")

# docs/architecture.md, Privacy
job = "select schedule, command, active from cron.job where jobname='purge-expired-talks'"
command = "select public.purge_expired_talks()"
check("hourly clean-up scheduled", db.execute(job).fetchall(), [("0 * * * *", command, True)])
# what supabase/check_project.py asks; only the server may
status = "select schedule, command, active, hours_scheduled < 1 from public.purge_job()"
check("the server reads the job", run("service_role", None, status), [("0 * * * *", command, True, True)])
denied("a learner reads the job", "authenticated", A, "select * from public.purge_job()", why="permission denied")
# hourly clean-up (0002): pg_cron really runs it
if has_cron:
    s(add_talk.format(f"{cutoff} - interval '1 hour'"), (A,))
    reschedule = "select cron.schedule('purge-expired-talks', %s, %s)"
    db.execute(reschedule, ("1 seconds", command))
    for _ in range(60):
        if one(old) == 0:
            break
        time.sleep(0.5)
    db.execute(reschedule, ("0 * * * *", command))
    check("the job deletes an old talk", one(old), 0)
    check("the job keeps the younger talks", one(young), 2)
    last = "select last_status, hours_since_success < 1 from public.purge_job()"
    check("the server reads the last run", run("service_role", None, last), [("succeeded", True)])
    check(
        "no cron for learners",
        db.execute(
            "select has_schema_privilege('anon','cron','usage'), has_schema_privilege('authenticated','cron','usage')"
        ).fetchone(),
        (False, False),
    )
# docs/architecture.md, Stack: each user reads and changes only their own rows, two learners, a row in every table
s(
    "insert into talk_sessions(user_id,level,turns) values(%s,2,'[]'),(%s,2,'[]')",
    (A, B),
)
for learner, result in ((A, M), (B, "55555555-5555-5555-5555-555555555555")):
    s(
        "insert into writing_submissions(test_result_id,user_id,item_id,answer_text) values(%s,%s,'own','x')",
        (result, learner),
    )
    u("insert into retest_items(item_id,level) values('own',2)", (), learner)
    s("select reserve_ai(%s,'talk_seconds',1,600,1000000)", (learner,))
u(
    "insert into test_results(id,mode,level,status,total_items,correct_items,skills)"
    " values(gen_random_uuid(),'quiz',2,'final',10,7,'{}')",
    (),
    B,
)
s(
    "insert into review_items(user_id,kind,item_key,level,started_at) values(%s,'word','only A',5,now()),"
    "(%s,'word','only B',1,now())",
    (A, B),
)

tables = [t for (t,) in db.execute("select tablename from pg_tables where schemaname='public'").fetchall()]
# The app's paid use names no user: a deletion frees none of it (docs/contracts/api.md, Caps).
tables.remove("ai_usage_app")
app_used = "select sum(units) from ai_usage_app"


def owned(table: str, user: str) -> Any:
    """The user's rows, read as the owner of the tables."""
    column = "id" if table == "profiles" else "user_id"
    return db.execute(f"select * from {table} t where {column}=%s order by t::text", (user,)).fetchall()


for table in tables:
    check(f"A and B have rows in {table}", [bool(owned(table, A)), bool(owned(table, B))], [True, True])
before = {table: owned(table, A) for table in tables}
for table in tables:
    mine = "id" if table == "profiles" else "user_id"
    try:
        seen = u(f"select count(*) from {table} where {mine}=%s", (A,), B)
    except psycopg.errors.InsufficientPrivilege:
        seen = [(0,)]
    check(f"B reads nothing of A in {table}", seen, [(0,)])
    columns = db.execute(
        "select column_name from information_schema.columns where table_schema='public' and table_name=%s", (table,)
    ).fetchall()
    changes = [f"delete from {table} where {mine}=%s"]
    changes += [f'update {table} set "{c}"="{c}" where {mine}=%s' for (c,) in columns]
    changed = []
    for change in changes:
        try:
            if u(change, (A,), B):
                changed.append(change)
        except psycopg.errors.InsufficientPrivilege:
            pass
    check(f"B changes and deletes nothing of A in {table}", changed, [])
check("A's rows are as they were", {table: owned(table, A) for table in tables}, before)

# A inserts nothing for another user. C has no profile yet, so only the policy stands in the way.
C = "00000000-0000-0000-0000-00000000000c"
db.execute("insert into auth.users (id) values (%s)", (C,))
quiz = (
    "insert into test_results(id,user_id,mode,level,status,total_items,correct_items,skills)"
    " values(gen_random_uuid(),%s,'quiz',2,'final',10,7,'{}')"
)
for table, insert in (
    ("profiles", "insert into profiles(id,display_name) values(%s,'x')"),
    ("review_items", "insert into review_items(user_id,kind,item_key,level,started_at) values(%s,'word','y',1,now())"),
    ("test_results", quiz),
    (
        "writing_submissions",
        f"insert into writing_submissions(test_result_id,user_id,item_id,answer_text) values('{M}',%s,'y','y')",
    ),
    ("retest_items", "insert into retest_items(user_id,item_id,level) values(%s,'y',1)"),
    ("talk_sessions", "insert into talk_sessions(user_id,level) values(%s,1)"),
    ("ai_usage", "insert into ai_usage(user_id,feature) values(%s,'talk_seconds')"),
):
    try:
        u(insert, (C,))
        refused = "stored"
    except psycopg.errors.InsufficientPrivilege:
        refused = "refused"
    check(f"A inserts nothing for another in {table}", refused, "refused")

# a level is one learner's own
denied(
    "another's item does not open a level",
    "authenticated",
    B,
    "select put_reviews(%s)",
    (json.dumps([item("only A", 5)]),),
    "level_locked",
)
highest = "select highest_unlocked_level from profiles"
theirs = u(highest, (), B)
s(mock, ("77777777-7777-7777-7777-777777777777", A, 5, "final", "full", 200, True))
check("A's pass opens A's next level", u(highest), [(6,)])
check("...and leaves B's alone", u(highest, (), B), theirs)


# docs/contracts/app.md, Data functions: what the database takes. At the limit it goes in, above it does not
def words(n: int) -> list[dict[str, object]]:
    return [{"item_key": f"w{i}", "level": 1} for i in range(n)]


def reviews(n: int) -> list[dict[str, object]]:
    return [item(f"r{i}") for i in range(n)]


check("2000 reviews in one call", put(*reviews(2000)), 2000)
check("2000 saves in one call", sv(*words(2000)), 2000)
for name, call, args in (
    ("put_reviews", "select put_reviews(%s)", (json.dumps(reviews(2001)),)),
    ("save_items", "select save_items('word','saved_from_talk',%s)", (json.dumps(words(2001)),)),
):
    denied(f"2001 items in {name}", "authenticated", A, call, args, "too_many_items")


def saved(size: int) -> str:
    # {"a": "..."} is 9 bytes around the text
    return json.dumps([{"item_key": f"s{size}", "level": 1, "snapshot": {"a": "x" * (size - 9)}}])


def quiz_sized(missed: int, skills: int) -> tuple[str, tuple[str, str]]:
    sql = (
        "insert into test_results(id,mode,level,status,total_items,correct_items,missed,skills)"
        " values(gen_random_uuid(),'quiz',2,'final',10,7,%s,array[%s])"
    )
    return sql, (json.dumps("x" * (missed - 2)), "x" * (skills - 2))


save = "select save_items('word','saved_from_talk',%s)"
check("a snapshot of 8000 bytes", u(save, (saved(8000),)), [(1,)])
denied("a snapshot of 8001 bytes", "authenticated", A, save, (saved(8001),), "check")
check("missed and skills at their limits", u(*quiz_sized(100000, 500)), 1)
denied("missed above its limit", "authenticated", A, *quiz_sized(100001, 500), why="check")
denied("skills above their limit", "authenticated", A, *quiz_sized(100000, 501), why="check")
asked = "insert into test_results(id,mode,level,status,total_items,correct_items,skills,asked)"
asked += " values(gen_random_uuid(),'quiz',2,'final',10,7,'{}',array[%s])"
# {x...} is 2 bytes around the text
check("asked at its limit", u(asked, ("x" * 99998,)), 1)
denied("asked above its limit", "authenticated", A, asked, ("x" * 99999,), "check")
check(
    "a quiz without asked", u("select count(*) from test_results where mode='quiz' and asked is null")[0][0] > 0, True
)
try:
    s("update test_results set asked='{a}' where id=%s", (M,))
    check("a mock keeps no questions", "stored", "refused")
except psycopg.errors.CheckViolation:
    check("a mock keeps no questions", "refused", "refused")
for field, value in (
    ("length", "full"),
    ("delivery", "paper"),
    ("form_id", "f1"),
    ("sections", "[]"),
    ("parts", "[]"),
):
    denied(
        f"a quiz with {field}",
        "authenticated",
        A,
        f"insert into test_results(id,mode,level,status,total_items,correct_items,skills,{field})"
        " values(gen_random_uuid(),'quiz',2,'final',10,7,'{}',%s)",
        (value,),
        "check",
    )


# docs/srs.md, State per item; docs/account.md §3.2: rows a learner can send, and none of them is stored
def review(**k: Any) -> tuple[str, tuple[str]]:
    return "select put_reviews(%s)", (json.dumps([item(str(k.pop("key", "bad")), **k)]),)


def save_row(
    kind: str = "word", source: str = "saved_from_talk", key: str = "bad", level: int = 1
) -> tuple[str, tuple[str, ...]]:
    return "select save_items(%s,%s,%s)", (kind, source, json.dumps([{"item_key": key, "level": level}]))


def quiz_row(**k: object) -> tuple[str, tuple[object, ...]]:
    row = dict(mode="quiz", level=2, status="final", total_items=10, correct_items=7, skills="{}") | k
    columns, marks = ",".join(row), ",".join(["%s"] * len(row))
    return f"insert into test_results(id,{columns}) values(gen_random_uuid(),{marks})", tuple(row.values())


def retest(key: str, level: int) -> tuple[str, tuple[str, int]]:
    return "insert into retest_items(item_id,level) values(%s,%s)", (key, level)


rated = dict(last_rating="good", last_reviewed_at="2026-01-05T00:00Z")
rename = "update profiles set display_name=%s"
check("a name of 40 characters", u(rename, ("x" * 40,)), 1)
bad_rows: list[tuple[str, tuple[str, tuple[Any, ...]], str]] = [
    ("empty name", (rename, ("",)), "check"),
    ("name of 41", (rename, ("x" * 41,)), "check"),
    ("name with a space around", (rename, (" x",)), "check"),
    ("review of no kind", review(kind="song"), "check"),
    ("review with no key", review(key=""), "check"),
    ("review with a key of 101", review(key="x" * 101), "check"),
    ("review at level 0", review(level=0), "check"),
    ("review at level 8", review(level=8), "level_locked"),
    ("negative reps", review(reps=-1), "check"),
    ("interval over 180", review(interval_days=181), "check"),
    ("ease under 1.3", review(ease=1.2), "check"),
    ("negative lapses", review(lapses=-1), "check"),
    ("unknown rating", review(**(rated | {"last_rating": "fine"})), "check"),
    ("rating without its time", review(last_rating="good"), "check"),
    ("time without a rating", review(last_reviewed_at="2026-01-05T00:00Z"), "check"),
    ("due but never started", review(started_at=None), "check"),
    ("level item never started", review(started_at=None, due_at=None), "check"),
    ("save of a clip", save_row(kind="clip"), "bad_kind_or_source"),
    ("save from nowhere", save_row(source="level"), "bad_kind_or_source"),
    ("save with no key", save_row(key=""), "check"),
    ("save at level 8", save_row(level=8), "check"),
    ("quiz still marking", quiz_row(status="marking"), "check"),
    ("quiz of no items", quiz_row(total_items=0, correct_items=0), "check"),
    ("more right than asked", quiz_row(correct_items=11), "check"),
    ("quiz at level 0", quiz_row(level=0), "check"),
    ("quiz at level 8", quiz_row(level=8), "check"),
    ("quiz without skills", quiz_row(skills=None), "check"),
    ("quiz with a total", quiz_row(total=100), "check"),
    ("quiz that passed", quiz_row(passed=True), "check"),
    ("quiz with a band", quiz_row(band="x"), "check"),
    ("retest with no id", retest("", 2), "check"),
    ("retest with an id of 101", retest("x" * 101, 2), "check"),
    ("retest at level 0", retest("bad", 0), "check"),
    ("retest at level 8", retest("bad", 8), "check"),
]
for name, (sql, args), why in bad_rows:
    denied(name, "authenticated", A, sql, args, why)
denied("save before onboarding", "authenticated", C, *save_row(), why="not_onboarded")
first = "select started_at from review_items where item_key='朋友|péngyou'"
started = u(first)
put(item("朋友|péngyou", started_at="2026-03-01T00:00Z", **(rated | {"last_reviewed_at": "2026-03-01T00:00Z"})))
check("the first started_at is kept", u(first), started)
# docs/contracts/api.md, Rows: a limit per learner on every table a learner can write to
D = "00000000-0000-0000-0000-00000000000d"
db.execute("insert into auth.users (id) values (%s)", (D,))
u("insert into profiles(id,display_name) values (%s,'D')", (D,), D)
u("select complete_onboarding(1::smallint)", (), D)
# Each table: its limit, and an insert of the rows numbered %(a)s to %(b)s for learner D.
numbered = "from generate_series(%(a)s::int, %(b)s::int) n"
limited = {
    "retest_items": (5000, f"insert into retest_items(user_id,item_id,level) select %(d)s, 'n'||n, 1 {numbered}"),
    "review_items": (
        5000,
        "insert into review_items(user_id,kind,item_key,level,started_at)"
        f" select %(d)s,'word','n'||n,1,'2026-01-01T00:00Z' {numbered}",
    ),
    "test_results": (
        5000,
        "insert into test_results(id,user_id,mode,level,status,total_items,correct_items,skills)"
        f" select gen_random_uuid(),%(d)s,'quiz',1,'final',1,1,'{{}}' {numbered}",
    ),
    "writing_submissions": (
        5000,
        "insert into writing_submissions(test_result_id,user_id,item_id,answer_text)"
        f" select (select id from test_results where user_id=%(d)s limit 1), %(d)s, 'n'||n, 'x' {numbered}",
    ),
    "talk_sessions": (200, f"insert into talk_sessions(user_id,level) select %(d)s, 1 {numbered}"),
}
for table, (limit, insert) in limited.items():
    s(insert, {"d": D, "a": 1, "b": limit})
    denied(
        f"one row of {table} over {limit}",
        "service_role",
        None,
        insert,
        {"d": D, "a": limit + 1, "b": limit + 1},
        "row_limit",
    )
    check(f"{table} stays at its limit", one(f"select count(*) from {table} where user_id=%s", (D,)), limit)
denied("a client's insert over the limit", "authenticated", D, *retest("over", 1), why="row_limit")
denied("a quiz over the limit", "authenticated", D, *quiz_row(user_id=D), why="row_limit")
denied("a save over the limit", "authenticated", D, *save_row(key="over"), why="row_limit")
denied(
    "a review of a new item over the limit",
    "authenticated",
    D,
    "select put_reviews(%s)",
    (json.dumps([item("over")]),),
    "row_limit",
)
# Nothing an outbox holds of what is there gets stuck.
check("a review of an item there, at the limit", put(item("n1", **rated), uid=D), 1)
again = "insert into retest_items(item_id,level) values ('n1',1) on conflict do nothing"
check("a write sent twice, at the limit", u(again, (), D), 0)
check("another learner still writes", u(again.replace("'n1'", "'other'"), (), B), 1)
# What a learner's results take on disk, too. Misses that do not compress, 90 kB a quiz.
heavy = (
    "insert into test_results(id,user_id,mode,level,status,total_items,correct_items,skills,missed)"
    " select gen_random_uuid(),%(d)s,'quiz',1,'final',1,1,'{}',"
    " (select jsonb_agg(md5(random()::text || i::text || n::text)) from generate_series(1,2500) i)"
    f" {numbered}"
)
db.execute("delete from test_results where user_id=%s", (D,))
s(heavy, {"d": D, "a": 1, "b": 100})
denied("results of one learner over 20 MB", "service_role", None, heavy, {"d": D, "a": 101, "b": 250}, "row_limit")
db.execute("delete from auth.users where id=%s", (D,))
# docs/architecture.md, Privacy: "Delete my account" removes everything
check("A has a row in every table before", [table for table in tables if not owned(table, A)], [])
app_before = one(app_used)
db.execute("delete from auth.users where id=%s", (A,))
check("deleting an account frees nothing of the app's day", one(app_used), app_before)
left = {t: one(f"select count(*) from {t} where {'id' if t == 'profiles' else 'user_id'}=%s", (A,)) for t in tables}
check("deleting the user clears every table", sum(left.values()), 0)
print("tables", sorted(left))
check(
    "every table has RLS, and every view obeys the caller's",
    db.execute(
        f"select relname from pg_class where {relations} and not case when relkind in ('r','p','f') then relrowsecurity"
        " when relkind='v' then coalesce('security_invoker=true' = any(reloptions), false) else false end"
    ).fetchall(),
    [],
)
check(
    "every security definer function sets an empty search path",
    db.execute(
        "select proname from pg_proc where pronamespace='public'::regnamespace and prosecdef"
        """ and not coalesce('search_path=""' = any(proconfig), false)"""
    ).fetchall(),
    [],
)
db.close()
if not url:
    srv.cleanup()
    tmp.cleanup()
print("FAILED" if fails else "ALL PASSED", fails)
sys.exit(bool(fails))

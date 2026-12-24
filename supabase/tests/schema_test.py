"""Applies supabase/migrations to a throwaway database and checks levels, access rules and the hourly clean-up.

uv run --no-project --python 3.12 --with pgserver==0.1.4 --with "psycopg[binary]==3.3.11" supabase/tests/schema_test.py

It starts its own Postgres and adds stand_in.sql, unless SUPABASE_TEST_DB_URL names an empty, local database from
Supabase's Postgres image, as CI does. Only that image has pg_cron, so only there the hourly job is tested.
"""

import json
import os
import sys
import tempfile
import time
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

has_cron = migrate(db)
if url and not has_cron:
    sys.exit("the Supabase image must offer pg_cron")
A, B = "00000000-0000-0000-0000-00000000000a", "00000000-0000-0000-0000-00000000000b"
db.execute("insert into auth.users (id) values (%s),(%s)", (A, B))
fails = 0


def one(sql: str, args: tuple[Any, ...] = ()) -> Any:
    """The first column of the first row, as the owner of the tables."""
    row = db.execute(sql, args).fetchone()
    assert row
    return row[0]


# Say what the database under test really is: the image moves on, and the stand-in must keep up with it.
print(one("select version()"))
print(one("select prosrc from pg_proc where oid='auth.uid()'::regprocedure").strip())


def run(role: str, uid: str | None, sql: str, args: tuple[Any, ...] = ()) -> Any:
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


def denied(name: str, role: str, uid: str | None, sql: str, args: tuple[Any, ...] = (), why: str | None = None) -> None:
    try:
        r = run(role, uid, sql, args)
    except psycopg.Error as e:
        check(name, why is None or why in str(e), True)
        return
    check(name, f"allowed: {r}", "denied")


def u(sql: str, args: tuple[Any, ...] = (), uid: str = A) -> Any:
    return run("authenticated", uid, sql, args)


def s(sql: str, args: tuple[Any, ...] = ()) -> Any:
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


# profile and levels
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
# reviews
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
# results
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
u("insert into retest_items(item_id,level) values('q1',2) on conflict do nothing")
u("insert into retest_items(item_id,level) values('q1',2) on conflict do nothing")
check("retest add twice, then clear", u("delete from retest_items where item_id='q1'"), 1)
# talk, usage
s(
    "insert into talk_sessions(user_id,level,started_at) values(%s,2,now()-interval '8 days'),(%s,2,now())",
    (A, A),
)
check("purge after 7 days", one("select purge_expired_talks()"), 1)
denied("client runs purge", "authenticated", A, "select purge_expired_talks()", why="permission denied")
denied(
    "client inserts talk",
    "authenticated",
    A,
    "insert into talk_sessions(user_id,level) values(%s,1)",
    (A,),
    "permission denied",
)
check(
    "cap",
    [s("select use_ai(%s,'writing_check',%s,3)", (A, n))[0][0] for n in (2, 1, 1, 4)],
    [True, True, False, False],
)
# giving back (0003)
day = s("select reserve_ai(%s,'tts_characters',300,500)", (A,))[0][0]
check("reserve answers the day", day, one("select (now() at time zone 'utc')::date"))
check("reserve over the cap", s("select reserve_ai(%s,'tts_characters',201,500)", (A,)), [(None,)])
used = "select units from ai_usage where user_id=%s and feature='tts_characters'"
for units, days_earlier, left_over in ((100, 0, 200), (-50, 0, 200), (100, 1, 200), (999, 0, 0)):
    s("select return_ai(%s,'tts_characters',%s,%s::date - %s::int)", (A, units, day, days_earlier))
    check(f"give back {units}, {days_earlier} days earlier", one(used, (A,)), left_over)
for call in ("reserve_ai(%s,'tts_characters',1,500)", "return_ai(%s,'tts_characters',1,current_date)"):
    denied("client calls " + call.split("(")[0], "authenticated", A, "select " + call, (A,), "permission denied")
denied(
    "client reserves usage",
    "authenticated",
    A,
    "select use_ai(%s,'writing_check',1,99)",
    (A,),
    "permission denied",
)
denied("client reads usage", "authenticated", A, "select * from ai_usage", why="permission denied")
for t in (
    "profiles",
    "review_items",
    "test_results",
    "writing_submissions",
    "retest_items",
    "talk_sessions",
    "ai_usage",
):
    denied("anon " + t, "anon", None, f"select * from {t}", why="permission denied")


# rights: exactly these, whatever the project grants by default
def rights(role: str) -> list[str]:
    tables = db.execute(
        "select t, p from (select tablename t from pg_tables where schemaname='public') x,"
        " unnest(array['SELECT','INSERT','UPDATE','DELETE','TRUNCATE','REFERENCES','TRIGGER']) p"
        " where has_table_privilege(%s, 'public.'||t, p)",
        (role,),
    ).fetchall()
    columns = db.execute(
        "select c.table_name||'.'||c.column_name, p from information_schema.columns c,"
        " unnest(array['INSERT','UPDATE']) p where c.table_schema='public' and c.table_name='profiles'"
        " and has_column_privilege(%s, 'public.profiles', c.column_name, p)",
        (role,),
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
# hourly clean-up (0002): the job exists, and pg_cron really runs it
if has_cron:
    job = "select schedule, command, active from cron.job where jobname='purge-expired-talks'"
    command = "select public.purge_expired_talks()"
    check("hourly clean-up scheduled", db.execute(job).fetchall(), [("0 * * * *", command, True)])
    s(
        "insert into talk_sessions(user_id,level,started_at) values(%s,2,now()-interval '8 days')",
        (A,),
    )
    old = "select count(*) from talk_sessions where started_at < now() - interval '7 days'"
    reschedule = "select cron.schedule('purge-expired-talks', %s, %s)"
    db.execute(reschedule, ("1 seconds", command))
    for _ in range(60):
        if one(old) == 0:
            break
        time.sleep(0.5)
    db.execute(reschedule, ("0 * * * *", command))
    check("the job deletes an old talk", one(old), 0)
    check(
        "no cron for learners",
        db.execute(
            "select has_schema_privilege('anon','cron','usage'), has_schema_privilege('authenticated','cron','usage')"
        ).fetchone(),
        (False, False),
    )
# deletion
db.execute("delete from auth.users where id=%s", (A,))
tables = [t for (t,) in db.execute("select tablename from pg_tables where schemaname='public'").fetchall()]
left = {t: one(f"select count(*) from {t} where {'id' if t == 'profiles' else 'user_id'}=%s", (A,)) for t in tables}
check("deleting the user clears every table", sum(left.values()), 0)
print("tables", sorted(left))
check(
    "every table has RLS",
    db.execute(
        "select relname from pg_class where relnamespace='public'::regnamespace and relkind='r' and not relrowsecurity"
    ).fetchall(),
    [],
)
db.close()
if not url:
    srv.cleanup()
    tmp.cleanup()
print("FAILED" if fails else "ALL PASSED", fails)
sys.exit(bool(fails))

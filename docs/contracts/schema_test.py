"""Runs schema.sql on a throwaway Postgres with a stand-in for Supabase's auth schema and roles.

uv run --with pgserver --with "psycopg[binary]" docs/contracts/schema_test.py

Moves to supabase/ together with schema.sql in phase 2 (docs/build-plan.md).
"""

import json
import sys
import tempfile
from pathlib import Path

import pgserver
import psycopg

schema = (Path(__file__).parent / "schema.sql").read_text(encoding="utf-8")
tmp = tempfile.TemporaryDirectory(ignore_cleanup_errors=True)
srv = pgserver.get_server(tmp.name)
base = srv.get_uri()
with psycopg.connect(base, autocommit=True) as c:
    c.execute("create database t encoding 'UTF8' template template0")
    for r in ("anon", "authenticated", "service_role"):
        if not c.execute("select 1 from pg_roles where rolname=%s", (r,)).fetchone():
            c.execute(f"create role {r}" + (" bypassrls" if r == "service_role" else ""))
db = psycopg.connect(base, dbname="t", autocommit=True, client_encoding="utf8")
db.execute("""create schema auth; create table auth.users(id uuid primary key);
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.sub',true),'')::uuid $$;
grant usage on schema auth, public to anon, authenticated, service_role; grant execute on function auth.uid() to anon, authenticated, service_role;
alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
alter default privileges in schema public grant all on functions to anon, authenticated, service_role;""")
db.execute(schema)
A, B = "00000000-0000-0000-0000-00000000000a", "00000000-0000-0000-0000-00000000000b"
db.execute("insert into auth.users values (%s),(%s)", (A, B))
fails = 0


def run(role, uid, sql, args=()):
    with db.transaction():
        db.execute(f"set local role {role}")
        db.execute("select set_config('request.jwt.sub',%s,true)", (uid or "",))
        cur = db.execute(sql, args)
        return cur.fetchall() if cur.description else cur.rowcount


def check(name, got, want):
    global fails
    ok = got == want
    fails += not ok
    print("ok  " if ok else "FAIL", name, "" if ok else f"got {got!r} want {want!r}")


def denied(name, role, uid, sql, args=(), why=None):
    try:
        r = run(role, uid, sql, args)
    except psycopg.Error as e:
        check(name, why is None or why in str(e), True)
        return
    check(name, f"allowed: {r}", "denied")


def u(sql, args=(), uid=A):
    return run("authenticated", uid, sql, args)


def s(sql, args=()):
    return run("service_role", None, sql, args)


def item(key, level=1, kind="word", **k):
    d = dict(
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


def put(*i, uid=A):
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
denied("level RPC before onboarding", "authenticated", A, "select set_level(1::smallint)", why="level_locked")
denied(
    "review before onboarding",
    "authenticated",
    A,
    "select put_reviews(%s)",
    (json.dumps([item("x")]),),
    "not_onboarded",
)
denied(
    "onboard above content", "authenticated", A, "select complete_onboarding(4::smallint)", why="level_not_available"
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
check("stale replay skipped", put(item("朋友|péngyou", last_rating="again", last_reviewed_at="2026-01-04T00:00Z")), 0)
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
put(item("书|shū", last_rating="easy", reps=1, interval_days=4, ease=2.65, last_reviewed_at="2099-01-01T00:00Z"))
check("future clock capped", u("select last_reviewed_at<=now() from review_items where item_key='书|shū'"), [(True,)])
denied("direct write to review_items", "authenticated", A, "update review_items set reps=9", why="permission denied")
denied("ease out of range", "authenticated", A, "select put_reviews(%s)", (json.dumps([item("a", ease=3)]),), "check")


def sv(*i, src="saved_from_talk", kind="word"):
    return u("select save_items(%s,%s,%s)", (kind, src, json.dumps(i)))[0][0]


check(
    "save above level, with duplicate",
    sv({"item_key": "辣|là", "level": 4, "snapshot": {"word": "辣"}}, {"item_key": "辣|là", "level": 4}),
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
check("add character to Writing", sv({"item_key": "长", "level": 2}, src="saved_from_test", kind="character"), 1)
check("B sees none of A items", u("select count(*) from review_items", (), B), [(0,)])
# results
Q = "11111111-1111-1111-1111-111111111111"
M = "22222222-2222-2222-2222-222222222222"
N = "33333333-3333-3333-3333-333333333333"
u(
    "insert into test_results(id,mode,level,status,total_items,correct_items,skills) values(%s,'quiz',2,'final',10,7,'{reading}')",
    (Q,),
)
check("quiz stored", u("select mode, correct_items from test_results"), [("quiz", 7)])
mock = "insert into test_results(id,user_id,mode,level,status,total_items,correct_items,length,delivery,form_id,sections,parts,total,passed) values(%s,%s,'mock',%s,%s,60,40,%s,'paper','f1','[]','[]',%s,%s)"
denied("client writes a mock", "authenticated", A, mock, (M, A, 2, "final", "full", 200, True), "row-level security")
denied(
    "quiz for someone else",
    "authenticated",
    A,
    "insert into test_results(id,user_id,mode,level,status,total_items,correct_items,skills) values(gen_random_uuid(),%s,'quiz',2,'final',10,7,'{}')",
    (B,),
    "row-level security",
)


def un():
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
check("pass at top content level is kept", u("select highest_unlocked_level from profiles", (), B), [(4,)])
denied("...but HSK 4 stays closed", "authenticated", B, "select set_level(4::smallint)", why="level_not_available")
s(mock, ("66666666-6666-6666-6666-666666666666", B, 1, "final", "full", 130, True))
check("lower-level pass never lowers", u("select highest_unlocked_level from profiles", (), B), [(4,)])
check("own submission readable", len(u("select * from writing_submissions")), 1)
check("not by B", len(u("select * from writing_submissions", (), B)), 0)
u("insert into retest_items(item_id,level) values('q1',2) on conflict do nothing")
u("insert into retest_items(item_id,level) values('q1',2) on conflict do nothing")
check("retest add twice, then clear", u("delete from retest_items where item_id='q1'"), 1)
# talk, usage
s("insert into talk_sessions(user_id,level,started_at) values(%s,2,now()-interval '8 days'),(%s,2,now())", (A, A))
check("purge after 7 days", db.execute("select purge_expired_talks()").fetchone()[0], 1)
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
    "cap", [s("select use_ai(%s,'writing_check',%s,3)", (A, n))[0][0] for n in (2, 1, 1, 4)], [True, True, False, False]
)
denied("client reserves usage", "authenticated", A, "select use_ai(%s,'writing_check',1,99)", (A,), "permission denied")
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
# deletion
db.execute("delete from auth.users where id=%s", (A,))
left = {
    t: db.execute(f"select count(*) from {t} where {'id' if t == 'profiles' else 'user_id'}=%s", (A,)).fetchone()[0]
    for (t,) in db.execute("select tablename from pg_tables where schemaname='public'").fetchall()
}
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
srv.cleanup()
tmp.cleanup()
print("FAILED" if fails else "ALL PASSED", fails)
sys.exit(bool(fails))

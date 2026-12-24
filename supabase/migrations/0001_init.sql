-- Database contract for the app (docs/architecture.md, Data), written only by Platform. No database has it until the
-- owner's project exists, so until then it is fixed here. From that project on, a change is a new migration.
--
-- What the server enforces: each learner sees and changes only their own rows; levels unlock only through a passed
-- full mock; a mock result can only be written by the backend. Words, characters, clips and exam items are static
-- files shipped with the app (docs/contracts/content.md), so no table holds them.
--
-- Every user table references auth.users with "on delete cascade": deleting the auth user deletes everything.

-- ---------------------------------------------------------------------------------------------------------------
-- Levels: integers 1..7 (7 = HSK 7–9).
-- ---------------------------------------------------------------------------------------------------------------

-- The highest level that has content. Must equal CONTENT_MAX_LEVEL in app/src/lib/config.ts (CI compares them).
create function public.content_max_level() returns smallint
language sql immutable set search_path = ''
as $$ select 3::smallint $$;

-- ---------------------------------------------------------------------------------------------------------------
-- profiles
-- ---------------------------------------------------------------------------------------------------------------

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null check (display_name = btrim(display_name) and char_length(display_name) between 1 and 40),
  -- The app-wide level. Null until the learner picks one in onboarding.
  hsk_level smallint check (hsk_level between 1 and 7),
  -- Passing a full mock raises it, even past content_max_level(): the pass is kept for when that content ships.
  highest_unlocked_level smallint check (highest_unlocked_level between 1 and 7),
  onboarded boolean not null default false,
  created_at timestamptz not null default now(),
  check (hsk_level <= highest_unlocked_level),
  check (not onboarded or (hsk_level is not null and highest_unlocked_level is not null))
);

alter table public.profiles enable row level security;
create policy "own profile: read" on public.profiles for select to authenticated using (id = (select auth.uid()));
create policy "own profile: create" on public.profiles for insert to authenticated with check (id = (select auth.uid()));
create policy "own profile: rename" on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

-- The client writes the name only; levels change through the functions below.
revoke all on public.profiles from anon, authenticated;
grant select on public.profiles to authenticated;
grant insert (id, display_name) on public.profiles to authenticated;
grant update (display_name) on public.profiles to authenticated;

-- Onboarding's level step. Works once; afterwards the level changes through set_level.
create function public.complete_onboarding(p_level smallint) returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if p_level is null or p_level < 1 or p_level > public.content_max_level() then
    raise exception 'level_not_available' using errcode = 'P0001';
  end if;
  update public.profiles
     set hsk_level = p_level, highest_unlocked_level = p_level, onboarded = true
   where id = auth.uid() and not onboarded;
  if not found then
    raise exception 'already_onboarded_or_no_profile' using errcode = 'P0001';
  end if;
end $$;

-- Every level picker in the app calls this.
create function public.set_level(p_level smallint) returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if p_level is null or p_level < 1 or p_level > public.content_max_level() then
    raise exception 'level_not_available' using errcode = 'P0001';
  end if;
  update public.profiles set hsk_level = p_level
   where id = auth.uid() and onboarded and p_level <= highest_unlocked_level;
  if not found then
    raise exception 'level_locked' using errcode = 'P0001';
  end if;
end $$;

-- ---------------------------------------------------------------------------------------------------------------
-- review_items: spaced repetition state (docs/srs.md), one row per learner and item
-- ---------------------------------------------------------------------------------------------------------------

create table public.review_items (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  kind text not null check (kind in ('word', 'character', 'clip')),
  -- Content id (docs/contracts/content.md): 'word|pinyin' (plus '@N' for a later sense), the character, the clip id.
  item_key text not null check (char_length(item_key) between 1 and 100),
  -- The item's own level; it can be above the learner's for a saved item (辣, HSK 4).
  level smallint not null check (level between 1 and 7),

  source text not null default 'level' check (source in ('level', 'saved_from_talk', 'saved_from_test')),
  saved_at timestamptz,
  saved_at_level smallint check (saved_at_level between 1 and 7),
  -- { word, pinyin, meanings } of a saved word, so one with no card in the app can still be shown.
  snapshot jsonb check (octet_length(snapshot::text) <= 8000),

  -- Null = saved but not studied yet. Set when the learner adds the item to review or first rates it.
  started_at timestamptz,
  reps integer not null default 0 check (reps >= 0),
  interval_days smallint not null default 0 check (interval_days between 0 and 180),
  ease numeric(3, 2) not null default 2.50 check (ease between 1.30 and 2.80),
  lapses integer not null default 0 check (lapses >= 0),
  last_rating text check (last_rating in ('again', 'hard', 'good', 'easy')),
  last_reviewed_at timestamptz,
  due_at timestamptz,

  primary key (user_id, kind, item_key),
  check ((source = 'level') = (saved_at is null)),
  check ((saved_at is null) = (saved_at_level is null)),
  check ((last_rating is null) = (last_reviewed_at is null)),
  check (started_at is not null or (last_rating is null and due_at is null)),
  check (source <> 'level' or started_at is not null)
);

create index review_items_due on public.review_items (user_id, kind, due_at);

alter table public.review_items enable row level security;
create policy "own items: read" on public.review_items for select to authenticated using (user_id = (select auth.uid()));
-- Read-only for the client: put_reviews and save_items below are the only writers.
revoke all on public.review_items from anon, authenticated;
grant select on public.review_items to authenticated;

-- Stores the state computed by lib/srs for one or more items (a rating, "Add to review", a quiz miss pulled forward).
-- p_items: [{ kind, item_key, level, started_at, reps, interval_days, ease, lapses, last_rating, last_reviewed_at, due_at }].
-- New items must be within the unlocked levels; items the learner already has (saved ones too) are always accepted.
-- Offline writes are replayed later: a row based on an older review than the stored one is skipped, so a phone that
-- was offline never overwrites a newer review from another device. Returns how many rows were stored.
-- Accepted limits, only when a phone clock is wrong by a lot: a review made before the clock is corrected back can
-- hide the next one, and a late upload from a phone running ahead can overwrite a newer review.
create function public.put_reviews(p_items jsonb) returns integer
language plpgsql security definer set search_path = ''
as $$
declare
  v_highest smallint;
  v_count integer;
begin
  select highest_unlocked_level into v_highest from public.profiles where id = auth.uid() and onboarded;
  if v_highest is null then
    raise exception 'not_onboarded' using errcode = 'P0001';
  end if;
  -- The app sends up to about 1,100 items at once.
  if jsonb_array_length(p_items) > 2000 then
    raise exception 'too_many_items' using errcode = 'P0001';
  end if;
  if exists (
    select 1 from jsonb_to_recordset(p_items) as i (kind text, item_key text, level smallint)
     where i.level > v_highest and not exists (
       select 1 from public.review_items r where r.user_id = auth.uid() and r.kind = i.kind and r.item_key = i.item_key)
  ) then
    raise exception 'level_locked' using errcode = 'P0001';
  end if;
  insert into public.review_items as r (user_id, kind, item_key, level, started_at, reps, interval_days, ease, lapses,
                                        last_rating, last_reviewed_at, due_at)
  -- A phone whose clock runs ahead must not block later reviews, so review times are capped at the server's now.
  select auth.uid(), i.kind, i.item_key, i.level, i.started_at, i.reps, i.interval_days, i.ease, i.lapses,
         i.last_rating, least(i.last_reviewed_at, case when i.last_reviewed_at is not null then now() end), i.due_at
    from jsonb_to_recordset(p_items) as i (kind text, item_key text, level smallint, started_at timestamptz, reps integer,
         interval_days smallint, ease numeric, lapses integer, last_rating text, last_reviewed_at timestamptz, due_at timestamptz)
  on conflict (user_id, kind, item_key) do update
     set started_at = coalesce(r.started_at, excluded.started_at), reps = excluded.reps,
         interval_days = excluded.interval_days, ease = excluded.ease, lapses = excluded.lapses,
         last_rating = excluded.last_rating, last_reviewed_at = excluded.last_reviewed_at, due_at = excluded.due_at
   where r.last_reviewed_at is null or excluded.last_reviewed_at >= r.last_reviewed_at;
  get diagnostics v_count = row_count;
  return v_count;
end $$;

-- "Save to Vocabulary" and "Add to Writing". p_items: [{ item_key, level, snapshot? }].
-- Saving an item the learner already has only marks it as saved; its schedule is kept (docs/vocabulary.md §9.7).
-- An item already saved keeps its first save. Returns how many items were newly saved.
create function public.save_items(p_kind text, p_source text, p_items jsonb) returns integer
language plpgsql security definer set search_path = ''
as $$
declare
  v_level smallint;
  v_count integer;
begin
  if p_kind not in ('word', 'character') or p_source not in ('saved_from_talk', 'saved_from_test') then
    raise exception 'bad_kind_or_source' using errcode = 'P0001';
  end if;
  select hsk_level into v_level from public.profiles where id = auth.uid() and onboarded;
  if v_level is null then
    raise exception 'not_onboarded' using errcode = 'P0001';
  end if;
  if jsonb_array_length(p_items) > 2000 then
    raise exception 'too_many_items' using errcode = 'P0001';
  end if;
  insert into public.review_items as r (user_id, kind, item_key, level, source, saved_at, saved_at_level, snapshot)
  select distinct on (i.item_key) auth.uid(), p_kind, i.item_key, i.level, p_source, now(), v_level, i.snapshot
    from jsonb_to_recordset(p_items) as i (item_key text, level smallint, snapshot jsonb)
  on conflict (user_id, kind, item_key) do update
     set source = excluded.source, saved_at = excluded.saved_at, saved_at_level = excluded.saved_at_level,
         snapshot = excluded.snapshot
   where r.source = 'level';
  get diagnostics v_count = row_count;
  return v_count;
end $$;

-- ---------------------------------------------------------------------------------------------------------------
-- test_results: finished quick quizzes (written by the client) and mocks (written by the backend)
-- ---------------------------------------------------------------------------------------------------------------

create table public.test_results (
  -- Made on the device when the test starts, so sending the same result twice stores it once.
  id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  mode text not null check (mode in ('quiz', 'mock')),
  level smallint not null check (level between 1 and 7),
  status text not null check (status in ('marking', 'final')),
  created_at timestamptz not null default now(),

  -- Both modes. missed: [{ itemId, answer }], answer null when left blank.
  total_items smallint not null check (total_items > 0),
  correct_items smallint not null check (correct_items between 0 and total_items),
  missed jsonb not null default '[]' check (octet_length(missed::text) <= 100000),

  -- Quiz only.
  skills text[] check (octet_length(skills::text) <= 500),

  -- Mock only. sections: [{ id, score }] with score 0..100; parts: [{ id, correct, items }].
  length text check (length in ('full', 'mini')),
  delivery text check (delivery in ('paper', 'computer')),
  form_id text,
  sections jsonb,
  parts jsonb,
  -- Null while Writing is being marked, and at HSK 7–9, which reports a band.
  total smallint check (total between 0 and 300),
  passed boolean,
  band text,

  check ((mode = 'quiz') = (skills is not null)),
  check ((mode = 'mock') = (length is not null and delivery is not null and form_id is not null
                            and sections is not null and parts is not null)),
  check (mode = 'mock' or (status = 'final' and total is null and passed is null and band is null)),
  check (mode = 'mock' or (length is null and delivery is null and form_id is null and sections is null and parts is null)),
  check (status = 'final' or (total is null and passed is null and band is null)),
  check (mode = 'quiz' or status = 'marking' or (case when level = 7 then band is not null and passed is null
                                                      else total is not null and passed is not null end))
);

create index test_results_latest on public.test_results (user_id, mode, level, created_at desc);

alter table public.test_results enable row level security;
create policy "own results: read" on public.test_results for select to authenticated using (user_id = (select auth.uid()));
create policy "own quiz results: create" on public.test_results for insert to authenticated
  with check (user_id = (select auth.uid()) and mode = 'quiz');

revoke all on public.test_results from anon, authenticated;
grant select, insert on public.test_results to authenticated;

-- A passed FULL mock unlocks the next level. A mini mock never does.
create function public.unlock_next_level() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  update public.profiles
     set highest_unlocked_level = greatest(highest_unlocked_level, least(new.level + 1, 7))
   where id = new.user_id;
  return null;
end $$;

create trigger unlock_next_level after insert or update on public.test_results
  for each row when (new.mode = 'mock' and new.length = 'full' and new.status = 'final' and new.passed)
  execute function public.unlock_next_level();

-- ---------------------------------------------------------------------------------------------------------------
-- writing_submissions: a mock's Writing answers and their AI marks (docs/test-me.md §8)
-- ---------------------------------------------------------------------------------------------------------------

create table public.writing_submissions (
  test_result_id uuid not null references public.test_results (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  item_id text not null,
  answer_text text not null,
  -- The §8.3 response; null until marked.
  feedback jsonb,
  primary key (test_result_id, item_id)
);

create index writing_submissions_user on public.writing_submissions (user_id);

alter table public.writing_submissions enable row level security;
create policy "own submissions: read" on public.writing_submissions for select to authenticated
  using (user_id = (select auth.uid()));
revoke all on public.writing_submissions from anon, authenticated;
grant select on public.writing_submissions to authenticated;

-- ---------------------------------------------------------------------------------------------------------------
-- retest_items: missed grammar, sentence, reading and listening items (docs/test-me.md §5.4). A plain list, not
-- scheduled: a row is deleted when the learner answers the item correctly in a retest.
-- ---------------------------------------------------------------------------------------------------------------

create table public.retest_items (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  item_id text not null check (char_length(item_id) between 1 and 100),
  level smallint not null check (level between 1 and 7),
  added_at timestamptz not null default now(),
  primary key (user_id, item_id)
);

alter table public.retest_items enable row level security;
create policy "own retests" on public.retest_items for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
revoke all on public.retest_items from anon, authenticated;
grant select, insert, delete on public.retest_items to authenticated;

-- ---------------------------------------------------------------------------------------------------------------
-- talk_sessions: Talk To Me transcript and feedback, deleted 7 days after the call (never audio)
-- ---------------------------------------------------------------------------------------------------------------

create table public.talk_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  level smallint not null check (level between 1 and 7),
  topic_id text,
  started_at timestamptz not null default now(),
  duration_seconds integer check (duration_seconds >= 0),
  -- [{ speaker, zh, asrLowConfidence? }]; null until the call ends.
  turns jsonb,
  -- docs/talk-to-me.md §7.3; null until generated.
  feedback jsonb
);

create index talk_sessions_user on public.talk_sessions (user_id);
create index talk_sessions_started on public.talk_sessions (started_at);

alter table public.talk_sessions enable row level security;
create policy "own talks: read" on public.talk_sessions for select to authenticated using (user_id = (select auth.uid()));
revoke all on public.talk_sessions from anon, authenticated;
grant select on public.talk_sessions to authenticated;

-- Scheduled in 0002_purge_talks_hourly.sql.
-- The feedback quotes the learner, so the whole row goes. 7 = transcriptRetentionDays in app/src/lib/config.ts.
create function public.purge_expired_talks() returns integer
language plpgsql security definer set search_path = ''
as $$
declare v_count integer;
begin
  delete from public.talk_sessions where started_at < now() - interval '7 days';
  get diagnostics v_count = row_count;
  return v_count;
end $$;

-- ---------------------------------------------------------------------------------------------------------------
-- ai_usage: paid use per learner and day, for the caps in docs/contracts/api.md. Backend only.
-- ---------------------------------------------------------------------------------------------------------------

create table public.ai_usage (
  user_id uuid not null references auth.users (id) on delete cascade,
  feature text not null check (feature in ('talk_seconds', 'writing_check', 'mock_marking', 'speaking_feedback', 'tts_characters')),
  used_on date not null default (now() at time zone 'utc')::date,
  units integer not null default 0 check (units >= 0),
  primary key (user_id, feature, used_on)
);

alter table public.ai_usage enable row level security;
revoke all on public.ai_usage from anon, authenticated;

-- Reserves p_units if the day's cap allows it, and answers the UTC day they were booked to, or null when refused.
-- One statement adds, so parallel requests cannot pass the cap together.
create function public.reserve_ai(p_user uuid, p_feature text, p_units integer, p_cap integer) returns date
language plpgsql set search_path = ''
as $$
declare v_day date := (now() at time zone 'utc')::date;
begin
  if p_units is null or p_cap is null or p_units <= 0 or p_units > p_cap then
    return null;
  end if;
  insert into public.ai_usage as u (user_id, feature, used_on, units) values (p_user, p_feature, v_day, p_units)
  on conflict (user_id, feature, used_on) do update set units = u.units + excluded.units
   where u.units + excluded.units <= p_cap;
  return case when found then v_day end;
end $$;

-- Gives back what a reservation did not use, to the day it was booked on: a call can end after midnight.
-- Not safe to send twice.
create function public.return_ai(p_user uuid, p_feature text, p_units integer, p_day date) returns void
language sql set search_path = ''
as $$
  update public.ai_usage set units = greatest(units - p_units, 0)
   where user_id = p_user and feature = p_feature and used_on = p_day and p_units > 0
$$;

-- For supabase/check_project.py, which compares a real project with supabase/access_rules.txt: what anon and
-- authenticated may do with everything in public, and the constraints and triggers that keep it right. service_role is the server, and its default rights differ between
-- projects, so it is left out, as are sequences and whatever an extension or the project's own event triggers add.
-- "|" ends the name of a thing, and what follows is what is said about it.
create function public.access_report() returns setof text
language sql stable security definer set search_path = ''
as $$
  with rel as (
    select c.oid, c.relname, c.relkind, c.relrowsecurity, c.reloptions from pg_catalog.pg_class c
     where c.relnamespace = 'public'::regnamespace and c.relkind in ('r', 'p', 'v', 'm', 'f')
       and not exists (select 1 from pg_catalog.pg_depend d where d.objid = c.oid and d.deptype = 'e')
  ), fn as (
    select p.oid, p.proname || '(' || pg_catalog.pg_get_function_identity_arguments(p.oid) || ')' as name,
           p.prosecdef, p.proconfig, p.prosrc
      from pg_catalog.pg_proc p
     where p.pronamespace = 'public'::regnamespace and p.prorettype <> 'pg_catalog.event_trigger'::regtype
       and not exists (select 1 from pg_catalog.pg_depend d where d.objid = p.oid and d.deptype = 'e')
  ), api(role) as (values ('anon'), ('authenticated'))
  select line from (
    -- A table's line also says which column holds the user, taken from its reference to auth.users.
    select format('table %s | row security %s, rows of a user by %s', relname,
                  case when relrowsecurity then 'on' else 'off' end,
                  coalesce((select a.attname from pg_catalog.pg_constraint k
                              join pg_catalog.pg_attribute a on a.attrelid = k.conrelid and a.attnum = k.conkey[1]
                             where k.conrelid = rel.oid and k.contype = 'f' and k.confrelid = 'auth.users'::regclass
                             limit 1), 'nothing'))
      from rel where relkind in ('r', 'p')
    union all
    select format('view %s | %s', relname, coalesce(array_to_string(reloptions, ', '), 'no options'))
      from rel where relkind not in ('r', 'p')
    union all
    select format('policy on %s "%s" | %s %s to %s using %s check %s', tablename, policyname, permissive, cmd,
                  array_to_string(roles, ', '), regexp_replace(coalesce(qual, '-'), '\s+', ' ', 'g'),
                  regexp_replace(coalesce(with_check, '-'), '\s+', ' ', 'g'))
      from pg_catalog.pg_policies where schemaname = 'public'
    union all
    -- Keys, checks and what a delete takes with it. NOT NULL is left out: only newer Postgres lists it here.
    select format('constraint on %s "%s" | %s', relname, k.conname,
                  regexp_replace(pg_catalog.pg_get_constraintdef(k.oid), '\s+', ' ', 'g'))
      from rel join pg_catalog.pg_constraint k on k.conrelid = rel.oid where k.contype <> 'n'
    union all
    select format('trigger on %s "%s" | enabled %s, %s', relname, t.tgname, t.tgenabled,
                  regexp_replace(pg_catalog.pg_get_triggerdef(t.oid), '\s+', ' ', 'g'))
      from rel join pg_catalog.pg_trigger t on t.tgrelid = rel.oid where not t.tgisinternal
    union all
    select distinct format('extension %s has objects in public', e.extname)
      from pg_catalog.pg_depend d join pg_catalog.pg_extension e on e.oid = d.refobjid
     where d.refclassid = 'pg_catalog.pg_extension'::regclass and d.deptype = 'e'
       and (pg_catalog.pg_identify_object(d.classid, d.objid, 0)).schema = 'public'
    union all
    select format('%s may create in schema public', role) from api where has_schema_privilege(role, 'public', 'CREATE')
    union all
    select format('%s may %s %s', role, p, relname)
      from rel, api, unnest(array['SELECT', 'INSERT', 'UPDATE', 'DELETE', 'TRUNCATE', 'REFERENCES', 'TRIGGER']) p
     where has_table_privilege(role, rel.oid, p)
    union all
    select format('%s may %s %s.%s', role, p, relname, a.attname)
      from rel
      join pg_catalog.pg_attribute a on a.attrelid = rel.oid and a.attnum > 0 and not a.attisdropped,
           api, unnest(array['SELECT', 'INSERT', 'UPDATE', 'REFERENCES']) p
     where has_column_privilege(role, rel.oid, a.attnum, p) and not has_table_privilege(role, rel.oid, p)
    union all
    select format('function %s | %s, %s, body %s', name, case when prosecdef then 'definer' else 'invoker' end,
                  coalesce(array_to_string(proconfig, ', '), 'no settings'), md5(replace(prosrc, chr(13), '')))
      from fn
    union all
    select format('%s may run %s', role, name) from fn, api where has_function_privilege(role, fn.oid, 'EXECUTE')
  ) report(line)
  order by line collate "C"
$$;

-- ---------------------------------------------------------------------------------------------------------------
-- Who may call what. Postgres lets everyone execute new functions, so take that away first.
-- ---------------------------------------------------------------------------------------------------------------

revoke execute on all functions in schema public from public, anon, authenticated;
grant execute on function public.content_max_level() to authenticated;
grant execute on function public.complete_onboarding(smallint) to authenticated;
grant execute on function public.set_level(smallint) to authenticated;
grant execute on function public.put_reviews(jsonb) to authenticated;
grant execute on function public.save_items(text, text, jsonb) to authenticated;

-- The backend uses the service role, which bypasses row-level security but still needs table rights.
grant select, insert, update, delete on all tables in schema public to service_role;
grant execute on function public.reserve_ai(uuid, text, integer, integer) to service_role;
grant execute on function public.return_ai(uuid, text, integer, date) to service_role;
-- The backend checks a level against the content too; a new project may not grant this by default.
grant execute on function public.content_max_level() to service_role;
grant execute on function public.access_report() to service_role;

-- Limits that no account can pass, and not all accounts together (docs/contracts/api.md, Caps and Rows).
--
-- Safe on a project that holds data: no row is changed or removed. Run it once, before starting a server that has it:
-- the older server cannot reserve paid use any more.

-- ---------------------------------------------------------------------------------------------------------------
-- Paid use of the whole app per day. It names no user, so deleting an account frees nothing.
-- ---------------------------------------------------------------------------------------------------------------

create table public.ai_usage_app (
  feature text not null,
  used_on date not null,
  units integer not null check (units >= 0),
  primary key (feature, used_on)
);

alter table public.ai_usage_app enable row level security;
revoke all on public.ai_usage_app from anon, authenticated;
grant select, insert, update, delete on public.ai_usage_app to service_role;

-- What has been used today counts from the start.
insert into public.ai_usage_app (feature, used_on, units)
select feature, used_on, sum(units) from public.ai_usage
 where used_on = (now() at time zone 'utc')::date group by feature, used_on;

-- Reserves p_units if the learner's cap and the app's both allow it, and answers the UTC day they were booked to, or
-- null when refused. Each cap is checked by the statement that adds, so parallel requests cannot pass one together.
-- Every function that writes both tables takes the app's row first, so that none waits for another in a circle.
drop function public.reserve_ai(uuid, text, integer, integer);
create function public.reserve_ai(p_user uuid, p_feature text, p_units integer, p_cap integer, p_app_cap integer)
returns date
language plpgsql set search_path = ''
as $$
declare v_day date := (now() at time zone 'utc')::date;
begin
  if p_units is null or p_cap is null or p_app_cap is null or p_units <= 0 or p_units > p_cap or p_units > p_app_cap then
    return null;
  end if;
  insert into public.ai_usage_app as a (feature, used_on, units) values (p_feature, v_day, p_units)
  on conflict (feature, used_on) do update set units = a.units + excluded.units
   where a.units + excluded.units <= p_app_cap;
  if not found then
    return null;
  end if;
  insert into public.ai_usage as u (user_id, feature, used_on, units) values (p_user, p_feature, v_day, p_units)
  on conflict (user_id, feature, used_on) do update set units = u.units + excluded.units
   where u.units + excluded.units <= p_cap;
  if not found then
    update public.ai_usage_app set units = units - p_units where feature = p_feature and used_on = v_day;
    return null;
  end if;
  return v_day;
end $$;

-- As before, and for the app's day too. Not safe to send twice.
create or replace function public.return_ai(p_user uuid, p_feature text, p_units integer, p_day date) returns void
language sql set search_path = ''
as $$
  update public.ai_usage_app set units = greatest(units - p_units, 0)
   where feature = p_feature and used_on = p_day and p_units > 0;
  update public.ai_usage set units = greatest(units - p_units, 0)
   where user_id = p_user and feature = p_feature and used_on = p_day and p_units > 0;
$$;

create or replace function public.book_talk_overrun(p_user uuid, p_units integer, p_day date) returns void
language sql set search_path = ''
as $$
  update public.ai_usage_app set units = units + p_units
   where feature = 'talk_seconds' and used_on = p_day and p_units > 0;
  update public.ai_usage set units = units + p_units
   where user_id = p_user and feature = 'talk_seconds' and used_on = p_day and p_units > 0;
$$;

revoke execute on function public.reserve_ai(uuid, text, integer, integer, integer) from public, anon, authenticated;
grant execute on function public.reserve_ai(uuid, text, integer, integer, integer) to service_role;

-- ---------------------------------------------------------------------------------------------------------------
-- Rows per learner: many times what an honest learner of HSK 1 to 3 reaches, so that one account cannot fill the
-- database.
-- ---------------------------------------------------------------------------------------------------------------

-- Refuses the whole statement that would leave a learner with more rows than the trigger's argument. It looks only
-- after rows were added, so a learner at the limit can still change what is there.
create function public.limit_rows_of_user() returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  v_user uuid;
  v_rows bigint;
  v_bytes bigint;
begin
  for v_user in select distinct user_id from added loop
    -- One at a time for a learner's table: statements that run at once would not count each other's rows.
    perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(tg_table_name || v_user::text, 0));
    execute format('select count(*) from public.%I where user_id = $1', tg_table_name) into v_rows using v_user;
    if v_rows > tg_argv[0]::bigint then
      raise exception 'row_limit' using errcode = 'check_violation';
    end if;
    -- A row limit bounds little where one row may hold 200 kB, as a quiz result may. What a learner's results take
    -- on disk is bounded too: a quiz of the app takes under 2 kB.
    if tg_table_name = 'test_results' then
      select sum(pg_column_size(missed) + coalesce(pg_column_size(asked), 0)) into v_bytes
        from public.test_results where user_id = v_user;
      if v_bytes > 20000000 then
        raise exception 'row_limit' using errcode = 'check_violation';
      end if;
    end if;
  end loop;
  return null;
end $$;

revoke execute on function public.limit_rows_of_user() from public, anon, authenticated;

-- About 1,250 words and characters, the clips and what is saved from talks and tests.
create trigger row_limit after insert on public.review_items
  referencing new table as added for each statement execute function public.limit_rows_of_user('5000');
-- Five quizzes a day for over two years.
create trigger row_limit after insert on public.test_results
  referencing new table as added for each statement execute function public.limit_rows_of_user('5000');
create trigger row_limit after insert on public.writing_submissions
  referencing new table as added for each statement execute function public.limit_rows_of_user('5000');
create trigger row_limit after insert on public.retest_items
  referencing new table as added for each statement execute function public.limit_rows_of_user('5000');
-- Kept 7 days, and a learner is given 12 starts a day.
create trigger row_limit after insert on public.talk_sessions
  referencing new table as added for each statement execute function public.limit_rows_of_user('200');

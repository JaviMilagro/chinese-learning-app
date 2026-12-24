-- What a Supabase project already has before the first migration, on plain Postgres. Local runs only: CI also runs
-- the tests on Supabase's own Postgres image. "migrator" plays Supabase's "postgres" role, which runs the migrations
-- and is an administrator but not a superuser.
create role anon nologin noinherit;
create role authenticated nologin noinherit;
create role service_role nologin noinherit bypassrls;
create role migrator nologin createrole bypassrls;
grant anon, authenticated, service_role to migrator;

create schema auth;
create table auth.users (id uuid primary key);
-- As Supabase Auth defines it: the Data API puts the verified token's claims in request.jwt.claims.
create function auth.uid() returns uuid language sql stable as $$
  select coalesce(
    nullif(current_setting('request.jwt.claim.sub', true), ''),
    nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'sub'
  )::uuid
$$;
grant usage on schema auth to anon, authenticated, service_role, migrator;
grant all on auth.users to migrator;

grant usage on schema public to anon, authenticated, service_role;
grant all on schema public to migrator;
-- A new project (Supabase changelog 45329): a new table gives the API roles no read or write right, only the ones
-- below, and a new function can be called by all of them. The older, wider grants are on the image CI uses.
-- pg_cron, as far as 0002 and purge_job() use it: nothing here runs a job.
create schema cron authorization migrator;
create table cron.job (jobid int generated always as identity, jobname text unique, schedule text, command text,
  active boolean not null default true);
create table cron.job_run_details (jobid int, status text, start_time timestamptz, end_time timestamptz);
create function cron.schedule(text, text, text) returns bigint language sql as $$
  insert into cron.job (jobname, schedule, command) values ($1, $2, $3)
  on conflict (jobname) do update set schedule = excluded.schedule, command = excluded.command
  returning jobid::bigint
$$;
alter table cron.job owner to migrator;
alter table cron.job_run_details owner to migrator;
alter function cron.schedule(text, text, text) owner to migrator;
alter default privileges for role migrator in schema public
  grant truncate, references, trigger on tables to anon, authenticated, service_role;
alter default privileges for role migrator in schema public
  grant execute on functions to anon, authenticated, service_role;

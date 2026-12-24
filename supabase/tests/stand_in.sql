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
alter default privileges for role migrator in schema public
  grant truncate, references, trigger on tables to anon, authenticated, service_role;
alter default privileges for role migrator in schema public
  grant execute on functions to anon, authenticated, service_role;

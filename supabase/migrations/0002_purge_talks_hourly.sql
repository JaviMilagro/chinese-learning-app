-- Deletes expired Talk To Me sessions every hour (docs/architecture.md, Privacy), so a session outlives its 7 days by at
-- most about an hour.
create extension if not exists pg_cron with schema pg_catalog;

select cron.schedule('purge-expired-talks', '0 * * * *', 'select public.purge_expired_talks()');

-- The job and its last runs, for supabase/check_project.py: cron's tables are not in the Data API. The job keeps no
-- date of its own, so this file writes the time it ran into the function's comment.
create function public.purge_job()
returns table (schedule text, command text, active boolean, hours_scheduled float8, last_status text,
               hours_since_success float8)
language sql stable security definer set search_path = ''
as $$
  select j.schedule, j.command, j.active,
         extract(epoch from now() - obj_description('public.purge_job()'::regprocedure, 'pg_proc')::timestamptz)::float8
           / 3600,
         (select r.status from cron.job_run_details r
           where r.jobid = j.jobid and r.end_time is not null order by r.start_time desc limit 1),
         (select extract(epoch from now() - max(r.start_time))::float8 / 3600 from cron.job_run_details r
           where r.jobid = j.jobid and r.status = 'succeeded')
    from cron.job j
   where j.jobname = 'purge-expired-talks'
$$;
do $$ begin execute format('comment on function public.purge_job() is %L', now()); end $$;
revoke execute on function public.purge_job() from public, anon, authenticated;
grant execute on function public.purge_job() to service_role;

-- Deletes expired Talk To Me sessions every hour (docs/architecture.md, Privacy), so a session outlives its 7 days by at
-- most about an hour.
create extension if not exists pg_cron with schema pg_catalog;

select cron.schedule('purge-expired-talks', '0 * * * *', 'select public.purge_expired_talks()');

-- The job and its last finished run, for supabase/check_project.py: cron's tables are not in the Data API.
create function public.purge_job()
returns table (schedule text, command text, active boolean, last_status text, last_run timestamptz)
language sql stable security definer set search_path = ''
as $$
  select j.schedule, j.command, j.active, d.status, d.start_time
    from cron.job j
    left join lateral (
      select r.status, r.start_time from cron.job_run_details r
       where r.jobid = j.jobid and r.end_time is not null order by r.start_time desc limit 1
    ) d on true
   where j.jobname = 'purge-expired-talks'
$$;
revoke execute on function public.purge_job() from public, anon, authenticated;
grant execute on function public.purge_job() to service_role;

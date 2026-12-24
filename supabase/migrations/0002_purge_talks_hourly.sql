-- Deletes expired Talk To Me sessions every hour (docs/architecture.md, Privacy), so a session outlives its 7 days by at
-- most about an hour.
create extension if not exists pg_cron with schema pg_catalog;

select cron.schedule('purge-expired-talks', '0 * * * *', 'select public.purge_expired_talks()');

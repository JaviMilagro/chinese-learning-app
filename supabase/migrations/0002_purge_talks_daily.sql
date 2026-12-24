-- Deletes expired Talk To Me sessions every day (docs/architecture.md, Privacy). The job runs at 03:00 UTC, so a
-- session can outlive its 7 days by up to 24 hours.
create extension if not exists pg_cron with schema pg_catalog;

select cron.schedule('purge-expired-talks', '0 3 * * *', 'select public.purge_expired_talks()');

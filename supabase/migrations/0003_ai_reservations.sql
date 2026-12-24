-- The caps of docs/contracts/api.md, for the backend: give back what a reservation did not use.
-- use_ai stays the only place that adds; these two only say which day it added to, and take back from that day.

-- use_ai, answering the day the units were booked to, or null when the cap refuses them.
create function public.reserve_ai(p_user uuid, p_feature text, p_units integer, p_cap integer) returns date
language sql set search_path = ''
as $$ select case when public.use_ai(p_user, p_feature, p_units, p_cap) then (now() at time zone 'utc')::date end $$;

-- A call that ends after midnight still gives back to the day it reserved on. Not safe to send twice.
create function public.return_ai(p_user uuid, p_feature text, p_units integer, p_day date) returns void
language sql set search_path = ''
as $$
  update public.ai_usage set units = greatest(units - p_units, 0)
   where user_id = p_user and feature = p_feature and used_on = p_day and p_units > 0
$$;

revoke execute on function public.reserve_ai(uuid, text, integer, integer) from public, anon, authenticated;
revoke execute on function public.return_ai(uuid, text, integer, date) from public, anon, authenticated;
grant execute on function public.reserve_ai(uuid, text, integer, integer) to service_role;
grant execute on function public.return_ai(uuid, text, integer, date) to service_role;
-- The backend checks a level against the content too; a new project may not grant this by default.
grant execute on function public.content_max_level() to service_role;

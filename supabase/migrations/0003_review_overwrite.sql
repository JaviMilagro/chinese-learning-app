-- A copy of the app that is behind, an old tab or a device that was offline, no longer overwrites newer progress
-- (docs/srs.md, State per item). Only put_reviews changes; its arguments and its rights stay as they were. An app that
-- sends no based_on is taken as before, apart from the start rule.
create or replace function public.put_reviews(p_items jsonb) returns integer
language plpgsql security definer set search_path = ''
as $$
declare
  v_highest smallint;
  v_count integer;
  v_based_on jsonb;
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
  -- based_on is the lastReviewedAt of the state an update was computed from, null for one never reviewed. It is not a
  -- column: it is looked up below, by item.
  select coalesce(jsonb_object_agg(e ->> 'kind' || ' ' || (e ->> 'item_key'), e -> 'based_on'), '{}') into v_based_on
    from jsonb_array_elements(p_items) e
   where e ? 'based_on' and e ->> 'kind' is not null and e ->> 'item_key' is not null;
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
   where
     -- The first answer to start an item wins: a copy that did not know it was started brings a start of its own.
     (r.started_at is null or excluded.started_at = r.started_at)
     and (r.last_reviewed_at is null or excluded.last_reviewed_at >= r.last_reviewed_at)
     -- Nor one computed from an older review than the stored one. "Later than", not "other than": review times are
     -- capped at now above, so what a device sent can be later than what was stored.
     and not (v_based_on ? (r.kind || ' ' || r.item_key) and r.last_reviewed_at is not null
              and r.last_reviewed_at > coalesce((v_based_on ->> (r.kind || ' ' || r.item_key))::timestamptz, '-infinity'));
  get diagnostics v_count = row_count;
  return v_count;
end $$;

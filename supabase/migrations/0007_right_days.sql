-- Words are mastered by playing (docs/srs.md, Right days). A row keeps the local dates on which its word was answered
-- right and the date of its last miss. Dates, not a count, so that the writes of two devices give the same row in
-- whichever order they arrive. A row mastered without a review also says how and on which date: 'days', by three right
-- days, which a miss can undo, or 'known', by "Words I know" or once a device that held the word as mastered has missed
-- it. Rows there are get no dates, and an app from before them goes on as it did.

alter table public.review_items
  add column right_dates date[] not null default '{}',
  add column missed_date date,
  add column mastered_by text,
  add column mastered_on date,
  add constraint review_items_right_dates_check check (cardinality(right_dates) <= 3),
  add constraint review_items_mastered_check check (
    (mastered_by is null) = (mastered_on is null) and mastered_by in ('days', 'known'));

-- The dates of both lists that are after the last miss, the newest three.
create function public.merged_days(p_one date[], p_other date[], p_missed date) returns date[]
language sql immutable set search_path = ''
as $$
  select coalesce(array_agg(day order by day), '{}')
    from (select distinct day from unnest(p_one || p_other) as day
           where p_missed is null or day > p_missed
           order by day desc limit 3) newest
$$;
revoke execute on function public.merged_days(date[], date[], date) from public, anon, authenticated;

-- As in 0003, with the dates. An item may also bring right_dates, missed_date, mastered_by, mastered_on and days_only. An absent date keeps
-- what is stored, and nothing ever empties them but a later miss. They are merged even where the schedule of the write
-- is skipped, and days_only asks for nothing else. A date after tomorrow in UTC, which is nobody's local date yet, is
-- taken as tomorrow's, so that a clock running ahead cannot store several days at once. What a past date is worth
-- cannot be told: a device that was offline brings them too. A row is mastered by days only while it holds three, and
-- a word marked as known is due from a miss on or after that date.
create or replace function public.put_reviews(p_items jsonb) returns integer
language plpgsql security definer set search_path = ''
as $$
declare
  v_highest smallint;
  v_count integer;
  v_based_on jsonb;
  -- The items of an app that knows the dates: it always names missed_date.
  v_knows jsonb;
  v_items jsonb;
  v_latest date := (now() at time zone 'utc')::date + 1;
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
  select coalesce(jsonb_object_agg(e ->> 'kind' || ' ' || (e ->> 'item_key'), e -> 'based_on')
                    filter (where e ? 'based_on'), '{}'),
         coalesce(jsonb_object_agg(e ->> 'kind' || ' ' || (e ->> 'item_key'), true)
                    filter (where e ? 'missed_date'), '{}')
    into v_based_on, v_knows
    from jsonb_array_elements(p_items) e;
  -- The dates as they are stored. An app from before them says only that it rated Again: the miss is then dated by
  -- that rating, in UTC, the only date there is.
  select coalesce(jsonb_agg(e || jsonb_build_object(
           'right_dates', array(
             select least(day::date, v_latest)
               from jsonb_array_elements_text(
                      case when jsonb_typeof(e -> 'right_dates') = 'array' then e -> 'right_dates' else '[]' end) day
              where isfinite(day::date)),
           'missed_date', case
             when e ? 'missed_date' then
               case when isfinite((e ->> 'missed_date')::date) then least((e ->> 'missed_date')::date, v_latest) end
             when e ->> 'last_rating' = 'again' and e ->> 'last_reviewed_at' is not null then
               (least((e ->> 'last_reviewed_at')::timestamptz, now()) at time zone 'utc')::date
           end,
           'mastered_on', case when isfinite((e ->> 'mastered_on')::date)
                               then least((e ->> 'mastered_on')::date, v_latest) end)), '[]')
    into v_items
    from jsonb_array_elements(p_items) e;

  insert into public.review_items as r (user_id, kind, item_key, level, started_at, reps, interval_days, ease, lapses,
                                        last_rating, last_reviewed_at, due_at, right_dates, missed_date, mastered_by,
                                        mastered_on)
  -- A phone whose clock runs ahead must not block later reviews, so review times are capped at the server's now.
  select auth.uid(), i.kind, i.item_key, i.level, i.started_at, i.reps, i.interval_days, i.ease, i.lapses,
         i.last_rating, least(i.last_reviewed_at, case when i.last_reviewed_at is not null then now() end), i.due_at,
         public.merged_days(i.right_dates, '{}', i.missed_date), i.missed_date, i.mastered_by, i.mastered_on
    from jsonb_to_recordset(v_items) as i (kind text, item_key text, level smallint, started_at timestamptz, reps integer,
         interval_days smallint, ease numeric, lapses integer, last_rating text, last_reviewed_at timestamptz,
         due_at timestamptz, right_dates date[], missed_date date, mastered_by text, mastered_on date, days_only boolean)
   where i.days_only is not true
  on conflict (user_id, kind, item_key) do update
     set -- Two devices can start a word before either has heard of the other. Where either brings a day or a miss and
         -- neither has rated it, the two become one whichever arrives first: the earlier start, and the later due date,
         -- or the earlier one of a missed word, which waits in Review.
         started_at = case when excluded.last_reviewed_at is null then least(r.started_at, excluded.started_at)
                           else excluded.started_at end,
         due_at = case
           when r.last_reviewed_at is not null or excluded.last_reviewed_at is not null
                or not v_knows ? (r.kind || ' ' || r.item_key) then excluded.due_at
           when coalesce(r.missed_date, excluded.missed_date) is not null then least(r.due_at, excluded.due_at)
           when r.right_dates || excluded.right_dates <> '{}' then greatest(r.due_at, excluded.due_at)
           else excluded.due_at end,
         reps = excluded.reps, interval_days = excluded.interval_days, ease = excluded.ease, lapses = excluded.lapses,
         last_rating = excluded.last_rating, last_reviewed_at = excluded.last_reviewed_at,
         -- A write that keeps the stored review, as a quiz's pull-forward, keeps how the word was mastered.
         mastered_by = case when excluded.last_reviewed_at is not distinct from r.last_reviewed_at
                            then coalesce(excluded.mastered_by, r.mastered_by) else excluded.mastered_by end,
         mastered_on = case when excluded.last_reviewed_at is not distinct from r.last_reviewed_at
                            then coalesce(excluded.mastered_on, r.mastered_on) else excluded.mastered_on end
   where (
       -- The first answer to start an item wins: a copy that did not know it was started brings a start of its own.
       -- Not over an unrated one: there two starts are merged, as above, and a rating outranks a start a game made.
       (r.started_at is null or excluded.started_at = r.started_at
        or (r.last_reviewed_at is null
            and case when excluded.last_reviewed_at is not null then r.right_dates <> '{}' or r.missed_date is not null
                     else v_knows ? (r.kind || ' ' || r.item_key)
                          and (r.right_dates || excluded.right_dates <> '{}'
                               or coalesce(r.missed_date, excluded.missed_date) is not null) end))
       and (r.last_reviewed_at is null or excluded.last_reviewed_at >= r.last_reviewed_at)
       -- Nor one computed from an older review than the stored one. "Later than", not "other than": review times are
       -- capped at now above, so what a device sent can be later than what was stored.
       and not (v_based_on ? (r.kind || ' ' || r.item_key) and r.last_reviewed_at is not null
                and r.last_reviewed_at > (v_based_on ->> (r.kind || ' ' || r.item_key))::timestamptz)
     -- A mastery by days needs three days that no miss has taken: refused, the schedule the row had stays.
     and not (excluded.mastered_by is not distinct from 'days'
              and cardinality(public.merged_days(r.right_dates, excluded.right_dates,
                                                 greatest(r.missed_date, excluded.missed_date))) < 3))
     -- A write whose miss takes the days of a stored one brings the schedule its device had, whichever review is the
     -- later: so it does in either order.
     or (r.mastered_by = 'days'
         and cardinality(public.merged_days(r.right_dates, excluded.right_dates,
                                            greatest(r.missed_date, excluded.missed_date))) < 3);
  get diagnostics v_count = row_count;

  -- After the rows are there, so that a write that was skipped above, or asked for nothing else, still counts its days.
  -- Here alone is it settled, whatever became of the write: a mastery by days that no longer has three is lost, and the
  -- word is due as after an Again. A 'known' one ("Words I know", or days since missed by a device that held them)
  -- stays, and is due from a miss on or after its date.
  update public.review_items r
     set right_dates = m.days, missed_date = m.missed,
         mastered_by = case when m.lost then null else r.mastered_by end,
         mastered_on = case when m.lost then null else r.mastered_on end,
         reps = case when m.lost then 0 else r.reps end,
         interval_days = case when m.lost then 1 else r.interval_days end,
         last_rating = case when m.lost then 'again' else r.last_rating end,
         due_at = case when m.lost or (r.mastered_by = 'known' and m.missed >= r.mastered_on)
                       then least(r.due_at, coalesce(m.missed::timestamp at time zone 'utc', now()))
                       else r.due_at end
    from (select o.kind, o.item_key, d.missed, d.days,
                 o.mastered_by is not distinct from 'days' and cardinality(d.days) < 3 as lost
            from jsonb_to_recordset(v_items)
                   as i (kind text, item_key text, right_dates date[], missed_date date)
            join public.review_items o on o.user_id = auth.uid() and o.kind = i.kind and o.item_key = i.item_key
           cross join lateral (
             select greatest(o.missed_date, i.missed_date) as missed,
                    public.merged_days(o.right_dates, i.right_dates, greatest(o.missed_date, i.missed_date)) as days) d
         ) m
   where r.user_id = auth.uid() and r.kind = m.kind and r.item_key = m.item_key;
  return v_count;
end $$;

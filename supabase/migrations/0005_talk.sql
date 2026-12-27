-- What the backend keeps of a Talk To Me call beside its transcript (docs/contracts/api.md, Talk To Me).

-- The tokens given in a day, the model's feedbacks and HSK Speaking's recordings turned into text are counted as the
-- other daily caps are (api.md, Caps).
alter table public.ai_usage
  drop constraint ai_usage_feature_check,
  add constraint ai_usage_feature_check check (feature in
    ('talk_seconds', 'talk_starts', 'writing_check', 'mock_marking', 'speaking_feedback', 'speaking_transcripts',
     'tts_characters', 'talk_feedback'));

alter table public.talk_sessions
  -- The seconds reserved for its calls, one reservation for each token, and the UTC day they were booked to: the finish gives the unused ones back there.
  add column reserved_seconds integer,
  add column booked_day date,
  -- ElevenLabs' id of every call a token was given for. The ids, never the tokens: the finish counts all of them.
  add column conversation_ids jsonb,
  -- The length ElevenLabs gave for a call by id (null when it listed none), noted before the call is deleted there:
  -- an id leaves conversation_ids once deleted, and the finish still counts it.
  add column call_seconds jsonb not null default '{}',
  add constraint talk_sessions_call_seconds_check check (jsonb_typeof(call_seconds) = 'object'),
  add constraint talk_sessions_call_reserved_check check (reserved_seconds >= 0),
  add constraint talk_sessions_call_ids_check check (jsonb_typeof(conversation_ids) = 'array'),
  add constraint talk_sessions_call_complete_check
    check (num_nulls(reserved_seconds, booked_day, conversation_ids) in (0, 3));

-- Notes one more call of a talk that is not finished, with the seconds reserved for it, in one statement, so that two
-- requests cannot lose either. False when the talk is finished or was booked on another day: the token of that call
-- must then not be given out.
create function public.add_talk_conversation(p_session uuid, p_conversation text, p_seconds integer, p_day date)
returns boolean
language plpgsql set search_path = ''
as $$
begin
  update public.talk_sessions
     set conversation_ids = conversation_ids || to_jsonb(p_conversation), reserved_seconds = reserved_seconds + p_seconds
   where id = p_session and duration_seconds is null and booked_day = p_day;
  return found;
end $$;

revoke execute on function public.add_talk_conversation(uuid, text, integer, date) from public, anon, authenticated;
grant execute on function public.add_talk_conversation(uuid, text, integer, date) to service_role;

-- Notes the length of one call of a talk, and with p_deleted takes its id off what is still to delete at ElevenLabs.
create function public.note_talk_call(p_session uuid, p_conversation text, p_seconds integer, p_deleted boolean)
returns void language sql set search_path = ''
as $$
  update public.talk_sessions
     set call_seconds = case when p_seconds is null and call_seconds ? p_conversation then call_seconds
                             else call_seconds || jsonb_build_object(p_conversation, p_seconds) end,
         conversation_ids = case when p_deleted then conversation_ids - p_conversation else conversation_ids end
   where id = p_session
$$;

revoke execute on function public.note_talk_call(uuid, text, integer, boolean) from public, anon, authenticated;
grant execute on function public.note_talk_call(uuid, text, integer, boolean) to service_role;

-- Books the seconds a talk used beyond its reservation, on the day it was booked, even above the cap: they were used.
create function public.book_talk_overrun(p_user uuid, p_units integer, p_day date) returns void
language sql set search_path = ''
as $$
  update public.ai_usage set units = units + p_units
   where user_id = p_user and feature = 'talk_seconds' and used_on = p_day and p_units > 0
$$;

revoke execute on function public.book_talk_overrun(uuid, integer, date) from public, anon, authenticated;
grant execute on function public.book_talk_overrun(uuid, integer, date) to service_role;

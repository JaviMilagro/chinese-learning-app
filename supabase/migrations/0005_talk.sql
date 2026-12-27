-- What the backend keeps of a Talk To Me call beside its transcript (docs/contracts/api.md, Talk To Me).

alter table public.talk_sessions
  -- The seconds reserved for the call and the UTC day they were booked to: the finish gives the unused ones back there.
  add column reserved_seconds integer,
  add column booked_day date,
  -- ElevenLabs' id of every call a token was given for. The ids, never the tokens: the finish counts all of them.
  add column conversation_ids jsonb,
  add constraint talk_sessions_call_reserved_check check (reserved_seconds >= 0),
  add constraint talk_sessions_call_ids_check check (jsonb_typeof(conversation_ids) = 'array'),
  add constraint talk_sessions_call_complete_check
    check (num_nulls(reserved_seconds, booked_day, conversation_ids) in (0, 3));

-- Notes one more call of a talk that is not finished, in one statement, so that two requests cannot lose an id.
-- False when the talk is finished or has had five: the token of that call must then not be given out.
create function public.add_talk_conversation(p_session uuid, p_conversation text) returns boolean
language plpgsql set search_path = ''
as $$
begin
  update public.talk_sessions set conversation_ids = conversation_ids || to_jsonb(p_conversation)
   where id = p_session and duration_seconds is null and jsonb_array_length(conversation_ids) < 5;
  return found;
end $$;

revoke execute on function public.add_talk_conversation(uuid, text) from public, anon, authenticated;
grant execute on function public.add_talk_conversation(uuid, text) to service_role;

-- The model's feedback on a talk has its own daily cap (docs/contracts/api.md, Caps).
alter table public.ai_usage
  drop constraint ai_usage_feature_check,
  add constraint ai_usage_feature_check check (feature in
    ('talk_seconds', 'writing_check', 'mock_marking', 'speaking_feedback', 'tts_characters', 'talk_feedback'));

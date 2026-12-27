# Setting up Talk To Me

`agent.json` holds the settings of the voice agent, 小雅, written from ElevenLabs' API reference
(https://elevenlabs.io/docs/eleven-agents/api-reference/agents/create). Nothing has been sent to ElevenLabs or to
Anthropic yet, so the first real call may show that something here needs changing.

## What the settings limit

- No audio is recorded, and ElevenLabs deletes what it keeps of a call after one day. The server also deletes each
  call as soon as the talk is finished. One day, and not "at once", because the server reads the call's length after
  it ends.
- A call ends after 5 minutes, and the app cannot change that: it may only set the first sentence and the speed.
- The agent takes at most **50 calls a day and 3 at once**, without bursting. So it can never talk for more than
  250 minutes a day, whatever goes wrong in the app. Change `daily_limit` to lower or raise that.
- Each learner also has 10 minutes of talk, 12 call tokens and 20 feedbacks a day (`docs/contracts/api.md`, Caps).
- Nothing is paid beyond the plan as long as usage-based billing stays off in ElevenLabs (step 6).

## Steps

Keys go in `server/.env` only, which is never committed. Copy `server/.env.example` if you do not have it.

1. **Database.** In Supabase, open the SQL editor, paste all of `supabase/migrations/0005_talk.sql` and run it, once.
   Then run the check of `supabase/README.md`.
2. **ElevenLabs key.** Sign in at elevenlabs.io and make an API key. Put it in `ELEVENLABS_API_KEY`.
3. **Voice.** Choose a warm female voice that speaks Mandarin. Put its voice ID in `ELEVENLABS_VOICE_ID` and in
   `agent.json`, in place of `PUT_THE_VOICE_ID_HERE`. Do not commit that change.
4. **Agent.** In Git Bash, from `server/talk_agent/`, run the two lines below. The first waits for you to paste the
   key and shows nothing.

   ```bash
   read -rs KEY
   curl -X POST https://api.elevenlabs.io/v1/convai/agents/create -H "xi-api-key: $KEY" -H "Content-Type: application/json" --data-binary @agent.json
   ```

   Put the `agent_id` it answers in `ELEVENLABS_AGENT_ID`.
5. **Two tools.** In the agent's page, add two tools of type **Client**, neither waiting for a response:

   | Name | When to use it | Parameters (all text) |
   |---|---|---|
   | `emit_inline_tip` | The learner made a clear mistake | `zh`, `pinyin`, `note`, `grammarId` |
   | `emit_help_suggestions` | The learner asks for help | `lastLineEn`, `zh1`, `pinyin1`, `english1`, `zh2`, `pinyin2`, `english2` |

6. **Look over the agent's page**: voice recording off, retention 1 day, maximum length 300 seconds, authentication
   on, overrides allowed for the first message and the speed only, 50 calls a day, 3 at once, bursting off. In the
   subscription settings, keep usage-based billing (use beyond the plan) off.
7. **Anthropic key.** Make an API key at console.anthropic.com and put it in `ANTHROPIC_API_KEY`. In the same place,
   set a low monthly spending limit.

## The first real test

Keys cost money from here on. Check each of these, and tell the Talk To Me builder what you saw:

1. Is a conversation listed (GET, below) as soon as the call starts, or only later?
2. In which status is its duration final: `processing` or only `done`?
3. What do GET and DELETE of `https://api.elevenlabs.io/v1/convai/conversations/<id>` answer for an id that does
   not exist? The server expects 404.
4. Can the app make a call longer than 5 minutes? It must not be able to.
5. How long does a token work, and can one token start two calls?
6. Finish a talk before connecting, then connect with its token. The seconds came back already: is the call still
   possible? If it is, the 12 tokens a day and the agent's limits are what bound it.
7. Is the length still readable a minute after the call, and is the call gone after a day?
8. What did one 5-minute call and one feedback cost? The daily caps are adjusted from that.
9. Read ElevenLabs' and Anthropic's current terms on what they keep, for the privacy note.

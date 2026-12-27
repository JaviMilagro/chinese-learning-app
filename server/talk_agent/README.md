# Setting up Talk To Me

`agent.json` and `tools.json` hold the settings of the voice agent, 小雅, written from ElevenLabs' API reference.
Nothing has been sent to ElevenLabs or to Anthropic yet, so the first real call may show that something here needs
changing.

## Money

- **ElevenLabs: only the plan you have.** Talks use the same credits of the plan as the recordings do. Never turn on
  usage-based billing, never add credits (a "top up") and leave **Auto Top Up** off. When the credits run out, talks
  stop until the plan renews.
- **Anthropic: about 5 dollars, paid ahead, once.** Automatic reload off, so nothing more is charged.
- The app's own limits (`docs/contracts/api.md`, Caps) give each learner 10 minutes of talk, 12 call tokens and 20
  feedbacks a day. The agent takes at most **50 calls a day and 3 at once**, each of 5 minutes at most, so never more
  than 250 minutes a day.

## The owner's four things

On a computer, not a phone. Never send a key to anyone, not in a chat either.

1. **The database.** Run `supabase/migrations/0005_talk.sql` as step 2 of [`supabase/README.md`](../../supabase/README.md)
   says. If you did that step, this is done: do not run it twice.
2. **An ElevenLabs key.** Make one at [elevenlabs.io/app/developers/api-keys](https://elevenlabs.io/app/developers/api-keys).
   If the page offers a credit limit for the key, set one.
3. **An Anthropic key**, at [platform.claude.com](https://platform.claude.com):
   1. Under [Billing](https://platform.claude.com/spending/billing), buy about 5 dollars of credits.
   2. On the same page, leave auto-reload off.
   3. Under [Spend limits](https://platform.claude.com/spending/spend-limits), set a monthly limit of 5 dollars.
   4. Under API keys, create a key.
4. **Both keys in `server/.env`**, after `ELEVENLABS_API_KEY=` and `ANTHROPIC_API_KEY=`. Step 4 of
   `supabase/README.md` says how that file is made and saved.

## For whoever builds

### The agent

Choose a warm female voice that speaks Mandarin and copy its voice ID (the free plan may refuse some voices of the
library). Then, from `server/`:

```bash
uv run python -m talk_agent.create_agent --voice <voice id>
```

It reads the key from the environment or `server/.env`, makes the two tools and the agent, and writes
`ELEVENLABS_AGENT_ID` and `ELEVENLABS_VOICE_ID` in `server/.env`. It does nothing when an agent is set already. A 401
or 403 means the key may not use ElevenLabs Agents. Run it only after the owner has said yes.

### The first real test

Talks now spend the plan's credits. Start the server (`uv run uvicorn app.main:create_app --factory`) and check:

1. Is a conversation listed (`GET https://api.elevenlabs.io/v1/convai/conversations/<id>`, header `xi-api-key`) as soon
   as the call starts, or only later?
2. In which status is its duration final: `processing` or only `done`?
3. What do GET and DELETE answer there for an id that does not exist? The server expects 404.
4. Can the app make a call longer than 5 minutes? It must not be able to.
5. How long does a token work, and can one token start two calls?
6. Finish a talk before connecting, then connect with its token. The seconds came back already: is the call still
   possible? If it is, the 12 tokens a day and the agent's limits are what bound it.
7. Is the length still readable a minute after the call, and is the call gone after a day? No audio must be kept: the
   settings record none and delete a call after one day, and the server deletes it when the talk is finished.
8. What did one 5-minute call and one feedback cost? The daily caps are adjusted from that.
9. Read ElevenLabs' and Anthropic's current terms on what they keep, for the privacy note.
10. Does the message `user_requested_help`, sent as the learner's, make the agent call `emit_help_suggestions`?
11. Does it cut the agent off while it speaks, or before its first line?
12. Does it come back as a `user_transcript`, in exactly that text? The app drops only that text.
13. Does ElevenLabs list it as a turn of the learner in the conversation?
14. Do a tip's tool call and the transcript carry an `event_id` that pairs a tip with its turn?

# Setting up Talk To Me

`agent.json` and `tools.json` hold the settings of the voice agent, 小雅. The agent was made from them and first used
on 27 and 28 December 2026: what that showed is under [The first real test](#the-first-real-test).

## Money

- **ElevenLabs: only the plan you have.** Talks use the same credits of the plan as the recordings do. Never turn on
  usage-based billing, never add credits (a "top up") and leave **Auto Top Up** off. When the credits run out, talks
  stop until the plan renews.
- **Anthropic: about 5 dollars, paid ahead, once.** Automatic reload off, so nothing more is charged.
- **DeepSeek, in the published version instead of Anthropic: a small balance, paid ahead.** When it is used up,
  feedback and marking stop with "This is not available now."
- The app's own limits (`docs/contracts/api.md`, Caps) give each learner 5 minutes of talk, 3 call tokens and 3
  feedbacks a day. The agent takes at most **50 calls a day and 3 at once**, each of 5 minutes at most, so never more
  than 250 minutes a day.

## The owner's five things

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
5. **Before release, stop ElevenLabs learning from the talks.** An account that is not an enterprise one has what it
   sends used to improve their audio models until this is turned off: profile icon, **Terms and privacy**, **Data use**,
   turn **Improve the models for everyone** off. It holds for what is sent from then on.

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

### The DeepSeek agent

For the version that uses DeepSeek (`docs/contracts/api.md`, Which model) there is a second agent: `agent.json` with
what `agent.deepseek.json` changes, which is its name and its model, for the talk and for ElevenLabs' analysis,
`deepseek-v41-flash` ("DeepSeek Flash 4.1"). Audio saving off, one day kept, no fallback, the tools and the limits are
the same. It has not been created. Once the owner says yes:

```bash
uv run python -m talk_agent.create_agent --deepseek
```

It makes its own copy of the two tools, uses the voice of `ELEVENLABS_VOICE_ID` and writes
`ELEVENLABS_DEEPSEEK_AGENT_ID` in `server/.env`, leaving the first agent as it is.

ElevenLabs' documentation leaves these open, so look at them in the dashboard before a learner uses it:

1. **Who hosts the model.** The [models page](https://elevenlabs.io/docs/eleven-agents/customization/llm) lists it as
   hosted by ElevenLabs, in the United States. See that the agent's model list says the same.
2. **Its price** a minute or a token: none is documented. The dashboard shows it beside the model, and again after a
   test call.
3. **Reasoning.** The documentation does not say whether this model takes `reasoning_effort`. The file asks for `low`,
   as the first agent does. If creating it is refused for that, or she is slow or thinks aloud, change it there.
4. **Tool calls.** Not documented for this model: in the first test call, see that tips and "I'm stuck" appear.
5. **The version.** The API also knows `deepseek-v41-flash-1214`, which the analysis model does not take. See which
   one `deepseek-v41-flash` stands for.

The prompt is the same: nothing in it is written for Claude. The lengths of her lines were measured on Claude
(below) and need measuring again.

### The first real test

Made with the voice `4AfodMgwXps9oZFhHzoj` (Yun), the app built and the server run on one computer, the learner's voice
played from our own clips or typed. About 17 minutes of talk and 7,500 credits.

**Settings.** The service takes these files as they are and keeps the limits: 5 minutes a call (it ended one at 300 s),
50 calls a day and 3 at once, no audio kept, transcripts deleted after a day, sign-in needed, and the app may set only
the first line and the speed. What it does when a file says nothing, and why the files now say it:

- the language model was another company's, with a fallback to a third. It is now `claude-haiku-5-5`, with no fallback;
- it spoke again after a few seconds of silence, and wrote the silence as `...`;
- the learner could send files;
- around a tool's call it answered twice, or said aloud that it had shown a tip.

With `claude-haiku-5-5` and reasoning `none` it also thought aloud in English, so reasoning is `low`.

`create_agent` needs a key with rights to ElevenLabs Agents. Without `user_read` the key cannot read the plan's credits,
and without `voices_read` it cannot list the voices; nothing in the app needs either.

**Answers.**

1. A conversation is listed once its call starts, as `in-progress`; before that its id answers 404.
2. Its duration is final in `processing`. The transcript is empty until `done`, some seconds later.
3. 404. A deletion that works answers 204, and so does one of a call still `processing`, which deletes nothing: the
   server waits for `done`.
4. No. The service ends the call at 300 s, and the app shows its feedback as after any talk.
5. A token works for 15 minutes and starts one call.
6. Yes: a talk finished before connecting can still be connected, within those 15 minutes. So the 3 tokens a day and the
   agent's limits are what bound it.
7. The length was read after each call, and no recording was kept. Calls are deleted as soon as they are processed; the
   one day of retention was not waited for.
8. A 5-minute call: 2,233 credits (about 440 a minute, the model being 33 of the whole). A feedback: $0.04 to $0.06, 6 to
   8 s. A marking of five sentences: $0.08, 14 s. A feedback on HSK Speaking: $0.08, 15 s. Transcribing 12 s of speech:
   5 credits.
9. Anthropic keeps requests to Claude Opus 5.6 for 30 days and does not train on them
   ([API and data retention](https://platform.claude.com/docs/en/manage-claude/api-and-data-retention)). ElevenLabs
   offers zero retention to enterprise customers only, and trains on the data of others unless turned off (the owner's
   fifth thing).
10. Yes.
11. It cuts her off while she speaks, and the help is about the line as far as it got. Before her first line was not tried.
12. No: a message the app sends does not come back.
13. Yes, as a turn of the learner.
14. Yes: a tool's call carries the `event_id` of the turn that brought it. The app places a tip by its order alone.

**What she did.**

- **Level.** At HSK 3 she mostly kept to 30 or 40 characters and words of the level. At HSK 1 her lines were 6 to 15
  characters where 4 to 8 were asked then, and the English in brackets came with 3 of 5 replies (the two without followed an
  opening sent without it; the server now sends it with its English in Guided).
- **HSK 1 length**, measured on 28 Dec 2026 on her model with this prompt and typed turns (85 replies each way): the
  middle line is 7 or 8 characters; 8 in 10 are within 8 with Guided help and half without it; about 9 in 10 are within
  12. Stricter wordings shortened her at the cost of correction tips, of a habit (好， before every line) or of her
  counting written into the reply, so the prompt is as it was. The ceiling for HSK 1 has been 4 to 12 characters since
  (the owner, 28 Dec 2026), which is a reaction and a short question. HSK 2 kept within 16 in 87% with Guided and 69% without; HSK 3 within 30 in
  all and 93%.
- She used the learner's name, kept to a topic, and answered starters, tips and "I'm stuck". Not every mistake got a tip.
- **Pinyin.** 5 of 163 sentences had a wrong reading; the three causes are fixed and in `tests/test_pinyin.py`.
- **Wait.** About 2 s from the end of speech to her voice, and under 1 s after a typed message.
- **A learner who walks away** is heard by nobody and pays the whole 5 minutes of their day; a silent half minute cost
  12 credits. Since then the app ends a talk after 2 minutes in which the learner has said
  nothing, saying so 30 s before (`docs/talk-to-me.md` §8); the agent is as it was.
- **Silence** brings nothing back. **Speaking over her** stops her line where it was.
- **A lost connection** left the app on "Listening to you" while it tried to get back, for longer than 50 s. The app
  now watches what arrives (`app/src/features/talk/link.ts`): in a try on 28 Dec 2026 (made in the browser, not on a
  real network) a 6 s drop went on, and a cut was said to be lost at about 11 s and ended the talk at about 20 s.
  ElevenLabs ends the call, and its charge, by itself.
- **The ping** in a talk of 42 s (28 Dec 2026, in the browser with a silent microphone, 16 credits): connecting at 0 s,
  first message (`conversation_initiation_metadata`) at 1.45 s, her audio at 1.58 s, her line's text at 1.63 s, first
  `ping` at 3.16 s, her line over at 6.03 s. Then a `ping` every 1.70 s (at most 1.71 s apart), through 30 s muted
  (7.0 s to 37.0 s) and after. Not seen: whether they start before a first line that is slow to come, so the app counts
  silence only from the first `ping`.
- **HSK Speaking** kept each mistake as said (不 for 没, 个 for 本, a missing 得), and the feedback found them all.

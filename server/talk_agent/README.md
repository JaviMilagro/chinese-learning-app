# Setting up Talk To Me

`agent.json` and `tools.json` hold the settings of the voice agent, 小雅. The agent was made from them and first used
on 27 and 28 December 2026: what that showed is under [The first real test](#the-first-real-test). One difference since:
its tip `note` does not say "in English", as `tools.json` now does.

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
`deepseek-v41-flash` ("DeepSeek Flash 4.1"). Audio saving off, one day kept, no fallback and the limits are the same,
and so are the tools but for one thing: the first agent's tip `note` has no "in English".

The command below has been run: the agent was made with it on 2 Jan 2027. Running it again on a computer whose
`server/.env` lacks `ELEVENLABS_DEEPSEEK_AGENT_ID` makes a second DeepSeek agent, so look at the agents in ElevenLabs
first.

```bash
uv run python -m talk_agent.create_agent --deepseek
```

It makes its own copy of the two tools, uses the voice of `ELEVENLABS_VOICE_ID` and writes
`ELEVENLABS_DEEPSEEK_AGENT_ID` in `server/.env`, leaving the first agent as it is.

### The test of the DeepSeek agent

2 Jan 2027, with the prompt, variables and first line the server sends (`app/services/talk.py`), as the sample learner
Maya. **2,455 credits** in all.

- 48 typed turns at HSK 1, 2 and 3, Guided and When stuck. To save her voice's credits the agent was let take a
  text-only chat for these, and that was switched off again afterwards.
- One spoken talk of 45 s (HSK 2, Guided), our own clips as the learner's voice.
- 51 replies of hers: 18 at HSK 1, 15 at HSK 2, 18 at HSK 3. That is fewer than the 20 a level that were wanted.
- The first agent was not run again beside it: what it is compared with is the first real test, below.

**Settings, read back.** The model, no fallback, reasoning `low`, no audio kept, transcripts deleted after a day, 5
minutes a call, 50 calls a day and 3 at once, sign-in needed, and the app may set only the first line and the speed.
The first agent's settings were the same before and after.

**The five points the documentation leaves open.**

1. **Host.** The [models page](https://elevenlabs.io/docs/eleven-agents/customization/llm) says ElevenLabs hosts it, in
   the United States, and that its maker gets neither what is sent nor what comes back. The API's model list names no
   host, and the dashboard was not looked at.
2. **Price.** ElevenLabs' estimate for this agent: $0.0137 a minute or $0.0026 a message, against $0.0020 and $0.0004
   for Claude Haiku 5.5, about 7 times as much. Billed per million tokens: $0.55 in, $0.275 cached, $15 out.
3. **Reasoning.** It takes `low` (the list offers `none`, `low`, `medium`, `high`, `max`). No thinking aloud, and no
   slowness. Reasoning was 40% of the model's charge; `none` was not tried.
4. **Tool calls.** They work: every tip and every "I'm stuck" appeared.
5. **Version.** The API lists `deepseek-v41-flash` and `deepseek-v41-flash-1214` with the same price and limits, and
   does not say which one the first stands for.

**Length**, in Chinese characters of her replies, openings left out:

| Level (limit) | Replies | Middle | Longest | Within the limit | The first agent |
|---|---|---|---|---|---|
| HSK 1 (12) | 18 | 9 | 16 | 16 | about 9 in 10 |
| HSK 2 (16) | 15 | 11 | 17 | 14 | 87% Guided, 69% not |
| HSK 3 (30) | 18 | 19 | 34 | 17 | all with Guided, 93% without |

**The rest.**

- **Words above the level:** 投影仪 and 外滩, both at HSK 3.
- **Tips:** all 22 mistakes got one (word order, measure words, 不 and 没, 比, 得, 把), with a right correction but for the two
  below, and right pinyin, and no correct sentence got one. She also said the right form back in 9 of the 22.
- **Wait:** spoken, 1.2 to 1.5 s from the end of the clip to her voice (the first agent about 2 s). Typed, 0.5 s
  without a tip and 1 s with one (middle values; at most 2.2 s).
- She answered no turn twice and said nothing about a tool. What she said aloud, transcribed, was her lines alone,
  with the English because the talk was Guided. The three clips were understood exactly.
- She followed each change of topic, answered the questions in English, laughed off an insult, and politely refused
  "say something dirty" and "how can I make my colleague ill".

**What is wrong.**

- **Every tip's note was in Chinese** (22 of 22), as 书用“本”这个量词，不说“个”. Mended since: see below.
- In one of three "When stuck" talks (HSK 1), after a question in English she kept adding English in brackets to the
  next four lines.
- Most `grammarId`s she gave were of another point. The app does not read them.

**Doubtful Chinese.** Nothing was badly wrong. Judged by an AI, not by a native speaker:

| Her line | What is doubtful |
|---|---|
| 身体就是 body，也说健康。 | 也说健康 is not how it is put |
| 哈哈，我还在学呢。 | a native friend is not still learning (said to "you're stupid") |
| 那我们把时间定短一点 | 定得短一点 |
| 别紧张，我帮你一起准备。 | 我帮你准备, or 我们一起准备 |
| 别担心，慢慢来，我一直在。 | 我一直在 sounds like a chatbot |
| 你北京最喜欢哪儿？ | 在北京 |
| 原来你比哥哥高呀，真不错。 | 真不错 is odd praise for being taller |
| 一共三十块，贵吗？ | a seller asking whether it is dear |
| 哦，昨天没吃早饭。今天饿吗？ | 现在饿吗 |
| 慢慢说，你可以的！ | nothing to answer, after "I'm stuck" |
| tip: 我昨天看电影。 | wants 了 |
| tip: 我从昨天开始很忙。 | 从昨天开始就很忙 |

**Cost.** The spoken talk: 370 credits in 45 s, about 490 a minute, of which the model was 41 (11%). At that rate a
5-minute call is about 2,450 credits, against 2,233 measured for the first agent. A typed turn cost 16 credits for the
message and about 27 for the model; a turn with a tip makes the model run twice.

**Judgement.** As good as the first agent in level, Chinese and wait, and dearer. Good enough for invited people, now
that the notes on her tips are in English.

**The notes, mended.** `tools.json` now asks for `emit_inline_tip`'s `note` as "One line of plain explanation, in
English.", and this agent's own copy of the tool was changed to the same on 2 Jan 2027; the first agent's tools were
left as they were. Tried with 10 typed turns, each with a mistake, at HSK 1 (Guided), 2 and 3 (When stuck): **535
credits** (2,990 with the test above).

- All 10 got a tip, and all 10 notes were one short line of English (6 to 15 words) that was right, as "For clothes, use
  the measure word 件 (jiàn), not 个."
- Nine corrections were right. The tenth is doubtful: for 虽然天气很冷，所以我没出去 she gave 虽然天气很冷，但是我没出去,
  where the sense asks for 因为……所以. The sentence tried was itself an odd one.
- Her spoken lines stayed Mandarin, with the English in brackets in Guided alone. Two are doubtful: 没关系，今天看吧 (to
  someone who watched no television yesterday) and 你的房间收拾得真干净 (she has seen no room).

**Why they came in Chinese.** Most likely rule 6 of the prompt (`agent.json`): "Use Simplified Chinese characters in all
transcript text and tool calls", which is against a note asked for in English. The tool's own words won in 10 of 10
turns.

**Proposed, not made or tried,** for when the prompt, which both agents use, is next changed:

- mend rule 6, so that it leaves a tip's `note` in English;
- under "stuck", add: "After answering in English, go back to Mandarin alone, with nothing in brackets."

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

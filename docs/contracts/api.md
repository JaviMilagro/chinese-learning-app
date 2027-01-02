# Backend contract (FastAPI)

The app reads and writes its own learner data directly in Supabase (`supabase/migrations/`). The backend does only what needs a secret key or must not be trusted to the client: AI feedback, voice, mock scoring, account deletion.

Owner: Platform writes the base (auth, errors, caps, deletion). Each feature agent writes its own router. So far the server has its base, `/health`, `DELETE /account` and the two mock routes. The Pydantic models are the source and the app's types are generated from OpenAPI (`docs/contracts/app.md`, The backend): a new route's builder asks App core for its call.

## Rules

1. **Every request** but `/health` carries the Supabase access token, and the server checks it on every route. The user id comes from the token, never from the body.
2. **Errors** are always `{ "error": { "code", "message" } }`:

   | Status | Code | Meaning |
   |---|---|---|
   | 401 | `not_signed_in` | Missing or expired token |
   | 403 | `level_locked` | Level above `highest_unlocked_level` or above the content |
   | 404 | `not_found` | Unknown id, or someone else's |
   | 409 | `conflict` | The id was used for a different request |
   | 422 | `invalid` | Bad input |
   | 429 | `cap_reached` | Daily cap used; adds `resetsAt`, but not where no time is certain (Talk To Me, 1) |
   | 503 | `provider_unavailable` | ElevenLabs, the AI model or the sign-in service failed; safe to retry |
   | 503 | `not_available` | A provider's budget is used up or it refuses our key, or HSK Speaking is closed: trying again fails until the owner acts (rule 9) |
   | 500 | `internal` | Something went wrong on our side; safe to try again |

3. **Safe to repeat:** ids are made on the device. Sending the same id again returns the stored result and is never charged twice. A talk is the exception: each start gives a new token and reserves for it (Talk To Me, 1).
4. **Caps:** a paid call first reserves its cost with `reserve_ai`, which answers the day it booked. If the provider surely did no work (no connection could be made, it answered with an error status, 4xx included, or the answer was not its own, such as a proxy's page; the service raises `ProviderError`), `return_ai` gives the units back to that day; so does a call for the part it did not use. A refusal, a reply that breaks the schema or cannot be read, and a request whose answer never came (a timeout, after 90 s of silence and not a limit on the whole call (DeepSeek's is on the whole call, Which model), or a connection lost after it was sent) may have been paid for, so its units stay used and the answer is `provider_unavailable`. If giving back fails, the answer is still `provider_unavailable` and the units stay used. The backend gives back at most once per reservation, in the request that reserved them (for a talk, the one that finishes it), and never from a retry: the database cannot tell a repeat from a second return. A talk needs its reserved units and booked day stored; Platform adds those columns in a migration, asked for by the Talk To Me agent.
5. **Learner text is data.** It goes to the model as quoted input, never as instructions, and the reply must match its schema or it is an error.
6. **Privacy:** the app never stores audio. Logs hold ids, durations and codes, never what the learner said or wrote. No name or email goes to an AI provider, except the display name in the Talk To Me prompt, and, in what the feedback on a talk or on a practice sends, a name said aloud that is not replaced (Talk To Me, rule 3): a display name of one Chinese character, a nickname, or part of a Chinese name. **Providers keep their own copies:** Anthropic keeps requests to Claude Opus 5.6 for 30 days; DeepSeek is under Which model; ElevenLabs offers zero retention only to enterprise customers, and trains its audio models on what other accounts send unless the owner turns that off (Terms and privacy, Data use, "Improve the models for everyone"). The privacy note says that ElevenLabs keeps a copy for a while, and nothing of its training; the exact terms are checked before release.
7. **AI feedback in Chinese** is checked before it is returned: grammar ids exist, pinyin has no tone numbers and has a tone mark somewhere unless it is made only of the light syllables listed in `server/app/services/chinese.py`, and suggested words get their level from `data/hsk/2025/`, not from the model. Pinyin written in square brackets after Chinese is put in round ones. **An explanation is in English**, whichever provider wrote it: the takeaway, every note and reason, and a suggested word's meanings (not a grammar pattern, which is mostly Chinese). Each is judged by what is left once the Chinese and the pinyin in brackets are taken out, the learner's stand-in names and capital abbreviations aside: it is in Chinese when it has Chinese and no English word is left, or has more than 15 Chinese characters that are neither quoted nor followed by their pinyin for each English word. So a note that is mostly quoted Chinese, as "Say 两碗米饭 (liǎng wǎn mǐfàn).", passes. Such a note is shown empty, as one that fails the pinyin check (a mock's edit with such a reason is left out), and such a meaning is left out. When the takeaway, or more than half of the notes and reasons of a reply, are in Chinese, the reply is one that cannot be used: `provider_unavailable`, the units kept, and asking again makes a new call. The server does not ask again by itself, which would be a second paid call inside the app's wait.
8. **CORS:** only a browser on an origin listed in `APP_ORIGINS` (comma-separated, none when unset) may read an answer.
9. **Not available** is told apart from a passing fault, and only from the provider's own answer, never a proxy's page. At DeepSeek: status 401, 402 (no balance left) or 403, or a balance that says `is_available: false`. At Anthropic: status 401, 402 or 403; a 429 whose `error_code` is `enforced_spend_limit_reached`; a 400 that says the credit balance is too low or that the specified usage limit is reached. At ElevenLabs: 401, 402 or 403, or the status or code `quota_exceeded` or `insufficient_credits`. The provider did no work, so rule 4 gives the units back. So that nothing is paid for whose feedback could not be made, `POST /talk/sessions` and `POST /speaking/transcribe` first look whether the model is there (Anthropic: a request for one token; DeepSeek: its balance, which costs nothing), at most once in five minutes while it answers, and refuse before reserving; any other fault of that request passes. That request is waited for 5 seconds at most, so that the app has not given the start up meanwhile, and one that could not tell is not made again for a minute. The app offers no "try again" for this code, and keeps what the learner did: a finished talk is sent again when the app is next opened, and a mock stays `marking`.

## Which model

`AI_PROVIDER` says which company's model writes the feedback and marks: `anthropic`, also when unset, or `deepseek`, for the published version: Anthropic [does not allow its use in China](https://www.anthropic.com/legal/supported-regions). There is no fallback from one to the other, and the server reads only the key and the agent of the one in use.

| | `anthropic` | `deepseek` |
|---|---|---|
| Key | `ANTHROPIC_API_KEY` | `DEEPSEEK_API_KEY` |
| Feedback on a talk and on HSK Speaking | `claude-opus-5-6` | `DEEPSEEK_MODEL`: `deepseek-flash` (unset) or `deepseek-v4-pro` |
| Mock marking | `claude-opus-5-6` | `DEEPSEEK_MARKING_MODEL`, the same two |
| Talk To Me's agent, at ElevenLabs | `ELEVENLABS_AGENT_ID`, `claude-haiku-5-5` | `ELEVENLABS_DEEPSEEK_AGENT_ID`, `deepseek-v41-flash` |

The app is built with the same choice in `VITE_AI_PROVIDER`, so that its privacy sheet names the right company.

**Recommended: `deepseek-flash` for both.** It is DeepSeek's newest (V4.1-Flash-1214; `deepseek-v4-pro` is V4-Pro-0813), costs about a quarter and answers sooner. Whether it marks as well as Claude has not been tried: `uv run python -m judge.run` (from `server/`, by hand, at most 0.20 dollars a run) marks 20 made-up answers with the model in use, and `server/judge/out/compare.md` puts the runs side by side. If flash marks worse, set `DEEPSEEK_MARKING_MODEL=deepseek-v4-pro`.

Cost of one call at [peak prices](https://api-docs.deepseek.com/quick_start/pricing) (half off-peak), estimated from the size of the prompts, not measured:

| Use | Claude, measured | `deepseek-flash` | `deepseek-v4-pro` |
|---|---|---|---|
| A talk's feedback | $0.04 to $0.06 | about $0.01 | about $0.03 |
| A marking of five sentences | $0.08 | about $0.01 | about $0.03 |
| A practice's feedback | $0.08 | about $0.01 | about $0.03 |

A reply takes at most 16,000 tokens, thinking included: $0.02 with flash and $0.063 with pro.

**The request** is `POST https://api.deepseek.com/chat/completions` over plain HTTP, thinking on with effort `high`, and `response_format: json_object`. That [promises JSON and no form](https://api-docs.deepseek.com/guides/json_mode), so the prompt ends with the reply's JSON Schema, and the reply is checked against it here; the prompts before that end are the same for both providers. Last of all, after the schema, DeepSeek is told that every explanation is in English: without that, flash wrote a talk's whole feedback in Chinese in 1 of 5 tries (2 Jan 2027); with it, none of 30 talks, 10 practices and 8 markings had an explanation in Chinese. Strict tool calls are not used: they are a beta at another address, and a call can be forced only with thinking off.

| What DeepSeek does | The learner's units (rule 4) | Answer |
|---|---|---|
| No connection, an error status, or a page that is not its own | given back | `provider_unavailable` |
| 401, 402 (no balance) or 403 with its own error body | given back | `not_available` |
| A blank reply, one out of the schema or not JSON, one cut off (`length`), a refusal (`refusal`, `content_filter`), an interrupted one (`insufficient_system_resource`, `aborted`), a body that cannot be read | kept | `provider_unavailable` |
| A lost connection, or no whole reply within 80 s in all, silence included | kept | `provider_unavailable` |

Nothing is sent twice, a blank reply neither: the learner tries again.

**The 80 s** are 20 under the shortest time the app waits (100 s for a marking, 120 s for feedback), so that a reply paid for is not lost; a test ties them. DeepSeek keeps a request it has not begun open with empty lines for up to 10 minutes. Seen with flash on 2 Jan 2027, at most 6 calls at once: a talk's feedback 3 to 36 s, a marking 17 to 56 s, a practice's feedback 11 to 46 s, and one practice with no reply in 80 s. If replies often come near 80, the answer is less reasoning or the faster model, not a longer wait. Marking stays at effort `high`: `low`, on `server/judge/answers.json` twice each, answered in a median 14 s against 19 s with about as many tokens, and marked most imperfect sentences a few points lower.

**Moderation** is set to `safety_check: {"level": "high"}`, which [DeepSeek asks for](https://api-docs.deepseek.com/guides/safety) where the public is served. What it blocks is treated by the table: an error status (400, "Content Exists Risk") is given back, a reply ended as `content_filter` is kept. The safety review's tokens are billed as output.

**What DeepSeek does with the text.** DeepSeek makes our learners no promise about it. Its [privacy policy](https://cdn.deepseek.com/policies/en-US/deepseek-privacy-policy.html) (10 February 2026) says of itself that it does not cover people who use an app built on its API: "the processing rules for Personal Data collected from end users when accessing downstream systems or applications developed by developers using our open platform services are not covered by this privacy policy". So what it says below about storing, training and opting out is not a promise about our learners' words, and the learner is told the careful version ([decision 8](../account.md)). The policy says "we directly collect, process and store your Personal Data in People's Republic of China", lists "to train and improve our technology" as a use, gives no fixed time for keeping it, and names a right to opt out of training, asked for at privacy@deepseek.com. The [Open Platform terms](https://cdn.deepseek.com/policies/en-US/deepseek-open-platform-terms-of-service.html) (effective 29 April 2026) set no rule of their own for API inputs: no opt-out, no retention time. They make whoever runs the app answer for the learners' data: 3.3, "inform and disclose to end users your personal information processing rules before providing services" and "obtain the consent of end users or have other legal basis"; 8.1, "clearly disclose to your end users that the Output content is generated by AI". The conversation in Talk To Me does not go to DeepSeek: ElevenLabs runs the model itself, and [says](https://elevenlabs.io/docs/eleven-agents/customization/llm) the model's maker does not receive it.

## Upload limits and restarts

The host sets no limit on uploads, so the server does. A body over 1,000,000 bytes is `invalid` on every route: by its `Content-Length` before any of it is read, and without one as soon as more than that has arrived. One learner may have 8 requests at once; a further one is `provider_unavailable` and does nothing. The pinyin of a talk's turns is not counted: it has its own limit.

The server may sleep or restart at any time. A talk, its reservation, its feedback and a marking are in the database. What is held only in memory is safe to lose. A call to a model that a restart cuts off may have been paid for, so its units stay used (rule 4): a marking cut this way reads as failed, and can be asked again while the day has a unit left.

## Open sections

`GET /health` answers `{ "ok": true, "open": [...] }` to anyone: no token, no paid call, and only the names of what this server has set up, never a value.

| Name in `open` | When |
|---|---|
| `talk` | `ELEVENLABS_API_KEY`, the model's key, the agent's id and `ELEVENLABS_VOICE_ID` are set (Which model) |
| `speaking` | both keys are set and `SPEAKING_OPEN=true` |
| `marking` | the model's key is set |

## Endpoints

| Endpoint | Router owner | Body → result |
|---|---|---|
| `DELETE /account` | Account | → `204`, also for a user already deleted. Deletes the auth user; the database clears every row of that user with it. The sign-in provider keeps its own log of the deletion, with the email: that is a setting of the project, open until release |
| `POST /writing/check` | Writing | `{ taskId, text }` → `{ usesWord, verdict, summary, pattern, grammarIds, modelSentence }`. Nothing is stored |
| `POST /mock/results` | Mock exam | see below. Makes no model call |
| `POST /mock/results/{id}/mark` | Mock exam | marks what is still missing → the `test_results` row |
| `GET /mock/results/{id}/mark` | Mock exam | how the marking goes → the `test_results` row |
| `POST /talk/sessions` | Talk To Me | `{ id, level, topicId, englishHelp }` → `{ sessionId, connection, maxSeconds }` |
| `POST /talk/sessions/{id}/finish` | Talk To Me | `{ conversationId, turns, signals }` → `{ feedback, reason }` |
| `POST /talk/sessions/{id}/pinyin` | Talk To Me | `{ text }` → `{ pinyin }` |
| `POST /tts` | Talk To Me | `{ text }` (at most 60 characters) → audio, cacheable on the device for 7 days. Feedback phrases only |
| `POST /speaking/transcribe` | HSK Speaking | audio → `{ text, uncertain[] }`. ElevenLabs Scribe v3; `uncertain` lists the words with a low `logprob`. Audio is dropped after the reply, and ElevenLabs is asked to delete the transcript |
| `POST /speaking/feedback` | HSK Speaking | `{ level, setId, answers }` → the blocks of `ConversationFeedback`, `level` and `partChecks`. Nothing is stored; see below |

`ConversationFeedback` is `docs/talk-to-me.md` §7.3, one shape for both sections.

### Mock results

`{ id, level, length, delivery, formId, answers: [{ itemId, answer }] }` → the `test_results` row.

1. The level must be unlocked and `formId` must match `level` and `length`.
2. The server scores the objective items from the form file (`docs/test-me.md` §7). This is the only implementation of mock scoring.
3. If the form has AI-marked items with an answer, the row is stored as `marking` with the Listening and Reading scores, and each answer goes to `writing_submissions`. Blank answers score 0 without a model call. Otherwise it is `final` at once. The reply is `200` with the row in both cases, and no model is called: the app sends it through the outbox, in its order.
4. When every submission has feedback, the row becomes `final`. The database then unlocks the next level if it is a passed full mock.
5. The results screen asks for the marking with `POST /mock/results/{id}/mark`, not through the outbox. It marks the stored submissions that have no feedback yet, and the daily cap counts there. It asks the model (Which model) for a reply of a JSON schema, once for all of them, and that call is one marking of the day. A refusal, a cut-off reply or one that breaks the schema, a sentence left out or one with no corrected Chinese included, counts as a failure. Each feedback is `docs/test-me.md` §8.3: the server sets `estimatedScore` as the sum of the four criteria, and `requiredWordUsed` (the given word's characters stand in the sentence in that order), and checks it by rule 7. A note that fails is left empty, and an edit or a suggested word that fails is left out; the score and the corrected sentence always stand.
6. If marking fails, or the server has no key, the answer is `provider_unavailable`, or `not_available` by rule 9, and the row stays `marking`. Asking again resumes only what is missing. The model gets the sentences without the learner's name, as for a talk (Talk To Me, 3), and the feedback has it back.
   A request that arrives while another marks the same result is no failure: it answers the row as it is, still `marking`, and calls no model. `GET` on the same address only looks: the row while it is being marked and once it is `final`, and `provider_unavailable` when neither is so. Which results are being marked is kept in the server's memory: after a restart a marking that was under way counts as failed, and with more than one instance of the server one would not know of another's.
   The id is made once on the device: the same one again, from the same learner and for a mock, returns the stored row without comparing what it brings, and stores its sentences if a cut-off request left none. An id of a quiz result or of another learner is a `conflict`. A `marking` row always waits for at least one sentence, and they are written in one statement, so one with no submissions is not marked and never closed: it answers `provider_unavailable`.
7. `answer` is the letter of the option, the character, or the text. `null` is an item left blank, and an empty string a character drawn with too many wrong strokes. `total_items` counts every item; the count of right items and the list of missed ones hold only the objective items. A mini mock is scored by the same line and never unlocks a level.

### Talk To Me

1. The device makes the `id`, which is the `sessionId`. Starting reserves `min(session limit, seconds left today)` and returns it as `maxSeconds`; with less than 30 seconds left today it is `cap_reached`. The agent is configured to end the call at that point. `connection` is `{ conversationToken, dynamicVariables, firstMessage, speed }`. The token comes from ElevenLabs with the id of its conversation: the server keeps every id it gave out for the session, never a token. Each token has its own reservation: the same start sent again in the talk's first minute reserves once more, by the same rule, before it gets a new token (later it is `conflict`), and `maxSeconds` is what that one reserved. So nobody holds more talking time than is booked. A token can open a call for 15 minutes after it is given, and for one call only (seen on 27 Dec 2026), so the seconds of one never seen as a call come back only 16 minutes after the talk's start (2). With less than 30 seconds left only because of such seconds, the learner's own or another's, `cap_reached` has no `resetsAt`, because no time is certain: the seconds come back only when their talk is finished. A live talk's seconds count as held too. The app then says to try again later, and promises no time. With none of the app's talk feedbacks left today, the start is `cap_reached` before anything is booked. A learner is also given at most 3 tokens a day, `cap_reached` over that; a token never given out is not counted. With no token left, the learner's or the app's, `cap_reached` has `resetsAt` whatever seconds are held: no talk is left that day. When the session is finished, one of its conversations has begun or it was started on an earlier UTC day, the start is `conflict`, as is the same id with another level or topic.
2. On finish the server looks up every conversation of the session at ElevenLabs, adds up their durations and keeps the transcript. It returns what all the session's tokens reserved and was not used; seconds used beyond the reservation are booked on the same day, even above the cap. A `conversationId` in the body that is not one of the session's is `conflict`; it is null when the app got no conversation. While a conversation is not over, or the one named is not listed, or the learner spoke and none is listed, the answer is `provider_unavailable` and nothing is settled. A day after the start, a conversation still not listed no longer holds the talk back: the transcript is kept and none of the reserved seconds come back. While one of its conversations is not listed and the talk is less than 16 minutes old, the answer is `provider_unavailable` too, and the app sends the finish again later. A call that was never made then returns all its seconds. A talk never finished keeps its reserved seconds: the app sends the finish again when next opened. `turns` are `{ speaker, zh, asrLowConfidence? }`, at most 200; NUL characters are taken out. `signals` is `{ usedHelp, hesitated }`, two lists of at most 50 texts of at most 100 characters each, what the learner needed help with or stopped at; either may be left out. Then the server deletes the conversations at ElevenLabs. One ElevenLabs is still `processing` can only be deleted once it is `done` (a deletion sent earlier is answered 204 and does nothing). For that one, and for one a request failed on, the server tries again after 5, 15 and 40 seconds outside the answer, however the finish ends; it does so for one talk once, and for 20 talks and accounts at once. What it cannot delete it tries again when the same finish is sent again and, without making the request wait or fail, at the learner's later starts and finishes, a few talks at a time, which also covers talks never finished after a day. Deleting the account deletes them first and goes ahead whatever ElevenLabs answers; one not deleted by then is tried again in the same way. What is left after all that, a try lost with a server restart included, is removed by the agent's own retention of one day.
3. The answer is `{ feedback, reason }`. With fewer than 2 learner turns that hold Chinese there is no model call: `{ "feedback": null, "reason": "too_short" }`. The feedback is made once and stored with the talk. With the day's feedbacks used the talk is still finished: `{ "feedback": null, "reason": "cap_reached" }`, and a finish sent on a later day makes it. If the model cannot be reached, refuses, or answers out of its schema, the answer is `provider_unavailable`; the finish sent again tries the feedback again; one that was waiting for that call gets the same answer and makes none. The model gets the last 20,000 characters said, less those of `signals`, without the learner's name: where the display name, or a run of letters of two or more in it, was said, it reads NameA, NameB and so on, one for each form in the order first said (forms past the twenty-sixth share NameZ). Hyphens, commas, digits and emoji part the runs, and capitals and accents make no difference; a name of one Chinese character is left as it is. A correction is checked against the turns as sent. In every text shown, each stand-in (Name and one capital letter that no Latin letter follows) becomes the form it stood for, and one that was not given out becomes the display name. Chinese characters of the name stand in the pinyin too. An item of its reply that fails rule 7 is left out. A correction is also left out unless it has Chinese on both sides, changes something and `wrongZh` stands in one turn of the learner's (spaces and punctuation aside); a word to practise or save needs Chinese, its meanings, and is given once. A correction with an unknown grammar id is kept without the id. A takeaway, pattern or note with a grammar id, a tone number after pinyin or pinyin without its tones in brackets is shown empty.
4. The ElevenLabs agent must have audio saving off and keep a conversation for one day at most, so that the finish can still read its length. Its settings, and the steps to set it up, are in `server/talk_agent/`. The Talk To Me agent verifies this against the current ElevenLabs settings and a real test call before release.
5. `POST /talk/sessions/{id}/pinyin` gives the tone-marked pinyin of one turn, `text` of at most 500 characters, while the learner's talk is under way: not finished and started at most 15 minutes ago (`not_found` for a talk that is not theirs, `conflict` otherwise). A learner is given 60 a minute, `cap_reached` over that, counted by one server process. Chinese is cut into the fewest words of the HSK lists. A word has the pinyin of the reviewed list (`data/content/words`), or else the syllabus's (`data/hsk/2025`), and pypinyin reads what neither holds. Characters of two readings, erhua and the tones of 一, 不 and the light syllables are decided by what stands around them. Words are joined, sentences begin with a capital, and what is not Chinese is kept: the app leaves the bracketed English of a Guided line out of what it sends. Nothing is stored or logged. It can be wrong, above all in names.

### HSK Speaking

While `SPEAKING_OPEN` is not `true`, both routes answer `not_available`, and `transcribe` does so before the body is read. Where the app has no speaking feedback left today, `transcribe` is `cap_reached`: a recording that cannot be reviewed is not paid for.

`POST /speaking/transcribe` takes one recording as the body itself, `Content-Type` `audio/webm`, at most 1,000,000 bytes and 95 seconds (a part asks for 90 at most); anything else is `invalid`. It is Opus in WebM, which Chrome, Edge, Firefox and Safari since 18.4 (iOS 18.4) all record; the app says before a practice starts when a browser cannot. **The uploaded file is never sent on.** The server takes its Opus packets out, counts the length from them (each says how long it plays), and writes a WebM of its own that holds those packets and nothing else; that file goes to ElevenLabs, so what a decoder could make of the upload's structure does not matter. What the upload says of its length or its times is not read, and a pause in it is not in the file sent. A packet plays at most 120 ms and has at most 1,275 bytes a frame (and its few bytes of lengths); no packet is laced with another in a block; the one codec entry is Opus. A file that cannot be followed to its last byte is `invalid` too. Measuring is done beside the other requests, two recordings at once at most. The app records at 32,000 bits a second, mono, so 90 s are about 360,000 bytes, and it ends a recording before the limit where a browser ignores the rate. It is not a multipart upload, which the server would spool to disk: the recording stays in memory, is read no further than the limit, and our server keeps and logs nothing of it or of its text. ElevenLabs keeps the transcript under an id, so as soon as the text is read the server asks it to delete that (`DELETE /v1/speech-to-text/transcripts/{id}`); a deletion that fails is logged without the id and never costs the learner the text. Each call is one of the day's transcriptions, by rule 4. `uncertain` holds what was heard with less than an even chance, characters that stand together joined, without punctuation; the trial with real recordings sets that line.

`POST /speaking/feedback` takes `{ level, setId, answers }`, each answer `{ itemId, text, uncertain[] }` as the transcription gave it; an item not answered is left out. At most 50 answers, `itemId` at most 60 characters, `text` at most 1,000, `uncertain` at most 100 entries of at most 1,000. Only HSK 3 has sets for now: a `setId` of another level is `invalid`. The level must be open to the learner (`level_locked`), the set must be one the server has (`not_found`) of that level, and each `itemId` one of its items, once (`invalid`). The answer is `{ level, takeaway, grammarUsed, fixes, practicePhrases, words, partChecks }`: the blocks of `ConversationFeedback` without what only a talk has, and three `partChecks` `{ part, state, note }`, `state` one of `done`, `partly`, `not_yet`. A part with no answer in Chinese is `not_yet` and says that nothing was said, whatever the model holds, and one with items left out is never `done`: where the model said `done`, it is `partly` with the note "Some items were left out."; with no such answer at all there is no model call and nothing is counted. The model gets the set's sentences, picture descriptions and questions, and the answers. The sentences, questions and answers go without the learner's name, as for a talk (Talk To Me, 3), with its checks; the picture descriptions, the set's own English, go as they are. Of an answer's `uncertain`, only the entries that stand in its text as sent, spaces and punctuation aside, go to the model, each once and together no longer than that text; what is over is dropped. A word to practise has the reason `asr_uncertain` and no other, and only when some entry went. There is no score and no mark for tones or pronunciation. Nothing is stored, so the same attempt sent again is made and counted again.

## Caps

Server settings, not code. The base reserves and returns the amount it is given; the seconds left today and the limit of 300 per call belong to the Talk To Me agent. The Talk To Me agent and the Mock exam agent report the measured cost of a call and a marking, so the owner can adjust them before release.

| Feature | Per learner and day | Whole app and day | Unit |
|---|---|---|---|
| Talk To Me | 300, at most 300 per call | 380 | seconds |
| Talk To Me starts | 3 | 15 | tokens |
| Writing sentence check | 20 | 20 | checks |
| Mock marking | 2 | 1 | mocks |
| HSK Speaking feedback | 3 | 1 | sessions |
| HSK Speaking transcriptions | 60 | 30 | recordings |
| Feedback phrase audio | 1,000 | 1,000 | characters |
| Talk To Me feedback | 3 | 2 | feedbacks |

Each number is a setting: `CAP_<feature>` for a learner and `APP_CAP_<feature>` for the whole app (`server/.env.example`). `reserve_ai` counts both in one step, so requests at once cannot pass either, and either one used up is `cap_reached`. The app's day is kept apart from the learners' (`ai_usage_app`), so deleting an account and signing up again gives nothing back.

The app's defaults are for a few learners within about 121,000 ElevenLabs credits a month and 5 US dollars at Anthropic. ElevenLabs, at the measured 440 credits a minute of talk (the model included) and 25 a minute of recording: 380 seconds of talk a day are about 84,000 credits a month and 30 recordings of at most 95 seconds about 36,000. With DeepSeek's flash the same caps cost about a tenth of that, and with its pro about 0.4, at peak prices (Which model). Anthropic, at the measured 0.06 dollars for a talk's feedback and 0.08 for a marking or a practice's feedback: whole numbers of calls a day cannot hold 5 dollars in the worst case, which is about 8.50, so the limit that does is a prepaid balance without automatic reload; used up, it is told by rule 9.

## Rows

Each table a learner can write to holds at most this many rows of one learner, many times what HSK 1 to 3 take (`supabase/migrations/0006_limits.sql`):

| Table | Rows per learner |
|---|---|
| `review_items`, `test_results`, `writing_submissions`, `retest_items` | 5,000 |
| `talk_sessions` | 200 (they are deleted after 7 days) |

`test_results` also holds at most 20,000,000 bytes of `missed` and `asked` per learner. Over a limit the database refuses the write (`check_violation`, `row_limit`), and the server answers `invalid`; rows already there can still be changed. What the app does then is in `docs/contracts/app.md`, Offline.

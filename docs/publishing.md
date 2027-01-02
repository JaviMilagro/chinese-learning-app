# Publishing

For the coordinator. The app is on Cloudflare Pages, the server on Render, both on their free plans, with the Supabase project the app already uses. This version is for invited people and uses DeepSeek, because Claude may not be used in some countries.

**Nothing is published, deployed or signed up for without the owner's own yes.** Lines that begin **Owner:** are the owner's to do, one action each. Every key is typed by the owner into the host's own form: none goes into the repository, a chat or a log.

Button names were read in each host's documentation on 2 January 2027 and not tried with an account. What could not be checked is listed at the end.

**Before `release` is made, pull requests 256 (DeepSeek) and 258 (sign-in by invitation) must both be on `main`.** Both are merged: publish no commit older than them.

## How a version gets out

Both hosts follow the branch `release`, never `main`: a merge publishes nothing. `release` does not exist until the first publishing.

To publish, once CI is green on the commit of `main` to be published:

```sh
git fetch origin
git push origin origin/main:release
```

Never force-push it. Pages builds and publishes the app, Render builds and starts the server.

## First time

The app needs the server's address and the server needs the app's, so the order is: the keys, Supabase, the branch, Render, Pages, then Render's `APP_ORIGINS`.

### The keys, before Render

Each key is for this server alone. Keep the page open, or the key in your password manager: it is shown once.

1. **Owner:** In ElevenLabs, under the profile icon, **Terms and privacy > Data use**, turn **Improve the models for everyone** off.
2. **Owner:** Make an ElevenLabs API key with its own credit limit, at <https://elevenlabs.io/app/developers/api-keys> ([about keys](https://elevenlabs.io/docs/overview/administration/workspaces/api-keys)).
3. **Owner:** Top up a DeepSeek balance by hand, with no automatic top-up, at <https://platform.deepseek.com/top_up>.
4. **Owner:** Make a DeepSeek key at <https://platform.deepseek.com/api_keys>.

The voice agent that uses DeepSeek exists: the coordinator made it on 2 January 2027 with the tests' key (pull request 260, [server/talk_agent/README.md](../server/talk_agent/README.md#the-deepseek-agent)). The coordinator gives the owner its id and the voice's id for Render's form. Neither is a key, and neither is written in this guide.

### Supabase: close sign-ups and get the keys, before the app is opened

The publishable key can be read out of the published app. While sign-ups are on, anybody with it can make an account and spend the balance. The steps are those of [docs/account.md §2.1](account.md#21-ways-of-signing-in-and-invitation):

5. **Owner:** In **Authentication > Sign In / Providers**, turn **Allow new users to sign up** off.
6. **Owner:** On the same page, keep **Email** on.
7. **Owner:** On the same page, turn **Anonymous sign-ins** off.
8. **Owner:** On the same page, set a minimum password length of 8 or more.
9. **Owner:** In **Authentication > Users**, look for accounts made while sign-ups were on.
10. **Owner:** Add each person with **Add user > Create new user**, **Auto Confirm User** ticked.
11. **Owner:** Find the project's URL and publishable key: the **Connect** button at the top of the project, or **Settings > API Keys**.
12. **Owner:** In **Settings > API Keys**, make a new secret key for this server alone, so that it can be taken away by itself ([API keys](https://supabase.com/docs/guides/getting-started/api-keys)).

### The branch

13. Push `release` as above.

### Render: the server

`render.yaml` at the repository's root holds the settings: Python 3.12, `uv` with the locked dependencies, Frankfurt, the free plan, one process (some limits are counted in memory), health check `/health`, previews off.

14. **Owner:** Sign up or sign in at render.com.
15. **Owner:** Click **New > Blueprint**.
16. **Owner:** Click **Connect** next to this repository.
17. **Owner:** Choose the branch `release` ([Blueprints](https://render.com/docs/infrastructure-as-code)).
18. **Owner:** Type each value Render asks for (the table below). Leave `APP_ORIGINS` empty for now.
19. **Owner:** Click **Deploy Blueprint**.
20. Note the service's address. `https://<address>/health` answers `{"ok":true,"open":[...]}`.

| Variable | Value |
|---|---|
| `SUPABASE_URL` | the project's URL |
| `SUPABASE_SECRET_KEY` | the secret key made for this server |
| `APP_ORIGINS` | the app's address from Pages, as `https://<name>.pages.dev`, no slash at the end |
| `ELEVENLABS_API_KEY` | the ElevenLabs key made above |
| `ELEVENLABS_DEEPSEEK_AGENT_ID` | the id of the agent that uses DeepSeek, from the coordinator. Do not set `ELEVENLABS_AGENT_ID`, so that the Claude agent cannot be used there by mistake |
| `ELEVENLABS_VOICE_ID` | the voice's id, from the coordinator |
| `DEEPSEEK_API_KEY` | the DeepSeek key made above |

`render.yaml` itself sets `AI_PROVIDER=deepseek`, `SPEAKING_OPEN=true` and `PYTHON_VERSION`. Set no `ANTHROPIC_API_KEY`. The daily caps are those of `docs/contracts/api.md`. Render asks for the typed values only when the Blueprint is first made: later, change them on the service's own environment page.

### Cloudflare Pages: the app

The documentation points new projects to Workers Builds; this app is made for Pages ([Git integration](https://developers.cloudflare.com/pages/get-started/git-integration/)).

21. **Owner:** Sign up or sign in at dash.cloudflare.com.
22. **Owner:** Click **Workers & Pages**.
23. **Owner:** Click **Create application**.
24. **Owner:** At the bottom, click **Get started** next to **Continue to Pages**.
25. **Owner:** Click **Import an existing Git repository**.
26. **Owner:** Authorize GitHub for this repository only.
27. **Owner:** Select the repository and click **Begin setup**.
28. **Owner:** Set **Production branch** to `release`.
29. **Owner:** Leave **Framework preset** as none.
30. **Owner:** Set **Build command** to `npm run build`.
31. **Owner:** Set **Build output directory** to `dist`.
32. **Owner:** Under **Root directory (advanced)**, set **Path** to `app`.
33. **Owner:** Under **Environment variables (optional)**, add each line of the table below.
34. **Owner:** Click **Save and Deploy**.

| Build variable | Value |
|---|---|
| `VITE_SUPABASE_URL` | the project's URL |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | the publishable key (never a secret one: the build refuses it) |
| `VITE_API_URL` | the server's address from Render, no slash at the end |
| `VITE_AI_PROVIDER` | `deepseek` (chooses the privacy text) |
| `VITE_SIGN_IN` | `password` |
| `VITE_SERVER_SLEEPS` | `true`: the app then waits for the server to wake |

The build fails on Pages if `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`, `VITE_API_URL`, `VITE_SERVER_SLEEPS`, `VITE_AI_PROVIDER` or `VITE_SIGN_IN` is missing. Node's version comes from `app/.nvmrc`. A changed variable applies at the next build.

Then:

35. **Owner:** In the project, open **Settings > Build > Branch control**.
36. **Owner:** Under preview branches choose **None** ([Branch control](https://developers.cloudflare.com/pages/configuration/branch-build-controls/)). No other branch is ever published.
37. **Owner:** Open **Settings > Runtime > Fail open / closed** and choose **Fail open**. The one Function serves parts of clips and is counted against 100,000 free requests a day ([pricing](https://developers.cloudflare.com/pages/functions/pricing/)): past that, the files are still served.
38. **Owner:** In Render, open the service's **Environment** page.
39. **Owner:** Set `APP_ORIGINS` to the app's address.
40. **Owner:** Click **Save and deploy** ([environment variables](https://render.com/docs/configure-environment-variables)).

There is no Google sign-in: only the people the owner added can sign in, with their email and password.

### Look at on the first publication

- The Pages build log: the build finds `data/`, `assets/` and `shared/` beside `app/`.
- The headers of a clip under `/audio/`, whole and in part (`curl -s -D - -o /dev/null`, then with `-H 'Range: bytes=0-1'`; not `-I`, whose HEAD request Pages answers without the Function): Pages does not put `_headers` on what a Function answers, so the Function sets them itself. Look for `x-robots-tag` and, on the part, status 206.
- Play a clip on an iPhone.
- Add the app to a phone's home screen: it has its own icon and name, and opens without the browser's bars.

## The hard stop

The app's own daily limits (`docs/contracts/api.md`, Caps) stay. The whole app's are counted in the one database by every server, so `render.yaml` gives the published server room for two people's own daily limits, so that one of them does not use up the other's day. Beyond them, money cannot run on: the ElevenLabs key has its own credit limit, and DeepSeek takes only what was topped up by hand (The keys, above). When either is used up, the server answers `not_available`: the learner reads a plain sentence, such as "Talk To Me is not available now.", with nothing to press that would pay again, and the rest of the app works.

## Going back to the version before

Each host goes back by itself, so do both if the app and the server changed together.

- **Pages:** **Workers & Pages** > the project > **Deployments** > the three-dot menu of the earlier one > **Rollback to this deployment** ([rollbacks](https://developers.cloudflare.com/pages/configuration/rollbacks/)).
- **Render:** the service's **Deploys** page > **Rollback** > **Rollback to this deploy** ([rollbacks](https://render.com/docs/rollbacks)). This turns automatic deploys off: turn **Auto-Deploy** back to **On Commit** in the service's **Settings** before the next publishing.

Then revert the fault on `main` with a pull request, and publish as above.

## Switching it all off

- **Owner:** In Cloudflare, **Workers & Pages** > the project > **Settings** > **General** > **Delete project**.
- **Owner:** In Render, suspend or delete the service from its **Settings** page. A Blueprint makes a deleted service again on its next sync: take the Blueprint away too.
- **Owner:** Delete the ElevenLabs key made for this server.
- **Owner:** Delete the DeepSeek key made for this server.
- **Owner:** Delete the Supabase secret key made for this server.

The accounts and what learners stored stay in Supabase.

## What to expect of the free plans

- The server sleeps after 15 minutes without a request and takes about a minute to wake. The app wakes it at its start and says so where a screen waits (`docs/contracts/app.md`, A server that sleeps). It may also restart at any time ([free plan](https://render.com/docs/free)).
- Render gives 750 instance hours a month, and suspends the service when they are used up.
- Pages takes 20,000 files of at most 25 MiB each, and 500 builds a month ([limits](https://developers.cloudflare.com/pages/platform/limits/)). CI fails a build over 18,000 files or a file over 20 MiB (`npm run host:check`).

## From mainland China

Nothing in the app loads from a Google address. Not tested from there, but likely not to open, or not reliably: the `pages.dev` address, the `onrender.com` server, the Supabase project (so sign-in and saved progress), and above all the live voice of Talk To Me and the transcription of HSK Speaking, which go to ElevenLabs. A phone that has opened the app once still has its lessons with no connection.

## Try it here

```sh
cd app
npm run pages
```

Builds the app, serves it on `http://localhost:8788` with the headers, routes, redirects, 404s and clip parts of Pages (`app/scripts/pages.mjs`), and runs a stand-in server on port 8789 that answers after 75 seconds. `-- --seconds 5` shortens that, `-- --host-page` makes it answer first with a page of its own. Without `app/.env` nobody can sign in: `app/e2e/publishing.spec.ts` covers the rules, and the other specs the waiting screens. Cloudflare's own local tool is not used: it did not start on the computer this was made on.

## Not checked

- Anything on a real host: no account was made. The headers, 404s and clip parts were tried only against `app/scripts/pages.mjs`.
- That a Pages build with **Path** `app` can read `data/`, `assets/` and `shared/` beside it. If it cannot, the build fails and says which file.
- That Pages offers the Node version of `app/.nvmrc`.
- The label of the branch field when making a Render Blueprint.
- The labels for suspending or deleting a Render service, and for removing a Blueprint.
- Whether Render asks for a payment card when signing up.
- The button that makes a new secret key in Supabase: its documentation names the page only.
- The labels for a credit limit on an ElevenLabs key, and whether a key that reaches it refuses a new talk or cuts the one under way.
- That DeepSeek never tops up by itself: its documentation does not say.
- A real iPhone.

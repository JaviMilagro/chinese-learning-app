# The database project: setting it up

These steps are for the owner. They take about 20 minutes and cost nothing. Do them in order.

**Never send a key, a password or an email address to anyone, not in a chat either.** Keys go only into the two files of step 4, which are never uploaded to GitHub.

Menu names are Supabase's as of December 2026. If a screen looks different, stop and ask rather than guess.

## 1. Create the project

1. Sign up or sign in at [supabase.com](https://supabase.com).
2. Create an organization on the **Free** plan. Do not add a payment card. If anything asks you to pay, stop.
3. **New project**:
   - Region: a specific one inside the European Union, for example **Central EU (Frankfurt)**. Do not pick the general "Europe" group, which also includes London and Zurich. The region cannot be changed later.
   - Database password: let it generate one and keep it in your password manager. Nothing here needs it.
   - If it offers **Automatically expose new tables**, leave it off.

## 2. Set up the tables

This runs our seven database files on the project. It needs no password or token.

1. In the project, open **SQL Editor** and start a new query.
2. Open `supabase/migrations/0001_init.sql` in a text editor, select all, copy, paste into the query, and press **Run**. If it warns that the query changes or deletes things, confirm: the project is still empty.
3. Do the same in a new query with `supabase/migrations/0002_purge_talks_hourly.sql`, then with `supabase/migrations/0003_review_overwrite.sql`, then with `supabase/migrations/0004_quiz_asked.sql`, then with `supabase/migrations/0005_talk.sql`, with `supabase/migrations/0006_limits.sql`, and then with `supabase/migrations/0007_right_days.sql`. A project that already runs takes only the files it does not have yet, and takes the sixth before the new server is started: the server cannot reserve without it, and the one before it cannot after it. It takes the seventh before the new app is used: without it words are not mastered by playing. The app of before goes on working with it.

Each should end with "Success". If you see an error, stop and report its text. Run each file once: from now on a change arrives as a new file, and you run only that one.

## 3. Sign-in

1. **Authentication > Sign In / Providers**:
   - **Allow new users to sign up**: on while you set up, and off once the app is published: then only the people you add can sign in ([docs/account.md §2.1](../docs/account.md#21-ways-of-signing-in-and-invitation)). The check in step 5 takes either and says which it found.
   - **Email**: on, with **Confirm email** on.
   - **Anonymous sign-ins**: off.
   - **Phone** and every other provider: off. Google is added before release.
2. **Authentication > URL Configuration**:
   - **Site URL**: `http://localhost:5173`
   - **Redirect URLs**, add both, with the two stars: `http://localhost:5173/sign-in**` and `http://localhost:4173/sign-in**`. Add nothing else. The check in step 5 cannot see every entry, so look yourself: the list holds these two lines and no others.
3. **Authentication > Emails**: change nothing in the templates. The app is built for the default ones.

When the app is put online, **Site URL** becomes its address. That is a later step.

## 4. Put the keys in two files

Where to find the values:

- **Project URL** and **publishable key** (starts `sb_publishable_`): the **Connect** button at the top of the project, or **Settings > API Keys**.
- **Secret key** (starts `sb_secret_`): **Settings > API Keys**. If there is none, create one there.
- Do not use the old `anon` and `service_role` keys, the long ones starting `eyJ`.

Open a terminal in the project folder: in File Explorer, open the folder that holds `app`, `server` and `supabase`, right-click an empty space and choose **Open in Terminal**. Paste these lines to make the two files. Do it only once: running them again empties what you filled in.

```
copy app\.env.example app\.env
copy server\.env.example server\.env
notepad app\.env
notepad server\.env
```

Type each value right after the `=`, with no spaces or quotes, and save (Ctrl+S). Leave Notepad's encoding as **UTF-8**, not "UTF-8 with BOM".

1. In `app/.env`:
   - `VITE_SUPABASE_URL`: the Project URL
   - `VITE_SUPABASE_PUBLISHABLE_KEY`: the publishable key
2. In `server/.env`:
   - `SUPABASE_URL`: the same Project URL
   - `SUPABASE_SECRET_KEY`: the secret key. It opens every learner's data. It goes in this file only, never in `app/.env`.

Leave the `CAP_` and `APP_CAP_` lines empty.

## 5. Check it

Use a terminal in the project folder (step 4 says how to open one). The command needs a tool called `uv`, which is already installed on your computer. Paste this and press Enter:

```
uv run --project server --locked --no-dev python supabase/check_project.py
```

It compares what the project allows with `supabase/access_rules.txt`, makes two test users, tries what they may and may not do, and deletes them. It sends no email and prints no key or address, so you can share its output.

The last line should be `ALL PASSED`. A line starting `FAIL` says what is wrong and what to do. Right after step 2 the clean-up line says `ok` and "it has not run yet": that is fine.

- "no connection": your internet is down, the Project URL in the two files is wrong, or the project is paused.
- "the project is paused": open it in the Supabase dashboard, press **Resume project**, wait until it is running, and run the check again.
- If it says it could not delete the test users, or you stop it halfway, delete the users whose email starts with `check-` in **Authentication > Users**.

## 6. Start the app and sign in

The app needs **Node** version 26 or newer, which is already installed on your computer. To see it, type `node -v` in a terminal: it should answer `v26` or higher. If it does not, get it from [nodejs.org](https://nodejs.org).

In a terminal in the project folder, run these one at a time:

```
cd app
npm.cmd ci
npm.cmd run dev
```

`npm.cmd` is Windows' name for `npm` (`npm ci`, `npm run dev`); typing it this way works even where PowerShell blocks scripts. The first command takes a few minutes. The second keeps running: leave the window open, and press Ctrl+C in it to stop the app.

1. Open `http://localhost:5173` in your browser. You see **Learn Chinese**, a Google button and a box for your email address.
2. Enter the email address of your Supabase account and press **Email me a sign-in link**. You see **Check your inbox**.
3. Open the link in the email on the same computer, in the same browser. The **Welcome** screen appears.
4. Type your name, leave **HSK 1** chosen and press **Start learning**.
5. You see **Learn Chinese**, then **HSK 1 · 300 words** and the list: each word with its pinyin and meaning.

The **Continue with Google** button does not work until Google is added before release. If the screen after the link says it did not work, ask for a new link and open it in the same browser.

## What the free plan limits

- **Sign-in emails:** Supabase's built-in sender sends **2 emails an hour**, and only to the addresses of members of your Supabase organization (its **Team** page). So try the app with the address of your Supabase account. Other people cannot sign in until we connect our own email sender, which is a decision before release.
- **A sign-in link works only in the browser that asked for it.** Open the email on the same computer and in the same browser. A link lasts one hour and works once, and you can ask for a new one after a minute.
- **Some school and company addresses do not work yet.** If the app says "expired" for a link you have just received, the mail filter of that address opened it first. Asking again does not help. Use another address that is a member of your organization.
- **Pausing:** a project that is hardly used for a week is paused. Supabase emails you first. You can resume it from the dashboard for up to a year. While paused, the app cannot sign in or save, and old talk transcripts are not cleared until it runs again.
- **Projects:** two free ones.

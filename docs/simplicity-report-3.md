# Simplicity Report — Round 3 (Phase 4)

**Scope:** Writing, Listening, Test Me (Quick Quiz and Retest), Account, and Home as built in phase 4, reviewed from all 48 pictures at 390 px width.
**Perspective:** A beginner at HSK 1 and a learner at HSK 3 opening the app for five minutes a day on a 390 × 844 phone.
*(Already being fixed and left out of proposals: the pass mark on Retest results, the title and row of Writing's session summary, the raw dictionary text of Preview HSK 4, and the button of the privacy sheet.)*

## Overall Verdict

Phase 4 is clean, calm, and faithful to the drawings. There are no internal grammar IDs, no exam part codes, and no repeated caveats. Most screens — including **Home**, **Writing · Hub**, **Writing · Trace**, **Listening · Hub**, **Listening · Player** (closed and exam conditions), **Listening · Question**, every **Test Me** question screen, **Sign-in**, and both **Onboarding** steps — are already right as they are.

The remaining load comes from four places:
1. **Long transcript and feedback views hide the main button** on **Listening · Review**, **Listening · Player (transcript open)**, and **Writing · Sentence practice (after submit)**, forcing a scroll on a 390 × 844 phone.
2. **Competing controls on launchers and level lists:** four solid-orange skill toggles crowd out the Start button on **Test Me · Hub**, and four unbuilt `Coming later` rows dominate **Account · Change level**.
3. **An unactionable mock bar on Profile:** **Account · Profile** shows an empty HSK 3 mock bar with no mock button yet, right under `HSK 2`.
4. **Small repeated chrome** on **Writing · Review mistakes**, **Writing · Recall**, **Writing · Components**, **Test Me · Quiz results**, and **Account · Preview HSK 4**.

---

## 1. Load Table (Worst First)

Counts reflect strictly what is visible in the 390 px pictures (a word/character row's hanzi + pinyin counts as 1 text element, its meaning as 1, each label/button/pill as 1; decorative art excluded; long lists count the top 844 px viewport). **Scroll** is `Y` when the main button sits below 844 px, `Y*` when a long list scrolls while top controls and any pinned main button fit in 844 px, and `N` when everything fits in 844 px.

| Rank | Screen | Main action | Text els | Choices | Chips | Scroll | Main load issue |
|---:|---|---|---:|---:|---:|:---:|---|
| 1 | **Listening · Review** | Listen again | 24 | 10 | 4 | `Y` | 4 transcript lines push both bottom buttons below 844 px; `3 phrases missed` repeats `Missed (3)` |
| 2 | **Listening · Player (transcript open)** | Answer questions (3) | 26 | 11 | 0 | `Y` | Open 4-line transcript pushes `Hide transcript` and main button below 844 px |
| 3 | **Writing · Sentence practice (after)** | Next | 17 | 3 | 1 | `Y` | Redundant `Practice` pill and post-submit checklist push `Next` below 844 px |
| 4 | **Test Me · Hub** *(HSK 1–3)* | Start quiz | 24 | 15 | 8 | `N` | 4 solid-orange skill toggles compete with Start; `HSK Speaking` looks active at HSK 1–2 |
| 5 | **Account · Change level** | Pick a level | 24 | 7 | 8 | `N` | 4 unbuilt `Coming later` rows fill half the screen, badged `Locked`; top `HSK 2` pill repeats `Current` |
| 6 | **Account · Profile** | View or manage account | 16 | 9 | 0 | `N` | Empty `HSK 3` mock bar under `HSK 2` with no mock button; `2,030 words` clashes with preview |
| 7 | **Writing · Choose (Components)** *(top 844 px)* | Pick & Practise | 33 | 18 | 1 | `Y*` | Single-character groups still show a redundant `Pick all` button |
| 8 | **Writing · Review mistakes** | Practise 2 mistakes | 14 | 5 | 5 | `N` | Every row repeats a `Mistake` pill; intro mentions `Again` / `Hard` ratings not used in Writing |
| 9 | **Writing · Recall** *(before / after miss)* | Write & Finish/Next | 12 | 9 | 0 | `N` | Top-right `Finish` sits alongside disabled `Finish session` on a 1-character session |
| 10 | **Test Me · Quiz results** *(2 missed)* | New quiz | 18 | 7 | 1 | `N` | Word-meaning misses repeat hanzi + pinyin in the explanation; >2 misses will push buttons off-screen |
| 11 | **Account · Preview HSK 4** *(top 844 px)* | Search or browse | 17 | 2 | 0 | `Y*` | `996 of 996 shown` repeats `996 new words` when search is empty |
| 12 | **Writing · Sentence practice (before)** *(HSK 2 / 3)* | Compare with model | 10 | 3 | 1 | `N` | `Practice` / `Sentence` pill repeats header and title |
| 13 | **Writing · Choose (All chars)** *(top 844 px)* | Pick & Practise | 37 | 21 | 1 | `Y*` | **Right as it is** |
| 14 | **Listening · Hub** *(HSK 1–2 / HSK 3)* | Open a clip | 22 / 22 | 9 / 8 | 3 / 2 | `N` | **Right as it is** |
| 15 | **Account · Onboarding · Level** | Start learning | 20 | 5 | 3 | `N` | **Right as it is** |
| 16 | **Listening · Question (answered)** | Next question | 18 | 4 | 0 | `N` | **Right as it is** |
| 17 | **Test Me · Wrong explained** | See results | 17 | 3 | 1 | `N` | **Right as it is** |
| 18 | **Writing · Hub** *(HSK 1–3)* | Start tracing / writing | 16 | 9 | 5 | `N` | **Right as it is** |
| 19 | **Writing · Choose · Filter sheet** | Done | 15 | 10 | 7 | `N` | **Right as it is** |
| 20 | **Listening · Player** *(closed / Exam)* | Play / Answer | 15 / 14 | 11 / 4 | 0 | `N` | **Right as it is** |
| 21 | **Writing · Trace** | Trace & Next | 12 | 7 | 0 | `N` | **Right as it is** |
| 22 | **Listening · Question (unanswered)** | Pick an answer | 12 | 7 | 0 | `N` | **Right as it is** |
| 23 | **Home** *(HSK 1–2)* | Open a section | 12 | 5 *(1 closed)* | 0 | `N` | **Right as it is** |
| 24 | **Account · Sign-in** | Continue with Google | 11 | 4 | 0 | `N` | **Right as it is** |
| 25 | **Writing · Session summary** | Back to Writing | 11 | 3 | 1 | `N` | **Right as it is** *(excluding items being fixed)* |
| 26 | **Test Me · Questions (6 types)** | Answer | 6–10 | 4–7 | 0 | `N` | **Right as it is** |
| 27 | **Account · Onboarding · Name** | Continue | 9 | 4 | 1 | `N` | **Right as it is** |
| 28 | **Test Me · Retest results** | Done | 8 | 3 | 1 | `N` | **Right as it is** *(excluding pass mark)* |
| 29 | **Account · Sheets & Delete dialog** | Close / Confirm | 4–7 | 2–8 | 0 | `N` | **Right as it is** *(excluding privacy button)* |
| 30 | **Writing · Sentence practice (end)** | Back to Writing | 6 | 3 | 0 | `N` | **Right as it is** |

---

## 2. Section-Level Changes

- **Keep the main button visible inside 844 px on scrolling transcript and results screens (`Listening · Review`, `Listening · Player` with transcript open, and long `Test Me · Quiz results`) — `do now`:**
  Writing's lists and Vocabulary's pilot summaries already pin their bottom buttons so the main action stays in view on a phone. Applying that same pinned bottom bar (or an inner scrolling transcript container, as the Listening spec already states) fixes the two overflowing Listening screens and stops `Test Me · Quiz results` from pushing `New quiz` off-screen once a learner misses 3 or more questions.
- **Show unbuilt HSK 4+ levels in one quiet line on `Account · Change level` — `ask the owner`:**
  Onboarding and every section's level picker already collapse unbuilt levels into one line (`HSK 4 and above · Coming later`). Doing the same on `Change level` (collapsing HSK 5–7–9, or HSK 4–7–9 since `Preview HSK 4` is already on Profile) removes four unplayable cards that dominate the screen.

---

## 3. Per-Screen Proposals

### 1. Listening · Review
- **`behind a tap` (inner scroll or pinned footer) · `do now`:** Keep **`Listen again`** (and `All clips`) visible inside 844 px by pinning the bottom buttons or scrolling the transcript list inside its container. *Changes the drawing:* No (matches the Listening spec and pilot summaries). *Could break:* Nothing.
- **`cut` · `ask the owner`:** Remove the red `3 phrases missed` pill inside the summary card — the score (`0/3`) sits directly above it and the `Missed (3)` filter chip sits directly below it. *Changes the drawing:* Yes. *Could break:* Nothing.
- **Before → after:** Scroll `Y → N` · Text els `24 → 23` · Choices `10 → 10` · Chips `4 → 3`.

### 2. Listening · Player (transcript open)
- **`behind a tap` (inner scroll or pinned footer) · `do now`:** Scroll the expanded transcript lines inside their card so **`Answer questions (3)`** and `Hide transcript` stay visible without scrolling on 390 × 844. *Changes the drawing:* No (already specified in the Listening spec). *Could break:* Nothing.
- **Before → after:** Scroll `Y → N` (Text els `26`, Choices `11`, Chips `0` unchanged).

### 3. Writing · Sentence practice (before & after submit)
- **`cut` · `ask the owner`:** Remove the `Practice` (HSK 2) / `Sentence` (HSK 3) chip at the top of the prompt card; the header (`SENTENCES · HSK N`) and title (`Sentence practice`) already say both. *Changes the drawing:* Yes, and removes the chip from the Writing spec. *Could break:* Nothing.
- **`cut` (after submit) · `do now`:** Hide the drafting checklist (`✓ Uses … · ✓ At least 6 Chinese characters`) once submitted, showing it again only if the learner taps `Edit my sentence`. Both checks had to pass to submit, and hiding them pulls **`Next`** back inside 844 px. *Changes the drawing:* No (drafting view unchanged). *Could break:* Nothing.
- **Before → after (after submit):** Scroll `Y → N` · Text els `17 → 14` · Choices `3 → 3` · Chips `1 → 0`. *(Before submit: Text els `10 → 9`, Chips `1 → 0`, Scroll `N → N`.)*

### 4. Test Me · Hub
- **`behind a tap` · `ask the owner`:** Collapse the 4 skill toggles behind one row (`Skills · All 4 ▾`) by default. Right now, four solid-orange skill toggles plus the active `10` button create five dark-orange blocks competing with **`Start 10-question HSK N quiz`**. *Changes the drawing:* Yes. *Could break:* Learners who pick a subset of skills add one tap; the default 5-minute learner gets a cleaner one-tap start.
- **`reword` (`do now`) or `cut` (`ask the owner`) at HSK 1–2:** Label the `HSK Speaking` tab as muted `Speaking (3+)` at HSK 1–2 (as the Test Me spec already describes), or hide it at HSK 1–2 so beginners do not tap a tab only to hit a "no speaking test" notice. *Changes the drawing:* Muted label follows the spec; hiding changes the 3-tab bar. *Could break:* Nothing.
- **Before → after (skills collapsed):** Text els `24 → 20` · Choices `15 → 12` · Chips `8 → 4` · Scroll `N → N`.

### 5. Account · Change level
- **`merge` · `ask the owner`:** Collapse `HSK 5`, `HSK 6`, and `HSK 7–9` (which have neither lessons nor a preview) into one quiet line `HSK 5 and above · Coming later` — or collapse `HSK 4–7–9` to match Onboarding, since `Preview HSK 4` already lives on Profile. *Changes the drawing:* Yes. *Could break:* Nothing.
- **`cut` & `reword` · `ask the owner`:** Drop the top-right `HSK 2` pill (the highlighted `Current` row right beneath it already shows the level), and replace the `Locked` pill on any `Coming later` row with `Soon` (or drop it) so unbuilt levels do not look like failed exam gates. *Changes the drawing:* Yes. *Could break:* Nothing.
- **Before → after (collapsing HSK 5–7–9 + header pill cut):** Text els `24 → 15` · Choices `7 → 4` · Chips `8 → 3` · Scroll `N → N`.

### 6. Account · Profile
- **`cut` (until HSK Mock ships) · `ask the owner`:** Hide the empty mock bar, `No HSK 3 mock taken yet`, and `Pass ≥ 180` until mocks can be taken. With no mock button on screen, the learner cannot act on it, and reading `HSK 3` right under `CURRENT LEVEL: HSK 2` without explanation is confusing. *Changes the drawing:* Yes, and defers the Account spec's no-mock bar until mocks exist. *Could break:* Nothing; vocabulary started and next-level info stay inside `View breakdown`.
- **`reword` · `do now`:** Shorten `Preview HSK 4 · 2,030 words` to `Preview HSK 4` (as written in the Account spec), avoiding a clash with `996 new words` on the next screen. *Changes the drawing:* No. *Could break:* Nothing.
- **Before → after:** Text els `16 → 14` · Choices `9 → 9` · Chips `0 → 0` · Scroll `N → N`.

### 7. Writing · Choose (Components)
- **`cut` (1-character groups only) · `do now`:** Hide `Pick all` on component groups that contain only one character (`Hand`, `Wood`, `Step` at HSK 2), where it duplicates tapping the tile right below it. *Changes the drawing:* No (multi-character groups stay unchanged). *Could break:* Nothing.
- **Before → after:** Removes 3 redundant buttons across the list; top 844 px unchanged (`33 / 18 / 1`, `Y*`).

### 8. Writing · Review mistakes
- **`cut` · `ask the owner`:** Remove the pink `Mistake` pill from each row — the screen is already titled **Review mistakes**, and each row already shows its due pill (`Today`). Keep `Saved from a test` for characters saved from Test Me. *Changes the drawing:* Yes. *Could break:* Nothing.
- **`reword` · `do now`:** Replace `Characters rated Again or Hard return here until you recall them cleanly.` with plain English (`Characters you missed return here until you write them cleanly from memory.`), matching the Writing hub — Writing has no `Again` or `Hard` buttons for learners to see. *Changes the drawing:* No. *Could break:* Nothing.
- **Before → after:** Text els `14 → 12` · Choices `5 → 5` · Chips `5 → 3` · Scroll `N → N`.

### 9. Writing · Recall
- **`cut` (when 0 characters are completed) · `ask the owner`:** Hide the top-right **`Finish`** pill until at least 1 character has been completed. On a 1-character session (or before finishing character 1), it clashes with disabled **`Finish session`** at the bottom and leads back to Writing without a summary. *Changes the drawing:* Yes on character 1 (stays visible from character 2 onward; nothing else shifts). *Could break:* Nothing; the Back arrow is always present.
- **Before → after (char 1):** Text els `12 → 11` · Choices `9 → 8` · Chips `0 → 0` · Scroll `N → N`.

### 10. Test Me · Quiz results & Account · Preview HSK 4
- **Test Me · Quiz results — `reword` · `do now`:** On word-meaning misses, drop the repeated headword + pinyin at the start of the one-line explanation (`airport.` instead of `机场 (jīchǎng): airport.` right under `机场 jīchǎng · Reading & Vocab`), and pin the bottom buttons when >2 items are missed. *Changes the drawing:* No. *Could break:* Nothing. *(Counts in the 2-miss picture unchanged: `18 / 7 / 1`, `N`.)*
- **Account · Preview HSK 4 — `cut` (when search is empty) · `do now`:** Show `N of 996 shown` only while filtering, since `996 new words` is already printed right above the search box. *Changes the drawing:* No. *Could break:* Nothing.
- **Before → after (Preview, top 844 px unfiltered):** Text els `17 → 16` · Choices `2 → 2` · Chips `0 → 0` · Scroll `Y* → Y*`.

### 11. Screens that are right as they are (no proposal)
- **Home**, **Writing · Hub**, **Writing · Choose (All chars)**, **Writing · Filter sheet**, **Writing · Trace**, **Writing · Session summary** *(excluding items being fixed)*, **Writing · Sentence practice (end)**.
- **Listening · Hub**, **Listening · Player (closed & Exam conditions)**, **Listening · Question (unanswered & answered)**.
- **Test Me · Quick Quiz questions (all 6 layouts)**, **Test Me · Wrong explained**, **Test Me · Retest results** *(excluding pass mark)*.
- **Account · Sign-in**, **Onboarding · Name**, **Onboarding · Level**, **Privacy sheet** *(excluding button)*, **Change-level sheet**, **Credits**, and **Delete dialog**.

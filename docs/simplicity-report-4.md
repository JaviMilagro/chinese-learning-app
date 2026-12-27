# Simplicity Report — Round 4 (Phase 5)

**Scope:** HSK Mock exam, HSK Speaking, Talk To Me, changed Profile, and Home as built in phase 5, reviewed across all 120 captures at 390 px width.
**Perspective:** A beginner at HSK 1 and a learner at HSK 3 opening the app for five minutes a day, and sitting a mock once a month on a 390 × 844 phone.
*(Already being fixed in Talk To Me and left out of proposals: `0:00` and the `Pinyin` button when no talk runs, `Connecting…` during the browser mic prompt, the wording of `could not start`, the day in `opens again at`, a sign that the talk ends soon, and starters staying after a tap.)*

## Overall Verdict

Phase 5 is calm, readable, and faithful to the drawings. Every live mock question screen (Listening, Reading, and Writing across HSK 1–3), the mock intro, the score report, the dialogs, Home, and Talk To Me's launcher, topics, and settings are already right as they are. No internal grammar IDs or exam part codes appear anywhere on screen.

The remaining load comes from four places:
1. **Unpinned actions on long feedback screens:** `Talk To Me · Session feedback` and `HSK Speaking · Feedback` push their main exit buttons (`New talk`, `Practise again`) below 844 px, whereas Mock's report screens already dock their main button.
2. **Oversized review cards in Mock:** `Missed items` fills the first 844 px with three large answer pictures and no prompt text, and `Writing feedback` spends full illustrated cards on `Left blank` sentences while repeating `Estimated` on every card.
3. **Repeated or distracting chrome during speaking:** HSK Speaking prints the active part name three times (including three tab-like pills that cannot be tapped), and Talk To Me brings back an unrelated conversation starter mid-chat after 10 s of silence.
4. **Small wording, contrast, and layout snags:** strikethrough across pinyin tone marks in `Fixes to try`, bare `ESTIMATED` with no score on Speaking feedback, clashing word totals (`504` vs `497`) and `Next level: HSK 4` on an HSK 2 Profile, a 3-line topic title splitting `外卖`, blended headings in `I'm stuck`, an unlabelled `2:49` pause pill, a missing-part gap with no placeholder on HSK 2 Writing 1, and a focus ring on the time-up score card.

---

## 1. Load Table (Worst First)

Counts reflect strictly what is visible in the 390 px pictures (a word/sentence + its pinyin = 1 text element, meaning = 1, each label/button/pill = 1; decorative art excluded; long lists count the top 844 px viewport). **Scroll:** `Y` = main button sits below 844 px; `Y*` = list/chat scrolls while main controls stay visible; `N` = fits in 844 px.

| Rank | Screen | Main action | Text els | Choices | Chips | Scroll | Main load issue |
|---:|---|---|---:|---:|---:|:---:|---|
| 1 | **Talk To Me · Session feedback** *(with / without fixes)* | New talk | 21 / 16 | 4 / 6 | 3 / 4 | `Y` | `New talk` sits far below 844 px (even with 0 fixes); strikethrough cuts across pinyin tone marks |
| 2 | **HSK Speaking · Feedback** *(closed / breakdown open)* | Practise again | 19 / 21 | 7 / 7 | 3 / 2 | `Y` | `Practise again` drops below 844 px when breakdown opens or with >1 fix; bare `ESTIMATED` has no score |
| 3 | **Mock · Writing feedback** *(top 844 px)* | Read; Done | 22 | 4 | 2 | `Y*` | `Left blank` cards keep large pictures (~1,900 px page); `Estimated` repeats on every card |
| 4 | **Mock · Missed items** *(top 844 px)* | Save words; Done | 11 | 6 | 0 | `Y*` | 3 large answer pictures fill 844 px with no question shown until tapped |
| 5 | **Account · Profile** *(closed / breakdown open)* | Take HSK 3 mock | 22 / 29 | 10 / 10 | 0 | `N` / `Y*` | `504 words` clashes with `0 / 497`; `Next level: HSK 4` sits under `CURRENT LEVEL: HSK 2` |
| 6 | **Talk To Me · Live (long talk / I'm stuck open)** | Speak | 14 / 17 | 6 / 5 | 1 | `Y*` | Unrelated starter returns mid-talk after 10 s; `You could say:` blends into English translation |
| 7 | **HSK Speaking · Parts 1–3** *(ready / prep / rec)* | Play / Record / Done | 8–11 | 2–3 | 3–4 | `N` | Part name repeats 3 times; Chinese prompts break mid-phrase (`说一 / 说`, `请 / 说一说`) |
| 8 | **Mock · Writing (component / char paper)** | Pick / Draw & Next | 20 / 15 | 16 / 11 | 1 | `N` | No placeholder marks missing radical beside `马`; wide empty gap above `Clear` |
| 9 | **Mock · Score report (time up)** | Items missed; Done | 18 | 4 | 1 | `N` | Heavy focus ring around score card looks selectable |
| 10 | **Talk To Me · Live (topic header)** | Speak | 8 | 5 | 1 | `N` | Topic title wraps to 3 lines and splits `外卖` |
| 11 | **Mock · Pause before Reading** | Skip wait | 4 | 2 | 1 | `N` | `2:49` pill sits alone at left without saying it is the pause |
| 12 | **Talk To Me · Time used up** *(excl. fixed items)* | Done | 3 | 2 | 0 | `N` | Does not say when talks open again |
| 13 | **Mock · Reading (all 4 types, HSK 1–3)** | Answer & Next | 17–21 | 13–16 | 1 | `N` | **Right as it is** |
| 14 | **Mock · Score report (passed / failed / marking)** | Items missed; Done | 11–18 | 4–5 | 0–1 | `N` | **Right as it is** |
| 15 | **Mock · Writing (char computer & sentence)** | Type & Next | 15–16 | 11–12 | 1 | `N` | **Right as it is** |
| 16 | **Talk To Me · Topics sheet (HSK 3 / HSK 1)** | Tap a topic | 16 / 14 | 8 / 7 | 0 | `Y*` / `N` | **Right as it is** |
| 17 | **Mock · Hub tab (none / under way / marking)** | Start / Continue | 7–15 | 6–9 | 1–3 | `N` | **Right as it is** |
| 18 | **Mock · Intro (HSK 2 / HSK 3 / download)** | Begin Listening | 13 | 4 | 2 | `N` | **Right as it is** |
| 19 | **Home** | Pick a section | 12 | 6 *(1 closed)* | 0 | `N` | **Right as it is** |
| 20 | **Talk To Me · First line + starter (HSK 1 / 3)** | Speak | 11 | 6 | 1 | `N` | **Right as it is** |
| 21 | **Mock · Listening (all 4 types, HSK 1–3)** | Tap answer | 7–10 | 4–7 | 0 | `N` | **Right as it is** |
| 22 | **HSK Speaking · Hub tab (closed / open)** | Practise speaking | 8 / 9 | 5 / 6 | 1 | `N` | **Right as it is** |
| 23 | **Talk To Me · Settings & Level choices** | Change / Close | 8–10 | 5–6 | 4 | `N` | **Right as it is** |
| 24 | **HSK Speaking · Intro & Wait** | Start / Wait | 6 / 2 | 2 / 1 | 0 | `N` | **Right as it is** |
| 25 | **Talk To Me · Start (ready / offline / no server)** | Start talking | 5–6 | 3–4 | 0 | `N` | **Right as it is** |
| 26 | **Talk To Me · Short feedback & Pre-call states** | Try again / New talk | 4–6 | 1–3 | 0 | `N` | **Right as it is** *(excl. fixed items)* |
| 27 | **Mock · Dialogs (Leave / Hand in) & Before Writing** | Confirm / Start | 3–4 | 2 | 0 | `N` | **Right as it is** |

---

## 2. Section-Level Changes

- **Dock the main button on both `ConversationFeedback` screens (`Talk To Me · Session feedback` and `HSK Speaking · Feedback`) — `do now`:**
  Mock's `Score report`, `Missed items`, and `Writing feedback` already dock their bottom button so the learner always has a one-tap exit inside 844 px. Docking **`New talk`** and **`Practise again`** (with the secondary `Back to …` button staying at the end of the scroll, since the top-left `<` arrow already goes back) brings both feedback screens into line with rule 1 without changing the card design.
- **Drop strikethrough on `You said` lines inside shared `ConversationFeedback` — `do now`:**
  Fixes legibility of pinyin tone marks in one place across both Talk To Me and HSK Speaking feedback.

---

## 3. Per-Screen Proposals

### 1. Talk To Me · Session feedback
- **`behind a tap` (docked footer) · `do now`:** Dock **`New talk`** at the bottom of the viewport so the main action stays visible without scrolling on 390 × 844 (keep `Back to Talk To Me` at the end of the scroll). *Changes the drawing:* No (matches Mock's docked footer). *Could break:* Nothing.
- **`reword` (styling) · `do now`:** Remove the red strikethrough over `You said <hanzi> (<pinyin>)`; keep the `You said` prefix and muted red colour so characters and tone marks stay legible. *Changes the drawing:* Minor styling tweak. *Could break:* Nothing.
- **Before → after:** Scroll `Y → N` · Text els `21 → 22` (`New talk` now visible in 844 px) · Choices `4 → 5` · Chips `3 → 3`.

### 2. HSK Speaking · Feedback
- **`behind a tap` (docked footer) · `do now`:** Dock **`Practise again`** at the bottom of the viewport so opening `Part-by-part breakdown` or receiving several fixes/words never pushes it below 844 px. *Changes the drawing:* No. *Could break:* Nothing.
- **`reword` · `ask the owner`:** Replace bare `ESTIMATED` on the top card (which shows no score or band) with `PRACTICE FEEDBACK` or `ESTIMATED · NOT AN OFFICIAL SCORE`, and apply the `You said` strikethrough removal above. *Changes the drawing:* Yes, and updates the Speaking spec's `"Estimated"` eyebrow. *Could break:* Nothing; honesty is improved rather than reduced.
- **Before → after (breakdown open):** Scroll `Y → N` · Text els `21 → 22` (`Practise again` stays visible) · Choices `7 → 8` · Chips `2 → 2`.

### 3. Mock · Writing feedback
- **`cut` (on blank sentences) · `do now`:** Omit the full-width illustration on `Left blank` cards (Sentences 3 & 5) so each blank sentence is a compact one-line card (`Sentence 3 · 安静 — Left blank`). *Changes the drawing:* No (marked cards stay unchanged). *Could break:* Nothing.
- **`reword` · `ask the owner`:** Show `Estimated scores` once under the header and print plain `72 / 100`, `80 / 100`, `68 / 100` on the sentence badges, following rule 4 (say each caveat once). *Changes the drawing:* Yes. *Could break:* Nothing.
- **Before → after:** Cuts ~400 px of vertical scroll on a 5-sentence page with 2 blanks; top 844 px counts unchanged (`22 / 4 / 2`, `Y*`).

### 4. Mock · Missed items
- **`reword` (compact thumbnail) · `do now`** — or **`behind a tap` · `ask the owner`:** Shrink closed picture answers to a small ~56 px thumbnail beside `Question N · part` (`do now`), or hide the picture until opened and show a one-line snippet of what was asked (`ask the owner`, updates the Test Me spec's closed-row rule). *Changes the drawing:* Small thumbnail keeps the spec intact; hiding the picture changes the closed-row spec. *Could break:* Nothing; opened rows stay identical.
- **Before → after (compact thumbnail):** Lets ~7 missed items scan in the first 844 px instead of 3 giant pictures (`Y* → Y*`).

### 5. Account · Profile
- **`reword` · `ask the owner`:** Align `HSK 2 504 words` at the top with `Vocabulary started · 0 / 497` in `View breakdown` (either show the app's card total `497 words` at the top or omit the syllabus word count beside `HSK 2`). *Changes the drawing:* Yes (`504` comes from `levels.json`). *Could break:* Nothing.
- **`reword` · `do now`:** When the learner's current level is below their highest unlocked level (e.g. `CURRENT LEVEL: HSK 2` after passing HSK 2), label the breakdown box `Next to unlock: HSK 4` instead of `Next level: HSK 4` so HSK 3 does not look missing. *Changes the drawing:* No (learners at their highest unlocked level still see `Next level`). *Could break:* Nothing.
- **Before → after (if syllabus count omitted):** Text els `22 → 21` (closed) · Choices `10 → 10` · Chips `0 → 0` · Scroll `N → N`.

### 6. Talk To Me · Live conversation (mid-talk starters, help box, topic header, cap state)
- **`cut` · `ask the owner`:** Show `Or talk about…` starters only before the learner's first spoken turn, not after 10 s of silence mid-conversation (where an unrelated prompt takes a quarter of the screen and `I'm stuck` is already one tap away). *Changes the drawing:* Yes, and changes the Talk To Me spec's 10 s silence rule. *Could break:* Learners who run out of things to say mid-chat can still tap `I'm stuck` or start a new topic.
- **`reword` (styling) · `do now`:** On `I'm stuck` (`Help`), give `You could say:` the same small muted label style as `小雅 just said` with a gap above it so the two halves separate cleanly. *Changes the drawing:* No. *Could break:* Nothing.
- **`reword` · `do now`:** In topic mode, show only the Chinese title (`点菜和外卖`) in the heading and place the English title beside `0:00` on the small line above it so the header stays 1–2 lines and never splits `外卖`. *Changes the drawing:* Minor header tidy. *Could break:* Nothing.
- **`reword` · `do now`:** On `Time used up`, state when talks open again (matching feedback's reset notice). *Changes the drawing:* No. *Could break:* Nothing.
- **Before → after (long talk, mid-talk starter cut):** Text els `14 → 11` · Choices `6 → 5` · Chips `1 → 1` · Scroll `Y* → Y*`.

### 7. HSK Speaking · Parts 1–3
- **`merge` · `ask the owner`:** Avoid repeating the active part name three times (Chinese eyebrow, English title, and active purple pill chip) when the three pills are not tappable: either keep `HSK 3 Speaking` as the header title so the stepper names the parts once, or replace the three labelled pills with a compact 3-step bar. *Changes the drawing:* Yes. *Could break:* Nothing; `1 of 8` / `1 of 5` / `1 of 2` stays in the header.
- **`reword` (layout) · `do now`:** Keep Chinese clauses intact when wrapping Part 2 (`请看这张照片，/ 说一说你看到了什么。`) and Part 3 (`…为什么？/ 请说一说…`) so phrases do not split mid-word. *Changes the drawing:* No. *Could break:* Nothing.
- **Before → after (compact step bar):** Text els `8–11 → 5–8` · Choices `2–3 → 2–3` · Chips `3–4 → 0–1` · Scroll `N → N`.

### 8. Small Mock visual fixes (`Pause`, `Writing 1–2`, `Score report time-up`)
- **Mock · Pause before Reading — `reword` · `do now`:** Label the countdown `Pause · 2:49` and centre it over `Skip wait` so it clearly names the pause rather than Reading's timer. *Changes the drawing:* No. *Could break:* Nothing.
- **Mock · Writing 1 (component) & Writing 2 (paper) — `reword` (layout) · `do now`:** Add a faint dashed placeholder box beside `马` where the missing component belongs, and tighten the empty vertical band between the writing box and `Clear`. *Changes the drawing:* No. *Could break:* Nothing.
- **Mock · Score report (time up) — `cut` (focus ring) · `do now`:** Use `:focus-visible` rather than `:focus` on the programmatically focused score card so screen-reader focus stays intact without painting a thick selectable border. *Changes the drawing:* No. *Could break:* Nothing (a11y focus preserved).
- **Before → after:** Counts unchanged (`4 / 2 / 1`, `20 / 16 / 1`, `15 / 11 / 1`, `18 / 4 / 1`; all `N`).

### 9. Screens that are right as they are (no proposal)
- **Home**, **Mock · Hub tab (all 3 states)**, **Mock · Intro (HSK 2, HSK 3, download)**, **Mock · Listening (all 4 types, HSK 1–3)**, **Mock · Reading (all 4 types, HSK 1–3)**, **Mock · Writing (char computer & sentence)**, **Mock · Before Writing**, **Mock · Leave & Hand-in dialogs**, **Mock · Score report (passed, failed, marked, marking)**.
- **HSK Speaking · Hub tab (closed & open)**, **HSK Speaking · Intro**, **HSK Speaking · Wait**.
- **Talk To Me · Start (ready, offline, no server)**, **Topics sheet**, **Settings & Level choices**, **First line + starter (HSK 1 & HSK 3)**, **Tips, Muted, Speaking, Pinyin off**, **Short feedback states & Pre-call screens** *(excluding items already being fixed)*.

---

## 4. Judgement on "What looks wrong to me" Notes

*(Excluding the five Talk To Me notes already being fixed: last-minute sign, `0:00`/Pinyin with no talk, `Connecting` during mic prompt, `could not start` wording, and the day in `opens again at`.)*

- **Speaking feedback bare `ESTIMATED`:** Agree — there is no score on the card, so reword (`ask the owner`).
- **Speaking Part 2–3 mid-phrase Chinese line breaks:** Agree — break at punctuation so `说一说` and `请说一说` stay whole (`do now`).
- **Speaking Part 2 `照片` with a drawing:** Agree (minor) — `图片` matches v1 illustrations, though `照片` is official exam text (`ask the owner`).
- **Speaking Parts 1–3 part name repeated 3 times:** Agree — merge header and stepper so the active part is named once (`ask the owner`).
- **Profile `504 words` vs `0 / 497`:** Agree — two different HSK 2 totals on one card look contradictory (`ask the owner`).
- **Profile `Next level: HSK 4` under `HSK 2`:** Agree — reword to `Next to unlock: HSK 4` when below highest unlocked level (`do now`).
- **Mock HSK 2 Writing 1 empty space beside `马`:** Agree — add a faint dashed box to mark the missing part's position (`do now`).
- **Mock Writing char empty band above `Clear`:** Agree (minor) — tighten the margin so `Clear` sits closer to the box (`do now`).
- **Mock Pause `2:49` alone at left:** Agree — label it `Pause · 2:49` and centre it above `Skip wait` (`do now`).
- **Mock Missed items giant pictures, no prompt:** Agree — shrink closed thumbnails (`do now`) or move pictures behind the tap with a prompt snippet (`ask the owner`).
- **Mock Writing feedback long page / blank cards:** Agree — collapse `Left blank` cards by dropping their large image (`do now`).
- **Mock Time-up score card focus ring:** Agree — switch programmatic card focus to `:focus-visible` (`do now`).
- **Talk To Me mid-talk starter after 10 s silence:** Agree — show starters only before the learner's first turn (`ask the owner`).
- **Talk To Me 3-line topic title splitting `外卖`:** Agree — keep Chinese in the title and English in the small top line (`do now`).
- **Talk To Me `time used up` missing reset time:** Agree — add when talks open again (`do now`); warning before tapping needs a status check (`ask the owner`).
- **Talk To Me feedback buttons below 844 px:** Agree — dock `New talk` at the bottom like Mock's reports (`do now`).
- **Talk To Me `辣` (HSK 4) pre-ticked for HSK 3:** Disagree — saving a practical `N+1` word from the learner's own chat, clearly badged `HSK 4`, is intentional and one tap unticks it.
- **Talk To Me `You said` strikethrough across pinyin:** Agree — drop strikethrough so tone marks stay readable (`do now`).
- **Talk To Me `I'm stuck` headings same weight:** Agree — style `You could say:` like `小雅 just said` with spacing above (`do now`).

# Simplicity Report — Round 2 (Pilot)

**Scope:** Home and the Vocabulary section as built in the pilot, reviewed from the 390 px screens at HSK 1 and HSK 3 (25 pictures in total).
**Perspective:** A beginner at HSK 1 and a learner at HSK 3 opening the app for five minutes a day on a 390 × 844 phone.

## Overall Verdict

The pilot is much cleaner than the Round 1 prototypes. There are no internal grammar IDs, no exam codes, no repeated caveats, and no duplicate Saved banner on Today. Five of the screens are already right as they are: **Home**, **Vocabulary · Today**, **Vocabulary · Browse (HSK 1)**, **Word quiz**, and **Word quiz (answered)**.

The remaining load comes from three clear places:
1. **Long end-of-session lists hide the main button** on **Quiz results**, **Review summary**, and **Learn summary**, forcing a scroll on a 390 × 844 phone.
2. **Repeated information on single-character words** on **Learn** and **Review · Back**.
3. **Extra chrome on Saved and HSK 3 Browse** (a permanent explainer box and badge stack on Saved; two active blue chips crowding out topics on HSK 3 Browse).

---

## 1. Load Table (Worst First)

Counts reflect strictly what is visible in the 390 px pictures (each word row's hanzi + pinyin counts as 1 text element, its meaning as 1, and each tag/pill or button as 1). **Scroll** is `Y` when the main button sits below 844 px, `Y*` when a long list scrolls while the top controls fit, and `N` when everything fits in 844 px.

| Rank | Screen | Main action | Text els (HSK 1 / HSK 3) | Choices (HSK 1 / HSK 3) | Chips (HSK 1 / HSK 3) | Scroll | Main load issue |
|---:|---|---|---:|---:|---:|:---:|---|
| 1 | **Quiz results** | Review these | 46 / 40 | 16 / 14 | 0 / 0 | `Y` | 10–12 missed rows push all 3 action buttons far below 844 px |
| 2 | **Review summary** *(picture has breakdown open)* | Back to Vocabulary | 39 / 39 *(35 closed)* | 4 / 4 | 9 / 9 | `Y` | 9 reviewed rows push both bottom buttons far below 844 px |
| 3 | **Vocabulary · Saved** | Learn 3 saved words | 27 / 27 | 15 / 15 | 13 / 13 | `N` | Permanent explainer box + 3 filter chips + 3 badges on every row |
| 4 | **Vocabulary · Browse** *(top 844 px shown)* | Pick or search a word | 34 / 34 | 24 / 24 | 12 / 12 | `Y*` | At HSK 3, two level chips sit beside topics and push HSK 3 topics off-screen |
| 5 | **Learn summary** | Back to Vocabulary | 24 / 24 | 3 / 3 | 5 / 5 | `Y` | 2 summary tiles (one showing `0`) repeat the row pills and push buttons below 844 px |
| 6 | **Review · Back** | Rate recall (4 buttons) | 21 / 21 | 9 / 9 | 0 / 0 | `N` | Single-character breakdown echoes the card above; `End session` shown on card 1 |
| 7 | **Learn (open)** | Add to review | 18 / 17 | 7 / 7 | 0 / 0 | `N` | On 1-character words (HSK 3), opening `Character meanings` repeats the word above |
| 8 | **Learn (closed)** | Add to review | 16 / 16 | 7 / 7 | 0 / 0 | `N` | Shows `Character meanings` toggle even on 1-character words |
| 9 | **Review · Front** | Show answer | 7 / 7 | 5 / 5 | 0 / 0 | `N` | `End session & view summary` shown on card 1 before anything is rated |
| 10 | **Vocabulary · Today** | Start review | 26 / 26 | 8 / 8 | 2 / 2 | `N` | **Right as it is** |
| 11 | **Word quiz (answered)** | Next | 19 / 19 | 6 / 6 | 1 / 1 | `N` | **Right as it is** |
| 12 | **Word quiz** | Pick an answer | 13 / 13 | 8 / 8 | 1 / 1 | `N` | **Right as it is** |
| 13 | **Home** | Open Vocabulary | 15 | 2 *(4 closed)* | 0 | `N` | **Right as it is** |

---

## 2. Section-Level Changes

- **Keep the main button visible without scrolling on all three summary screens (`Quiz results`, `Review summary`, `Learn summary`) — `ask the owner`:**
  In the owner's drawings, those three screens kept the bottom action buttons inside 844 px while the word list scrolled. In the built app, the whole page stretches to fit all 5–12 rows (and up to 20 after a full review), pushing `Review these` and `Back to Vocabulary` off-screen. Pinning the primary button at the bottom (as `Saved` already does), scrolling the word card inside the viewport, or placing the action buttons directly below the completion card restores one-screen access to the main action.
- **Stop breaking down single-character words (`Learn` and `Review · Back`) — `do now`:**
  Single-character words are common in HSK 1–3 (`的`, `得`, `中`). Applying one rule across both screens — show character meanings only when a word has 2 or more characters — removes a useless tap on `Learn` and a duplicate grey line on `Review · Back` without altering multi-character cards.

---

## 3. Per-Screen Proposals

### 1. Quiz results
- **`behind a tap` (or move above list / pin footer) · `ask the owner`:** Keep **`Review these`** (and `Play again` / `Done`) visible without scrolling on 390 × 844 by either placing the buttons right under the score card above `MISSED WORDS`, pinning the primary action at the bottom like `Saved`, or keeping the missed-words card scrollable inside 844 px as originally drawn. *Changes the drawing:* placing buttons above the list changes the vertical order; pinning or inner-scrolling matches the drawing's intent. *Could break:* Nothing functional; learners still see and can listen to every missed word.
- **Before → after (HSK 1 / HSK 3):** Scroll to main action `Y → N` (counts unchanged: Text els `46/40`, Choices `16/14`, Chips `0/0`).

### 2. Review summary
- **`behind a tap` (or move above list / pin footer) · `ask the owner`:** Keep **`Back to Vocabulary`** visible without scrolling on 390 × 844 using the same summary-screen pattern as `Quiz results`. (Note: `Rating breakdown` is shown expanded in the picture, and already starts collapsed in the app — keep it collapsed by default.) *Changes the drawing:* if buttons move above the list. *Could break:* Nothing functional.
- **`reword` · `do now`:** Drop `· 0 due tomorrow` from the subtitle when zero words are due tomorrow (`9 HSK 1 words reviewed` instead of `9 HSK 1 words reviewed · 0 due tomorrow`). Keep `· N due tomorrow` when `N > 0`. *Changes the drawing:* No. *Could break:* Nothing.
- **Before → after (HSK 1 / HSK 3):** Scroll to main action `Y → N`; Text els `39 → 39` (`35` when breakdown starts closed); Choices `4 → 4`; Chips `9 → 9`.

### 3. Vocabulary · Saved
- **`cut` · `ask the owner`:** Remove the permanent `SAVED FROM TALK TO ME & TEST ME` white box at the top (`Saved words keep their own HSK badge, even above HSK 1, and start as new words.`). Every word row already shows its HSK level, source, and status, and the sentence reads like a spec rule rather than something to act on. *Changes the drawing:* Yes (the box was drawn on Saved). *Could break:* First-time learners won't read the rule before saving a higher-level word, though the highlighted above-level HSK badge already signals it visually.
- **`cut` (when redundant) · `ask the owner`:** Show the source filter row (`All / Talk To Me / Test Me`) only when saved words come from more than one source, and show a row's `HSK N` badge only when the word's level differs from the active level (matching `Browse`). Today, `Test Me (0)` is empty and every row repeats the current level (`HSK 1` on HSK 1, `HSK 3` on HSK 3). *Changes the drawing:* Yes, and adjusts the vocabulary spec's note that every saved word keeps its HSK badge. *Could break:* Learners looking for a Talk To Me / Test Me split before both sections exist will simply see their saved list directly.
- **Before → after (HSK 1 & HSK 3):** Text els `27 → 19` · Choices `15 → 12` · Chips `13 → 7` (from 13 down to `Saved 3` badge + 3 source tags + 3 status tags) · Scroll `N → N`.

### 4. Vocabulary · Browse
- **HSK 1:** **Right as it is.** Clean search bar, visible topics, and uncluttered rows. No proposal.
- **HSK 3 — `merge` · `ask the owner`:** Replace the two level chips (`HSK 1–3` and `HSK 3 only`) with **one** toggle chip: `HSK 3 only` (off by default, since the subhead directly below already says `HSK 1–3 · ALL TOPICS`). Right now two dark-blue chips appear active at once in the same row (`HSK 1–3` and `All topics`) and push all HSK 3 topics off-screen to the right. *Changes the drawing:* Yes (the drawing had two scope chips, though the vocabulary spec itself describes "a chip" narrowing to `HSK N only`). *Could break:* Nothing; tapping `HSK 3 only` toggles back to `HSK 1–3`.
- **Before → after (HSK 3 visible frame):** Text els `34 → 33` · Choices `24 → 23` · Chips `12 → 11` (and brings `Daily Life` onto the screen) · Scroll `Y* → Y*`.

### 5. Learn summary
- **`merge` · `ask the owner`:** Replace the two count boxes (`0 Added to review` and `5 Already know · In 4 days`) with one calm subtitle line matching `Review summary` (for example, `5 words added · due in 4 days` or `5 words added · 3 tomorrow, 2 in 4 days`). Every word row right below already displays its own `In 4 days` / `Tomorrow` pill, and showing a `0` box adds visual weight while pushing the action buttons below 844 px. *Changes the drawing:* Yes. *Could break:* Nothing; both counts stay clear in one line and the buttons pull back into view on a 5-word set.
- **Before → after (HSK 1 & HSK 3):** Text els `24 → 22` · Choices `3 → 3` · Chips `5 → 5` · Scroll `Y → N`.

### 6. Review · Back
- **`cut` (1-character words only) · `do now`:** Hide the grey breakdown line (`的 (de) possessive particle · single-character particle` / `得 (děi) must, have to · single-character verb`) on single-character words, because it repeats the character, pinyin, meaning, and part of speech already printed right above it. Keep it on 2+ character words. *Changes the drawing:* No (multi-character cards stay unchanged). *Could break:* Nothing.
- **`cut` (before first rating) · `do now`:** Hide `End session & view summary` until at least one card has been rated (same as `Review · Front`). On card `1 / 9`, tapping it skips the summary and goes straight back to Vocabulary, duplicating the top-left Back button. *Changes the drawing:* No (appears as soon as a summary exists). *Could break:* Nothing; Back `<` is always available.
- **Before → after (1-char card 1, HSK 1 & HSK 3):** Text els `21 → 19` · Choices `9 → 8` · Chips `0 → 0` · Scroll `N → N`.

### 7. Learn & Learn (Character meanings open)
- **`cut` (1-character words only) · `do now`:** Hide the `Character meanings` disclosure row on single-character words (such as `中` at HSK 3). Opening it shows one tile (`中 zhōng middle`) that simply echoes the word card above it. Keep it collapsed by default on 2+ character words (such as `时间` at HSK 1), where the breakdown is genuinely useful. *Changes the drawing:* No (multi-character cards stay unchanged). *Could break:* Nothing; passive character recognition tracking already counts started words regardless of whether the panel opens.
- **Before → after (1-char HSK 3 card):** Text els `16 → 15` (closed) / `17 → 15` (no empty open state) · Choices `7 → 6` · Chips `0 → 0` · Scroll `N → N`.
- **HSK 1 (`时间`, 2 characters):** **Right as it is.**

### 8. Review · Front
- **`cut` (before first rating) · `do now`:** Hide `End session & view summary` on card 1 when zero cards have been rated. Tapping it cannot show a summary yet and only repeats the Back arrow. Everything else on `Review · Front` is calm and right as it is. *Changes the drawing:* No (shown from card 2 onward). *Could break:* Nothing.
- **Before → after (card 1, HSK 1 & HSK 3):** Text els `7 → 6` · Choices `5 → 4` · Chips `0 → 0` · Scroll `N → N`.

### 9. Screens that are right as they are (no proposal)
- **Home:** Clean 1-tap path to Vocabulary, 0 chips, 0 scroll; `Coming soon` is honest while the other sections are unbuilt.
- **Vocabulary · Today:** `Start review` sits prominently near the top with 0 scroll, clear daily words, quiz link, and quiet word-list progress at the foot.
- **Word quiz:** Fast 4-choice layout with 0 scroll and light inline direction/pinyin toggles instead of a pre-start gate.
- **Word quiz (answered):** Fits cleanly in 844 px with clear `✓ Correct` / `✗ Wrong` feedback, audio replay, and `Next` in reach.

---

## 4. Coordinator's decisions (26 December 2026)

- **Done in the pilot:** the buttons of the three summaries stay in view on a phone, as drawn; words of one character show no breakdown; `0 due tomorrow` goes.
- **Not done:** hiding `End session & view summary` on the first card. It was drawn there, and `Show answer` would move between the first card and the second.
- **For the owner:** the box and the filters on Saved, the two level chips on Browse, and the two tiles on the Learn summary. They were drawn that way, so they stay until the owner says otherwise.

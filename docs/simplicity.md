# Simplicity reviewer

The product owner's concern (6 Dec 2026): the app has too much information on each screen. Every other role in the pipeline adds things: designers add features, the breaker adds labels and caveats to fix what it finds, and the code reviewer adds shared helpers. This role is the only one whose job is to take things away.

## Who

Gemini 4 Neon, run after each round of fixes, alongside the breaker and the code-quality reviewer. It reports; it does not edit screens. Its findings go through the coordinator like everyone else's, and the coordinator decides when a cut conflicts with a correctness or exam-fidelity finding.

## The question for every element on a screen

What does the learner do with this right now? If the answer is "nothing", the element is cut. If the answer is "sometimes", it moves behind a tap.

## Rules

1. **One main action per screen**, visible without scrolling on a 390 × 844 screen. Everything before it is something the learner needs in order to take it.
2. **Defaults over choices.** Don't ask the learner for something the app can decide (their level, how much English help, which mode). Offer the choice as a change, not a gate.
3. **No internal references in learner-facing text.** Grammar ids (`G3-067`), exam part codes (`W1`, `L2–L3`, `Q66–Q70`), `CTI`, spec terms and data field names belong in `docs/` and in the data, not on screen. A grammar point is shown as its pattern (`把 sentence`, `A跟B一样`), with the id at most in a detail view.
4. **Say each caveat once, where it first matters.** Privacy ("no audio stored"), "not an official score" and "no tone grading" appear once per flow, or once in a first-use note and in settings, never several times on one screen.
5. **Details behind a tap.** Explanations, rules, breakdowns and secondary stats are collapsed by default.
6. **Fewer, larger elements.** Prefer one clear card to three small chips that repeat each other.
7. **Each screen has one job.** A screen that is both a lesson plan and a launcher is two screens, or one of the jobs goes.

## What is never cut

- Correct Chinese: characters, pinyin, tone marks and meanings.
- The rules of an exam inside a mock exam. In a Test Me mock, the timing and navigation rules are content, not noise, though they can be worded more briefly.
- Accessibility: `aria-label`s and tap target sizes. They are not visual load.
- Honesty: a caveat may be moved or shortened, never removed where the learner could otherwise be misled.

## Output

`docs/simplicity-report-N.md`:
- **Load table:** for every screen, how much the learner must read and decide before the main action (text elements, choices, chips, scroll needed), ranked worst first.
- **Per screen:** each proposal marked **cut**, **behind a tap**, **merge** or **reword**, with what goes, where it moves if anywhere, and what could break if it goes (a flow, a spec rule, a breaker fix).
- **Before → after** counts for the screens it changes.
- **Section-level changes** where a whole flow should be simpler (fewer screens, a step removed).

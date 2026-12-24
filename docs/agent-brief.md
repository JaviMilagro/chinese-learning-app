# Brief for section design agents

Read this whole file before you start. It applies to every section agent.

## The app

A mobile app (390 x 844 screens) to learn Chinese at any HSK level. The user picks their level on first launch and every section adapts to it. The app's UI language is English; Chinese always appears with pinyin (tone marks, never tone numbers) and an English meaning where it helps a learner.

Home (`design/Main.dc.html`) has five entries: Writing (top left), Vocabulary (top right), Listening (bottom left), Test Me (bottom right) and Talk To Me (the round button in the centre).

## What you produce

1. Screen designs as Design Canvas files in `design/`, named `<Section><Screen>.dc.html` (for example `VocabularyHome.dc.html`, `VocabularyCard.dc.html`). Your section's entry screen is `<Section>.dc.html` (for example `Vocabulary.dc.html`).
2. A spec at `docs/<section>.md` (lower case, e.g. `docs/vocabulary.md`): what the section is for, the learning method behind it and why, every screen and how they link, the data each screen needs (fields, where it comes from), how it adapts to HSK level, edge cases (empty state, first use, wrong answers, no network, very long words), and open questions for the product owner.

Aim for 3 to 5 screens: the entry screen, the core exercise screen(s), and a results or summary screen. Do fewer, better screens rather than many shallow ones.

## Design Canvas file format (follow it exactly)

Study `design/Main.dc.html`, `design/Writing.dc.html`, `design/WritingTrace.dc.html` and `design/WritingRecall.dc.html` before writing anything, and copy their structure:

- `<!doctype html>`, `<html lang="en">`, `<head>` with `<meta charset="utf-8">`, a `<title>`, and `<script src="./support.js"></script>`.
- `<body><x-dc> ... </x-dc>` holding the markup. Fonts and global CSS go inside `<helmet>` at the top of `<x-dc>`.
- One root `<div>` that is exactly `width: 390px; height: 844px; box-sizing: border-box`.
- Inline styles on elements. Logic, if any, goes in `<script type="text/x-dc" data-dc-script data-props='{"$preview":{"width":390,"height":844}}'>` with `class Component extends DCLogic { ... renderVals() { return {...}; } }`. Template values use `{{name}}`; lists use `<sc-for list="{{items}}" as="it">`. Event handlers are `onClick="{{handler}}"` bound to functions returned from `renderVals()`.
- Links between screens are plain `<a href="OtherScreen.dc.html">`. Back buttons link to the previous screen; your entry screen's back button links to `Main.dc.html`.
- Do not use `/_blob/...` URLs (you cannot create blobs). Put sample data inline in the component.

## Visual language (match the existing screens)

- Fonts: Space Grotesk (titles), Inter (body), Noto Sans SC (Chinese UI), Ma Shan Zheng (decorative large characters).
- Text `#2A2640`, secondary `#6B6680`, page background `#F6F5FB`, white cards with large radii (22-28px) and soft coloured shadows.
- Each section keeps the colour of its Home tile:
  - Writing: purple `#6A5AE0` (text `#5B4FD9`), gradient `#F4F0FF -> #E4DCFF`
  - Vocabulary: blue `#2F7CC4` (text `#1E5C99`), gradient `#EAF6FF -> #CFE6FA`
  - Listening: green `#1F9E80` (text `#146E58`), gradient `#EFFBF6 -> #CFF3E6`
  - Test Me: orange `#E07A4B` (text `#A8451B`), gradient `#FFF2EA -> #FFD9C6`
  - Talk To Me: purple/blue neural-orb style of the centre button in `Main.dc.html`
- Secondary text sits on white, on the page colour or on the light end of a gradient, never on its dark end.
- Header pattern: 44px round white back button on the left, section label and progress bar (see `WritingTrace.dc.html`).
- Tap targets at least 44px. Every icon-only button has an `aria-label`. Contrast must stay readable.

## Content rules

- Chinese content must be correct: characters, pinyin with tone marks, English meanings, HSK level. Use real HSK words at the level you claim. If you are not sure of something, say so in the spec's open questions instead of guessing.
- Simplified characters by default.

## Audio / text-to-speech (important)

Audio will come from the product owner's ElevenLabs account. You do NOT generate audio and you do NOT call any TTS service. Design the audio controls (play, replay, slow speed, etc.) as UI only, and in your spec add a section "Audio needs" listing exactly what audio the section requires: which text gets spoken, voice type (e.g. native Mandarin female, natural speed), speed variants, and whether it is pre-generated or real-time. Stop there for audio.

## Boundaries

- Only create or edit files for your own section: `design/<Section>*.dc.html` and `docs/<section>.md`.
- Do NOT edit `design/Main.dc.html`, `design/canvas.json`, `README.md`, other sections' files, or anything under `data/`. The coordinator wires your screens into Home and the canvas after review.
- Do not run git commands.
- Do not install packages or start servers.

## When you finish

Reply with: the list of files you created, a one-paragraph summary of the section's design, the audio needs, and anything you were unsure about.

"""Shared units for the design prototypes (docs/code-standards.md §6): the pass-rule and score-tone
block, and the session handoff (readSession / writeSession / watchSession) that carries a pick from
one screen to the next.

Design Canvas files have no imports, so each screen carries a byte-identical copy of the units it
calls. This file is the master copy of the cross-section units; scripts/units/<section>.js holds
each section's own shared data (see below). After editing a unit, run:

    python3 scripts/passrule.py design/*.dc.html          # re-sync every screen
    python3 scripts/passrule.py --check design/*.dc.html  # fail if any copy has drifted

A screen gets only the units it calls (function units are matched as calls, name(...), so a local
variable with the same name is not a call), plus the units those units call. The block goes at the
top of the script, because tables like EXAM_PASS can be read by top-level code before the component.
"""

import functools
import glob
import os
import re
import sys

from console import utf8_output

UNITS = [
    (
        "EXAM_PASS",
        "// Pass rule per level (docs/test-me.md §7): official pass at HSK 1–4, app benchmark at HSK 5–6, band only at HSK 7–9.\nvar EXAM_PASS = {\n  1: { maxScore: 200, passScore: 120, official: true },\n  2: { maxScore: 300, passScore: 180, official: true },\n  3: { maxScore: 300, passScore: 180, official: true },\n  4: { maxScore: 300, passScore: 180, official: true },\n  5: { maxScore: 300, passScore: 180, official: false },\n  6: { maxScore: 300, passScore: 180, official: false },\n  7: { maxScore: null, passScore: null, official: false }\n};\n",  # noqa: E501 - JavaScript
    ),
    ("TONE_PASS", "var TONE_PASS = { bar: '#2FA36B', text: '#1F7A55', bg: '#E3F4EB' };\n"),
    ("TONE_BELOW", "var TONE_BELOW = { bar: '#E07A4B', text: '#A8451B', bg: '#FFF0E6' };\n"),
    ("TONE_NEUTRAL", "var TONE_NEUTRAL = { bar: '#8E88A8', text: '#57526B', bg: '#F3EFF7' };\n"),
    (
        "passPctOf",
        """// Pass line as a percentage, or null when the level has no pass line (HSK 7–9 shows bands).
function passPctOf(maxScore, passScore) {
  return maxScore && passScore ? Math.round((passScore / maxScore) * 100) : null;
}
""",  # noqa: E501 - JavaScript
    ),
    (
        "scoreTone",
        """// Colour of a score against the pass line; neutral when there is no pass line.
function scoreTone(pct, passPct) {
  if (passPct === null) return TONE_NEUTRAL;
  return pct >= passPct ? TONE_PASS : TONE_BELOW;
}
""",
    ),
    (
        "passRuleWords",
        """// Words for a score against the level's rule: official pass (HSK 1–4), app benchmark (HSK 5–6) or band only (HSK 7–9).
// value goes next to label ("App benchmark · 180 / 300 (no official pass)"); short is the compact form ("Benchmark ≥ 180").
function passRuleWords(bp) {
  if (!bp.passScore) return { label: 'Result', value: 'Band only', short: 'Band only', target: '', met: 'Band estimate', tone: TONE_NEUTRAL };
  var line = bp.passScore + ' / ' + bp.maxScore;
  return bp.official
    ? { label: 'Pass mark', value: line, short: 'Pass ≥ ' + bp.passScore, target: 'pass', met: 'Passed', tone: TONE_PASS }
    : { label: 'App benchmark', value: line + ' (no official pass)', short: 'Benchmark ≥ ' + bp.passScore, target: 'benchmark', met: 'Benchmark met', tone: TONE_PASS };
}
""",  # noqa: E501 - JavaScript
    ),
    (
        "hasPassed",
        """function hasPassed(bp, total) {
  return !!bp.passScore && total >= bp.passScore;
}
""",
    ),
    (
        "gapText",
        """function gapText(bp, total) {
  var w = passRuleWords(bp);
  if (!bp.passScore || hasPassed(bp, total)) return w.met;
  var gap = bp.passScore - total;
  return gap + (gap === 1 ? ' pt' : ' pts') + ' to ' + w.target;
}
""",
    ),
    (
        "resultTone",
        """// Colour of a total against the rule, decided on the exact score (179/300 is below 180 even though it rounds to 60%).
function resultTone(bp, total) {
  if (!bp.passScore) return TONE_NEUTRAL;
  return hasPassed(bp, total) ? TONE_PASS : TONE_BELOW;
}
""",  # noqa: E501 - JavaScript
    ),
    (
        "scoreOutOf",
        """function scoreOutOf(bp, total) {
  return bp.maxScore ? (total + ' / ' + bp.maxScore) : 'Band';
}
""",
    ),
    (
        "unlockRule",
        """// One unlock sentence. HSK 5–6 have no official pass line: the app uses 180 / 300 as its own unlock benchmark.
function unlockRule(bp, label, nextLabel) {
  if (!bp.passScore) return 'Take the ' + label + ' mock to unlock ' + nextLabel;
  return 'Score ' + bp.passScore + ' / ' + bp.maxScore + ' on the ' + label + ' mock' + (bp.official ? '' : ' (app benchmark)') + ' to unlock ' + nextLabel;
}
""",  # noqa: E501 - JavaScript
    ),
    (
        "lockHint",
        """// What a locked level says: the next one gives the unlock sentence; levels further up say which level opens them.
function lockHint(level, highest, levels) {
  var labelOf = function (id) {
    var l = levels.find(function (x) { return x.level === id; });
    if (!l) throw new Error('Unknown HSK level: ' + id);
    return l.label;
  };
  if (level !== highest + 1) return 'Unlocks after ' + labelOf(level - 1);
  return unlockRule(EXAM_PASS[highest], labelOf(highest), labelOf(level));
}
""",  # noqa: E501 - JavaScript
    ),
    (
        "headlineScore",
        """// The headline number of an attempt: the total, or at HSK 7–9 (no total) the mean section score out of 100.
function headlineScore(bp, sections) {
  var total = sections.reduce(function (sum, s) { return sum + s.score; }, 0);
  return bp.maxScore ? total : Math.round(total / sections.length);
}
""",  # noqa: E501 - JavaScript
    ),
    (
        "LEVELS",
        """// HSK levels (level 7 is the combined HSK 7–9 paper) with their cumulative word counts (docs/hsk-curriculum.md).
var LEVELS = [
  { level: 1, label: 'HSK 1', words: 300 },
  { level: 2, label: 'HSK 2', words: 500 },
  { level: 3, label: 'HSK 3', words: 1000 },
  { level: 4, label: 'HSK 4', words: 2000 },
  { level: 5, label: 'HSK 5', words: 3600 },
  { level: 6, label: 'HSK 6', words: 5400 },
  { level: 7, label: 'HSK 7–9', words: 11000 }
];
""",  # noqa: E501 - JavaScript
    ),
    (
        "HIGHEST_UNLOCKED",
        """// The highest level a passed mock has unlocked. Session fixture: no screen of the prototype passes a mock, and the
// prototype has content for HSK 1–3 only.
var HIGHEST_UNLOCKED = 3;
""",  # noqa: E501 - JavaScript
    ),
    (
        "profileLevelFrom",
        """// The learner's level as handed over in profile.level by OnboardingLevel (any level 1..7) or ProfileLevels (a switch
// within the unlocked levels). Anything else means the fixture level, HSK 3.
function profileLevelFrom(v) {
  return typeof v === 'number' && findLevel(v) ? v : 3;
}
""",  # noqa: E501 - JavaScript
    ),
    (
        "profileOpenLevel",
        """// The level the sections open on for a handed-over profile level: the learner's level capped at the highest unlocked
// level (the prototype has content for HSK 1–3 only, so an onboarding pick of HSK 4+ opens them at HSK 3).
function profileOpenLevel(v) {
  return Math.min(profileLevelFrom(v), HIGHEST_UNLOCKED);
}
""",  # noqa: E501 - JavaScript
    ),
    (
        "PROFILE_LEVEL",
        """// The level every section opens on: the learner's app-wide level (profile.level, see writeProfileLevel), capped.
var PROFILE_LEVEL = profileOpenLevel(readSession('profile.level'));
""",  # noqa: E501 - JavaScript
    ),
    (
        "writeProfileLevel",
        """// The learner's level is app-wide: every level pick (OnboardingLevel, ProfileLevels and the level menu of each section
// hub) comes here, and it is the only writer of the section level keys (passrule.py --check enforces it). Each key gets
// the capped level, so every open screen follows it and stays on it until the learner picks another. When the level
// changes, the picks that name one level's content are cleared afterwards (clip, attempt, transcript stage, character,
// writing queue, word, quiz result, review, quiz skills, Talk To Me topic), so no screen keeps the old level's item.
function writeProfileLevel(level) {
  var open = Math.min(level, HIGHEST_UNLOCKED);
  var changed = open !== profileOpenLevel(readSession('profile.level'));
  var session = readSession('talkToMe.session');
  writeSession('profile.level', level);
  SECTION_LEVEL_KEYS.forEach(function (k) { writeSession(k, open); });
  if (changed) {
    ['listening.clip', 'listening.attempt', 'listening.transcriptStage', 'writing.char', 'writing.queue', 'vocabulary.word',
      'vocabulary.quizResult', 'vocabulary.reviewSession', 'vocabulary.reviewFocus', 'testMe.skills'].forEach(function (k) { writeSession(k, null); });
  }
  // The topic is kept when the same level is picked again (a conversation may be open), and dropped on a change.
  if (changed || !session || session.level !== open) writeSession('talkToMe.session', { level: open, topic: null });
}
""",  # noqa: E501 - JavaScript
    ),
    (
        "SECTION_LEVEL_KEYS",
        """// The section level keys, all written only by writeProfileLevel.
var SECTION_LEVEL_KEYS = ['listening.level', 'vocabulary.level', 'writing.level', 'testMe.level'];
""",
    ),
    (
        "levelById",
        """function levelById(id) {
  var hit = LEVELS.find(function (l) { return l.level === id; });
  if (!hit) throw new Error('Unknown HSK level: ' + id);
  return hit;
}
""",
    ),
    (
        "levelRangeLabel",
        """// The label of HSK a..b as one range ('HSK 1–3'), or one level's label when a === b.
function levelRangeLabel(a, b) {
  return a === b ? levelById(b).label : levelById(a).label + '–' + levelById(b).label.replace(/^HSK /, '');
}
""",  # noqa: E501 - JavaScript
    ),
    (
        "findLevel",
        """// Optional neighbour (the level above or below may not exist): null is a real answer here, not a fallback.
function findLevel(id) {
  return LEVELS.find(function (l) { return l.level === id; }) || null;
}
""",  # noqa: E501 - JavaScript
    ),
    (
        "fmtDuration",
        """// Seconds as m:ss (84 -> 1:24).
function fmtDuration(sec) {
  var m = Math.floor(sec / 60), s = sec % 60;
  return m + ':' + (s < 10 ? '0' : '') + s;
}
""",
    ),
    (
        "fmtRate",
        """function fmtRate(rate) { return rate + '×'; }
""",
    ),
    (
        "remainingSeconds",
        """// Whole seconds left before a deadline (both in ms), never below 0.
function remainingSeconds(deadline, now) {
  return Math.max(0, Math.ceil((deadline - now) / 1000));
}
""",
    ),
    (
        "plural",
        """// "1 clip", "3 clips"; pass `many` for an irregular plural.
function plural(n, one, many) {
  return n + ' ' + (n === 1 ? one : (many || one + 's'));
}
""",
    ),
    (
        "capitalize",
        """function capitalize(s) { return s ? (s.charAt(0).toUpperCase() + s.slice(1)) : ''; }
""",
    ),
    (
        "countHanzi",
        """// Chinese characters in a string (CJK Unified Ideographs and Extension A), for length rules on written answers.
function countHanzi(s) {
  return (s || '').replace(/[^\\u3400-\\u4dbf\\u4e00-\\u9fff]/g, '').length;
}
""",  # noqa: E501 - JavaScript
    ),
    (
        "srsSchedule",
        """// docs/srs.md, Next review: round half up, 180-day cap, ease clamped 1.3..2.8; 'again' adds a lapse once learned.
function srsSchedule(srs, rating) {
  var r = srs.reps, iv = srs.intervalDays, e = srs.ease, l = srs.lapses || 0;
  var round = function (x) { return Math.floor(x + 0.5); };
  var cap = function (d) { return Math.min(180, d); };
  var clampEase = function (x) { return Math.round(Math.min(2.8, Math.max(1.3, x)) * 100) / 100; };
  if (rating === 'again') {
    return { reps: 0, intervalDays: 1, ease: clampEase(e - 0.20), lapses: l + (r > 0 ? 1 : 0) };
  }
  if (rating === 'hard') {
    var hardDays = r === 0 ? 1 : cap(Math.max(iv + 1, round(iv * 1.2)));
    return { reps: r + 1, intervalDays: hardDays, ease: clampEase(e - 0.15), lapses: l };
  }
  var goodDays = r === 0 ? 2 : cap(Math.max(iv + 1, round(iv * e)));
  if (rating === 'good') {
    return { reps: r + 1, intervalDays: goodDays, ease: clampEase(e), lapses: l };
  }
  var easyDays = r === 0 ? 4 : cap(Math.max(goodDays + 1, round(iv * e * 1.3)));
  return { reps: r + 1, intervalDays: easyDays, ease: clampEase(e + 0.15), lapses: l };
}
""",  # noqa: E501 - JavaScript
    ),
    (
        "previewIntervals",
        """// Days until the next review for each rating button.
function previewIntervals(srs) {
  return {
    again: srsSchedule(srs, 'again').intervalDays,
    hard: srsSchedule(srs, 'hard').intervalDays,
    good: srsSchedule(srs, 'good').intervalDays,
    easy: srsSchedule(srs, 'easy').intervalDays
  };
}
""",
    ),
    (
        "formatDue",
        """function formatDue(days) { return days === 1 ? 'tomorrow' : ('in ' + days + ' days'); }
""",
    ),
    (
        "RATING_TONES",
        """// Review rating buttons and tags (docs/srs.md): the same four colours in every section.
var RATING_TONES = {
  again: { label: 'Again', bg: '#FBE5E3', border: '#F0B9B5', color: '#9E252C' },
  hard: { label: 'Hard', bg: '#FFF3DF', border: '#F0CE91', color: '#8A4C08' },
  good: { label: 'Good', bg: '#E6F6EE', border: '#9FD8BC', color: '#156642' },
  easy: { label: 'Easy', bg: '#E6F3FF', border: '#A5CEF5', color: '#185087' }
};
""",
    ),
    (
        "playRecorded",
        """// Plays a recorded clip at the given rate and calls done() when it ends. With no clip, or when the
// browser blocks playback, it waits fallbackMs instead, so the button still resets. Returns cancel().
function playRecorded(src, rate, fallbackMs, done) {
  var el = null, timer = null, over = false;
  function stop() {
    if (timer) { clearTimeout(timer); timer = null; }
    if (el) { el.onended = null; el.pause(); el = null; }
  }
  function finish() { if (over) return; over = true; stop(); done(); }
  function fallback() { timer = setTimeout(finish, fallbackMs); }
  if (!src || typeof Audio === 'undefined') {
    fallback();
  } else {
    el = new Audio(src);
    el.preservesPitch = true;
    el.defaultPlaybackRate = rate;
    el.playbackRate = rate;
    el.onended = finish;
    var started = el.play();
    if (started && started.catch) started.catch(function () { if (!over && el) { el = null; fallback(); } });
  }
  return function cancel() { over = true; stop(); };
}
""",  # noqa: E501 - JavaScript
    ),
    (
        "makeTrack",
        """// One recording that follows a player's own clock (syncTrack). Returns null when there is no recording
// yet or no Audio support, and the player then runs silently on its timer.
function makeTrack(src) {
  if (!src || typeof Audio === 'undefined') return null;
  var track = new Audio(src);
  track.preservesPitch = true;
  track.preload = 'auto';
  return track;
}
""",  # noqa: E501 - JavaScript
    ),
    (
        "syncTrack",
        """// Keeps the track in step with the player: plays from `sec` at `rate` while `playing`, pauses otherwise,
// and seeks only when the two drift more than a second apart. If the browser blocks playback it stays silent.
function syncTrack(track, playing, sec, rate) {
  if (!track) return;
  track.defaultPlaybackRate = rate;
  track.playbackRate = rate;
  if (!playing) { if (!track.paused) track.pause(); return; }
  if (Math.abs(track.currentTime - sec) > 1.2) track.currentTime = sec;
  else if (track.ended) return;
  if (track.paused) {
    var started = track.play();
    if (started && started.catch) started.catch(function () {});
  }
}
""",  # noqa: E501 - JavaScript
    ),
    (
        "scheduleCues",
        """// Plays each cue's recording when the item clock (started at startMs) reaches cue.atSec, exam-style with
// no controls. A cue without a recording is skipped. Returns cancel(). If the browser blocks playback it runs silent.
function scheduleCues(cues, startMs) {
  var timers = [], els = [];
  cues.forEach(function (cue) {
    if (!cue.src) return;
    timers.push(setTimeout(function () {
      if (typeof Audio === 'undefined') return;
      var el = new Audio(cue.src);
      els.push(el);
      var started = el.play();
      if (started && started.catch) started.catch(function () {});
    }, Math.max(0, startMs + cue.atSec * 1000 - Date.now())));
  });
  return function cancel() {
    timers.forEach(clearTimeout);
    els.forEach(function (el) { el.pause(); });
  };
}
""",  # noqa: E501 - JavaScript
    ),
    (
        "readSession",
        """// What an earlier screen picked (level, clip, topic, word…), handed over in browser storage under 'hskApp.<key>'
// because every canvas screen keeps its own state (docs/code-standards.md §6 rule 2). Returns null when nothing
// was picked or storage is blocked or unreadable; the screen then opens on its default.
function readSession(key) {
  try {
    var raw = window.localStorage.getItem('hskApp.' + key);
    return raw === null ? null : JSON.parse(raw);
  } catch (e) {
    return null;
  }
}
""",  # noqa: E501 - JavaScript
    ),
    (
        "writeSession",
        """// Hands a pick to the screens that follow; null clears it. Blocked storage just means they open on their default.
function writeSession(key, value) {
  try {
    if (value === null) window.localStorage.removeItem('hskApp.' + key);
    else window.localStorage.setItem('hskApp.' + key, JSON.stringify(value));
  } catch (e) {
    // Storage unavailable: nothing to hand over.
  }
}
""",  # noqa: E501 - JavaScript
    ),
    (
        "watchSession",
        """// Calls onChange(value) when another screen changes the key while this one stays mounted (canvas view). Returns unwatch().
function watchSession(key, onChange) {
  if (typeof window === 'undefined' || !window.addEventListener) return function () {};
  var listener = function (e) {
    if (e.key === 'hskApp.' + key) onChange(readSession(key));
  };
  window.addEventListener('storage', listener);
  return function () { window.removeEventListener('storage', listener); };
}
""",  # noqa: E501 - JavaScript
    ),
]
# Section-owned shared units (data tables a section's screens all read, such as its clip or word
# catalogue)
# live in scripts/units/<section>.js, one master per unit, each starting with a line
# `// @unit NAME`.
UNIT_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), "units")
for _path in sorted(glob.glob(os.path.join(UNIT_DIR, "*.js"))):
    with open(_path, encoding="utf-8") as _file:
        _text = _file.read()
    for _chunk in re.split(r"^// @unit ", _text, flags=re.M)[1:]:
        _name, _body = _chunk.split("\n", 1)
        UNITS.append((_name.strip(), _body.rstrip("\n") + "\n"))
NAMES = [n for n, _ in UNITS]
assert len(NAMES) == len(set(NAMES)), "duplicate shared unit name"
for _name, _body in UNITS:
    # A unit's name is an identifier; UPPER_CASE units are tables declared with var, the others
    # functions.
    assert re.fullmatch(r"[A-Za-z_$][\w$]*", _name), f"bad @unit name: {_name!r}"
    _decl = (r"^var " if _name == _name.upper() else r"^function ") + re.escape(_name) + r"\b"
    _kind = "var" if _name == _name.upper() else "function"
    assert re.search(_decl, _body, re.M), f"unit {_name} does not declare itself as a {_kind}"
# Retired unit names (merged into another unit or deleted): any declaration of them is
# stripped on sync.
RETIRED = [
    "VOCAB_SAVED_WORDS",
    "speakingLevelFrom",
    "vocabPlayRecorded",
    "writingPlayRecorded",
    "listeningMakeTrack",
    "listeningSyncTrack",
    "vocabLevelById",
    "testMeLevelById",
    "writingLevelById",
    "vocabFindLevel",
    "VOCAB_LEVELS",
    "TESTME_LEVELS",
    "WRITING_LEVELS",
    "VOCAB_PROFILE_LEVEL",
    "TESTME_PROFILE_LEVEL",
    "vocabSrsSchedule",
    "writingSrsSchedule",
    "vocabPreviewIntervals",
    "vocabFormatDue",
    "writingFormatDue",
    "VOCAB_RATING_TONES",
    "WRITING_RATING_TONES",
    "testMeFmtDuration",
    "testMeRemainingSec",
    "vocabPlural",
    "vocabCapFirst",
    "testMeCountHanzi",
    "speakingLevelLabel",
    "TESTME_SKILL_OF_HEADER",
]
# Earlier shapes of units, stripped on sync so a screen never keeps an old copy.
LEGACY = [
    "function scoreOutOf(bp, total) {\n  return bp.maxScore ? (total + ' / ' + bp.maxScore) : 'Band est.';\n}\n",  # noqa: E501 - JavaScript
]


def decl_end(code: str, start: int) -> int:
    """Index just past the top-level declaration that starts at `start`: a function ends at its
    closing brace, a var at the first ; outside brackets (or, with no ;, where the next top-level
    statement starts). Strings, comments and regex literals are skipped. Raises if the end cannot be
    found, rather than delete the rest."""
    i, depth, quote, is_fn = start, 0, None, code.startswith("function", start)
    while i < len(code):
        ch = code[i]
        if quote:
            if ch == "\\":
                i += 2
                continue
            if ch == quote:
                quote = None
        elif ch in "'\"`":
            quote = ch
        elif code.startswith("//", i):
            i = code.find("\n", i)
            if i == -1:
                return len(code)
            continue
        elif code.startswith("/*", i):
            i = code.find("*/", i)
            if i == -1:
                quote = "/*"
                break
            i += 2
            continue
        elif ch == "/" and REGEX_BEFORE.search(code[start:i]):
            i = regex_end(code, i)
            if i == -1:
                quote = "/"
                break
            continue
        elif ch in "{[(":
            depth += 1
        elif ch in "}])":
            depth -= 1
            if depth == 0 and is_fn and ch == "}":
                end = code.find("\n", i)
                return end + 1 if end != -1 else len(code)
        elif ch == ";" and depth == 0 and not is_fn:
            end = code.find("\n", i)
            return end + 1 if end != -1 else len(code)
        elif ch == "\n" and depth == 0 and not is_fn and starts_statement(code, start, i):
            return i + 1  # a var with no ';' ends where the next top-level statement starts
        i += 1
    if quote or depth:
        still = {"/*": "comment", "/": "regex"}.get(quote or "", "string" if quote else "bracket")
        raise ValueError(
            f"Cannot find where the declaration at {code[start : start + 40]!r} ends "
            f"(open {still}); fix it by hand."
        )
    return len(code)


def starts_statement(code: str, start: int, nl: int) -> bool:
    """Whether the column-0 line after the newline at `nl` starts a new statement, rather than
    continuing the expression of the `var` that starts at `start` (a line starting or a line ending
    with an operator continues it)."""
    nxt = code[nl + 1 : nl + 2]
    if not nxt or nxt in " \t\n.,+-*/%?:&|=<>)]}":
        return False
    prev = code[start:nl].rstrip()
    return bool(prev) and prev[-1] not in ",+-*/%?:&|=<>([{"


# A '/' starts a regex literal (not a division) after an operator, an opening bracket, a comma,
# or return/typeof.
REGEX_BEFORE = re.compile(r"(?:[=(,:\[!&|?{};+\-*%<>~^]|\breturn|\btypeof)\s*$")


def regex_end(code: str, i: int) -> int:
    """Index just past the regex literal that starts at code[i] == '/' (with its flags), or -1."""
    j, in_class = i + 1, False
    while j < len(code) and code[j] != "\n":
        c = code[j]
        if c == "\\":
            j += 2
            continue
        if c == "[":
            in_class = True
        elif c == "]":
            in_class = False
        elif c == "/" and not in_class:
            j += 1
            while j < len(code) and code[j].isalpha():
                j += 1
            return j
        j += 1
    return -1


def strip(code: str) -> str:
    """The script without any copy of a shared unit: the current master text, a legacy shape, and
    any other top-level declaration of a unit's name (an older master or a hand copy) together with
    the comment block right above it (a heading meant for the code below must be separated from a
    copy by a blank line)."""
    for _, unit in UNITS:
        code = code.replace(unit, "")
    for unit in LEGACY:
        code = code.replace(unit, "")
    names = set(NAMES) | set(RETIRED)
    while True:
        hit = next((m for m in DECL.finditer(code) if (m.group(1) or m.group(2)) in names), None)
        if not hit:
            return code
        start = hit.start()
        while (
            start > 0
        ):  # the copy's own comment: the // lines right above it, up to a blank line or code
            prev = code.rfind("\n", 0, start - 1) + 1
            if code[prev:start].lstrip().startswith("//"):
                start = prev
            else:
                break
        code = code[:start] + code[decl_end(code, hit.start()) :]


TEMPLATE_EXPR = re.compile(r"\$\{([^}]*)\}")
STRINGS = re.compile(r"'(?:\\.|[^'\\\n])*'|\"(?:\\.|[^\"\\\n])*\"|`(?:\\.|[^`\\])*`")


# used() asks for the same script once a unit, and stripping it is what takes the time
@functools.lru_cache(maxsize=4)
def code_only(code: str) -> str:
    """The script without strings and comments: a name inside either is not a use, and '//' in a
    string is not a comment."""
    code = STRINGS.sub(
        lambda m: (
            "''" + (" ".join(TEMPLATE_EXPR.findall(m.group(0))) if m.group(0)[0] == "`" else "")
        ),
        code,
    )
    code = re.sub(r"/\*.*?\*/", "", code, flags=re.S)
    return re.sub(r"//[^\n]*", "", code)


def used(code: str, name: str) -> bool:
    """UPPER_CASE units are tables, read as values; the others are functions, called. A property
    (a.NAME, a.name()), an object key ({ NAME: … }) or a declaration (function name) is not a
    use."""
    code = code_only(code)
    is_table = name == name.upper()
    for m in re.finditer(r"(?<![.\w$])" + re.escape(name) + r"(?![\w$])", code):
        before, after = code[: m.start()].rstrip(), code[m.end() :]
        if re.search(r"(?:\bfunction|\bvar|\blet|\bconst)$", before):
            continue  # a declaration (a local copy is reported by shadowed())
        if before[-1:] in "{," and re.match(r"\s*:", after):
            continue  # an object key
        line_start = code.rfind("\n", 0, m.start()) + 1
        if (
            not is_table
            and not code[line_start : m.start()].strip()
            and re.match(r"\s*\([^()]*\)\s*\{", after)
        ):
            continue  # a method definition: `name(args) {` on its own line
        return True
    return False


def synced(script: str) -> tuple[str, set[str]]:
    code = strip(script)
    include: set[str] = set()
    changed = True
    while changed:
        changed = False
        body = code + "".join(u for n, u in UNITS if n in include)
        for n, _ in UNITS:
            if n not in include and used(body, n):
                include.add(n)
                changed = True
    if not include:
        return code, include  # stripped too: a screen that stopped using units drops their copies
    block = "".join(u for n, u in UNITS if n in include)
    return "\n" + block + code.lstrip("\n"), include


DECL = re.compile(r"^(?:var|let|const)\s+(\w+)\s*=|^function\s+(\w+)\s*\(", re.M)


ANY_DECL = re.compile(
    r"^[ \t]*(?:(?:var|let|const)\s+(\w+)\s*=|function\s+(\w+)\s*\(|(\w+)\s*\([^()\n]*\)\s*\{)",
    re.M,
)


def shadowed(script: str) -> list[str]:
    """Shared unit names a screen declares besides its synced master: a copy inside a function or
    class (a local var, a method), an indented one, or a second top-level one. One column-0
    declaration that is not the current master is an older master and is replaced on sync, so it is
    not reported."""
    code = script
    for _, unit in UNITS:
        code = code.replace(unit, "")
    code = code_only(code)
    top: dict[str, int] = {}
    hits: set[str] = set()
    for m in ANY_DECL.finditer(code):
        n = m.group(1) or m.group(2) or m.group(3)
        if n not in NAMES and n not in RETIRED:
            continue
        if m.group(3) and n not in ("if", "for", "while", "switch", "catch"):
            hits.add(n)  # a method with a unit's name
        elif code[m.start()] in " \t":
            hits.add(n)  # indented: inside a function or class, or an indented top-level copy
        else:
            top[n] = top.get(n, 0) + 1
            if top[n] > 1:
                hits.add(n)
    return sorted(hits)


def stale_doc_names() -> list[str]:
    """Retired unit names still written in the specs (docs/*.md; review and breaker reports keep
    history)."""
    docs = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "docs")
    hits = []
    for f in sorted(glob.glob(os.path.join(docs, "*.md"))):
        base = os.path.basename(f)
        if re.search(r"report|fix-round", base):
            continue
        with open(f, encoding="utf-8") as doc:
            text = doc.read()
        for n in RETIRED:
            if re.search(r"(?<![\w$])" + re.escape(n) + r"(?![\w$])", text):
                hits.append(base + " " + n)
    return hits


# The app-wide level has one writer: writeProfileLevel writes the section keys through
# SECTION_LEVEL_KEYS, so a literal
# write of one of them anywhere is a second path that skips the clearing.
LEVEL_WRITE = re.compile(
    r"writeSession\(\s*['\"](?:listening|vocabulary|writing|testMe)\.level['\"]"
)


def main(args: list[str]) -> None:
    check = "--check" in args
    drift: list[str] = []
    copies: list[str] = []
    writers: list[str] = []
    for path in [a for a in args if a != "--check"]:
        with open(path, encoding="utf-8") as screen:
            s = screen.read()
        m = re.search(r'(<script type="text/x-dc" data-dc-script[^>]*>)(.*?)(</script>)', s, re.S)
        if not m:
            continue
        if LEVEL_WRITE.search(m.group(2)):
            writers.append(path.split("/")[-1])
        dup = shadowed(m.group(2))
        if dup:
            copies.append(path.split("/")[-1] + " " + ", ".join(dup))
            # never sync over a hand copy: it would be stripped or keep shadowing the master
            continue
        try:
            new_script, include = synced(m.group(2))
        except ValueError as e:
            sys.exit(f"{path}: {e}")
        if new_script == m.group(2):
            continue
        if check:
            drift.append(path)
        else:
            with open(path, "w", encoding="utf-8", newline="\n") as screen:
                screen.write(s[: m.start(2)] + new_script + s[m.end(2) :])
            print(path.split("/")[-1], sorted(include, key=NAMES.index))
    stale = stale_doc_names() if check else []
    if stale:
        print("Specs name retired units (use the passrule.py names):", "; ".join(stale))
    if copies:
        print(
            "Shared unit declared again (delete the copy and call the shared unit):",
            "; ".join(copies),
        )
    if writers:
        print(
            "Section level written outside writeProfileLevel (call it instead):", ", ".join(writers)
        )
    if drift:
        print("Out of sync:", ", ".join(drift))
    if drift or copies or stale or writers:
        sys.exit(1)


if __name__ == "__main__":
    utf8_output()
    main(sys.argv[1:])

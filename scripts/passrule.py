"""Shared pass-rule and score-tone block for the design prototypes (docs/code-standards.md §6).

Design Canvas files have no imports, so each screen carries a byte-identical copy of the units it calls.
This file is the master copy. After editing a unit here, run:

    python3 scripts/passrule.py design/*.dc.html          # re-sync every screen
    python3 scripts/passrule.py --check design/*.dc.html  # fail if any copy has drifted

A screen gets only the units it calls (function units are matched as calls, name(...), so a local
variable with the same name is not a call), plus the units those units call. The block goes at the top
of the script, because tables like EXAM_PASS can be read by top-level code before the component.
"""
import re, sys

UNITS = [
 ('EXAM_PASS', '// Pass rule per level (docs/test-me.md §7): official pass at HSK 1–4, app benchmark at HSK 5–6, band only at HSK 7–9.\nvar EXAM_PASS = {\n  1: { maxScore: 200, passScore: 120, official: true },\n  2: { maxScore: 300, passScore: 180, official: true },\n  3: { maxScore: 300, passScore: 180, official: true },\n  4: { maxScore: 300, passScore: 180, official: true },\n  5: { maxScore: 300, passScore: 180, official: false },\n  6: { maxScore: 300, passScore: 180, official: false },\n  7: { maxScore: null, passScore: null, official: false }\n};\n'),
 ('TONE_PASS', "var TONE_PASS = { bar: '#2FA36B', text: '#1F7A55', bg: '#E3F4EB' };\n"),
 ('TONE_BELOW', "var TONE_BELOW = { bar: '#E07A4B', text: '#A8451B', bg: '#FFF0E6' };\n"),
 ('TONE_NEUTRAL', "var TONE_NEUTRAL = { bar: '#8E88A8', text: '#57526B', bg: '#F3EFF7' };\n"),
 ('passPctOf', """// Pass line as a percentage, or null when the level has no pass line (HSK 7–9 shows bands).
function passPctOf(maxScore, passScore) {
  return maxScore && passScore ? Math.round((passScore / maxScore) * 100) : null;
}
"""),
 ('scoreTone', """// Colour of a score against the pass line; neutral when there is no pass line.
function scoreTone(pct, passPct) {
  if (passPct === null) return TONE_NEUTRAL;
  return pct >= passPct ? TONE_PASS : TONE_BELOW;
}
"""),
 ('passRuleWords', """// Words for a score against the level's rule: official pass (HSK 1–4), app benchmark (HSK 5–6) or band only (HSK 7–9).
// value goes next to label ("App benchmark · 180 / 300 (no official pass)"); short is the compact form ("Benchmark ≥ 180").
function passRuleWords(bp) {
  if (!bp.passScore) return { label: 'Result', value: 'Band only', short: 'Band only', target: '', met: 'Band estimate', tone: TONE_NEUTRAL };
  var line = bp.passScore + ' / ' + bp.maxScore;
  return bp.official
    ? { label: 'Pass mark', value: line, short: 'Pass ≥ ' + bp.passScore, target: 'pass', met: 'Passed', tone: TONE_PASS }
    : { label: 'App benchmark', value: line + ' (no official pass)', short: 'Benchmark ≥ ' + bp.passScore, target: 'benchmark', met: 'Benchmark met', tone: TONE_PASS };
}
"""),
 ('hasPassed', """function hasPassed(bp, total) {
  return !!bp.passScore && total >= bp.passScore;
}
"""),
 ('gapText', """function gapText(bp, total) {
  var w = passRuleWords(bp);
  if (!bp.passScore || hasPassed(bp, total)) return w.met;
  var gap = bp.passScore - total;
  return gap + (gap === 1 ? ' pt' : ' pts') + ' to ' + w.target;
}
"""),
 ('resultTone', """// Colour of a total against the rule, decided on the exact score (179/300 is below 180 even though it rounds to 60%).
function resultTone(bp, total) {
  if (!bp.passScore) return TONE_NEUTRAL;
  return hasPassed(bp, total) ? TONE_PASS : TONE_BELOW;
}
"""),
 ('scoreOutOf', """function scoreOutOf(bp, total) {
  return bp.maxScore ? (total + ' / ' + bp.maxScore) : 'Band';
}
"""),
 ('unlockRule', """// One unlock sentence. HSK 5–6 have no official pass line: the app uses 180 / 300 as its own unlock benchmark.
function unlockRule(bp, label, nextLabel) {
  if (!bp.passScore) return 'Take the ' + label + ' mock to unlock ' + nextLabel;
  return 'Score ' + bp.passScore + ' / ' + bp.maxScore + ' on the ' + label + ' mock' + (bp.official ? '' : ' (app benchmark)') + ' to unlock ' + nextLabel;
}
"""),
 ('lockHint', """// What a locked level says: the next one gives the unlock sentence; levels further up say which level opens them.
function lockHint(level, highest, levels) {
  var labelOf = function (id) {
    var l = levels.find(function (x) { return x.level === id; });
    if (!l) throw new Error('Unknown HSK level: ' + id);
    return l.label;
  };
  if (level !== highest + 1) return 'Unlocks after ' + labelOf(level - 1);
  return unlockRule(EXAM_PASS[highest], labelOf(highest), labelOf(level));
}
"""),
 ('headlineScore', """// The headline number of an attempt: the total, or at HSK 7–9 (no total) the mean section score out of 100.
function headlineScore(bp, sections) {
  var total = sections.reduce(function (sum, s) { return sum + s.score; }, 0);
  return bp.maxScore ? total : Math.round(total / sections.length);
}
"""),
]
NAMES = [n for n, _ in UNITS]
# Earlier shapes of units, stripped on sync so a screen never keeps an old copy.
LEGACY = [
    "function scoreOutOf(bp, total) {\n  return bp.maxScore ? (total + ' / ' + bp.maxScore) : 'Band est.';\n}\n",
]


def strip(code):
    for _, unit in UNITS:
        code = code.replace(unit, '')
    for unit in LEGACY:
        code = code.replace(unit, '')
    return code


def used(code, name):
    code = re.sub(r'//[^\n]*', '', code)  # a name in a comment is not a use
    is_table = name == 'EXAM_PASS' or name.startswith('TONE_')
    pattern = r'\b' + re.escape(name) + (r'\b' if is_table else r'\s*\(')
    return re.search(pattern, code) is not None


def synced(script):
    code = strip(script)
    include, changed = set(), True
    while changed:
        changed = False
        body = code + ''.join(u for n, u in UNITS if n in include)
        for n, _ in UNITS:
            if n not in include and used(body, n):
                include.add(n)
                changed = True
    if not include:
        return script, include
    block = ''.join(u for n, u in UNITS if n in include)
    return '\n' + block + code.lstrip('\n'), include


def main(args):
    check = '--check' in args
    drift = []
    for path in [a for a in args if a != '--check']:
        s = open(path, encoding='utf-8').read()
        m = re.search(r'(<script type="text/x-dc" data-dc-script[^>]*>)(.*?)(</script>)', s, re.S)
        if not m:
            continue
        new_script, include = synced(m.group(2))
        if new_script == m.group(2):
            continue
        if check:
            drift.append(path)
        else:
            open(path, 'w', encoding='utf-8').write(s[:m.start(2)] + new_script + s[m.end(2):])
            print(path.split('/')[-1], sorted(include, key=NAMES.index))
    if drift:
        print('Out of sync:', ', '.join(drift))
        sys.exit(1)


if __name__ == '__main__':
    main(sys.argv[1:])

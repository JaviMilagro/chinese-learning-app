"""Build the Vocabulary word catalogue (scripts/units/vocabulary.js) from the generated word cards.

usage: python3 scripts/vocab_build.py            # rewrite VOCAB_CATALOG_BY_LEVEL and the counts in VOCAB_LEVEL_PROGRESS
       python3 scripts/vocab_build.py --check    # exit 1 if the catalogue in vocabulary.js differs from the build

Sources: data/vocab_gen/existing.json (the 54 hand-made cards, which keep their study status) and
data/vocab_gen/out/*.json (the generated cards, checked by scripts/vocab_check.py and reviewed). Every HSK 1–3 word of
data/hsk/2025/ gets exactly one card, in the order of the official lists (most frequent first).

What the build decides, so no card types it:
- measureWords: only measure words at or below the card's level are kept.
- say: the text recorded for the word card when it differs from the word (a polyphonic character's wordSay, or a
  particle said inside a short phrase, SAY_PARTICLES); VOCAB_AUDIO_SRC is keyed by it.
- status: the sample learner's study state. Hand-made cards keep theirs; the others are filled in list order to
  STATUS_TARGETS (mastered first, then in progress, then new), and VOCAB_LEVEL_PROGRESS's mastered / learning counts
  are recomputed from the statuses (cumulative over the levels up to N, as the hub shows them).
"""
import glob, json, os, re, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, 'scripts'))
import vocab_check as V  # noqa: E402

UNIT = os.path.join(ROOT, 'scripts', 'units', 'vocabulary.js')
SAY_PARTICLES = {'的': '我的', '了': '好了', '吧': '走吧', '呢': '你呢', '吗': '好吗', '们': '我们'}
# per level: (mastered, in progress) among that level's own words; the rest are new
STATUS_TARGETS = {1: (220, 50), 2: (90, 50), 3: (60, 80)}
IN_PROGRESS = ['learning', 'due', 'learning', 'mistake', 'due']
FIELDS = ['word', 'pinyin', 'level', 'alsoInLevels', 'meanings', 'pos', 'measureWords', 'topic', 'status', 'say',
          'parts', 'exBefore', 'exAfter', 'exPinyin', 'exEnglish']


def js(v):
    if isinstance(v, str):
        return "'" + v.replace('\\', '\\\\').replace("'", "\\'") + "'"
    if isinstance(v, bool):
        return 'true' if v else 'false'
    if isinstance(v, (int, float)):
        return str(v)
    if isinstance(v, list):
        return '[' + ', '.join(js(x) for x in v) + ']'
    if isinstance(v, dict):
        return '{ ' + ', '.join('%s: %s' % (k, js(x)) for k, x in v.items()) + ' }'
    raise TypeError(v)


def build():
    existing = json.load(open(os.path.join(ROOT, 'data', 'vocab_gen', 'existing.json'), encoding='utf-8'))
    gen = []
    for f in sorted(glob.glob(os.path.join(ROOT, 'data', 'vocab_gen', 'out', '*.json'))):
        gen += json.load(open(f, encoding='utf-8'))
    hand = {(c['word'], c['level']): c for c in existing}
    made = {}
    for c in gen:
        made.setdefault((c['word'], c['level']), c)
    catalog = {}
    for lv in (1, 2, 3):
        cards, seen = [], set()
        for w in V.load('hsk%d.json' % lv):
            key = (w['word'], lv)
            if key in seen:
                continue  # the official list repeats a few words (站); one card each
            seen.add(key)
            src = hand.get(key) or made.get(key)
            if not src:
                raise SystemExit('no card for %s (HSK %d)' % key)
            card = {k: src[k] for k in FIELDS if k in src}
            card['alsoInLevels'] = src.get('alsoInLevels', w.get('alsoInLevels', []))
            card['measureWords'] = [m for m in src.get('measureWords', []) if V.word_level(m) <= lv]
            say = src.get('wordSay') or SAY_PARTICLES.get(src['word'])
            if src['word'] == '子' and not say:
                say = '桌子'
            if say and say != src['word']:
                card['say'] = say
            card['status'] = src.get('status') if key in hand else None
            card['_hand'] = key in hand
            cards.append(card)
        mastered, progress = STATUS_TARGETS[lv]
        have_m = sum(1 for c in cards if c['status'] == 'mastered')
        have_p = sum(1 for c in cards if c['status'] in ('learning', 'due', 'mistake'))
        k = 0
        for c in cards:
            if c['status']:
                continue
            if have_m < mastered:
                c['status'] = 'mastered'; have_m += 1
            elif have_p < progress:
                c['status'] = IN_PROGRESS[k % len(IN_PROGRESS)]; k += 1; have_p += 1
            else:
                c['status'] = 'new'
        catalog[lv] = cards
    mw_text = open(UNIT, encoding='utf-8').read()
    mw = set(re.findall(r"'(.)': '[^']+'", mw_text[mw_text.index('var VOCAB_MW_PINYIN'):mw_text.index('// @unit', mw_text.index('var VOCAB_MW_PINYIN'))]))
    missing = sorted({m for lv in catalog for c in catalog[lv] for m in c['measureWords'] if m not in mw})
    if missing:
        raise SystemExit('VOCAB_MW_PINYIN has no pinyin for: ' + ' '.join(missing))
    return catalog


def render(catalog):
    out = ['var VOCAB_CATALOG_BY_LEVEL = {']
    for lv in (1, 2, 3):
        out.append('  %d: [' % lv)
        rows = []
        for c in catalog[lv]:
            rows.append('    { ' + ', '.join('%s: %s' % (k, js(c[k])) for k in FIELDS if k in c) + ' }')
        out.append(',\n'.join(rows))
        out.append('  ]' + (',' if lv < 3 else ''))
    out.append('};')
    return '\n'.join(out) + '\n'


def progress_counts(catalog):
    counts, m, p = {}, 0, 0
    for lv in (1, 2, 3):
        m += sum(1 for c in catalog[lv] if c['status'] == 'mastered')
        p += sum(1 for c in catalog[lv] if c['status'] in ('learning', 'due', 'mistake'))
        counts[lv] = (m, p)
    return counts


def apply(text, catalog):
    start = text.index('var VOCAB_CATALOG_BY_LEVEL = {')
    end = text.index('\n};\n', start) + 4
    text = text[:start] + render(catalog) + text[end:]
    for lv, (m, p) in progress_counts(catalog).items():
        text, n = re.subn(r"(  %d: \{ overdue: \d+, )mastered: \d+, learning: \d+" % lv, r"\g<1>mastered: %d, learning: %d" % (m, p), text)
        if n != 1:
            raise SystemExit('VOCAB_LEVEL_PROGRESS row %d not found' % lv)
    return text


R11 = os.path.join(ROOT, 'assets', 'audio', 'r11')
GEN_START = '  // r11 recordings (generated by scripts/vocab_build.py from assets/audio/r11/manifest.json + blobmap.json)\n'


def apply_audio(text, catalog):
    """Add the r11 recordings to VOCAB_AUDIO_SRC (one generated block after the hand-kept entries), keyed by the text
    they say. Returns the new text and the list of card texts that still have no recording."""
    start = text.index('var VOCAB_AUDIO_SRC = {')
    end = text.index('\n};\n', start)
    body = text[start:end]
    if GEN_START in body:
        body = body[:body.index(GEN_START)].rstrip(',\n')
    hand = set(re.findall(r"^  '([^']+)': '/_blob/", body, re.M))
    manifest = json.load(open(os.path.join(R11, 'manifest.json'), encoding='utf-8'))
    blobs = json.load(open(os.path.join(R11, 'blobmap.json'), encoding='utf-8')) if os.path.exists(os.path.join(R11, 'blobmap.json')) else {}
    gen = {}
    for cid, said in sorted(manifest.items()):
        if cid in blobs and said not in hand and said not in gen:
            gen[said] = blobs[cid]
    lines = [GEN_START.rstrip('\n')] + ['  %s: %s' % (js(k), js(v)) for k, v in gen.items()]
    body = body.rstrip(',\n') + (',\n' + ',\n'.join(lines) if gen else '')
    text = text[:start] + body + text[end:]
    have = hand | set(gen)
    missing = []
    for lv in catalog:
        for c in catalog[lv]:
            for t in (c.get('say') or c['word'], c['exBefore'] + c['word'] + c['exAfter']):
                if t not in have:
                    missing.append(t)
    return text, missing


def main(args):
    catalog = build()
    text = open(UNIT, encoding='utf-8').read()
    new, missing = apply_audio(apply(text, catalog), catalog)
    if missing:
        print('%d card texts have no recording yet (they play on the silent timer), e.g. %s' % (len(missing), ' / '.join(missing[:3])))
    if '--check' in args:
        if new != text:
            print('vocabulary.js catalogue differs from the build: run python3 scripts/vocab_build.py')
            sys.exit(1)
        return
    open(UNIT, 'w', encoding='utf-8').write(new)
    for lv in (1, 2, 3):
        st = {}
        for c in catalog[lv]:
            st[c['status']] = st.get(c['status'], 0) + 1
        print('HSK %d: %d cards, %s, %d with a say text' % (lv, len(catalog[lv]), st, sum(1 for c in catalog[lv] if 'say' in c)))
    print('VOCAB_LEVEL_PROGRESS (cumulative mastered, learning):', progress_counts(catalog))


if __name__ == '__main__':
    main(sys.argv[1:])

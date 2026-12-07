"""Validate generated Vocabulary word cards (data/vocab_gen/out/*.json) before they enter the app.

usage: python3 scripts/vocab_check.py data/vocab_gen/out/L1_1.json [...]   (exit 1 on any error)

Each card is checked against data/hsk/2025/:
- shape: every field present, the example sentence contains the word exactly where exBefore/exAfter put it, the topic is
  one of the level's topics, parts follow the word character by character with the word's own syllables;
- level: the sentence, segmented by longest match over the HSK word lists, uses only words at or below the card's level
  (names in NAMES and the card's own word are allowed; a word listed in the card's `accept` is reported as a warning
  so a reviewer can confirm it);
- pinyin: exPinyin has one syllable per hanzi (儿 may be an -r), and each syllable matches the dictionary reading of the
  word it belongs to (or, for a lone character, one of its readings), with 一 and 不 tone changes checked exactly and
  neutral tones allowed only where the dictionary or the character's readings allow them;
- uniqueness: no sentence is used twice across all files given.
"""
import json, re, sys, unicodedata, os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
D = os.path.join(ROOT, 'data', 'hsk', '2025')
TOPICS = {
    1: ['Basic Info', 'Daily Life', 'Education', 'Workplace', 'Culture & Traditions'],
    2: ['Basic Info', 'Daily Life', 'Education', 'Workplace', 'Culture & Traditions'],
    3: ['Daily Life', 'Education', 'Workplace', 'Nature & Environment', 'Contemporary Society', 'Culture & Traditions'],
}
NAMES = {'小明', '小红', '小王', '小李', '小张', '王老师', '李老师', '张老师', '王先生', '李先生', '张先生', '王小姐', '李小姐', '大卫', '玛丽', '安娜'}
POS = {'noun', 'verb', 'adjective', 'adverb', 'pronoun', 'measure word', 'numeral', 'preposition', 'conjunction',
       'particle', 'interjection', 'prefix', 'suffix', 'phrase', 'numeral + measure word', 'time word', 'verb / noun',
       'noun / measure word', 'noun / verb', 'adjective / adverb', 'verb / adjective', 'adverb / conjunction', 'preposition / verb'}
HAN = re.compile(r'[一-鿿]')
TONES = {'ā': ('a', 1), 'á': ('a', 2), 'ǎ': ('a', 3), 'à': ('a', 4), 'ē': ('e', 1), 'é': ('e', 2), 'ě': ('e', 3), 'è': ('e', 4),
         'ī': ('i', 1), 'í': ('i', 2), 'ǐ': ('i', 3), 'ì': ('i', 4), 'ō': ('o', 1), 'ó': ('o', 2), 'ǒ': ('o', 3), 'ò': ('o', 4),
         'ū': ('u', 1), 'ú': ('u', 2), 'ǔ': ('u', 3), 'ù': ('u', 4), 'ǖ': ('v', 1), 'ǘ': ('v', 2), 'ǚ': ('v', 3), 'ǜ': ('v', 4),
         'ü': ('v', 0)}


def load(name):
    d = json.load(open(os.path.join(D, name), encoding='utf-8'))
    return d if isinstance(d, list) else d.get('words', d)


WORDS = {}          # word -> list of (level, pinyin)
for lv, f in ((1, 'hsk1.json'), (2, 'hsk2.json'), (3, 'hsk3.json'), (4, 'hsk4.json'), (5, 'hsk5.json'), (6, 'hsk6.json'), (7, 'hsk7-9.json')):
    for w in load(f):
        WORDS.setdefault(w['word'], []).append((lv, w['pinyin']))
CHARS = {}          # char -> (level, set of toned readings)
for ch in load('characters.json'):
    CHARS[ch['char']] = (ch.get('level', 9), {r['pinyin'].lower() for r in ch.get('readings', [])})
MAXLEN = max(len(w) for w in WORDS)


def _fill_char_readings():
    """Characters whose entry in characters.json has no readings (没, 机, 杯…) take the syllables they carry in the
    HSK words that contain them."""
    for w, entries in WORDS.items():
        for _, p in entries:
            try:
                toks = tokenize(p)
            except ValueError:
                continue
            if len(toks) != len(w):
                continue
            for ch, s in zip(w, toks):
                lv, rs = CHARS.get(ch, (9, set()))
                if not rs or ch not in CHARS:
                    CHARS[ch] = (lv, set())
                if syl(s)[1] and not _has_reading(ch):
                    EXTRA.setdefault(ch, set()).add(s.lower())


EXTRA = {}


def _has_reading(ch):
    return bool(CHARS.get(ch, (0, set()))[1])


def syl(s):
    """Toneless syllable and tone (0 = neutral) of one toned syllable."""
    base, tone = '', 0
    for c in unicodedata.normalize('NFC', s.lower()):
        if c in TONES:
            b, t = TONES[c]
            base += b
            tone = t or tone
        else:
            base += c
    return base, tone


SYLLABLES = set("""a ai an ang ao ba bai ban bang bao bei ben beng bi bian biao bie bin bing bo bu ca cai can cang cao ce cen ceng
cha chai chan chang chao che chen cheng chi chong chou chu chua chuai chuan chuang chui chun chuo ci cong cou cu cuan cui
cun cuo da dai dan dang dao de dei den deng di dia dian diao die ding diu dong dou du duan dui dun duo e ei en eng er fa
fan fang fei fen feng fo fou fu ga gai gan gang gao ge gei gen geng gong gou gu gua guai guan guang gui gun guo ha hai
han hang hao he hei hen heng hong hou hu hua huai huan huang hui hun huo ji jia jian jiang jiao jie jin jing jiong jiu ju
juan jue jun ka kai kan kang kao ke kei ken keng kong kou ku kua kuai kuan kuang kui kun kuo la lai lan lang lao le lei
leng li lia lian liang liao lie lin ling liu lo long lou lu luan lun luo lv lve ma mai man mang mao me mei men meng mi
mian miao mie min ming miu mo mou mu na nai nan nang nao ne nei nen neng ni nian niang niao nie nin ning niu nong nou nu
nuan nuo nv nve o ou pa pai pan pang pao pei pen peng pi pian piao pie pin ping po pou pu qi qia qian qiang qiao qie qin
qing qiong qiu qu quan que qun ran rang rao re ren reng ri rong rou ru rua ruan rui run ruo sa sai san sang sao se sen
seng sha shai shan shang shao she shei shen sheng shi shou shu shua shuai shuan shuang shui shun shuo si song sou su suan
sui sun suo ta tai tan tang tao te teng ti tian tiao tie ting tong tou tu tuan tui tun tuo wa wai wan wang wei wen weng
wo wu xi xia xian xiang xiao xie xin xing xiong xiu xu xuan xue xun ya yan yang yao ye yi yin ying yo yong you yu yuan
yue yun za zai zan zang zao ze zei zen zeng zha zhai zhan zhang zhao zhe zhei zhen zheng zhi zhong zhou zhu zhua zhuai
zhuan zhuang zhui zhun zhuo zi zong zou zu zuan zui zun zuo m n ng hm""".split())


def tokenize(py):
    """Split a pinyin string into toned syllables. Inside a written word, a syllable after another never starts with a
    vowel (standard pinyin writes an apostrophe there), which settles splits like dàngāo = dàn + gāo; an erhua -r is
    its own token."""
    out = []
    for chunk in re.split(r"[\s'’\-]+", re.sub(r'[^\w\s\'’\-' + ''.join(TONES) + ']', ' ', py)):
        if not chunk:
            continue
        parts = _parse(chunk, 0)
        if parts is None:
            raise ValueError('cannot read pinyin %r in %r' % (chunk, py))
        out += parts
    return out


def _parse(chunk, i):
    if i == len(chunk):
        return []
    if i > 0 and syl(chunk[i])[0] in 'aoeiuv':
        return None
    for j in range(min(len(chunk), i + 6), i, -1):
        piece = chunk[i:j]
        base = syl(piece)[0]
        if base in SYLLABLES or (base == 'r' and i > 0):
            rest = _parse(chunk, j)
            if rest is not None:
                return [piece] + rest
    return None


_fill_char_readings()
for _ch, _rs in EXTRA.items():
    CHARS[_ch] = (CHARS.get(_ch, (9, set()))[0], _rs)


def segment(text):
    """Longest-match segmentation of the hanzi in text over the HSK words and NAMES."""
    hz = ''.join(HAN.findall(text))
    out, i = [], 0
    while i < len(hz):
        for j in range(min(len(hz), i + MAXLEN), i, -1):
            if hz[i:j] in WORDS or hz[i:j] in NAMES:
                out.append(hz[i:j])
                i = j
                break
        else:
            out.append(hz[i])
            i += 1
    return out


def word_level(w):
    if w in NAMES:
        return 0
    if w in WORDS:
        return min(l for l, _ in WORDS[w])
    if len(w) == 1 and w in CHARS:
        return CHARS[w][0] if CHARS[w][0] else 9
    return 9


def readings_for(w):
    """Allowed toned syllable lists for a segmented word."""
    if w in WORDS:
        opts = []
        for _, p in WORDS[w]:
            toks = [s.lower() for s in tokenize(p)]
            # some entries list alternative readings of one word in one string ("shéi shuí")
            opts += [toks[i:i + len(w)] for i in range(0, len(toks), len(w))] if len(toks) % len(w) == 0 and len(toks) > len(w) else [toks]
        return opts
    return None


SENT_HZ = []   # the hanzi of the sentence being checked (lets match() see a reduplicated character: 看看 kànkan)


def check_pinyin(card, errors, warns):
    sent = card['exBefore'] + card['word'] + card['exAfter']
    hz = HAN.findall(sent)
    sent_hz = hz
    SENT_HZ[:] = [hz]
    try:
        toks = [t.lower() for t in tokenize(card['exPinyin'])]
    except ValueError as e:
        errors.append(str(e))
        return
    # 儿 read as -r joins the syllable before it
    joined = []
    for t in toks:
        if t == 'r' and joined:
            joined.append('r')
        else:
            joined.append(t)
    if len(joined) != len(hz):
        errors.append('exPinyin has %d syllables for %d hanzi: %s' % (len(joined), len(hz), card['exPinyin']))
        return
    pos = 0
    for w in segment(sent):
        n = len(w)
        got = joined[pos:pos + n]
        pos += n
        if w in NAMES:
            continue
        options = readings_for(w)
        if not options:
            options = [[r] for r in CHARS.get(w, (0, set()))[1]] if n == 1 else None
        if not options:
            warns.append('no reading data for %s' % w)
            continue
        if w in ('一', '不'):
            g = got[0]
            gb, gt = syl(g)
            nxt = joined[pos] if pos < len(joined) else None
            nt = syl(nxt)[1] if nxt else None
            if nt == 0 and pos < len(sent_hz):
                tones = {syl(r)[1] for r in CHARS.get(sent_hz[pos], (0, set()))[1]} - {0}
                if len(tones) == 1:
                    nt = tones.pop()   # 一个 yí ge: the tone change follows 个's own 4th tone
            prev = sent_hz[pos - 2] if pos >= 2 else ''
            if w == '不':
                if gb != 'bu' or gt not in (0, 2 if nt == 4 else 4):
                    errors.append('不 before tone %s must be %s, not %s' % (nt, 'bú' if nt == 4 else 'bù', g))
            elif gb != 'yi' or (gt != 1 and gt != (2 if nt == 4 else 4)):
                errors.append('一 before tone %s must be %s (or yī as a number), not %s' % (nt, 'yí' if nt == 4 else 'yì', g))
            elif gt == 1 and nt not in (None, 0) and prev not in '十第星期' and sent_hz[pos:pos + 1] not in (['月'], ['号'], ['日'], ['点']):
                warns.append('一 read yī before %s: check it is a number, not "one + measure word" (yí/yì)' % nxt)
            continue
        if not any(match(got, opt, w, joined, pos - n) for opt in options):
            errors.append('pinyin %s for %s; dictionary: %s' % (' '.join(got), w, ' / '.join(' '.join(o) for o in options)))


def match(got, want, w, all_toks, start):
    if len(got) != len(want):
        # erhua: 儿 as r
        return False
    for k, (g, e) in enumerate(zip(got, want)):
        if g == 'r' and w[k] == '儿':
            continue
        gb, gt = syl(g)
        eb, et = syl(e)
        if gb != eb:
            return False
        if gt == et:
            continue
        ch = w[k]
        nxt = all_toks[start + k + 1] if start + k + 1 < len(all_toks) else None
        nt = syl(nxt)[1] if nxt else None
        if ch == '一' and eb == 'yi':
            want_t = 1 if nt in (None, 0) else (2 if nt == 4 else 4)
            if gt != want_t and not (gt == 1 and (k > 0 or nt is None)):
                return False
            continue
        if ch == '不' and eb == 'bu':
            if gt != (2 if nt == 4 else 4) and not (gt == 0):
                return False
            continue
        prev_hz = SENT_HZ[0][start + k - 1] if start + k > 0 and SENT_HZ else ''
        if gt == 0 and (et == 0 or ch in '子么们的了着过吗呢吧啊个头上下里来去' or k > 0 or prev_hz == ch):
            continue  # neutral tone where the dictionary or a common suffix allows it
        if et == 0 and gt != 0 and any(gt == syl(r)[1] for r in CHARS.get(ch, (0, set()))[1]):
            continue  # a toned reading of a character the dictionary writes neutral
        return False
    return True


def _part_ok(part, word_syl):
    pb, pt = syl(part)
    wb, wt = syl(word_syl)
    return pb == wb and (pt == wt or wt == 0)


def decomposable(w, lv):
    """Whether w splits into words at or below lv (longest match can glue 就 + 是 into the HSK 4 word 就是)."""
    ok = [True] + [False] * len(w)
    for i in range(len(w)):
        if ok[i]:
            for j in range(i + 1, len(w) + 1):
                if word_level(w[i:j]) <= lv:
                    ok[j] = True
    return ok[len(w)]


def check(cards, seen):
    errors_all = 0
    for card in cards:
        errors, warns = [], []
        w, lv = card.get('word'), card.get('level')
        for k in ('word', 'level', 'pinyin', 'meanings', 'pos', 'measureWords', 'topic', 'parts', 'exBefore', 'exAfter', 'exPinyin', 'exEnglish'):
            if k not in card:
                errors.append('missing ' + k)
        if errors:
            print('✗ %s: %s' % (w, '; '.join(errors)))
            errors_all += 1
            continue
        if not (isinstance(card['meanings'], list) and 1 <= len(card['meanings']) <= 3 and all(card['meanings'])):
            errors.append('meanings must be 1–3 short English glosses')
        if card['pos'] not in POS:
            errors.append('pos %r not one of %s' % (card['pos'], sorted(POS)))
        if card['topic'] not in TOPICS[lv]:
            errors.append('topic %r not in %s' % (card['topic'], TOPICS[lv]))
        if w not in WORDS or not any(l == lv for l, _ in WORDS[w]):
            errors.append('%s is not an HSK %d word' % (w, lv))
        sent = card['exBefore'] + w + card['exAfter']
        if not re.search(r'[。？！]$', sent):
            errors.append('sentence must end with 。？ or ！')
        if (card['exBefore'] + card['exAfter']).count(w):
            warns.append('word appears more than once in the sentence')
        n = len(HAN.findall(sent))
        if not (4 <= n <= (14 if lv == 1 else 18 if lv == 2 else 22)):
            errors.append('sentence length %d hanzi out of range' % n)
        if sent in seen:
            errors.append('sentence already used by %s' % seen[sent])
        seen[sent] = w
        parts = card['parts']
        try:
            wsyl = tokenize(card['pinyin'])
        except ValueError as e:
            wsyl = []
            errors.append(str(e))
        if [p.get('c') for p in parts] != list(w):
            errors.append('parts must list the characters of %s in order' % w)
        elif len(wsyl) == len(w) and not all(_part_ok(p.get('p') or '', s) for p, s in zip(parts, wsyl)):
            errors.append('parts pinyin %s must be the word syllables %s (citation tone allowed for a neutral one)' % ([p.get('p') for p in parts], wsyl))
        if any(not p.get('g') or len(p['g']) > 30 for p in parts):
            errors.append('each part needs a short gloss (≤30 chars)')
        accept = set(card.get('accept', []))
        for seg in segment(sent):
            if seg == w or seg in NAMES:
                continue
            sl = word_level(seg)
            if sl > lv and len(seg) > 1 and decomposable(seg, lv):
                warns.append('%s (HSK %s) read as smaller HSK ≤ %d words; confirm the sentence does not mean %s' % (seg, sl if sl < 9 else '?', lv, seg))
            elif sl > lv:
                (warns if seg in accept else errors).append('%s is HSK %s, above HSK %d' % (seg, sl if sl < 9 else '?', lv))
        if len(w) == 1 and len(CHARS.get(w, (0, set()))[1]) > 1:
            if not card.get('wordSay'):
                errors.append('polyphonic single character: add wordSay (the text to record for the word card)')
        if card.get('wordSay') and w not in card['wordSay']:
            errors.append('wordSay must contain the word')
        check_pinyin(card, errors, warns)
        if errors:
            errors_all += 1
            print('✗ %s (HSK %d): %s' % (w, lv, '; '.join(errors)))
        for x in warns:
            print('  ! %s: %s' % (w, x))
    return errors_all


def main(paths):
    seen, bad, total = {}, 0, 0
    for p in paths:
        cards = json.load(open(p, encoding='utf-8'))
        total += len(cards)
        bad += check(cards, seen)
    print('%d cards, %d with errors' % (total, bad))
    sys.exit(1 if bad else 0)


if __name__ == '__main__':
    main(sys.argv[1:])

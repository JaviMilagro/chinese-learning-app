"""Cut one ElevenLabs batch (one line per clip) into its lines, level each clip to -20 dB, encode AAC.
usage: python3 scripts/audio_cut.py <url> <batch.json: list of {id, text}> <outdir>
The speech is split into bursts at real silences (< -42 dB, >= 60 ms). A dynamic programme then groups consecutive bursts
into exactly one segment per line, preferring cuts at long silences and segment lengths that fit each line's character
count (fitted to this batch). Prints any line whose length or rate looks wrong, and exits 1 then."""
import json, os, subprocess, sys, wave, numpy as np
url, bfile, out = sys.argv[1], sys.argv[2], sys.argv[3]
items = json.load(open(bfile)); os.makedirs(out, exist_ok=True)
tag = os.path.splitext(os.path.basename(bfile))[0]
mp3 = os.path.join(out, tag + '.mp3'); wav = mp3[:-4] + '.wav'
if not os.path.exists(mp3): subprocess.run(['curl', '-sfL', '-o', mp3, url], check=True)
subprocess.run(['afconvert', '-f', 'WAVE', '-d', 'LEI16@44100', '-c', '1', mp3, wav], check=True)
w = wave.open(wav); R = w.getframerate(); x = np.frombuffer(w.readframes(10**9), dtype=np.int16); f = x.astype(float) / 32768
fr = np.sqrt((f[:len(f) // 441 * 441].reshape(-1, 441) ** 2).mean(1)); loud = fr > 10 ** (-42 / 20)
runs, i = [], 0
while i < len(loud):
    if loud[i]:
        j = i
        while j < len(loud) and (loud[j] or (j + 6 < len(loud) and loud[j:j + 6].any())): j += 1   # bridge gaps < 60 ms
        if j - i >= 4: runs.append((i / 100, j / 100))
        i = j
    else:
        i += 1
n, m = len(items), len(runs)
if m < n: sys.exit('%s: %d speech bursts for %d lines' % (tag, m, n))
nh = [max(1, sum(1 for ch in it['text'] if '一' <= ch <= '鿿')) for it in items]
gap_after = [runs[k + 1][0] - runs[k][1] for k in range(m - 1)] + [1.0]
def solve(a, b):
    """a + b * hanzi = expected seconds of speech; returns (cost, segments)."""
    INF = 1e18; cost = np.full((n + 1, m + 1), INF); back = np.zeros((n + 1, m + 1), dtype=int); cost[0][0] = 0
    for li in range(1, n + 1):
        exp = a + b * nh[li - 1]
        for j in range(li, m - (n - li) + 1):          # line li ends with burst j-1
            best, bk = INF, 0
            for s in range(li - 1, j):                  # line li starts with burst s
                if cost[li - 1][s] >= INF: continue
                dur = runs[j - 1][1] - runs[s][0]
                c = cost[li - 1][s] + ((dur - exp) / (0.25 * exp + 0.12)) ** 2 - 6 * min(gap_after[j - 1], 0.8)
                if c < best: best, bk = c, s
            cost[li][j], back[li][j] = best, bk
    segs, j = [], m
    for li in range(n, 0, -1):
        s = back[li][j]; segs.append((runs[s][0], runs[j - 1][1])); j = s
    return cost[n][m], segs[::-1]
speech = sum(e - s for s, e in runs); a, b = 0.12, speech / sum(nh) * 0.9
for _ in range(3):                                        # refit a, b to the segmentation
    _, segs = solve(a, b)
    d = np.array([e - s for s, e in segs]); h = np.array(nh, dtype=float)
    if len(set(nh)) > 1: b, a = np.polyfit(h, d, 1)
    else: a, b = 0.0, float(np.median(d / h))
    a, b = max(0.0, a), max(0.08, b)
_, segs = solve(a, b)
def lev(y):
    k = len(y) // 2205; rr = np.sqrt((y[:k * 2205].reshape(k, 2205) ** 2).mean(1)); al = rr[rr > 10 ** (-40 / 20)]
    return 20 * np.log10(np.sqrt((al ** 2).mean())) if len(al) else -60
res, bad = {}, []
starts = [s for s, _ in segs] + [len(f) / R + 0.4]; ends = [0.0] + [e for _, e in segs]
for k, (it, (s, e)) in enumerate(zip(items, segs)):
    a0 = max((ends[k] + s) / 2 if k else 0, s - 0.15); b0 = min((e + starts[k + 1]) / 2, e + 0.3)
    dur, exp = e - s, a + b * nh[k]
    if abs(dur - exp) > 0.45 * exp + 0.25: bad.append('%s %.2fs (expected %.2fs)' % (it['text'], dur, exp))
    y = f[int(a0 * R):int(b0 * R)].copy(); y = y * 10 ** ((-20 - lev(y)) / 20)
    aa = np.abs(y); t0, c = 0.7, 0.891; o = aa > t0; y[o] = np.sign(y[o]) * (t0 + (c - t0) * np.tanh((aa[o] - t0) / (c - t0)))
    fade = int(0.008 * R); y[:fade] *= np.linspace(0, 1, fade); y[-fade:] *= np.linspace(1, 0, fade)
    p = os.path.join(out, it['id'] + '.wav'); ow = wave.open(p, 'wb'); ow.setnchannels(1); ow.setsampwidth(2); ow.setframerate(R)
    ow.writeframes((np.clip(y, -1, 1) * 32767).astype(np.int16).tobytes()); ow.close()
    subprocess.run(['afconvert', '-f', 'mp4f', '-d', 'aac', '-b', '96000', p, p[:-4] + '.mp4'], check=True); os.remove(p)
    res[it['id']] = {'text': it['text'], 'sec': round(b0 - a0, 2), 'speech': round(dur, 2)}
cut_gaps = sorted(starts[k + 1] - segs[k][1] for k in range(n - 1))
json.dump(res, open(os.path.join(out, tag + '.cut.json'), 'w'), ensure_ascii=False)
print('%s: %d lines from %d bursts; fit %.2f + %.2f s/hanzi; shortest cut silence %.0f ms; %s'
      % (tag, n, m, a, b, (cut_gaps[0] if cut_gaps else 0) * 1000, 'ok' if not bad else 'CHECK: ' + '; '.join(bad)))
sys.exit(1 if bad else 0)

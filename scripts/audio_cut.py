"""Cut one ElevenLabs batch (one line per clip) into its lines.

Each clip is levelled to -20 dB and encoded as AAC.

usage: python3 scripts/audio_cut.py <url> <batch.json: list of {id, text}> <outdir>

Needs macOS: it decodes and encodes with `afconvert` (part of macOS), and numpy.

The speech is split into bursts at real silences (< -42 dB, >= 60 ms). A dynamic programme then
groups consecutive bursts into exactly one segment per line, preferring cuts at long silences and
segment lengths that fit each line's character count (fitted to this batch). Writes
<outdir>/<id>.mp4 per line and <outdir>/<tag>.cut.json (id -> text, clip seconds, speech seconds),
keeps the downloaded <tag>.mp3 so a re-run does not download it again, and removes every temporary
WAV. Prints any line whose length or rate looks wrong, and exits 1 then.
"""

import json
import os
import subprocess
import sys
import wave
from typing import Any

import numpy as np

from console import utf8_output

FRAME_SEC = 0.01  # loudness frames for burst detection
LEVEL_FRAME_SEC = 0.05  # loudness frames for clip levelling
RATE = 44100  # the decoded WAV's sample rate (afconvert is asked for it)


# (start, end) in seconds
Span = tuple[float, float]
# a numpy array of samples; numpy is only installed on the Mac that cuts the audio
Samples = Any


def decode(mp3: str, wav: str) -> tuple[Samples, int]:
    """Mono 16-bit samples (floats in -1..1) and sample rate of an MP3, through a temporary WAV."""
    subprocess.run(
        ["afconvert", "-f", "WAVE", "-d", f"LEI16@{RATE}", "-c", "1", mp3, wav], check=True
    )
    try:
        with wave.open(wav) as w:
            rate = w.getframerate()
            x = np.frombuffer(w.readframes(w.getnframes()), dtype=np.int16)
    finally:
        os.remove(wav)
    return x.astype(float) / 32768, rate


def bursts(f: Samples, rate: int) -> list[Span]:
    """(start, end) seconds of each speech burst: frames above -42 dB, bridging gaps under 60 ms,
    at least 40 ms long."""
    fl = max(1, int(round(FRAME_SEC * rate)))
    fr = np.sqrt((f[: len(f) // fl * fl].reshape(-1, fl) ** 2).mean(1))
    loud = fr > 10 ** (-42 / 20)
    bridge, shortest = int(round(0.06 / FRAME_SEC)), int(round(0.04 / FRAME_SEC))
    runs: list[Span] = []
    i = 0
    while i < len(loud):
        if loud[i]:
            j = i
            while j < len(loud) and (
                loud[j] or (j + bridge < len(loud) and loud[j : j + bridge].any())
            ):
                j += 1
            if j - i >= shortest:
                runs.append((i * fl / rate, j * fl / rate))
            i = j
        else:
            i += 1
    return runs


def segment(runs: list[Span], nh: list[int]) -> tuple[list[Span], float, float]:
    """Group the bursts into one (start, end) segment per line; nh is each line's hanzi count.
    Returns (segs, a, b) where a + b * hanzi is the fitted expected speech length."""
    n, m = len(nh), len(runs)
    gap_after = [runs[k + 1][0] - runs[k][1] for k in range(m - 1)] + [1.0]

    def solve(a: float, b: float) -> tuple[float, list[Span]]:
        """a + b * hanzi = expected seconds of speech; returns (cost, segments)."""
        INF = 1e18
        cost = np.full((n + 1, m + 1), INF)
        back = np.zeros((n + 1, m + 1), dtype=int)
        cost[0][0] = 0
        for li in range(1, n + 1):
            exp = a + b * nh[li - 1]
            for j in range(li, m - (n - li) + 1):  # line li ends with burst j-1
                best, bk = INF, 0
                for s in range(li - 1, j):  # line li starts with burst s
                    if cost[li - 1][s] >= INF:
                        continue
                    dur = runs[j - 1][1] - runs[s][0]
                    c = (
                        cost[li - 1][s]
                        + ((dur - exp) / (0.25 * exp + 0.12)) ** 2
                        - 6 * min(gap_after[j - 1], 0.8)
                    )
                    if c < best:
                        best, bk = c, s
                cost[li][j], back[li][j] = best, bk
        segs: list[Span] = []
        j = m
        for li in range(n, 0, -1):
            s = back[li][j]
            segs.append((runs[s][0], runs[j - 1][1]))
            j = s
        return cost[n][m], segs[::-1]

    speech = sum(e - s for s, e in runs)
    a, b = 0.12, speech / sum(nh) * 0.9
    for _ in range(3):  # refit a, b to the segmentation
        _, segs = solve(a, b)
        d = np.array([e - s for s, e in segs])
        h = np.array(nh, dtype=float)
        if len(set(nh)) > 1:
            b, a = np.polyfit(h, d, 1)
        else:
            a, b = 0.0, float(np.median(d / h))
        a, b = max(0.0, a), max(0.08, b)
    _, segs = solve(a, b)
    return segs, a, b


def level_db(y: Samples, rate: int) -> float:
    """Loudness in dB of the frames above -40 dB (-60 when there are none)."""
    k = max(1, int(round(LEVEL_FRAME_SEC * rate)))
    nk = len(y) // k
    rr = np.sqrt((y[: nk * k].reshape(nk, k) ** 2).mean(1))
    al = rr[rr > 10 ** (-40 / 20)]
    return float(20 * np.log10(np.sqrt((al**2).mean()))) if len(al) else -60.0


def levelled(y: Samples, rate: int) -> Samples:
    """y at -20 dB, with a soft limiter and 8 ms fades."""
    y = y * 10 ** ((-20 - level_db(y, rate)) / 20)
    aa = np.abs(y)
    t0, c = 0.7, 0.891
    o = aa > t0
    y[o] = np.sign(y[o]) * (t0 + (c - t0) * np.tanh((aa[o] - t0) / (c - t0)))
    fade = int(0.008 * rate)
    y[:fade] *= np.linspace(0, 1, fade)
    y[-fade:] *= np.linspace(1, 0, fade)
    return y


def write_clip(y: Samples, rate: int, path: str) -> None:
    """Level y and write it as AAC to path (.mp4)."""
    y = levelled(y, rate)
    wav = path[:-4] + ".wav"
    with wave.open(wav, "wb") as ow:
        ow.setnchannels(1)
        ow.setsampwidth(2)
        ow.setframerate(rate)
        ow.writeframes((np.clip(y, -1, 1) * 32767).astype(np.int16).tobytes())
    try:
        subprocess.run(
            ["afconvert", "-f", "mp4f", "-d", "aac", "-b", "96000", wav, path], check=True
        )
    finally:
        os.remove(wav)


def main(argv: list[str]) -> int:
    if len(argv) != 3:
        sys.exit(__doc__)
    url, bfile, out = argv
    with open(bfile, encoding="utf-8") as fh:
        items = json.load(fh)
    os.makedirs(out, exist_ok=True)
    tag = os.path.splitext(os.path.basename(bfile))[0]
    mp3 = os.path.join(out, tag + ".mp3")
    if not os.path.exists(mp3):
        subprocess.run(["curl", "-sfL", "-o", mp3, url], check=True)
    f, rate = decode(mp3, mp3[:-4] + ".wav")
    runs = bursts(f, rate)
    n, m = len(items), len(runs)
    if m < n:
        sys.exit(f"{tag}: {m} speech bursts for {n} lines")
    nh = [max(1, sum(1 for ch in it["text"] if "一" <= ch <= "鿿")) for it in items]
    segs, a, b = segment(runs, nh)
    res: dict[str, dict[str, Any]] = {}
    bad: list[str] = []
    starts = [s for s, _ in segs] + [len(f) / rate + 0.4]
    ends = [0.0] + [e for _, e in segs]
    for k, (it, (s, e)) in enumerate(zip(items, segs, strict=True)):
        a0 = max((ends[k] + s) / 2 if k else 0, s - 0.15)
        b0 = min((e + starts[k + 1]) / 2, e + 0.3)
        dur, exp = e - s, a + b * nh[k]
        if abs(dur - exp) > 0.45 * exp + 0.25:
            bad.append("{} {:.2f}s (expected {:.2f}s)".format(it["text"], dur, exp))
        write_clip(
            f[int(a0 * rate) : int(b0 * rate)].copy(), rate, os.path.join(out, it["id"] + ".mp4")
        )
        res[it["id"]] = {"text": it["text"], "sec": round(b0 - a0, 2), "speech": round(dur, 2)}
    cut_gaps = sorted(starts[k + 1] - segs[k][1] for k in range(n - 1))
    with open(os.path.join(out, tag + ".cut.json"), "w", encoding="utf-8") as fh:
        json.dump(res, fh, ensure_ascii=False)
    shortest = (cut_gaps[0] if cut_gaps else 0) * 1000
    print(
        f"{tag}: {n} lines from {m} bursts; fit {a:.2f} + {b:.2f} s/hanzi; "
        f"shortest cut silence {shortest:.0f} ms; {'ok' if not bad else 'CHECK: ' + '; '.join(bad)}"
    )
    return 1 if bad else 0


if __name__ == "__main__":
    utf8_output()
    sys.exit(main(sys.argv[1:]))

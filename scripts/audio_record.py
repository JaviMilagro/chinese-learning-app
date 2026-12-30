r"""Make the clips of a recording list from takes of its lines.

  python scripts/audio_record.py plan LIST TAKES    print the lines that have no take yet
  python scripts/audio_record.py build LIST TAKES   hear the takes and write the clips

LIST is a Markdown table `| Clip | Voice | Script | Chars |`. A script with 男： and 女： is one
clip of two voices; those marks are not spoken, 问： is. A take is one line said by one voice,
saved as TAKES/<key>.<n>.mp3 with the keys that `plan` prints. A key holds a hash of the line's
voice and text, so a changed line has no take. The takes are generated elsewhere, from the line's
text alone. A list or a take that is wrong stops the run with a message.

`build` hears every take with the two models of audio_check.py (same environment), uses the first
take both hear as written, or else the first that one hears, and lists the lines where no take has
both. TAKES/picks.json ({key: n}) overrides the choice, for a take judged by its pitch, and may name
only lines of LIST. A clip is assets/audio/exams/<clip with "/" as "_">.mp4, written whole or not at
all; its row has to be in assets/audio/README.md, and `build` prints the rows that are not.
"""

import hashlib
import json
import re
import sys
from fractions import Fraction
from pathlib import Path
from typing import Any

import audio_check as A
import words_export as W
from console import utf8_output

VOICES = {
    "yun": "4AfodMgwXps9oZFhHzoj",
    "zen": "omWy4HQol8DL9al1zHjw",
    "nostos": "PrVJber2pBJ1fsSkDgeo",
}
# who says a line of a two-voice script, and who reads the parts' instructions
SPEAKERS = {"男": "zen", "女": "yun"}
INSTRUCTIONS = "nostos"
NAMES = {"yun": "Yun", "zen": "Zen", "nostos": "Nostos"}
INSTRUCTION_VOICE = "(the instruction voice)"
FOLDER = "exams"
RATE = 44100
# seconds: from one speaker's last sound to the next one's first; the sound kept round a line;
# the least quiet in front of a clip
PAUSE = 0.7
BEFORE, AFTER, LEAD = 0.15, 0.3, 0.06

Line = tuple[str, str, str]  # key, voice, text
Clip = tuple[str, str, list[Line]]  # file, script, lines
Samples = Any


def parse(listing: str) -> list[Clip]:
    found: dict[str, Clip] = {}
    for line in (s.strip() for s in listing.splitlines()):
        if "|" not in line or re.fullmatch(r"\|[\s:|-]+|\| *Clip *\|.*", line):
            continue
        cells = re.fullmatch(
            r"\| *([\w-]+(?:/[\w-]+)+) *\| *([^|]+?) *\| *([^|]+?) *\| *\d+ *\|", line
        )
        if not cells:
            sys.exit(f"not a row of clip, voice, script and characters: {line}")
        clip, voice, script = cells.groups()
        name = clip.replace("/", "_")
        file = f"{FOLDER}/{name}.mp4"
        if file in found:
            sys.exit(f"{clip}: twice in the list")
        lines = [
            (f"{name}.{i}.{digest(who, text)}", who, text)
            for i, (who, text) in enumerate(said(clip, voice, script), 1)
        ]
        found[file] = (file, script, lines)
    return list(found.values())


def said(clip: str, voice: str, script: str) -> list[tuple[str, str]]:
    """(voice, text) of each line of a script."""
    parts = re.split("([男女])：", script)
    if len(parts) == 1:
        if voice == INSTRUCTION_VOICE:
            return [(INSTRUCTIONS, script)]
        if voice not in VOICES:
            sys.exit(f"{clip}: unknown voice {voice}")
        return [(voice, script)]
    if parts[0].strip():
        sys.exit(f"{clip}: text before the first speaker: {parts[0]}")
    lines = [(SPEAKERS[m], text) for m, text in zip(parts[1::2], parts[2::2], strict=True)]
    wanted = "+".join(dict.fromkeys(who for who, _ in lines))
    if voice != wanted:
        sys.exit(f"{clip}: the voice of this script is {wanted}, not {voice}")
    return lines


def digest(who: str, text: str) -> str:
    return hashlib.sha256(f"{who}|{text}".encode()).hexdigest()[:8]


def takes(folder: Path, key: str) -> list[Path]:
    return sorted(folder.glob(f"{key}.[0-9]*.mp3"), key=lambda p: int(p.stem.rsplit(".", 1)[1]))


def decode(path: Path) -> Samples:
    import av
    import numpy as np

    resample = av.AudioResampler(format="flt", layout="mono", rate=RATE)
    with av.open(str(path)) as container:
        parts = [
            out.to_ndarray().reshape(-1)
            for frame in container.decode(audio=0)
            for out in resample.resample(frame)
        ]
    parts += [out.to_ndarray().reshape(-1) for out in resample.resample(None)]
    return np.concatenate(parts).astype(float)


def kept(first: float, last: float) -> tuple[float, float, float]:
    """For speech from first to last: where the cut starts and ends, and the quiet to put in
    front of it."""
    return max(0.0, first - BEFORE), last + AFTER, max(0.0, LEAD - first)


def gap(tail: float, head: float) -> float:
    """The quiet to add between a line that ends in tail seconds of it and one that starts with
    head."""
    return max(0.0, PAUSE - tail - head)


def trimmed(x: Samples) -> Samples:
    """One line: its sound with a little round it, levelled."""
    import numpy as np

    import audio_cut as C  # it needs numpy, which CI has not

    runs = C.bursts(x, RATE)
    start, end, quiet = kept(runs[0][0], runs[-1][1])
    y = C.levelled(x[int(start * RATE) : int(end * RATE)].copy(), RATE)
    return np.concatenate([np.zeros(int(quiet * RATE)), y])


def joined(lines: list[Samples]) -> Samples:
    """The lines one after another, PAUSE from speech to speech."""
    import numpy as np

    import audio_cut as C

    out = lines[0]
    for line in lines[1:]:
        tail = len(out) / RATE - C.bursts(out, RATE)[-1][1]
        head = C.bursts(line, RATE)[0][0]
        out = np.concatenate([out, np.zeros(int(gap(tail, head) * RATE)), line])
    return out


def encode(y: Samples, path: Path) -> None:
    import av
    import numpy as np

    path.parent.mkdir(parents=True, exist_ok=True)
    with av.open(str(path), "w", format="mp4") as container:
        stream: Any = container.add_stream("aac", rate=RATE, layout="mono")
        stream.bit_rate = 96000
        frame = av.AudioFrame.from_ndarray(
            np.clip(y, -1, 1).astype(np.float32).reshape(1, -1), format="fltp", layout="mono"
        )
        # without the time stamp the encoder's priming is not cut, and the sound starts late
        frame.sample_rate, frame.pts, frame.time_base = RATE, 0, Fraction(1, RATE)
        fifo = av.AudioFifo()
        fifo.write(frame)
        while (chunk := fifo.read(1024, partial=True)) is not None:
            for packet in stream.encode(chunk):
                container.mux(packet)
        for packet in stream.encode(None):
            container.mux(packet)


def choose(
    text: str, heard: dict[int, list[str]], reading: A.Reading, pinyin: str = ""
) -> tuple[int, int]:
    """(take, how many of the two models hear it as written) for the best take, the first of the
    best."""
    wanted = reading(A.suffixless(text), A.particles(text, pinyin))

    def score(n: int) -> int:
        return sum(A.matches(wanted, A.suffixless(t), reading) for t in heard[n])

    best = max(sorted(heard), key=score)
    return best, score(best)


def row(file: str, script: str, lines: list[Line]) -> str:
    voices = " + ".join(dict.fromkeys(NAMES[who] for _, who, _ in lines))
    return f"| `{file}` | {voices} | {script} | HSK mock papers |"


def build(clips: list[Clip], folder: Path, listener: Any, reading: A.Reading) -> int:
    record = folder / "heard.json"
    heard: dict[str, list[str]] = (  # by the hash of the take's file
        json.loads(record.read_text(encoding="utf-8")) if record.is_file() else {}
    )
    picks_file = folder / "picks.json"
    picks = json.loads(picks_file.read_text(encoding="utf-8")) if picks_file.is_file() else {}
    # every take and pick is looked for before the first clip is written
    stray = sorted(set(picks) - {key for _, _, lines in clips for key, _, _ in lines})
    if stray:
        sys.exit(f"picks.json: no line of the list has the key {', '.join(stray)}")
    found: dict[str, dict[int, Path]] = {}
    for _, _, lines in clips:
        for key, _, text in lines:
            found[key] = {int(p.stem.rsplit(".", 1)[1]): p for p in takes(folder, key)}
            if not found[key]:
                sys.exit(f"{key} {text}: no take")
            if key in picks and picks[key] not in found[key]:
                sys.exit(f"{key}: picks.json names take {picks[key]}, which is not there")
    doubtful = []
    for file, _, lines in clips:
        parts = []
        for key, _, text in lines:
            own = {}
            for n, path in found[key].items():
                content = hashlib.sha256(path.read_bytes()).hexdigest()
                if content not in heard:
                    heard[content] = listener.transcripts(listener.samples(path))
                own[n] = heard[content]
            n, agreed = choose(text, own, reading)
            if key in picks:
                n = picks[key]
            elif agreed < 2:
                doubtful.append(f"{key} {text} take {n}: {own}")
            parts.append(trimmed(decode(found[key][n])))
            print(f"{key}: take {n} of {len(found[key])}, {text} heard {own[n]}", flush=True)
        target = A.AUDIO / file
        whole = target.with_suffix(".tmp")
        encode(joined(parts), whole)
        whole.replace(target)
        record.write_text(json.dumps(heard, ensure_ascii=False), encoding="utf-8")
    listed = W.recordings(A.AUDIO)
    for file, script, lines in clips:
        if script not in listed.get(file, set()):
            print(row(file, script, lines))
    print("\n".join(["Not heard as written by both models:", *doubtful]))
    return 0


def main(args: list[str]) -> int:
    if len(args) != 3 or args[0] not in ("plan", "build"):
        sys.exit(__doc__)
    command, listing, folder = args[0], Path(args[1]), Path(args[2])
    clips = parse(listing.read_text(encoding="utf-8"))
    if not clips:
        sys.exit(f"{listing}: no clip in it")
    if command == "build":
        return build(clips, folder, A.Listener(), A.pinyin_reading())
    for _, _, lines in clips:
        for key, who, text in lines:
            if not takes(folder, key):
                print(json.dumps([key, VOICES[who], text], ensure_ascii=False))
    return 0


if __name__ == "__main__":
    utf8_output()
    sys.exit(main(sys.argv[1:]))

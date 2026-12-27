r"""Make the clips of a recording list from takes of its lines.

  python scripts/audio_record.py plan LIST TAKES    print the lines that have no take yet
  python scripts/audio_record.py build LIST TAKES   hear the takes and write the clips

LIST is a Markdown table `| Clip | Voice | Script | Chars |`. A script with 男： and 女： is one
clip of two voices; those marks are not spoken, 问： is. A take is one line said by one voice,
saved as TAKES/<key>.<n>.mp3 with the keys that `plan` prints. The takes are generated
elsewhere, from the line's text alone.

`build` hears every take with the two models of audio_check.py (same environment), uses the first
take both hear as written, or else the first that one hears, and lists the lines where no take has
both. TAKES/picks.json ({key: n}) overrides the choice, for a take judged by its pitch. A clip is
assets/audio/exams/<clip with "/" as "_">.mp4; its row has to be in assets/audio/README.md, and
`build` prints the rows that are not.
"""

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
    found = []
    for clip, voice, script in re.findall(
        r"^\| (\S+/\S+) \| (.+?) \| (.+?) \| \d+ \|$", listing, re.M
    ):
        name = clip.replace("/", "_")
        parts = re.split("([男女])：", script)
        if len(parts) > 1:
            said = [(SPEAKERS[m], text) for m, text in zip(parts[1::2], parts[2::2], strict=True)]
        else:
            said = [(voice if voice in VOICES else INSTRUCTIONS, script)]
        lines = [(f"{name}.{i}", who, text) for i, (who, text) in enumerate(said, 1)]
        found.append((f"{FOLDER}/{name}.mp4", script, lines))
    return found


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


def trimmed(x: Samples) -> Samples:
    """One line: its sound with a little round it, levelled."""
    import numpy as np

    import audio_cut as C  # it needs numpy, which CI has not

    runs = C.bursts(x, RATE)
    first, last = runs[0][0], runs[-1][1]
    cut = x[max(0, int((first - BEFORE) * RATE)) : int((last + AFTER) * RATE)].copy()
    y = C.levelled(cut, RATE)
    quiet = np.zeros(max(0, int((LEAD - first) * RATE)))
    return np.concatenate([quiet, y])


def joined(lines: list[Samples]) -> Samples:
    """The lines one after another, PAUSE from speech to speech."""
    import numpy as np

    import audio_cut as C

    out = lines[0]
    for line in lines[1:]:
        tail = len(out) / RATE - C.bursts(out, RATE)[-1][1]
        head = C.bursts(line, RATE)[0][0]
        gap = np.zeros(max(0, int((PAUSE - tail - head) * RATE)))
        out = np.concatenate([out, gap, line])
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


def choose(text: str, heard: dict[int, list[str]], reading: A.Reading) -> tuple[int, int]:
    """(take, how many of the two models hear it as written) for the best take, the first of the
    best."""
    wanted = reading(A.suffixless(text))

    def score(n: int) -> int:
        return sum(reading(A.suffixless(t)) == wanted for t in heard[n])

    best = max(sorted(heard), key=score)
    return best, score(best)


def row(file: str, script: str, lines: list[Line]) -> str:
    voices = " + ".join(dict.fromkeys(NAMES[who] for _, who, _ in lines))
    return f"| `{file}` | {voices} | {script} | HSK mock papers |"


def build(clips: list[Clip], folder: Path) -> int:
    listener = A.Listener()
    reading = A.pinyin_reading()
    record = folder / "heard.json"
    heard: dict[str, list[str]] = (
        json.loads(record.read_text(encoding="utf-8")) if record.is_file() else {}
    )
    picks_file = folder / "picks.json"
    picks = json.loads(picks_file.read_text(encoding="utf-8")) if picks_file.is_file() else {}
    doubtful = []
    for file, _, lines in clips:
        said = []
        for key, _, text in lines:
            found = {int(p.stem.rsplit(".", 1)[1]): p for p in takes(folder, key)}
            if not found:
                sys.exit(f"{key}: no take")
            for path in found.values():
                if path.name not in heard:
                    heard[path.name] = listener.transcripts(listener.samples(path))
            own = {n: heard[p.name] for n, p in found.items()}
            n, agreed = choose(text, own, reading)
            if key in picks:
                n = picks[key]
            elif agreed < 2:
                doubtful.append(f"{key} {text} take {n}: {own}")
            said.append(trimmed(decode(found[n])))
            print(f"{key}: take {n} of {len(found)}, {text} heard {own[n]}", flush=True)
        encode(joined(said), A.AUDIO / file)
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
        return build(clips, folder)
    for _, _, lines in clips:
        for key, who, text in lines:
            if not takes(folder, key):
                print(json.dumps([key, VOICES[who], text], ensure_ascii=False))
    return 0


if __name__ == "__main__":
    utf8_output()
    sys.exit(main(sys.argv[1:]))

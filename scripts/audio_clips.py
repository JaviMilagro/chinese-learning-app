r"""Record draft Listening clips and release them.

  python scripts/audio_clips.py TAKES --plan [CLIP ...]           what a run would spend
  python scripts/audio_clips.py TAKES --limit CREDITS [CLIP ...]  record, build and release

The batch is every draft of data/drafts/listening/, or the clips named. Lines are read by Yun (A)
and Zen (B and a narrator), spoken questions by Nostos, with ElevenLabs eleven_v4 and the voices'
default settings. A credit is a character of the text sent. A run that would spend more than
--limit stops before it asks for anything.

TAKES is a folder kept outside the repository. A take is saved there as soon as it arrives, under
its voice and a hash of its voice and text, so a run that stops is run again and records nothing
twice. A line that two clips share is recorded once.

The two models of audio_check.py hear every take. A clip is released when each of its lines has a
take that audio_check.py would pass, or one picked by hand in TAKES/picks.json ({key: n}); the
others stay drafts and are listed. --retake records one more take of each line that has none.

Releasing a clip writes its recordings to assets/audio/listening/ with their manifest, measures the
times, bars and question lengths from them, moves the clip to data/content/listening/clips.json,
and adds its ids to released_ids.txt and its count to content_check.py. No number is typed by hand.
The run ends with audio_check.py over the recordings and content_check.py over the content.

A real run needs ELEVENLABS_API_KEY in the environment (no .env file is read) and the environment
of audio_check.py with scripts/requirements.txt installed too. --plan needs neither.
"""

import argparse
import json
import math
import os
import re
import sys
import urllib.error
import urllib.request
from dataclasses import dataclass
from pathlib import Path
from typing import Any

import audio_check as A
import audio_record as R
import content_check as C
import paper_check
from console import utf8_output

MODEL = "eleven_v4"
API = "https://api.elevenlabs.io/v1/text-to-speech/{voice}?output_format=mp3_44100_128"
SPEAKERS = {"A": "yun", "B": "zen", "narrator": "zen"}
ASKER = "nostos"
FOLDER = "listening"
# docs/listening.md 7.2: the quiet between two lines at each level, in seconds
PAUSES = {1: 0.9, 2: 0.75, 3: 0.6, 4: 0.45, 5: 0.35, 6: 0.3, 7: 0.25}
# seconds from the start of a line's slot to its first sound
LEAD = 0.3
BARS, LOW, HIGH = 4, 12, 40

Clip = dict[str, Any]


@dataclass(frozen=True)
class Paths:
    root: Path

    @property
    def content(self) -> Path:
        return self.root / "data" / "content"

    @property
    def released(self) -> Path:
        return self.content / "listening" / "clips.json"

    @property
    def drafts(self) -> Path:
        return self.root / "data" / "drafts"

    @property
    def assets(self) -> Path:
        return self.root / "assets"

    @property
    def manifest(self) -> Path:
        return self.assets / "audio" / FOLDER / "manifest.json"

    @property
    def ids(self) -> Path:
        return self.root / "scripts" / "listening" / "released_ids.txt"

    @property
    def checker(self) -> Path:
        return self.root / "scripts" / "content_check.py"

    @property
    def record(self) -> Path:
        return self.root / "scripts" / "audio" / "checked.json"


@dataclass(frozen=True)
class Said:
    key: str
    voice: str
    text: str


def said(voice: str, text: str) -> Said:
    return Said(f"{voice}.{R.digest(voice, text)}", voice, text)


def line_said(line: Clip) -> Said:
    return said(SPEAKERS[line["speaker"]], line["zh"])


def questions(clip: Clip) -> list[Clip]:
    return [q for q in clip["questions"] if q["format"] == "spoken_mcq"]


def of_clip(clip: Clip) -> list[Said]:
    lines = [line_said(n) for n in clip["lines"]]
    return lines + [said(ASKER, q["promptZh"]) for q in questions(clip)]


def of_batch(batch: list[Clip]) -> dict[str, Said]:
    return {s.key: s for clip in batch for s in of_clip(clip)}


class Studio:
    """What a run needs from outside: ElevenLabs, the two models and the sound. The tests stand in
    for all of it."""

    def __init__(self, key: str) -> None:
        self.key = key
        self.listener = A.Listener()  # loaded before anything is paid for

    def speak(self, voice: str, text: str) -> bytes:
        request = urllib.request.Request(
            API.format(voice=R.VOICES[voice]),
            data=json.dumps({"text": text, "model_id": MODEL}).encode("utf-8"),
            headers={"xi-api-key": self.key, "Content-Type": "application/json"},
        )
        # never asked twice: a request that failed on the way back may have been charged
        try:
            with urllib.request.urlopen(request, timeout=120) as answer:
                sound: bytes = answer.read()
        except urllib.error.HTTPError as error:
            why = error.read().decode("utf-8", "replace")[:300]
            sys.exit(f"ElevenLabs answered {error.code} for {text}: {why}")
        except OSError as error:
            sys.exit(f"ElevenLabs did not answer for {text}: {error}")
        if not sound:
            sys.exit(f"ElevenLabs sent no sound for {text}")
        return sound

    def transcripts(self, path: Path) -> list[str]:
        return self.listener.transcripts(self.listener.samples(path))

    def line(self, path: Path) -> tuple[Any, float, float]:
        """(samples, first sound, last sound) of a take, trimmed and levelled; in seconds."""
        import audio_cut  # it needs numpy, which CI has not

        samples = R.trimmed(R.decode(path))
        runs = audio_cut.bursts(samples, R.RATE)
        return samples, runs[0][0], runs[-1][1]

    def length(self, samples: Any) -> float:
        return len(samples) / R.RATE

    def mix(self, parts: list[tuple[float, Any]], total: float) -> Any:
        """Each part at its second, in total seconds of silence."""
        import numpy as np

        out = np.zeros(round(total * R.RATE))
        for at, samples in parts:
            start = round(at * R.RATE)
            out[start : start + len(samples)] = samples
        return out

    def bars(self, samples: Any, first: float, last: float) -> list[int]:
        """The loudness of each quarter of the speech, as the height of a waveform bar."""
        import numpy as np

        speech = samples[round(first * R.RATE) : round(last * R.RATE)]
        loud = [float(np.sqrt((part**2).mean())) for part in np.array_split(speech, BARS)]
        top = max(loud) or 1.0
        return [round(LOW + (HIGH - LOW) * value / top) for value in loud]

    def encode(self, samples: Any, path: Path) -> None:
        R.encode(samples, path)


def read(path: Path) -> Any:
    return json.loads(path.read_text(encoding="utf-8"))


def write(path: Path, text: str) -> None:
    """Whole or not at all."""
    path.parent.mkdir(parents=True, exist_ok=True)
    part = path.with_name(path.name + ".tmp")
    part.write_bytes(text.encode("utf-8"))
    part.replace(path)


def one_per_line(clips: list[Clip]) -> str:
    return "[\n" + ",\n".join(json.dumps(c, ensure_ascii=False) for c in clips) + "\n]\n"


def draft_files(paths: Paths) -> list[Path]:
    return sorted((paths.drafts / "listening").glob("*.json"))


def drop_drafts(paths: Paths, released: set[str]) -> None:
    for path in draft_files(paths):
        clips = read(path)
        left = [c for c in clips if c["id"] not in released]
        if not left:
            path.unlink()
        elif len(left) < len(clips):
            write(path, one_per_line(left))


def settle(paths: Paths) -> None:
    """The lists that follow from the released clips, and no released clip left among the drafts:
    a release that stopped half way is finished here."""
    clips = read(paths.released)
    listed = paths.ids.read_text(encoding="utf-8")
    ids = [c["id"] for c in clips] + [q["id"] for c in clips for q in c["questions"]]
    new = [i for i in ids if i not in set(listed.split("\n"))]
    if new:
        write(paths.ids, listed + "".join(f"{i}\n" for i in new))
    source = paths.checker.read_text(encoding="utf-8")
    counted, found = re.subn(r'("listening/clips\.json": )\d+', rf"\g<1>{len(clips)}", source)
    if found != 1:
        sys.exit(f"{paths.checker}: no one count of listening/clips.json")
    if counted != source:
        write(paths.checker, counted)
    C.EXPECTED["listening/clips.json"] = len(clips)
    drop_drafts(paths, {c["id"] for c in clips})


def draft_errors(paths: Paths) -> list[str]:
    result = C.check(paths.content, paths.assets, drafts=paths.drafts)
    exam, quiz = (C.schema_validator(n).is_valid for n in ("exam", "quiz"))
    shaped = (C.schema_validator("listening-clips").is_valid, C.draft_clip_validator().is_valid)
    repeated = paper_check.clip_repeats(paths.content, paths.drafts, *shaped, exam, quiz)
    return result.errors + repeated


class Takes:
    """The folder of takes, with what the models heard in each and the picks made by hand."""

    def __init__(self, folder: Path, reading: A.Reading) -> None:
        self.folder, self.reading = folder, reading
        self.heard: dict[str, list[str]] = self.load("heard.json")  # by the hash of the file
        self.picks: dict[str, int] = self.load("picks.json")

    def load(self, name: str) -> dict[str, Any]:
        path = self.folder / name
        found: dict[str, Any] = read(path) if path.is_file() else {}
        return found

    def of(self, key: str) -> dict[int, Path]:
        return {int(p.stem.rsplit(".", 1)[1]): p for p in R.takes(self.folder, key)}

    def save(self, key: str, sound: bytes) -> None:
        self.folder.mkdir(parents=True, exist_ok=True)
        part = self.folder / f"{key}.part"
        part.write_bytes(sound)
        part.replace(self.folder / f"{key}.{max(self.of(key), default=0) + 1}.mp3")

    def passes(self, text: str, heard: list[str]) -> bool:
        return A.is_ok(f"{FOLDER}/take", [text], heard, self.reading)

    def refused(self, line: Said) -> bool:
        """Every take has been heard and none passes, and none was picked."""
        own = [self.heard.get(A.digest(p)) for p in self.of(line.key).values()]
        if not own or line.key in self.picks:
            return False
        return all(h is not None and not self.passes(line.text, h) for h in own)

    def listen(self, line: Said, studio: Studio) -> None:
        for path in self.of(line.key).values():
            content = A.digest(path)
            if content not in self.heard:
                self.heard[content] = studio.transcripts(path)
                write(self.folder / "heard.json", json.dumps(self.heard, ensure_ascii=False))

    def chosen(self, line: Said) -> Path | None:
        found = self.of(line.key)
        if line.key in self.picks:
            if self.picks[line.key] not in found:
                sys.exit(f"{line.key}: picks.json names a take that is not there")
            return found[self.picks[line.key]]
        heard = {n: self.heard[A.digest(p)] for n, p in found.items()}
        good = {n: h for n, h in heard.items() if self.passes(line.text, h)}
        return found[R.choose(line.text, good, self.reading)[0]] if good else None


def release(paths: Paths, clip: Clip, takes: dict[str, Path], studio: Studio) -> None:
    """Write the clip's recordings, then move it from the drafts with what was measured."""
    cid, folder = clip["id"], paths.manifest.parent
    manifest: dict[str, str] = read(paths.manifest) if paths.manifest.is_file() else {}
    audio: dict[str, Any] = {"full": f"{FOLDER}/{cid}.mp4", "lines": {}}

    def keep(name: str, samples: Any, text: str) -> str:
        folder.mkdir(parents=True, exist_ok=True)
        part = folder / f"{name}.part"
        studio.encode(samples, part)
        part.replace(folder / f"{name}.mp4")
        manifest[name] = text
        return f"{FOLDER}/{name}.mp4"

    lines, parts, start = [], [], 0
    for line in clip["lines"]:
        samples, first, last = studio.line(takes[line_said(line).key])
        at = start + LEAD - first
        # whole seconds, as the released clips have them, with the level's quiet after the speech
        end = math.ceil(
            max(start + (last - first) + PAUSES[clip["level"]], at + studio.length(samples))
        )
        parts.append((at, samples))
        name = f"{cid}_l{line['id']}"
        audio["lines"][str(line["id"])] = keep(name, samples, line["zh"])
        timed = {"id": line["id"], "speaker": line["speaker"], "startSec": start, "endSec": end}
        timed["bars"] = studio.bars(samples, first, last)
        lines.append(timed | {k: v for k, v in line.items() if k not in timed})
        start = end
    keep(cid, studio.mix(parts, start), f"the lines of `{cid}`")

    asked = []
    for q in clip["questions"]:
        if q["format"] == "spoken_mcq":
            samples, _, _ = studio.line(takes[said(ASKER, q["promptZh"]).key])
            name = f"{cid}_q{q['id'].rsplit('/q', 1)[1]}"
            src = keep(name, samples, q["promptZh"])
            real = C.seconds(folder / f"{name}.mp4")
            if real is None:
                sys.exit(f"{name}.mp4: cannot read its length")
            spoken = {"src": src, "sec": math.ceil(real)}
            heard: Clip = {}
            for key, value in q.items():
                heard[key] = value
                if key == "promptPinyin":
                    heard["spoken"] = spoken
            q = heard if "spoken" in heard else q | {"spoken": spoken}
        asked.append(q)

    moved: Clip = {}
    for key, value in clip.items():
        if key == "lines":
            moved["audio"] = audio
        moved[key] = value
    moved |= {"lines": lines, "questions": asked}
    write(paths.manifest, json.dumps(manifest, ensure_ascii=False, indent=1) + "\n")
    write(paths.released, one_per_line([*read(paths.released), moved]))
    settle(paths)


def check_recordings(paths: Paths, studio: Studio, reading: A.Reading) -> list[str]:
    """audio_check.py over the recordings: what is left to judge."""
    record: dict[str, A.Entry] = read(paths.record) if paths.record.is_file() else {}
    folder = paths.assets / "audio"
    record = A.listen(record, reading, folder, paths.released, studio.listener)
    write(paths.record, A.render(record))
    return A.problems(folder, record, reading, paths.released)


def run(paths: Paths, args: argparse.Namespace, make_studio: Any) -> int:
    takes = Takes(args.takes, A.pinyin_reading())
    if not args.plan:
        settle(paths)
    errors = draft_errors(paths)
    if errors:
        print("\n".join(errors))
        print("Nothing recorded: content_check.py has errors.")
        return 1
    drafts = {c["id"]: c for path in draft_files(paths) for c in read(path)}
    unknown = [i for i in args.clips if i not in drafts]
    if unknown:
        sys.exit(f"no such draft: {', '.join(unknown)}")
    batch = [drafts[i] for i in dict.fromkeys(args.clips)] if args.clips else list(drafts.values())
    lines = of_batch(batch)

    wanted = [
        s for s in lines.values() if not takes.of(s.key) or (args.retake and takes.refused(s))
    ]
    credits = sum(len(s.text) for s in wanted)
    print(
        f"{len(batch)} clips, {len(lines)} recordings: {len(wanted)} takes to record, "
        f"{credits} credits."
    )
    if args.plan:
        return 0
    if credits > args.limit:
        print(f"Nothing recorded: {credits} credits is over the limit of {args.limit}.")
        return 1
    if not batch:
        return 0

    studio = make_studio()
    for n, line in enumerate(wanted, 1):
        takes.save(line.key, studio.speak(line.voice, line.text))
        print(f"{n}/{len(wanted)} {line.key} {line.text}", flush=True)
    for line in lines.values():
        takes.listen(line, studio)

    held = []
    for clip in batch:
        found = {s.key: takes.chosen(s) for s in of_clip(clip)}
        chosen = {key: path for key, path in found.items() if path is not None}
        if len(chosen) < len(found):
            held.append(clip["id"])
            for s in of_clip(clip):
                if s.key not in chosen:
                    heard = [takes.heard[A.digest(p)] for p in takes.of(s.key).values()]
                    print(f"{clip['id']}: {s.key} {s.text} not heard as written: {heard}")
            continue
        release(paths, clip, chosen, studio)
        print(f"released {clip['id']}", flush=True)

    unjudged = check_recordings(paths, studio, takes.reading)
    errors = draft_errors(paths)
    print("\n".join([*unjudged, *errors]))
    print(f"{len(batch) - len(held)} clips released, {len(held)} still drafts.")
    return 1 if held or unjudged or errors else 0


def arguments(argv: list[str]) -> argparse.Namespace:
    parser = argparse.ArgumentParser(prog="audio_clips.py", allow_abbrev=False)
    parser.add_argument("takes", type=Path, help="folder of the takes, outside the repository")
    parser.add_argument("clips", nargs="*", help="draft clips; all of them when none is named")
    spend = parser.add_mutually_exclusive_group(required=True)
    spend.add_argument("--plan", action="store_true", help="only say what a run would spend")
    spend.add_argument("--limit", type=int, help="the most credits this run may spend")
    parser.add_argument("--retake", action="store_true", help="one more take of a refused line")
    return parser.parse_intermixed_args(argv)


def main(argv: list[str]) -> int:
    args = arguments(argv)

    def studio() -> Studio:
        key = os.environ.get("ELEVENLABS_API_KEY")
        if not key:
            sys.exit("Nothing recorded: set ELEVENLABS_API_KEY in the environment.")
        return Studio(key)

    return run(Paths(C.ROOT), args, studio)


if __name__ == "__main__":
    utf8_output()
    sys.exit(main(sys.argv[1:]))

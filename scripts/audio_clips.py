r"""Record draft Listening clips and release them.

  python scripts/audio_clips.py TAKES --plan [CLIP ...]           what a run would spend
  python scripts/audio_clips.py TAKES --limit CREDITS [CLIP ...]  record, build and release

The batch is every draft of data/drafts/listening/, or the clips named. Lines are read by Yun (A)
and Zen (B and a narrator), spoken questions by Nostos, with ElevenLabs eleven_v4 and the voices'
default settings. At HSK 1 "[slowly] " is sent before each text. ElevenLabs takes about 0.43 credit
for each character sent with this model (3 for 7), so --plan says the characters and an estimate of
the credits. A run whose estimate is over --limit stops before it asks for anything. What each
answer says it cost (its `character-cost` header) is counted as the run goes, the estimate where it
says nothing, and the run stops before a request that would pass the limit; once an answer counts
more than its estimate, the next estimates are raised in the same ratio. It stops the same way if
ElevenLabs says the key's own limit of credits is used up (quota_exceeded). A stopped run still
releases every clip whose takes are all there.

The voices read fast, so a take is slowed when it is trimmed, its pitch kept, to the pace of the
clip's level (PACES, in Chinese characters a minute from the first to the last sound), and never
below FLOOR of its own speed. ElevenLabs' `speed` setting does nothing on eleven_v4.

  python scripts/audio_clips.py TAKES --rebuild [CLIP ...]        build released clips again

--rebuild makes the recordings, times, bars and question lengths of released clips again from the
saved takes at the present pace and hears them as a release does. It keeps ids and texts and spends
nothing. A released clip that lacks takes in the folder is left as it is, named and counted; if it
was named on the command line, the run exits 1. A rebuild that was killed leaves new sound beside
old times until --rebuild runs again for that clip.

TAKES is a folder kept outside the repository. A take is saved there as soon as it arrives, under
its voice and a hash of its voice and the text sent, so a run that stops is run again and records
nothing twice, and a line that two clips share is recorded once. A take is kept as it came: another
pace is built from it again and spends nothing.

The two models of audio_check.py hear every take, and then every recording made from them. A clip
is released when each of its lines has a take that audio_check.py would pass and its recordings
pass too, or when a take was picked by hand in TAKES/picks.json ({key: n}); the others stay drafts
and are listed. --retake records one more take of each line that has none. A take with no sound, or
one whose trimmed recording is not heard as written, counts as not passing.

One run at a time: a second one stops before it asks for anything.

Releasing a clip writes its recordings to assets/audio/listening/ with their manifest, measures the
times, bars and question lengths from them, moves the clip to data/content/listening/clips.json,
and adds its ids to released_ids.txt and its count to content_check.py. No number is typed by hand.
The run ends with audio_check.py over the recordings and content_check.py over the content.

A real run needs ELEVENLABS_API_KEY in the environment (no .env file is read) and the environment
of audio_check.py with scripts/requirements.txt installed too. --plan needs neither.
"""

import argparse
import contextlib
import hashlib
import http.client
import json
import math
import os
import re
import shutil
import sys
import tempfile
import urllib.error
import urllib.request
from collections.abc import Iterator
from dataclasses import dataclass
from fractions import Fraction
from pathlib import Path
from typing import Any

import audio_check as A
import audio_record as R
import content_check as C
import paper_check
import sentences_build
from console import utf8_output

MODEL = "eleven_v4"
API = "https://api.elevenlabs.io/v1/text-to-speech/{voice}?output_format=mp3_44100_128"
SPEAKERS = {"A": "yun", "B": "zen", "narrator": "zen"}
ASKER = "nostos"
SENTENCE_VOICE = "yun"  # as the word cards' examples are read (audio_sentences.py)
LEVELS = (1, 2, 3)  # of the sentences of Build the sentence
FOLDER = "listening"
# docs/listening.md 7.2: the quiet between two lines at each level, in seconds
PAUSES = {1: 0.9, 2: 0.75, 3: 0.6, 4: 0.45, 5: 0.35, 6: 0.3, 7: 0.25}
# seconds from the start of a line's slot to its first sound
LEAD = 0.3
BARS, LOW, HIGH = 4, 12, 40
# the fastest a line is left, in Chinese characters a minute; a level not here is not slowed
PACES = {1: 200, 2: 230, 3: 260}
# the most a take is slowed, as a part of its own speed
FLOOR = 0.75
# what is sent before a text at these levels; it is not part of what the models compare with
TAGS = {1: "[slowly] "}
# ElevenLabs' price on MODEL: 3 credits for 7 characters
CREDITS = Fraction(3, 7)

Clip = dict[str, Any]
# what reading a file that is no sound, or has none, raises; av's errors are among these
UNREADABLE = (OSError, ValueError, IndexError, EOFError)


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
    sent: str  # the text with the level's tag: what is paid for
    pace: int | None
    pinyin: str = ""  # of a line: it says which 得 and 地 are the particle


def said(voice: str, text: str, level: int, pinyin: str = "") -> Said:
    sent = TAGS.get(level, "") + text
    return Said(f"{voice}.{R.digest(voice, sent)}", voice, text, sent, PACES.get(level), pinyin)


def line_said(line: Clip, level: int) -> Said:
    return said(SPEAKERS[line["speaker"]], line["zh"], level, line["pinyin"])


def estimate(text: str) -> int:
    """The credits a request for the text is expected to cost."""
    return math.ceil(len(text) * CREDITS)


def cost(wanted: list[Said]) -> tuple[str, int]:
    """What recording these asks for, in words and as estimated credits."""
    credits = sum(estimate(s.sent) for s in wanted)
    characters = sum(len(s.sent) for s in wanted)
    return f"{characters} characters, about {credits} credits", credits


def sentence_key(voice: str, text: str) -> str:
    """The key of a sentence of Build the sentence: it is sent as written."""
    return f"{voice}.{R.digest(voice, text)}"


def questions(clip: Clip) -> list[Clip]:
    return [q for q in clip["questions"] if q["format"] == "spoken_mcq"]


def of_clip(clip: Clip) -> list[Said]:
    lines = [line_said(n, clip["level"]) for n in clip["lines"]]
    return lines + [said(ASKER, q["promptZh"], clip["level"]) for q in questions(clip)]


def of_batch(batch: list[Clip]) -> dict[str, Said]:
    return {s.key: s for clip in batch for s in of_clip(clip)}


def tempo(text: str, seconds: float, pace: int | None) -> float:
    """The part of its speed a take of the text is played at, when its speech lasts seconds."""
    if pace is None:
        return 1.0
    # a digit or a letter is read as about one character
    now = sum(c.isalnum() for c in text) / seconds * 60
    return min(1.0, max(FLOOR, pace / now))


class QuotaExceeded(Exception):
    """ElevenLabs says the key may spend no more."""


class Studio:
    """What a run needs from outside: ElevenLabs, the two models and the sound. The tests stand in
    for all of it."""

    def __init__(self, key: str) -> None:
        self.key = key
        self.cost: int | None = None  # what the last answer said it cost
        self.listener = A.Listener()  # loaded before anything is paid for

    def speak(self, voice: str, text: str) -> bytes:
        body = {"text": text, "model_id": MODEL}
        request = urllib.request.Request(
            API.format(voice=R.VOICES[voice]),
            data=json.dumps(body).encode("utf-8"),
            headers={"xi-api-key": self.key, "Content-Type": "application/json"},
        )
        # never asked twice: a request that failed on the way back may have been charged
        try:
            with urllib.request.urlopen(request, timeout=120) as answer:
                sound: bytes = answer.read()
                said = str(getattr(answer, "headers", {}).get("character-cost", ""))
                self.cost = int(said) if said.isdecimal() else None
        except urllib.error.HTTPError as error:
            why = error.read().decode("utf-8", "replace").replace(self.key, "***")[:300]
            if error.code == 401 and "quota_exceeded" in why:
                raise QuotaExceeded from None
            sys.exit(f"ElevenLabs answered {error.code} for {text}: {why}")
        except http.client.HTTPException:
            sys.exit(f"ElevenLabs' answer for {text} was cut short")
        except OSError as error:
            sys.exit(f"ElevenLabs did not answer for {text}: {error}")
        if not sound:
            sys.exit(f"ElevenLabs sent no sound for {text}")
        if not self.decodes(sound):
            sys.exit(f"ElevenLabs sent something that is not audio for {text}; it is not kept")
        return sound

    def decodes(self, sound: bytes) -> bool:
        with tempfile.TemporaryDirectory() as folder:
            path = Path(folder) / "answer.mp3"
            path.write_bytes(sound)
            try:
                return len(R.decode(path)) > 0
            except UNREADABLE:
                return False

    def transcripts(self, path: Path) -> list[str]:
        return self.listener.transcripts(self.listener.samples(path))

    def line(self, path: Path) -> tuple[Any, float, float]:
        """(samples, first sound, last sound) of a take, trimmed and levelled; in seconds."""
        import audio_cut  # it needs numpy, which CI has not

        samples = R.trimmed(R.decode(path))
        runs = audio_cut.bursts(samples, R.RATE)
        return samples, runs[0][0], runs[-1][1]

    def slow(self, samples: Any, speed: float) -> tuple[Any, float, float]:
        """The samples at a part of their speed with their pitch kept, and where the sound is."""
        import av
        import av.filter
        import numpy as np

        import audio_cut

        graph = av.filter.Graph()
        source = graph.add_abuffer(
            format="flt", sample_rate=R.RATE, layout="mono", time_base=Fraction(1, R.RATE)
        )
        stretch, sink = graph.add("atempo", f"{speed:.6f}"), graph.add("abuffersink")
        source.link_to(stretch)
        stretch.link_to(sink)
        graph.configure()
        frame = av.AudioFrame.from_ndarray(
            samples.astype(np.float32).reshape(1, -1), format="flt", layout="mono"
        )
        frame.sample_rate, frame.pts, frame.time_base = R.RATE, 0, Fraction(1, R.RATE)
        source.push(frame)
        source.push(None)
        parts = []
        while True:
            try:
                out: Any = sink.pull()
                parts.append(out.to_ndarray().reshape(-1))
            except (av.BlockingIOError, av.EOFError):
                break
        slowed = np.concatenate(parts).astype(float)
        runs = audio_cut.bursts(slowed, R.RATE)
        return slowed, runs[0][0], runs[-1][1]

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


def keep_manifest(paths: Paths) -> None:
    """What the recordings of listening/ say follows from clips.json, and a recording that no
    released clip names is what a stopped release left: it goes."""
    said: dict[str, str] = {}
    for clip in read(paths.released):
        audio = clip.get("audio") or {}
        if not audio.get("full", "").startswith(f"{FOLDER}/"):
            continue
        for line in clip["lines"]:
            said[Path(audio["lines"][str(line["id"])]).stem] = line["zh"]
        said[clip["id"]] = f"the lines of `{clip['id']}`"
        for q in clip["questions"]:
            if q.get("spoken", {}).get("src", "").startswith(f"{FOLDER}/"):
                said[Path(q["spoken"]["src"]).stem] = q["promptZh"]
    folder = paths.manifest.parent
    for path in [*folder.glob("*.mp4"), *folder.glob("*.part")]:
        if path.suffix == ".part" or path.stem not in said:
            path.unlink()
    text = json.dumps(said, ensure_ascii=False, indent=1) + "\n"
    old = paths.manifest.read_text(encoding="utf-8") if paths.manifest.is_file() else None
    if text != old and (said or old is not None):
        write(paths.manifest, text)


def settle(paths: Paths) -> None:
    """The lists that follow from the released clips, and no released clip left among the drafts:
    a release that stopped half way is finished here."""
    keep_manifest(paths)
    clips = read(paths.released)
    listed = paths.ids.read_text(encoding="utf-8")
    ids = [c["id"] for c in clips] + [q["id"] for c in clips for q in c["questions"]]
    missing = [i for i in ids if i not in set(listed.split("\n"))]
    if missing:
        write(paths.ids, listed + "".join(f"{i}\n" for i in missing))
    source = paths.checker.read_text(encoding="utf-8")
    counts = re.findall(r'"listening/clips\.json": (\d+)', source)
    if len(counts) != 1:
        sys.exit(f"{paths.checker}: no one count of listening/clips.json")
    # only ever raised: a clip gone from clips.json stays an error of content_check.py
    count = max(len(clips), int(counts[0]))
    if count > int(counts[0]):
        old, new = (f'"listening/clips.json": {n}' for n in (counts[0], count))
        write(paths.checker, source.replace(old, new))
    C.EXPECTED["listening/clips.json"] = count
    drop_drafts(paths, {c["id"] for c in clips})


def sentence_keys(paths: Paths) -> set[str]:
    cuts = paths.root / "scripts" / "sentences"
    return {
        sentence_key(SENTENCE_VOICE, source.text)
        for level in LEVELS
        for source in sentences_build.sources(level, paths.content, cuts).values()
    }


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

    def passes(self, text: str, heard: list[str], pinyin: str = "") -> bool:
        # the comparison reads Chinese only: a tag read aloud ("Slowly, ...") would pass it
        if not re.search("[A-Za-z]", text) and any(re.search("[A-Za-z]", h) for h in heard):
            return False
        return A.is_ok(f"{FOLDER}/take", [text], heard, self.reading, pinyin)

    def refused(self, line: Said) -> bool:
        """Every take has been heard and none passes, and none was picked."""
        own = [self.verdict(p, line.pace) for p in self.of(line.key).values()]
        if not own or line.key in self.picks:
            return False
        return all(h is not None and not self.passes(line.text, h, line.pinyin) for h in own)

    def listen(self, line: Said, studio: Studio) -> None:
        for path in self.of(line.key).values():
            content = A.digest(path)
            if content not in self.heard:
                try:
                    studio.line(path)
                except UNREADABLE:  # no sound in it, or not audio
                    self.hear(path, ["", ""])
                else:
                    self.hear(path, studio.transcripts(path))

    def verdict(self, take: Path, pace: int | None) -> list[str] | None:
        """What was heard in the recording made from the take at this pace, if that did not
        pass, or else in the take itself."""
        content = A.digest(take)
        return self.heard.get(f"{content}@{pace}", self.heard.get(content))

    def hear(self, take: Path, heard: list[str], pace: int | None = None) -> None:
        content = A.digest(take)
        self.heard[content if pace is None else f"{content}@{pace}"] = heard
        write(self.folder / "heard.json", json.dumps(self.heard, ensure_ascii=False))

    def stray(self, paths: Paths, clips: list[Clip]) -> list[str]:
        """Picks of no line or question of these clips, and of no sentence of the game: the two
        commands share the folder."""
        left = set(self.picks) - set(of_batch(clips))
        return sorted(left - sentence_keys(paths)) if left else []

    def chosen(self, line: Said) -> Path | None:
        found = self.of(line.key)
        if line.key in self.picks:
            if self.picks[line.key] not in found:
                sys.exit(f"{line.key}: picks.json names a take that is not there")
            return found[self.picks[line.key]]
        heard = {n: self.verdict(p, line.pace) for n, p in found.items()}
        good = {
            n: h
            for n, h in heard.items()
            if h is not None and self.passes(line.text, h, line.pinyin)
        }
        return found[R.choose(line.text, good, self.reading, line.pinyin)[0]] if good else None


def cut_take(studio: Studio, take: Path, own: Said) -> tuple[Any, float, float]:
    """The take trimmed, and slowed to its pace if it is faster."""
    try:
        samples, first, last = studio.line(take)
        speed = tempo(own.text, last - first, own.pace)
        return studio.slow(samples, speed) if speed < 1 else (samples, first, last)
    except UNREADABLE:
        sys.exit(f"{own.key}: the take picked has no sound that can be cut")


def build(
    paths: Paths, clip: Clip, chosen: dict[str, Path], studio: Studio, takes: Takes
) -> Clip | None:
    """Build the clip's recordings aside and hear them; if each passes, or its take was picked by
    hand, put them in place and return the clip with what was measured."""
    cid, level = clip["id"], clip["level"]
    with tempfile.TemporaryDirectory() as aside:
        staged = Path(aside)
        built: list[tuple[str, Said]] = []  # name, the line or question it is of

        def keep(name: str, samples: Any, own: Said) -> str:
            studio.encode(samples, staged / f"{name}.mp4")
            built.append((name, own))
            return f"{FOLDER}/{name}.mp4"

        def cut(line: Said) -> tuple[Any, float, float]:
            return cut_take(studio, chosen[line.key], line)

        audio: dict[str, Any] = {"full": f"{FOLDER}/{cid}.mp4", "lines": {}}
        lines, parts, start = [], [], 0
        for line in clip["lines"]:
            own = line_said(line, level)
            samples, first, last = cut(own)
            at = start + LEAD - first
            # whole seconds, as the released clips have them, with the level's quiet after speech
            end = math.ceil(
                max(start + (last - first) + PAUSES[clip["level"]], at + studio.length(samples))
            )
            parts.append((at, samples))
            name = f"{cid}_l{line['id']}"
            audio["lines"][str(line["id"])] = keep(name, samples, own)
            timed = {"id": line["id"], "speaker": line["speaker"], "startSec": start, "endSec": end}
            timed["bars"] = studio.bars(samples, first, last)
            lines.append(timed | {k: v for k, v in line.items() if k not in timed})
            start = end
        studio.encode(studio.mix(parts, start), staged / f"{cid}.mp4")

        asked = []
        for q in clip["questions"]:
            q = {k: v for k, v in q.items() if k != "spoken"}  # a rebuilt clip has one
            if q["format"] == "spoken_mcq":
                own = said(ASKER, q["promptZh"], level)
                samples, _, _ = cut(own)
                name = f"{cid}_q{q['id'].rsplit('/q', 1)[1]}"
                src = keep(name, samples, own)
                real = C.seconds(staged / f"{name}.mp4")
                if real is None:
                    sys.exit(f"{name}.mp4: cannot read its length")
                spoken = {"src": src, "sec": math.ceil(real)}
                heard: Clip = {}
                for field, value in q.items():
                    heard[field] = value
                    if field == "promptPinyin":
                        heard["spoken"] = spoken
                q = heard if "spoken" in heard else q | {"spoken": spoken}
            asked.append(q)

        refused = False
        listener = studio.listener
        for name, own in built:
            found = listener.transcripts(listener.samples(staged / f"{name}.mp4"))
            if takes.passes(own.text, found, own.pinyin) or own.key in takes.picks:
                continue
            refused = True
            print(f"{cid}: the recording {name} of {own.key} was heard as {found}")
            takes.hear(chosen[own.key], found, PACES.get(level))  # --retake records another
        # the joined file is heard line by line, each in its slot
        whole = listener.samples(staged / f"{cid}.mp4")
        for line, timed in zip(clip["lines"], lines, strict=True):
            key = line_said(line, level).key
            slot = listener.slot(whole, timed["startSec"], timed["endSec"])
            found = listener.transcripts(slot)
            if takes.passes(line["zh"], found, line["pinyin"]) or key in takes.picks:
                continue
            refused = True
            print(f"{cid}: line {line['id']} in the joined clip was heard as {found}")
            print(f"{cid}: if the line is right, pick its take ({key}) in picks.json")
            takes.hear(chosen[key], found, PACES.get(level))  # --retake records another
        if refused:
            return None

        paths.manifest.parent.mkdir(parents=True, exist_ok=True)
        for name in [cid, *(name for name, _ in built)]:
            shutil.move(staged / f"{name}.mp4", paths.manifest.parent / f"{name}.mp4")

    moved: Clip = {}
    for field, value in clip.items():
        if field == "audio":
            continue
        if field == "lines":
            moved["audio"] = audio
        moved[field] = value
    return moved | {"lines": lines, "questions": asked}


def why_not(takes: Takes, line: Said) -> str:
    heard = [takes.verdict(p, line.pace) for p in takes.of(line.key).values()]
    return f"not heard as written: {heard}" if heard else "has no take yet"


def release(
    paths: Paths, clip: Clip, chosen: dict[str, Path], studio: Studio, takes: Takes
) -> bool:
    """Move the clip from the drafts, if its recordings pass."""
    moved = build(paths, clip, chosen, studio, takes)
    if moved is None:
        return False
    write(paths.released, one_per_line([*read(paths.released), moved]))
    settle(paths)
    return True


def check_recordings(paths: Paths, studio: Studio, reading: A.Reading) -> list[str]:
    """audio_check.py over the recordings: what is left to judge."""
    record: dict[str, A.Entry] = read(paths.record) if paths.record.is_file() else {}
    folder = paths.assets / "audio"
    record = A.listen(record, reading, folder, paths.released, studio.listener)
    write(paths.record, A.render(record))
    return A.problems(folder, record, reading, paths.released)


def rebuild(paths: Paths, args: argparse.Namespace, takes: Takes, make_studio: Any) -> int:
    """The released clips again from their takes, each in its place."""
    released = {c["id"]: c for c in read(paths.released)}
    unknown = [i for i in args.clips if i not in released]
    if unknown:
        sys.exit(f"no such released clip: {', '.join(unknown)}")
    batch, skipped, by_hand = [], 0, 0
    for cid in dict.fromkeys(args.clips or released):
        clip = released[cid]
        recorded = clip.get("audio", {}).get("full", "").startswith(f"{FOLDER}/")
        needed = {s.key for s in of_clip(clip)}
        missing = sum(not takes.of(key) for key in needed)
        if not recorded:
            by_hand += 1
            print(f"{cid}: timed by hand, left as it is")
        elif missing:
            skipped += 1
            print(f"{cid}: {missing} of {len(needed)} takes missing, left as it is")
        else:
            batch.append(clip)
    drafted = [c for p in draft_files(paths) for c in read(p)]
    stray = takes.stray(paths, drafted + [*released.values()])
    if stray:
        sys.exit(f"picks.json: no line of a clip has the key {', '.join(stray)}")

    studio = make_studio()
    held = 0
    for clip in batch:
        for s in of_clip(clip):
            takes.listen(s, studio)
        found = {s.key: takes.chosen(s) for s in of_clip(clip)}
        chosen = {key: path for key, path in found.items() if path is not None}
        moved = build(paths, clip, chosen, studio, takes) if len(chosen) == len(found) else None
        if moved is None:
            held += 1
            print(f"{clip['id']}: left as it was; no take of each line passes at this pace")
            continue
        now = [moved if c["id"] == moved["id"] else c for c in read(paths.released)]
        write(paths.released, one_per_line(now))
        print(f"rebuilt {clip['id']}", flush=True)

    unjudged = check_recordings(paths, studio, takes.reading)
    errors = draft_errors(paths)
    print("\n".join([*unjudged, *errors]))
    print(
        f"{len(batch) - held} clips rebuilt, {held} left as they were, {skipped} passed over "
        f"for lack of takes, {by_hand} timed by hand."
    )
    # a clip asked for by name and not rebuilt is a failure
    return 1 if held or unjudged or errors or ((skipped or by_hand) and args.clips) else 0


@contextlib.contextmanager
def alone(folder: Path) -> Iterator[None]:
    """Only one run over this folder. The lock is the system's: it goes when the run ends, however
    it ends."""
    name = hashlib.sha256(os.path.normcase(folder.resolve()).encode()).hexdigest()[:16]
    with (Path(tempfile.gettempdir()) / f"audio_clips-{name}.lock").open("a+b") as held:
        held.seek(0)
        try:
            if sys.platform == "win32":
                import msvcrt

                msvcrt.locking(held.fileno(), msvcrt.LK_NBLCK, 1)
            else:
                import fcntl

                fcntl.flock(held, fcntl.LOCK_EX | fcntl.LOCK_NB)
        except OSError:
            sys.exit(f"Nothing recorded: another run is working on {folder}.")
        try:
            yield
        finally:
            if sys.platform == "win32":  # closing frees it too, but not at once
                held.seek(0)
                msvcrt.locking(held.fileno(), msvcrt.LK_UNLCK, 1)


def run(paths: Paths, args: argparse.Namespace, make_studio: Any) -> int:
    if args.plan:
        return record(paths, args, make_studio)
    # the repository's clips and the folder of takes, which another copy of it may share
    with alone(paths.root), alone(args.takes):
        return record(paths, args, make_studio)


def fetch(wanted: list[Said], takes: Takes, studio: Studio, limit: int) -> tuple[bool, str]:
    """Record a take of each, saved as it arrives. False if the limit stopped it, ours or the
    key's; and in words what was spent, as counted by ElevenLabs and as estimated."""
    counted = estimated = 0
    ratio = Fraction(1)  # of the most an answer has counted over its estimate
    complete = True
    for n, line in enumerate(wanted, 1):
        spent, expected = counted + estimated, estimate(line.sent)
        due = math.ceil(expected * ratio)
        if spent + due > limit:
            print(
                f"Stopped at {n} of {len(wanted)}: {line.text} would pass the limit of {limit} "
                f"with {spent} credits spent. The takes are saved."
            )
            complete = False
            break
        try:
            sound = studio.speak(line.voice, line.sent)
        except QuotaExceeded:
            print(
                f"Stopped at {n} of {len(wanted)}: ElevenLabs says the key's own limit of credits "
                "is used up (quota_exceeded). The takes are saved."
            )
            complete = False
            break
        takes.save(line.key, sound)
        if studio.cost is None:
            estimated += due
        else:
            counted += studio.cost
            ratio = max(ratio, Fraction(studio.cost, expected or 1))
        print(f"{n}/{len(wanted)} {line.key} {line.text}", flush=True)
    said = f"{counted} counted by ElevenLabs and {estimated} estimated"
    return complete, f"Credits of this run: {said}."


def record(paths: Paths, args: argparse.Namespace, make_studio: Any) -> int:
    takes = Takes(args.takes, A.pinyin_reading())
    if not args.plan:
        settle(paths)
    if args.rebuild:  # not stopped by errors: it may be what mends a rebuild that was stopped
        return rebuild(paths, args, takes, make_studio)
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
    stray = takes.stray(paths, [*drafts.values(), *read(paths.released)])
    if stray:
        sys.exit(f"picks.json: no line of a clip has the key {', '.join(stray)}")

    # two clips may share a text and read it at different paces
    uses = [s for clip in batch for s in of_clip(clip)]
    again = {s.key for s in uses if args.retake and takes.refused(s)}
    wanted = [s for s in lines.values() if not takes.of(s.key) or s.key in again]
    asked, credits = cost(wanted)
    print(f"{len(batch)} clips, {len(lines)} recordings: {len(wanted)} takes to record, {asked}.")
    if args.plan:
        return 0
    if credits > args.limit:
        print(f"Nothing recorded: about {credits} credits is over the limit of {args.limit}.")
        return 1

    studio = make_studio()
    complete, spent = fetch(wanted, takes, studio, args.limit)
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
                    print(f"{clip['id']}: {s.key} {s.text} {why_not(takes, s)}")
            continue
        if not release(paths, clip, chosen, studio, takes):
            held.append(clip["id"])
            continue
        print(f"released {clip['id']}", flush=True)

    unjudged = check_recordings(paths, studio, takes.reading)
    errors = draft_errors(paths)
    print("\n".join([*unjudged, *errors]))
    print(f"{len(batch) - len(held)} clips released, {len(held)} still drafts.")
    print(spent)
    return 1 if held or unjudged or errors or not complete else 0


def clean_key(found: str | None) -> str:
    """The key without the line end a file may leave on it. It is never repeated in a message."""
    key = (found or "").strip()
    if not key:
        sys.exit("Nothing recorded: set ELEVENLABS_API_KEY in the environment.")
    if not all("!" <= c <= "~" for c in key):
        sys.exit("Nothing recorded: ELEVENLABS_API_KEY has a character that a key does not have.")
    return key


def arguments(argv: list[str]) -> argparse.Namespace:
    parser = argparse.ArgumentParser(prog="audio_clips.py", allow_abbrev=False)
    parser.add_argument("takes", type=Path, help="folder of the takes, outside the repository")
    parser.add_argument(
        "clips",
        nargs="*",
        help="draft clips (released ones with --rebuild); all when none is named",
    )
    spend = parser.add_mutually_exclusive_group(required=True)
    spend.add_argument("--plan", action="store_true", help="only say what a run would spend")
    spend.add_argument("--limit", type=int, help="the most credits this run may spend")
    spend.add_argument("--rebuild", action="store_true", help="build released clips again")
    parser.add_argument("--retake", action="store_true", help="one more take of a refused line")
    return parser.parse_intermixed_args(argv)


def main(argv: list[str]) -> int:
    args = arguments(argv)

    def studio() -> Studio:
        # a rebuild, and a run that may spend nothing, ask the service for nothing
        free = args.rebuild or args.limit == 0
        return Studio("" if free else clean_key(os.environ.get("ELEVENLABS_API_KEY")))

    return run(Paths(C.ROOT), args, studio)


if __name__ == "__main__":
    utf8_output()
    sys.exit(main(sys.argv[1:]))

r"""Listen to the recordings with two local speech models and keep what they heard, by file hash.

  python scripts/audio_check.py          transcribe every clip that is new or has changed
  python scripts/audio_check.py --check  only say what is unchecked (no model; CI tests the same)

scripts/audio/checked.json holds one line per clip under assets/audio: the file's sha256, the text
the manifests give it, both transcripts and `ok`. A joined Listening clip (LINES) is compared with
its lines' text, and also keeps their clips' sha256. A clip is `ok` when the transcripts read as the
text reads: a sentence in both of them; up to four syllables in either, with neither hearing more.
A number written in digits reads as that number, or digit by digit; 的, 得 and 地 sound the same
where the text has the unstressed particle.

The joined clips that audio_clips.py makes (listening/) are heard line by line instead, each line
in its own slot cut out of the joined file: on a long clip with pauses the models leave out whole
parts. Such a clip is `ok` when every line is heard in its slot; the record keeps the slots and what
was heard in each. CI computes `ok` again from the stored transcripts. A clip that is not `ok` needs
a `note`,
written by hand: how it was judged, or what is wrong with it. A changed file, text, line or slot is
heard again and loses its note.

What it misses: a wrong tone that the models still write as the same word; a word of up to four
syllables that only one model confirmed; a cut sound or a stray one that neither model writes; 得 as
dei after a name or a noun (小明得快点儿上课), which passes as 的. Only the joined
clips of clips.json are tied to their lines: tml_full and the other joined clips are not.

SenseVoice hears the same clip the same way only since 2026-12-26, when its frontend's random noise
(dither) was switched off; clips heard before then keep the transcript they got.

To listen (Linux or WSL, Python 3.12, an NVIDIA GPU), from the repository's root:

  python3.12 -m venv ~/audio-venv && . ~/audio-venv/bin/activate
  pip install torch==2.16.0 torchaudio==2.11.1 --index-url https://download.pytorch.org/whl/cpu
  pip install -r scripts/audio/requirements.txt
  hf download mobiuslabsgmbh/faster-whisper-large-v3-turbo \
    --revision 0a363e9161cbc7ed1431c9597a8ceaf0c4f78fcf
  hf download FunAudioLLM/SenseVoiceSmall \
    --revision 3a2c3f2061d13149951b81310803041396fd224f
  nvidia="$VIRTUAL_ENV/lib/python3.12/site-packages/nvidia"
  export LD_LIBRARY_PATH="$nvidia/cublas/lib:$nvidia/cudnn/lib"
  python scripts/audio_check.py

Only the two downloads use the network; no recording is sent anywhere. Whisper large-v3-turbo runs
on the GPU, SenseVoiceSmall on four CPU threads.
"""

import hashlib
import json
import re
import sys
from collections.abc import Callable
from pathlib import Path
from typing import Any

import words_export as W
from console import utf8_output

AUDIO = W.ROOT / "assets" / "audio"
RECORD = W.ROOT / "scripts" / "audio" / "checked.json"
WHISPER = (
    "mobiuslabsgmbh/faster-whisper-large-v3-turbo",
    "0a363e9161cbc7ed1431c9597a8ceaf0c4f78fcf",
)
SENSEVOICE = ("FunAudioLLM/SenseVoiceSmall", "3a2c3f2061d13149951b81310803041396fd224f")
# A clip this short is a word: one model hearing it is enough, as neither is sure of one syllable.
SHORT = 4
# The full Listening clips and the lines each is joined from.
LINES = W.ROOT / "data" / "content" / "listening" / "clips.json"
# 儿 that ends a word and is mostly left unsaid or unwritten; in 女儿, 儿子 and the like it is a
# syllable of its own.
SUFFIX = re.compile("(?<=.)(?<![女幼婴孤少胎])[儿兒](?![子童女科歌])")
# 的, 得 and 地 as unstressed particles sound the same, and the models write one for another.
# pypinyin reads the particle 地 as di, so its places are listed, and a doubled word before it.
ADVERB = re.compile(r"(?:慢慢|高兴|认真|好好儿|(.)\1)地")
# 得 that means dei, "must": after a pronoun, a time or an adverb, at the start, or before a verb of
# going. There it has to be heard as it is.
MUST = re.compile(
    "(?:(?<![^我你他她它您们也就都还先天点午上])得(?![很真太到])"
    "|(?<![觉记认懂晓舍值难说跑走看听])得(?=去|走|回))"
)
# what a digit 2 counts when it is said 两
MEASURE = re.compile("(?!年级)[点个块元本口件只杯岁天年分位名斤家间条张次辆双]")
DIGITS = "零一二三四五六七八九"
# who speaks, in a two-voice script of an exam paper (exams/): not spoken, so no transcript has it
# (问： is spoken)
SPEAKER = re.compile("[男女]：")
HAN = re.compile(r"[\u3400-\u9fff]")

Entry = dict[str, Any]
# Chinese text -> its syllables with tone numbers
Reading = Callable[[str], list[str]]


def digest(path: Path) -> str:
    return hashlib.sha256(path.read_bytes()).hexdigest()


def slots(lines: Path) -> dict[str, list[list[Any]]]:
    """A full clip of audio_clips.py -> [start, end, text] of each line, in seconds."""
    if not lines.is_file():
        return {}
    return {
        clip["audio"]["full"]: [[n["startSec"], n["endSec"], n["zh"]] for n in clip["lines"]]
        for clip in json.loads(lines.read_text(encoding="utf-8"))
        if clip["audio"]["full"].startswith("listening/")
    }


def joined(lines: Path) -> dict[str, tuple[str, list[str]]]:
    """A full clip -> (what its lines say, their clips)."""
    if not lines.is_file():
        return {}
    return {
        clip["audio"]["full"]: (
            "".join(line["zh"] for line in clip["lines"]),
            [clip["audio"]["lines"][str(line["id"])] for line in clip["lines"]],
        )
        for clip in json.loads(lines.read_text(encoding="utf-8"))
    }


def clips(folder: Path, lines: Path = LINES) -> dict[str, Entry]:
    """path under the audio folder -> what the record has to hold of it, apart from what was
    heard."""
    said = W.recordings(folder)
    found: dict[str, Entry] = {}
    for path in sorted(folder.rglob("*.mp4")):
        name = path.relative_to(folder).as_posix()
        found[name] = {"sha256": digest(path), "texts": sorted(said.get(name, ()))}
    for name, (text, parts) in joined(lines).items():
        if name in found:
            found[name]["texts"] = [text]
            found[name]["parts"] = [found.get(part, {}).get("sha256") for part in parts]
    for name, timed in slots(lines).items():
        if name in found:
            found[name]["slots"] = timed
    return found


def current(entry: Entry | None, clip: Entry) -> bool:
    return entry is not None and all(
        entry.get(k) == clip.get(k) for k in ("sha256", "texts", "parts", "slots")
    )


def judge(name: str, entry: Entry, reading: Reading) -> bool:
    """Whether what was heard is what the clip says: in each line's slot, or in the whole."""
    if "slots" not in entry:
        return is_ok(name, entry["texts"], [entry["whisper"], entry["sensevoice"]], reading)
    heard = entry.get("heard", [])
    return len(heard) == len(entry["slots"]) and all(
        is_ok(name, [text], found, reading)
        for (_, _, text), found in zip(entry["slots"], heard, strict=True)
    )


def hear(listener: Any, path: Path, clip: Entry) -> Entry:
    """What the models make of the file, and of each of its slots."""
    audio = listener.samples(path)
    first, second = listener.transcripts(audio)
    found: Entry = {"whisper": first, "sensevoice": second}
    if "slots" in clip:
        found["heard"] = [
            listener.transcripts(listener.slot(audio, start, end))
            for start, end, _ in clip["slots"]
        ]
    return found


def problems(
    folder: Path, record: dict[str, Entry], reading: Reading, lines: Path = LINES
) -> list[str]:
    """What keeps the record from vouching for every recording."""
    found = clips(folder, lines)
    errors = [
        f"{name}: in the record, but there is no such clip; run python scripts/audio_check.py"
        for name in record.keys() - found
    ]
    for name, clip in found.items():
        entry = record.get(name)
        if entry is None or not current(entry, clip):
            errors.append(f"{name}: new or changed; run python scripts/audio_check.py")
            continue
        ok = judge(name, entry, reading)
        if entry["ok"] != ok:
            errors.append(f"{name}: `ok` does not follow from the transcripts; it should be {ok}")
        elif not ok and not entry.get("note"):
            errors.append(
                f"{name}: the models did not hear {clip['texts']}; judge it and add a note"
            )
    return sorted(errors)


def suffixless(text: str) -> str:
    return SUFFIX.sub("", text)


def is_ok(name: str, texts: list[str], heard: list[str], reading: Reading) -> bool:
    # A row that describes a clip in English cannot be compared.
    if len(texts) != 1 or re.search("[A-Za-z]", texts[0]):
        return False
    text = SPEAKER.sub("", texts[0]) if name.startswith("exams/") else texts[0]
    wanted = reading(suffixless(text))
    if not wanted:
        return False
    # A transcript often leaves 儿 out. In a word it may not add it: 哪儿 is not 哪.
    if len(wanted) <= SHORT:
        whole = reading(text)
        said = any(matches(wanted, t, reading) or matches(whole, t, reading) for t in heard)
        return said and all(
            min(len(reading(suffixless(v))) for v in numbers(t)) <= len(wanted) for t in heard
        )
    return all(matches(wanted, suffixless(t), reading) for t in heard)


def same(wanted: list[str], heard: list[str]) -> bool:
    """Where the text has the particle "de", any of 的, 得 and 地 is that sound."""
    return len(wanted) == len(heard) and all(
        w == h or (w == "de" and h[0] in "的得地") for w, h in zip(wanted, heard, strict=True)
    )


def matches(wanted: list[str], transcript: str, reading: Reading) -> bool:
    return any(same(wanted, reading(v)) for v in numbers(transcript))


def cardinal(n: int) -> str:
    """The number as it is said, up to 99,999,999."""
    if n >= 10_000:
        high, low = divmod(n, 10_000)
        zero = "零" if 0 < low < 1000 else ""
        return cardinal(high) + "万" + zero + (cardinal(low) if low else "")
    found, gap = "", False
    for size, unit in ((1000, "千"), (100, "百"), (10, "十"), (1, "")):
        digit = n // size % 10
        if digit:
            found += ("零" if gap and found else "") + DIGITS[digit] + unit
            gap = False
        else:
            gap = True
    if n >= 10 and found.startswith("一十"):
        found = found[1:]
    return found or "零"


def numbers(text: str) -> list[str]:
    """The text with its digits written out, in each way they may have been said: as the number
    they are, first, or one by one (a room, a year)."""
    found = [""]
    end = 0
    for match in re.finditer(r"\d+", text):
        written = match.group()
        single = "".join(DIGITS[int(c)] for c in written)
        if written == "2" and MEASURE.match(text, match.end()):
            said = ["两" if text[: match.start()][-1:] != "第" else "二"]
        elif written.startswith("0") or len(written) > 8:
            said = [single]
        else:
            said = list(dict.fromkeys([cardinal(int(written)), single]))
        before = text[end : match.start()]
        end = match.end()
        found = [a + before + b for a in found for b in said][:64]
    return [a + text[end:] for a in found]


def render(record: dict[str, Entry]) -> str:
    """A JSON object with one clip per line."""
    body = ",\n".join(
        f"{json.dumps(name)}: {json.dumps(record[name], ensure_ascii=False)}"
        for name in sorted(record)
    )
    return f"{{\n{body}\n}}\n"


def load_record() -> dict[str, Entry]:
    if not RECORD.is_file():
        return {}
    found: dict[str, Entry] = json.loads(RECORD.read_text(encoding="utf-8"))
    return found


def save(record: dict[str, Entry]) -> None:
    RECORD.parent.mkdir(exist_ok=True)
    RECORD.write_bytes(render(record).encode("utf-8"))


def pinyin_reading() -> Reading:
    from opencc import OpenCC
    from pypinyin import Style, lazy_pinyin

    simplified = OpenCC("t2s")

    def reading(text: str) -> list[str]:
        """The syllables with tone numbers. 的, 得 and 地 keep their character, and the unstressed
        particle is "de"."""
        chars = "".join(HAN.findall(numbers(simplified.convert(text))[0]))
        # 二百 and 两百 are one number, said either way
        chars = re.sub("(?<![十第])二(?=[百千万])", "两", chars)
        # the 问 that opens a spoken question is read alone: 问难 would be another word
        parts = [chars[:1], chars[1:]] if chars.startswith("问") else [chars]
        found: list[str] = [
            syllable
            for part in parts
            for syllable in lazy_pinyin(part, style=Style.TONE3, neutral_tone_with_five=True)
        ]
        adverbs = {m.end() - 1 for m in ADVERB.finditer(chars)}
        musts = {m.start() for m in MUST.finditer(chars)}
        for i, char in enumerate(chars):
            if char not in "的得地":
                continue
            if char == "得":
                found[i] = "得dei3" if i in musts else "de"
            elif found[i].startswith("de") or i in adverbs:
                found[i] = "de"
            else:
                found[i] = char + found[i]
        return found

    return reading


class Listener:
    """The two models, loaded once."""

    def __init__(self) -> None:
        import torch
        from faster_whisper import WhisperModel
        from funasr import AutoModel
        from huggingface_hub import snapshot_download
        from huggingface_hub.errors import LocalEntryNotFoundError

        def local(model: tuple[str, str]) -> str:
            try:
                folder = snapshot_download(
                    model[0],
                    revision=model[1],
                    local_files_only=True,
                    ignore_patterns=[".gitattributes", "README.md"],
                )
            except LocalEntryNotFoundError:
                sys.exit(f"Fetch the model first: hf download {model[0]} --revision {model[1]}")
            return str(folder)

        torch.set_num_threads(4)
        self.torch = torch
        self.whisper = WhisperModel(
            local(WHISPER), device="cuda", compute_type="float16", cpu_threads=4
        )
        self.sense = AutoModel(
            model=local(SENSEVOICE), device="cpu", disable_update=True, disable_pbar=True
        )
        # By default it adds random noise, and the same clip gives another text.
        self.sense.kwargs["frontend"].dither = 0.0

    def samples(self, path: Path) -> Any:
        """The clip at 16 kHz with a quarter of a second of silence round it."""
        import av
        import numpy as np

        resample = av.AudioResampler(format="flt", layout="mono", rate=16000)
        with av.open(str(path)) as container:
            parts = [
                out.to_ndarray().reshape(-1)
                for frame in container.decode(audio=0)
                for out in resample.resample(frame)
            ]
        parts += [out.to_ndarray().reshape(-1) for out in resample.resample(None)]
        silence = np.zeros(4000, dtype=np.float32)
        return np.concatenate([silence, *parts, silence]).astype(np.float32)

    def slot(self, audio: Any, start: float, end: float) -> Any:
        """The seconds from start to end of what samples() gave, with the same silence round it."""
        import numpy as np

        silence = np.zeros(4000, dtype=np.float32)
        cut = audio[4000 + round(start * 16000) : 4000 + round(end * 16000)]
        return np.concatenate([silence, cut, silence]).astype(np.float32)

    def transcripts(self, audio: Any) -> list[str]:
        """[Whisper's, SenseVoice's]."""
        segments, _ = self.whisper.transcribe(
            audio,
            language="zh",
            beam_size=5,
            temperature=0.0,
            condition_on_previous_text=False,
            without_timestamps=True,
            initial_prompt="以下是普通话的句子。",
        )
        first = "".join(segment.text for segment in segments).strip()
        result = self.sense.generate(
            input=self.torch.from_numpy(audio), language="zh", use_itn=False
        )
        second = re.sub(r"<\|.*?\|>", "", result[0]["text"]).strip()
        return [first, second]


def listen(
    record: dict[str, Entry],
    reading: Reading,
    folder: Path | None = None,
    lines: Path | None = None,
    listener: Any = None,
) -> dict[str, Entry]:
    """The record of the clips as they are now; only new and changed ones are heard."""
    folder = folder or AUDIO
    found = clips(folder, lines or LINES)
    kept = {name: record[name] for name, clip in found.items() if current(record.get(name), clip)}
    for name, entry in kept.items():
        entry["ok"] = judge(name, entry, reading)
    stale = [name for name in found if name not in kept]
    if not stale:
        return kept
    listener = listener or Listener()
    for n, name in enumerate(stale, 1):
        entry = {**found[name], **hear(listener, folder / name, found[name])}
        kept[name] = {**entry, "ok": judge(name, entry, reading)}
        if n % 100 == 0:
            print(f"{n} of {len(stale)}", flush=True)
            save({**record, **kept})
    return kept


def main(args: list[str]) -> int:
    record = load_record()
    reading = pinyin_reading()
    if "--check" not in args:
        record = listen(record, reading)
        save(record)
    errors = problems(AUDIO, record, reading)
    print("\n".join(errors) or f"{len(record)} recordings checked")
    return 1 if errors else 0


if __name__ == "__main__":
    utf8_output()
    sys.exit(main(sys.argv[1:]))

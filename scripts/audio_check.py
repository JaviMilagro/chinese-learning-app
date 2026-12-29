r"""Listen to the recordings with two local speech models and keep what they heard, by file hash.

  python scripts/audio_check.py          transcribe every clip that is new or has changed
  python scripts/audio_check.py --check  only say what is unchecked (no model; CI tests the same)

scripts/audio/checked.json holds one line per clip under assets/audio: the file's sha256, the text
the manifests give it, both transcripts and `ok`. A joined Listening clip (LINES) is compared with
its lines' text, and also keeps their clips' sha256. A clip is `ok` when the transcripts read as the
text reads: a sentence in both of them; up to four syllables in either, with neither hearing more.
CI computes `ok` again from the stored transcripts. A clip that is not `ok` needs a `note`, written
by hand: how it was judged, or what is wrong with it. A changed file, text or line is heard again
and loses its note.

What it misses: a wrong tone that the models still write as the same word; a word of up to four
syllables that only one model confirmed; a cut sound or a stray one that neither model writes; 得 as
dei after a subject that is not a pronoun (小明得快点儿走), which passes as 的. Only the joined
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
# 地 and 得 as particles sound as 的, and the models write one for another. pypinyin reads them as
# di and de, so the particle places are listed: anywhere else they have to be heard as they are.
PARTICLE = re.compile(
    "(?<=慢慢|高兴|认真)地|(?<=好好儿)地|(?<![我你他她它您们])得(?=很|真|太|这么|那么|比|快|跳)"
)
# who speaks, in a two-voice script of an exam paper (exams/): not spoken, so no transcript has it
# (问： is spoken)
SPEAKER = re.compile("[男女]：")
HAN = re.compile(r"[\u3400-\u9fff]")

Entry = dict[str, Any]
# Chinese text -> its syllables with tone numbers
Reading = Callable[[str], list[str]]


def digest(path: Path) -> str:
    return hashlib.sha256(path.read_bytes()).hexdigest()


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
    return found


def current(entry: Entry | None, clip: Entry) -> bool:
    return entry is not None and all(
        entry.get(k) == clip.get(k) for k in ("sha256", "texts", "parts")
    )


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
        ok = is_ok(name, clip["texts"], [entry["whisper"], entry["sensevoice"]], reading)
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
    short = [reading(suffixless(t)) for t in heard]
    # A transcript often leaves 儿 out. In a word it may not add it: 哪儿 is not 哪.
    if len(wanted) <= SHORT:
        return any(reading(t) in (reading(text), wanted) for t in heard) and all(
            len(s) <= len(wanted) for s in short
        )
    return all(s == wanted for s in short)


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
    digits = "零一二三四五六七八九"

    def number(match: re.Match[str]) -> str:
        n = int(match.group())
        if n < 10:
            return digits[n]
        if n < 100:
            tens = digits[n // 10] if n >= 20 else ""
            return tens + "十" + (digits[n % 10] if n % 10 else "")
        return "".join(digits[int(c)] for c in match.group())

    def reading(text: str) -> list[str]:
        chars = "".join(HAN.findall(re.sub(r"\d+", number, simplified.convert(text))))
        chars = PARTICLE.sub("的", chars)
        found: list[str] = lazy_pinyin(chars, style=Style.TONE3, neutral_tone_with_five=True)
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
        heard = [entry["whisper"], entry["sensevoice"]]
        entry["ok"] = is_ok(name, entry["texts"], heard, reading)
    stale = [name for name in found if name not in kept]
    if not stale:
        return kept
    listener = listener or Listener()
    for n, name in enumerate(stale, 1):
        heard = listener.transcripts(listener.samples(folder / name))
        kept[name] = {
            **found[name],
            "whisper": heard[0],
            "sensevoice": heard[1],
            "ok": is_ok(name, found[name]["texts"], heard, reading),
        }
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

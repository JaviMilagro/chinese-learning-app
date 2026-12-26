"""Listen to the recordings with two local speech models and keep what they heard, by file hash.

  python scripts/audio_check.py          transcribe every clip that is new or has changed
  python scripts/audio_check.py --check  only say what is unchecked (no model; CI tests the same)

scripts/audio/checked.json holds one line per clip under assets/audio: the file's sha256, the text
the manifests give it, both transcripts, for a single syllable another tone that SenseVoice
prefers, and `ok`. A clip is `ok` when the transcripts read as the text reads (a sentence: both of
them; up to four syllables: either) and no other tone fits the single syllable clearly better. A
clip that is not `ok` needs a `note`, written by hand: how it was judged, or what is wrong with it.
A changed file or text is heard again and loses its note.

Listening needs the packages of scripts/audio/requirements.txt, apart from the CI ones, and two
models in the Hugging Face cache (HF_HOME). Nothing is sent anywhere. Both models run here:
Whisper large-v3-turbo on an NVIDIA GPU, SenseVoiceSmall on four CPU threads.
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
# Another tone is clearly better when its log likelihood is this much higher.
TONE_MARGIN = 1.0
HAN = re.compile(r"[\u3400-\u9fff]")

Entry = dict[str, Any]
# Chinese text -> its syllables with tone numbers
Reading = Callable[[str], list[str]]


def digest(path: Path) -> str:
    return hashlib.sha256(path.read_bytes()).hexdigest()


def clips(folder: Path) -> dict[str, tuple[str, list[str]]]:
    """path under the audio folder -> (sha256, the texts the manifests give it)."""
    said = W.recordings(folder)
    found = {}
    for path in sorted(folder.rglob("*.mp4")):
        name = path.relative_to(folder).as_posix()
        found[name] = (digest(path), sorted(said.get(name, ())))
    return found


def current(entry: Entry | None, sha: str, texts: list[str]) -> bool:
    return entry is not None and entry["sha256"] == sha and entry["texts"] == texts


def problems(folder: Path, record: dict[str, Entry]) -> list[str]:
    """What keeps the record from vouching for every recording."""
    found = clips(folder)
    errors = [f"{name}: in the record, but there is no such clip" for name in record.keys() - found]
    for name, (sha, texts) in found.items():
        entry = record.get(name)
        if entry is None or not current(entry, sha, texts):
            errors.append(f"{name}: new or changed; run python scripts/audio_check.py")
        elif not entry["ok"] and not entry.get("note"):
            errors.append(f"{name}: the models did not hear {texts}; judge it and write a note")
    return sorted(errors)


def plain(syllables: list[str]) -> list[str]:
    """Without the 儿 suffix."""
    return [s for n, s in enumerate(syllables) if not (n and s in ("er2", "er5"))]


def is_ok(texts: list[str], heard: list[str], tone: str | None, reading: Reading) -> bool:
    """`tone` is the syllable SenseVoice prefers over the text's own, or None."""
    if tone or len(texts) != 1:
        return False
    wanted = plain(reading(texts[0]))
    # A row that describes a joined clip, in English, cannot be compared.
    if not wanted or re.search("[A-Za-z]", texts[0]):
        return False
    # A transcript often leaves 儿 out. In a word it may not add it: 哪儿 is not 哪.
    if len(wanted) <= SHORT:
        return any(reading(t) in (reading(texts[0]), wanted) for t in heard)
    return all(plain(reading(t)) == wanted for t in heard)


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
        # 地 and 得 as particles sound as 的, and the models write one for another.
        chars = re.sub("(?<=.)[地得]", "的", chars)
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
        from pypinyin import Style, pinyin

        def local(model: tuple[str, str]) -> str:
            folder = snapshot_download(
                model[0],
                revision=model[1],
                local_files_only=True,
                ignore_patterns=[".gitattributes", "README.md"],
            )
            return str(folder)

        torch.set_num_threads(4)
        self.torch = torch
        self.whisper = WhisperModel(
            local(WHISPER), device="cuda", compute_type="float16", cpu_threads=4
        )
        self.sense = AutoModel(
            model=local(SENSEVOICE), device="cpu", disable_update=True, disable_pbar=True
        )
        self.scores: Any = None
        original = self.sense.model.ctc.log_softmax

        def keep(x: Any) -> Any:
            self.scores = original(x)
            return self.scores

        self.sense.model.ctc.log_softmax = keep
        tokens = self.sense.kwargs["tokenizer"]
        # toned syllable -> the model's tokens for the characters that can read so
        self.syllables: dict[str, list[int]] = {}
        for i in range(tokens.get_vocab_size()):
            piece = tokens.sp.id_to_piece(i).replace("\u2581", "")
            if len(piece) == 1 and HAN.match(piece):
                for s in pinyin(
                    piece, style=Style.TONE3, heteronym=True, neutral_tone_with_five=True
                )[0]:
                    self.syllables.setdefault(s, []).append(i)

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
        """[Whisper's, SenseVoice's]. The tone test reads what this leaves in self.scores."""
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

    def better_tone(self, syllable: str) -> str | None:
        """The other tone of the syllable that fits the last clip clearly better."""
        torch = self.torch
        tones = [syllable[:-1] + str(n) for n in range(1, 5)]
        tones = [s for s in tones if s in self.syllables]
        if syllable not in tones:
            return None
        # The first four frames answer the model's own questions, not the audio.
        p = self.scores[0, 4:].exp()
        columns = [p[:, 0]] + [p[:, self.syllables[s]].sum(1) for s in tones]
        classes = torch.stack(columns, 1).clamp_min(1e-12).log()
        frames = classes.shape[0]
        loss = torch.nn.functional.ctc_loss(
            classes.unsqueeze(1).expand(frames, len(tones), classes.shape[1]),
            torch.arange(1, len(tones) + 1).unsqueeze(1),
            torch.full((len(tones),), frames),
            torch.ones(len(tones), dtype=torch.long),
            reduction="none",
        )
        score = {s: -float(loss[n]) for n, s in enumerate(tones)}
        best = max(score, key=lambda s: score[s])
        return best if score[best] - score[syllable] > TONE_MARGIN else None


def listen(record: dict[str, Entry]) -> dict[str, Entry]:
    """The record of the clips as they are now; only new and changed ones are heard."""
    found = clips(AUDIO)
    kept = {
        name: record[name]
        for name, (sha, texts) in found.items()
        if name in record and current(record[name], sha, texts)
    }
    stale = [name for name in found if name not in kept]
    if not stale:
        return kept
    reading = pinyin_reading()
    listener = Listener()
    for n, name in enumerate(stale, 1):
        sha, texts = found[name]
        heard = listener.transcripts(listener.samples(AUDIO / name))
        wanted = reading(texts[0]) if len(texts) == 1 else []
        tone = listener.better_tone(wanted[0]) if len(wanted) == 1 else None
        kept[name] = {
            "sha256": sha,
            "texts": texts,
            "whisper": heard[0],
            "sensevoice": heard[1],
            **({"tone": tone} if tone else {}),
            "ok": is_ok(texts, heard, tone, reading),
        }
        if n % 100 == 0:
            print(f"{n} of {len(stale)}", flush=True)
            save({**record, **kept})
    return kept


def main(args: list[str]) -> int:
    record = load_record()
    if "--check" not in args:
        record = listen(record)
        save(record)
    errors = problems(AUDIO, record)
    print("\n".join(errors) or f"{len(record)} recordings checked")
    return 1 if errors else 0


if __name__ == "__main__":
    utf8_output()
    sys.exit(main(sys.argv[1:]))

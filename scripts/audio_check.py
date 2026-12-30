r"""Listen to the recordings with two local speech models and keep what they heard, by file hash.

  python scripts/audio_check.py          transcribe every clip that is new or has changed
  python scripts/audio_check.py --check  only say what is unchecked (no model; CI tests the same)

scripts/audio/checked.json holds one line per clip under assets/audio: the file's sha256, the text
the manifests give it, both transcripts and `ok`. A joined Listening clip (LINES) is compared with
its lines' text, and also keeps their clips' sha256. A clip is `ok` when the transcripts read as the
text reads: a sentence in both of them; up to four syllables in either, with neither hearing more.
A number written in digits reads as that number; 3:15 as a time, 3.5 as 三点五, 50% as 百分之五十,
180 also as 一百八, and digit by digit in a room, a phone number or a year. 的 is the unstressed
particle. 得 and 地 are it only where the pinyin of a Listening line writes "de": there a transcript
may write that character or 的. Everywhere else, and in every text without such pinyin (spoken
questions, words, papers), they are sounds of their own and have to be heard as they are.

The joined clips that audio_clips.py makes (listening/) are heard line by line instead, each line
in its own slot cut out of the joined file: on a long clip with pauses the models leave out whole
parts. Such a clip is `ok` when every line is heard in its slot, so a line of up to four syllables
needs one model there too; the record keeps the slots and the two transcripts of each. CI computes
`ok` again from the stored transcripts. A clip that is not `ok` needs a `note`, written by hand: how
it was judged, or what is wrong with it. A changed file, text, line or slot is heard again and loses
its note.

What it misses: a wrong tone that the models still write as the same word; a word of up to four
syllables that only one model confirmed; a cut sound or a stray one that neither model writes; 得 or
地 said wrong and still written as the text writes it. It refuses some right ones: a particle heard
as another character without pinyin to vouch for it; 地 for 得 and the like; 不记得 written
不记的, where 不 then reads another tone; numbers said in a way not listed above (98年 as
九八年, 打120, 90后, a room with no word that says so, as in 在205考试). Only the joined clips
of clips.json are tied to their lines: tml_full and the other joined clips are not.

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

import functools
import hashlib
import json
import re
import sys
import unicodedata
from collections.abc import Callable, Collection
from pathlib import Path
from typing import Any

import vocab_check as V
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
# what a digit 2 counts when it is said 两
MEASURE = re.compile(
    "(?!年级)(?:公斤|小时|[点个块元本口件只杯岁天年分位名斤家间条张次辆双瓶碗对下回周头面"
    "包笔把种米声句段节毛封遍页角刻])"
)
# floors and classes are counted and numbered: 2 is said either way
EITHER = ("层", "班")
# after these 2 is 二
ORDINAL = re.compile("(?:第|星期|周)$")
# digits also said one by one: a room or a bus, by what follows or what comes before
ROOM_AFTER = ("房", "室", "教室", "号", "路")
ROOM = re.compile("(?:房间|电话|号码)[号是]*$")
# 在308 that ends a phrase is a room too
AT = re.compile("(?<!现)在$")
# a number as written: a time, or digits with decimals or percent
NUMBER = re.compile(r"(\d+):(\d\d)(分?)|(\d+)(?:\.(\d+))?(%?)")
DIGITS = "零一二三四五六七八九"
# who speaks, in a two-voice script of an exam paper (exams/): not spoken, so no transcript has it
# (问： is spoken)
SPEAKER = re.compile("[男女]：")
HAN = re.compile(r"[\u3400-\u9fff]")

Entry = dict[str, Any]
# Chinese text -> its syllables with tone numbers; the second argument says which of its 得 and 地,
# counted from 0, are the particle
Reading = Callable[..., list[str]]


def digest(path: Path) -> str:
    return hashlib.sha256(path.read_bytes()).hexdigest()


def joined(lines: Path) -> dict[str, tuple[str, list[str], list[list[Any]], list[str]]]:
    """A full clip -> (what its lines say, their clips, the [start, end, text] of each line's slot
    in seconds: only of the clips audio_clips.py makes, the pinyin of each line)."""
    if not lines.is_file():
        return {}
    found = {}
    for clip in json.loads(lines.read_text(encoding="utf-8")):
        full = clip["audio"]["full"]
        found[full] = (
            "".join(line["zh"] for line in clip["lines"]),
            [clip["audio"]["lines"][str(line["id"])] for line in clip["lines"]],
            [[n["startSec"], n["endSec"], n["zh"]] for n in clip["lines"]]
            if full.startswith("listening/")
            else [],
            [line.get("pinyin", "") for line in clip["lines"]],
        )
    return found


def clips(folder: Path, lines: Path = LINES) -> dict[str, Entry]:
    """path under the audio folder -> what the record has to hold of it, apart from what was
    heard."""
    said = W.recordings(folder)
    found: dict[str, Entry] = {}
    for path in sorted(folder.rglob("*.mp4")):
        name = path.relative_to(folder).as_posix()
        found[name] = {"sha256": digest(path), "texts": sorted(said.get(name, ()))}
    for name, (text, parts, slots, pinyin) in joined(lines).items():
        for part, own in zip(parts, pinyin, strict=True):
            if part in found:
                found[part]["pinyin"] = [own]
        if name in found:
            found[name]["pinyin"] = pinyin
            found[name]["texts"] = [text]
            found[name]["parts"] = [found.get(part, {}).get("sha256") for part in parts]
            if slots:
                found[name]["slots"] = slots
    for name, own in sentence_pinyin(lines.parent.parent).items():
        if name in found:
            found[name]["pinyin"] = [own]
    return found


def sentence_pinyin(content: Path) -> dict[str, str]:
    """A recording of a sentence of Build the sentence -> the pinyin of its words as written."""
    found = {}
    for path in sorted((content / "games" / "sentences").glob("hsk*.json")):
        for s in json.loads(path.read_text(encoding="utf-8")):
            if (s["audio"] or "").startswith("games/"):
                found[s["audio"]] = " ".join(s["tiles"][i]["pinyin"] for i in s["orders"][0])
    return found


def current(entry: Entry | None, clip: Entry) -> bool:
    return entry is not None and all(
        entry.get(k) == clip.get(k) for k in ("sha256", "texts", "parts", "slots")
    )


def judge(name: str, entry: Entry, reading: Reading, pinyin: list[str]) -> bool:
    """Whether what was heard is what the clip says: in each line's slot, or in the whole. `pinyin`
    is that of its lines, none for a clip that is not of a Listening line."""
    if "slots" not in entry:
        heard = [entry["whisper"], entry["sensevoice"]]
        return is_ok(name, entry["texts"], heard, reading, " ".join(pinyin))
    heard = entry.get("heard", [])
    return len(heard) == len(entry["slots"]) and all(
        len(found) == 2 and is_ok(name, [text], found, reading, own)
        for (_, _, text), found, own in zip(entry["slots"], heard, pinyin, strict=True)
    )


def hear(listener: Any, path: Path, clip: Entry) -> Entry:
    """What the models make of the file, or of each of its slots when it is judged by them."""
    audio = listener.samples(path)
    if "slots" in clip:
        return {
            "heard": [
                listener.transcripts(listener.slot(audio, start, end))
                for start, end, _ in clip["slots"]
            ]
        }
    first, second = listener.transcripts(audio)
    return {"whisper": first, "sensevoice": second}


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
        ok = judge(name, entry, reading, clip.get("pinyin", []))
        if entry["ok"] != ok:
            errors.append(f"{name}: `ok` does not follow from the transcripts; it should be {ok}")
        elif not ok and not entry.get("note"):
            errors.append(
                f"{name}: the models did not hear {clip['texts']}; judge it and add a note"
            )
    return sorted(errors)


def suffixless(text: str) -> str:
    return SUFFIX.sub("", text)


def particles(text: str, pinyin: str) -> set[int]:
    """Which of the 得 and 地 of the text, counted from 0, its pinyin reads "de". None when the
    pinyin does not read the text syllable for character."""
    hanzi = HAN.findall(text)
    try:
        syllables = V.tokenize(pinyin)
    except ValueError:
        return set()
    if len(syllables) != len(hanzi):
        return set()
    own = [syllable for char, syllable in zip(hanzi, syllables, strict=True) if char in "得地"]
    return {n for n, syllable in enumerate(own) if syllable.lower() == "de"}


def is_ok(
    name: str, texts: list[str], heard: list[str], reading: Reading, pinyin: str = ""
) -> bool:
    # A row that describes a clip in English cannot be compared.
    if len(texts) != 1 or re.search("[A-Za-z]", texts[0]):
        return False
    text = SPEAKER.sub("", texts[0]) if name.startswith("exams/") else texts[0]
    marked = particles(text, pinyin)
    wanted = reading(suffixless(text), marked)
    if not wanted:
        return False
    # A transcript often leaves 儿 out. In a word it may not add it: 哪儿 is not 哪.
    if len(wanted) <= SHORT:
        whole = reading(text, marked)
        said = any(matches(wanted, t, reading) or matches(whole, t, reading) for t in heard)
        return said and all(
            min(len(reading(suffixless(v))) for v in numbers(t)) <= len(wanted) for t in heard
        )
    return all(matches(wanted, suffixless(t), reading) for t in heard)


def same(wanted: list[str], heard: list[str]) -> bool:
    """Where the text has 得 or 地 as the particle ("de/得"), that character or 的 is that sound."""
    return len(wanted) == len(heard) and all(
        w == h or (w.startswith("de/") and (h == "de" or h.startswith(w[3:])))
        for w, h in zip(wanted, heard, strict=True)
    )


def matches(wanted: list[str], transcript: str, reading: Reading) -> bool:
    # a model writes 男的 as 难得
    return any(
        same(wanted, reading(v))
        for written in {transcript, transcript.replace("难得", "男的")}
        for v in numbers(written)
    )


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


@functools.cache
def converter() -> Any:
    from opencc import OpenCC

    return OpenCC("t2s")


def spelled(match: re.Match[str]) -> list[str]:
    """The ways a written number may have been said, the usual one first."""
    text, after = match.string, match.string[match.end() :]
    before = text[: match.start()]
    hour, minutes, fen, whole, decimals, percent = match.groups()

    def count(digits: str, unit: str) -> str:
        two = digits == "2" and MEASURE.match(unit) and not ORDINAL.search(before)
        return "两" if two else cardinal(int(digits))

    if hour:
        said = [""] if minutes == "00" else [cardinal(int(minutes))]
        if "0" == minutes[0] != minutes[1]:
            said = ["零" + said[0], said[0]]
        found = [count(hour, "点") + "点" + m for m in said]
        # 分 is said or not when it is not written
        if fen:
            return [f + fen for f in found]
        return found + [f + "分" for f in found if f[-1] != "点"]
    single = "".join(DIGITS[int(c)] for c in whole)
    if decimals:
        said = [cardinal(int(whole)) + "点" + "".join(DIGITS[int(c)] for c in decimals)]
    elif len(whole) >= 7 or (len(whole) > 1 and whole[0] == "0"):
        said = [single]
    elif (
        len(whole) >= 3
        and (
            after.startswith(ROOM_AFTER)
            or ROOM.search(before)
            or (AT.search(before) and not HAN.match(after))
        )
    ) or (len(whole) == 4 and after.startswith("年")):
        said = [cardinal(int(whole)), single]
    elif whole == "2" and after.startswith(EITHER) and not ORDINAL.search(before):
        said = ["二", "两"]
    else:
        said = [count(whole, after)]
        # 一百八 is 180, 两千二 is 2200
        if re.search("[百千万][一二三四五六七八九][十百千]$", said[0]):
            said.append(said[0][:-1])
    return ["百分之" + s for s in said] if percent else said


def numbers(text: str) -> list[str]:
    """The text in simplified characters with its digits written out, in each way they may have
    been said."""
    # full-width digits and signs become plain ones
    text = converter().convert(unicodedata.normalize("NFKC", text))
    text = re.sub(r"(?<=\d),(?=\d{3})", "", text)  # 1,000
    # a sign left out would change the number; any dash counts as a minus
    text = re.sub(r"[-‐‑‒–—―−~/+]\s*(?=\d)", "负", text)
    found, end = [""], 0
    for match in NUMBER.finditer(text):
        before = text[end : match.start()]
        end = match.end()
        found = [a + before + b for a in found for b in spelled(match)][:64]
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
    from pypinyin import Style, lazy_pinyin

    def reading(text: str, marked: Collection[int] = ()) -> list[str]:
        """The syllables with tone numbers. 的 is "de"; 得 and 地 keep their character, and those
        of `marked` are "de/得", "de/地"."""
        chars = "".join(HAN.findall(numbers(text)[0]))
        # 二百 and 两百 are one number, said either way
        chars = re.sub("(?<![十第])二(?=[百千万])", "两", chars)
        # the 问 that opens a spoken question is read alone: 问难 would be another word
        parts = [chars[:1], chars[1:]] if chars.startswith("问") else [chars]
        found: list[str] = [
            syllable
            for part in parts
            for syllable in lazy_pinyin(part, style=Style.TONE3, neutral_tone_with_five=True)
        ]
        n = 0
        for i, char in enumerate(chars):
            # di1 is how pypinyin reads 打的, "take a taxi", which a model may write for 打得
            if char == "的" and found[i] in ("de5", "di1"):
                found[i] = "de"
            elif char in "得地":
                found[i] = f"de/{char}" if n in marked else char + found[i]
                n += 1
        return found

    return reading


def span(start: float, end: float) -> slice:
    """Where the seconds from start to end are in what samples() gives."""
    return slice(4000 + round(start * 16000), 4000 + round(end * 16000))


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
        cut = audio[span(start, end)]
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
        entry["ok"] = judge(name, entry, reading, found[name].get("pinyin", []))
    stale = [name for name in found if name not in kept]
    if not stale:
        return kept
    listener = listener or Listener()
    for n, name in enumerate(stale, 1):
        pinyin = found[name].get("pinyin", [])
        held = {key: value for key, value in found[name].items() if key != "pinyin"}
        entry = {**held, **hear(listener, folder / name, found[name])}
        kept[name] = {**entry, "ok": judge(name, entry, reading, pinyin)}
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

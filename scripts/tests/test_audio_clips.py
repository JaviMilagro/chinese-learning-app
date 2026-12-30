"""audio_clips.py with a stand-in for ElevenLabs, the two models and the sound, over a copy of the
repository's content. Nothing is asked of any service. The test of the real sound runs only where
numpy and av are installed: CI has neither and skips it."""

import http.client
import io
import json
import os
import re
import shutil
import signal
import struct
import subprocess
import sys
import tempfile
import urllib.error
import urllib.request
from pathlib import Path
from typing import Any

import pytest

import audio_check as A
import audio_clips as R
import audio_record
import content_check as C
import words_export as W

DRAFTS = Path(__file__).parent / "fixtures" / "record_drafts.json"
FIRST, SECOND = "hsk1-neighbour-child", "hsk1-to-hospital"
NINE = 9


class Studio:
    """A take is its text; a recording is its text and a header that says how long it is."""

    def __init__(self) -> None:
        self.said: list[str] = []
        self.cost: int | None = None  # what ElevenLabs says the last request cost
        self.quota: int | None = None  # the requests the key's own limit allows
        self.wrong: set[str] = set()  # texts no model hears as written, in a first take
        self.fail_at: int | None = None
        self.listener = self
        self.slowed: list[float] = []
        self.refuse: set[str] = set()  # recordings that no model hears as written
        self.silent: set[str] = set()  # texts whose first take has no sound
        self.de = False  # the models write 的 for every 得

    def speak(self, voice: str, text: str) -> bytes:
        if self.fail_at == len(self.said):
            raise SystemExit("ElevenLabs did not answer")
        if self.quota == len(self.said):
            raise R.QuotaExceeded
        self.said.append(text)
        heard = text.removeprefix("[slowly] ")  # a tag is not read aloud
        return f"{voice}|{self.said.count(text)}|{heard}".encode()

    def transcripts(self, heard: Any) -> list[str]:
        if isinstance(heard, Path):  # a take
            _, n, text = heard.read_text(encoding="utf-8").split("|")
            text = "号" if text in self.wrong and n == "1" else text
        else:  # a recording, for audio_check.py
            text = heard.split(b"|", 1)[1].decode()
        text = text.replace("得", "的") if self.de else text
        return [text, text]

    def samples(self, path: Path) -> bytes:  # a recording, for audio_check.py
        return "x|号".encode() if path.stem in self.refuse else path.read_bytes()

    def slot(self, audio: bytes, start: float, end: float) -> bytes:
        parts = re.findall(r"([0-9.]+):([^;]*)", audio.split(b"|", 1)[1].decode())
        return ("x|" + "".join(t for at, t in parts if start <= float(at) < end)).encode()

    def line(self, path: Path) -> tuple[tuple[float, str], float, float]:
        _, n, text = path.read_text(encoding="utf-8").split("|")
        if text in self.silent and n == "1":
            raise IndexError("no burst")
        text = "号" if text in self.wrong and n == "1" else text  # what is wrong in it stays wrong
        last = 0.1 + 0.25 * len(text)
        return (last + 0.3, text), 0.1, last

    def slow(
        self, samples: tuple[float, str], speed: float
    ) -> tuple[tuple[float, str], float, float]:
        self.slowed.append(speed)
        last = (0.1 + 0.25 * len(samples[1])) / speed
        return (samples[0] / speed, samples[1]), 0.1 / speed, last

    def length(self, samples: tuple[float, str]) -> float:
        return samples[0]

    def mix(self, parts: list[tuple[float, Any]], total: float) -> tuple[float, str]:
        return total, ";".join(f"{at:.3f}:{samples[1]}" for at, samples in parts)

    def bars(self, samples: Any, first: float, last: float) -> list[int]:
        return [12, 40, 28, 20]

    def encode(self, samples: tuple[float, str], path: Path) -> None:
        header = b"mvhd" + bytes(12) + struct.pack(">II", 1000, round(samples[0] * 1000))
        path.write_bytes(header + b"|" + samples[1].encode())


def link(source: str, target: str) -> None:
    try:
        os.link(source, target)  # the recordings are many, and none is written in place
    except OSError:
        shutil.copy(source, target)


def first_release(paths: R.Paths, monkeypatch: pytest.MonkeyPatch) -> list[Any]:
    """The content and assets as after the first release: only the nine clips timed by hand are
    released. Every run checks them all, so the hundreds recorded since would slow each test."""
    shutil.copytree(C.ROOT / "data" / "content", paths.content)
    shutil.copytree(
        C.ROOT / "assets",
        paths.assets,
        copy_function=link,
        ignore=shutil.ignore_patterns(R.FOLDER),
    )
    nine: list[Any] = R.read(paths.released)[:NINE]
    R.write(paths.released, R.one_per_line(nine))
    monkeypatch.setitem(C.EXPECTED, "listening/clips.json", NINE)
    return nine


@pytest.fixture
def repo(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> R.Paths:
    """The repository with the nine clips timed by hand and two drafts."""
    paths = R.Paths(tmp_path / "repo")
    nine = first_release(paths, monkeypatch)
    ids = [c["id"] for c in nine] + [q["id"] for c in nine for q in c["questions"]]
    R.write(paths.ids, "".join(f"{i}\n" for i in ids))
    R.write(paths.checker, f'    "listening/clips.json": {NINE},\n')
    paths.record.parent.mkdir(parents=True)
    shutil.copy(C.ROOT / "scripts" / "audio" / "checked.json", paths.record)
    (paths.drafts / "listening").mkdir(parents=True)
    shutil.copy(DRAFTS, paths.drafts / "listening" / "one.json")
    monkeypatch.setattr(A, "RECORD", paths.record)
    return paths


@pytest.fixture
def unchecked(monkeypatch: pytest.MonkeyPatch) -> None:
    """For the tests that are not about content_check.py, which takes seconds over the content."""
    monkeypatch.setattr(R, "draft_errors", lambda paths: [])


def run(paths: R.Paths, studio: Studio, *options: str) -> int:
    args = R.arguments([str(paths.root / "takes"), *(options or ("--limit", "1000"))])
    return R.run(paths, args, lambda: studio)


def credits() -> int:
    return sum(R.estimate(s.sent) for s in R.of_batch(R.read(DRAFTS)).values())


def tagged(text: str) -> str:
    return f"[slowly] {text}"


@pytest.fixture(autouse=True)
def locks(tmp_path_factory: pytest.TempPathFactory, monkeypatch: pytest.MonkeyPatch) -> Path:
    """The lock files of the runs stay in a folder of the test's own."""
    folder = tmp_path_factory.mktemp("locks")
    monkeypatch.setattr(tempfile, "tempdir", str(folder))
    for name in ("TMPDIR", "TEMP", "TMP"):
        monkeypatch.setenv(name, str(folder))
    return folder


def test_a_batch_is_recorded_and_released(repo: R.Paths, capsys: Any) -> None:
    studio = Studio()
    assert run(repo, studio) == 0, capsys.readouterr().out
    assert sum(map(R.estimate, studio.said)) == credits()
    assert f"{credits()} credits" in capsys.readouterr().out

    clips = {c["id"]: c for c in R.read(repo.released)}
    assert len(clips) == NINE + 2
    clip = clips[FIRST]
    assert [n["startSec"] for n in clip["lines"][1:]] == [n["endSec"] for n in clip["lines"][:-1]]
    assert clip["lines"][0]["startSec"] == 0 and clip["lines"][0]["bars"] == [12, 40, 28, 20]
    assert all(q["spoken"]["sec"] >= 1 for q in clip["questions"])
    assert not (repo.drafts / "listening" / "one.json").exists()
    assert set(W.lines(repo.ids)) >= {FIRST, f"{SECOND}/q3"}
    assert f'"listening/clips.json": {NINE + 2},' in repo.checker.read_text(encoding="utf-8")
    said = W.recordings(repo.assets / "audio")
    assert said[clip["audio"]["lines"]["1"]] == {clip["lines"][0]["zh"]}
    assert R.draft_errors(repo) == []
    assert R.read(repo.record)[clip["audio"]["full"]]["ok"]


def test_a_voice_for_each_part(repo: R.Paths) -> None:
    clip = R.read(DRAFTS)[0]
    voices = [s.voice for s in R.of_clip(clip)]
    assert voices == ["yun", "zen", "yun", "nostos", "nostos", "nostos"]


def test_a_plan_asks_and_writes_nothing(repo: R.Paths, capsys: Any) -> None:
    before = repo.released.read_bytes()

    def never() -> Any:
        raise AssertionError("a plan needs no studio")

    args = R.arguments([str(repo.root / "takes"), "--plan", SECOND])
    assert R.run(repo, args, never) == 0
    clip = R.read(DRAFTS)[1]
    texts = [n["zh"] for n in clip["lines"]] + [q["promptZh"] for q in R.questions(clip)]
    characters = sum(len(tagged(t)) for t in texts)
    one = sum(R.estimate(tagged(t)) for t in texts)
    said = f"10 takes to record, {characters} characters, about {one} credits."
    assert f"1 clips, 10 recordings: {said}" in capsys.readouterr().out
    assert repo.released.read_bytes() == before and not (repo.root / "takes").exists()


@pytest.mark.usefixtures("unchecked")
def test_a_batch_over_the_limit_records_nothing(repo: R.Paths, capsys: Any) -> None:
    studio = Studio()
    assert run(repo, studio, "--limit", str(credits() - 1)) == 1
    assert studio.said == [] and "over the limit" in capsys.readouterr().out
    assert run(repo, studio, "--limit", str(credits())) == 0


@pytest.mark.usefixtures("unchecked")
def test_a_run_that_stopped_records_nothing_twice(repo: R.Paths) -> None:
    studio = Studio()
    studio.fail_at = 4
    with pytest.raises(SystemExit, match="did not answer"):
        run(repo, studio)
    studio.fail_at = None
    left = credits() - sum(map(R.estimate, studio.said))
    assert run(repo, studio, "--limit", str(left)) == 0
    assert len(studio.said) == len(set(studio.said))
    again = Studio()
    assert run(repo, again, "--limit", "0") == 0 and again.said == []


@pytest.mark.usefixtures("unchecked")
def test_a_release_that_stopped_half_way_is_finished(repo: R.Paths) -> None:
    drafts = (repo.drafts / "listening" / "one.json").read_bytes()
    listed = repo.ids.read_bytes()
    assert run(repo, Studio()) == 0
    # as if it had stopped after clips.json was written
    (repo.drafts / "listening" / "one.json").write_bytes(drafts)
    repo.ids.write_bytes(listed)
    studio = Studio()
    assert run(repo, studio, "--limit", "0") == 0 and studio.said == []
    assert SECOND in W.lines(repo.ids)
    assert not (repo.drafts / "listening" / "one.json").exists()
    ids = [c["id"] for c in R.read(repo.released)]
    assert len(ids) == len(set(ids)) == NINE + 2


@pytest.mark.usefixtures("unchecked")
def test_a_line_not_heard_keeps_its_clip_a_draft(repo: R.Paths, capsys: Any) -> None:
    studio = Studio()
    wrong = R.read(DRAFTS)[1]["lines"][0]["zh"]
    studio.wrong = {wrong}
    assert run(repo, studio) == 1
    assert "not heard as written" in capsys.readouterr().out
    assert [c["id"] for c in R.read(repo.drafts / "listening" / "one.json")] == [SECOND]
    assert FIRST in W.lines(repo.ids) and SECOND not in W.lines(repo.ids)

    said = len(studio.said)
    assert run(repo, studio, "--limit", "0", "--retake") == 1 and len(studio.said) == said
    assert run(repo, studio, "--limit", "100", "--retake") == 0
    assert studio.said[said:] == [tagged(wrong)]


def with_line(paths: R.Paths, zh: str, pinyin: str) -> dict[str, Any]:
    """The first line of the second draft, made to say this."""
    path = paths.drafts / "listening" / "one.json"
    clips = R.read(path)
    clips[1]["lines"][0] |= {"zh": zh, "pinyin": pinyin}
    R.write(path, R.one_per_line(clips))
    line: dict[str, Any] = clips[1]["lines"][0]
    return line


@pytest.mark.usefixtures("unchecked")
def test_the_lines_pinyin_reaches_every_check(repo: R.Paths, capsys: Any) -> None:
    """A particle 得 heard as 的 passes in the take, both recordings, the slot and the record."""
    line = with_line(repo, "他说得很好。", "Tā shuō de hěn hǎo.")
    other = R.read(DRAFTS)[1]["lines"][1]["zh"]
    studio = Studio()
    studio.de, studio.wrong = True, {other}  # the other line keeps the clip a draft
    assert run(repo, studio) == 1
    said = len(studio.said)
    assert run(repo, studio, "--limit", "100", "--retake") == 0, capsys.readouterr().out
    assert studio.said[said:] == [tagged(other)]  # the line with 得 is not bought again

    clip = {c["id"]: c for c in R.read(repo.released)}[SECOND]
    record = R.read(repo.record)
    assert record[clip["audio"]["full"]]["ok"]
    assert record[clip["audio"]["lines"][str(line["id"])]]["ok"]
    errors = A.problems(repo.assets / "audio", record, A.pinyin_reading(), repo.released)
    assert not [e for e in errors if SECOND in e]


@pytest.mark.usefixtures("unchecked")
def test_a_de_that_is_no_particle_is_not_heard_as_one(repo: R.Paths, capsys: Any) -> None:
    with_line(repo, "我们得走了。", "Wǒmen děi zǒu le.")
    studio = Studio()
    studio.de = True
    assert run(repo, studio) == 1
    assert "not heard as written" in capsys.readouterr().out
    assert SECOND not in W.lines(repo.ids)


@pytest.mark.parametrize(("pinyin", "best"), [("Tā shuō de hěn hǎo.", 1), ("", 2)])
def test_the_take_is_chosen_by_the_lines_pinyin(tmp_path: Path, pinyin: str, best: int) -> None:
    takes = R.Takes(tmp_path, A.pinyin_reading())
    line = R.said("zen", "他说得很好。", 1, pinyin)
    for heard in ("他说的很好", "他说得很好"):
        takes.save(line.key, heard.encode())
        takes.hear(takes.of(line.key)[max(takes.of(line.key))], [heard, heard])
    assert takes.chosen(line) == takes.of(line.key)[best]


@pytest.mark.usefixtures("unchecked")
def test_a_take_picked_by_hand_releases_its_clip(repo: R.Paths, capsys: Any) -> None:
    studio = Studio()
    wrong = R.read(DRAFTS)[1]["lines"][0]
    studio.wrong = {wrong["zh"]}
    assert run(repo, studio) == 1
    picks = {R.line_said(wrong, 1).key: 1}
    (repo.root / "takes" / "picks.json").write_text(json.dumps(picks), encoding="utf-8")
    # released, and audio_check.py still asks for the note written by hand
    assert run(repo, studio, "--limit", "0") == 1
    assert SECOND in W.lines(repo.ids)
    assert "add a note" in capsys.readouterr().out


def test_drafts_with_an_error_are_not_recorded(repo: R.Paths) -> None:
    path = repo.drafts / "listening" / "one.json"
    clips = R.read(path)
    clips[0]["titleZh"] = clips[1]["titleZh"]
    R.write(path, R.one_per_line(clips))
    studio = Studio()
    assert run(repo, studio) == 1 and studio.said == []


def test_the_request_to_elevenlabs(monkeypatch: pytest.MonkeyPatch) -> None:
    asked: list[Any] = []

    def answer(request: Any, timeout: int) -> io.BytesIO:
        asked.append(request)
        return io.BytesIO(b"sound")

    monkeypatch.setattr(urllib.request, "urlopen", answer)
    monkeypatch.setattr(A, "Listener", object)
    monkeypatch.setattr(R.Studio, "decodes", lambda self, sound: True)  # CI has no av
    studio = R.Studio("not-a-key")
    assert studio.speak("zen", "[slowly] 喂。") == b"sound"
    (request,) = asked
    assert request.full_url.startswith("https://api.elevenlabs.io/v1/text-to-speech/omWy4HQ")
    assert request.get_header("Xi-api-key") == "not-a-key"
    assert json.loads(request.data) == {"text": "[slowly] 喂。", "model_id": "eleven_v4"}


@pytest.mark.parametrize(("header", "cost"), [("3", 3), (None, None), ("three", None)])
def test_the_cost_is_what_the_answer_says(
    monkeypatch: pytest.MonkeyPatch, header: str | None, cost: int | None
) -> None:
    class Answer(io.BytesIO):
        headers = {} if header is None else {"character-cost": header}

    monkeypatch.setattr(urllib.request, "urlopen", lambda request, timeout: Answer(b"sound"))
    monkeypatch.setattr(A, "Listener", object)
    monkeypatch.setattr(R.Studio, "decodes", lambda self, sound: True)
    studio = R.Studio("not-a-key")
    studio.speak("yun", "我在家。")
    assert studio.cost == cost


def test_the_price_is_three_credits_for_seven_characters() -> None:
    assert R.estimate("一二三四五六七") == 3 and R.estimate("一二三四五六七八") == 4
    assert R.cost([R.said("zen", "我很好。", 2)] * 2) == ("8 characters, about 4 credits", 4)


@pytest.mark.parametrize(
    ("code", "body", "stop"),
    [
        (401, b'{"detail":{"status":"quota_exceeded"}}', R.QuotaExceeded),
        (401, b'{"detail":{"status":"invalid_api_key"}}', SystemExit),
        (429, b'{"detail":{"status":"quota_exceeded"}}', SystemExit),
    ],
)
def test_the_keys_own_limit_is_told_apart(
    monkeypatch: pytest.MonkeyPatch, code: int, body: bytes, stop: type[BaseException]
) -> None:
    def answer(request: Any, timeout: int) -> io.BytesIO:
        raise urllib.error.HTTPError("", code, "", {}, io.BytesIO(body))  # type: ignore[arg-type]

    monkeypatch.setattr(urllib.request, "urlopen", answer)
    monkeypatch.setattr(A, "Listener", object)
    with pytest.raises(stop):
        R.Studio("not-a-key").speak("yun", "我在家。")


@pytest.mark.usefixtures("unchecked")
@pytest.mark.parametrize("why", ["limit", "quota"])
def test_a_stopped_run_releases_what_is_complete(repo: R.Paths, capsys: Any, why: str) -> None:
    first = R.of_clip(R.read(DRAFTS)[0])
    studio = Studio()
    if why == "quota":
        studio.quota = len(first)
        assert run(repo, studio) == 1
    else:
        speak = studio.speak

        def dear(voice: str, text: str) -> bytes:  # counted as ten times its estimate
            studio.cost = 10 * R.estimate(text)
            return speak(voice, text)

        studio.speak = dear  # type: ignore[method-assign]
        limit = 10 * sum(R.estimate(s.sent) for s in first) + 1
        assert run(repo, studio, "--limit", str(limit)) == 1
    out = capsys.readouterr().out
    assert len(studio.said) == len(first)
    assert FIRST in W.lines(repo.ids) and SECOND not in W.lines(repo.ids)
    assert "has no take yet" in out and "1 clips released, 1 still drafts." in out
    assert ("quota_exceeded" in out) == (why == "quota")
    assert out.rstrip().splitlines()[-1].startswith("Credits of this run: ")


def test_an_empty_answer_is_refused(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(urllib.request, "urlopen", lambda request, timeout: io.BytesIO(b""))
    monkeypatch.setattr(A, "Listener", object)
    with pytest.raises(SystemExit, match="no sound"):
        R.Studio("not-a-key").speak("zen", "喂。")


def test_a_take_half_written_is_not_a_take(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    takes = R.Takes(tmp_path, A.pinyin_reading())
    write_bytes = Path.write_bytes

    def stop_half_way(path: Path, data: bytes) -> int:
        write_bytes(path, data[:1])
        raise OSError("the disk is full")

    monkeypatch.setattr(Path, "write_bytes", stop_half_way)
    with pytest.raises(OSError, match="full"):
        takes.save("zen.0000", b"sound")
    assert takes.of("zen.0000") == {}


@pytest.mark.usefixtures("unchecked")
@pytest.mark.parametrize(
    ("pick", "message"),
    [
        ("its take 7", "names a take that is not there"),
        ("no line", "no line of a clip has the key"),
    ],
)
def test_a_wrong_pick_stops_the_run(repo: R.Paths, pick: str, message: str) -> None:
    key = R.line_said(R.read(DRAFTS)[0]["lines"][0], 1).key
    picks = {key: 7} if pick == "its take 7" else {"zen.00000000": 1}
    (repo.root / "takes").mkdir()
    (repo.root / "takes" / "picks.json").write_text(json.dumps(picks), encoding="utf-8")
    with pytest.raises(SystemExit, match=message):
        run(repo, Studio())


@pytest.mark.usefixtures("unchecked")
def test_a_run_stopped_before_the_check_is_finished(
    repo: R.Paths, monkeypatch: pytest.MonkeyPatch
) -> None:
    check = R.check_recordings

    def stop(*args: Any) -> list[str]:
        raise KeyboardInterrupt

    monkeypatch.setattr(R, "check_recordings", stop)
    with pytest.raises(KeyboardInterrupt):
        run(repo, Studio())
    monkeypatch.setattr(R, "check_recordings", check)
    studio = Studio()
    assert run(repo, studio, "--limit", "0") == 0 and studio.said == []
    clip = R.read(repo.released)[-1]
    assert R.read(repo.record)[clip["audio"]["full"]]["ok"]


def test_the_count_of_clips_is_never_lowered(repo: R.Paths) -> None:
    R.write(repo.checker, f'    "listening/clips.json": {NINE + 1},\n')
    R.settle(repo)
    assert f": {NINE + 1}," in repo.checker.read_text(encoding="utf-8")
    assert C.EXPECTED["listening/clips.json"] == NINE + 1


def test_hsk_1_alone_sends_the_tag() -> None:
    clip = R.read(DRAFTS)[0]
    first, second, third = (R.of_clip(clip | {"level": n}) for n in (1, 2, 3))
    assert all(s.sent == tagged(s.text) for s in first)
    assert all(s.sent == s.text for s in second + third)
    assert first[0].key != second[0].key == third[0].key
    assert [s[0].pace for s in (first, second, third)] == [200, 230, 260]
    assert R.of_clip(clip | {"level": 4})[0].pace is None


@pytest.mark.parametrize(
    ("seconds", "pace", "speed"),
    [(1.92, 200, 0.8), (1.742, 230, 0.8348), (1.0, 200, 0.75), (2.4, 200, 1.0), (4.0, 200, 1.0)],
)
def test_the_part_of_its_speed_a_take_is_played_at(seconds: float, pace: int, speed: float) -> None:
    # eight characters; what is not read is not counted
    assert R.tempo("你好，我很好。你好吗？", seconds, pace) == pytest.approx(speed, abs=0.001)
    assert R.tempo("你好", seconds, None) == 1.0


@pytest.mark.usefixtures("unchecked")
def test_another_pace_is_built_from_the_same_takes(
    repo: R.Paths, monkeypatch: pytest.MonkeyPatch
) -> None:
    before = {path: path.read_bytes() for path in (repo.released, repo.ids, repo.checker)}
    drafts = (repo.drafts / "listening" / "one.json").read_bytes()
    studio = Studio()
    assert run(repo, studio) == 0
    fast = R.read(repo.released)[-1]["lines"][-1]["endSec"]
    for path, content in before.items():
        path.write_bytes(content)
    (repo.drafts / "listening" / "one.json").write_bytes(drafts)
    monkeypatch.setitem(C.EXPECTED, "listening/clips.json", NINE)
    monkeypatch.setitem(R.PACES, 1, 100)
    again = Studio()
    assert run(repo, again, "--limit", "0") == 0 and again.said == []
    assert again.slowed and min(again.slowed) >= R.FLOOR
    assert R.read(repo.released)[-1]["lines"][-1]["endSec"] > fast


@pytest.mark.usefixtures("unchecked")
def test_a_recording_refused_at_one_pace_is_heard_again_at_another(
    repo: R.Paths, monkeypatch: pytest.MonkeyPatch
) -> None:
    studio = Studio()
    studio.refuse = {f"{FIRST}_l1"}
    assert run(repo, studio) == 1
    studio.refuse = set()
    assert run(repo, studio, "--limit", "0") == 1 and FIRST not in W.lines(repo.ids)
    monkeypatch.setitem(R.PACES, 1, 180)
    said = len(studio.said)
    assert run(repo, studio, "--limit", "0") == 0 and len(studio.said) == said
    assert FIRST in W.lines(repo.ids)


@pytest.mark.parametrize(("given", "sent"), [("abc-123\r", "abc-123"), (" abc-123\r\n", "abc-123")])
def test_a_key_read_from_a_file_is_stripped(given: str, sent: str) -> None:
    assert R.clean_key(given) == sent


def test_a_key_that_cannot_be_sent_is_not_repeated(
    repo: R.Paths, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setenv("ELEVENLABS_API_KEY", "invented\rsecret")
    monkeypatch.setattr(R, "Paths", lambda root: repo)
    monkeypatch.setattr(R, "draft_errors", lambda paths: [])
    with pytest.raises(SystemExit) as stopped:
        R.main([str(repo.root / "takes"), "--limit", "1000"])
    assert "invented" not in str(stopped.value) and "secret" not in str(stopped.value)


@pytest.mark.usefixtures("unchecked")
def test_an_answer_that_is_not_audio_is_not_kept(
    repo: R.Paths, monkeypatch: pytest.MonkeyPatch
) -> None:
    asked: list[Any] = []

    def answer(request: Any, timeout: int) -> io.BytesIO:
        asked.append(request)
        return io.BytesIO(b"<html>error</html>")

    monkeypatch.setattr(urllib.request, "urlopen", answer)
    monkeypatch.setattr(A, "Listener", object)
    monkeypatch.setattr(R.Studio, "decodes", lambda self, sound: not sound.startswith(b"<"))
    args = R.arguments([str(repo.root / "takes"), "--limit", "1000"])
    with pytest.raises(SystemExit, match="not audio"):
        R.run(repo, args, lambda: R.Studio("not-a-key"))
    assert len(asked) == 1 and list((repo.root / "takes").glob("*.mp3")) == []


def test_an_answer_cut_short_is_said_plainly(monkeypatch: pytest.MonkeyPatch) -> None:
    def answer(request: Any, timeout: int) -> io.BytesIO:
        raise http.client.IncompleteRead(b"half")

    monkeypatch.setattr(urllib.request, "urlopen", answer)
    monkeypatch.setattr(A, "Listener", object)
    with pytest.raises(SystemExit, match="cut short"):
        R.Studio("not-a-key").speak("zen", "喂。")


@pytest.mark.usefixtures("unchecked")
def test_a_take_with_no_sound_has_failed(repo: R.Paths) -> None:
    studio = Studio()
    silent = R.read(DRAFTS)[1]["lines"][0]["zh"]
    studio.silent = {silent}
    assert run(repo, studio) == 1
    assert SECOND not in W.lines(repo.ids)
    said = len(studio.said)
    assert run(repo, studio, "--limit", "100", "--retake") == 0
    assert studio.said[said:] == [tagged(silent)]


def test_a_second_run_stops_at_once(repo: R.Paths) -> None:
    for folder in (repo.root, repo.root / "takes"):
        studio = Studio()
        with R.alone(folder), pytest.raises(SystemExit, match="another run"):
            run(repo, studio)
        assert studio.said == []


def test_a_run_that_is_killed_leaves_no_lock(tmp_path: Path) -> None:
    hold = "import os, sys, time, audio_clips as R\nfrom pathlib import Path\n"
    hold += (
        "with R.alone(Path(sys.argv[1])):\n    print(os.getpid(), flush=True)\n    time.sleep(60)\n"
    )
    env = os.environ | {"PYTHONPATH": str(C.ROOT / "scripts")}
    other = subprocess.Popen(
        [sys.executable, "-c", hold, str(tmp_path)], stdout=subprocess.PIPE, env=env
    )
    try:
        assert other.stdout is not None
        holder = int(other.stdout.readline())
        with pytest.raises(SystemExit, match="another run"), R.alone(tmp_path):
            pass
    finally:
        # on Windows a virtual environment's python starts another: kill the one that holds
        os.kill(holder, signal.SIGTERM)
        other.wait()
    with R.alone(tmp_path):
        pass


@pytest.mark.usefixtures("unchecked")
@pytest.mark.parametrize("name", [FIRST, f"{FIRST}_l1", f"{FIRST}_q1"])
def test_a_recording_not_heard_keeps_its_clip_a_draft(
    repo: R.Paths, capsys: Any, name: str
) -> None:
    studio = Studio()
    studio.refuse = {name}
    for _ in range(2):  # and the same command again does not pass it
        assert run(repo, studio) == 1
        assert FIRST not in W.lines(repo.ids) and SECOND in W.lines(repo.ids)
    assert FIRST in [c["id"] for c in R.read(repo.drafts / "listening" / "one.json")]
    assert FIRST not in [c["id"] for c in R.read(repo.released)]
    assert not list(repo.manifest.parent.glob(f"{FIRST}*"))
    heard = "line 1 in the joined clip" if name == FIRST else f"the recording {name}"
    assert heard in capsys.readouterr().out


@pytest.mark.usefixtures("unchecked")
def test_a_release_stopped_before_clips_json_leaves_nothing_behind(
    repo: R.Paths, monkeypatch: pytest.MonkeyPatch
) -> None:
    write = R.write

    def stop(path: Path, text: str) -> None:
        if path == repo.released:
            raise KeyboardInterrupt
        write(path, text)

    monkeypatch.setattr(R, "write", stop)
    with pytest.raises(KeyboardInterrupt):
        run(repo, Studio())
    assert list(repo.manifest.parent.glob("*.mp4"))
    monkeypatch.setattr(R, "write", write)
    assert run(repo, Studio(), "--limit", "1000", SECOND) == 0
    assert not list(repo.manifest.parent.glob(f"{FIRST}*"))


@pytest.mark.usefixtures("unchecked")
def test_a_run_that_may_spend_nothing_needs_no_key(
    repo: R.Paths, monkeypatch: pytest.MonkeyPatch
) -> None:
    keys: list[str] = []

    def studio(key: str) -> Studio:
        keys.append(key)
        return Studio()

    monkeypatch.delenv("ELEVENLABS_API_KEY", raising=False)
    monkeypatch.setattr(R, "Studio", studio)
    monkeypatch.setattr("content_check.ROOT", repo.root)
    assert run(repo, Studio()) == 0  # the takes are bought
    assert R.main([str(repo.root / "takes"), "--limit", "0"]) == 0
    assert keys == [""]


def test_a_run_without_a_key_stops(repo: R.Paths, monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.delenv("ELEVENLABS_API_KEY", raising=False)
    monkeypatch.setattr(R, "Paths", lambda root: repo)
    with pytest.raises(SystemExit, match="ELEVENLABS_API_KEY"):
        R.main([str(repo.root / "takes"), "--limit", "1000"])


@pytest.mark.usefixtures("unchecked")
def test_a_rebuild_makes_released_clips_at_the_present_pace(
    repo: R.Paths, monkeypatch: pytest.MonkeyPatch, capsys: Any
) -> None:
    assert run(repo, Studio()) == 0
    before = R.read(repo.released)
    monkeypatch.setitem(R.PACES, 1, 100)
    studio = Studio()
    capsys.readouterr()
    assert run(repo, studio, "--rebuild") == 0, capsys.readouterr().out
    printed = capsys.readouterr().out
    after = R.read(repo.released)
    assert studio.said == [] and f"rebuilt {FIRST}" in printed
    assert f"{before[0]['id']}: " in printed and after[:NINE] == before[:NINE]
    assert f"0 passed over for lack of takes, {NINE} timed by hand." in printed
    old, new = before[NINE], after[NINE]
    assert new["lines"][-1]["endSec"] > old["lines"][-1]["endSec"]
    assert [n["zh"] for n in new["lines"]] == [n["zh"] for n in old["lines"]]
    assert [q["id"] for q in new["questions"]] == [q["id"] for q in old["questions"]]
    assert new["questions"][0]["spoken"]["sec"] >= old["questions"][0]["spoken"]["sec"]
    assert list(new) == list(old) and [c["id"] for c in after] == [c["id"] for c in before]


@pytest.mark.usefixtures("unchecked")
def test_a_rebuild_that_is_not_heard_changes_nothing(
    repo: R.Paths, monkeypatch: pytest.MonkeyPatch
) -> None:
    assert run(repo, Studio()) == 0
    before = repo.released.read_bytes()
    monkeypatch.setitem(R.PACES, 1, 100)
    studio = Studio()
    studio.refuse = {f"{FIRST}_l1"}
    assert run(repo, studio, "--rebuild", FIRST) == 1
    assert repo.released.read_bytes() == before
    with pytest.raises(SystemExit, match="no such released clip"):
        run(repo, studio, "--rebuild", "hsk1-nothing")


def test_a_named_clip_without_takes_fails_the_rebuild(repo: R.Paths, capsys: Any) -> None:
    assert run(repo, Studio()) == 0
    for take in (repo.root / "takes").glob("nostos.*.mp3"):
        take.unlink()
    before = repo.released.read_bytes()
    capsys.readouterr()
    assert run(repo, Studio(), "--rebuild", FIRST) == 1
    assert "3 of 6 takes missing" in capsys.readouterr().out
    assert repo.released.read_bytes() == before


@pytest.mark.usefixtures("unchecked")
def test_a_rebuild_keeps_each_clip_in_its_place(
    repo: R.Paths, monkeypatch: pytest.MonkeyPatch
) -> None:
    assert run(repo, Studio()) == 0
    before = R.read(repo.released)
    monkeypatch.setitem(R.PACES, 1, 100)
    assert run(repo, Studio(), "--rebuild", FIRST) == 0
    after = R.read(repo.released)
    assert [c["id"] for c in after] == [c["id"] for c in before]
    assert after[NINE] != before[NINE] and after[NINE + 1] == before[NINE + 1]


@pytest.mark.usefixtures("unchecked")
def test_a_rebuild_mends_what_content_check_refuses(
    repo: R.Paths, monkeypatch: pytest.MonkeyPatch
) -> None:
    assert run(repo, Studio()) == 0
    # as a rebuild that was killed leaves it: times that are not those of the sound
    clips = R.read(repo.released)
    clips[NINE]["lines"][-1]["endSec"] += 5
    R.write(repo.released, R.one_per_line(clips))
    broken = repo.released.read_bytes()
    monkeypatch.setattr(
        R, "draft_errors", lambda paths: ["broken"] if repo.released.read_bytes() == broken else []
    )
    assert run(repo, Studio()) == 1  # a recording run stops there
    assert run(repo, Studio(), "--rebuild", FIRST) == 0
    assert repo.released.read_bytes() != broken


@pytest.mark.usefixtures("unchecked")
def test_a_rebuild_needs_no_key(repo: R.Paths, monkeypatch: pytest.MonkeyPatch) -> None:
    assert run(repo, Studio()) == 0
    monkeypatch.delenv("ELEVENLABS_API_KEY", raising=False)
    monkeypatch.setattr(R, "Paths", lambda root: repo)
    monkeypatch.setattr(R, "Studio", lambda key: Studio())
    assert R.main([str(repo.root / "takes"), "--rebuild"]) == 0


def test_a_tag_read_aloud_does_not_pass(tmp_path: Path) -> None:
    takes = R.Takes(tmp_path, A.pinyin_reading())
    assert takes.passes("你好吗？", ["你好吗？", "你好吗？"])
    assert not takes.passes("你好吗？", ["Slowly, 你好吗？", "你好吗？"])


@pytest.mark.usefixtures("unchecked")
def test_a_whole_clip_not_heard_says_what_helps(repo: R.Paths, capsys: Any) -> None:
    studio = Studio()
    studio.refuse = {FIRST}
    assert run(repo, studio) == 1
    printed = capsys.readouterr().out
    assert "line 2 in the joined clip" in printed and "pick its take" in printed


@pytest.mark.usefixtures("unchecked")
def test_a_text_shared_by_two_levels_keeps_each_pace(repo: R.Paths) -> None:
    path = repo.drafts / "listening" / "one.json"
    clips = R.read(path)
    clips[0]["level"], clips[1]["level"] = 2, 3
    prompt = clips[0]["questions"][0]["promptZh"]
    clips[1]["questions"][0]["promptZh"] = prompt
    R.write(path, R.one_per_line(clips))
    studio = Studio()
    studio.refuse = {f"{FIRST}_q1", f"{SECOND}_l1"}
    assert run(repo, studio) == 1
    said = len(studio.said)
    assert run(repo, studio, "--limit", "1000", "--retake") == 1
    assert prompt in studio.said[said:]


def test_the_key_is_not_repeated_from_the_services_error(monkeypatch: pytest.MonkeyPatch) -> None:
    def answer(request: Any, timeout: int) -> io.BytesIO:
        body = io.BytesIO(b"the key invented-key is not valid")
        raise urllib.error.HTTPError(request.full_url, 401, "no", None, body)  # type: ignore[arg-type]

    monkeypatch.setattr(urllib.request, "urlopen", answer)
    monkeypatch.setattr(A, "Listener", object)
    with pytest.raises(SystemExit) as stopped:
        R.Studio("invented-key").speak("zen", "喂。")
    assert "invented-key" not in str(stopped.value) and "***" in str(stopped.value)


@pytest.mark.usefixtures("unchecked")
def test_a_picked_take_with_no_sound_stops_the_run_plainly(repo: R.Paths) -> None:
    line = R.read(DRAFTS)[0]["lines"][0]
    studio = Studio()
    studio.silent = {line["zh"]}
    assert run(repo, studio) == 1
    picks = {R.line_said(line, 1).key: 1}
    (repo.root / "takes" / "picks.json").write_text(json.dumps(picks), encoding="utf-8")
    with pytest.raises(SystemExit, match="no sound that can be cut"):
        run(repo, studio, "--limit", "0")


def test_an_answer_that_ends_too_soon_is_not_audio(monkeypatch: pytest.MonkeyPatch) -> None:
    def ends(path: Path) -> Any:
        raise EOFError("End of file")  # what av raises for a bare "OggS"

    monkeypatch.setattr(audio_record, "decode", ends)
    assert not R.Studio.__new__(R.Studio).decodes(b"OggS")


def pitch(np: Any, x: Any) -> float:
    """The strongest frequency of the samples."""
    spectrum = np.abs(np.fft.rfft(x * np.hanning(len(x)), 1 << 20))
    return float(spectrum.argmax() * 44100 / (1 << 20))


@pytest.mark.parametrize("speed", [0.75, 0.83, 0.95])
def test_slowing_keeps_the_pitch(speed: float) -> None:
    np = pytest.importorskip("numpy")
    pytest.importorskip("av")
    studio = R.Studio.__new__(R.Studio)
    second = 44100
    at = np.arange(2 * second) / second
    tone = 0.2 * np.sin(2 * np.pi * 220 * at) + 0.1 * np.sin(2 * np.pi * 440 * at)
    quiet = np.zeros(second // 5)
    slowed, first, last = studio.slow(np.concatenate([quiet, tone, quiet]), speed)
    assert last - first == pytest.approx(2 / speed, rel=0.03)
    assert studio.length(slowed) == pytest.approx(2.4 / speed, rel=0.03)
    speech = slowed[round(first * second) : round(last * second)]
    assert pitch(np, speech) == pytest.approx(220, rel=0.01)


def test_the_real_sound(tmp_path: Path) -> None:
    np = pytest.importorskip("numpy")
    pytest.importorskip("av")
    studio = R.Studio.__new__(R.Studio)
    second = 44100
    tone = 0.3 * np.sin(np.arange(second) / 10)
    take = tmp_path / "take.mp4"
    studio.encode(np.concatenate([np.zeros(second // 2), tone, np.zeros(second // 2)]), take)
    assert studio.decodes(take.read_bytes()) and not studio.decodes(b"<html>error</html>")
    assert not studio.decodes(b"OggS" + bytes(60))
    samples, first, last = studio.line(take)
    assert last - first == pytest.approx(1.0, abs=0.05)
    assert studio.bars(samples, first, last) == pytest.approx([40] * 4, abs=2)
    studio.encode(studio.mix([(0.2, samples)], 3), tmp_path / "full.mp4")
    assert C.seconds(tmp_path / "full.mp4") == pytest.approx(3, abs=0.1)


@pytest.mark.usefixtures("unchecked")
def test_retake_records_a_line_refused_only_in_the_joined_clip(repo: R.Paths) -> None:
    first = R.read(repo.drafts / "listening" / "one.json")[0]["lines"][0]["zh"]
    sent = R.TAGS[1] + first

    class Slot(Studio):
        def slot(self, audio: bytes, start: float, end: float) -> bytes:
            found = super().slot(audio, start, end)
            wrong = first.encode() in found and self.said.count(sent) == 1
            return "x|号".encode() if wrong else found

    studio = Slot()
    assert run(repo, studio) == 1 and FIRST not in W.lines(repo.ids)
    said = len(studio.said)
    assert run(repo, studio, "--limit", "1000", "--retake") == 0
    assert studio.said[said:] == [sent] and FIRST in W.lines(repo.ids)


def test_a_clip_timed_by_hand_is_not_one_that_lacks_takes(repo: R.Paths, capsys: Any) -> None:
    by_hand = R.read(repo.released)[0]["id"]
    assert run(repo, Studio(), "--rebuild", by_hand) == 1
    printed = capsys.readouterr().out
    assert f"{by_hand}: timed by hand" in printed and "takes missing" not in printed
    assert "0 passed over for lack of takes, 1 timed by hand." in printed

"""audio_record.py without the models. The two real-sound tests run only where numpy (and, for the
encoder, av) is installed: CI has neither and skips them."""

import json
from pathlib import Path
from typing import Any

import pytest

import audio_check as A
import audio_record as R
import words_export as W

LIST = """
| Clip | Voice | Script | Chars |
|---|---|---|---|
| hsk1-full-1/L1/s2 | yun | 一只小狗。 | 5 |
| hsk1-full-1/L3/4 | zen+yun | 男：喂。女：好的。 | 5 |
| instructions/L1 | (the instruction voice) | 第一部分。 | 5 |
"""


def test_parse() -> None:
    single, both, instruction = R.parse(LIST)
    assert single[0] == "exams/hsk1-full-1_L1_s2.mp4"
    assert single[2] == [
        (f"hsk1-full-1_L1_s2.1.{R.digest('yun', '一只小狗。')}", "yun", "一只小狗。")
    ]
    assert [line[1:] for line in both[2]] == [("zen", "喂。"), ("yun", "好的。")]
    assert instruction[2] == [
        (f"instructions_L1.1.{R.digest('nostos', '第一部分。')}", "nostos", "第一部分。")
    ]
    assert R.row(*both) == (
        "| `exams/hsk1-full-1_L3_4.mp4` | Zen + Yun | 男：喂。女：好的。 | HSK mock papers |"
    )


def test_the_first_of_the_best_takes_is_chosen() -> None:
    reading = A.pinyin_reading()
    heard = {1: ["号", "号"], 2: ["好", "号"], 3: ["好", "好"], 4: ["好", "好"]}
    assert R.choose("好。", heard, reading) == (3, 2)
    assert R.choose("好。", {1: ["号", "号"], 2: ["号", "号"]}, reading) == (1, 0)


@pytest.mark.parametrize(
    ("rows", "message"),
    [
        ("| a/1 | Yun | 好。 | 2 |", "unknown voice"),
        ("| a/1 | zen+yun | 喂。女：好的。 | 5 |", "before the first speaker"),
        ("| a/1 | yun | 男：喂。女：好。 | 4 |", "zen\\+yun"),
        ("| a/1 | yun | 好。 | two |", "not a row"),
        ("a/1 | yun | 好。 | 2 |", "not a row"),
        ("| a1 | yun | 好。 | 2 |", "not a row"),
        ("| a/1 | yun | 好。 | 2 | note |", "not a row"),
        ("| a/1 | yun | 好。 | 2 |\n| a/1 | zen | 号。 | 2 |", "twice"),
    ],
)
def test_a_wrong_list_stops(rows: str, message: str) -> None:
    with pytest.raises(SystemExit, match=message):
        R.parse(rows)


class Listener:
    def __init__(self) -> None:
        self.asked: list[str] = []

    def samples(self, path: Path) -> str:
        return path.read_text(encoding="utf-8")

    def transcripts(self, text: str) -> list[str]:
        self.asked.append(text)
        return [text, text]


@pytest.fixture
def made(monkeypatch: pytest.MonkeyPatch, tmp_path: Path) -> dict[str, Any]:
    """A list of one clip, a takes folder, and audio that is only the take's text."""
    listing = tmp_path / "list.md"
    listing.write_text("| a/1 | zen+yun | 男：喂。女：好。 | 4 |\n", encoding="utf-8")
    (tmp_path / "takes").mkdir()
    (tmp_path / "audio" / "exams").mkdir(parents=True)
    monkeypatch.setattr(A, "AUDIO", tmp_path / "audio")
    monkeypatch.setattr(W, "recordings", lambda _: {})
    monkeypatch.setattr(R, "decode", lambda p: p.read_text(encoding="utf-8"))
    monkeypatch.setattr(R, "trimmed", lambda x: x)
    monkeypatch.setattr(R, "joined", "+".join)
    monkeypatch.setattr(R, "encode", lambda y, path: path.write_text(y, encoding="utf-8"))
    (lines,) = [c[2] for c in R.parse(listing.read_text(encoding="utf-8"))]
    return {
        "list": listing,
        "takes": tmp_path / "takes",
        "keys": [key for key, _, _ in lines],
        "clip": tmp_path / "audio" / "exams" / "a_1.mp4",
    }


def take(made: dict[str, Any], line: int, n: int, said: str) -> None:
    path = made["takes"] / f"{made['keys'][line]}.{n}.mp3"
    path.write_text(said, encoding="utf-8")


def run(made: dict[str, Any], listener: Listener) -> None:
    clips = R.parse(made["list"].read_text(encoding="utf-8"))
    R.build(clips, made["takes"], listener, A.pinyin_reading())


def test_plan_lists_the_lines_without_a_take(
    made: dict[str, Any], capsys: pytest.CaptureFixture[str]
) -> None:
    take(made, 0, 1, "喂。")
    R.main(["plan", str(made["list"]), str(made["takes"])])
    (line,) = capsys.readouterr().out.splitlines()
    assert json.loads(line) == [made["keys"][1], R.VOICES["yun"], "好。"]
    # other words for the same place in the list have no take yet
    take(made, 1, 1, "好。")
    made["list"].write_text("| a/1 | zen+yun | 男：早。女：好。 | 4 |\n", encoding="utf-8")
    R.main(["plan", str(made["list"]), str(made["takes"])])
    assert [json.loads(x)[2] for x in capsys.readouterr().out.splitlines()] == ["早。"]


def test_build_takes_the_best_take_or_the_pick(
    made: dict[str, Any], capsys: pytest.CaptureFixture[str]
) -> None:
    take(made, 0, 2, "位。好")
    take(made, 0, 10, "喂。")
    take(made, 1, 1, "号")
    listener = Listener()
    run(made, listener)
    assert made["clip"].read_text(encoding="utf-8") == "喂。+号"
    assert (
        capsys.readouterr()
        .out.split("Not heard as written by both models:\n")[1]
        .startswith(made["keys"][1])
    )
    (made["takes"] / "picks.json").write_text(json.dumps({made["keys"][0]: 2}), encoding="utf-8")
    take(made, 1, 1, "好。")  # the same file name with another sound is heard again
    listener = Listener()
    run(made, listener)
    assert made["clip"].read_text(encoding="utf-8") == "位。好+好。"
    assert listener.asked == ["好。"]


def test_another_voice_is_another_line() -> None:
    assert R.digest("yun", "好。") != R.digest("zen", "好。")


def test_a_pick_for_no_line_of_the_list_stops(made: dict[str, Any]) -> None:
    take(made, 0, 1, "喂。")
    take(made, 1, 1, "好。")
    (made["takes"] / "picks.json").write_text(json.dumps({"a_1.2.old": 1}), encoding="utf-8")
    with pytest.raises(SystemExit, match="a_1.2.old"):
        run(made, Listener())
    assert not made["clip"].exists()


@pytest.mark.parametrize("wrong", ["no take", "names take 3"])
def test_build_writes_nothing_without_every_take(made: dict[str, Any], wrong: str) -> None:
    made["clip"].write_text("old", encoding="utf-8")
    take(made, 0, 1, "喂。")
    if wrong == "names take 3":
        take(made, 1, 1, "好。")
        (made["takes"] / "picks.json").write_text(
            json.dumps({made["keys"][1]: 3}), encoding="utf-8"
        )
    with pytest.raises(SystemExit, match=wrong):
        run(made, Listener())
    assert made["clip"].read_text(encoding="utf-8") == "old"


def test_an_interrupted_build_keeps_the_old_clip(
    made: dict[str, Any], monkeypatch: pytest.MonkeyPatch
) -> None:
    def broken(y: str, path: Path) -> None:
        path.write_text("half", encoding="utf-8")
        raise KeyboardInterrupt

    monkeypatch.setattr(R, "encode", broken)
    made["clip"].write_text("old", encoding="utf-8")
    take(made, 0, 1, "喂。")
    take(made, 1, 1, "好。")
    with pytest.raises(KeyboardInterrupt):
        run(made, Listener())
    assert made["clip"].read_text(encoding="utf-8") == "old"


def test_the_quiet_round_the_lines() -> None:
    assert R.kept(1.0, 2.0) == (1.0 - R.BEFORE, 2.0 + R.AFTER, 0.0)
    start, _, quiet = R.kept(0.01, 2.0)
    assert start == 0.0
    assert quiet == pytest.approx(0.05)
    assert R.gap(R.AFTER, R.BEFORE) == pytest.approx(0.25)
    assert R.gap(1.0, 0.0) == 0.0


def test_the_sound_starts_on_time(tmp_path: Path) -> None:
    np = pytest.importorskip("numpy")
    pytest.importorskip("av")
    y = np.zeros(R.RATE)
    y[R.RATE // 2 :] = 0.3 * np.sin(np.arange(R.RATE // 2) * 2 * np.pi * 440 / R.RATE)
    R.encode(y, tmp_path / "x.tmp")
    back = R.decode(tmp_path / "x.tmp")
    start = np.argmax(np.abs(back) > 0.1) / R.RATE
    assert start == pytest.approx(0.5, abs=0.01)


def test_the_lead_and_the_pause_of_real_sound() -> None:
    np = pytest.importorskip("numpy")
    import audio_cut as C

    tone = 0.3 * np.sin(np.arange(R.RATE // 2) * 2 * np.pi * 440 / R.RATE)
    silence = np.zeros(R.RATE)
    spaced = R.trimmed(np.concatenate([silence, tone, silence]))
    abrupt = R.trimmed(tone.copy())
    assert C.bursts(spaced, R.RATE)[0][0] == pytest.approx(R.BEFORE, abs=0.015)
    assert C.bursts(abrupt, R.RATE)[0][0] == pytest.approx(R.LEAD, abs=0.015)
    # levelled: the tone goes in at -13.5 dB and comes out at -20
    middle = spaced[int((R.BEFORE + 0.1) * R.RATE) : int((R.BEFORE + 0.4) * R.RATE)]
    assert 10 * np.log10(np.mean(middle**2)) == pytest.approx(-20, abs=0.5)
    first, second = C.bursts(R.joined([spaced, abrupt]), R.RATE)
    assert second[0] - first[1] == pytest.approx(R.PAUSE, abs=0.015)

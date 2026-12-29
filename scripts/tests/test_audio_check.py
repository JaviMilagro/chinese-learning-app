"""The record of the recordings (scripts/audio_check.py): the committed one, and its rules. No model
runs here."""

import sys
from pathlib import Path
from types import SimpleNamespace

import pytest

import audio_check as A

READING = A.pinyin_reading()


def test_every_recording_is_checked_as_it_is_now() -> None:
    assert A.problems(A.AUDIO, A.load_record(), READING) == []
    assert A.RECORD.read_bytes() == A.render(A.load_record()).encode("utf-8"), (
        "checked.json was edited with other spacing: python scripts/audio_check.py rewrites it"
    )


def entry(folder: Path, name: str, heard: str, lines: Path = Path("none")) -> A.Entry:
    clip = A.clips(folder, lines)[name]
    return {**clip, "whisper": heard, "sensevoice": heard, "ok": True}


def folder_with_a_clip(tmp_path: Path) -> tuple[Path, dict[str, A.Entry]]:
    (tmp_path / "r11").mkdir()
    (tmp_path / "r11" / "vw_1.mp4").write_bytes(b"sound")
    (tmp_path / "r11" / "manifest.json").write_text('{"vw_1": "好"}', encoding="utf-8")
    return tmp_path, {"r11/vw_1.mp4": entry(tmp_path, "r11/vw_1.mp4", "好")}


@pytest.mark.parametrize(
    ("name", "content", "wanted"),
    [
        ("r11/vw_1.mp4", b"other sound", "vw_1.mp4: new or changed"),
        ("r11/manifest.json", '{"vw_1": "号"}'.encode(), "vw_1.mp4: new or changed"),
        ("r11/vw_2.mp4", b"sound", "vw_2.mp4: new or changed"),
    ],
)
def test_a_changed_clip_or_text_has_to_be_heard_again(
    name: str, content: bytes, wanted: str, tmp_path: Path
) -> None:
    folder, record = folder_with_a_clip(tmp_path)
    assert A.problems(folder, record, READING) == []
    (folder / name).write_bytes(content)
    [error] = A.problems(folder, record, READING)
    assert wanted in error


def test_a_clip_that_is_gone_leaves_the_record(tmp_path: Path) -> None:
    folder, record = folder_with_a_clip(tmp_path)
    record["r11/vw_9.mp4"] = record["r11/vw_1.mp4"]
    [error] = A.problems(folder, record, READING)
    assert "vw_9.mp4: in the record" in error


def test_ok_is_computed_again_and_what_was_not_heard_needs_a_note(tmp_path: Path) -> None:
    folder, record = folder_with_a_clip(tmp_path)
    record["r11/vw_1.mp4"].update(whisper="号", sensevoice="号")
    [error] = A.problems(folder, record, READING)
    assert "it should be False" in error
    record["r11/vw_1.mp4"]["ok"] = False
    [error] = A.problems(folder, record, READING)
    assert "add a note" in error
    record["r11/vw_1.mp4"]["note"] = "heard by a third way"
    assert A.problems(folder, record, READING) == []


@pytest.mark.parametrize("change", ["text", "clip"])
def test_a_joined_clip_is_stale_when_a_line_changes(change: str, tmp_path: Path) -> None:
    (tmp_path / "full.mp4").write_bytes(b"both")
    (tmp_path / "a.mp4").write_bytes(b"line")
    lines = tmp_path / "clips.json"
    content = (
        '[{"audio": {"full": "full.mp4", "lines": {"1": "a.mp4"}}, '
        '"lines": [{"id": 1, "zh": "吃"}]}]'
    )
    lines.write_text(content, encoding="utf-8")
    record = {name: entry(tmp_path, name, "吃", lines) for name in ("full.mp4", "a.mp4")}
    record["a.mp4"].update(ok=False, note="no manifest text in this folder")
    assert A.problems(tmp_path, record, READING, lines) == []
    if change == "text":
        lines.write_text(content.replace("吃", "喝"), encoding="utf-8")
    else:
        (tmp_path / "a.mp4").write_bytes(b"new line")
    errors = A.problems(tmp_path, record, READING, lines)
    assert "full.mp4: new or changed; run python scripts/audio_check.py" in errors


@pytest.mark.parametrize(
    ("text", "heard", "ok"),
    [
        ("好", ["好", "号"], True),
        ("好", ["号", "号"], False),
        ("好", ["好", "好是"], False),  # a sound too many
        ("一二三四", ["一二三四", "一二三"], True),  # four syllables: either model
        ("一二三四五", ["一二三四五", "一二三四"], False),  # five: both
        ("一二三四五", ["一二三四五", "一二三四五"], True),
        ("哪儿", ["哪", "那"], True),
        ("哪", ["哪儿", "哪儿"], False),
        ("这儿有一本书。", ["这有一本书", "这儿有一本书"], True),
        ("女儿", ["女", "女"], False),
        ("我的女儿很高。", ["我的女很高", "我的女很高"], False),
        ("儿子", ["子", "子"], False),
        ("有儿子", ["有子", "有子"], False),
        ("有儿童", ["有童", "有童"], False),
        ("有儿女", ["有女", "有女"], False),
        ("去儿科", ["去科", "去科"], False),
        ("唱儿歌", ["唱歌", "唱歌"], False),
        ("我得快点儿走", ["我的快点走", "我的快点走"], False),
        ("目的地", ["目的的", "目的的"], False),
        ("土地", ["土的", "土的"], False),
        ("我得走。", ["我的走", "我的走"], False),
        ("高兴地唱歌", ["高兴的唱歌", "高兴的唱歌"], True),
        ("你说得很好", ["你说的很好", "你说的很好"], True),
        ("我有15本书", ["我有十五本书", "我有十五本书"], True),
        ("我们学习汉语", ["我們學習漢語", "我们学习汉语"], True),
        ("B 超", ["超", "超"], False),
        ("。", ["", ""], False),
        ("女：你好吗？男：很好。", ["你好吗很好", "你好吗很好"], False),  # not in exams/
        ("问：你好吗？", ["你好吗", "你好吗"], False),
        # the refusals of the first recording of the HSK 1 clips that were right
        ("下午两点到三点我要去看病。", ["下午2点到3点,我要去看病。"] * 2, True),
        ("好的，一百二十块。", ["好的,120块。", "好的一百二十块"], True),
        ("问：男的几点去？", ["问难的几点去?", "问男的几点去"], True),
        ("问：男的晚了几分钟？", ["问,难得晚了几分钟?", "问男的晚了几分钟"], True),
        # and those that were right to refuse
        (
            "知道了。您也多穿点儿。",
            ["知道了,知道了,您也多穿点。", "知道了知道了您也多穿点儿"],
            False,
        ),
        ("是李老师的课吗？", ["是...是李老师的课吗?", "是是李老师的课吗"], False),
        ("是我哥哥。", ["是,是我哥哥。", "是是我哥哥"], False),
        ("对对对！谢谢老师！", ["对对对对,谢谢老师。", "对对对谢谢老师"], False),
        # numbers written in digits
        ("这个两百块钱。", ["这个200块钱"] * 2, True),
        ("这个二百块钱。", ["这个200块钱"] * 2, True),
        ("我住三零六房间。", ["我住306房间"] * 2, True),
        ("他是二零一六年来的。", ["他是2016年来的"] * 2, True),
        ("我有两本书呢。", ["我有2本书呢"] * 2, True),
        ("今天二月二号星期二。", ["今天2月2号星期二"] * 2, True),
        ("第二个很好吃。", ["第2个很好吃"] * 2, True),
        ("他有二十二块钱。", ["他有22块钱"] * 2, True),
        ("一共一千零五块。", ["一共1005块"] * 2, True),
        ("这个一百二十块。", ["这个102块"] * 2, False),
        ("我有两本书呢。", ["我有二本书呢"] * 2, False),  # only digits are read as 两
        # 的, 得 and 地 where the text has the particle, and not elsewhere
        ("你说得真好。", ["你说的真好"] * 2, True),
        ("这是我的书吗", ["这是我得书吗"] * 2, True),
        ("你得去医院。", ["你的去医院"] * 2, False),
        ("我们得走了。", ["我们的走了"] * 2, False),
        ("他慢慢地走了。", ["他慢慢得走了"] * 2, True),
        ("这个地方很好。", ["这个的方很好"] * 2, False),
    ],
)
def test_ok(text: str, heard: list[str], ok: bool) -> None:
    assert A.is_ok("w.mp4", [text], heard, READING) is ok


@pytest.mark.parametrize(
    ("text", "heard", "ok"),
    [
        ("女：你好吗？男：很好。", "你好吗很好", True),
        ("问：你好吗？", "你好吗", False),  # 问： is said
    ],
)
def test_ok_in_an_exam(text: str, heard: str, ok: bool) -> None:
    assert A.is_ok("exams/x.mp4", [text], [heard, heard], READING) is ok


def test_only_one_text_can_be_compared() -> None:
    assert not A.is_ok("w.mp4", ["好", "号"], ["好", "好"], READING)


class Slots:
    """Hears in a slot the text that the file has for its start, and nothing whole."""

    def __init__(self, at: dict[int, str]) -> None:
        self.at = at

    def samples(self, path: Path) -> str:
        return {"a": "你好吗", "b": "很好"}.get(path.stem, "whole")

    def slot(self, audio: str, start: int, end: int) -> str:
        return self.at[start]

    def transcripts(self, audio: str) -> list[str]:
        return [audio, audio]


def test_a_joined_clip_of_recorded_drafts_is_heard_line_by_line(tmp_path: Path) -> None:
    (tmp_path / "listening").mkdir()
    for name in ("c.mp4", "a.mp4", "b.mp4"):
        (tmp_path / "listening" / name).write_bytes(name.encode())
    (tmp_path / "listening" / "manifest.json").write_text(
        '{"a": "你好吗", "b": "很好"}', encoding="utf-8"
    )
    lines = tmp_path / "clips.json"
    content = (
        '[{"audio": {"full": "listening/c.mp4", "lines": {"1": "listening/a.mp4", '
        '"2": "listening/b.mp4"}}, "lines": ['
        '{"id": 1, "startSec": 0, "endSec": 3, "zh": "你好吗"}, '
        '{"id": 2, "startSec": 3, "endSec": 5, "zh": "很好"}]}]'
    )
    lines.write_text(content, encoding="utf-8")

    def heard(at: dict[int, str]) -> A.Entry:
        found = A.listen({}, READING, tmp_path, lines, Slots(at))
        return found["listening/c.mp4"]

    good = heard({0: "你好吗", 3: "很好"})
    assert good["ok"] and good["whisper"] == "whole"
    assert good["heard"] == [["你好吗"] * 2, ["很好"] * 2]
    assert not heard({0: "你好吗", 3: "很好谢谢"})["ok"]
    assert not heard({0: "很好", 3: "你好吗"})["ok"]  # each in its own slot
    record = A.listen({}, READING, tmp_path, lines, Slots({0: "你好吗", 3: "很好"}))
    assert A.problems(tmp_path, record, READING, lines) == []
    # a changed slot is heard again
    lines.write_text(content.replace('"endSec": 5', '"endSec": 6'), encoding="utf-8")
    [error] = A.problems(tmp_path, record, READING, lines)
    assert "c.mp4: new or changed" in error


def test_a_slot_is_cut_with_silence_round_it() -> None:
    np = pytest.importorskip("numpy")
    audio = np.arange(4000 + 3 * 16000 + 4000, dtype=np.float32)
    cut = A.Listener.slot(A.Listener.__new__(A.Listener), audio, 1, 2)
    assert len(cut) == 16000 + 8000 and not cut[:4000].any() and not cut[-4000:].any()
    assert cut[4000] == 4000 + 16000 and cut[-4001] == 4000 + 2 * 16000 - 1


class Listener:
    """Hears 号 in whatever it is given."""

    heard: list[Path] = []

    def samples(self, path: Path) -> Path:
        self.heard.append(path)
        return path

    def transcripts(self, audio: Path) -> list[str]:
        return ["号", "号"]


def test_listening_hears_only_what_changed_and_drops_its_note(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    folder, record = folder_with_a_clip(tmp_path)
    monkeypatch.setattr(A, "AUDIO", folder)
    monkeypatch.setattr(A, "Listener", Listener)
    record["r11/vw_1.mp4"]["note"] = "kept"
    assert A.listen(record, READING)["r11/vw_1.mp4"]["note"] == "kept"
    assert Listener.heard == []
    (folder / "r11" / "vw_1.mp4").write_bytes(b"other sound")
    heard = A.listen(record, READING)["r11/vw_1.mp4"]
    assert Listener.heard == [folder / "r11" / "vw_1.mp4"]
    assert heard["ok"] is False and "note" not in heard


def test_listening_computes_ok_again_for_what_it_keeps(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    folder, record = folder_with_a_clip(tmp_path)
    monkeypatch.setattr(A, "AUDIO", folder)
    record["r11/vw_1.mp4"].update(whisper="号", sensevoice="号", ok=True)
    assert A.listen(record, READING)["r11/vw_1.mp4"]["ok"] is False


def test_sensevoice_is_loaded_without_random_noise(monkeypatch: pytest.MonkeyPatch) -> None:
    frontend = SimpleNamespace(dither=1.0)
    stand_ins: dict[str, dict[str, object]] = {
        "torch": {"set_num_threads": lambda n: None},
        "faster_whisper": {"WhisperModel": lambda *a, **k: None},
        "funasr": {"AutoModel": lambda **k: SimpleNamespace(kwargs={"frontend": frontend})},
        "huggingface_hub": {"snapshot_download": lambda *a, **k: "folder"},
        "huggingface_hub.errors": {"LocalEntryNotFoundError": OSError},
    }
    for name, content in stand_ins.items():
        monkeypatch.setitem(sys.modules, name, SimpleNamespace(**content))
    A.Listener()
    assert frontend.dither == 0

"""The parts of audio_record.py that need neither the models nor numpy."""

import audio_check as A
import audio_record as R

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
    assert single[2] == [("hsk1-full-1_L1_s2.1", "yun", "一只小狗。")]
    assert [line[1:] for line in both[2]] == [("zen", "喂。"), ("yun", "好的。")]
    assert instruction[2] == [("instructions_L1.1", "nostos", "第一部分。")]
    assert R.row(*both) == (
        "| `exams/hsk1-full-1_L3_4.mp4` | Zen + Yun | 男：喂。女：好的。 | HSK mock papers |"
    )


def test_the_first_of_the_best_takes_is_chosen() -> None:
    reading = A.pinyin_reading()
    heard = {1: ["号", "号"], 2: ["好", "号"], 3: ["好", "好"], 4: ["好", "好"]}
    assert R.choose("好。", heard, reading) == (3, 2)
    assert R.choose("好。", {1: ["号", "号"], 2: ["号", "号"]}, reading) == (1, 0)

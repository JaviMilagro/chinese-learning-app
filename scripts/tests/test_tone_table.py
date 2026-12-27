"""The server has its own tone rule for 一 and 不, for the pinyin of a live talk
(server/app/services/pinyin.py): the content's check reads the same table, so the two agree."""

import json
from pathlib import Path

import pytest

import vocab_check as V

TABLE = Path(__file__).parents[2] / "server" / "tests" / "pinyin_tones.json"


@pytest.mark.parametrize("said, read", json.loads(TABLE.read_text("utf-8")))
def test_the_check_takes_the_server_s_tones(said: str, read: str) -> None:
    errors: list[str] = []
    V.check_pinyin({"exBefore": "", "word": "", "exAfter": said, "exPinyin": read}, errors, [])
    assert errors == []

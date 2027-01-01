"""server/judge/run.py with a stand-in for DeepSeek: it stops before its limit, and keeps what it paid for."""

import json
from pathlib import Path

import httpx2

from app.services.deepseek import DeepSeekClient
from judge import run as judge
from tests.deepseek import DeepSeek

GROUPS = json.loads((Path(judge.__file__).parent / "answers.json").read_text("utf-8"))


def reply(group: int) -> str:
    criterion = {"score": 20, "note": "Fine."}
    sentences = [
        {
            "itemId": one["id"],
            **{name: criterion for name in ("content", "grammar", "vocabulary", "characters")},
            "grammarIds": [],
            "correctedText": "他在喝水。",
            "edits": [],
            "suggestedVocab": [],
        }
        for one in GROUPS[group]["answers"]
    ]
    return json.dumps({"sentences": sentences})


def test_the_answers_are_twenty_at_two_levels() -> None:
    ids = [one["id"] for group in GROUPS for one in group["answers"]]
    assert len(set(ids)) == len(ids) == 20
    assert {group["level"] for group in GROUPS} == {2, 3}


def test_a_run_marks_and_writes_the_table_and_a_second_asks_for_nothing_more(tmp_path: Path) -> None:
    stand = DeepSeek(reply(0))
    model = DeepSeekClient("ds-key", transport=httpx2.MockTransport(stand.handle))
    # Every later group gets the first one's ids, which the table shows as no reply.
    spent = judge.run(model, tmp_path)
    assert len(stand.sent) == len(GROUPS) and spent == 4 * 0.0009006
    table = (tmp_path / "compare.md").read_text("utf-8")
    assert "deepseek-flash" in table and "2-01" in table and "**80**" in table and "no reply" in table
    judge.run(model, tmp_path)
    assert len(stand.sent) == len(GROUPS)


def test_no_call_can_pass_the_limit(tmp_path: Path) -> None:
    stand = DeepSeek(reply(0))
    model = DeepSeekClient("ds-key", transport=httpx2.MockTransport(stand.handle))
    limit = 0.01
    price = model.price("marking")
    assert judge.run(model, tmp_path, limit) <= limit
    for sent in stand.sent:
        read = sum(len(message["content"]) for message in sent["messages"])
        assert (read * price.input + sent["max_tokens"] * price.output) / 1_000_000 <= limit
    assert judge.run(model, tmp_path / "none", 0.001) == 0


def test_a_call_that_told_no_cost_counts_all_it_could_and_ends_the_run(tmp_path: Path) -> None:
    stand = DeepSeek()
    stand.status = 500
    model = DeepSeekClient("ds-key", transport=httpx2.MockTransport(stand.handle))
    assert 0 < judge.run(model, tmp_path) <= judge.LIMIT
    assert len(stand.sent) == 1

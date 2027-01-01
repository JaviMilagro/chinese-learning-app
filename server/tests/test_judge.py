"""server/judge/run.py with a stand-in for DeepSeek: it stops before its limit, and keeps what it paid for."""

import json
from pathlib import Path

import httpx2
import pytest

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


def answering(*replies: str) -> tuple[DeepSeekClient, DeepSeek]:
    """A model whose n-th call gets the n-th reply, and the last one from then on."""
    stand = DeepSeek()

    def handle(request: httpx2.Request) -> httpx2.Response:
        stand.reply = replies[min(len(stand.sent), len(replies) - 1)]
        return stand.handle(request)

    return DeepSeekClient("ds-key", transport=httpx2.MockTransport(handle)), stand


def test_a_run_marks_and_writes_the_table_and_a_second_asks_for_nothing_more(tmp_path: Path) -> None:
    model, stand = answering(*map(reply, range(len(GROUPS))))
    spent = judge.run(model, tmp_path)
    assert len(stand.sent) == len(GROUPS) and spent == pytest.approx(4 * 0.0009006)
    table = (tmp_path / "compare.md").read_text("utf-8")
    assert "deepseek-flash" in table and "2-01" in table and "**80**" in table and "no reply" not in table
    judge.run(model, tmp_path)
    assert len(stand.sent) == len(GROUPS)


# A cut-off, blank or wrong-form reply, and one that leaves sentences out: the app takes none of them.
@pytest.mark.parametrize("bad", ["", "{}", '{"sentences": []}', reply(1)])
def test_a_group_that_fails_holds_no_other_back_and_is_asked_again_last(bad: str, tmp_path: Path) -> None:
    model, stand = answering(bad, reply(1), reply(2), reply(3), reply(0))
    judge.run(model, tmp_path)
    assert len(stand.sent) == len(GROUPS)
    saved = json.loads((tmp_path / "deepseek-flash.json").read_text("utf-8"))
    assert [number for number, group in saved.items() if "failed" in group] == ["0"]
    judge.run(model, tmp_path)
    assert len(stand.sent) == len(GROUPS) + 1
    saved = json.loads((tmp_path / "deepseek-flash.json").read_text("utf-8"))
    assert not any("failed" in group for group in saved.values())


def test_a_group_never_asked_comes_before_one_that_failed(tmp_path: Path) -> None:
    (tmp_path / "deepseek-flash.json").write_text('{"0": {"replies": {}, "dollars": 0, "failed": "x"}}', "utf-8")
    model, stand = answering(*map(reply, (1, 2, 3, 0)))
    judge.run(model, tmp_path)
    first = [json.loads(sent["messages"][1]["content"])["tasks"][0]["itemId"] for sent in stand.sent]
    assert first == [GROUPS[number]["answers"][0]["id"] for number in (1, 2, 3, 0)]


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


def test_calls_that_told_no_cost_count_all_they_could(tmp_path: Path) -> None:
    stand = DeepSeek()
    stand.status = 500
    model = DeepSeekClient("ds-key", transport=httpx2.MockTransport(stand.handle))
    assert 0 < judge.run(model, tmp_path) <= judge.LIMIT
    assert len(stand.sent) == len(GROUPS)


def test_no_balance_ends_the_run_at_the_first_call(tmp_path: Path) -> None:
    stand = DeepSeek()
    stand.status = 402
    judge.run(DeepSeekClient("ds-key", transport=httpx2.MockTransport(stand.handle)), tmp_path)
    assert len(stand.sent) == 1

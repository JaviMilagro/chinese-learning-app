"""POST /speaking/feedback (docs/contracts/api.md, HSK Speaking and rules 3 to 7), against Postgres with the migrations,
a stand-in for Claude and a made-up set. No call reaches the real service."""

import json
import logging
from typing import Any
from uuid import UUID

import httpx2
import psycopg
import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient
from pydantic import ValidationError

from app.auth import signed_in
from app.routers.speaking import SpeakingAttempt
from app.services import speaking_feedback
from app.services.claude import ClaudeClient, Use
from app.services.content import read_data
from app.services.supabase import Supabase
from app.settings import Settings
from tests.claude import Claude
from tests.conftest import KEY, URL
from tests.test_caps import data_api, learner, today, usage

SET: dict[str, Any] = {
    "setId": "hsk3-9",
    "level": 3,
    "repeat": [
        {"id": "hsk3-9/S1/1", "hanzi": "我喜欢喝茶。"},
        {"id": "hsk3-9/S1/2", "hanzi": "他去公园了。"},
    ],
    "pictures": [{"id": "hsk3-9/S2/1", "alt": "A family eats dumplings."}],
    "questions": [{"id": "hsk3-9/S3/1", "hanzi": "你周末做什么？"}],
}
FIX = {
    "wrongZh": "我喜欢喝一个茶",
    "wrongPy": "wǒ xǐhuan hē yí gè chá",
    "rightZh": "我喜欢喝一杯茶",
    "rightPy": "wǒ xǐhuan hē yì bēi chá",
    "note": "Tea comes in cups: 杯 (bēi).",
    "grammarId": "G3-999",
}
DRAFT: dict[str, Any] = {
    "takeaway": "You kept going in every part.",
    "grammarUsed": [],
    "fixes": [FIX, {**FIX, "wrongZh": "我从来没说过这个"}],
    "practicePhrases": [],
    "words": [],
    "part1": {"state": "done", "note": "You repeated the sentences."},
    "part2": {"state": "partly", "note": "You named what you saw."},
    "part3": {"state": "done", "note": "You answered the question."},
}
SAID = {
    "hsk3-9/S1/1": "我喜欢喝一个茶",
    "hsk3-9/S1/2": "他去公园了",
    "hsk3-9/S2/1": "一家人在吃饺子",
    "hsk3-9/S3/1": "我周末在家",
}


@pytest.fixture
def claude() -> Claude:
    return Claude(json.dumps(DRAFT))


@pytest.fixture
def user(address: str) -> UUID:
    return learner(address, 3)


@pytest.fixture
def api(
    app: FastAPI,
    client: TestClient,
    address: str,
    claude: Claude,
    user: UUID,
    monkeypatch: pytest.MonkeyPatch,
) -> TestClient:
    app.state.settings = Settings(_env_file=None, supabase_url=URL, supabase_secret_key=KEY, speaking_open=True)
    app.state.supabase = Supabase(URL, KEY, data_api(address))
    app.state.model = ClaudeClient("an-key", httpx2.MockTransport(claude.handle))
    app.dependency_overrides[signed_in] = lambda: user
    monkeypatch.setattr(
        speaking_feedback,
        "read_data",
        lambda path: SET if path == "content/speaking/hsk3-9.json" else read_data(path),
    )
    return client


def attempt(api: TestClient, said: dict[str, str] = SAID, **changes: Any) -> httpx2.Response:
    answers = [{"itemId": item, "text": text, "uncertain": []} for item, text in said.items()]
    return api.post("/speaking/feedback", json={"level": 3, "setId": "hsk3-9", "answers": answers, **changes})


def used(address: str, user: UUID) -> int:
    return usage(address, user).get(("speaking_feedback", today()), 0)


def sent(claude: Claude) -> list[dict[str, Any]]:
    (request,) = claude.sent
    turns: list[dict[str, Any]] = json.loads(request["messages"][0]["content"])["turns"]
    return turns


def checks(response: httpx2.Response) -> list[tuple[int, str, str]]:
    return [(each["part"], each["state"], each["note"]) for each in response.json()["partChecks"]]


def test_an_attempt_gets_its_feedback(api: TestClient, claude: Claude, address: str, user: UUID) -> None:
    response = attempt(api)
    assert response.status_code == 200
    body = response.json()
    assert body.keys() == {
        "level",
        "takeaway",
        "grammarUsed",
        "fixes",
        "practicePhrases",
        "words",
        "partChecks",
    }
    # The correction of words never said is left out, and an unknown grammar id.
    assert body["fixes"] == [{**FIX, "id": "fix1", "grammarId": None}]
    assert checks(response) == [
        (1, "done", "You repeated the sentences."),
        (2, "partly", "You named what you saw."),
        (3, "done", "You answered the question."),
    ]
    assert used(address, user) == 1
    turns = sent(claude)
    assert [turn["speaker"] for turn in turns] == ["agent", "user"] * 4
    assert turns[0] == {"speaker": "agent", "part": 1, "zh": "我喜欢喝茶。"}
    assert turns[4] == {"speaker": "agent", "part": 2, "picture": "A family eats dumplings."}
    assert turns[6] == {"speaker": "agent", "part": 3, "zh": "你周末做什么？"}
    assert turns[1] == {
        "speaker": "user",
        "part": 1,
        "zh": "我喜欢喝一个茶",
        "asrLowConfidence": False,
        "unsure": [],
    }
    system = claude.sent[0]["system"]
    assert "never judge tones or pronunciation, give no score" in system
    assert "HSK 3" in system


def test_what_was_not_heard_well_is_said_to_the_model(api: TestClient, claude: Claude) -> None:
    answers = [{"itemId": "hsk3-9/S3/1", "text": "我周末在家", "uncertain": ["在家"]}]
    assert attempt(api, answers=answers).status_code == 200
    assert sent(claude)[-1]["asrLowConfidence"] is True
    assert sent(claude)[-1]["unsure"] == ["在家"]


def test_a_part_with_nothing_said_says_so_and_one_left_short_is_not_done(api: TestClient, claude: Claude) -> None:
    # Words with no Chinese in them are nothing said.
    response = attempt(api, {"hsk3-9/S1/1": "我喜欢喝茶", "hsk3-9/S2/1": "um okay"})
    assert checks(response) == [
        (1, "partly", "Some items were left out."),
        (2, "not_yet", "You said nothing in this part."),
        (3, "not_yet", "You said nothing in this part."),
    ]
    assert [turn["speaker"] for turn in sent(claude)] == ["agent", "user", "agent", "agent", "agent"]


@pytest.mark.parametrize("said", [{}, {"hsk3-9/S1/1": "hello"}])
def test_a_practice_with_nothing_said_calls_no_model(
    app: FastAPI,
    api: TestClient,
    claude: Claude,
    address: str,
    user: UUID,
    said: dict[str, str],
) -> None:
    app.state.model = None
    response = attempt(api, said)
    assert response.status_code == 200
    assert response.json()["takeaway"].startswith("You said nothing")
    assert [state for _, state, _ in checks(response)] == ["not_yet"] * 3
    assert not claude.sent and used(address, user) == 0


def test_the_learners_name_is_not_sent_and_comes_back(
    api: TestClient, claude: Claude, address: str, user: UUID
) -> None:
    with psycopg.connect(address, autocommit=True) as db:
        db.execute("set role migrator")
        db.execute("update public.profiles set display_name='王小明' where id=%s", (user,))
    claude.reply = json.dumps({**DRAFT, "takeaway": "Well done, NameA (NameA)."})
    answers = [{"itemId": "hsk3-9/S3/1", "text": "我是王小明", "uncertain": ["王小明"]}]
    response = attempt(api, answers=answers)
    assert "王小明" not in claude.sent[0]["messages"][0]["content"]
    assert sent(claude)[-1]["zh"] == "我是NameA"
    assert sent(claude)[-1]["unsure"] == ["NameA"]
    assert "NameA" in claude.sent[0]["system"]
    assert response.json()["takeaway"] == "Well done, 王小明 (王小明)."


def named(address: str, user: UUID, name: str) -> None:
    with psycopg.connect(address, autocommit=True) as db:
        db.execute("set role migrator")
        db.execute("update public.profiles set display_name=%s where id=%s", (name, user))


def one_answer(text: str, *uncertain: str) -> list[dict[str, Any]]:
    return [{"itemId": "hsk3-9/S3/1", "text": text, "uncertain": list(uncertain)}]


AGAIN = [
    {"word": word, "pinyin": pinyin, "reasonTag": reason, "note": ""}
    for word, pinyin, reason in [
        ("喝茶", "hē chá", "used_help"),
        ("公园", "gōngyuán", "hesitated"),
        ("周末", "zhōumò", "asr_uncertain"),
    ]
]


@pytest.mark.parametrize("uncertain, kept", [(["周末"], ["周末"]), ([], [])])
def test_a_word_is_said_again_only_for_being_misheard(
    api: TestClient, claude: Claude, uncertain: list[str], kept: list[str]
) -> None:
    claude.reply = json.dumps({**DRAFT, "practicePhrases": AGAIN})
    response = attempt(api, answers=one_answer("我周末在家", *uncertain))
    assert [each["word"] for each in response.json()["practicePhrases"]] == kept
    system = claude.sent[0]["system"]
    assert "used_help" not in system and "hesitated" not in system
    assert "conversation" not in system


@pytest.mark.parametrize(
    "name, text, unsure, sent_on",
    [
        # A part of the name, a piece across its edge, and words never said.
        ("王小明", "我叫王小明", ["小明", "叫王小", "没说过", "  "], []),
        ("王小明", "我叫王小明", ["叫王小明"], ["叫NameA"]),
        ("Amy", "我叫Amy", ["am", "my"], []),
        ("Javi Example", "我叫JaviExample", ["Exam"], []),
        # Once each, and together no longer than the answer: "周末在家" does not fit after "在家".
        ("王小明", "我周末在家", ["在家", "在家", "周末在家", "我"], ["在家", "我"]),
        # Punctuation is no part of a word.
        ("王小明", "我喜欢，喝茶", ["欢喝"], ["欢喝"]),
    ],
)
def test_only_unsure_words_of_the_text_as_sent_go_to_the_model(
    api: TestClient,
    claude: Claude,
    address: str,
    user: UUID,
    name: str,
    text: str,
    unsure: list[str],
    sent_on: list[str],
) -> None:
    named(address, user, name)
    claude.reply = json.dumps({**DRAFT, "practicePhrases": AGAIN})
    response = attempt(api, answers=one_answer(text, *unsure))
    assert sent(claude)[-1]["unsure"] == sent_on
    assert sent(claude)[-1]["asrLowConfidence"] is bool(sent_on)
    assert bool(response.json()["practicePhrases"]) is bool(sent_on)


def test_an_unsure_word_may_be_the_whole_answer(api: TestClient, claude: Claude) -> None:
    assert attempt(api, answers=one_answer("好" * 1000, "好" * 1000)).status_code == 200
    assert sent(claude)[-1]["unsure"] == ["好" * 1000]


def test_the_name_in_a_sentence_of_the_set_is_hidden_too(
    api: TestClient, claude: Claude, address: str, user: UUID, monkeypatch: pytest.MonkeyPatch
) -> None:
    named(address, user, "王小明")
    monkeypatch.setitem(SET["repeat"][0], "hanzi", "王小明喜欢喝茶。")
    assert attempt(api).status_code == 200
    assert sent(claude)[0]["zh"] == "NameA喜欢喝茶。"
    assert "王小明" not in claude.sent[0]["messages"][0]["content"]


def test_a_picture_is_described_as_it_is(
    api: TestClient, claude: Claude, address: str, user: UUID, monkeypatch: pytest.MonkeyPatch
) -> None:
    named(address, user, "Autumn")
    monkeypatch.setitem(SET["pictures"][0], "alt", "A walk under autumn trees.")
    assert attempt(api).status_code == 200
    assert sent(claude)[4]["picture"] == "A walk under autumn trees."


def test_a_correction_and_a_part_note_get_the_name_back(
    api: TestClient, claude: Claude, address: str, user: UUID
) -> None:
    named(address, user, "王小明")
    fix = {**FIX, "wrongZh": "我是NameA", "wrongPy": "wǒ shì NameA", "rightZh": "我叫NameA", "rightPy": "wǒ jiào NameA"}
    part3 = {"state": "done", "note": "You said who NameA is."}
    claude.reply = json.dumps({**DRAFT, "fixes": [fix], "part3": part3})
    body = attempt(api, answers=one_answer("我是王小明")).json()
    assert [each["wrongZh"] for each in body["fixes"]] == ["我是王小明"]
    assert body["partChecks"][2]["note"] == "You said who 王小明 is."


def test_a_sentence_of_the_set_is_not_corrected(api: TestClient, claude: Claude) -> None:
    claude.reply = json.dumps({**DRAFT, "fixes": [{**FIX, "wrongZh": "我喜欢喝茶。"}]})
    assert attempt(api).json()["fixes"] == []


def test_a_part_note_is_checked_like_any_other(api: TestClient, claude: Claude) -> None:
    claude.reply = json.dumps({**DRAFT, "part3": {"state": "done", "note": "Say ni3 hao3."}})
    assert checks(attempt(api))[2] == (3, "done", "")


ANSWER: dict[str, Any] = {"itemId": "a", "text": "好", "uncertain": []}
ATTEMPT: dict[str, Any] = {"level": 3, "setId": "hsk3-9", "answers": [ANSWER]}


@pytest.mark.parametrize(
    "within, beyond",
    [
        ({"level": 1}, {"level": 0}),
        ({"level": 7}, {"level": 8}),
        ({"setId": "hsk3-1"}, {"setId": "hsk4-1"}),
        ({"answers": [ANSWER] * 50}, {"answers": [ANSWER] * 51}),
        ({"answers": [{**ANSWER, "itemId": "a" * 60}]}, {"answers": [{**ANSWER, "itemId": "a" * 61}]}),
        ({"answers": [{**ANSWER, "text": "好" * 1000}]}, {"answers": [{**ANSWER, "text": "好" * 1001}]}),
        ({"answers": [{**ANSWER, "uncertain": ["好"] * 100}]}, {"answers": [{**ANSWER, "uncertain": ["好"] * 101}]}),
        ({"answers": [{**ANSWER, "uncertain": ["好" * 1000]}]}, {"answers": [{**ANSWER, "uncertain": ["好" * 1001]}]}),
        ({"answers": [{**ANSWER, "uncertain": ["好"]}]}, {"answers": [{**ANSWER, "uncertain": ["好\0"]}]}),
    ],
)
def test_the_bounds_of_an_attempt(within: dict[str, Any], beyond: dict[str, Any]) -> None:
    SpeakingAttempt.model_validate({**ATTEMPT, **within})
    with pytest.raises(ValidationError):
        SpeakingAttempt.model_validate({**ATTEMPT, **beyond})


def test_the_day_has_its_feedbacks(api: TestClient, claude: Claude, address: str, user: UUID) -> None:
    assert [attempt(api).status_code for _ in range(3)] == [200] * 3
    response = attempt(api)
    assert response.status_code == 429
    assert response.json()["error"]["code"] == "cap_reached"
    assert response.json()["error"]["resetsAt"]
    assert len(claude.sent) == 3 and used(address, user) == 3


@pytest.mark.parametrize("fault, kept", [("status", 0), ("shape", 1), ("refusal", 1)])
def test_a_failure_keeps_the_unit_only_if_it_may_have_cost(
    api: TestClient,
    claude: Claude,
    address: str,
    user: UUID,
    caplog: pytest.LogCaptureFixture,
    fault: str,
    kept: int,
) -> None:
    if fault == "status":
        claude.status = 500
    elif fault == "shape":
        claude.reply = json.dumps({"takeaway": "secret detail"})
    else:
        claude.stop_reason = "refusal"
    with caplog.at_level(logging.DEBUG):
        response = attempt(api)
    assert response.status_code == 503
    assert response.json()["error"]["code"] == "provider_unavailable"
    assert used(address, user) == kept
    assert "secret detail" not in caplog.text + response.text
    assert not any(text in caplog.text for text in SAID.values())


def test_without_a_key_nothing_is_reserved(app: FastAPI, api: TestClient, address: str, user: UUID) -> None:
    app.state.model = None
    assert attempt(api).status_code == 503
    assert used(address, user) == 0


def test_nothing_said_is_logged(api: TestClient, caplog: pytest.LogCaptureFixture) -> None:
    with caplog.at_level(logging.DEBUG):
        assert attempt(api).status_code == 200
    assert not any(text in caplog.text for text in SAID.values())


@pytest.mark.parametrize(
    "changes, status, code",
    [
        ({"level": 4}, 403, "level_locked"),
        ({"level": 2}, 422, "invalid"),
        ({"setId": "hsk3-8"}, 404, "not_found"),
        ({"setId": "../talk/hsk3"}, 422, "invalid"),
        ({"setId": "hsk4-1"}, 422, "invalid"),
        ({"answers": [{"itemId": "hsk3-9/S1/9", "text": "好"}]}, 422, "invalid"),
        ({"answers": [{"itemId": "hsk3-9/S1/1", "text": "好"}] * 2}, 422, "invalid"),
        ({"answers": [{"itemId": "hsk3-9/S1/1", "text": "好" * 1001}]}, 422, "invalid"),
        ({"answers": [{"itemId": "hsk3-9/S1/1", "text": "好\0"}]}, 422, "invalid"),
    ],
)
def test_what_is_no_attempt_is_refused_unpaid(
    api: TestClient,
    claude: Claude,
    address: str,
    user: UUID,
    changes: dict[str, Any],
    status: int,
    code: str,
) -> None:
    response = attempt(api, **changes)
    assert (response.status_code, response.json()["error"]["code"]) == (status, code)
    assert not claude.sent and used(address, user) == 0


def test_a_stranger_is_refused(app: FastAPI, api: TestClient, claude: Claude) -> None:
    app.dependency_overrides.clear()
    assert attempt(api).status_code == 401
    assert not claude.sent


@pytest.mark.parametrize(
    "parts",
    [
        {"takeaway": "你每个部分都说得很好。"},
        {
            "part1": {"state": "done", "note": "你把句子重复得很好。"},
            "part2": {"state": "done", "note": "你说出了图片里的东西。"},
            "part3": {"state": "done", "note": "你回答了问题。"},
        },
    ],
)
def test_a_reply_mostly_in_chinese_is_no_reply(
    api: TestClient, claude: Claude, address: str, user: UUID, parts: dict[str, Any]
) -> None:
    claude.reply = json.dumps(DRAFT | parts, ensure_ascii=False)
    response = attempt(api)
    assert (response.status_code, response.json()["error"]["code"]) == (503, "provider_unavailable")
    assert used(address, user) == 1


def test_a_part_note_in_chinese_is_shown_empty(api: TestClient, claude: Claude) -> None:
    chinese_note = {"state": "done", "note": "你回答了问题。"}
    claude.reply = json.dumps({**DRAFT, "part3": chinese_note}, ensure_ascii=False)
    assert checks(attempt(api))[2] == (3, "done", "")


# The use is what has DeepSeek think less over a practice than over a talk (deepseek.py, EFFORT).
def test_a_practice_is_asked_for_as_speaking(app: FastAPI, api: TestClient, monkeypatch: pytest.MonkeyPatch) -> None:
    uses: list[str] = []
    ask = app.state.model.ask

    def told(system: str, data: object, shape: Any, use: Use = "feedback") -> Any:
        uses.append(use)
        return ask(system, data, shape, use)

    monkeypatch.setattr(app.state.model, "ask", told)
    assert attempt(api).status_code == 200
    assert uses == ["speaking"]

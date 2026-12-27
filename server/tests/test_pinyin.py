"""The pinyin of a turn (docs/contracts/api.md, Talk To Me rule 5)."""

import time
from collections import deque
from datetime import UTC, datetime, timedelta
from uuid import UUID, uuid4

import psycopg
import pytest
from fastapi.testclient import TestClient

from app.services import pinyin, talk
from tests.test_caps import learner
from tests.test_talk import Voice, api, body, user, voice  # noqa: F401


@pytest.mark.parametrize(
    "said, read",
    [
        (
            "你好！今天天气不错，你准备做什么？",
            "Nǐ hǎo! Jīntiān tiānqì búcuò, nǐ zhǔnbèi zuò shénme?",
        ),
        # Characters of two readings.
        ("我不去。", "Wǒ bú qù."),
        ("裤子太长得换。", "Kùzi tài cháng de huàn."),
        ("答案", "Dá'àn"),
        ("太好了，我了解了。", "Tài hǎo le, wǒ liǎojiě le."),
        ("受不了！", "Shòubùliǎo!"),
        ("我得走了。", "Wǒ děi zǒu le."),
        ("他跑得很快。", "Tā pǎo de hěn kuài."),
        ("我得到了。", "Wǒ dédào le."),
        ("他高兴地说这个地方很大。", "Tā gāoxìng de shuō zhège dìfang hěn dà."),
        ("我还没吃，也要还钱。", "Wǒ hái méi chī, yě yào huánqián."),
        ("请还给我。", "Qǐng huángěi wǒ."),
        ("他还书。", "Tā huánshū."),
        ("银行不行。", "Yínháng bùxíng."),
        ("长城很长，孩子长大了。", "Chángchéng hěn cháng, háizi zhǎngdà le."),
        ("他长得很高。", "Tā zhǎng de hěn gāo."),
        ("我觉得想睡觉。", "Wǒ juéde xiǎng shuìjiào."),
        ("音乐很快乐。", "Yīnyuè hěn kuàilè."),
        ("我们都喜欢首都。", "Wǒmen dōu xǐhuan shǒudū."),
        ("三只猫，只有我喜欢。", "Sān zhī māo, zhǐyǒu wǒ xǐhuan."),
        ("这只很小，我只要一个。", "Zhè zhī hěn xiǎo, wǒ zhǐyào yígè."),
        # 不 and 一 before the next tone, and 一 counted.
        ("一起去一次，不是一天。", "Yìqǐ qù yí cì, búshì yì tiān."),
        ("第一天是十一月一号。", "Dì yī tiān shì shíyīyuè yīhào."),
        # Names and Latin letters.
        ("小雅，你好！", "Xiǎoyǎ, nǐ hǎo!"),
        ("王老师和单老师。", "Wáng lǎoshī hé Shàn lǎoshī."),
        ("我叫Anna，今年20岁。OK?", "Wǒ jiào Anna, jīnnián 20 suì. OK?"),
        ("好。Anna，1个！", "Hǎo. Anna, 1 gè!"),
        ("他说“好的”。", 'Tā shuō "hǎo de".'),
        ("可爱（真的）", "Kě'ài (zhēn de)"),
        ("OK", "OK"),
    ],
)
def test_a_turn_is_read_as_the_content_writes_pinyin(said: str, read: str) -> None:
    assert pinyin.of(said) == read


def test_a_word_of_the_lists_has_their_pinyin() -> None:
    # pypinyin alone reads the second syllable with its tone.
    assert pinyin.of("喜欢") == "Xǐhuan"


@pytest.fixture(autouse=True)
def nobody_has_asked() -> None:
    talk._asked.clear()


def started(api: TestClient) -> UUID:  # noqa: F811
    session = uuid4()
    assert api.post("/talk/sessions", json=body(session)).status_code == 200
    return session


def ask(api: TestClient, session: UUID, text: str = "你好") -> tuple[int, object]:  # noqa: F811
    answer = api.post(f"/talk/sessions/{session}/pinyin", json={"text": text})
    return answer.status_code, answer.json().get("pinyin") or answer.json()["error"]["code"]


def test_it_is_given_for_the_talk_under_way_alone(api: TestClient, address: str) -> None:  # noqa: F811
    session = started(api)
    assert ask(api, session) == (200, "Nǐ hǎo")
    assert ask(api, uuid4()) == (404, "not_found")
    with psycopg.connect(address) as db:
        db.execute("update talk_sessions set user_id=%s", (learner(address, 3),))
    assert ask(api, session) == (404, "not_found")


@pytest.mark.parametrize(
    "change",
    [("duration_seconds", 0), ("started_at", datetime.now(UTC) - timedelta(minutes=16))],
)
def test_a_talk_that_is_over_is_given_none(api: TestClient, address: str, change: tuple[str, object]) -> None:  # noqa: F811
    session = started(api)
    with psycopg.connect(address) as db:
        db.execute(f"update talk_sessions set {change[0]}=%s", (change[1],))
    assert ask(api, session) == (409, "conflict")


@pytest.mark.parametrize("text", ["", "好" * 501, "好\u0000"])
def test_a_text_too_long_or_no_text_is_refused(api: TestClient, text: str) -> None:  # noqa: F811
    assert ask(api, started(api), text) == (422, "invalid")


def test_a_learner_is_given_60_a_minute(api: TestClient, monkeypatch: pytest.MonkeyPatch) -> None:  # noqa: F811
    now = 1000.0
    monkeypatch.setattr(time, "monotonic", lambda: now)
    session = started(api)
    assert [ask(api, session)[0] for _ in range(60)] == [200] * 60
    assert ask(api, session) == (429, "cap_reached")
    now += 59
    assert ask(api, session) == (429, "cap_reached")
    now += 1
    assert ask(api, session) == (200, "Nǐ hǎo")


def test_the_minute_slides(api: TestClient, monkeypatch: pytest.MonkeyPatch) -> None:  # noqa: F811
    now = 1000.0
    monkeypatch.setattr(time, "monotonic", lambda: now)
    session = started(api)
    assert [ask(api, session)[0] for _ in range(30)] == [200] * 30
    now += 30
    assert [ask(api, session)[0] for _ in range(30)] == [200] * 30
    now += 30
    assert ask(api, session)[0] == 200


def test_who_asked_long_ago_is_forgotten(api: TestClient, user: UUID, monkeypatch: pytest.MonkeyPatch) -> None:  # noqa: F811
    now = 1000.0
    monkeypatch.setattr(time, "monotonic", lambda: now)
    other = uuid4()
    talk._asked[other] = deque([now - 60])
    ask(api, started(api))
    assert list(talk._asked) == [user]

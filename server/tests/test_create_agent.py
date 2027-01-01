"""talk_agent/create_agent.py with a stand-in for ElevenLabs."""

import json
from pathlib import Path
from typing import Any

import httpx2
import pytest

from talk_agent import create_agent

KEY = "el-secret-key"


class Stand:
    def __init__(self) -> None:
        self.sent: list[tuple[str, str, Any]] = []
        # The path answered with this status instead.
        self.broken: dict[str, int] = {}
        self.silent = ""

    def handle(self, request: httpx2.Request) -> httpx2.Response:
        assert request.url.host == "api.elevenlabs.io" and request.headers["xi-api-key"] == KEY
        path = request.url.path.removeprefix("/v1/convai/")
        self.sent.append((request.method, path, json.loads(request.content or b"null")))
        if path == self.silent:
            raise httpx2.ReadTimeout("slow")
        if path in self.broken:
            return httpx2.Response(self.broken[path], text=f"no, {KEY}")
        if path == "tools":
            return httpx2.Response(200, json={"id": f"tool_{len(self.sent)}"})
        return httpx2.Response(200, json={"agent_id": "agent_9"})


@pytest.fixture(autouse=True)
def nothing_set(monkeypatch: pytest.MonkeyPatch) -> None:
    for name in ("ELEVENLABS_API_KEY", "ELEVENLABS_AGENT_ID", "ELEVENLABS_VOICE_ID", "ELEVENLABS_DEEPSEEK_AGENT_ID"):
        monkeypatch.delenv(name, raising=False)
    monkeypatch.setenv("SUPABASE_URL", "https://project.supabase.co")
    monkeypatch.setenv("SUPABASE_SECRET_KEY", "sb_secret_x")


@pytest.fixture
def env(tmp_path: Path) -> Path:
    path = tmp_path / ".env"
    path.write_bytes(f"# keys\r\nELEVENLABS_API_KEY={KEY}\r\nELEVENLABS_AGENT_ID=\r\nOTHER=1\r\n".encode())
    return path


def make(env: Path, stand: Stand, voice: str | None = "voice_1") -> str:
    return create_agent.create(voice, env, httpx2.MockTransport(stand.handle))


def test_the_agent_is_made_with_its_voice_and_tools_and_written_down(
    env: Path, capsys: pytest.CaptureFixture[str]
) -> None:
    stand = Stand()
    assert make(env, stand) == "agent_9"
    assert [(method, path) for method, path, _ in stand.sent] == [("POST", "tools")] * 2 + [("POST", "agents/create")]
    tools = [body["tool_config"] for _, _, body in stand.sent[:2]]
    assert [tool["name"] for tool in tools] == ["emit_inline_tip", "emit_help_suggestions"]
    agent = stand.sent[2][2]
    assert agent["conversation_config"]["agent"]["prompt"]["tool_ids"] == ["tool_1", "tool_2"]
    assert agent["conversation_config"]["tts"]["voice_id"] == "voice_1"
    # The limits go with it.
    assert agent["platform_settings"]["call_limits"]["daily_limit"] == 50
    assert env.read_bytes().decode() == (
        f"# keys\r\nELEVENLABS_API_KEY={KEY}\r\nELEVENLABS_AGENT_ID=agent_9\r\nOTHER=1\r\nELEVENLABS_VOICE_ID=voice_1\n"
    )
    out = capsys.readouterr()
    assert "agent_9" in out.out and KEY not in out.out + out.err
    # Run again, it makes no second one.
    with pytest.raises(create_agent.Refused, match="there is an agent"):
        make(env, stand)
    assert len(stand.sent) == 3


@pytest.mark.parametrize("where", ["environment", "file"])
def test_nothing_is_made_when_an_agent_is_set(env: Path, monkeypatch: pytest.MonkeyPatch, where: str) -> None:
    if where == "environment":
        monkeypatch.setenv("ELEVENLABS_AGENT_ID", "agent_1")
    else:
        env.write_text(f"ELEVENLABS_API_KEY={KEY}\nELEVENLABS_AGENT_ID=agent_1\n", "utf-8")
    stand = Stand()
    with pytest.raises(create_agent.Refused, match="there is an agent"):
        make(env, stand)
    assert stand.sent == []


def test_without_a_key_or_a_voice_nothing_is_sent(env: Path, tmp_path: Path) -> None:
    stand = Stand()
    with pytest.raises(create_agent.Refused, match="No voice"):
        make(env, stand, voice=None)
    with pytest.raises(create_agent.Refused, match="ELEVENLABS_API_KEY"):
        make(tmp_path / "none", stand)
    assert stand.sent == []


@pytest.mark.parametrize("broken", ["agents/create", "no answer"])
def test_a_failure_leaves_no_tool_and_writes_nothing(env: Path, broken: str) -> None:
    before = env.read_bytes()
    stand = Stand()
    if broken == "no answer":
        stand.silent = "agents/create"
    else:
        stand.broken[broken] = 422
    with pytest.raises(create_agent.Refused) as why:
        make(env, stand)
    assert KEY not in str(why.value)
    assert ("422" in str(why.value)) == (broken != "no answer")
    assert [(method, path) for method, path, _ in stand.sent[3:]] == [
        ("DELETE", "tools/tool_1"),
        ("DELETE", "tools/tool_2"),
    ]
    assert env.read_bytes() == before


def test_the_deepseek_agent_is_made_beside_the_first(env: Path) -> None:
    env.write_text(f"ELEVENLABS_API_KEY={KEY}\nELEVENLABS_AGENT_ID=agent_1\nELEVENLABS_VOICE_ID=voice_1\n", "utf-8")
    stand = Stand()
    made = create_agent.create(None, env, httpx2.MockTransport(stand.handle), deepseek=True)
    agent = stand.sent[2][2]
    assert agent["conversation_config"]["agent"]["prompt"]["llm"] == "deepseek-v41-flash"
    assert agent["conversation_config"]["tts"]["voice_id"] == "voice_1"
    # The first agent's id and voice stay.
    assert env.read_text("utf-8") == (
        f"ELEVENLABS_API_KEY={KEY}\nELEVENLABS_AGENT_ID=agent_1\nELEVENLABS_VOICE_ID=voice_1\n"
        f"ELEVENLABS_DEEPSEEK_AGENT_ID={made}\n"
    )
    with pytest.raises(create_agent.Refused, match="ELEVENLABS_DEEPSEEK_AGENT_ID is set already"):
        create_agent.create(None, env, httpx2.MockTransport(stand.handle), deepseek=True)
    assert len(stand.sent) == 3

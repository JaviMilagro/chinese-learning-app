"""The agent's settings file (server/talk_agent/agent.json) agrees with what the server sends and promises."""

import json
import re
from pathlib import Path
from typing import Any

from app.services.talk import _variables
from app.settings import Settings
from talk_agent.create_agent import settings_of

AGENT: dict[str, Any] = json.loads((Path(__file__).parents[1] / "talk_agent/agent.json").read_text("utf-8"))


class Profiles:
    def select(self, table: str, **params: str) -> list[dict[str, str]]:
        return [{"display_name": "x"}]


def test_the_prompt_uses_the_variables_the_server_sends() -> None:
    used = set(re.findall(r"\{\{(\w+)\}\}", AGENT["conversation_config"]["agent"]["prompt"]["prompt"]))
    sent = _variables(Profiles(), None, None, 1, None, "none")  # type: ignore[arg-type]
    # session_id is for matching a call to its talk, and is not said to the agent.
    assert used == sent.keys() - {"session_id"}


def test_the_tools_the_prompt_calls_are_the_ones_made() -> None:
    tools = json.loads((Path(__file__).parents[1] / "talk_agent/tools.json").read_text("utf-8"))
    called = set(re.findall(r"`(emit_\w+)`", AGENT["conversation_config"]["agent"]["prompt"]["prompt"]))
    assert called == {tool["name"] for tool in tools}
    for tool in tools:
        assert tool["type"] == "client" and tool["expects_response"] is False
        assert set(tool["parameters"]["required"]) <= tool["parameters"]["properties"].keys()


def test_the_agent_limits_what_a_call_and_a_day_can_cost() -> None:
    length = Settings.model_fields["talk_call_seconds"].default
    assert AGENT["conversation_config"]["conversation"]["max_duration_seconds"] == length
    platform = AGENT["platform_settings"]
    assert platform["auth"]["enable_auth"] is True
    assert platform["call_limits"] == {"agent_concurrency_limit": 3, "daily_limit": 50, "bursting_enabled": False}
    # The app may set these two and nothing else.
    overrides = platform["overrides"]["conversation_config_override"]
    assert overrides == {"agent": {"first_message": True}, "tts": {"speed": True}}
    assert platform["privacy"] == {
        "record_voice": False,
        "delete_audio": True,
        "delete_transcript_and_pii": True,
        "retention_days": 1,
    }


def test_the_service_keeps_saying_it_is_there() -> None:
    # docs/talk-to-me.md §8: the app takes 20 s without a word from the service for a lost talk. In a quiet talk only
    # its pings come (app/src/features/talk/link.ts).
    assert "ping" in AGENT["conversation_config"]["conversation"]["client_events"]


def test_the_agent_uses_one_model_and_takes_speech_and_text_only() -> None:
    conversation = AGENT["conversation_config"]
    prompt = conversation["agent"]["prompt"]
    # Left out, the service picks another company's model, and another again as its fallback.
    assert prompt["llm"].startswith("claude-") and AGENT["platform_settings"]["analysis_llm"].startswith("claude-")
    assert prompt["backup_llm_config"] == {"preference": "disabled"}
    # With none, she thought aloud into her speech.
    assert prompt["reasoning_effort"] == "low"
    # Each is another model reading the talk, and on unless said.
    platform = AGENT["platform_settings"]
    assert platform["topic_discovery"] == platform["sentiment_analysis"] == {"enabled": False}
    # On by default.
    assert conversation["conversation"]["file_input"] == {"enabled": False}
    # Any time here has her speak again into a learner's silence, and be paid for it.
    assert conversation["turn"]["turn_timeout"] == -1


def test_a_tool_only_writes_on_the_screen_and_holds_no_speech() -> None:
    tools = json.loads((Path(__file__).parents[1] / "talk_agent/tools.json").read_text("utf-8"))
    # Else she answered twice around a tip, or spoke of it aloud.
    assert [(tool["pre_tool_speech"], tool["execution_mode"]) for tool in tools] == [("off", "async")] * 2


def test_the_prompt_knows_what_the_app_sends_for_the_learner() -> None:
    prompt = AGENT["conversation_config"]["agent"]["prompt"]["prompt"]
    app = (Path(__file__).parents[2] / "app/src/features/talk/agent.ts").read_text("utf-8")
    messages = re.findall(r'const (?:STUCK|PICKED) = "([^"]+)";', app)
    assert len(messages) == 2
    for message in messages:
        assert message in prompt


def test_the_deepseek_agent_differs_only_in_its_model() -> None:
    other = settings_of(deepseek=True)
    prompt, platform = other["conversation_config"]["agent"]["prompt"], other["platform_settings"]
    assert prompt["llm"] == platform["analysis_llm"] == "deepseek-v41-flash"
    # Everything else, what keeps no audio and stops a fallback to another company's model included, is the first's.
    assert prompt["backup_llm_config"] == {"preference": "disabled"}
    prompt["llm"] = AGENT["conversation_config"]["agent"]["prompt"]["llm"]
    platform["analysis_llm"] = AGENT["platform_settings"]["analysis_llm"]
    other["name"] = AGENT["name"]
    assert other == AGENT == settings_of(deepseek=False)

"""Creates the voice agent from agent.json and tools.json, once, and writes its id in server/.env.

Run from server/: uv run python -m talk_agent.create_agent --voice <voice id>

With --deepseek it creates the second agent, for the version that uses DeepSeek: the same settings with what
agent.deepseek.json changes, its id written as ELEVENLABS_DEEPSEEK_AGENT_ID.

The key is read from the environment or server/.env and never printed. Written from ElevenLabs' API reference:
https://elevenlabs.io/docs/eleven-agents/api-reference/tools/create
https://elevenlabs.io/docs/eleven-agents/api-reference/agents/create
Run against the real service on 27 Dec 2026, without --deepseek: that one has not been run.
"""

import argparse
import json
import re
from pathlib import Path
from typing import Any

import httpx2

from app.settings import Settings

HERE = Path(__file__).parent
ENV = HERE.parent / ".env"
URL = "https://api.elevenlabs.io/v1/convai/"


class Refused(Exception):
    """Why no agent was made."""


def _post(client: httpx2.Client, path: str, body: object, key: str) -> dict[str, Any]:
    response = client.post(path, json=body)
    if response.status_code != 200:
        said = response.text.replace(key, "***")[:2000]
        raise Refused(f"ElevenLabs answered {response.status_code} to {path}: {said}")
    answer: dict[str, Any] = response.json()
    return answer


def _write(env: Path, values: dict[str, str]) -> None:
    """Sets each name in the file, and keeps every other line as it is."""
    text = env.read_bytes().decode("utf-8") if env.exists() else ""
    for name, value in values.items():
        line = f"{name}={value}"
        # A replacement reads a backslash as its own.
        text, found = re.subn(rf"(?m)^{name}=[^\r\n]*", line.replace("\\", "\\\\"), text)
        if not found:
            text += ("" if not text or text.endswith("\n") else "\n") + line + "\n"
    env.write_bytes(text.encode("utf-8"))


def _merged(base: dict[str, Any], changes: dict[str, Any]) -> dict[str, Any]:
    return base | {
        name: _merged(base[name], value) if isinstance(value, dict) else value for name, value in changes.items()
    }


def settings_of(deepseek: bool) -> dict[str, Any]:
    """The settings of one of the two agents."""
    agent: dict[str, Any] = json.loads((HERE / "agent.json").read_text("utf-8"))
    return _merged(agent, json.loads((HERE / "agent.deepseek.json").read_text("utf-8"))) if deepseek else agent


def create(
    voice: str | None, env: Path = ENV, transport: httpx2.BaseTransport | None = None, deepseek: bool = False
) -> str:
    """The id of the new agent."""
    settings = Settings(_env_file=env)
    key = settings.elevenlabs_api_key.get_secret_value()
    voice = voice or settings.elevenlabs_voice_id
    name = "ELEVENLABS_DEEPSEEK_AGENT_ID" if deepseek else "ELEVENLABS_AGENT_ID"
    if settings.elevenlabs_deepseek_agent_id if deepseek else settings.elevenlabs_agent_id:
        raise Refused(f"{name} is set already: there is an agent. Nothing was made.")
    if not key:
        raise Refused("ELEVENLABS_API_KEY is not set.")
    if not voice:
        raise Refused("No voice: give --voice, or set ELEVENLABS_VOICE_ID.")
    agent = settings_of(deepseek)
    tools = json.loads((HERE / "tools.json").read_text("utf-8"))
    agent["conversation_config"]["tts"]["voice_id"] = voice
    made: list[str] = []
    with httpx2.Client(base_url=URL, headers={"xi-api-key": key}, timeout=30, transport=transport) as client:
        try:
            for tool in tools:
                made.append(_post(client, "tools", {"tool_config": tool}, key)["id"])
            agent["conversation_config"]["agent"]["prompt"]["tool_ids"] = made
            found = str(_post(client, "agents/create", agent, key)["agent_id"])
        except (Refused, httpx2.HTTPError, KeyError, ValueError) as error:
            # So that a second try does not leave the tools twice.
            for tool_id in made:
                try:
                    client.delete(f"tools/{tool_id}")
                except httpx2.HTTPError:
                    print(f"The tool {tool_id} is left over: delete it on elevenlabs.io.")
            if isinstance(error, Refused):
                raise
            raise Refused(
                f"No usable answer from ElevenLabs ({type(error).__name__}). Look at the agents on elevenlabs.io "
                "before running this again: one may have been made."
            ) from None
    # Said first: it must not be lost if the file cannot be written.
    print(f"Agent made: {found}")
    # The second agent leaves the first one's voice as it is.
    keep_voice = deepseek and settings.elevenlabs_voice_id
    _write(env, {name: found} | ({} if keep_voice else {"ELEVENLABS_VOICE_ID": voice}))
    return found


def main() -> None:
    parser = argparse.ArgumentParser(description="Creates a Talk To Me voice agent, once.")
    parser.add_argument("--voice", help="the id of the voice (else ELEVENLABS_VOICE_ID)")
    parser.add_argument("--deepseek", action="store_true", help="the agent whose model is DeepSeek")
    asked = parser.parse_args()
    try:
        create(asked.voice, deepseek=asked.deepseek)
    except Refused as why:
        raise SystemExit(str(why)) from None


if __name__ == "__main__":
    main()

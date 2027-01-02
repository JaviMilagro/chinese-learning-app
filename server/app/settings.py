"""Settings, read from the environment or server/.env (see .env.example)."""

import re
from pathlib import Path
from typing import Annotated, Literal
from urllib.parse import urlsplit

from fastapi import Depends, Request
from pydantic import Field, SecretStr, field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

# An origin: a lower-case name or IPv6 address, and a port written without leading zeros.
ORIGIN = re.compile(
    r"(?P<scheme>https?)://([a-z0-9_-]+(\.[a-z0-9_-]+)*|\[[0-9a-f:]+\])(:(?P<port>[1-9][0-9]*))?",
)
DEFAULT_PORTS = {"http": ("80",), "https": ("443",)}

Section = Literal["talk", "speaking", "marking"]

DeepSeekModel = Literal["deepseek-flash", "deepseek-v4-pro"]

# What the database column holds.
Cap = Annotated[int, Field(ge=0, le=2**31 - 1)]


def auth_url(supabase_url: str) -> str:
    """Where Supabase Auth answers: the token issuer, and the admin API that deletes a learner."""
    return f"{supabase_url}/auth/v1"


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=Path(__file__).parent.parent / ".env",
        env_ignore_empty=True,
        extra="ignore",
        # A wrong value is not repeated in the error, which ends up in a log.
        hide_input_in_errors=True,
    )

    supabase_url: str
    # Bypasses row-level security: it stays on the server.
    supabase_secret_key: SecretStr

    # The addresses the app is served from, separated by commas: only those may read an answer (CORS). None when empty.
    app_origins: str = ""

    # Talk To Me's voice and HSK Speaking's transcription (ElevenLabs), and the model (Anthropic, or DeepSeek when
    # AI_PROVIDER says so). Without them the server answers provider_unavailable to what needs them.
    elevenlabs_api_key: SecretStr = SecretStr("")
    elevenlabs_agent_id: str = ""
    elevenlabs_voice_id: str = ""
    anthropic_api_key: SecretStr = SecretStr("")
    # With deepseek nothing calls Anthropic, and the agent of Talk To Me is DeepSeek's own (docs/contracts/api.md,
    # Which model).
    ai_provider: Literal["anthropic", "deepseek"] = "anthropic"
    deepseek_api_key: SecretStr = SecretStr("")
    deepseek_model: DeepSeekModel = "deepseek-flash"
    deepseek_marking_model: DeepSeekModel = "deepseek-flash"
    elevenlabs_deepseek_agent_id: str = ""
    # The longest one call lasts, in seconds (docs/contracts/api.md, Caps).
    talk_call_seconds: Cap = 300
    # HSK Speaking opens only once its transcription has been tried (docs/test-me-speaking.md).
    speaking_open: bool = False

    # Per learner and day (docs/contracts/api.md, Caps). Named cap_<the feature in ai_usage>.
    cap_talk_seconds: Cap = 300
    cap_talk_starts: Cap = 3
    cap_writing_check: Cap = 20
    cap_mock_marking: Cap = 2
    cap_speaking_feedback: Cap = 3
    cap_speaking_transcripts: Cap = 60
    cap_tts_characters: Cap = 1000
    cap_talk_feedback: Cap = 3

    # For the whole app and day, beside each learner's (docs/contracts/api.md, Caps): all learners together, and not
    # freed by deleting an account. Named app_cap_<the feature in ai_usage_app>.
    app_cap_talk_seconds: Cap = 380
    app_cap_talk_starts: Cap = 15
    app_cap_writing_check: Cap = 20
    app_cap_mock_marking: Cap = 1
    app_cap_speaking_feedback: Cap = 1
    app_cap_speaking_transcripts: Cap = 30
    app_cap_tts_characters: Cap = 1000
    app_cap_talk_feedback: Cap = 2

    # A key or an id left blank is none.
    @field_validator("elevenlabs_api_key", "anthropic_api_key", "deepseek_api_key")
    @classmethod
    def stripped_key(cls, value: SecretStr) -> SecretStr:
        return SecretStr(value.get_secret_value().strip())

    @field_validator("elevenlabs_agent_id", "elevenlabs_voice_id", "elevenlabs_deepseek_agent_id")
    @classmethod
    def stripped_id(cls, value: str) -> str:
        return value.strip()

    # Only the key and the agent of the provider in use: never the other's.
    @property
    def model_key(self) -> str:
        key = self.deepseek_api_key if self.ai_provider == "deepseek" else self.anthropic_api_key
        return key.get_secret_value()

    @property
    def talk_agent_id(self) -> str:
        return self.elevenlabs_deepseek_agent_id if self.ai_provider == "deepseek" else self.elevenlabs_agent_id

    @property
    def open_sections(self) -> list[Section]:
        """What GET /health tells the app: only whether each is set, never a value."""
        model = bool(self.model_key)
        both = model and bool(self.elevenlabs_api_key.get_secret_value())
        ready: dict[Section, bool] = {
            "talk": both and bool(self.talk_agent_id and self.elevenlabs_voice_id),
            "speaking": both and self.speaking_open,
            "marking": model,
        }
        return [section for section, is_open in ready.items() if is_open]

    @field_validator("supabase_secret_key")
    @classmethod
    def secret_key(cls, value: SecretStr) -> SecretStr:
        # The publishable key sits next to it in the dashboard, and would only fail at the first request.
        if not value.get_secret_value().startswith("sb_secret_"):
            raise ValueError("must be a secret key, which starts with sb_secret_")
        return value

    @field_validator("app_origins")
    @classmethod
    def only_origins(cls, value: str) -> str:
        for origin in filter(None, (part.strip() for part in value.split(","))):
            # Only what a browser can send, as anything else allows nothing without a word.
            found = ORIGIN.fullmatch(origin)
            port = found["port"] if found else None
            if not found or (port and (port in DEFAULT_PORTS[found["scheme"]] or not 0 < int(port) < 65536)):
                raise ValueError(
                    "each must be an origin as a browser sends it, such as https://<host>: lower case, nothing after "
                    "it and no default port"
                )
        return value

    @property
    def origins(self) -> list[str]:
        return [part.strip() for part in self.app_origins.split(",") if part.strip()]

    @field_validator("supabase_url")
    @classmethod
    def origin_only(cls, value: str) -> str:
        # The token issuer and the key address are built from it, so a trailing slash or path would break both.
        try:
            url = urlsplit(value.rstrip("/"))
            host = url.hostname
        except ValueError:
            # Its message quotes the address, which may hold a key pasted by mistake.
            raise ValueError("cannot be read as an address") from None
        if url.scheme != "https":
            raise ValueError("must start with https://")
        if not host or url.path or url.query or url.fragment:
            raise ValueError("must be the project URL, such as https://<ref>.supabase.co")
        return url.geturl()


def get_settings(request: Request) -> Settings:
    settings: Settings = request.app.state.settings
    return settings


AppSettings = Annotated[Settings, Depends(get_settings)]

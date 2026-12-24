"""Settings, read from the environment or server/.env (see .env.example)."""

from pathlib import Path
from typing import Annotated
from urllib.parse import urlsplit

from fastapi import Depends, Request
from pydantic import Field, SecretStr, field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

# What the database column holds.
Cap = Annotated[int, Field(ge=0, le=2**31 - 1)]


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

    # Per learner and day (docs/contracts/api.md, Caps). Named cap_<the feature in ai_usage>.
    cap_talk_seconds: Cap = 600
    cap_writing_check: Cap = 20
    cap_mock_marking: Cap = 2
    cap_speaking_feedback: Cap = 3
    cap_tts_characters: Cap = 1000

    @field_validator("supabase_secret_key")
    @classmethod
    def secret_key(cls, value: SecretStr) -> SecretStr:
        # The publishable key sits next to it in the dashboard, and would only fail at the first request.
        if not value.get_secret_value().startswith("sb_secret_"):
            raise ValueError("must be a secret key, which starts with sb_secret_")
        return value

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

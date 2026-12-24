"""Settings, read from the environment or server/.env (see .env.example)."""

from pathlib import Path
from urllib.parse import urlsplit

from pydantic import field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=Path(__file__).parent.parent / ".env",
        env_ignore_empty=True,
        extra="ignore",
        # A wrong value is not repeated in the error, which ends up in a log.
        hide_input_in_errors=True,
    )

    supabase_url: str

    @field_validator("supabase_url")
    @classmethod
    def origin_only(cls, value: str) -> str:
        # The token issuer and the key address are built from it, so a trailing slash or path would break both.
        url = urlsplit(value.rstrip("/"))
        local = url.hostname in ("localhost", "127.0.0.1")
        if url.scheme != "https" and not (local and url.scheme == "http"):
            raise ValueError("must start with https://")
        if not url.hostname or url.path or url.query or url.fragment:
            raise ValueError("must be the project URL, such as https://<ref>.supabase.co")
        return url.geturl()

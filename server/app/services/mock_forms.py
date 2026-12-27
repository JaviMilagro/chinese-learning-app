"""The mock forms and pass marks, read from the content files the app ships (docs/contracts/content.md)."""

import json
from pathlib import Path
from typing import Annotated, Any

from fastapi import Depends

from app.errors import ApiError, Code

CONTENT = Path(__file__).parents[3] / "data" / "content"


def content_dir() -> Path:
    return CONTENT


ContentDir = Annotated[Path, Depends(content_dir)]


def read_form(content: Path, form_id: str) -> dict[str, Any]:
    """`form_id` must already be checked against the id pattern: it names a file."""
    try:
        form: dict[str, Any] = json.loads((content / "exams" / f"{form_id}.json").read_text("utf-8"))
    except FileNotFoundError:
        raise ApiError(Code.NOT_FOUND) from None
    return form


def pass_score(content: Path, level: int) -> int | None:
    """None at HSK 7-9, which has no pass mark."""
    formats = json.loads((content / "exam-formats.json").read_text("utf-8"))
    score: int | None = next(one["passScore"] for one in formats["levels"] if one["level"] == level)
    return score

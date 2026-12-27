"""The two routes of docs/contracts/api.md, Mock results: storing a finished mock, and marking its sentences."""

from datetime import datetime
from typing import Annotated, Any, Literal
from uuid import UUID

from fastapi import APIRouter
from pydantic import AfterValidator, BaseModel, Field

from app.auth import UserId
from app.errors import ApiError, Code
from app.services import mock_marking
from app.services.claude import Claude
from app.services.levels import require_level
from app.services.mock_forms import ContentDir, pass_score, read_form
from app.services.mock_scoring import SENTENCE_MAX, Scored, score, section_scores
from app.services.supabase import Database, Supabase
from app.settings import AppSettings

router = APIRouter()


def storable(text: str) -> str:
    # The database refuses a NUL, and a lone surrogate cannot be written as UTF-8.
    if "\x00" in text or any("\ud800" <= char <= "\udfff" for char in text):
        raise ValueError("not text")
    return text


Text = Annotated[str, Field(max_length=SENTENCE_MAX), AfterValidator(storable)]


class MockAnswer(BaseModel):
    itemId: Annotated[str, Field(max_length=100)]
    answer: Text | None


class MockRequest(BaseModel):
    id: UUID
    level: Annotated[int, Field(ge=1, le=7)]
    length: Literal["full", "mini"]
    delivery: Literal["paper", "computer"]
    formId: Annotated[str, Field(pattern=r"^hsk[1-7]-(full|mini)-[1-9][0-9]{0,2}$")]
    answers: Annotated[list[MockAnswer], Field(max_length=200)]


class SectionScore(BaseModel):
    id: str
    score: int


class PartCount(BaseModel):
    id: str
    correct: int
    items: int


class MockResult(BaseModel):
    """A test_results row of a mock."""

    id: UUID
    mode: Literal["mock"]
    level: int
    status: Literal["marking", "final"]
    created_at: datetime
    total_items: int
    correct_items: int
    missed: list[MockAnswer]
    length: Literal["full", "mini"]
    delivery: Literal["paper", "computer"]
    form_id: str
    sections: list[SectionScore]
    parts: list[PartCount]
    total: int | None
    passed: bool | None
    band: str | None


@router.post("/mock/results")
def post_result(body: MockRequest, user: UserId, db: Database, content: ContentDir) -> MockResult:
    require_level(db, user, body.level)
    form = read_form(content, body.formId)
    answers = {one.itemId: one.answer for one in body.answers}
    if (form["level"], form["length"]) != (body.level, body.length) or len(answers) != len(body.answers):
        raise ApiError(Code.INVALID)
    row = store(db, user, body, score(form, answers), pass_score(content, body.level))
    return MockResult.model_validate(row)


@router.post("/mock/results/{id}/mark")
def mark_result(
    id: UUID, user: UserId, db: Database, settings: AppSettings, claude: Claude, content: ContentDir
) -> MockResult:
    """The row once nothing is left to mark."""
    rows = db.select("test_results", id=f"eq.{id}", user_id=f"eq.{user}", mode="eq.mock")
    if not rows:
        raise ApiError(Code.NOT_FOUND)
    return MockResult.model_validate(mock_marking.mark(db, settings, claude, content, user, rows[0]))


def store(db: Supabase, user: UUID, body: MockRequest, scored: Scored, line: int | None) -> dict[str, Any]:
    """Writes the result once and answers the stored row. A repeat changes nothing; another request is a conflict.

    The database unlocks the next level itself when a passed full mock is written.
    """
    final = not scored.sentences
    sections = section_scores(scored, {})
    total = sum(int(one["score"]) for one in sections) if final else None
    asked = {
        "user_id": str(user),
        "mode": "mock",
        "level": body.level,
        "length": body.length,
        "delivery": body.delivery,
        "form_id": body.formId,
        "total_items": scored.total_items,
        "correct_items": scored.correct_items,
        "missed": scored.missed,
        "parts": scored.parts,
    }
    db.insert(
        "test_results",
        [
            asked
            | {
                "id": str(body.id),
                "status": "final" if final else "marking",
                "sections": sections,
                "total": total,
                "passed": None if total is None or line is None else total >= line,
            }
        ],
        on_conflict="id",
    )
    [row] = db.select("test_results", id=f"eq.{body.id}")
    if any(row[column] != value for column, value in asked.items()):
        raise ApiError(Code.CONFLICT)
    keep_sentences(db, user, body.id, scored.sentences, row["status"])
    return row


def keep_sentences(db: Supabase, user: UUID, result: UUID, sentences: dict[str, str], status: str) -> None:
    def stored() -> dict[str, str]:
        rows = db.select("writing_submissions", test_result_id=f"eq.{result}")
        return {row["item_id"]: row["answer_text"] for row in rows}

    held = stored()
    # None yet on a row that waits for marks: it is new, or the request that made it stopped half way.
    if not held and sentences and status == "marking":
        db.insert(
            "writing_submissions",
            [
                {"test_result_id": str(result), "user_id": str(user), "item_id": item, "answer_text": text}
                for item, text in sentences.items()
            ],
            on_conflict="test_result_id,item_id",
        )
        held = stored()
    if held != sentences:
        raise ApiError(Code.CONFLICT)

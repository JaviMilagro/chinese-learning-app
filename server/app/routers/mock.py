"""The routes of docs/contracts/api.md, Mock results: storing a finished mock, marking its sentences and looking how
the marking goes."""

from datetime import datetime
from typing import Annotated, Any, Literal
from uuid import UUID

from fastapi import APIRouter
from pydantic import BaseModel, Field

from app.auth import UserId
from app.errors import ApiError, Code
from app.services import mock_marking
from app.services.claude import Claude
from app.services.levels import require_level
from app.services.mock_forms import ContentDir, pass_score, read_form
from app.services.mock_scoring import SENTENCE_MAX, Scored, score, section_scores, sentences_of, total_of
from app.services.supabase import Database, Supabase
from app.settings import AppSettings
from app.text import Text

router = APIRouter()


Sentence = Annotated[Text, Field(max_length=SENTENCE_MAX)]


class MockAnswer(BaseModel):
    itemId: Annotated[Text, Field(max_length=100)]
    answer: Sentence | None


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
    """The id is made once on the device: the same one again answers the stored row, whatever it brings.

    It is not compared: an error would keep everything behind it in the app's outbox.
    """
    answers = {one.itemId: one.answer for one in body.answers}
    row = find(db, body.id)
    if row is None:
        require_level(db, user, body.level)
        form = read_form(content, body.formId)
        if (form["level"], form["length"]) != (body.level, body.length) or len(answers) != len(body.answers):
            raise ApiError(Code.INVALID)
        store(db, user, body, score(form, answers), pass_score(content, body.level))
        row = find(db, body.id)
    if row is None or row["user_id"] != str(user) or row["mode"] != "mock":
        raise ApiError(Code.CONFLICT)
    # A waiting row has sentences. They are written in one statement, so one with none never got them.
    if row["status"] == "marking" and not db.select("writing_submissions", test_result_id=f"eq.{body.id}"):
        keep_sentences(db, user, body.id, sentences_of(read_form(content, row["form_id"]), answers))
    return MockResult.model_validate(row)


def find(db: Supabase, result: UUID) -> dict[str, Any] | None:
    rows = db.select("test_results", id=f"eq.{result}")
    return rows[0] if rows else None


@router.post("/mock/results/{id}/mark")
def mark_result(
    id: UUID, user: UserId, db: Database, settings: AppSettings, claude: Claude, content: ContentDir
) -> MockResult:
    """The row once nothing is left to mark, or as it is while another request marks it."""
    return MockResult.model_validate(mock_marking.mark(db, settings, claude, content, user, own(db, user, id)))


@router.get("/mock/results/{id}/mark")
def marking_of_result(id: UUID, user: UserId, db: Database) -> MockResult:
    """The row while it is being marked and once it is marked; `provider_unavailable` when neither is so."""
    return MockResult.model_validate(mock_marking.look(db, own(db, user, id)))


def own(db: Supabase, user: UUID, result: UUID) -> dict[str, Any]:
    rows = db.select("test_results", id=f"eq.{result}", user_id=f"eq.{user}", mode="eq.mock")
    if not rows:
        raise ApiError(Code.NOT_FOUND)
    return rows[0]


def store(db: Supabase, user: UUID, body: MockRequest, scored: Scored, line: int | None) -> None:
    """Writes the result, unless the id is taken. The database unlocks the next level itself on a passed full mock."""
    final = not scored.sentences
    sections = section_scores(scored, {})
    total, passed = total_of(sections, line) if final else (None, None)
    row = {
        "id": str(body.id),
        "user_id": str(user),
        "mode": "mock",
        "level": body.level,
        "length": body.length,
        "delivery": body.delivery,
        "form_id": body.formId,
        "status": "final" if final else "marking",
        "total_items": scored.total_items,
        "correct_items": scored.correct_items,
        "missed": scored.missed,
        "sections": sections,
        "parts": scored.parts,
        "total": total,
        "passed": passed,
    }
    db.insert("test_results", [row], on_conflict="id")


def keep_sentences(db: Supabase, user: UUID, result: UUID, sentences: dict[str, str]) -> None:
    rows = [
        {"test_result_id": str(result), "user_id": str(user), "item_id": item, "answer_text": text}
        for item, text in sentences.items()
    ]
    if rows:
        db.insert("writing_submissions", rows, on_conflict="test_result_id,item_id")

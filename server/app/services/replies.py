"""What the services that ask the model for feedback share (docs/contracts/api.md, rules 3, 4 and 7): the mock's
marking, the feedback on a talk, and HSK Speaking after them."""

from collections.abc import Callable
from typing import Any

import httpx2
from pydantic import BaseModel, ValidationError

from app.errors import ApiError, Code
from app.services import chinese

# The end of a prompt: what goes in grammarId and grammarIds.
ID_RULE = "Never write a grammar id in a sentence: ids go only in grammarId"
GRAMMAR_LIST = "Grammar points (id, name, examples), 2025 syllabus, up to HSK level {level}:\n{grammar}"


def grammar_lines(level: int) -> str:
    return "\n".join(
        f"{point['id']} {point['name']} {point['detail']} {point['content']}" for point in chinese.grammar(level)
    )


def grammar_ids() -> set[str]:
    return {point["id"] for point in chinese.grammar(7)}


def without_ids(text: str) -> str:
    """A sentence without the brackets of grammar ids, or nothing when an id is left among its words."""
    text = chinese.without_ids(text)
    return "" if chinese.has_id(text) else text


class DraftWord(BaseModel):
    """A word the model suggests saving."""

    word: str
    pinyin: str
    meanings: list[str]


def suggested(word: DraftWord) -> dict[str, Any] | None:
    """The word as the learner gets it, its pinyin and level from the syllabus, or None when it fails a check. A
    meaning in Chinese is left out."""
    meanings = [one for one in word.meanings if not chinese.in_chinese(one)]
    if not (chinese.toned(word.pinyin) and meanings and (entry := chinese.listed(word.word, word.pinyin))):
        return None
    return {"word": entry["word"], "pinyin": entry["pinyin"], "level": entry["level"], "meanings": meanings[:3]}


def without_nul(value: Any) -> Any:
    """Text, or all the text inside, without the one character the database refuses."""
    if isinstance(value, str):
        return value.replace("\x00", "")
    if isinstance(value, list):
        return [without_nul(one) for one in value]
    if isinstance(value, dict):
        return {key: without_nul(one) for key, one in value.items()}
    return value


def cleaned[Shape: BaseModel](reply: Shape) -> Shape:
    """The model's reply without the character the database refuses, checked again: without it, a reply may no longer
    be one that passes."""
    try:
        return type(reply).model_validate(without_nul(reply.model_dump()))
    except ValidationError:
        raise ApiError(Code.PROVIDER_UNAVAILABLE) from None


def keep(write: Callable[[], object]) -> None:
    """Stores what was paid for, and tries again before it is given up. `write` must be safe to repeat."""
    for tries_left in (2, 1, 0):
        try:
            write()
            return
        except httpx2.HTTPError:
            if not tries_left:
                raise

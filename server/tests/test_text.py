"""app/text.py: what no database or model can take is refused, in every string a learner can send."""

from typing import Any

import pytest
from fastapi import FastAPI
from fastapi.routing import APIRoute, iter_route_contexts
from pydantic import TypeAdapter, ValidationError

from app.text import Text, storable


@pytest.mark.parametrize("text", ["a\x00b", "a\ud800b", "a\udfffb"])
def test_what_is_not_text_is_refused(text: str) -> None:
    with pytest.raises(ValidationError):
        TypeAdapter(Text).validate_python(text)


def test_text_goes_through() -> None:
    assert TypeAdapter(Text).validate_python("好 \U0001f600") == "好 \U0001f600"


def plain(schema: Any) -> bool:
    """Whether a model's schema holds a str that is neither Text nor held to a pattern."""
    if isinstance(schema, dict):
        if schema.get("type") == "function-after" and schema["function"]["function"] is storable:
            return False
        if schema.get("type") == "str" and "pattern" not in schema:
            return True
        schema = list(schema.values())
    return isinstance(schema, list) and any(map(plain, schema))


def test_no_request_holds_a_plain_str(app: FastAPI) -> None:
    routes = [context.original_route for context in iter_route_contexts(app.routes)]
    bodies = [route.body_field for route in routes if isinstance(route, APIRoute) and route.body_field]
    assert bodies
    for body in bodies:
        model: Any = body.field_info.annotation
        assert not plain(model.__pydantic_core_schema__), model.__name__

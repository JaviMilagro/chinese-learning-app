"""Text a learner sends, checked once for every route (the app registers it in app/main.py).

A lone surrogate cannot be written as UTF-8 and the database refuses a NUL, so a body with either is refused before
anything is stored, sent to a provider or counted against a cap.
"""

import json
import re

from fastapi import Request

from app.errors import ApiError, Code

REFUSED = re.compile("[\x00\ud800-\udfff]")


async def storable_body(request: Request) -> None:
    kind = request.headers.get("content-type", "json")
    # Audio and other files are not text.
    if "json" not in kind:
        return
    try:
        values: list[object] = [json.loads(await request.body())]
    except ValueError:
        # Not JSON: a route that takes a body refuses it itself.
        return
    # A list of what is left to look at, not recursion: a body may be nested deeper than Python calls.
    while values:
        value = values.pop()
        if isinstance(value, str) and REFUSED.search(value):
            raise ApiError(Code.INVALID)
        elif isinstance(value, dict):
            values += [*value.keys(), *value.values()]
        elif isinstance(value, list):
            values += value

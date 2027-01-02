"""The limits on what one request, and one learner, may ask of the server at a time (docs/contracts/api.md, Upload
limits): the hosts give none that can be set, so the server holds them itself.
"""

from collections import Counter
from collections.abc import AsyncIterator
from typing import Annotated
from uuid import UUID

from fastapi import Depends, Request
from starlette.types import ASGIApp, Message, Receive, Scope, Send

from app.auth import signed_in
from app.errors import ApiError, Code, error_response

# The largest body any route has a use for: HSK Speaking's recording. The others send a few thousand characters.
MAX_BODY_BYTES = 1_000_000
# The most requests of one learner answered at once. The app sends a few at most.
AT_ONCE = 8


class BodyLimit:
    """Refuses a body that is too large before reading it all, on every route: one that says its length before a byte
    is read, and one that does not as soon as it passes the limit.
    """

    def __init__(self, app: ASGIApp) -> None:
        self.app = app

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] != "http":
            await self.app(scope, receive, send)
            return
        length = dict(scope["headers"]).get(b"content-length")
        if length is not None and (not length.isdigit() or int(length) > MAX_BODY_BYTES):
            await error_response(Code.INVALID)(scope, receive, send)
            return
        read = 0

        async def counted() -> Message:
            nonlocal read
            message = await receive()
            if message["type"] == "http.request":
                read += len(message.get("body", b""))
                if read > MAX_BODY_BYTES:
                    # As a line lost: the route stops reading and answers `invalid`. An error raised here would
                    # reach it wrapped by the middleware between, and read as a crash.
                    return {"type": "http.disconnect"}
            return message

        await self.app(scope, counted, send)


async def one_learner(request: Request, user: Annotated[UUID | None, Depends(signed_in)]) -> AsyncIterator[None]:
    """Holds one of the learner's places while a request is answered. Refused as a passing fault, which the app can try
    again. Counted on the event loop by this process alone, and lost with it. A route in app.state.unbounded has a
    limit of its own.
    """
    if user is None or request.scope.get("endpoint") in request.app.state.unbounded:
        yield
        return
    held: Counter[UUID] = request.app.state.in_flight
    if held[user] >= AT_ONCE:
        raise ApiError(Code.PROVIDER_UNAVAILABLE)
    held[user] += 1
    try:
        yield
    finally:
        held[user] -= 1
        if not held[user]:
            del held[user]

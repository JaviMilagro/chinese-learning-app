"""The one error shape of docs/contracts/api.md: {"error": {"code", "message"}}.

Messages are fixed text, and a log line holds only where something failed: neither ever repeats a request, a token or
an exception's message.
"""

import logging
import traceback
from collections.abc import Awaitable, Callable
from datetime import datetime
from enum import StrEnum
from typing import Any

from fastapi import FastAPI, Request, Response
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from pydantic import BaseModel
from starlette.exceptions import HTTPException

log = logging.getLogger("app")


class Code(StrEnum):
    NOT_SIGNED_IN = "not_signed_in"
    LEVEL_LOCKED = "level_locked"
    NOT_FOUND = "not_found"
    CONFLICT = "conflict"
    INVALID = "invalid"
    CAP_REACHED = "cap_reached"
    PROVIDER_UNAVAILABLE = "provider_unavailable"
    NOT_AVAILABLE = "not_available"
    INTERNAL = "internal"


ERRORS: dict[Code, tuple[int, str]] = {
    Code.NOT_SIGNED_IN: (401, "Sign in again."),
    Code.LEVEL_LOCKED: (403, "This level is not open yet."),
    Code.NOT_FOUND: (404, "Not found."),
    Code.CONFLICT: (409, "This id was already used for something else."),
    Code.INVALID: (422, "The request is not valid."),
    Code.CAP_REACHED: (429, "Today's limit is used up."),
    Code.PROVIDER_UNAVAILABLE: (503, "The service is not available. Try again."),
    Code.NOT_AVAILABLE: (503, "This is not available now."),
    Code.INTERNAL: (500, "Something went wrong. Try again."),
}


class ErrorDetail(BaseModel):
    code: Code
    message: str
    # With cap_reached only: when the cap is free again.
    resetsAt: datetime | None = None


class ErrorResponse(BaseModel):
    error: ErrorDetail


# What OpenAPI says of every route's errors, the 422 of a bad body included: without it FastAPI announces a shape of
# its own, which this server never sends.
RESPONSES: dict[int | str, dict[str, Any]] = {"default": {"model": ErrorResponse, "description": "An error"}}


class ApiError(Exception):
    def __init__(self, code: Code, resets_at: datetime | None = None) -> None:
        super().__init__(code)
        self.code = code
        self.resets_at = resets_at


class ProviderError(ApiError):
    """The provider surely did no work: no connection could be made, it answered with an error status, or the answer
    was not its own. A reservation in progress is given back.

    A refusal, a reply that breaks the schema or cannot be read, and a request whose answer never came may have been
    paid for, so a service raises something else for them.
    """

    def __init__(self) -> None:
        super().__init__(Code.PROVIDER_UNAVAILABLE)


class NotAvailable(ProviderError):
    """The provider did no work, and will do none until the owner acts: its budget is used up or our key is refused."""

    def __init__(self) -> None:
        ApiError.__init__(self, Code.NOT_AVAILABLE)


def error_response(code: Code, resets_at: datetime | None = None) -> JSONResponse:
    status, message = ERRORS[code]
    # Through the model OpenAPI announces, so that the two cannot differ.
    body = ErrorResponse(error=ErrorDetail(code=code, message=message, resetsAt=resets_at))
    return JSONResponse(body.model_dump(mode="json", exclude_none=True), status_code=status)


def install(app: FastAPI) -> None:
    @app.exception_handler(ApiError)
    async def api_error(request: Request, exc: ApiError) -> JSONResponse:
        return error_response(exc.code, exc.resets_at)

    @app.exception_handler(RequestValidationError)
    async def invalid(request: Request, exc: RequestValidationError) -> JSONResponse:
        return error_response(Code.INVALID)

    # Raised by the framework itself: an unknown route or method, or a body it cannot read.
    @app.exception_handler(HTTPException)
    async def http_error(request: Request, exc: HTTPException) -> JSONResponse:
        return error_response(Code.NOT_FOUND if exc.status_code in (404, 405) else Code.INVALID)

    # A middleware, not an exception handler: after a handler for Exception, Starlette raises again and the server
    # logs the traceback with the exception's message, which can quote the learner.
    @app.middleware("http")
    async def crash(request: Request, call_next: Callable[[Request], Awaitable[Response]]) -> Response:
        try:
            return await call_next(request)
        except Exception as exc:
            frames = traceback.extract_tb(exc.__traceback__)[-5:]
            log.error(
                "crash %s %s %s at %s",
                request.method,
                getattr(request.scope.get("route"), "path", "?"),
                type(exc).__name__,
                " < ".join(f"{f.filename}:{f.lineno}" for f in reversed(frames)),
            )
            return error_response(Code.INTERNAL)

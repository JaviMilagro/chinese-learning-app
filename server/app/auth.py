"""Who is calling: the user id comes only from a verified Supabase access token (docs/contracts/api.md, rule 1).

Supabase signs tokens with an asymmetric key and publishes the public half at a JWKS address
(https://supabase.com/docs/guides/auth/signing-keys). A project on the old shared secret publishes none, and is refused.
"""

from typing import Annotated
from uuid import UUID

import jwt
from fastapi import Depends, Request
from fastapi.concurrency import run_in_threadpool
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

from app.errors import ApiError, Code
from app.keys import KeySet, KeysUnavailable
from app.settings import auth_url

ALGORITHMS = ["ES256", "RS256"]
LEEWAY = 30  # seconds our clock may differ from Supabase's


class TokenVerifier:
    def __init__(self, supabase_url: str, keys: KeySet | None = None) -> None:
        self.issuer = auth_url(supabase_url)
        self.keys = keys or KeySet(f"{self.issuer}/.well-known/jwks.json")

    def user_id(self, token: str) -> UUID:
        try:
            kid = jwt.get_unverified_header(token).get("kid")
            key = self.keys.get(kid) if isinstance(kid, str) else None
            if key is None:
                raise ApiError(Code.NOT_SIGNED_IN)
            claims = jwt.decode(
                token,
                key,
                algorithms=ALGORITHMS,
                issuer=self.issuer,
                audience="authenticated",
                leeway=LEEWAY,
                options={"require": ["exp", "iss", "aud", "sub"]},
            )
            # An anonymous user also has the "authenticated" role; this app has no anonymous sign-in.
            if claims.get("role") != "authenticated" or claims.get("is_anonymous") is not False:
                raise ApiError(Code.NOT_SIGNED_IN)
            return UUID(claims["sub"])
        except KeysUnavailable as exc:
            # Not the learner's fault, so do not sign them out.
            raise ApiError(Code.PROVIDER_UNAVAILABLE) from exc
        except (jwt.PyJWTError, ValueError, TypeError) as exc:
            raise ApiError(Code.NOT_SIGNED_IN) from exc


bearer = HTTPBearer(auto_error=False)


async def signed_in(
    request: Request,
    credentials: Annotated[HTTPAuthorizationCredentials | None, Depends(bearer)],
) -> UUID | None:
    """Every route of the app needs a signed-in learner, except those in app.state.public."""
    if request.scope.get("endpoint") in request.app.state.public:
        return None
    if not credentials:
        raise ApiError(Code.NOT_SIGNED_IN)
    verifier: TokenVerifier = request.app.state.verifier
    # It may wait for the key set, which must not stop the other requests.
    return await run_in_threadpool(verifier.user_id, credentials.credentials)


def current_user(user: Annotated[UUID | None, Depends(signed_in)]) -> UUID:
    if user is None:
        raise ApiError(Code.NOT_SIGNED_IN)
    return user


# A route that takes `user: UserId` gets the learner's id; the check itself is already on every route.
UserId = Annotated[UUID, Depends(current_user)]

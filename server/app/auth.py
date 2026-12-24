"""Who is calling: the user id comes only from a verified Supabase access token (docs/contracts/api.md, rule 1).

Supabase signs tokens with an asymmetric key and publishes the public half at a JWKS address
(https://supabase.com/docs/guides/auth/signing-keys). A project on the old shared secret publishes none, and is refused.
"""

from typing import Annotated
from uuid import UUID

import jwt
from fastapi import Depends, Request
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

from app.errors import ApiError, Code

ALGORITHMS = ["ES256", "RS256"]


class TokenVerifier:
    def __init__(self, supabase_url: str, keys: jwt.PyJWKClient | None = None) -> None:
        self.issuer = f"{supabase_url}/auth/v1"
        # Keys are kept 5 minutes; an unknown key id fetches again at most every 30 seconds. Supabase caches the
        # address for 10 minutes and asks not to keep keys longer.
        self.keys = keys or jwt.PyJWKClient(f"{self.issuer}/.well-known/jwks.json", timeout=10)

    def user_id(self, token: str) -> UUID:
        try:
            key = self.keys.get_signing_key_from_jwt(token)
            claims = jwt.decode(
                token,
                key,
                algorithms=ALGORITHMS,
                issuer=self.issuer,
                audience="authenticated",
                options={"require": ["exp", "iss", "aud", "sub"]},
            )
            # An anonymous user also has the "authenticated" role; this app has no anonymous sign-in.
            if claims.get("role") != "authenticated" or claims.get("is_anonymous") is not False:
                raise ApiError(Code.NOT_SIGNED_IN)
            return UUID(claims["sub"])
        except jwt.PyJWKClientConnectionError as exc:
            # Our keys cannot be fetched: not the learner's fault, so do not sign them out.
            raise ApiError(Code.PROVIDER_UNAVAILABLE) from exc
        except (jwt.InvalidTokenError, jwt.PyJWKClientError, ValueError) as exc:
            raise ApiError(Code.NOT_SIGNED_IN) from exc


bearer = HTTPBearer(auto_error=False)


def current_user(
    request: Request,
    credentials: Annotated[HTTPAuthorizationCredentials | None, Depends(bearer)],
) -> UUID:
    if not credentials:
        raise ApiError(Code.NOT_SIGNED_IN)
    verifier: TokenVerifier = request.app.state.verifier
    return verifier.user_id(credentials.credentials)


# A route that takes `user: UserId` needs a signed-in learner.
UserId = Annotated[UUID, Depends(current_user)]

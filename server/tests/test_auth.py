"""docs/contracts/api.md, rule 1. The keys are made here; only the download of the key list is replaced."""

import base64
import json
import time
from typing import Any
from urllib.error import URLError

import jwt
import pytest
from cryptography.hazmat.primitives import serialization
from cryptography.hazmat.primitives.asymmetric import ec, rsa
from fastapi import FastAPI
from fastapi.testclient import TestClient

from app.auth import TokenVerifier, UserId
from tests.conftest import URL

USER = "00000000-0000-0000-0000-00000000000a"
EC = ec.generate_private_key(ec.SECP256R1())
RSA = rsa.generate_private_key(public_exponent=65537, key_size=2048)
OTHER = ec.generate_private_key(ec.SECP256R1())


def jwk(kid: str, key: Any) -> dict[str, Any]:
    algorithm: Any = jwt.algorithms.ECAlgorithm if kid == "ec" else jwt.algorithms.RSAAlgorithm
    public: dict[str, Any] = algorithm.to_jwk(key.public_key(), as_dict=True)
    return public | {"kid": kid, "use": "sig"}


class Keys(jwt.PyJWKClient):
    fail = False

    def __init__(self) -> None:
        super().__init__(f"{URL}/auth/v1/.well-known/jwks.json")

    def fetch_data(self) -> Any:
        if self.fail:
            raise jwt.PyJWKClientConnectionError(str(URLError("down")))
        return {"keys": [jwk("ec", EC), jwk("rsa", RSA)]}


def claims(**changes: Any) -> dict[str, Any]:
    base = {
        "iss": f"{URL}/auth/v1",
        "aud": "authenticated",
        "exp": int(time.time()) + 3600,
        "sub": USER,
        "role": "authenticated",
        "is_anonymous": False,
    }
    return {k: v for k, v in (base | changes).items() if v is not None}


def token(key: Any = EC, alg: str = "ES256", kid: str = "ec", **changes: Any) -> str:
    return jwt.encode(claims(**changes), key, algorithm=alg, headers={"kid": kid})


def encode(part: dict[str, Any]) -> str:
    return base64.urlsafe_b64encode(json.dumps(part).encode()).decode().rstrip("=")


def changed_payload() -> str:
    head, _, signature = token().split(".")
    return f"{head}.{encode(claims(sub=USER[:-1] + 'b'))}.{signature}"


def public_key_as_secret() -> str:
    # The classic confusion: sign with HMAC, using the public key everyone can read as the secret.
    pem = EC.public_key().public_bytes(serialization.Encoding.PEM, serialization.PublicFormat.SubjectPublicKeyInfo)
    head = encode({"alg": "HS256", "kid": "ec", "typ": "JWT"})
    body = f"{head}.{encode(claims())}"
    mac = jwt.algorithms.HMACAlgorithm(jwt.algorithms.HMACAlgorithm.SHA256)
    object.__setattr__(mac, "check_crypto_key_type", lambda key: None)
    signature = base64.urlsafe_b64encode(mac.sign(body.encode(), pem)).decode().rstrip("=")
    return f"{body}.{signature}"


@pytest.fixture
def keys(app: FastAPI) -> Keys:
    keys = Keys()
    app.state.verifier = TokenVerifier(URL, keys)

    @app.get("/me")
    def me(user: UserId) -> dict[str, str]:
        return {"user": str(user)}

    return keys


def get(client: TestClient, value: str) -> Any:
    return client.get("/me", headers={"Authorization": f"Bearer {value}"})


@pytest.mark.parametrize(("key", "alg", "kid"), [(EC, "ES256", "ec"), (RSA, "RS256", "rsa")])
def test_a_good_token_gives_its_user(keys: Keys, client: TestClient, key: Any, alg: str, kid: str) -> None:
    response = get(client, token(key, alg, kid))
    assert (response.status_code, response.json()) == (200, {"user": USER})


BAD = {
    "expired": token(exp=int(time.time()) - 1),
    "no expiry": token(exp=None),
    "wrong issuer": token(iss="https://other.supabase.co/auth/v1"),
    "wrong audience": token(aud="anon"),
    "no audience": token(aud=None),
    "wrong key": token(OTHER),
    "unknown key id": token(kid="gone"),
    "no key id": jwt.encode(claims(), EC, algorithm="ES256"),
    "none": jwt.encode(claims(), "", algorithm="none", headers={"kid": "ec"}),
    "public key as secret": public_key_as_secret(),
    "changed payload": changed_payload(),
    "anonymous user": token(is_anonymous=True),
    "no anonymous claim": token(is_anonymous=None),
    "anon role": token(role="anon"),
    "service role": token(role="service_role"),
    "no user": token(sub=None),
    "user is not an id": token(sub="admin"),
    "not a token": "abc",
}


@pytest.mark.parametrize("value", BAD.values(), ids=BAD.keys())
def test_a_bad_token_is_refused(keys: Keys, client: TestClient, value: str) -> None:
    response = get(client, value)
    assert response.status_code == 401
    assert response.json()["error"]["code"] == "not_signed_in"


@pytest.mark.parametrize("header", [{}, {"Authorization": "Basic abc"}, {"Authorization": "Bearer"}])
def test_no_token_is_refused(keys: Keys, client: TestClient, header: dict[str, str]) -> None:
    response = client.get("/me", headers=header)
    assert (response.status_code, response.json()["error"]["code"]) == (401, "not_signed_in")


def test_unreachable_keys_do_not_sign_the_learner_out(keys: Keys, client: TestClient) -> None:
    keys.fail = True
    response = get(client, token())
    assert (response.status_code, response.json()["error"]["code"]) == (503, "provider_unavailable")


def test_the_keys_come_from_the_project(app: FastAPI) -> None:
    verifier: TokenVerifier = app.state.verifier
    assert verifier.keys.uri == f"{URL}/auth/v1/.well-known/jwks.json"

from __future__ import annotations

import base64
import hashlib
import hmac
import json
import secrets
import time
from typing import Any
from uuid import UUID

from app.core.config import settings


PASSWORD_SCHEME = "pbkdf2_sha256"
PASSWORD_ITERATIONS = 260_000


class TokenError(ValueError):
    pass


def _b64encode(value: bytes) -> str:
    return base64.urlsafe_b64encode(value).rstrip(b"=").decode("ascii")


def _b64decode(value: str) -> bytes:
    return base64.urlsafe_b64decode(value + "=" * (-len(value) % 4))


def hash_password(password: str) -> str:
    salt = secrets.token_bytes(16)
    digest = hashlib.pbkdf2_hmac(
        "sha256", password.encode("utf-8"), salt, PASSWORD_ITERATIONS
    )
    return f"{PASSWORD_SCHEME}${PASSWORD_ITERATIONS}${_b64encode(salt)}${_b64encode(digest)}"


def verify_password(password: str, encoded: str | None) -> bool:
    if not encoded:
        return False
    if not encoded.startswith(f"{PASSWORD_SCHEME}$"):
        return hmac.compare_digest(password, encoded)
    try:
        _, iterations, salt, expected = encoded.split("$", 3)
        actual = hashlib.pbkdf2_hmac(
            "sha256", password.encode("utf-8"), _b64decode(salt), int(iterations)
        )
    except (TypeError, ValueError):
        return False
    return hmac.compare_digest(_b64encode(actual), expected)


def password_needs_upgrade(encoded: str | None) -> bool:
    return not encoded or not encoded.startswith(f"{PASSWORD_SCHEME}$")


def create_access_token(user_id: UUID, tenant_id: UUID) -> tuple[str, int]:
    now = int(time.time())
    expires_at = now + settings.auth_token_ttl_seconds
    payload = {
        "sub": str(user_id),
        "tenant_id": str(tenant_id),
        "iat": now,
        "exp": expires_at,
    }
    body = _b64encode(json.dumps(payload, separators=(",", ":")).encode("utf-8"))
    signature = hmac.new(
        settings.auth_secret.encode("utf-8"), body.encode("ascii"), hashlib.sha256
    ).digest()
    return f"{body}.{_b64encode(signature)}", settings.auth_token_ttl_seconds


def decode_access_token(token: str) -> dict[str, Any]:
    try:
        body, encoded_signature = token.split(".", 1)
        expected_signature = hmac.new(
            settings.auth_secret.encode("utf-8"), body.encode("ascii"), hashlib.sha256
        ).digest()
        if not hmac.compare_digest(_b64encode(expected_signature), encoded_signature):
            raise TokenError("invalid token signature")
        payload = json.loads(_b64decode(body))
        if int(payload["exp"]) <= int(time.time()):
            raise TokenError("token expired")
        UUID(payload["sub"])
        UUID(payload["tenant_id"])
        return payload
    except (KeyError, TypeError, ValueError, json.JSONDecodeError) as error:
        if isinstance(error, TokenError):
            raise
        raise TokenError("invalid token") from error

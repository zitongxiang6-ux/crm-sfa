from uuid import uuid4

from fastapi.testclient import TestClient

from app.core.auth import create_access_token, decode_access_token, hash_password, verify_password
from app.main import app


def test_password_hash_round_trip() -> None:
    encoded = hash_password("admin")

    assert encoded != "admin"
    assert verify_password("admin", encoded)
    assert not verify_password("wrong", encoded)


def test_access_token_round_trip() -> None:
    user_id = uuid4()
    tenant_id = uuid4()

    token, expires_in = create_access_token(user_id, tenant_id)
    payload = decode_access_token(token)

    assert payload["sub"] == str(user_id)
    assert payload["tenant_id"] == str(tenant_id)
    assert expires_in > 0


def test_business_api_requires_login() -> None:
    client = TestClient(app)

    response = client.get("/api/v1/leads")

    assert response.status_code == 401
    assert response.json()["detail"] == "请先登录系统"

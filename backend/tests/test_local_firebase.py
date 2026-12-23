import pytest
from fastapi import HTTPException
from fastapi.security import HTTPAuthorizationCredentials

from app.core import auth


@pytest.fixture
def local_claims(monkeypatch, tmp_path):
    monkeypatch.chdir(tmp_path)
    monkeypatch.delenv("FIREBASE_SERVICE_ACCOUNT_JSON", raising=False)
    monkeypatch.setenv("LOCAL_FIREBASE_PROJECT_ID", "test-project")
    claims = {
        "aud": "test-project",
        "iss": "https://securetoken.google.com/test-project",
        "sub": "test-user",
        "auth_time": 1,
        "email": "user@example.org",
        "email_verified": True,
    }

    def verified(token, request, audience):
        assert audience == "test-project"
        assert token == "test-token"
        return claims

    monkeypatch.setattr(auth.id_token, "verify_firebase_token", verified)
    return claims


credentials = HTTPAuthorizationCredentials(scheme="Bearer", credentials="test-token")


def test_local_identity(local_claims):
    assert auth.verify_token(credentials) == "test-user"


@pytest.mark.parametrize("field,value,status", [
    ("iss", "wrong", 401),
    ("aud", "wrong", 401),
    ("sub", "", 401),
    ("auth_time", 9999999999, 401),
    ("email_verified", False, 403),
])
def test_reject_invalid_identity(local_claims, field, value, status):
    local_claims[field] = value
    with pytest.raises(HTTPException) as error:
        auth.verify_token(credentials)
    assert error.value.status_code == status


def test_verification_error(local_claims, monkeypatch):
    def reject(*args, **kwargs):
        raise ValueError("Invalid token")

    monkeypatch.setattr(auth.id_token, "verify_firebase_token", reject)
    with pytest.raises(HTTPException) as error:
        auth.verify_token(credentials)
    assert error.value.status_code == 401

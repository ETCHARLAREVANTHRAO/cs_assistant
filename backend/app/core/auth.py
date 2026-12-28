import os
import time
from google.auth.transport.requests import Request
from google.oauth2 import id_token
import json
import firebase_admin
from firebase_admin import credentials, auth
from fastapi import Depends, HTTPException, Request as APIRequest, Security
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials

_initialized = False

def _init_firebase():
    global _initialized
    if _initialized:
        return
    service_account_json = os.getenv("FIREBASE_SERVICE_ACCOUNT_JSON", "").strip()
    if service_account_json:
        cred = credentials.Certificate(json.loads(service_account_json))
    elif os.path.exists("firebase-service-account.json"):
        cred = credentials.Certificate("firebase-service-account.json")
    else:
        raise RuntimeError("Firebase credentials not found. Set FIREBASE_SERVICE_ACCOUNT_JSON env var.")
    firebase_admin.initialize_app(cred)
    _initialized = True

def _verify_id_token(token: str) -> dict:
    project = os.getenv("LOCAL_FIREBASE_PROJECT_ID", "").strip()
    if not project or os.getenv("FIREBASE_SERVICE_ACCOUNT_JSON", "").strip() or os.path.exists("firebase-service-account.json"):
        _init_firebase()
        return auth.verify_id_token(token)

    # Local verification uses Google's signing certificates without granting database access.
    claims = id_token.verify_firebase_token(token, Request(), audience=project)
    uid = claims.get("sub")
    if claims.get("iss") != f"https://securetoken.google.com/{project}" or claims.get("aud") != project:
        raise ValueError("Unexpected Firebase project")
    if not isinstance(uid, str) or not 1 <= len(uid) <= 128:
        raise ValueError("Invalid Firebase subject")
    if not isinstance(claims.get("auth_time"), int) or claims["auth_time"] > time.time():
        raise ValueError("Invalid Firebase authentication time")
    return {**claims, "uid": uid}


_bearer = HTTPBearer(auto_error=False)
_optional_bearer = HTTPBearer(auto_error=False)

def verify_token(credentials: HTTPAuthorizationCredentials | None = Security(_bearer), request: APIRequest = None) -> str:
    if credentials is None or not credentials.credentials:
        raise HTTPException(
            status_code=401,
            detail="Authentication token required.",
            headers={"WWW-Authenticate": "Bearer"},
        )
    try:
        decoded = _verify_id_token(credentials.credentials)
        user_email = (decoded.get("email") or "").strip().lower()
        is_verified = decoded.get("email_verified", False)
        if user_email and not is_verified and user_email not in get_admin_emails():
            raise HTTPException(
                status_code=403,
                detail="Email verification required. Please verify your email before accessing the platform.",
            )
        if request is not None:
            request.state.member_name = decoded.get("name") or ""
        return decoded["uid"]
    except HTTPException:
        raise
    except Exception:
        raise HTTPException(
            status_code=401,
            detail="Invalid or expired token",
            headers={"WWW-Authenticate": "Bearer"},
        )


def social_user(request: APIRequest, user_id: str = Depends(verify_token)) -> str:
    from app.core.social_store import register_member

    register_member(user_id, getattr(request.state, "member_name", ""))
    return user_id


def optional_verify_token(credentials: HTTPAuthorizationCredentials | None = Security(_optional_bearer)) -> str | None:
    if credentials is None:
        return None
    try:
        decoded = _verify_id_token(credentials.credentials)
        user_email = (decoded.get("email") or "").strip().lower()
        is_verified = decoded.get("email_verified", False)
        if user_email and not is_verified and user_email not in get_admin_emails():
            return None
        return decoded["uid"]
    except Exception:
        return None


DEFAULT_ADMIN_EMAILS = {
    "etcherlarevanthrao9402@gmail.com",
    "etcharlarevanthrao9402@gmail.com",
    "revrao9550@gmail.com",
}


def get_admin_emails() -> set[str]:
    emails = set(DEFAULT_ADMIN_EMAILS)
    raw = f"{os.getenv('ADMIN_EMAIL', '')},{os.getenv('ADMIN_EMAILS', '')}"
    for part in raw.split(","):
        cleaned = part.strip().lower()
        if cleaned:
            emails.add(cleaned)
    return emails


def verify_admin_token(credentials: HTTPAuthorizationCredentials | None = Security(_bearer)) -> str:
    """Like verify_token, but only accepts authorized admin accounts."""
    if credentials is None or not credentials.credentials:
        raise HTTPException(
            status_code=401,
            detail="Authentication token required.",
            headers={"WWW-Authenticate": "Bearer"},
        )
    try:
        decoded = _verify_id_token(credentials.credentials)
    except Exception as exc:
        raise HTTPException(
            status_code=401,
            detail=f"Invalid or expired token: {exc}",
            headers={"WWW-Authenticate": "Bearer"},
        )

    user_email = (decoded.get("email") or "").strip().lower()
    allowed_admins = get_admin_emails()
    if not user_email or user_email not in allowed_admins:
        raise HTTPException(
            status_code=403,
            detail=f"Admin access required. Account '{user_email or 'unknown'}' is not authorized as an administrator.",
        )
    return decoded["uid"]

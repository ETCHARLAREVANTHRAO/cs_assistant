import logging
import time
from datetime import UTC, datetime, timedelta

from fastapi import HTTPException
from firebase_admin import firestore

from app.core.firestore_service import get_db

DAILY_LIMIT    = 50          # messages per day
MONTHLY_LIMIT  = 100_000     # tokens per month
RATE_LIMIT     = 30          # messages per minute (in-memory)

_rate_windows: dict[str, list[float]] = {}


def _today() -> str:
    return datetime.now(UTC).strftime("%Y-%m-%d")

def _this_month() -> str:
    return datetime.now(UTC).strftime("%Y-%m")

def _get_stats(user_id: str) -> dict:
    doc = get_db().collection("users").document(user_id).collection("stats").document("usage").get()
    return doc.to_dict() or {}

def check_rate_limit(user_id: str):
    now = time.time()
    window = [t for t in _rate_windows.get(user_id, []) if now - t < 60]
    if len(window) >= RATE_LIMIT:
        wait = int(61 - (now - window[0]))
        raise HTTPException(status_code=429, detail=f"Too many messages. Try again in {wait}s.")
    window.append(now)
    _rate_windows[user_id] = window


def check_and_increment_daily(user_id: str):
    if not user_id or user_id in ("guest", "anonymous"):
        return
    try:
        today = _today()
        stats = _get_stats(user_id)
        if stats.get("daily_date") != today:
            stats["daily_date"] = today
            stats["daily_messages"] = 0
        count = stats.get("daily_messages", 0)
        if count >= DAILY_LIMIT:
            raise HTTPException(
                status_code=429,
                detail=f"Daily limit reached ({DAILY_LIMIT} messages/day). Resets at midnight UTC.",
            )
        # A message check must never overwrite a simultaneous token update.
        get_db().collection("users").document(user_id).collection("stats").document("usage").set(
            {"daily_date": today, "daily_messages": count + 1}, merge=True,
        )
    except HTTPException:
        raise
    except Exception:
        logging.getLogger(__name__).warning("Could not update daily message usage", exc_info=True)


def check_monthly_limit(user_id: str):
    if not user_id or user_id in ("guest", "anonymous"):
        return
    try:
        month = _this_month()
        stats = _get_stats(user_id)
        if stats.get("monthly_month") != month:
            return
        if stats.get("monthly_tokens", 0) >= MONTHLY_LIMIT:
            raise HTTPException(
                status_code=429,
                detail=f"Monthly token limit reached ({MONTHLY_LIMIT:,} tokens). Resets on the 1st.",
            )
    except HTTPException:
        raise
    except Exception:
        logging.getLogger(__name__).warning("Could not check monthly token usage", exc_info=True)


@firestore.transactional
def _record_tokens(transaction, user, day: str, feature: str, tokens: int):
    usage = user.collection("stats").document("usage")
    previous = usage.get(transaction=transaction).to_dict() or {}
    month = day[:7]
    used = previous.get("monthly_tokens", 0) if previous.get("monthly_month") == month else 0
    transaction.set(usage, {"monthly_month": month, "monthly_tokens": used + tokens}, merge=True)
    transaction.set(user.collection("token_usage").document(day), {feature: firestore.Increment(tokens)}, merge=True)


def add_tokens(user_id: str, tokens: int, feature: str = "tools"):
    if not user_id or user_id in ("guest", "anonymous") or tokens <= 0:
        return
    try:
        db = get_db()
        _record_tokens(db.transaction(), db.collection("users").document(user_id), _today(), feature, tokens)
    except Exception:
        logging.getLogger(__name__).warning("Could not record token usage", exc_info=True)


def get_summary(user_id: str) -> dict:
    today = _today()
    month = _this_month()
    stats = _get_stats(user_id)

    daily_used = stats.get("daily_messages", 0) if stats.get("daily_date") == today else 0
    monthly_used = stats.get("monthly_tokens", 0) if stats.get("monthly_month") == month else 0

    now = datetime.now(UTC)
    tomorrow = (now + timedelta(days=1)).replace(hour=0, minute=0, second=0, microsecond=0)
    y, m = (now.year + 1, 1) if now.month == 12 else (now.year, now.month + 1)
    next_month = now.replace(year=y, month=m, day=1, hour=0, minute=0, second=0, microsecond=0)

    return {
        "daily": {
            "used": daily_used,
            "limit": DAILY_LIMIT,
            "resets_at": tomorrow.isoformat(),
        },
        "monthly": {
            "used": monthly_used,
            "limit": MONTHLY_LIMIT,
            "resets_at": next_month.isoformat(),
        },
    }

from collections import defaultdict
from datetime import UTC, date, datetime, timedelta

from fastapi import APIRouter, Depends, Response

from app.core import firestore_service, usage_service
from app.core.auth import verify_token
from app.routes.learning import _all_subjects

router = APIRouter(prefix="/metrics", tags=["metrics"])


@router.get("/account")
def account(response: Response, user_id: str = Depends(verify_token)):
    response.headers["Cache-Control"] = "private, no-store"
    topics = {
        f"{subject['slug']}:{topic['slug']}"
        for subject in _all_subjects() for topic in subject["topics"]
    }
    finished = {
        row["topic_key"] for row in firestore_service.list_learning_progress(user_id)
        if row.get("status") in {"revised", "mastered"}
    }
    tasks = [task for task in firestore_service.list_study_tasks(user_id) if task.get("completed")]
    # Use the planner's calendar and count each completion date only once.
    today = date.today()
    completed_days = {
        datetime.fromisoformat(task["completed_at"]).astimezone().date()
        for task in tasks if task.get("completed_at")
    }
    day = today if today in completed_days else today - timedelta(days=1)
    streak = 0
    while day in completed_days:
        streak += 1
        day -= timedelta(days=1)

    attempts = firestore_service.get_db().collection("users").document(user_id).collection("pyq_attempts")
    return {
        "topics_completed": len(topics & finished),
        "topics_total": len(topics),
        "minutes": sum(task.get("duration_minutes") or 0 for task in tasks),
        "attempts": sum(1 for _ in attempts.where("status", "==", "submitted").select([]).stream()),
        "streak": streak,
    }


def _utc_day(timestamp: datetime | str) -> str:
    if isinstance(timestamp, str):
        timestamp = datetime.fromisoformat(timestamp)
    if timestamp.tzinfo is None:
        timestamp = timestamp.replace(tzinfo=UTC)
    return timestamp.astimezone(UTC).date().isoformat()


@router.get("/usage")
def usage(response: Response, user_id: str = Depends(verify_token)):
    response.headers["Cache-Control"] = "private, no-store"
    user = firestore_service.get_db().collection("users").document(user_id)
    days = defaultdict(lambda: {"chat": 0, "doubts": 0, "pyq": 0, "tools": 0, "documents": 0, "quizzes": 0, "mocks": 0})
    for record in user.collection("token_usage").stream():
        counts = record.to_dict()
        for feature in ("chat", "doubts", "pyq", "tools"):
            days[record.id][feature] = counts.get(feature, 0)

    for document in user.collection("documents").select(["uploaded_at"]).stream():
        uploaded = document.to_dict().get("uploaded_at")
        if uploaded:
            days[_utc_day(uploaded)]["documents"] += 1

    submitted = user.collection("pyq_attempts").where("status", "==", "submitted")
    for entry in submitted.select(["submitted_at", "kind"]).stream():
        attempt = entry.to_dict()
        if attempt.get("submitted_at"):
            kind = "mocks" if attempt.get("kind", "full") == "full" else "quizzes"
            days[_utc_day(attempt["submitted_at"])][kind] += 1

    return {
        "today": datetime.now(UTC).date().isoformat(),
        "monthly": usage_service.get_summary(user_id)["monthly"],
        "days": [{"date": day, **days[day]} for day in sorted(days)],
    }

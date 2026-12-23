from fastapi import APIRouter, Depends, HTTPException
from pydantic import Field, StrictBool, TypeAdapter, ValidationError

from app.core import firestore_service, learning_library, product_data, resources_data
from app.core.auth import verify_admin_token

router = APIRouter(prefix="/admin/content", tags=["admin-content"])


class Correction(learning_library.ContentModel):
    lesson_id: learning_library.LessonID
    note: learning_library.Text = Field(max_length=1500)
    reviewed: StrictBool


def validate_corrections(value):
    try:
        entries = TypeAdapter(list[Correction]).validate_python(value)
    except ValidationError as exc:
        raise HTTPException(422, "Use a list of lesson IDs, correction notes and reviewed flags.") from exc
    keys = {entry.lesson_id for entry in entries}
    if len(keys) != len(entries) or not keys <= learning_library.published_lesson_ids():
        raise HTTPException(422, "Use a unique published lesson ID for each correction.")
    return [entry.model_dump() for entry in entries]


def _defaults() -> dict:
    community = product_data.COMMUNITY_SEED
    return {
        **resources_data.resource_defaults(),
        "exam_info": product_data.EXAM_INFO,
        "mentor_sessions": community["mentor_sessions"],
        "learning_overrides": {},
        "lesson_corrections": [],
    }


@router.get("")
async def get_admin_content(_admin_uid: str = Depends(verify_admin_token)):
    saved = firestore_service.get_admin_content()
    defaults = _defaults()
    return {key: saved.get(key) or value for key, value in defaults.items()}


@router.put("")
async def save_admin_content(body: dict, _admin_uid: str = Depends(verify_admin_token)):
    allowed = {"formula_sheets", "cheat_sheets", "book_recommendations", "exam_info", "mentor_sessions", "short_tricks", "learning_overrides"}
    content = {key: body[key] for key in allowed if key in body}
    if "lesson_corrections" in body:
        content["lesson_corrections"] = validate_corrections(body["lesson_corrections"])
    firestore_service.set_admin_content(content)
    saved = firestore_service.get_admin_content()
    if "lesson_corrections" in content and saved.get("lesson_corrections") != content["lesson_corrections"]:
        raise HTTPException(503, "Unable to verify the saved corrections. Reload and try again.")
    defaults = _defaults()
    return {key: saved.get(key) or value for key, value in defaults.items()}


@router.post("/reset")
async def reset_admin_content(_admin_uid: str = Depends(verify_admin_token)):
    defaults = _defaults()
    firestore_service.set_admin_content(defaults)
    return defaults



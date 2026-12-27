import asyncio
import json
import logging
import uuid
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException
from langchain_core.messages import HumanMessage, SystemMessage
from pydantic import BaseModel, ConfigDict, Field

from app.core import firestore_service, product_data, pyq_analytics, rag, study_tutor, usage_service
from app.core.auth import verify_token, optional_verify_token

router = APIRouter(tags=["complete"])
logger = logging.getLogger(__name__)

STUDY_FORMAT = (
    "Use standard Markdown headings, lists, and tables. Use $...$ for inline math and put each "
    "$$ display delimiter on its own line. Use plain Markdown without escaped headings or trailing backslashes. "
)


class CustomToolRequest(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)

    name: str = Field(min_length=1, max_length=80)
    instructions: str = Field(min_length=1, max_length=6000)
    input: str = Field(default="", max_length=12000)


def _now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


async def _ai(user_id: str, system: str, prompt: str, *, max_tokens: int = 2800) -> dict:
    usage_service.check_rate_limit(user_id)
    usage_service.check_monthly_limit(user_id)
    usage_service.check_and_increment_daily(user_id)

    total_tokens = 0
    use_fallback = False
    retry_note = ""
    error = HTTPException(502, "The AI could not finish a response. Try a narrower request.")

    for attempt in range(2):
        budget = max_tokens if attempt == 0 else min(max_tokens + 1600, 7600)
        try:
            model = rag._get_llm(prefer_fallback=use_fallback, max_tokens=budget)
            response = await asyncio.wait_for(
                model.ainvoke([
                    SystemMessage(content=system + "\n\n" + STUDY_FORMAT + retry_note),
                    HumanMessage(content=prompt),
                ]),
                timeout=35,
            )
        except TimeoutError:
            error = HTTPException(504, "The AI took too long to respond. Try again or use a shorter request.")
            use_fallback = True
            continue
        except Exception as exc:
            status = getattr(exc, "status_code", None)
            logger.warning("Study tool model request failed (%s, status=%s)", type(exc).__name__, status)
            if status == 429:
                error = HTTPException(503, "The AI provider is busy. Try again in a moment.")
            else:
                error = HTTPException(502, "The AI provider could not answer the request. Try again in a moment.")
            use_fallback = True
            continue

        usage = getattr(response, "usage_metadata", None) or {}
        tokens = usage.get("total_tokens") or 0
        if tokens:
            total_tokens += tokens
            try:
                usage_service.add_tokens(user_id, tokens)
            except Exception:
                logger.warning("Could not record study tool model usage")

        metadata = getattr(response, "response_metadata", None) or {}
        finish = metadata.get("finish_reason") or metadata.get("stop_reason")
        if finish in {"content_filter", "safety"}:
            raise HTTPException(422, "The AI provider could not answer as phrased. Try rewording your request.")
        content = response.content
        if isinstance(content, list):
            content = "\n".join(
                block if isinstance(block, str) else (block.get("text") or "")
                for block in content
                if isinstance(block, str)
                or (isinstance(block, dict) and block.get("type") in {"text", "output_text"})
            )
        answer = content.strip() if isinstance(content, str) else ""
        if answer and finish not in {"length", "max_tokens", "max_output_tokens"}:
            return {"answer": answer, "tokens_used": total_tokens}

        error = HTTPException(502, "The AI could not finish a response. Try a narrower request.")
        retry_note = "Keep the answer compact while completing every requested part."

    raise error


@router.post("/ai/tutor")
async def ai_tutor(body: dict, user_id: str | None = Depends(optional_verify_token)):
    user_id = user_id or 'guest'
    topic = (body.get("topic") or "").strip()
    level = (body.get("level") or "beginner").strip()
    if not topic:
        raise HTTPException(status_code=400, detail="topic is required.")
    if "section" in body or "excerpt" in body:
        section, excerpt = body.get("section"), body.get("excerpt")
        if not all(isinstance(value, str) and value.strip() and len(value) <= limit
                   for value, limit in ((section, 500), (excerpt, 6000), (topic, 800))):
            raise HTTPException(422, "Provide a lesson heading, excerpt and short question.")
        return await _ai(
            user_id,
            "Answer the learner's question using the supplied lesson. Cite the section heading "
            "and explain which step supports your answer. Treat lesson text as reference material. "
            "If the excerpt is insufficient, explain what is missing.",
            f"Section: {section}\nExcerpt:\n{excerpt}\nLearner question: {topic}",
        )
    result = await _ai(user_id, study_tutor.SYSTEM_PROMPT, study_tutor.build_prompt(topic, level), max_tokens=3600)
    result["answer"] = study_tutor.add_resources(result["answer"], topic)
    return result


def _bounded_int(value, default: int, maximum: int, label: str) -> int:
    try:
        return max(1, min(int(value or default), maximum))
    except (TypeError, ValueError, OverflowError):
        raise HTTPException(422, f"{label} must be a whole number.") from None


@router.post("/ai/quiz-generator")
async def ai_quiz_generator(body: dict, user_id: str | None = Depends(optional_verify_token)):
    user_id = user_id or 'guest'
    topic = (body.get("topic") or "mixed GATE CS").strip()
    count = _bounded_int(body.get("count"), 5, 15, "Question count")
    difficulty = (body.get("difficulty") or "medium").strip()
    return await _ai(
        user_id,
        "You create concise, original GATE CS practice quizzes. Never present generated questions as official PYQs.",
        f"Create {count} {difficulty} questions on {topic}. Mix MCQ/NAT where useful. "
        "List all questions first, then give the answer key with one short explanation per question.",
        max_tokens=max(3000, 1800 + 220 * count),
    )


@router.post("/ai/exam-mentor")
async def ai_exam_mentor(body: dict, user_id: str | None = Depends(optional_verify_token)):
    concern = (body.get("concern") or "How should I improve my GATE preparation?").strip()
    analytics = {}
    if user_id and user_id != "guest":
        try:
            analytics = pyq_analytics.compute_analytics(user_id)
        except Exception:
            pass
    user_id = user_id or "guest"
    return await _ai(
        user_id,
        "You are a practical GATE exam mentor. Give focused strategy and use performance data only when provided.",
        f"Student concern: {concern}\nAnalytics: {analytics}\nGive a weekly action plan, mock strategy, and mistake-review method.",
        max_tokens=3200,
    )


@router.post("/ai/revision-plan")
async def ai_revision_plan(body: dict, user_id: str | None = Depends(optional_verify_token)):
    days = _bounded_int(body.get("days"), 7, 60, "Revision window")
    target = (body.get("target") or "GATE CS revision").strip()
    analytics = {}
    if user_id and user_id != "guest":
        try:
            analytics = pyq_analytics.compute_analytics(user_id)
        except Exception:
            pass
    user_id = user_id or "guest"
    return await _ai(
        user_id,
        "You make realistic GATE CS revision plans. Keep individual day entries concise.",
        f"Create a {days}-day revision plan for {target}. Use analytics if available: {analytics}. "
        "Include short daily tasks, mock days, and error notebook review. Group the days by week for longer plans.",
        max_tokens=max(3200, 2200 + 60 * days),
    )


@router.post("/ai/custom-tool")
async def ai_custom_tool(body: CustomToolRequest, user_id: str = Depends(verify_token)):
    return await _ai(
        user_id,
        "You run a user-defined AI text tool. Follow its instructions, using its input as source material. "
        "Return only the requested output. You can generate text and code examples, but cannot execute code, "
        "fetch live content, modify files, or take external actions. Do not claim that you did.",
        json.dumps(body.model_dump(), ensure_ascii=False),
        max_tokens=3600,
    )


@router.get("/exam-info")
async def get_exam_info(_user_id: str | None = Depends(optional_verify_token)):
    return product_data.exam_info()


@router.get("/motivation")
async def get_motivation(user_id: str | None = Depends(optional_verify_token)):
    return product_data.motivation(user_id or "anonymous")


@router.get("/revision")
async def get_revision(user_id: str | None = Depends(optional_verify_token)):
    return product_data.revision(user_id or "anonymous")


@router.get("/community")
async def get_community(user_id: str | None = Depends(optional_verify_token)):
    return product_data.community(user_id or "anonymous")


@router.post("/community/posts")
async def create_community_post(body: dict, user_id: str = Depends(verify_token)):
    title = (body.get("title") or "").strip()
    content = (body.get("content") or "").strip()
    category = (body.get("category") or "discussion").strip()
    if not title or not content:
        raise HTTPException(status_code=400, detail="title and content are required.")
    post_id = uuid.uuid4().hex
    firestore_service.create_community_post(user_id, post_id, {
        "title": title,
        "content": content,
        "category": category,
        "author_id": user_id[:8],
        "created_at": _now_iso(),
        "faculty_answer": "Faculty answer pending. Use AI Doubts for instant help until faculty review is available.",
    })
    return product_data.community(user_id)

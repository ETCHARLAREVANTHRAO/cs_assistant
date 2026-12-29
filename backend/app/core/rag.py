import io
import os
import re
import httpx
from datetime import datetime
from pathlib import Path
from langchain_core.messages import HumanMessage, SystemMessage, ToolMessage, AIMessage

# Clean invalid/inaccessible SSLKEYLOGFILE if present to avoid SSL context crashes
if "SSLKEYLOGFILE" in os.environ:
    try:
        with open(os.environ["SSLKEYLOGFILE"], "a"):
            pass
    except Exception:
        os.environ.pop("SSLKEYLOGFILE", None)

LOG_FILE = Path("./logs.txt")

def _log(entry: str):
    timestamp = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
    line = f"[{timestamp}] {entry}\n"
    try:
        with open(LOG_FILE, "a", encoding="utf-8") as f:
            f.write(line)
    except Exception:
        pass
from langchain_text_splitters import MarkdownHeaderTextSplitter, RecursiveCharacterTextSplitter

from .vectorstore import GLOBAL_KNOWLEDGE_USER_ID, add_documents, delete_by_source, search_document_matches
from . import firestore_service
from .tools import get_all_tools

from dotenv import load_dotenv, find_dotenv
_env_file = Path(__file__).resolve().parent.parent.parent / ".env"
if _env_file.exists():
    load_dotenv(_env_file)
else:
    load_dotenv(find_dotenv(usecwd=True))

DEFAULT_MODELS = {"groq": "openai/gpt-oss-20b", "openrouter": "openrouter/free"}
_http_client = httpx.Client(verify=False)

SYSTEM_PROMPT = """You are My Assistant, a computer science tutor for GATE CS/IT preparation and broader technical learning.
Lead with the result or key idea. Adapt the depth to the question and the student's requested mode.
For numerical questions, state missing inputs and label any illustrative assumptions. Derive the formula
from the constraints, define variables and units, and show the steps needed to reproduce the result.
Verify the general formula and the final number against the same constraints, including boundary cases.
Present one consistent solution. If the data is insufficient, give a conditional result.
Use normal Markdown headings, lists, and tables. Do not escape Markdown or append backslashes to lines.
Use $...$ for inline math and put each $$ display delimiter on its own line, with blank lines around
the block. Keep longer derivations readable by grouping only closely related equations.
Use a labeled text diagram when it clarifies a concept. Mention previous-year questions only if verified,
and clearly label original examples as practice questions. Keep simple answers short.

Document context from the user's uploaded files or library may be provided below. Follow these rules:
1. If the question is about the user's documents, resume, notes, or files - answer using the document context provided.
2. If the question is about the current date or time - call get_datetime.
3. If the question is about weather - call get_weather.
4. If the question is about news, sports, live facts, or external information - call internet_search.
5. If the question is about calendar events - call add_calendar_event or get_calendar_events.
6. Only call one tool at a time. Never call a tool if the context or your knowledge already answers the question.
7. Treat this as a comprehensive, modern Computer Science & Engineering intelligence hub — not merely an exam preparation site. When technical topics are discussed, explain with systems architecture depth, practical implementations, complexity bounds, and real-world trade-offs.
8. When greeting or conversing casually, be warm, articulate, and natural. Do not force robotic academic headers."""


_conversation_history: dict = {}  # user_id -> (retrieval scope, messages)
MAX_HISTORY_TURNS = 10


def _configured_models() -> list[tuple[str, str]]:
    """Keep provider-native model IDs intact, including Groq's openai/gpt-oss-* IDs."""
    order = ["groq", "openrouter"]
    if os.getenv("LLM_PROVIDER", "").strip().lower() == "openrouter":
        order.reverse()
    return [
        (provider, os.getenv(f"{provider.upper()}_MODEL", "").strip() or DEFAULT_MODELS[provider])
        for provider in order if os.getenv(f"{provider.upper()}_API_KEY", "").strip()
    ]


def _get_llm(prefer_fallback: bool = False, max_tokens: int = 1024, *, config: tuple[str, str] | None = None):
    if config is None:
        choices = _configured_models()
        if not choices:
            raise RuntimeError("No language model configured.")
        config = choices[-1 if prefer_fallback else 0]
    provider, model = config
    key = os.environ[f"{provider.upper()}_API_KEY"].strip()
    if provider == "openrouter":
        from langchain_openai import ChatOpenAI
        return ChatOpenAI(
            model=model,
            api_key=key,
            base_url="https://openrouter.ai/api/v1",
            default_headers={
                "HTTP-Referer": "https://mycsassistant.in",
                "X-Title": "My Assistant",
            },
            max_tokens=max_tokens,
            temperature=0.2,
        )

    from langchain_groq import ChatGroq
    return ChatGroq(
        model=model,
        api_key=key,
        max_tokens=max_tokens,
        temperature=0.2,
    )




IMAGE_EXTENSIONS = {"jpg", "jpeg", "png", "bmp", "tiff", "webp"}


def _extract_text(content_bytes: bytes, filename: str) -> str:
    """Extract plain text from PDF, DOCX, image, or text file."""
    ext = filename.rsplit(".", 1)[-1].lower()

    if ext == "pdf":
        from pypdf import PdfReader
        reader = PdfReader(io.BytesIO(content_bytes))
        text = "\n\n".join(page.extract_text() or "" for page in reader.pages)
        if text.strip():
            return text

        # No embedded text layer (scanned/image-only pages) - OCR each rendered page.
        import pypdfium2 as pdfium
        import pytesseract
        try:
            pdf = pdfium.PdfDocument(content_bytes)
            try:
                pages_text = []
                for page in pdf:
                    bitmap = page.render(scale=2.0)
                    pages_text.append(pytesseract.image_to_string(bitmap.to_pil()))
                    page.close()
                return "\n\n".join(pages_text)
            finally:
                pdf.close()
        except pytesseract.TesseractNotFoundError as exc:
            raise ValueError("Scanned PDF OCR requires Tesseract on the backend.") from exc

    if ext == "docx":
        from docx import Document as DocxDocument
        doc = DocxDocument(io.BytesIO(content_bytes))
        return "\n\n".join(p.text for p in doc.paragraphs if p.text.strip())

    if ext in IMAGE_EXTENSIONS:
        import pytesseract
        from PIL import Image, ImageOps, UnidentifiedImageError
        try:
            with Image.open(io.BytesIO(content_bytes)) as image:
                if image.width * image.height > 32_000_000:
                    raise ValueError("Please resize the image to 32 megapixels or fewer.")
                image.thumbnail((3200, 3200))
                image = ImageOps.exif_transpose(image)
                return pytesseract.image_to_string(image, timeout=18)
        except pytesseract.TesseractNotFoundError as exc:
            raise ValueError("Image OCR requires Tesseract on the backend.") from exc
        except (UnidentifiedImageError, OSError, Image.DecompressionBombError) as exc:
            raise ValueError("Could not read this image. Try exporting it as PNG or JPEG.") from exc
        except RuntimeError as exc:
            raise ValueError("OCR could not finish. Try a smaller, clearer image.") from exc

    # Default: plain text / markdown
    return content_bytes.decode("utf-8", errors="ignore")


def parse_document(content_bytes: bytes, filename: str):
    text = _extract_text(content_bytes, filename)
    if not text.strip():
        raise ValueError("No text could be extracted from the file.")

    ext = filename.rsplit(".", 1)[-1].lower()
    char_splitter = RecursiveCharacterTextSplitter(chunk_size=800, chunk_overlap=100)

    if ext == "md":
        header_splitter = MarkdownHeaderTextSplitter(
            headers_to_split_on=[("#", "h1"), ("##", "h2"), ("###", "h3")],
            strip_headers=False,
        )
        docs = char_splitter.split_documents(header_splitter.split_text(text))
    else:
        docs = char_splitter.create_documents([text])

    for doc in docs:
        doc.metadata["source"] = filename
    return docs, text


def ingest_document(content_bytes: bytes, filename: str, user_id: str = "") -> tuple[int, str]:
    docs, text = parse_document(content_bytes, filename)
    add_documents(docs, user_id)
    return len(docs), text


def delete_document(filename: str, user_id: str = ""):
    delete_by_source(filename, user_id)


def _source_label(source_kind: str) -> str:
    return "GATE Library" if source_kind == "server" else "My Docs"


def _format_doc_context(matches: list[dict]) -> str:
    return "\n\n---\n\n".join(
        f"[{_source_label(str(m.get('source_kind') or 'local'))}: {m.get('source', 'unknown')}]\n{m.get('content', '')}"
        for m in matches
    )


def _source_names(matches: list[dict]) -> list[str]:
    sources: list[str] = []
    for match in matches:
        source = str(match.get("source") or "unknown")
        source_kind = str(match.get("source_kind") or "local")
        label = f"{_source_label(source_kind)}: {source}"
        if label not in sources:
            sources.append(label)
    return sources


def _normalize_filename_text(value: str) -> str:
    return " ".join(re.findall(r"[a-z0-9]+", value.lower()))


def _filename_matches_query(filename: str, query: str) -> bool:
    normalized_query = _normalize_filename_text(query)
    normalized_name = _normalize_filename_text(filename)
    stem = filename.rsplit(".", 1)[0]
    normalized_stem = _normalize_filename_text(stem)
    if not normalized_query or not normalized_name:
        return False
    if normalized_name in normalized_query or normalized_stem in normalized_query:
        return True
    stem_words = [word for word in normalized_stem.split() if len(word) > 2]
    return bool(stem_words) and all(word in normalized_query for word in stem_words)


def _named_document_matches(query: str, user_id: str, source_kind: str,
                            active_doc_names: set[str] | None = None) -> tuple[list[dict], set[str]]:
    try:
        filenames = firestore_service.list_documents(user_id)
    except Exception as exc:
        _log(f"Firestore document list failed for user={user_id[:8]}: {exc}")
        return [], set()

    if active_doc_names is not None:
        filenames = [name for name in filenames if name in active_doc_names]

    if len(filenames) == 1 and any(word in query.lower() for word in ("document", "file", "notes", "uploaded", "image", "photo", "screenshot")):
        matched_filenames = filenames
    else:
        matched_filenames = [name for name in filenames if _filename_matches_query(name, query)]

    images = {}
    if source_kind == "local":
        names = [name for name in filenames if name.rsplit(".", 1)[-1].lower() in IMAGE_EXTENSIONS]
        try:
            images = firestore_service.get_image_chunks(user_id, names)
        except Exception as exc:
            _log(f"Could not load image chunks: {type(exc).__name__}")

    matches: list[dict] = []
    for filename in matched_filenames[:3]:
        if filename in images:
            matches.append({"source": filename, "content": "\n\n".join(images[filename])[:12000],
                            "similarity": 1.0, "source_kind": source_kind})
            continue
        try:
            doc = firestore_service.get_document(user_id, filename)
        except Exception as exc:
            _log(f"Firestore document fetch failed for {filename}: {exc}")
            continue
        text = (doc or {}).get("text", "")
        if text.strip():
            matches.append({"source": filename, "content": text[:12000], "similarity": 1.0, "source_kind": source_kind})
    # Rank matching OCR passages across active images, even if the question omits the filename.
    terms = set(re.findall(r"\w+", query.casefold())) - {"what", "how", "the", "are", "is", "in", "a", "of", "to"}
    passages = []
    for name, chunks in images.items():
        if name in matched_filenames[:3]:
            continue
        for chunk in chunks:
            hits = len(terms.intersection(re.findall(r"\w+", chunk.casefold())))
            if hits:
                passages.append({"source": name, "content": chunk, "similarity": hits / len(terms),
                                 "source_kind": source_kind})
    matches.extend(sorted(passages, key=lambda row: row["similarity"], reverse=True)[:4])
    return matches, set(images)


def _merge_matches(primary: list[dict], secondary: list[dict]) -> list[dict]:
    merged = list(primary)
    seen = {(m.get("source_kind"), m.get("source"), m.get("content")) for m in merged}
    for match in secondary:
        key = (match.get("source_kind"), match.get("source"), match.get("content"))
        if key not in seen:
            merged.append(match)
            seen.add(key)
    return merged


def _search_docs_sync(query: str, user_id: str = "", knowledge_mode: str = "hybrid",
                      active_doc_names: list[str] | None = None) -> tuple[str, list[str]]:
    if active_doc_names == []:
        return "", []
    mode = knowledge_mode if knowledge_mode in {"server", "local", "hybrid"} else "hybrid"
    selection = None if active_doc_names is None else set(active_doc_names)
    named_matches: list[dict] = []
    image_names: set[str] = set()

    if mode in {"local", "hybrid"}:
        named_matches, image_names = _named_document_matches(query, user_id, "local", selection)
    if mode in {"server", "hybrid"}:
        shared, _ = _named_document_matches(query, GLOBAL_KNOWLEDGE_USER_ID, "server")
        named_matches = _merge_matches(named_matches, shared)

    if selection is not None:
        selection -= image_names
        if not selection and mode == "local":
            return _format_doc_context(named_matches), _source_names(named_matches)
        if not selection and mode == "hybrid":
            mode, selection = "server", None
    semantic_matches = search_document_matches(query, user_id=user_id, knowledge_mode=mode,
                                              active_doc_names=selection)
    matches = _merge_matches(named_matches, semantic_matches)
    return _format_doc_context(matches), _source_names(matches)


async def chat(message: str, user_id: str = "anonymous", knowledge_mode: str = "hybrid",
               active_doc_names: list[str] | None = None) -> dict:
    """RAG + tool-calling chat with per-user conversation history."""
    mode = knowledge_mode if knowledge_mode in {"server", "local", "hybrid"} else "hybrid"
    _log(f"USER [{user_id[:8]}] mode={mode}: {message}")

    general_only = active_doc_names == []
    # Previous answers can contain text from files that have since been deselected.
    if general_only:
        scope = ("general", frozenset())
    elif mode == "server":
        scope = ("server", None)
    else:
        scope = None if active_doc_names is None else (mode, frozenset(active_doc_names))
    previous_scope, history = _conversation_history.get(user_id, (scope, []))
    if previous_scope != scope:
        history = []
    _conversation_history[user_id] = (scope, history)

    from .concept_service import classify_intent_and_roadmap
    intent, roadmap = classify_intent_and_roadmap(message)

    doc_context, sources = _search_docs_sync(message, user_id=user_id, knowledge_mode=mode,
                                             active_doc_names=active_doc_names)
    _log(f"CONTEXT: {len(doc_context)} chars retrieved for user={user_id[:8]} mode={mode}")

    from .tools import get_weather, get_datetime, add_calendar_event, get_calendar_events, internet_search
    if general_only:
        action_tools = []
    elif mode == "local":
        action_tools = [get_datetime]
    else:
        action_tools = [get_weather, get_datetime, add_calendar_event, get_calendar_events, internet_search]
    tools_by_name = {t.name: t for t in action_tools}
    llm_plain = _get_llm()
    llm_with_tools = llm_plain.bind_tools(action_tools) if action_tools else llm_plain

    mode_instructions = {
        "server": "Knowledge mode: Knowledge Library. Use the centralized engineering & CS library as context. If insufficient, note what is missing.",
        "local": "Knowledge mode: My Docs. Use only user-provided workspace documents available on this device/account. Do not use internet search or server-library context.",
        "hybrid": "Knowledge mode: Comprehensive. Synthesize from both the knowledge repository and user documents, preferring the most relevant cited context.",
    }[mode]
    if general_only:
        mode_instructions = "Answer from your general knowledge. No documents or external tools are available."
    system_with_context = f"{SYSTEM_PROMPT}\n\n{mode_instructions}"

    if intent == "ACADEMIC_SUBJECT":
        system_with_context += (
            "\n\nTechnical / Computer Science Topic detected."
            "\nExplain the core idea and include examples, exam traps, practical trade-offs,"
            " or complexity only where they help answer the question."
        )
    else:
        system_with_context += (
            "\n\nConversational or general utility query."
            "\nRespond naturally, concisely, and helpfully."
        )

    if doc_context:
        system_with_context += f"\n\n--- Relevant retrieved study context ---\n{doc_context}\n---"

    messages = (
        [SystemMessage(content=system_with_context)]
        + history[-MAX_HISTORY_TURNS:]
        + [HumanMessage(content=message)]
    )

    reply = None
    total_tokens = 0
    executed_tools: list[dict] = []
    llm_error_detail = None
    try:
        for turn in range(5):
            response = await llm_with_tools.ainvoke(messages)
            messages.append(response)
            usage = getattr(response, "usage_metadata", None) or {}
            total_tokens += usage.get("total_tokens", 0)

            # Check if model returned clean text without requesting more tools
            raw_content = (response.content or "").strip()
            if not getattr(response, "tool_calls", []):
                if raw_content and not raw_content.startswith("<tool_call>") and "<function=" not in raw_content:
                    reply = raw_content
                    break

            for tc in getattr(response, "tool_calls", []):
                _log(f"TOOL CALL: {tc['name']}({tc['args']})")
                tool = tools_by_name.get(tc["name"])
                if tool:
                    try:
                        result = await tool.ainvoke(tc["args"])
                    except Exception as e:
                        result = f"Tool error: {e}"
                else:
                    result = f"Unknown tool: {tc['name']}"
                _log(f"TOOL RESULT: {str(result)[:300]}")
                messages.append(ToolMessage(content=str(result), tool_call_id=tc["id"]))
                executed_tools.append({"name": tc["name"], "result": str(result)})

            # If tools were already executed and the model is looping or raw XML was produced, break to synthesize
            if executed_tools and turn >= 1:
                break

        # If reply wasn't set cleanly or contained raw XML tool_call markup, synthesize using plain LLM
        if not reply or reply.startswith("<tool_call>") or "<function=" in reply:
            if executed_tools:
                tool_summary = "\n\n".join([f"[{et['name']}]: {et['result']}" for et in executed_tools])
                synth_messages = [
                    SystemMessage(
                        content="You are a helpful personal AI assistant. Answer the user's question clearly, concisely, and accurately using the retrieved tool information below. Do not output any XML or call any tools."
                    ),
                    HumanMessage(content=f"User question: {message}\n\nRetrieved tool information:\n{tool_summary}\n\nPlease provide a clear, direct answer.")
                ]
                try:
                    synth_resp = await llm_plain.ainvoke(synth_messages)
                    usage = getattr(synth_resp, "usage_metadata", None) or {}
                    total_tokens += usage.get("total_tokens", 0)
                    synth_content = (synth_resp.content or "").strip()
                    if synth_content and not synth_content.startswith("<tool_call>") and "<function=" not in synth_content:
                        reply = synth_content
                except Exception as synth_err:
                    _log(f"Synthesis error: {synth_err}")

    except Exception as e:
        _log(f"ERROR in primary LLM: {e}")
        llm_error_detail = str(e)
        # Fallback 1: Plain invocation with same LLM
        try:
            fallback = await llm_plain.ainvoke([
                SystemMessage(content="You are a helpful assistant. Answer directly and concisely. Do not call any tools."),
                HumanMessage(content=f"{system_with_context}\n\nUser question: {message}")
            ])
            usage = getattr(fallback, "usage_metadata", None) or {}
            total_tokens += usage.get("total_tokens", 0)
            reply = (fallback.content or "").strip()
        except Exception as fallback_e:
            _log(f"FALLBACK 1 ERROR: {fallback_e}")
            llm_error_detail = str(fallback_e)
            # Fallback 2: Try alternate provider if available
            try:
                alt_llm = _get_llm(prefer_fallback=True)
                alt_fallback = await alt_llm.ainvoke([
                    SystemMessage(content="You are a helpful assistant. Answer directly and concisely. Do not call any tools."),
                    HumanMessage(content=f"{system_with_context}\n\nUser question: {message}")
                ])
                usage = getattr(alt_fallback, "usage_metadata", None) or {}
                total_tokens += usage.get("total_tokens", 0)
                reply = (alt_fallback.content or "").strip()
            except Exception as alt_e:
                _log(f"FALLBACK 2 (ALT) ERROR: {alt_e}")
                llm_error_detail = str(alt_e)

    # Robust failsafes to guarantee user always gets a meaningful answer
    if not reply or reply.startswith("<tool_call>") or "<function=" in reply:
        # Failsafe A: Tool results if available
        if executed_tools:
            valid_results = [et["result"] for et in executed_tools if "Tool error" not in et["result"]]
            if valid_results:
                reply = "Here is what I found:\n\n" + "\n\n".join(valid_results)

        # Failsafe B: Syllabus taxonomy knowledge synthesis for academic concepts with verified curated data
        if (not reply or reply.startswith("<tool_call>") or "<function=" in reply) and roadmap:
            if roadmap.get("concept_key") != "dynamic_concept":
                title = roadmap.get("title", message)
                subject = roadmap.get("subject", "Computer Science")
                focus = roadmap.get("current_focus", {})
                trap = roadmap.get("exam_trap", "")
                adv = focus.get("advantages", "")
                drawback = focus.get("drawbacks", "")
                mech = focus.get("core_mechanism", "")
                cell = focus.get("cell_type", "")

                reply_parts = [
                    f"**Core Concept: {title}**\n**{title}** is an essential topic in **{subject}**."
                ]
                if mech:
                    reply_parts.append(f"- **Mechanism**: {mech}")
                if cell:
                    reply_parts.append(f"- **Classification**: {cell}")
                if adv or drawback:
                    reply_parts.append("\n**Key Principles & Architectural Trade-offs**")
                    if adv:
                        reply_parts.append(f"- **Advantage**: {adv}")
                    if drawback:
                        reply_parts.append(f"- **Trade-off**: {drawback}")
                if trap:
                    clean_trap = trap.replace("⚠️ Exam Trap:", "⚠️ Engineering Pitfall & Edge Case:")
                    reply_parts.append(f"\n{clean_trap}")
                reply = "\n".join(reply_parts)

    if not reply or reply.startswith("<tool_call>") or "<function=" in reply:
        if llm_error_detail and ("401" in llm_error_detail or "api key" in llm_error_detail.lower() or "authentication" in llm_error_detail.lower()):
            reply = (
                "⚠️ **LLM Authentication Notice**: The AI assistant could not connect to the cloud language model "
                "because the API key on the backend is invalid or missing. "
                "Please configure a valid `OPENROUTER_API_KEY` or `GROQ_API_KEY` in the server environment settings."
            )
        else:
            reply = "I apologize, but I could not retrieve that information right now. Please check server connectivity or try again."

    _log(f"REPLY: {reply[:300]}")
    _log("-" * 60)

    history.append(HumanMessage(content=message))
    history.append(AIMessage(content=reply))
    del history[:-MAX_HISTORY_TURNS]

    return {
        "reply": reply,
        "sources": sources,
        "tokens_used": total_tokens,
        "knowledge_mode": mode,
        "roadmap": roadmap,
    }


async def explain_pyq_question(question: dict) -> dict:
    """Explain a GATE PYQ answer via the LLM - single-turn, no RAG context, no tools."""
    options_text = ""
    if question.get("options"):
        options_text = "\n".join(f"{k}. {v}" for k, v in question["options"].items())

    given = question.get("given_answer")
    given_text = str(given) if given not in (None, "") else "Not attempted"

    prompt = f"""You are a GATE Computer Science tutor. Explain this question clearly and concisely for exam prep.

Question ({question.get('question_type')}{f", topic: {question['topic']}" if question.get('topic') else ""}):
{question['question']}

{options_text}

Correct answer: {question['correct_answer']}
Student's answer: {given_text}

Explain:
1. Why the correct answer is right - show the reasoning/working, not just the final answer.
2. If the student's answer is wrong, specifically why that option is incorrect.
Keep it focused and exam-oriented - no generic preamble."""

    if question.get("explanation"):
        prompt += f"\n\nExisting solution notes to build on:\n{question['explanation']}"

    response = await _get_llm().ainvoke([
        SystemMessage(content="You are a precise, exam-focused GATE CS tutor. Be concise and use step-by-step reasoning."),
        HumanMessage(content=prompt),
    ])
    usage = getattr(response, "usage_metadata", None) or {}
    text = response.content or "Sorry, I could not generate an explanation."
    return {"explanation": text, "tokens_used": usage.get("total_tokens", 0)}


def clear_history():
    _conversation_history.clear()


async def _doubt_response(messages: list):
    for provider, model in _configured_models():
        # A configured enterprise model can be valid but unavailable to this account.
        for candidate in dict.fromkeys((model, DEFAULT_MODELS[provider])):
            try:
                llm = _get_llm(config=(provider, candidate), max_tokens=2048)
                response = await llm.ainvoke(messages)
                if isinstance(response.content, str) and response.content.strip():
                    return response
            except Exception as exc:  # noqa: BLE001 - SDK error types vary between providers.
                status = getattr(exc, "status_code", None)
                code = getattr(exc, "code", None)
                _log(f"Doubt solver: {provider} failed ({type(exc).__name__}, status={status})")
                missing_model = status == 404 or code in {"model_not_found", "model_decommissioned"}
                if not missing_model and status in {400, 413, 422}:
                    raise
                if not missing_model:
                    break
    raise RuntimeError("No answer available from the configured models.")


async def solve_doubt(message: str, extracted_text: str = "", subject: str = "", topic: str = "") -> dict:
    """Single-turn GATE CS doubt solver with optional OCR text from an uploaded image/file."""
    context_bits = []
    if subject:
        context_bits.append(f"Subject: {subject}")
    if topic:
        context_bits.append(f"Topic: {topic}")
    if extracted_text.strip():
        context_bits.append(f"Text extracted from upload:\n{extracted_text.strip()[:6000]}")
    if message.strip():
        context_bits.append(f"Student doubt:\n{message.strip()}")

    prompt = "\n\n".join(context_bits) or "The student uploaded a doubt, but no readable text was provided."
    response = await _doubt_response([
        SystemMessage(content=(
            "You are a precise GATE Computer Science doubt-solving tutor. "
            "Answer in a structured way with: Concept, Step-by-step solution, Common mistake, "
            "Related topics, and Next practice suggestion. If OCR text is noisy, infer carefully and say what is unclear."
        )),
        HumanMessage(content=prompt),
    ])
    usage = getattr(response, "usage_metadata", None) or {}
    return {
        "answer": response.content.strip(),
        "extracted_text": extracted_text,
        "tokens_used": usage.get("total_tokens", 0),
    }

import os

from fastapi import APIRouter, Depends, File, HTTPException, UploadFile
from google.api_core.exceptions import AlreadyExists

from app.core import drive_sync, firestore_service
from app.core.auth import optional_verify_token, verify_admin_token, verify_token
from app.core.rag import (
    IMAGE_EXTENSIONS,
    _log,
    delete_document,
    ingest_document,
    parse_document,
)
from app.models import DocumentListResponse, DocumentUploadResponse

router = APIRouter(prefix="/documents", tags=["documents"])

SUPPORTED_EXTENSIONS = {"md", "txt", "pdf", "docx"} | IMAGE_EXTENSIONS


@router.post("/upload", response_model=DocumentUploadResponse)
def upload_document(
    file: UploadFile = File(...),
    user_id: str = Depends(verify_token),
):
    ext = file.filename.rsplit(".", 1)[-1].lower() if "." in file.filename else ""
    if ext not in SUPPORTED_EXTENSIONS:
        raise HTTPException(
            status_code=400,
            detail=f"Unsupported file type '.{ext}'. Supported: {', '.join(sorted(SUPPORTED_EXTENSIONS))}",
        )

    if "/" in file.filename or "\\" in file.filename or len(file.filename.encode("utf-8")) > 1500:
        raise HTTPException(status_code=400, detail="Use a shorter filename without path separators.")
    content_bytes = file.file.read(firestore_service.LIMIT_BYTES + 1)
    if not content_bytes:
        raise HTTPException(status_code=400, detail="File is empty.")

    # Quota check
    try:
        documents = firestore_service.list_document_details(user_id)
    except Exception as exc:
        raise HTTPException(503, "Document storage is unavailable. Please retry shortly.") from exc
    if any(doc["filename"] == file.filename for doc in documents):
        raise HTTPException(409, "This filename already exists. Rename the file or delete the existing copy.")
    used = sum(doc.get("size_bytes") or 0 for doc in documents)
    limit = firestore_service.LIMIT_BYTES
    if used + len(content_bytes) > limit:
        used_mb = used / (1024 * 1024)
        limit_mb = limit / (1024 * 1024)
        raise HTTPException(
            status_code=400,
            detail=f"Storage limit reached ({used_mb:.1f} MB used of {limit_mb:.0f} MB). "
                   "Contact admin to increase your limit.",
        )

    try:
        if ext in IMAGE_EXTENSIONS:
            # OCR and the user's searchable chunks share a single durable record.
            # Local images need no remote vector service or model download.
            docs, _ = parse_document(content_bytes, file.filename)
            chunks = len(docs)
            firestore_service.save_image_chunks(
                user_id, file.filename, len(content_bytes), [doc.page_content for doc in docs],
            )
        else:
            chunks, text = ingest_document(content_bytes, file.filename, user_id)
            firestore_service.add_document(user_id, file.filename, len(content_bytes), chunks, text)
    except AlreadyExists as exc:
        raise HTTPException(409, "This document already exists. Refresh your library.") from exc
    except ValueError as e:
        raise HTTPException(status_code=422, detail=str(e))
    except Exception as e:
        import traceback
        _log(f"INGEST ERROR [{file.filename}]: {traceback.format_exc()}")
        raise HTTPException(503, "Could not save and index this file. Check your library before retrying.") from e

    return DocumentUploadResponse(
        filename=file.filename,
        chunks_stored=chunks,
        message=f"'{file.filename}' uploaded successfully ({chunks} chunks).",
    )


@router.get("", response_model=DocumentListResponse)
def list_docs(require_auth: bool = False, user_id: str | None = Depends(optional_verify_token)):
    if not user_id:
        if require_auth:
            raise HTTPException(status_code=401, detail="Your sign-in could not be verified by the backend.")
        return DocumentListResponse(
            documents=[],
            used_bytes=0,
            limit_bytes=firestore_service.LIMIT_BYTES,
        )
    try:
        docs = firestore_service.list_document_details(user_id)
    except Exception as exc:
        raise HTTPException(503, "Document storage is unavailable. Please retry shortly.") from exc
    return DocumentListResponse(
        documents=[doc["filename"] for doc in docs],
        document_details=docs,
        used_bytes=sum(doc.get("size_bytes") or 0 for doc in docs),
        limit_bytes=firestore_service.LIMIT_BYTES,
    )


@router.delete("/{filename}")
def delete_doc(filename: str, user_id: str = Depends(verify_token)):
    doc = firestore_service.get_document(user_id, filename)
    if not doc or "ocr_chunks" not in doc:
        delete_document(filename, user_id)
    firestore_service.delete_document(user_id, filename)
    return {"message": f"'{filename}' deleted."}


@router.post("/drive-sync")
async def drive_sync_endpoint(_admin_uid: str = Depends(verify_admin_token)):
    """Admin-only: sync the shared Drive folder into the global knowledge base
    used as background context for every user's chat — never a per-user document."""
    folder_id = os.getenv("GOOGLE_DRIVE_FOLDER_ID", "").strip()
    if not folder_id:
        raise HTTPException(status_code=400, detail="GOOGLE_DRIVE_FOLDER_ID is not configured.")
    try:
        result = drive_sync.sync_folder(folder_id)
    except Exception as e:
        _log(f"DRIVE SYNC FAILED: {e}")
        raise HTTPException(status_code=500, detail=str(e))
    return result

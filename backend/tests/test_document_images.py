from io import BytesIO
from unittest.mock import MagicMock, Mock

import httpx
import pytesseract
import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient
from PIL import Image, ImageDraw

from app.core import firestore_service, rag, vectorstore
from app.routes import documents


@pytest.fixture
def library(monkeypatch):
    db = MagicMock()
    collection = db.collection.return_value.document.return_value.collection.return_value
    owner = db.collection.return_value.document.return_value
    db.collection.return_value.document.side_effect = lambda uid: owner if uid == "alice" else MagicMock()
    saved = {}
    monkeypatch.setattr(firestore_service, "get_db", lambda: db)
    monkeypatch.setattr(rag, "_log", Mock())
    monkeypatch.setattr(documents, "_log", Mock())
    monkeypatch.setattr(vectorstore, "_log", Mock())
    offline = Mock(side_effect=httpx.ConnectError("[Errno -2] Name or service not known"))
    monkeypatch.setattr(vectorstore, "get_vectorstore", offline)
    monkeypatch.setattr(rag, "add_documents", Mock(side_effect=AssertionError("unexpected vector write")))

    def reference(name):
        ref = MagicMock()
        ref.id = name
        ref.create.side_effect = lambda data, **kw: saved.update({name: data})
        ref.get.side_effect = lambda **kw: Mock(exists=name in saved, to_dict=lambda: saved.get(name))
        ref.delete.side_effect = lambda **kw: saved.pop(name)
        return ref

    collection.document.side_effect = reference
    collection.select.return_value.stream.side_effect = lambda **kw: [
        Mock(id=name, to_dict=lambda row=row: row) for name, row in saved.items()
    ]
    db.get_all.side_effect = lambda refs, **kw: [
        Mock(id=ref.id, to_dict=lambda name=ref.id: saved[name]) for ref in refs
    ]
    app = FastAPI()
    app.include_router(documents.router)
    app.dependency_overrides[documents.verify_token] = lambda: "alice"
    app.dependency_overrides[documents.optional_verify_token] = lambda: "alice"
    return TestClient(app), saved, offline, db


def image():
    data = BytesIO()
    sample = Image.new("RGB", (600, 100), "white")
    ImageDraw.Draw(sample).text((25, 30), "Binary trees", fill="black", font_size=32)
    sample.save(data, format="PNG")
    return {"file": ("trees.PNG", data.getvalue(), "image/png")}


def test_upload_reload_chat_and_delete_image_during_vector_outage(library, monkeypatch):
    client, saved, offline, db = library
    ocr = Mock(return_value="Binary trees have at most two children.")
    monkeypatch.setattr(pytesseract, "image_to_string", ocr)
    uploaded = client.post("/documents/upload", files=image())
    assert uploaded.status_code == 200, uploaded.text
    assert uploaded.json()["chunks_stored"] == 1
    assert ocr.call_args.kwargs["timeout"] == 18
    assert saved["trees.PNG"]["ocr_chunks"] == ["Binary trees have at most two children."]
    assert client.get("/documents").json()["documents"] == ["trees.PNG"]
    assert client.post("/documents/upload", files=image()).status_code == 409
    context, sources = rag._search_docs_sync("How many children?", "alice", "local", ["trees.PNG"])
    assert "two children" in context
    assert sources == ["My Docs: trees.PNG"]
    offline.assert_not_called()
    context, sources = rag._search_docs_sync("Explain trees.PNG", "alice", "hybrid", ["trees.PNG"])
    assert "two children" in context
    assert sources == ["My Docs: trees.PNG"]
    offline.assert_called_once()
    assert client.delete("/documents/trees.PNG").status_code == 200
    assert client.get("/documents").json()["documents"] == []
    assert any(call.args == ("alice",) for call in db.collection.return_value.document.call_args_list)
    assert rag._search_docs_sync("trees.PNG", "bob", "local", []) == ("", [])


def test_legacy_images_keep_vector_search_in_mixed_selection(monkeypatch):
    monkeypatch.setattr(firestore_service, "list_documents", lambda uid: ["old.jpg", "new.png", "ignored.png", "a.pdf"])
    fetch = Mock(return_value={"new.png": ["AVL trees use rotations"]})
    monkeypatch.setattr(firestore_service, "get_image_chunks", fetch)
    search = Mock(return_value=[{"source": "old.jpg", "source_kind": "local", "content": "legacy"}])
    monkeypatch.setattr(rag, "search_document_matches", search)
    context, _ = rag._search_docs_sync("Explain rotations", "alice", "local", ["old.jpg", "new.png", "a.pdf"])
    assert "legacy" in context and "AVL trees" in context
    fetch.assert_called_once_with("alice", ["old.jpg", "new.png"])
    assert search.call_args.kwargs["active_doc_names"] == {"old.jpg", "a.pdf"}


def test_storage_failure_and_timeout_can_retry_same_image(library, monkeypatch):
    client, saved, _, _ = library
    monkeypatch.setattr(pytesseract, "image_to_string", Mock(side_effect=[RuntimeError("timeout"), "Binary", "Binary"]))
    assert client.post("/documents/upload", files=image()).status_code == 422
    store = firestore_service.save_image_chunks
    monkeypatch.setattr(firestore_service, "save_image_chunks", Mock(side_effect=httpx.ConnectError("private detail")))
    failed = client.post("/documents/upload", files=image())
    assert failed.status_code == 503 and "private detail" not in failed.text
    assert not saved
    monkeypatch.setattr(firestore_service, "save_image_chunks", store)
    assert client.post("/documents/upload", files=image()).status_code == 200


def test_blank_corrupt_and_oversized_ocr_never_create_a_ready_document(library, monkeypatch):
    client, saved, _, _ = library
    monkeypatch.setattr(pytesseract, "image_to_string", Mock(return_value="   "))
    assert client.post("/documents/upload", files=image()).status_code == 422
    assert client.post("/documents/upload", files={"file": ("bad.png", b"invalid")}).status_code == 422
    with pytest.raises(ValueError):
        firestore_service.save_image_chunks("alice", "huge.png", 1024, ["界" * 330000])
    assert not saved

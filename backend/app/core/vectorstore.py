import json
import os
from datetime import datetime
from heapq import nlargest
from math import hypot
from pathlib import Path

import httpx
from langchain_core.embeddings import Embeddings
from supabase import create_client, Client, ClientOptions

_LOG_FILE = Path("./logs.txt")


def _log(msg: str):
    try:
        ts = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
        _LOG_FILE.open("a", encoding="utf-8").write(f"[{ts}] {msg}\n")
    except Exception:
        pass


# Embeddings

_fastembed_model = None


def _get_fastembed_model():
    global _fastembed_model
    if _fastembed_model is None:
        from fastembed import TextEmbedding
        _fastembed_model = TextEmbedding("BAAI/bge-small-en-v1.5")
    return _fastembed_model


class _FastEmbedWrapper(Embeddings):
    def embed_documents(self, texts: list[str]) -> list[list[float]]:
        return [e.tolist() for e in _get_fastembed_model().embed(texts)]

    def embed_query(self, text: str) -> list[float]:
        return list(_get_fastembed_model().embed([text]))[0].tolist()


_embeddings: _FastEmbedWrapper | None = None


def get_embeddings() -> _FastEmbedWrapper:
    global _embeddings
    if _embeddings is None:
        _embeddings = _FastEmbedWrapper()
        _embeddings.embed_query("warm up")
        _log("Embeddings loaded (BAAI/bge-small-en-v1.5)")
    return _embeddings


# Vector store (Supabase / pgvector)

TABLE = "document_chunks"
GLOBAL_KNOWLEDGE_USER_ID = "global-knowledge-base"
_supabase: Client | None = None


def get_vectorstore() -> Client:
    """Returns the Supabase client (kept as get_vectorstore for call-site compatibility)."""
    global _supabase
    if _supabase is None:
        url = os.getenv("SUPABASE_URL", "").strip()
        key = os.getenv("SUPABASE_SERVICE_KEY", "").strip()
        if not url or not key:
            raise RuntimeError("SUPABASE_URL and SUPABASE_SERVICE_KEY must be set.")
        # verify=False: corporate network SSL inspection intermittently breaks
        # certificate validation for outbound HTTPS (same reason rag.py disables
        # it for the Groq/weather HTTP clients).
        options = ClientOptions(httpx_client=httpx.Client(verify=False))
        _supabase = create_client(url, key, options=options)
        _log("Supabase client initialised")
    return _supabase


def add_documents(docs, user_id: str = ""):
    client = get_vectorstore()
    embeddings = get_embeddings().embed_documents([d.page_content for d in docs])
    rows = [
        {
            "user_id": user_id,
            "source": doc.metadata.get("source", "unknown"),
            "content": doc.page_content,
            "embedding": embedding,
        }
        for doc, embedding in zip(docs, embeddings)
    ]
    client.table(TABLE).insert(rows).execute()
    _log(f"Supabase: added {len(rows)} chunks for user={user_id[:8]}")


def _selected_document_matches(client: Client, embedding: list[float], user_id: str, names: set[str], k: int) -> list[dict]:
    query_norm = hypot(*embedding)

    def scored_chunks():
        for filename in names:
            last_id = 0
            while True:
                rows = (
                    client.table(TABLE).select("id,source,content,embedding")
                    .eq("user_id", user_id).eq("source", filename)
                    .gt("id", last_id).order("id").limit(200).execute().data
                )
                if not rows:
                    break
                for row in rows:
                    vector = row.pop("embedding")
                    if isinstance(vector, str):
                        vector = json.loads(vector)
                    norm = query_norm * hypot(*vector)
                    row["similarity"] = sum(a * b for a, b in zip(vector, embedding)) / norm if norm else 0.0
                    row["source_kind"] = "local"
                    yield row
                last_id = rows[-1]["id"]

    return nlargest(k, scored_chunks(), key=lambda row: row["similarity"])


def search_document_matches(query: str, user_id: str = "", k: int = 4, knowledge_mode: str = "hybrid",
                            active_doc_names: set[str] | None = None) -> list[dict]:
    try:
        if active_doc_names is not None and not active_doc_names:
            return []
        client = get_vectorstore()
        query_embedding = get_embeddings().embed_query(query)
        mode = knowledge_mode if knowledge_mode in {"server", "local", "hybrid"} else "hybrid"
        selected = []
        if active_doc_names is not None and mode != "server":
            selected = _selected_document_matches(client, query_embedding, user_id, active_doc_names, k)
            if mode == "local":
                return selected
            mode = "server"
        resp = client.rpc(
            "match_document_chunks",
            {
                "query_embedding": query_embedding,
                "match_user_id": user_id,
                "match_count": k,
                "source_mode": mode,
            },
        ).execute()
        matches = resp.data or []
        if selected:
            matches = nlargest(k, selected + matches, key=lambda row: row["similarity"])

        if not matches:
            _log(f"RAG: 0 matches for user={user_id[:8]}")
            return []

        _log(f"RAG: {len(matches)} chunks retrieved for user={user_id[:8]}")
        return matches
    except Exception as exc:
        _log(f"RAG ERROR in search_documents: {exc}")
        return []


def search_documents(query: str, user_id: str = "", k: int = 4, knowledge_mode: str = "hybrid") -> str:
    matches = search_document_matches(query, user_id=user_id, k=k, knowledge_mode=knowledge_mode)
    if not matches:
        return ""
    return "\n\n---\n\n".join(
        f"[{m.get('source', 'unknown')}]\n{m.get('content', '')}" for m in matches
    )


def delete_by_source(filename: str, user_id: str = ""):
    client = get_vectorstore()
    query = client.table(TABLE).delete().eq("source", filename)
    if user_id:
        query = query.eq("user_id", user_id)
    query.execute()
    _log(f"Supabase: deleted chunks for source={filename} user={user_id[:8]}")


def reset_vectorstore():
    global _supabase
    _supabase = None

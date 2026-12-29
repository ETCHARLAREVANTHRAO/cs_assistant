import httpx
import os

# Clean invalid/inaccessible SSLKEYLOGFILE if present to avoid SSL context crashes
if "SSLKEYLOGFILE" in os.environ:
    try:
        with open(os.environ["SSLKEYLOGFILE"], "a"):
            pass
    except Exception:
        os.environ.pop("SSLKEYLOGFILE", None)

from contextlib import asynccontextmanager
from fastapi import FastAPI, Request, Response, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from fastapi.staticfiles import StaticFiles
from dotenv import load_dotenv, find_dotenv
from google.api_core.exceptions import ResourceExhausted

load_dotenv(find_dotenv(usecwd=True))

from app.routes import (
    billing,
    metrics,
    chat,
    documents,
    weather,
    usage,
    pyq,
    learning,
    doubts,
    planner,
    resources,
    complete,
    feed,
    messages,
    admin_content,
    admin_dashboard,
    local_chat,
    notifications,
    research,
    resume,
    interview,
    flashcards,
    predictor,
    battle,
    automata,
    knowledge_graph,
    code_sandbox,
    audio_study,
    notes_scanner,
    github_analyzer,
    technology_workbench,
)


import asyncio


async def _background_warmup():
    """Warm up heavy ONNX embeddings and Supabase in the background without blocking server startup."""
    try:
        from app.core.rag import _log
        from app.core.vectorstore import get_embeddings, get_vectorstore
        loop = asyncio.get_running_loop()
        await loop.run_in_executor(None, get_embeddings)
        await loop.run_in_executor(None, get_vectorstore)
        _log("Background warmup completed successfully")
    except Exception as exc:
        try:
            from app.core.rag import _log
            _log(f"Startup background warmup skipped: {exc}")
        except Exception:
            pass


@asynccontextmanager
async def lifespan(_: FastAPI):
    warmup_task = asyncio.create_task(_background_warmup())
    yield
    if not warmup_task.done():
        warmup_task.cancel()


app = FastAPI(title="my_assistant API", version="1.0.0", lifespan=lifespan)


@app.exception_handler(ResourceExhausted)
async def database_quota_exceeded(_request: Request, _error: ResourceExhausted):
    return JSONResponse(
        status_code=503,
        content={"detail": "The database is temporarily unavailable because its usage limit was reached. Please try again later."},
        headers={"Retry-After": "300"},
    )


app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "https://mycsassistant.in",
        "https://www.mycsassistant.in",
        "https://api.mycsassistant.in",
        "https://my-assistant-mobile.vercel.app",
        "https://my-assistant-mobile.pages.dev",
        "https://20701fbc.my-assistant-mobile.pages.dev",
        "http://localhost:8081",
        "http://localhost:19006",
        "http://localhost:3000",
        "http://localhost:8000",
        "http://localhost:5173",
        "http://127.0.0.1:3000",
        "http://127.0.0.1:5173",
        "http://127.0.0.1:8000",
    ],
    allow_origin_regex=r"^https://([a-zA-Z0-9-]+\.)*(mycsassistant\.in|pages\.dev|vercel\.app)(:\d+)?$",
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Register all API routers under root (''), '/api', and '/backend' prefixes
# to ensure zero 404s regardless of proxy routing or client base URL configuration.
_api_routers = [
    billing.router,
    metrics.router,
    chat.router,
    documents.router,
    weather.router,
    usage.router,
    pyq.router,
    learning.router,
    doubts.router,
    planner.router,
    resources.router,
    complete.router,
    feed.router,
    messages.router,
    admin_content.router,
    admin_dashboard.router,
    local_chat.router,
    notifications.router,
    research.router,
    resume.router,
    interview.router,
    flashcards.router,
    predictor.router,
    battle.router,
    automata.router,
    knowledge_graph.router,
    code_sandbox.router,
    audio_study.router,
    notes_scanner.router,
    github_analyzer.router,
    technology_workbench.router,
]

from app.knowledge_hub.api import router as knowledge_hub_router

app.include_router(knowledge_hub_router)

for router in _api_routers:
    app.include_router(router)
    app.include_router(router, prefix="/api")
    app.include_router(router, prefix="/backend")

_pyq_assets_dir = os.path.join(os.path.dirname(__file__), "data", "gate_pyqs")
if os.path.exists(_pyq_assets_dir):
    app.mount("/pyq-assets", StaticFiles(directory=_pyq_assets_dir), name="pyq-assets")
    app.mount("/api/pyq-assets", StaticFiles(directory=_pyq_assets_dir), name="api-pyq-assets")
    app.mount("/backend/pyq-assets", StaticFiles(directory=_pyq_assets_dir), name="backend-pyq-assets")


@app.get("/")
@app.head("/")
@app.get("/api")
@app.head("/api")
@app.get("/backend")
@app.head("/backend")
async def root():
    return {
        "status": "ok",
        "service": "my_assistant API",
        "version": "1.0.0",
        "docs": "/docs",
        "health": "/health",
    }


@app.get("/health")
@app.head("/health")
@app.get("/api/health")
@app.head("/api/health")
@app.get("/backend/health")
@app.head("/backend/health")
async def health():
    return {"status": "ok"}


@app.get("/favicon.ico")
@app.head("/favicon.ico")
async def favicon():
    return Response(content=b"", media_type="image/x-icon")


@app.get("/robots.txt")
async def robots():
    return Response(content="User-agent: *\nAllow: /\n", media_type="text/plain")


@app.get("/login")
@app.head("/login")
@app.get("/auth/login")
@app.head("/auth/login")
@app.get("/api/login")
@app.get("/backend/login")
@app.get("/api/auth/login")
@app.get("/backend/auth/login")
@app.get("/user/login")
async def login_get():
    return {
        "status": "ok",
        "message": "Authentication is client-side via Firebase Auth. To sign in, open https://mycsassistant.in/login or POST {'email': '...', 'password': '...'}.",
        "login_url": "https://mycsassistant.in/login",
    }


@app.post("/login")
@app.post("/auth/login")
@app.post("/api/login")
@app.post("/backend/login")
@app.post("/api/auth/login")
@app.post("/backend/auth/login")
@app.post("/token")
@app.post("/auth/token")
@app.post("/user/login")
async def login_post(body: dict | None = None):
    # If client passed email and password, authenticate with Firebase Auth REST API
    if body and "email" in body and "password" in body:
        api_key = os.getenv("FIREBASE_WEB_API_KEY") or os.getenv("VITE_FIREBASE_API_KEY") or "AIzaSyBNmRsap9D-4OHvpeluY33WA0YgnzKNxEg"
        url = f"https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key={api_key}"
        try:
            async with httpx.AsyncClient(timeout=10) as client:
                resp = await client.post(url, json={
                    "email": body["email"].strip(),
                    "password": body["password"],
                    "returnSecureToken": True,
                })
                if resp.status_code == 200:
                    data = resp.json()
                    id_token = data.get("idToken")
                    return {
                        "access_token": id_token,
                        "token_type": "bearer",
                        "idToken": id_token,
                        "refreshToken": data.get("refreshToken"),
                        "expiresIn": data.get("expiresIn"),
                        "localId": data.get("localId"),
                        "email": data.get("email"),
                    }
                else:
                    err_data = resp.json().get("error", {})
                    msg = err_data.get("message", "Invalid credentials")
                    raise HTTPException(status_code=401, detail=msg)
        except HTTPException:
            raise
        except Exception as e:
            raise HTTPException(status_code=500, detail=f"Authentication service error: {e}")

    return {
        "status": "ok",
        "message": "Authentication is client-side via Firebase Auth. To sign in, open https://mycsassistant.in/login or POST {'email': '...', 'password': '...'}.",
        "login_url": "https://mycsassistant.in/login",
    }


@app.get("/chat")
async def chat_get_info():
    return {"detail": "Chat endpoint is active. Use HTTP POST with JSON body {'message': '...', 'session_id': '...'}"}


@app.get("/doubts/solve")
async def doubts_get_info():
    return {"detail": "Doubts endpoint is active. Use HTTP POST with form data 'message' and optional 'file'"}

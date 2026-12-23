"""FastAPI application entry point for MyNotebookLM."""

import sys
import os
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
if ROOT not in sys.path:
    sys.path.insert(0, ROOT)

from app.config.settings import settings
from app.api.routes import auth, chat, upload, health
from app.database import init_db
from core.utils.logger import get_logger

log = get_logger("main")

app = FastAPI(
    title="MyNotebookLM API",
    description="Subscription-based AI learning backend with FastAPI",
    version="0.2.0",
)

# CORS for the TypeScript frontend
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # tighten in production
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Register routes
app.include_router(auth.router)
app.include_router(chat.router)
app.include_router(upload.router)
app.include_router(health.router)


@app.on_event("startup")
def on_startup():
    init_db()
    log.info("MyNotebookLM API started")


@app.get("/", tags=["root"])
def root():
    return {
        "app": "MyNotebookLM",
        "version": "0.2.0",
        "docs": "/docs",
        "health": "/health",
    }


@app.exception_handler(Exception)
async def global_exception_handler(request, exc):
    log.error(f"Unhandled error: {exc}")
    return JSONResponse(
        status_code=500,
        content={"error": "internal_server_error", "detail": str(exc)},
    )

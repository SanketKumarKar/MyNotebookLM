"""Upload route — tier-aware document ingestion."""

import os
import tempfile
from typing import List, Optional
from fastapi import APIRouter, HTTPException, Depends, Header, UploadFile, File, Form
from fastapi.responses import JSONResponse

from app.models.schemas import UploadResponse
from app.services.ingestion import ingest_documents
from app.services.subscription import get_tier, is_pro, can_use_graph
from app.database import list_documents
from app.config.settings import settings
from core.utils.logger import get_logger

log = get_logger("upload_route")

router = APIRouter(prefix="/upload", tags=["upload"])


def _get_user_id(authorization: Optional[str] = Header(None)) -> str:
    if not authorization or not authorization.startswith("Bearer "):
        return "default_user"
    return authorization.replace("Bearer ", "")


from typing import Optional  # noqa: E402


@router.post("", response_model=UploadResponse)
async def upload(
    files: List[UploadFile] = File(...),
    user_id: str = Form(default="default_user"),
    authorization: Optional[str] = Header(default=None),
):
    """Upload and ingest documents with tier-aware chunking."""
    actual_user = user_id or _get_user_id(authorization)

    # Enforce basic tier document cap
    tier = get_tier(actual_user)
    existing_count = len(list_documents(actual_user))
    if not is_pro(actual_user) and (existing_count + len(files)) > settings.basic_max_documents:
        raise HTTPException(
            status_code=403,
            detail=(
                f"Basic tier limited to {settings.basic_max_documents} documents. "
                f"You have {existing_count}. Upgrade to Pro for unlimited documents and Neo4j graph memory."
            ),
        )

    # Read file bytes
    uploaded_files: List[tuple] = []
    for f in files:
        content = await f.read()
        uploaded_files.append((f.filename, content))

    try:
        stats = ingest_documents(
            uploaded_files=uploaded_files,
            user_id=actual_user,
        )
        return UploadResponse(**stats)
    except Exception as e:
        log.error(f"Upload error: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/documents")
def list_user_documents(user_id: str = Depends(_get_user_id)):
    return list_documents(user_id)

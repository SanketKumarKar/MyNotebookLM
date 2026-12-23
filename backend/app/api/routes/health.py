"""Health check route."""

from fastapi import APIRouter
from app.models.schemas import HealthResponse

router = APIRouter(prefix="/health", tags=["health"])


@router.get("", response_model=HealthResponse)
def health():
    return HealthResponse(
        status="ok",
        services={
            "api": "up",
        },
    )

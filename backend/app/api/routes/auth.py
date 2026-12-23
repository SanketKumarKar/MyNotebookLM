"""Authentication and subscription routes."""

from fastapi import APIRouter, HTTPException, Depends, Header
from typing import Optional

from app.models.schemas import (
    UserCreate, UserResponse, Token, LoginRequest,
    SubscriptionStatus, SettingsUpdate, ErrorResponse,
)
from app.services import auth as auth_service
from app.services.subscription import get_status, is_pro

router = APIRouter(prefix="/auth", tags=["auth"])


def _get_user_id(authorization: Optional[str] = Header(None)) -> str:
    """Extract user_id from a simple Bearer token (the token IS the user_id for simplicity)."""
    if not authorization or not authorization.startswith("Bearer "):
        return "default_user"
    return authorization.replace("Bearer ", "")


@router.post("/register", response_model=UserResponse)
def register(user_data: UserCreate):
    try:
        return auth_service.register_user(user_data)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))


@router.post("/login", response_model=Token)
def login(login: LoginRequest):
    user = auth_service.authenticate_user(login.user_id, login.password)
    if not user:
        raise HTTPException(status_code=401, detail="Invalid credentials")
    return Token(access_token=user.user_id, token_type="bearer", user=user)


@router.get("/me", response_model=UserResponse)
def me(user_id: str = Depends(_get_user_id)):
    user = auth_service.get_current_user(user_id)
    if not user:
        # Auto-create a default basic user
        return auth_service.register_user(
            UserCreate(user_id=user_id, tier="basic", password="")
        )
    return user


@router.post("/upgrade-pro", response_model=UserResponse)
def upgrade_pro(user_id: str = Depends(_get_user_id)):
    try:
        return auth_service.upgrade_to_pro(user_id)
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/subscription", response_model=SubscriptionStatus)
def subscription(user_id: str = Depends(_get_user_id)):
    status = get_status(user_id)
    return SubscriptionStatus(
        tier=status["tier"],
        is_pro=status["is_pro"],
        document_count=status["document_count"],
        max_documents=status["max_documents"],
        can_use_graph=status["can_use_graph"],
        can_use_mem0=status["can_use_mem0"],
        features=status["features"],
    )


@router.post("/settings", response_model=dict)
def save_settings(payload: SettingsUpdate, user_id: str = Depends(_get_user_id)):
    """Stub for the settings page (API keys) — to be implemented in the next phase."""
    # Persist to DB or env in a later phase. For now, acknowledge.
    return {
        "status": "ok",
        "message": "Settings endpoint ready — API key storage to be wired in the settings phase.",
        "user_id": user_id,
        "received_keys": {
            k: bool(v) for k, v in payload.model_dump(exclude={"user_id"}).items() if v
        },
    }

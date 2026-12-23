"""Pydantic schemas for API request/response bodies."""

from datetime import datetime
from enum import Enum
from typing import Any, Optional
from pydantic import BaseModel, Field


class SubscriptionTier(str, Enum):
    BASIC = "basic"
    PRO = "pro"


class UserBase(BaseModel):
    user_id: str
    email: Optional[str] = None
    tier: SubscriptionTier = SubscriptionTier.BASIC


class UserCreate(UserBase):
    password: str


class UserResponse(UserBase):
    created_at: datetime
    document_count: int = 0
    is_pro: bool = False

    class Config:
        from_attributes = True


class Token(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserResponse


class LoginRequest(BaseModel):
    user_id: str
    password: str


class SubscriptionStatus(BaseModel):
    tier: SubscriptionTier
    is_pro: bool
    document_count: int
    max_documents: int
    can_use_graph: bool
    can_use_mem0: bool
    features: list[str]


class ChatRequest(BaseModel):
    query: str
    user_id: str = "default_user"
    subject_filter: Optional[str] = None
    chat_history: list[dict] = Field(default_factory=list)


class ChatResponse(BaseModel):
    answer: str
    sources: list[dict] = Field(default_factory=list)
    intent: str = "question"
    graph_used: bool = False


class UploadRequest(BaseModel):
    user_id: str = "default_user"


class UploadResponse(BaseModel):
    files_processed: int
    chunks_created: int
    concepts_extracted: int
    relationships_created: int
    vectors_stored: int
    tier: SubscriptionTier
    graph_enabled: bool


class HealthResponse(BaseModel):
    status: str
    services: dict[str, str]


class ErrorResponse(BaseModel):
    error: str
    detail: Optional[str] = None


class SettingsUpdate(BaseModel):
    """Stub for the settings page (API keys) to be implemented later."""
    user_id: str
    openai_api_key: Optional[str] = None
    anthropic_api_key: Optional[str] = None
    mistral_api_key: Optional[str] = None
    neo4j_uri: Optional[str] = None
    neo4j_username: Optional[str] = None
    neo4j_password: Optional[str] = None

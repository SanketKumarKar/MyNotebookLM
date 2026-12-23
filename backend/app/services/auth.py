"""Simple authentication service — user registration, login, tier management."""

import hashlib
import os
import secrets
from typing import Optional

from app.database import (
    get_user,
    create_user,
    user_response,
    set_tier,
    subscription_status,
)
from app.models.schemas import SubscriptionTier, UserCreate, UserResponse, Token


def _hash_password(password: str, salt: Optional[str] = None) -> tuple[str, str]:
    if salt is None:
        salt = secrets.token_hex(16)
    pw_hash = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt.encode("utf-8"), 100_000)
    return pw_hash.hex(), salt


def _verify_password(password: str, pw_hash: str, salt: str) -> bool:
    check, _ = _hash_password(password, salt)
    return check == pw_hash


def register_user(user_data: UserCreate) -> UserResponse:
    """Register a new user. Defaults to BASIC tier."""
    existing = get_user(user_data.user_id)
    if existing:
        raise ValueError(f"User '{user_data.user_id}' already exists")

    pw_hash, salt = _hash_password(user_data.password)
    # Store salt alongside hash — we keep it simple by appending salt to hash field.
    # In the DB we only have password_hash; store as "hash:salt".
    stored = f"{pw_hash}:{salt}"
    create_user(user_data.user_id, user_data.email, user_data.tier, stored)
    return user_response(user_data.user_id)  # type: ignore[return-value]


def authenticate_user(user_id: str, password: str) -> Optional[UserResponse]:
    """Verify credentials and return the user if valid."""
    row = get_user(user_id)
    if not row:
        return None
    stored = row["password_hash"] or ""
    if ":" not in stored:
        return None
    pw_hash, salt = stored.split(":", 1)
    if not _verify_password(password, pw_hash, salt):
        return None
    return user_response(user_id)  # type: ignore[return-value]


def upgrade_to_pro(user_id: str) -> UserResponse:
    """Upgrade a user to PRO tier."""
    set_tier(user_id, SubscriptionTier.PRO)
    return user_response(user_id)  # type: ignore[return-value]


def get_current_user(user_id: str) -> Optional[UserResponse]:
    return user_response(user_id)


def get_subscription_status(user_id: str) -> dict:
    return subscription_status(user_id)

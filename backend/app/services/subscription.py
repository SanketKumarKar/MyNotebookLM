"""Subscription tier logic — decides which retrieval/ingestion path to use."""

from app.config.settings import settings
from app.database import subscription_status, user_response, get_user
from app.models.schemas import SubscriptionTier


def get_tier(user_id: str) -> SubscriptionTier:
    """Return the subscription tier for a user (defaults to basic)."""
    row = get_user(user_id)
    if not row:
        return SubscriptionTier.BASIC
    return SubscriptionTier(row["tier"])


def is_pro(user_id: str) -> bool:
    return get_tier(user_id) == SubscriptionTier.PRO


def can_use_graph(user_id: str) -> bool:
    """Neo4j graph memory is a Pro-only feature."""
    return is_pro(user_id)


def can_use_mem0(user_id: str) -> bool:
    """Mem0 personal memory is a Pro-only feature."""
    return is_pro(user_id)


def should_use_semantic_chunking(user_id: str, current_doc_count: int) -> bool:
    """
    Basic users: semantic chunking only for the first `basic_max_documents` docs.
    After that, fall back to recursive chunking (faster, cheaper).
    Pro users: always semantic chunking.
    """
    tier = get_tier(user_id)
    if tier == SubscriptionTier.PRO:
        return True
    return current_doc_count < settings.basic_max_documents


def get_chunk_strategy(user_id: str, current_doc_count: int) -> str:
    """
    Return 'semantic' or 'recursive' based on tier and document count.
    """
    if should_use_semantic_chunking(user_id, current_doc_count):
        return "semantic"
    return "recursive"


def get_status(user_id: str) -> dict:
    return subscription_status(user_id)

"""Simple SQLite database for users, subscriptions, and document tracking."""

import sqlite3
import os
import json
from datetime import datetime
from typing import Optional, Dict, Any, List

from app.config.settings import settings
from app.models.schemas import SubscriptionTier, UserResponse


DB_PATH = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "data", "app.db")


def _get_conn() -> sqlite3.Connection:
    os.makedirs(os.path.dirname(DB_PATH), exist_ok=True)
    conn = sqlite3.connect(DB_PATH, timeout=30)
    conn.execute("PRAGMA busy_timeout = 30000")
    conn.row_factory = sqlite3.Row
    return conn


def init_db() -> None:
    """Create tables on startup."""
    conn = _get_conn()
    try:
        # WAL lets readers continue while uploads update document records.
        conn.execute("PRAGMA journal_mode = WAL")
        conn.executescript(
            """
            CREATE TABLE IF NOT EXISTS users (
                user_id TEXT PRIMARY KEY,
                email TEXT,
                tier TEXT NOT NULL DEFAULT 'basic',
                password_hash TEXT,
                created_at TEXT NOT NULL,
                document_count INTEGER NOT NULL DEFAULT 0
            );
            CREATE TABLE IF NOT EXISTS documents (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id TEXT NOT NULL,
                filename TEXT NOT NULL,
                uploaded_at TEXT NOT NULL,
                chunk_count INTEGER NOT NULL DEFAULT 0,
                FOREIGN KEY (user_id) REFERENCES users(user_id)
            );
            CREATE INDEX IF NOT EXISTS idx_documents_user ON documents(user_id);
            """
        )
        conn.commit()
    finally:
        conn.close()


def get_user(user_id: str) -> Optional[Dict[str, Any]]:
    conn = _get_conn()
    try:
        cur = conn.execute("SELECT * FROM users WHERE user_id = ?", (user_id,))
        row = cur.fetchone()
        return dict(row) if row else None
    finally:
        conn.close()


def create_user(user_id: str, email: Optional[str], tier: SubscriptionTier, password_hash: str) -> Dict[str, Any]:
    conn = _get_conn()
    try:
        conn.execute(
            """
            INSERT INTO users (user_id, email, tier, password_hash, created_at, document_count)
            VALUES (?, ?, ?, ?, ?, 0)
            """,
            (user_id, email, tier.value, password_hash, datetime.utcnow().isoformat()),
        )
        conn.commit()
        return get_user(user_id)  # type: ignore[return-value]
    finally:
        conn.close()


def increment_document_count(user_id: str, count: int = 1) -> None:
    conn = _get_conn()
    try:
        conn.execute(
            "UPDATE users SET document_count = document_count + ? WHERE user_id = ?",
            (count, user_id),
        )
        conn.commit()
    finally:
        conn.close()


def set_tier(user_id: str, tier: SubscriptionTier) -> None:
    conn = _get_conn()
    try:
        conn.execute("UPDATE users SET tier = ? WHERE user_id = ?", (tier.value, user_id))
        conn.commit()
    finally:
        conn.close()


def user_response(user_id: str) -> Optional[UserResponse]:
    row = get_user(user_id)
    if not row:
        return None
    return UserResponse(
        user_id=row["user_id"],
        email=row["email"],
        tier=SubscriptionTier(row["tier"]),
        created_at=row["created_at"],
        document_count=row["document_count"],
        is_pro=row["tier"] == SubscriptionTier.PRO.value,
    )


def subscription_status(user_id: str) -> Dict[str, Any]:
    row = get_user(user_id)
    if not row:
        return {
            "tier": SubscriptionTier.BASIC.value,
            "is_pro": False,
            "document_count": 0,
            "max_documents": settings.basic_max_documents,
            "can_use_graph": False,
            "can_use_mem0": False,
            "features": ["semantic_chunking", "recursive_chunking", "vector_search", "bm25"],
        }
    is_pro = row["tier"] == SubscriptionTier.PRO.value
    features = ["semantic_chunking", "recursive_chunking", "vector_search", "bm25"]
    if is_pro:
        features += ["neo4j_graph", "graph_traversal", "mem0_memory", "hybrid_retrieval"]
    return {
        "tier": row["tier"],
        "is_pro": is_pro,
        "document_count": row["document_count"],
        "max_documents": settings.basic_max_documents,
        "can_use_graph": is_pro,
        "can_use_mem0": is_pro,
        "features": features,
    }


def record_document(user_id: str, filename: str, chunk_count: int) -> None:
    conn = _get_conn()
    try:
        conn.execute(
            """
            INSERT INTO documents (user_id, filename, uploaded_at, chunk_count)
            VALUES (?, ?, ?, ?)
            """,
            (user_id, filename, datetime.utcnow().isoformat(), chunk_count),
        )
        conn.execute(
            "UPDATE users SET document_count = document_count + 1 WHERE user_id = ?",
            (user_id,),
        )
        conn.commit()
    finally:
        conn.close()


def list_documents(user_id: str) -> List[Dict[str, Any]]:
    conn = _get_conn()
    try:
        cur = conn.execute(
            "SELECT * FROM documents WHERE user_id = ? ORDER BY uploaded_at DESC",
            (user_id,),
        )
        return [dict(r) for r in cur.fetchall()]
    finally:
        conn.close()

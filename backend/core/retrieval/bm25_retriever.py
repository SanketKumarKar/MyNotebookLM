
"""BM25Okapi keyword search built from Qdrant-stored documents.

Features:
- Fetch documents from Qdrant using scroll.
- Build BM25 index.
- Persist index using Pickle.
- Load existing index on application startup.
- Rebuild and save after every ingestion.
"""

import os
import re
import pickle

from pathlib import Path
from threading import RLock

from rank_bm25 import BM25Okapi
from langchain_core.documents import Document
from qdrant_client import QdrantClient

from core.config.settings import settings
from core.utils.logger import get_logger


log = get_logger("bm25_retriever")

client = QdrantClient(
    url=settings.qdrant_url,
    api_key=settings.qdrant_api_key or None,
)



# --------------------------------------------------
# Paths and Settings
# --------------------------------------------------

BM25_INDEX_PATH = Path("storage/bm25_index.pkl")

BATCH_SIZE = 100

# Module-level index state
_bm25_index: BM25Okapi | None = None
_bm25_docs: list[Document] = []

# Prevent simultaneous index operations
_index_lock = RLock()


# --------------------------------------------------
# Tokenization
# --------------------------------------------------

def _tokenize(text: str) -> list[str]:
    """Convert text into lowercase alphanumeric tokens."""

    return re.sub(
        r"[^a-zA-Z0-9\s]",
        "",
        text.lower()
    ).split()


# --------------------------------------------------
# Save BM25 Index
# --------------------------------------------------

def save_bm25_index():
    """Persist BM25 index and documents to disk."""

    if _bm25_index is None:
        log.warning("No BM25 index available to save")
        return

    BM25_INDEX_PATH.parent.mkdir(
        parents=True,
        exist_ok=True
    )

    temp_path = BM25_INDEX_PATH.with_suffix(".pkl.tmp")

    try:
        with _index_lock:

            with open(temp_path, "wb") as f:
                pickle.dump(
                    (_bm25_index, _bm25_docs),
                    f,
                    protocol=pickle.HIGHEST_PROTOCOL
                )

            # Atomic replacement
            os.replace(temp_path, BM25_INDEX_PATH)

        log.info(
            f"BM25 index saved successfully: "
            f"{len(_bm25_docs)} documents"
        )

    except Exception as e:
        if temp_path.exists():
            temp_path.unlink()

        log.exception(f"Failed to save BM25 index: {e}")
        raise


# --------------------------------------------------
# Load BM25 Index
# --------------------------------------------------

def load_bm25_index() -> bool:
    """Load previously saved BM25 index from disk."""

    global _bm25_index, _bm25_docs

    if not BM25_INDEX_PATH.exists():
        log.info("No saved BM25 index found")
        return False

    try:
        with _index_lock:

            with open(BM25_INDEX_PATH, "rb") as f:
                loaded_index, loaded_docs = pickle.load(f)

            if not isinstance(loaded_index, BM25Okapi):
                raise ValueError("Invalid BM25 index format")

            if not isinstance(loaded_docs, list):
                raise ValueError("Invalid BM25 documents format")

            if not loaded_docs:
                raise ValueError("Saved BM25 index contains no documents")

            _bm25_index = loaded_index
            _bm25_docs = loaded_docs

        log.info(
            f"BM25 index loaded successfully: "
            f"{len(_bm25_docs)} documents"
        )

        return True

    except Exception as e:
        log.exception(f"Failed to load BM25 index: {e}")
        return False


# --------------------------------------------------
# Rebuild BM25 Index From Qdrant
# --------------------------------------------------

def rebuild_bm25_index():
    """Fetch all documents from Qdrant and rebuild BM25 index."""

    global _bm25_index, _bm25_docs

    log.info("Starting BM25 index rebuild...")

    new_docs = []
    offset = None

    while True:

        results, offset = client.scroll(
            collection_name=settings.qdrant_collection,
            limit=BATCH_SIZE,
            offset=offset,
            with_payload=True,
            with_vectors=False,
        )

        for point in results:

            payload = point.payload or {}

            text = payload.get("page_content", "")

            if text:
                new_docs.append(
                    Document(
                        page_content=text,
                        metadata=payload.get("metadata", {}),
                    )
                )

        if offset is None:
            break

    if not new_docs:

        with _index_lock:
            _bm25_index = None
            _bm25_docs = []

        log.info("BM25 index is empty (no documents in Qdrant)")
        return

    # Tokenize documents
    tokenized_corpus = [
        _tokenize(doc.page_content)
        for doc in new_docs
    ]

    # Build new index before replacing existing state
    new_index = BM25Okapi(tokenized_corpus)

    with _index_lock:
        _bm25_index = new_index
        _bm25_docs = new_docs

    log.info(
        f"BM25 index rebuilt with {len(new_docs)} documents"
    )

    # Persist the newly built index
    save_bm25_index()


# --------------------------------------------------
def _ensure_bm25():
    """Ensure the BM25 index is initialized before searching."""
    global _bm25_index
    if _bm25_index is None:
        initialize_bm25_index()


# BM25 Search
# --------------------------------------------------

def bm25_search(query: str, k: int = 15) -> list[Document]:
    """Return top-k documents by BM25 keyword relevance score."""

    if k <= 0:
        return []

    tokenized_query = _tokenize(query)

    if not tokenized_query:
        return []

    _ensure_bm25()

    with _index_lock:

        if _bm25_index is None or not _bm25_docs:
            log.warning("BM25 index is not initialized")
            return []

        scores = _bm25_index.get_scores(tokenized_query)

        top_indices = sorted(
            range(len(scores)),
            key=lambda i: scores[i],
            reverse=True
        )[:k]

        results = []

        for idx in top_indices:

            if scores[idx] > 0:

                doc = Document(
                    page_content=_bm25_docs[idx].page_content,
                    metadata={
                        **_bm25_docs[idx].metadata,
                        "bm25_score": float(scores[idx]),
                        "retrieval_source": "bm25",
                    },
                )

                results.append(doc)

        return results


# --------------------------------------------------
# Initialize BM25 Index
# --------------------------------------------------

def initialize_bm25_index():
    """Load saved index or rebuild from Qdrant."""

    log.info("Initializing BM25 retriever...")

    try:

        # Try loading existing index first
        if load_bm25_index():
            log.info("Using persisted BM25 index")
            return

        # If no saved index exists, rebuild
        log.info("Building BM25 index from Qdrant")

        rebuild_bm25_index()

    except Exception as e:
        log.exception(
            f"BM25 initialization failed: {e}"
        )


# --------------------------------------------------
# Module Initialization
# --------------------------------------------------


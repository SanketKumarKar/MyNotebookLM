"""Qdrant vector store operations — collection creation, add, search.

External connections are lazy so the FastAPI backend can import and start
without Qdrant being reachable yet.
"""

from qdrant_client import QdrantClient
from qdrant_client.models import Distance, VectorParams
from langchain_qdrant import QdrantVectorStore
from langchain_core.documents import Document

from core.config.settings import settings
from core.utils.llm import embeddings
from core.utils.logger import get_logger

log = get_logger("vector_store")

_client: QdrantClient | None = None
_vector_store: QdrantVectorStore | None = None
_collection_ensured = False


def _get_client() -> QdrantClient:
    global _client
    if _client is None:
        _client = QdrantClient(
            url=settings.qdrant_url,
            api_key=settings.qdrant_api_key or None,
        )
    return _client


def _get_vector_store() -> QdrantVectorStore:
    global _vector_store
    if _vector_store is None:
        _vector_store = QdrantVectorStore(
            client=_get_client(),
            collection_name=settings.qdrant_collection,
            embedding=embeddings,
        )
    return _vector_store


def ensure_collection() -> None:
    """Create the document collection if it doesn't exist."""
    global _collection_ensured
    if _collection_ensured:
        return
    try:
        client = _get_client()
        existing = [c.name for c in client.get_collections().collections]
        if settings.qdrant_collection not in existing:
            client.create_collection(
                collection_name=settings.qdrant_collection,
                vectors_config=VectorParams(
                    size=settings.embedding_dimensions,
                    distance=Distance.COSINE,
                ),
            )
            log.info(
                f"Created Qdrant collection '{settings.qdrant_collection}' "
                f"(dim={settings.embedding_dimensions}, cosine)"
            )
        else:
            log.info(f"Qdrant collection '{settings.qdrant_collection}' already exists")
        _collection_ensured = True
    except Exception as e:
        log.warning(f"Could not ensure Qdrant collection: {e}")


def add_documents(docs: list[Document]) -> list[str]:
    """Add documents to Qdrant and return their IDs."""
    if not docs:
        return []
    ensure_collection()
    ids = _get_vector_store().add_documents(docs)
    log.info(f"Stored {len(ids)} document vectors in Qdrant")
    return ids


def similarity_search(
    query: str, k: int = 10, filter_dict: dict | None = None
) -> list[Document]:
    """Dense similarity search against the collection."""
    ensure_collection()
    return _get_vector_store().similarity_search(query, k=k, filter=filter_dict)

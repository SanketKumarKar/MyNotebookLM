"""BGE cross-encoder reranker using FlagEmbedding."""

from langchain_core.documents import Document
from core.utils.logger import get_logger
from threading import Lock

log = get_logger("reranker")

_reranker = None
_reranker_lock = Lock()


def get_reranker():
    """Lazy-load the BGE cross-encoder model (heavy; loaded once)."""
    global _reranker
    if _reranker is None:
        with _reranker_lock:
            if _reranker is None:
                from FlagEmbedding import FlagReranker
                log.info("Loading BGE reranker model (bge-reranker-v2-m3)...")
                _reranker = FlagReranker("BAAI/bge-reranker-v2-m3", use_fp16=False)
                log.info("BGE reranker loaded")
    return _reranker


def rerank(query: str, documents: list[Document], top_k: int = 5) -> list[Document]:
    """
    Rerank documents using BGE cross-encoder.
    Only reranks if we have ≥ 3 documents; otherwise returns as-is.
    """
    # If all candidates will be returned, model loading only adds latency.
    if len(documents) <= max(2, top_k):
        return documents[:top_k]

    try:
        reranker = get_reranker()
        pairs = [[query, doc.page_content] for doc in documents]
        scores = reranker.compute_score(pairs, normalize=True) # score 0-1
        # compute_score may return a single float if only one pair
        if isinstance(scores, (int, float)):
            scores = [scores]
        ranked = sorted(zip(documents, scores), key=lambda x: x[1], reverse=True)
        for doc, score in ranked:
            doc.metadata["reranker_score"] = float(score)
        return [doc for doc, _ in ranked[:top_k]]
    except Exception as e:
        log.warning(f"Reranking failed, returning unranked: {e}")
        return documents[:top_k]

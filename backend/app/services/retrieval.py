"""Tier-aware retrieval service.

Pro users: full hybrid — vector + BM25 + Neo4j graph + cross-encoder rerank.
Basic users: vector + BM25 only (no graph traversal), faster pipeline.
"""

from typing import List, Dict, Any

from core.retrieval.vector_retriever import retrieve as vector_retrieve
from core.retrieval.bm25_retriever import bm25_search
from core.retrieval.hybrid_retriever import hybrid_retrieve, reciprocal_rank_fusion
from core.retrieval.reranker import rerank
from core.retrieval.graph_retriever import get_chunks_by_concepts, get_related_concepts
from core.ingestion.entity_extractor import extract_entities
from langchain_core.documents import Document
from app.config.settings import settings
from app.services.subscription import is_pro, can_use_graph, get_tier
from core.utils.logger import get_logger

log = get_logger("retrieval_service")

RRF_K = 60


def retrieve(
    query: str,
    user_id: str,
    k_final: int = 5,
    subject_filter: str | None = None,
) -> Dict[str, Any]:
    """
    Tier-aware retrieval.

    Returns a dict with:
      - documents: list of dicts (content, source, page, subject, chapter, retrieval_source, score)
      - graph_used: bool
      - tier: str
    """
    tier = get_tier(user_id)
    pro = is_pro(user_id)
    graph_used = False

    # 1. Vector search (all tiers)
    try:
        vector_results = vector_retrieve(query, k=15, subject_filter=subject_filter)
    except Exception as e:
        log.warning(f"Vector retrieval failed: {e}")
        vector_results = []

    # 2. BM25 (all tiers)
    try:
        bm25_results = bm25_search(query, k=15)
    except Exception as e:
        log.warning(f"BM25 retrieval failed: {e}")
        bm25_results = []

    # 3. Graph retrieval (Pro only)
    graph_results: List[Document] = []
    if pro and can_use_graph(user_id):
        try:
            extraction = extract_entities(query)
            concept_names = extraction.get("concepts", [])
            if concept_names:
                graph_results = get_chunks_by_concepts(concept_names, limit=10)
                graph_used = True
        except Exception as e:
            log.warning(f"Graph retrieval failed: {e}")

    # 4. Fuse + rerank
    if pro and graph_used:
        # Full hybrid: RRF of all three, then rerank
        fused = reciprocal_rank_fusion([vector_results, bm25_results, graph_results])
        log.info(
            f"Fusion (pro): {len(vector_results)} vector + {len(bm25_results)} BM25 + "
            f"{len(graph_results)} graph → {len(fused)} candidates"
        )
    else:
        # Basic: RRF of vector + BM25 only
        fused = reciprocal_rank_fusion([vector_results, bm25_results])
        log.info(
            f"Fusion (basic): {len(vector_results)} vector + {len(bm25_results)} BM25 → "
            f"{len(fused)} candidates"
        )

    # 5. Cross-encoder rerank
    if fused:
        reranked = rerank(query, fused[:20], top_k=k_final)
    else:
        reranked = []

    documents = []
    for doc in reranked:
        documents.append({
            "content": doc.page_content,
            "source": doc.metadata.get("source_file", "Unknown"),
            "page": doc.metadata.get("page_number", "?"),
            "subject": doc.metadata.get("subject", ""),
            "chapter": doc.metadata.get("chapter", ""),
            "retrieval_source": doc.metadata.get("retrieval_source", "vector"),
            "score": float(doc.metadata.get("reranker_score", 0.0)),
        })

    return {
        "documents": documents,
        "graph_used": graph_used,
        "tier": tier.value,
    }

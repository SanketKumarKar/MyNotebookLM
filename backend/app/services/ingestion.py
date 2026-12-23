"""Tier-aware ingestion service.

Pro users: full pipeline — semantic chunking + entity extraction + Neo4j graph + Qdrant + BM25.
Basic users:
  - Up to `basic_max_documents` docs: semantic chunking only (no graph), Qdrant + BM25.
  - After the limit: recursive chunking only (no graph), Qdrant + BM25.
"""

import os
import tempfile
from typing import Any, Dict, List

from core.ingestion.document_loader import load_document
from core.ingestion.chunker import chunk_documents, _fallback_splitter
from langchain_core.documents import Document
from core.ingestion.vector_store import add_documents, ensure_collection
from core.retrieval.bm25_retriever import rebuild_bm25_index
from core.ingestion.graph_builder import build_graph_from_extraction
from core.ingestion.entity_extractor import batch_extract
from app.config.settings import settings
from app.services.subscription import get_chunk_strategy, is_pro, can_use_graph, get_tier
from app.database import record_document
from core.utils.logger import get_logger

log = get_logger("ingestion_service")


def _chunk_recursive(docs: List[Document]) -> List[Document]:
    """Fallback recursive chunking for basic users past the doc limit."""
    all_chunks: List[Document] = []
    chunk_index = 0
    for doc in docs:
        if not doc.page_content.strip():
            continue
        chunks = _fallback_splitter.create_documents([doc.page_content], metadatas=[doc.metadata])
        for chunk in chunks:
            chunk.metadata = {**doc.metadata, **chunk.metadata, "chunk_index": chunk_index}
            all_chunks.append(chunk)
            chunk_index += 1
    return all_chunks


def ingest_documents(
    uploaded_files: List[tuple],
    user_id: str,
    progress_callback=None,
) -> Dict[str, Any]:
    """
    Tier-aware document ingestion.

    Args:
        uploaded_files: list of (filename, bytes) tuples.
        user_id: current user ID.
        progress_callback: optional callable(step: str, pct: float).

    Returns:
        dict with ingestion statistics.
    """

    def progress(step: str, pct: float):
        if progress_callback:
            progress_callback(step, pct)

    tier = get_tier(user_id)
    pro = is_pro(user_id)
    current_count = 0  # tracked via database document_count

    # Count existing documents for this user to decide chunk strategy.
    from app.database import list_documents
    existing_docs = list_documents(user_id)
    current_count = len(existing_docs)

    use_semantic = get_chunk_strategy(user_id, current_count) == "semantic"
    graph_enabled = pro and can_use_graph(user_id)

    all_docs: List[Document] = []

    # ── Step 1: Parse documents ──────────────────────────────────────
    progress("📄 Parsing documents...", 0.10)
    with tempfile.TemporaryDirectory() as tmpdir:
        for filename, file_bytes in uploaded_files:
            tmp_path = os.path.join(tmpdir, filename)
            with open(tmp_path, "wb") as f:
                f.write(file_bytes)
            docs = load_document(tmp_path, filename)
            all_docs.extend(docs)

    if not all_docs:
        log.warning("No content extracted from uploaded files")
        return {
            "files_processed": len(uploaded_files),
            "chunks_created": 0,
            "concepts_extracted": 0,
            "relationships_created": 0,
            "vectors_stored": 0,
            "tier": tier.value,
            "graph_enabled": graph_enabled,
        }

    # ── Step 2: Chunking (tier-aware) ────────────────────────────────
    progress("✂️ Chunking content...", 0.25)
    if use_semantic:
        chunks = chunk_documents(all_docs)
        chunk_strategy = "semantic"
    else:
        chunks = _chunk_recursive(all_docs)
        chunk_strategy = "recursive"

    log.info(f"User {user_id} [{tier.value}] using {chunk_strategy} chunking "
             f"({current_count} existing docs) → {len(chunks)} chunks")

    # ── Step 3: Entity extraction + Neo4j graph (Pro only) ───────────
    extraction_results: List[dict] = []
    if graph_enabled:
        progress("🔍 Extracting concepts...", 0.45)
        extraction_results = batch_extract(chunks)

        progress("🕸️ Building knowledge graph...", 0.60)
        build_graph_from_extraction(chunks, extraction_results)
    else:
        extraction_results = [{"concepts": [], "relationships": []} for _ in chunks]

    # ── Step 4: Store vectors in Qdrant ──────────────────────────────
    progress("💾 Storing embeddings in Qdrant...", 0.80)
    ensure_collection()
    add_documents(chunks)

    # ── Step 5: Rebuild BM25 index ───────────────────────────────────
    progress("🔁 Rebuilding BM25 index...", 0.90)
    try:
        rebuild_bm25_index()
    except Exception as e:
        log.warning(f"BM25 index rebuild failed (non-critical): {e}")

    progress("✅ Done!", 1.0)

    # Record documents in DB
    for filename, _ in uploaded_files:
        record_document(user_id, filename, len(chunks))

    total_concepts = sum(len(e.get("concepts", [])) for e in extraction_results)
    total_rels = sum(len(e.get("relationships", [])) for e in extraction_results)

    stats = {
        "files_processed": len(uploaded_files),
        "chunks_created": len(chunks),
        "concepts_extracted": total_concepts,
        "relationships_created": total_rels,
        "vectors_stored": len(chunks),
        "tier": tier.value,
        "graph_enabled": graph_enabled,
        "chunk_strategy": chunk_strategy,
    }
    log.info(f"Ingestion complete: {stats}")
    return stats

"""Chat route — tier-aware retrieval + LLM response."""

from fastapi import APIRouter, HTTPException, Depends, Header
from typing import Optional, List, Dict, Any
import re

from app.models.schemas import ChatRequest, ChatResponse
from app.services.retrieval import retrieve
from app.services.subscription import is_pro, can_use_mem0, get_tier
from app.database import get_user
from app.config.settings import settings
from core.utils.llm import llm
from langchain_core.messages import HumanMessage, AIMessage, SystemMessage
from core.utils.logger import get_logger

log = get_logger("chat_route")

router = APIRouter(prefix="/chat", tags=["chat"])

_SMALL_TALK = {
    "hi", "hello", "hey", "hiya", "good morning", "good afternoon",
    "good evening", "thanks", "thank you", "thankyou", "bye", "goodbye",
}


def _is_small_talk(query: str) -> bool:
    normalized = re.sub(r"[^a-z0-9\s]", "", query.lower()).strip()
    return normalized in _SMALL_TALK


def _get_user_id(authorization: Optional[str] = Header(None)) -> str:
    if not authorization or not authorization.startswith("Bearer "):
        return "default_user"
    return authorization.replace("Bearer ", "")


def _build_messages(state_docs: List[Dict[str, Any]], query: str, chat_history: List[dict],
                    memory_context: str, graph_context: str) -> List:
    """Build the message list for the LLM."""
    context_parts = []
    for i, doc in enumerate(state_docs, 1):
        context_parts.append(
            f"[{i}] {doc['content']}\n    Source: {doc['source']}, Page: {doc['page']}"
        )
    context_text = "\n\n".join(context_parts) if context_parts else "No context retrieved."

    system = f"""You are MyNotebookLM, an intelligent AI tutor.
Your goal is to TEACH, not just answer. Be concise and accurate.

USER LEARNING CONTEXT:
{memory_context}

KNOWLEDGE GRAPH — RELATED CONCEPTS:
{graph_context}

RETRIEVED STUDY MATERIAL:
{context_text}

INSTRUCTIONS:
1. Use the learning context to personalize your response.
2. After every key factual claim, add a citation: [Source: <filename>, Page <N>]
3. End with a "**Key Takeaways**" bullet list (max 5 points).
4. Be concise — do not pad responses.
"""

    messages = [SystemMessage(content=system)]
    for msg in chat_history[-6:]:
        role = msg.get("role", "user")
        content = msg.get("content", "")
        if role == "user":
            messages.append(HumanMessage(content=content))
        elif role == "assistant":
            messages.append(AIMessage(content=content))
    messages.append(HumanMessage(content=f"Current question: {query}"))
    return messages


@router.post("", response_model=ChatResponse)
def chat(request: ChatRequest, user_id: str = Depends(_get_user_id)):
    """Generate a personalized answer using tier-appropriate retrieval."""
    try:
        # Greetings and courtesy messages do not need study material context.
        if _is_small_talk(request.query):
            docs = []
            graph_used = False
        else:
            result = retrieve(
                query=request.query,
                user_id=request.user_id or user_id,
                k_final=5,
                subject_filter=request.subject_filter,
            )
            docs = result["documents"]
            graph_used = result["graph_used"]

        # Build memory context (Pro: Mem0; Basic: empty)
        memory_context = ""
        if can_use_mem0(request.user_id or user_id):
            try:
                from core.memory.mem0_client import MyNotebookMemory
                mem = MyNotebookMemory(request.user_id or user_id)
                memories = mem.search_relevant_memories(request.query, limit=5)
                if memories:
                    lines = [f"- {m.get('memory', '') if isinstance(m, dict) else str(m)}" for m in memories]
                    memory_context = "User's learning context from past sessions:\n" + "\n".join(lines)
            except Exception as e:
                log.warning(f"Mem0 context failed: {e}")

        # Build graph context (Pro only)
        graph_context = ""
        if graph_used:
            try:
                from core.retrieval.graph_retriever import get_related_concepts
                from core.ingestion.entity_extractor import extract_entities
                extraction = extract_entities(request.query)
                concept_names = extraction.get("concepts", [])
                if concept_names:
                    related = get_related_concepts(concept_names, depth=2)
                    if related:
                        lines = [
                            f"- {r['concept']} (subject: {r.get('subject', '?')}, chapter: {r.get('chapter', '?')})"
                            for r in related
                        ]
                        graph_context = "Related concepts from knowledge graph:\n" + "\n".join(lines)
            except Exception as e:
                log.warning(f"Graph context failed: {e}")

        # Generate answer
        messages = _build_messages(docs, request.query, request.chat_history, memory_context, graph_context)
        response = llm.invoke(messages)

        sources = [
            {
                "file": d.get("source", "Unknown"),
                "page": d.get("page", "?"),
                "preview": d.get("content", "")[:120] + "...",
            }
            for d in docs
        ]

        return ChatResponse(
            answer=response.content,
            sources=sources,
            intent="question",
            graph_used=graph_used,
        )
    except Exception as e:
        log.error(f"Chat error: {e}")
        raise HTTPException(status_code=500, detail=str(e))

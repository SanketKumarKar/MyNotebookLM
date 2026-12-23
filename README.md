# MyNotebookLM v2.0.0

Subscription-based AI-powered learning workspace. FastAPI backend + TypeScript/React frontend.

## 📋 Overview

MyNotebookLM lets users upload study materials (PDFs, PPTX, images, text) and chat with an AI tutor over them. It supports two subscription tiers:

| Feature | Basic (Free) | Pro |
|---------|-------------|-----|
| Documents | Up to 10 | Unlimited |
| Chunking | Semantic (≤10 docs), then recursive | Semantic (all docs) |
| Vector search (Qdrant) | ✅ | ✅ |
| Keyword search (BM25) | ✅ | ✅ |
| Neo4j knowledge graph | ❌ | ✅ |
| Mem0 personal memory | ❌ | ✅ |
| Hybrid retrieval (graph + vector + BM25) | ❌ | ✅ |
| Bring-your-own API keys (Settings) | 🔜 Planned | 🔜 Planned |

Basic users get a fast pipeline: semantic chunking for their first 10 documents, then recursive chunking for anything beyond — no Neo4j or Mem0 overhead. Pro users unlock the full knowledge-graph memory and unlimited documents.

## 🏗️ Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                      Frontend (React + TS)                  │
│                    :5173 → nginx :80                        │
└──────────────────┬──────────────────────────────────────────┘
                   │ /api
                   ▼
┌─────────────────────────────────────────────────────────────┐
│                   FastAPI Backend (:8000)                   │
│  ├── auth          register / login / tier / settings       │
│  ├── chat          tier-aware retrieval + LLM answer        │
│  ├── upload        tier-aware ingestion                     │
│  └── health        liveness check                           │
└──────────────────┬──────────────────────────────────────────┘
                   │
        ┌──────────┴──────────┐
        ▼                     ▼
┌──────────────┐    ┌──────────────┐
│   Qdrant     │    │   Neo4j      │
│ (vectors)    │    │ (graph, Pro  │
│              │    │  only)       │
└──────────────┘    └──────────────┘
```

### Backend layers

- **`backend/app/`** — FastAPI application layer (routes, services, models, config, database).
- **`backend/core/`** — Legacy ingestion/retrieval/graph/memory modules (moved here, imported as `core.*`).

### Data flow

1. **Upload** → `POST /upload` → tier-aware ingestion (`backend/app/services/ingestion.py`):
   - Pro: semantic chunking → entity extraction → Neo4j graph → Qdrant vectors → BM25
   - Basic (≤10 docs): semantic chunking → Qdrant vectors → BM25 (no graph)
   - Basic (>10 docs): recursive chunking → Qdrant vectors → BM25 (no graph)
2. **Chat** → `POST /chat` → tier-aware retrieval (`backend/app/services/retrieval.py`):
   - Pro: vector + BM25 + Neo4j graph → RRF fusion → BGE rerank
   - Basic: vector + BM25 → RRF fusion → BGE rerank (no graph)
3. **Auth** → `POST /auth/register`, `POST /auth/login`, `GET /auth/subscription`, `POST /auth/upgrade-pro`

## 🚀 Quick Start

### Prerequisites

- **Docker + Docker Compose** (recommended)
- **Python 3.12+** + **uv** (for local development)
- **Node.js 20+** (for frontend development)
- Running services: Qdrant, Neo4j, Ollama (or Mistral API key)

### Option 1: Docker Compose (recommended)

```bash
# Clone and configure
cp .env.example .env
# Edit .env with your API keys (Ollama, Neo4j, Qdrant, Mem0, Mistral)

# Start all services
docker-compose up -d

# Services:
#   Frontend  → http://localhost:5173
#   Backend   → http://localhost:8000
#   API docs  → http://localhost:8000/docs
#   Qdrant    → http://localhost:6333
#   Neo4j     → http://localhost:7474
```

### Option 2: Local development with uv

Backend:

```bash
cd backend

# Create .env
cp .env.example .env
# Edit .env as needed

# Install dependencies
uv sync

# Run
uv run uvicorn app.main:app --reload --port 8000
```

Frontend:

```bash
cd frontend

# Install dependencies
npm install

# Run dev server
npm run dev   # http://localhost:5173
```

### Option 3: Local development with pip

```bash
cd backend
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

## ⚙️ Configuration

Copy `.env.example` to `.env` and adjust:

```env
# Ollama (local LLM + embeddings)
OLLAMA_BASE_URL=http://host.docker.internal:11434
OLLAMA_LLM_MODEL=mistral
OLLAMA_EMBEDDING_MODEL=qwen3-embedding:4b
EMBEDDING_DIMENSIONS=2560

# Qdrant (vector DB)
QDRANT_URL=http://qdrant:6333
QDRANT_API_KEY=
QDRANT_COLLECTION=mynotebooklm_docs

# Neo4j (graph DB — Pro only)
NEO4J_URI=bolt://neo4j:7687
NEO4J_USERNAME=neo4j
NEO4J_PASSWORD=mynotebooklm123

# Mem0 (personal memory — Pro only)
MEM0_API_KEY=m0-...

# Mistral (optional cloud LLM)
MISTRAL_API_KEY=

# App
APP_USER_ID=default_user
LOG_LEVEL=INFO
SESSION_SECRET=dev-secret-change-me
```

## 🔐 Authentication & Subscriptions

- **Register**: `POST /auth/register` — creates a Basic-tier user.
- **Login**: `POST /auth/login` — returns a bearer token (the user_id).
- **Me**: `GET /auth/me` — returns current user + tier.
- **Subscription**: `GET /auth/subscription` — returns tier, doc count, feature flags.
- **Upgrade to Pro**: `POST /auth/upgrade-pro` — switches user to Pro tier.
- **Settings**: `POST /auth/settings` — stub for bringing your own API keys (next phase).

All endpoints (except `/auth/register`, `/auth/login`, `/health`) require `Authorization: Bearer <user_id>`.

## 🧠 Tier behavior

### Basic tier
- Max 10 documents.
- First 10 docs: semantic chunking (embedding-similarity based).
- Beyond 10 docs: recursive chunking (faster, cheaper).
- Retrieval: Qdrant vector search + BM25 keyword search. **No Neo4j, no Mem0.**

### Pro tier
- Unlimited documents.
- Semantic chunking on all documents.
- Retrieval: Qdrant vector + BM25 + Neo4j knowledge graph, fused via Reciprocal Rank Fusion, then BGE cross-encoder rerank.
- Mem0 personal memory for learning context.

Neo4j is **never** contacted for Basic users — the graph module is lazy and only invoked when `can_use_graph(user_id)` is `True` (Pro only).

## 📁 Project structure

```
MyNotebookLM/
├── backend/
│   ├── app/
│   │   ├── api/routes/   # auth.py, chat.py, upload.py, health.py
│   │   ├── config/       # settings.py (tier limits)
│   │   ├── models/       # schemas.py (Pydantic models)
│   │   ├── services/     # auth.py, subscription.py, ingestion.py, retrieval.py
│   │   ├── database.py   # SQLite (users, docs, tiers)
│   │   └── main.py       # FastAPI entry point
│   ├── core/             # Legacy modules (imported as core.*)
│   │   ├── config/, utils/, ingestion/, retrieval/, agents/, memory/, personalization/
│   ├── Dockerfile        # Python 3.12-slim + pip
│   ├── pyproject.toml    # uv-compatible project metadata
│   ├── requirements.txt  # Pinned dependencies
│   └── .env
├── frontend/
│   ├── src/
│   │   ├── pages/        # Auth, Dashboard, Chat, Upload, Settings
│   │   ├── components/   # Layout
│   │   ├── contexts/     # AuthContext
│   │   └── services/     # api.ts (axios client)
│   ├── Dockerfile        # Vite build + nginx
│   ├── nginx.conf        # /api → backend proxy
│   ├── package.json
│   └── vite.config.ts
├── docker-compose.yml    # qdrant, neo4j, backend, frontend
├── .gitignore            # Python, Node, OS, IDE, secrets
├── .env / .env.example
└── README.md
```

## 🛠️ Development commands

### Backend (uv)
```bash
cd backend
uv sync              # install deps
uv run uvicorn app.main:app --reload
```

### Backend (pip)
```bash
cd backend
pip install -r requirements.txt
uvicorn app.main:app --reload
```

### Frontend
```bash
cd frontend
npm install
npm run dev          # dev server on :5173
npm run build        # production build
npx tsc --noEmit     # type check
```

### Docker
```bash
docker-compose up -d          # start all
docker-compose logs -f backend # view backend logs
docker-compose down           # stop all
```

## 🔮 Roadmap / Next phases

- **Settings page**: Persist user-provided API keys (OpenAI, Anthropic, Mistral, Neo4j) encrypted at rest.
- **Payments**: Stripe integration for Pro upgrades.
- **Multi-user**: Proper JWT auth, per-user data isolation in Qdrant/Neo4j collections.
- **Quiz / Revision**: Port existing quiz and spaced-repetition features to the new API.

## 📄 License

MIT

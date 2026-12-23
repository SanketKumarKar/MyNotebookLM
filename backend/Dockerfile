
# ==========================================
# MyNotebookLM Backend
# Python 3.12 Slim + uv
# ==========================================

FROM python:3.12-slim-bookworm

# Python configuration
ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PYTHONPATH=/app \
    UV_COMPILE_BYTECODE=1 \
    UV_LINK_MODE=copy

WORKDIR /app

# ==========================================
# System dependencies
# ==========================================

RUN apt-get update && apt-get install -y --no-install-recommends \
    tesseract-ocr \
    tesseract-ocr-eng \
    libgomp1 \
    libstdc++6 \
    curl \
    ca-certificates \
    && rm -rf /var/lib/apt/lists/*

# ==========================================
# Install uv
# ==========================================

COPY --from=ghcr.io/astral-sh/uv:latest /uv /uvx /bin/

# ==========================================
# Dependency installation
# ==========================================

COPY pyproject.toml uv.lock ./

RUN uv sync --frozen --no-dev --no-install-project

# ==========================================
# Application
# ==========================================

COPY . .

RUN uv sync --frozen --no-dev

# Use virtual environment
ENV PATH="/app/.venv/bin:$PATH"

# ==========================================
# Runtime
# ==========================================

EXPOSE 8000

HEALTHCHECK --interval=30s \
    --timeout=10s \
    --start-period=60s \
    --retries=3 \
    CMD curl -fsS http://127.0.0.1:8000/health || exit 1

CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000"]

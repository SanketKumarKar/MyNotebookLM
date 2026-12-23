# ── Build stage ──────────────────────────────────────────────────────
FROM node:20-slim AS builder

WORKDIR /app

# Ensure node is on PATH for all RUN commands
ENV PATH="/usr/local/bin:${PATH}"

COPY package.json package-lock.json ./
RUN npm ci

COPY . .
RUN npm run build

# ── Run stage: serve with nginx ─────────────────────────────────────
FROM nginx:alpine

COPY --from=builder /app/dist /usr/share/nginx/html

# Default config proxies /api to the backend
RUN rm /etc/nginx/conf.d/default.conf
COPY nginx.conf /etc/nginx/conf.d/default.conf

EXPOSE 80

CMD ["nginx", "-g", "daemon off;"]

# ─────────────────────────────────────────────
# Stage 1: deps
# ─────────────────────────────────────────────
FROM oven/bun:1 AS deps

WORKDIR /app

COPY package.json bun.lock* ./
RUN bun install --frozen-lockfile || bun install

# ─────────────────────────────────────────────
# Stage 2: runner
# ─────────────────────────────────────────────
FROM oven/bun:1-slim AS runner

WORKDIR /app

ENV NODE_ENV=production
ENV PORT=8080

COPY --from=deps /app/node_modules ./node_modules
COPY package.json ./
COPY src ./src

EXPOSE 8080

USER bun

CMD ["bun", "src/index.ts"]

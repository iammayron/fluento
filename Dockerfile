# syntax=docker/dockerfile:1
# Fluento: production image. `docker compose up` builds it (see docker-compose.yml).
# Last stage is the default target (Openship's compose deploy builds the default target).

FROM node:24-bookworm-slim AS deps
WORKDIR /app
COPY package.json package-lock.json .npmrc ./
# --ignore-scripts: skips simple-git-hooks (no .git here) and onnxruntime's CUDA probe; sharp and onnxruntime ship prebuilt binaries.
RUN --mount=type=cache,target=/root/.npm npm ci --ignore-scripts

FROM node:24-bookworm-slim AS build
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1
COPY --from=deps /app/node_modules ./node_modules
COPY . .
# Placeholder URL: route modules load at build time; the pool connects lazily, so nothing connects here.
RUN DATABASE_URL=postgres://build:build@localhost:5432/build npm run build && npm prune --omit=dev --ignore-scripts

FROM node:24-bookworm-slim AS runner
WORKDIR /app
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 PORT=3000 HOSTNAME=0.0.0.0
# Full node_modules instead of Next's standalone output: kokoro-js / onnxruntime-node load native files the tracer misses.
COPY --from=build --chown=node:node /app/package.json /app/next.config.mjs ./
COPY --from=build --chown=node:node /app/node_modules ./node_modules
COPY --from=build --chown=node:node /app/.next ./.next
COPY --from=build --chown=node:node /app/public ./public
COPY --from=build --chown=node:node /app/drizzle ./drizzle
# Kokoro + Whisper download here on first use (~460 MB): mount a volume so they survive redeploys.
RUN mkdir -p models && chown node:node models
USER node
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=30s --retries=3 \
  CMD node -e "fetch('http://localhost:3000/').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["node_modules/.bin/next", "start"]

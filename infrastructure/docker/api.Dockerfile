# =============================================================================
# Bookly API — Production Multi-Stage Dockerfile (NestJS + Prisma + PostgreSQL)
# =============================================================================

FROM node:22-alpine AS base
RUN apk add --no-cache openssl libc6-compat curl && corepack enable
WORKDIR /app

# Stage 1: Install dependencies & build shared-types + api
FROM base AS builder
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml .npmrc tsconfig.base.json ./
COPY packages/shared-types/package.json packages/shared-types/
COPY apps/api/package.json apps/api/

RUN pnpm install --frozen-lockfile --filter @bookly/shared-types... --filter @bookly/api...

COPY packages/shared-types packages/shared-types
COPY apps/api apps/api

RUN pnpm --filter @bookly/shared-types build \
  && pnpm --filter @bookly/api prisma:generate \
  && pnpm --filter @bookly/api build

# Stage 2: Minimal production runtime (non-root)
FROM base AS runner
ENV NODE_ENV=production
WORKDIR /app

RUN addgroup --system --gid 1001 nodejs \
  && adduser --system --uid 1001 bookly

COPY --from=builder --chown=bookly:nodejs /app/package.json /app/pnpm-workspace.yaml /app/.npmrc ./
COPY --from=builder --chown=bookly:nodejs /app/node_modules ./node_modules
COPY --from=builder --chown=bookly:nodejs /app/packages/shared-types/package.json ./packages/shared-types/
COPY --from=builder --chown=bookly:nodejs /app/packages/shared-types/dist ./packages/shared-types/dist
COPY --from=builder --chown=bookly:nodejs /app/apps/api/package.json ./apps/api/
COPY --from=builder --chown=bookly:nodejs /app/apps/api/prisma ./apps/api/prisma
COPY --from=builder --chown=bookly:nodejs /app/apps/api/dist ./apps/api/dist

RUN mkdir -p /app/apps/api/uploads && chown -R bookly:nodejs /app/apps/api/uploads

USER bookly
WORKDIR /app/apps/api

EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=25s --retries=3 \
  CMD curl -fsS http://127.0.0.1:3000/api/v1/health || exit 1

# Apply pending Prisma migrations safely on boot, then start compiled NestJS API
CMD ["sh", "-c", "npx prisma migrate deploy && node dist/main.js"]

# =============================================================================
# Bookly Web Admin — Production Multi-Stage Dockerfile (Vite + Nginx)
# =============================================================================

FROM node:22-alpine AS builder
RUN corepack enable
WORKDIR /app

ARG VITE_API_URL=/api/v1
ENV VITE_API_URL=${VITE_API_URL}
ENV VITE_ENABLE_DEMO_ACCOUNTS=false

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml .npmrc tsconfig.base.json ./
COPY packages/shared-types/package.json packages/shared-types/
COPY packages/design-tokens/package.json packages/design-tokens/
COPY apps/admin/package.json apps/admin/

RUN pnpm install --frozen-lockfile \
  --filter @bookly/shared-types... \
  --filter @bookly/design-tokens... \
  --filter @bookly/admin...

COPY packages/shared-types packages/shared-types
COPY packages/design-tokens packages/design-tokens
COPY apps/admin apps/admin

RUN pnpm --filter @bookly/admin build

FROM nginx:1.27-alpine AS runner
RUN apk add --no-cache curl

COPY infrastructure/docker/nginx.admin.conf /etc/nginx/conf.d/default.conf
COPY --from=builder /app/apps/admin/dist /usr/share/nginx/html

EXPOSE 80

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD curl -fsS http://127.0.0.1:80/healthz || exit 1

CMD ["nginx", "-g", "daemon off;"]

FROM node:22.22.0-bookworm-slim AS builder
WORKDIR /app
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
# corepack は pnpm 12 を実行できないため、packageManager の版を npm で入れる。
RUN npm install --global "pnpm@$(node -p "require('./package.json').packageManager.split('@')[1].split('+')[0]")"
COPY apps/web/package.json apps/web/package.json
COPY packages/api-client/package.json packages/api-client/package.json
RUN pnpm install --frozen-lockfile
COPY apps/web apps/web
COPY packages/api-client packages/api-client
ARG NEXT_PUBLIC_SUPABASE_URL
ARG NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
RUN pnpm --filter @misura/web build

FROM node:22.22.0-bookworm-slim
WORKDIR /app
ENV NODE_ENV=production
RUN useradd --create-home --uid 10001 misura
COPY --from=builder --chown=misura:misura /app/apps/web/.next/standalone ./
COPY --from=builder --chown=misura:misura /app/apps/web/.next/static ./apps/web/.next/static
USER misura
EXPOSE 3000
CMD ["node", "apps/web/server.js"]

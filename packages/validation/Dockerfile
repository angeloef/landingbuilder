# Stage 1: Build
FROM node:20-alpine AS builder
WORKDIR /app
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY packages/validation ./packages/validation
COPY packages/contracts ./packages/contracts
COPY tsconfig.base.json ./
RUN corepack enable && pnpm install --frozen-lockfile
RUN pnpm --filter @lpb/validation build

# Stage 2: Runtime with Playwright
FROM mcr.microsoft.com/playwright:latest
WORKDIR /app
COPY --from=builder /app/packages/validation/dist ./packages/validation/dist
COPY --from=builder /app/packages/validation/package.json ./packages/validation/
COPY --from=builder /app/packages/contracts/dist ./packages/contracts/dist
COPY --from=builder /app/packages/contracts/package.json ./packages/contracts/
COPY --from=builder /app/node_modules ./node_modules
ENTRYPOINT ["node", "packages/validation/dist/index.js"]

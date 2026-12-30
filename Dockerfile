FROM node:22-alpine AS builder
WORKDIR /app

COPY package.json package-lock.json ./
COPY packages/proof-core/package.json packages/proof-core/
RUN npm ci

COPY . .
RUN npm run build

FROM node:22-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
ENV PORT=3000

COPY --from=builder /app/package.json ./
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/packages/proof-core/package.json ./packages/proof-core/
COPY --from=builder /app/packages/proof-core/dist ./packages/proof-core/dist
COPY --from=builder /app/build/client ./build/client
COPY --from=builder /app/dist-server ./dist-server

EXPOSE 3000
CMD ["node", "dist-server/index.js"]

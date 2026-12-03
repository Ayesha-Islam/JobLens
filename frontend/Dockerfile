FROM node:22-alpine AS deps
WORKDIR /app
COPY package*.json ./
RUN npm ci

FROM node:22-alpine AS build
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .

RUN npm run build

FROM node:22-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production

COPY --chown=node:node --from=build /app/package*.json ./
COPY --chown=node:node --from=build /app/.next ./.next
COPY --chown=node:node --from=build /app/next.config.js ./next.config.js
COPY --chown=node:node --from=deps /app/node_modules ./node_modules

ENV HOSTNAME="0.0.0.0"

RUN chown node:node /app
USER node

EXPOSE 3000

CMD ["npm", "run", "start"]
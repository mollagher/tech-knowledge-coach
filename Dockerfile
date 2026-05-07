FROM node:23-slim

WORKDIR /app

ENV NODE_ENV=production
ENV PORT=8788

COPY package.json package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force

COPY src ./src
COPY public ./public

RUN mkdir -p /app/data && chown -R node:node /app

USER node

EXPOSE 8788

CMD ["npm", "start"]

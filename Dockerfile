FROM node:24-bookworm-slim

WORKDIR /app

COPY package.json package-lock.json ./
COPY client/package.json client/package-lock.json ./client/
COPY server/package.json server/package-lock.json ./server/

RUN npm ci && npm ci --prefix client && npm ci --prefix server

COPY . .

RUN npm run build --prefix client

ENV NODE_ENV=production
ENV PORT=4000

EXPOSE 4000

CMD ["npm", "start", "--prefix", "server"]

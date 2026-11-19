FROM node:22-alpine

WORKDIR /app

# Copy server & client manifests first for layer caching
COPY server/package*.json ./server/
COPY client/package*.json ./client/

RUN cd server && npm install --omit=dev
RUN cd client && npm install

# Copy full source
COPY . .

# Build Vite frontend into client/dist
RUN cd client && npm run build

# Persist SQLite data inside /app/data
RUN mkdir -p /app/data
ENV NODE_ENV=production
ENV PORT=4000
ENV DB_PATH=/app/data/sakurapi.db

EXPOSE 4000

CMD ["node", "server/src/index.js"]

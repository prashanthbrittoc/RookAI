# Docker image for the RookAI API (used to deploy on Railway).
# Starts from a small Node 24 image and installs Stockfish from Debian's packages,
# then deletes the package lists to keep the image small.
# Copies package.json first and installs only production dependencies (no test tools),
# so Docker can reuse that layer when only the code changes. Then copies the code.
# Sets production mode and points ENGINE_CMD at where Debian installs Stockfish.
# Runs as the built-in "node" user instead of root, for safety.
# Starts the server with src/server.mjs.

FROM node:24-slim
RUN apt-get update && apt-get install -y --no-install-recommends stockfish \
    && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY package*.json ./
RUN npm ci --omit=dev
COPY . .
ENV NODE_ENV=production \
    ENGINE_CMD=/usr/games/stockfish
USER node
CMD ["node", "src/server.mjs"]

FROM node:22-slim

WORKDIR /app

# Install dependencies
COPY package*.json ./
RUN npm ci

# Copy application source
COPY . .

# Generate Prisma Client.
# A placeholder URL is sufficient; generation does not connect to the database.
RUN DATABASE_URL="postgresql://user:password@localhost:5432/orchestra" npx prisma generate

# Remove development dependencies
RUN npm prune --omit=dev

# Expose API port
EXPOSE 3000

# Default process: API server
CMD ["npx", "concurrently", "--kill-others", "node app.js", "node queue/worker.js"]
# Build stage
FROM node:20-alpine AS builder

WORKDIR /app

# Copy package files
COPY package*.json ./

# Install dependencies
RUN npm ci --only=production

# Production stage
FROM node:20-alpine

WORKDIR /app

# Install build tools for better-sqlite3
RUN apk add --no-cache python3 make g++

# Copy from builder
COPY --from=builder /app/node_modules ./node_modules

# Copy source code
COPY . .

# Rebuild better-sqlite3 for alpine
RUN npm rebuild better-sqlite3

# Create database directory
RUN mkdir -p /app/database

# Create non-root user for security
RUN addgroup -g 1001 -S nodejs && \
    adduser -S nodejs -u 1001

# Set ownership
RUN chown -R nodejs:nodejs /app

USER nodejs

# Expose port
EXPOSE 3000

# BASE_PATH can be set at runtime (e.g. /project-manager) to serve app under a sub-path
ENV BASE_PATH=""

# Health check - uses BASE_PATH if set
HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
  CMD wget --no-verbose --tries=1 --spider http://localhost:3000${BASE_PATH}/health || exit 1

# Start application
CMD ["node", "src/app.js"]

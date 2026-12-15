# Single always-on Node host: Express API + built React client (same origin).
FROM node:26.15.0-alpine
WORKDIR /app
COPY package*.json ./
RUN npm ci --omit=dev --engine-strict
COPY client/package*.json client/
RUN cd client && npm ci --engine-strict
COPY . .
# Build-time client settings (optional): in-app "Send feedback" link
ARG REACT_APP_FEEDBACK_URL
RUN cd client && CI=true npm run lint && CI=true npm run build && rm -rf node_modules
RUN mkdir -p profiles data && tr -d '\r' < scripts/docker-entrypoint.sh > /tmp/e.sh && mv /tmp/e.sh scripts/docker-entrypoint.sh && chmod +x scripts/docker-entrypoint.sh
ENV NODE_ENV=production PORT=5000
# Set PERSIST_DIR to a mounted disk (e.g. /var/data): profiles/ AND data/ (snapshots, backups) live there.
EXPOSE 5000
HEALTHCHECK --interval=30s CMD wget -qO- http://localhost:5000/health || exit 1
CMD ["sh", "scripts/docker-entrypoint.sh"]

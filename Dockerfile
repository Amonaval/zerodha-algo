# Single always-on Node host: Express API + built React client (same origin).
FROM node:20-alpine
WORKDIR /app
COPY package*.json ./
RUN npm ci --omit=dev
COPY client/package*.json client/
RUN cd client && npm ci
COPY . .
RUN cd client && npm run build && rm -rf node_modules
ENV NODE_ENV=production PORT=5000
# Mount persistent disks at /app/profiles and /app/data (users, snapshots, backups)
VOLUME ["/app/profiles", "/app/data"]
EXPOSE 5000
HEALTHCHECK CMD wget -qO- http://localhost:5000/health || exit 1
CMD ["node", "backend/server.js"]

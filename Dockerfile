# Build and runtime are separate. npm and all frontend build dependencies stay in the builder.
FROM node:26.15.0-alpine AS build
WORKDIR /app
COPY package*.json ./
RUN npm ci --omit=dev --engine-strict
COPY client/package*.json client/
RUN npm ci --prefix client --engine-strict
COPY . .
ARG REACT_APP_FEEDBACK_URL
RUN cd client && CI=true npm run lint && CI=true npm run typecheck && CI=true npm run build

FROM node:26.15.0-alpine AS runtime
WORKDIR /app
# The service launches directly with Node, not npm. Keep the bundled package manager
# and its development/install dependency tree out of the final filesystem.
RUN rm -rf /usr/local/lib/node_modules/npm /usr/local/bin/npm /usr/local/bin/npx \
    && ! command -v npm && ! command -v npx
COPY --from=build /app/package*.json ./
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/backend ./backend
COPY --from=build /app/client/build ./client/build
COPY --from=build /app/scripts ./scripts
COPY --from=build /app/create-profile.js ./create-profile.js
RUN mkdir -p profiles data && tr -d '\r' < scripts/docker-entrypoint.sh > /tmp/e.sh && mv /tmp/e.sh scripts/docker-entrypoint.sh && chmod +x scripts/docker-entrypoint.sh
ENV NODE_ENV=production PORT=5000
# Set PERSIST_DIR to a mounted disk; profiles and data remain external to the image.
EXPOSE 5000
HEALTHCHECK --interval=30s CMD wget -qO- http://localhost:5000/health || exit 1
CMD ["sh", "scripts/docker-entrypoint.sh"]

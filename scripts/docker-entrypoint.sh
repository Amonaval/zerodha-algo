#!/bin/sh
# Point /app/profiles and /app/data at ONE persistent disk (Render allows a single disk per service).
set -e
if [ "${REQUIRE_PERSISTENCE:-false}" = "true" ] && [ -z "$PERSIST_DIR" ]; then
  echo "ERROR: PERSIST_DIR required" >&2
  exit 1
fi
if [ -n "$PERSIST_DIR" ]; then
  if ! grep -q " $PERSIST_DIR " /proc/mounts; then
    echo "ERROR: $PERSIST_DIR is not a mounted disk; refusing to start with ephemeral data" >&2
    exit 1
  fi
  mkdir -p "$PERSIST_DIR/profiles" "$PERSIST_DIR/data"
  rm -rf /app/profiles /app/data
  ln -s "$PERSIST_DIR/profiles" /app/profiles
  ln -s "$PERSIST_DIR/data" /app/data
  echo "Persistence: /app/profiles and /app/data -> $PERSIST_DIR"
fi
exec node backend/server.js

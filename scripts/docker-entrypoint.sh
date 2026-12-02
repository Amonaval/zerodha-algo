#!/bin/sh
# Point /app/profiles and /app/data at ONE persistent disk (Render allows a single disk per service).
set -e
if [ -n "$PERSIST_DIR" ]; then
  if ! grep -q " $PERSIST_DIR " /proc/mounts; then
    echo "WARNING: $PERSIST_DIR is not a mounted disk - profiles, snapshots and usage logs will be LOST on restart"
  fi
  mkdir -p "$PERSIST_DIR/profiles" "$PERSIST_DIR/data"
  rm -rf /app/profiles /app/data
  ln -s "$PERSIST_DIR/profiles" /app/profiles
  ln -s "$PERSIST_DIR/data" /app/data
  echo "Persistence: /app/profiles and /app/data -> $PERSIST_DIR"
fi
exec node backend/server.js

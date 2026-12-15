#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
# With {} +, find fails if any invocation fails (unlike the old {} \; predicate).
find backend scripts -name '*.js' -type f -exec sh -c '
  for file do
    node --check "$file" || exit 1
  done
' sh {} +
npm run test:backend
CI=true npm test --prefix client -- --watchAll=false --runInBand
CI=true npm run build
sh -n scripts/docker-entrypoint.sh
echo "Static syntax, backend unit tests, frontend unit tests and build completed."

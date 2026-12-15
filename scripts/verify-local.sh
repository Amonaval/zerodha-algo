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
CI=true npm run lint --prefix client
CI=true npm run typecheck --prefix client
CI=true npm test --prefix client
CI=true npm run build
sh -n scripts/docker-entrypoint.sh
echo "Static syntax, backend unit tests, frontend lint, typecheck, unit tests and build completed."

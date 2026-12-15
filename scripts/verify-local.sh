#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
find backend scripts -name '*.js' -type f -exec node --check {} \;
npm run test:backend
CI=true npm test --prefix client -- --watchAll=false --runInBand
npm run build
sh -n scripts/docker-entrypoint.sh
echo "Static syntax, backend unit tests, frontend unit tests and build completed."

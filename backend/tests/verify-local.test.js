const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

// Isolated harness: real Node syntax checking, stub npm, no app startup or network.
function runFixture(t, source) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'equitysaar-verify-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  for (const dir of ['backend', 'scripts', 'bin']) fs.mkdirSync(path.join(root, dir));
  fs.copyFileSync(path.resolve(__dirname, '../../scripts/verify-local.sh'), path.join(root, 'scripts/verify-local.sh'));
  fs.writeFileSync(path.join(root, 'backend', 'file with spaces.js'), source);
  fs.writeFileSync(path.join(root, 'scripts/docker-entrypoint.sh'), '#!/bin/sh\nexit 0\n');
  fs.writeFileSync(path.join(root, 'bin/npm'), '#!/bin/sh\nprintf "%s:%s\\n" "${CI-unset}" "$*"\n', { mode: 0o755 });
  return spawnSync('sh', [path.join(root, 'scripts/verify-local.sh')], {
    cwd: root, encoding: 'utf8', env: { ...process.env, CI: 'false', PATH: `${path.join(root, 'bin')}${path.delimiter}${process.env.PATH}` },
  });
}

test('verification fails before npm commands on a syntax error', t => {
  const result = runFixture(t, 'const = ;');
  assert.ifError(result.error);
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /SyntaxError/);
  assert.doesNotMatch(result.stdout, /test:backend|build completed/);
});

test('verification forces strict frontend tests and production build', t => {
  const result = runFixture(t, 'const valid = true;');
  assert.ifError(result.error);
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /^false:run test:backend$/m);
  assert.match(result.stdout, /^true:run lint --prefix client$/m);
  assert.match(result.stdout, /^true:test --prefix client$/m);
  assert.match(result.stdout, /^true:run build$/m);
});

import { mkdtempSync, cpSync, mkdirSync, symlinkSync, rmSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawn } from 'node:child_process';

const port=process.argv.includes('--canonical')?'5192':'5189';
const root = fileURLToPath(new URL('../', import.meta.url));
if (!existsSync(join(root, 'client/build/index.html'))) throw new Error('Build the client first');
const fixture = mkdtempSync(join(tmpdir(), 'equitysaar-browser-'));
let child;
try {
  cpSync(join(root, 'backend'), join(fixture, 'backend'), { recursive: true });
  for (const dir of ['profiles', 'data', 'client', 'logs']) mkdirSync(join(fixture, dir));
  symlinkSync(join(root, 'node_modules'), join(fixture, 'node_modules'), 'dir');
  symlinkSync(join(root, 'client/build'), join(fixture, 'client/build'), 'dir');
  child = spawn(process.execPath, ['--require', resolve(root, 'scripts/browser-fixture.cjs'), 'backend/server.js'], {
    cwd: fixture, stdio: 'inherit',
    env: { PATH: process.env.PATH || '', HOME: fixture, NODE_ENV: 'production',
      PORT: port, APP_AUTH_MODE: 'legacy', DEMO_MODE: 'true', DEMO_MODE_DB: 'true',
      LOCK_DEMO_MODE: 'true', GUEST_ACCESS: 'true', INVITE_CODES: 'fixture-invite', PROFILE_AUTH: 'true',
      ENABLE_LEGACY_BROKER: 'false', ENABLE_AUTO_TRADING: 'false',
      ENABLE_STRATEGY_ENGINE: 'false', ENABLE_TELEGRAM_BRIEF: 'false' }
  });
  for (const signal of ['SIGINT', 'SIGTERM']) process.once(signal, () => child.kill(signal));
  const code = await new Promise((resolve, reject) => {
    child.once('error', reject);
    child.once('exit', (code, signal) => resolve(code ?? (signal ? 0 : 1)));
  });
  process.exitCode = code;
} finally {
  rmSync(fixture, { recursive: true, force: true });
}

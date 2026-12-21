// Starts the real Python backend (server.py) on a temporary data directory for
// Playwright. The temporary SQLite database is removed when the server stops, so
// tests never touch ~/Desktop/NihongoQuest/data/nihongo.sqlite3.
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const appDir = resolve(here, '../..');
const repoRoot = resolve(here, '../../..');
const staticDir = join(appDir, 'dist');
const port = process.env.NQ_TEST_PORT || '4173';
const python = process.env.NQ_PYTHON || 'python3';
const dataDir = mkdtempSync(join(tmpdir(), 'nihongo-quest-e2e-'));

console.log(`[e2e] temp data dir: ${dataDir}`);

const child = spawn(
  python,
  [join(repoRoot, 'server.py'), '--host', '127.0.0.1', '--port', port, '--static-dir', staticDir, '--data-dir', dataDir],
  { cwd: repoRoot, stdio: ['ignore', 'pipe', 'pipe'] },
);

child.stdout.on('data', (chunk) => process.stdout.write(chunk));
child.stderr.on('data', (chunk) => process.stderr.write(chunk));

let cleanedUp = false;
function cleanup() {
  if (cleanedUp) return;
  cleanedUp = true;
  try {
    rmSync(dataDir, { recursive: true, force: true });
  } catch {
    // best effort
  }
}

let stopping = false;
function stop(signal = 'SIGTERM') {
  if (stopping) return;
  stopping = true;
  try {
    child.kill(signal);
  } catch {
    // already gone
  }
}

process.on('SIGTERM', () => stop('SIGTERM'));
process.on('SIGINT', () => stop('SIGINT'));
process.on('SIGHUP', () => stop('SIGHUP'));
process.on('exit', () => {
  stop();
  cleanup();
});

child.on('error', (error) => {
  console.error('[e2e] failed to start server.py:', error);
  cleanup();
  process.exit(1);
});

child.on('exit', (code, signal) => {
  cleanup();
  if (signal) process.exit(0);
  process.exit(code ?? 0);
});

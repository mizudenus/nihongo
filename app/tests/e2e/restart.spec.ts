import { spawn, type ChildProcess } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { expect, request as playwrightRequest, test, type APIRequestContext } from '@playwright/test';

async function freePort(): Promise<number> {
  return new Promise((resolvePort, reject) => {
    const probe = createServer();
    probe.once('error', reject);
    probe.listen(0, '127.0.0.1', () => {
      const address = probe.address();
      const port = address && typeof address === 'object' ? address.port : 0;
      probe.close(() => resolvePort(port));
    });
  });
}

async function startServer(port: number, dataDir: string): Promise<ChildProcess> {
  const child = spawn(
    process.env.NQ_PYTHON || 'python3',
    [
      resolve(process.cwd(), '../server.py'),
      '--host',
      '127.0.0.1',
      '--port',
      String(port),
      '--static-dir',
      resolve(process.cwd(), 'dist'),
      '--data-dir',
      dataDir,
    ],
    { stdio: ['ignore', 'pipe', 'pipe'] },
  );
  child.stdout?.resume();
  child.stderr?.resume();
  const start = Date.now();
  while (Date.now() - start < 10_000) {
    if (child.exitCode !== null) throw new Error(`Server exited early with code ${child.exitCode}`);
    try {
      const response = await fetch(`http://127.0.0.1:${port}/api/auth/session`);
      if (response.ok) {
        await response.text();
        return child;
      }
    } catch {
      // Not listening yet.
    }
    await new Promise((resolveWait) => setTimeout(resolveWait, 100));
  }
  child.kill('SIGKILL');
  throw new Error('Server did not start in time');
}

async function stopServer(child: ChildProcess): Promise<void> {
  if (child.exitCode !== null) return;
  await new Promise<void>((resolveExit) => {
    const timer = setTimeout(() => {
      child.kill('SIGKILL');
      resolveExit();
    }, 4_000);
    child.once('exit', () => {
      clearTimeout(timer);
      resolveExit();
    });
    child.kill('SIGTERM');
  });
}

test('server restart preserves accounts, sessions and saved progress', async () => {
  const dataDir = mkdtempSync(join(tmpdir(), 'nq-restart-e2e-'));
  const port = await freePort();
  const username = `persist${Date.now().toString(36)}`;
  const password = 'restart-pass-1';
  const progress = {
    version: 1,
    xp: 42,
    onboarded: true,
    lessons: { h1: { completed: true, bestAccuracy: 90, attempts: 1, lastCompletedAt: 123456 } },
    activeSession: { phase: 'feedback', answeredCount: 2, hearts: 2 },
  };
  let child: ChildProcess | null = null;
  let api: APIRequestContext | null = null;
  let fresh: APIRequestContext | null = null;

  try {
    child = await startServer(port, dataDir);
    api = await playwrightRequest.newContext({
      baseURL: `http://127.0.0.1:${port}`,
      extraHTTPHeaders: { 'X-NQ-Request': '1' },
    });

    const registered = await api.post('/api/auth/register', { data: { username, password } });
    expect(registered.status()).toBe(201);
    const put = await api.put('/api/progress', { data: { progress } });
    expect(put.status()).toBe(200);

    await stopServer(child);
    child = null;
    child = await startServer(port, dataDir);

    // The session cookie issued before the restart still authenticates.
    const session = await api.get('/api/auth/session');
    expect(session.status()).toBe(200);
    const sessionBody = (await session.json()) as { authenticated: boolean; user?: { username: string } };
    expect(sessionBody.authenticated).toBe(true);
    expect(sessionBody.user?.username).toBe(username);

    const saved = await api.get('/api/progress');
    expect(saved.status()).toBe(200);
    const savedBody = (await saved.json()) as { progress: unknown; updatedAt: number };
    expect(savedBody.progress).toEqual(progress);
    expect(typeof savedBody.updatedAt).toBe('number');

    // A fresh login against the restarted server also sees the saved progress and account.
    fresh = await playwrightRequest.newContext({
      baseURL: `http://127.0.0.1:${port}`,
      extraHTTPHeaders: { 'X-NQ-Request': '1' },
    });
    const login = await fresh.post('/api/auth/login', { data: { username, password } });
    expect(login.status()).toBe(200);
    const freshProgress = await fresh.get('/api/progress');
    expect(freshProgress.status()).toBe(200);
    expect(((await freshProgress.json()) as { progress: unknown }).progress).toEqual(progress);
  } finally {
    if (fresh) await fresh.dispose().catch(() => undefined);
    if (api) await api.dispose().catch(() => undefined);
    if (child) await stopServer(child).catch(() => undefined);
    rmSync(dataDir, { recursive: true, force: true });
  }
});

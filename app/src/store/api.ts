import type { AppState } from './state';

export interface AuthUser {
  id: number;
  username: string;
}

export type ApiErrorKind = 'http' | 'network' | 'timeout' | 'parse';

export class ApiError extends Error {
  status: number;
  kind: ApiErrorKind;

  constructor(status: number, message: string, kind: ApiErrorKind = 'http') {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.kind = kind;
  }
}

interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT';
  body?: unknown;
  timeoutMs?: number;
  keepalive?: boolean;
}

const DEFAULT_TIMEOUT_MS = 9000;
const AUTH_TIMEOUT_MS = 20000; // scrypt hashing is intentionally slow

export function isApiUnavailable(error: unknown): boolean {
  if (!(error instanceof ApiError)) return true;
  if (error.kind === 'network' || error.kind === 'timeout' || error.kind === 'parse') return true;
  return error.kind === 'http' && (error.status === 404 || error.status >= 500);
}

export function isUnauthorized(error: unknown): boolean {
  return error instanceof ApiError && error.kind === 'http' && error.status === 401;
}

async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const method = options.method ?? 'GET';
  const mutating = method !== 'GET';
  const headers: Record<string, string> = { Accept: 'application/json' };
  if (mutating) {
    headers['Content-Type'] = 'application/json';
    // Custom header + same-origin cookie: also blocks cross-site form/fetch CSRF.
    headers['X-NQ-Request'] = '1';
  }
  const init: RequestInit = {
    method,
    credentials: 'same-origin',
    headers,
    cache: 'no-store',
  };
  if (mutating) init.body = JSON.stringify(options.body ?? {});
  if (options.keepalive) init.keepalive = true;

  let timer: ReturnType<typeof setTimeout> | null = null;
  if (!options.keepalive) {
    const controller = new AbortController();
    init.signal = controller.signal;
    const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
    timer = setTimeout(() => controller.abort(), timeoutMs);
  }

  let response: Response;
  try {
    response = await fetch(path, init);
  } catch (error) {
    if (timer) clearTimeout(timer);
    const aborted = error && typeof error === 'object' && 'name' in error && (error as { name?: string }).name === 'AbortError';
    throw new ApiError(0, aborted ? 'The local server took too long to respond.' : 'Can’t reach the local server.', aborted ? 'timeout' : 'network');
  }
  if (timer) clearTimeout(timer);

  const text = await response.text();
  let data: unknown = null;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      if (response.ok) throw new ApiError(response.status, 'The local server sent an unexpected response.', 'parse');
    }
  }
  if (!response.ok) {
    const message =
      data && typeof data === 'object' && 'error' in data && typeof (data as { error?: unknown }).error === 'string'
        ? (data as { error: string }).error
        : `Request failed (${response.status}).`;
    throw new ApiError(response.status, message, 'http');
  }
  return data as T;
}

export interface SessionResponse {
  authenticated: boolean;
  user?: AuthUser;
}

export interface ProgressResponse {
  progress: unknown;
  updatedAt: number | null;
}

export function getSession(): Promise<SessionResponse> {
  return request<SessionResponse>('/api/auth/session');
}

export function register(username: string, password: string): Promise<{ user: AuthUser }> {
  return request<{ user: AuthUser }>('/api/auth/register', {
    method: 'POST',
    body: { username, password },
    timeoutMs: AUTH_TIMEOUT_MS,
  });
}

export function login(username: string, password: string): Promise<{ user: AuthUser }> {
  return request<{ user: AuthUser }>('/api/auth/login', {
    method: 'POST',
    body: { username, password },
    timeoutMs: AUTH_TIMEOUT_MS,
  });
}

export function logout(): Promise<{ ok: boolean }> {
  return request<{ ok: boolean }>('/api/auth/logout', { method: 'POST', body: {} });
}

export function getProgress(): Promise<ProgressResponse> {
  return request<ProgressResponse>('/api/progress');
}

export function putProgress(progress: AppState, options: { keepalive?: boolean } = {}): Promise<{ ok: boolean; updatedAt: number }> {
  return request<{ ok: boolean; updatedAt: number }>('/api/progress', {
    method: 'PUT',
    body: { progress },
    keepalive: options.keepalive === true,
  });
}

/** Human-friendly message for an auth/network failure while signing in. */
export function authErrorMessage(error: unknown): string {
  if (error instanceof ApiError) {
    if (error.kind === 'http' && error.status >= 400 && error.status < 500) return error.message;
    if (error.kind === 'timeout') return 'The local server took too long to respond. Please try again.';
    return 'Can’t reach the local server. Make sure Nihongo Quest is running, then try again.';
  }
  return 'Something went wrong. Please try again.';
}

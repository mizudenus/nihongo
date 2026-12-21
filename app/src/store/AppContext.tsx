import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type Dispatch,
  type ReactNode,
} from 'react';
import * as api from './api';
import { ApiError, type AuthUser, type ProgressResponse } from './api';
import {
  createDefaultState,
  loadState,
  loadStateFromKey,
  reducer,
  sanitizeState,
  saveStateToKey,
  STORAGE_KEY,
  type Action,
  type AppState,
} from './state';

export type SyncStatus = 'guest' | 'saving' | 'saved' | 'offline';

export interface AuthResult {
  ok: boolean;
  error?: string;
}

export interface BackupNotice {
  savedAt: number;
}

interface AppContextValue {
  state: AppState;
  dispatch: Dispatch<Action>;
  /** Signed-in local account, or null for guest mode. */
  user: AuthUser | null;
  /** False while the initial session/progress lookup is running. */
  authReady: boolean;
  /** Changes whenever the active profile (guest/account) changes, to remount the app tree. */
  profileKey: number;
  syncStatus: SyncStatus;
  syncLabel: string;
  serverAvailable: boolean;
  login: (username: string, password: string) => Promise<AuthResult>;
  register: (username: string, password: string) => Promise<AuthResult>;
  logout: () => Promise<void>;
  backupNotice: BackupNotice | null;
  keepBackup: () => void;
  restoreBackup: () => void;
  authNotice: string | null;
  dismissAuthNotice: () => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export function accountStorageKey(userId: number): string {
  return `${STORAGE_KEY}:user:${userId}`;
}

const LAST_USER_KEY = `${STORAGE_KEY}:last-user`;
const BACKUP_KEY = `${STORAGE_KEY}:backup`;
const SIGNED_OUT_KEY = `${STORAGE_KEY}:signed-out`;
const pendingKey = (userId: number): string => `${STORAGE_KEY}:user:${userId}:pending`;

function getStorage(): Storage | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

function readJson(storage: Storage | null, key: string): unknown {
  if (!storage) return null;
  try {
    const raw = storage.getItem(key);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function readLastUser(storage: Storage | null): AuthUser | null {
  const raw = readJson(storage, LAST_USER_KEY);
  if (!isRecord(raw) || typeof raw.id !== 'number' || typeof raw.username !== 'string') return null;
  return { id: raw.id, username: raw.username };
}

function saveLastUser(storage: Storage | null, user: AuthUser): void {
  try {
    storage?.setItem(LAST_USER_KEY, JSON.stringify({ id: user.id, username: user.username }));
  } catch {
    // ignore storage errors
  }
}

function clearLastUser(storage: Storage | null): void {
  try {
    storage?.removeItem(LAST_USER_KEY);
  } catch {
    // ignore
  }
}

function isPending(storage: Storage | null, userId: number): boolean {
  try {
    return storage?.getItem(pendingKey(userId)) === '1';
  } catch {
    return false;
  }
}

function setPending(storage: Storage | null, userId: number): void {
  try {
    storage?.setItem(pendingKey(userId), '1');
  } catch {
    // ignore
  }
}

function clearPending(storage: Storage | null, userId: number): void {
  try {
    storage?.removeItem(pendingKey(userId));
  } catch {
    // ignore
  }
}

function isSignedOutMarker(storage: Storage | null): boolean {
  try {
    return storage?.getItem(SIGNED_OUT_KEY) === '1';
  } catch {
    return false;
  }
}

function setSignedOutMarker(storage: Storage | null): void {
  try {
    storage?.setItem(SIGNED_OUT_KEY, '1');
  } catch {
    // ignore
  }
}

function clearSignedOutMarker(storage: Storage | null): void {
  try {
    storage?.removeItem(SIGNED_OUT_KEY);
  } catch {
    // ignore
  }
}

function writeBackup(storage: Storage | null, state: AppState, savedAt: number): void {
  try {
    storage?.setItem(BACKUP_KEY, JSON.stringify({ state, savedAt }));
  } catch {
    // ignore
  }
}

function readBackup(storage: Storage | null): { state: unknown; savedAt: number } | null {
  const raw = readJson(storage, BACKUP_KEY);
  if (!isRecord(raw) || !('state' in raw)) return null;
  return { state: raw.state, savedAt: typeof raw.savedAt === 'number' ? raw.savedAt : Date.now() };
}

function clearBackup(storage: Storage | null): void {
  try {
    storage?.removeItem(BACKUP_KEY);
  } catch {
    // ignore
  }
}

export function isMeaningfulState(state: AppState): boolean {
  return (
    state.onboarded ||
    state.xp > 0 ||
    Object.keys(state.items).length > 0 ||
    Object.keys(state.lessons).length > 0 ||
    Object.keys(state.daily).length > 0 ||
    state.reviewSessions > 0 ||
    state.arcade.blitzPlays > 0 ||
    state.arcade.pairsPlays > 0 ||
    state.anime.resume !== null ||
    Object.keys(state.anime.progress).length > 0 ||
    state.activeSession !== null
  );
}

function statesEqual(a: AppState, b: AppState): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

export function AppProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AppState>(() => loadState(getStorage(), Date.now()));
  const stateRef = useRef(state);
  const [user, setUser] = useState<AuthUser | null>(null);
  const userRef = useRef<AuthUser | null>(null);
  const activeKeyRef = useRef<string>(STORAGE_KEY);
  const [authReady, setAuthReady] = useState(false);
  const [profileKey, setProfileKey] = useState(0);
  const [syncStatus, setSyncStatusState] = useState<SyncStatus>('guest');
  const syncStatusRef = useRef<SyncStatus>('guest');
  const [serverAvailable, setServerAvailable] = useState(true);
  const [backupNotice, setBackupNotice] = useState<BackupNotice | null>(null);
  const [authNotice, setAuthNotice] = useState<string | null>(null);

  const pushTimerRef = useRef<number | null>(null);
  const retryTimerRef = useRef<number | null>(null);
  const pushInFlightRef = useRef(false);
  const pushAgainRef = useRef(false);
  const flushInFlightRef = useRef(false);
  const doPushRef = useRef<(opts?: { keepalive?: boolean }) => Promise<void>>(async () => {});
  const expireUserRef = useRef<(expired: AuthUser) => void>(() => {});

  const setSyncStatus = useCallback((next: SyncStatus) => {
    syncStatusRef.current = next;
    setSyncStatusState(next);
  }, []);

  const schedulePush = useCallback((delay = 700) => {
    if (typeof window === 'undefined') return;
    if (pushTimerRef.current !== null) window.clearTimeout(pushTimerRef.current);
    pushTimerRef.current = window.setTimeout(() => {
      pushTimerRef.current = null;
      void doPushRef.current?.();
    }, delay);
  }, []);

  const clearTimers = useCallback(() => {
    if (pushTimerRef.current !== null) {
      window.clearTimeout(pushTimerRef.current);
      pushTimerRef.current = null;
    }
    if (retryTimerRef.current !== null) {
      window.clearTimeout(retryTimerRef.current);
      retryTimerRef.current = null;
    }
  }, []);

  // Push the latest state for the active signed-in user.
  const doPush = useCallback(
    async (opts: { keepalive?: boolean } = {}) => {
      const activeUser = userRef.current;
      if (!activeUser) return;
      if (pushInFlightRef.current) {
        pushAgainRef.current = true;
        return;
      }
      const storage = getStorage();
      const snapshotState = stateRef.current;
      const snapshotUser = activeUser;
      clearTimers();
      pushInFlightRef.current = true;
      try {
        await api.putProgress(snapshotState, opts);
        if (userRef.current && userRef.current.id === snapshotUser.id) {
          setServerAvailable(true);
          if (stateRef.current !== snapshotState) {
            setPending(storage, snapshotUser.id);
            setSyncStatus('saving');
            schedulePush(150);
          } else {
            clearPending(storage, snapshotUser.id);
            setSyncStatus('saved');
          }
        }
      } catch (error) {
        if (api.isUnauthorized(error)) {
          if (userRef.current && userRef.current.id === snapshotUser.id) {
            expireUserRef.current(snapshotUser);
          }
        } else {
          setPending(storage, snapshotUser.id);
          if (userRef.current && userRef.current.id === snapshotUser.id) {
            const unavailable = api.isApiUnavailable(error);
            if (unavailable) setServerAvailable(false);
            setSyncStatus('offline');
            if (unavailable && retryTimerRef.current === null && typeof window !== 'undefined') {
              retryTimerRef.current = window.setTimeout(() => {
                retryTimerRef.current = null;
                const current = userRef.current;
                if (current && current.id === snapshotUser.id && isPending(getStorage(), current.id)) {
                  void doPushRef.current?.();
                }
              }, 15000);
            }
          }
        }
      } finally {
        pushInFlightRef.current = false;
        if (pushAgainRef.current) {
          pushAgainRef.current = false;
          if (userRef.current) schedulePush(100);
        }
      }
    },
    [clearTimers, schedulePush, setSyncStatus],
  );

  useEffect(() => {
    doPushRef.current = doPush;
  }, [doPush]);

  // Session expiry during background sync: fall back to guest mode and keep the
  // account's local cache (and pending marker) for a later backup/re-login.
  const expireUser = useCallback(
    (expired: AuthUser) => {
      if (!userRef.current || userRef.current.id !== expired.id) return;
      clearTimers();
      const storage = getStorage();
      clearLastUser(storage);
      activeKeyRef.current = STORAGE_KEY;
      userRef.current = null;
      setUser(null);
      const guest = loadStateFromKey(storage, STORAGE_KEY, Date.now()) ?? createDefaultState(Date.now());
      stateRef.current = guest;
      setState(guest);
      setSyncStatus('guest');
      setBackupNotice(null);
      setAuthNotice('Your session ended. Sign in again to keep syncing — unsynced progress from this browser is kept.');
      setProfileKey((key) => key + 1);
    },
    [clearTimers, setSyncStatus],
  );

  useEffect(() => {
    expireUserRef.current = expireUser;
  }, [expireUser]);

  // Boot: restore the guest profile or the signed-in account from the local server.
  useEffect(() => {
    let cancelled = false;
    const storage = getStorage();
    const now = Date.now();

    const finishGuest = (notice: string | null) => {
      activeKeyRef.current = STORAGE_KEY;
      userRef.current = null;
      setUser(null);
      const guest = loadStateFromKey(storage, STORAGE_KEY, now) ?? createDefaultState(now);
      stateRef.current = guest;
      setState(guest);
      setSyncStatus('guest');
      setBackupNotice(null);
      setAuthNotice(notice);
      setAuthReady(true);
    };

    const finishExpired = (lastUser: AuthUser | null) => {
      if (lastUser) {
        clearLastUser(storage);
        finishGuest('Your session ended. Sign in again to keep syncing.');
      } else {
        finishGuest(null);
      }
    };

    const hydrateOfflineUser = (offlineUser: AuthUser, cache: AppState | null) => {
      const accountKey = accountStorageKey(offlineUser.id);
      const chosen = cache ?? createDefaultState(now);
      activeKeyRef.current = accountKey;
      userRef.current = offlineUser;
      setUser(offlineUser);
      stateRef.current = chosen;
      setState(chosen);
      saveStateToKey(storage, accountKey, chosen);
      setSyncStatus('offline');
      setAuthNotice(
        `You’re offline. Showing saved progress for ${offlineUser.username}; changes will sync when the local server is back.`,
      );
      setAuthReady(true);
    };

    (async () => {
      const lastUser = readLastUser(storage);
      const signedOut = isSignedOutMarker(storage);
      let session: api.SessionResponse;
      try {
        session = await api.getSession();
      } catch (error) {
        if (cancelled) return;
        if (api.isApiUnavailable(error)) {
          setServerAvailable(false);
          if (!signedOut && lastUser) {
            hydrateOfflineUser(lastUser, loadStateFromKey(storage, accountStorageKey(lastUser.id), now));
          } else {
            finishGuest(null);
          }
        } else {
          finishGuest(null);
        }
        return;
      }
      if (cancelled) return;
      setServerAvailable(true);

      if (signedOut) {
        // A previous logout could not reach the server; finish clearing the cookie.
        try {
          await api.logout();
          clearSignedOutMarker(storage);
        } catch {
          // Keep the marker so the next boot can try again.
        }
        if (cancelled) return;
        clearLastUser(storage);
        finishGuest(null);
        return;
      }

      if (session.authenticated && session.user) {
        const authUser = session.user;
        const accountKey = accountStorageKey(authUser.id);
        const cache = loadStateFromKey(storage, accountKey, now);
        const pending = isPending(storage, authUser.id);
        let progressPayload: ProgressResponse;
        try {
          progressPayload = await api.getProgress();
        } catch (error) {
          if (cancelled) return;
          if (api.isUnauthorized(error)) {
            finishExpired(lastUser);
          } else if (api.isApiUnavailable(error)) {
            setServerAvailable(false);
            hydrateOfflineUser(authUser, cache);
          } else {
            finishGuest(null);
          }
          return;
        }
        if (cancelled) return;

        let chosen: AppState;
        let shouldPush = false;
        if (pending && cache && isMeaningfulState(cache)) {
          // Unsynced local changes for this account win over the server copy.
          chosen = cache;
          shouldPush = true;
        } else if (isRecord(progressPayload.progress)) {
          chosen = sanitizeState(progressPayload.progress, now);
          saveStateToKey(storage, accountKey, chosen);
          clearPending(storage, authUser.id);
        } else if (cache && isMeaningfulState(cache)) {
          chosen = cache;
          shouldPush = true;
        } else {
          chosen = cache ?? createDefaultState(now);
        }

        saveLastUser(storage, authUser);
        activeKeyRef.current = accountKey;
        userRef.current = authUser;
        setUser(authUser);
        stateRef.current = chosen;
        setState(chosen);
        saveStateToKey(storage, accountKey, chosen);
        if (shouldPush) {
          setPending(storage, authUser.id);
          setSyncStatus('saving');
          schedulePush(30);
        } else {
          setSyncStatus('saved');
        }
        setAuthReady(true);
        return;
      }

      finishExpired(lastUser);
    })();

    return () => {
      cancelled = true;
    };
    // Boot runs once per provider mount; helpers only touch refs and stable setters.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const dispatch = useCallback(
    (action: Action) => {
      const prev = stateRef.current;
      const next = reducer(prev, action);
      if (next === prev) return;
      stateRef.current = next;
      setState(next);
      const storage = getStorage();
      saveStateToKey(storage, activeKeyRef.current, next);
      const activeUser = userRef.current;
      if (activeUser) {
        setPending(storage, activeUser.id);
        setSyncStatus('saving');
        schedulePush(700);
      }
    },
    [schedulePush, setSyncStatus],
  );

  const login = useCallback(
    async (username: string, password: string): Promise<AuthResult> => {
      try {
        const { user: authUser } = await api.login(username.trim(), password);
        const progressPayload = await api.getProgress();
        const now = Date.now();
        const storage = getStorage();
        const accountKey = accountStorageKey(authUser.id);
        const serverState = isRecord(progressPayload.progress)
          ? sanitizeState(progressPayload.progress, now)
          : null;
        const currentState = stateRef.current;
        const cachedAccount = loadStateFromKey(storage, accountKey, now);
        const accountPending = isPending(storage, authUser.id);

        let chosen: AppState;
        let backupState: AppState | null = null;
        let shouldPush = false;

        if (serverState) {
          // Existing server progress is authoritative. Never silently overwrite it.
          chosen = serverState;
          if (
            accountPending &&
            cachedAccount &&
            isMeaningfulState(cachedAccount) &&
            !statesEqual(cachedAccount, chosen)
          ) {
            backupState = cachedAccount;
          } else if (isMeaningfulState(currentState) && !statesEqual(currentState, chosen)) {
            backupState = currentState;
          }
          saveStateToKey(storage, accountKey, chosen);
          clearPending(storage, authUser.id);
          setSyncStatus('saved');
        } else if (accountPending && cachedAccount && isMeaningfulState(cachedAccount)) {
          // Same account had unsynced local work and the server never stored progress.
          chosen = cachedAccount;
          saveStateToKey(storage, accountKey, chosen);
          setPending(storage, authUser.id);
          shouldPush = true;
          setSyncStatus('saving');
        } else {
          // No server progress yet: carry this browser's local progress into the account.
          chosen = currentState;
          const migrated = isMeaningfulState(currentState);
          saveStateToKey(storage, accountKey, chosen);
          setPending(storage, authUser.id);
          shouldPush = true;
          setSyncStatus('saving');
          if (migrated) {
            try {
              storage?.removeItem(STORAGE_KEY);
            } catch {
              // ignore storage errors
            }
          }
        }

        saveLastUser(storage, authUser);
        clearSignedOutMarker(storage);
        setServerAvailable(true);
        activeKeyRef.current = accountKey;
        userRef.current = authUser;
        setUser(authUser);
        stateRef.current = chosen;
        setState(chosen);
        setAuthNotice(null);
        if (backupState) {
          writeBackup(storage, backupState, now);
          setBackupNotice({ savedAt: now });
        } else {
          setBackupNotice(null);
        }
        setProfileKey((key) => key + 1);
        if (shouldPush) schedulePush(30);
        return { ok: true };
      } catch (error) {
        return { ok: false, error: api.authErrorMessage(error) };
      }
    },
    [schedulePush, setSyncStatus],
  );

  const register = useCallback(
    async (username: string, password: string): Promise<AuthResult> => {
      try {
        const { user: authUser } = await api.register(username.trim(), password);
        const storage = getStorage();
        const accountKey = accountStorageKey(authUser.id);
        const currentState = stateRef.current;
        const migrated = isMeaningfulState(currentState);
        saveStateToKey(storage, accountKey, currentState);
        setPending(storage, authUser.id);
        if (migrated) {
          try {
            storage?.removeItem(STORAGE_KEY);
          } catch {
            // ignore storage errors
          }
        }
        saveLastUser(storage, authUser);
        clearSignedOutMarker(storage);
        setServerAvailable(true);
        activeKeyRef.current = accountKey;
        userRef.current = authUser;
        setUser(authUser);
        stateRef.current = currentState;
        setState(currentState);
        setSyncStatus('saving');
        setBackupNotice(null);
        setAuthNotice(null);
        setProfileKey((key) => key + 1);
        schedulePush(20);
        return { ok: true };
      } catch (error) {
        return { ok: false, error: api.authErrorMessage(error) };
      }
    },
    [schedulePush, setSyncStatus],
  );

  const logout = useCallback(async () => {
    const storage = getStorage();
    clearTimers();
    const activeUser = userRef.current;
    if (activeUser && isPending(storage, activeUser.id)) {
      // Best-effort flush so recent answers are not lost before the cookie is cleared.
      // Only clear the pending marker when the server actually accepted the save.
      try {
        await Promise.race([
          api.putProgress(stateRef.current).then(() => {
            clearPending(storage, activeUser.id);
          }),
          new Promise((resolve) => window.setTimeout(resolve, 2500)),
        ]);
      } catch {
        // Keep the pending marker/account cache for a later backup or re-login.
      }
    }
    let loggedOutOnServer = true;
    try {
      await api.logout();
      clearSignedOutMarker(storage);
    } catch {
      loggedOutOnServer = false;
      setSignedOutMarker(storage);
    }
    clearLastUser(storage);
    activeKeyRef.current = STORAGE_KEY;
    userRef.current = null;
    setUser(null);
    const guest = loadStateFromKey(storage, STORAGE_KEY, Date.now()) ?? createDefaultState(Date.now());
    stateRef.current = guest;
    setState(guest);
    setSyncStatus('guest');
    setBackupNotice(null);
    setAuthNotice(null);
    setServerAvailable(loggedOutOnServer);
    setProfileKey((key) => key + 1);
  }, [clearTimers, setSyncStatus]);

  const keepBackup = useCallback(() => {
    // Leave the stored backup and guest copy in place as a local safety net.
    setBackupNotice(null);
  }, []);

  const restoreBackup = useCallback(() => {
    const activeUser = userRef.current;
    const storage = getStorage();
    const backup = readBackup(storage);
    if (!activeUser || !backup) {
      setBackupNotice(null);
      return;
    }
    const now = Date.now();
    const restored = sanitizeState(backup.state, now);
    const key = accountStorageKey(activeUser.id);
    saveStateToKey(storage, key, restored);
    stateRef.current = restored;
    setState(restored);
    setPending(storage, activeUser.id);
    setSyncStatus('saving');
    clearBackup(storage);
    setBackupNotice(null);
    setProfileKey((keyValue) => keyValue + 1);
    schedulePush(20);
  }, [schedulePush, setSyncStatus]);

  const dismissAuthNotice = useCallback(() => setAuthNotice(null), []);

  // Flush pending progress when the page is hidden or closing, and retry when back online.
  useEffect(() => {
    const flush = () => {
      const activeUser = userRef.current;
      if (!activeUser) return;
      const storage = getStorage();
      const snapshotState = stateRef.current;
      saveStateToKey(storage, activeKeyRef.current, snapshotState);
      if (pushTimerRef.current !== null) {
        window.clearTimeout(pushTimerRef.current);
        pushTimerRef.current = null;
      }
      if (pushInFlightRef.current || flushInFlightRef.current) {
        pushAgainRef.current = true;
        return;
      }
      if (!isPending(storage, activeUser.id)) return;
      flushInFlightRef.current = true;
      api
        .putProgress(snapshotState, { keepalive: true })
        .then(() => {
          if (userRef.current && userRef.current.id === activeUser.id && stateRef.current === snapshotState) {
            clearPending(storage, activeUser.id);
            setSyncStatus('saved');
            setServerAvailable(true);
          }
        })
        .catch((error) => {
          if (userRef.current && userRef.current.id === activeUser.id) {
            if (api.isUnauthorized(error)) {
              expireUserRef.current(activeUser);
            } else {
              setSyncStatus('offline');
              setServerAvailable(false);
            }
          }
        })
        .finally(() => {
          flushInFlightRef.current = false;
          if (pushAgainRef.current) {
            pushAgainRef.current = false;
            if (userRef.current) schedulePush(100);
          }
        });
    };
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') flush();
    };
    const onPageHide = () => flush();
    const onOnline = () => {
      const activeUser = userRef.current;
      if (!activeUser) {
        setServerAvailable(true);
        return;
      }
      const storage = getStorage();
      if (isPending(storage, activeUser.id)) {
        setSyncStatus('saving');
        void doPushRef.current?.();
        return;
      }
      void api
        .getSession()
        .then((session) => {
          if (!userRef.current || userRef.current.id !== activeUser.id) return;
          if (session.authenticated && session.user && session.user.id === activeUser.id) {
            setServerAvailable(true);
            setSyncStatus('saved');
          } else if (!session.authenticated) {
            expireUserRef.current(activeUser);
          }
        })
        .catch(() => {
          // Still offline; stay on the cached profile.
        });
    };
    window.addEventListener('pagehide', onPageHide);
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('online', onOnline);
    return () => {
      window.removeEventListener('pagehide', onPageHide);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('online', onOnline);
      if (pushTimerRef.current !== null) window.clearTimeout(pushTimerRef.current);
      if (retryTimerRef.current !== null) window.clearTimeout(retryTimerRef.current);
    };
  }, [schedulePush, setSyncStatus]);

  const syncLabel = !user
    ? serverAvailable
      ? 'Guest · saved locally'
      : 'Offline · saved locally'
    : syncStatus === 'saving'
      ? 'Saving…'
      : syncStatus === 'saved'
        ? 'Saved'
        : syncStatus === 'offline'
          ? 'Offline'
          : 'Saved';

  const value: AppContextValue = {
    state,
    dispatch,
    user,
    authReady,
    profileKey,
    syncStatus,
    syncLabel,
    serverAvailable,
    login,
    register,
    logout,
    backupNotice,
    keepBackup,
    restoreBackup,
    authNotice,
    dismissAuthNotice,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}

export { ApiError };

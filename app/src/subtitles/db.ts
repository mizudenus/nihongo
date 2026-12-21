import type { DeckDrillRecord, DeckProgress, DeckResume, SubtitleDeck } from './types';

/**
 * Local-only storage for imported subtitle decks and their study progress.
 * Everything lives in this browser's IndexedDB database — there is no network code
 * in this module and deck contents are never part of the account/sync state.
 */

const DB_NAME = 'nihongo-quest-subtitles';
const DB_VERSION = 1;
const DECKS = 'decks';
const PROGRESS = 'progress';

export const SUBTITLE_DB_NAME = DB_NAME;

export function isIndexedDbAvailable(): boolean {
  try {
    return typeof indexedDB !== 'undefined';
  } catch {
    return false;
  }
}

let dbPromise: Promise<IDBDatabase> | null = null;

function openDb(): Promise<IDBDatabase> {
  if (!isIndexedDbAvailable()) {
    return Promise.reject(new Error('This browser does not allow local IndexedDB storage.'));
  }
  if (!dbPromise) {
    dbPromise = new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open(DB_NAME, DB_VERSION);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(DECKS)) db.createObjectStore(DECKS, { keyPath: 'id' });
        if (!db.objectStoreNames.contains(PROGRESS)) db.createObjectStore(PROGRESS, { keyPath: 'deckId' });
      };
      request.onsuccess = () => {
        const db = request.result;
        db.onversionchange = () => db.close();
        resolve(db);
      };
      request.onerror = () => reject(request.error ?? new Error('Could not open local subtitle storage.'));
      request.onblocked = () => reject(new Error('Local subtitle storage is blocked by another tab.'));
    }).catch((error) => {
      dbPromise = null;
      throw error;
    });
  }
  return dbPromise;
}

function requestToPromise<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('Local subtitle storage request failed.'));
  });
}

function txDone(tx: IDBTransaction): Promise<void> {
  return new Promise<void>((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error('Local subtitle storage transaction failed.'));
    tx.onabort = () => reject(tx.error ?? new Error('Local subtitle storage transaction was aborted.'));
  });
}

export async function listDecks(): Promise<SubtitleDeck[]> {
  const db = await openDb();
  const tx = db.transaction(DECKS, 'readonly');
  const decks = await requestToPromise(tx.objectStore(DECKS).getAll() as IDBRequest<SubtitleDeck[]>);
  return decks.sort((a, b) => b.updatedAt - a.updatedAt || a.title.localeCompare(b.title));
}

export async function getDeck(id: string): Promise<SubtitleDeck | undefined> {
  const db = await openDb();
  const tx = db.transaction(DECKS, 'readonly');
  return requestToPromise(tx.objectStore(DECKS).get(id) as IDBRequest<SubtitleDeck | undefined>);
}

export async function putDeck(deck: SubtitleDeck): Promise<void> {
  const db = await openDb();
  const tx = db.transaction(DECKS, 'readwrite');
  tx.objectStore(DECKS).put(deck);
  await txDone(tx);
}

/** Deletes a deck and its local progress together. */
export async function deleteDeck(id: string): Promise<void> {
  const db = await openDb();
  const tx = db.transaction([DECKS, PROGRESS], 'readwrite');
  tx.objectStore(DECKS).delete(id);
  tx.objectStore(PROGRESS).delete(id);
  await txDone(tx);
}

/** Removes every imported deck and all local deck progress. */
export async function clearDecks(): Promise<void> {
  const db = await openDb();
  const tx = db.transaction([DECKS, PROGRESS], 'readwrite');
  tx.objectStore(DECKS).clear();
  tx.objectStore(PROGRESS).clear();
  await txDone(tx);
}

export async function listProgress(): Promise<DeckProgress[]> {
  const db = await openDb();
  const tx = db.transaction(PROGRESS, 'readonly');
  const rows = await requestToPromise(tx.objectStore(PROGRESS).getAll() as IDBRequest<DeckProgress[]>);
  return rows.map((row) => sanitizeDeckProgress(row, row.deckId));
}

export async function getProgress(deckId: string): Promise<DeckProgress | undefined> {
  const db = await openDb();
  const tx = db.transaction(PROGRESS, 'readonly');
  const row = await requestToPromise(tx.objectStore(PROGRESS).get(deckId) as IDBRequest<DeckProgress | undefined>);
  return row ? sanitizeDeckProgress(row, deckId) : undefined;
}

export async function putProgress(progress: DeckProgress): Promise<void> {
  const db = await openDb();
  const tx = db.transaction(PROGRESS, 'readwrite');
  tx.objectStore(PROGRESS).put(progress);
  await txDone(tx);
}

export async function deleteProgress(deckId: string): Promise<void> {
  const db = await openDb();
  const tx = db.transaction(PROGRESS, 'readwrite');
  tx.objectStore(PROGRESS).delete(deckId);
  await txDone(tx);
}

/* ------------------------------------------------------------------ */
/* Progress helpers                                                    */
/* ------------------------------------------------------------------ */

export function emptyDeckProgress(deckId: string): DeckProgress {
  return { deckId, sessions: 0, bestScore: 0, lastScore: 0, lastStudiedAt: 0, resume: null };
}

export function sanitizeDeckResume(raw: unknown): DeckResume | null {
  if (!raw || typeof raw !== 'object') return null;
  const value = raw as Record<string, unknown>;
  const seed = Number(value.seed);
  if (!Number.isFinite(seed)) return null;
  const drillIndex = Math.max(0, Math.floor(Number(value.drillIndex) || 0));
  const records: DeckDrillRecord[] = [];
  const seen = new Set<string>();
  if (Array.isArray(value.records)) {
    for (const entry of value.records) {
      if (!entry || typeof entry !== 'object') continue;
      const record = entry as Record<string, unknown>;
      if (typeof record.drillId !== 'string' || record.drillId.length === 0 || seen.has(record.drillId)) continue;
      seen.add(record.drillId);
      records.push({
        drillId: record.drillId.slice(0, 80),
        correct: record.correct === true,
        response: typeof record.response === 'string' ? record.response.slice(0, 400) : '',
      });
    }
  }
  const startedAt = Number(value.startedAt) || 0;
  const updatedAt = Number(value.updatedAt) || 0;
  return {
    seed: seed >>> 0,
    drillIndex,
    records,
    startedAt,
    updatedAt,
  };
}

export function sanitizeDeckProgress(raw: unknown, deckId: string): DeckProgress {
  const base = emptyDeckProgress(deckId);
  if (!raw || typeof raw !== 'object') return base;
  const value = raw as Record<string, unknown>;
  return {
    deckId,
    sessions: Math.max(0, Math.floor(Number(value.sessions) || 0)),
    bestScore: Math.min(100, Math.max(0, Math.round(Number(value.bestScore) || 0))),
    lastScore: Math.min(100, Math.max(0, Math.round(Number(value.lastScore) || 0))),
    lastStudiedAt: Number(value.lastStudiedAt) || 0,
    resume: sanitizeDeckResume(value.resume),
  };
}

/** Percentage score for a set of drill records. */
export function deckScorePercent(records: readonly DeckDrillRecord[]): number {
  if (records.length === 0) return 0;
  const correct = records.filter((record) => record.correct).length;
  return Math.round((correct / records.length) * 100);
}

export function newDeckId(): string {
  try {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
      return `deck-${crypto.randomUUID()}`;
    }
  } catch {
    // fall through to the timestamp-based id
  }
  return `deck-${Date.now().toString(36)}-${Math.floor(Math.random() * 0xffffffff).toString(36)}`;
}

/**
 * /store/localStore.js
 * Local persistence layer.
 *  - Reading progress + library  -> IndexedDB ("manga-vault" / "library")
 *  - Lightweight UI preferences  -> localStorage ("mv:prefs")
 *
 * Library entry shape:
 * {
 *   mangaId:       string  (primary key)
 *   title:         string
 *   cover:         string  (cover image URL)
 *   status:        'reading' | 'completed' | 'planned'
 *   lastChapterId: string | null
 *   lastChapter:   string | null   (human label, e.g. "Ch. 12")
 *   lastPage:      number          (1-based page inside the chapter)
 *   progress:      number          (0..100, % of chapters read)
 *   updatedAt:     number          (epoch ms)
 * }
 */

const DB_NAME = 'manga-vault';
const DB_VERSION = 1;
const STORE = 'library';

export const STATUSES = ['reading', 'completed', 'planned'];

let dbPromise = null;

function openDB() {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE)) {
        const store = db.createObjectStore(STORE, { keyPath: 'mangaId' });
        store.createIndex('status', 'status');
        store.createIndex('updatedAt', 'updatedAt');
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  return dbPromise;
}

function tx(mode, fn) {
  return openDB().then(
    (db) =>
      new Promise((resolve, reject) => {
        const t = db.transaction(STORE, mode);
        const store = t.objectStore(STORE);
        const result = fn(store);
        t.oncomplete = () => resolve(result?.result ?? result);
        t.onerror = () => reject(t.error);
      })
  );
}

/* ------------------------- CRUD ------------------------- */

export function getEntry(mangaId) {
  return tx('readonly', (store) => store.get(mangaId)).then((r) => r || null);
}

export function getAllEntries() {
  return tx('readonly', (store) => store.getAll()).then((r) => r || []);
}

/** Lightweight map of mangaId -> status, for quick-track badges on grids. */
export async function getStatusMap() {
  const all = await getAllEntries();
  const map = {};
  for (const e of all) map[e.mangaId] = e.status;
  return map;
}

/** Insert or merge-update an entry. Returns the saved entry. */
export async function saveEntry(partial) {
  if (!partial?.mangaId) throw new Error('saveEntry: mangaId is required');
  const existing = (await getEntry(partial.mangaId)) || {
    status: 'reading',
    lastChapterId: null,
    lastChapter: null,
    lastPage: 1,
    progress: 0,
  };
  const entry = { ...existing, ...partial, updatedAt: Date.now() };
  await tx('readwrite', (store) => store.put(entry));
  return entry;
}

export function deleteEntry(mangaId) {
  return tx('readwrite', (store) => store.delete(mangaId));
}

export function clearAll() {
  return tx('readwrite', (store) => store.clear());
}

/* --------------------- Export / Import --------------------- */

const EXPORT_VERSION = 1;

export async function exportData() {
  return {
    app: 'manga-vault',
    version: EXPORT_VERSION,
    exportedAt: new Date().toISOString(),
    prefs: getPrefs(),
    library: await getAllEntries(),
  };
}

function isValidEntry(e) {
  return (
    e &&
    typeof e.mangaId === 'string' &&
    e.mangaId.length > 0 &&
    (e.status == null || STATUSES.includes(e.status))
  );
}

/**
 * Import previously exported data.
 * mode: 'merge' keeps the most recently updated entry per manga,
 *       'overwrite' wipes the library first.
 * Returns { imported, skipped }.
 */
export async function importData(json, mode = 'merge') {
  if (!json || json.app !== 'manga-vault' || !Array.isArray(json.library)) {
    throw new Error('Invalid file: not a MangaVault export.');
  }

  const incoming = json.library.filter(isValidEntry);
  const skipped = json.library.length - incoming.length;

  if (mode === 'overwrite') {
    await clearAll();
    for (const entry of incoming) {
      await tx('readwrite', (store) => store.put({ updatedAt: Date.now(), ...entry }));
    }
  } else {
    for (const entry of incoming) {
      const current = await getEntry(entry.mangaId);
      if (!current || (entry.updatedAt || 0) >= (current.updatedAt || 0)) {
        await tx('readwrite', (store) => store.put({ ...current, ...entry }));
      }
    }
  }

  if (json.prefs && typeof json.prefs === 'object') {
    setPrefs({ ...getPrefs(), ...json.prefs });
  }

  return { imported: incoming.length, skipped };
}

/* ------------------------- Prefs ------------------------- */

const PREFS_KEY = 'mv:prefs';
const DEFAULT_PREFS = {
  readerMode: 'scroll', // 'scroll' | 'page'
  imageQuality: 'data', // 'data' | 'data-saver'
};

export function getPrefs() {
  try {
    return { ...DEFAULT_PREFS, ...JSON.parse(localStorage.getItem(PREFS_KEY) || '{}') };
  } catch {
    return { ...DEFAULT_PREFS };
  }
}

export function setPrefs(patch) {
  const next = { ...getPrefs(), ...patch };
  localStorage.setItem(PREFS_KEY, JSON.stringify(next));
  return next;
}

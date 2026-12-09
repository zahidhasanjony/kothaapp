import {
  AUDIO_RETENTION_MS,
  type GeneratedAudioTake,
  type SavedAudioRecord,
} from '../types/story';

const DB_NAME = 'kothakatha_audio_library_v1';
const DB_VERSION = 1;
const STORE_NAME = 'saved_audio';

function openAudioDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB is unavailable in this browser.'));
      return;
    }

    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        const store = db.createObjectStore(STORE_NAME, { keyPath: 'id' });
        store.createIndex('by_owner', 'ownerId', { unique: false });
        store.createIndex('by_expires', 'expiresAtMs', { unique: false });
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error('Failed to open audio library database.'));
  });
}

function runTransaction<T>(
  db: IDBDatabase,
  mode: IDBTransactionMode,
  executor: (store: IDBObjectStore, resolve: (val: T) => void, reject: (err: unknown) => void) => void,
): Promise<T> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, mode);
    const store = tx.objectStore(STORE_NAME);
    tx.onerror = () => reject(tx.error || new Error('Audio library transaction failed.'));
    executor(store, resolve, reject);
  });
}

/**
 * Deletes any saved audio records whose 3-day (72-hour) retention window has elapsed.
 */
export async function purgeExpiredAudioRecords(nowMs = Date.now()): Promise<number> {
  const db = await openAudioDb();
  try {
    return await runTransaction<number>(db, 'readwrite', (store, resolve, reject) => {
      const idx = store.index('by_expires');
      const range = IDBKeyRange.upperBound(nowMs);
      const cursorReq = idx.openCursor(range);
      let deletedCount = 0;

      cursorReq.onsuccess = () => {
        const cursor = cursorReq.result;
        if (cursor) {
          cursor.delete();
          deletedCount++;
          cursor.continue();
        } else {
          resolve(deletedCount);
        }
      };
      cursorReq.onerror = () => reject(cursorReq.error);
    });
  } finally {
    db.close();
  }
}

/**
 * Saves a generated Bengali WAV take in the user's persistent Library archive for 3 full days (72h).
 */
export async function saveGeneratedAudioFor3Days(
  ownerId: string,
  take: GeneratedAudioTake,
  scriptPreview: string,
): Promise<SavedAudioRecord> {
  const now = Date.now();
  await purgeExpiredAudioRecords(now).catch(() => {});

  const createdAtMs = take.createdAtMs || now;
  const record: SavedAudioRecord = {
    id: take.id,
    ownerId,
    title: take.title.trim() || 'বাংলা গল্প',
    model: take.model,
    mode: take.mode,
    voiceLabel: take.voiceLabel,
    styleLabel: take.styleLabel,
    scriptPreview: scriptPreview.replace(/\s+/g, ' ').trim().slice(0, 180),
    audioBlob: take.audioBlob,
    durationSec: take.durationSec,
    sampleRate: take.sampleRate || 24000,
    sizeBytes: take.audioBlob.size,
    segmentsCount: take.segmentsCount,
    seed: take.seed,
    createdAtMs,
    expiresAtMs: createdAtMs + AUDIO_RETENTION_MS,
  };

  const db = await openAudioDb();
  try {
    await runTransaction<void>(db, 'readwrite', (store, resolve, reject) => {
      const req = store.put(record);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
    return record;
  } finally {
    db.close();
  }
}

/**
 * Lists all active (non-expired, within 3-day window) saved audio recordings for the signed-in user.
 */
export async function listUserSavedAudio(ownerId: string): Promise<SavedAudioRecord[]> {
  const now = Date.now();
  await purgeExpiredAudioRecords(now).catch(() => {});

  const db = await openAudioDb();
  try {
    const records = await runTransaction<SavedAudioRecord[]>(db, 'readonly', (store, resolve, reject) => {
      const idx = store.index('by_owner');
      const req = idx.getAll(ownerId);
      req.onsuccess = () => {
        const list = (req.result as SavedAudioRecord[] | undefined) || [];
        resolve(list);
      };
      req.onerror = () => reject(req.error);
    });

    return records
      .filter((item) => item.ownerId === ownerId && item.expiresAtMs > now)
      .sort((a, b) => b.createdAtMs - a.createdAtMs);
  } finally {
    db.close();
  }
}

/**
 * Deletes a saved audio recording owned by the signed-in user.
 */
export async function deleteSavedAudioRecord(id: string, ownerId: string): Promise<void> {
  const db = await openAudioDb();
  try {
    await runTransaction<void>(db, 'readwrite', (store, resolve, reject) => {
      const getReq = store.get(id);
      getReq.onsuccess = () => {
        const existing = getReq.result as SavedAudioRecord | undefined;
        if (!existing || existing.ownerId !== ownerId) {
          resolve();
          return;
        }
        const delReq = store.delete(id);
        delReq.onsuccess = () => resolve();
        delReq.onerror = () => reject(delReq.error);
      };
      getReq.onerror = () => reject(getReq.error);
    });
  } finally {
    db.close();
  }
}

export function formatExpiryCountdown(expiresAtMs: number, nowMs = Date.now()): string {
  const remainingMs = Math.max(0, expiresAtMs - nowMs);
  if (remainingMs <= 0) return 'Expired';

  const totalMinutes = Math.floor(remainingMs / 60000);
  const days = Math.floor(totalMinutes / (60 * 24));
  const hours = Math.floor((totalMinutes % (60 * 24)) / 60);
  const minutes = totalMinutes % 60;

  if (days >= 1) {
    return `Expires in ${days}d ${hours}h`;
  }
  if (hours >= 1) {
    return `Expires in ${hours}h ${minutes}m`;
  }
  return `Expires in ${Math.max(1, minutes)}m`;
}

export function formatAudioFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 KB';
  if (bytes >= 1024 * 1024) {
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  }
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

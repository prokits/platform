/** The learner's home directory and the lab's clock, kept in this browser between visits. */

export type Kept = { home: Uint8Array | null; time: number };

const NAME = "setpoint-lab";
const STORE = "machine";
const KEY = "gull";

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(NAME, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function withStore<T>(mode: IDBTransactionMode, work: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await open();
  try {
    return await new Promise<T>((resolve, reject) => {
      const request = work(db.transaction(STORE, mode).objectStore(STORE));
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  } finally {
    db.close();
  }
}

export const keep = (kept: Kept): Promise<unknown> => withStore("readwrite", (store) => store.put(kept, KEY));

/** What was kept, or null. A browser that stores nothing (a private window, say) is no reason to fail. */
export const recall = (): Promise<Kept | null> => withStore<Kept | undefined>("readonly", (store) => store.get(KEY)).then((kept) => kept ?? null, () => null);

export const forget = (): Promise<unknown> => withStore("readwrite", (store) => store.delete(KEY));

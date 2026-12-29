/** The learner's home directories, on gull and on desk, and the clock of each machine, kept in this browser between visits. */
import type { MachineName } from "./states";

/** `home` is the one on gull, and `blank` the one on the gull that has been installed anew. */
export type Kept = { home: Uint8Array | null; blank?: Uint8Array | null; desk?: Uint8Array | null; times: Partial<Record<MachineName, number>> };
/** As it was kept when there was only one machine. */
type Before = { home: Uint8Array | null; time: number };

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
export const recall = (): Promise<Kept | null> =>
  withStore<Kept | Before | undefined>("readonly", (store) => store.get(KEY)).then(
    (kept) => (!kept ? null : "times" in kept ? kept : { home: kept.home, times: { "core-start": kept.time } }),
    () => null,
  );

export const forget = (): Promise<unknown> => withStore("readwrite", (store) => store.delete(KEY));

import { openDB } from 'idb';

const DB_NAME = 'local-ledger';
const DB_VERSION = 2;
export const STORE = 'transactions';

let dbPromise = null;
let persistRequested = false;

export function getDb() {
  if (!dbPromise) {
    dbPromise = openDB(DB_NAME, DB_VERSION, {
      upgrade(db, oldVersion, _newVersion, tx) {
        if (oldVersion < 1) {
          const store = db.createObjectStore(STORE, { keyPath: 'id', autoIncrement: true });
          store.createIndex('by_date', 'date');
        }
        // Version 1 databases also carry a by_type index that no query uses.
        if (oldVersion === 1) {
          tx.objectStore(STORE).deleteIndex('by_type');
        }
      },
    });

    if (!persistRequested) {
      persistRequested = true;
      navigator.storage?.persist?.().catch(() => {});
    }
  }
  return dbPromise;
}

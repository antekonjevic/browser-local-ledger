import { openDB } from 'idb';

const DB_NAME = 'local-ledger';
const DB_VERSION = 2;
const STORE = 'transactions';

let dbPromise = null;
let persistRequested = false;
let notify = () => {};

// `listener` is called with 'blocked' while another tab holds the database back from an upgrade,
// and with 'outdated' when another tab needs a newer database than this tab knows.
export function onDbEvent(listener) {
  notify = listener;
}

function getDb() {
  if (!dbPromise) {
    const opening = openDB(DB_NAME, DB_VERSION, {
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
      blocked() {
        notify('blocked');
      },
      // Another tab wants to upgrade the database, and has to wait until this connection is closed.
      // A null version means the database is being deleted.
      blocking(_currentVersion, newVersion, event) {
        event.target.close();
        forget(opening);
        if (newVersion !== null) notify('outdated');
      },
      terminated() {
        forget(opening);
      },
    });
    dbPromise = opening;
    // A failed open is not kept, so the next attempt starts afresh.
    opening.catch(() => forget(opening));

    if (!persistRequested) {
      persistRequested = true;
      navigator.storage?.persist?.().catch(() => {});
    }
  }
  return dbPromise;
}

function forget(opening) {
  if (dbPromise === opening) dbPromise = null;
}

// Runs `work` on the object store in one IndexedDB transaction, which is undone as a whole when
// anything fails. Resolves only once the transaction is complete.
export async function withStore(mode, work) {
  let opening = getDb();
  let db;
  let tx;
  try {
    db = await opening;
    try {
      tx = db.transaction(STORE, mode);
    } catch {
      // The browser closed the connection. Nothing has been written yet, so use a new one.
      forget(opening);
      opening = getDb();
      db = await opening;
      tx = db.transaction(STORE, mode);
    }
    const result = await work(tx.store);
    await tx.done;
    return result;
  } catch (e) {
    tx?.done.catch(() => {});
    // When storage runs out, the request may only say "aborted"; the transaction has the reason.
    const cause = tx?.error ?? e;
    try {
      tx?.abort();
    } catch {
      // Already finished or aborted.
    }
    // The connection itself may be broken, so the next attempt gets a new one.
    if (cause instanceof DOMException) {
      db?.close();
      forget(opening);
    }
    throw explain(cause, mode === 'readwrite');
  }
}

// Browser storage errors are technical, and often have no message at all.
export function explain(error, writing = false) {
  if (!(error instanceof DOMException)) return error;
  const notSaved = writing ? 'Nothing was saved. ' : '';
  if (error.name === 'QuotaExceededError') {
    return new Error(
      `${notSaved}There is no space left in this browser's storage. Free up some space on this device, then try again.`,
    );
  }
  if (error.name === 'VersionError') {
    return new Error(
      `${notSaved}This tab uses an older version of the app. Reload the page to go on. If you were typing, copy your text first.`,
    );
  }
  return new Error(
    `${notSaved}The browser could not use its storage. Try again. If that does not help, check that the device has free space, then restart the browser.`,
  );
}

// Storage on the phone (IndexedDB) for studying without internet.
//   packs   saved topics and essay papers        "<student>|topic|<id>"
//   images  pictures in saved topics             "<picture id>"
//   tests   tests in progress or finished here   "<session id>"
//   outbox  what still has to be sent to Bambo   "<student>|<what>|<id>"
// Everything belongs to one student; another login on the same phone never sees it.
const NAME = "bambo-offline";
const STORES = ["packs", "images", "tests", "outbox"];

export const canStore = () => typeof indexedDB !== "undefined";
let opening = null;
function open() {
  if (!canStore()) return Promise.reject(new Error("No storage in this browser"));
  opening ||= new Promise((resolve, reject) => {
    const req = indexedDB.open(NAME, 1);
    req.onupgradeneeded = () => STORES.forEach((s) => req.result.objectStoreNames.contains(s) || req.result.createObjectStore(s));
    req.onsuccess = () => {
      req.result.onclose = () => { opening = null; }; // iPhones close it after a long time in the background
      resolve(req.result);
    };
    req.onerror = () => { opening = null; reject(req.error); };
  });
  return opening;
}
async function run(store, mode, work, again = true) {
  const db = await open();
  let tx;
  try {
    tx = db.transaction(store, mode);
  } catch (e) {
    if (!again) throw e;
    opening = null; // the connection had gone stale: open a new one, once
    return run(store, mode, work, false);
  }
  return new Promise((resolve, reject) => {
    const req = work(tx.objectStore(store));
    tx.oncomplete = () => resolve(req?.result);
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error || new Error("The phone's storage is full"));
  });
}
export const read = (store, key) => run(store, "readonly", (s) => s.get(key));
export const write = (store, key, value) => run(store, "readwrite", (s) => s.put(value, key));
export const remove = (store, key) => run(store, "readwrite", (s) => s.delete(key));
export const readAll = (store) => run(store, "readonly", (s) => s.getAll());
export const keysOf = (store) => run(store, "readonly", (s) => s.getAllKeys());

// Changes to one record read it, then write it back. Two at once would lose one, so they take turns.
let turn = Promise.resolve();
export function inTurn(work) {
  const mine = turn.then(work);
  turn = mine.catch(() => {});
  return mine;
}

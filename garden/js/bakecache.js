// A cache, kept between visits in IndexedDB, for the slow startup work that
// always comes out the same: the painted textures (textures.js) and the
// island's height field and terrain colours (terrain.js). Together they are
// about two seconds of every load; with the cache a reload copies them back
// instead of computing them again.
//
// Each entry is stored under a name ('tex:marble', 'terrain') with a
// fingerprint of everything that went into it: the source code of the
// functions that made it (Function.prototype.toString) and their inputs. A
// change to that code, to the noise in util.js, to the texture quality or to
// the island's layout (a new game moves the paths) changes the fingerprint,
// and the entry is simply made again and replaced. One entry per name, so the
// store never grows. BAKE_VERSION throws everything away if ever needed.
//
// Everything here fails soft: no IndexedDB (private windows, blocked storage,
// a slow or broken database) only means the work is done as before. ?bake=0
// turns the cache off for one load.

const BAKE_VERSION = 1;
const DB_NAME = 'garden-bake';
const STORE = 'bake';
const OPEN_TIMEOUT_MS = 2500;

const enabled = typeof indexedDB !== 'undefined' && new URLSearchParams(globalThis.location?.search ?? '').get('bake') !== '0';
const loaded = new Map(); // name -> { hash, data } read at startup
const pending = new Map(); // name -> { hash, data } still to be written
let settled = false;
let flushTimer = 0;

function openDb() {
    return new Promise((resolve, reject) => {
        const req = indexedDB.open(DB_NAME, BAKE_VERSION);
        req.onupgradeneeded = () => {
            const db = req.result;
            if (db.objectStoreNames.contains(STORE)) db.deleteObjectStore(STORE);
            db.createObjectStore(STORE);
        };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
        req.onblocked = () => reject(new Error('bake cache blocked'));
    });
}

let dbPromise = null;
const db = () => (dbPromise ??= openDb());

// Started as soon as this module loads, so the read runs while the rest of the garden's scripts arrive.
const ready = !enabled
    ? Promise.resolve()
    : Promise.race([
          (async () => {
              const d = await db();
              await new Promise((resolve, reject) => {
                  const tx = d.transaction(STORE, 'readonly');
                  const st = tx.objectStore(STORE);
                  const keys = st.getAllKeys();
                  const vals = st.getAll();
                  tx.oncomplete = () => {
                      keys.result.forEach((k, i) => loaded.set(k, vals.result[i]));
                      resolve();
                  };
                  tx.onerror = tx.onabort = () => reject(tx.error);
              });
          })(),
          new Promise((resolve) => setTimeout(resolve, OPEN_TIMEOUT_MS)),
      ]).catch(() => {});

/** Resolves once the stored entries are in memory (or the cache is unavailable). Await before the first get. */
export const bakeReady = () => ready;

/** The data stored under `name`, if it was made with the same fingerprint; otherwise undefined. */
export function bakeGet(name, hash) {
    const rec = loaded.get(name);
    loaded.delete(name); // each is wanted once (callers keep their own copy); let it go
    return rec && rec.hash === hash ? rec.data : undefined;
}

/** Keep `data` (typed arrays, plain objects) under `name` for the next visit. */
export function bakePut(name, hash, data) {
    if (!enabled) return;
    pending.set(name, { hash, data });
    if (settled) scheduleFlush();
}

/**
 * Call once the garden is on screen: entries made during the load are written then, in the
 * background, and anything made later (an interior's textures) is written shortly after.
 */
export function bakeSettle() {
    settled = true;
    scheduleFlush();
}

function scheduleFlush() {
    if (!pending.size) return;
    clearTimeout(flushTimer);
    flushTimer = setTimeout(() => {
        const idle = globalThis.requestIdleCallback ?? ((fn) => setTimeout(fn, 0));
        idle(flush, { timeout: 4000 });
    }, 1500);
}

async function flush() {
    if (!pending.size) return;
    const batch = [...pending];
    pending.clear();
    try {
        const d = await db();
        const tx = d.transaction(STORE, 'readwrite');
        const st = tx.objectStore(STORE);
        for (const [name, rec] of batch) st.put(rec, name);
    } catch {
        /* quota, private mode: next visit just makes them again */
    }
}

/**
 * A 64-bit fingerprint (two FNV-1a style hashes, base 36) of strings, functions (their source)
 * and JSON-able data, in order.
 */
export function fingerprint(...parts) {
    let h1 = 0x811c9dc5, h2 = 0x9747b28c;
    const feed = (s) => {
        for (let i = 0; i < s.length; i++) {
            const c = s.charCodeAt(i);
            h1 = Math.imul(h1 ^ c, 0x01000193);
            h2 = Math.imul(h2 ^ c, 0x5bd1e995);
            h2 ^= h2 >>> 15;
        }
        h1 = Math.imul(h1 ^ 0x1f, 0x01000193); // separator, so ('ab','c') differs from ('a','bc')
        h2 = Math.imul(h2 ^ 0x1f, 0x5bd1e995);
    };
    feed(String(BAKE_VERSION));
    for (const p of parts) feed(typeof p === 'string' ? p : typeof p === 'function' ? p.toString() : JSON.stringify(p) ?? 'undefined');
    return (h1 >>> 0).toString(36) + (h2 >>> 0).toString(36);
}

/** Source of a module's exports (functions as source, values as themselves), for a fingerprint. */
export function moduleSource(ns, skip = []) {
    return Object.keys(ns)
        .filter((k) => !skip.includes(k))
        .sort()
        .map((k) => `${k}=${typeof ns[k] === 'function' ? ns[k].toString() : JSON.stringify(ns[k]) ?? String(ns[k])}`)
        .join('\n');
}

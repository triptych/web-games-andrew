// Pictures, loaded when first asked for. A picture that is missing or still on its way is null, and the
// view draws a simple shape instead, so nothing ever waits.
import { SPR } from './sprites.js';
const ROOT = new URL('../../art/', import.meta.url).href;
const FLAT = ['grass', 'sand', 'rock', 'soil', 'cobble', 'water'];
const cache = new Map();
export const url = (k) => `${ROOT}${k}.webp`;
export const known = (k) => k in SPR;
export function img(k) {
    let e = cache.get(k);
    if (!e) {
        e = { im: new Image(), ok: false }; cache.set(k, e);
        e.im.decoding = 'async'; e.im.onload = () => { e.ok = true; }; e.im.src = url(k);
    }
    return e.ok ? e.im : null;
}
/** Everything the valley needs. Resolves when it is all here (or has failed); progress from 0 to 1. */
export function preload(progress) {
    const keys = [...FLAT.map((g) => 'ground/' + g), ...Object.keys(SPR).filter((k) => !/^(face|item)\//.test(k))]; let n = 0;
    return Promise.all(keys.map((k) => new Promise((done) => {
        img(k); const e = cache.get(k), end = () => { n++; progress?.(n / keys.length); done(); };
        if (e.im.complete && e.ok) end(); else { e.im.addEventListener('load', end); e.im.addEventListener('error', end); }
    })));
}
export { SPR };
/** The picture of an item, for the canvas and for the pages. Machines and seeds borrow theirs. */
export function itemKey(id) {
    if (id.startsWith('seed_')) return 'item/seed';
    if (known('item/' + id)) return 'item/' + id;
    return known('place/' + id) ? 'place/' + id : null;
}

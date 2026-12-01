// The six finishes, painted from one picture per item. Every find is a base picture with a finish
// applied pixel by pixel (an overlay blend over its own shading), so 334 pictures make 2004 finds.
// Results are cached: a 128 px canvas per finish for the stage, a small data URL for the lists.

import { ITEMS, NC, baseOf, colorOf } from '../sim/data/catalog.js';

const SIZE = 128;
const imgs = new Map();        // base index -> Promise<HTMLImageElement>
const canv = new Map();        // uid -> HTMLCanvasElement
const urls = new Map();        // `${uid}:${px}` -> data URL
const shadows = new Map();     // base -> data URL of a dark silhouette

// tint colours (0..1) for Ruby, Jade, Sapphire, Gilded
const TINT = [null, [0.9, 0.2, 0.34], [0.2, 0.78, 0.5], [0.24, 0.47, 0.96], [1, 0.78, 0.3]];

export function loadBase(b) {
    if (!imgs.has(b)) {
        imgs.set(b, new Promise((resolve, reject) => {
            const im = new Image();
            im.decoding = 'async';
            im.onload = () => resolve(im);
            im.onerror = () => reject(new Error('missing art ' + ITEMS[b].id));
            im.src = `art/items/${ITEMS[b].id}.webp`;
        }));
    }
    return imgs.get(b);
}

/** A base picture if it has loaded, else null (and it starts loading). */
const ready = new Map();
export function baseNow(b) {
    if (ready.has(b)) return ready.get(b);
    loadBase(b).then((im) => ready.set(b, im), () => {});
    return null;
}

function hsl(h, s, l) {
    const k = (n) => (n + h / 30) % 12;
    const a = s * Math.min(l, 1 - l);
    const f = (n) => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
    return [f(0), f(8), f(4)];
}

const overlay = (L, t) => (L < 0.5 ? 2 * L * t : 1 - 2 * (1 - L) * (1 - t));

function paint(im, color) {
    const c = document.createElement('canvas');
    c.width = c.height = SIZE;
    const x = c.getContext('2d', { willReadFrequently: true });
    x.drawImage(im, 0, 0, SIZE, SIZE);
    if (color === 0) return c;
    const d = x.getImageData(0, 0, SIZE, SIZE);
    const p = d.data;
    for (let i = 0; i < p.length; i += 4) {
        if (!p[i + 3]) continue;
        const r = p[i] / 255, g = p[i + 1] / 255, b = p[i + 2] / 255;
        let L = 0.3 * r + 0.59 * g + 0.11 * b;
        let t, k = 0.82;
        if (color === 5) {
            const px = (i / 4) % SIZE, py = Math.floor(i / 4 / SIZE);
            t = hsl(((px + py) / (2 * SIZE)) * 300 + 200, 0.95, 0.58);
            k = 0.8;
        } else {
            t = TINT[color];
            if (color === 4) { L = Math.min(1, L * 1.12 + 0.04); k = 0.9; }
        }
        let R = overlay(L, t[0]), G = overlay(L, t[1]), B = overlay(L, t[2]);
        if (color === 4 && L > 0.72) { const s = (L - 0.72) / 0.28; R += (1 - R) * s; G += (1 - G) * s; B += (1 - B) * s * 0.7; }
        p[i] = 255 * (R * k + r * (1 - k));
        p[i + 1] = 255 * (G * k + g * (1 - k));
        p[i + 2] = 255 * (B * k + b * (1 - k));
    }
    x.putImageData(d, 0, 0);
    return c;
}

/** The 128 px canvas of a find, or null while its picture loads. */
export function tintedNow(uid) {
    if (canv.has(uid)) return canv.get(uid);
    const im = baseNow(baseOf(uid));
    if (!im) return null;
    const c = paint(im, colorOf(uid));
    canv.set(uid, c);
    return c;
}

export async function tinted(uid) {
    if (canv.has(uid)) return canv.get(uid);
    await loadBase(baseOf(uid)).then((im) => ready.set(baseOf(uid), im));
    return tintedNow(uid);
}

/** A data URL of a find at px pixels, for <img> in the scrapbook and the lists. */
export async function thumb(uid, px = 72) {
    const key = `${uid}:${px}`;
    if (urls.has(key)) return urls.get(key);
    const c = await tinted(uid);
    const s = document.createElement('canvas');
    s.width = s.height = px;
    s.getContext('2d').drawImage(c, 0, 0, px, px);
    const url = s.toDataURL('image/png');
    urls.set(key, url);
    return url;
}

/** A dark silhouette of an item not found yet. */
export async function shadow(b, px = 72) {
    if (shadows.has(b)) return shadows.get(b);
    const im = await loadBase(b);
    const s = document.createElement('canvas');
    s.width = s.height = px;
    const x = s.getContext('2d');
    x.drawImage(im, 0, 0, px, px);
    x.globalCompositeOperation = 'source-in';
    x.fillStyle = 'rgba(40, 26, 48, 0.85)';
    x.fillRect(0, 0, px, px);
    const url = s.toDataURL('image/png');
    shadows.set(b, url);
    return url;
}

/** Fill every <img data-uid> / <img data-shadow> under root once its picture is ready. */
export function fillImages(root) {
    for (const el of root.querySelectorAll('img[data-uid]:not([src])')) {
        const uid = +el.dataset.uid;
        thumb(uid, +(el.dataset.px || 72)).then((u) => { el.src = u; }, () => {});
    }
    for (const el of root.querySelectorAll('img[data-shadow]:not([src])')) {
        shadow(+el.dataset.shadow, +(el.dataset.px || 72)).then((u) => { el.src = u; }, () => {});
    }
}

export { NC };

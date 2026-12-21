// Generated art from fal. art/manifest.js lists the files; anything not
// listed, or not loaded yet, falls back to the painted-in-code version. Loading never blocks play.

import { ART } from '../../art/manifest.js';

const imgs = new Map();          // url → { img, ok }
let version = 0;                 // bumps whenever an image finishes loading, so the view can re-bake
const darkCache = new Map();

function load(url) {
    let e = imgs.get(url);
    if (e) return e;
    e = { img: new Image(), ok: false };
    e.img.decoding = 'async';
    e.ready = new Promise(resolve => {
        e.img.onload = () => { e.ok = true; version++; resolve(); };
        e.img.onerror = () => { e.failed = true; resolve(); };
    });
    e.img.src = new URL('../../' + url, import.meta.url).href;
    imgs.set(url, e);
    return e;
}

/** Start loading everything listed, so the first battle doesn't pop in. */
export function preloadArt() {
    const assets = Object.values(ART).flatMap(group => Object.values(group));
    return Promise.all(assets.map(({ file }) => load('art/' + file).ready));
}

/** A part sprite in the same shape as parts.js partSprite(), or null. */
export function artSprite(fam, type, dark) {
    const m = ART.parts[`${fam}-${type}`];
    if (!m) return null;
    const e = load('art/' + m.file);
    if (!e.ok) return null;
    if (!dark) return { canvas: e.img, ox: m.ox, oy: m.oy, s: m.s };
    let d = darkCache.get(m.file);
    if (!d) {
        const c = document.createElement('canvas');
        c.width = e.img.naturalWidth; c.height = e.img.naturalHeight;
        const g = c.getContext('2d');
        g.drawImage(e.img, 0, 0);
        g.globalCompositeOperation = 'source-atop';
        g.fillStyle = 'rgba(28,12,48,0.38)';
        g.fillRect(0, 0, c.width, c.height);
        d = { canvas: c, ox: m.ox, oy: m.oy, s: m.s };
        darkCache.set(m.file, d);
    }
    return d;
}

/** A loaded scene image, or null. */
export function artScene(id) {
    const m = ART.scenes[id];
    if (!m) return null;
    const e = load('art/' + m.file);
    return e.ok ? e.img : null;
}

/** A loaded portrait image, or null. */
export function artFace(who, mood) {
    const m = ART.faces[`${who}-${mood}`] || ART.faces[`${who}-happy`];
    if (!m) return null;
    const e = load('art/' + m.file);
    return e.ok ? e.img : null;
}

export const hasArt = () => Object.keys(ART.parts).length + Object.keys(ART.scenes).length + Object.keys(ART.faces).length > 0;

export const artVersion = () => version;
export const faceListed = (who, mood) => !!(ART.faces[`${who}-${mood}`] || ART.faces[`${who}-happy`]);

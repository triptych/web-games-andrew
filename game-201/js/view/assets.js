// The painted art. Loading never throws: a picture that fails is simply not drawn, and the game plays on.

import { ATLAS } from './atlas.js';
import { GIRL_IDS } from '../sim/data.js';

const IMG = {}, TINT = {};
const TITLE = ['bg-title', 'bella', 'sylvie', 'mimi', 'pip', 'luna', 'roxy', 'choco'];
const REST = [...Object.keys(ATLAS).filter((k) => !TITLE.includes(k) && !k.endsWith('-g')), 'bg-meadow', 'bg-forest', 'bg-ruins', 'bg-candy', 'bg-midway', ...GIRL_IDS.map((g) => 'por-' + g)];

function load(name) {
    return new Promise((done) => {
        const im = new Image();
        im.onload = () => { IMG[name] = im; done(true); };
        im.onerror = () => done(false);
        im.src = `art/${name}.webp`;
    });
}
export const loadTitle = () => Promise.all(TITLE.map(load));
export function loadRest(onProgress) {
    let n = 0;
    return Promise.all(REST.map((k) => load(k).then(() => onProgress?.(++n / REST.length))));
}
/** The tall backdrops, only for a screen held upright. */
let tall = null;
export const loadTall = () => (tall ??= Promise.all(['meadow', 'forest', 'ruins', 'candy', 'midway'].map((n) => load('tall-' + n))));
/** The Gala costumes are only fetched once somebody owns or looks at one. Until then she wears her everyday clothes. */
const asked = new Set(); let told = () => {};
export const onArt = (fn) => { told = fn; };
export const dressed = (kind, on) => { const n = kind + '-g'; if (!on || !ATLAS[n]) return kind; if (!IMG[n] && !asked.has(n)) { asked.add(n); load(n).then((ok) => ok && told()); } return IMG[n] ? n : kind; };
export const img = (name) => IMG[name] || null;
export const frame = (name, pose) => ATLAS[name]?.[pose] || null;
const SHEETS = ['', '-2', '-3'];
export const can = (name, pose) => SHEETS.some((s) => frame(name + s, pose));

/** The same sheet with a flat colour laid over the figure (a hit flash, a booth with its lights off). Made once. */
export function tinted(name, color, alpha) {
    const key = `${name}|${color}|${alpha}`;
    if (TINT[key]) return TINT[key];
    const im = IMG[name];
    if (!im) return null;
    const c = document.createElement('canvas');
    c.width = im.width; c.height = im.height;
    const g = c.getContext('2d');
    g.drawImage(im, 0, 0);
    g.globalCompositeOperation = 'source-atop';
    g.globalAlpha = alpha; g.fillStyle = color;
    g.fillRect(0, 0, c.width, c.height);
    return (TINT[key] = c);
}

/** Draw one pose standing at (x, y). `h` is the drawn height of the sheet's idle pose, so poses keep their size. */
export function sprite(ctx, name, pose, x, y, h, o = {}) {
    const sheet = name + (SHEETS.find((s) => frame(name + s, pose)) ?? '');             // hurt and dizzy are on a girl's second sheet
    const im = o.tint ? tinted(sheet, o.tint[0], o.tint[1]) : IMG[sheet], f = frame(sheet, pose);
    if (!im || !f) return;
    const base = (ATLAS[name].idle || ATLAS[name].v1 || f)[3], s = h / base;
    ctx.save();
    ctx.translate(x, y);
    if (o.rot) { const py = (o.pivot ?? .45) * h; ctx.translate(0, -py); ctx.rotate(o.rot); ctx.translate(0, py); }
    ctx.scale(s * (o.sx ?? 1) * (o.flip ? -1 : 1), s * (o.sy ?? 1));
    if (o.alpha !== undefined) ctx.globalAlpha *= o.alpha;
    ctx.drawImage(im, f[0], f[1], f[2], f[3], -f[4], -f[5], f[2], f[3]);
    ctx.restore();
}
export function icon(ctx, name, x, y, size, rot = 0, alpha = 1) {
    const S = ['icons', 'icons2', 'icons3', 'icons4', 'icons5'].find((q) => frame(q, name)), im = IMG[S], f = S && frame(S, name);
    if (!im || !f) return;
    ctx.save();
    ctx.translate(x, y); if (rot) ctx.rotate(rot);
    ctx.globalAlpha *= alpha;
    ctx.drawImage(im, f[0], f[1], f[2], f[3], -size / 2, -size / 2, size, size);
    ctx.restore();
}

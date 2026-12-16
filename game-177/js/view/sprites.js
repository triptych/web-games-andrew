// The art sheets (made with ElevenLabs image models, cut up by dev/art/export.py) and what the view derives from
// them: the dragon tinted for every element and hybrid, darker copies of the monster sheets for the dungeon's fog,
// and white silhouettes for hit flashes. If a sheet fails to load, `ok(name)` stays false and the renderers draw a
// stand-in shape instead.

import { ELEMENTS } from '../sim/data.js';

export const SHEETS = {
    dragons: { src: 'art/dragons.webp', cell: 96, cols: 3 },    // rows: hatchling, wyrmling, drake, wyrm; cols: idle, asleep, breath
    enemies: { src: 'art/enemies.webp', cell: 80, cols: 4 },
    bosses: { src: 'art/bosses.webp', cell: 160, cols: 5 },
    icons: { src: 'art/icons.webp', cell: 48, cols: 4 },
    items: { src: 'art/items.webp', cell: 48, cols: 4 },
    kingdom: { src: 'art/kingdom.webp', cell: 64, cols: 4 },
    walls: { src: 'art/walls.webp', cell: 64, cols: 5 },
    dot: { src: 'art/dot.webp', cell: 128, cols: 1 },
};
export const BOSS_ORDER = ['shredder', 'lich', 'behemoth', 'sector', 'nullwyrm'];

const img = {};
const tinted = {};          // element key ('data', 'ember', 'ember+frost') → canvas
const fogged = {};          // `${sheet}:${fog}:${level}` → canvas
const white = {};
let loaded = 0, failed = 0;

export function loadSprites(onReady) {
    for (const [name, S] of Object.entries(SHEETS)) {
        const im = new Image();
        im.decoding = 'async';
        im.onload = () => { img[name] = im; loaded++; onReady?.(name); };
        im.onerror = () => { failed++; };
        im.src = S.src;
    }
}
export const ok = (name) => !!img[name];
export const sheet = (name) => img[name] || null;
export const spriteStats = () => ({ loaded, failed });

/** Draw cell `i` of a sheet into (x, y, w, h). Returns false if the sheet isn't there. */
export function drawCell(ctx, name, i, x, y, w, h, flip = false, src = null) {
    const im = src || img[name];
    if (!im) return false;
    const S = SHEETS[name];
    const sx = (i % S.cols) * S.cell, sy = Math.floor(i / S.cols) * S.cell;
    if (flip) {
        ctx.save();
        ctx.translate(x + w, y);
        ctx.scale(-1, 1);
        ctx.drawImage(im, sx, sy, S.cell, S.cell, 0, 0, w, h);
        ctx.restore();
    } else ctx.drawImage(im, sx, sy, S.cell, S.cell, x, y, w, h);
    return true;
}

const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };

/** The dragon sheet recoloured for an element (or a hybrid: a gradient across each cell). */
export function dragonSheet(el, el2 = null) {
    const key = el2 ? [el, el2].sort().join('+') : el;
    if (tinted[key]) return tinted[key];
    const im = img.dragons;
    if (!im) return null;
    if (el === 'data' && !el2) return (tinted[key] = im);
    const c = mk(im.width, im.height), x = c.getContext('2d');
    x.drawImage(im, 0, 0);
    x.globalCompositeOperation = 'color';
    if (el2) {
        const cell = SHEETS.dragons.cell;
        for (let col = 0; col < 3; col++) {
            const g = x.createLinearGradient(col * cell, 0, col * cell + cell, 0);
            g.addColorStop(0.2, ELEMENTS[el].colour);
            g.addColorStop(0.8, ELEMENTS[el2].colour);
            x.fillStyle = g;
            x.fillRect(col * cell, 0, cell, im.height);
        }
    } else {
        x.fillStyle = ELEMENTS[el].colour;
        x.fillRect(0, 0, c.width, c.height);
    }
    // keep some of the original shading and only where the dragon is
    x.globalCompositeOperation = 'source-over';
    x.globalAlpha = 0.25;
    x.drawImage(im, 0, 0);
    x.globalAlpha = 1;
    x.globalCompositeOperation = 'destination-in';
    x.drawImage(im, 0, 0);
    return (tinted[key] = c);
}

/** A copy of a sheet blended toward a fog colour (level 0..3 of 4), for monsters far down a corridor. */
export function foggedSheet(name, fog, level) {
    if (level <= 0) return img[name] || null;
    const key = `${name}:${fog}:${level}`;
    if (fogged[key]) return fogged[key];
    const im = img[name];
    if (!im) return null;
    const c = mk(im.width, im.height), x = c.getContext('2d');
    x.drawImage(im, 0, 0);
    x.globalCompositeOperation = 'source-atop';
    x.globalAlpha = level * 0.22;
    x.fillStyle = fog;
    x.fillRect(0, 0, c.width, c.height);
    return (fogged[key] = c);
}

/** A sheet filled with one colour wherever it isn't transparent (hit flashes, frozen foes). */
export function silhouette(name, colour = '#fff') {
    const key = name + colour;
    if (white[key]) return white[key];
    const im = img[name];
    if (!im) return null;
    const c = mk(im.width, im.height), x = c.getContext('2d');
    x.drawImage(im, 0, 0);
    x.globalCompositeOperation = 'source-in';
    x.fillStyle = colour;
    x.fillRect(0, 0, c.width, c.height);
    return (white[key] = c);
}

/** A stand-in when a sheet is missing: a coloured blob with a letter. */
export function blob(ctx, x, y, w, h, colour, letter = '') {
    ctx.fillStyle = colour;
    ctx.beginPath();
    ctx.ellipse(x + w / 2, y + h * 0.6, w * 0.38, h * 0.36, 0, 0, Math.PI * 2);
    ctx.fill();
    if (letter) {
        ctx.fillStyle = '#000';
        ctx.font = `${Math.max(8, h * 0.4) | 0}px monospace`;
        ctx.textAlign = 'center';
        ctx.fillText(letter, x + w / 2, y + h * 0.72);
        ctx.textAlign = 'left';
    }
}

/** CSS background for cell i of a 48-px sheet, at a display size. */
export function cellCss(name, i, size = 48) {
    const S = SHEETS[name];
    const k = size / S.cell;
    const iw = (S.cols * S.cell) * k;
    const rows = name === 'icons' || name === 'items' ? 3 : name === 'kingdom' ? 2 : name === 'enemies' ? 3 : 4;
    return `background-image:url(${S.src});background-size:${iw}px ${rows * S.cell * k}px;background-position:-${(i % S.cols) * S.cell * k}px -${Math.floor(i / S.cols) * S.cell * k}px;width:${size}px;height:${size}px`;
}

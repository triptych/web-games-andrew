// SAGEBOUND — tiles painted in code: each dungeon's palette makes its floors and walls, Hearthmere has its own
// set, and the villagers are little chibis. Every tile is painted once into a 16×16 canvas and cached by the view.

import { T } from '../sim/dungeon.js';

export const TILE = 16;

function canvas() {
    const cv = document.createElement('canvas');
    cv.width = cv.height = TILE;
    // Kept in ordinary memory, not on the GPU: a phone that reclaims graphics memory (another app, the screen off)
    // empties GPU canvases, and a tile painted once would then draw blank for ever (1.0.4: dungeons went dark).
    cv.getContext('2d', { willReadFrequently: true });
    return cv;
}
/** A small deterministic noise for speckles (no Math.random: a tile must paint the same every time). */
function speck(seed) {
    let a = seed | 0;
    return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
function shade(hex, k) {
    const n = parseInt(hex.slice(1), 16);
    let r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
    if (k >= 0) { r += (255 - r) * k; g += (255 - g) * k; b += (255 - b) * k; } else { r *= 1 + k; g *= 1 + k; b *= 1 + k; }
    return `rgb(${r | 0},${g | 0},${b | 0})`;
}

function floor(c, pal, v) {
    const [f, f2] = pal;
    c.fillStyle = v === 1 ? f2 : f;
    c.fillRect(0, 0, TILE, TILE);
    const r = speck(v * 97 + 11);
    for (let i = 0; i < 9; i++) { c.fillStyle = r() < 0.5 ? shade(f, -0.18) : shade(f, 0.12); c.fillRect((r() * 15) | 0, (r() * 15) | 0, 1 + (r() < 0.3), 1); }
    c.fillStyle = shade(f, -0.25); c.fillRect(0, 15, 16, 1); c.fillRect(15, 0, 1, 16);
}
function wall(c, pal, face) {
    const [, , w, top, acc] = pal;
    if (face) {
        // a wall seen from the front: bricks
        c.fillStyle = top; c.fillRect(0, 0, 16, 16);
        c.fillStyle = shade(top, -0.3);
        for (let y = 3; y < 16; y += 4) c.fillRect(0, y, 16, 1);
        for (let y = 0; y < 16; y += 4) { const o = (y / 4) % 2 ? 4 : 12; c.fillRect(o, y, 1, 3); c.fillRect((o + 8) % 16, y, 1, 3); }
        c.fillStyle = shade(top, 0.15); c.fillRect(0, 0, 16, 2);
        c.fillStyle = acc; c.globalAlpha = 0.25; c.fillRect(0, 0, 16, 1); c.globalAlpha = 1;
    } else {
        c.fillStyle = w; c.fillRect(0, 0, 16, 16);
        const r = speck(5);
        for (let i = 0; i < 5; i++) { c.fillStyle = shade(w, 0.1); c.fillRect((r() * 15) | 0, (r() * 15) | 0, 2, 1); }
    }
}

/** Paint one dungeon tile. pal: [floor, floor2, wall, wallTop, accent] from the dungeon's data. */
export function paintTile(t, pal, v) {
    const cv = canvas();
    const c = cv.getContext('2d');
    if (t === T.WALL) { wall(c, pal, !!v); return cv; }
    floor(c, pal, typeof v === 'number' ? v : 0);
    const acc = pal[4];
    switch (t) {
        case T.DOOR: c.fillStyle = '#5a3a1a'; c.fillRect(2, 1, 12, 15); c.fillStyle = '#8a5a2a'; c.fillRect(3, 2, 10, 14); c.fillStyle = '#ffd75a'; c.fillRect(10, 9, 2, 2); break;
        case T.LOCK: c.fillStyle = '#4a3a2a'; c.fillRect(1, 0, 14, 16); c.fillStyle = '#7a6a5a'; c.fillRect(2, 1, 12, 15); c.fillStyle = '#ffd75a'; c.fillRect(6, 6, 4, 5); c.fillStyle = '#222'; c.fillRect(7, 8, 2, 3); break;
        case T.DOWN: c.fillStyle = '#000'; c.fillRect(2, 2, 12, 12); for (let i = 0; i < 4; i++) { c.fillStyle = shade(pal[0], 0.2 - i * 0.18); c.fillRect(2 + i, 2 + i * 3, 12 - i * 2, 2); } break;
        case T.UP: for (let i = 0; i < 4; i++) { c.fillStyle = shade(pal[0], 0.35 - i * 0.12); c.fillRect(2, 13 - i * 3, 12, 3); } c.fillStyle = '#7cf09a'; c.fillRect(7, 1, 2, 2); break;
        case T.THORN: case T.BRAMBLE:
            c.fillStyle = t === T.BRAMBLE ? '#1e4a18' : '#2a5a20'; if (t === T.BRAMBLE) c.fillRect(0, 0, 16, 16);
            c.fillStyle = '#5fa040';
            for (const [x, y] of [[2, 10], [7, 4], [11, 11], [4, 2], [12, 3]]) { c.fillRect(x, y, 1, 4); c.fillRect(x - 1, y + 1, 3, 1); c.fillStyle = '#c0e080'; c.fillRect(x, y, 1, 1); c.fillStyle = '#5fa040'; }
            break;
        case T.LAVA: case T.MAGMA:
            c.fillStyle = t === T.MAGMA ? '#c0300a' : '#a84010'; c.fillRect(1, 1, 14, 14);
            c.fillStyle = '#ff8a3a'; c.fillRect(3, 4, 6, 2); c.fillRect(8, 9, 5, 2); c.fillStyle = '#ffd070'; c.fillRect(4, 4, 2, 1);
            break;
        case T.CHASM: c.fillStyle = '#05060e'; c.fillRect(0, 0, 16, 16); c.fillStyle = 'rgba(200,220,255,0.25)'; c.fillRect(2, 9, 6, 2); c.fillRect(9, 4, 5, 2); break;
        case T.SAND: case T.DEEPSAND:
            c.fillStyle = t === T.DEEPSAND ? '#a07a40' : '#c8a060'; c.fillRect(0, 0, 16, 16);
            c.fillStyle = 'rgba(80,50,20,0.5)'; c.beginPath(); c.arc(8, 8, t === T.DEEPSAND ? 6 : 4, 0, Math.PI * 2); c.fill();
            c.fillStyle = 'rgba(255,240,200,0.5)'; c.fillRect(3, 3, 1, 1); c.fillRect(12, 11, 1, 1);
            break;
        case T.CURRENT: c.fillStyle = '#2a7ab0'; c.fillRect(0, 0, 16, 16); c.fillStyle = 'rgba(255,255,255,0.15)'; c.fillRect(0, 4, 16, 1); c.fillRect(0, 11, 16, 1); break;
        case T.WATER: c.fillStyle = '#163a6a'; c.fillRect(0, 0, 16, 16); c.fillStyle = '#1f4f8a'; c.fillRect(2, 3, 12, 2); c.fillRect(4, 10, 9, 2); break;
        case T.SHELF: case T.SEALED:
            c.fillStyle = '#4a2a1a'; c.fillRect(0, 0, 16, 16);
            for (let y = 1; y < 16; y += 5) for (let x = 1; x < 15; x += 2) { c.fillStyle = ['#a03030', '#3060a0', '#30a060', '#c0a030', '#8040a0'][(x + y) % 5]; c.fillRect(x, y, 2, 4); }
            if (t === T.SEALED) { c.fillStyle = 'rgba(200,140,255,0.45)'; c.fillRect(0, 0, 16, 16); c.fillStyle = '#e0c0ff'; c.fillRect(7, 6, 2, 4); }
            break;
        case T.GATE: c.fillStyle = '#20202a'; c.fillRect(0, 0, 16, 16); c.fillStyle = '#8a8aa0'; for (let x = 1; x < 16; x += 3) c.fillRect(x, 0, 2, 16); c.fillRect(0, 3, 16, 2); break;
        case T.PLATE: c.fillStyle = shade(pal[0], -0.35); c.fillRect(2, 2, 12, 12); c.fillStyle = acc; c.fillRect(3, 3, 10, 10); c.fillStyle = shade(pal[0], -0.2); c.fillRect(5, 5, 6, 6); break;
        case T.BRAZIER: case T.LIT: c.fillStyle = '#3a3a44'; c.fillRect(4, 8, 8, 6); c.fillStyle = '#6a6a78'; c.fillRect(3, 6, 10, 3); c.fillStyle = '#2a2a30'; c.fillRect(6, 13, 4, 3); break;
        case T.RUNE: c.fillStyle = shade(pal[0], -0.3); c.fillRect(2, 2, 12, 12); break;
        case T.TABLET: c.fillStyle = '#6a6a74'; c.fillRect(3, 1, 10, 14); c.fillStyle = '#9a9aa8'; c.fillRect(4, 2, 8, 12); c.fillStyle = '#3a3a44'; for (let y = 4; y < 13; y += 3) c.fillRect(5, y, 6, 1); break;
        case T.LEVER: case T.LEVER_ON:
            c.fillStyle = '#4a4a54'; c.fillRect(0, 0, 16, 16); c.fillStyle = '#2a2a30'; c.fillRect(5, 10, 6, 4);
            c.fillStyle = '#c0c0cc'; if (t === T.LEVER) { c.fillRect(7, 3, 2, 8); c.fillStyle = '#e04040'; c.fillRect(6, 2, 4, 3); } else { c.fillRect(9, 5, 2, 6); c.fillRect(10, 4, 3, 2); c.fillStyle = '#40e060'; c.fillRect(11, 2, 4, 3); }
            break;
        case T.RIDDLE: c.fillStyle = '#5a4a6a'; c.fillRect(0, 0, 16, 16); c.fillStyle = '#c8b8e0'; c.fillRect(3, 3, 3, 3); c.fillRect(10, 3, 3, 3); c.fillRect(5, 10, 6, 2); c.fillStyle = '#ffd75a'; c.fillRect(4, 4, 1, 1); c.fillRect(11, 4, 1, 1); break;
        case T.ALTAR: c.fillStyle = '#d8d0c0'; c.fillRect(2, 6, 12, 8); c.fillStyle = '#fff8e0'; c.fillRect(1, 5, 14, 2); c.fillStyle = acc; c.fillRect(6, 1, 4, 4); break;
        case T.CRYSTAL: c.fillStyle = '#3ab0d0'; c.beginPath(); c.moveTo(8, 1); c.lineTo(13, 8); c.lineTo(8, 15); c.lineTo(3, 8); c.fill(); c.fillStyle = '#c8f8ff'; c.fillRect(6, 5, 2, 4); break;
        case T.GATHER: c.fillStyle = shade(pal[2], 0.15); c.beginPath(); c.arc(8, 9, 6, 0, Math.PI * 2); c.fill(); c.fillStyle = acc; c.fillRect(5, 6, 2, 2); c.fillRect(9, 9, 2, 2); c.fillRect(7, 12, 2, 1); break;
        case T.SPRING: c.fillStyle = '#8a8a94'; c.beginPath(); c.arc(8, 8, 7, 0, Math.PI * 2); c.fill(); c.fillStyle = '#3ab0ff'; c.beginPath(); c.arc(8, 8, 5, 0, Math.PI * 2); c.fill(); break;
        case T.DRY: c.fillStyle = '#8a8a94'; c.beginPath(); c.arc(8, 8, 7, 0, Math.PI * 2); c.fill(); c.fillStyle = '#4a4a54'; c.beginPath(); c.arc(8, 8, 5, 0, Math.PI * 2); c.fill(); break;
        case T.RESET: c.fillStyle = '#6a6a78'; c.beginPath(); c.arc(8, 8, 6, 0, Math.PI * 2); c.fill(); c.strokeStyle = '#ffd75a'; c.lineWidth = 1; c.beginPath(); c.arc(8, 8, 3.5, 0.5, Math.PI * 1.8); c.stroke(); c.fillStyle = '#ffd75a'; c.fillRect(10, 4, 2, 2); break;
        default: break;
    }
    return cv;
}

// ------------------------------------------------------------------ Hearthmere
const GRASS = ['#5aa04a', '#62a852', '#58984a', '#5fa64e'];
export function paintTownTile(ch, v, anim) {
    const cv = canvas();
    const c = cv.getContext('2d');
    const r = speck(v * 31 + ch.charCodeAt(0));
    const grass = () => {
        c.fillStyle = GRASS[v]; c.fillRect(0, 0, 16, 16);
        for (let i = 0; i < 6; i++) { c.fillStyle = r() < 0.5 ? '#4a8a3c' : '#78c060'; c.fillRect((r() * 15) | 0, (r() * 15) | 0, 1, 2); }
    };
    switch (ch) {
        case '.': grass(); break;
        case ',': grass(); c.fillStyle = '#3e7a30'; for (let x = 1; x < 16; x += 3) { c.fillRect(x, 6 + (x % 4), 1, 6); c.fillRect(x + 1, 8 + (x % 3), 1, 4); } break;
        case 'r': grass(); for (const [x, y, col] of [[3, 4, '#ff6a8a'], [10, 3, '#ffe35c'], [6, 11, '#c08cff'], [12, 10, '#ffffff']]) { c.fillStyle = col; c.fillRect(x, y, 2, 2); c.fillStyle = '#ffe35c'; c.fillRect(x, y, 1, 1); } break;
        case '=': c.fillStyle = '#c8a878'; c.fillRect(0, 0, 16, 16); c.fillStyle = '#b09060'; for (let i = 0; i < 5; i++) c.fillRect((r() * 14) | 0, (r() * 14) | 0, 3, 2); c.fillStyle = '#d8bc90'; c.fillRect((r() * 14) | 0, (r() * 14) | 0, 2, 1); break;
        case '~': c.fillStyle = '#2a6ab0'; c.fillRect(0, 0, 16, 16); c.fillStyle = '#4a8ad0'; c.fillRect(anim ? 2 : 6, 4, 6, 1); c.fillRect(anim ? 8 : 3, 11, 6, 1); c.fillStyle = '#9ad0ff'; c.fillRect(anim ? 3 : 7, 4, 2, 1); break;
        case 'b': c.fillStyle = '#2a6ab0'; c.fillRect(0, 0, 16, 16); c.fillStyle = '#8a6a3a'; c.fillRect(1, 0, 14, 16); c.fillStyle = '#6a4a2a'; for (let y = 3; y < 16; y += 4) c.fillRect(1, y, 14, 1); break;
        case 'c': grass(); c.fillStyle = '#8a6a3a'; c.fillRect(0, 6, 16, 2); c.fillRect(0, 11, 16, 2); c.fillStyle = '#6a4a2a'; c.fillRect(2, 4, 2, 11); c.fillRect(12, 4, 2, 11); break;
        case 'f': c.fillStyle = '#7a5030'; c.fillRect(0, 0, 16, 16); c.fillStyle = '#5a3820'; for (let y = 2; y < 16; y += 4) c.fillRect(1, y, 14, 2); break;
        case 'w': grass(); c.fillStyle = '#8a8a94'; c.beginPath(); c.arc(8, 9, 7, 0, Math.PI * 2); c.fill(); c.fillStyle = '#1a3a6a'; c.beginPath(); c.arc(8, 9, 4.5, 0, Math.PI * 2); c.fill(); c.fillStyle = '#6a4a2a'; c.fillRect(1, 0, 2, 8); c.fillRect(13, 0, 2, 8); c.fillRect(1, 0, 14, 2); break;
        case 't': grass(); c.fillStyle = '#5a3a1a'; c.fillRect(6, 8, 4, 8); break;          // the canopy is drawn over the people
        case 'H': c.fillStyle = '#d8c8a0'; c.fillRect(0, 0, 16, 16); break;
        case 'E': c.fillStyle = '#c8a878'; c.fillRect(0, 0, 16, 16); c.fillStyle = '#7a7a84'; c.fillRect(0, 0, 3, 16); c.fillRect(13, 0, 3, 16); c.fillStyle = '#9a9aa4'; c.fillRect(0, 0, 16, 3); break;
        case 'F': grass(); c.fillStyle = '#6a4a2a'; c.fillRect(7, 6, 2, 10); c.fillStyle = '#c8a060'; c.fillRect(2, 2, 12, 7); c.fillStyle = '#5aa04a'; c.fillRect(4, 4, 8, 3); break;
        case 'D': c.fillStyle = '#2a6ab0'; c.fillRect(0, 0, 16, 16); c.fillStyle = '#8a6a3a'; c.fillRect(0, 2, 16, 12); c.fillStyle = '#c8a060'; c.fillRect(5, 0, 2, 9); c.fillStyle = '#e0e0e0'; c.fillRect(7, 1, 1, 10); break;
        default: c.fillStyle = '#d8c8a0'; c.fillRect(0, 0, 16, 16);      // shop doors sit in the building walls
    }
    return cv;
}

// ------------------------------------------------------------------ villagers
const LOOKS = {
    elder: { hair: '#e8e8f0', body: '#8a4a8a', skin: '#f0c8a0' },
    tinker: { hair: '#c04a2a', body: '#4a6a8a', skin: '#f0c8a0' },
    farmer: { hair: '#6a4a2a', body: '#6a8a3a', skin: '#e0b088', hat: '#d8b860' },
    fisher: { hair: '#c0c0c0', body: '#2a5a8a', skin: '#d8a880', hat: '#e8d070' },
    girl: { hair: '#f0c040', body: '#e05a7a', skin: '#f8d0b0' },
    guard: { hair: '#3a2a1a', body: '#8a8a94', skin: '#d8a880', hat: '#9a9aa4' },
    boy: { hair: '#4a2a1a', body: '#3a8a5a', skin: '#f0c8a0' },
    woman: { hair: '#2a1a1a', body: '#5a5ab0', skin: '#e8b890' },
};
export function chibi(c, x, y, look, t) {
    const L = LOOKS[look] || LOOKS.woman;
    const bob = Math.floor(t * 2) % 2;
    x = Math.round(x); y = Math.round(y) - bob;
    c.fillStyle = '#1a1a2a'; c.fillRect(x - 3, y - 2, 2, 2); c.fillRect(x + 1, y - 2, 2, 2);          // feet
    c.fillStyle = L.body; c.fillRect(x - 4, y - 9, 8, 7);                                              // body
    c.fillStyle = L.skin; c.fillRect(x - 5, y - 8, 1, 3); c.fillRect(x + 4, y - 8, 1, 3);              // hands
    c.fillStyle = L.skin; c.fillRect(x - 4, y - 16, 8, 7);                                             // head
    c.fillStyle = L.hair; c.fillRect(x - 5, y - 17, 10, 3); c.fillRect(x - 5, y - 15, 2, 4); c.fillRect(x + 3, y - 15, 2, 4);
    c.fillStyle = '#1a1a2a'; c.fillRect(x - 2, y - 13, 1, 2); c.fillRect(x + 1, y - 13, 1, 2);        // eyes
    if (L.hat) { c.fillStyle = L.hat; c.fillRect(x - 6, y - 18, 12, 2); c.fillRect(x - 4, y - 20, 8, 2); }
}

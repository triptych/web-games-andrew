// PAINT.EXE: the pictures your dragon draws of you while you are away (made from a seed, so a save only stores the
// seed), and a little paint program of your own, kept in its own localStorage key.

import { makeRng } from '../rng.js';
import { ELEMENTS } from '../sim/data.js';
import { PAINT_KEY } from '../config.js';

export const EGA_CSS = ['#000000', '#0000aa', '#00aa00', '#00aaaa', '#aa0000', '#aa00aa', '#aa5500', '#aaaaaa',
    '#555555', '#5555ff', '#55ff55', '#55ffff', '#ff5555', '#ff55ff', '#ffff55', '#ffffff'];

/** A wobbly crayon line through points. */
function crayon(ctx, rng, pts, col, w = 2.5) {
    ctx.strokeStyle = col;
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    for (let pass = 0; pass < 2; pass++) {
        ctx.globalAlpha = pass ? 0.5 : 0.85;
        ctx.lineWidth = w * (pass ? 0.6 : 1);
        ctx.beginPath();
        pts.forEach(([x, y], i) => {
            const jx = x + (rng() - 0.5) * 2.2, jy = y + (rng() - 0.5) * 2.2;
            if (i) ctx.lineTo(jx, jy); else ctx.moveTo(jx, jy);
        });
        ctx.stroke();
    }
    ctx.globalAlpha = 1;
}
const circle = (cx, cy, r, n = 14) => Array.from({ length: n + 1 }, (_, i) => [cx + Math.cos(i / n * Math.PI * 2) * r, cy + Math.sin(i / n * Math.PI * 2) * r]);
function scribbleFill(ctx, rng, x, y, w, h, col) {
    const pts = [];
    for (let i = 0; i < h; i += 2.5) pts.push([x + (i % 5 < 2.5 ? 0 : w), y + i]);
    crayon(ctx, rng, pts, col, 2);
}

function user(ctx, rng, x, y, s = 1, col = '#202060', wave = false) {
    crayon(ctx, rng, circle(x, y - 26 * s, 7 * s), col);
    crayon(ctx, rng, [[x, y - 19 * s], [x, y]], col);
    crayon(ctx, rng, [[x - 9 * s, y + 16 * s], [x, y], [x + 9 * s, y + 16 * s]], col);
    crayon(ctx, rng, wave ? [[x - 11 * s, y - 14 * s], [x, y - 12 * s], [x + 10 * s, y - 26 * s]] : [[x - 11 * s, y - 8 * s], [x, y - 13 * s], [x + 11 * s, y - 8 * s]], col);
    // a smile
    crayon(ctx, rng, [[x - 3 * s, y - 25 * s], [x, y - 23 * s], [x + 3 * s, y - 25 * s]], col, 1.5);
}

function dragonDoodle(ctx, rng, x, y, s, col) {
    const body = [];
    for (let i = 0; i <= 16; i++) { const a = Math.PI * 0.1 + i / 16 * Math.PI * 1.8; body.push([x + Math.cos(a) * 16 * s, y + Math.sin(a) * 10 * s]); }
    crayon(ctx, rng, body, col, 3);
    scribbleFill(ctx, rng, x - 10 * s, y - 6 * s, 20 * s, 12 * s, col);
    crayon(ctx, rng, circle(x + 18 * s, y - 10 * s, 6 * s, 10), col, 3);                       // head
    crayon(ctx, rng, [[x - 14 * s, y], [x - 26 * s, y - 6 * s], [x - 30 * s, y + 2 * s]], col);   // tail
    crayon(ctx, rng, [[x - 2 * s, y - 8 * s], [x - 8 * s, y - 24 * s], [x + 6 * s, y - 12 * s]], col); // wing
    crayon(ctx, rng, [[x + 19 * s, y - 12 * s], [x + 19.5 * s, y - 11.5 * s]], '#000', 2.5);        // eye
}

/** Draw drawing `seed` by a dragon of element `el` into a canvas (any size; drawn on a 160×120 page). */
export function drawDrawing(cv, seed, el = 'data', name = '') {
    const ctx = cv.getContext('2d');
    const rng = makeRng(seed);
    const k = cv.width / 160;
    ctx.setTransform(k, 0, 0, k, 0, 0);
    ctx.fillStyle = '#fffdf2'; ctx.fillRect(0, 0, 160, 120);
    const col = el === 'data' ? '#30a070' : ELEMENTS[el].colour;
    const scene = rng.int(0, 3);
    // sky things
    if (rng() < 0.6) {
        const sx = rng.range(10, 150);
        crayon(ctx, rng, circle(sx, 16, 8), '#ffb000');
        for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; crayon(ctx, rng, [[sx + Math.cos(a) * 11, 16 + Math.sin(a) * 11], [sx + Math.cos(a) * 16, 16 + Math.sin(a) * 16]], '#ffb000', 1.5); }
    } else crayon(ctx, rng, [[130, 8], [124, 18], [132, 28], [122, 24], [120, 12], [130, 8]], '#8080ff');
    crayon(ctx, rng, [[0, 104], [40, 102], [80, 105], [120, 101], [160, 104]], '#40a040', 3);
    if (scene === 0) {                                 // you at the computer, the dragon on top of the monitor
        crayon(ctx, rng, [[60, 70], [100, 70], [100, 100], [60, 100], [60, 70]], '#606060');
        crayon(ctx, rng, [[66, 76], [94, 76], [94, 94], [66, 94], [66, 76]], '#4080ff', 2);
        crayon(ctx, rng, [[75, 100], [85, 100], [88, 104], [72, 104]], '#606060');
        user(ctx, rng, 40, 86);
        dragonDoodle(ctx, rng, 82, 60, 0.7, col);
    } else if (scene === 1) {                          // the two of you holding hands
        user(ctx, rng, 55, 88, 1.1, '#202060', true);
        dragonDoodle(ctx, rng, 100, 86, 1, col);
        for (let i = 0; i < 3; i++) { const hx = 70 + i * 12, hy = 40 - i * 6; crayon(ctx, rng, [[hx, hy + 4], [hx - 4, hy], [hx - 2, hy - 3], [hx, hy - 1], [hx + 2, hy - 3], [hx + 4, hy], [hx, hy + 4]], '#ff3060', 2); }
    } else if (scene === 2) {                          // the dragon chasing a bug, you cheering
        user(ctx, rng, 30, 88, 1, '#202060', true);
        dragonDoodle(ctx, rng, 80, 80, 0.9, col);
        crayon(ctx, rng, [[100, 70], [112, 66], [118, 74], [124, 64]], col, 3);
        crayon(ctx, rng, circle(136, 72, 5, 8), '#202020');
        crayon(ctx, rng, [[131, 68], [126, 64]], '#202020', 1.5); crayon(ctx, rng, [[141, 68], [146, 64]], '#202020', 1.5);
    } else {                                           // you asleep, the dragon keeping watch
        crayon(ctx, rng, [[30, 90], [90, 90], [90, 100], [30, 100], [30, 90]], '#a06040');
        crayon(ctx, rng, circle(40, 86, 6), '#202060');
        crayon(ctx, rng, [[46, 88], [84, 88]], '#4040c0', 4);
        crayon(ctx, rng, [[50, 70], [54, 70], [50, 76], [54, 76]], '#8080ff', 1.5);
        dragonDoodle(ctx, rng, 120, 84, 1, col);
    }
    // the caption, in a dragon's idea of letters
    ctx.globalAlpha = 0.85;
    ctx.fillStyle = col;
    ctx.font = "bold 13px 'Pixelify Sans', cursive";
    ctx.save();
    ctx.translate(8, 116); ctx.rotate(-0.04);
    ctx.fillText(rng.pick(['USER', 'U + ME', 'MY USER', 'USR!!', 'HI USER']), 0, 0);
    ctx.restore();
    if (name) { ctx.font = "10px 'Pixelify Sans', cursive"; ctx.fillText('~' + name[0], 140, 116); }
    ctx.globalAlpha = 1;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
}

// ------------------------------------------------------------------ your own painting
export function loadPainting() {
    try { return localStorage.getItem(PAINT_KEY); } catch { return null; }
}
export function savePainting(dataUrl) {
    try { localStorage.setItem(PAINT_KEY, dataUrl); return true; } catch { return false; }
}

/** Make a canvas paintable with the mouse or a finger. Returns { setColour, setSize, clear }. */
export function bindPaint(cv, onChange) {
    const ctx = cv.getContext('2d');
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, cv.width, cv.height);
    const saved = loadPainting();
    if (saved) { const im = new Image(); im.onload = () => ctx.drawImage(im, 0, 0); im.src = saved; }
    const st = { col: '#000000', size: 3, down: false, last: null, id: null };
    const at = (e) => {
        const r = cv.getBoundingClientRect();
        return [(e.clientX - r.left) / r.width * cv.width, (e.clientY - r.top) / r.height * cv.height];
    };
    cv.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        st.down = true; st.id = e.pointerId; st.last = at(e);
        try { cv.setPointerCapture(e.pointerId); } catch { /* synthetic */ }
        ctx.fillStyle = st.col;
        ctx.beginPath(); ctx.arc(st.last[0], st.last[1], st.size / 2, 0, Math.PI * 2); ctx.fill();
    });
    cv.addEventListener('pointermove', (e) => {
        if (!st.down || e.pointerId !== st.id) return;
        const p = at(e);
        ctx.strokeStyle = st.col; ctx.lineWidth = st.size; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(st.last[0], st.last[1]); ctx.lineTo(p[0], p[1]); ctx.stroke();
        st.last = p;
    });
    const end = (e) => {
        if (!st.down || e.pointerId !== st.id) return;
        st.down = false;
        savePainting(cv.toDataURL('image/png'));
        onChange?.();
    };
    for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) cv.addEventListener(ev, end);
    return {
        setColour(c) { st.col = c; },
        setSize(s) { st.size = s; },
        clear() { ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, cv.width, cv.height); savePainting(cv.toDataURL('image/png')); },
    };
}

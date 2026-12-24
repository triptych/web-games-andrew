// The valley floor, painted once per 10 by 10 tiles from seamless textures, with soft borders, and kept.
import { W, H } from '../config.js';
import { hash3 } from '../rng.js';
import { GR, ground, at, inside } from '../sim/world.js';
import { img } from './assets.js';

const N = 10, KEEP = 22;
const FLATS = { grass: '#8fcfae', sand: '#ecd9ae', rock: '#b3a9c9', cobble: '#e3c7ad', water: '#3b939c' };
const make = (w, h = w) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };

export class Ground {
    constructor() { this.map = new Map(); this.key = ''; }
    /** Draw every chunk on screen. T: css px per tile, R: device px per tile. */
    draw(ctx, G, T, R, x0, y0, x1, y1, ox, oy) {
        R = Math.min(84, Math.max(36, Math.round(R)));
        const ready = Object.keys(FLATS).filter((k) => img('ground/' + k)).length, key = `${G.seed}|${G.season}|${R}|${ready}`;
        if (key !== this.key) { this.key = key; this.map.clear(); }
        const now = performance.now(); let made = 0;
        for (let cy = Math.max(0, Math.floor(y0 / N)); cy <= Math.min((H - 1) / N, Math.floor(y1 / N)); cy++) for (let cx = Math.max(0, Math.floor(x0 / N)); cx <= Math.min((W - 1) / N, Math.floor(x1 / N)); cx++) {
            const k = cy * 100 + cx; let c = this.map.get(k);
            if (!c) { c = { cv: paint(G, cx * N, cy * N, R) }; this.map.set(k, c); made++; }
            c.t = now + made;
            ctx.drawImage(c.cv, ox + cx * N * T, oy + cy * N * T, N * T + 0.6, N * T + 0.6);
        }
        if (this.map.size > KEEP) { const old = [...this.map].sort((a, b) => a[1].t - b[1].t)[0]; if (old[1].t < now) { old[1].cv.width = 0; this.map.delete(old[0]); } }
    }
}
let mask = null;
function paint(G, tx, ty, R) {
    const g = ground(G.seed), S = N * R, cv = make(S), c = cv.getContext('2d');
    if (!mask || mask.width !== S) mask = make(S);
    const m = mask.getContext('2d');
    const tex = (k, to) => {
        const im = img('ground/' + k); if (!im) return FLATS[k];
        const p = to.createPattern(im, 'repeat'), s = (k === 'cobble' ? 2 : 4) * R / im.width;
        p.setTransform?.(new DOMMatrix([s, 0, 0, s, -(tx % 4) * R, -(ty % 4) * R])); return p;
    };
    c.fillStyle = tex('grass', c); c.fillRect(0, 0, S, S);
    const wash = [null, ['soft-light', 'rgba(255,226,120,.55)'], ['color', 'rgba(222,160,84,.62)'], ['source-over', 'rgba(236,245,255,.8)']][G.season];
    if (wash) { c.globalCompositeOperation = wash[0]; c.fillStyle = wash[1]; c.fillRect(0, 0, S, S); c.globalCompositeOperation = 'source-over'; }
    // big soft patches of light and shade, so the grass is not one flat colour
    for (let y = -6 - ty % 3; y < N + 4; y += 3) for (let x = -6 - tx % 3; x < N + 4; x += 3) {
        const h = hash3(tx + x, ty + y, 77), px = (x + h * 3) * R, py = (y + hash3(tx + x, ty + y, 78) * 3) * R, r = (1.6 + h * 1.6) * R, gr = c.createRadialGradient(px, py, 0, px, py, r);
        const col = h > 0.5 ? '255,255,225' : '20,70,90'; gr.addColorStop(0, `rgba(${col},.13)`); gr.addColorStop(1, `rgba(${col},0)`); c.fillStyle = gr; c.fillRect(px - r, py - r, r * 2, r * 2);
    }
    const layer = (is, k, r, blur, shade, over, square) => {
        m.globalCompositeOperation = 'source-over'; m.clearRect(0, 0, S, S); m.fillStyle = '#fff'; let any = false;
        for (let y = -2; y < N + 2; y++) for (let x = -2; x < N + 2; x++) {
            const X = tx + x, Y = ty + y; if (!is(Math.max(0, Math.min(W - 1, X)), Math.max(0, Math.min(H - 1, Y)))) continue; any = true;
            const h = hash3(X, Y, 5), rr = (r + h * 0.09) * R;
            if (square) { m.beginPath(); m.roundRect(x * R - R * (r - 0.5), y * R - R * (r - 0.5), R * r * 2, R * r * 2, R * 0.34); m.fill(); } else { m.beginPath(); m.arc((x + 0.5 + (h - 0.5) * 0.16) * R, (y + 0.5 + (hash3(X, Y, 6) - 0.5) * 0.16) * R, rr, 0, 7); m.fill(); }
        }
        if (!any) return;
        m.globalCompositeOperation = 'source-in'; m.fillStyle = k[0] === '#' || k[0] === 'r' && k[1] === 'g' ? k : tex(k, m); m.fillRect(0, 0, S, S);
        if (over) { m.globalCompositeOperation = 'source-atop'; m.fillStyle = over; m.fillRect(0, 0, S, S); }
        c.save(); c.shadowColor = shade; c.shadowBlur = blur * R; c.shadowOffsetY = 0.04 * R; c.drawImage(mask, 0, 0); c.restore();
    };
    const is = (t) => (x, y) => g[at(x, y)] === t, snow = G.season === 3;
    layer(is(GR.rock), 'rock', 0.78, 0.16, 'rgba(50,40,90,.4)', snow ? 'rgba(235,242,255,.45)' : null);
    layer((x, y) => g[at(x, y)] === GR.sand, 'sand', 0.8, 0.14, 'rgba(90,80,40,.3)', snow ? 'rgba(240,246,255,.5)' : null);
    layer(is(GR.water), 'sand', 1.02, 0.12, 'rgba(90,80,40,.25)', snow ? 'rgba(240,246,255,.5)' : null);
    layer(is(GR.water), '#cdeeea', 0.84, 0.1, 'rgba(30,90,100,.35)');
    layer(is(GR.water), 'water', 0.75, 0.05, 'rgba(120,220,220,.8)', snow ? 'rgba(190,225,245,.35)' : null);
    layer(is(GR.paved), 'cobble', 0.6, 0.12, 'rgba(80,50,40,.45)', snow ? 'rgba(240,246,255,.35)' : null, true);
    layer(is(GR.cliff), 'rock', 0.82, 0.5, 'rgba(20,20,50,.65)', snow ? 'rgba(120,135,180,.55)' : 'rgba(52,62,96,.6)');
    return cv;
}
export { inside };

// The contraption board: all ten kinds drawn as vectors on one canvas at up to MAX_DPR device pixels, so they stay
// sharp on any phone. Reads G.pz; never writes G. hit(x, y) turns a tap into a command for act(); the main loop
// sends it. Animations (a slide, a turning ring, a pour) are only in here: the sim has already moved on.

import { MAX_DPR } from '../config.js';
import { hash3 } from '../rng.js';
import { tileAt, ghostPose, ghostSight, GHOST_RANGE } from '../sim/kinds/grid.js';
import { PATTERNS, GLYPHS, nbrs } from '../sim/kinds/boards.js';
import { trace, flowFrom } from '../sim/kinds/flow.js';
import { preload } from './stage.js';

const TAU = Math.PI * 2;
const C = {
    gold: '#e3bd6a', goldDim: '#7d6534', ink: '#0d0a12', panel: '#16111d', wallTop: '#3b3346', wall: '#2a2333',
    wallDark: '#130f18', floor: '#221c2b', floorB: '#1d1825', ember: '#ff7a3d', teal: '#5fe0d0', ice: '#a7dcff',
    violet: '#b18cff', moss: '#8fcf6a', text: '#efe3cb', red: '#ff4a5a',
};
const BEAM = { w: '#eef4ff', r: '#ff5f4f', g: '#7ee06a', b: '#5aa8ff' };
const RINGS = ['#ff9a5a', '#b18cff', '#5fe0d0', '#8fcf6a', '#ffd76a'];
const FLASKS = ['#ff7a3d', '#5fe0d0', '#b18cff', '#8fcf6a'];
const DIRV = { u: [0, -1], d: [0, 1], l: [-1, 0], r: [1, 0] };
const lerp = (a, b, k) => a + (b - a) * k;

export class Board {
    constructor(canvas) {
        this.canvas = canvas;
        this.ctx = canvas.getContext('2d');
        this.w = 0; this.h = 0; this.dpr = 1;
        this.id = null;
        this.reset();
        canvas.addEventListener('pointermove', (e) => {
            const r = canvas.getBoundingClientRect();
            this.hover = { x: e.clientX - r.left, y: e.clientY - r.top };
        });
        canvas.addEventListener('pointerleave', () => { this.hover = null; });
    }

    reset() {
        this.anim = {};          // per-cell turn animations, 1 → 0
        this.player = null;      // the apprentice's drawn position
        this.stones = null;
        this.ringDisp = null;    // rings: unwrapped drawn positions
        this.vol = null;         // flasks: drawn volumes
        this.tpos = null;        // slide: drawn tile positions
        this.sel = -1;           // flasks: the one picked up
        this.hint = null;
        this.flash = 0;          // caught
        this.won = 0;
        this.hover = null;
    }

    fit() {
        const r = this.canvas.getBoundingClientRect();
        const w = Math.max(1, Math.round(r.width)), h = Math.max(1, Math.round(r.height));
        const dpr = Math.min(window.devicePixelRatio || 1, MAX_DPR);
        if (w === this.w && h === this.h && dpr === this.dpr) return;
        this.w = w; this.h = h; this.dpr = dpr;
        this.canvas.width = Math.round(w * dpr);
        this.canvas.height = Math.round(h * dpr);
    }

    // ------------------------------------------------------------------ events
    onEvents(G, events) {
        for (const e of events) {
            if (e.type === 'enter') { this.reset(); this.id = e.id; }
            else if (e.type === 'undo' || e.type === 'reset') { this.reset(); this.id = G.pz?.id; this.snap = true; }
            else if (e.type === 'hint') this.hint = { c: e.c, t: 0 };
            else if (e.type === 'pz-caught') { this.flash = 1; this.player = null; }
            else if (e.type === 'pz-turn' && e.x !== undefined) this.anim[e.y * 1000 + e.x] = 1;
            else if (e.type === 'pz-turn' && e.b !== undefined && this.ringDisp && G.pz) {
                const lv = G.pz.st.levers[e.b];
                this.ringTarget = this.ringTarget.map((v, i) => v + e.d * lv[i]);
            } else if (e.type === 'solved') this.won = 1;
            if (e.type.startsWith('pz-') || e.type === 'undo' || e.type === 'reset') this.hint = null;
        }
    }

    // ------------------------------------------------------------------ input
    /** A tap at canvas-relative CSS px → a command for act(), or null. */
    hit(G, x, y) {
        const P = G.pz;
        if (!P || P.won) return null;
        const L = this.layout;
        if (!L) return null;
        const S = P.st;
        switch (P.kind) {
            case 'runes': case 'ice': case 'ghosts': {
                const cx = (x - L.ox) / L.s - 0.5, cy = (y - L.oy) / L.s - 0.5;
                const dx = cx - S.px, dy = cy - S.py;
                if (Math.abs(dx) < 0.5 && Math.abs(dy) < 0.5) return P.kind === 'ghosts' ? { t: 'p', c: { dir: 'z' } } : null;
                const dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'r' : 'l') : (dy > 0 ? 'd' : 'u');
                return { t: 'p', c: { dir } };
            }
            case 'lights': case 'beam': case 'pipes': {
                const cx = Math.floor((x - L.ox) / L.s), cy = Math.floor((y - L.oy) / L.s);
                if (cx < 0 || cy < 0 || cx >= S.w || cy >= S.h) return null;
                if (P.kind === 'beam') { const m = S.cells[cy * S.w + cx]; if (m !== '/' && m !== '\\') return null; }
                return { t: 'p', c: { x: cx, y: cy } };
            }
            case 'slide': {
                const cx = Math.floor((x - L.ox) / L.s), cy = Math.floor((y - L.oy) / L.s);
                if (cx < 0 || cy < 0 || cx >= S.n || cy >= S.n) return null;
                return { t: 'p', c: { i: cy * S.n + cx } };
            }
            case 'rings': {
                for (const b of L.levers) {
                    if (x >= b.x && x < b.x + b.w && y >= b.y && y < b.y + b.h) {
                        return { t: 'p', c: { b: b.b, d: x < b.x + b.w / 2 ? -1 : 1 } };
                    }
                }
                return null;
            }
            case 'pour': {
                const k = L.flasks.findIndex((f) => x >= f.x - f.hw && x < f.x + f.hw && y >= L.top - 30 && y < L.base + 40);
                if (k < 0) { this.sel = -1; return null; }
                if (this.sel < 0) { if (S.vol[k] > 0) this.sel = k; else return { t: 'bump' }; return null; }
                if (this.sel === k) { this.sel = -1; return null; }
                const a = this.sel;
                this.sel = -1;
                return { t: 'p', c: { a, b: k } };
            }
            case 'cipher': {
                for (const b of L.wheels) {
                    if (x >= b.x && x < b.x + b.w && y >= b.y && y < b.y + b.h) return { t: 'p', c: { w: b.w_, d: y < b.y + b.h / 2 ? 1 : -1 } };
                }
                return null;
            }
            default: return null;
        }
    }

    /** A direction key or swipe → a command for the grid kinds and the slide; null for the others. */
    dirCmd(G, dir) {
        const P = G.pz;
        if (!P || P.won) return null;
        if (P.kind === 'runes' || P.kind === 'ice' || P.kind === 'ghosts') return { t: 'p', c: { dir } };
        if (P.kind === 'slide' && dir !== 'z') {
            // the tile on the far side of the gap moves into it
            const n = P.st.n, g = P.st.t.indexOf(n * n - 1), d = DIRV[dir];
            const x = (g % n) - d[0], y = ((g / n) | 0) - d[1];
            if (x < 0 || y < 0 || x >= n || y >= n) return null;
            return { t: 'p', c: { i: y * n + x } };
        }
        return null;
    }

    // ------------------------------------------------------------------ drawing
    frame(G, dt, time) {
        this.fit();
        const { ctx } = this;
        ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
        ctx.clearRect(0, 0, this.w, this.h);
        const P = G.pz;
        if (!P) return;
        if (P.id !== this.id) { this.reset(); this.id = P.id; }
        if (this.hint) { this.hint.t += dt; if (this.hint.t > 4) this.hint = null; }
        this.flash = Math.max(0, this.flash - dt * 1.6);
        this.won = P.won ? Math.min(1, this.won + dt) : 0;
        const k = 1 - Math.pow(0.0005, dt);     // ease toward the sim's state
        for (const i in this.anim) { this.anim[i] -= dt * 6; if (this.anim[i] <= 0) delete this.anim[i]; }
        this.time = time;
        const fn = this['draw_' + P.kind];
        if (fn) fn.call(this, ctx, P.st, G, k);
        if (this.flash > 0) {
            ctx.fillStyle = `rgba(255,60,80,${this.flash * 0.25})`;
            ctx.fillRect(0, 0, this.w, this.h);
        }
        this.snap = false;
    }

    gridLayout(w, h, pad = 6) {
        const s = Math.floor(Math.min((this.w - pad * 2) / w, (this.h - pad * 2) / h));
        const L = { s, ox: Math.round((this.w - s * w) / 2), oy: Math.round((this.h - s * h) / 2) };
        this.layout = L;
        return L;
    }

    // ---------------------------------------------------------- grid kinds
    draw_runes(ctx, S, G, k) { this.drawGrid(ctx, S, G, k, 'runes'); }
    draw_ice(ctx, S, G, k) { this.drawGrid(ctx, S, G, k, 'ice'); }
    draw_ghosts(ctx, S, G, k) { this.drawGrid(ctx, S, G, k, 'ghosts'); }

    drawGrid(ctx, S, G, k, kind) {
        const L = this.gridLayout(S.w, S.h), s = L.s, t = this.time;
        const ab = G.freed.map((g) => ({ cinder: 'ember', vesper: 'wings', lenore: 'veil', nerys: 'tide', bryony: 'grip' })[g]);
        const X = (x) => L.ox + x * s, Y = (y) => L.oy + y * s;
        // floor first, so walls cast their shadow over it
        for (let y = 0; y < S.h; y++) for (let x = 0; x < S.w; x++) {
            const c = tileAt(S, x, y);
            if (c === ' ' || c === '#') continue;
            const n = hash3(x, y, 7);
            if (kind === 'ice') ctx.fillStyle = (x + y) & 1 ? '#1f2c3b' : '#1b2735';
            else ctx.fillStyle = (x + y) & 1 ? C.floor : C.floorB;
            ctx.fillRect(X(x), Y(y), s, s);
            ctx.fillStyle = `rgba(255,255,255,${0.015 + n * 0.03})`;
            ctx.fillRect(X(x) + 1, Y(y) + 1, s - 2, s - 2);
            if (kind === 'ice') {
                ctx.strokeStyle = 'rgba(190,230,255,0.10)';
                ctx.lineWidth = Math.max(1, s * 0.03);
                ctx.beginPath();
                ctx.moveTo(X(x) + s * (0.15 + n * 0.2), Y(y) + s * 0.85);
                ctx.lineTo(X(x) + s * (0.55 + n * 0.3), Y(y) + s * 0.2);
                ctx.stroke();
            }
            this.tile(ctx, c, X(x), Y(y), s, ab, t, x, y);
        }
        for (let y = 0; y < S.h; y++) for (let x = 0; x < S.w; x++) if (tileAt(S, x, y) === '#') this.wall(ctx, S, x, y, X(x), Y(y), s);
        // ghosts: their path, the cells they will see next turn (dashed), and what they see now
        if (kind === 'ghosts') {
            for (const g of S.gs) {
                ctx.fillStyle = 'rgba(200,190,255,0.16)';
                for (const [x, y] of g.path) { ctx.beginPath(); ctx.arc(X(x) + s / 2, Y(y) + s / 2, s * 0.06, 0, TAU); ctx.fill(); }
            }
            ctx.setLineDash([s * 0.12, s * 0.1]);
            ctx.strokeStyle = 'rgba(255,120,150,0.55)';
            ctx.lineWidth = Math.max(1, s * 0.035);
            for (const g of S.gs) for (const [x, y] of ghostSight(S, g, S.t + 1)) ctx.strokeRect(X(x) + s * 0.1, Y(y) + s * 0.1, s * 0.8, s * 0.8);
            ctx.setLineDash([]);
            for (const g of S.gs) {
                const sight = ghostSight(S, g, S.t);
                sight.forEach(([x, y], i) => {
                    if (!i) return;
                    ctx.fillStyle = `rgba(255,70,110,${0.32 - i * 0.05})`;
                    ctx.fillRect(X(x) + 1, Y(y) + 1, s - 2, s - 2);
                });
            }
        }
        // stones
        if (!this.stones || this.stones.length !== S.stones.length || this.snap) this.stones = S.stones.map((st) => ({ x: st.x, y: st.y }));
        S.stones.forEach((st, i) => {
            const d = this.stones[i];
            d.x = lerp(d.x, st.x, k * 1.4 > 1 ? 1 : k * 1.4); d.y = lerp(d.y, st.y, k * 1.4 > 1 ? 1 : k * 1.4);
            const on = tileAt(S, st.x, st.y) === 'x';
            this.stone(ctx, X(d.x), Y(d.y), s, st.heavy, on, ab.includes('grip'));
        });
        // the apprentice
        if (!this.player || this.snap) this.player = { x: S.px, y: S.py };
        const kk = kind === 'ice' ? Math.min(1, k * 0.9) : Math.min(1, k * 1.4);
        this.player.x = lerp(this.player.x, S.px, kk); this.player.y = lerp(this.player.y, S.py, kk);
        this.apprentice(ctx, X(this.player.x) + s / 2, Y(this.player.y) + s / 2, s, t);
        if (kind === 'ghosts') for (const g of S.gs) {
            const p = ghostPose(g, S.t);
            this.ghost(ctx, X(p.x) + s / 2, Y(p.y) + s / 2, s, p.fx, p.fy, t + p.x);
        }
        // a hint: an arrow from the apprentice
        if (this.hint) {
            const d = this.hint.c.dir;
            const cx = X(S.px) + s / 2, cy = Y(S.py) + s / 2;
            const a = 0.5 + 0.5 * Math.sin(this.hint.t * 6);
            ctx.strokeStyle = `rgba(255,225,140,${0.5 + a * 0.5})`;
            ctx.lineWidth = Math.max(2, s * 0.08);
            ctx.lineCap = 'round';
            if (d === 'z') { ctx.beginPath(); ctx.arc(cx, cy, s * 0.46, 0, TAU); ctx.stroke(); }
            else {
                const [dx, dy] = DIRV[d];
                const ex = cx + dx * s * 0.95, ey = cy + dy * s * 0.95;
                ctx.beginPath(); ctx.moveTo(cx + dx * s * 0.4, cy + dy * s * 0.4); ctx.lineTo(ex, ey);
                ctx.moveTo(ex, ey); ctx.lineTo(ex - dx * s * 0.2 - dy * s * 0.16, ey - dy * s * 0.2 - dx * s * 0.16);
                ctx.moveTo(ex, ey); ctx.lineTo(ex - dx * s * 0.2 + dy * s * 0.16, ey - dy * s * 0.2 + dx * s * 0.16);
                ctx.stroke();
            }
            ctx.lineCap = 'butt';
        }
        this.wonGlow(ctx);
    }

    wall(ctx, S, x, y, px, py, s) {
        const open = (dx, dy) => { const c = tileAt(S, x + dx, y + dy); return c !== '#' && c !== ' '; };
        const n = hash3(x, y, 3);
        const g = ctx.createLinearGradient(px, py, px, py + s);
        g.addColorStop(0, C.wallTop); g.addColorStop(1, C.wall);
        ctx.fillStyle = g;
        ctx.fillRect(px, py, s, s);
        // mortar: a brick course
        ctx.strokeStyle = 'rgba(0,0,0,0.35)';
        ctx.lineWidth = Math.max(1, s * 0.03);
        ctx.beginPath();
        ctx.moveTo(px, py + s / 2); ctx.lineTo(px + s, py + s / 2);
        const off = (y & 1) ? s / 2 : s * 0.25 + n * s * 0.2;
        ctx.moveTo(px + off, py); ctx.lineTo(px + off, py + s / 2);
        ctx.moveTo(px + ((off + s / 2) % s), py + s / 2); ctx.lineTo(px + ((off + s / 2) % s), py + s);
        ctx.stroke();
        // lit top edge and a shadow on the floor below
        if (open(0, -1)) { ctx.fillStyle = 'rgba(255,230,190,0.16)'; ctx.fillRect(px, py, s, Math.max(1, s * 0.06)); }
        if (open(0, 1)) {
            const sh = ctx.createLinearGradient(0, py + s, 0, py + s * 1.35);
            sh.addColorStop(0, 'rgba(0,0,0,0.55)'); sh.addColorStop(1, 'rgba(0,0,0,0)');
            ctx.fillStyle = sh; ctx.fillRect(px, py + s, s, s * 0.35);
        }
        if (open(1, 0)) { ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.fillRect(px + s - Math.max(1, s * 0.05), py, Math.max(1, s * 0.05), s); }
    }

    tile(ctx, c, px, py, s, ab, t, x, y) {
        const cx = px + s / 2, cy = py + s / 2;
        switch (c) {
            case 'x': {
                ctx.strokeStyle = 'rgba(227,189,106,0.75)';
                ctx.lineWidth = Math.max(1, s * 0.04);
                ctx.beginPath(); ctx.arc(cx, cy, s * 0.36, 0, TAU); ctx.stroke();
                ctx.beginPath();
                for (let i = 0; i < 6; i++) {
                    const a = i * TAU / 6 + t * 0.3;
                    ctx.moveTo(cx + Math.cos(a) * s * 0.36, cy + Math.sin(a) * s * 0.36);
                    ctx.lineTo(cx + Math.cos(a + TAU / 3) * s * 0.36, cy + Math.sin(a + TAU / 3) * s * 0.36);
                }
                ctx.globalAlpha = 0.45; ctx.stroke(); ctx.globalAlpha = 1;
                break;
            }
            case '*': {
                const g = ctx.createRadialGradient(cx, cy + s * 0.1, s * 0.05, cx, cy, s * 0.6);
                g.addColorStop(0, 'rgba(255,214,140,0.55)'); g.addColorStop(1, 'rgba(255,214,140,0)');
                ctx.fillStyle = g; ctx.fillRect(px, py, s, s);
                ctx.fillStyle = '#3a2516';
                ctx.beginPath();
                ctx.moveTo(px + s * 0.22, py + s * 0.92); ctx.lineTo(px + s * 0.22, py + s * 0.42);
                ctx.arc(cx, py + s * 0.42, s * 0.28, Math.PI, 0); ctx.lineTo(px + s * 0.78, py + s * 0.92); ctx.closePath();
                ctx.fill();
                ctx.strokeStyle = C.gold; ctx.lineWidth = Math.max(1, s * 0.05); ctx.stroke();
                ctx.fillStyle = C.gold; ctx.beginPath(); ctx.arc(px + s * 0.64, py + s * 0.64, s * 0.04, 0, TAU); ctx.fill();
                break;
            }
            case ',': {
                ctx.fillStyle = 'rgba(235,245,255,0.75)';
                for (let i = 0; i < 7; i++) {
                    const a = hash3(x, y, i), b = hash3(y, x, i + 9);
                    ctx.beginPath(); ctx.arc(px + s * (0.15 + a * 0.7), py + s * (0.15 + b * 0.7), s * (0.08 + a * 0.06), 0, TAU); ctx.fill();
                }
                break;
            }
            case 'f': {
                const has = ab.includes('ember');
                ctx.fillStyle = has ? 'rgba(90,30,10,0.6)' : 'rgba(120,25,5,0.8)';
                ctx.fillRect(px + 1, py + 1, s - 2, s - 2);
                for (let i = 0; i < 3; i++) {
                    const fx = px + s * (0.25 + i * 0.25), h = s * (0.42 + 0.12 * Math.sin(t * 7 + i * 2 + x));
                    const g = ctx.createLinearGradient(0, py + s * 0.9, 0, py + s * 0.9 - h);
                    g.addColorStop(0, '#ffd27a'); g.addColorStop(0.5, '#ff7a3d'); g.addColorStop(1, 'rgba(200,40,10,0)');
                    ctx.fillStyle = g;
                    ctx.beginPath();
                    ctx.moveTo(fx - s * 0.13, py + s * 0.9);
                    ctx.quadraticCurveTo(fx - s * 0.14, py + s * 0.9 - h * 0.6, fx, py + s * 0.9 - h);
                    ctx.quadraticCurveTo(fx + s * 0.14, py + s * 0.9 - h * 0.6, fx + s * 0.13, py + s * 0.9);
                    ctx.fill();
                }
                if (has) { ctx.strokeStyle = 'rgba(255,200,120,0.5)'; ctx.lineWidth = Math.max(1, s * 0.03); ctx.strokeRect(px + s * 0.08, py + s * 0.08, s * 0.84, s * 0.84); }
                break;
            }
            case 'c': {
                ctx.fillStyle = '#050308';
                ctx.fillRect(px, py, s, s);
                const g = ctx.createRadialGradient(cx, cy, s * 0.1, cx, cy, s * 0.7);
                g.addColorStop(0, 'rgba(40,30,70,0.5)'); g.addColorStop(1, 'rgba(0,0,0,0)');
                ctx.fillStyle = g; ctx.fillRect(px, py, s, s);
                ctx.fillStyle = 'rgba(220,210,255,0.7)';
                for (let i = 0; i < 4; i++) {
                    const a = hash3(x, y, i + 20), b = hash3(x, y, i + 40);
                    ctx.fillRect(px + s * a, py + s * b, Math.max(1, s * 0.03), Math.max(1, s * 0.03));
                }
                if (ab.includes('wings')) {
                    ctx.strokeStyle = 'rgba(177,140,255,0.55)'; ctx.lineWidth = Math.max(1, s * 0.04);
                    ctx.beginPath();
                    ctx.moveTo(cx, cy); ctx.quadraticCurveTo(cx - s * 0.2, cy - s * 0.25, cx - s * 0.36, cy - s * 0.05);
                    ctx.moveTo(cx, cy); ctx.quadraticCurveTo(cx + s * 0.2, cy - s * 0.25, cx + s * 0.36, cy - s * 0.05);
                    ctx.stroke();
                }
                break;
            }
            case 'w': {
                const frozen = ab.includes('tide');
                ctx.fillStyle = frozen ? '#6f9fc0' : '#123456';
                ctx.fillRect(px, py, s, s);
                ctx.strokeStyle = frozen ? 'rgba(235,250,255,0.55)' : 'rgba(120,190,255,0.45)';
                ctx.lineWidth = Math.max(1, s * 0.035);
                ctx.beginPath();
                if (frozen) {
                    ctx.moveTo(px + s * 0.1, py + s * 0.3); ctx.lineTo(px + s * 0.5, py + s * 0.55); ctx.lineTo(px + s * 0.9, py + s * 0.4);
                    ctx.moveTo(px + s * 0.5, py + s * 0.55); ctx.lineTo(px + s * 0.45, py + s * 0.9);
                } else {
                    for (let r = 0; r < 2; r++) {
                        const yy = py + s * (0.35 + r * 0.32);
                        for (let i = 0; i <= 8; i++) {
                            const xx = px + s * (0.08 + i * 0.105);
                            const v = yy + Math.sin(t * 2.5 + i * 0.9 + x + r) * s * 0.05;
                            if (i) ctx.lineTo(xx, v); else ctx.moveTo(xx, v);
                        }
                    }
                }
                ctx.stroke();
                break;
            }
            case 'v': {
                const sees = ab.includes('veil');
                for (let i = 0; i < 4; i++) {
                    const xx = px + s * (0.1 + i * 0.24) + Math.sin(t * 1.6 + i + y) * s * 0.04;
                    const g = ctx.createLinearGradient(0, py, 0, py + s);
                    g.addColorStop(0, `rgba(95,224,208,${sees ? 0.12 : 0.5})`); g.addColorStop(1, `rgba(95,224,208,${sees ? 0.02 : 0.15})`);
                    ctx.fillStyle = g;
                    ctx.fillRect(xx, py, s * 0.16, s);
                }
                if (sees) { ctx.setLineDash([s * 0.08, s * 0.08]); ctx.strokeStyle = 'rgba(95,224,208,0.6)'; ctx.lineWidth = Math.max(1, s * 0.03); ctx.strokeRect(px + s * 0.08, py + s * 0.08, s * 0.84, s * 0.84); ctx.setLineDash([]); }
                break;
            }
            default: break;
        }
    }

    stone(ctx, px, py, s, heavy, on, grip) {
        const cx = px + s / 2, cy = py + s / 2, r = s * 0.38;
        if (on) {
            const g = ctx.createRadialGradient(cx, cy, r * 0.3, cx, cy, s * 0.7);
            g.addColorStop(0, 'rgba(255,214,120,0.55)'); g.addColorStop(1, 'rgba(255,214,120,0)');
            ctx.fillStyle = g; ctx.fillRect(px - s * 0.2, py - s * 0.2, s * 1.4, s * 1.4);
        }
        ctx.fillStyle = 'rgba(0,0,0,0.45)';
        ctx.beginPath(); ctx.ellipse(cx, cy + r * 0.85, r * 0.95, r * 0.3, 0, 0, TAU); ctx.fill();
        const g = ctx.createLinearGradient(cx - r, cy - r, cx + r, cy + r);
        if (heavy) { g.addColorStop(0, '#5a5560'); g.addColorStop(1, '#1d1a22'); }
        else { g.addColorStop(0, '#9b93a6'); g.addColorStop(1, '#4a4352'); }
        ctx.fillStyle = g;
        ctx.beginPath();
        if (heavy) {
            // an iron idol: a squat body with two horns
            ctx.moveTo(cx - r * 0.8, cy + r); ctx.lineTo(cx - r * 0.9, cy - r * 0.3); ctx.lineTo(cx - r * 1.05, cy - r * 1.05);
            ctx.lineTo(cx - r * 0.45, cy - r * 0.6); ctx.lineTo(cx + r * 0.45, cy - r * 0.6); ctx.lineTo(cx + r * 1.05, cy - r * 1.05);
            ctx.lineTo(cx + r * 0.9, cy - r * 0.3); ctx.lineTo(cx + r * 0.8, cy + r); ctx.closePath();
        } else ctx.roundRect(cx - r, cy - r, r * 2, r * 2, r * 0.45);
        ctx.fill();
        ctx.strokeStyle = 'rgba(0,0,0,0.6)'; ctx.lineWidth = Math.max(1, s * 0.03); ctx.stroke();
        ctx.strokeStyle = on ? '#ffe2a0' : heavy ? (grip ? 'rgba(143,207,106,0.8)' : 'rgba(255,90,90,0.6)') : 'rgba(30,24,36,0.8)';
        ctx.lineWidth = Math.max(1, s * 0.05);
        ctx.beginPath();
        if (heavy) { ctx.arc(cx - r * 0.3, cy - r * 0.05, r * 0.12, 0, TAU); ctx.moveTo(cx + r * 0.42, cy - r * 0.05); ctx.arc(cx + r * 0.3, cy - r * 0.05, r * 0.12, 0, TAU); }
        else { ctx.moveTo(cx, cy - r * 0.55); ctx.lineTo(cx, cy + r * 0.55); ctx.moveTo(cx - r * 0.4, cy - r * 0.15); ctx.lineTo(cx + r * 0.4, cy + r * 0.2); }
        ctx.stroke();
    }

    apprentice(ctx, cx, cy, s, t) {
        const g = ctx.createRadialGradient(cx, cy, s * 0.05, cx, cy, s * 0.95);
        g.addColorStop(0, 'rgba(255,200,120,0.35)'); g.addColorStop(1, 'rgba(255,200,120,0)');
        ctx.fillStyle = g; ctx.fillRect(cx - s, cy - s, s * 2, s * 2);
        const b = Math.sin(t * 3) * s * 0.02;
        ctx.fillStyle = 'rgba(0,0,0,0.4)';
        ctx.beginPath(); ctx.ellipse(cx, cy + s * 0.36, s * 0.26, s * 0.08, 0, 0, TAU); ctx.fill();
        // cloak
        const cg = ctx.createLinearGradient(cx - s * 0.3, cy - s * 0.3, cx + s * 0.3, cy + s * 0.4);
        cg.addColorStop(0, '#3b4f8f'); cg.addColorStop(1, '#141b38');
        ctx.fillStyle = cg;
        ctx.beginPath();
        ctx.moveTo(cx, cy - s * 0.38 + b);
        ctx.quadraticCurveTo(cx + s * 0.28, cy - s * 0.25 + b, cx + s * 0.3, cy + s * 0.36);
        ctx.lineTo(cx - s * 0.3, cy + s * 0.36);
        ctx.quadraticCurveTo(cx - s * 0.28, cy - s * 0.25 + b, cx, cy - s * 0.38 + b);
        ctx.fill();
        ctx.strokeStyle = 'rgba(227,189,106,0.8)'; ctx.lineWidth = Math.max(1, s * 0.025); ctx.stroke();
        // face in the hood
        ctx.fillStyle = '#f0d6bd';
        ctx.beginPath(); ctx.ellipse(cx, cy - s * 0.12 + b, s * 0.1, s * 0.12, 0, 0, TAU); ctx.fill();
        ctx.fillStyle = '#201828';
        ctx.fillRect(cx - s * 0.05, cy - s * 0.14 + b, Math.max(1, s * 0.025), Math.max(1, s * 0.03));
        ctx.fillRect(cx + s * 0.03, cy - s * 0.14 + b, Math.max(1, s * 0.025), Math.max(1, s * 0.03));
        // a lantern
        ctx.fillStyle = '#ffd27a';
        ctx.beginPath(); ctx.arc(cx + s * 0.24, cy + s * 0.1 + b, s * 0.06, 0, TAU); ctx.fill();
    }

    ghost(ctx, cx, cy, s, fx, fy, t) {
        const b = Math.sin(t * 2.4) * s * 0.04, r = s * 0.32;
        const g = ctx.createRadialGradient(cx, cy, s * 0.1, cx, cy, s * 0.7);
        g.addColorStop(0, 'rgba(200,220,255,0.25)'); g.addColorStop(1, 'rgba(200,220,255,0)');
        ctx.fillStyle = g; ctx.fillRect(cx - s * 0.7, cy - s * 0.7, s * 1.4, s * 1.4);
        ctx.fillStyle = 'rgba(226,236,255,0.9)';
        ctx.beginPath();
        ctx.arc(cx, cy - r * 0.2 + b, r, Math.PI, 0);
        ctx.lineTo(cx + r, cy + r * 0.9 + b);
        for (let i = 0; i <= 4; i++) ctx.lineTo(cx + r - (i * r * 2) / 4, cy + r * (i & 1 ? 0.6 : 0.95) + b + Math.sin(t * 5 + i) * s * 0.02);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#1a1030';
        const ex = fx * r * 0.25, ey = fy * r * 0.2;
        ctx.beginPath(); ctx.ellipse(cx - r * 0.32 + ex, cy - r * 0.25 + b + ey, r * 0.13, r * 0.18, 0, 0, TAU); ctx.fill();
        ctx.beginPath(); ctx.ellipse(cx + r * 0.32 + ex, cy - r * 0.25 + b + ey, r * 0.13, r * 0.18, 0, 0, TAU); ctx.fill();
    }

    wonGlow(ctx) {
        if (this.won <= 0) return;
        const g = ctx.createRadialGradient(this.w / 2, this.h / 2, 0, this.w / 2, this.h / 2, Math.max(this.w, this.h) * 0.6);
        g.addColorStop(0, `rgba(255,215,130,${0.22 * this.won})`); g.addColorStop(1, 'rgba(255,215,130,0)');
        ctx.fillStyle = g; ctx.fillRect(0, 0, this.w, this.h);
    }

    /** A stone tile behind a board cell. */
    slab(ctx, px, py, s, lit = 0) {
        const g = ctx.createLinearGradient(px, py, px, py + s);
        g.addColorStop(0, lit ? '#3a2f22' : '#2a2332'); g.addColorStop(1, lit ? '#251c14' : '#19141f');
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.roundRect(px + s * 0.04, py + s * 0.04, s * 0.92, s * 0.92, s * 0.12); ctx.fill();
        ctx.strokeStyle = 'rgba(255,230,190,0.08)'; ctx.lineWidth = 1; ctx.stroke();
    }

    hintPulse() { return this.hint ? 0.5 + 0.5 * Math.sin(this.hint.t * 6) : 0; }

    hintCell(ctx, L, x, y) {
        const a = this.hintPulse();
        ctx.strokeStyle = `rgba(255,225,140,${0.45 + a * 0.55})`;
        ctx.lineWidth = Math.max(2, L.s * 0.07);
        ctx.beginPath(); ctx.roundRect(L.ox + x * L.s + 2, L.oy + y * L.s + 2, L.s - 4, L.s - 4, L.s * 0.14); ctx.stroke();
    }

    // ---------------------------------------------------------- sigil lights
    draw_lights(ctx, S) {
        const L = this.gridLayout(S.w, S.h, 10), s = L.s;
        let hov = null;
        if (this.hover) {
            const hx = Math.floor((this.hover.x - L.ox) / s), hy = Math.floor((this.hover.y - L.oy) / s);
            if (hx >= 0 && hy >= 0 && hx < S.w && hy < S.h && !S.holes.includes(hy * S.w + hx)) hov = [hx, hy];
        }
        const reach = new Set();
        if (hov) for (const [dx, dy] of PATTERNS[S.pattern]) reach.add((hov[1] + dy) * 100 + hov[0] + dx);
        for (let y = 0; y < S.h; y++) for (let x = 0; x < S.w; x++) {
            const i = y * S.w + x;
            if (S.holes.includes(i)) continue;
            const px = L.ox + x * s, py = L.oy + y * s, on = S.on[i];
            this.slab(ctx, px, py, s, on);
            const cx = px + s / 2, cy = py + s / 2;
            if (on) {
                const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, s * 0.5);
                g.addColorStop(0, 'rgba(255,226,150,0.95)'); g.addColorStop(0.45, 'rgba(255,170,70,0.5)'); g.addColorStop(1, 'rgba(255,140,40,0)');
                ctx.fillStyle = g; ctx.fillRect(px, py, s, s);
            }
            this.sigil(ctx, cx, cy, s * 0.27, on ? '#fff3cf' : 'rgba(150,130,170,0.55)', (x * 3 + y * 5) % 4);
            if (reach.has(y * 100 + x)) {
                ctx.strokeStyle = 'rgba(160,220,255,0.7)'; ctx.lineWidth = Math.max(1.5, s * 0.03);
                ctx.beginPath(); ctx.roundRect(px + s * 0.1, py + s * 0.1, s * 0.8, s * 0.8, s * 0.1); ctx.stroke();
            }
        }
        if (this.hint) this.hintCell(ctx, L, this.hint.c.x, this.hint.c.y);
        this.wonGlow(ctx);
    }

    sigil(ctx, cx, cy, r, col, v) {
        ctx.strokeStyle = col;
        ctx.lineWidth = Math.max(1.5, r * 0.14);
        ctx.lineCap = 'round';
        ctx.beginPath(); ctx.arc(cx, cy, r, 0, TAU); ctx.stroke();
        ctx.beginPath();
        const n = 3 + v;
        for (let i = 0; i < n; i++) {
            const a = -Math.PI / 2 + i * TAU / n;
            ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(a) * r * 0.7, cy + Math.sin(a) * r * 0.7);
        }
        ctx.stroke();
        ctx.lineCap = 'butt';
    }

    // ---------------------------------------------------------- astrolabe
    draw_rings(ctx, S, G, k) {
        const n = S.pos.length, nl = S.levers.length;
        if (!this.ringDisp || this.snap) { this.ringDisp = S.pos.slice(); this.ringTarget = S.pos.slice(); }
        // the lever panel along the bottom: one card per lever, left half turns it back, right half forward
        const cols = this.w >= nl * 120 ? nl : Math.min(nl, 2);
        const rows = Math.ceil(nl / cols);
        const lh = Math.max(56, Math.min(76, this.h * 0.12)), gap = 8;
        const lw = Math.min(170, (this.w - gap * (cols + 1)) / cols);
        const panelH = rows * lh + (rows + 1) * gap;
        const R = Math.max(40, Math.min(this.w * 0.46, (this.h - panelH) * 0.46));
        const cx = this.w / 2, cy = (this.h - panelH) / 2 + 4;
        const levers = [];
        const totalW = cols * lw + (cols - 1) * gap;
        for (let b = 0; b < nl; b++) {
            const c = b % cols, r = (b / cols) | 0;
            levers.push({ b, x: (this.w - totalW) / 2 + c * (lw + gap), y: this.h - panelH + gap + r * (lh + gap), w: lw, h: lh });
        }
        this.layout = { levers };
        // brass back plate
        const bg = ctx.createRadialGradient(cx, cy, R * 0.1, cx, cy, R * 1.08);
        bg.addColorStop(0, '#2b2117'); bg.addColorStop(1, '#120d0a');
        ctx.fillStyle = bg; ctx.beginPath(); ctx.arc(cx, cy, R * 1.04, 0, TAU); ctx.fill();
        ctx.strokeStyle = C.goldDim; ctx.lineWidth = 2; ctx.stroke();
        // the target mark
        ctx.fillStyle = C.gold;
        ctx.beginPath(); ctx.moveTo(cx, cy - R * 1.0); ctx.lineTo(cx - R * 0.06, cy - R * 1.12); ctx.lineTo(cx + R * 0.06, cy - R * 1.12); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = 'rgba(227,189,106,0.25)'; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(cx, cy - R); ctx.lineTo(cx, cy - R * 0.25); ctx.stroke();
        const band = (R * 0.68) / n;
        for (let i = 0; i < n; i++) {
            this.ringDisp[i] = lerp(this.ringDisp[i], this.ringTarget[i], Math.min(1, k * 1.2));
            const rr = R * 0.3 + band * (i + 0.5);
            const done = S.pos[i] === 0;
            ctx.strokeStyle = done ? '#8a6a32' : '#4d3d33';
            ctx.lineWidth = band * 0.72;
            ctx.beginPath(); ctx.arc(cx, cy, rr, 0, TAU); ctx.stroke();
            ctx.strokeStyle = done ? 'rgba(255,220,150,0.35)' : 'rgba(255,220,170,0.12)'; ctx.lineWidth = 1.5;
            ctx.beginPath(); ctx.arc(cx, cy, rr - band * 0.34, 0, TAU); ctx.stroke();
            ctx.strokeStyle = 'rgba(0,0,0,0.5)'; ctx.lineWidth = 1;
            ctx.beginPath(); ctx.arc(cx, cy, rr + band * 0.36, 0, TAU); ctx.stroke();
            // notches
            ctx.strokeStyle = 'rgba(255,240,210,0.22)'; ctx.lineWidth = 1.5;
            const rot = (this.ringDisp[i] / S.size) * TAU;
            for (let j = 0; j < S.size; j++) {
                const a = -Math.PI / 2 + rot + j * TAU / S.size;
                ctx.beginPath();
                ctx.moveTo(cx + Math.cos(a) * (rr - band * 0.28), cy + Math.sin(a) * (rr - band * 0.28));
                ctx.lineTo(cx + Math.cos(a) * (rr + band * 0.28), cy + Math.sin(a) * (rr + band * 0.28));
                ctx.stroke();
            }
            // the mark
            const a = -Math.PI / 2 + rot;
            const mx = cx + Math.cos(a) * rr, my = cy + Math.sin(a) * rr;
            const gg = ctx.createRadialGradient(mx, my, 0, mx, my, band * 0.7);
            gg.addColorStop(0, RINGS[i]); gg.addColorStop(1, 'rgba(0,0,0,0)');
            ctx.fillStyle = gg; ctx.beginPath(); ctx.arc(mx, my, band * 0.7, 0, TAU); ctx.fill();
            ctx.fillStyle = RINGS[i]; ctx.beginPath(); ctx.arc(mx, my, band * 0.24, 0, TAU); ctx.fill();
            ctx.strokeStyle = '#fff'; ctx.lineWidth = 1; ctx.stroke();
        }
        ctx.fillStyle = '#3a2c1c'; ctx.beginPath(); ctx.arc(cx, cy, R * 0.24, 0, TAU); ctx.fill();
        this.sigil(ctx, cx, cy, R * 0.12, C.gold, 2);
        // levers
        const hp = this.hintPulse();
        for (const L of levers) {
            const hinted = this.hint && this.hint.c.b === L.b;
            ctx.fillStyle = '#1d1622';
            ctx.beginPath(); ctx.roundRect(L.x, L.y, L.w, L.h, 10); ctx.fill();
            ctx.strokeStyle = hinted ? `rgba(255,225,140,${0.5 + hp * 0.5})` : 'rgba(227,189,106,0.35)';
            ctx.lineWidth = hinted ? 3 : 1.5; ctx.stroke();
            ctx.strokeStyle = 'rgba(227,189,106,0.2)'; ctx.lineWidth = 1;
            ctx.beginPath(); ctx.moveTo(L.x + L.w / 2, L.y + 8); ctx.lineTo(L.x + L.w / 2, L.y + L.h - 8); ctx.stroke();
            const fs = Math.round(Math.min(22, L.h * 0.36));
            ctx.font = `${fs}px Cinzel, serif`;
            ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
            const side = (d) => (hinted && this.hint.c.d === d ? '#ffe9a8' : C.text);
            ctx.fillStyle = side(-1); ctx.fillText('↺', L.x + L.w * 0.14, L.y + L.h / 2);
            ctx.fillStyle = side(1); ctx.fillText('↻', L.x + L.w * 0.86, L.y + L.h / 2);
            // which rings this lever turns: a coloured dot for each, with ×n when it turns that ring further
            const lv = S.levers[L.b], used = lv.map((v, i) => [v, i]).filter(([v]) => v);
            const span = L.w * 0.5, step = span / Math.max(1, used.length);
            ctx.font = `${Math.round(fs * 0.6)}px Cinzel, serif`;
            used.forEach(([v, i], j) => {
                const x = L.x + L.w * 0.25 + step * (j + 0.5), y = L.y + L.h / 2;
                ctx.fillStyle = RINGS[i];
                ctx.beginPath(); ctx.arc(x - (v > 1 ? 6 : 0), y, Math.max(4, L.h * 0.09), 0, TAU); ctx.fill();
                if (v > 1) { ctx.fillStyle = C.text; ctx.fillText('×' + v, x + 8, y + 1); }
            });
        }
        this.wonGlow(ctx);
    }

    // ---------------------------------------------------------- flasks
    draw_pour(ctx, S, G, k) {
        const n = S.caps.length;
        if (!this.vol || this.snap) this.vol = S.vol.slice();
        const maxCap = Math.max(...S.caps);
        const goalH = 34;
        const top = goalH + 34, base = this.h - 40;
        const unit = (base - top) / maxCap;
        const slot = this.w / n;
        const hw = Math.min(slot * 0.3, 64);
        const flasks = [];
        // the goal
        ctx.font = `600 ${Math.min(20, this.w / 22)}px Cinzel, serif`;
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = C.gold;
        const goal = S.goal.exact ? `Make it ${S.goal.exact.map((v) => (v < 0 ? '?' : v)).join(' · ')}` : `Measure exactly ${S.goal.amount}`;
        ctx.fillText(goal, this.w / 2, goalH / 2 + 4);
        const hp = this.hintPulse();
        for (let i = 0; i < n; i++) {
            this.vol[i] = lerp(this.vol[i], S.vol[i], Math.min(1, k));
            const x = slot * (i + 0.5), h = S.caps[i] * unit, lift = this.sel === i ? 12 : 0;
            const y0 = base - h - lift, y1 = base - lift;
            flasks.push({ x, hw });
            const hinted = this.hint && (this.hint.c.a === i || this.hint.c.b === i);
            // glass
            ctx.fillStyle = 'rgba(180,200,230,0.08)';
            ctx.beginPath(); ctx.roundRect(x - hw, y0, hw * 2, h, [6, 6, hw * 0.5, hw * 0.5]); ctx.fill();
            // liquid
            const lh = this.vol[i] * unit;
            if (lh > 0.5) {
                ctx.save();
                ctx.beginPath(); ctx.roundRect(x - hw, y0, hw * 2, h, [6, 6, hw * 0.5, hw * 0.5]); ctx.clip();
                const g = ctx.createLinearGradient(x - hw, 0, x + hw, 0);
                g.addColorStop(0, FLASKS[i % 4]); g.addColorStop(0.5, '#fff6'); g.addColorStop(1, FLASKS[i % 4]);
                ctx.fillStyle = FLASKS[i % 4];
                ctx.globalAlpha = 0.85;
                ctx.fillRect(x - hw, y1 - lh, hw * 2, lh);
                ctx.globalAlpha = 0.25; ctx.fillStyle = g; ctx.fillRect(x - hw, y1 - lh, hw * 2, lh);
                ctx.globalAlpha = 1;
                ctx.fillStyle = 'rgba(255,255,255,0.5)'; ctx.fillRect(x - hw, y1 - lh, hw * 2, 2);
                ctx.restore();
            }
            // measure lines
            ctx.strokeStyle = 'rgba(255,240,210,0.35)'; ctx.lineWidth = 1;
            for (let u = 1; u < S.caps[i]; u++) {
                const yy = Math.round(y1 - u * unit) + 0.5;
                ctx.beginPath(); ctx.moveTo(x - hw, yy); ctx.lineTo(x - hw + (u % 5 ? hw * 0.35 : hw * 0.7), yy); ctx.stroke();
            }
            ctx.strokeStyle = this.sel === i ? '#ffe9a8' : hinted ? `rgba(255,225,140,${0.5 + hp * 0.5})` : 'rgba(210,225,255,0.6)';
            ctx.lineWidth = this.sel === i || hinted ? 3 : 2;
            ctx.beginPath(); ctx.roundRect(x - hw, y0, hw * 2, h, [6, 6, hw * 0.5, hw * 0.5]); ctx.stroke();
            ctx.fillStyle = C.text;
            ctx.font = `600 ${Math.min(20, hw * 0.5)}px Cinzel, serif`;
            ctx.fillText(`${S.vol[i]} / ${S.caps[i]}`, x, base + 20);
            if (this.hint && this.hint.c.a === i) { ctx.fillStyle = `rgba(255,225,140,${0.5 + hp * 0.5})`; ctx.fillText('pour', x, y0 - 14); }
            if (this.hint && this.hint.c.b === i) { ctx.fillStyle = `rgba(255,225,140,${0.5 + hp * 0.5})`; ctx.fillText('into', x, y0 - 14); }
        }
        if (this.sel >= 0) {
            ctx.fillStyle = 'rgba(255,233,168,0.85)';
            ctx.font = `${Math.min(17, this.w / 26)}px "Cormorant Garamond", serif`;
            ctx.fillText('Now touch the flask to pour into.', this.w / 2, goalH + 14);
        }
        this.layout = { flasks, top, base };
        this.wonGlow(ctx);
    }

    // ---------------------------------------------------------- glyph lock
    draw_cipher(ctx, S) {
        const n = S.at.length;
        const ww = Math.min(110, (this.w - 16) / n - 8), wh = Math.min(this.h - 20, ww * 2.4);
        const x0 = (this.w - (n * ww + (n - 1) * 8)) / 2, y0 = (this.h - wh) / 2;
        const wheels = [];
        const hp = this.hintPulse();
        // the lock body
        ctx.fillStyle = '#1c1520';
        ctx.beginPath(); ctx.roundRect(x0 - 12, y0 - 12, n * ww + (n - 1) * 8 + 24, wh + 24, 14); ctx.fill();
        ctx.strokeStyle = C.goldDim; ctx.lineWidth = 2; ctx.stroke();
        for (let w = 0; w < n; w++) {
            const x = x0 + w * (ww + 8);
            wheels.push({ x, y: y0, w: ww, h: wh, w_: w });
            const g = ctx.createLinearGradient(0, y0, 0, y0 + wh);
            g.addColorStop(0, '#0c090f'); g.addColorStop(0.5, '#3a2f3f'); g.addColorStop(1, '#0c090f');
            ctx.fillStyle = g;
            ctx.beginPath(); ctx.roundRect(x, y0, ww, wh, 8); ctx.fill();
            const hinted = this.hint && this.hint.c.w === w;
            ctx.strokeStyle = hinted ? `rgba(255,225,140,${0.5 + hp * 0.5})` : 'rgba(227,189,106,0.4)';
            ctx.lineWidth = hinted ? 3 : 1.5; ctx.stroke();
            const cx = x + ww / 2, cy = y0 + wh / 2, r = ww * 0.3;
            const prev = (S.at[w] + S.n - 1) % S.n, next = (S.at[w] + 1) % S.n;
            ctx.globalAlpha = 0.25;
            drawGlyph(ctx, GLYPHS[next], cx, cy - wh * 0.3, r * 0.55, C.text);
            drawGlyph(ctx, GLYPHS[prev], cx, cy + wh * 0.3, r * 0.55, C.text);
            ctx.globalAlpha = 1;
            drawGlyph(ctx, GLYPHS[S.at[w]], cx, cy, r, '#ffe6b0');
            ctx.fillStyle = hinted && this.hint.c.d === 1 ? '#ffe9a8' : 'rgba(239,227,203,0.7)';
            ctx.font = `${Math.round(ww * 0.22)}px Cinzel, serif`;
            ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
            ctx.fillText('▲', cx, y0 + wh * 0.07);
            ctx.fillStyle = hinted && this.hint.c.d === -1 ? '#ffe9a8' : 'rgba(239,227,203,0.7)';
            ctx.fillText('▼', cx, y0 + wh * 0.93);
            ctx.font = `${Math.round(ww * 0.15)}px Cinzel, serif`;
            ctx.fillStyle = 'rgba(239,227,203,0.65)';
            ctx.fillText(GLYPHS[S.at[w]], cx, cy + r * 1.45);
        }
        this.layout = { wheels };
        this.wonGlow(ctx);
    }

    // ---------------------------------------------------------- restoration
    draw_slide(ctx, S, G, k) {
        const n = S.n, size = Math.floor(Math.min(this.w, this.h) - 8), s = size / n;
        const ox = Math.round((this.w - size) / 2), oy = Math.round((this.h - size) / 2);
        this.layout = { s, ox, oy };
        const url = `art/slide/${S.art}.webp`;
        if (!this.img || this.img.src.indexOf(url) < 0) {
            this.img = new Image(); this.img.src = url;
            preload(url);
        }
        const im = this.img, ready = im.complete && im.naturalWidth > 0;
        ctx.fillStyle = '#08060b';
        ctx.fillRect(ox - 4, oy - 4, size + 8, size + 8);
        ctx.strokeStyle = C.gold; ctx.lineWidth = 3; ctx.strokeRect(ox - 4, oy - 4, size + 8, size + 8);
        // drawn position of each tile index
        const where = {};
        S.t.forEach((tile, cell) => { where[tile] = cell; });
        if (!this.tpos || this.snap) { this.tpos = {}; for (const tile in where) this.tpos[tile] = { x: where[tile] % n, y: (where[tile] / n) | 0 }; }
        const gap = n * n - 1;
        const hintTile = this.hint ? S.t[this.hint.c.i] : -1;
        for (let tile = 0; tile < n * n; tile++) {
            if (tile === gap && !S.t.every((v, i) => v === i)) continue;
            const cell = where[tile], tx = cell % n, ty = (cell / n) | 0;
            const p = this.tpos[tile];
            p.x = lerp(p.x, tx, Math.min(1, k * 1.5)); p.y = lerp(p.y, ty, Math.min(1, k * 1.5));
            const dx = ox + p.x * s, dy = oy + p.y * s;
            if (ready) {
                const iw = im.naturalWidth / n;
                ctx.drawImage(im, (tile % n) * iw, ((tile / n) | 0) * iw, iw, iw, dx, dy, s, s);
            } else {
                ctx.fillStyle = '#2a2332'; ctx.fillRect(dx, dy, s, s);
                ctx.fillStyle = C.text; ctx.font = `${s * 0.3}px Cinzel, serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
                ctx.fillText(tile + 1, dx + s / 2, dy + s / 2);
            }
            ctx.strokeStyle = 'rgba(0,0,0,0.6)'; ctx.lineWidth = 1.5; ctx.strokeRect(dx + 0.75, dy + 0.75, s - 1.5, s - 1.5);
            ctx.strokeStyle = 'rgba(255,240,210,0.18)'; ctx.lineWidth = 1; ctx.strokeRect(dx + 2, dy + 2, s - 4, s - 4);
            if (tile === hintTile) {
                const a = this.hintPulse();
                ctx.strokeStyle = `rgba(255,225,140,${0.5 + a * 0.5})`; ctx.lineWidth = 4;
                ctx.strokeRect(dx + 3, dy + 3, s - 6, s - 6);
            }
        }
        this.wonGlow(ctx);
    }

    // ---------------------------------------------------------- moonlight mirrors
    draw_beam(ctx, S) {
        const L = this.gridLayout(S.w, S.h, 6), s = L.s;
        const X = (x) => L.ox + x * s, Y = (y) => L.oy + y * s;
        const srcAt = new Map(S.src.map((q) => [q.y * S.w + q.x, q]));
        const gemAt = new Map(S.gems.map((q, k) => [q.y * S.w + q.x, k]));
        for (let y = 0; y < S.h; y++) for (let x = 0; x < S.w; x++) {
            const i = y * S.w + x, m = S.cells[i];
            if (m === '#') continue;
            ctx.fillStyle = (x + y) & 1 ? '#1a1522' : '#1d1826';
            ctx.fillRect(X(x), Y(y), s, s);
        }
        const fake = { w: S.w, h: S.h, tiles: S.cells.map((c) => (c === '#' ? '#' : '.')) };
        for (let y = 0; y < S.h; y++) for (let x = 0; x < S.w; x++) if (S.cells[y * S.w + x] === '#') this.wall(ctx, fake, x, y, X(x), Y(y), s);
        const { segs, lit } = trace(S);
        // beams under the mirrors
        ctx.lineCap = 'round';
        for (const pass of [0, 1]) {
            for (const [x0, y0, x1, y1, col] of segs) {
                ctx.strokeStyle = BEAM[col] || BEAM.w;
                ctx.globalAlpha = pass ? 0.95 : 0.22;
                ctx.lineWidth = pass ? Math.max(1.5, s * 0.06) : Math.max(4, s * 0.26);
                ctx.beginPath(); ctx.moveTo(X(x0) + s / 2, Y(y0) + s / 2); ctx.lineTo(X(x1) + s / 2, Y(y1) + s / 2); ctx.stroke();
            }
        }
        ctx.globalAlpha = 1; ctx.lineCap = 'butt';
        for (let y = 0; y < S.h; y++) for (let x = 0; x < S.w; x++) {
            const i = y * S.w + x, m = S.cells[i], cx = X(x) + s / 2, cy = Y(y) + s / 2;
            if (srcAt.has(i)) {
                const q = srcAt.get(i), col = BEAM[q.col || 'w'];
                const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, s * 0.6);
                g.addColorStop(0, col); g.addColorStop(1, 'rgba(0,0,0,0)');
                ctx.fillStyle = g; ctx.fillRect(X(x) - s * 0.2, Y(y) - s * 0.2, s * 1.4, s * 1.4);
                ctx.fillStyle = '#2b2117'; ctx.beginPath(); ctx.arc(cx, cy, s * 0.26, 0, TAU); ctx.fill();
                ctx.strokeStyle = C.gold; ctx.lineWidth = 2; ctx.stroke();
                ctx.fillStyle = col; ctx.beginPath(); ctx.arc(cx, cy, s * 0.14, 0, TAU); ctx.fill();
                continue;
            }
            if (gemAt.has(i)) {
                const k = gemAt.get(i), q = S.gems[k], col = BEAM[q.col || 'w'];
                if (lit[k]) {
                    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, s * 0.7);
                    g.addColorStop(0, col); g.addColorStop(1, 'rgba(0,0,0,0)');
                    ctx.globalAlpha = 0.7 + 0.3 * Math.sin(this.time * 4 + k);
                    ctx.fillStyle = g; ctx.fillRect(X(x) - s * 0.2, Y(y) - s * 0.2, s * 1.4, s * 1.4);
                    ctx.globalAlpha = 1;
                }
                ctx.fillStyle = lit[k] ? col : 'rgba(0,0,0,0.5)';
                ctx.strokeStyle = col; ctx.lineWidth = Math.max(1.5, s * 0.05);
                ctx.beginPath();
                ctx.moveTo(cx, cy - s * 0.32); ctx.lineTo(cx + s * 0.22, cy - s * 0.05); ctx.lineTo(cx, cy + s * 0.32); ctx.lineTo(cx - s * 0.22, cy - s * 0.05); ctx.closePath();
                ctx.fill(); ctx.stroke();
                ctx.beginPath(); ctx.moveTo(cx - s * 0.22, cy - s * 0.05); ctx.lineTo(cx + s * 0.22, cy - s * 0.05); ctx.stroke();
                continue;
            }
            if (m === '/' || m === '\\' || m === '1' || m === '2' || m === 'S') {
                const turnable = m === '/' || m === '\\';
                const fwd = m === '/' || m === '1' || m === 'S';
                const a = (this.anim[y * 1000 + x] || 0) * (Math.PI / 2);
                if (turnable) {
                    ctx.strokeStyle = 'rgba(227,189,106,0.55)'; ctx.lineWidth = Math.max(1, s * 0.04);
                    ctx.beginPath(); ctx.arc(cx, cy, s * 0.4, 0, TAU); ctx.stroke();
                }
                ctx.save();
                ctx.translate(cx, cy); ctx.rotate(-a);
                ctx.strokeStyle = m === 'S' ? 'rgba(200,230,255,0.55)' : turnable ? '#e8eef8' : '#7a7480';
                ctx.lineWidth = Math.max(2, s * (m === 'S' ? 0.07 : 0.11));
                ctx.lineCap = 'round';
                const r = s * 0.36;
                ctx.beginPath();
                if (fwd) { ctx.moveTo(-r, r); ctx.lineTo(r, -r); } else { ctx.moveTo(-r, -r); ctx.lineTo(r, r); }
                ctx.stroke();
                if (!turnable && m !== 'S') { ctx.fillStyle = '#3a3440'; ctx.beginPath(); ctx.arc(0, 0, s * 0.07, 0, TAU); ctx.fill(); }
                ctx.restore();
            }
        }
        if (this.hint) this.hintCell(ctx, L, this.hint.c.x, this.hint.c.y);
        this.wonGlow(ctx);
    }

    // ---------------------------------------------------------- mana conduits
    draw_pipes(ctx, S) {
        const L = this.gridLayout(S.w, S.h, 8), s = L.s;
        const on = flowFrom(S);
        for (let y = 0; y < S.h; y++) for (let x = 0; x < S.w; x++) {
            const i = y * S.w + x;
            if (S.holes.includes(i)) continue;
            const px = L.ox + x * s, py = L.oy + y * s, cx = px + s / 2, cy = py + s / 2;
            this.slab(ctx, px, py, s);
            const a = (this.anim[y * 1000 + x] || 0) * (Math.PI / 2);
            ctx.save();
            ctx.translate(cx, cy); ctx.rotate(-a);
            const m = S.m[i];
            for (const pass of [0, 1]) {
                ctx.strokeStyle = pass ? (on[i] ? '#9ff5ff' : '#a0765a') : (on[i] ? 'rgba(95,224,208,0.35)' : '#3a2a22');
                ctx.lineWidth = pass ? s * 0.12 : s * 0.3;
                ctx.lineCap = 'round';
                ctx.beginPath();
                for (const [bit, dx, dy] of [[1, 0, -1], [2, 1, 0], [4, 0, 1], [8, -1, 0]]) {
                    if (m & bit) { ctx.moveTo(0, 0); ctx.lineTo(dx * s * 0.5, dy * s * 0.5); }
                }
                ctx.stroke();
            }
            ctx.restore();
            ctx.lineCap = 'butt';
            if (i === S.src) {
                const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, s * 0.4);
                g.addColorStop(0, '#e8ffff'); g.addColorStop(1, 'rgba(95,224,208,0.2)');
                ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, s * 0.26, 0, TAU); ctx.fill();
                ctx.strokeStyle = C.gold; ctx.lineWidth = 2; ctx.stroke();
            } else {
                ctx.fillStyle = on[i] ? '#d8ffff' : '#6a4d3a';
                ctx.beginPath(); ctx.arc(cx, cy, s * 0.09, 0, TAU); ctx.fill();
            }
        }
        if (this.hint) this.hintCell(ctx, L, this.hint.c.x, this.hint.c.y);
        this.wonGlow(ctx);
    }
}

/** The eight lock glyphs, drawn in a circle of radius r. */
export function drawGlyph(ctx, name, x, y, r, col) {
    ctx.save();
    ctx.strokeStyle = col; ctx.fillStyle = col;
    ctx.lineWidth = Math.max(1.5, r * 0.14);
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.beginPath();
    switch (name) {
        case 'moon':
            ctx.save();
            ctx.beginPath(); ctx.rect(x - r * 2, y - r * 2, r * 4, r * 4); ctx.arc(x + r * 0.45, y - r * 0.2, r * 0.82, 0, TAU, true); ctx.clip('evenodd');
            ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
            ctx.restore();
            break;
        case 'sun':
            ctx.arc(x, y, r * 0.42, 0, TAU); ctx.fill();
            ctx.beginPath();
            for (let i = 0; i < 8; i++) { const a = i * TAU / 8; ctx.moveTo(x + Math.cos(a) * r * 0.62, y + Math.sin(a) * r * 0.62); ctx.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); }
            ctx.stroke();
            break;
        case 'star':
            for (let i = 0; i < 10; i++) {
                const a = -Math.PI / 2 + i * Math.PI / 5, rr = i & 1 ? r * 0.42 : r;
                if (i) ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); else ctx.moveTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
            }
            ctx.closePath(); ctx.fill();
            break;
        case 'eye':
            ctx.moveTo(x - r, y); ctx.quadraticCurveTo(x, y - r * 0.9, x + r, y); ctx.quadraticCurveTo(x, y + r * 0.9, x - r, y);
            ctx.stroke();
            ctx.beginPath(); ctx.arc(x, y, r * 0.3, 0, TAU); ctx.fill();
            break;
        case 'key':
            ctx.arc(x - r * 0.5, y, r * 0.36, 0, TAU);
            ctx.moveTo(x - r * 0.14, y); ctx.lineTo(x + r, y);
            ctx.moveTo(x + r * 0.7, y); ctx.lineTo(x + r * 0.7, y + r * 0.38);
            ctx.moveTo(x + r * 0.4, y); ctx.lineTo(x + r * 0.4, y + r * 0.28);
            ctx.stroke();
            break;
        case 'flame':
            ctx.moveTo(x, y + r);
            ctx.bezierCurveTo(x - r * 0.95, y + r * 0.6, x - r * 0.4, y - r * 0.3, x, y - r);
            ctx.bezierCurveTo(x + r * 0.2, y - r * 0.3, x + r * 0.95, y + r * 0.1, x, y + r);
            ctx.fill();
            break;
        case 'wave':
            for (let k = -1; k <= 1; k++) {
                const yy = y + k * r * 0.55;
                ctx.moveTo(x - r, yy);
                ctx.bezierCurveTo(x - r * 0.5, yy - r * 0.35, x - r * 0.2, yy + r * 0.35, x, yy);
                ctx.bezierCurveTo(x + r * 0.2, yy - r * 0.35, x + r * 0.5, yy + r * 0.35, x + r, yy);
            }
            ctx.stroke();
            break;
        case 'leaf':
            ctx.moveTo(x - r * 0.8, y + r * 0.8);
            ctx.quadraticCurveTo(x - r * 0.9, y - r * 0.7, x + r * 0.8, y - r * 0.8);
            ctx.quadraticCurveTo(x + r * 0.7, y + r * 0.9, x - r * 0.8, y + r * 0.8);
            ctx.fill();
            ctx.strokeStyle = 'rgba(0,0,0,0.5)'; ctx.lineWidth = Math.max(1, r * 0.08);
            ctx.beginPath(); ctx.moveTo(x - r * 0.8, y + r * 0.8); ctx.lineTo(x + r * 0.5, y - r * 0.5); ctx.stroke();
            break;
        default: break;
    }
    ctx.restore();
}

export { GHOST_RANGE, nbrs };

// The dungeon view: a grid raycaster drawing a 320×200 picture, Dungeon Master style. It reads G.D and answers
// events; it never writes G. The camera glides from cell to cell and turns smoothly, so a step reads as a step.
//
// - Walls are textured from art/walls.webp (one 64-px texture per region), shaded by side and fogged by distance.
// - Monsters, bosses and items are billboards clipped against a depth buffer, with fogged copies of their sheets.
// - Your dragon sits in the lower left and breathes from there.
// - Until you buy the VGA card the frame is dithered down to the 16 EGA colours, and monsters show no health bar.

import { REGIONS, ENEMIES, BOSSES, ELEMENTS, APPS } from '../sim/data.js';
import { dragon, stageOf } from '../sim/game.js';
import { SHEETS, BOSS_ORDER, sheet, dragonSheet, foggedSheet, silhouette, blob } from './sprites.js';

// the picture is 320 px wide; its height follows the screen's shape (taller on a portrait phone)
export let W = 320, H = 200;
let UNIT = (W / 2) / 0.66;                 // px per world unit at depth 1 (square pixels)
export function viewHeightFor(boxW, boxH) { return Math.max(180, Math.min(420, Math.round(W * boxH / Math.max(1, boxW) / 2) * 2)); }
const MAXD = 12;
const EGA = [[0, 0, 0], [0, 0, 170], [0, 170, 0], [0, 170, 170], [170, 0, 0], [170, 0, 170], [170, 85, 0], [170, 170, 170],
    [85, 85, 85], [85, 85, 255], [85, 255, 85], [85, 255, 255], [255, 85, 85], [255, 85, 255], [255, 255, 85], [255, 255, 255]];
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v / 16 - 0.5) * 30);
const EL_ITEM = { ember: 0, frost: 1, spark: 2, moss: 3, void: 4 };
const DIR_A = [-Math.PI / 2, 0, Math.PI / 2, Math.PI];

function buildLut() {
    const lut = new Uint8Array(4096);
    for (let i = 0; i < 4096; i++) {
        // lift the darks first (gamma 0.6), or a purple dungeon dithers to solid black
        const lift = (v) => 255 * Math.pow(v / 255, 0.6);
        const r = lift(((i >> 8) & 15) * 17), g = lift(((i >> 4) & 15) * 17), b = lift((i & 15) * 17);
        let best = 0, bd = Infinity;
        EGA.forEach(([er, eg, eb], k) => {
            const d = (r - er) ** 2 + (g - eg) ** 2 + (b - eb) ** 2;          // plain RGB: keeps blues blue
            if (d < bd) { bd = d; best = k; }
        });
        lut[i] = best;
    }
    return lut;
}

function mk(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d')); return c; }

// procedural props: the ladder up and the stairs down
const LADDER = () => mk(48, 48, (x) => {
    x.fillStyle = '#8a5a2a';
    x.fillRect(12, 0, 4, 48); x.fillRect(32, 0, 4, 48);
    for (let y = 4; y < 48; y += 7) x.fillRect(12, y, 24, 3);
    x.fillStyle = '#c08040'; x.fillRect(12, 0, 1, 48); x.fillRect(32, 0, 1, 48);
});
const STAIRS = () => mk(48, 48, (x) => {
    x.fillStyle = '#000'; x.beginPath(); x.ellipse(24, 42, 22, 6, 0, 0, Math.PI * 2); x.fill();
    x.fillStyle = '#555';
    for (let i = 0; i < 3; i++) x.fillRect(8 + i * 4, 38 + i * 2, 32 - i * 8, 2);
    x.fillStyle = '#ffd040'; x.font = '12px monospace'; x.textAlign = 'center'; x.fillText('▼', 24, 32);
});

export class Crawl {
    constructor(canvas, mini) {
        this.cv = canvas;
        this.ctx = canvas.getContext('2d', { willReadFrequently: true });
        this.ctx.imageSmoothingEnabled = false;
        this.mini = mini;
        this.mctx = mini.getContext('2d');
        this.zbuf = new Float32Array(W);
        this.cam = { x: 0, y: 0, a: 0 };
        this.D = null;
        this.foePos = new Map();
        this.parts = [];            // particles in screen space
        this.nums = [];             // floating numbers in world space
        this.hitT = new Map();      // foe id → flash time left
        this.windT = new Map();
        this.shake = 0;
        this.flash = null;          // { col, t, max }
        this.fade = 0;
        this.breathT = 0;
        this.bigMap = false;
        this.shakeOn = true;
        this.fast = 1;              // ?fast=N glides N× as quick, so the tests aren't held up
        this.lut = buildLut();
        this.ladder = LADDER();
        this.stairs = STAIRS();
    }

    /** Change the picture's height (the width stays 320). */
    setHeight(h) {
        if (h === H) return;
        H = h;
        this.cv.height = H;
        this.ctx.imageSmoothingEnabled = false;
    }

    /** True while the camera is still gliding: the tests wait for it before the next command. */
    get busy() {
        const D = this.D;
        if (!D) return false;
        return Math.abs(this.cam.x - D.x) > 0.01 || Math.abs(this.cam.y - D.y) > 0.01 || Math.abs(angDiff(this.cam.a, DIR_A[D.dir])) > 0.01;
    }

    snap(D) {
        this.D = D;
        this.cam = { x: D.x, y: D.y, a: DIR_A[D.dir] };
        this.foePos.clear();
        for (const f of D.foes) this.foePos.set(f.id, { x: f.x, y: f.y });
        this.nums.length = 0;
        this.fade = 1;
    }

    /** Screen x and depth of a world point (cell coordinates), or null if behind the camera. */
    project(wx, wy) {
        const { dirX, dirY, planeX, planeY, px, py } = this.basis();
        const rx = wx + 0.5 - px, ry = wy + 0.5 - py;
        const inv = 1 / (planeX * dirY - dirX * planeY);
        const tx = inv * (dirY * rx - dirX * ry), ty = inv * (-planeY * rx + planeX * ry);
        if (ty < 0.15) return null;
        return { sx: (W / 2) * (1 + tx / ty), ty, unit: UNIT / ty };
    }
    basis() {
        const a = this.cam.a;
        const dirX = Math.cos(a), dirY = Math.sin(a);
        return { dirX, dirY, planeX: -dirY * 0.66, planeY: dirX * 0.66, px: this.cam.x + 0.5, py: this.cam.y + 0.5 };
    }

    onEvents(G, events) {
        const D = G.D;
        for (const e of events) {
            switch (e.type) {
                case 'hit': {
                    this.hitT.set(e.id, 0.18);
                    const col = e.src === 'breath' ? '#ffd040' : e.src === 'bite' ? '#ffa0ff' : e.src === 'bolt' ? '#a0c0ff' : '#ffffff';
                    this.nums.push({ x: e.x, y: e.y, text: String(e.amount), col, t: 0.9, boss: e.boss });
                    break;
                }
                case 'kill': case 'bossDown': {
                    const p = this.project(e.x, e.y);
                    if (p) this.burst(p.sx, H / 2 + p.unit * 0.2, e.type === 'bossDown' ? 60 : 22, ['#ffffff', '#b0ffb0', '#60e0ff']);
                    if (e.type === 'bossDown') this.flash = { col: '#ffffff', t: 0.5, max: 0.5 };
                    break;
                }
                case 'miss': if (D) { const f = D.foes.find((x) => x.id === e.id); if (f) this.nums.push({ x: f.x, y: f.y, text: 'MISS', col: '#aaa', t: 0.7 }); } break;
                case 'hurt': this.flash = { col: '#ff0000', t: 0.3, max: 0.3 }; if (this.shakeOn) this.shake = 0.25; break;
                case 'heal': this.flash = { col: '#40ff60', t: 0.35, max: 0.35 }; break;
                case 'bump': if (this.shakeOn) this.shake = Math.max(this.shake, 0.1); break;
                case 'breath': this.breathT = 0.5; this.breathFx(G, e); break;
                case 'cast': this.flash = { col: e.spell === 'ward' ? '#a0a0ff' : '#ffffa0', t: 0.3, max: 0.3 }; if (e.spell === 'bolt') this.boltFx(); break;
                case 'sneeze': if (e.dungeon) this.sneezeFx(G); break;
                case 'bossWind': this.windT.set(e.id, 0.5); break;
                case 'eaten': this.nums.push({ x: D.x + [0, 1, 0, -1][D.dir], y: D.y + [-1, 0, 1, 0][D.dir], text: '-' + ELEMENTS[e.el].name, col: ELEMENTS[e.el].colour, t: 1 }); break;
                default: break;
            }
        }
    }

    burst(x, y, n, cols) {
        for (let i = 0; i < n; i++) {
            const a = Math.random() * Math.PI * 2, s = 20 + Math.random() * 80;
            this.parts.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 30, t: 0.4 + Math.random() * 0.5, col: cols[i % cols.length], g: 120, sz: 2 });
        }
    }
    mouth() {
        const sz = this.dragonSize || 64;
        return { x: 4 + sz * 0.85, y: H - sz * 0.62 };
    }
    breathFx(G, e) {
        const cols = [ELEMENTS[e.el]?.colour || '#fff', e.el2 ? ELEMENTS[e.el2].colour : '#ffffff', '#ffffff'];
        const m = this.mouth();
        const reach = e.el === 'void' || e.el2 === 'void' ? 1.4 : 1;
        for (let i = 0; i < 90; i++) {
            const tx = W / 2 + (Math.random() - 0.5) * 70 * reach, ty = H / 2 + (Math.random() - 0.5) * 50;
            const sp = 0.35 + Math.random() * 0.35;
            this.parts.push({ x: m.x, y: m.y, vx: (tx - m.x) / sp, vy: (ty - m.y) / sp, t: sp + Math.random() * 0.15, col: cols[i % 3], g: 0, sz: 2 + (Math.random() * 3 | 0), delay: Math.random() * 0.18 });
        }
        if (e.el === 'spark' || e.el2 === 'spark') this.bolt = { t: 0.25, col: '#ffe14a' };
    }
    boltFx() { this.bolt = { t: 0.3, col: '#a0c0ff' }; }
    sneezeFx(G) {
        const m = this.mouth();
        const col = ELEMENTS[dragon(G).el]?.colour || '#ffffff';
        for (let i = 0; i < 30; i++) this.parts.push({ x: m.x, y: m.y, vx: 60 + Math.random() * 160, vy: (Math.random() - 0.6) * 60, t: 0.6, col, g: 40, sz: 2 });
    }

    // ------------------------------------------------------------------ the frame
    frame(G, dt, time) {
        const D = G.D;
        if (!D) return;
        if (D !== this.D) this.snap(D);
        this.step(D, dt);
        const ctx = this.ctx;
        const R = REGIONS[D.ri];
        ctx.save();
        if (this.shake > 0) ctx.translate(((Math.random() - 0.5) * 8 * this.shake / 0.25) | 0, ((Math.random() - 0.5) * 6 * this.shake / 0.25) | 0);
        this.drawWorld(G, D, R, time);
        this.drawDragon(G, time);
        this.drawParts(dt);
        ctx.restore();
        if (this.flash) {
            ctx.globalAlpha = Math.max(0, this.flash.t / this.flash.max) * 0.45;
            ctx.fillStyle = this.flash.col;
            ctx.fillRect(0, 0, W, H);
            ctx.globalAlpha = 1;
        }
        if (this.fade > 0) { ctx.globalAlpha = this.fade; ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H); ctx.globalAlpha = 1; }
        if (!G.hw.gfx) this.ega();
        this.drawMini(G, D);
    }

    step(D, dt) {
        const c = this.cam;
        const sp = 7 * dt * this.fast;
        c.x += Math.sign(D.x - c.x) * Math.min(Math.abs(D.x - c.x), sp);
        c.y += Math.sign(D.y - c.y) * Math.min(Math.abs(D.y - c.y), sp);
        const da = angDiff(c.a, DIR_A[D.dir]);
        c.a += Math.sign(da) * Math.min(Math.abs(da), 9 * dt * this.fast);
        if (Math.abs(D.x - c.x) > 2 || Math.abs(D.y - c.y) > 2) { c.x = D.x; c.y = D.y; }    // a teleport (never a step)
        const live = new Set();
        for (const f of D.foes) {
            live.add(f.id);
            const p = this.foePos.get(f.id) || { x: f.x, y: f.y };
            p.x += Math.sign(f.x - p.x) * Math.min(Math.abs(f.x - p.x), 6 * dt);
            p.y += Math.sign(f.y - p.y) * Math.min(Math.abs(f.y - p.y), 6 * dt);
            this.foePos.set(f.id, p);
        }
        for (const id of this.foePos.keys()) if (!live.has(id)) this.foePos.delete(id);
        for (const m of [this.hitT, this.windT]) for (const [k, v] of m) { if (v - dt <= 0) m.delete(k); else m.set(k, v - dt); }
        this.shake = Math.max(0, this.shake - dt);
        this.fade = Math.max(0, this.fade - dt * 3);
        this.breathT = Math.max(0, this.breathT - dt);
        if (this.flash && (this.flash.t -= dt) <= 0) this.flash = null;
        if (this.bolt && (this.bolt.t -= dt) <= 0) this.bolt = null;
        for (const n of this.nums) n.t -= dt;
        this.nums = this.nums.filter((n) => n.t > 0);
    }

    drawWorld(G, D, R, time) {
        const ctx = this.ctx;
        // ceiling and floor fade into the fog at the horizon
        let g = ctx.createLinearGradient(0, 0, 0, H / 2);
        g.addColorStop(0, R.ceil); g.addColorStop(1, R.fog);
        ctx.fillStyle = g; ctx.fillRect(0, 0, W, H / 2);
        g = ctx.createLinearGradient(0, H / 2, 0, H);
        g.addColorStop(0, R.fog); g.addColorStop(1, R.floor);
        ctx.fillStyle = g; ctx.fillRect(0, H / 2, W, H / 2);
        // floor tile lines for a sense of motion
        ctx.fillStyle = 'rgba(0,0,0,0.25)';
        const fr = frac(this.cam, this.basis());
        for (let k = 1; k < 9; k++) {
            const y = H / 2 + UNIT * 0.5 / (k - fr);
            if (y < H) ctx.fillRect(0, y | 0, W, 1);
        }

        const { dirX, dirY, planeX, planeY, px, py } = this.basis();
        const tex = sheet('walls');
        const wi = D.ri;
        for (let x = 0; x < W; x++) {
            const cx = 2 * x / W - 1;
            const rdx = dirX + planeX * cx, rdy = dirY + planeY * cx;
            let mx = Math.floor(px), my = Math.floor(py);
            const ddx = Math.abs(1 / rdx), ddy = Math.abs(1 / rdy);
            let stepX, stepY, sdx, sdy;
            if (rdx < 0) { stepX = -1; sdx = (px - mx) * ddx; } else { stepX = 1; sdx = (mx + 1 - px) * ddx; }
            if (rdy < 0) { stepY = -1; sdy = (py - my) * ddy; } else { stepY = 1; sdy = (my + 1 - py) * ddy; }
            let side = 0, hit = false, n = 0;
            while (!hit && n++ < 40) {
                if (sdx < sdy) { sdx += ddx; mx += stepX; side = 0; } else { sdy += ddy; my += stepY; side = 1; }
                if (mx < 0 || my < 0 || mx >= D.n || my >= D.n || D.grid[my * D.n + mx] === '#') hit = true;
            }
            const perp = Math.max(0.05, side === 0 ? sdx - ddx : sdy - ddy);
            this.zbuf[x] = perp;
            if (perp > MAXD) continue;
            const lh = UNIT / perp;
            const y0 = H / 2 - lh / 2;
            let wx = side === 0 ? py + perp * rdy : px + perp * rdx;
            wx -= Math.floor(wx);
            let tx = (wx * 64) | 0;
            if ((side === 0 && rdx > 0) || (side === 1 && rdy < 0)) tx = 63 - tx;
            if (tex) ctx.drawImage(tex, wi * 64 + tx, 0, 1, 64, x, y0, 1, lh);
            else { ctx.fillStyle = side ? '#6a6a6a' : '#8a8a8a'; ctx.fillRect(x, y0, 1, lh); }
            const fog = Math.min(0.94, Math.max(0, (perp - 0.8) / 7));
            if (fog > 0) { ctx.globalAlpha = fog; ctx.fillStyle = R.fog; ctx.fillRect(x, y0, 1, lh); }
            if (side) { ctx.globalAlpha = 0.28 * (1 - fog); ctx.fillStyle = '#000'; ctx.fillRect(x, y0, 1, lh); }
            ctx.globalAlpha = 1;
        }

        // billboards, far to near
        const list = [];
        for (const it of D.items) list.push({ kind: 'item', it, x: it.x, y: it.y });
        for (const f of D.foes) { const p = this.foePos.get(f.id) || f; list.push({ kind: 'foe', f, x: p.x, y: p.y }); }
        for (const s of list) { const p = this.project(s.x, s.y); s.p = p; }
        const vis = list.filter((s) => s.p && s.p.ty < MAXD).sort((a, b) => b.p.ty - a.p.ty);
        for (const s of vis) {
            if (s.kind === 'item') this.drawItem(s.it, s.p, R, time);
            else this.drawFoe(G, s.f, s.p, R, time);
        }
        // floating numbers
        ctx.font = '12px VT323, monospace';
        ctx.textAlign = 'center';
        for (const n of this.nums) {
            const p = this.project(n.x, n.y);
            if (!p) continue;
            const y = H / 2 - p.unit * (n.boss ? 0.6 : 0.25) - (0.9 - n.t) * 30;
            ctx.fillStyle = '#000'; ctx.fillText(n.text, p.sx + 1, y + 1);
            ctx.fillStyle = n.col; ctx.fillText(n.text, p.sx, y);
        }
        ctx.textAlign = 'left';
        if (this.bolt) {
            const m = this.mouth();
            ctx.strokeStyle = this.bolt.col; ctx.lineWidth = 2;
            ctx.beginPath(); ctx.moveTo(m.x, m.y);
            for (let i = 1; i <= 6; i++) ctx.lineTo(m.x + (W / 2 - m.x) * i / 6 + (Math.random() - 0.5) * 18, m.y + (H / 2 - m.y) * i / 6 + (Math.random() - 0.5) * 14);
            ctx.stroke(); ctx.lineWidth = 1;
        }
    }

    /** Draw an image region as a billboard standing on the floor at depth p, clipped column by column. */
    billboard(src, sx, sy, sw, sh, p, scale, lift = 0, wScale = 1) {
        if (!src) return null;
        const size = p.unit * scale;
        const w = size * wScale;
        const bottom = H / 2 + p.unit * 0.5 - lift * p.unit;
        const top = bottom - size;
        const left = p.sx - w / 2;
        let c0 = -1;
        const c1max = Math.min(W, Math.ceil(left + w));
        for (let c = Math.max(0, Math.floor(left)); c <= c1max; c++) {
            const vis = c < c1max && p.ty < this.zbuf[c];
            if (vis && c0 < 0) c0 = c;
            else if (!vis && c0 >= 0) {
                this.ctx.drawImage(src, sx + (c0 - left) / w * sw, sy, (c - c0) / w * sw, sh, c0, top, c - c0, size);
                c0 = -1;
            }
        }
        return { top, left, w, size, centreVisible: p.sx >= 0 && p.sx < W && p.ty < this.zbuf[Math.max(0, Math.min(W - 1, p.sx | 0))] };
    }

    drawItem(it, p, R, time) {
        const k = it.kind.split(':');
        const bob = Math.sin(time * 3 + it.x) * 0.03;
        const fogL = Math.min(3, Math.floor(p.ty / 2));
        if (k[0] === 'up') return this.billboard(this.ladder, 0, 0, 48, 48, p, 1);
        if (k[0] === 'down') return this.billboard(this.stairs, 0, 0, 48, 48, p, 0.9);
        let name = 'items', cell = 7, scale = 0.38, lift = 0.02 + bob;
        if (k[0] === 'frag') cell = EL_ITEM[it.el];
        else if (k[0] === 'spell') cell = 5;
        else if (k[0] === 'egg') cell = 6;
        else if (k[0] === 'bytes') cell = 7;
        else if (k[0] === 'chest') { cell = 8; scale = 0.5; lift = 0; }
        else if (k[0] === 'cage') { cell = 9; scale = 0.62; lift = 0; }
        else if (k[0] === 'floppy') cell = 10;
        else if (k[0] === 'exit') { cell = 11; scale = 0.7; lift = 0.05 + bob; }
        else if (k[0] === 'app') { name = 'icons'; cell = APPS[k[1]].icon; scale = 0.45; }
        else if (k[0] === 'cdrom') { name = 'icons'; cell = 9; scale = 0.45; }
        const S = SHEETS[name];
        const src = foggedSheet(name, R.fog, fogL);
        if (!src) {
            const size = p.unit * scale;
            if (p.ty < this.zbuf[Math.max(0, Math.min(W - 1, p.sx | 0))]) blob(this.ctx, p.sx - size / 2, H / 2 + p.unit * 0.5 - size, size, size, '#ffd040', k[0][0].toUpperCase());
            return null;
        }
        return this.billboard(src, (cell % S.cols) * S.cell, Math.floor(cell / S.cols) * S.cell, S.cell, S.cell, p, scale, lift);
    }

    drawFoe(G, f, p, R, time) {
        const ctx = this.ctx;
        const boss = f.boss;
        const name = boss ? 'bosses' : 'enemies';
        const S = SHEETS[name];
        const cell = boss ? BOSS_ORDER.indexOf(f.type) : ENEMIES[f.type].sprite;
        const sx = (cell % S.cols) * S.cell, sy = Math.floor(cell / S.cols) * S.cell;
        const wind = this.windT.get(f.id) || 0;
        const breathe = 1 + Math.sin(time * (f.awake ? 6 : 2) + f.x * 3) * 0.025 + wind * 0.12;
        const scale = (boss ? 1.05 : 0.72) * breathe;
        const lift = boss ? 0 : 0.04 + Math.sin(time * 4 + f.y) * 0.02;
        const fogL = Math.min(3, Math.floor(p.ty / 2));
        const src = foggedSheet(name, R.fog, fogL);
        let r;
        if (src) r = this.billboard(src, sx, sy, S.cell, S.cell, p, scale, lift);
        else {
            const size = p.unit * scale;
            if (p.ty < this.zbuf[Math.max(0, Math.min(W - 1, p.sx | 0))]) blob(ctx, p.sx - size / 2, H / 2 + p.unit * 0.5 - size, size, size, boss ? '#c03060' : '#a040c0', (boss ? BOSSES : ENEMIES)[f.type].name[4]);
            r = { top: H / 2 + p.unit * 0.5 - size, left: p.sx - size / 2, w: size, size, centreVisible: true };
        }
        const hit = this.hitT.get(f.id);
        if (src && (hit || f.frozen > 0 || wind)) {
            const sil = silhouette(name, hit ? '#ffffff' : wind ? '#ff3030' : '#80d8ff');
            ctx.globalAlpha = hit ? 0.8 : wind ? wind : 0.45;
            this.billboard(sil, sx, sy, S.cell, S.cell, p, scale, lift);
            ctx.globalAlpha = 1;
        }
        // health bars need the VGA card
        if (G.hw.gfx && r && r.centreVisible && f.hp < f.max) {
            const bw = Math.max(12, Math.min(60, r.w * 0.6)), bx = p.sx - bw / 2, by = Math.max(2, r.top - 5);
            ctx.fillStyle = '#000'; ctx.fillRect(bx - 1, by - 1, bw + 2, 4);
            ctx.fillStyle = '#400'; ctx.fillRect(bx, by, bw, 2);
            ctx.fillStyle = f.hp / f.max > 0.35 ? '#30e030' : '#ff3030'; ctx.fillRect(bx, by, Math.max(1, bw * f.hp / f.max), 2);
        }
        if (!f.awake && r && r.centreVisible && p.ty < 5) {
            ctx.fillStyle = '#c0c0ff'; ctx.font = '10px VT323, monospace';
            ctx.fillText('z', p.sx + r.w * 0.25, r.top + 4 - Math.sin(time * 2) * 2);
        }
    }

    drawDragon(G, time) {
        const d = dragon(G);
        const st = stageOf(d);
        const size = [58, 66, 76, 86][st];
        this.dragonSize = size;
        const src = dragonSheet(d.el, d.el2);
        const pose = this.breathT > 0 ? 2 : d.hunger < 5 || d.energy < 10 ? 1 : 0;
        const bob = pose === 1 ? 0 : Math.round(Math.sin(time * 2.4) * 2);
        const x = 2, y = H - size + 8 + bob;
        const ctx = this.ctx;
        if (src) {
            const c = SHEETS.dragons.cell;
            ctx.drawImage(src, pose * c, st * c, c, c, x, y, size, size);
        } else blob(ctx, x, y, size, size, ELEMENTS[d.el]?.colour || '#80ffa0', 'D');
    }

    drawParts(dt) {
        const ctx = this.ctx;
        for (const p of this.parts) {
            if (p.delay > 0) { p.delay -= dt; continue; }
            p.t -= dt;
            p.x += p.vx * dt; p.y += p.vy * dt; p.vy += (p.g || 0) * dt;
            ctx.fillStyle = p.col;
            ctx.fillRect(p.x | 0, p.y | 0, p.sz, p.sz);
        }
        this.parts = this.parts.filter((p) => p.t > 0 && p.x > -10 && p.x < W + 10 && p.y < H + 10);
    }

    /** Dither the frame down to the 16 EGA colours. */
    ega() {
        const im = this.ctx.getImageData(0, 0, W, H);
        const a = im.data, lut = this.lut;
        for (let y = 0, i = 0; y < H; y++) {
            for (let x = 0; x < W; x++, i += 4) {
                const o = BAYER[(y & 3) * 4 + (x & 3)];
                const r = Math.max(0, Math.min(255, a[i] + o)) >> 4;
                const g = Math.max(0, Math.min(255, a[i + 1] + o)) >> 4;
                const b = Math.max(0, Math.min(255, a[i + 2] + o)) >> 4;
                const c = EGA[lut[(r << 8) | (g << 4) | b]];
                a[i] = c[0]; a[i + 1] = c[1]; a[i + 2] = c[2];
            }
        }
        this.ctx.putImageData(im, 0, 0);
    }

    // ------------------------------------------------------------------ the map
    drawMini(G, D) {
        const big = this.bigMap;
        const cv = this.mini, ctx = this.mctx;
        const view = big ? D.n : 11;
        const cs = big ? Math.max(4, Math.floor(352 / D.n)) : 8;
        const size = view * cs;
        if (cv.width !== size) { cv.width = size; cv.height = size; }
        ctx.fillStyle = '#000'; ctx.fillRect(0, 0, size, size);
        const ox = big ? 0 : D.x - 5, oy = big ? 0 : D.y - 5;
        for (let y = 0; y < view; y++) for (let x = 0; x < view; x++) {
            const gx = ox + x, gy = oy + y;
            if (gx < 0 || gy < 0 || gx >= D.n || gy >= D.n || !D.seen[gy * D.n + gx]) continue;
            ctx.fillStyle = D.grid[gy * D.n + gx] === '#' ? '#3a3a4a' : '#8a8a8a';
            ctx.fillRect(x * cs, y * cs, cs, cs);
        }
        const dot = (gx, gy, col) => {
            const x = gx - ox, y = gy - oy;
            if (x < 0 || y < 0 || x >= view || y >= view || !D.seen[gy * D.n + gx]) return;
            ctx.fillStyle = col; ctx.fillRect(x * cs + cs * 0.2, y * cs + cs * 0.2, cs * 0.6, cs * 0.6);
        };
        const COL = { up: '#30ff30', down: '#ffe040', exit: '#ff60ff', cage: '#60ffff', chest: '#ff9030' };
        for (const it of D.items) dot(it.x, it.y, COL[it.kind.split(':')[0]] || '#ffffff');
        for (const f of D.foes) if (f.awake || Math.abs(f.x - D.x) + Math.abs(f.y - D.y) <= 2) dot(f.x, f.y, f.boss ? '#ff00ff' : '#ff3030');
        // you: an arrow
        const x = (D.x - ox + 0.5) * cs, y = (D.y - oy + 0.5) * cs, a = DIR_A[D.dir];
        ctx.fillStyle = '#fff';
        ctx.beginPath();
        ctx.moveTo(x + Math.cos(a) * cs * 0.55, y + Math.sin(a) * cs * 0.55);
        ctx.lineTo(x + Math.cos(a + 2.4) * cs * 0.45, y + Math.sin(a + 2.4) * cs * 0.45);
        ctx.lineTo(x + Math.cos(a - 2.4) * cs * 0.45, y + Math.sin(a - 2.4) * cs * 0.45);
        ctx.fill();
    }
}

function angDiff(a, b) {
    let d = (b - a) % (Math.PI * 2);
    if (d > Math.PI) d -= Math.PI * 2;
    if (d < -Math.PI) d += Math.PI * 2;
    return d;
}
/** How far the camera is between cells along its view, so the floor lines scroll while it glides. */
function frac(cam, b) {
    const along = (cam.x + 0.5) * b.dirX + (cam.y + 0.5) * b.dirY;
    return along - Math.floor(along);
}

// The Canvas 2D view: the lab with its three slabs, and the expedition battles. Reads G every frame
// and turns sim events into effects (sparks, damage numbers, pops, parts flying home). Never changes G.

import { FIELD } from '../config.js';
import { AREAS, FAMILIES, TYPE_INFO } from '../sim/data.js';
import { monParts } from '../sim/game.js';
import { drawMonster } from './monster.js';
import { bakeLab, bakeArea } from './scenes.js';
import { grainPattern, rgba, mix, seeded, paintBlob, ellipsePts } from './paint.js';
import { artVersion, preloadArt } from './art.js';

const TAU = Math.PI * 2;

export class View {
    constructor(canvas) {
        this.canvas = canvas;
        this.ctx = canvas.getContext('2d');
        this.sel = 0;                 // the slab the lab panel is editing
        this.panel = { side: 'right', size: 0 };
        this.fx = [];                 // particles
        this.floats = [];             // damage numbers and labels
        this.bolts = [];              // zap lightning
        this.flash = 0;
        this.lastFlash = -10;
        this.disp = new Map();        // unit id → displayed position, for walk-ins
        this.slabFx = [0, 0, 0];      // a glow on a slab after stitching or levelling
        this.banner = null;           // { text, t }
        this.bakes = {};
        this.artV = -1;
        this.reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
        preloadArt();
        this.resize();
        const onResize = () => this.resize();
        window.addEventListener('resize', onResize);
        window.visualViewport?.addEventListener('resize', onResize);
    }

    resize() {
        const vv = window.visualViewport;
        const w = Math.max(1, Math.round(vv ? vv.width : innerWidth));
        const h = Math.max(1, Math.round(vv ? vv.height : innerHeight));
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        if (w === this.w && h === this.h && dpr === this.dpr) return;
        this.w = w; this.h = h; this.dpr = dpr;
        // CSS size in px, never 100vw/100vh; backing store at device pixels.
        this.canvas.style.width = w + 'px';
        this.canvas.style.height = h + 'px';
        this.canvas.width = Math.round(w * dpr);
        this.canvas.height = Math.round(h * dpr);
        this.bakes = {};
        // the lab panel: a column on the right when there's room, else the bottom half
        const wide = w >= 760 && w > h * 1.15;
        this.panel = wide ? { side: 'right', size: Math.min(420, Math.round(w * 0.4)) } : { side: 'bottom', size: Math.round(h * (h > 560 ? 0.5 : 0.56)) };
        document.documentElement.style.setProperty('--panel-size', this.panel.size + 'px');
        document.body.dataset.panel = this.panel.side;
        // the battle field: x from world 4..28 across the screen, y 6..16 onto the lower part
        // (a tall phone crops the field's sides and gives the monsters more room)
        const tall = this.tall = h > w * 1.2;
        this.kx = tall ? w / 20.5 : w / 24;
        this.ky = (h * (tall ? 0.4 : 0.44)) / 10;
        this.y0 = h * (tall ? 0.44 : 0.42) - 6 * this.ky;
        this.msize = tall ? Math.min(w / 6.8, h / 10) : Math.min(w / 10.5, h / 8.5);
        this.horizon = h * (tall ? 0.38 : 0.4);
    }

    /** The lab stage: the part of the screen the panel doesn't cover. */
    stage() {
        const { w, h, panel } = this;
        if (this.full) return { x: 0, y: 0, w, h };
        return panel.side === 'right' ? { x: 0, y: 0, w: w - panel.size, h } : { x: 0, y: 0, w, h: h - panel.size };
    }

    /** Slab rectangles in the lab: the selected one big in the middle, the others to the sides. */
    slabs() {
        const S = this.stage();
        const floor = S.y + S.h * 0.86;
        const big = Math.min(S.w * 0.22, S.h * 0.26);
        const small = big * 0.55;
        const out = [];
        const order = [this.sel, (this.sel + 1) % 3, (this.sel + 2) % 3];
        out[order[0]] = { cx: S.x + S.w * 0.5, gy: floor, size: big, main: true };
        out[order[1]] = { cx: S.x + S.w * 0.84, gy: floor - S.h * 0.04, size: small };
        out[order[2]] = { cx: S.x + S.w * 0.16, gy: floor - S.h * 0.04, size: small };
        return out;
    }

    /** Which slab is under a client point, or -1. */
    pickSlab(clientX, clientY) {
        const r = this.canvas.getBoundingClientRect();
        const x = clientX - r.left, y = clientY - r.top;
        const sl = this.slabs();
        for (let i = 0; i < 3; i++) {
            const s = sl[i];
            if (Math.abs(x - s.cx) < s.size * 1.1 && y > s.gy - s.size * 2.3 && y < s.gy + s.size * 0.4) return i;
        }
        return -1;
    }

    /** The same sideways squeeze the battle uses for units on a tall phone. */
    squeeze(x, side) { return !this.tall ? x : side === 0 ? 9.8 - (9.8 - x) * 0.35 : 22.2 + (x - 22.2) * 0.35; }
    sx(x) { return this.w / 2 + (x - FIELD.w / 2) * this.kx; }
    sy(y) { return this.y0 + y * this.ky; }

    // ------------------------------------------------------------------ events → effects
    onEvents(G, events) {
        const B = G.battle;
        const find = (id) => B && (B.units.find((u) => u.id === id) || B.foes.find((u) => u.id === id));
        for (const e of events) {
            switch (e.type) {
                case 'hit': {
                    const x = this.sx(this.squeeze(e.x, e.side ?? 1)), y = this.sy(e.y) - this.msize * 1.1;
                    this.floats.push({ x: x + (Math.random() - 0.5) * 20, y, vy: -60, text: (e.crit ? 'CRIT ' : '') + e.dmg, col: e.crit ? '#ffe36b' : e.side === 0 ? '#ff8aa0' : '#ffffff', life: 0.9, size: e.crit ? 1.35 : 1 });
                    const col = FAMILIES[e.fam]?.look.base || '#fff';
                    this.burst(x, y + this.msize * 0.4, 7, [col, '#ffffff'], 140, 0.4);
                    this.burst(x, y + this.msize * 0.4, 1, ['#ffffff'], 0, 0.18, 'star');
                    break;
                }
                case 'miss':
                    this.floats.push({ x: this.sx(this.squeeze(e.x, e.side ?? 1)), y: this.sy(e.y) - this.msize * 1.3, vy: -40, text: 'whoosh!', col: '#bfe8ff', life: 0.8, size: 0.85 });
                    break;
                case 'stun':
                    this.floats.push({ x: this.sx(this.squeeze(e.x, e.side ?? 1)), y: this.sy(e.y) - this.msize * 1.6, vy: -30, text: 'tangled!', col: '#e8d9b0', life: 0.9, size: 0.85 });
                    break;
                case 'pop': {
                    const u = find(e.id);
                    const x = this.sx(this.squeeze(e.x, e.side ?? 1)), y = this.sy(e.y) - this.msize * 0.8;
                    const cols = u ? u.parts.map((p) => FAMILIES[p.fam].look.base) : ['#fff'];
                    this.burst(x, y, e.champ ? 50 : 26, cols.concat(['#ffffff', '#ffe36b']), e.champ ? 380 : 260, 0.9, 'blob');
                    this.burst(x, y, 10, ['#ffe36b', '#ffffff'], 200, 0.7, 'star');
                    this.floats.push({ x, y: y - 20, vy: -50, text: e.side === 1 ? 'POP!' : 'oof!', col: e.side === 1 ? '#ffe36b' : '#ff8aa0', life: 1.1, size: e.champ ? 2 : 1.5 });
                    break;
                }
                case 'harvest': {
                    const x = this.sx(this.squeeze(e.x, e.side ?? 1)), y = this.sy(e.y) - this.msize;
                    this.fx.push({ kind: 'part', fam: e.fam, ptype: e.partType, x, y, vx: 0, vy: -200, life: 1.6, max: 1.6, tx: 70, ty: 70 });
                    this.floats.push({ x, y: y - 40, vy: -30, text: `+ ${FAMILIES[e.fam].name} ${TYPE_INFO[e.partType].name}`, col: '#9dffb0', life: 1.6, size: 1 });
                    break;
                }
                case 'goo':
                    this.floats.push({ x: this.sx(this.squeeze(e.x, e.side ?? 1)) + 30, y: this.sy(e.y) - this.msize * 0.4, vy: -35, text: `+${e.n} goo`, col: '#b6ff7a', life: 1.1, size: 0.8 });
                    break;
                case 'zap':
                    if (B) for (const u of B.units) if (u.alive) this.bolts.push({ x: this.sx(u.x), y: this.sy(u.y) - this.msize, life: 0.45, seed: Math.random() * 1000 });
                    if (!this.reduced && this.time - this.lastFlash > 0.5) { this.flash = 0.6; this.lastFlash = this.time; }
                    break;
                case 'fight':
                    this.banner = { text: e.last ? `Champion: ${e.champ}!` : `Fight ${e.n + 1}`, t: 1.8, big: e.last };
                    break;
                case 'fightwon':
                    if (e.last) this.banner = { text: 'Area cleared!', t: 2, big: true };
                    break;
                case 'fightlost':
                    this.banner = { text: 'Everyone\'s pooped…', t: 2 };
                    break;
                case 'expedition':
                    this.disp.clear();
                    this.fx.length = 0; this.floats.length = 0; this.bolts.length = 0;
                    break;
                case 'equip': case 'level': {
                    const m = e.m ?? -1;
                    const idx = m >= 0 ? m : this.sel;
                    this.slabFx[idx] = 1;
                    const s = this.slabs()[idx];
                    if (s) {
                        const col = FAMILIES[e.fam]?.look.base || '#9dffb0';
                        this.burst(s.cx, s.gy - s.size * 1.1, e.type === 'level' ? 24 : 14, [col, '#9dffb0', '#ffffff'], 220, 0.7, 'star');
                        if (e.type === 'level') this.floats.push({ x: s.cx, y: s.gy - s.size * 2.1, vy: -40, text: `Level ${e.lvl}!`, col: '#ffe36b', life: 1.2, size: 1.2 });
                        this.bolts.push({ x: s.cx, y: s.gy - s.size * 1.1, life: 0.35, seed: Math.random() * 1000 });
                    }
                    break;
                }
            }
        }
    }

    burst(x, y, n, cols, speed, life, kind = 'dot') {
        if (this.fx.length > 500) return;
        for (let i = 0; i < n; i++) {
            const a = Math.random() * TAU, v = speed * (0.3 + Math.random() * 0.7);
            this.fx.push({ kind, x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - speed * 0.3, life: life * (0.6 + Math.random() * 0.6), max: life, col: cols[i % cols.length], r: 3 + Math.random() * 5, rot: Math.random() * TAU });
        }
    }

    // ------------------------------------------------------------------ frame
    frame(G, dt, time, mode = 'lab') {
        this.resize();
        this.time = time;
        if (artVersion() !== this.artV) { this.artV = artVersion(); this.bakes = {}; }
        const { ctx } = this;
        ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
        const inBattle = G && (G.mode === 'battle' || G.mode === 'result') && G.battle;
        if (inBattle) this.drawBattle(G, dt, time);
        else this.drawLab(G, dt, time);
        this.drawFx(dt);
        // paper grain over everything, for the painted look
        ctx.save();
        ctx.globalAlpha = 0.5;
        ctx.fillStyle = grainPattern(ctx);
        ctx.fillRect(0, 0, this.w, this.h);
        ctx.restore();
        if (this.flash > 0) {
            ctx.fillStyle = `rgba(190,230,255,${this.flash * 0.35})`;
            ctx.fillRect(0, 0, this.w, this.h);
            this.flash = Math.max(0, this.flash - dt * 3);
        }
    }

    // ------------------------------------------------------------------ the lab
    drawLab(G, dt, time) {
        const { ctx } = this;
        const S = this.stage();
        const sl = this.slabs();
        const key = `lab/${this.w}x${this.h}/${this.full ? 'full' : this.panel.side}`;
        if (!this.bakes[key]) this.bakes = { [key]: bakeLab(this.w, this.h, { floorY: S.y + S.h * 0.62 }) };
        ctx.drawImage(this.bakes[key], 0, 0, this.w, this.h);

        // the tesla coil on the stage's right edge crackles now and then
        const cx = S.x + S.w * 0.95, top = S.y + S.h * 0.25;
        this.coil(cx, top, S.h * 0.38, time);
        // bubbling flasks on the left
        this.flasks(S.x + S.w * 0.04, S.y + S.h * 0.62, S.h * 0.08, time);

        if (!G) return;
        // slabs back to front: the small ones first
        const order = [0, 1, 2].sort((a, b) => (sl[a].main ? 1 : 0) - (sl[b].main ? 1 : 0));
        for (const i of order) {
            const s = sl[i];
            this.slab(s, i === this.sel, time);
            const parts = monParts(G, G.mons[i]);
            const glow = this.slabFx[i];
            if (glow > 0) {
                const gr = ctx.createRadialGradient(s.cx, s.gy - s.size, 0, s.cx, s.gy - s.size, s.size * 2);
                gr.addColorStop(0, `rgba(157,255,176,${glow * 0.5})`); gr.addColorStop(1, 'rgba(157,255,176,0)');
                ctx.fillStyle = gr; ctx.fillRect(s.cx - s.size * 2, s.gy - s.size * 3, s.size * 4, s.size * 4);
                this.slabFx[i] = Math.max(0, glow - dt * 1.2);
            }
            drawMonster(ctx, parts, s.cx, s.gy - s.size * 0.42, s.size, { t: time, phase: i * 1.7, shadow: false, alpha: parts.length ? 1 : 0.9 });
        }
    }

    slab(s, selected, time) {
        const { ctx } = this;
        const w = s.size * 0.85, top = s.gy - s.size * 0.42;
        // legs of the table
        ctx.fillStyle = '#2a1e30';
        ctx.fillRect(s.cx - w * 0.8, top, w * 0.12, s.size * 0.42);
        ctx.fillRect(s.cx + w * 0.68, top, w * 0.12, s.size * 0.42);
        // the slab top, a slightly squashed rounded box
        const rnd = seeded(7);
        paintBlob(ctx, [[s.cx - w, top - s.size * 0.05], [s.cx + w, top - s.size * 0.05], [s.cx + w * 1.02, top + s.size * 0.12], [s.cx - w * 1.02, top + s.size * 0.12]], { base: '#7a8a96', shade: '#3a4450', light: '#c4d2dc' }, rnd, { dabs: 12, line: Math.max(1.5, s.size * 0.03), gloss: 0.3 });
        if (selected) {
            const pulse = 0.6 + Math.sin(time * 4) * 0.3;
            ctx.save();
            ctx.strokeStyle = `rgba(157,255,176,${pulse})`;
            ctx.lineWidth = Math.max(2, s.size * 0.04);
            ctx.setLineDash([s.size * 0.12, s.size * 0.08]);
            ctx.lineDashOffset = -time * 30;
            ctx.beginPath(); ctx.ellipse(s.cx, top + s.size * 0.05, w * 1.25, s.size * 0.2, 0, 0, TAU); ctx.stroke();
            ctx.restore();
        }
    }

    coil(x, top, hgt, time) {
        const { ctx } = this;
        ctx.save();
        ctx.fillStyle = '#3a2a40';
        ctx.fillRect(x - hgt * 0.05, top + hgt * 0.2, hgt * 0.1, hgt * 0.8);
        ctx.strokeStyle = '#c98a3a'; ctx.lineWidth = Math.max(1.5, hgt * 0.012);
        for (let i = 0; i < 12; i++) { const y = top + hgt * (0.25 + i * 0.055); ctx.beginPath(); ctx.ellipse(x, y, hgt * 0.07, hgt * 0.015, 0, 0, TAU); ctx.stroke(); }
        const g = ctx.createRadialGradient(x, top + hgt * 0.15, 0, x, top + hgt * 0.15, hgt * 0.3);
        g.addColorStop(0, 'rgba(160,220,255,0.6)'); g.addColorStop(1, 'rgba(160,220,255,0)');
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, top + hgt * 0.15, hgt * 0.3, 0, TAU); ctx.fill();
        ctx.fillStyle = '#9aa4c4'; ctx.beginPath(); ctx.arc(x, top + hgt * 0.15, hgt * 0.08, 0, TAU); ctx.fill();
        ctx.strokeStyle = '#1e1030'; ctx.lineWidth = 2; ctx.stroke();
        // a crackle every second or so
        if ((time * 1.3) % 1 < 0.25 && !this.reduced) this.lightning(x, top + hgt * 0.15, x - hgt * (0.2 + ((time * 7) % 1) * 0.3), top + hgt * (0.0 + ((time * 3) % 1) * 0.4), Math.floor(time * 20), 0.8);
        ctx.restore();
    }

    flasks(x, y, s, time) {
        const { ctx } = this;
        const cols = ['#7bd65b', '#ff7eb6', '#b98cff'];
        for (let i = 0; i < 3; i++) {
            const fx = x + i * s * 0.9, col = cols[i];
            ctx.fillStyle = rgba(col, 0.75);
            ctx.beginPath(); ctx.moveTo(fx - s * 0.08, y - s * 0.9); ctx.lineTo(fx - s * 0.08, y - s * 0.55); ctx.lineTo(fx - s * 0.35, y); ctx.lineTo(fx + s * 0.35, y); ctx.lineTo(fx + s * 0.08, y - s * 0.55); ctx.lineTo(fx + s * 0.08, y - s * 0.9); ctx.closePath(); ctx.fill();
            ctx.strokeStyle = '#1e1030'; ctx.lineWidth = 2; ctx.stroke();
            for (let k = 0; k < 4; k++) {
                const t = (time * (0.6 + k * 0.2) + k * 0.37 + i * 0.5) % 1;
                ctx.fillStyle = rgba(mix(col, '#ffffff', 0.5), 1 - t);
                ctx.beginPath(); ctx.arc(fx + Math.sin(t * 9 + k) * s * 0.06, y - s * (0.2 + t * 1.2), s * 0.05 * (1 - t * 0.5), 0, TAU); ctx.fill();
            }
        }
    }

    lightning(x0, y0, x1, y1, seed, alpha = 1) {
        const { ctx } = this;
        const rnd = seeded(seed | 0);
        const pts = [[x0, y0]];
        const n = 7;
        for (let i = 1; i < n; i++) {
            const t = i / n;
            pts.push([x0 + (x1 - x0) * t + (rnd() - 0.5) * 24, y0 + (y1 - y0) * t + (rnd() - 0.5) * 24]);
        }
        pts.push([x1, y1]);
        ctx.save();
        ctx.lineCap = 'round'; ctx.lineJoin = 'round';
        for (const [wid, col] of [[8, `rgba(120,200,255,${0.25 * alpha})`], [3, `rgba(200,240,255,${0.9 * alpha})`], [1.2, `rgba(255,255,255,${alpha})`]]) {
            ctx.strokeStyle = col; ctx.lineWidth = wid;
            ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]);
            for (const p of pts.slice(1)) ctx.lineTo(p[0], p[1]);
            ctx.stroke();
        }
        ctx.restore();
    }

    // ------------------------------------------------------------------ battles
    drawBattle(G, dt, time) {
        const { ctx } = this;
        const B = G.battle, A = AREAS[B.area];
        const key = `area/${A.id}/${this.w}x${this.h}`;
        if (!this.bakes[key]) this.bakes = { [key]: bakeArea(A, this.w, this.h, this.horizon) };
        ctx.drawImage(this.bakes[key], 0, 0, this.w, this.h);
        // drifting fog and fireflies
        for (let i = 0; i < 14; i++) {
            const t = time * 0.05 + i * 0.37;
            const x = ((t * 0.6 + i * 0.13) % 1.2 - 0.1) * this.w, y = this.horizon + (Math.sin(t * 3 + i) * 0.5 + 0.5) * (this.h - this.horizon) * 0.8;
            ctx.fillStyle = rgba(A.fog, 0.05);
            ctx.beginPath(); ctx.ellipse(x, y, this.w * 0.12, this.h * 0.03, 0, 0, TAU); ctx.fill();
        }
        for (let i = 0; i < 10; i++) {
            const x = (Math.sin(time * 0.3 + i * 2.1) * 0.5 + 0.5) * this.w, y = this.horizon * 0.8 + Math.sin(time * 0.7 + i) * this.h * 0.2;
            ctx.fillStyle = `rgba(255,240,150,${0.4 + Math.sin(time * 3 + i) * 0.3})`;
            ctx.beginPath(); ctx.arc(x, y, 2, 0, TAU); ctx.fill();
        }
        // zap aura on the squad
        const all = B.units.concat(B.foes);
        const seen = new Set();
        // on a tall phone the lanes' sideways stagger is squeezed so the back row stays on screen
        const ux = (u) => (!this.tall ? u.x : u.side === 0 ? 9.8 - (9.8 - u.x) * 0.35 : 22.2 + (u.x - 22.2) * 0.35);
        for (const u of all) {
            seen.add(u.id);
            let d = this.disp.get(u.id);
            const tx = ux(u);
            if (!d) { d = { x: u.side === 0 ? tx - 10 : tx + 10, y: u.y, a: 1 }; this.disp.set(u.id, d); }
            const k = Math.min(1, dt * 4);
            d.walk = Math.abs(tx - d.x) > 0.2 ? 1 : 0;
            d.x += (tx - d.x) * k; d.y += (u.y - d.y) * k;
            d.a = u.alive ? 1 : Math.max(0, d.a - dt * 2.5);
        }
        for (const id of this.disp.keys()) if (!seen.has(id)) this.disp.delete(id);
        const sorted = all.slice().sort((a, b) => a.y - b.y);
        for (const u of sorted) {
            const d = this.disp.get(u.id);
            if (!u.alive && d.a <= 0) continue;
            const gx = this.sx(d.x), gy = this.sy(d.y);
            const size = this.msize * (u.scale || 1);
            if (u.side === 0 && B.zapT > 0 && u.alive) {
                const g = ctx.createRadialGradient(gx, gy - size, 0, gx, gy - size, size * 1.4);
                g.addColorStop(0, 'rgba(140,220,255,0.35)'); g.addColorStop(1, 'rgba(140,220,255,0)');
                ctx.fillStyle = g; ctx.fillRect(gx - size * 1.4, gy - size * 2.4, size * 2.8, size * 2.8);
            }
            if (u.champ && u.alive) {
                const g = ctx.createRadialGradient(gx, gy - size, 0, gx, gy - size, size * 1.6);
                g.addColorStop(0, 'rgba(255,120,180,0.25)'); g.addColorStop(1, 'rgba(255,120,180,0)');
                ctx.fillStyle = g; ctx.fillRect(gx - size * 1.6, gy - size * 2.6, size * 3.2, size * 3.2);
            }
            drawMonster(ctx, u.parts, gx, gy, size, {
                t: time, phase: u.id * 0.7, flip: u.side === 1,
                lunge: u.lunge > 0 ? Math.sin((u.lunge / 0.28) * Math.PI) : 0,
                hurt: u.hurt / 0.25, walk: d.walk, alpha: d.a,
            });
            if (u.stunT > 0 && u.alive) this.stars(gx, gy - size * 2.05, size, time);
            if (u.burnT > 0 && u.alive && Math.random() < 0.3) this.fx.push({ kind: 'dot', x: gx + (Math.random() - 0.5) * size, y: gy - Math.random() * size * 1.5, vx: 0, vy: -60, life: 0.5, max: 0.5, col: Math.random() < 0.5 ? '#ff8a4d' : '#ffe36b', r: 3 });
            if (u.slowT > 0 && u.alive) { ctx.fillStyle = 'rgba(30,20,60,0.35)'; ctx.beginPath(); ctx.ellipse(gx, gy - size * 0.2, size * 0.5, size * 0.15, 0, 0, TAU); ctx.fill(); }
            if (u.alive) this.hpBar(gx, gy - size * 2.15 - (u.side === 1 ? 0 : 0), size, u);
        }
        for (const b of this.bolts) this.lightning(b.x, 0, b.x + Math.sin(b.seed) * 30, b.y, b.seed + Math.floor(time * 30), Math.min(1, b.life * 3));
        this.bolts = this.bolts.filter((b) => (b.life -= dt) > 0);
        // the banner
        if (this.banner) {
            const bn = this.banner;
            bn.t -= dt;
            const a = Math.min(1, bn.t * 2, (2 - bn.t) * 4);
            if (bn.t <= 0) this.banner = null;
            else this.text(bn.text, this.w / 2, this.h * 0.22, Math.min(this.w / 14, 54) * (bn.big ? 1.15 : 1), bn.big ? '#ffcc4d' : '#ffffff', a);
        }
    }

    hpBar(x, y, size, u) {
        const { ctx } = this;
        const w = Math.max(44, size * 1.1), h = Math.max(6, size * 0.08);
        ctx.save();
        ctx.fillStyle = 'rgba(20,8,30,0.75)';
        ctx.beginPath(); ctx.roundRect(x - w / 2 - 2, y - 2, w + 4, h + 4, 4); ctx.fill();
        const f = Math.max(0, u.hp / u.maxHp);
        ctx.fillStyle = u.side === 0 ? (f > 0.4 ? '#7bd65b' : '#ffcc4d') : '#ff6b8a';
        ctx.beginPath(); ctx.roundRect(x - w / 2, y, w * f, h, 3); ctx.fill();
        ctx.font = `700 ${Math.max(10, Math.round(size * 0.14))}px system-ui, sans-serif`;
        ctx.textAlign = 'center';
        ctx.fillStyle = '#fff';
        ctx.strokeStyle = 'rgba(20,8,30,0.9)'; ctx.lineWidth = 3;
        ctx.strokeText(u.name, x, y - 4); ctx.fillText(u.name, x, y - 4);
        ctx.restore();
    }

    stars(x, y, size, time) {
        const { ctx } = this;
        for (let i = 0; i < 3; i++) {
            const a = time * 4 + i * TAU / 3;
            ctx.fillStyle = '#ffe36b';
            this.star(x + Math.cos(a) * size * 0.35, y + Math.sin(a) * size * 0.1, size * 0.07);
        }
    }

    star(x, y, r) {
        const { ctx } = this;
        ctx.beginPath();
        for (let i = 0; i < 10; i++) {
            const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * 0.45 : r;
            ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
        }
        ctx.closePath(); ctx.fill();
    }

    text(s, x, y, size, col, alpha = 1) {
        const { ctx } = this;
        ctx.save();
        ctx.globalAlpha = Math.max(0, alpha);
        ctx.font = `900 ${Math.round(size)}px 'Trebuchet MS', system-ui, sans-serif`;
        ctx.textAlign = 'center';
        ctx.lineJoin = 'round';
        ctx.strokeStyle = '#1e1030'; ctx.lineWidth = Math.max(3, size * 0.16);
        ctx.strokeText(s, x, y);
        ctx.fillStyle = col;
        ctx.fillText(s, x, y);
        ctx.restore();
    }

    drawFx(dt) {
        const { ctx } = this;
        for (const p of this.fx) {
            p.life -= dt;
            if (p.kind === 'part') {
                // a harvested part arcs up, then flies to the goo jar in the corner
                const t = 1 - p.life / p.max;
                if (t > 0.35) { const k = Math.min(1, dt * 5); p.x += (p.tx - p.x) * k; p.y += (p.ty - p.y) * k; }
                else { p.y += p.vy * dt; p.vy += 300 * dt; }
                const s = this.msize * 0.55 * (1 - t * 0.5);
                ctx.save();
                ctx.globalAlpha = Math.min(1, p.life * 3);
                const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, s);
                g.addColorStop(0, 'rgba(157,255,176,0.6)'); g.addColorStop(1, 'rgba(157,255,176,0)');
                ctx.fillStyle = g; ctx.beginPath(); ctx.arc(p.x, p.y, s, 0, TAU); ctx.fill();
                drawMonster(ctx, [{ fam: p.fam, type: p.ptype }], p.x, p.y + s * 0.5, s * 0.8, { t: this.time, shadow: false });
                ctx.restore();
                continue;
            }
            p.x += p.vx * dt; p.y += p.vy * dt;
            p.vy += 420 * dt;
            p.vx *= 1 - dt * 1.5;
            const a = Math.max(0, p.life / p.max);
            ctx.globalAlpha = Math.min(1, a * 1.5);
            ctx.fillStyle = p.col;
            if (p.kind === 'star') this.star(p.x, p.y, p.r * 1.4);
            else if (p.kind === 'blob') { ctx.beginPath(); ctx.ellipse(p.x, p.y, p.r * 1.3, p.r, p.rot, 0, TAU); ctx.fill(); }
            else { ctx.beginPath(); ctx.arc(p.x, p.y, p.r * 0.6, 0, TAU); ctx.fill(); }
        }
        ctx.globalAlpha = 1;
        this.fx = this.fx.filter((p) => p.life > 0);
        for (const f of this.floats) {
            f.life -= dt;
            f.y += f.vy * dt;
            this.text(f.text, f.x, f.y, Math.max(14, this.msize * 0.24) * f.size, f.col, Math.min(1, f.life * 3));
        }
        this.floats = this.floats.filter((f) => f.life > 0);
    }
}

export { ellipsePts };

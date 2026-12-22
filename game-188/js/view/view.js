// The Canvas 2D view: two painted scenes, the Road (raids) and the Village (everyday life). Reads G and answers events;
// never changes G. Everything is placed in world units (1600 × 1200) and fitted to the stage element.
// A picture that hasn't loaded, or can't, is drawn as a simple shape, so the game is always playable.

import { WORLD } from '../config.js';
import { FOES, TOWERS, JOBS, BUILDINGS, ABILITIES } from '../sim/data.js';
import { MAPS, posAt, road } from '../sim/maps.js';
import { towerStats, padOf, seasonOf } from '../sim/raid.js';
import { buildBlock } from '../sim/village.js';
import { SPR } from './sprites.js';

const TAU = Math.PI * 2;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// Where everything stands in the village, on the clearings of the painting.
export const SPOTS = {
    hearth: [800, 590, 0.8], burrow: [375, 345, 0.66], patch: [607, 255, 0.62], stump: [975, 300, 0.56], mine: [1235, 330, 0.72], bakery: [1392, 520, 0.66],
    workshop: [1392, 812, 0.66], market: [1262, 990, 0.62], circle: [1035, 1075, 0.6], dock: [300, 985, 0.72],
};
const DECO_AT = { lantern: [560, 760, 0.5], bunting: [1010, 505, 0.62], flowers: [245, 510, 0.5], bench: [600, 560, 0.46], pond: [255, 760, 0.66], swing: [110, 420, 0.8], kettle: [1040, 740, 0.44], statue: [800, 850, 0.52] };
const FRIEND_AT = { unicorn: [660, 455, 0.36, 1], knight: [600, 1050, 0.36, 1], witch: [1190, 700, 0.36, -1], dragon: [1500, 640, 0.44, -1] };
export const GATE_AT = [765, 1165];
const SHOT = { turnip: ['turnip', 0.42, 70], mud: ['mud', 0.42, 90], bees: ['bee', 0.4, 30], pie: ['piefly', 0.6, 170], frog: ['frog', 0.52, 120] };

export class View {
    constructor(stage, canvas) {
        this.stage = stage; this.canvas = canvas; this.ctx = canvas.getContext('2d');
        this.imgs = {}; this.scene = 'road'; this.dusk = 0; this.fx = []; this.floats = []; this.leavers = []; this.folk = new Map(); this.bits = [];
        this.pose = new Map(); this.shake = 0; this.bg = null; this.landed = new Map();
        this.calm = !!window.A11Y?.reducedMotion;
        this.glow = this._glow('255,190,90'); this.cool = this._glow('190,170,255');
        this.resize();
    }
    _glow(rgb) {
        const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'), g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
        g.addColorStop(0, `rgba(${rgb},.75)`); g.addColorStop(0.4, `rgba(${rgb},.28)`); g.addColorStop(1, `rgba(${rgb},0)`); x.fillStyle = g; x.fillRect(0, 0, 128, 128); return c;
    }
    /** An image from art/, or null until it is there. */
    img(name) {
        let i = this.imgs[name];
        if (i === undefined) { i = this.imgs[name] = new Image(); i.decoding = 'async'; i.onload = () => { i.ok = true; }; i.onerror = () => { i.bad = true; }; i.src = `art/${name}.webp`; }
        return i.ok ? i : null;
    }
    preload(G) {
        const s = seasonOf(G.cleared);
        for (const n of [`map/road${s}`, `map/village${s < 2 ? 0 : s}`, `deco/pad${s}`, 'build/gate', 'build/plot']) this.img(n);
        for (const k of Object.keys(TOWERS)) { this.img(`tower/${k}0`); this.img(`tower/${k}1`); }
        for (const k of ['shiny', 'heart', 'moon', 'turnip', 'mud', 'bee', 'piefly', 'splat', 'puff', 'note', 'star']) this.img('icon/' + k);
        for (const k of Object.keys(SPOTS)) this.img(`build/${k}${G.b[k] >= 5 ? 2 : 1}`);
        for (const k of Object.keys(JOBS)) { this.img(`worker/${k}0`); this.img(`worker/${k}1`); }
        for (const [k, F] of Object.entries(FOES)) if (F.season === s) this.img('foe/' + (F.art || k));
    }

    resize() {
        const w = Math.max(1, this.stage.clientWidth), h = Math.max(1, this.stage.clientHeight), dpr = Math.min(window.devicePixelRatio || 1, 2);
        if (w === this.w && h === this.h && dpr === this.dpr) return;
        this.w = w; this.h = h; this.dpr = dpr; this.bg = null;
        this.canvas.style.width = w + 'px'; this.canvas.style.height = h + 'px';
        this.canvas.width = Math.round(w * dpr); this.canvas.height = Math.round(h * dpr);
        this.scale = Math.min(w / WORLD.w, h / WORLD.h);
        this.ox = (w - WORLD.w * this.scale) / 2; this.oy = (h - WORLD.h * this.scale) / 2;
        this.big = clamp(0.4 / this.scale, 1, 1.35);        // little screens get slightly bigger people
        this.px = 1 / this.scale;                             // one CSS pixel in world units
    }
    toWorld(cx, cy) { const r = this.canvas.getBoundingClientRect(); return { x: (cx - r.left - this.ox) / this.scale, y: (cy - r.top - this.oy) / this.scale }; }
    toClient(x, y) { const r = this.canvas.getBoundingClientRect(); return { x: r.left + this.ox + x * this.scale, y: r.top + this.oy + y * this.scale }; }

    /** What is under a tap: a stump on the road; a building, the gate or a decoration in the village. */
    pick(G, x, y) {
        const reach = Math.max(75, 26 * this.px);
        if (this.scene === 'road') {
            let best = null, bd = reach;
            MAPS[seasonOf(G.cleared)].pads.forEach((p, i) => { const d = Math.min(Math.hypot(p[0] - x, p[1] - 10 - y), Math.hypot(p[0] - x, p[1] - 70 - y)); if (d < bd) { bd = d; best = i; } });
            return best === null ? null : { pad: best };
        }
        let best = null, bd = Math.max(120, reach);
        for (const [k, s] of Object.entries(SPOTS)) { const d = Math.hypot(s[0] - x, s[1] - 60 - y); if (d < bd) { bd = d; best = { b: k }; } }
        const g = Math.hypot(GATE_AT[0] - x, GATE_AT[1] - 90 - y);
        return g < bd ? { gate: true } : best;
    }

    // ------------------------------------------------------------------ drawing helpers
    /** Draw a sprite with its feet at (x, y). k = world units per picture pixel. */
    spr(name, x, y, k, o = {}) {
        const c = this.ctx, m = SPR[name], i = this.img(name);
        if (!m) return 0;
        const [w, h, ax] = m;
        c.save(); c.translate(x, y);
        if (o.rot) c.rotate(o.rot);
        c.scale(k * (o.flip ? -1 : 1) * (o.sx || 1), k * (o.sy || 1));
        if (o.alpha !== undefined) c.globalAlpha *= o.alpha;
        const mid = o.mid ? h / 2 : h;
        if (i) c.drawImage(i, -ax, -mid, w, h);
        else if (this.imgs[name].bad) { c.fillStyle = o.fill || '#7fae55'; c.beginPath(); c.ellipse(0, -mid + h / 2, w * 0.3, h * 0.42, 0, 0, TAU); c.fill(); }
        c.restore();
        return h * k;
    }
    icon(name, x, y, size, o = {}) { const m = SPR['icon/' + name]; if (m) this.spr('icon/' + name, x, y, size / Math.max(m[0], m[1]), { mid: true, fill: '#f3c65a', ...o }); }
    shadow(x, y, r, a = 0.25) { const c = this.ctx; c.fillStyle = `rgba(30,24,20,${a})`; c.beginPath(); c.ellipse(x, y, r, r * 0.34, 0, 0, TAU); c.fill(); }
    text(s, x, y, px, color = '#fff', o = {}) {
        const c = this.ctx, z = Math.max(px, (o.min || 12) * this.px);
        c.font = `${o.w || 800} ${z}px "Baloo 2", system-ui, sans-serif`; c.textAlign = o.align || 'center'; c.textBaseline = 'middle';
        c.lineJoin = 'round'; c.lineWidth = z * 0.28; c.strokeStyle = o.stroke || 'rgba(52,32,22,.9)'; c.strokeText(s, x, y); c.fillStyle = color; c.fillText(s, x, y);
        return z;
    }
    pop(o) { if (this.fx.length < 160) this.fx.push({ t: 0, life: 0.6, ...o }); }
    float(x, y, text, o = {}) { if (this.floats.length < 40) this.floats.push({ x, y, text, t: 0, life: 1.3, ...o }); }

    // ------------------------------------------------------------------ events → effects
    onEvents(G, ev) {
        const onRoad = this.scene === 'road';
        for (const e of ev) switch (e.type) {
            case 'throw': this.pose.set(e.tower, 0.32); if (e.kind === 'harp') { const t = G.towers.find((o) => o.id === e.tower); if (t) { const p = padOf(G, t); for (let i = 0; i < 3; i++) this.pop({ k: 'icon', icon: 'note', x: p[0] + (i - 1) * 40, y: p[1] - 100, vy: -70, vx: (i - 1) * 40, size: 40, life: 0.9, delay: i * 0.1 }); } } break;
            case 'land':
                if (e.kind === 'pie') this.pop({ k: 'icon', icon: 'splat', x: e.x, y: e.y, size: e.splash * 1.5, life: 0.7, flat: true });
                else if (e.kind === 'mud') this.pop({ k: 'ring', x: e.x, y: e.y, r: e.splash, color: '112,76,48', fill: true, life: 0.5 });
                else this.pop({ k: 'icon', icon: e.crit ? 'star' : 'puff', x: e.x, y: e.y - 30, size: e.crit ? 80 : 44, life: 0.3 });
                break;
            case 'hit': if (e.crit) this.float(e.x, e.y - 80, 'Bonk!', { color: '#ffe27a', life: 0.8 }); this.landed.set(e.foe, 0.14); break;
            case 'happy': {
                const F = FOES[e.kind];
                this.leavers.push({ kind: e.kind, x: e.x, y: e.y, t: 0, life: F.boss ? 3 : 1.5 });
                this.float(e.x, e.y - F.size * 0.9, '+' + e.pay, { icon: 'shiny', color: '#ffe9a8' });
                this.pop({ k: 'icon', icon: 'heart', x: e.x, y: e.y - F.size, vy: -60, size: 42, life: 1 });
                if (F.boss) for (let i = 0; i < 14; i++) this.pop({ k: 'icon', icon: i % 2 ? 'heart' : 'star', x: e.x, y: e.y - 90, vx: Math.cos(i * 0.45) * 220, vy: Math.sin(i * 0.45) * 220, size: 50, life: 1.4 });
                break;
            }
            case 'rise': this.float(e.x, e.y - 100, 'Not yet!', { color: '#ffc58a' }); break;
            case 'zap': this.pop({ k: 'zap', pts: e.pts, life: 0.22 }); break;
            case 'leak': this.shake = this.calm ? 0 : 0.35; this.float(e.x - 60, e.y - 110, '-' + e.n, { icon: 'broken', color: '#ffb3a0', life: 1.6 }); break;
            case 'nap': this.pop({ k: 'icon', icon: 'moon', x: e.x, y: e.y - 90, vy: -40, size: 50, life: 0.8 }); break;
            case 'trick': {
                const col = { heal: '255,190,235', bubble: '150,220,255', charge: '255,210,120', summon: '190,150,255', yawn: '150,140,230' }[e.trick];
                this.pop({ k: 'ring', x: e.x, y: e.y - 40, r: { heal: 320, bubble: 200, yawn: 330 }[e.trick] || 120, color: col, life: 0.9 });
                this.float(e.x, e.y - 210, { heal: 'Chin up, darlings!', bubble: 'Bubbles!', charge: 'CHARGE!', summon: 'Here, kitties!', yawn: 'Yaaawn…' }[e.trick], { color: '#fff', life: 1.6 });
                break;
            }
            case 'ability':
                if (e.id === 'pie') {
                    const r = ABILITIES.pie.radius;
                    for (let i = 0; i < 16; i++) { const a = i * 2.4, q = r * Math.sqrt((i + 0.5) / 16); this.pop({ k: 'drop', x: e.x + Math.cos(a) * q, y: e.y + Math.sin(a) * q * 0.75, life: 0.36, delay: i * 0.018 }); }
                    this.pop({ k: 'ring', x: e.x, y: e.y, r, color: '170,110,220', life: 0.8, delay: 0.3 });
                } else if (e.id === 'lull') for (let i = 0; i < 18; i++) this.pop({ k: 'icon', icon: i % 3 ? 'note' : 'moon', x: 80 + i * 88, y: 1150 - (i % 4) * 90, vy: -380, vx: Math.sin(i) * 50, size: 60, life: 2, delay: (i % 5) * 0.12 });
                else for (const t of G.towers) { const p = padOf(G, t); this.pop({ k: 'ring', x: p[0], y: p[1] - 40, r: 110, color: '255,180,90', life: 0.6 }); }
                break;
            case 'place': case 'train': { const t = G.towers.find((o) => o.id === e.tower); if (t && onRoad) { const p = padOf(G, t); for (let i = 0; i < (e.type === 'train' ? 9 : 5); i++) this.pop({ k: 'icon', icon: e.type === 'train' ? 'star' : 'puff', x: p[0], y: p[1] - 50, vx: Math.cos(i * 1.3) * 130, vy: Math.sin(i * 1.3) * 90 - 40, size: 44, life: 0.7 }); } break; }
            case 'built': { const s = SPOTS[e.b]; for (let i = 0; i < 10; i++) this.pop({ k: 'icon', icon: i % 3 ? 'puff' : 'star', x: s[0], y: s[1] - 40, vx: Math.cos(i * 0.63) * 190, vy: Math.sin(i * 0.63) * 110 - 40, size: 60, life: 0.9, v: true }); this.bounce = { b: e.b, t: 0.5 }; break; }
            case 'deco': { const s = DECO_AT[e.id]; for (let i = 0; i < 8; i++) this.pop({ k: 'icon', icon: 'heart', x: s[0], y: s[1] - 50, vx: Math.cos(i * 0.8) * 130, vy: Math.sin(i * 0.8) * 100 - 50, size: 40, life: 0.9, v: true }); break; }
            case 'made': { const f = this.folk.get(e.gob); if (f && !onRoad) this.float(f.x, f.y - 110, '+' + (e.n < 10 ? Math.round(e.n * 10) / 10 : Math.round(e.n)), { icon: e.res, v: true, life: 1.1 }); break; }
            case 'goblinup': { const f = this.folk.get(e.gob); if (f && !onRoad) this.pop({ k: 'icon', icon: 'star', x: f.x, y: f.y - 120, vy: -60, size: 50, life: 0.9, v: true }); break; }
            case 'season': this.pose.clear(); this.preload(G); break;
        }
    }

    // ------------------------------------------------------------------ a frame
    /** ui: { scene, pad, tower, placing, aim, b } — what is selected. */
    frame(G, dt, time, ui, raiding) {
        this.resize();
        if (ui.scene !== this.scene) { this.scene = ui.scene; this.bg = null; this.fade = 1; this.bits.length = 0; this.fx = this.fx.filter((f) => !!f.v === (ui.scene === 'village')); this.floats = this.floats.filter((f) => !!f.v === (ui.scene === 'village')); }
        const c = this.ctx, s = G.R ? G.R.season : seasonOf(G.cleared), rd = this.scene === 'road';
        this.time = time;
        this.dusk = clamp(this.dusk + (raiding ? 1 : -1) * dt * 0.7, 0, 1);
        this.shake = Math.max(0, this.shake - dt);
        c.setTransform(1, 0, 0, 1, 0, 0);
        this._bg(rd ? `map/road${s}` : `map/village${s < 2 ? 0 : s}`, rd ? ['#93b35c', '#a9ba57', '#b98a48', '#dfe7ee'][s] : '#8ea456');
        const jx = this.shake ? Math.sin(time * 70) * this.shake * 14 : 0;
        c.setTransform(this.dpr * this.scale, 0, 0, this.dpr * this.scale, (this.ox + jx * this.scale) * this.dpr, this.oy * this.dpr);
        if (this.dusk > 0.01) {                 // dusk tints the painting (multiply keeps its colours), and every lantern warms a patch of it
            const q = this.dusk * (rd ? 1 : 0.8), m = (v) => Math.round(255 + (v - 255) * q);
            c.globalCompositeOperation = 'multiply'; c.fillStyle = `rgb(${m(180)},${m(178)},${m(222)})`; c.fillRect(-this.ox * this.px - 40, -this.oy * this.px, this.w * this.px + 80, this.h * this.px);
            c.globalCompositeOperation = 'lighter'; c.globalAlpha = this.dusk * 0.6;
            const at = rd ? [...G.towers.map((t) => [...padOf(G, t), 150]), [1540, posAt(s, road(s).len - 120).y - 60, 260]] : Object.entries(SPOTS).filter(([k]) => G.b[k]).map(([, p]) => [p[0], p[1] - 60, 190]);
            for (const [x, y, r] of at) c.drawImage(this.glow, x - r, y - r, r * 2, r * 2);
            c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
        }
        if (rd) this._road(G, dt, time, ui, s); else this._village(G, dt, time, ui, s);
        this._effects(dt);
        this._weather(dt, time, s);
        if (this.fade > 0) { this.fade -= dt * 4; c.setTransform(this.dpr, 0, 0, this.dpr, 0, 0); c.fillStyle = `rgba(36,24,30,${clamp(this.fade, 0, 1)})`; c.fillRect(0, 0, this.w, this.h); }
    }
    /** The painting, scaled once and kept. Behind it the same painting, dim, fills any spare width or height. */
    _bg(name, fill) {
        const c = this.ctx, i = this.img(name), W = this.canvas.width, H = this.canvas.height;
        if (!i) { c.fillStyle = fill; c.fillRect(0, 0, W, H); if (this.scene === 'road') this._plainRoad(); return; }
        if (!this.bg || this.bg.name !== name) {
            const b = this.bg = document.createElement('canvas'); b.name = name; b.width = W; b.height = H;
            const x = b.getContext('2d'); x.imageSmoothingQuality = 'high';
            const k = Math.max(W / 1600, H / 1200) * 1.05; x.drawImage(i, (W - 1600 * k) / 2, (H - 1200 * k) / 2, 1600 * k, 1200 * k);
            x.fillStyle = 'rgba(40,30,34,.55)'; x.fillRect(0, 0, W, H);
            const d = this.dpr, w = WORLD.w * this.scale * d, h = WORLD.h * this.scale * d;
            x.shadowColor = 'rgba(20,12,16,.6)'; x.shadowBlur = 24 * d; x.drawImage(i, this.ox * d, this.oy * d, w, h);
        }
        c.drawImage(this.bg, 0, 0);
    }
    _plainRoad() {
        const c = this.ctx, d = this.dpr * this.scale; c.save(); c.setTransform(d, 0, 0, d, this.ox * this.dpr, this.oy * this.dpr);
        c.strokeStyle = '#d9b87c'; c.lineWidth = 96; c.lineJoin = 'round'; c.beginPath();
        for (const p of road(this.season || 0).pts) c.lineTo(p[0], p[1]); c.stroke(); c.restore();
    }

    // ------------------------------------------------------------------ the road
    _road(G, dt, time, ui, s) {
        const c = this.ctx, pads = MAPS[s].pads, R = G.R, list = [];
        this.season = s;
        const on = new Map(G.towers.map((t) => [t.pad, t]));
        const sel = ui.tower ? G.towers.find((t) => t.id === ui.tower) : null;
        // how far the chosen defender can reach
        const kind = sel ? sel.kind : ui.placing, at = sel ? pads[sel.pad] : ui.pad !== null && ui.pad !== undefined ? pads[ui.pad] : null;
        if (kind && at) {
            const r = sel ? towerStats(G, sel).range : towerStats(G, { kind, lvl: 1, pad: ui.pad, mastery: null, nap: 0 }).range;
            c.fillStyle = 'rgba(255,244,200,.16)'; c.strokeStyle = 'rgba(255,248,215,.85)'; c.lineWidth = Math.max(4, 1.6 * this.px); c.setLineDash([22, 14]); c.lineDashOffset = -time * 20;
            c.beginPath(); c.arc(at[0], at[1], r, 0, TAU); c.fill(); c.stroke(); c.setLineDash([]);
        }
        pads.forEach((p, i) => list.push([p[1], () => this._pad(G, p, i, on.get(i), ui, time, dt)]));
        const end = posAt(s, road(s).len - 130);
        list.push([end.y + 48, () => this.spr(G.friends.includes('knight') ? 'build/gate2' : 'build/gate', 1520, end.y + 56, 0.78)]);
        if (R) for (const f of R.foes) list.push([f.y, () => this._foe(R, f, dt, time)]);
        for (const l of this.leavers) { l.t += dt; list.push([l.y, () => this._leaver(l)]); }
        this.leavers = this.leavers.filter((l) => l.t < l.life);
        list.sort((a, b) => a[0] - b[0]);
        for (const [, f] of list) f();
        if (R) for (const h of R.shots) {
            const [ic, k, arc] = SHOT[h.kind] || SHOT.turnip, p = clamp(h.p, 0, 1);
            this.icon(ic, h.x, h.y - Math.sin(p * Math.PI) * arc - 20 * p, 100 * k * this.big * (h.crit ? 1.4 : 1), { rot: h.kind === 'bees' || h.kind === 'frog' ? 0 : time * 9, flip: h.tx < h.sx });
        }
        if (ui.aim) {                           // where the pies will land
            const a = ui.aim, r = ABILITIES.pie.radius;
            c.fillStyle = 'rgba(170,90,220,.18)'; c.strokeStyle = 'rgba(240,200,255,.95)'; c.lineWidth = Math.max(5, 2 * this.px); c.setLineDash([20, 12]); c.lineDashOffset = -time * 40;
            c.beginPath(); c.arc(a.x, a.y, r, 0, TAU); c.fill(); c.stroke(); c.setLineDash([]);
            this.icon('pie', a.x, a.y, 70);
        }
    }
    _pad(G, p, i, t, ui, time, dt) {
        const c = this.ctx, s = this.season, sel = t ? ui.tower === t.id : ui.pad === i, k = 0.5;
        const want = (ui.placing && !t) || (ui.moving && !(t && t.id === ui.moving));
        if (sel || want) {
            c.strokeStyle = sel ? '#fff3b8' : `rgba(255,240,170,${0.55 + 0.35 * Math.sin(time * 5 + i)})`; c.lineWidth = Math.max(6, 2.5 * this.px);
            c.beginPath(); c.ellipse(p[0], p[1] - 4, 82, 48, 0, 0, TAU); c.stroke();
        }
        this.shadow(p[0], p[1] + 14, 66, 0.22);
        this.spr(`deco/pad${s}`, p[0], p[1] + 32, k);
        if (!t) {
            if (!G.R || ui.placing) { c.globalAlpha = want || sel ? 1 : 0.75; this.text('+', p[0], p[1] - 18, 52, '#fff6d8', { min: 17 }); c.globalAlpha = 1; }
            return;
        }
        let po = this.pose.get(t.id) || 0;
        if (po > 0) this.pose.set(t.id, po - dt);
        const busy = po > 0 || (t.kind === 'drum' && G.R && Math.sin(time * 8) > 0), kk = 0.62 * this.big * (t.lvl >= 4 ? 1.08 : 1);
        const br = Math.sin(time * 2.4 + i) * 0.015, y = p[1] - 22;
        if (t.lvl >= 4) { c.globalCompositeOperation = 'lighter'; c.globalAlpha = 0.5 + 0.15 * Math.sin(time * 3 + i); c.drawImage(this.glow, p[0] - 110, y - 160, 220, 220); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; }
        // face the nearest raider
        let flip = p[0] > 1100;
        if (G.R?.foes.length) { let bd = 420; for (const f of G.R.foes) { const d = Math.hypot(f.x - p[0], f.y - p[1]); if (d < bd) { bd = d; flip = f.x < p[0]; } } }
        const h = this.spr(`tower/${t.kind}${busy ? 1 : 0}`, p[0], y, kk, { flip, sy: 1 + br + (busy ? 0.03 : 0), sx: 1 - br, rot: t.nap > 0 ? 0.16 : 0 });
        if (t.nap > 0) this.icon('moon', p[0] + 45, y - h, 50);
        if (G.R?.rally > 0) this.icon('drum', p[0] - 50, y - h + 10 + Math.sin(time * 14) * 6, 34);
        // stars for the first three levels, then a number
        const n = Math.min(3, t.lvl), z = Math.max(24, 8.5 * this.px);
        if (t.lvl < 4) for (let j = 0; j < n; j++) this.icon('star', p[0] + (j - (n - 1) / 2) * z, p[1] + 28, z);
        else { this.icon('star', p[0] - z * 0.6, p[1] + 28, z * 1.35); this.text(String(t.lvl), p[0] + z * 0.6, p[1] + 30, 30, '#ffe9a0'); }
    }
    _foe(R, f, dt, time) {
        const c = this.ctx, F = FOES[f.kind], name = 'foe/' + (F.art || f.kind), m = SPR[name];
        if (!m) return;
        const k = (F.size * (F.boss ? 1 : this.big)) / Math.max(m[1], m[0] * 0.85), still = f.nap > 0;
        const ahead = posAt(R.season, f.d + 24), flip = ahead.x < f.x - f.lane * 0 - 1.5;
        if (Math.abs(ahead.x - posAt(R.season, f.d).x) > 3) f.flipV = flip;       // keep facing the same way on the steep bits
        const w = time * (F.fly ? 5 : 3 + F.speed * 0.07) + f.id, slimy = F.art === 'slime' || f.kind === 'slime';
        const hop = still || F.fly ? 0 : Math.abs(Math.sin(w)) * (slimy ? 16 : 9), lift = F.fly ? 46 + Math.sin(w) * 9 : hop;
        let sx = 1, sy = 1;
        if (slimy && !still) { sy = 0.86 + Math.abs(Math.sin(w)) * 0.24; sx = 2 - sy; }
        const hit = this.landed.get(f.id) || 0;
        if (hit > 0) { this.landed.set(f.id, hit - dt); sx *= 1.1; sy *= 0.9; }
        this.shadow(f.x, f.y + 4, F.size * 0.34, F.fly ? 0.15 : 0.25);
        if (f.slowT > 0) { c.fillStyle = 'rgba(112,76,48,.6)'; c.beginPath(); c.ellipse(f.x, f.y + 4, F.size * 0.42, F.size * 0.16, 0, 0, TAU); c.fill(); }
        const h = this.spr(name, f.x, f.y + 6 - lift, k, { flip: !!f.flipV, rot: still ? 0.22 : Math.sin(w) * 0.05, sx, sy, alpha: f.kind === 'ghost' ? 0.86 : 1, fill: '#c98f5a' });
        const top = f.y - lift - h;
        if (f.shield > 0) { c.strokeStyle = 'rgba(190,235,255,.95)'; c.fillStyle = 'rgba(170,220,255,.22)'; c.lineWidth = 5; c.beginPath(); c.arc(f.x, f.y - lift - h / 2, h * 0.62, 0, TAU); c.fill(); c.stroke(); }
        if (f.stingT > 0) for (let i = 0; i < 2; i++) { const a = time * 6 + i * Math.PI; this.icon('bee', f.x + Math.cos(a) * F.size * 0.4, f.y - lift - h * 0.6 + Math.sin(a) * 16, 30, { flip: Math.sin(a) > 0 }); }
        if (still) this.icon('moon', f.x + F.size * 0.3, top + 6 + Math.sin(time * 3) * 4, 46);
        if (f.hp < f.max || F.boss) {
            const bw = F.boss ? 170 : Math.max(58, 17 * this.px), bh = Math.max(F.boss ? 16 : 10, 3.5 * this.px), q = clamp(f.hp / f.max, 0, 1), bx = f.x - bw / 2, by = top - bh - 6;
            c.fillStyle = 'rgba(48,28,24,.85)'; c.beginPath(); c.roundRect(bx - 3, by - 3, bw + 6, bh + 6, bh); c.fill();
            c.fillStyle = q > 0.5 ? '#ff8f6b' : q > 0.22 ? '#ffc65c' : '#a6e07a'; c.beginPath(); c.roundRect(bx, by, Math.max(bh, bw * q), bh, bh / 2); c.fill();
        }
    }
    /** Somebody cheered up: a hop, a wave, and off home the way they came. */
    _leaver(l) {
        const F = FOES[l.kind], name = 'foe/' + (F.art || l.kind), m = SPR[name]; if (!m) return;
        const p = l.t / l.life, k = (F.size * (F.boss ? 1 : this.big)) / Math.max(m[1], m[0] * 0.85), away = Math.max(0, p - 0.3) * 150;
        this.spr(name, l.x - away, l.y + 6 - Math.abs(Math.sin(p * 13)) * 34, k, { flip: p > 0.3, alpha: clamp((1 - p) * 2.2, 0, 1), rot: Math.sin(p * 20) * 0.1 });
    }

    // ------------------------------------------------------------------ the village
    _village(G, dt, time, ui) {
        const c = this.ctx, list = [];
        const open = (k) => G.cleared >= BUILDINGS[k].open;
        for (const [k, [x, y, z]] of Object.entries(SPOTS)) {
            const lv = G.b[k];
            if (!lv && !open(k)) continue;
            list.push([y, () => {
                const sel = ui.b === k;
                if (sel) { c.strokeStyle = '#fff3b8'; c.lineWidth = Math.max(6, 2.5 * this.px); c.beginPath(); c.ellipse(x, y - 34, 128 * z * 1.35, 60 * z * 1.35, 0, 0, TAU); c.stroke(); }
                let b = 1;
                if (this.bounce?.b === k) { this.bounce.t -= dt; b = 1 + Math.sin(this.bounce.t * 22) * 0.12 * Math.max(0, this.bounce.t * 2); if (this.bounce.t <= 0) this.bounce = null; }
                const h = lv ? this.spr(`build/${k}${lv >= 5 ? 2 : 1}`, x, y + 20, z * (lv >= 5 ? 0.98 : 0.94) * (1 + Math.min(4, lv > 4 ? lv - 5 : lv - 1) * 0.03), { sy: b, sx: 2 - b }) : this.spr('build/plot', x, y + 10, z * 0.75);
                if (lv && (k === 'hearth' || k === 'bakery') && Math.random() < dt * 1.6) this.pop({ k: 'icon', icon: 'puff', x: x + (k === 'hearth' ? 0 : 20), y: y - h + 10, vy: -46, vx: 12, size: 44, life: 2, alpha: 0.5, v: true });
                if (lv) { const w = Math.max(48, 17 * this.px), hh = Math.max(34, 13 * this.px); c.fillStyle = 'rgba(70,42,28,.88)'; c.beginPath(); c.roundRect(x - w / 2, y + 14, w, hh, hh / 2); c.fill(); this.text(String(lv), x, y + 14 + hh / 2 + 1, 28, '#ffe9b8', { min: 11, stroke: 'rgba(0,0,0,0)' }); }
                if (buildBlock(G, k) === null) this.icon('hammer', x + 66 * z * 1.3, y - h * 0.86 + Math.sin(time * 4 + x) * 6, Math.max(46, 17 * this.px));
            }]);
        }
        for (const d of G.decos) { const [x, y, z] = DECO_AT[d]; list.push([y, () => { this.shadow(x, y, 60 * z, 0.15); this.spr('deco/' + d, x, y + 8, z); }]); }
        for (const f of G.friends) { const [x, y, z, dir] = FRIEND_AT[f]; list.push([y, () => { this.shadow(x, y + 4, 60, 0.25); this.spr('foe/' + f, x, y + 8, z * (f === 'dragon' ? 1.15 : 1), { flip: dir < 0, sy: 1 + Math.sin(time * 1.6 + x) * 0.018 }); if (Math.sin(time * 0.5 + x) > 0.93) this.icon('heart', x, y - 190 * z * 2, 40); }]); }
        list.push([GATE_AT[1], () => this.spr('build/gate', GATE_AT[0], GATE_AT[1] + 18, 0.62)]);
        // whoever is waiting at the gate
        G.offers.forEach((o, i) => { if (o) list.push([1150 + i, () => { const x = GATE_AT[0] + [-150, 135, 215][i], y = 1152 + (i % 2) * 14; this.shadow(x, y, 26); this.spr(`worker/${o.kind}0`, x, y + 4, 0.48 * this.big, { flip: i > 0, sy: 1 + Math.sin(time * 2 + i * 2) * 0.02 }); }]); });
        const live = new Set();
        const idx = {};
        for (const g of G.gob) {
            live.add(g.id);
            const at = JOBS[g.kind].at, n = (idx[at] = (idx[at] || 0) + 1) - 1;
            const f = this._walk(g, at, n, dt);
            list.push([f.y, () => {
                const walking = f.mode !== 'work' && f.move, w = time * 9 + g.id;
                this.shadow(f.x, f.y + 2, 26);
                this.spr(`worker/${g.kind}${f.mode === 'work' && !f.move ? 1 : 0}`, f.x, f.y + 5 - (walking ? Math.abs(Math.sin(w)) * 7 : 0), 0.5 * this.big * (g.legend ? 1.12 : 1),
                    { flip: f.flip, rot: walking ? Math.sin(w) * 0.06 : 0, sy: f.mode === 'work' && !f.move ? 1 + Math.sin(time * 6 + g.id) * 0.03 : 1 });
                if (f.mode === 'carry' && f.move) { const r = Object.keys(JOBS[g.kind].out)[0]; if (r) this.icon(r, f.x + (f.flip ? -20 : 20), f.y - 40, 34); }
                if (g.state === 'wait' && f.mode === 'idle') { const need = Object.keys(JOBS[g.kind].in || {}).find((r) => G.res[r] < JOBS[g.kind].in[r]); if (need) { c.fillStyle = 'rgba(255,250,235,.94)'; c.beginPath(); c.arc(f.x, f.y - 128, 27, 0, TAU); c.fill(); this.icon(need, f.x, f.y - 128, 36, { alpha: 0.55 + 0.4 * Math.sin(time * 4) }); } }
                else if (g.state === 'room' && f.mode === 'idle' && Math.sin(time * 0.8 + g.id) > 0.3) this.icon('tea', f.x + 26, f.y - 60, 30);
            }]);
        }
        for (const id of this.folk.keys()) if (!live.has(id)) this.folk.delete(id);
        list.sort((a, b) => a[0] - b[0]);
        for (const [, f] of list) f();
    }
    /** A goblin's day: work at the building, carry something to the hearth, stroll back. Only for show; the sim does the counting. */
    _walk(g, at, n, dt) {
        const s = SPOTS[at], side = n % 2 ? 1 : -1, wx = s[0] + side * (62 + (n >> 1) * 46), wy = s[1] + 34 + (n % 3) * 12;
        const h = (k) => { const v = Math.sin(g.id * 12.9 + k * 78.2) * 43758.5; return v - Math.floor(v); };
        let f = this.folk.get(g.id);
        if (!f) { f = { x: wx, y: wy, tx: wx, ty: wy, mode: 'back', t: 0, n: 0, flip: false }; this.folk.set(g.id, f); }
        const works = g.state === 'work' || g.state === 'full';
        if (!works && f.mode !== 'idle') { f.mode = 'idle'; f.tx = 640 + h(2) * 330; f.ty = 690 + h(3) * 90; }
        if (works && f.mode === 'idle') { f.mode = 'back'; f.tx = wx; f.ty = wy; }
        const dx = f.tx - f.x, dy = f.ty - f.y, d = Math.hypot(dx, dy);
        f.move = d > 4;
        if (f.move) { const v = Math.min(d, 95 * dt); f.x += (dx / d) * v; f.y += (dy / d) * v; if (Math.abs(dx) > 6) f.flip = dx < 0; } else {
            f.t -= dt;
            if (f.mode === 'back') { f.mode = 'work'; f.t = 9 + h(f.n) * 9; f.flip = side > 0; }
            else if (f.mode === 'work' && f.t <= 0) { f.mode = 'carry'; f.n++; f.tx = 730 + h(f.n + 5) * 160; f.ty = 650 + h(f.n + 9) * 70; }
            else if (f.mode === 'carry') { f.mode = 'back'; f.tx = wx; f.ty = wy; }
        }
        return f;
    }

    // ------------------------------------------------------------------ effects and weather
    _effects(dt) {
        const c = this.ctx, vil = this.scene === 'village';
        for (const f of this.fx) {
            if (f.delay > 0) { f.delay -= dt; continue; }
            f.t += dt;
            if (!!f.v !== vil) continue;
            const p = f.t / f.life;
            if (p >= 1) continue;
            if (f.vx) f.x += f.vx * dt; if (f.vy) f.y += f.vy * dt;
            if (f.k === 'icon') this.icon(f.icon, f.x, f.y, f.size * (0.6 + 0.4 * Math.min(1, p * 6)), { alpha: (f.alpha || 1) * Math.min(1, (1 - p) * 2), sy: f.flat ? 0.62 : 1 });
            else if (f.k === 'ring') { c.strokeStyle = `rgba(${f.color},${1 - p})`; c.lineWidth = 9 * (1 - p) + 2; c.beginPath(); c.ellipse(f.x, f.y, f.r * (0.3 + 0.7 * Math.sqrt(p)), f.r * (0.3 + 0.7 * Math.sqrt(p)) * 0.8, 0, 0, TAU); if (f.fill) { c.fillStyle = `rgba(${f.color},${0.5 * (1 - p)})`; c.fill(); } c.stroke(); }
            else if (f.k === 'drop') { this.icon('piefly', f.x - (1 - p) * 120, f.y - (1 - p) * 620, 66, { rot: p * 5 }); if (p > 0.9 && !f.done) { f.done = true; this.pop({ k: 'icon', icon: 'splat', x: f.x, y: f.y, size: 100, life: 0.8, flat: true }); } }
            else if (f.k === 'zap') {
                for (const [w, col] of [[14, `rgba(190,150,255,${0.5 * (1 - p)})`], [5, `rgba(255,250,210,${1 - p})`]]) {
                    c.strokeStyle = col; c.lineWidth = w; c.lineJoin = 'round'; c.beginPath();
                    f.pts.forEach(([x, y], i) => { if (!i) { c.moveTo(x, y); return; } const [a, b] = f.pts[i - 1]; for (let j = 1; j < 5; j++) c.lineTo(a + ((x - a) * j) / 5 + (Math.random() - 0.5) * 34, b + ((y - b) * j) / 5 + (Math.random() - 0.5) * 34); c.lineTo(x, y); }); c.stroke();
                }
            }
        }
        this.fx = this.fx.filter((f) => f.t < f.life);
        for (const f of this.floats) {
            f.t += dt;
            if (!!f.v !== vil) continue;
            const p = f.t / f.life, y = f.y - 70 * Math.sqrt(p), z = Math.max(36, 13 * this.px);
            c.globalAlpha = clamp((1 - p) * 2.5, 0, 1);
            const lim = clamp(f.x, 90, 1510), yy = Math.max(30, y);
            if (f.icon) { this.icon(f.icon, lim - z * 0.75, yy, z * 1.1); this.text(f.text, lim + z * 0.35, yy + 2, z, f.color || '#fff'); } else this.text(f.text, lim, yy, z, f.color || '#fff');
            c.globalAlpha = 1;
        }
        this.floats = this.floats.filter((f) => f.t < f.life);
    }
    _weather(dt, time, s) {
        const c = this.ctx, want = this.calm ? 6 : [22, 20, 24, 60][s];
        while (this.bits.length < want) this.bits.push({ x: Math.random() * 1700, y: Math.random() * 1200, v: 0.6 + Math.random() * 0.8, a: Math.random() * TAU });
        for (const b of this.bits) {
            b.a += dt * b.v * 2;
            if (s === 1) {                      // fireflies wander and blink
                b.x += Math.cos(b.a * 0.4) * 24 * dt; b.y += Math.sin(b.a * 0.6) * 20 * dt;
                c.globalAlpha = clamp(0.35 + 0.65 * Math.sin(b.a), 0, 1) * (0.5 + this.dusk * 0.5); c.drawImage(this.glow, b.x - 22, b.y - 22, 44, 44); c.globalAlpha = 1;
            } else {
                b.y += (s === 3 ? 62 : 46) * b.v * dt; b.x -= (s === 3 ? 14 : 34) * dt + Math.sin(b.a) * 0.6;
                c.save(); c.translate(b.x, b.y); c.rotate(b.a);
                c.fillStyle = s === 0 ? 'rgba(255,205,220,.9)' : s === 2 ? ['#d9772f', '#c9542c', '#e0a43a'][Math.floor(b.v * 7) % 3] : 'rgba(255,255,255,.9)';
                c.beginPath(); if (s === 3) c.arc(0, 0, 3 + b.v * 3, 0, TAU); else c.ellipse(0, 0, 9 * b.v + 3, 5 * Math.abs(Math.cos(b.a)) + 2, 0, 0, TAU); c.fill(); c.restore();
            }
            if (b.y > 1210) { b.y = -10; b.x = Math.random() * 1700; } if (b.x < -20) b.x = 1620; if (b.x > 1720) b.x = 0; if (b.y < -20) b.y = 1200;
        }
    }
    reset() { this.fx.length = 0; this.floats.length = 0; this.leavers.length = 0; this.folk.clear(); this.pose.clear(); this.landed.clear(); }
}

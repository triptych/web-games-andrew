// The theatre: a lacquered frame, a painted backdrop, puppets on rods and strings, and a director who plays the battle's
// events one after another. Reads the simulation, never changes it. `vm` is what the audience has seen so far; the DOM
// follows vm, so a number never drops before the blow lands.
import { Puppet, loadPuppet, prop } from './puppet.js';
import { signature, foeWay } from './props.js';
import { EL, CHARACTERS } from '../sim/data/elements.js';
import { FOES } from '../sim/data/foes.js';
import { REALMS } from '../sim/data/base.js';
import { realmOf } from '../sim/stats.js';

const pic = {};
export function image(src) { if (!pic[src]) { const i = pic[src] = new Image(); i.src = src; } return pic[src]; }
const ok = (i) => i && i.complete && i.naturalWidth > 0;
const ease = (k) => k < 0.5 ? 2 * k * k : 1 - (2 - 2 * k) ** 2 / 2, out = (k) => 1 - (1 - k) ** 3, back = (k) => 1 + 2.2 * (k - 1) ** 3 + 1.2 * (k - 1) ** 2;
const AMB = { 1: 'petal', 2: 'leaf', 3: 'spray', 4: 'sand', 5: 'snow', 6: 'spark', 7: 'scrap' };
const SCALE = { kappa: 0.8, kasa: 0.86, wisp: 0.74, jackalope: 0.72, domovoi: 0.76, duende: 0.72, tsuchigumo: 0.72, cusith: 0.7, kitsunebi: 0.62, tikbalang: 1.12, kelpie: 0.86, karkinos: 0.72, ahuizotl: 0.7, siren: 0.95, manticore: 0.84, scorpionman: 0.95, salamander: 0.76, sphinx: 0.98, yeti: 1.05, strix: 0.8, griffin: 0.95, gargoyle: 0.85, dullahan: 1.08, camazotz: 0.98, moth: 0.66, crane: 0.95, nian: 1.12, leshy: 1.5, umibozu: 1.45, ifrit: 1.55, fenrir: 1.15, orochi: 1.5, void1: 1.6, void2: 2.05, killa: 0.95, shiori: 1.02 };
export const heroRef = (G) => { const f = REALMS[realmOf(G)].form; return 'hero-' + (f !== 'god' ? f : G.hero.compassionAll > G.hero.resolveAll ? 'healer' : 'warrior'); };

export class Stage {
    constructor(canvas, { onUnit, onEvent, onLayout }) {
        this.canvas = canvas; this.c = canvas.getContext('2d');
        Object.assign(this, { onUnit, onEvent, onLayout });
        this.t = 0; this.speed = 1; this.calm = false; this.on = false;
        this.queue = []; this.wait = 0; this.tweens = []; this.fx = []; this.nums = []; this.amb = [];
        this.vm = {}; this.order = []; this.curtain = 0; this.quake = 0; this.wash = 0; this.bg = '1'; this.kick = 0;
        for (const s of ['beam', 'post', 'lip', 'curtain']) image(`art/stage/${s}.webp`);
        this.splat = image('art/ui/splat.webp');
        this.G = null; this.W = this.H = 0;
        new ResizeObserver(() => this.resize()).observe(canvas.parentElement);
    }
    get busy() { return this.on && (this.queue.length > 0 || this.wait > 0); }

    resize() {
        const r = this.canvas.parentElement.getBoundingClientRect(), W = Math.round(r.width), H = Math.round(r.height), d = Math.min(2, window.devicePixelRatio || 1);
        if (!W || !H || (W === this.W && H === this.H && d === this.d)) return;
        this.W = W; this.H = H; this.d = d;
        this.canvas.width = W * d; this.canvas.height = H * d; this.canvas.style.width = W + 'px'; this.canvas.style.height = H + 'px';
        this.hB = Math.round(Math.min(W / 8.1, H * 0.17)); this.hL = Math.round(Math.min(W / 13, H * 0.1)); this.floor = H - Math.max(this.hL * 0.92 + H * 0.045, W < 560 ? 65 : H < 300 ? 47 : 60);
        this.frame = null; this.place(true);
    }

    // ------------------------------------------------------------------ who stands where
    place(snap = false) {
        if (!this.order.length) return;
        const { W, H } = this, unitH = Math.min(H * 0.46, W * (W < 560 ? 0.4 : 0.3)), P = this.order.filter((u) => this.vm[u].side === 'p'), E = this.order.filter((u) => this.vm[u].side === 'e' && !this.vm[u].out);
        const narrow = W < 560;
        P.forEach((id, i) => {
            const v = this.vm[id], n = P.length;
            const x = n === 1 ? 0.24 : n === 2 ? [0.32, 0.14][i] : (narrow ? [0.38, 0.12, 0.25] : [0.36, 0.13, 0.245])[i], y = 0;
            this.set(v, W * x, this.floor - (narrow && i ? H * 0.03 : 0), unitH * (SCALE[v.ref] || 1) * (narrow && i ? 0.94 : 1), snap);
        });
        const big = E.some((id) => this.vm[id].boss), n = E.length;
        E.forEach((id, i) => {
            const v = this.vm[id];
            let x = n === 1 ? (big ? 0.74 : 0.72) : n === 2 ? (big ? [0.8, 0.59][i] : [0.65, 0.86][i]) : (narrow ? [0.62, 0.76, 0.9] : [0.61, 0.75, 0.89])[i];
            if (big && v.boss) x = n > 1 ? 0.8 : 0.74;
            if (big && n === 3) x = v.boss ? 0.76 : E.filter((o) => !this.vm[o].boss).indexOf(id) ? (narrow ? 0.915 : 0.905) : (narrow ? 0.605 : 0.615);          // a lord between his two hounds
            const y = 0;
            let h = unitH * (SCALE[v.ref] || 1);
            const maxH = this.floor - this.hB * 0.8; if (h > maxH) h = maxH;
            const art = v.pup.art, maxW = v.boss ? W * (narrow ? 0.56 : 0.44) : W * (n === 1 ? 0.36 : narrow ? 0.29 : n === 2 ? 0.25 : 0.19); if (h * art.w / art.h > maxW) h = maxW * art.h / art.w;
            this.set(v, W * x, this.floor + y * H + (v.ref === 'void2' ? H * 0.04 : 0), h, snap);
        });
        this.gap = { p: P.length > 1 ? W * (P.length === 2 ? 0.18 : narrow ? 0.125 : 0.115) : 190, e: n > 1 ? W * (n === 2 ? 0.21 : 0.14) : 190 };
        this.onLayout?.();
    }
    set(v, x, y, h, snap) { const p = v.pup; p.h = h; if (snap) { p.x = x; p.y = y; } else { this.tween(p, { x, y }, 420); } v.home = { x, y, h }; }
    tween(o, to, ms, { fn = ease, delay = 0, done = null } = {}) { this.tweens = this.tweens.filter((w) => !(w.o === o && Object.keys(to).some((k) => k in w.to) && !delay)); this.tweens.push({ o, to, from: null, ms: Math.max(1, ms), t: -delay, fn, done }); }

    begin(G, evs) {
        this.G = G; const B = G.B; this.vm = {}; this.order = []; this.tweens = []; this.fx = []; this.nums = []; this.bg = B.bg; this.wash = 0; this.wait = 0; this.on = true;
        for (const u of B.units) { if (evs.some((e) => e.type === 'summon' && e.uid === u.uid)) continue; this.add(u); }
        for (const e of evs) if (e.type === 'hurt') this.vm[e.uid].hp += e.v - (e.ab || 0);
        this.amb = Array.from({ length: this.calm ? 10 : 34 }, () => this.mote(true));
        image(`art/bg/${B.bg}.webp`);
        this.resize(); this.place(true);
        for (const id of this.order) { const v = this.vm[id], p = v.pup, s = v.side === 'p' ? -1 : 1; p.dx = s * this.W * 0.5; p.rot = s * 0.12; if (v.boss) this.entrance(v, true); }
        this.flats = 0; prop('flat' + (B.bg === '7' ? 7 : B.bg)); for (const v of Object.values(this.vm)) if (v.ref === 'umibozu') prop('armink'); else if (v.ref === 'ifrit') prop('armred'); prop('cranes');
        this.curtain = 0;
    }
    add(u) {
        const ref = u.ref === 'hero' ? heroRef(this.G) : u.ref, pup = new Puppet(ref, u.side);
        pup.strings = u.strings ?? 0;
        this.vm[u.uid] = { uid: u.uid, side: u.side, ref: u.ref, name: u.name, el: u.el, hp: u.hp, maxhp: u.maxhp, shield: u.shield, strings: u.strings ?? 0, maxStrings: u.maxStrings ?? 0, st: {}, boss: u.boss, elite: u.elite, alive: true, down: false, pup, lvl: u.lvl };
        this.order.push(u.uid);
        return this.vm[u.uid];
    }
    /** Every lord comes on in its own way. */
    entrance(v, set) {
        const p = v.pup, { W, H } = this, T = (o, ms, fn = out, delay = 700) => this.tween(p, o, ms, { fn, delay });
        if (set) Object.assign(p, { dx: 0, dy: 0, rot: 0 }, { nian: { dx: W * 0.42, dy: -H * 0.5, rot: -0.35 }, leshy: { dy: p.h * 1.1 || H }, umibozu: { dy: p.h * 1.05 || H }, ifrit: { sx: 0.05, dy: p.h * 0.3 || 90, alpha: 0 }, fenrir: { dx: W * 0.7 }, orochi: { dx: W * 0.55 }, void1: { alpha: 0 }, void2: { dy: -H * 0.8, alpha: 0 } }[v.ref] || { dx: W * 0.5 });
        else {
            if (v.ref === 'nian') { T({ dx: 0, dy: 0, rot: 0 }, 620, (k) => k * k); this.later(1330, () => { this.quake = 1.1; this.dust(p); this.burst(p, 'fire', 30); this.tween(p, { bend: 0.4, nod: 0.5 }, 160, { done: () => this.tween(p, { bend: 0, nod: 0 }, 500) }); }); }
            else if (v.ref === 'fenrir') { T({ dx: -W * 0.05 }, 520); this.later(1230, () => { this.dust(p); this.tween(p, { dx: 0, nod: -0.5 }, 380, { done: () => this.tween(p, { nod: 0 }, 700) }); }); }
            else if (v.ref === 'ifrit') { T({ sx: 1, dy: 0, alpha: 1 }, 900, back); this.later(900, () => { this.burst(p, 'fire', 40); this.quake = 0.8; }); }
            else if (v.ref === 'umibozu') { T({ dy: 0 }, 1500, ease); this.later(900, () => signature(this, 'wavebehind', { from: p, ts: [p] })); }
            else if (v.ref === 'leshy') { T({ dy: 0 }, 1400, ease); this.later(800, () => { this.quake = 0.6; this.dust(p); }); }
            else if (v.ref === 'orochi') { T({ dx: 0 }, 1300, ease); }
            else if (v.ref === 'void1') { T({ alpha: 1 }, 1500, ease); }
            else if (v.ref === 'void2') { T({ dy: 0, alpha: 1 }, 1700, ease, 300); }
            else T({ dx: 0 }, 700);
            this.fx.push({ k: 'lord', text: v.name, t: -1.2, d: 2.4 });
        }
    }
    later(ms, fn) { this.tweens.push({ o: {}, to: {}, from: {}, ms: 1, t: -ms, fn: ease, done: fn }); }
    /** When the queue is empty, what is shown is what is so. */
    sync() {
        const B = this.G?.B; if (!B) return;
        for (const u of B.units) { const v = this.vm[u.uid]; if (!v) continue; v.hp = u.hp; v.shield = u.shield; v.st = { ...u.st }; v.el = u.el; if (u.side === 'e') { v.strings = u.strings; v.maxStrings = u.maxStrings; v.pup.strings = u.collapsed ? 0 : u.strings; v.down = !!u.collapsed; } this.onUnit?.(u.uid); }
    }
    play(evs) { this.queue.push(...evs); }
    end() { this.on = false; this.queue = []; this.wait = 0; }
    skip() { let n = 0; while (this.queue.length && n++ < 500) this.show(this.queue.shift()); this.wait = 0; for (const w of this.tweens) { w.t = w.ms; } this.sync(); }

    // ------------------------------------------------------------------ the director: one event, one gesture; returns ms before the next
    show(e) {
        const v = e.uid && this.vm[e.uid], p = v?.pup, W = this.W, H = this.H;
        this.onEvent?.(e);
        const upd = () => v && this.onUnit?.(v.uid);
        switch (e.type) {
        case 'battle': this.tween(this, { flats: 1 }, 900, { fn: out, delay: 500 }); for (const id of this.order) { const u = this.vm[id]; if (u.boss) { this.entrance(u, false); continue; } this.tween(u.pup, { dx: 0, rot: 0 }, 900, { fn: out, delay: 350 + Math.random() * 200 }); } this.tween(this, { curtain: 1 }, 1100, { fn: ease }); return e.kind === 'boss' ? 3100 : 1350;
        case 'unlesson': return 0;
        case 'round': case 'late': return e.type === 'late' ? 500 : e.n === 1 ? 60 : 260;
        case 'act': {
            const t = e.to && this.vm[e.to]?.pup, foe = this.order.map((i) => this.vm[i]).filter((u) => u.side === 'e' && u.alive).map((u) => u.pup), pals = this.order.map((i) => this.vm[i]).filter((u) => u.side === 'p' && u.alive).map((u) => u.pup);
            this.actor = p; this.actEl = e.el; p.flip = 1;
            const ts = e.target === 'foes' ? foe : e.target === 'allies' ? pals : t ? [t] : [p], sig = signature(this, e.s === 'basic' ? 'basic:' + v.ref : e.s, { from: p, ts, el: e.el, e });
            if (e.duet) { this.quake = 1; const h = this.order.map((i) => this.vm[i]).find((u) => u.ref === 'hero')?.pup; if (h && h !== p) this.swing(h, W * 0.09); }
            if (sig) return sig;
            const goes = e.kind === 'dmg' && e.target === 'foe' && t;
            this.swing(p, goes ? Math.max(0, t.x - p.x - (t.w + p.w) * 0.42) : W * 0.07, goes ? -H * 0.04 : -H * 0.02);
            if (e.kind === 'dmg') this.fx.push({ k: 'slash', el: e.el, from: p, ts, t: -0.24, d: e.duet ? 0.85 : 0.55, big: e.duet || e.target === 'foes', seed: Math.random() * 99 });
            else { p.glow = 1; p.glowCol = EL[e.el]?.color; this.tween(p, { glow: 0 }, 800, { delay: 200 }); this.fx.push({ k: 'ring', x: p.x, y: p.y - p.h * 0.5, el: e.el, t: -0.1, d: 0.7 }); }
            return e.kind === 'dmg' ? 330 : 260;
        }
        case 'hit': {
            if (!v) return 0; v.hp = Math.max(0, v.hp - (e.v - e.ab)); v.shield = Math.max(0, v.shield - e.ab); upd();
            p.flash = 1; this.tween(p, { flash: 0 }, 260); p.shake = 1; this.tween(p, { shake: 0 }, 320); if (!e.dot) this.tween(p, { dx: W * 0.018, rot: 0.1 }, 70, { done: () => this.tween(p, { dx: 0, rot: 0 }, 260) });
            this.burst(p, e.el || 'ink', e.crit || e.char ? 20 : e.dot ? 5 : 11); this.num(p, e.v, e.crit ? 'crit' : e.weak ? 'weak' : e.fed ? 'fed' : 'hit', e.crit ? 'True!' : null);
            if (e.crit) this.quake = Math.max(this.quake, 0.6);
            return e.dot ? 140 : e.char ? 70 : 150;
        }
        case 'miss': this.num(p, 'untouched', 'word'); return 140;
        case 'spill': this.num(p, 'It bows, and spills!', 'word'); this.tween(p, { bend: 1, nod: 0.4 }, 260, { done: () => this.tween(p, { bend: 0, nod: 0 }, 400, { delay: 300 }) }); this.burst(p, 'water', 34); return 720;
        case 'cut': for (let i = 0; i < e.n; i++) p.snaps.push({ t: this.t, x: Math.random() - 0.5 }); v.strings = e.left; p.strings = e.left; upd(); return 110;
        case 'collapse': v.down = true; v.strings = 0; p.strings = 0; upd(); p.gather = 0; p.glow = 0; this.tween(p, { slump: 1, dy: p.h * 0.02, arm: 0, reach: 0 }, 420, { fn: back }); this.num(p, 'Down it goes!', 'low'); this.dust(p); this.quake = Math.max(this.quake, 0.5); return 420;
        case 'getup': v.down = false; { const u = this.G.B?.units.find((x) => x.uid === e.uid); v.strings = v.maxStrings = u?.maxStrings ?? v.maxStrings; } p.strings = v.strings; this.tween(p, { slump: 0, dy: 0 }, 380, { fn: back }); upd(); return 260;
        case 'head': this.num(p, 'One head down', 'word'); return 180;
        case 'flow': if (e.move === 'grow') this.kick = 1; return e.move === 'smudge' || e.move === 'snip' ? 260 : 50;
        case 'character': this.fx.push({ k: 'glyph', el: e.el, t: 0, d: 1.7, seed: Math.random() * 9 }); this.quake = 1; return this.calm ? 900 : 1250;
        case 'heal': if (!v) return 0; v.hp = Math.min(v.maxhp, v.hp + e.v); upd(); if (e.v > 0) { this.num(p, '+' + e.v, 'heal'); this.motes(p, '#5f9a72', e.quiet ? 5 : 12); p.glow = 0.8; p.glowCol = '#bfe3c0'; this.tween(p, { glow: 0 }, 500); } return e.quiet ? 70 : 130;
        case 'shield': v.shield = v.side === 'e' ? e.v : Math.min(v.maxhp, v.shield + e.v); upd(); this.fx.push({ k: 'shield', p, t: 0, d: 0.6 }); return 110;
        case 'status': if (e.on) { v.st[e.st] = { n: 1 }; } else delete v.st[e.st]; upd(); return e.on ? 60 : 0;
        case 'cleanse': for (const k of ['burn', 'weak', 'fray', 'curse', 'blank']) delete v.st[k]; upd(); this.motes(p, '#7fa8d8', 8); return 60;
        case 'brace': this.tween(p, { bend: -0.25, dy: p.h * 0.02 }, 140, { done: () => this.tween(p, { bend: 0, dy: 0 }, 300, { delay: 120 }) }); return 200;
        case 'tea': this.motes(p || Object.values(this.vm)[0].pup, '#d9b45f', 14); return 220;
        case 'release': v.alive = false; v.out = true; upd(); this.fx.push({ k: 'cranes', p, x: p.x, y: p.y - p.h * 0.5, t: 0, d: 1.6 }); p.strings = 0; this.tween(p, { sx: 0.02, dy: -H * 0.1, alpha: 0 }, 620, { fn: ease, delay: 160, done: () => { p.gone = true; } }); this.num(p, 'Set free', 'free'); return 720;
        case 'fall': v.alive = false; v.out = true; v.hp = 0; upd(); p.strings = 0; p.tear = 0.01; this.tween(p, { tear: 1 }, 760, { fn: (k) => k * k, done: () => { p.gone = true; } }); this.burst(p, 'ink', 16); return 460;
        case 'flee': v.alive = false; v.out = true; upd(); this.tween(p, { dx: W * 0.6 }, 600, { done: () => { p.gone = true; } }); return 200;
        case 'kneel': v.alive = false; v.kneel = true; v.hp = 0; v.strings = 0; p.strings = 0; upd(); this.tween(p, { slump: 0.6, grey: 1 }, 900); this.dust(p); this.quake = 1; return 1100;
        case 'rise': v.hp = Math.round(v.maxhp * 0.4); v.st = {}; upd(); this.num(p, 'It gets up again', 'word'); p.flash = 1; this.tween(p, { flash: 0 }, 700); return 520;
        case 'half': this.quake = 0.7; p.flash = 0.8; this.tween(p, { flash: 0 }, 900); this.tween(p, { bend: -0.35 }, 220, { done: () => this.tween(p, { bend: 0 }, 500) }); return 1250;
        case 'say': return 500;
        case 'foesturn': return 220;
        case 'foeact': {
            const t = e.to && this.vm[e.to]?.pup; p.flip = 1; this.num(p, e.name, 'move'); this.actEl = v.el; if (e.k === 'unleash') { p.gather = 0; this.tween(p, { glow: 0 }, 600); }
            const aim = t || this.order.map((i) => this.vm[i]).find((u) => u.side === 'p' && u.alive)?.pup, way = v.boss ? 0 : foeWay(this, v.ref, p, aim, e); if (way) { if (e.k === 'unleash') this.quake = 1; return way; }
            if (['hit', 'unleash', 'all', 'steal'].includes(e.k)) {
                const reach = t && !e.all ? -(Math.max(0, p.x - t.x - (t.w + p.w) * 0.4)) : -W * 0.08, d = e.k === 'unleash' ? 300 : 190;
                const far = v.ref === 'umibozu' || v.ref === 'ifrit', stay = far || ['orochi', 'leshy', 'void1', 'void2'].includes(v.ref); if (v.ref === 'orochi') p.strike = [0, 5, 6, 1, 3][Math.floor(Math.random() * 5)];
                this.tween(p, { dx: W * 0.025, bend: -0.25, arm: -0.9, nod: -0.25, ...(far ? { reach: 0.25 } : {}) }, d, { done: () => this.tween(p, { dx: stay ? reach * (far ? 0.12 : 0.4) : reach, dy: -H * 0.03, bend: 0.32, arm: 1, nod: 0.3, ...(far ? { reach: 1 } : {}) }, 170, { done: () => this.tween(p, { dx: 0, dy: 0, bend: 0, arm: 0, nod: 0, ...(far ? { reach: 0 } : {}) }, 440, { delay: 120 }) }) });
                if (e.k === 'unleash') { this.quake = 1; if (v.ref === 'umibozu') signature(this, 'wavefoe', { from: p, ts: [] }); if (v.ref === 'ifrit') signature(this, 'sunfoe', { from: p, ts: [] }); if (v.boss) this.burst(p, v.el, 30); }
                if (e.name === 'The tide') signature(this, 'wavefoe', { from: p, ts: [] });
                return d + 170;
            }
            this.tween(p, { flip: 0 }, 110, { done: () => this.tween(p, { flip: 1 }, 150) }); this.fx.push({ k: 'ring', x: p.x, y: p.y - p.h * 0.5, el: v.el, t: 0, d: 0.6 }); return 330;
        }
        case 'charge': p.glow = 1; p.glowCol = '#e0492e'; this.tween(p, { glow: 0.6, gather: 1, bend: -0.2 }, 500, { fn: back }); return 420;
        case 'momentum': if (p) this.num(p, 'Bold', 'word'); return 120;
        case 'encore': this.num(p, 'Encore!', 'word'); p.glow = 0.8; p.glowCol = '#ffd97a'; this.tween(p, { glow: 0 }, 700); return 220;
        case 'reaim': return 120;
        case 'rule': if (e.id === 'springtide') signature(this, 'wavefoe', { from: this.vm[this.order[0]].pup, ts: [] }); return 700;
        case 'walker': return 260;
        case 'hurt': if (!v) return 0; v.hp = Math.max(0, v.hp - (e.v - (e.ab || 0))); v.shield = Math.max(0, v.shield - (e.ab || 0)); upd(); if (e.thorns) { this.num(p, e.v, 'hurt'); return 40; } p.flash = 0.9; this.tween(p, { flash: 0 }, 240); p.shake = 1; this.tween(p, { shake: 0 }, 300); this.tween(p, { dx: -W * 0.02, rot: -0.12 }, 70, { done: () => this.tween(p, { dx: 0, rot: 0 }, 280) }); this.burst(p, e.dot ? 'fire' : this.actEl || 'ink', 9); this.num(p, e.v === e.ab ? 'blocked' : e.v - (e.ab || 0), e.v === e.ab ? 'word' : 'hurt'); if (e.v > v.maxhp * 0.3) this.quake = Math.max(this.quake, 0.7); return 170;
        case 'down': v.alive = false; v.hp = 0; v.st = {}; upd(); this.tween(p, { rot: -1.35, dy: p.h * 0.06, grey: 1 }, 520, { fn: back }); return 480;
        case 'revive': v.alive = true; v.hp = this.G.B?.units.find((x) => x.uid === e.uid)?.hp || 1; upd(); this.tween(p, { rot: 0, dy: 0, grey: 0 }, 500, { fn: back }); p.glow = 1; p.glowCol = '#ffe9a8'; this.tween(p, { glow: 0 }, 1000); this.motes(p, '#e8c15f', 20); return 600;
        case 'unbroken': this.num(p, 'Unbroken', 'word'); return 400;
        case 'turncolour': v.el = e.el; upd(); this.motes(p, EL[e.el].color, 10); return 90;
        case 'vanish': this.tween(p, { alpha: 0.25 }, 260); this.vanished = p; return 180;
        case 'swift': return 300;
        case 'procession': for (let i = 0; i < 5; i++) this.fx.push({ k: 'cranes', x: W * 0.1, y: H * (0.4 + i * 0.05), t: -i * 0.12, d: 1.6, across: true }); return 700;
        case 'summon': { const u = this.G.B?.units.find((x) => x.uid === e.uid); if (u) { const n = this.add(u); this.place(); n.pup.x = n.home.x; n.pup.y = n.home.y; n.pup.dx = W * 0.4; this.tween(n.pup, { dx: 0 }, 600, { fn: out }); this.onLayout?.(); } return 600; }
        case 'won': return 420;
        case 'lost': this.tween(this, { curtain: 0 }, 1400, { delay: 300 }); return 1700;
        default: return 0;
        }
    }

    /** The plain stroke: the arm goes back, the figure goes in, the weapon comes round. */
    swing(p, reach, up = 0, big = 1) {
        this.tween(p, { dx: -this.W * 0.02, bend: -0.22 * big, arm: -0.75 * big, nod: -0.15 }, 130, { done: () => this.tween(p, { dx: reach, dy: up, bend: 0.3, arm: 0.95 * big, nod: 0.12 }, 170, { fn: out, done: () => this.tween(p, { dx: 0, dy: 0, bend: 0, arm: 0, nod: 0 }, 420, { fn: ease, delay: 170 }) }) });
    }

    // ------------------------------------------------------------------ small effects
    num(p, text, kind, sub = null) { const q = p.centre(); this.nums.push({ x: q.x + (Math.random() - 0.5) * p.h * 0.25, y: q.y - p.h * (kind === 'move' ? 0.42 : kind === 'low' ? -0.3 : 0.18) - this.nums.filter((n) => n.p === p && n.t < 0.3).length * 20, text: String(text), kind, sub, t: 0, p }); }
    burst(p, el, n) { const q = p.centre(); if (this.calm) n = Math.ceil(n / 3); for (let i = 0; i < n; i++) { const a = Math.random() * 6.3, v = (0.3 + Math.random()) * p.h * 1.3; this.fx.push({ k: 'bit', el, x: q.x, y: q.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - p.h * 0.5, t: 0, d: 0.5 + Math.random() * 0.5, r: p.h * (0.012 + Math.random() * 0.03), a }); } }
    motes(p, col, n) { for (let i = 0; i < n; i++) this.fx.push({ k: 'mote', col, x: p.x + (Math.random() - 0.5) * p.w * 0.8, y: p.y - Math.random() * p.h * 0.6, vy: -p.h * (0.4 + Math.random() * 0.5), t: -Math.random() * 0.25, d: 0.8, r: p.h * (0.01 + Math.random() * 0.016) }); }
    dust(p) { for (let i = 0; i < 12; i++) this.fx.push({ k: 'puff', x: p.x + (Math.random() - 0.5) * p.w, y: p.y, vx: (Math.random() - 0.5) * p.h, t: 0, d: 0.7, r: p.h * (0.05 + Math.random() * 0.07) }); }
    mote(any) { const k = AMB[this.bg] || 'petal'; return { k, x: Math.random(), y: any ? Math.random() : -0.05, z: 0.4 + Math.random() * 0.6, s: Math.random() * 9 }; }

    // ------------------------------------------------------------------ every frame
    update(dt) {
        this.t += dt; if (!this.on) return;
        const ms = dt * 1000 * this.speed;
        for (const w of this.tweens.slice()) {
            w.t += ms; if (w.t < 0) continue;
            if (!w.from) { w.from = {}; for (const k in w.to) w.from[k] = w.o[k]; }
            const k = Math.min(1, w.t / w.ms), f = w.fn(k); for (const q in w.to) w.o[q] = w.from[q] + (w.to[q] - w.from[q]) * f;
            if (k >= 1) { this.tweens.splice(this.tweens.indexOf(w), 1); w.done?.(); }
        }
        this.wait -= ms; let guard = 0;
        while (this.wait <= 0 && this.queue.length && guard++ < 60) this.wait += Math.max(0, this.show(this.queue.shift()) || 0);
        if (!this.queue.length && this.wait <= 0) { if (!this.synced) { this.sync(); this.synced = true; const B = this.G?.B; if (B) for (const u of B.units) { const p = this.vm[u.uid]?.pup; if (p && !p.gone && p === this.vanished && !u.gone) { this.tween(p, { alpha: 1 }, 200); this.vanished = null; } } } this.wait = 0; } else this.synced = false;
        const s = dt * this.speed;
        for (const f of this.fx) { f.t += s; if (f.t > 0 && f.vx !== undefined) { f.x += f.vx * s; if (f.vy !== undefined) { f.y += f.vy * s; if (f.k === 'bit') f.vy += this.H * 2.2 * s; } } else if (f.t > 0 && f.vy) f.y += f.vy * s; }
        this.fx = this.fx.filter((f) => f.t < f.d);
        for (const n of this.nums) n.t += s; this.nums = this.nums.filter((n) => n.t < (['move', 'word', 'low', 'free'].includes(n.kind) ? 1.35 : 1.05));
        this.quake = Math.max(0, this.quake - s * 2.6); this.kick = Math.max(0, this.kick - s * 2);
        for (const v of Object.values(this.vm)) v.pup.snaps = v.pup.snaps.filter((z) => this.t - z.t < 1);
    }

    draw() {
        const { c, W, H, d, t } = this; if (!W || !this.on) return;
        c.setTransform(d, 0, 0, d, 0, 0); c.clearRect(0, 0, W, H);
        const q = this.calm ? 0 : this.quake * this.quake * 7; c.save(); c.translate(Math.sin(t * 61) * q, Math.cos(t * 53) * q * 0.6);
        // backdrop: the painted cloth, drifting very slightly
        const b = image(`art/bg/${this.bg}.webp`), dark = this.bg === '6';
        c.fillStyle = dark ? '#1c1d2c' : '#efe3c8'; c.fillRect(-10, 0, W + 20, H);
        if (ok(b)) { const y0 = this.hB * 0.6, fl = 0.8, s = Math.max((W + 20) / b.width, (this.floor - y0) / (b.height * fl), (H - this.floor) / (b.height * (1 - fl))), bw = b.width * s, bh = b.height * s; c.drawImage(b, (W - bw) / 2 + Math.sin(t * 0.12) * 5, this.floor - bh * fl, bw, bh); }
        this.drawAmbient(c, dark);
        // footlights
        const fl = 0.16 + Math.sin(t * 9) * 0.012 + Math.sin(t * 23) * 0.01, g = c.createLinearGradient(0, H, 0, H * 0.45); g.addColorStop(0, `rgba(255,190,90,${fl * 1.6})`); g.addColorStop(1, 'rgba(255,190,90,0)'); c.fillStyle = g; c.fillRect(-10, H * 0.4, W + 20, H * 0.6);
        this.drawFlats(c);
        this.drawFx(c, 'back');
        for (const id of this.order) this.vm[id].pup.draw(c, t, this.hB * 0.7, this.floor, this.calm);
        this.drawFx(c, 'front');
        const v = c.createRadialGradient(W / 2, H * 0.52, Math.min(W, H) * 0.35, W / 2, H * 0.52, Math.max(W, H) * 0.72); v.addColorStop(0, 'rgba(30,14,4,0)'); v.addColorStop(1, 'rgba(30,14,4,.42)'); c.fillStyle = v; c.fillRect(-10, 0, W + 20, H);
        this.drawNums(c);
        c.restore();
        this.drawCurtain(c); this.drawFrame(c);
    }
    drawAmbient(c, dark) {
        const { W, H, t } = this;
        for (const m of this.amb) {
            const s = 0.016 * m.z; let vx = 0, vy = 0;
            if (m.k === 'petal') { vx = 0.5; vy = 0.6; } if (m.k === 'leaf') { vx = -0.5; vy = 0.7; } if (m.k === 'snow') { vx = Math.sin(t + m.s) * 0.5; vy = 0.7; } if (m.k === 'sand') { vx = 2.4; vy = 0.12; } if (m.k === 'spray') { vx = 1.1; vy = -0.4; } if (m.k === 'spark') { vx = Math.sin(t * 0.7 + m.s) * 0.4; vy = -0.45; } if (m.k === 'scrap') { vx = 0.6; vy = -0.7; }
            m.x += vx * s * 0.12; m.y += vy * s * 0.12;
            if (m.x > 1.05 || m.x < -0.05 || m.y > 1.05 || m.y < -0.1) { Object.assign(m, this.mote()); if (vy < 0) m.y = 1; if (vx > 1) { m.x = -0.04; m.y = Math.random(); } }
            const x = m.x * W, y = m.y * H, r = Math.min(W, H) * 0.008 * m.z; c.save(); c.translate(x, y); c.rotate(t * 0.8 * m.z + m.s);
            c.globalAlpha = 0.75 * m.z; c.fillStyle = { petal: '#d98a7c', leaf: '#6d8c5a', snow: '#fff', sand: '#c98f3c', spray: '#dfe9f2', spark: '#ffb14d', scrap: '#fffdf4' }[m.k];
            if (m.k === 'spark') { c.shadowColor = '#ff9a3c'; c.shadowBlur = 8; }
            c.beginPath(); if (m.k === 'scrap') c.rect(-r * 1.4, -r, r * 2.8, r * 2); else if (m.k === 'sand') c.rect(-r * 2, -0.6, r * 4, 1.2); else c.ellipse(0, 0, m.k === 'petal' || m.k === 'leaf' ? r * 1.7 : r * 0.8, r * 0.8, 0, 0, 7); c.fill(); c.restore();
        }
    }
    /** Painted scenery on boards, pushed in from both wings by hands you do not see. */
    drawFlats(c) {
        const i = prop('flat' + (this.bg === '7' ? 7 : this.bg)), k = this.flats ?? 1, { W, H } = this; if (!ok(i) || k <= 0) return;
        const h = Math.min(H * 0.5, W * 0.24), w = h * i.width / i.height, y = this.floor + H * 0.025, sw = Math.sin(this.t * 0.9) * 0.006;
        for (const s of [-1, 1]) { c.save(); c.translate(s < 0 ? -w * 1.1 + k * w * 1.33 : W + w * 1.1 - k * w * 1.33, y); c.scale(-s, 1); c.rotate(sw * s); c.globalAlpha = 0.92; c.shadowColor = 'rgba(20,10,5,.5)'; c.shadowBlur = 12; c.shadowOffsetX = 5; c.drawImage(i, -w / 2, -h, w, h); c.restore(); }
    }
    drawFx(c, z) {
        const { W, H } = this;
        for (const f of this.fx) {
            if (f.t < 0 || (f.z || 'front') !== z) continue; const k = f.t / f.d; c.save();
            if (f.k === 'slash') this.slash(c, f, k);
            else if (f.k === 'bit') { const col = f.el === 'metal' ? '#d8d2c2' : EL[f.el]?.color || '#222'; c.globalAlpha = 1 - k; c.fillStyle = col; c.translate(f.x, f.y); c.rotate(f.a + f.t * 6); c.beginPath(); if (f.el === 'metal') c.rect(-f.r * 2.6, -f.r * 0.25, f.r * 5.2, f.r * 0.5); else if (f.el === 'earth') { c.moveTo(-f.r, 0); c.lineTo(0, -f.r); c.lineTo(f.r, f.r * 0.4); c.lineTo(-f.r * 0.3, f.r); } else if (f.el === 'wood') c.ellipse(0, 0, f.r * 1.5, f.r * 0.6, 0, 0, 7); else c.arc(0, 0, f.r * (f.el === 'fire' ? 1 - k * 0.6 : 0.8), 0, 7); c.fill(); }
            else if (f.k === 'mote') { c.globalAlpha = Math.sin(k * Math.PI); c.fillStyle = f.col; c.beginPath(); c.arc(f.x, f.y, f.r, 0, 7); c.fill(); }
            else if (f.k === 'puff') { c.globalAlpha = 0.35 * (1 - k); c.fillStyle = '#c9b48d'; c.beginPath(); c.arc(f.x, f.y, f.r * (0.5 + k), 0, 7); c.fill(); }
            else if (f.k === 'ring') { c.strokeStyle = EL[f.el]?.color || '#333'; c.globalAlpha = (1 - k) * 0.9; c.lineWidth = H * 0.018 * (1 - k * 0.6); c.lineCap = 'round'; c.beginPath(); c.arc(f.x, f.y, H * (0.05 + out(k) * 0.17), -2.2, -2.2 + 5.7 * Math.min(1, k * 1.6)); c.stroke(); }
            else if (f.k === 'shield') { const p = f.p; c.globalAlpha = Math.sin(k * Math.PI) * 0.8; c.strokeStyle = '#b17a24'; c.lineWidth = p.h * 0.03; c.beginPath(); c.ellipse(p.x, p.y - p.h * 0.48, p.h * 0.36 * out(k), p.h * 0.56 * out(k), 0, 0, 7); c.stroke(); }
            else if (f.k === 'cranes') { for (let i = 0; i < (f.across ? 1 : 4); i++) { const q = Math.max(0, k - i * 0.06), x = f.x + (f.across ? q * W : (i - 1) * 26 + Math.sin(q * 5 + i) * 30 + q * 60), y = f.y - q * H * (f.across ? 0.2 : 0.62), fl = Math.sin(this.t * 13 + i) * 0.7, r = H * 0.026; c.save(); c.globalAlpha = Math.min(1, (1 - k) * 2); c.translate(x, y); c.fillStyle = '#fffaf0'; c.strokeStyle = 'rgba(60,40,30,.6)'; c.lineWidth = 1; for (const s of [-1, 1]) { c.beginPath(); c.moveTo(0, 0); c.lineTo(s * r * 1.7, -r * fl * 1.6); c.lineTo(s * r * 0.3, r * 0.5); c.closePath(); c.fill(); c.stroke(); } c.beginPath(); c.moveTo(-r * 0.4, r * 0.5); c.lineTo(0, -r * 0.6); c.lineTo(r * 1.3, -r * 0.3); c.lineTo(r * 0.4, r * 0.5); c.closePath(); c.fill(); c.stroke(); c.restore(); } }
            else if (f.k === 'glyph') this.glyph(c, f, k);
            else if (f.k === 'draw') f.fn(c, k, f, this);
            else if (f.k === 'prop') { const i = prop(f.id), o = f.at(k); if (ok(i) && o && o.a !== 0) { const h = o.h, w = h * i.width / i.height; c.globalAlpha = o.a ?? 1; if (o.rod) { c.strokeStyle = o.rod === 'up' ? 'rgba(40,28,20,.8)' : '#7b5a33'; c.lineWidth = o.rod === 'up' ? 1.6 : Math.max(3, H * 0.009); c.beginPath(); if (o.rod === 'up') { for (const s of [-1, 1]) { c.moveTo(o.x + s * w * 0.2, this.hB * 0.7); c.lineTo(o.x + s * w * 0.2, o.y - h * 0.3); } } else { c.moveTo(o.x + (o.lean || 0), H); c.lineTo(o.x, o.y); } c.stroke(); } c.translate(o.x, o.y); c.rotate(o.r || 0); c.scale(o.sx ?? 1, o.sy ?? 1); c.shadowColor = 'rgba(20,10,5,.45)'; c.shadowBlur = 10; c.shadowOffsetY = 5; c.drawImage(i, -w / 2, -h / 2, w, h); } }
            else if (f.k === 'lord') { const a = k < 0.12 ? k / 0.12 : k > 0.82 ? (1 - k) / 0.18 : 1, sz = Math.min(H * 0.12, W * 0.075), y = this.hB + sz * 1.5 - (1 - out(Math.min(1, k * 6))) * sz * 2; c.globalAlpha = a; c.font = `${sz}px "Kaushan Script", serif`; c.textAlign = 'center'; const w = c.measureText(f.text).width + sz * 1.4; c.strokeStyle = 'rgba(40,28,20,.8)'; c.lineWidth = 2; for (const s of [-1, 1]) { c.beginPath(); c.moveTo(W * 0.5 + s * w * 0.4, this.hB * 0.8); c.lineTo(W * 0.5 + s * w * 0.4, y - sz); c.stroke(); } c.fillStyle = '#a8301d'; c.fillRect(W * 0.5 - w / 2 - 5, y - sz - 5, w + 10, sz * 1.55 + 10); c.fillStyle = '#f6ecd6'; c.fillRect(W * 0.5 - w / 2, y - sz, w, sz * 1.55); c.fillStyle = '#17120f'; c.fillText(f.text, W * 0.5, y + sz * 0.08); }
            c.restore();
        }
    }
    /** A wet brush drawn across the stage: bristle by bristle, in ink, with the phase's colour bleeding in. */
    slash(c, f, k) {
        const t0 = f.ts[0], a = f.ts.reduce((s, p) => s + p.x, 0) / f.ts.length, q = t0.centre(), h = t0.h, w = Math.max(h * 0.75, f.ts.length > 1 ? Math.abs(f.ts.at(-1).x - t0.x) * 0.72 + h * 0.5 : 0);
        const rev = Math.min(1, k * 2.6), fade = k > 0.45 ? 1 - (k - 0.45) / 0.55 : 1, N = 26, wd = h * (f.big ? 0.2 : 0.13), col = EL[f.el] || EL.ink;
        const at = (u) => { const an = -2.5 + u * 2.3; return [a + Math.cos(an) * w * 0.95 + w * 0.12, q.y - h * 0.02 + Math.sin(an) * h * 0.52 + u * h * 0.34]; };
        for (let b = 0; b < 13; b++) {
            const o = (b / 12 - 0.5), r = Math.sin(f.seed + b * 12.9898) * 43758.5453, rnd = r - Math.floor(r), end = rev * (1 - rnd * 0.22);
            c.globalAlpha = fade * (0.55 + rnd * 0.45); c.strokeStyle = b % 4 === 1 ? col.color : b % 5 === 2 ? col.ink : '#17120f'; c.lineWidth = wd / 9 * (0.7 + rnd); c.lineCap = 'round'; c.beginPath();
            for (let i = 0; i <= N; i++) { const u = i / N; if (u > end) break; const [x, y] = at(u), th = Math.sin(Math.min(1, u * 1.15) * Math.PI) ** 0.6; c.lineTo(x + o * wd * th * 0.35, y + o * wd * th); }
            c.stroke();
        }
    }
    glyph(c, f, k) {
        const { W, H } = this, ch = CHARACTERS[f.el], col = EL[f.el], room = this.floor - this.hB, S = Math.min(W * 0.6, room * 0.74), cy = this.hB + room * 0.44, a = k < 0.12 ? k / 0.12 : k > 0.72 ? 1 - (k - 0.72) / 0.28 : 1;
        c.globalAlpha = a * 0.82; c.fillStyle = '#f6ecd6'; c.fillRect(-10, 0, W + 20, H);
        if (!this.gl || this.gl.el !== f.el || this.gl.S !== S) { const o = document.createElement('canvas'); o.width = o.height = Math.ceil(S * 1.3); this.gl = { el: f.el, S, o }; }
        const o = this.gl.o, x = o.getContext('2d'), z = o.width; x.globalCompositeOperation = 'source-over'; x.clearRect(0, 0, z, z);
        x.font = `${S}px "Ma Shan Zheng"`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#17120f'; x.fillText(ch.glyph, z / 2, z / 2); x.fillStyle = col.color; x.globalAlpha = 0.5; x.fillText(ch.glyph, z / 2 - S * 0.008, z / 2 - S * 0.008); x.globalAlpha = 1;
        // reveal in five sweeps, the way it would be written
        const r = Math.min(1, k / 0.42); if (r < 1) { x.globalCompositeOperation = 'destination-in'; x.beginPath(); const rows = 5; for (let i = 0; i < rows; i++) { const p = Math.max(0, Math.min(1, r * rows - i)); if (p > 0) x.rect(0, z * i / rows - 1, z * p, z / rows + 2); } x.fill(); }
        const pop = 1 + (1 - Math.min(1, k * 3)) * 0.25 + (k > 0.72 ? (k - 0.72) * 1.2 : 0);
        c.globalAlpha = a * 0.5; if (ok(this.splat)) { c.save(); c.translate(W / 2, cy); c.rotate(f.seed); const q = S * 1.5 * Math.min(1, k * 5); c.drawImage(this.splat, -q / 2, -q / 2, q, q); c.restore(); }
        c.globalAlpha = a; c.translate(W / 2, cy); c.rotate(-0.04); this.gl.foot = cy + S * 0.65 + 4; this.gl.head = cy - S * 0.5; c.scale(pop, pop); c.shadowColor = '#f6ecd6'; c.shadowBlur = 26; c.drawImage(o, -z / 2, -z / 2);
        c.shadowBlur = 0; c.scale(1 / pop, 1 / pop); c.font = `${Math.max(18, S * 0.12)}px "Kaushan Script", serif`; c.textAlign = 'center'; c.fillStyle = '#f6ecd6'; c.strokeStyle = '#17120f'; c.lineWidth = 6; c.lineJoin = 'round'; c.strokeText(ch.name, 0, S * 0.6); c.fillText(ch.name, 0, S * 0.6);
    }
    drawNums(c) {
        const B = Math.max(17, Math.min(34, this.H * 0.062)); c.textAlign = 'center'; c.lineJoin = 'round';
        for (const n of this.nums) {
            const life = ['move', 'word', 'low', 'free'].includes(n.kind) ? 1.35 : 1.05, k = n.t / life, sz = B * ({ crit: 1.55, weak: 1.25, hurt: 1.1, fed: 0.8, move: 0.72, word: 0.78, low: 0.78, free: 0.95, heal: 0.95 }[n.kind] || 1) * (k < 0.1 ? 0.6 + k * 5 : 1.1 - Math.min(0.1, (k - 0.1)));
            c.globalAlpha = k > 0.7 ? 1 - (k - 0.7) / 0.3 : 1; c.font = `${sz}px "Kaushan Script", serif`;
            const y = Math.max(this.hB + sz * (n.sub ? 1.9 : 1.05), n.y - out(k) * this.H * 0.09), x = Math.max(sz * n.text.length * 0.27 + 6, Math.min(this.W - sz * n.text.length * 0.27 - 6, n.x));
            c.lineWidth = sz * 0.22; c.strokeStyle = n.kind === 'move' ? 'rgba(30,16,8,.85)' : '#fdf4df'; c.strokeText(n.text, x, y); c.fillStyle = { crit: '#c1301a', weak: '#c1301a', hurt: '#7d1a12', heal: '#2f6b46', free: '#2f6b46', fed: '#7b7264', move: '#fdf0d2', word: '#33241a', low: '#33241a' }[n.kind] || '#1d1713'; c.fillText(n.text, x, y);
            if (n.sub) { c.font = `${sz * 0.45}px "Kaushan Script", serif`; c.strokeText(n.sub, x, y - sz * 0.85); c.fillText(n.sub, x, y - sz * 0.85); }
        }
        c.globalAlpha = 1;
    }
    drawCurtain(c) {
        const i = image('art/stage/curtain.webp'), k = this.curtain; if (k >= 1 || !ok(i)) { if (k < 1) { c.fillStyle = '#7d1f16'; c.fillRect(0, 0, this.W / 2 * (1 - k), this.H); c.fillRect(this.W - this.W / 2 * (1 - k), 0, this.W / 2 * (1 - k), this.H); } return; }
        const w = this.W / 2 * (1 - k) + 2, h = this.H; c.drawImage(i, 0, 0, i.width, i.height, 0, 0, w, h); c.save(); c.translate(this.W, 0); c.scale(-1, 1); c.drawImage(i, 0, 0, i.width, i.height, 0, 0, w, h); c.restore();
    }
    drawFrame(c) {
        const { W, H, d } = this, im = ['beam', 'post', 'lip'].map((s) => image(`art/stage/${s}.webp`));
        if (!this.frame) {
            if (!im.every(ok)) return;
            const f = this.frame = document.createElement('canvas'); f.width = W * d; f.height = H * d; const x = f.getContext('2d'); x.scale(d, d);
            const strip = (i, y, h, cut) => { const sx = i.width * cut, sw = i.width * (1 - 2 * cut), w = sw * h / i.height, m = (W - w) / 2; x.drawImage(i, sx, 0, sw, i.height, m, y, w, h); if (m > 0) for (const s of [0, 1]) { x.save(); if (s) { x.translate(W, 0); x.scale(-1, 1); } const part = Math.min(1, m / w) * sw; x.translate(m, 0); x.scale(-1, 1); x.drawImage(i, sx, 0, part, i.height, 0, y, m, h); x.restore(); } };
            const g = x.createLinearGradient(0, this.hB, 0, this.hB + 26); g.addColorStop(0, 'rgba(20,8,2,.55)'); g.addColorStop(1, 'rgba(20,8,2,0)'); x.fillStyle = g; x.fillRect(0, this.hB - 2, W, 28);
            strip(im[2], H - this.hL, this.hL, 0.055);
            const pw = Math.max(10, this.hB * 0.24); x.drawImage(im[1], 0, 0, im[1].width, im[1].height, 0, 0, pw, H); x.save(); x.translate(W, 0); x.scale(-1, 1); x.drawImage(im[1], 0, 0, im[1].width, im[1].height, 0, 0, pw, H); x.restore();
            strip(im[0], 0, this.hB, 0.055);
        }
        c.drawImage(this.frame, 0, 0, W, H);
        const n = 5; for (let i = 0; i < n; i++) { const x = W * (0.1 + 0.8 * i / (n - 1)), fl = 1 + Math.sin(this.t * 11 + i * 2) * 0.12, r = this.hL * 1.1 * fl, y = H - this.hL * 0.75, g = c.createRadialGradient(x, y, 1, x, y, r); g.addColorStop(0, 'rgba(255,214,120,.5)'); g.addColorStop(1, 'rgba(255,190,80,0)'); c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2); }
    }
}
export { loadPuppet, FOES };

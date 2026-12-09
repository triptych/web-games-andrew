// Juice: particles, floating damage numbers (a 3×5 pixel font), directional screen shake, flashes
// and short-lived lights. Everything here lives in world tile units and answers sim events; none of
// it feeds back into the game.

const EL = { fire: ['#ffb347', '#ff6a2a', '#ffe08a'], frost: ['#bfe8ff', '#6fc3ff', '#ffffff'], spark: ['#fff27a', '#ffe14a', '#b8f0ff'], orb: ['#c48af0', '#8a5ad0', '#ffd0ff'] };
const KIND = {
    slime: ['#7fd04a', '#4f9a2a', '#c8f08a'], goblin: ['#6fae3a', '#a0522d', '#d8c070'], slinger: ['#c8503a', '#6fae3a', '#f0d0a0'],
    beetle: ['#d9a441', '#8a6a2a', '#f0e0a0'], wisp: ['#6a4cd0', '#2a1a50', '#b0a0ff'], hexer: ['#7a5a3a', '#4fb060', '#c0f0a0'],
    troll: ['#7a8a6a', '#4a5a3a', '#a0b080'], gearmother: ['#d9a441', '#4a8a5a', '#ffd070'], warden: ['#6a4cd0', '#3a2a80', '#c0a0ff'],
};

// 3×5 digits and a few letters, as rows of bits
const GLYPHS = {
    0: [7, 5, 5, 5, 7], 1: [2, 6, 2, 2, 7], 2: [7, 1, 7, 4, 7], 3: [7, 1, 3, 1, 7], 4: [5, 5, 7, 1, 1], 5: [7, 4, 7, 1, 7],
    6: [7, 4, 7, 5, 7], 7: [7, 1, 1, 2, 2], 8: [7, 5, 7, 5, 7], 9: [7, 5, 7, 1, 7], '+': [0, 2, 7, 2, 0], '-': [0, 0, 7, 0, 0], '!': [2, 2, 2, 0, 2],
    L: [4, 4, 4, 4, 7], E: [7, 4, 6, 4, 7], V: [5, 5, 5, 5, 2], U: [5, 5, 5, 5, 7], P: [7, 5, 7, 4, 4], ' ': [0, 0, 0, 0, 0],
    M: [5, 7, 7, 5, 5], I: [7, 2, 2, 2, 7], S: [7, 4, 7, 1, 7], A: [7, 5, 7, 5, 5], N: [7, 5, 5, 5, 5], O: [7, 5, 5, 5, 7], H: [5, 5, 7, 5, 5],
    W: [5, 5, 7, 7, 5], D: [6, 5, 5, 5, 6], R: [7, 5, 6, 5, 5], T: [7, 2, 2, 2, 2], C: [7, 4, 4, 4, 7], G: [7, 4, 5, 5, 7], B: [6, 5, 6, 5, 6], F: [7, 4, 6, 4, 4], K: [5, 5, 6, 5, 5], Y: [5, 5, 2, 2, 2],
};

/** Draws text in the pixel font at (x, y) game px, top-left; s is the pixel size. */
export function pixelText(g, text, x, y, color, s = 1, outline = '#120c08') {
    const str = String(text).toUpperCase();
    const draw = (ox, oy, col) => {
        g.fillStyle = col;
        let cx = x + ox;
        for (const ch of str) {
            const rows = GLYPHS[ch] || GLYPHS[' '];
            for (let r = 0; r < 5; r++) for (let b = 0; b < 3; b++) if (rows[r] & (4 >> b)) g.fillRect(cx + b * s, y + oy + r * s, s, s);
            cx += 4 * s;
        }
    };
    if (outline) for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) draw(dx * s, dy * s, outline);
    draw(0, 0, color);
}
export const textWidth = (text, s = 1) => String(text).length * 4 * s - s;

export class FX {
    constructor() {
        this.parts = [];       // { x, y, z, vx, vy, vz, life, max, c, s, g, kind }
        this.nums = [];        // { x, y, t, text, c, s }
        this.lights = [];      // { x, y, r, c, life, max }
        this.zaps = [];        // { pts, life }
        this.rings = [];       // { x, y, r0, r1, c, life, max, w }
        this.shake = { x: 0, y: 0, mag: 0 };
        this.flash = { c: '#fff', a: 0 };
        this.trail = [];       // hero afterimages { x, y, z, frame, flip, life }
        this.shakeOn = true;
        this.rng = 1234567;
    }
    r() { this.rng = (this.rng * 1103515245 + 12345) & 0x7fffffff; return this.rng / 0x7fffffff; }
    burst(x, y, colors, n, speed = 3, opts = {}) {
        for (let k = 0; k < n && this.parts.length < 900; k++) {
            const a = opts.ang != null ? opts.ang + (this.r() - 0.5) * (opts.spread ?? 1.2) : this.r() * Math.PI * 2;
            const v = speed * (0.35 + this.r() * 0.9);
            const life = (opts.life ?? 0.5) * (0.6 + this.r() * 0.8);
            this.parts.push({
                x, y, z: opts.z ?? 0.3, vx: Math.cos(a) * v, vy: Math.sin(a) * v, vz: opts.up ?? (1 + this.r() * 2), life, max: life,
                c: colors[(this.r() * colors.length) | 0], s: opts.size ?? (this.r() < 0.3 ? 2 : 1), g: opts.grav ?? 9, glow: !!opts.glow, drag: opts.drag ?? 2,
            });
        }
    }
    num(x, y, text, c, s = 1) { this.nums.push({ x: x + (this.r() - 0.5) * 0.4, y, t: 0, text, c, s }); }
    light(x, y, r, c, life) { this.lights.push({ x, y, r, c, life, max: life }); }
    ring(x, y, r0, r1, c, life, w = 2) { this.rings.push({ x, y, r0, r1, c, life, max: life, w }); }
    kick(mag, ang = null) {
        if (!this.shakeOn) return;
        const a = ang ?? this.r() * Math.PI * 2;
        this.shake.x += Math.cos(a) * mag; this.shake.y += Math.sin(a) * mag;
        this.shake.mag = Math.max(this.shake.mag, mag * 0.6);
    }
    doFlash(c, a) { this.flash.c = c; this.flash.a = Math.max(this.flash.a, a); }

    /** Sim events → effects. */
    onEvents(G, events) {
        for (const e of events) {
            switch (e.type) {
                case 'hit': {
                    if (e.el === 'burn') {
                        // a burn tick: a few embers and a small orange number, no flash or shake
                        this.burst(e.x, e.y - 0.3, ['#ffb347', '#ff6a2a', '#ffe08a'], 3, 1.4, { ang: -Math.PI / 2, spread: 1.2, life: 0.45 });
                        this.num(e.x, e.y - 0.5, e.n, '#ff9a3a', 1);
                        break;
                    }
                    const cols = e.el ? EL[e.el] || EL.fire : KIND[e.kind] || ['#fff'];
                    this.burst(e.x, e.y, ['#ffffff', ...cols], e.heavy ? 12 : 6, e.heavy ? 5 : 3.5, { ang: e.ang, spread: 1.6, life: 0.35 });
                    this.num(e.x, e.y - 0.6, e.n, e.crit ? '#ffe14a' : e.el === 'frost' ? '#bfe8ff' : '#ffffff', e.crit ? 2 : 1);
                    if (e.heavy || e.crit) this.kick(e.boss ? 1.6 : 1.1, e.ang);
                    else this.kick(0.35, e.ang);
                    break;
                }
                case 'phase': this.burst(e.x, e.y, ['#8a7aff', '#3a2a80'], 4, 2, { life: 0.3, glow: true }); this.num(e.x, e.y - 0.5, '-', '#8a7aff'); break;
                case 'hurt':
                    this.num(e.x, e.y - 0.8, e.n, '#ff5a4a', 1);
                    this.burst(e.x, e.y, ['#ff5a4a', '#ffffff', '#ffb0a0'], 10, 4, { ang: e.ang, spread: 2 });
                    this.kick(2.2, e.ang);
                    this.doFlash('#ff2a1a', 0.22);
                    break;
                case 'heal': this.num(e.x, e.y - 0.8, '+' + e.n, '#7fff8a'); this.burst(e.x, e.y, ['#7fff8a', '#d0ffd0'], 8, 1.2, { up: 3, grav: -1, life: 0.8, glow: true }); break;
                case 'kill': {
                    const cols = KIND[e.kind] || ['#fff'];
                    this.burst(e.x, e.y, cols, e.boss ? 60 : 16, e.boss ? 7 : 4, { life: e.boss ? 1.2 : 0.6, size: 2 });
                    this.burst(e.x, e.y, ['#fff7c0', '#ffe08a'], e.boss ? 30 : 6, 1.5, { up: 4, grav: -2, life: 1.0, glow: true });
                    this.light(e.x, e.y, e.boss ? 6 : 2.2, '#ffd080', e.boss ? 1.2 : 0.35);
                    this.kick(e.boss ? 5 : 0.8);
                    if (e.boss) this.doFlash('#fff2c0', 0.7);
                    break;
                }
                case 'split': this.burst(e.x, e.y, KIND.slime, 14, 3); break;
                case 'swing':
                    if (e.i === 2) this.burst(e.x, e.y, EL[e.el] || EL.fire, 14, 5, { life: 0.3, glow: true });
                    break;
                case 'spin': this.ring(e.x, e.y, 0.3, e.r + 0.2, (EL[e.el] || EL.fire)[0], 0.22, 2); this.light(e.x, e.y, e.r + 1, (EL[e.el] || EL.fire)[1], 0.25); break;
                case 'dash': this.burst(e.x, e.y, ['#d8d0c0', '#a09080'], 8, 2, { ang: e.ang + Math.PI, spread: 1, life: 0.3, up: 0.5 }); break;
                case 'charge': break;
                case 'leap': this.burst(e.x, e.y, ['#d8d0c0', '#a09080'], 10, 2.5, { life: 0.35, up: 0.4 }); break;
                case 'land':
                    this.ring(e.x, e.y, 0.2, e.r, '#f0e0c0', 0.3, 2);
                    this.burst(e.x, e.y, ['#d8c8a8', '#a89878', '#806848'], 18, 4, { life: 0.45, up: 0.8 });
                    this.kick(1.4, Math.PI / 2);
                    break;
                case 'fall': this.burst(e.x, e.y, ['#a89878', '#605040'], 12, 1.5, { life: 0.6 }); this.num(e.x, e.y - 1, '!', '#ffb0a0'); break;
                case 'cast': this.burst(e.x + Math.cos(e.ang) * 0.5, e.y + Math.sin(e.ang) * 0.5, EL[e.el] || EL.fire, e.big ? 14 : 6, 2.5, { ang: e.ang, spread: 0.9, life: 0.25, glow: true }); this.light(e.x, e.y, 2.4, (EL[e.el] || EL.fire)[1], 0.15); break;
                case 'burst': this.ring(e.x, e.y, 0.2, e.r + 0.3, '#ffb347', 0.3, 3); this.burst(e.x, e.y, EL.fire, 22, 4.5, { life: 0.5, glow: true }); this.light(e.x, e.y, 3.2, '#ff8a3a', 0.4); this.kick(0.8); break;
                case 'fizzle': this.burst(e.x, e.y, EL[e.el] || ['#c8c0b0', '#807060'], 6, 2, { life: 0.25, glow: e.el !== 'rock' }); break;
                case 'zap': this.zaps.push({ pts: e.pts, life: 0.16 }); for (const [x, y] of e.pts) this.light(x, y, 2, '#fff27a', 0.15); break;
                case 'nova': this.ring(e.x, e.y, 0.3, e.r, '#bfe8ff', 0.35, 3); this.burst(e.x, e.y, EL.frost, 20, 5, { life: 0.4, glow: true }); break;
                case 'pulse': this.ring(e.x, e.y, 0.3, e.r, '#ffb347', 0.4, 3); this.burst(e.x, e.y, EL.fire, 26, 5, { life: 0.5, glow: true }); this.light(e.x, e.y, 4, '#ff9a3a', 0.4); break;
                case 'secondwind': this.ring(e.x, e.y, 0.2, 2.5, '#ffe14a', 0.6, 3); this.doFlash('#ffe8a0', 0.5); break;
                case 'break': this.burst(e.x, e.y, e.kind === 'pot' ? ['#b0603a', '#804028', '#d89060'] : ['#9a6a3a', '#6a4a2a', '#c8a070'], 12, 3.5, { life: 0.5, size: 2 }); break;
                case 'chest': this.burst(e.x, e.y, e.relic ? ['#ffb347', '#ffe08a', '#ffffff'] : ['#ffe08a', '#ffffff'], e.relic ? 40 : 20, 3, { up: 4, life: 0.9, glow: true }); this.light(e.x, e.y, e.relic ? 5 : 3, '#ffd080', 0.8); break;
                case 'post': this.ring(e.x, e.y, 0.3, 4, '#ffd080', 0.6, 2); this.burst(e.x, e.y - 1, ['#ffe08a', '#ffb347'], 24, 2, { up: 3, grav: -1, life: 1, glow: true }); this.light(e.x, e.y, 6, '#ffd080', 0.8); break;
                case 'pickup': this.burst(e.x, e.y, e.what === 'gold' ? ['#ffe14a', '#fff7c0'] : ['#ffffff', '#c0ffc0'], 4, 1.5, { up: 2.5, life: 0.35, glow: true }); break;
                case 'loot': this.burst(e.x, e.y, e.rarity === 'relic' ? ['#ffb347', '#fff'] : e.rarity === 'enchanted' ? ['#6fc3ff', '#fff'] : ['#ffffff'], 10, 2, { up: 3, life: 0.6, glow: true }); break;
                case 'potion': this.burst(e.x, e.y, e.kind === 'red' ? ['#ff6a6a', '#ffd0d0'] : e.kind === 'blue' ? ['#6fc3ff', '#d0f0ff'] : e.kind === 'green' ? ['#7fff8a', '#d0ffd0'] : ['#ffb347', '#ffe0a0'], 14, 1.5, { up: 3, grav: -1.5, life: 0.8, glow: true }); break;
                case 'levelup':
                    this.ring(G.p.x, G.p.y, 0.2, 3, '#ffe14a', 0.7, 3);
                    this.burst(G.p.x, G.p.y, ['#ffe14a', '#fff7c0', '#ffffff'], 40, 2.5, { up: 6, grav: -1, life: 1.2, glow: true });
                    this.nums.push({ x: G.p.x, y: G.p.y - 1.6, t: -0.4, text: 'LEVEL UP', c: '#ffe14a', s: 1 });
                    this.light(G.p.x, G.p.y, 5, '#ffe08a', 1);
                    break;
                case 'alert': this.nums.push({ x: e.x, y: e.y - 1.2, t: 0.2, text: '!', c: '#ffcf3a', s: 2 }); break;
                case 'tele': this.light(e.x, e.y, 1.6, '#ff5a3a', 0.25); break;
                case 'squish': this.ring(e.x, e.y, 0.2, 1.1, '#9ae05a', 0.25, 2); this.burst(e.x, e.y, KIND.slime, 10, 3); this.kick(0.5); break;
                case 'bonk': this.burst(e.x, e.y, ['#ffffff', '#ffe08a', '#a0a0a0'], 14, 4, { life: 0.4 }); this.kick(e.boss ? 3.2 : 1.6, e.ang); break;
                case 'slam': this.ring(e.x, e.y, 0.3, e.r, '#c8b088', 0.45, 3); this.burst(e.x, e.y, ['#a89878', '#806848', '#605040'], 36, 6, { life: 0.6, size: 2 }); this.kick(4, Math.PI / 2); break;
                case 'roots': for (const l of e.lines) for (let d = 0.5; d < l.len; d += 0.6) this.burst(l.x + Math.cos(l.ang) * d, l.y + Math.sin(l.ang) * d, ['#7a5a2a', '#4a3a1a', '#6fae3a'], 2, 2.5, { up: 4, life: 0.5, size: 2 }); this.kick(2); break;
                case 'wave': this.burst(e.x, e.y, EL.fire, 18, 3, { glow: true }); break;
                case 'rune': this.ring(e.x, e.y, e.r, e.r, '#c48af0', 0.4, 2); this.burst(e.x, e.y, EL.orb, 20, 3, { glow: true, life: 0.5 }); this.light(e.x, e.y, e.r + 1.5, '#a060ff', 0.4); this.kick(1.2); break;
                case 'blink': this.burst(e.x, e.y, EL.orb, 16, 2.5, { glow: true }); this.burst(e.tx, e.ty, EL.orb, 16, 2.5, { glow: true }); break;
                case 'summon': this.ring(e.x, e.y, 0.3, 2, '#c8f08a', 0.4, 2); break;
                case 'poof': this.burst(e.x, e.y, ['#c0c0c0', '#808080'], 10, 2, { life: 0.4 }); break;
                case 'beam': this.kick(1.5); break;
                case 'seal': this.kick(2.5, Math.PI / 2); this.doFlash('#000000', 0.35); break;
                case 'boss': this.kick(e.phase ? 3 : 2); this.doFlash(e.phase ? '#ffffff' : '#000000', e.phase ? 0.45 : 0.3); this.ring(e.x, e.y, 0.5, 5, '#ffffff', 0.5, 3); break;
                case 'bossDead': this.doFlash('#fff2c0', 0.8); this.kick(6); this.ring(e.x, e.y, 0.5, 8, '#ffe08a', 1, 4); break;
                case 'shot': if (e.kind === 'gear') this.kick(0.6); break;
                case 'descend': case 'floor': this.doFlash('#000000', 0.9); break;
            }
        }
    }

    update(dt) {
        for (const p of this.parts) {
            p.life -= dt;
            const k = Math.exp(-p.drag * dt);
            p.vx *= k; p.vy *= k;
            p.x += p.vx * dt; p.y += p.vy * dt;
            p.vz -= p.g * dt; p.z += p.vz * dt;
            if (p.z < 0) { p.z = 0; p.vz *= -0.3; p.vx *= 0.6; p.vy *= 0.6; }
        }
        this.parts = this.parts.filter((p) => p.life > 0);
        for (const n of this.nums) n.t += dt;
        this.nums = this.nums.filter((n) => n.t < 0.9);
        for (const l of this.lights) l.life -= dt;
        this.lights = this.lights.filter((l) => l.life > 0);
        for (const z of this.zaps) z.life -= dt;
        this.zaps = this.zaps.filter((z) => z.life > 0);
        for (const r of this.rings) r.life -= dt;
        this.rings = this.rings.filter((r) => r.life > 0);
        for (const t of this.trail) t.life -= dt;
        this.trail = this.trail.filter((t) => t.life > 0);
        // the shake springs back toward zero with a little jitter
        const s = this.shake, k = Math.exp(-14 * dt);
        s.x *= k; s.y *= k; s.mag *= k;
        this.flash.a = Math.max(0, this.flash.a - dt * 2.2);
    }
    clear() { this.parts = []; this.nums = []; this.lights = []; this.zaps = []; this.rings = []; this.trail = []; this.flash.a = 0; }
    offset() {
        const s = this.shake;
        return { x: s.x + (this.r() - 0.5) * s.mag, y: s.y + (this.r() - 0.5) * s.mag };
    }
}

// The view: takes the sim's events one at a time and puts on the show. It reads G and never changes it.
import { THREE, X, Y, HUES, CSS, chrome, gold, lampMat, sphereG, put, ease, lerp, slab, poly, paint } from './kit.js';
import { Stage } from './stage.js';
import { FX } from './fx.js';
import { Table, TRIM, LANE, entryX } from './table.js';
import { Tokens } from './tokens.js';
import { Gadgets } from './gadgets.js';
import { Toy, FOR } from './toys.js';
import { W, H, cx, ry } from '../sim/board.js';
import { TOY, BALL } from '../config.js';
import { machine } from '../sim/machines.js';

/** Events whose name is already a property of the view. */
const CLASH = { toy: 'toy_', freeze: 'freeze_' };
const bx = (i) => X(cx(i) + 0.5), by = (i) => Y(ry(i) + 0.5), short = (n) => (n >= 1e6 ? (n / 1e6).toFixed(n < 1e7 ? 1 : 0) + 'M' : n >= 1e4 ? Math.round(n / 1000) + 'K' : n.toLocaleString('en-US'));
/** Balls for the shelf. */
export const SKINS = {
    steel: { name: 'Steel', cost: 0, m: () => chrome() }, gold: { name: 'Brass', cost: 20, m: () => gold() }, candy: { name: 'Jawbreaker', cost: 30, m: () => tex((g) => { ['#ff4a7a', '#fff', '#4aa8ff', '#fff', '#ffd23a', '#fff'].forEach((c, i) => { g.fillStyle = c; g.fillRect(0, i * 11, 128, 11); }); }) }, eight: { name: 'Eight Ball', cost: 40, m: () => tex((g) => { g.fillStyle = '#14101c'; g.fillRect(0, 0, 128, 64); for (const x of [32, 96]) { g.fillStyle = '#fff'; g.beginPath(); g.arc(x, 32, 14, 0, 7); g.fill(); g.fillStyle = '#14101c'; g.font = '900 20px Arial'; g.textAlign = 'center'; g.fillText('8', x, 39); } }) },
    yarn: { name: 'Ball of Yarn', cost: 50, m: () => tex((g) => { g.fillStyle = '#e8508a'; g.fillRect(0, 0, 128, 64); for (let i = 0; i < 40; i++) { g.strokeStyle = i % 2 ? '#ff8ab8' : '#c83a70'; g.lineWidth = 2.4; g.beginPath(); g.moveTo(i * 9 - 90, 0); g.quadraticCurveTo(i * 9 - 40, 30, i * 9 - 70 + (i % 3) * 30, 64); g.stroke(); } }, 0.9) }, moon: { name: 'Little Moon', cost: 60, m: () => tex((g) => { g.fillStyle = '#e8e0c0'; g.fillRect(0, 0, 128, 64); g.fillStyle = '#c0b48a'; for (let i = 0; i < 22; i++) { g.beginPath(); g.arc((i * 37) % 128, 8 + (i * 23) % 50, 2 + (i * 7) % 6, 0, 7); g.fill(); } }, 0.8) },
    disco: { name: 'Mirrorball', cost: 80, m: () => new THREE.MeshStandardMaterial({ color: 0xf0f4ff, metalness: 1, roughness: 0.06, flatShading: true, envMapIntensity: 2.4 }), g: () => new THREE.IcosahedronGeometry(1, 3) }, lava: { name: 'Lava Lamp', cost: 100, m: () => { const m = lampMat(0xff4a1a); m.emissiveIntensity = 1.1; return m; } },
};
const tex = (f, rough = 0.25) => new THREE.MeshStandardMaterial({ map: paint(128, 64, f), roughness: rough, envMapIntensity: 1.1 });

export class View {
    constructor(canvas, layer, { quality }) {
        const s = this.stage = new Stage(canvas, { quality }); this.scene = s.scene; this.fx = new FX(s.scene, s, layer); this.table = new Table(s.scene, this.fx); this.board = this.table.board; this.tokens = new Tokens(s.scene); this.gadgets = new Gadgets(s.scene);
        this.queue = []; this.wait = 0; this.tw = []; this.st = {}; this.toy = null; this.cat = null; this.onEvent = null; this.time = 0; this.scale = 1; this.slowT = 0; this.speed = 1; this.calm = false; this.trail = [];
        this.aim = new THREE.Mesh(slab(poly(3, 0.24, 0.25, -Math.PI / 2), 0.08, 0.03, 1), lampMat(0xffd23a)); this.aim.visible = false; s.scene.add(this.aim); this.ghost = new THREE.Mesh(slab(poly(3, 0.2, 0.25, -Math.PI / 2), 0.06, 0.03, 1), lampMat(0xffffff)); this.ghost.visible = false; s.scene.add(this.ghost); this.ballG = [0, 1, 2].map(() => { const m = put(s.scene, sphereG(), chrome(), [0, 0, 0.3], BALL.r); m.visible = false; m.castShadow = true; return m; }); this.skin('steel');
    }
    skin(id) { const k = SKINS[id] || SKINS.steel; k.mat ??= k.m(); k.geo ??= k.g?.() ?? sphereG(); for (const m of [...this.ballG, ...this.table.loaded]) { m.material = k.mat; m.geometry = k.geo; } }
    get busy() { return this.loading || this.queue.length > 0 || this.wait > 0; }
    setCalm(c) { this.calm = this.fx.calm = this.stage.calm = c; }
    /** Put a game on the table, standing still. */
    async set(G) {
        const m = machine(G.m), first = this.id !== G.m; this.G = G; this.m = m; this.queue.length = 0; this.wait = 0; this.tw.length = 0; this.fx.clear(); this.table.lay(G, m); this.gadgets.lay(G, TRIM[m.id][3]); this.tokens.reset(G); this.st = snapshot(G); this.board.score = this.board.shown = G.score; this.trail.length = 0; this.stage.giT = 1; this.tokens.mark(this.tokens.pick, null); this.tokens.mark(this.tokens.pick2, null);
        if (first) { this.id = G.m; this.tokens.hide = this.loading = true; for (const t of [this.toy, this.cat]) if (t) this.scene.remove(t.g); this.toy = new Toy(this.scene, FOR[m.id], [0, Y(TOY.y) - 0.08, 0.25], 0.92); this.toy.g.rotation.x = 0.25; this.cat = new Toy(this.scene, 'cat', [-2.72, -6.15, 0.35], 0.62); this.cat.g.rotation.x = 0.35; await Promise.all([this.table.dress(m), this.tokens.dress(m)]); if (this.id === m.id) this.tokens.hide = this.loading = false; }
        this.board.idle(m.name);
    }
    /** Fetch a machine's pictures ahead of time, so starting it shows them at once. */
    static warm(id) { for (const k of ['glass', 'field', 'tokens']) new Image().src = `art/${k}/${id}.webp`; }
    /** Deal the tokens in from above. */
    deal() { for (const t of this.tokens.map.values()) { const y = t.y, up = this.m.up, from = up ? H + 2 + (H - y) * 0.3 : -3 - y * 0.2; t.y = from; this.tween(0.42, t.x * 0.035 + (up ? y : H - y) * 0.045, (k) => { t.y = lerp(from, y, k * k); }, () => this.land(t)); } this.wait = 0.95; }
    tween(d, delay, f, end) { this.tw.push({ t: -delay, d, f, end }); }
    land(t) { t.y = Math.round(t.y - 0.5) + 0.5; this.tween(0.24, 0, (k) => { const q = Math.sin(k * Math.PI) * (1 - k) * 0.42; t.sy = 1 - q; t.sx = 1 + q * 0.7; }, () => { t.sx = t.sy = 1; }); }
    push(ev) { this.queue.push(...ev); }
    /** Skip ahead: show everything waiting, fast. */
    hurry() { this.speed = 3; }

    pump(dt) {
        this.wait -= dt * this.speed; let n = 0; while (this.wait <= 0 && this.queue.length && n++ < 60) { const e = this.queue.shift(); if (e.now) { this.st = { ...e.now, heat: e.now.pfx + e.now.streak - 1 }; this.board.score = e.now.score; } this.wait = (this[CLASH[e.type] || e.type]?.(e) || 0); this.onEvent?.(e); } if (!this.queue.length && this.wait <= 0) { this.wait = 0; this.speed = 1; }
    }

    // ------------------------------------------------------------------ one method per event; each returns how long to hold the next
    swap(e) { this.slide(e, false); return 0.17; }
    noswap(e) { this.slide(e, true); return 0.2; }
    slide(e, back) { const A = this.tokens.get(e.ida), B = this.tokens.get(e.idb); for (const [t, a, b] of [[A, e.a, e.b], [B, e.b, e.a]]) { if (!t) continue; const x0 = cx(a) + 0.5, y0 = ry(a) + 0.5, x1 = cx(b) + 0.5, y1 = ry(b) + 0.5; this.tween(back ? 0.2 : 0.15, 0, (k) => { const q = back ? Math.sin(k * Math.PI) * 0.45 : ease.io(k); t.x = lerp(x0, x1, q); t.y = lerp(y0, y1, q); t.z = Math.sin(k * Math.PI) * (t === A ? 0.35 : 0.06); }, () => { t.z = 0; }); } }
    clear(e) {
        const { fx, tokens, stage } = this, live = e.live; let max = 0;
        for (const s of e.shots) this.shot(s);
        for (const g of e.gone) {
            const t = tokens.kill(g.id); if (!t) continue; const col = HUES[g.c] ?? 0xe8e0ff, x = bx(g.i), y = by(g.i), d = g.d; max = Math.max(max, d);
            this.tween(0.2, d, (k) => { t.s = k < 0.35 ? 1 + k * 0.7 : Math.max(0, 1.25 * (1 - (k - 0.35) / 0.65)); t.glow = 1 - k; t.rot += 0.08; }, () => { t.s = 0; });
            this.later(d + 0.05, () => { fx.burst(x, y, col, live ? 9 : 7, live ? 4 : 2.6); if (e.gone.length < 16 || g.i % 2) fx.ring(x, y, col, 0.62, 0.3); this.table.lit[g.i] = 1; if (g.k === 'boo') { fx.pop(x, y, 'BOO!', '#e8dcff', 1.1); for (let i = 0; i < 6; i++) fx.spark(x, y, 0.5, { vx: (Math.random() - 0.5) * 2, vy: 1.5 + Math.random() * 2, size: 0.3, life: 0.8, color: 0xd8c8ff, kind: 3 }); } });
            if (g.c === this.m.feed && e.by !== 'ball' && e.by !== 'toy' && e.by !== 'last') this.feedFly(x, y, col, d);
        }
        for (const g of e.groups) { const x = g.cells.reduce((a, i) => a + bx(i), 0) / g.cells.length, y = g.cells.reduce((a, i) => a + by(i), 0) / g.cells.length; fx.pop(x, y, short(g.pts), CSS[g.c], Math.min(2, 1 + (e.m - 1) * 0.1 + (g.cells.length - 3) * 0.15)); fx.glow(x, y, HUES[g.c], 0.7 + g.cells.length * 0.16, 0.28); }
        for (const c of e.cracked) { const t = tokens.map.get(this.idAt(c.i)); this.later(c.d, () => { fx.burst(bx(c.i), by(c.i), 0xbfeaff, 14, 3.4, { kind: 1, size: 0.12 }); if (t) t.ice = c.left; }); }
        for (const l of e.lamps) this.later(0.1, () => { fx.ring(bx(l), by(l), 0xffc83a, 0.9, 0.5); fx.pop(bx(l), by(l) + 0.3, 'LIT', '#ffd88a', 0.8); });
        for (const ch of e.letters) { const L = this.table.letters.find((q) => q.l.ch === ch && !q.k); if (L) { L.k = 1; fx.ring(L.p.position.x + 0.37, L.p.position.y - 0.37, 0xffa02a, 0.8, 0.5); } }
        for (const m of e.made) { const t = tokens.add({ id: m.id, c: m.c, sp: m.sp, ice: 0 }, cx(m.i), ry(m.i)); t.s = 0; this.tween(0.32, 0.12, (k) => { t.s = Math.max(0.01, ease.back(k)); t.rot = (1 - k) * 3; }, () => { t.s = 1; t.rot = 0; }); this.later(0.14, () => { fx.ring(bx(m.i), by(m.i), 0xffffff, 1.2, 0.4); fx.burst(bx(m.i), by(m.i), HUES[m.c], 12, 3.4, { kind: 2 }); }); }
        if (live) return 0; stage.kick(Math.min(0.5, 0.05 * e.gone.length * (e.shots.length ? 1 : 0.35))); if (e.chain > 1 && e.by === 'match') { this.table.play(e.chain > 3 ? 'rain' : 'chase', 0.6); this.toy.poke(0.4); this.flapAll(); this.board.say(`${e.chain} CHAIN  X${e.m}`, { hold: 0.7, now: true }); this.stage.punch = Math.min(1, 0.25 * e.chain); } else if (e.shots.length) this.table.play('flash', 0.4);
        return 0.2 + Math.min(1.1, max);
    }
    idAt(i) { for (const [id, t] of this.tokens.map) if (Math.abs(t.x - cx(i) - 0.5) < 0.4 && Math.abs(t.y - ry(i) - 0.5) < 0.4) return id; return null; }
    shot(s) {
        const { fx, stage } = this, x = bx(s.i), y = by(s.i), col = HUES[s.c] ?? 0xffffff; this.later(s.d, () => {
            if (s.sp === 'h' || s.sp === 'v') { const v = s.sp === 'v'; fx.beam(v ? x : X(0), v ? Y(0) : y, v ? x : X(W), v ? Y(H) : y, col, 0.85, 0.4); fx.beam(v ? x : X(0), v ? Y(0) : y, v ? x : X(W), v ? Y(H) : y, 0xffffff, 0.16, 0.25); for (const q of [-1, 1]) for (let i = 0; i < 6; i++) fx.spark(x, y, 0.5, { vx: v ? 0 : q * (9 + i * 2), vy: v ? q * (9 + i * 2) : 0, drag: 0.8, life: 0.4, size: 0.3 - i * 0.035, color: i < 1 ? 0xffffff : col }); stage.light(x, y, 1.4, col, 26, 0.35); }
            else if (s.sp === 'bump' || s.sp === 'big') { const r = s.sp === 'big' ? 2.7 : 1.65; fx.ring(x, y, col, r, 0.45); fx.ring(x, y, 0xffffff, r * 0.7, 0.3); fx.glow(x, y, col, r, 0.3); fx.burst(x, y, col, 26, r * 3.6); stage.light(x, y, 1.6, col, 40, 0.35); stage.kick(s.sp === 'big' ? 0.5 : 0.28); }
            else if (s.sp === 'silver') { fx.glow(x, y, col, 1.6, 0.5); stage.light(x, y, 1.6, col, 40, 0.6); let n = 0; for (const t of this.tokens.dying) if (t.c === s.c && n++ < 9) fx.bolt(x, y, X(t.x), Y(t.y), col, n * 0.03); stage.kick(0.35); fx.shower(8, y); }
            else if (s.sp === 'all') { fx.ring(x, y, 0xffffff, 7, 0.9); fx.ring(x, y, 0xffd23a, 5, 0.7); fx.shower(40); fx.confetti(0, -2, 60); stage.kick(0.9); this.table.play('rain', 2); this.freeze(0.35); }
            else if (s.sp === 'tongue') { fx.beam(0, Y(TOY.y) - 0.1, x, y, 0xff5a8a, 0.5, 0.16); } else if (s.sp === 'slap') { fx.ring(x, y, 0xff7aa0, 1, 0.3); fx.pop(x, y, ['TOM', 'TAK', 'BOM', 'TSS'][s.i % 4], '#ffb0c8', 0.9); stage.kick(0.12); }
            else if (s.sp === 'plough') { fx.beam(X(-0.5), Y(H - 1), X(W + 0.5), Y(H - 1), 0xffffff, 2.3, 0.7); for (let i = 0; i < 60; i++) fx.spark(X(i * W / 60), Y(H - 1) + (Math.random() - 0.5) * 2, 0.4, { vx: 3 + Math.random() * 5, vy: 2 + Math.random() * 4, g: 7, life: 0.9, size: 0.3, color: 0xe8f4ff }); stage.kick(0.4); }
            else if (s.sp === 'fire') { for (let i = 0; i < 90; i++) this.later(i * 0.006, () => { const k = Math.random(); fx.spark(X(k * W), Y(ry(s.i) + 0.5 + Math.random()), 0.4, { vx: (Math.random() - 0.5) * 3, vy: 1 + Math.random() * 3.5, drag: 1, life: 0.5 + Math.random() * 0.4, size: 0.55, grow: 0.6, color: [0xff4a1a, 0xffa02a, 0xffe07a][i % 3] }); }); fx.beam(X(0), y - 0.5, X(W), y - 0.5, 0xff6a1a, 2.6, 0.6); this.later(0.4, () => fx.beam(X(s.c + 0.5), Y(0), X(s.c + 0.5), Y(H), 0xffa02a, 1.2, 0.5)); stage.light(0, y, 2, 0xff7a2a, 60, 0.8); stage.kick(0.45); }
        });
    }
    feedFly(x, y, col, d) { this.later(d + 0.1, () => { for (let i = 0; i < 3; i++) { const p = { k: 0 }; this.tween(0.42 + i * 0.05, i * 0.04, (k) => { p.k = k; const q = ease.in(k); this.fx.spark(lerp(x, 0, q) + Math.sin(k * 3.14) * (x > 0 ? 0.8 : -0.8), lerp(y, Y(TOY.y), q), 0.7, { life: 0.22, size: 0.3 - i * 0.06, color: col }); }, i ? null : () => this.toy.poke(0.35)); } }); }
    fall(e) {
        let max = 0, n = 0; const g = 52; for (const m of e.moved) {
            let t = this.tokens.get(m.id); if (!t) { t = this.tokens.add(m.t || { id: m.id, c: 0 }, m.c, m.r0); }
            const y0 = m.r0 + 0.5, y1 = m.r1 + 0.5, dist = Math.abs(y1 - y0), T = Math.sqrt((2 * dist) / g), delay = m.c * 0.012 + (m.born ? 0.02 : 0); if (m.born) t.s = 0; t.y = y0; max = Math.max(max, T + delay); n++;
            this.tween(T, delay, (k) => { t.y = y0 + (y1 - y0) * k * k; if (m.born) t.s = e.up ? Math.min(1, Math.max(0, (H + 1.1 - t.y) * 1.4)) : Math.min(1, Math.max(0, (t.y + 0.65) * 1.6)); }, () => { t.s = 1; t.y = y1; this.land(t); if (n < 30 || m.c % 2) this.onLand?.(m.c); });
        } return max + 0.06;
    }
    bumper(e) { const x = bx(e.i), y = by(e.i); this.gadgets.hit(e.i); this.fx.ring(x, y, 0xffffff, 0.9, 0.25); this.fx.glow(x, y, this.table.hues[0], 1, 0.22); this.fx.burst(x, y, this.table.hues[0], 8, 4); this.stage.light(x, y, 1.5, this.table.hues[0], 18, 0.2); this.stage.kick(0.1); if (e.pop && e.by !== 'ball') { this.fx.ring(x, y, this.table.hues[1], 2, 0.4); this.fx.pop(x, y + 0.2, 'POP!', '#fff', 1.4); this.stage.kick(0.25); return 0.12; } return e.by === 'ball' ? 0 : 0.05; }
    target(e) { this.gadgets.hit(e.i, 1); this.fx.burst(bx(e.i), by(e.i), 0xffe0c0, 10, 3); this.stage.kick(0.08); return e.by === 'ball' ? 0 : 0.05; }
    bank(e) { for (const i of e.cells) { this.fx.ring(bx(i), by(i), 0xffd23a, 1.2, 0.5); } this.fx.pop(bx(e.cells[1]) * 0.75, by(e.cells[1]), 'BANK ' + short(e.pts), '#ffd23a', 1.5); this.board.say('TARGET BANK', { fx: 'flash', now: true }); this.table.play('chase', 0.9); return 0.15; }
    reset(e) { for (const i in this.gadgets.at) { const o = this.gadgets.at[i]; if (o.k === e.k) o.n = 0; } }
    sink(e) { this.gadgets.hit(e.i, 1); this.fx.ring(bx(e.i), by(e.i), 0xffffff, 0.8, 0.3); return 0.05; }
    kickout(e) { const o = this.gadgets.at[e.i], x = bx(e.i), y = by(e.i), T = { swaps: '+2 SWAPS', pfx: 'PLAYFIELD X UP', charge: 'PLUNGER CHARGE', specials: 'TWO SPECIALS', cash: 'BIG POINTS' }[e.award]; o.hit = 1; o.n = 0; this.fx.burst(x, y, 0xffd23a, 24, 6); this.stage.kick(0.25); this.board.say(T, { top: 'KICKOUT AWARD', fx: 'flash', now: true }); this.fx.pop(x, y, T, '#ffe88a', 1.3); this.table.play('chase', 0.8); const b = this.fx; for (let i = 0; i < 14; i++) b.spark(x, y, 0.8, { vx: (Math.random() - 0.5) * 3, vy: 6 + Math.random() * 5, g: 9, life: 0.8, size: 0.25, color: 0xffffff }); return 0.45; }
    coil(e) { this.gadgets.hit(e.i, e.n); this.fx.ring(bx(e.i), by(e.i), 0x3ae0ff, 0.7 + e.n * 0.1, 0.3); if (e.n === 4) this.board.say('MAGNET READY', { fx: 'flash' }); return 0.03; }
    magnet(e) { const x = bx(e.i), y = by(e.i); this.gadgets.hit(e.i, 0); for (let i = 0; i < 3; i++) this.later(i * 0.1, () => this.fx.ring(x, y, 0x3ae0ff, 2.6 - i * 0.7, 0.4)); for (let i = 0; i < 8; i++) this.fx.bolt(x, y, x + Math.cos(i * 0.785) * 1.2, y + Math.sin(i * 0.785) * 1.2, 0x8af0ff, i * 0.02); this.stage.light(x, y, 1.5, 0x3ae0ff, 40, 0.6); this.stage.kick(0.25); this.board.say('MAGNA-SAVE', { fx: 'flash', now: true }); return 0.35; }
    spin(e) { this.gadgets.hit(e.i); const x = bx(e.i), y = by(e.i); for (let i = 0; i < 3; i++) this.fx.spark(x, y, 0.6, { vx: (Math.random() - 0.5) * 5, vy: (Math.random() - 0.5) * 5, size: 0.16, color: 0xffe23a, kind: 2 }); return 0; }
    turn(e) { const d = this.table.discs[e.n]; if (d) d.want -= Math.PI / 2; const mx = d.T.c + 1, my = d.T.r + 1; for (const l of e.list) { const t = this.tokens.get(l.id); if (!t) continue; const x1 = cx(l.i) + 0.5, y1 = ry(l.i) + 0.5, a1 = Math.atan2(y1 - my, x1 - mx), a0 = a1 - Math.PI / 2; this.tween(0.24, 0, (k) => { const a = lerp(a0, a1, ease.io(k)); t.x = mx + Math.cos(a) * 0.7071; t.y = my + Math.sin(a) * 0.7071; t.z = Math.sin(k * Math.PI) * 0.2; }, () => { t.x = x1; t.y = y1; t.z = 0; }); } this.fx.ring(X(mx), Y(my), 0xff3ac0, 1.7, 0.4); return 0.28; }
    morph(e) { e.list.forEach((l, n) => { const t = this.tokens.get(l.id); if (!t) return; const d = n * 0.05; this.tween(0.26, d, (k) => { t.tip = k * Math.PI * 2; t.s = 1 + Math.sin(k * Math.PI) * 0.35; if (k > 0.5) { t.sp = l.sp; t.c = l.c; } }, () => { t.tip = 0; t.s = 1; t.sp = l.sp; t.c = l.c; }); this.later(d, () => { this.fx.burst(bx(l.i), by(l.i), HUES[l.c] ?? 0xffffff, 10, 3, { kind: 2 }); if (e.by === 'toy') this.fx.beam(0, Y(TOY.y), bx(l.i), by(l.i), this.table.hues[0], 0.35, 0.3); }); }); return 0.3 + e.list.length * 0.05; }
    combo(e) { const x = bx(e.b), y = by(e.b); this.fx.glow(x, y, 0xffffff, 2, 0.4); this.freeze(0.12); this.board.say({ cross: 'CROSSED LANES', wide: 'TRIPLE LANES', big: 'BIG BUMPER', silver: 'SILVERBALL', all: 'SILVER STORM' }[e.kind], { fx: 'flash', now: true, hold: 1.2 }); return e.kind === 'all' ? 0.3 : 0.1; }
    call(e) { const big = e.tier; this.board.say(e.name, { top: `COMBO ${e.combo}`, fx: 'flash', now: true, hold: 1.3 }); this.onBanner?.(e.name, e.pts, big); this.fx.confetti(0, 1, 14 + big * 14); if (big >= 3) { this.fx.shower(big * 9); this.freeze(0.16); } this.table.play(big >= 3 ? 'rain' : 'chase', 0.8 + big * 0.3); this.stage.kick(0.12 * big); this.toy.poke(1); this.cat.perform(0.9 + big * 0.3); this.flapAll(); this.stage.light(0, 2, 3, this.table.hues[big % 3], 45, 0.6); return this.G.phase === 'ball' ? 0 : 0.12; }
    lit(e) { this.board.say(e.two ? 'MULTIBALL IS LIT' : 'PLUNGER IS LIT', { fx: 'flash' }); this.fx.ring(LANE, -5, 0xffd23a, 1, 0.6); this.fx.burst(LANE, -5, 0xffd23a, 16, 3); return 0; }
    letters(e) { this.board.say(e.word, { top: 'BONUS X UP', fx: 'flash', now: true }); this.table.play('rain', 1.2); for (const L of this.table.letters) { L.k = 1; this.fx.ring(L.p.position.x + 0.37, L.p.position.y - 0.37, 0xffd23a, 1.4, 0.6); } this.fx.confetti(0, 0, 30); return 0.3; }
    egg(e) { for (const l of e.list) { const t = this.tokens.get(l.id); if (!t) continue; this.tokens.map.delete(l.id); this.tokens.dying.push(t); const y = t.y; this.tween(0.55, 0, (k) => { t.y = y + k * 1.9; t.z = Math.sin(k * 3.14) * 0.9; t.s = 1 + Math.sin(k * 3.14) * 0.35 - k * 0.5; }, () => { t.s = 0; }); this.fx.pop(bx(l.i), by(l.i), 'SAFE!', '#fff0c0', 1.4); this.fx.burst(bx(l.i), by(l.i), 0x3ac07a, 20, 4, { kind: 2 }); } this.board.say('EGG HOME SAFE', { fx: 'flash', now: true }); this.toy.poke(1.2); return 0.45; }
    belt(e) { for (const b of this.table.belts) b.kick = 1; for (const l of e.list) { const t = this.tokens.get(l.id); if (!t) continue; const x1 = cx(l.i) + 0.5, x0 = t.x; if (l.wrap) this.tween(0.28, 0, (k) => { if (k < 0.5) { t.x = x0 + l.d * k * 1.4; t.s = 1 - k * 2; } else { t.x = x1 - l.d * (1 - k) * 1.4; t.s = k * 2 - 1; } }, () => { t.x = x1; t.s = 1; }); else this.tween(0.28, 0, (k) => { t.x = lerp(x0, x1, ease.io(k)); t.rot = Math.sin(k * 6.28) * 0.08; }, () => { t.x = x1; t.rot = 0; }); } return 0.3; }
    freeze_({ i }) { const t = this.tokens.get(this.idAt(i)); if (t) t.ice = 1; this.fx.burst(bx(i), by(i), 0xcfeaff, 14, 2, { kind: 2 }); }
    crack(e) { const t = this.tokens.get(this.idAt(e.i)); if (t) t.ice = 0; this.fx.burst(bx(e.i), by(e.i), 0xbfeaff, 8, 3, { kind: 1, size: 0.12 }); }
    shuffle(e) { if (e.by === 'stuck') this.board.say('NO MOVES  SHAKE UP', { now: true }); for (const l of e.list) { const t = this.tokens.get(l.id); if (!t) continue; const x0 = t.x, y0 = t.y, x1 = cx(l.i) + 0.5, y1 = ry(l.i) + 0.5, a = Math.random() * 6.28; t.c = l.c; this.tween(0.42, Math.random() * 0.06, (k) => { const q = ease.io(k), s = Math.sin(k * 3.14); t.x = lerp(x0, x1, q) + Math.cos(a) * s * 0.4; t.y = lerp(y0, y1, q) + Math.sin(a) * s * 0.4; t.z = s * 0.9; t.rot = s * 0.7; }, () => { t.x = x1; t.y = y1; t.z = 0; t.rot = 0; }); } return 0.5; }
    nudge(e) { this.stage.kick(0.25, e.d * 0.5); for (const t of this.tokens.map.values()) this.tween(0.3, Math.random() * 0.03, (k) => { t.rot = Math.sin(k * 12) * (1 - k) * 0.25; }, () => { t.rot = 0; }); this.board.say(e.warn > 1 ? 'DANGER  DANGER' : 'DANGER', { fx: 'flash', now: true, hold: 0.9 }); this.toy.poke(0.5); return 0; }
    tilt() { this.board.say('TILT', { fx: 'flash', now: true, hold: 1.8, top: '' }); this.table.play('out', 1.9); this.stage.giT = 0.25; this.later(1.8, () => { this.stage.giT = 1; }); this.stage.kick(0.5); return this.G.phase === 'ball' ? 0 : 1.7; }
    toy_(e) { this.onBanner?.(`${this.m.toy.name.toUpperCase()}!`, e.pts, 2); this.board.say(this.m.toy.name, { top: 'SHOWTIME', fx: 'flash', now: true, hold: 1.4 }); this.toy.perform(2.6); this.cat.poke(1); this.table.play('rain', 1.6); this.stage.kick(0.25); this.fx.confetti(0, 4, 40, 3); this.fx.ring(0, Y(TOY.y), this.table.hues[0], 2.4, 0.6); this.stage.light(0, Y(TOY.y), 2, this.table.hues[0], 50, 0.8); return 0.75; }
    pfx() { if (this.st.pfx > 1) { this.board.say(`PLAYFIELD X${this.st.pfx}`, { fx: 'flash' }); this.table.play('sweep', 0.7); } }
    settle(e) { if (e.streak >= 3 && this.G.phase !== 'ball') this.board.say(`HOT STREAK ${e.streak}`, { hold: 1 }); return 0.03; }
    // ---- the ball
    launch(e) { this.table.pull = 0; this.trail.length = 0; this.board.say(e.n > 1 ? 'MULTIBALL' : 'BALL IN PLAY', { fx: 'flash', now: true, top: e.n > 1 ? 'MULTIBALL' : null }); this.table.play('sweep', 0.8); this.stage.kick(0.2); if (e.n > 1) { this.fx.confetti(0, 2, 50); this.onBanner?.('MULTIBALL', null, 3); } this.fx.beam(LANE, -5, LANE, 4, 0xffffff, 0.6, 0.35); return 0; }
    skill(e) { this.onBanner?.('SKILL SHOT', e.pts, 2); this.board.say('SKILL SHOT', { fx: 'flash', hold: 1.2 }); const x = X(e.lane + 0.5); this.fx.ring(x, Y(-0.3), 0xffd23a, 1.6, 0.6); this.fx.burst(x, Y(-0.3), 0xffd23a, 26, 5, { kind: 2 }); }
    toyhit(e) { this.toy.poke(1.2); this.fx.ring(0, Y(TOY.y), this.table.hues[1], 1.5, 0.35); this.fx.burst(X(e.x), Y(e.y), this.table.hues[1], 12, 4); this.stage.kick(0.12); }
    flip(e) { void e; } saved() { this.board.say('BALL SAVED', { fx: 'flash', now: true }); this.onBanner?.('BALL SAVED', null, 1); } out() { this.stage.kick(0.05); }
    drain(e) { this.trail.length = 0; this.board.say(`${e.hits} TOKENS HIT`, { top: 'BALL DRAINED', now: true, hold: 1.4 }); return 0.5; }
    // ---- the frame of the game
    mission(e) { this.onBanner?.('MISSION COMPLETE', e.pts, 3); this.board.say(e.name, { top: 'MISSION COMPLETE', fx: 'flash', now: true, hold: 1.8 }); this.table.play('rain', 2); this.fx.confetti(-2, -4, 50, 9); this.fx.confetti(2, -4, 50, 9); this.fx.shower(16); this.toy.poke(1.3); this.cat.perform(2); this.flapAll(); return 1.3; }
    next(e) { this.board.say(e.name, { top: `MISSION ${e.n + 1}`, hold: 2 }); return 0.1; }
    lastcall() { this.onBanner?.('LAST CALL', null, 3); this.board.say('LAST CALL', { fx: 'flash', now: true, hold: 1.6 }); this.table.play('rain', 4); return 0.9; }
    won(e) { this.board.say('MACHINE CLEARED', { fx: 'flash', now: true, hold: 3 }); this.table.play('rain', 5); this.fx.shower(60); this.fx.confetti(0, -3, 120, 11); this.toy.perform(4); this.cat.perform(4); void e; return 1.6; }
    ballend(e) { this.board.say(`BONUS ${e.bonus.toLocaleString('en-US')} X${e.x}`, { top: e.again ? 'SHOOT AGAIN' : 'END OF BALL', now: true, hold: 1.8 }); this.table.play('sweep', 1.4); this.stage.kick(0.1); return 1.7; }
    ballup(e) { this.board.say(e.again ? 'SHOOT AGAIN' : `BALL ${e.ball}`, { fx: 'flash', now: true }); return 0.4; }
    lost() { this.board.say('GAME OVER', { now: true, hold: 3 }); this.table.play('sweep', 1); this.stage.giT = 0.6; return 0.9; }
    match(e) { this.stage.giT = 1; if (e.won) { this.fx.shower(30); this.fx.confetti(0, -2, 70); this.table.play('rain', 2); } return 0.2; }

    // ------------------------------------------------------------------
    later(d, f) { this.tw.push({ t: -d, d: 0.0001, f: () => {}, end: f }); }
    freeze(t) { if (!this.calm) this.slowT = Math.max(this.slowT, t); }
    flapAll() { this.table.flap.l = this.table.flap.r = 1; }
    pickCell(px, py) { const p = this.stage.toTable(px, py); if (!p) return -1; const c = Math.floor(p[0] + W / 2), r = Math.floor(H / 2 - p[1]); return c < 0 || r < 0 || c >= W || r >= H ? -1 : r * W + c; }
    /** Is this point on a turntable's hub? */
    pickHub(px, py) { const p = this.stage.toTable(px, py); if (!p) return -1; return this.table.discs.findIndex((d) => Math.hypot(p[0] - X(d.T.c + 1), p[1] - Y(d.T.r + 1)) < 0.34); }
    /** pad: what the controls cover. close: a short screen looks at the board alone until the ball is out. */
    layout(pad, portrait, close = false, glide = false) {
        const s = this.stage; let gh = 2.3; if (s.h < 500 && !portrait) { gh = 0.3; if (this.table.gh !== gh) this.table.setGlass(gh); const c = this.table.corners.map((p) => [...p]); if (close) c[0][1] = c[1][1] = -4.35; s.frame(pad, c, glide); return; } if (portrait) { gh = 1.6; this.table.setGlass(gh); s.frame(pad, this.table.corners); const d0 = s.dist; for (let g = 5; g > 1.6; g -= 0.3) { this.table.setGlass(g); s.frame(pad, this.table.corners); if (s.dist < d0 * 1.012) { gh = g; break; } } } this.table.setGlass(gh); s.frame(pad, this.table.corners);
    }
    frame(dt0, time, { aim = null } = {}) {
        this.slowT = Math.max(0, this.slowT - dt0); this.scale = this.slowT > 0 ? 0.25 : 1; const dt = dt0 * this.scale, G = this.G; this.time = time; if (!G) { this.stage.update(dt0, time); this.stage.render(); return; }
        for (let i = 0; i < this.tw.length; i++) { const w = this.tw[i]; w.t += dt * this.speed; if (w.t < 0) continue; const k = Math.min(1, w.t / w.d); w.f(k); if (k >= 1) { this.tw.splice(i--, 1); w.end?.(); } }
        this.tokens.dying = this.tokens.dying.filter((t) => t.s > 0.01 || t.live); this.pump(dt);
        const balls = G.phase === 'ball' && !this.queue.length ? G.balls : []; this.ballG.forEach((m, i) => { const b = balls[i]; m.visible = !!b && !(b.wait > 0); if (!m.visible) return; const px = X(b.x), py = Y(b.y); m.rotation.x -= (py - m.position.y) / BALL.r; m.rotation.y += (px - m.position.x) / BALL.r; m.position.set(px, py, 0.33); const v = Math.hypot(b.vx, b.vy); if (v > 3) this.fx.spark(px, py, 0.3, { life: 0.28, size: 0.12 + v * 0.022, color: this.table.hues[i % 3] }); });
        const lit = G.phase === 'idle' && this.st.charge >= 100 && !this.busy; this.aim.visible = lit; if (lit) { this.aim.position.set(X(G.skill + 0.5), Y(-0.35) + Math.sin(time * 6) * 0.07, 0.3); this.aim.material.emissiveIntensity = 0.9 + 0.6 * Math.sin(time * 9); } this.ghost.visible = aim !== null; if (aim !== null) { this.ghost.position.set(X(entryX(aim)), Y(-0.05), 0.35); this.ghost.material.emissiveIntensity = 1; this.table.pull = aim; } else this.table.pull = 0;
        this.table.update(dt, time, G, this.st, this.calm); this.gadgets.update(dt, time); this.toy?.update(dt, time, 0); this.cat?.update(dt, time, 0.5); this.tokens.frame(time, this.calm); this.fx.update(dt); this.stage.update(dt0, time); this.stage.render();
    }
}
export const snapshot = (G) => ({ score: G.score, charge: G.charge, pfx: G.pfx, pfxT: G.pfxT, bonusX: G.bonusX, swaps: G.swaps, ball: G.ball, fed: G.toy.fed, mi: G.mi, prog: [...G.prog], combo: 0, streak: G.streak, heat: G.pfx + G.streak - 1 });
export { short };

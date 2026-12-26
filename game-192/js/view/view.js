// Shows the game. Plays G.events one after another on a mirror of the state, then settles on the state itself.
// Reads G; never changes it. `busy` is true while anything is still being shown.

import { THREE, Build, paint, W, H, D, T, U } from './kit.js';
import { ROOMS, ROOM_IDS, EDGES, EDGE, LINKS, SHAFTS } from '../sim/data/ship.js';
import { KINDS } from '../sim/data/rules.js';
import { visible, barrier } from '../sim/core.js';
import { buildRooms, buildHull, boxOf, shaftX, X0, Y0 } from './ship.js';
import { Beast, Cat, Bot } from './beasts.js';
import { Fx } from './fx.js';
import { Stage } from './stage.js';
import { Over } from './over.js';

const SLOT = [0.25, -0.75, 1.15, -1.5, 0.75, -0.3, 1.6, -1.1];
const floorY = (id) => boxOf(id).y0;
const DOORH = 2.05;

export class View {
    constructor(canvas, over, opts = {}) {
        this.stage = new Stage(canvas, opts.quality); const S = this.stage.scene;
        this.rooms = buildRooms(S); this.hull = buildHull(S); this.fx = new Fx(S); this.over = new Over(over, this);
        this.box = Object.fromEntries(ROOM_IDS.map((id) => [id, boxOf(id)]));
        this.doors = {}; this.cars = {}; this.crates = {}; this.buildFittings(S);
        this.beasts = new Map(); this.cat = new Cat(); this.catA = this.actor(this.cat, 'med'); S.add(this.cat.g); this.cat.g.visible = false;
        this.bots = []; this.queue = []; this.wait = 0; this.sel = 'ward'; this.hover = null; this.rate = 1; this.nums = true; this.onEvent = null; this.G = null; this.state = {}; this.frost = {}; this.forecast = null; this.idle = 0;
        this.vine = this.buildVine(); S.add(this.vine);
        for (const id of ROOM_IDS) this.state[id] = { wet: 0, fire: 0, alarm: 0, dim: 1, pick: 0 };
    }
    get busy() { return this.queue.length > 0 || this.wait > 0; }

    // ------------------------------------------------------------------ fittings: doors, lifts, crates
    buildFittings(S) {
        const steel = this.fitMat = paint(); steel.uniforms.uMin.value.set(-60, -60, -60); steel.uniforms.uMax.value.set(60, 60, 60); steel.uniforms.uLamp.value.setRGB(0, 0, 0); steel.uniforms.uTint.value.setRGB(0.42, 0.46, 0.52); steel.uniforms.uAct.value = 0.6;
        for (const e of EDGES) {
            if (e.kind === 'shaft') continue;
            const g = new THREE.Group(), slab = new THREE.Group(), B = new Build(), light = new THREE.MeshBasicMaterial({ color: 0x40ffa0, toneMapped: false }), flat = e.kind !== 'door'; g.add(slab); S.add(g);
            const len = flat ? 0.95 : DOORH, bars = e.kind === 'grille';
            if (bars) for (let i = 0; i < 6; i++) B.box(-0.4 + i * 0.16, 0, 0, 0.05, 0.12, D * 0.62, 0xa8b0b4); else if (flat) { B.box(0, 0, 0, len, 0.2, D * 0.72, 0x8a939c); B.box(0, 0, D * 0.36, len, 0.22, 0.06, 0xc89a40); } else { B.box(0, 0, 0.3, 0.2, len, D - 0.75, 0x8a939c); for (let i = 0; i < 4; i++) B.box(0, -0.75 + i * 0.5, D / 2 - 0.06, 0.24, 0.12, 0.06, 0xc89a40); }
            slab.add(B.mesh(steel)); const strip = new THREE.Mesh(new THREE.BoxGeometry(flat ? 0.5 : 0.1, flat ? 0.06 : 0.42, 0.05), light); strip.position.set(0, flat ? 0.0 : DOORH / 2 + 0.38, D / 2 + 0.08); g.add(strip); if (flat) strip.position.y = 0;
            const cr = new Build(); cr.box(0, 0.4, 0, 0.8, 0.8, 0.8, 0xa87a42); for (const k of [-1, 1]) { cr.box(0, 0.4 + k * 0.33, 0.41, 0.82, 0.1, 0.04, 0x5c4326); cr.box(k * 0.33, 0.4, 0.41, 0.1, 0.82, 0.04, 0x5c4326); } const crate = cr.mesh(steel); crate.visible = false; S.add(crate);
            let x, y; if (flat) { x = shaftX(e); y = Y0 - Math.max(ROOMS[e.a].r, ROOMS[e.b].r) * H; } else { x = X0 + ROOMS[e.b].c * W; y = floorY(e.a) + DOORH / 2; crate.position.set(x, floorY(e.a), 0.75); }
            g.position.set(x, y, 0); this.doors[e.id] = { e, g, slab, light, crate, x, y, k: e.shut ? 1 : 0, want: e.shut ? 1 : 0, hp: 2, broken: false, jolt: 0 };
        }
        for (const s in SHAFTS) {
            const B = new Build(), x = shaftX(EDGES.find((e) => e.shaft === s)); B.box(0, 0.06, -0.3, 1.1, 0.12, 1.7, 0x6a747e); B.box(0, 2.3, -0.3, 1.1, 0.12, 1.7, 0x6a747e); B.box(0, 1.2, -1.1, 1.1, 2.2, 0.06, 0x7a5a3c); for (const k of [-1, 1]) for (const z of [-1.1, 0.5]) B.box(k * 0.52, 1.2, z, 0.07, 2.3, 0.07, 0xd0a040); B.box(0, 2.2, -0.3, 0.7, 0.05, 0.5, 0xffe0a0, 2.0); for (let i = 0; i < 5; i++) B.box(0, 0.3 + i * 0.2, 0.5, 1.05, 0.035, 0.03, 0xd0a040);
            const m = B.mesh(steel); S.add(m); m.position.x = x; this.cars[s] = { m, x, at: 0, y: floorY(SHAFTS[s].rooms[0]), broken: false };
        }
        for (const id of ROOM_IDS) this.crates[id] = [0, 1, 2].map((i) => { const B = new Build(); B.box(0, 0.3, 0, 0.6, 0.6, 0.6, 0xc0904e); for (const k of [-1, 1]) { B.box(0, 0.3 + k * 0.25, 0.31, 0.62, 0.08, 0.03, 0x6a4c2a); B.box(k * 0.25, 0.3, 0.31, 0.08, 0.62, 0.03, 0x6a4c2a); } const m = B.mesh(steel), b = boxOf(id); m.position.set(b.x1 - 0.5 - (i % 2) * 0.66, b.y0 + (i > 1 ? 0.6 : 0), 0.85); m.visible = false; S.add(m); return m; });
    }
    buildVine() { const B = new Build(), b = boxOf('hydro'); for (let i = 0; i < 46; i++) { const x = b.x0 + 0.4 + (i / 46) * (b.x1 - b.x0 - 0.8), h = 0.4 + Math.abs(Math.sin(i * 3.7)) * 0.9; B.cone(x, b.y0 + h / 2, 0.2 + Math.sin(i * 2.1) * 0.9, 0.05, h, i % 3 ? 0x5ab04a : 0x9ae060, 0.12, Math.sin(i) * 0.5, 0, Math.cos(i * 1.7) * 0.6); if (i % 5 === 0) B.ball(x, b.y0 + h, 0.3 + Math.sin(i * 2.1) * 0.9, 0.08, 0xff90d0, 0.6); } const m = B.mesh(this.rooms?.hydro?.mat || paint()); m.visible = false; return m; }

    // ------------------------------------------------------------------ actors
    actor(o, room, x = null) { const b = boxOf(room); return { o, room, x: x ?? b.cx, y: b.y0, path: [], v: 0, z: 0.35 }; }
    spot(room, slot = 0) { const b = this.box[room]; if (room === 'med') return b.cx + [0.95, 0.35, 1.5, -0.2][slot % 4]; return b.cx + SLOT[slot % SLOT.length] * (ROOMS[room].w > 1 ? 1.5 : 1); }
    catSpot(room) { return room === 'med' ? this.box.med.cx - 0.25 : this.box[room].cx - 0.95; }
    /** Points to walk from here to a spot in the next room. */
    way(e, from, to, sx, ex) { const ya = floorY(from), yb = floorY(to); if (e.kind === 'door') return [[ex, yb]]; const x = shaftX(e); void sx; return [[x, ya], [x, yb], [ex, yb]]; }
    /** Rooms from a to b, the short way. */
    route(a, b) { const prev = { [a]: null }, q = [a]; while (q.length) { const c = q.shift(); if (c === b) break; for (const l of LINKS[c]) if (!(l.to in prev)) { prev[l.to] = { c, e: l.e }; q.push(l.to); } } const out = []; for (let c = b; prev[c]; c = prev[c].c) out.unshift({ e: prev[c].e, from: prev[c].c, to: c }); return out; }
    go(A, pts, dur) { A.path = pts.slice(); let l = 0, x = A.x, y = A.y; for (const p of pts) { l += Math.hypot(p[0] - x, p[1] - y); [x, y] = p; } A.v = l / Math.max(0.05, dur); }
    walk(A, dt) {
        let left = A.v * dt, moved = 0; const x0 = A.x;
        while (A.path.length && left > 0) { const [px, py] = A.path[0], dx = px - A.x, dy = py - A.y, d = Math.hypot(dx, dy); if (d <= left) { A.x = px; A.y = py; left -= d; moved += d; A.path.shift(); } else { A.x += dx / d * left; A.y += dy / d * left; moved += left; if (Math.abs(dx) > 0.02) A.o.face = Math.sign(dx); left = 0; } }
        if (Math.abs(A.x - x0) > 0.004) A.o.face = Math.sign(A.x - x0); const sp = dt > 0 ? moved / dt : 0; A.o.update(dt, sp > 9 ? 9 : sp); A.o.g.position.set(A.x, A.y, A.z); this.light(A);
    }
    light(A) { const id = this.roomAt(A.x, A.y + 0.6) || A.room, R = this.rooms[id], u = A.o.mat.uniforms, v = R.mat.uniforms; u.uMin.value.copy(v.uMin.value); u.uMax.value.copy(v.uMax.value); u.uLamp.value.lerp(v.uLamp.value, 0.25); u.uDim.value += (Math.max(0.8, v.uDim.value) - u.uDim.value) * 0.2; for (const k of ['uWet', 'uFire', 'uFrost', 'uAlarm']) u[k].value += (v[k].value * (k === 'uAlarm' ? 0.35 : k === 'uFrost' ? 1 : 0.6) - u[k].value) * 0.2; }
    roomAt(x, y) { const c = Math.floor((x - X0) / W), r = Math.floor((Y0 - y) / H); if (c < 0 || c > 5 || r < 0 || r > 3) return null; return r === 1 && c < 2 ? 'hydro' : ROOM_IDS.find((id) => ROOMS[id].r === r && ROOMS[id].c === c); }
    pickRoom(cx, cy) { const p = this.stage.toWorld(cx, cy); return p && this.roomAt(p.x, p.y); }

    // ------------------------------------------------------------------ the state, all at once
    sync(G) {
        this.G = G;
        const seen = new Set();
        G.th.forEach((t) => {
            const same = G.th.filter((o) => o.room === t.room), slot = same.indexOf(t); let A = this.beasts.get(t.id);
            if (!A) { A = this.actor(new Beast(t.kind, t.kind === 'stow' ? G.resist : []), t.room, this.spot(t.room, slot)); A.o.wake = 1; this.beasts.set(t.id, A); this.stage.scene.add(A.o.g); }
            if (A.room !== t.room || !A.path.length) { const x = this.spot(t.room, slot); if (A.room !== t.room) { A.x = x; A.y = floorY(t.room); A.path = []; } else if (Math.abs(A.x - x) > 0.1 && !A.path.length) this.go(A, [[x, A.y]], 0.35); }
            A.room = t.room; A.hp = t.hp; A.max = t.max; A.kind = t.kind; A.id = t.id; A.stun = t.stun; A.o.still = t.stun; A.z = 0.1 + (slot % 3) * 0.42; A.shown = visible(G, t); A.o.g.visible = A.shown; seen.add(t.id);
        });
        for (const [id, A] of this.beasts) if (!seen.has(id)) this.drop(id, A);
        for (const id in this.doors) { const d = G.doors[id], V = this.doors[id]; V.want = d.shut && d.hp > 0 ? 1 : 0; V.hp = d.hp; V.broken = d.hp <= 0; V.crate.visible = d.crate > 0; V.wall = barrier(G, V.e); }
        for (const s in this.cars) { this.cars[s].at = G.cars[s].at; this.cars[s].broken = G.cars[s].hp <= 0; this.cars[s].hp = G.cars[s].hp; }
        for (const id of ROOM_IDS) { const R = G.rooms[id], V = this.state[id]; V.wetT = R.wet > 0; V.fireT = R.fire > 0; V.off = R.off; V.armed = R.armed; this.crates[id].forEach((m, i) => { m.visible = i < R.crates; }); }
        this.vine.visible = G.rooms.hydro.vine > 0;
        const c = G.cat, show = c.state === 'home' || c.state === 'lost' || c.state === 'spent'; this.cat.g.visible = show && G.phase !== 'x'; if (this.catA.room !== c.room || !this.catShown) { this.catA.x = this.catSpot(c.room); this.catA.y = floorY(c.room); this.catA.path = []; this.catA.room = c.room; } this.catShown = show; this.catA.z = c.room === 'med' ? 0.45 : 1.0;
        while (this.bots.length < G.bots.length) { const o = new Bot(), A = this.actor(o, 'shop'); A.z = 1.0; this.stage.scene.add(o.g); this.bots.push(A); }
        this.bots.forEach((A, i) => { const b = G.bots[i]; A.o.g.visible = !!b && !b.out; if (b && A.room !== b.room) { A.room = b.room; A.x = this.box[b.room].cx + 1.0; A.y = floorY(b.room); A.path = []; } else if (b && !A.path.length) A.x = this.box[b.room].cx + 1.0; });
    }
    drop(id, A) { this.stage.scene.remove(A.o.g); A.o.free(); this.beasts.delete(id); }
    reset(G) { this.queue.length = 0; this.wait = 0; for (const [id, A] of this.beasts) this.drop(id, A); this.fx.clear(); this.over.clear(); this.catShown = false; this.sync(G); }

    // ------------------------------------------------------------------ events
    onEvents(G, events) { this.queue.push(...events); this.G = G; }
    skip() { this.rush = true; }
    show(e) {
        const G = this.G, fx = this.fx, st = this.stage, b = e.room && this.box[e.room], A = e.id && this.beasts.get(e.id), hid = A && !A.shown;
        const at = (r, o = 0.7) => { const q = this.box[r]; return [q.cx, q.y0 + o, 0.4]; };
        switch (e.type) {
            case 'undo': this.queue.length = 0; this.sync(G); return 0;
            case 'spawn': { if (!A) { const o = new Beast(e.kind, e.kind === 'stow' ? G.resist : []), N = this.actor(o, e.room, this.spot(e.room, [...this.beasts.values()].filter((x) => x.room === e.room).length)); Object.assign(N, { id: e.id, kind: e.kind, hp: 1, max: 1, shown: !KINDS[e.kind].hidden }); const t = G.th.find((x) => x.id === e.id); if (t) { N.hp = t.hp; N.max = t.max; } o.g.visible = N.shown; this.beasts.set(e.id, N); st.scene.add(o.g); if (N.shown) { fx.burst(26, N.x, N.y + 0.4, 0.3, 1.6, [0.10, 0.07, 0.14], 0.6, 0.9, { add: 0, grow: 0.4 }); st.shake = Math.max(st.shake, 0.35); } } return 0.45; }
            case 'move': case 'shove': { if (!A) return 0; const d = e.type === 'shove' ? 0.24 : 0.34; this.go(A, this.way(EDGE[e.e], e.from, e.to, A.x, this.spot(e.to, 0)), d); A.room = e.to; if (e.type === 'shove') { A.o.hit = 0.6; } return hid ? 0.05 : d * 0.9; }
            case 'claw': { const V = this.doors[e.e]; if (A) { A.o.lunge = 1; const tx = V ? V.x : shaftX(EDGE[e.e]); A.o.face = Math.sign(tx - A.x) || 1; if (EDGE[e.e].kind === 'door') this.go(A, [[tx - A.o.face * 1.05, A.y]], 0.12); else this.go(A, [[tx - A.o.face * 0.4, A.y]], 0.12); } const x = V ? V.x : shaftX(EDGE[e.e]), y = V ? V.y : b.cy; fx.burst(18, x, y, 0.9, 3, [1.8, 0.9, 0.25], 0.07, 0.5, { a: 1, grav: 7 }); if (V) { V.jolt = 1; V.wall = e.left; } else this.cars[EDGE[e.e].shaft].hp = e.left; st.shake = Math.max(st.shake, 0.3); return 0.36; }
            case 'break': { const V = this.doors[e.e]; if (V) { V.want = 0; V.broken = true; V.wall = 0; V.crate.visible = false; fx.burst(34, V.x, V.y, 0.7, 4, [1.6, 0.7, 0.2], 0.09, 0.8, { a: 1, grav: 8 }); } else this.cars[EDGE[e.e].shaft].broken = true; st.shake = Math.max(st.shake, 0.6); return 0.22; }
            case 'attack': { if (A) A.o.lunge = 1; st.hurt = 1; st.shake = 1; return 0.75; }
            case 'pounce': { if (A) A.o.lunge = 1; return 0.2; }
            case 'catlost': { this.cat.puff = 1.6; this.cat.hit = 1; this.runCat(e.from, e.to, 0.55); const q = this.box[e.from]; fx.burst(14, q.cx - 0.9, q.y0 + 0.4, 1, 1.6, [0.5, 0.26, 0.1], 0.12, 0.8, { add: 0.2 }); return 0.7; }
            case 'cat': this.cat.g.visible = true; this.runCat(e.from, e.to, 0.42); return 0.36;
            case 'catfound': fx.burst(24, ...at('med', 1.0), 1.2, [1.2, 0.8, 0.3], 0.12, 1.2, { up: 0.8 }); return 0.7;
            case 'yowl': case 'hiss': this.cat.puff = e.type === 'hiss' ? 1.4 : 0.2; this.over.ring(this.catA.x, this.catA.y + 0.5, e.type === 'hiss' ? '#ffb060' : '#ffe0a0'); return 0.45;
            case 'nap': fx.burst(20, this.box.med.cx - 0.6, this.box.med.y0 + 1.1, 0.4, 0.6, [1.2, 0.5, 0.5], 0.14, 1.2, { up: 0.9 }); return 0.5;
            case 'hurt': if (A) { A.o.hit = 1; A.hp = e.hp; A.shown = true; A.o.g.visible = true; fx.burst(8 + e.dmg * 5, A.x, A.y + 0.8, 0.5, 2.4, [0.16, 0.06, 0.24], 0.16, 0.6, { add: 0, grav: 5 }); if (this.nums) this.over.float(e.dmg ? `−${e.dmg}` : 'shrugs it off', A.x, A.y + 1.9, e.dmg ? '#fff0d8' : '#a8b4c0', e.dmg > 2 ? 1.4 : 1); st.shake = Math.max(st.shake, 0.18 * e.dmg); } return 0.3;
            case 'die': case 'eject': if (A) { if (e.type === 'eject') { const out = ROOMS[e.room].c === 0 ? -1 : 1; for (let i = 0; i < 40; i++) fx.put(this.box[e.room].cx + (Math.random() - 0.5) * 3, this.box[e.room].y0 + Math.random() * 2.4, Math.random(), out * (6 + Math.random() * 9), 0, 0, 0.5, 0.6, 0.7, 0.4, 0.16, 0.6, { add: 0.5 }); } fx.burst(44, A.x, A.y + 0.7, 0.4, 2.6, [0.07, 0.04, 0.10], 0.5, 1.0, { add: 0, grow: 0.5 }); fx.burst(20, A.x, A.y + 0.8, 0.5, 3, [0.9, 0.75, 1.1], 0.08, 0.8, { grav: 3 }); this.drop(e.id, A); st.shake = Math.max(st.shake, 0.5); } return 0.45;
            case 'stun': if (A) { A.o.still = e.n; A.stun = e.n; if (this.nums && A.shown) this.over.float('loses a turn', A.x, A.y + 2.2, '#9adfff', 0.85); } return 0.12;
            case 'stunned': if (A) { A.o.still = e.left; A.stun = e.left; } return hid ? 0 : 0.08;
            case 'snare': if (A) { A.o.hit = 0.5; this.vine.visible = false; fx.burst(30, A.x, A.y + 0.5, 0.5, 2, [0.3, 0.8, 0.2], 0.12, 0.8, { add: 0.4 }); } return 0.3;
            case 'vine': this.vine.visible = true; return 0.2;
            case 'cling': if (A && this.nums) this.over.float('clings on', A.x, A.y + 2.1, '#ffb090'); return 0.35;
            case 'cycle': { const q = this.box[e.room], out = ROOMS[e.room].c === 0 ? -1 : 1; this.state[e.room].armed = 0; for (let i = 0; i < 90; i++) fx.put(q.x0 + Math.random() * (q.x1 - q.x0), q.y0 + Math.random() * (q.y1 - q.y0), (Math.random() - 0.3) * 2, out * (5 + Math.random() * 12), 0, 0, 0.55, 0.65, 0.75, 0.4, 0.05 + Math.random() * 0.2, 0.7, { add: 0.5 }); st.shake = Math.max(st.shake, 0.7); return 0.4; }
            case 'sys': return this.system(e, b);
            case 'fire': this.state[e.room].fireT = true; this.state[e.room].wetT = false; return 0.25;
            case 'fireout': this.state[e.room].fireT = false; fx.steam(b, 24); return 0.12;
            case 'acid': this.state[e.room].off = 1; fx.burst(24, ...at(e.room, 1.4), 1.6, [0.7, 0.95, 0.15], 0.13, 0.9, { grav: 5 }); return 0.2;
            case 'shot': { const q = this.box[e.room], tx = A ? A.x : this.box[e.to].cx, ty = A ? A.y + 0.8 : this.box[e.to].cy; fx.line([[q.cx, q.y1 - 0.35, 0.6], [tx, ty, 0.5]], '#ffd890', 0.16, 0.06); fx.burst(10, q.cx, q.y1 - 0.35, 0.6, 1.5, [2, 1.4, 0.6], 0.2, 0.2); return 0.14; }
            case 'lure': this.over.ring(b.cx, b.cy, '#8affd8', 3); return 0.4;
            case 'heard': if (A && A.shown) this.over.float('?', A.x, A.y + 2.2, '#8affd8', 1.3); return 0.06;
            case 'lift': { this.cars[e.shaft].at = e.to; this.cars[e.shaft].fast = 1; return 0.5; }
            case 'push': { const V = this.doors[e.e]; V.crate.visible = true; V.wall = (V.wall || 0) + 3; const L = this.crates[e.room].filter((m) => m.visible); if (L.length) L[L.length - 1].visible = false; this.go(this.catA, [[V.x - Math.sign(V.x - this.catA.x) * 0.9, this.catA.y], [this.catSpot(e.room), this.catA.y]], 0.5); st.shake = Math.max(st.shake, 0.25); return 0.45; }
            case 'drop': { const L = this.crates[e.from].filter((m) => m.visible); if (L.length) L[L.length - 1].visible = false; const x = this.cars[e.shaft].x, y0 = this.box[e.from].y0, y1 = this.box[e.room].y0; fx.line([[x, y0, 0.4], [x, y1 + 0.3, 0.4]], '#c89858', 0.4, 0.5); fx.burst(30, x, y1 + 0.3, 0.4, 3, [0.7, 0.5, 0.25], 0.14, 0.7, { add: 0.2, grav: 6 }); st.shake = 0.8; return 0.45; }
            case 'bot': { const B = this.bots[e.i]; if (!B) return 0; const pts = []; for (const s of this.route(e.from, e.to)) pts.push(...this.way(s.e, s.from, s.to, 0, this.box[s.to].cx + 1.0)); this.go(B, pts, 0.55); B.room = e.to; return 0.55; }
            case 'mend': { const q = this.box[e.room]; fx.burst(20, q.cx + 0.9, q.y0 + 0.7, 1, 2.2, [0.6, 1.3, 1.8], 0.07, 0.6, { a: 1, grav: 6 }); if (this.doors[e.what]) { this.doors[e.what].broken = false; } else if (this.state[e.what]) this.state[e.what].off = 0; return 0.25; }
            case 'botlost': fx.burst(40, this.box[e.room].cx + 1, this.box[e.room].y0 + 0.4, 1, 3.4, [1.8, 1.1, 0.3], 0.1, 0.8, { a: 1, grav: 7 }); for (const B of this.bots) if (B.room === e.room) B.o.g.visible = false; if (A) A.o.lunge = 1; return 0.4;
            case 'defib': fx.bolt(this.box.med, 6); st.shake = 0.7; return 0.35;
            case 'door': { const V = this.doors[e.e]; V.want = e.shut ? 1 : 0; V.wall = e.shut ? Math.max(1, V.hp) : 0; return 0.16; }
            case 'dawn': st.dawnT = 1; return 1.3;
            case 'dead': st.hurt = 1.4; return 1.2;
            case 'enemy': return 0.12;
            default: return 0;
        }
    }
    system(e, b) {
        const fx = this.fx;
        if (e.s === 'steam') { fx.steam(b); return 0.4; }
        if (e.s === 'water') { this.state[e.room].wetT = true; for (let i = 0; i < 60 * ROOMS[e.room].w; i++) fx.put(b.x0 + Math.random() * (b.x1 - b.x0), b.y0 + Math.random() * 2.6, (Math.random() - 0.3) * 2, 0, -4 - Math.random() * 3, 0, 0.35, 0.7, 0.85, 0.35, 0.05, 0.6, { floor: b.y0 }); return 0.4; }
        if (e.s === 'arc') { fx.bolt(b, e.wet ? 9 : 4); this.stage.shake = Math.max(this.stage.shake, e.wet ? 0.5 : 0.2); return 0.3; }
        if (e.s === 'cryo') { this.frost[e.room] = 3.5; fx.ice(b); return 0.45; }
        if (e.s === 'flame') { fx.burst(80, b.cx, b.y0 + 0.4, 0.3, 3.4, [1.9, 0.75, 0.15], 0.6, 0.6, { a: 0.2 }); this.stage.shake = Math.max(this.stage.shake, 0.5); return 0.35; }
        if (e.s === 'grav') { this.over.ring(b.cx, b.cy, '#c0a0ff'); return 0.25; }
        if (e.s === 'airlock') { this.state[e.room].armed = 1; return 0.3; }
        return 0.2;
    }
    runCat(from, to, dur) { const pts = []; for (const s of this.route(from, to)) pts.push(...this.way(s.e, s.from, s.to, 0, this.catSpot(s.to))); this.go(this.catA, pts, dur); this.catA.room = to; }

    // ------------------------------------------------------------------ a frame
    frame(G, dt, time, playing) {
        this.G = G; let left = dt * this.rate * (this.rush ? 8 : Math.max(1, this.queue.length / 14));
        if (this.wait > 0) this.wait -= left;
        let n = 0; while (this.wait <= 0 && this.queue.length && n++ < 40) { const e = this.queue.shift(); this.wait += this.show(e); this.onEvent?.(e); }
        if (!this.queue.length && this.wait <= 0) { this.wait = 0; this.rush = false; if (this.wasBusy) this.sync(G); }
        this.wasBusy = this.busy;
        const adt = dt * (this.rush ? 3 : 1), st = this.stage;
        for (const A of this.beasts.values()) this.walk(A, adt); if (this.catA.o.g.visible) this.walk(this.catA, adt); for (const B of this.bots) if (B.o.g.visible) this.walk(B, adt);
        for (const id in this.doors) { const V = this.doors[id]; V.k += (V.want - V.k) * Math.min(1, dt * 14); V.jolt = Math.max(0, V.jolt - dt * 4); const j = V.jolt * Math.sin(time * 90) * 0.05; if (V.e.kind === 'door') { const q = 0.1 + 0.9 * V.k; V.slab.scale.y = q; V.slab.position.set(j, (1 - q) * DOORH / 2, 0); } else { const q = 0.12 + 0.88 * V.k; V.slab.scale.x = q; V.slab.position.set((1 - q) * 0.46, j, 0); } V.slab.visible = !V.broken; const sh = V.want > 0; V.light.color.setRGB(...(V.broken ? [0.6 + 0.4 * Math.sin(time * 9 + V.x), 0.05, 0.03] : sh ? [2.2, 0.75, 0.12] : [0.12, 1.1, 0.7])); }
        for (const s in this.cars) { const C = this.cars[s], y = floorY(SHAFTS[s].rooms[C.at]), d = y - C.y, v = 14 * dt; C.y += Math.abs(d) < v ? d : Math.sign(d) * v; if (C.fast && Math.abs(y - C.y) < 0.01) { C.fast = 0; st.shake = Math.max(st.shake, 0.4); } C.m.position.set(C.x, C.y, -0.1); C.m.rotation.z = C.broken ? 0.16 : 0; }
        const here = {}; for (const A of this.beasts.values()) if (A.shown) here[A.room] = Math.max(here[A.room] || 0, 1);
        for (const id of ROOM_IDS) {
            const V = this.state[id], u = this.rooms[id].mat.uniforms, k = Math.min(1, dt * 5), b = this.box[id]; V.wet += ((V.wetT ? 1 : 0) - V.wet) * k; V.fire += ((V.fireT ? 1 : 0) - V.fire) * k; V.alarm += (((here[id] ? 0.75 : 0) + (V.armed ? 0.7 : 0)) - V.alarm) * k;
            const fl = here[id] && !st.calm ? 0.42 + 0.32 * (Math.sin(time * 31 + b.cx) * Math.sin(time * 7.3 + b.cy) > -0.2 ? 1 : 0.25) : V.off ? 0.3 : 0.92; V.dim += (fl - V.dim) * Math.min(1, dt * 12); V.pick += ((id === this.sel && playing ? 1 : id === this.hover && playing ? 0.45 : 0) - V.pick) * Math.min(1, dt * 12); if (this.frost[id] > 0) this.frost[id] -= dt;
            u.uWet.value = V.wet; u.uFire.value = V.fire; u.uAlarm.value = Math.min(1, V.alarm); u.uDim.value = V.dim; u.uPick.value = V.pick; u.uFrost.value = Math.min(1, Math.max(0, this.frost[id] || (id === 'cold' ? 0.28 : 0))); u.uTint.value.setRGB(V.off ? 0.05 : 0, V.off ? 0.08 : 0, 0);
            if (V.fireT) this.fx.fire(b, dt); if (V.wetT && Math.random() < dt * 14) this.fx.rain(b, 1);
        }
        this.fx.update(dt, st.h, st.camera.fov); st.dawn += ((st.dawnT || 0) - st.dawn) * Math.min(1, dt * 1.5); st.update(dt, time); st.render(); this.over.draw(G, dt, time, playing);
    }
    /** Put the camera on a room, or on the whole ship. */
    look(room, zoom) { const st = this.stage; if (!room) { st.tx = st.ty = 0; st.tz = 1; return; } const b = this.box[room]; st.tz = zoom ?? st.tz; st.tx = b.cx; st.ty = b.cy; }
}
export { T, U };

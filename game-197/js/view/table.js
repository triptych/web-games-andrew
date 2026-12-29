// The cabinet: painted playfield, rails, lamps, flippers, plunger and the backbox with its glass and scoreboard.
import { THREE, X, Y, plastic, chrome, gold, rubber, lampMat, put, post, group, slab, box, paint, planeG, cylG, sphereG, torusG, load, glowTex, HUES, lerp } from './kit.js';
import { W, H, N, cx, ry } from '../sim/board.js';
import { pivot, SLOPES, entryX } from '../sim/ball.js';
import { FLIP } from '../config.js';
import { Board } from './seg.js';

const LANE = 4.02;                    // the plunger lane's x
/** Cabinet trim per machine: [rail wood, accent, scoreboard colour, lamp colours]. */
export const TRIM = {
    sunny: [0xd8456a, 0x2fc4c0, '#ff8a2a', [0xff5a8a, 0xffd23a, 0x4fe0d8]], camp: [0x7a4a26, 0xff8a2a, '#ffa02a', [0xffd23a, 0xff8a2a, 0x9aff5a]], koi: [0xc23a2e, 0xffc24a, '#ff5a3a', [0xff7a5a, 0xffd88a, 0x5affe0]],
    rink: [0x4a1f9a, 0xff3ac0, '#3affd8', [0xff3ac0, 0x3ae0ff, 0xb56bff]], snow: [0x8a2430, 0x9adfff, '#6ad8ff', [0x9adfff, 0xffffff, 0xff5a5a]], deep: [0x0f5a7a, 0xff7a9a, '#3affc8', [0x3ae0ff, 0xff7aa0, 0x8affea]],
    tea: [0x4a2a5a, 0xc8a04a, '#9aff5a', [0xb56bff, 0xffc24a, 0x8aff8a]], moon: [0x2a3a8a, 0xff7a2a, '#ff4a3a', [0xff8a3a, 0x7ab8ff, 0xffffff]], dragon: [0x7a2a20, 0xffb42a, '#ff7a1a', [0xff5a2a, 0xffd23a, 0xb56bff]], lucky: [0xb01a2a, 0xffc93a, '#ff3a2a', [0xff3a4a, 0xffd23a, 0xffffff]],
};

/** Rails are brushed, not mirror-polished: a mirror this long catches the key light and the bloom smears it. */
const railM = () => plastic(0xb4bccb, { rough: 0.42, metal: 0.9, env: 1.1 });
export class Table {
    constructor(scene, fx) {
        this.root = group(scene); this.fx = fx; this.board = new Board(); this.time = 0; this.flap = { l: 0, r: 0 }; this.pull = 0; this.show = null; this.showT = 0; this.o = new THREE.Object3D(); this.c = new THREE.Color();
        const R = this.root, inW = W + 0.7, top = 4 + 2.2, bot = -(4 + 3.05);
        // playfield and its painted art
        this.field = put(R, new THREE.PlaneGeometry(8.6, top - bot + 0.4), new THREE.MeshStandardMaterial({ color: 0x777788, roughness: 0.35, envMapIntensity: 0.5 }), [0.27, (top + bot) / 2, -0.12]); this.field.receiveShadow = true;
        // cabinet body and rails
        this.wood = lampMat(0xffffff); this.wood.emissive.set(0); this.trim = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.25, metalness: 0.7, envMapIntensity: 1.3 });
        const rail = (x, w) => { put(R, slab(box(w, top - bot + 0.7, 0.14), 0.75, 0.06), this.wood, [x, (top + bot) / 2, -0.35]).castShadow = true; put(R, slab(box(0.1, top - bot + 0.72, 0.04), 0.1, 0.03), railM(), [x, (top + bot) / 2, 0.46]); };
        rail(-3.98, 0.34); rail(4.52, 0.34); put(R, slab(box(0.1, 9.6, 0.05), 0.34, 0.03), railM(), [3.62, -1.55, -0.1]).castShadow = true;
        put(R, slab(box(8.9, 0.55, 0.18), 0.85, 0.07), this.wood, [0.27, bot - 0.1, -0.35]); put(R, slab(box(8.5, 0.09, 0.04), 0.1, 0.03), railM(), [0.27, bot - 0.02, 0.56]);
        put(R, new THREE.BoxGeometry(9.1, top - bot + 1, 1.6), plastic(0x120c1c, { rough: 0.8 }), [0.27, (top + bot) / 2, -1.0]);
        // the arch the ball rides over
        const arc = new THREE.CatmullRomCurve3([[3.62, 3.4], [3.55, 4.9], [2.9, 5.75], [1.2, 6.1], [-1.2, 6.1], [-2.9, 5.75], [-3.62, 4.9], [-3.66, 3.2]].map(([x, y]) => new THREE.Vector3(x, y, 0.2))); put(R, new THREE.TubeGeometry(arc, 50, 0.055, 8), chrome()).castShadow = true;
        const arc2 = new THREE.CatmullRomCurve3([[4.3, 3.2], [4.28, 5.1], [3.4, 6.0]].map(([x, y]) => new THREE.Vector3(x, y, 0.2))); put(R, new THREE.TubeGeometry(arc2, 24, 0.055, 8), chrome());
        // slopes, inlane posts, and the apron
        for (const [x0, y0, x1, y1] of SLOPES) { const a = [X(x0), Y(y0)], b = [X(x1), Y(y1)], L = Math.hypot(b[0] - a[0], b[1] - a[1]), m = put(R, slab(box(L, 0.14, 0.06), 0.3, 0.04), this.trim, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, 0]); m.rotation.z = Math.atan2(b[1] - a[1], b[0] - a[0]); m.castShadow = true; }
        this.apron = []; for (const s of [-1, 1]) { const sh = new THREE.Shape(); sh.moveTo(s * 3.55, -5.0); sh.lineTo(s * 3.55, -7.0); sh.lineTo(s * 0.72, -7.0); sh.lineTo(s * 1.62, -5.85); sh.closePath(); put(R, slab(sh, 0.2, 0.05), this.wood, [0, 0, -0.1]).receiveShadow = true; }
        // flippers
        const fl = new THREE.Shape(), a0 = 0.2, a1 = 0.115, L = FLIP.len; fl.absarc(0, 0, a0, Math.PI / 2, Math.PI * 1.5); fl.absarc(L, 0, a1, -Math.PI / 2, Math.PI / 2); fl.closePath(); const fg = slab(fl, 0.24, 0.04), fr = slab(fl, 0.12, 0.035); this.flipM = lampMat(0xffffff); this.flipM.emissiveIntensity = 0.06;
        this.flips = {}; for (const [k, s] of [['l', -1], ['r', 1]]) { const p = pivot(s), g = group(R, [X(p.x), Y(p.y), 0.1]), q = group(g); q.scale.x = -s; put(q, fg, this.flipM).castShadow = true; put(q, fr, rubber(0xe8203a), [0, 0, 0.05], [1.06, 1.25, 1]); post(q, chrome(), [0, 0, 0.26], 0.09, 0.14); this.flips[k] = g; }
        // plunger
        this.rod = group(R, [LANE, -5.9, 0.2]); post(this.rod, gold(), [0, 0, 0], 0.01, 0.01); put(this.rod, cylG(), chrome(), [0, -0.5, 0], [0.06, 1.6, 0.06]); put(this.rod, cylG(), rubber(0xe8203a), [0, 0.34, 0], [0.17, 0.16, 0.17]); this.knob = put(this.rod, sphereG(), plastic(0xff2340), [0, -1.35, 0.1], 0.24);
        this.spring = Array.from({ length: 7 }, () => put(R, torusG(0.16), chrome(), [LANE, -6, 0.2], 0.17, [Math.PI / 2, 0, 0])); this.loaded = [0, 1].map(() => { const b = put(R, sphereG(), chrome(), [LANE, -5.2, 0.27], 0.25); b.visible = false; b.castShadow = true; return b; });
        // cells: a dark plate under each token, a ring that lights
        this.plates = new THREE.InstancedMesh(slab(box(0.92, 0.92, 0.2), 0.02, 0.02, 1, 5), new THREE.MeshStandardMaterial({ color: 0x0c0a18, roughness: 0.4, transparent: true, opacity: 0.72, envMapIntensity: 0.4 }), N); this.plates.receiveShadow = true; R.add(this.plates);
        const ring = box(0.98, 0.98, 0.22); ring.holes.push(box(0.84, 0.84, 0.16)); this.rings = new THREE.InstancedMesh(new THREE.ShapeGeometry(ring, 5), new THREE.MeshBasicMaterial({ toneMapped: false }), N); this.rings.position.z = 0.055; R.add(this.rings); this.fills = new THREE.InstancedMesh(new THREE.ShapeGeometry(box(0.86, 0.86, 0.18), 5), new THREE.MeshBasicMaterial({ toneMapped: false, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false }), N); this.fills.position.z = 0.05; R.add(this.fills);
        // insert lamps down both sides, over the arch and on the apron
        this.L = []; const lamp = (x, y, s = 0.105) => this.L.push({ x, y, s, v: 0, a: Math.atan2(y, x) }); for (let i = 0; i < 15; i++) for (const s of [-1, 1]) lamp(s * (W / 2 + (s < 0 ? 0.14 : 0.0)), 4.2 - i * 0.62, 0.085); for (let i = 0; i <= 12; i++) { const a = Math.PI * (0.08 + 0.84 * i / 12); lamp(Math.cos(a) * 3.35, 4.55 + Math.sin(a) * 1.35); } for (let i = 0; i < 5; i++) for (const s of [-1, 1]) lamp(s * (3.2 - i * 0.5), -5.4 - i * 0.24 - 0.2, 0.09);
        this.lamps = new THREE.InstancedMesh(new THREE.CircleGeometry(1, 16), new THREE.MeshBasicMaterial({ toneMapped: false }), this.L.length); this.L.forEach((l, i) => { this.o.position.set(l.x, l.y, i < 43 ? 0.02 : 0.17); this.o.scale.setScalar(l.s); this.o.updateMatrix(); this.lamps.setMatrixAt(i, this.o.matrix); this.lamps.setColorAt(i, this.c.set(0)); }); R.add(this.lamps);
        this.extras = group(R); this.backbox(R, top);
    }
    backbox(R, top) {
        const B = this.box = group(R, [0.27, top + 0.32, 0.1]); B.rotation.x = 0.36; this.boxH = 4.7;
        const body = this.boxBody = put(B, slab(box(9.2, 5.0, 0.22), 0.7, 0.08), this.wood, [0, 2.45, -0.75]); body.castShadow = true;
        this.glassM = new THREE.MeshBasicMaterial({ color: 0x555566 }); this.glass = put(B, planeG(), this.glassM, [0, 3.2, 0.06], [8.5, 3.1, 1]);
        this.segT = new THREE.CanvasTexture(this.board.canvas); this.segT.colorSpace = THREE.SRGBColorSpace; this.segT.anisotropy = 8; this.segM = new THREE.MeshBasicMaterial({ map: this.segT, toneMapped: false }); this.seg = put(B, planeG(), this.segM, [0, 0.78, 0.08], [8.3, 1.62, 1]);
        this.frame = put(B, slab((() => { const s = box(8.75, 1.86, 0.16); s.holes.push(box(8.3, 1.6, 0.06)); return s; })(), 0.08, 0.03), chrome(), [0, 0.78, 0.05]); this.bulbN = 46; this.bulbs = new THREE.InstancedMesh(sphereG(), new THREE.MeshBasicMaterial({ toneMapped: false }), this.bulbN); B.add(this.bulbs); this.setGlass(3.1);
    }
    /** The backglass is taller on a phone, where there is height to spare. */
    setGlass(h) {
        this.gh = h; this.glass.visible = h > 0.6; this.glass.scale.y = h; this.glass.position.y = 1.78 + h / 2; const full = 1.78 + h + 0.24, w = 8.86; this.boxBody.scale.y = full / 5; this.boxBody.position.y = full / 2 - 0.05; this.crop();
        for (let i = 0; i < this.bulbN; i++) { const P = 2 * h + w, t = (i / (this.bulbN - 1)) * P; let x, y; if (t < h) { x = -w / 2; y = 1.75 + t; } else if (t < h + w) { x = -w / 2 + t - h; y = 1.75 + h + 0.08; } else { x = w / 2; y = 1.75 + P - t; } this.o.position.set(x, y, 0.1); this.o.scale.setScalar(0.075); this.o.updateMatrix(); this.bulbs.setMatrixAt(i, this.o.matrix); this.bulbs.setColorAt(i, this.c.set(0)); } this.bulbs.instanceMatrix.needsUpdate = true;
        const a = 0.36, z = Math.sin(a) * full; this.corners = [[-4.3, -7.3, 0.3], [4.75, -7.3, 0.3], [-4.2, 6.5 + Math.cos(a) * full, 0.1 + z], [4.75, 6.5 + Math.cos(a) * full, 0.1 + z]];
    }
    crop() { const t = this.glassM.map; if (!t) return; const want = 8.5 / this.gh, have = 1024 / 572; if (want > have) { t.repeat.set(1, have / want); t.offset.set(0, (1 - have / want) * 0.93); } else { t.repeat.set(want / have, 1); t.offset.set((1 - want / have) / 2, 0); } t.needsUpdate = true; }
    /** Dress the cabinet as another machine. */
    async dress(m) {
        const T = TRIM[m.id]; this.id = m.id; this.wood.color.set(T[0]); this.trim.color.set(T[1]); this.flipM.color.set(T[1]); this.flipM.emissive.set(T[1]); this.hues = T[3]; this.board.tint(T[2]); this.board.label = '';
        const [g, f] = await Promise.all([load(`art/glass/${m.id}.webp`), load(`art/field/${m.id}.webp`)]); if (this.id !== m.id) { g?.dispose(); f?.dispose(); return; }
        for (const [mat, t] of [[this.glassM, g], [this.field.material, f]]) { mat.map?.dispose(); mat.map = t; mat.color.set(t ? (mat === this.glassM ? 0xffffff : 0xd8d8e0) : 0x554466); mat.needsUpdate = true; } this.crop();
    }
    /** The floor of a board: plates, belts, turntables, letters. */
    lay(G, m) {
        for (let i = this.extras.children.length - 1; i >= 0; i--) this.extras.remove(this.extras.children[i]); let n = 0; this.G = G; this.slot = {}; this.lit = Array(N).fill(0);
        for (let i = 0; i < N; i++) { if (G.map[i] === '#') continue; this.o.position.set(X(cx(i) + 0.5), Y(ry(i) + 0.5), 0); this.o.scale.setScalar(1); this.o.updateMatrix(); for (const M of [this.plates, this.rings, this.fills]) M.setMatrixAt(n, this.o.matrix); this.rings.setColorAt(n, this.c.set(0)); this.fills.setColorAt(n, this.c.set(0)); this.slot[i] = n++; } for (const M of [this.plates, this.rings, this.fills]) { M.count = n; M.instanceMatrix.needsUpdate = true; M.instanceColor && (M.instanceColor.needsUpdate = true); M.computeBoundingSphere(); }
        this.letters = G.letters.map((l) => { const mk = (c, b) => paint(64, 64, (g) => { g.fillStyle = b; g.beginPath(); g.arc(32, 32, 30, 0, 7); g.fill(); g.strokeStyle = c; g.lineWidth = 4; g.stroke(); g.fillStyle = c; g.font = '900 40px Bungee, Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(l.ch, 32, 34); }), off = mk('#ffffff', '#5a3fa8'), on = mk('#4a1500', '#ffb52a'); const p = put(this.extras, planeG(), new THREE.MeshBasicMaterial({ map: off, transparent: true, toneMapped: false }), [X(cx(l.i) + 0.13), Y(ry(l.i) + 0.13), 0.62], 0.46); p.renderOrder = 6; return { l, p, off, on, k: 0 }; });
        this.belts = (m.belts || []).map(([r, d]) => { const t = paint(64, 64, (g) => { g.strokeStyle = '#fff'; g.lineWidth = 11; g.lineJoin = 'round'; g.beginPath(); g.moveTo(22, 12); g.lineTo(44, 32); g.lineTo(22, 52); g.stroke(); }); t.wrapS = THREE.RepeatWrapping; t.repeat.set(W * 1.5, 1); const p = put(this.extras, planeG(), new THREE.MeshBasicMaterial({ map: t, color: 0x3ae0ff, transparent: true, opacity: 0.8, toneMapped: false }), [0, Y(r + 0.5), 0.065], [d * W, 0.95, 1]); p.material.side = THREE.DoubleSide; for (const s of [-1, 1]) put(this.extras, slab(box(0.2, 0.8, 0.09), 0.2, 0.04), plastic(0x2a8ab0), [s * 3.56, Y(r + 0.5), 0]); return { t, d, kick: 0 }; });
        this.discs = G.tables.map((T) => { const g = group(this.extras, [X(T.c + 1), Y(T.r + 1), 0.05]), t = paint(256, 256, (c) => { c.fillStyle = '#17101f'; c.beginPath(); c.arc(128, 128, 126, 0, 7); c.fill(); c.strokeStyle = '#5a3a8a'; for (let r = 50; r < 124; r += 7) { c.lineWidth = 2; c.beginPath(); c.arc(128, 128, r, 0, 7); c.stroke(); } c.fillStyle = '#ff3ac0'; c.beginPath(); c.arc(128, 128, 44, 0, 7); c.fill(); c.strokeStyle = '#ff3ac0'; c.lineWidth = 5; c.beginPath(); c.arc(128, 128, 122, 0, 7); c.stroke(); c.fillStyle = 'rgba(255,255,255,.16)'; c.beginPath(); c.moveTo(128, 128); c.arc(128, 128, 122, -0.7, -0.3); c.fill(); c.beginPath(); c.moveTo(128, 128); c.arc(128, 128, 122, 2.44, 2.84); c.fill(); }); put(g, new THREE.CircleGeometry(1.0, 40), new THREE.MeshBasicMaterial({ map: t, transparent: true }), [0, 0, 0.02]); const arrow = paint(128, 128, (c) => { c.fillStyle = '#fff'; c.strokeStyle = '#fff'; c.lineWidth = 15; c.beginPath(); c.arc(64, 64, 34, -2.6, 1.2); c.stroke(); c.beginPath(); c.moveTo(56, 116); c.lineTo(92, 104); c.lineTo(64, 78); c.fill(); }), hub = group(g, [0, 0, 0.5]), M = lampMat(0xff3ac0); post(hub, M, [0, 0, 0], 0.25, 0.22); post(hub, chrome(), [0, 0, -0.08], 0.3, 0.16); put(hub, planeG(), new THREE.MeshBasicMaterial({ map: arrow, transparent: true, toneMapped: false }), [0, 0, 0.125], 0.4); return { T, g, hub, M, spin: 0, want: 0 }; });
    }
    /** Lamp shows: attract | chase | flash | sweep | rain | out. */
    play(show, t = 1) { this.show = show; this.showT = t; this.showM = t; }
    light(i, x, col, v) { const l = this.L[i]; l.v += (v - l.v) * x; this.lamps.setColorAt(i, this.c.set(col).multiplyScalar(0.07 + l.v * 1.55)); }
    update(dt, time, G, st, calm) {
        this.time = time; this.showT -= dt; if (this.showT <= 0 && this.show !== 'attract' && this.show !== 'out') this.show = null; const s = this.show, k = 1 - Math.exp(-dt * (calm ? 5 : 16)), sp = calm ? 0.35 : 1, H3 = this.hues || HUES, T = time * sp;
        this.L.forEach((l, i) => { let v, c = H3[i % H3.length]; if (s === 'out') v = 0; else if (s === 'flash') v = Math.floor(T * 5.5) % 2 === i % 2 ? 1.3 : 0.1; else if (s === 'sweep') v = Math.max(0, 1.4 - Math.abs(l.y + 7.2 - (this.showM - this.showT) / this.showM * 15) * 0.7); else if (s === 'chase') { const q = ((l.a / 6.283 + T * 1.3) * 3) % 1; v = q < 0.33 ? 1.4 : 0.15; } else if (s === 'rain') { v = Math.sin(l.y * 2.2 + T * 13) > 0.3 ? 1.4 : 0.1; c = H3[Math.floor(l.y + T * 4 + 90) % H3.length]; } else if (s === 'attract') { const q = Math.floor(T / 3) % 3; v = q === 0 ? (Math.sin(l.y * 1.4 - T * 5) > 0.2 ? 1.2 : 0.1) : q === 1 ? ((i + Math.floor(T * 6)) % 4 === 0 ? 1.3 : 0.12) : Math.sin(l.a * 3 + T * 5) * 0.6 + 0.6; } else v = 0.35 + 0.3 * Math.sin(T * 2 + i * 0.9) + Math.min(0.5, (st?.heat || 0) * 0.08); this.light(i, k, c, v); }); this.lamps.instanceColor.needsUpdate = true;
        for (let i = 0; i < this.bulbN; i++) { const on = s === 'out' ? 0.05 : s ? ((i + Math.floor(T * 14)) % 3 === 0 ? 1.7 : 0.35) : (i + Math.floor(T * 3)) % 4 === 0 ? 1.4 : 0.55; this.bulbs.setColorAt(i, this.c.set(0xffd89a).multiplyScalar(on)); } this.bulbs.instanceColor.needsUpdate = true;
        this.glassM.color.setScalar(this.glassM.map ? (s === 'out' ? 0.12 : 0.92 + (s ? 0.18 * Math.sin(T * 20) : 0.05 * Math.sin(T * 2.2))) : 0.3);
        if (this.board.update(dt, calm)) this.segT.needsUpdate = true;
        // flippers follow the sim in play, and flap for show otherwise
        for (const [q, sg] of [['l', -1], ['r', 1]]) { this.flap[q] = Math.max(0, this.flap[q] - dt * 6); const live = G?.flip && G.phase === 'ball', a = live ? G.flip[q] : lerp(FLIP.rest, FLIP.up, Math.min(1, this.flap[q] * 2)); this.flips[q].rotation.z = a * sg; }
        // plunger
        const c = st?.charge || 0, py = -5.55 - this.pull * 0.75; this.rod.position.y += (py - this.rod.position.y) * Math.min(1, dt * (this.pull ? 18 : 45)); this.spring.forEach((r, i) => { r.position.y = lerp(this.rod.position.y + 0.15, -6.85, i / 6); }); this.loaded.forEach((b, i) => { b.visible = c >= 100 * (i + 1) && !(G?.phase === 'ball'); b.position.y = this.rod.position.y + 0.68 + i * 0.5; });
        if (this.G) {
            const g = this.G; for (const i in this.slot) { const n = this.slot[i]; let lampOn = g.lamps[i], L = this.lettersAt(i), v; this.lit[i] = Math.max(0, this.lit[i] - dt * 2.4); if (lampOn !== undefined) { const on = lampOn || 0; this.c.set(on ? 0xffc83a : 0x9a7a3a).multiplyScalar(on ? 1.15 : 0.55 + 0.25 * Math.sin(time * 3 + +i)); v = on * 0.45; } else if (L) { this.c.set(L.on ? 0xffa02a : 0x6a5a9a).multiplyScalar(L.on ? 1.2 : 0.7); v = L.on * 0.4; } else { this.c.set(0x3a3458).multiplyScalar(0.6); v = 0; } this.rings.setColorAt(n, this.c); this.fills.setColorAt(n, this.c.set(this.litC || 0xffffff).multiplyScalar(this.lit[i] * 0.7).add(TMP.set(0xffb83a).multiplyScalar(v))); } this.rings.instanceColor.needsUpdate = this.fills.instanceColor.needsUpdate = true;
            for (const L of this.letters) { const on = !!L.l.on; L.p.material.map = on ? L.on : L.off; L.k = Math.max(0, L.k - dt * 3); L.p.scale.setScalar(0.46 * (1 + L.k)); }
            for (const b of this.belts) { b.kick = Math.max(0, b.kick - dt * 2.5); b.t.offset.x -= dt * (0.25 + b.kick * 4); }
            for (const d of this.discs) { d.spin += (d.want - d.spin) * Math.min(1, dt * 11); d.g.children[0].rotation.z = d.spin; const r = !d.T.cd; d.M.emissiveIntensity = r ? 0.5 + 0.35 * Math.sin(time * 5) : 0.02; d.hub.scale.setScalar(r ? 1 + 0.05 * Math.sin(time * 5) : 0.88); d.hub.children[2].rotation.z = d.spin - (r ? time * 0.8 : 0); }
        }
    }
    lettersAt(i) { for (const l of this.G.letters) if (l.i === +i) return l; return null; }
}
const TMP = new THREE.Color();
export { LANE, entryX };

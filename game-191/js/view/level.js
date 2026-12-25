// A deck in three dimensions: the baked light map (with the fog of rooms not yet seen in its alpha), floors, walls,
// doors, machinery, hazards, signs. Built once per deck, thrown away with it.

import { THREE, U, Kit, patch, paint, tex, canvasTex } from './kit.js';
import { hash3 } from '../../../lib/core/rng.js';
import { doorPos } from '../sim/world.js';
import { HAZ } from '../sim/gen.js';

export const WALLH = 1.75;
const SILL = 0.45;                // how low the near wall is cut
const LMK = 3;                    // light map texels per tile
export const LOCK_COL = { 0: 0x7fe6d0, 1: 0x4aa8ff, 2: 0xffd23a, 3: 0xff4a3a, 4: 0xffb636, 9: 0xff7a2a };

// lamps: [colour, strength]; what each kind of room is lit with
const SECT = [
    { lamp: 0xffd9a0, alt: 0x8fd8ff, wall: 0xd8d2c4, floor: 0xc9c6c0, trim: 0xffb45a, amb: 0.13, sky: 0x10202a },
    { lamp: 0xffa868, alt: 0xffd090, wall: 0xd4c4b4, floor: 0xe8d8cc, trim: 0xff7a2a, amb: 0.27, sky: 0x26120a },
    { lamp: 0xbfe8ff, alt: 0xa0ffe0, wall: 0xe0e8ec, floor: 0xccd8dc, trim: 0x5fe0ff, amb: 0.15, sky: 0x0a1c26 },
    { lamp: 0xff8fa4, alt: 0xc090ff, wall: 0xdcc0c8, floor: 0xecd0d8, trim: 0xff4a7a, amb: 0.2, sky: 0x220a18 },
];
const ROLE_COL = { medbay: 0x7dffb0, fab: 0xffd23a, armory: 0xffa050, vault: 0xffc84a, hive: 0xff3a5a, keyroom: 0x8fc8ff, ambush: 0xffb070, hazard: 0xb8ff5a, exit: 0x9fffe0, start: 0xffe0b0, arena: 0xff8060, cache: 0xff9a4a, topside: 0xffd8a0, lab: 0x9fe8ff, archive: 0x9fb8ff, generator: 0xffe070, refuge: 0x9fdcff };
const SIGN = { medbay: 'MEDBAY', fab: 'FABRICATOR', armory: 'ARMORY', vault: 'VAULT', keyroom: 'SECURITY', exit: 'LIFT DOWN', start: 'LIFT', storage: 'STORES', quarters: 'QUARTERS', lab: 'LAB', generator: 'POWER', refuge: 'COLD LOCKERS', archive: 'ARCHIVE', hazard: 'KEEP OUT', ambush: 'STORES', hive: 'STAY OUT', arena: 'LIFT SHAFT', topside: 'TOPSIDE' };

let TEX = null;
const textures = () => TEX || (TEX = {
    floor: [0, 1, 2, 3].map((i) => tex(`floor${i}`)), floorN: [0, 1, 2, 3].map((i) => tex(`floor${i}n`, { srgb: false })),
    wall: [0, 1, 2, 3].map((i) => tex(`wall${i}`)), wallN: [0, 1, 2, 3].map((i) => tex(`wall${i}n`, { srgb: false })),
    posters: tex('posters', { repeat: false }),
});

export class Level {
    constructor(scene, G, low) {
        this.G = G; const L = this.L = G.L; this.group = new THREE.Group(); scene.add(this.group); this.scene = scene; this.low = low;
        this.pal = SECT[L.sector]; this.dispose_ = [];
        this.bake(); this.floors(); this.walls(); this.doors(); this.blocks(); this.signs(); this.hazards(); if (L.deck) this.hull();
        for (let i = 0; i < L.rooms.length; i++) this.fade[i] = G.seen[i] ? 1 : 0; this.paintFog(true);
    }
    /** The rest of the station, in the dark: plating, pipe runs and a few lamps wherever no room has been seen yet. */
    hull() {
        const L = this.L, g = new THREE.PlaneGeometry(L.W + 60, L.H + 60); g.rotateX(-Math.PI / 2); g.translate(L.W / 2, WALLH + 0.04, L.H / 2);
        const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uLM: U.uLM, uLMs: U.uLMs, uTime: U.uTime, uC: { value: new THREE.Color(this.pal.lamp).lerp(new THREE.Color(0x5f8fc0), 0.6) }, uT: { value: new THREE.Color(this.pal.trim) }, uS: { value: L.deck * 7.3 } },
            vertexShader: 'varying vec2 vP; void main(){ vP = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
            fragmentShader: `uniform sampler2D uLM; uniform vec2 uLMs; uniform float uTime, uS; uniform vec3 uC, uT; varying vec2 vP;
                float h(vec2 p){ p = fract((p + uS) * vec2(0.1031, 0.1137)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
                void main(){
                    vec2 uv = vP * uLMs; float seen = (uv.x < 0.0 || uv.y < 0.0 || uv.x > 1.0 || uv.y > 1.0) ? 0.0 : texture2D(uLM, uv).a; seen = smoothstep(0.02, 0.4, seen);
                    vec2 big = floor(vP / 7.0), q = fract(vP / 7.0); float n = h(big); if (n > 0.6) q = fract(vP / 3.5); else if (n > 0.35) q = vec2(q.x, fract(vP.y / 1.75));
                    vec2 e = min(q, 1.0 - q); float edge = min(e.x, e.y), plate = 0.3 + 0.7 * h(floor(vP / (n > 0.6 ? 3.5 : 7.0)) + 9.0);
                    float v = plate * 0.05 * smoothstep(0.0, 0.035, edge) + 0.05 * (smoothstep(0.06, 0.035, edge) - smoothstep(0.035, 0.0, edge));
                    float row = floor(vP.y / 14.0), py = row * 14.0 + 4.0 + 6.0 * h(vec2(row, 3.0)), d = abs(vP.y - py) / 0.8, pc = floor(vP.x / 14.0), px = pc * 14.0 + 4.0 + 6.0 * h(vec2(3.0, pc)), dx = abs(vP.x - px) / 0.55;
                    if (d < 1.0) v = 0.11 * sqrt(1.0 - d * d) * (0.7 + 0.3 * step(0.08, fract(vP.x / 5.0))); if (dx < 1.0) v = 0.09 * sqrt(1.0 - dx * dx) * (0.7 + 0.3 * step(0.08, fract(vP.y / 5.0)));
                    vec3 c = uC * v; vec2 lc = floor(vP / 9.0), lp = (lc + 0.2 + 0.6 * vec2(h(lc + 1.0), h(lc + 2.0))) * 9.0; float on = step(0.72, h(lc + 5.0)), ld = length(vP - lp);
                    c += uT * on * (0.5 * smoothstep(0.16, 0.05, ld) + 0.05 * exp(-ld * 1.3)) * (h(lc + 7.0) > 0.7 ? step(0.0, sin(uTime * 2.0 + lc.x)) : 1.0);
                    gl_FragColor = vec4(c, 1.0 - seen); }` });
        this.mesh(g, m).renderOrder = 3;      // after the signs and puddles of rooms not seen yet, which are black
    }
    keep(...x) { this.dispose_.push(...x); return x[0]; }
    mesh(geo, mat, shadow) { this.keep(geo, mat); const m = new THREE.Mesh(geo, mat); if (shadow && !this.low) { m.castShadow = shadow > 1; m.receiveShadow = true; } this.group.add(m); return m; }

    // ---------------------------------------------------------------- light
    lampsOf(r) {
        const p = this.pal, out = [], big = Math.max(r.w, r.h), k = r.role === 'topside' ? 9 : 5.5, n = Math.max(1, Math.round(r.w / k)), q = Math.max(1, Math.round(r.h / k));
        const dead = r.role === 'hazard' || r.role === 'hive' ? 0.55 : hash3(r.id, this.L.deck, 5) < 0.18 ? 0.5 : 1;
        for (let i = 0; i < n; i++) for (let j = 0; j < q; j++) out.push({ x: r.x + r.w * (i + 0.5) / n, y: r.y + r.h * (j + 0.5) / q, c: hash3(r.id, i, j) < 0.3 ? p.alt : p.lamp, s: 0.8 * dead, r: Math.min(8, big * 0.62) });
        const rc = ROLE_COL[r.role]; if (rc) out.push({ x: r.x + r.w / 2, y: r.y + r.h / 2, c: rc, s: r.role === 'topside' ? 0.3 : 0.85, r: 6 });
        return out;
    }
    bake() {
        const L = this.L, W = L.W * LMK, H = L.H * LMK, p = this.pal, buf = this.base = new Float32Array(W * H * 3), who = this.who = new Int16Array(W * H * 2).fill(-1), c = new THREE.Color();
        this.fade = new Float32Array(L.rooms.length); this.lamps = [];
        for (const r of L.rooms) {
            const lamps = this.lampsOf(r); this.lamps.push(...lamps.map((l) => ({ ...l, room: r.id })));
            const cols = lamps.map((l) => { c.set(l.c); return [c.r, c.g, c.b]; });
            const ex = [];     // things that glow: vats, consoles
            for (const b of L.blocks) if (b.room === r.id && GLOWS[b.kind]) { c.set(GLOWS[b.kind]); ex.push([b.x + b.w / 2, b.y + b.h / 2, c.r, c.g, c.b]); }
            for (let y = (r.y - 1) * LMK; y < (r.y + r.h + 1) * LMK; y++) for (let x = (r.x - 1) * LMK; x < (r.x + r.w + 1) * LMK; x++) {
                const i = y * W + x; if (who[i * 2] < 0) who[i * 2] = r.id; else who[i * 2 + 1] = r.id;
                const wx = (x + 0.5) / LMK, wy = (y + 0.5) / LMK;
                let R = p.amb * 0.8, Gc = p.amb * 0.95, B = p.amb * 1.25;
                lamps.forEach((l, k) => { const d = Math.hypot(wx - l.x, wy - l.y) / l.r; if (d < 1) { const a = (1 - d * d) ** 2 * l.s; R += cols[k][0] * a; Gc += cols[k][1] * a; B += cols[k][2] * a; } });
                for (const e of ex) { const d = Math.hypot(wx - e[0], wy - e[1]) / 4.2; if (d < 1) { const a = (1 - d) ** 2 * 1.1; R += e[2] * a; Gc += e[3] * a; B += e[4] * a; } }
                const edge = Math.min(wx - r.x, wy - r.y, r.x + r.w - wx, r.y + r.h - wy), ao = edge < 0 ? 0.62 : 0.42 + 0.58 * Math.min(1, edge / 1.6);
                buf[i * 3] = Math.max(buf[i * 3], R * ao); buf[i * 3 + 1] = Math.max(buf[i * 3 + 1], Gc * ao); buf[i * 3 + 2] = Math.max(buf[i * 3 + 2], B * ao);
            }
        }
        // machinery throws a little shade at its feet
        for (const b of L.blocks) for (let y = Math.floor((b.y - 0.5) * LMK); y < (b.y + b.h + 0.5) * LMK; y++) for (let x = Math.floor((b.x - 0.5) * LMK); x < (b.x + b.w + 0.5) * LMK; x++) { const i = (y * W + x) * 3; if (i >= 0 && i < buf.length) { buf[i] *= 0.72; buf[i + 1] *= 0.72; buf[i + 2] *= 0.72; } }
        this.data = new Uint8Array(W * H * 4); this.tex = new THREE.DataTexture(this.data, W, H, THREE.RGBAFormat); this.tex.magFilter = this.tex.minFilter = THREE.LinearFilter;
        for (let i = 0; i < W * H; i++) for (let k = 0; k < 3; k++) this.data[i * 4 + k] = Math.min(255, buf[i * 3 + k] * 190);
        this.keep(this.tex); U.uLM.value = this.tex; U.uLMs.value.set(1 / L.W, 1 / L.H);
    }
    paintFog(all) {
        const f = this.fade, w = this.who, d = this.data;
        for (let i = 0; i < w.length; i += 2) { const a = w[i] < 0 ? 0 : f[w[i]], b = w[i + 1] < 0 ? 0 : f[w[i + 1]]; d[i * 2 + 3] = Math.max(a, b) * 255; }
        this.tex.needsUpdate = true;
    }

    // ---------------------------------------------------------------- shell
    floors() {
        const L = this.L, T = textures(), pos = [], uv = [], idx = [];
        const quad = (x, y, w, h) => { const b = pos.length / 3; pos.push(x, 0, y, x + w, 0, y, x + w, 0, y + h, x, 0, y + h); for (const [a, c] of [[x, y], [x + w, y], [x + w, y + h], [x, y + h]]) uv.push(a / 6, -c / 6); idx.push(b, b + 2, b + 1, b, b + 3, b + 2); };
        for (const r of L.rooms) quad(r.x, r.y, r.w, r.h);
        for (const d of L.doors) d.v ? quad(d.x, d.y, 1, 3) : quad(d.x, d.y, 3, 1);
        const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3)); g.setIndex(idx);
        const s = L.sector;
        this.mesh(g, patch(new THREE.MeshStandardMaterial({ map: T.floor[s], normalMap: T.floorN[s], normalScale: new THREE.Vector2(0.8, 0.8), color: this.pal.floor, roughness: 0.6, metalness: 0.25 }), { }), 1);
    }
    walls() {
        const L = this.L, T = textures(), W = L.W, pos = [], uv = [], nor = [], col = [], idx = [], trim = new Kit();
        const isW = (x, y) => x >= 0 && y >= 0 && x < W && y < L.H && L.tile[y * W + x] === 2, inside = (x, y) => x >= 0 && y >= 0 && x < W && y < L.H && L.tile[y * W + x] !== 0 && L.tile[y * W + x] !== 2;
        const f = (a, b, c, d, n, us, s) => { const k = pos.length / 3; pos.push(...a, ...b, ...c, ...d); for (let i = 0; i < 4; i++) { nor.push(...n); } uv.push(...us); const lo = s[0], hi = s[1]; col.push(lo, lo, lo, lo, lo, lo, hi, hi, hi, hi, hi, hi); idx.push(k, k + 1, k + 2, k, k + 2, k + 3); };
        const h = WALLH, tc = this.pal.trim, v1 = h / 3.4;
        for (let y = 0; y < L.H; y++) for (let x = 0; x < W; x++) if (isW(x, y)) {
            f([x, h, y + 1], [x + 1, h, y + 1], [x + 1, h, y], [x, h, y], [0, 1, 0], [x / 5, -(y + 1) / 5, (x + 1) / 5, -(y + 1) / 5, (x + 1) / 5, -y / 5, x / 5, -y / 5], [0.2, 0.2]);
            if (inside(x, y - 1)) { f([x, SILL, y + 1], [x + 1, SILL, y + 1], [x + 1, SILL, y], [x, SILL, y], [0, 1, 0], [x / 5, -(y + 1) / 5, (x + 1) / 5, -(y + 1) / 5, (x + 1) / 5, -y / 5, x / 5, -y / 5], [0.3, 0.3]); trim.box(1, 0.07, 0.07, { b: 0, x: x + 0.5, y: SILL, z: y + 0.04, c: tc, g: 0.5 }); }
            else { if (isW(x + 1, y) && inside(x + 1, y - 1)) f([x + 1, 0, y + 1], [x + 1, 0, y], [x + 1, h, y], [x + 1, h, y + 1], [1, 0, 0], [0, 0, 0.3, 0, 0.3, v1, 0, v1], [0.25, 0.25]); if (isW(x - 1, y) && inside(x - 1, y - 1)) f([x, 0, y], [x, 0, y + 1], [x, h, y + 1], [x, h, y], [-1, 0, 0], [0, 0, 0.3, 0, 0.3, v1, 0, v1], [0.25, 0.25]); }
            if (inside(x, y + 1)) f([x, 0, y + 1], [x + 1, 0, y + 1], [x + 1, h, y + 1], [x, h, y + 1], [0, 0, 1], [x / 3.4, 0, (x + 1) / 3.4, 0, (x + 1) / 3.4, v1, x / 3.4, v1], [0.7, 1]);
            if (inside(x, y - 1)) f([x + 1, 0, y], [x, 0, y], [x, h, y], [x + 1, h, y], [0, 0, -1], [(x + 1) / 3.4, 0, x / 3.4, 0, x / 3.4, v1, (x + 1) / 3.4, v1], [0.7, 1]);
            if (inside(x + 1, y)) f([x + 1, 0, y + 1], [x + 1, 0, y], [x + 1, h, y], [x + 1, h, y + 1], [1, 0, 0], [(y + 1) / 3.4, 0, y / 3.4, 0, y / 3.4, v1, (y + 1) / 3.4, v1], [0.7, 1]);
            if (inside(x - 1, y)) f([x, 0, y], [x, 0, y + 1], [x, h, y + 1], [x, h, y], [-1, 0, 0], [y / 3.4, 0, (y + 1) / 3.4, 0, (y + 1) / 3.4, v1, y / 3.4, v1], [0.7, 1]);
            // a rail along the top edge, lit where it faces a room
            const e = 0.07;
            if (inside(x, y + 1)) trim.box(1, e, e, { b: 0, x: x + 0.5, y: h, z: y + 1, c: tc, g: 0.9 }); if (inside(x, y - 1)) trim.box(1, e, e, { b: 0, x: x + 0.5, y: h, z: y, c: 0x30343c });
            if (inside(x + 1, y)) trim.box(e, e, 1, { b: 0, x: x + 1, y: h, z: y + 0.5, c: tc, g: 0.45 }); if (inside(x - 1, y)) trim.box(e, e, 1, { b: 0, x, y: h, z: y + 0.5, c: tc, g: 0.45 });
            // ribs, so a long wall has a rhythm
            if ((x + y * 3) % 4 === 0) { if (inside(x, y + 1)) trim.box(0.26, h, 0.18, { b: 0.03, x: x + 0.5, y: h / 2, z: y + 1.02, c: 0x4a4e58 }); if (inside(x + 1, y)) trim.box(0.18, h, 0.26, { b: 0.03, x: x + 1.02, y: h / 2, z: y + 0.5, c: 0x4a4e58 }); if (inside(x - 1, y)) trim.box(0.18, h, 0.26, { b: 0.03, x: x - 0.02, y: h / 2, z: y + 0.5, c: 0x4a4e58 }); }
        }
        const g = new THREE.BufferGeometry(); for (const [n, a, k] of [['position', pos, 3], ['normal', nor, 3], ['uv', uv, 2], ['color', col, 3]]) g.setAttribute(n, new THREE.Float32BufferAttribute(a, k)); g.setIndex(idx);
        this.mesh(g, patch(new THREE.MeshStandardMaterial({ map: T.wall[L.sector], normalMap: T.wallN[L.sector], color: this.pal.wall, vertexColors: true, roughness: 0.7, metalness: 0.2 }), { cut: true }), 2);
        // ceiling lamps are only their light; here are the wall lamps and vents that seem to make it
        for (const r of L.rooms) for (let x = r.x + 2; x < r.x + r.w - 1; x += 5) if (isW(x, r.y - 1) && isW(x + 1, r.y - 1)) { trim.box(1.1, 0.2, 0.12, { b: 0.04, x: x + 0.5, y: 1.35, z: r.y + 0.04, c: ROLE_COL[r.role] || this.pal.lamp, g: 1.7 }); trim.box(1.3, 0.34, 0.08, { b: 0.03, x: x + 0.5, y: 1.35, z: r.y + 0.02, c: 0x2c3038 }); }
        this.mesh(trim.geometry(), paint({}, { cut: true }), 2);
        // pictures on the walls people would have hung them on
        const pp = [], pu = [], pi = [];
        for (const r of L.rooms) if (['quarters', 'topside', 'storage', 'start', 'lab', 'medbay', 'hall'].includes(r.role) && L.sector < 3) for (let x = r.x + 4; x < r.x + r.w - 2; x += 7) { const y = r.y - 1; if (!isW(x, y) || !isW(x + 1, y) || L.blocks.some((b) => b.room === r.id && b.y === r.y && x + 2 > b.x && x < b.x + b.w)) continue; const k = Math.floor(hash3(x, y, L.deck) * 8), b = pp.length / 3; pp.push(x + 0.1, 0.35, r.y + 0.03, x + 1.1, 0.35, r.y + 0.03, x + 1.1, 1.3, r.y + 0.03, x + 0.1, 1.3, r.y + 0.03); pu.push(k / 8, 0, (k + 1) / 8, 0, (k + 1) / 8, 1, k / 8, 1); pi.push(b, b + 1, b + 2, b, b + 2, b + 3); }
        if (pp.length) { const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(pp, 3)); q.setAttribute('uv', new THREE.Float32BufferAttribute(pu, 2)); q.setAttribute('normal', new THREE.Float32BufferAttribute(pp.map((_, i) => (i % 3 === 2 ? 1 : 0)), 3)); q.setIndex(pi); this.mesh(q, patch(new THREE.MeshStandardMaterial({ map: T.posters, roughness: 0.9 }), { cut: true })); }
    }
    doors() {
        const L = this.L, n = L.doors.length; if (!n) return;
        const leaf = new Kit(); leaf.box(1.5, WALLH - 0.12, 0.34, { b: 0.05, y: WALLH / 2, c: 0x767c88 }).box(1.2, 0.5, 0.4, { b: 0.04, y: 1.15, c: 0x9aa0aa }).box(1.42, 0.16, 0.42, { b: 0.02, y: 0.35, c: 0xd8a030 }).box(0.1, WALLH - 0.3, 0.44, { b: 0.02, x: 0.68, y: WALLH / 2, c: 0x3a3e48 });
        const strip = new Kit(); strip.box(2.8, 0.12, 0.7, { b: 0.03, y: WALLH + 0.02, c: 0x2c3340 }).box(2.5, 0.05, 0.07, { b: 0, y: WALLH + 0.09, z: 0.24, c: 0xffffff, g: 0.85 }).box(2.5, 0.05, 0.07, { b: 0, y: WALLH + 0.09, z: -0.24, c: 0xffffff, g: 0.85 }).box(0.16, 0.5, 0.56, { b: 0.02, x: -1.62, y: 1.1, c: 0xffffff, g: 0.9 }).box(0.16, 0.5, 0.56, { b: 0.02, x: 1.62, y: 1.1, c: 0xffffff, g: 0.9 });
        const g1 = this.keep(leaf.geometry()), g2 = this.keep(strip.geometry()), m1 = this.keep(paint()), m2 = this.keep(paint());
        this.leaves = new THREE.InstancedMesh(g1, m1, n * 2); this.strips = new THREE.InstancedMesh(g2, m2, n); this.leaves.castShadow = this.leaves.receiveShadow = !this.low; this.leaves.frustumCulled = this.strips.frustumCulled = false; this.group.add(this.leaves, this.strips);
        this.dop = L.doors.map((d) => (d.on ? 1 : 0)); this.tmp = new THREE.Object3D(); L.doors.forEach((d) => this.setDoor(d, this.dop[d.id]));
        // cracked walls: looks like wall, with light leaking through
        const cr = new Kit(); for (const d of L.doors) if (d.lock === 9) { const c = doorPos(d); cr.at(c.x, 0, c.y, d.v ? Math.PI / 2 : 0); cr.box(3, WALLH, 0.96, { b: 0.01, y: WALLH / 2, c: 0x6a6460 }); for (let i = 0; i < 9; i++) { const a = hash3(d.id, i, 1), b = hash3(d.id, i, 2); for (const s of [-1, 1]) cr.box(0.06, 0.35 + b * 0.5, 0.05, { b: 0, x: (i - 4) * 0.28, y: 0.35 + a * 1, z: s * 0.49, rz: (a - 0.5) * 2.2, c: 0xff8a30, g: 1.6 }); cr.box(0.07, 0.03, 0.3 + b * 0.5, { b: 0, x: (i - 4) * 0.3, y: WALLH + 0.01, ry: (a - 0.5) * 2, c: 0xff8a30, g: 1.4 }); } }
        if (!cr.empty) this.cracked = this.mesh(cr.geometry(), paint(), 2);
        for (const d of L.doors) if (d.lock === 9 && d.broken && this.cracked) this.cracked.visible = false;
    }
    setDoor(d, k) {
        const c = doorPos(d), t = this.tmp, ry = d.v ? Math.PI / 2 : 0, hide = d.lock === 9 || d.broken ? 0 : 1;
        for (const s of [0, 1]) { const o = (0.75 + k * 1.38) * (s ? 1 : -1); t.position.set(c.x + (d.v ? 0 : o), 0, c.y + (d.v ? -o : 0)); t.rotation.set(0, ry + (s ? Math.PI : 0), 0); t.scale.setScalar(hide || 0.0001); t.updateMatrix(); this.leaves.setMatrixAt(d.id * 2 + s, t.matrix); }
        t.position.set(c.x, 0, c.y); t.rotation.set(0, ry, 0); t.scale.setScalar(hide || 0.0001); t.updateMatrix(); this.strips.setMatrixAt(d.id, t.matrix);
        const col = new THREE.Color(d.seal ? 0xff2a2a : d.unlocked ? 0x7fe6d0 : LOCK_COL[d.lock]); this.strips.setColorAt(d.id, col);
        this.leaves.instanceMatrix.needsUpdate = this.strips.instanceMatrix.needsUpdate = true; this.strips.instanceColor.needsUpdate = true;
    }

    // ---------------------------------------------------------------- machinery
    blocks() {
        const north = new Kit(), south = new Kit(); let k; for (const b of this.L.blocks) { const side = b.side; k = side === 1 ? south : north; const along = side >= 2 && side < 4; k.at(b.x + b.w / 2, 0, b.y + b.h / 2, side === 0 ? 0 : side === 1 ? Math.PI : side === 2 ? Math.PI / 2 : side === 3 ? -Math.PI / 2 : 0); (MACHINE[b.kind === 'plant' && this.L.sector === 3 ? 'growth' : b.kind] || MACHINE.crate)(k, along ? b.h : b.w, along ? b.w : b.h, (i) => hash3(b.x, b.y, i)); }
        north.at(0, 0, 0, 0);
        if (this.L.deck === 0) topsideDressing(north, this.L);
        if (!north.empty) this.mesh(north.geometry(), paint(), 2);
        // what stands against the near wall is built low, or it would hide the floor behind it
        if (!south.empty) this.mesh(south.geometry(), paint(), 2).scale.y = 0.55;
    }
    signs() {
        // stencilled on the deck: what the room is; hazard stripes at locked doors; the lift's circle
        const L = this.L, rows = [...new Set(L.rooms.map((r) => SIGN[r.role]).filter(Boolean))], N = Math.max(1, rows.length + 2);
        const t = this.keep(canvasTex(512, 64 * N, (c, w) => { c.clearRect(0, 0, w, 64 * N); c.fillStyle = '#fff'; c.textAlign = 'center'; c.textBaseline = 'middle'; rows.concat([L.deck ? `DECK ${L.deck}` : 'CARROW STATION']).forEach((s, i) => { c.font = '700 50px "Russo One", "Arial Black", sans-serif'; c.fillText(s, w / 2, i * 64 + 34, w - 20); }); const y = (N - 1) * 64; for (let x = -64; x < w + 64; x += 64) { c.beginPath(); c.moveTo(x, y + 60); c.lineTo(x + 32, y + 60); c.lineTo(x + 64, y + 4); c.lineTo(x + 32, y + 4); c.fill(); } c.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 900; i++) { c.fillStyle = `rgba(0,0,0,${Math.random() * 0.5})`; c.fillRect(Math.random() * w, Math.random() * 64 * N, 1 + Math.random() * 7, 1 + Math.random() * 3); } }));
        const pos = [], uv = [], col = [], idx = [], C = new THREE.Color();
        const q = (cx, cy, w, h, row, color, rot = 0, a = 1) => { const b = pos.length / 3, c = Math.cos(rot), s = Math.sin(rot); C.set(color); for (const [x, y, u, v] of [[-1, -1, 0, 0], [1, -1, 1, 0], [1, 1, 1, 1], [-1, 1, 0, 1]]) { const px = x * w / 2, py = y * h / 2; pos.push(cx + px * c - py * s, 0.015, cy + px * s + py * c); uv.push(u, 1 - (row + v) / N); col.push(C.r, C.g, C.b, a); } idx.push(b, b + 2, b + 1, b, b + 3, b + 2); };
        for (const r of L.rooms) { const s = SIGN[r.role]; if (s && L.deck && !['start', 'exit'].includes(r.role)) q(r.x + r.w / 2, r.y + r.h - 1.6, Math.min(5.2, r.w - 2), Math.min(5.2, r.w - 2) / 8, rows.indexOf(s), ROLE_COL[r.role] || 0xd8d4c8, 0, 0.6); }
        const st = L.objs.find((o) => o.k === (L.deck ? 'liftup' : 'lift')); const dn = L.deck && L.objs.find((o) => o.k === 'lift'); if (dn) q(dn.x, dn.y + 2.2, 4.4, 0.55, rows.indexOf(SIGN.exit), 0x9fffe0, 0, 0.75); if (st) q(st.x, st.y + 2.2, 5, 0.625, rows.length, 0xffe0b0, 0, 0.75);
        for (const d of L.doors) if (d.lock && d.lock < 9) { const c = doorPos(d); for (const s of [-1, 1]) q(c.x + (d.v ? s * 1 : 0), c.y + (d.v ? 0 : s * 1), 3, 0.6, N - 1, LOCK_COL[d.lock], d.v ? Math.PI / 2 : 0, 0.8); }
        const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 4)); g.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3)); g.setIndex(idx);
        const m = this.mesh(g, patch(new THREE.MeshStandardMaterial({ map: t, vertexColors: true, transparent: true, depthWrite: false, roughness: 0.8, polygonOffset: true, polygonOffsetFactor: -2 }), { frag: 'outgoingLight += diffuseColor.rgb * 0.12;' })); m.renderOrder = 1;
    }
    hazards() {
        const L = this.L, pos = [], kind = [], idx = [];
        for (let y = 0; y < L.H; y++) for (let x = 0; x < L.W; x++) { const h = L.haz[y * L.W + x]; if (!h) continue; const b = pos.length / 3; pos.push(x, 0.02, y, x + 1, 0.02, y, x + 1, 0.02, y + 1, x, 0.02, y + 1); kind.push(h, h, h, h); idx.push(b, b + 2, b + 1, b, b + 3, b + 2); }
        if (!pos.length) return;
        const g = this.keep(new THREE.BufferGeometry()); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('kind', new THREE.Float32BufferAttribute(kind, 1)); g.setIndex(idx);
        this.hazU = { ...U, uShock: { value: 0 }, uCol: { value: new THREE.Color([0x9be83a, 0xff6a1a, 0x7dff9a, 0xff3a6a][L.sector]) } };
        const m = this.keep(new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: this.hazU, vertexShader: 'attribute float kind; varying float vK; varying vec3 vW; void main(){ vK = kind; vW = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }',
            fragmentShader: `uniform sampler2D uLM; uniform vec2 uLMs; uniform float uTime, uShock; uniform vec3 uCol; varying float vK; varying vec3 vW;
                float h(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); } float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), f.x), f.y); }
                void main(){ float r = texture2D(uLM, vW.xz * uLMs).a; vec4 c;
                    if (vK < 1.5) { float a = n(vW.xz * 1.7 + uTime * 0.25) * 0.6 + n(vW.xz * 4.0 - uTime * 0.4) * 0.4; float b = smoothstep(0.62, 0.7, n(vW.xz * 3.0 + vec2(uTime * 0.6, 0.0))); c = vec4(uCol * (0.25 + a * a * 1.7 + b * 1.2), 0.93); }
                    else { vec2 f = abs(fract(vW.xz) - 0.5); float g = smoothstep(0.40, 0.46, max(f.x, f.y)); float s = smoothstep(0.86, 0.94, n(vW.xz * vec2(9.0, 2.5) + uTime * 14.0)) + smoothstep(0.86, 0.94, n(vW.zx * vec2(9.0, 2.5) - uTime * 12.0));
                        float warn = step(0.0001, uShock) * (1.0 - step(1.0, uShock)); float on = step(1.0, uShock); vec3 e = vec3(0.45, 0.8, 1.0);
                        c = vec4(vec3(0.05, 0.07, 0.1) + e * g * (0.15 + warn * (0.5 + 0.5 * sin(uTime * 26.0)) + on * 1.3) + e * s * on * 2.2, 0.6 + 0.3 * g); }
                    gl_FragColor = vec4(c.rgb * smoothstep(0.02, 0.95, r), c.a * r); }` }));
        const q = new THREE.Mesh(g, m); q.renderOrder = 2; this.group.add(q); this.HAZ = HAZ;
    }

    update(dt, G, shock) {
        if (G.here !== this.room && G.here >= 0) { const r = this.L.rooms[G.here]; this.room = G.here; U.uCut2.value.copy(U.uCut.value); U.uCut.value.set(r.x, r.x + r.w, r.y + r.h, WALLH + 0.2); }
        U.uCut.value.w += (SILL + 0.02 - U.uCut.value.w) * Math.min(1, dt * 9); U.uCut2.value.w += (WALLH + 0.4 - U.uCut2.value.w) * Math.min(1, dt * 9);
        let dirty = false; const f = this.fade;
        for (let i = 0; i < f.length; i++) if (G.seen[i] && f[i] < 1) { f[i] = Math.min(1, f[i] + dt * 3); dirty = true; }
        if (dirty) this.paintFog();
        if (this.dop) for (const d of this.L.doors) { const to = d.on && !d.broken ? 1 : 0, was = this.dop[d.id], key = `${d.seal ? 1 : 0}${d.unlocked ? 1 : 0}`; if (Math.abs(was - to) > 0.001 || d._k !== key) { this.dop[d.id] += Math.sign(to - was) * Math.min(Math.abs(to - was), dt * 5.5); this.setDoor(d, this.dop[d.id]); Object.defineProperty(d, '_k', { value: key, writable: true, configurable: true, enumerable: false }); } }
        if (this.cracked && this.L.doors.some((d) => d.broken && d.lock === 9)) this.cracked.visible = false;
        if (this.hazU) this.hazU.uShock.value = shock;
    }
    dispose() { this.scene.remove(this.group); for (const x of this.dispose_) x.dispose?.(); this.leaves?.dispose(); this.strips?.dispose(); }
}

// ------------------------------------------------------------------ what stands about
const GLOWS = { furnace: 0xff7a20, crucible: 0xff8a20, specimen: 0x60ffc0, console: 0x60c0ff, eggs: 0xff5080, centrifuge: 0x80d0ff, planter: 0x90ff80, stall: 0xffc070, board: 0x80d8ff, galley: 0xffd090, ribs: 0xff3060 };
const G1 = 0x6d727c, G2 = 0x4a4f5a, G3 = 0x2e323a, OR = 0xd87a2a, CR = 0xd8ccb0, TE = 0x2f7f86, YE = 0xe0aa30, RE = 0xb03a2c, BR = 0x7a5636;
const legs = (k, w, d, h, c = G3) => { for (const x of [-1, 1]) for (const z of [-1, 1]) k.box(0.14, h, 0.14, { b: 0.02, x: x * (w / 2 - 0.2), y: h / 2, z: z * (d / 2 - 0.2), c }); };
// every one fills w x d on the floor; its front faces +z
const MACHINE = {
    crate: (k, w, d) => k.box(w - 0.1, 1, d - 0.1, { y: 0.5, c: G1 }),
    bunk: (k, w, d, r) => { for (let i = 0; i < Math.floor(w / 2); i++) { const x = -w / 2 + 1 + i * 2; for (const y of [0.35, 1.15]) { k.box(1.85, 0.12, d - 0.2, { x, y, c: G2 }); k.box(1.7, 0.2, d - 0.4, { b: 0.08, x, y: y + 0.14, c: CR }); k.box(1.72, 0.16, d * 0.55, { b: 0.07, x, y: y + 0.2, z: 0.28, c: [TE, RE, OR, 0x5a6aa0][Math.floor(r(i + y * 9) * 4)] }); k.box(0.9, 0.16, 0.34, { b: 0.07, x, y: y + 0.24, z: -d / 2 + 0.4, c: 0xf0ead8 }); } for (const s of [-0.93, 0.93]) for (const z of [-1, 1]) k.box(0.1, 1.6, 0.1, { b: 0.02, x: x + s, y: 0.8, z: z * (d / 2 - 0.12), c: YE }); } },
    galley: (k, w, d) => { k.box(w - 0.1, 0.9, d - 0.3, { y: 0.45, c: CR }); k.box(w, 0.1, d - 0.1, { b: 0.03, y: 0.95, c: 0xb8bcc4 }); k.box(w - 0.1, 0.5, 0.5, { y: 1.65, z: -d / 2 + 0.3, c: TE }); k.cyl(0.3, 0.26, 0.35, { x: -w / 4, y: 1.17, c: OR }); k.cyl(0.22, 0.22, 0.25, { x: -w / 4 + 0.8, y: 1.12, c: G1 }); for (let i = 0; i < 3; i++) k.cyl(0.1, 0.1, 0.2, { x: w / 5 + i * 0.3, y: 1.1, c: [YE, RE, YE][i] }); k.box(w * 0.4, 0.06, 0.1, { b: 0, y: 1.38, z: -d / 2 + 0.55, c: 0xffd9a0, g: 1.8 }); },
    washer: (k, w, d) => { for (let i = 0; i < w; i++) { const x = -w / 2 + 0.5 + i; k.box(0.92, 1.05, d - 0.4, { x, y: 0.52, z: -0.1, c: 0xd8dce0 }); k.torus(0.28, 0.06, { x, y: 0.55, z: d / 2 - 0.28, c: G2 }); k.cyl(0.25, 0.25, 0.05, { x, y: 0.55, z: d / 2 - 0.3, rx: Math.PI / 2, c: 0x7fd0e8, g: 0.35 }); k.box(0.5, 0.08, 0.05, { b: 0, x, y: 0.94, z: d / 2 - 0.28, c: i % 2 ? 0x7dff9a : 0xff7a50, g: 1.4 }); } k.ball(0.4, { x: 0.4, y: 1.15, z: -0.1, sy: 0.6, c: CR }); },
    lockers: (k, w, d, r) => { for (let i = 0; i < w; i++) { const x = -w / 2 + 0.5 + i, h = 1.75; k.box(0.94, h, d - 0.15, { b: 0.04, x, y: h / 2, z: -0.05, c: r(i) < 0.3 ? OR : TE }); k.box(0.7, h - 0.3, 0.06, { b: 0.02, x, y: h / 2, z: d / 2 - 0.12, c: r(i) < 0.3 ? 0xe89048 : 0x3f979c }); k.box(0.08, 0.2, 0.08, { b: 0, x: x + 0.24, y: 0.95, z: d / 2 - 0.08, c: CR }); for (let s = 0; s < 3; s++) k.box(0.4, 0.03, 0.03, { b: 0, x, y: 1.35 + s * 0.09, z: d / 2 - 0.08, c: G3 }); } },
    table: (k, w, d, r) => { k.box(w - 0.2, 0.12, d - 0.2, { b: 0.04, y: 0.82, c: 0xa8764a }); legs(k, w, d, 0.8); for (let i = 0; i < 4; i++) { const x = (r(i) - 0.5) * (w - 0.9), z = (r(i + 9) - 0.5) * (d - 0.9); i % 2 ? k.cyl(0.09, 0.08, 0.18, { x, y: 0.97, z, c: CR }) : k.box(0.36, 0.05, 0.26, { b: 0.01, x, y: 0.91, z, ry: r(i + 4) * 3, c: 0xe8e0c8 }); } },
    planter: (k, w, d, r) => { k.box(w - 0.1, 0.5, d - 0.1, { y: 0.25, c: CR }); k.box(w - 0.4, 0.1, d - 0.4, { b: 0.02, y: 0.5, c: 0x3a2a1c }); for (let i = 0; i < 16; i++) { const a = r(i) * 6.3, q = r(i + 20) * (Math.min(w, d) / 2 - 0.35), h = 0.5 + r(i + 40) * 0.7; k.limb([Math.cos(a) * q * 0.4, 0.5, Math.sin(a) * q * 0.4], [Math.cos(a) * q, 0.5 + h, Math.sin(a) * q], 0.04, 0.03, { c: 0x2f6a34 }); k.ball(0.2 + r(i + 60) * 0.12, { x: Math.cos(a) * q, y: 0.55 + h, z: Math.sin(a) * q, sy: 0.55, seg: 7, c: i % 3 ? 0x4f9a44 : 0x7fc050, g: 0.06 }); } },
    pillar: (k, w, d) => { k.box(w - 0.1, 0.3, d - 0.1, { b: 0.06, y: 0.15, c: G2 }); k.cyl(Math.min(w, d) * 0.36, Math.min(w, d) * 0.42, 1.9, { y: 1, seg: 8, c: G1 }); k.torus(Math.min(w, d) * 0.4, 0.06, { y: 1.2, rx: Math.PI / 2, c: 0xffc070, g: 1.3 }); k.box(w * 0.86, 0.25, d * 0.86, { b: 0.06, y: 1.95, c: G2 }); },
    furnace: (k, w, d) => { k.box(w - 0.1, 1.8, d - 0.4, { b: 0.14, y: 0.9, z: -0.2, c: 0x5a3c30 }); k.box(w * 0.55, 0.9, 0.3, { b: 0.05, y: 0.65, z: d / 2 - 0.45, c: G3 }); k.box(w * 0.46, 0.7, 0.22, { b: 0.04, y: 0.62, z: d / 2 - 0.36, c: 0xff8a20, g: 2.2 }); for (let i = 0; i < 4; i++) k.box(0.07, 0.75, 0.08, { b: 0, x: (i - 1.5) * w * 0.11, y: 0.62, z: d / 2 - 0.22, c: G3 }); for (const s of [-1, 1]) { k.cyl(0.3, 0.36, 1, { x: s * w * 0.34, y: 2, z: -d / 4, c: G2 }); k.torus(0.32, 0.05, { x: s * w * 0.34, y: 2.35, z: -d / 4, rx: Math.PI / 2, c: OR, g: 0.8 }); } },
    pipes: (k, w, d, r) => { for (let i = 0; i < 3; i++) { const y = 0.35 + i * 0.5, t = 0.16 + r(i) * 0.08; k.cyl(t, t, w, { rz: Math.PI / 2, y, z: -d / 2 + 0.35 + i * 0.05, c: [OR, G1, TE][i] }); for (let j = 0; j < w; j += 2) k.cyl(t + 0.05, t + 0.05, 0.14, { rz: Math.PI / 2, x: -w / 2 + 0.8 + j, y, z: -d / 2 + 0.35 + i * 0.05, c: G3 }); } k.torus(0.2, 0.04, { x: (r(5) - 0.5) * (w - 2), y: 0.86, z: d / 2 - 0.2, c: RE }); k.cyl(0.05, 0.05, 0.4, { x: (r(5) - 0.5) * (w - 2), y: 0.86, z: d / 2 - 0.4, rx: Math.PI / 2, c: G3 }); },
    press: (k, w, d) => { k.box(w - 0.2, 0.5, d - 0.2, { y: 0.25, c: G2 }); for (const s of [-1, 1]) k.box(0.4, 2, 0.6, { x: s * (w / 2 - 0.35), y: 1, c: YE }); k.box(w - 0.2, 0.5, 0.9, { y: 2, c: YE }); k.cyl(0.25, 0.25, 0.7, { y: 1.5, c: 0xc8ccd4 }); k.box(1.1, 0.25, 0.8, { y: 1.1, c: G1 }); k.box(0.7, 0.12, 0.5, { b: 0.02, y: 0.58, c: 0xff6a20, g: 1.2 }); },
    crucible: (k, w, d) => { k.cyl(1.25, 0.95, 1.2, { y: 0.75, c: 0x4a3a34, seg: 16 }); k.torus(1.24, 0.12, { y: 1.35, rx: Math.PI / 2, c: G2 }); k.cyl(1.12, 1.12, 0.1, { y: 1.28, c: 0xff8a18, g: 2.4, seg: 16 }); for (const s of [-1, 1]) { k.box(0.3, 1.7, 0.5, { x: s * 1.35, y: 0.85, c: OR }); } },
    conveyor: (k, w, d, r) => { k.box(w - 0.1, 0.25, d - 0.6, { y: 0.55, c: G3 }); for (let i = 0; i < w * 2; i++) k.cyl(0.13, 0.13, d - 0.7, { rx: Math.PI / 2, x: -w / 2 + 0.3 + i * 0.5, y: 0.7, c: G1, seg: 8 }); for (const s of [-1, 1]) k.box(w - 0.1, 0.16, 0.12, { b: 0.02, y: 0.78, z: s * (d / 2 - 0.25), c: YE }); legs(k, w, d - 0.4, 0.5); for (let i = 0; i < 2; i++) k.box(0.7, 0.35, 0.5, { x: (r(i) - 0.5) * (w - 1.4), y: 1, c: [0xff7a30, G1][i], g: i ? 0 : 0.5 }); },
    console: (k, w, d, r) => { k.box(w - 0.1, 0.8, d - 0.15, { y: 0.4, c: G2 }); k.box(w - 0.15, 0.1, d * 0.7, { b: 0.02, y: 0.85, z: 0.05, rx: 0.3, c: G1 }); for (let i = 0; i < w; i++) { const x = -w / 2 + 0.5 + i; k.box(0.82, 0.55, 0.1, { b: 0.03, x, y: 1.3, z: -d / 2 + 0.22, rx: -0.15, c: G3 }); k.box(0.7, 0.42, 0.06, { b: 0, x, y: 1.31, z: -d / 2 + 0.28, rx: -0.15, c: r(i) < 0.3 ? 0xffa040 : 0x50c8ff, g: 1.3 }); for (let j = 0; j < 4; j++) k.box(0.09, 0.05, 0.09, { b: 0, x: x - 0.25 + j * 0.16, y: 0.93, z: 0.12, c: [0xff5040, 0x7dff9a, 0xffd040, 0x60c8ff][Math.floor(r(i * 5 + j) * 4)], g: 1.2 }); } },
    specimen: (k, w, d, r) => { k.box(w - 0.1, 0.4, d - 0.1, { y: 0.2, c: G2 }); const n = Math.max(2, Math.floor(w / 1.4)); for (let i = 0; i < n; i++) { const x = (i - (n - 1) / 2) * (w / n); k.cyl(0.5, 0.5, 0.2, { x, y: 0.5, c: G1 }); k.cyl(0.44, 0.44, 1.2, { x, y: 1.15, c: 0x2f9f80, g: 0.55 }); k.ball(0.24, { x, y: 1 + r(i) * 0.3, z: 0.24, sy: 1.5, c: 0x083028, seg: 8 }); k.cyl(0.52, 0.52, 0.2, { x, y: 1.82, c: G1 }); k.torus(0.48, 0.03, { x, y: 1.68, rx: Math.PI / 2, c: 0x90ffd8, g: 1.6 }); } },
    freezer: (k, w, d) => { for (let i = 0; i < w; i++) { const x = -w / 2 + 0.5 + i; k.box(0.95, 1.7, d - 0.2, { x, y: 0.85, c: 0xdfe8ec }); k.box(0.7, 1.2, 0.08, { b: 0.02, x, y: 0.95, z: d / 2 - 0.12, c: 0x9fe0ff, g: 0.35 }); k.box(0.06, 0.5, 0.1, { b: 0, x: x + 0.38, y: 0.95, z: d / 2 - 0.06, c: G3 }); } },
    centrifuge: (k, w, d) => { k.cyl(1.3, 1.35, 0.7, { y: 0.35, c: 0xd8e0e4, seg: 18 }); k.cyl(1.1, 1.1, 0.12, { y: 0.74, c: G3, seg: 18 }); for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283; k.cyl(0.18, 0.18, 0.3, { x: Math.cos(a) * 0.75, y: 0.88, z: Math.sin(a) * 0.75, c: i % 2 ? 0x70e0ff : 0xff80a0, g: 0.8 }); } k.cyl(0.28, 0.35, 0.5, { y: 0.95, c: G1 }); k.torus(1.32, 0.05, { y: 0.6, rx: Math.PI / 2, c: 0x60d0ff, g: 1.4, seg: 24 }); },
    ribs: (k, w, d, r) => { k.box(w, 0.35, d, { b: 0.16, y: 0.17, c: 0x3a1c28 }); for (let i = 0; i < w * 1.6; i++) { const x = -w / 2 + 0.35 + i * 0.62, h = 1.3 + r(i) * 0.7; k.limb([x, 0, -d / 2 + 0.2], [x + (r(i + 7) - 0.5) * 0.3, h, -d / 2 + 0.3], 0.17, 0.1, { c: 0x4a2634 }); k.limb([x + (r(i + 7) - 0.5) * 0.3, h, -d / 2 + 0.3], [x, h * 0.85, d / 2 - 0.25], 0.1, 0.03, { c: 0x5c3040 }); } k.ball(0.35, { y: 0.4, z: 0.1, sx: w * 0.8, sy: 0.7, c: 0xff3a60, g: 0.5 }); },
    eggs: (k, w, d, r) => { k.box(w, 0.25, d, { b: 0.12, y: 0.1, c: 0x3a1c28 }); for (let i = 0; i < w * d * 0.9; i++) { const x = (r(i) - 0.5) * (w - 0.8), z = (r(i + 30) - 0.5) * (d - 0.8), s = 0.26 + r(i + 60) * 0.18; k.ball(s, { x, y: 0.2 + s * 1.1, z, sy: 1.45, seg: 9, c: 0x5a2638, c2: 0xff7a90, g: 0.28 }); } },
    stalagmite: (k, w, d, r) => { for (let i = 0; i < 6; i++) { const a = r(i) * 6.3, q = i ? 0.5 : 0, h = i ? 0.8 + r(i + 9) * 0.8 : 2.2; k.limb([Math.cos(a) * q, 0, Math.sin(a) * q], [Math.cos(a) * q * 0.7, h, Math.sin(a) * q * 0.7], i ? 0.32 : 0.62, 0.06, { c: 0x4a2634, c2: 0x7a3a50 }); } k.torus(0.55, 0.07, { y: 0.6, rx: Math.PI / 2, c: 0xff4a78, g: 0.9 }); },
    plant: (k, w, d, r) => { k.box(w - 0.06, 1.15, d - 0.06, { b: 0.08, y: 0.57, c: 0x555b68 }); k.box(w, 0.2, d, { b: 0.04, y: 0.22, c: YE }); k.box(w - 0.5, 0.06, d - 0.5, { b: 0.02, y: 1.17, c: G3 });
        const n = Math.max(2, Math.floor(w * d / 6)); for (let i = 0; i < n; i++) { const x = (r(i) - 0.5) * (w - 1.6), z = (r(i + 20) - 0.5) * (d - 1.6); if (i % 3 === 0) { k.cyl(0.5, 0.55, 0.7, { x, y: 1.5, z, seg: 14, c: [OR, TE, 0x8a909c][Math.floor(r(i + 5) * 3)] }); k.torus(0.5, 0.05, { x, y: 1.75, z, rx: Math.PI / 2, seg: 18, c: 0xffc070, g: 0.9 }); } else if (i % 3 === 1) { k.box(1, 0.4, 0.8, { b: 0.05, x, y: 1.36, z, c: G1 }); for (let j = 0; j < 4; j++) k.box(0.8, 0.05, 0.06, { b: 0, x, y: 1.58, z: z - 0.27 + j * 0.18, c: G3 }); } else { k.limb([x, 1.2, z], [x, 1.55, z], 0.1, 0.1, { c: OR }); k.limb([x, 1.55, z], [x + 0.9, 1.55, z], 0.1, 0.1, { c: OR }); k.limb([x + 0.9, 1.55, z], [x + 0.9, 1.15, z], 0.1, 0.1, { c: OR }); } }
        for (const s of [-1, 1]) { for (let i = 0; i < Math.floor(w / 1.6); i++) k.box(0.7, 0.3, 0.05, { b: 0.01, x: -w / 2 + 0.9 + i * 1.6, y: 0.75, z: s * (d / 2 - 0.01), c: i % 2 ? 0x303642 : 0x7fe6d0, g: i % 2 ? 0 : 0.6 }); } },
    growth: (k, w, d, r) => { k.box(w - 0.1, 0.7, d - 0.1, { b: 0.3, seg: 2, y: 0.32, c: 0x3e1e2c }); for (let i = 0; i < w * d * 0.55; i++) { const x = (r(i) - 0.5) * (w - 1), z = (r(i + 40) - 0.5) * (d - 1), s = 0.35 + r(i + 80) * 0.5; k.ball(s, { x, y: 0.5, z, sy: 0.7 + r(i + 9) * 0.5, seg: 8, c: 0x552a3c, c2: 0x7a3a50 }); if (i % 4 === 0) k.limb([x, 0.6, z], [x + (r(i + 3) - 0.5) * 0.8, 1.7 + r(i + 5) * 0.5, z + (r(i + 6) - 0.5) * 0.8], 0.2, 0.03, { c: 0x4a2634, c2: 0x8a4a60 }); if (i % 5 === 2) k.ball(0.16, { x, y: 0.5 + s * 0.9, z, seg: 8, c: 0xff5a80, g: 1 }); } },
    // Topside
    stall: (k, w, d) => { k.box(w - 0.3, 0.95, 0.8, { y: 0.48, z: d / 2 - 0.5, c: BR }); k.box(w - 0.1, 0.1, 1, { b: 0.03, y: 1, z: d / 2 - 0.5, c: 0xb8865a }); for (const s of [-1, 1]) k.box(0.14, 2.5, 0.14, { b: 0.02, x: s * (w / 2 - 0.15), y: 1.25, z: d / 2 - 0.1, c: G2 }); for (let i = 0; i < w * 2; i++) k.box(0.5, 0.07, 1.5, { b: 0.02, x: -w / 2 + 0.25 + i * 0.5, y: 2.45, z: d / 2 - 0.4, rx: 0.32, c: i % 2 ? CR : OR }); for (let i = 0; i < 9; i++) k.box(0.45, 0.35, 0.4, { x: -w / 2 + 0.6 + i * (w - 1.2) / 8, y: 1.25 + (i % 3 === 1 ? 0.36 : 0), z: -d / 2 + 0.4, c: [TE, OR, G1, YE][i % 4] }); k.box(w - 0.5, 1.1, 0.5, { y: 0.55, z: -d / 2 + 0.35, c: G2 }); for (let i = 0; i < 5; i++) k.ball(0.09, { x: -w / 2 + 0.8 + i * (w - 1.6) / 4, y: 2.1, z: d / 2 + 0.2, seg: 8, c: 0xffd890, g: 3 }); },
    board: (k, w, d) => { k.box(w - 0.2, 1.7, 0.4, { b: 0.05, y: 0.85, z: -d / 2 + 0.3, c: G2 }); for (let i = 0; i < 4; i++) { const x = (i - 1.5) * (w / 4.3); k.box(w / 4.6, 1.1, 0.1, { b: 0.03, x, y: 1.05, z: -d / 2 + 0.53, c: G3 }); k.box(w / 5.2, 0.9, 0.05, { b: 0, x, y: 1.05, z: -d / 2 + 0.59, c: [0x40a8e0, 0xffa040, 0x50d8a0, 0x40a8e0][i], g: 0.8 }); } k.box(w - 1, 0.7, 0.7, { y: 0.35, z: 0.3, c: G1 }); },
    gantry: (k, w, d) => { for (const s of [-1, 1]) { k.box(0.3, 2.6, 0.3, { x: s * (w / 2 - 0.3), y: 1.3, c: YE }); } k.box(w - 0.3, 0.35, 0.6, { y: 2.5, c: YE }); k.box(w - 0.6, 0.9, d * 0.6, { y: 0.45, z: -0.1, c: G2 }); k.box(w - 0.5, 0.1, d * 0.7, { b: 0.02, y: 0.95, z: -0.1, c: 0xa8764a }); k.limb([0, 2.3, 0.1], [0.5, 1.5, 0.5], 0.1, 0.08, { c: OR }); k.limb([0.5, 1.5, 0.5], [0.2, 1.1, 0.6], 0.08, 0.05, { c: OR }); k.ball(0.1, { x: 0.2, y: 1.08, z: 0.6, c: 0x9fe8ff, g: 3 }); k.torus(0.4, 0.12, { x: -1.4, y: 1.1, rx: Math.PI / 2, c: G3 }); k.box(0.6, 0.35, 0.4, { x: -2.2, y: 1.18, c: RE }); },
};
function topsideDressing(k, L) {
    // string lamps, crates, plants, rugs: somebody lives here
    for (const [x0, y0, x1, y1] of [[1.5, 4.6, 13.5, 4], [13.5, 4, 25.5, 4.6], [1.5, 16.4, 13.5, 17], [13.5, 17, 25.5, 16.4]]) for (let i = 0; i <= 14; i++) { const t = i / 14, y = 2.7 - Math.sin(t * Math.PI) * 0.7; const x = x0 + (x1 - x0) * t, z = y0 + (y1 - y0) * t; k.ball(0.085, { x, y, z, seg: 6, c: i % 3 === 1 ? 0xffb060 : 0xffe0a0, g: 2.6 }); if (i < 14) { const t2 = (i + 1) / 14; k.limb([x, y + 0.08, z], [x0 + (x1 - x0) * t2, 2.78 - Math.sin(t2 * Math.PI) * 0.7, y0 + (y1 - y0) * t2], 0.015, 0.015, { seg: 4, c: 0x20242c }); } }
    k.cyl(2.7, 2.8, 0.1, { x: 13.5, y: 0.04, z: 10, seg: 32, c: 0x59606c }); k.torus(2.6, 0.06, { x: 13.5, y: 0.1, z: 10, rx: Math.PI / 2, seg: 40, c: 0x9fffe0, g: 1.3 });
    for (const [x, z, c] of [[5, 6, 0x8a3a30], [22, 6, 0x2f6a70], [6.6, 13, 0xa8763a], [20.4, 13, 0x4a5a86]]) k.box(3.4, 0.03, 2.2, { b: 0.01, x, y: 0.02, z, c }).box(3, 0.035, 1.8, { b: 0.01, x, y: 0.025, z, c: 0xd8ccb0 }).box(2.8, 0.04, 1.6, { b: 0.01, x, y: 0.03, z, c });
    for (const [x, z] of [[9, 3.4], [18, 3.4], [12, 17.4], [15, 17.4]]) { k.cyl(0.35, 0.28, 0.5, { x, y: 0.25, z, c: 0xc8743a }); for (let i = 0; i < 9; i++) { const a = i * 0.7; k.limb([x, 0.5, z], [x + Math.cos(a) * 0.5, 1.1 + (i % 3) * 0.22, z + Math.sin(a) * 0.5], 0.05, 0.1, { c: 0x3f8a44 }); } }
    void L;
}

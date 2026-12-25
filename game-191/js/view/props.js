// Everything that can be walked up to, broken, opened or picked up. One instanced mesh for each kind and state.

import { THREE, U, Kit, paint, patch, tex } from './kit.js';
import { GUNS } from './mech.js';
import { ITEMS, POWERUPS } from '../sim/data/items.js';
import { hash3 } from '../../../lib/core/rng.js';
import { LOCK_COL } from './level.js';

const G1 = 0x6d727c, G2 = 0x464b56, G3 = 0x2a2e37, OR = 0xe08430, CR = 0xe0d4b8, YE = 0xe6b437, TE = 0x2f8088, RE = 0xb83428;
const screen = (k, x, y, z, w, h, c, g = 1.4, rx = -0.25) => k.box(w + 0.1, h + 0.1, 0.1, { b: 0.03, x, y, z: z - 0.03, rx, c: G3 }).box(w, h, 0.06, { b: 0, x, y, z: z + 0.01, rx, c, g });
/** kind: (kit, used) */
const PROP = {
    tank: (k, u) => { k.cyl(0.56, 0.6, 0.3, { y: 0.15, c: G2 }); k.cyl(0.46, 0.46, 1.3, { y: 0.9, c: 0x2faa86, g: 0.65 }); k.ball(0.2, { y: 0.9, z: 0.18, sy: 1.7, c: 0x0a2c26, seg: 8 }); for (const s of [-1, 1]) k.limb([0.05 * s, 0.75, 0.2], [0.22 * s, 0.5, 0.26], 0.05, 0.02, { c: 0x0a2c26 }); k.cyl(0.58, 0.54, 0.26, { y: 1.65, c: G2 }); k.torus(0.5, 0.035, { y: 1.5, rx: Math.PI / 2, c: 0x9fffdc, g: 1.8 }); void u; },
    chest: (k, u) => { k.box(1.15, 0.55, 0.8, { y: 0.3, c: 0x4a5468 }); k.box(1.2, 0.12, 0.84, { b: 0.02, y: 0.34, c: YE }); if (u) { k.box(1.15, 0.2, 0.8, { y: 0.95, z: -0.5, rx: -1.25, c: 0x4a5468 }); k.box(0.95, 0.05, 0.6, { b: 0, y: 0.56, c: 0x14161c }); } else { k.box(1.15, 0.26, 0.8, { b: 0.08, y: 0.68, c: 0x5a6680 }); k.box(0.28, 0.24, 0.1, { b: 0.02, y: 0.58, z: 0.42, c: 0xffd860, g: 1.7 }); for (const s of [-1, 1]) k.box(0.12, 0.84, 0.86, { b: 0.02, x: s * 0.42, y: 0.42, c: G3 }); } },
    gen: (k, u) => { const c = u ? 0x7dffb0 : 0xffb040; k.box(1.7, 0.4, 1.7, { y: 0.2, c: G2 }); k.cyl(0.62, 0.7, 1.5, { y: 1.1, seg: 10, c: OR }); for (let i = 0; i < 3; i++) k.torus(0.7, 0.07, { y: 0.75 + i * 0.36, rx: Math.PI / 2, seg: 20, c, g: u ? 2.4 : 0.35 }); k.cyl(0.36, 0.5, 0.35, { y: 2, c: G3 }); k.ball(0.22, { y: 2.2, c, g: u ? 3 : 0.8 }); for (const s of [-1, 1]) { k.box(0.28, 0.9, 0.5, { x: s * 0.78, y: 0.8, c: G1 }); k.cyl(0.07, 0.07, 0.9, { x: s * 0.78, y: 1.5, z: -0.2, c: G3 }); } screen(k, 0, 0.85, 0.74, 0.5, 0.35, c); },
    pod: (k, u) => { const c = u ? 0x4a5058 : 0x90e8ff; k.box(1.2, 0.35, 1.2, { y: 0.17, c: G2 }); k.box(1.05, 2, 0.9, { b: 0.2, seg: 2, y: 1.25, z: -0.08, c: 0xdfe8ec }); k.box(0.7, 1.45, 0.16, { b: 0.07, y: 1.25, z: 0.36, c, g: u ? 0 : 0.75 }); if (!u) { k.ball(0.15, { y: 1.62, z: 0.42, c: 0x274050, seg: 8 }); k.box(0.34, 0.6, 0.06, { b: 0.03, y: 1.12, z: 0.43, c: 0x274050 }); } k.box(0.8, 0.1, 0.1, { b: 0.02, y: 2.2, z: 0.35, c: u ? 0x7dffb0 : 0xff9a50, g: 2.2 }); k.cyl(0.12, 0.12, 0.9, { x: 0.62, y: 0.8, z: -0.1, c: TE }); },
    archive: (k, u) => { const c = u ? 0x7dffb0 : 0x8fb0ff; k.box(1.4, 0.3, 1.2, { y: 0.15, c: G2 }); k.box(1.2, 1.9, 0.7, { b: 0.06, y: 1.1, z: -0.1, c: 0x3a4258 }); for (let i = 0; i < 6; i++) k.box(1, 0.16, 0.08, { b: 0.01, y: 0.55 + i * 0.25, z: 0.27, c: G3 }).box(0.7, 0.05, 0.06, { b: 0, x: -0.1, y: 0.55 + i * 0.25, z: 0.31, c, g: i % 2 ? 2.2 : 1.1 }); k.ball(0.14, { y: 2.2, z: -0.1, c, g: 2.6 }); },
    med: (k, u) => { const c = u ? 0x46505a : 0x7dffb0; k.box(1.4, 0.3, 1.2, { y: 0.15, c: G2 }); k.box(1.15, 1.7, 0.75, { b: 0.14, seg: 2, y: 1, z: -0.05, c: 0xe8eef0 }); k.box(0.62, 0.2, 0.1, { b: 0.02, y: 1.35, z: 0.35, c, g: u ? 0 : 2 }).box(0.2, 0.62, 0.1, { b: 0.02, y: 1.35, z: 0.35, c, g: u ? 0 : 2 }); k.limb([0.5, 1.6, 0.1], [0.85, 1.2, 0.5], 0.09, 0.07, { c: G1 }).limb([0.85, 1.2, 0.5], [0.6, 0.8, 0.8], 0.07, 0.04, { c: G1 }); },
    fab: (k) => { k.box(1.9, 0.35, 1.6, { y: 0.17, c: G2 }); k.box(1.7, 1.5, 1.1, { b: 0.1, y: 1.05, z: -0.15, c: 0xd8a028 }); k.box(1.1, 0.7, 0.2, { b: 0.03, x: -0.15, y: 0.85, z: 0.36, c: G3 }); k.box(0.95, 0.5, 0.06, { b: 0, x: -0.15, y: 0.85, z: 0.44, c: 0xffd060, g: 1.3 }); screen(k, 0.58, 1.3, 0.46, 0.3, 0.5, 0x7fe8ff, 1.6, -0.1); k.cyl(0.2, 0.26, 0.5, { x: -0.5, y: 2, z: -0.3, c: G1 }); k.box(1.72, 0.12, 1.12, { b: 0.02, y: 1.5, z: -0.15, c: CR }); },
    gun: (k, u) => { k.cyl(0.62, 0.7, 0.25, { y: 0.12, c: G2, seg: 8 }); k.cyl(0.28, 0.4, 0.55, { y: 0.45, c: G1, seg: 8 }); k.torus(0.52, 0.04, { y: 0.27, rx: Math.PI / 2, seg: 20, c: u ? 0x404650 : 0xffa850, g: u ? 0 : 2 }); k.box(0.5, 0.08, 0.3, { b: 0.02, y: 0.76, c: G3 }); },
    fuel: (k, u) => { if (u) { k.box(0.01, 0.01, 0.01, { c: 0 }); return; } k.cyl(0.36, 0.36, 1.1, { y: 0.55, c: 0xd8a030 }); for (const y of [0.07, 1.05]) k.cyl(0.41, 0.41, 0.14, { y, c: G3 }); k.torus(0.37, 0.05, { y: 0.56, rx: Math.PI / 2, c: 0x7dffb0, g: 2.4 }); k.box(0.3, 0.3, 0.05, { b: 0, y: 0.78, z: 0.35, c: 0x1a1c22 }); },
    socket: (k, u) => { const c = u ? 0x7dffb0 : 0xffb040; k.box(1.1, 0.5, 1, { b: 0.06, y: 0.25, c: G2 }); k.box(1.1, 1.25, 0.3, { b: 0.05, y: 0.75, z: -0.38, c: 0xd8a030 }); for (const x of [-0.27, 0.27]) { k.cyl(0.24, 0.24, 0.12, { x, y: 0.52, z: 0.1, c: 0x101218 }); k.torus(0.25, 0.04, { x, y: 0.56, z: 0.1, rx: Math.PI / 2, c, g: 2 }); } screen(k, 0, 1.1, -0.2, 0.6, 0.3, c); },
    beacon: (k, u) => { const c = u ? 0x7dffb0 : 0xffb040; k.box(1.3, 0.35, 1.1, { b: 0.06, y: 0.17, c: G2 }); k.cyl(0.4, 0.46, 1.5, { x: -0.25, y: 1, z: -0.1, c: 0xb83428 }); k.torus(0.42, 0.05, { x: -0.25, y: 1.45, z: -0.1, rx: Math.PI / 2, c, g: 2 }); k.box(0.5, 0.95, 0.4, { b: 0.05, x: 0.42, y: 0.8, c: G1 }); screen(k, 0.42, 1.15, 0.22, 0.36, 0.3, c); k.torus(0.18, 0.04, { x: 0.42, y: 0.7, z: 0.24, c: YE }); k.cyl(0.06, 0.06, 0.7, { x: -0.25, y: 2, z: -0.1, c: G3 }); k.ball(0.13, { x: -0.25, y: 2.4, z: -0.1, c, g: 3 }); },
    board: (k) => { k.box(0.01, 0.01, 0.01, { c: 0 }); },
    lift: (k) => { k.cyl(1.35, 1.45, 0.16, { y: 0.08, seg: 24, c: 0x59606c }); k.torus(1.3, 0.06, { y: 0.17, rx: Math.PI / 2, seg: 32, c: YE }); for (const s of [-1, 1]) for (const q of [-1, 1]) k.box(0.14, 0.95, 0.14, { b: 0.02, x: s * 1.02, y: 0.55, z: q * 1.02, c: YE }); for (const s of [-1, 1]) k.box(0.08, 0.08, 2, { b: 0.02, x: s * 1.02, y: 0.98, c: YE }); },
    log: (k, u) => { k.box(0.5, 0.75, 0.4, { b: 0.05, y: 0.38, c: G2 }); k.box(0.62, 0.05, 0.42, { b: 0.01, y: 0.84, z: 0.02, rx: 0.5, c: G3 }); k.box(0.52, 0.04, 0.34, { b: 0, y: 0.87, z: 0.03, rx: 0.5, c: u ? 0x3a5a66 : 0x9fe8ff, g: u ? 0.3 : 2 }); },
    locker: (k, u) => { k.box(0.92, 1.6, 0.55, { b: 0.05, y: 0.8, z: -0.15, c: u ? 0x4a5058 : 0xc87024 }); k.box(0.7, 1.3, 0.06, { b: 0.02, x: u ? -0.5 : 0, y: 0.82, z: u ? 0.3 : 0.14, ry: u ? 1.2 : 0, c: u ? 0x5a6068 : 0xe89040 }); k.box(0.1, 0.24, 0.08, { b: 0, x: 0.24, y: 0.85, z: 0.18, c: u ? G3 : 0xffe080, g: u ? 0 : 1.6 }); if (u) k.box(0.74, 1.3, 0.04, { b: 0, y: 0.82, z: 0.12, c: 0x101218 }); },
    footlocker: (k, u) => { k.box(0.86, 0.42, 0.55, { b: 0.05, y: 0.22, c: u ? 0x4c4a44 : 0x5f7a5a }); if (!u) k.box(0.88, 0.14, 0.57, { b: 0.04, y: 0.48, c: 0x7a9a70 }).box(0.16, 0.14, 0.06, { b: 0, y: 0.42, z: 0.29, c: 0xffe080, g: 1.4 }); else k.box(0.86, 0.08, 0.5, { b: 0.02, y: 0.65, z: -0.4, rx: -1.2, c: 0x66705e }); },
};
PROP.liftup = PROP.lift;
/** A person, about half as tall as Dolly. */
const PERSON = {
    oda: (k) => body(k, { coat: 0x9a4a24, skin: 0x8a5a3c, hair: 0xb8b4ac, belt: YE, broad: 1.1 }),
    quill: (k) => body(k, { coat: 0x5a3a7a, skin: 0xe0b898, hair: 0x2a2026, belt: 0xd8b0ff, tall: 1.12, hat: 0x3a2450 }),
    rivet: (k) => body(k, { coat: 0xd89a28, skin: 0xc89070, hair: 0xd8502a, belt: 0x4a4f5a, tall: 0.9, goggles: 0x9fe8ff }),
    varga: (k) => body(k, { coat: 0xe4ecee, skin: 0xd8a888, hair: 0x20242c, belt: 0x6fe6d2, tall: 1.05 }),
    crew: (k) => body(k, { coat: 0x4a6a80, skin: 0xb88058, hair: 0x30241c, belt: OR }),
};
function body(k, { coat, skin, hair, belt, tall = 1, broad = 1, hat = 0, goggles = 0 }) {
    const h = tall; for (const s of [-1, 1]) { k.limb([0.1 * s, 0.5 * h, 0], [0.11 * s, 0.05, 0.02], 0.09, 0.07, { c: 0x2c3038 }); k.box(0.13, 0.1, 0.24, { b: 0.03, x: 0.11 * s, y: 0.05, z: 0.05, c: 0x201c1a }); k.limb([0.22 * s * broad, 0.98 * h, 0], [0.29 * s * broad, 0.62 * h, 0.1], 0.075, 0.06, { c: coat }); k.ball(0.065, { x: 0.29 * s * broad, y: 0.58 * h, z: 0.12, c: skin, seg: 7 }); }
    k.cyl(0.2 * broad, 0.25 * broad, 0.6 * h, { y: 0.75 * h, seg: 10, c: coat }); k.torus(0.235 * broad, 0.03, { y: 0.56 * h, rx: Math.PI / 2, c: belt, g: 0.3 }); k.ball(0.17, { y: 1.22 * h, c: skin, seg: 12 }); k.ball(0.185, { y: 1.27 * h, z: -0.04, sy: 0.9, c: hair, seg: 10 }); k.ball(0.022, { x: -0.06, y: 1.22 * h, z: 0.165, c: 0x101010, seg: 6 }).ball(0.022, { x: 0.06, y: 1.22 * h, z: 0.165, c: 0x101010, seg: 6 });
    if (hat) k.cyl(0.16, 0.17, 0.2, { y: 1.48 * h, c: hat }).cyl(0.28, 0.28, 0.03, { y: 1.39 * h, c: hat }); if (goggles) for (const s of [-1, 1]) k.cyl(0.055, 0.055, 0.05, { x: 0.07 * s, y: 1.34 * h, z: 0.13, rx: Math.PI / 2 - 0.4, c: goggles, g: 0.9 });
}
const DROP = {
    scrip: (k) => { k.cyl(0.2, 0.2, 0.09, { seg: 6, rx: Math.PI / 2, c: 0xffc84a, g: 0.75 }); k.cyl(0.09, 0.09, 0.11, { seg: 6, rx: Math.PI / 2, c: 0x7a5010 }); },
    ammo: (k) => { k.box(0.5, 0.3, 0.32, { c: 0x5a6a34, g: 0.15 }); for (let i = 0; i < 4; i++) k.cyl(0.045, 0.05, 0.26, { x: -0.17 + i * 0.115, y: 0.22, c: 0xffc040, g: 0.9 }); },
    cell: (k) => { k.cyl(0.17, 0.17, 0.5, { c: 0x40d8ff, g: 1.2 }); k.cyl(0.19, 0.19, 0.1, { y: 0.24, c: G2 }).cyl(0.19, 0.19, 0.1, { y: -0.24, c: G2 }); },
    hull: (k) => { k.box(0.46, 0.46, 0.26, { c: 0xe8f0ec }); k.box(0.32, 0.1, 0.3, { b: 0.01, c: 0x38e080, g: 1.5 }).box(0.1, 0.32, 0.3, { b: 0.01, c: 0x38e080, g: 1.5 }); },
    rocket: (k) => { k.cyl(0.11, 0.11, 0.5, { c: CR }); k.cyl(0, 0.11, 0.2, { y: 0.35, c: 0xff5030, g: 0.9 }); for (let i = 0; i < 4; i++) k.box(0.03, 0.18, 0.16, { b: 0, x: Math.cos(i * 1.57) * 0.14, y: -0.2, z: Math.sin(i * 1.57) * 0.14, ry: -i * 1.57, c: RE }); },
    core: (k) => { k.add(new THREE.OctahedronGeometry(0.26), { sy: 1.35, c: 0xff5aa8, g: 1.7 }); k.torus(0.32, 0.025, { rx: Math.PI / 2, c: 0xffb8dc, g: 2 }); },
};
const POWER_MESH = (c) => (k) => { k.ball(0.3, { c, g: 1.6, seg: 14 }); k.torus(0.44, 0.04, { rx: Math.PI / 2, c, g: 2.4 }).torus(0.44, 0.04, { c, g: 2.4 }); };
const KEY_MESH = (c) => (k) => { k.box(0.62, 0.4, 0.05, { b: 0.02, c, g: 0.9 }); k.box(0.2, 0.22, 0.07, { b: 0.01, x: -0.16, c: 0xf0ece0 }); k.box(0.24, 0.05, 0.07, { b: 0, x: 0.14, y: 0.06, c: 0x101418 }).box(0.24, 0.05, 0.07, { b: 0, x: 0.14, y: -0.05, c: 0x101418 }); };
const PAL = {
    sentry: (k) => { for (let i = 0; i < 3; i++) { const a = i * 2.09; k.limb([0, 0.5, 0], [Math.cos(a) * 0.5, 0, Math.sin(a) * 0.5], 0.06, 0.04, { c: G2 }); } k.box(0.6, 0.35, 0.4, { y: 0.72, c: OR }); k.cyl(0.07, 0.07, 0.6, { x: 0.5, y: 0.74, rz: Math.PI / 2, c: G3 }); k.ball(0.07, { x: 0.2, y: 0.94, c: 0x7dffb0, g: 2.5 }); },
    mine: (k) => { k.cyl(0.32, 0.4, 0.16, { y: 0.1, seg: 8, c: G2 }); k.ball(0.11, { y: 0.2, c: 0xff4030, g: 3 }); },
    decoy: (k) => { k.box(0.5, 0.6, 0.4, { b: 0.12, seg: 2, y: 0.5, c: 0xf0c040 }); k.box(0.4, 0.3, 0.36, { b: 0.1, y: 1, c: CR }); for (const s of [-1, 1]) k.ball(0.06, { x: 0.19, y: 1.02, z: s * 0.09, c: 0x50e0ff, g: 2.5 }).limb([0, 0.7, s * 0.26], [0.2, 1.1, s * 0.5], 0.05, 0.04, { c: G2 }); k.cyl(0.03, 0.03, 0.3, { y: 1.3, c: G3 }); k.ball(0.08, { y: 1.46, c: 0xff5030, g: 3 }); },
    pet: (k) => { k.ball(0.27, { x: -0.15, y: 0.36, sx: 1.3, sy: 0.75, c: 0x4a6a58 }); k.ball(0.2, { x: 0.25, y: 0.4, c: 0x5a8068 }); for (const s of [-1, 1]) { k.ball(0.075, { x: 0.4, y: 0.47, z: s * 0.09, c: 0x9fffc0, g: 2 }); for (let i = 0; i < 3; i++) k.limb([0.1 - i * 0.2, 0.35, s * 0.15], [0.15 - i * 0.25, 0, s * 0.45], 0.05, 0.02, { c: 0x35503f }); } },
};
const FACE = { oda: 0, quill: 0, rivet: Math.PI / 2, varga: -Math.PI / 2 };

export class Props {
    constructor(scene, G, low) {
        this.G = G; this.low = low; this.group = new THREE.Group(); scene.add(this.group); this.scene = scene; this.o = new THREE.Object3D(); this.sig = ''; this.sets = {}; this.mat = paint({ roughness: 0.5 }, { wear: 0.35 }); this.disp = [this.mat]; this.c = new THREE.Color();
        const by = {}; for (const o of G.L.objs) { const k = o.k === 'liftup' ? 'lift' : o.k; (by[k] ||= []).push(o); } this.by = by;
        for (const k in by) if (PROP[k]) for (const u of [0, 1]) this.sets[k + u] = this.inst((kit) => PROP[k](kit, u), by[k].length);
        // crates and the red ones that go off: real textures
        const box = this.disp[this.disp.push(new THREE.BoxGeometry(1, 1, 1)) - 1];
        for (const [k, i] of [['crate', 0], ['barrel', 1]]) if (by[k]) {
            const t = tex('crates', { repeat: false }); t.repeat.set(0.25, 1); t.offset.set(i * 0.25, 0); const m = patch(new THREE.MeshStandardMaterial({ map: t, roughness: 0.65, metalness: 0.2 }), i ? { frag: 'outgoingLight += vec3(1.0, 0.14, 0.05) * (0.1 + 0.1 * sin(uTime * 3.0)) * step(0.4, diffuseColor.r);' } : {});
            const q = new THREE.InstancedMesh(box, m, by[k].length); q.castShadow = q.receiveShadow = !low; q.frustumCulled = false; this.group.add(q); this.sets[k + 0] = q; this.disp.push(m, t);
        }
        for (const o of by.npc || []) { const m = this.single(PERSON[o.who]); m.position.set(o.x, 0, o.y); m.rotation.y = FACE[o.who]; m.scale.setScalar(1.15); (this.people ||= []).push(m); }
        this.guns = new Map(); this.crew = [];
        // drops
        this.dk = {}; for (const k in DROP) this.dk[k] = this.inst(DROP[k], k === 'scrip' ? 260 : 40);
        for (const k in POWERUPS) this.dk['p' + k] = this.inst(POWER_MESH(POWERUPS[k].color), 6);
        for (const k of [1, 2, 3, 4]) this.dk['k' + k] = this.inst(KEY_MESH(LOCK_COL[k]), 3);
        for (const k in PAL) this.dk['a' + k] = this.inst(PAL[k], 8);
        // salvage shows its own picture, standing up
        const n = 48, g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
        this.ip = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4); g.setAttribute('iP', this.ip); g.instanceCount = 0;
        const t1 = tex('items1', { repeat: false }), t2 = tex('items2', { repeat: false });
        const im = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { ...U, t1: { value: t1 }, t2: { value: t2 } }, vertexShader: 'attribute vec4 iP; varying vec2 vU; varying float vI; void main(){ vU = position.xy + 0.5; vI = iP.w; vec4 mv = viewMatrix * vec4(iP.xyz, 1.0); mv.xy += position.xy * 1.15; mv.z += 0.8; gl_Position = projectionMatrix * mv; }', fragmentShader: 'uniform sampler2D t1, t2; varying vec2 vU; varying float vI; void main(){ float i = mod(vI, 16.0); vec2 c = vec2(mod(i, 4.0), 3.0 - floor(i / 4.0)); vec2 u = (c + vU) / 4.0; vec4 q = vI < 15.5 ? texture2D(t1, u) : texture2D(t2, u); float d = length(vU - 0.5) * 2.0; vec4 b = vec4(0.62, 0.42, 1.0, 0.42 * (1.0 - smoothstep(0.75, 1.0, d))); vec3 col = mix(b.rgb * 0.35, q.rgb * 1.15, q.a); float a = max(q.a, b.a); if (a < 0.02) discard; gl_FragColor = vec4(col, a); }' });
        this.items = new THREE.Mesh(g, im); this.items.frustumCulled = false; this.items.renderOrder = 6; this.group.add(this.items); this.disp.push(g, im, t1, t2);
        // shafts of light over what matters
        const bg = new THREE.InstancedBufferGeometry(); bg.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, 0, 0, 0.5, 0, 0, 0.5, 1, 0, -0.5, 1, 0], 3)); bg.setIndex([0, 1, 2, 0, 2, 3]); this.bp = new THREE.InstancedBufferAttribute(new Float32Array(64 * 4), 4); this.bc = new THREE.InstancedBufferAttribute(new Float32Array(64 * 4), 4); bg.setAttribute('iP', this.bp); bg.setAttribute('iC', this.bc); bg.instanceCount = 0;
        const bm = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: U, vertexShader: 'attribute vec4 iP, iC; varying vec2 vU; varying vec4 vC; void main(){ vU = position.xy; vC = iC; vec4 mv = viewMatrix * vec4(iP.x, iP.y + position.y * iC.a, iP.z, 1.0); mv.x += position.x * iP.w; gl_Position = projectionMatrix * mv; }', fragmentShader: 'uniform float uTime; varying vec2 vU; varying vec4 vC; void main(){ float x = 1.0 - abs(vU.x) * 2.0; float a = x * x * (1.0 - vU.y) * (1.0 - vU.y); gl_FragColor = vec4(vC.rgb * a * (0.5 + 0.1 * sin(uTime * 3.0)), a); }' });
        this.beams = new THREE.Mesh(bg, bm); this.beams.frustumCulled = false; this.beams.renderOrder = 5; this.group.add(this.beams); this.disp.push(bg, bm);
    }
    inst(f, n) { const k = new Kit(); f(k); const g = k.geometry(), m = new THREE.InstancedMesh(g, this.mat, Math.max(1, n)); m.count = 0; m.castShadow = m.receiveShadow = !this.low; m.frustumCulled = false; this.group.add(m); this.disp.push(g, m); return m; }
    single(f) { const k = new Kit(); f(k); const g = k.geometry(), m = new THREE.Mesh(g, this.mat); m.castShadow = m.receiveShadow = !this.low; this.group.add(m); this.disp.push(g); return m; }
    put(mesh, i, x, y, z, ry, s = 1, sy = s) { const o = this.o; o.position.set(x, y, z); o.rotation.set(0, ry, 0); o.scale.set(s, sy, s); o.updateMatrix(); mesh.setMatrixAt(i, o.matrix); }

    refresh(G) {
        const n = {}; for (const k in this.sets) n[k] = 0;
        for (const k in this.by) for (const o of this.by[k]) {
            if (o.dead || (o.k === 'key')) continue; const key = k + (o.used && this.sets[k + 1] ? 1 : 0), m = this.sets[key]; if (!m) continue; const h = hash3(o.id, G.L.deck, 7), i = n[key]++;
            if (k === 'crate') { const s = 0.92 + h * 0.18; this.put(m, i, o.x, s / 2, o.y, (h - 0.5) * 0.7 + (h > 0.5 ? Math.PI / 2 : 0), s); } else if (k === 'barrel') this.put(m, i, o.x, 0.41, o.y, (h - 0.5) * 0.9, 0.82);
            else this.put(m, i, o.x, 0, o.y, this.facing(G, o));
        }
        for (const k in this.sets) { const m = this.sets[k]; m.count = n[k]; m.visible = n[k] > 0; m.instanceMatrix.needsUpdate = true; }
    }
    facing(G, o) {
        if (!['locker', 'footlocker', 'log', 'chest'].includes(o.k)) return 0;
        const L = G.L, w = (x, y) => { const t = L.tile[(y | 0) * L.W + (x | 0)]; return t === 2 || t === 4 || t === 0; };
        return w(o.x, o.y - 1) ? 0 : w(o.x - 1, o.y) ? Math.PI / 2 : w(o.x + 1, o.y) ? -Math.PI / 2 : w(o.x, o.y + 1) ? Math.PI : 0;
    }
    update(dt, time, G) {
        let d = 0, u = 0; for (const o of G.L.objs) { if (o.dead) d++; if (o.used) u++; } const sig = `${d}/${u}`; if (sig !== this.sig) { this.sig = sig; this.refresh(G); }
        for (const o of this.by.gun || []) { let q = this.guns.get(o.id); const key = o.used || !o.g ? '' : `${o.g.id}${o.g.dmg}${o.g.sig}`; if (!q) this.guns.set(o.id, (q = { key: '', m: null })); if (q.key !== key) { q.key = key; if (q.m) { this.group.remove(q.m); q.m = null; } if (key) q.m = this.single((k) => GUNS[o.g.id](k, o.g)); } if (q.m) { q.m.position.set(o.x, 1.35 + Math.sin(time * 2) * 0.08, o.y); q.m.rotation.y = time * 0.9; q.m.scale.setScalar(1.15); } }
        (this.people || []).forEach((m, i) => { m.position.y = Math.abs(Math.sin(time * 1.6 + i)) * 0.02; m.scale.y = 1.15 + Math.sin(time * 1.9 + i * 2) * 0.012; });
        for (const c of this.crew) { c.t += dt; if (c.t > 1.4) { c.m.visible = c.t < 2.6; c.m.position.y = 0; } c.m.rotation.y = Math.sin(c.t * 9) * 0.3; c.m.position.y = Math.abs(Math.sin(c.t * 9)) * 0.18; }
        // drops, and what fights for you
        const n = {}; for (const k in this.dk) n[k] = 0; let ni = 0, nb = 0; const beam = (x, z, w, h, c, y = 0) => { if (nb >= 64) return; this.bp.setXYZW(nb, x, y, z, w); this.c.set(c); this.bc.setXYZW(nb++, this.c.r, this.c.g, this.c.b, h); };
        for (const q of G.drops) {
            const pop = q.t >= 0 && q.t < 0.35 ? Math.sin(q.t / 0.35 * Math.PI) * 0.9 : 0, y = 0.55 + pop + Math.sin(time * 3 + q.i) * 0.08;
            if (q.k === 'item') { if (ni < 48) this.ip.setXYZW(ni++, q.x, y + 0.25, q.y, ITEMS[q.id].icon); beam(q.x, q.y, 0.9, 3, 0x9a6aff); continue; }
            const k = q.k === 'power' ? 'p' + q.id : q.k === 'key' ? 'k' + q.key : q.k, m = this.dk[k]; if (!m || n[k] >= m.instanceMatrix.count) continue;
            this.put(m, n[k]++, q.x, q.k === 'scrip' ? 0.35 + pop : y, q.y, time * 2.2 + q.i, q.k === 'scrip' ? 0.85 + Math.min(0.6, q.n * 0.03) : 1.1);
            if (q.k === 'power') beam(q.x, q.y, 1.2, 4, POWERUPS[q.id].color); else if (q.k === 'key') beam(q.x, q.y, 1.1, 4.5, LOCK_COL[q.key]); else if (q.k === 'core') beam(q.x, q.y, 0.7, 3, 0xff5aa8);
        }
        for (const o of this.by.key || []) if (!o.used && !o.dead && G.seen[o.room]) { const k = 'k' + o.key, m = this.dk[k]; if (m && n[k] < 3) this.put(m, n[k]++, o.x, 0.95 + Math.sin(time * 2.4) * 0.1, o.y, time * 1.6, 1.3); beam(o.x, o.y, 1.3, 5, LOCK_COL[o.key]); }
        for (const p of G.pals) { const k = 'a' + p.k, m = this.dk[k]; if (m && n[k] < 8) this.put(m, n[k]++, p.x, p.k === 'decoy' ? Math.abs(Math.sin(time * 9)) * 0.12 : 0, p.y, -(p.a || 0) + (p.k === 'decoy' ? Math.sin(time * 7) * 0.7 : 0), p.t < 0.3 ? p.t / 0.3 : 1); }
        for (const k in this.dk) { const m = this.dk[k]; m.count = n[k]; m.visible = n[k] > 0; if (n[k]) m.instanceMatrix.needsUpdate = true; }
        // the job, the lift, a gun on its stand
        for (const o of G.L.objs) if (!o.dead && !o.used && G.seen[o.room]) { if (o.job && ['gen', 'pod', 'archive', 'fuel', 'socket', 'beacon'].includes(o.k)) beam(o.x, o.y, o.k === 'fuel' ? 1 : 1.8, 6, o.k === 'fuel' ? 0x7dffb0 : 0xffc060); else if (o.k === 'gun') beam(o.x, o.y, 1, 3.4, 0xffa850); else if (o.k === 'lift' && (G.live || G.phase === 'topside')) beam(o.x, o.y, 3, 7, 0x8fffe0); else if (o.k === 'chest' && o.tier === 3) beam(o.x, o.y, 1.4, 5, 0xffd040); }
        for (const f of G.foes) if (f.alpha && !f.dead) beam(f.x, f.y, 1.8, 7, 0xffa020); else if (f.k === 'nest' && f.job && G.seen[f.room]) beam(f.x, f.y, 1.8, 6, 0xff5070);
        this.ip.needsUpdate = this.bp.needsUpdate = this.bc.needsUpdate = true; this.items.geometry.instanceCount = ni; this.items.visible = ni > 0; this.beams.geometry.instanceCount = nb; this.beams.visible = nb > 0;
    }
    rescued(x, y) { const m = this.single(PERSON.crew); m.position.set(x, 0, y + 1.1); this.crew.push({ m, t: 0 }); }
    dispose() { this.scene.remove(this.group); for (const d of this.disp) d.dispose?.(); }
}

// The gadgets that stand on the board: pop bumpers, spinners, kickout holes, magnets and drop targets.
import { THREE, X, Y, plastic, chrome, gold, rubber, lampMat, put, post, group, slab, poly, box, paint, planeG, sphereG, torusG, cylG, HUES } from './kit.js';
import { cx, ry } from '../sim/board.js';
/** Bright steel: in a dark room plain chrome looks black. */
const STEEL = () => new THREE.MeshStandardMaterial({ color: 0xf4f8ff, metalness: 0.62, roughness: 0.18, emissive: 0xb8c4dc, emissiveIntensity: 0.4 });

let bull; const bullTex = () => (bull ??= paint(128, 128, (g) => { g.fillStyle = '#fff4e0'; g.fillRect(0, 0, 128, 128); for (const [r, c] of [[52, '#ff2340'], [37, '#fff4e0'], [22, '#ff2340'], [8, '#fff4e0']]) { g.fillStyle = c; g.beginPath(); g.arc(64, 64, r, 0, 7); g.fill(); } }));
let strip; const stripTex = () => (strip ??= paint(64, 64, (g) => { g.fillStyle = '#ffe23a'; g.fillRect(0, 0, 64, 64); g.fillStyle = '#ff2a7a'; for (let i = -1; i < 3; i++) { g.beginPath(); g.moveTo(i * 32, 64); g.lineTo(i * 32 + 16, 64); g.lineTo(i * 32 + 48, 0); g.lineTo(i * 32 + 32, 0); g.fill(); } }));

const BUILD = {
    B(g, o, hues) {
        o.M = lampMat(hues[0]); post(g, 0xfff4e8, [0, 0, 0.06], 0.46, 0.12); o.ring = put(g, torusG(0.13), chrome(), [0, 0, 0.42], [0.42, 0.42, 0.5]); o.ring.castShadow = true; put(g, cylG(), plastic(0xfff8f0), [0, 0, 0.3], [0.27, 0.45, 0.3], [Math.PI / 2, 0, 0]);
        o.cap = group(g, [0, 0, 0.62]); put(o.cap, cylG(), o.M, [0, 0, 0], [0.43, 0.13, 0.43], [Math.PI / 2, 0, 0]).castShadow = true; put(o.cap, slab(poly(5, 0.33, 0.25, Math.PI / 2, 0.45), 0.04, 0.02, 1), plastic(0xffffff, { glow: 0.25 }), [0, 0, 0.06]); post(o.cap, gold(), [0, 0, 0.12], 0.07, 0.08);
    },
    S(g, o) {
        put(g, new THREE.CircleGeometry(0.44, 28), plastic(0x1a1430), [0, 0, 0.03]); for (const s of [-1, 1]) post(g, gold(), [s * 0.42, 0, 0.28], 0.055, 0.56); put(g, cylG(8), chrome(), [0, 0, 0.42], [0.025, 0.84, 0.025], [0, 0, Math.PI / 2]);
        o.fan = group(g, [0, 0, 0.42]); const m = new THREE.MeshStandardMaterial({ map: stripTex(), roughness: 0.35, emissive: 0xffffff, emissiveMap: stripTex(), emissiveIntensity: 0.18 }); put(o.fan, slab(box(0.66, 0.56, 0.07), 0.03, 0.015, 1), plastic(0xff2a7a), [0, 0, -0.03]); put(o.fan, planeG(), m, [0, 0, 0.022], [0.58, 0.48, 1]); put(o.fan, planeG(), m, [0, 0, -0.05], [0.58, 0.48, 1], [Math.PI, 0, 0]);
    },
    H(g, o, hues) {
        put(g, new THREE.CircleGeometry(0.36, 28), new THREE.MeshBasicMaterial({ color: 0x040308 }), [0, 0, 0.07]); put(g, torusG(0.12), chrome(), [0, 0, 0.09], [0.4, 0.4, 0.6]).castShadow = true; o.M = lampMat(hues[1]); for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283; put(g, sphereG(), o.M, [Math.cos(a) * 0.45, Math.sin(a) * 0.45, 0.07], 0.05); } o.ball = put(g, sphereG(), STEEL(), [0, 0, 0.12], 0.25);
    },
    M(g, o) {
        put(g, cylG(), plastic(0x2a2438), [0, 0, 0.08], [0.44, 0.16, 0.44], [Math.PI / 2, 0, 0]); for (let i = 0; i < 4; i++) put(g, torusG(0.12), plastic(0xd07a3a, { metal: 0.9, rough: 0.3 }), [0, 0, 0.18 + i * 0.08], [0.28, 0.28, 0.4]); o.core = put(g, cylG(), chrome(), [0, 0, 0.36], [0.2, 0.5, 0.2], [Math.PI / 2, 0, 0]); o.core.castShadow = true;
        o.leds = Array.from({ length: 4 }, (_, i) => { const a = Math.PI / 4 + i * Math.PI / 2, m = lampMat(0x3ae0ff); put(g, sphereG(), m, [Math.cos(a) * 0.38, Math.sin(a) * 0.38, 0.19], 0.075); return m; });
    },
    D(g, o, hues) { put(g, slab(box(0.9, 0.3, 0.08), 0.03, 0.03, 1), plastic(0x120e1c), [0, 0, 0.02]); o.block = group(g, [0, 0, 0.05]); put(o.block, slab(box(0.74, 0.74, 0.12), 0.34, 0.05), plastic(hues[0])).castShadow = true; put(o.block, new THREE.CircleGeometry(0.31, 28), new THREE.MeshStandardMaterial({ map: bullTex(), roughness: 0.4 }), [0, 0, 0.40]); o.back = put(g, slab(box(0.86, 0.86, 0.12), 0.02, 0.02, 1), lampMat(hues[1]), [0, 0, 0.01]); o.M = lampMat(hues[1]); o.arrow = put(g, slab(poly(3, 0.16, 0.2, 0), 0.03, 0.02, 1), o.M, [0, 0, 0.08]); },
};
BUILD.E = (g, o, hues) => BUILD.D(g, o, [hues[1], hues[2] ?? hues[0]]);

export class Gadgets {
    constructor(scene) { this.root = group(scene); this.at = {}; }
    lay(G, hues) { this.root.clear(); this.at = {}; for (const q of G.gads) { const g = group(this.root, [X(cx(q.i) + 0.5), Y(ry(q.i) + 0.5), 0]), o = { q, g, k: q.k, hit: 0, spin: 0, v: 0, n: q.n, down: q.n ? 1 : 0 }; BUILD[q.k](g, o, hues); this.at[q.i] = o; } }
    /** The view tells a gadget what it has shown happening to it; the sim may already be further on. */
    hit(i, n) { const o = this.at[i]; if (!o) return; o.hit = 1; if (n !== undefined) o.n = n; if (o.k === 'S') o.v += 26; }
    update(dt, time) {
        for (const i in this.at) {
            const o = this.at[i]; o.hit = Math.max(0, o.hit - dt * 3.6); const h = o.hit;
            if (o.k === 'B') { o.ring.position.z = 0.42 - 0.26 * Math.sin(Math.min(1, h * 1.4) * Math.PI); o.cap.scale.setScalar(1 + h * 0.22); o.M.emissiveIntensity = 0.18 + h * 1.7 + 0.08 * Math.sin(time * 3 + +i); }
            else if (o.k === 'S') { o.v *= Math.exp(-dt * 1.7); o.spin += o.v * dt; if (Math.abs(o.v) < 0.7) o.spin += (Math.round(o.spin / Math.PI) * Math.PI - o.spin) * Math.min(1, dt * 6); o.fan.rotation.x = o.spin; const v = Math.abs(o.v); o.blur ??= (() => { const b = put(o.g, planeG(), new THREE.MeshBasicMaterial({ color: 0xffd23a, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }), [0, 0, 0.5], [0.66, 0.8, 1]); return b; })(); o.blur.material.opacity = Math.min(0.55, v * 0.016); o.fast = v; }
            else if (o.k === 'H') { o.ball.visible = !!o.n || h > 0; o.ball.position.z = o.n ? 0.12 : 0.12 + Math.sin(h * 3.14) * 1.6; if (o.n) o.g.position.x += (Math.sin(time * 40) * 0.012); o.M.emissiveIntensity = o.n ? 0.9 + 0.6 * Math.sin(time * 9) : 0.15 + h * 2; }
            else if (o.k === 'M') { const r = o.n >= 4; o.leds.forEach((m, k) => { m.emissiveIntensity = o.n > k ? (r ? 1.1 + 0.8 * Math.sin(time * 9) : 1) : 0.03; }); o.core.scale.y = 0.5 + (r ? 0.08 * Math.sin(time * 9) : 0) + h * 0.2; }
            else { o.down += ((o.n ? 1 : 0) - o.down) * Math.min(1, dt * 16); o.block.scale.z = Math.max(0.03, 1 - o.down); o.block.scale.x = o.block.scale.y = 1 - o.down * 0.12; o.block.visible = o.down < 0.96; o.M.emissiveIntensity = 0.6 + 0.6 * Math.sin(time * 5) + h; o.arrow.visible = !o.block.visible; o.block.rotation.x = -o.down * 0.9; o.back.material.emissiveIntensity = o.n ? 0.75 + 0.35 * Math.sin(time * 4 + +i) + h * 2 : 0.04; }
        }
    }
}

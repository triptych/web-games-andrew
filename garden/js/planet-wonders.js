// The one great thing on every world the transporter finds: a ring of listening
// stones, the bones of something enormous, a stone arch, somebody else's probe,
// a split geode, a hill-city with its lamps lit, a geyser, a spiral shell or a
// flock of floating stones. Tall enough to see from the beacon, out at the end
// of a walk, and (with the animals) what a survey of the world is made of.
//
// Built from primitives and merged by material, so each costs a handful of draws.

import * as THREE from 'three';
import { at, merge, lumpy, tube } from './planet-life.js';
import { glowSprite } from './textures.js';
import { TAU, lerp, smoothstep } from './util.js';

const WONDERS = {
    ring: {
        names: ['The Listening Ring', 'The Nine Patient Stones', 'The Humming Circle'],
        desc: 'Nine tall stones in a ring, each with one bright line cut down it. Stand in the middle and they hum, very softly, in tune.',
        build(r) {
            const rock = [], glow = [], cols = [];
            for (let i = 0; i < 9; i++) {
                const a = (i / 9) * TAU + 0.2, h = r.range(4.5, 7.5), x = Math.sin(a) * 4.6, z = Math.cos(a) * 4.6, lean = r.range(-0.05, 0.05);
                rock.push(at(new THREE.CylinderGeometry(0.55, 0.8, h + 1, 5), x, h / 2 - 0.5, z, lean, a + 0.3, lean));
                glow.push(at(new THREE.BoxGeometry(0.1, h * 0.62, 0.1), x - Math.sin(a) * 0.62, h * 0.48, z - Math.cos(a) * 0.62, lean, a, lean));
                cols.push({ x, z, r: 0.85 });
            }
            rock.push(at(lumpy(1, 4.1, 1, 0.35, 0.2), 0, 0.1, 0));
            return { rock, glow, cols, r: 5.5 };
        },
    },
    bones: {
        names: ['The Long Sleeper', 'Old Grandmother', 'The Great Ribs'],
        desc: 'The bones of something longer than the Comet, half sunk in the ground. Small things have been nesting in the ribs for a thousand years.',
        build(r) {
            const bone = [], cols = [], n = 8;
            const spine = [];
            for (let i = 0; i <= n + 3; i++) spine.push([Math.sin(i * 0.35) * 0.8, 4.6 - Math.abs(i - 4) * 0.42, -6 + i * 1.5]);
            bone.push(tube(spine, 0.34, 0.12, 36, 7));
            for (let i = 0; i < n; i++) {
                const [sx, sy, sz] = spine[i + 1], w = 2.9 - Math.abs(i - 3) * 0.32;
                for (const s of [-1, 1]) {
                    if (r() < 0.1) continue;
                    bone.push(tube([[sx, sy, sz], [sx + s * w, sy * 0.8, sz + 0.2], [sx + s * w * 1.05, sy * 0.35, sz + 0.5], [sx + s * w * 0.75, -0.5, sz + 0.7]], 0.22, 0.1, 14, 6));
                    cols.push({ x: sx + s * w * 0.95, z: sz + 0.5, r: 0.3 });
                }
            }
            // the skull, chin on the ground
            bone.push(at(lumpy(1.5, 3.3, 2, 0.75, 0.12), spine[0][0], 1.5, -8, 0.25, 0, 0, 0.9, 1, 1.25));
            bone.push(at(new THREE.ConeGeometry(0.28, 2.2, 6), spine[0][0] - 0.8, 2.9, -7.6, 0.7, 0, 0.35), at(new THREE.ConeGeometry(0.28, 2.2, 6), spine[0][0] + 0.8, 2.9, -7.6, 0.7, 0, -0.35));
            const dark = [-1, 1].map((s) => at(new THREE.SphereGeometry(0.34, 9, 7), spine[0][0] + s * 0.72, 1.75, -9.15));
            cols.push({ x: spine[0][0], z: -8, r: 1.9 });
            return { bone, dark, cols, r: 6, turn: Math.PI };   // (face to the beacon)
        },
    },
    arch: {
        names: ['The Keyhole', 'The Open Door', 'The Wind’s Gate'],
        desc: 'The wind took ten thousand years over this arch. Somebody, much later, has hung one small lamp at the top of it.',
        build(r) {
            const pts = [];
            for (let i = 0; i <= 8; i++) {
                const a = Math.PI * (i / 8);
                pts.push([Math.cos(a) * (4.4 + r.range(-0.3, 0.3)), Math.sin(a) * 7.2 - 0.6, r.range(-0.4, 0.4)]);
            }
            const rock = [tube(pts, 1.45, 1.05, 24, 7), at(lumpy(2.1, 1.3, 1, 0.7, 0.3), 4.6, 0.2, 0.2), at(lumpy(1.8, 6.3, 1, 0.7, 0.3), -4.5, 0.2, -0.3)];
            const glow = [at(new THREE.OctahedronGeometry(0.34, 0), pts[4][0], 4.4, pts[4][2])];
            const dark = [at(new THREE.CylinderGeometry(0.02, 0.02, 1.2, 4), pts[4][0], 5.2, pts[4][2])];
            return { rock, glow, dark, cols: [{ x: 4.6, z: 0.1, r: 2 }, { x: -4.5, z: -0.2, r: 1.8 }], r: 5 };
        },
    },
    probe: {
        names: ['Somebody Else’s Probe', 'The Lost Surveyor', 'Visitor 2'],
        desc: 'Not one of ours. It landed on three legs a very long time ago, and its dish still turns to follow a star.',
        build() {
            const metal = [at(new THREE.SphereGeometry(1.3, 18, 12), 0, 3.1, 0), at(new THREE.TorusGeometry(1.36, 0.1, 6, 28), 0, 3.1, 0, Math.PI / 2)];
            const cols = [];
            for (let i = 0; i < 3; i++) {
                const a = (i / 3) * TAU;
                metal.push(tube([[Math.sin(a) * 0.9, 2.6, Math.cos(a) * 0.9], [Math.sin(a) * 2.1, 1.9, Math.cos(a) * 2.1], [Math.sin(a) * 2.7, -0.1, Math.cos(a) * 2.7]], 0.12, 0.1, 10, 6));
                metal.push(at(new THREE.CylinderGeometry(0.5, 0.6, 0.12, 12), Math.sin(a) * 2.7, 0.06, Math.cos(a) * 2.7));
                cols.push({ x: Math.sin(a) * 2.6, z: Math.cos(a) * 2.6, r: 0.4 });
            }
            metal.push(at(new THREE.CylinderGeometry(0.07, 0.07, 1.6, 6), 0, 4.9, 0));
            const glow = [at(new THREE.SphereGeometry(0.42, 14, 10), 0, 3.0, 1.05), at(new THREE.SphereGeometry(0.12, 8, 6), 0.9, 3.9, 0.5)];
            // the dish: its own part, so that it can turn
            const dish = [at(new THREE.SphereGeometry(1.7, 20, 8, 0, TAU, 0, 0.9), 0, -1.35, 0, 0), at(new THREE.CylinderGeometry(0.03, 0.03, 1.5, 5), 0, -0.4, 0)].map((g) => g.rotateX(-0.9 + Math.PI));
            return { metal, glow, dish, dishAt: [0, 5.7, 0], cols, r: 3.4 };
        },
    },
    geode: {
        names: ['The Broken Egg', 'The Split Lantern', 'The Geode'],
        desc: 'A stone the size of a house, cracked open, and lit from the inside. The crystals ring if you tap them.',
        build(r) {
            const shell = [at(new THREE.SphereGeometry(3.6, 14, 9, 0, Math.PI * 1.25, 0.12, 2.2), 0, 1.7, 0, 0, Math.PI * 0.2, 0)];
            const rock = [at(lumpy(1, 2.2, 1, 0.6, 0.3), 3.6, 0.1, 2.6), at(lumpy(0.7, 5.2, 1, 0.6, 0.3), -3.2, 0.1, 3.4)];
            const glow = [];
            for (let i = 0; i < 26; i++) {
                // growing inward from the shell, away from the open side (+z, seen from the walk up)
                const a = Math.PI + r.range(-1.35, 1.35), e = r.range(-0.35, 0.85), l = r.range(0.8, 1.9);
                const d = new THREE.Vector3(Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e));
                const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().negate());
                const g = new THREE.ConeGeometry(0.26, l, 5).translate(0, l / 2, 0);
                g.applyQuaternion(q).translate(d.x * 3.45, 1.7 + d.y * 3.45, d.z * 3.45);
                glow.push(g);
            }
            return { shell, rock, glow, cols: [{ x: 0, z: -2.6, r: 1.6 }, { x: 2.6, z: -1, r: 1.3 }, { x: -2.6, z: -1, r: 1.3 }, { x: 3.6, z: 2.6, r: 0.9 }, { x: -3.2, z: 3.4, r: 0.7 }], r: 4 };
        },
    },
    city: {
        names: ['The Little City', 'Thimble Town', 'The Lamplit Hive'],
        desc: 'Towers no taller than a tree, with a hundred lit windows the size of your thumb. Whoever lives there has drawn the curtains and is waiting for you to go.',
        build(r) {
            const rock = [], glow = [], cols = [];
            for (let i = 0; i < 7; i++) {
                const a = i ? (i / 6) * TAU : 0, d = i ? r.range(1.9, 2.6) : 0, x = Math.sin(a) * d, z = Math.cos(a) * d;
                const h = i ? r.range(2.4, 5) : 8, w = i ? r.range(0.7, 1) : 1.3;
                rock.push(at(new THREE.LatheGeometry([[w, -0.4], [w * 1.05, h * 0.2], [w * 0.7, h * 0.55], [w * 0.78, h * 0.62], [w * 0.4, h * 0.88], [0.02, h]].map(([px, py]) => new THREE.Vector2(px, py)), 10), x, 0, z));
                for (let k = 0; k < (i ? 9 : 22); k++) {
                    const u = r.range(0.1, 0.8), b = r() * TAU, ww = w * (u < 0.2 ? 1.05 : u < 0.55 ? lerp(1.05, 0.7, (u - 0.2) / 0.35) : u < 0.62 ? 0.8 : lerp(0.78, 0.4, (u - 0.62) / 0.26));
                    glow.push(at(new THREE.BoxGeometry(0.13, 0.2, 0.12), x + Math.sin(b) * ww, h * u, z + Math.cos(b) * ww, 0, b));
                }
                cols.push({ x, z, r: w * 1.1 });
            }
            return { rock, glow, cols, r: 3.6 };
        },
    },
    geyser: {
        names: ['Old Punctual', 'The Kettle', 'The Sighing Spring'],
        desc: 'It grumbles, it gathers itself, and every dozen seconds up it goes. You could set a watch by it, if watches worked here.',
        build(r) {
            const rock = [], glow = [];
            for (let k = 0; k < 4; k++) {
                const w = 3.6 - k * 0.75;
                rock.push(at(new THREE.CylinderGeometry(w, w + 0.45, 0.5, 14), r.range(-0.15, 0.15), k * 0.42 + 0.05, r.range(-0.15, 0.15), 0, k));
                glow.push(at(new THREE.TorusGeometry(w - 0.12, 0.05, 4, 28), 0, k * 0.42 + 0.31, 0, Math.PI / 2));
            }
            return { rock, glow, plume: 1.9, cols: [{ x: 0, z: 0, r: 3.7 }], r: 4.2 };
        },
    },
    shell: {
        names: ['The Singing Shell', 'The Empty House', 'The Spiral Stair'],
        desc: 'A shell as tall as a house, and nobody home. Put your helmet to it and you can hear the sea at the foot of the garden.',
        build() {
            const pts = [];
            for (let i = 0; i <= 40; i++) {
                const u = i / 40, a = u * TAU * 2.6, d = 2.5 * (1 - u * 0.94);
                pts.push([Math.cos(a) * d, 0.7 + u * 5.6, Math.sin(a) * d]);
            }
            const bone = [tube(pts, 1.75, 0.12, 90, 9)];
            const glow = [];
            for (let i = 2; i < 38; i += 3) {
                const u = i / 40, rad = lerp(1.75, 0.12, u), a = u * TAU * 2.6;
                glow.push(at(new THREE.SphereGeometry(0.16 * (1 - u * 0.5), 7, 5), pts[i][0] + Math.cos(a) * rad * 0.97, pts[i][1], pts[i][2] + Math.sin(a) * rad * 0.97));
            }
            const dark = [at(new THREE.CircleGeometry(1.5, 18), pts[0][0], pts[0][1], pts[0][2] - 0.04, 0, Math.PI)];
            return { bone, glow, dark, cols: [{ x: 0, z: 0, r: 3.6 }], r: 4.4, turn: Math.PI };
        },
    },
    float: {
        names: ['The Unfallen Stones', 'The Waltz', 'The Slow Dance'],
        desc: 'Seven boulders that never got round to landing. They go round each other, a hand’s breadth from touching, and never do.',
        build(r) {
            const rock = [at(new THREE.CylinderGeometry(2.3, 2.9, 0.5, 9), 0, 0.05, 0)], glow = [at(new THREE.TorusGeometry(1.8, 0.09, 5, 32), 0, 0.33, 0, Math.PI / 2)], orbit = [];
            for (let i = 0; i < 7; i++) {
                const a = (i / 7) * TAU, d = i % 2 ? 1.5 : 2.8;
                orbit.push(at(lumpy(r.range(0.55, 1.15), i * 3.7, 1, 0.8, 0.3), Math.sin(a) * d, 2.6 + (i * 0.9) % 4.4, Math.cos(a) * d, i, i));
            }
            return { rock, glow, orbit, cols: [{ x: 0, z: 0, r: 2.7 }], r: 3.6 };
        },
    },
};
const BY_KIND = {
    verdant: ['ring', 'shell', 'city', 'arch'], desert: ['bones', 'arch', 'probe', 'city'], ice: ['bones', 'geyser', 'ring', 'probe'], ocean: ['shell', 'bones', 'arch', 'ring'],
    lava: ['geyser', 'float', 'bones', 'arch'], jungle: ['city', 'shell', 'ring', 'geode'], crystal: ['geode', 'float', 'ring'], moon: ['probe', 'float', 'geode'],
};

/** Build a world's wonder. `o` is { key, pal, night, still }. Returns { kind, name, desc, group, cols, r, wake(), update(dt, t) }. */
export function makeWonder(r, o) {
    const kind = r.pick(BY_KIND[o.key]);
    const W = WONDERS[kind], name = r.pick(W.names), parts = W.build(r);
    const group = new THREE.Group();
    const M = (color, more = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.9, flatShading: true, ...more });
    // stone a little apart from the ground's own, light on dark worlds and dark on light ones, so it stands out
    const stone = o.pal.rock.clone();
    const L = stone.getHSL({}).l;
    stone.offsetHSL(0, 0, o.key === 'moon' ? 0.25 : L < 0.3 ? 0.2 : 0);
    const glow = o.pal.glow.clone();
    const glowM = M(glow.clone().multiplyScalar(0.4), { emissive: glow, emissiveIntensity: 0.7, roughness: 0.4 });
    const mats = {
        rock: () => M(stone), orbit: () => M(stone), bone: () => M('#e8dfc8', { roughness: 0.75 }), metal: () => M('#b8bcc2', { roughness: 0.4, metalness: 0.45, flatShading: false }),
        dish: () => M('#d8b060', { roughness: 0.4, metalness: 0.5, side: THREE.DoubleSide, flatShading: false }), shell: () => M(stone, { side: THREE.DoubleSide }), dark: () => M('#241e1a'), glow: () => glowM,
    };
    const made = {};
    for (const role of Object.keys(mats)) {
        if (!parts[role]) continue;
        const m = new THREE.Mesh(merge(parts[role]), mats[role]());
        m.castShadow = role !== 'glow';
        m.receiveShadow = true;
        group.add(m);
        made[role] = m;
    }
    if (parts.dishAt) made.dish.position.set(...parts.dishAt);
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowSprite(), color: glow, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }));
    halo.scale.setScalar(14);
    halo.position.y = 3;
    group.add(halo);
    // the geyser's plume: droplets thrown up and falling back
    let plume = null;
    if (parts.plume) {
        const N = 170, pos = new Float32Array(N * 3), g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
        const m = new THREE.PointsMaterial({ map: glowSprite(), color: o.key === 'lava' ? 0xffa060 : 0xeaf6ff, size: 0.7, transparent: true, opacity: 0.7, depthWrite: false });
        const pts = new THREE.Points(g, m);
        pts.frustumCulled = false;
        group.add(pts);
        plume = { N, pos, g, m, pts, s: Array.from({ length: N }, () => [r(), r() * TAU, r.range(0.2, 1), r.range(0.7, 1)]) };
    }
    let woke = 0, want = 0;
    return {
        kind, name, desc: W.desc, group, turn: parts.turn ?? 0, r: parts.r, cols: parts.cols,
        wake: () => (want = 1),
        update(dt, t) {
            woke += (want - woke) * Math.min(1, dt * 1.5);
            glowM.emissiveIntensity = (o.night ? 1 : 0.7) + 0.15 * Math.sin(t * 1.4) + woke * 1.3;
            halo.material.opacity = (o.night ? 0.12 : 0.05) + woke * 0.14;
            if (made.dish) made.dish.rotation.y = t * 0.15;
            if (made.orbit) {
                made.orbit.rotation.y = t * (0.12 + woke * 0.12);
                made.orbit.position.y = Math.sin(t * 0.6) * 0.25;
            }
            if (plume) {
                // eleven seconds quiet, four seconds up
                const c = t % 15, on = smoothstep(11, 11.6, c) * (1 - smoothstep(14, 15, c));
                plume.pts.visible = c > 10.9;
                if (!plume.pts.visible) return;
                plume.m.opacity = 0.7 * on;
                for (let i = 0; i < plume.N; i++) {
                    const [ph, a, w, v] = plume.s[i], u = (ph + t * 0.55) % 1, d = u * 2.2 * w;
                    plume.pos[i * 3] = Math.sin(a) * d;
                    plume.pos[i * 3 + 1] = parts.plume + Math.sin(u * Math.PI * 0.92) * 9 * v * on;
                    plume.pos[i * 3 + 2] = Math.cos(a) * d;
                }
                plume.g.attributes.position.needsUpdate = true;
            }
        },
    };
}

/**
 * An air canister out of the hold, dropped wherever the transporter let go of it: green, with a
 * blinking light on top. Origin at its foot.
 */
export function makeCanister() {
    const g = new THREE.Group();
    g.add(new THREE.Mesh(merge([at(new THREE.CylinderGeometry(0.17, 0.17, 0.72, 14), 0, 0.4, 0), at(new THREE.SphereGeometry(0.17, 14, 6, 0, TAU, 0, Math.PI / 2), 0, 0.76, 0)]), new THREE.MeshStandardMaterial({ color: 0x3aa84a, roughness: 0.4, metalness: 0.2, emissive: 0x145a20, emissiveIntensity: 0.6 })));
    g.add(new THREE.Mesh(merge([at(new THREE.CylinderGeometry(0.05, 0.05, 0.16, 8), 0, 0.98, 0), at(new THREE.TorusGeometry(0.175, 0.025, 6, 18), 0, 0.22, 0, Math.PI / 2), at(new THREE.TorusGeometry(0.175, 0.025, 6, 18), 0, 0.64, 0, Math.PI / 2)]), new THREE.MeshStandardMaterial({ color: 0xe8ecf0, roughness: 0.4, metalness: 0.3 })));
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowSprite(), color: 0x6aff8a, transparent: true, opacity: 0.5, depthWrite: false, blending: THREE.AdditiveBlending }));
    halo.position.y = 1.15;
    halo.scale.setScalar(1.3);
    g.add(halo);
    g.rotation.z = 0.12;
    return { g, update: (t) => (halo.material.opacity = 0.25 + 0.6 * Math.max(0, Math.sin(t * 2.6))) };
}

// What the picking is for: the old lanternwood at the back of the cave is half
// asleep, and a stone bowl stands at its foot. It asks for five gifts, one
// after another, and each one wakes it a little more and gives the garden
// something back (a deeper can, a spring that lasts, moths, dripstones, and at
// the last its flowers). After that, every basket sends a lantern up to hang
// in the dome for good.

import * as THREE from 'three';
import { Acc, mat, paint } from './forest-kit.js';
import { ceilingAt, LAND, insideCave } from './grotto-cave.js';
import { C } from './grotto-kit.js';
import { clamp, damp, smoothstep, TAU } from './util.js';

const V3 = THREE.Vector3;

export const GIFTS = [
    { id: 'can', need: { glowcap: 2, lumen: 2 }, title: 'A Deeper Can', sub: 'Seven waterings to a filling', note: 'A root shifts, and your can is deeper than it was: it holds seven waterings now.' },
    { id: 'spring', need: { glowcap: 6, fruit: 6 }, title: 'The Spring Wakes', sub: 'One watering lasts half as long again', note: 'The water tastes of light now: one watering keeps a bed drinking half as long again.' },
    { id: 'moths', need: { lumen: 9, lichen: 9 }, title: 'Lantern Moths', sub: 'One more from every bed', note: 'Moths come out of the bark and settle on whatever is ready: every picking gives one more.' },
    { id: 'drip', need: { fruit: 12, lichen: 12 }, title: 'The Dripstones Run', sub: 'The roof waters a bed now and then', note: 'The dripstones run again: every so often a drop falls on a thirsty bed, even while you are away.' },
    { id: 'flower', need: { glowcap: 20, lumen: 16, fruit: 16, lichen: 16 }, title: 'The Tree in Flower', sub: 'For the first time in a hundred years', note: 'It is wide awake, and it is all your doing. From now on every basket sends a lantern up to the dome.' },
];
/** Once the tree is awake: what a lantern for the dome costs, turn and turn about. */
export const LANTERNS = [{ glowcap: 5, fruit: 4 }, { lumen: 5, lichen: 5 }];
export const DOME_MAX = 24;         // lanterns that are drawn (the count goes on)

export const BOWL = { x: 1.34, z: -4.2, r: 0.5, reach: 2.5 };
const RISE_T = 7;

export class Gifts {
    /** @param scene  @param {THREE.Material} stone the flora material things that don't glow share */
    constructor(scene, stone) {
        // the bowl: a turned stone on a foot, five beads round its lip that light one by one
        const acc = new Acc();
        const slate = C('#93a6ab'), moss = C('#5fae80');
        const prof = [[0.0, 0], [0.42, 0], [0.44, 0.07], [0.3, 0.13], [0.17, 0.24], [0.15, 0.46], [0.26, 0.58], [0.46, 0.7], [0.52, 0.8], [0.47, 0.83], [0.4, 0.75], [0.2, 0.66], [0, 0.64]];
        const t = new THREE.Color();
        acc.add(new THREE.LatheGeometry(prof.map(([r, y]) => new THREE.Vector2(r, y)), 20), mat(BOWL.x, 0, BOWL.z, 0, 1), { colorFn: (v) => t.copy(slate).lerp(moss, clamp(0.55 - v.y, 0, 0.5) + (v.y > 0.78 ? 0.35 : 0)), glow: (v) => (v.y > 0.6 && Math.hypot(v.x, v.z) < 0.42 ? 0.35 : 0.03) });
        this.bowl = new THREE.Mesh(acc.build(), stone);
        scene.add(this.bowl);
        this.beads = new THREE.InstancedMesh(new THREE.SphereGeometry(0.055, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffffff }), GIFTS.length);
        const m = new THREE.Matrix4();
        for (let i = 0; i < GIFTS.length; i++) {
            // along the lip on the side you come from
            const a = (i - 2) * 0.36;
            this.beads.setMatrixAt(i, m.makeTranslation(BOWL.x + Math.sin(a) * 0.5, 0.85, BOWL.z + Math.cos(a) * 0.5));
            this.beads.setColorAt(i, C('#1c3a38'));
        }
        this.beads.frustumCulled = false;
        scene.add(this.beads);

        // moths: two wings each, that beat by folding
        const wing = new THREE.BufferGeometry();
        wing.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0.07, 0.17, 0, 0.12, 0.14, 0, -0.04, 0, 0, 0.07, 0.14, 0, -0.04, 0, 0, -0.07], 3));
        wing.setAttribute('normal', new THREE.Float32BufferAttribute(Array.from({ length: 18 }, (_, i) => (i % 3 === 1 ? 1 : 0)), 3));
        const c1 = C('#ffd070').multiplyScalar(1.5), c2 = C('#c0702a'), wc = new THREE.Color();
        paint(wing, (v) => wc.copy(c1).lerp(c2, clamp(v.x / 0.15, 0, 1)));   // bright at the body, amber at the tips
        this.moths = new THREE.InstancedMesh(wing, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }), 20);
        this.moths.frustumCulled = false;
        this.moths.visible = false;
        scene.add(this.moths);
        this.flock = Array.from({ length: 10 }, (_, i) => ({ p: new V3(1.6, 3, -5), at: null, wait: i * 0.4, ph: i * 2.4 }));

        // the lanterns that hang in the dome
        const lg = new THREE.LatheGeometry([[0.0, 0.0], [0.05, -0.01], [0.13, -0.08], [0.17, -0.2], [0.14, -0.33], [0.06, -0.42], [0, -0.43]].map(([r, y]) => new THREE.Vector2(r, y)), 10);
        // (the light sits low in it and the cap is dark, so it reads as a lamp and not as a paper disc)
        const shade = new THREE.Color();
        paint(lg, (v) => shade.setScalar(v.y > -0.03 ? 0.05 : 0.3 + 1.5 * smoothstep(-0.04, -0.4, v.y)));
        this.lanterns = new THREE.InstancedMesh(lg, new THREE.MeshBasicMaterial({ vertexColors: true, fog: false }), DOME_MAX);
        this.lanterns.frustumCulled = false;
        this.lanterns.count = 0;
        this.spots = [];
        for (let i = 0, k = 0; i < DOME_MAX && k < 400; k++) {
            const a = k * 2.39996, d = 2.2 + ((k * 0.618) % 1) * 7;
            const x = Math.sin(a) * d, z = Math.cos(a) * d;
            if (!insideCave(x, z, 2.4) || Math.hypot(x - LAND.x, z - LAND.z) < 2.6) continue;
            const y = ceilingAt(x, z) - 1.5 - (k % 3) * 0.45;
            if (y < 4.2 || this.spots.some((s) => Math.hypot(s.x - x, s.z - z) < 1.1)) continue;
            this.spots.push({ x, y, z });
            this.lanterns.setColorAt(i, C(['#ff9a30', '#ff5cc4', '#34dcb0', '#8a74ff'][i % 4]));
            i++;
        }
        scene.add(this.lanterns);
        this.rise = null;       // a lantern on its way up: { i, t }
        this._m = m;
        this._q = new THREE.Quaternion();
        this._e = new THREE.Euler();
        this._s = new V3(1, 1, 1);
        this._v = new V3();
    }

    /** Show the state of things: `woken` gifts given, `hung` lanterns sent up. */
    show(woken, hung) {
        for (let i = 0; i < GIFTS.length; i++) this.beads.setColorAt(i, i < woken ? C('#ffc860').multiplyScalar(1.6) : C('#1c3a38'));
        this.beads.instanceColor.needsUpdate = true;
        this.moths.visible = woken > 2;
        const n = Math.min(hung, this.spots.length);
        for (let i = 0; i < n; i++) if (this.rise?.i !== i) this._hang(i, 1, 0);
        this.lanterns.count = n;
        this.lanterns.instanceMatrix.needsUpdate = true;
    }

    /** One more lantern: out of the bowl and up to its place. */
    launch(hung) {
        if (this.rise) this._hang(this.rise.i, 1, 0);
        // (once the dome is full, the newest takes the place of an old one)
        this.rise = { i: (hung - 1) % this.spots.length, t: 0 };
        this.lanterns.count = Math.max(this.lanterns.count, this.rise.i + 1);
        this._hang(this.rise.i, 0, 0);
    }

    _hang(i, k, t) {
        const s = this.spots[i], e = k * k * (3 - 2 * k);
        const side = smoothstep(0.25, 1, k);
        this._m.compose(this._v.set(BOWL.x + (s.x - BOWL.x) * side + Math.sin(t * 1.6) * 0.18 * (1 - k), 1.4 + (s.y - 1.4) * e, BOWL.z + (s.z - BOWL.z) * side), this._q.identity(), this._s.setScalar(0.7 + 0.8 * smoothstep(0, 0.2, k)));
        this.lanterns.setMatrixAt(i, this._m);
        this.lanterns.instanceMatrix.needsUpdate = true;
    }

    update(dt, clock, plots) {
        if (this.rise) {
            this.rise.t += dt;
            const k = clamp(this.rise.t / RISE_T, 0, 1);
            this._hang(this.rise.i, k, this.rise.t);
            if (k >= 1) this.rise = null;
        }
        if (!this.moths.visible) return;
        this.flock.forEach((f, i) => {
            f.wait -= dt;
            if (f.wait <= 0) {
                f.wait = 5 + ((i * 1.7) % 4);
                // to something that is ready to pick, or a turn round the old tree
                const ripe = plots.filter((p) => p.ripe);
                f.at = ripe.length ? ripe[Math.floor(Math.random() * ripe.length)] : null;
            }
            const at = f.at, a = clock * (0.7 + (i % 3) * 0.2) + f.ph;
            const R = at ? 0.5 + 0.25 * Math.sin(a * 0.7) : 2.4;
            const tx = (at ? at.x : 1.6) + Math.sin(a) * R, tz = (at ? at.z : -6.4) + Math.cos(a) * R;
            const ty = (at ? (at.kind === 'fruit' ? 2.0 : 1.1) : 3.2) + Math.sin(a * 2.3) * 0.22;
            const px = f.p.x, pz = f.p.z;
            f.p.set(damp(f.p.x, tx, 1.3, dt), damp(f.p.y, ty, 1.3, dt), damp(f.p.z, tz, 1.3, dt));
            const yaw = Math.atan2(f.p.x - px, f.p.z - pz);
            const beat = 0.25 + 0.75 * Math.sin(clock * 17 + i * 2.1);
            for (const s of [0, 1]) {
                this._q.setFromEuler(this._e.set(0, yaw + s * Math.PI, beat, 'YXZ'));
                this.moths.setMatrixAt(i * 2 + s, this._m.compose(f.p, this._q, this._s.setScalar(1)));
            }
        });
        this.moths.instanceMatrix.needsUpdate = true;
    }
}

/** What is asked for next: { need, title, sub, note, wish } where `wish` is false once it is lanterns. */
export function asking(woken, hung) {
    if (woken < GIFTS.length) return { ...GIFTS[woken], wish: true };
    return { need: LANTERNS[hung % LANTERNS.length], wish: false, title: 'A Lantern for the Dome', sub: '', note: '' };
}

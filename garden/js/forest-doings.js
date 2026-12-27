// What there is to do in the Springwood. Every special place has something to
// touch (forest-places.js lists them as it builds): knock at the cottage, float
// up inside the fairy ring, pour the tea, wake the standing stones, wish at the
// well, sit under the Elder Blossom, skip a stone over a pond. A glint hangs
// over whatever can be touched nearby. Seven lanterns stand round the door
// home, one for each kind of place: each lights when you have found its place,
// and touching one sends the fox off to lead you to the nearest.
// All the sparks, steam, smoke and glints are one small particle cloud.

import * as THREE from 'three';
import { featureIn, groundY, CELL } from './forest-land.js';
import { ALL_PLACES } from './forest-places.js';
import { Acc, C, mat } from './forest-kit.js';
import { clamp, damp, store, TAU } from './util.js';

const V3 = THREE.Vector3;
const POOL = 320, GLINTS = 24;
const GLINT_NEAR = 15;          // m: how near a thing has to be for its glint to show
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const pick = (list, n) => list[n % list.length];

const VERT = /* glsl */ `
uniform float uScale; attribute vec4 aCol; attribute vec2 aSize; varying vec4 vCol; varying float vAdd;
void main() {
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    vCol = aCol; vAdd = aSize.y;
    gl_PointSize = aSize.x * uScale / max(-mv.z, 0.1);
    gl_Position = projectionMatrix * mv;
}`;
// premultiplied, so one draw can hold both glowing sparks (vAdd 1) and soft smoke (vAdd 0)
const FRAG = /* glsl */ `
varying vec4 vCol; varying float vAdd;
void main() {
    float d = length(gl_PointCoord - 0.5) * 2.0;
    float a = (1.0 - smoothstep(vAdd * 0.05, 1.0, d)) * vCol.a;
    if (a < 0.004) discard;
    gl_FragColor = vec4(vCol.rgb * a, a * (1.0 - vAdd));
}`;

const KNOCK = [
    'Knock, knock. Inside, a chair scrapes and the kettle goes quiet. Nobody comes.',
    'Knock, knock. A small voice says “We gave at the harvest.” There is a giggle.',
    'Knock, knock. A note slides out under the door: “Gone to the picnic. Mind the bear.”',
    'Knock, knock. The door knocks back.',
];
const PEEP = [
    'A table laid for one, a kettle on the hob, and a portrait of a fox in a gold frame.',
    'Shelves of jam with neat labels: April, April, April, and one that just says May?',
];
const BEAR = [
    'The bear says nothing, but it has clearly seen everything.',
    'You shake its paw. It has been holding a crumb for you.',
    'The bear is counting the strawberries. You put yours back.',
];
const TEA = ['You pour a cup. It is still warm, and tastes of apple blossom.', 'A second cup. The pot feels no lighter.', 'You pour one for the bear as well. It seems only fair.'];
const CAKE = ['You cut a slice. When you look again the cake is whole.', 'Another slice. The strawberries are the first of the year. Every year.'];
const BARK = ['The bark is warm, and very slowly, it hums. Far off, the Great Tree is humming the same tune.', 'You feel sap moving, unhurried, like a thought.'];

export class Doings {
    /** @param {import('./forest.js').Forest} forest */
    constructor(forest) {
        this.forest = forest;
        this.env = forest.env;
        this.lit = new Map();        // place key -> the standing stones humming there
        this.count = {};             // how many times each kind of thing has been touched
        this.later = [];             // { at, fn }: what happens in a moment
        this.clock = 0;
        this.wishes = 0;
        this.all = store.get('forestAll', false);
        this.seat = null;
        this.sitK = 0;
        this.want = null;            // walking over to something: { thing, route }
        this.ring = null;
        this._cloud();
        this._ripples();
        this._lanterns();
        addEventListener('keydown', (e) => {
            if (e.key !== 'Enter' || e.repeat || !forest.inside || this.env.ui?.blocking || !forest.controls?.enabled) return;
            if (e.target.closest?.('button, a, input, select, textarea, summary')) return;
            const th = this.nearest();
            if (th) this.touch(th);
            else if (this.seat) this.stand();
        });
    }

    // ------------------------------------------------------------ building

    _cloud() {
        const n = POOL + GLINTS;
        const g = new THREE.BufferGeometry();
        this.aPos = new THREE.BufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage);
        this.aCol = new THREE.BufferAttribute(new Float32Array(n * 4), 4).setUsage(THREE.DynamicDrawUsage);
        this.aSize = new THREE.BufferAttribute(new Float32Array(n * 2), 2).setUsage(THREE.DynamicDrawUsage);
        g.setAttribute('position', this.aPos);
        g.setAttribute('aCol', this.aCol);
        g.setAttribute('aSize', this.aSize);
        this.scale = { value: 400 };
        this.points = new THREE.Points(g, new THREE.ShaderMaterial({
            uniforms: { uScale: this.scale }, vertexShader: VERT, fragmentShader: FRAG,
            transparent: true, depthWrite: false, fog: false,
            blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
        }));
        this.points.frustumCulled = false;
        this.points.renderOrder = 3;
        this.points.visible = false;
        this.forest.scene.add(this.points);
        this.parts = [];
    }

    _ripples() {
        const geo = new THREE.RingGeometry(0.86, 1, 28).rotateX(-Math.PI / 2);
        this.rings = Array.from({ length: 6 }, () => {
            const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, depthWrite: false, fog: false }));
            m.visible = false;
            m.renderOrder = 2;
            this.forest.scene.add(m);
            return { m, age: 1, life: 1, size: 1 };
        });
    }

    /** Seven lanterns in an arc before the door home, open in the middle where the trail leads out. */
    _lanterns() {
        const acc = new Acc(), wood = C('#6e5238'), cap = C('#4a3626');
        const post = new THREE.CylinderGeometry(0.045, 0.06, 1.15, 6), bar = new THREE.CylinderGeometry(0.1, 0.1, 0.03, 8), roof = new THREE.ConeGeometry(0.2, 0.16, 8);
        this.lanterns = ALL_PLACES.map((def, i) => {
            // (degrees off straight ahead, metres): the first pair near enough the middle to be in view on a phone
            const [deg, R] = [[-104, 6], [-74, 6.2], [-42, 7.2], [-13, 8.8], [13, 8.8], [42, 7.2], [74, 6.2]][i];
            const x = Math.sin(deg * Math.PI / 180) * R, z = Math.cos(deg * Math.PI / 180) * R, y = groundY(x, z);
            acc.add(post, mat(x, y + 0.5, z, 0, 1), { color: wood });
            acc.add(bar, mat(x, y + 1.08, z, 0, 1), { color: cap });
            acc.add(roof, mat(x, y + 1.45, z, 0, 1), { color: cap });
            this.forest.homeColliders.push({ x, z, r: 0.12 });
            return { id: 'lantern', def, f: null, x, y: y + 1.23, z, r: 0.42, reach: 4, stand: null, n: i, title: def.name, cta: '' };
        });
        const posts = new THREE.Mesh(acc.build(), this.forest.mat);
        this.orbs = new THREE.InstancedMesh(new THREE.SphereGeometry(0.13, 12, 8), new THREE.MeshBasicMaterial({ color: 0xffffff }), this.lanterns.length);
        this.lanterns.forEach((l, i) => this.orbs.setMatrixAt(i, new THREE.Matrix4().makeTranslation(l.x, l.y, l.z)));
        this.orbs.frustumCulled = false;
        this.forest.scene.add(posts, this.orbs);
        for (const g of [post, bar, roof]) g.dispose();
    }

    /** Light the lanterns of the places in the log. */
    lightLanterns() {
        const c = new THREE.Color();
        this.lanterns.forEach((l, i) => {
            l.lit = !!this.forest.log[l.def.id];
            this.orbs.setColorAt(i, l.lit ? c.set(l.def.accent).offsetHSL(0, 0.25, -0.1) : c.set('#3c4a52'));
        });
        this.orbs.instanceColor.needsUpdate = true;
    }

    // ------------------------------------------------------------ in and out

    enter() {
        this.lightLanterns();
        this.ring = null;
        this.want = null;
        this.seat = null;
        this.sitK = 0;
    }

    /** Leaving: nothing is left happening, and your feet are your own weight again. */
    leave() {
        if (this.forest.controls) this.forest.controls.gravity = 1;
        this.parts.length = 0;
        this.later.length = 0;
        this.points.visible = false;
        for (const r of this.rings) r.m.visible = false;
        this.enter();
    }

    // ------------------------------------------------------------ particles

    /** One speck: o { p, v, life, size, grow, color, add (1 glows, 0 is smoke), alpha, g (pull down), swirl } */
    speck(o) {
        if (this.parts.length >= POOL) this.parts.shift();
        this.parts.push({ age: 0, grow: 0, add: 1, alpha: 1, g: 0, drag: 0.6, ...o });
    }

    burst(x, y, z, n, colors, o = {}) {
        const sp = o.speed ?? 1.2, k = calm.matches ? 0.5 : 1;
        for (let i = 0; i < n * k; i++) {
            const a = Math.random() * TAU, u = Math.random() * 2 - 1, q = Math.sqrt(1 - u * u), s = sp * (0.4 + Math.random() * 0.6);
            const w = o.wide ?? 0.1;
            this.speck({
                p: new V3(x + (Math.random() - 0.5) * w, y + (Math.random() - 0.5) * (o.tall ?? w), z + (Math.random() - 0.5) * w),
                v: new V3(Math.cos(a) * q * s, u * s * (o.flat ?? 1) + (o.up ?? 0.6), Math.sin(a) * q * s),
                life: (o.life ?? 1.4) * (0.6 + Math.random() * 0.6), size: (o.size ?? 0.07) * (0.7 + Math.random() * 0.6),
                color: _c.set(pick(colors, i)).clone(), g: o.g ?? 0.4, add: o.add ?? 1, alpha: o.alpha ?? 1, grow: o.grow ?? 0,
            });
        }
    }

    ripple(x, z, size = 1.2, delay = 0) {
        const r = this.rings.reduce((a, b) => (a.age / a.life > b.age / b.life ? a : b));
        Object.assign(r, { age: -delay, life: 1.6, size, x, z });
    }

    after(s, fn) {
        this.later.push({ at: this.clock + s, fn });
    }

    // ------------------------------------------------------------ touching

    /** Everything that can be touched in the chunks round you, and the lanterns when you are near the door. */
    things() {
        const F = this.forest, p = F.controls.pos;
        const list = Math.hypot(p.x, p.z) < 34 ? [...this.lanterns] : [];
        for (const ch of F.chunks.values()) if (Math.abs(ch.i - F.ci) < 2 && Math.abs(ch.j - F.cj) < 2) list.push(...ch.things);
        return list;
    }

    pick(ray) {
        let best = null, bt = Infinity;
        for (const th of this.things()) {
            _s.center.set(th.x, th.y, th.z);
            _s.radius = th.r;
            const hit = ray.intersectSphere(_s, _v);
            if (!hit) continue;
            // a thing behind you, or that you are standing in, is not what you mean
            const t = ray.origin.distanceTo(hit);
            if (t < bt && t < 26 && !_s.containsPoint(ray.origin)) best = th, bt = t;
        }
        return best && { thing: best, t: bt };
    }

    /** The thing in reach most nearly in front of you (for Enter). */
    nearest() {
        const { pos, yaw } = this.forest.controls;
        let best = null, bs = Infinity;
        for (const th of this.things()) {
            const dx = th.x - pos.x, dz = th.z - pos.z, d = Math.hypot(dx, dz);
            if (d > th.reach + 0.6) continue;
            const facing = (-Math.sin(yaw) * dx - Math.cos(yaw) * dz) / (d || 1);
            const s = d + (1 - facing) * 3;
            if (facing > 0.2 && s < bs) bs = s, best = th;
        }
        return best;
    }

    /** Touch a thing: at once if it is in reach, else walk over to it first. */
    touch(th) {
        const c = this.forest.controls, dx = c.pos.x - th.x, dz = c.pos.z - th.z, d = Math.hypot(dx, dz) || 1;
        if (d <= th.reach && th.id !== 'bench') return this.act(th);
        const to = th.stand || { x: th.x + (dx / d) * th.reach * 0.75, z: th.z + (dz / d) * th.reach * 0.75 };
        c.walkTo([to], Math.atan2(-(th.x - to.x), -(th.z - to.z)));
        this.want = { th, route: c.route };
    }

    act(th) {
        const n = (this.count[th.id] = (this.count[th.id] ?? -1) + 1);
        this['_' + th.id]?.(th, n);
        this.forest.onTouched?.(th);
    }

    say(text, ms = 5500) {
        this.env.ui?.hint(text, ms);
    }

    // ------------------------------------------------------------ the cottage

    _door(th, n) {
        this.forest.sound?.knock();
        this.after(0.9, () => {
            this.say(pick(KNOCK, n));
            if (n % KNOCK.length === 3) this.forest.sound?.knock();
            const c = th.f.chimney;
            if (c) this.burst(c.x, c.y, c.z, 14, ['#ffb060', '#ffe0a0'], { up: 1.4, speed: 0.6, life: 2 });
        });
    }

    _window(th) {
        this.say(PEEP[th.n]);
        this.forest.sound?.chime(4, 0.03);
    }

    // ------------------------------------------------------------ the fairy ring

    _toadstool(th) {
        this.forest.sound?.chime(th.n, 0.06);
        this.burst(th.x, th.y + 0.2, th.z, 10, ['#e0d0ff', '#c8f0ff', '#fff0c0'], { up: 0.9, speed: 0.4, size: 0.06 });
        if (this.count.toadstool === 0) this.say('It rings like a glass bell. Each one has its own note.');
    }

    /** Stepping in and out of a fairy ring: inside, you weigh next to nothing. */
    _ringCheck(p, night) {
        const f = featureIn(Math.floor(p.x / CELL), Math.floor(p.z / CELL));
        const c = this.forest.controls;
        const inside = f?.kind === 'fairyring' && f.ringR && Math.hypot(p.x - f.x, p.z - f.z) < f.ringR ? f : null;
        if (inside === this.ring) return;
        this.ring = inside;
        c.gravity = inside ? 0.16 : 1;
        if (!inside) return;
        for (let i = 0; i < 5; i++) this.after(i * 0.11, () => this.forest.sound?.chime(i * 2, 0.05));
        for (let i = 0; i < 40; i++) {
            const a = (i / 40) * TAU, R = f.ringR;
            this.speck({ p: new V3(f.x + Math.sin(a) * R, f.y0 + 0.2, f.z + Math.cos(a) * R), v: new V3(0, 0.5 + (i % 5) * 0.16, 0), life: 3.2, size: 0.08, color: C(pick(['#e0d0ff', '#c8f0ff', '#fff0c0'], i)), swirl: { x: f.x, z: f.z, w: 1.5 }, drag: 0 });
        }
        if (!calm.matches && c.air === 0) c.airV = 2.9, c.air = 1e-3;
        this.say(night > 0.5 ? 'The little lights crowd round to look at you, and your feet leave the ground' : 'Inside the ring you weigh no more than a dandelion clock · jump, and see how long you float');
    }

    // ------------------------------------------------------------ the picnic

    _teapot(th, n) {
        this.forest.sound?.pour();
        for (let i = 0; i < 12; i++) this.after(i * 0.12, () => this.speck({ p: new V3(th.x + (Math.random() - 0.5) * 0.1, th.y + 0.18, th.z), v: new V3(0.04, 0.34, 0.02), life: 1.6, size: 0.1, grow: 0.16, color: C('#ffffff'), add: 0, alpha: 0.35 }));
        this.say(pick(TEA, n));
    }

    _cake(th, n) {
        this.forest.sound?.chime(6, 0.03);
        this.burst(th.x, th.y + 0.1, th.z, 12, ['#ffe8c8', '#ff8aa0', '#fff8f0'], { speed: 0.7, up: 0.9, g: 3, size: 0.035, life: 0.7, add: 0 });
        this.say(pick(CAKE, n));
    }

    _bear(th, n) {
        this.forest.sound?.chime(1, 0.04);
        this.burst(th.x, th.y + 0.4, th.z, 7, ['#ff9ab0', '#ffc8d8'], { speed: 0.25, up: 0.5, g: 0, size: 0.09 });
        this.say(pick(BEAR, n));
    }

    // ------------------------------------------------------------ the standing stones

    _stone(th) {
        const f = th.f, set = this.lit.get(f) ?? new Set();
        this.lit.set(f, set);
        this.forest.sound?.hum(th.n);
        this.burst(th.x, th.y + 0.3, th.z, 18, ['#a8f0b8', '#e8ffd0'], { speed: 0.5, up: 0.7, wide: 0.9, tall: 1.6, life: 2 });
        const was = set.size;
        set.add(th.n);
        if (set.size === f.stones) {
            // the whole ring is awake
            set.clear();
            for (let i = 0; i < f.stones; i++) this.after(0.5 + i * 0.13, () => this.forest.sound?.hum(i));
            for (let i = 0; i < 90; i++) {
                const a = (i / 90) * TAU * 3, R = 5 - (i % 3) * 0.3;
                this.after(0.5 + i * 0.012, () => this.speck({ p: new V3(f.x + Math.sin(a) * R, f.y0 + 0.4, f.z + Math.cos(a) * R), v: new V3(0, 0.7 + (i % 7) * 0.18, 0), life: 4.5, size: 0.12, color: C(pick(['#a8f0b8', '#ffffff', '#ffe8a0'], i)), swirl: { x: f.x, z: f.z, w: 0.9 }, drag: 0 }));
            }
            this.after(1.2, () => this.env.audio?.sparkle());
            this.say('The whole ring sings, and a wheel of light goes up over the stone table. Somebody built this to be played.', 8000);
        } else if (set.size > was) {
            const left = f.stones - set.size;
            this.say(set.size === 1 ? `The stone hums under your hand, and goes on humming. ${left} more are silent.` : left === 1 ? 'One stone is still silent.' : `Another voice joins in. ${left} are still silent.`);
        }
    }

    // ------------------------------------------------------------ the well

    _well(th) {
        const n = this.wishes++;
        this.forest.sound?.coin();
        this.speck({ p: new V3(th.x, th.y + 0.6, th.z), v: new V3(0, 1.4, 0), life: 0.75, size: 0.12, color: C('#ffd860'), g: 5, drag: 0 });
        this.say('You drop in a coin, and wish…', 2500);
        this.after(1.5, () => {
            this.env.audio?.splash(0.15);
            this.burst(th.x, th.y, th.z, 16, ['#9fd8ff', '#ffffff'], { speed: 0.6, up: 1.4, g: 2.2, size: 0.07, wide: 0.6 });
        });
        this.after(2.5, () => this._grant(th, n));
    }

    _grant(th, n) {
        this.env.audio?.sparkle();
        const night = this.forest.night;
        const kind = n % 3;
        if (kind === 0) {
            for (let i = 0; i < 130; i++) this.speck({ p: new V3(th.x + (Math.random() - 0.5) * 11, th.y + 3 + Math.random() * 5, th.z + (Math.random() - 0.5) * 11), v: new V3(0.3, -0.7 - Math.random() * 0.5, 0.15), life: 5 + Math.random() * 3, size: 0.1, color: C(pick(['#ffc4dc', '#ffe0ec', '#ffffff'], i)), add: 0, drag: 0, swirl: { x: th.x, z: th.z, w: 0.35 } });
            this.say('A warm wind comes out of nowhere, full of petals. Wish granted.');
        } else if (kind === 1) {
            for (let i = 0; i < 80; i++) this.after(Math.random() * 1.5, () => this.speck({ p: new V3(th.x + (Math.random() - 0.5) * 1.2, th.y, th.z + (Math.random() - 0.5) * 1.2), v: new V3((Math.random() - 0.5) * 1.6, 0.9 + Math.random(), (Math.random() - 0.5) * 1.6), life: 4 + Math.random() * 2, size: 0.11, color: C(pick(['#ffe890', '#d8ff90'], i)), drag: 0.25 }));
            this.say(night > 0.5 ? 'Every firefly in the wood seems to have been waiting down there.' : 'Fireflies pour up out of the well, in broad daylight. Wish granted.');
        } else {
            const f = this.forest.fox.seek(null);
            this.say(f ? 'The fox looks up as if it had heard you, and trots off. Follow it!' : 'The well says, quite clearly: “You have it already.”');
        }
    }

    // ------------------------------------------------------------ the Elder Blossom

    _bench(th) {
        const c = this.forest.controls;
        c.route = null;
        c.faceYaw = undefined;
        c.vel.set(0, 0);
        this.seat = { x: th.x, z: th.z, y: th.y - 0.65, yaw: Math.atan2(-(th.f.x - th.x), -(th.f.z - th.z)), t: 0 };
        this.say('You sit a while under the boughs · move to get up');
    }

    _bark(th, n) {
        this.forest.sound?.hum(0);
        this.after(0.4, () => this.forest.sound?.hum(4));
        this.burst(th.x, th.y + 2.2, th.z, 34, ['#ffc4dc', '#ffe0ec', '#ffffff'], { add: 0, speed: 1.2, up: 0.2, g: 0.5, size: 0.1, life: 4, wide: 5 });
        this.say(pick(BARK, n));
    }

    stand() {
        this.seat = null;
    }

    /** The view from the bench: eased down on to it, looking up into the blossom. */
    _sit(dt, camera) {
        const c = this.forest.controls;
        if (this.seat && (c.keys.size || c.route || c.joy || c.air > 0)) this.stand();
        if (this.seat) {
            const s = this.seat;
            this.from = s;
            s.t += dt;
            if (s.t < 2.2 && !c.look) {
                c.yaw += Math.atan2(Math.sin(s.yaw - c.yaw), Math.cos(s.yaw - c.yaw)) * (1 - Math.exp(-dt * 3));
                c.pitch = damp(c.pitch, 0.55, 2.2, dt);
            }
            s.next = (s.next ?? 0) - dt;
            if (s.next <= 0) {
                s.next = 0.12;
                this.speck({ p: new V3(s.x + (Math.random() - 0.5) * 8, s.y + 5 + Math.random() * 2, s.z - 1 + (Math.random() - 0.5) * 8), v: new V3(0.15, -0.6, 0.1), life: 8, size: 0.09, color: C(pick(['#ffc4dc', '#ffe0ec', '#ffffff'], Math.floor(Math.random() * 3))), add: 0, drag: 0 });
            }
        }
        this.sitK = damp(this.sitK, this.seat ? 1 : 0, 4, dt);
        if (this.sitK > 0.004 && this.from) {
            const k = this.sitK, p = camera.position;
            p.x += (this.from.x - p.x) * k;
            p.z += (this.from.z - p.z) * k;
            p.y += (this.from.y + 1.22 - p.y) * k;
        }
    }

    // ------------------------------------------------------------ fingerposts, lanterns, ponds

    _sign(th) {
        const f = th.f, d = Math.round(Math.hypot(f.x - th.x, f.z - th.z));
        this.forest.sound?.chime(2, 0.03);
        this.say(`Carved in the wood: “${f.def.name}, ${d} paces, that way”`);
    }

    _lantern(th) {
        const { def } = th;
        this.forest.sound?.chime(th.n + 2, 0.06);
        const found = this.forest.fox.seek(def.id);
        if (th.lit) this.burst(th.x, th.y, th.z, 12, [def.accent, '#ffffff'], { speed: 0.4 });
        const lead = found ? ' The fox knows where one is: follow it!' : '';
        this.say(th.lit ? `${def.name}. ${def.note}${lead}` : `This lantern is waiting for you to find ${def.name.replace(/^(The|A) /, (m) => m.toLowerCase())}.${lead}`, 7000);
    }

    /** A click on the water: a flat stone, skipping. */
    skip(point) {
        const p = this.forest.controls.pos;
        const dx = point.x - p.x, dz = point.z - p.z, d = Math.hypot(dx, dz) || 1;
        if (d > 24) return false;
        let hops = 0;
        for (let k = 0; k < 5; k++) {
            const x = point.x + (dx / d) * k * 1.5, z = point.z + (dz / d) * k * 1.5;
            if (groundY(x, z) > -0.1) break;
            const at = 0.45 + k * 0.24 - k * k * 0.015;
            this.ripple(x, z, 1.5 - k * 0.2, at);
            this.after(at, () => {
                this.env.audio?.splash(0.16 - k * 0.03);
                this.burst(x, 0.05, z, 7, ['#d8f0ff', '#ffffff'], { speed: 0.5, up: 1.3, g: 4, size: 0.05, life: 0.6 });
            });
            hops++;
        }
        if (!hops) return false;
        this.after(0.6 + hops * 0.22, () => this.say(hops === 1 ? 'Plop.' : `${['Two', 'Three', 'Four', 'Five'][hops - 2]} skips!${hops === 5 ? ' Your best yet.' : ''}`, 2500));
        return true;
    }

    // ------------------------------------------------------------ finding everything

    /** A kind of place found for the first time: its lantern lights. Returns how many are lit. */
    found() {
        this.lightLanterns();
        return this.lanterns.filter((l) => l.lit).length;
    }

    /** Back at the door with all seven found: the lanterns answer, and burn with drifting sparks ever after. */
    _feast(p, dt) {
        if (Math.hypot(p.x, p.z) > 14 || !this.lanterns.every((l) => l.lit)) return;
        if (!this.all) {
            this.all = true;
            store.set('forestAll', true);
            this.lanterns.forEach((l, i) => this.after(0.6 + i * 0.22, () => {
                this.forest.sound?.chime(i + 2, 0.06);
                this.burst(l.x, l.y, l.z, 26, [l.def.accent, '#ffffff'], { speed: 1.5, up: 1.6, life: 2.4, size: 0.09 });
            }));
            this.after(2.4, () => {
                this.env.audio?.sparkle();
                this.say('All seven lanterns are burning. The Springwood knows you now, and the door will always be lit.', 9000);
            });
        }
        this.nextSpark = (this.nextSpark ?? 0) - dt;
        if (this.nextSpark <= 0) {
            this.nextSpark = 0.3;
            const l = pick(this.lanterns, Math.floor(Math.random() * 7));
            this.speck({ p: new V3(l.x, l.y + 0.25, l.z), v: new V3((Math.random() - 0.5) * 0.2, 0.4, (Math.random() - 0.5) * 0.2), life: 3, size: 0.07, color: C(l.def.accent), drag: 0 });
        }
    }

    // ------------------------------------------------------------ frame

    update(dt, t, p, night, camera, scale) {
        this.clock += dt;
        this.scale.value = scale;
        if (this.later.length) {
            const due = this.later.filter((l) => l.at <= this.clock);
            if (due.length) {
                this.later = this.later.filter((l) => l.at > this.clock);
                for (const l of due) l.fn();
            }
        }
        // arrived at what you were walking to (or as near as it would let you)?
        if (this.want && this.forest.controls.route !== this.want.route) {
            const { th } = this.want;
            this.want = null;
            if (!this.forest.controls.route && Math.hypot(p.x - th.x, p.z - th.z) < th.reach + 1) this.act(th);
        }
        this._ringCheck(p, night);
        this._feast(p, dt);
        this._smoke(dt, p);
        this._sit(dt, camera);

        // the specks
        const P = this.aPos.array, K = this.aCol.array, S = this.aSize.array;
        let n = 0;
        this.parts = this.parts.filter((s) => {
            s.age += dt;
            if (s.age >= s.life) return false;
            const drag = Math.exp(-s.drag * dt);
            s.v.multiplyScalar(drag);
            s.v.y -= s.g * dt;
            s.p.addScaledVector(s.v, dt);
            if (s.swirl) {
                const w = s.swirl.w * dt, dx = s.p.x - s.swirl.x, dz = s.p.z - s.swirl.z, c = Math.cos(w), q = Math.sin(w);
                s.p.x = s.swirl.x + dx * c - dz * q;
                s.p.z = s.swirl.z + dx * q + dz * c;
            }
            return true;
        });
        const put = (x, y, z, c, a, size, add) => {
            P[n * 3] = x, P[n * 3 + 1] = y, P[n * 3 + 2] = z;
            K[n * 4] = c.r, K[n * 4 + 1] = c.g, K[n * 4 + 2] = c.b, K[n * 4 + 3] = a;
            S[n * 2] = size, S[n * 2 + 1] = add;
            n++;
        };
        for (const s of this.parts) {
            const k = s.age / s.life;
            put(s.p.x, s.p.y, s.p.z, s.color, Math.min(1, k * 8) * Math.min(1, (1 - k) * 2.5) * s.alpha, s.size + s.grow * s.age, s.add);
        }
        // a glint over what can be touched, brighter the nearer you are
        let g = 0;
        for (const th of this.things()) {
            if (th.id === 'lantern' && th.lit) continue;
            const d = Math.hypot(th.x - p.x, th.z - p.z);
            if (d > GLINT_NEAR || g >= GLINTS) continue;
            const lit = th.id === 'stone' && this.lit.get(th.f)?.has(th.n);
            const beat = calm.matches ? 0.8 : 0.55 + 0.45 * Math.sin(t * 2.4 + th.x * 3 + th.z);
            const a = clamp((GLINT_NEAR - d) / 6, 0, 1) * (lit ? 1 : beat * 0.75);
            const top = th.id === 'toadstool' ? 0.22 : th.id === 'sign' ? 0.45 : th.id === 'stone' ? th.r + 0.45 : th.r + 0.12;
            put(th.x, th.y + top, th.z, lit ? GREEN : GOLD, a, lit ? 0.34 : th.r < 0.35 ? 0.1 : 0.17, 1);
            g++;
        }
        this.points.visible = n > 0;
        this.points.geometry.setDrawRange(0, n);
        this.aPos.needsUpdate = this.aCol.needsUpdate = this.aSize.needsUpdate = n > 0;

        for (const r of this.rings) {
            r.age += dt;
            const k = r.age / r.life;
            r.m.visible = r.x !== undefined && k > 0 && k < 1;
            if (!r.m.visible) continue;
            r.m.position.set(r.x, 0.03, r.z);
            r.m.scale.setScalar(0.1 + r.size * Math.sqrt(k));
            r.m.material.opacity = (1 - k) * 0.5;
        }
    }

    /** Smoke from the cottage chimney. */
    _smoke(dt, p) {
        this.nextPuff = (this.nextPuff ?? 0) - dt;
        if (this.nextPuff > 0) return;
        this.nextPuff = 0.35;
        for (const ch of this.forest.chunks.values()) for (const f of ch.places) {
            if (!f.chimney || Math.hypot(f.x - p.x, f.z - p.z) > 50) continue;
            this.speck({ p: new V3(f.chimney.x, f.chimney.y, f.chimney.z), v: new V3(0.22 + Math.random() * 0.12, 0.6, 0.1), life: 5, size: 0.35, grow: 0.22, color: C('#d8dcdc').multiplyScalar(1 - this.forest.night * 0.8), add: 0, alpha: 0.3, drag: 0.05 });
        }
    }
}

const GOLD = C('#ffe9a8'), GREEN = C('#a8ffb8');
const _c = new THREE.Color(), _v = new V3(), _s = new THREE.Sphere();

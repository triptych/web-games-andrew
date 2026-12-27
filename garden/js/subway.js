// The underground railway behind the train ticket on the hut's desk.
//
// Hearthside station: a vaulted tiled hall with a busker, a stair up to the hut
// and a second track where express trains thunder through. When the train
// pulls in and you step aboard, it carries you down a very long tunnel (five
// minutes, by default) past ghost stations, a cavern viaduct and other trains,
// to Prism Halt, where a glowing passage opens into the Spectrum Rotunda: a
// round room around a pool of swirling light. Get back on the train and it
// brings you home.
//
// The train never moves in the world. While it rides, the line is carried past
// it (see tunnel.js), which keeps the walking controls simple: you are always
// in the same world frame as the carriage.

import * as THREE from 'three';
import { Batch, xf } from './materials.js';
import {
    TRAIN, SEATS, PLATFORM, LEFT_X, subwayMaterials, buildHall, buildTrain, drawClock, routeCanvas, signCanvas, fiddler,
} from './subway-parts.js';
import { Tunnel, PassingTrain, SEG } from './tunnel.js';
import { Rotunda, ROT } from './rotunda.js';
import { SubwayAudio } from './subway-audio.js';
import { NavGrid } from './nav.js';
import { smoothstep, damp, clamp } from './util.js';

/** Seconds from doors-closed to doors-open at the far end. ?ride=SECONDS overrides it. */
const RIDE_OUT = 300;
const RETURN = 150;
const CRUISE = 26;          // m/s, outbound; the return is the same road, quicker
const RAMP_UP = 0.085, RAMP_DOWN = 0.11;
const STAIR = { x0: -9.3, x1: -17.3, rise: 3.6, z: -30, half: 1.4 };

/** Openings in the platforms' back wall: [centre z, half width, height]. */
const OPENING = { A: [STAIR.z, 1.6, 2.7], B: [0, 2.8, 4.0] };
/** Where dozing off wakes you, as a share of the ride: the last bend, with the brakes just on. */
const WAKE_AT = 0.93;
const SEAT_Y = 0.48;

/** What the other passengers say when you catch their eye. */
const CHATTER = [
    '“First time on the Violet Line? Look out of the window at the half-way mark.”',
    '“I got on for one stop. That was in the spring.”',
    '“Moonwell used to have the best tea room on the line.”',
    '“They say the pool wakes the crystals. All eight, if you go right round.”',
    '“Mind the cat. It has a season ticket.”',
    '“Never Street? Nobody gets off at Never Street.”',
    '“When the lights go out, count to three.”',
    '“I only ride it for the cavern.”',
    '“The return is quicker. Nobody knows why.”',
];

const DOOR_ZS = [];
for (let c = 0; c < TRAIN.cars; c++) for (const d of [-4.35, 4.35]) DOOR_ZS.push((c - (TRAIN.cars - 1) / 2) * TRAIN.carLen + d);

/** Normalised speed profile and its running integral, so position follows time exactly. */
const PROFILE = (() => {
    const v = (u) => smoothstep(0, RAMP_UP, u) * (1 - smoothstep(1 - RAMP_DOWN, 1, u));
    const N = 1200, cum = new Float64Array(N + 1);
    for (let i = 1; i <= N; i++) cum[i] = cum[i - 1] + (v((i - 0.5) / N) / N);
    const total = cum[N];
    return {
        v, total,
        s: (u) => {
            const x = clamp(u, 0, 1) * N, i = Math.min(N - 1, Math.floor(x));
            return (cum[i] + (cum[i + 1] - cum[i]) * (x - i)) / total;
        },
    };
})();

/** Click-to-walk: the shared walking grid, kept in step with the doors and which station we are at. */
class SubwayNav extends NavGrid {
    constructor(subway) {
        super(subway.world, 70);
        this.sub = subway;
        this.key = '';
    }

    fresh() {
        const s = this.sub, key = `${s.at}${s.gridNow() === s.grids.ride}${s.docked && s.doorAmt > 0.55}`;
        if (key === this.key) return;
        this.key = key;
        this.reset();
    }

    clear(ax, az, bx, bz) {
        this.fresh();
        return super.clear(ax, az, bx, bz);
    }

    /** Down here the walls are thin and the doors narrow: any leg that is not plainly clear is planned. */
    repair(x, z, points) {
        this.fresh();
        const out = [];
        for (const p of points) {
            if (!this.clear(x, z, p.x, p.z)) out.push(...(this.find(x, z, p.x, p.z) ?? []));
            out.push(p);
            x = p.x;
            z = p.z;
        }
        return out;
    }
}

export class Subway {
    /** @param {object} env { renderer, ui, mats, audio, quality } */
    constructor(env) {
        this.env = env;
        this.ui = env.ui;
        this.audioEngine = env.audio;
        const params = new URLSearchParams(location.search);
        this.rideOut = params.has('ride') ? Math.max(8, Number(params.get('ride'))) : RIDE_OUT;
        this.rideBack = params.has('ride') ? Math.max(8, Number(params.get('ride')) / 2) : RETURN;
        // the line is as long as five minutes of the profile at cruise, to a whole number of segments
        this.D = Math.round((CRUISE * RIDE_OUT * PROFILE.total) / SEG) * SEG;

        this.scene = new THREE.Scene();
        this.scene.background = new THREE.Color(0x05040a);
        this.scene.fog = new THREE.FogExp2(0x07060d, 0.0075);
        this.mats = subwayMaterials(env.mats);
        const mats = this.mats;
        this.envGroup = new THREE.Group();
        this.scene.add(this.envGroup);

        // the two stations and the way out of the first
        this.hallA = buildHall('hearthside', mats, 'HEARTHSIDE');
        this.hallB = buildHall('prism', mats, 'PRISM HALT');
        this.hallB.group.position.z = this.D;
        this.envGroup.add(this.hallA.group, this.hallB.group);
        this._stair();
        this._busker();
        this.rotunda = new Rotunda(mats);
        this.rotunda.group.position.z = this.D;
        this.envGroup.add(this.rotunda.group);
        this._portalGlow();

        this.tunnel = new Tunnel(this.D, mats, [3, 3]);
        this.envGroup.add(this.tunnel.group);
        this.scene.add(this.tunnel.cavern);

        // the train
        this.train = buildTrain(mats);
        this.scene.add(this.train.group);
        this.passTrains = [new PassingTrain(mats), new PassingTrain(mats)];
        for (const p of this.passTrains) this.scene.add(p.group);

        // lights: a soft base, the pooled hall lights, and the colour rig for the rotunda
        this.scene.add(new THREE.HemisphereLight(0xb0a6d8, 0x3a3040, 0.85));
        this.scene.add(new THREE.AmbientLight(0x40384c, 0.55));
        this.rig = Array.from({ length: 4 }, () => {
            const l = new THREE.PointLight(0xffefd8, 0, 17, 1.5);
            l.userData = { target: null, want: 0 };
            this.scene.add(l);
            return l;
        });
        this.baseCarLight = this.train.lights.map((l) => l.intensity);

        // state
        this.state = 'idle';
        this.at = 'A';
        this.dir = 1;
        this.zt = 0;            // the train's position along the line
        this.tRide = 0;
        this.rideTime = this.rideOut;
        this.doorAmt = 0;
        this.time = 0;
        this.shake = 0;
        this.jolt = 0;
        this.stateT = 0;
        this.boardedFor = 0;
        this.passIdx = 0;
        this.nextExpress = 25;
        this.flicker = 0;
        this.displayT = 0;
        this.zoneKey = '';
        this.firedHints = new Set();
        this.speed = 0;
        this.v01 = 0;
        this.passAudio = { gain: 0, pan: 0 };
        // the train's own passengers are solid too (they sit still, whichever station it is at)
        const riders = this.train.people.map((p) => ({ x: p.position.x, z: p.position.z, r: 0.28 }));
        this.grids = {};
        this.grids.A = this._grid([...this.hallA.colliders, ...riders]);
        this.grids.B = this._grid([...this.hallB.colliders, ...this.rotunda.colliders, ...riders]);
        this.grids.ride = this._grid(riders);
        this.stepOff = false;      // just arrived: the doors wait until you have been off the train
        this.lastBanner = '';

        const self = this;
        this.world = {
            ui: env.ui,
            layout: null,
            island: { heightAt: (x, z) => (self.walkable(x, z) ? 1 : -5) },
            walkHeight: (x, z) => self.floorY(x, z),
            onDeck: () => false,
            collidersNear: (x, z) => self.gridNow().get(self._key(x, z)) || [],
            onArrive: null,
        };
        this.world.nav = new SubwayNav(this);
        this.spawn = { x: -5.4, z: -12, yaw: -Math.PI / 2 };
        this.exit = { x: STAIR.x1 - 1.0, z: STAIR.z };
        this.canExit = true;
        this.sound = null;
        this.calm = matchMedia('(prefers-reduced-motion: reduce)');
        this.tapWord = matchMedia('(pointer: coarse)').matches ? 'tap' : 'click';
        this._dozeButton();
    }

    // ------------------------------------------------------------ building

    _grid(list) {
        const grid = new Map();
        for (const c of list) {
            for (let i = Math.floor((c.x - c.r) / 4); i <= Math.floor((c.x + c.r) / 4); i++) {
                for (let j = Math.floor((c.z - c.r) / 4); j <= Math.floor((c.z + c.r) / 4); j++) {
                    const k = i * 7919 + j;
                    if (!grid.has(k)) grid.set(k, []);
                    grid.get(k).push(c);
                }
            }
        }
        return grid;
    }

    _key(x, z) {
        return Math.floor(x / 4) * 7919 + Math.floor(z / 4);
    }

    gridNow() {
        if (this.state === 'ride' || this.state === 'closing') return this.grids.ride;
        return this.grids[this.at];
    }

    /** The stair from the platform up to a wooden door, which leads back to the hut. */
    _stair() {
        const m = this.mats, b = new Batch(), g = new THREE.Group();
        const { x0, x1, rise, z, half } = STAIR;
        const run = x0 - x1, n = 22, sw = run / n;
        for (let i = 0; i < n; i++) {
            const top = ((i + 1) / n) * rise;
            b.add('granite', new THREE.BoxGeometry(sw + 0.01, top + 1, half * 2), xf(x0 - (i + 0.5) * sw, (top - 1) / 2, z));
        }
        // landing, walls (stopping short of the platform's own wall), sloped ceiling, handrail
        b.add('granite', new THREE.BoxGeometry(2.6, rise + 1, half * 2), xf(x1 - 1.3, (rise - 1) / 2, z));
        const wallH = rise + 5;
        for (const s of [-1, 1]) {
            b.add('granite', new THREE.BoxGeometry(LEFT_X - 0.05 - (x1 - 2.8), wallH, 0.3), xf((LEFT_X - 0.05 + x1 - 2.8) / 2, wallH / 2 - 1, z + s * (half + 0.15)));
            b.add('steel', new THREE.CylinderGeometry(0.03, 0.03, Math.hypot(run, rise), 8).rotateZ(Math.PI / 2), xf((x0 + x1) / 2, rise / 2 + 0.95, z + s * (half - 0.12), 0, 1, 1, 1, 0, -Math.atan2(rise, run)));
        }
        const slope = Math.atan2(rise, run);
        b.add('concrete', new THREE.BoxGeometry(run / Math.cos(slope) + 0.6, 0.3, half * 2 + 0.6), xf((x0 + x1) / 2, rise / 2 + 2.9, z, 0, 1, 1, 1, 0, -slope));
        b.add('concrete', new THREE.BoxGeometry(3.4, 0.3, half * 2 + 0.6), xf(x1 - 1.3, rise + 2.9, z));
        b.add('granite', new THREE.BoxGeometry(0.4, wallH, half * 2 + 0.6), xf(x1 - 2.7, wallH / 2 - 1, z));
        // lamps along the stair
        for (let i = 0; i < 4; i++) {
            const lx = x0 - 0.8 - i * 2.1, ly = ((x0 - lx) / run) * rise + 2.45;
            b.add('emitAmber', new THREE.BoxGeometry(0.5, 0.08, 0.5), xf(lx, ly, z));
        }
        g.add(b.build(m, { castShadow: false, receiveShadow: false }));
        // the wooden door at the top, with a lantern and a sign
        const door = new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.3, 1.4), m.darkWood);
        door.position.set(x1 - 2.5, rise + 1.15, z);
        door.userData.kind = 'exit';
        g.add(door);
        const frame = new THREE.Mesh(new THREE.BoxGeometry(0.2, 2.5, 1.7), m.wood);
        frame.position.set(x1 - 2.45, rise + 1.25, z);
        g.add(frame);
        const knob = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 8), m.brass);
        knob.position.set(x1 - 2.38, rise + 1.1, z + 0.5);
        g.add(knob);
        const sc = signCanvas('The Hut', '↑ way out · mind the step', { bg: '#3a2a1a', fg: '#fff2d6', accent: '#c9a7ff', w: 1024, h: 256 });
        const tex = new THREE.CanvasTexture(sc);
        tex.colorSpace = THREE.SRGBColorSpace;
        const sign = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 0.45), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }));
        sign.position.set(x1 - 2.37, rise + 2.75, z);
        sign.rotation.y = Math.PI / 2;
        g.add(sign);
        const lantern = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.3, 0.2), m.emitAmber);
        lantern.position.set(x1 - 2.2, rise + 2.35, z - 0.95);
        g.add(lantern);
        this.exitDoor = door;
        // a sign by the opening on the platform
        const outer = new THREE.CanvasTexture(signCanvas('WAY OUT', 'to the hut ↑', { bg: '#1c3a2a', fg: '#eafff0', accent: '#8ff0b0', w: 768, h: 256 }));
        outer.colorSpace = THREE.SRGBColorSpace;
        const os = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.5), new THREE.MeshBasicMaterial({ map: outer, toneMapped: false }));
        os.position.set(LEFT_X + 0.05, 3.1, z);
        os.rotation.y = Math.PI / 2;
        os.userData.kind = 'exit';
        g.add(os);
        this.exitSign = os;
        this.stairLamps = [];
        for (let i = 0; i < 2; i++) this.stairLamps.push({ x: x0 - 3 - i * 4.5, y: ((i * 4.5 + 3) / run) * rise + 2.2, z });
        this.hallA.lamps.push(...this.stairLamps);
        this.hallA.group.add(g);
    }

    /** A busker by the benches, with a violin and an open case at their feet. */
    _busker() {
        const p = fiddler(this.mats);
        p.position.set(-6.4, 0, 21);
        p.rotation.y = Math.PI / 2 + 0.3;
        this.bow = p.userData.bow;
        this.busker = p;
        this.hallA.group.add(p);
        const c = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.08, 0.8), this.mats.black);
        c.position.set(-5.7, 0.04, 21.1);
        const coins = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.03, 10), this.mats.brass);
        coins.position.set(-5.7, 0.09, 21.1);
        this.hallA.group.add(c, coins);
        this.buskerPos = { x: -6.4, z: 21 };
        this.hallA.colliders.push({ x: -6.4, z: 21, r: 0.4 });
    }

    /** The passage from Prism Halt: a violet-to-cyan frame that pulses, set into the back wall. */
    _portalGlow() {
        const g = new THREE.Group();
        const m = new THREE.MeshStandardMaterial({ color: 0x000000, emissive: 0x9a6bff, emissiveIntensity: 1.5 });
        this.portalMat = m;
        for (const s of [-1, 1]) {
            const post = new THREE.Mesh(new THREE.BoxGeometry(0.3, 4.1, 0.3), m);
            post.position.set(LEFT_X + 0.1, 2.0, s * 2.7);
            g.add(post);
        }
        const lintel = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.3, 5.7), m);
        lintel.position.set(LEFT_X + 0.1, 4.0, 0);
        g.add(lintel);
        const sc = signCanvas('THE SPECTRUM ROTUNDA', 'this way · light and water', { bg: '#14194a', fg: '#fff6df', accent: '#7ff3ff', w: 1024, h: 256 });
        const tex = new THREE.CanvasTexture(sc);
        tex.colorSpace = THREE.SRGBColorSpace;
        const sign = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 0.8), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }));
        sign.position.set(LEFT_X + 0.3, 4.62, 0);
        sign.rotation.y = Math.PI / 2;
        g.add(sign);
        g.position.z = this.D;
        this.envGroup.add(g);
    }

    // ------------------------------------------------------------ world queries

    inTrainAisle(x, z) {
        return Math.abs(x) <= 1.38 && Math.abs(z) <= TRAIN.len / 2 - 0.9;
    }

    nearDoor(z) {
        return DOOR_ZS.some((d) => Math.abs(z - d) < 0.62);
    }

    get docked() {
        return this.state === 'docked' || this.state === 'opening' || this.state === 'boarding' || this.state === 'closing-warn';
    }

    walkable(x, z) {
        const s = this.state;
        if (this.inTrainAisle(x, z) && s !== 'waiting' && s !== 'arriving') return true;
        if (s === 'ride' || s === 'closing') return false;
        const platformOk = x >= PLATFORM.x0 + 0.3 && x <= PLATFORM.x1 - 0.02 && Math.abs(z) < PLATFORM.z - 1;
        const doorOk = this.doorAmt > 0.55 && x > PLATFORM.x1 - 0.02 && x < -1.36 && this.nearDoor(z) && this.docked;
        if (doorOk) return true;
        if (platformOk) return true;
        if (this.at === 'A') {
            // the stair: a doorway in the back wall and a flight of steps
            // (it overlaps the platform's edge: a gap of a few centimetres here once shut the stair to everyone
            // walking at a normal frame rate)
            if (x < -8.6 && x > STAIR.x1 - 1.9 && Math.abs(z - STAIR.z) < STAIR.half - 0.35) return true;
        } else if (this.rotunda.walkable(x, z)) return true;
        return false;
    }

    floorY(x, z) {
        if (this.inTrainAisle(x, z) && Math.abs(x) > 0.9) {
            const lz = ((z + TRAIN.len / 2) % TRAIN.carLen) - TRAIN.carLen / 2;
            if (SEATS.some(([a, b]) => lz >= a && lz <= b)) return -0.42;
        }
        if (this.at === 'A' && x < STAIR.x0 && x > STAIR.x1 - 2 && Math.abs(z - STAIR.z) < 2) {
            return clamp(((STAIR.x0 - x) / (STAIR.x0 - STAIR.x1)) * STAIR.rise, 0, STAIR.rise);
        }
        return 0;
    }

    stepSurface(pos) {
        if (this.inTrainAisle(pos.x, pos.z)) return 'metal';
        if (this.at === 'A' && pos.x < STAIR.x0) return 'wood';
        return 'stone';
    }

    // ------------------------------------------------------------ interaction

    /** Does the ray get through the platform's back wall? Only by the stair's or the passage's opening. */
    _throughWall(o, d, t) {
        if (d.x === 0) return true;
        const k = (LEFT_X - o.x) / d.x;
        if (k <= 0 || k >= t) return true;
        const [z, half, top] = OPENING[this.at];
        return Math.abs(o.z + d.z * k - z) < half && o.y + d.y * k < top;
    }

    /** Someone (or some cat) under the pointer, near enough to talk to. */
    _pickSomeone(ray) {
        let best = null;
        const test = (what, x, y, z, r) => {
            const p = this._v.set(x, y, z), t = p.clone().sub(ray.ray.origin).dot(ray.ray.direction);
            if (t < 0.2 || t > 5.5 || ray.ray.distanceSqToPoint(p) > r * r || (best && best.t < t)) return;
            best = { type: 'subway-use', what, t };
        };
        if (this.state !== 'waiting' && this.state !== 'arriving') {
            this.train.people.forEach((p, i) => {
                if (p.userData.cat) test('cat', p.position.x, 0.6, p.position.z, 0.26);
                else for (const y of [0.9, 1.35]) test(i, p.position.x, y, p.position.z, 0.24);
            });
        }
        if (this.at === 'A' && this.state !== 'ride') for (const y of [0.8, 1.3]) test('busker', this.buskerPos.x, y, this.buskerPos.z, 0.35);
        return best;
    }

    /** What is under the pointer: the way out, the pool, somebody, a seat, or floor to walk on. */
    pick(ray) {
        this._v ??= new THREE.Vector3();
        const o = ray.ray.origin, d = ray.ray.direction;
        const riding = this.state === 'ride' || this.state === 'closing';
        const targets = riding ? [] : this.at === 'A' ? [this.exitDoor, this.exitSign] : [this.rotunda.poolHit];
        const hit = ray.intersectObjects(targets, false)[0];
        const who = this._pickSomeone(ray);
        if (hit && hit.distance < 60 && !(who && who.t < hit.distance) && this._throughWall(o, d, hit.distance - 0.1)) {
            if (hit.object.userData.kind === 'pool') return { type: 'pool', point: hit.point, t: hit.distance };
            return { type: 'door', t: hit.distance };
        }
        if (who) return who;
        if (d.y >= -1e-4) return null;
        const at = (y) => {
            const t = (y - o.y) / d.y;
            return { t, point: o.clone().addScaledVector(d, t) };
        };
        // the seats first: they stand above the floor, and a click on one means "sit there"
        if (this.inTrainAisle(o.x, o.z)) {
            const s = at(SEAT_Y);
            if (this._seatAt(s.point.x, s.point.z)) {
                s.point.x = Math.sign(s.point.x) * 1.12;
                return { type: 'ground', ...s };
            }
        }
        const g = at(0);
        if (this.walkable(g.point.x, g.point.z) && this._throughWall(o, d, g.t)) return { type: 'ground', ...g };
        return null;
    }

    _seatAt(x, z) {
        if (Math.abs(x) < 0.88 || Math.abs(x) > 1.4 || Math.abs(z) > TRAIN.len / 2 - 0.9) return false;
        const lz = ((z + TRAIN.len / 2) % TRAIN.carLen) - TRAIN.carLen / 2;
        return SEATS.some(([a, b]) => lz >= a && lz <= b);
    }

    /** A tap on a passenger, the cat or the busker. */
    use(h) {
        if (h.what === 'cat') {
            this.sound?.purr();
            this.ui.hint('The cat opens one eye, approves of you, and purrs', 5000);
        } else if (h.what === 'busker') {
            this.sound?.coin();
            this.ui.hint('Your coin rings in the case · the busker nods and plays you something quicker', 5500);
            this.buskerGlad = 12;
        } else this.ui.hint(CHATTER[h.what % CHATTER.length], 6000);
    }

    /** A touch on the water: a ring, a chord, and the nearest crystal wakes. */
    touchPool(point) {
        this.rotunda.ripple(point.x, point.z, this.time, 1.2);
        const frac = (Math.atan2(point.z, point.x - ROT.cx) / (Math.PI * 2) + 1) % 1;
        this.sound?.poolTone(frac);
        this._wake(this.rotunda.crystalFacing(point.x, point.z));
    }

    /** One crystal wakes; with the eighth, the whole room answers. */
    _wake(i) {
        const n = this.rotunda.wake(i);
        if (!n) return;
        this.sound?.crystal(i);
        if (n < 8) {
            this.ui.hint(n === 1 ? `A crystal wakes · seven more sleep around the water` : `${n} of 8 crystals awake`, 5000);
            return;
        }
        for (let k = 0; k < 7; k++) {
            const a = (k / 7) * Math.PI * 2;
            this.rotunda.ripple(ROT.cx + Math.sin(a) * 7, Math.cos(a) * 7, this.time + k * 0.35, 1.5);
        }
        this.sound?.chorus();
        this.ui.zone('The Eight Are Awake', 'and the water sings back', '#ffd890');
        this.zoneKey = '';      // (so the corner of the screen goes back to the room's name)
        this.lastBanner = 'rot';
        this.ui.hint('Every crystal is alight · stay as long as you like, the train will wait', 9000);
    }

    // ------------------------------------------------------------ dozing off

    /** Five minutes is a long ride: a button, up while the train runs, naps to the last bend. */
    _dozeButton() {
        const b = this.doze = document.createElement('button');
        b.className = 'btn';
        b.id = 'subway-doze';
        b.hidden = true;
        b.style.cssText = 'position:fixed;left:50%;bottom:calc(104px + var(--safe-b));transform:translateX(-50%);z-index:7;background:rgba(10,13,26,.72);white-space:nowrap';
        b.addEventListener('click', () => this.nap());
        document.body.append(b);
    }

    nap() {
        if (this.state !== 'ride' || this.napping || this.tRide / this.rideTime >= WAKE_AT) return;
        this.napping = true;
        this._showDoze();
        this.ui.fadeBlack(true);
        setTimeout(() => {
            this.napping = false;
            if (this.state === 'ride' && this.tRide / this.rideTime < WAKE_AT) {
                this.tRide = this.rideTime * WAKE_AT;
                this.nextPassU = [];
                this.flicker = 0;
                for (const p of this.passTrains) this._endPass(p);
                for (const k of ['approach', 'blackout', 'lights', 'moonwell', 'orchard', 'cavern', 'never', 'deep', 'colour']) this.firedHints.add(k);
                this.sound?.chime();
                this.ui.hint(`You nod off, and wake to the brakes · approaching ${this.dir > 0 ? 'Prism Halt' : 'Hearthside'}`, 6000);
            }
            if (this.state !== 'idle') this.ui.fadeBlack(false);
        }, 900);
    }

    _showDoze() {
        const on = this.state === 'ride' && !this.napping && this.tRide > Math.min(5, this.rideTime * 0.15) && this.tRide / this.rideTime < WAKE_AT - 0.08;
        if (on !== this.doze.hidden) return;
        this.doze.hidden = !on;
        if (on) this.doze.textContent = `Doze to ${this.dir > 0 ? 'Prism Halt' : 'Hearthside'}`;
        else this.doze.blur();
    }

    // ------------------------------------------------------------ session

    /** Called as the player steps out of the hut's world and onto the platform. */
    enter(camera) {
        this.state = 'waiting';
        this.at = 'A';
        this.dir = 1;
        this.zt = 0;
        this.tRide = 0;
        this.stateT = 0;
        this.doorAmt = 0;
        this.passIdx = 0;
        this.firedHints.clear();
        this.flicker = this.shake = this.speed = this.v01 = this.boardedFor = 0;
        this.braked = this.stepOff = this.napping = false;
        this.buskerGlad = 0;
        this.rotunda.sleep();
        this.nextExpress = 28;
        this.train.group.position.z = -170;
        this.train.group.visible = false;
        for (const p of this.passTrains) this._endPass(p);
        this.envGroup.position.z = 0;
        if (!this.sound && this.audioEngine.ctx) this.sound = new SubwayAudio(this.audioEngine);
        this.sound?.start();
        this.sound?.arrive();
        this._duck(true);
        this.ui.zone('Hearthside Station', 'The Violet Line · a train is due', '#b79bff');
        this.zoneKey = 'A';
        this.lastBanner = 'A';
        setTimeout(() => {
            if (this.state === 'waiting') this.ui.hint('A train is due in a few seconds · the green WAY OUT sign leads back up to the hut', 7000);
        }, 1500);
        this.camera = camera;
    }

    leave() {
        this.sound?.stop();
        this._duck(false);
        this.state = 'idle';
        this._showDoze();
        this.mats.emitWhite.emissiveIntensity = 2.4;
    }

    _duck(on) {
        const e = this.audioEngine;
        if (!e.ctx || !e.music) return;
        e.music.gain.setTargetAtTime(e.musicVol * (on ? 0.12 : 1), e.ctx.currentTime, 0.6);
    }

    // ------------------------------------------------------------ the loop

    _text() {
        const t = this.rideTime;
        const left = Math.max(0, Math.ceil(t - this.tRide));
        const mm = Math.floor(left / 60), ss = String(left % 60).padStart(2, '0');
        return { next: this.dir > 0 ? 'PRISM HALT' : 'HEARTHSIDE', clock: `${mm}:${ss}` };
    }

    _refreshDisplays() {
        const { next, clock } = this._text();
        const here = this.at === 'A' ? 'HEARTHSIDE' : 'PRISM HALT';
        const other = this.at === 'A' ? 'PRISM HALT' : 'HEARTHSIDE';
        let hall, car;
        switch (this.state) {
            case 'waiting': {
                const s = Math.max(0, Math.ceil(8 - this.stateT));
                hall = ['VIOLET LINE', `TRAIN IN ${s}s`];
                car = ['', ''];
                break;
            }
            case 'arriving': hall = ['VIOLET LINE', 'ARRIVING...']; car = ['', '']; break;
            case 'docked': case 'boarding': hall = [`FOR ${other}`, 'NOW BOARDING']; car = [`FOR ${other}`, 'STEP ABOARD']; break;
            case 'closing-warn': case 'closing': hall = [`FOR ${other}`, 'DOORS CLOSING']; car = ['STAND CLEAR', 'DOORS CLOSING']; break;
            case 'ride': hall = [`NEXT ${next}`, clock]; car = [`NEXT: ${next}`, `ARRIVING IN ${clock}`]; break;
            default: hall = [here, 'VIOLET LINE']; car = [here, 'DOORS OPEN'];
        }
        if (this.state === 'opening') car = [here, 'DOORS OPEN'];
        for (const l of this.hallA.boards) l.set(this.at === 'A' ? hall : [`HEARTHSIDE`, '5 MIN OUT']);
        for (const l of this.hallB.boards) l.set(this.at === 'B' ? hall : [`PRISM HALT`, 'LIGHT AND WATER']);
        for (const l of this.train.led) l.set(car);
        const now = new Date(), sec = now.getSeconds();
        for (const c of (this.at === 'A' ? this.hallA : this.hallB).clocks) {
            if (c.last === sec || this.state === 'ride') continue;
            c.last = sec;
            drawClock(c, now);
        }
        // route strips: the train's dot creeps along the line
        const prog = this.state === 'ride' ? (this.dir > 0 ? this.zt / this.D : 1 - this.zt / this.D) : this.at === 'A' ? 0 : 1;
        if (Math.abs(prog - (this.shownProg ?? -1)) < 0.002) return;
        this.shownProg = prog;
        const rc = this.rc = routeCanvas(prog, ['HEARTHSIDE', 'PRISM HALT'], this.rc);
        for (const r of this.train.led.route ?? []) {
            r.canvas.getContext('2d').drawImage(rc, 0, 0, r.canvas.width, r.canvas.height);
            r.tex.needsUpdate = true;
        }
    }

    _rideSpeed() {
        const u = clamp(this.tRide / this.rideTime, 0, 1);
        this.v01 = PROFILE.v(u);
        return (this.D * this.v01) / (PROFILE.total * this.rideTime);
    }

    _startRide() {
        this.state = 'ride';
        this.tRide = 0;
        this.rideTime = this.dir > 0 ? this.rideOut : this.rideBack;
        this.passIdx = 0;
        this.ui.zone('The Violet Line', this.dir > 0 ? 'Hearthside → Prism Halt' : 'Prism Halt → Hearthside', '#b79bff');
        this.zoneKey = 'ride';
        this.zoneBanner = true;
        this.lastBanner = 'train';
        this.ui.hint(this.dir > 0 ? `Sit, wander the carriages, watch the windows · ${this.tapWord} a passenger to talk` : 'Home again, the quick way', 9000);
        this.nextPassU = [0.07, 0.16, 0.28, 0.4, 0.57, 0.72, 0.84];
    }

    _endPass(p) {
        p.active = false;
        p.group.visible = false;
        p.light.intensity = 0;
    }

    _spawnPass(speed, length, lightBoost = 1) {
        const p = this.passTrains.find((x) => !x.active);
        if (!p) return;
        p.active = true;
        p.age = 0;
        p.dir = this.state === 'ride' ? this.dir : 1;
        p.speed = speed;
        p.len = length;
        p.boost = lightBoost;
        p.group.position.set(4.5, 0, p.dir * length);
        p.group.rotation.y = p.dir > 0 ? Math.PI : 0;
        p.group.visible = true;
        if (this.state !== 'ride') this.sound?.chime();
    }

    update(dt, t, camera, controls) {
        dt = Math.min(dt, 0.1);
        this.time += dt;
        this.camera = camera;
        this.stateT += dt;
        const px = controls.pos.x, pz = controls.pos.z;
        const inTrain = this.inTrainAisle(px, pz);
        let v = 0;       // m/s along the line

        switch (this.state) {
            case 'waiting':
                if (this.stateT > 8) {
                    this.state = 'arriving';
                    this.stateT = 0;
                    this.train.group.visible = true;
                    this.sound?.chime();
                    this.ui.hint('The train is coming in · stand back from the yellow line', 6000);
                }
                break;
            case 'arriving': {
                const k = clamp(this.stateT / 10, 0, 1);
                const ease = 1 - Math.pow(1 - k, 2.4);
                this.train.group.position.z = -170 * (1 - ease);
                v = 22 * Math.pow(1 - k, 1.4);
                if (k > 0.4 && !this.braked) {
                    this.braked = true;
                    this.sound?.brake(0.8);
                }
                if (k >= 1) {
                    this.train.group.position.z = 0;
                    this.braked = false;
                    this.state = 'opening';
                    this.stateT = 0;
                    this.sound?.doors(true);
                }
                break;
            }
            case 'opening':
                this.doorAmt = clamp(this.stateT / 1.4, 0, 1);
                if (this.stateT >= 1.4) {
                    this.state = 'docked';
                    this.stateT = 0;
                    this.boardedFor = 0;
                    this.mats.emitWhite.emissiveIntensity = 2.4;
                    if (this.stepOff && this.at === 'A') this.ui.hint('Back at Hearthside · the green WAY OUT sign leads up the stair to the hut', 9000);
                    else this.ui.hint(this.at === 'A' ? `Doors open · step aboard to ride to Prism Halt (about ${this.rideOut >= 90 ? Math.round(this.rideOut / 60) + ' minutes' : this.rideOut + ' seconds'})` : 'Prism Halt · a glowing passage leads off the platform. The train waits to take you home.', 9000);
                }
                break;
            case 'docked':
                // riders who have just arrived get off in their own time: only stepping aboard counts
                if (this.stepOff) {
                    if (!inTrain) this.stepOff = false;
                    else if (this.stateT > 15 && !this.firedHints.has('linger')) {
                        this.firedHints.add('linger');
                        this.ui.hint('The doors stay open · step off to look round, then back on to ride again', 7000);
                    }
                }
                this.boardedFor = inTrain && px > -1.2 && !this.stepOff ? this.boardedFor + dt : 0;
                // trains in the other direction, now and then
                this.nextExpress -= dt;
                if (this.nextExpress <= 0) {
                    this.nextExpress = 70 + Math.random() * 40;
                    this._spawnPass(42, 320);
                    if (!inTrain && px > LEFT_X && this.passTrains.some((p) => p.active)) this.ui.hint('Stand back · an express is passing through', 4000);
                }
                if (this.boardedFor > 2.2) {
                    this.state = 'closing-warn';
                    this.stateT = 0;
                    this.sound?.beeps(5);
                    this.sound?.chime(true);
                    this.ui.hint('Doors closing · please stand clear', 3500);
                }
                break;
            case 'closing-warn':
                if (!inTrain || px < -1.25) {
                    // they stepped back out: hold the doors
                    this.state = 'docked';
                    this.boardedFor = 0;
                    this.ui.hint('The doors wait for you', 2500);
                } else if (this.stateT > 2.6) {
                    this.state = 'closing';
                    this.stateT = 0;
                    this.sound?.doors(false);
                }
                break;
            case 'closing':
                this.doorAmt = 1 - clamp(this.stateT / 1.5, 0, 1);
                if (this.stateT >= 1.8) {
                    this.doorAmt = 0;
                    this.dir = this.at === 'A' ? 1 : -1;
                    this._startRide();
                    this.stateT = 0;
                }
                break;
            case 'ride': {
                this.tRide += dt;
                const u = clamp(this.tRide / this.rideTime, 0, 1);
                v = this._rideSpeed();
                const s = this.D * PROFILE.s(u);
                this.zt = this.dir > 0 ? s : this.D - s;
                if (this.__hold != null) this.zt = this.__hold;   // dev hook: pin the train at a point on the line
                // events along the way
                while (this.nextPassU.length && u >= this.nextPassU[0]) {
                    this.nextPassU.shift();
                    this._spawnPass(36, 300);
                }
                const f = this.zt / this.D;
                if (this.dir > 0) this._rideHints(f, u);
                if (u > 0.9 && !this.firedHints.has('approach')) {
                    this.firedHints.add('approach');
                    this.sound?.chime();
                    this.ui.hint(this.dir > 0 ? 'Approaching Prism Halt' : 'Approaching Hearthside', 5000);
                }
                if (u > 0.86 && !this.firedHints.has('brake')) {
                    this.firedHints.add('brake');
                    this.sound?.brake(1);
                }
                if (u >= 1) {
                    this.zt = this.dir > 0 ? this.D : 0;
                    this.at = this.dir > 0 ? 'B' : 'A';
                    this.state = 'opening';
                    this.stateT = 0;
                    this.firedHints.clear();
                    this.stepOff = true;
                    for (const p of this.passTrains) this._endPass(p);
                    this.nextExpress = 30;
                    this.sound?.doors(true);
                    this.ui.zone(this.at === 'B' ? 'Prism Halt' : 'Hearthside Station', 'The Violet Line', this.at === 'B' ? '#7ff3ff' : '#b79bff');
                    this.zoneKey = 'train';
                    this.lastBanner = this.at;
                    v = 0;
                }
                break;
            }
            default:
        }
        this.speed = v;
        this.envGroup.position.z = -this.zt;
        const rideNorm = this.state === 'ride' ? this.v01 : clamp(v / 22, 0, 1);
        this.tunnel.update(this.zt, this.time, v, camera);

        // the passing trains
        let passGain = 0, passPan = 0;
        for (const p of this.passTrains) {
            if (!p.active) continue;
            p.age += dt;
            const z = p.dir * p.len - p.dir * p.speed * p.age;
            p.group.position.z = z;
            const d = Math.abs(z - pz);
            const near = 1 - smoothstep(10, 140, d);
            p.light.intensity = (30 + 20 * Math.sin(z * 2.9)) * (1 - smoothstep(10, 55, d)) * p.boost;
            passGain = Math.max(passGain, near * (this.state === 'ride' ? 0.9 : 0.7));
            passPan = clamp((4.5 - px) * 0.15 + (z - pz > 0 ? 0 : 0), -1, 1);
            if (Math.abs(z) > p.len + 60 || p.age > (2 * p.len + 80) / p.speed) {
                this._endPass(p);
            } else if (d < 60) this.shake = Math.max(this.shake, 0.6 * (1 - d / 60));
        }

        // doors
        for (const l of this.train.doorLeaves) {
            const amt = l.side < 0 ? this.doorAmt : 0;
            l.mesh.position.z = l.home + l.dir * 0.68 * amt;
        }

        // lights flicker deep in the line
        const f = this.zt / this.D;
        let carLight = 1;
        if (this.state === 'ride') {
            if (this.dir > 0 && f > 0.5 && !this.firedHints.has('blackout')) {
                this.firedHints.add('blackout');
                this.flicker = 3.2;
                this.sound?.burst?.(this.sound.ctx.currentTime, 0.4, 120, 1, 0.5);
            }
            if (this.flicker > 0) {
                this.flicker -= dt;
                const s = this.flicker;
                // two slow stutters, then dark, then back: never a strobe (three flashes a second is the limit)
                carLight = s > 1.2 ? (this.calm.matches ? smoothstep(1.2, 3.2, s) : 0.12 + 0.75 * smoothstep(-0.3, 0.5, Math.sin(this.time * 9.5))) : s > 0.4 ? 0.06 : smoothstep(0, 0.4, 0.4 - s);
            }
            this.mats.emitWhite.emissiveIntensity = 2.4 * carLight;
        }
        this.train.lights.forEach((l, i) => {
            l.intensity = this.baseCarLight[i] * carLight * (this.state === 'ride' || this.docked ? 1 : 0.9);
        });

        // pooled hall lights and the rotunda's colour rig
        this._rig(dt, px, pz);
        if (this.at === 'B' && this.state !== 'ride') {
            this.rotunda.update(dt, this.time, px, pz);
            const near = this.rotunda.crystalNear(px, pz);
            if (near >= 0) this._wake(near);
        }
        this._doorLamps();
        this._showDoze();

        // displays once a second
        this.displayT -= dt;
        if (this.displayT <= 0) {
            this.displayT = 0.5;
            this._refreshDisplays();
        }
        // people sway with the train, the portal breathes
        for (const p of this.train.people) {
            const b = p.userData.body;
            if (b) b.scale.y = 1 + Math.sin(this.time * 1.4 + p.position.z) * (p.userData.cat ? 0.03 : 0.006);
            if (b && !p.userData.cat) b.rotation.z = Math.sin(this.time * 2.3 + p.position.z * 0.2) * 0.0012 * v;
        }
        this.portalMat.emissive.setHSL(0.72 - 0.15 * (0.5 + 0.5 * Math.sin(this.time * 0.8)), 0.9, 0.6);
        this.buskerGlad = Math.max(0, this.buskerGlad - dt);
        this.bowPhase = (this.bowPhase ?? 0) + dt * (this.buskerGlad > 0 ? 6 : 2.6);
        this.busker.rotation.z = Math.sin(this.bowPhase * 0.5) * 0.03;
        this.bow.position.set(Math.sin(this.bowPhase) * 0.07, 0, -Math.sin(this.bowPhase) * 0.045);      // along the bow itself

        // camera: the rattle of the carriage, plus a jolt on every rail joint
        if (this.state === 'ride' || this.state === 'arriving') {
            const sp = clamp(v / 24, 0, 1.3);
            this.shake = damp(this.shake, 0, 3, dt);
            const amp = this.calm.matches ? 0 : 0.0018 * sp + this.shake * 0.01;
            camera.position.x += Math.sin(this.time * 31) * amp + Math.sin(this.time * 12.7) * amp * 0.6;
            camera.position.y += Math.sin(this.time * 47) * amp * 0.9;
            if (!this.calm.matches) camera.rotation.z += Math.sin(this.time * 0.9) * 0.0035 * sp + Math.sin(this.time * 2.3) * 0.0018 * sp;
        } else this.shake = damp(this.shake, 0, 3, dt);

        // zones and sound
        this._zones(px, pz);
        const dBusker = Math.hypot(this.buskerPos.x - px, this.buskerPos.z - pz);
        const rx = Math.cos(controls.yaw), rz = -Math.sin(controls.yaw);
        const bx = (this.buskerPos.x - px) / (dBusker || 1), bz = (this.buskerPos.z - pz) / (dBusker || 1);
        const atA = this.at === 'A' && this.state !== 'ride' && this.state !== 'closing';
        const inRot = this.at === 'B' && this.state !== 'ride' && this.rotunda.inside(px, pz);
        const rotLevel = this.at === 'B' && this.state !== 'ride' ? clamp(1 - (Math.hypot(px - ROT.cx, pz) - 8) / 40, 0, 1) : 0;
        this.sound?.update(dt, {
            speed: rideNorm,
            v,
            inTrain,
            hall: this.state === 'ride' ? 0 : inRot ? 0.1 : 1,
            rot: rotLevel,
            finale: this.state === 'ride' && this.dir > 0 ? smoothstep(0.62, 1, this.zt / this.D) : 0,
            deep: this.zt / this.D,
            buskerGain: atA ? (0.75 / (1 + dBusker * 0.16)) * (inTrain && this.state !== 'docked' ? 0.3 : 1) : 0,
            buskerGlad: this.buskerGlad > 0,
            buskerPan: clamp(bx * rx + bz * rz, -1, 1),
            pass: passGain,
            passPan,
        });
    }

    _rideHints(f, u) {
        const once = (key, text, ms = 7000) => {
            if (this.firedHints.has(key)) return;
            this.firedHints.add(key);
            this.ui.hint(text, ms);
        };
        if (u > 0.012) once('lights', 'Lights flick past in the dark. The seats are free.', 5000);
        if (f > 0.115 && f < 0.14) once('moonwell', 'A dead platform slips by: Moonwell', 4500);
        if (f > 0.305 && f < 0.33) once('orchard', 'Old Orchard. Somebody left the lamp on.', 4500);
        if (f > 0.455) once('cavern', 'The walls fall away · look out of the window', 9000);
        if (f > 0.58 && f < 0.61) once('never', 'Never Street. The driver does not slow down.', 4500);
        if (f > 0.625) once('deep', 'The rock is humming', 5000);
        if (f > 0.75) once('colour', 'Colour is seeping into the tunnel', 6000);
    }

    /** The lamps over the platform doors: green to board, amber as they close, red on the move. */
    _doorLamps() {
        const m = this.train.doorLamp, s = this.state;
        const warn = s === 'closing-warn' || s === 'closing' || s === 'opening';
        m.emissive.setHex(warn ? 0xffa030 : s === 'docked' ? 0x30ff70 : 0xff3a28);
        m.emissiveIntensity = warn && !this.calm.matches ? 1.2 + Math.sin(this.time * 12) * 0.8 : s === 'docked' ? 1.8 : 0.9;
    }

    _zones(px, pz) {
        let key, name, sub, accent;
        if (this.state === 'ride' || (this.inTrainAisle(px, pz) && this.docked)) {
            key = 'train';
            name = 'The Violet Line';
            sub = '';
            accent = '#b79bff';
        } else if (this.at === 'B' && this.rotunda.inside(px, pz)) {
            key = 'rot';
            name = 'The Spectrum Rotunda';
            sub = 'A pool of swirling colour, and eight sleeping crystals';
            accent = '#7ff3ff';
        } else if (this.at === 'B' && px < -9.2) {
            key = 'corridor';
            name = 'The Passage';
            sub = '';
            accent = '#9a6bff';
        } else if (this.at === 'A' && px < -9.2) {
            key = 'stair';
            name = 'The Stair';
            sub = 'Up to the hut';
            accent = '#d9b46a';
        } else {
            key = this.at;
            name = this.at === 'A' ? 'Hearthside Station' : 'Prism Halt';
            sub = 'The Violet Line';
            accent = this.at === 'A' ? '#b79bff' : '#7ff3ff';
        }
        if (key !== this.zoneKey) {
            this.zoneKey = key;
            // the carriage only takes the corner of the screen, and a place just announced is not announced again
            if (key === 'train' || key === this.lastBanner) document.getElementById('hud-zone').textContent = name;
            else this.ui.zone(name, sub, accent);
            if (key !== 'train') this.lastBanner = key;
            if (key === 'rot' && this.rotunda.awake < 8 && !this.firedHints.has('pool')) {
                this.firedHints.add('pool');
                this.ui.hint(`${this.tapWord === 'tap' ? 'Tap' : 'Click'} the water, or walk up to the crystals · eight of them are asleep`, 9000);
            }
        }
    }

    /** Keeps four real lights on the nearest lamps (or circling the pool), fading one out before it moves. */
    _rig(dt, px, pz) {
        const rot = this.at === 'B' && this.state !== 'ride' && px < -9;
        if (rot) {
            const cols = this.rotunda.lightColors;
            this.rig.forEach((L, i) => {
                const a = this.time * 0.25 + i * 1.5708;
                L.position.set(ROT.cx + Math.cos(a) * 6.5, 3.4, Math.sin(a) * 6.5);
                L.color.copy(cols[i]);
                L.distance = 40;
                L.intensity = damp(L.intensity, 24, 3, dt);
                L.userData.lamp = null;
            });
            return;
        }
        const spots = [];
        for (const [hall, hallZ, color] of [[this.hallA, 0, 0xfff0dc], [this.hallB, this.D, 0xe6d8ff]]) {
            for (const l of hall.lamps) {
                const z = l.z + hallZ - this.zt;
                const d = (l.x - px) ** 2 + (z - pz) ** 2;
                if (d < 38 * 38) spots.push({ lamp: l, x: l.x, y: l.y, z, color, d });
            }
        }
        spots.sort((a, b) => a.d - b.d);
        const wanted = spots.slice(0, 4);
        const used = new Set();
        for (const L of this.rig) {
            const hit = wanted.find((s) => s.lamp === L.userData.lamp);
            if (hit) {
                used.add(hit);
                L.position.set(hit.x, hit.y, hit.z);
                L.userData.fade = 1;
            } else L.userData.fade = 0;
        }
        const free = wanted.filter((s) => !used.has(s));
        for (const L of this.rig) {
            if (!L.userData.fade && L.intensity < 0.4 && free.length) {
                const s = free.shift();
                L.userData.lamp = s.lamp;
                L.position.set(s.x, s.y, s.z);
                L.color.set(s.color);
                L.userData.fade = 1;
            }
            L.distance = 17;
            L.intensity = damp(L.intensity, L.userData.fade ? 13 * (this.state === 'ride' ? 0.7 : 1) : 0, 4, dt);
        }
    }
}

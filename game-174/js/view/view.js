// The view: a software-rendered chase camera on the road, and a slow look around the yard between legs.
// Reads G every frame and answers sim events with effects; never changes G.
//
// The picture is drawn by js/view/raster.js into a small ImageData (about 64 thousand pixels, whatever the
// screen's shape) and the canvas is scaled up to the window with no smoothing, so every pixel is a chunky,
// dithered, grainy block. The canvas is sized in px from visualViewport, never 100vw/100vh.

import { ROAD, CAR, ENEMY, HEART } from '../config.js';
import { toWorld, frameAt } from '../sim/track.js';
import { trackOf } from '../sim/drive.js';
import { darkness, maxFuel } from '../sim/car.js';
import { Raster, EMIT, NOFOG, DOOR } from './raster.js';
import * as M from './models.js';
import { buildLeg, drawGround, drawProps, drawSkyline, BIOME, terrain } from './scene.js';
import { hash3 } from '../rng.js';
import { Oddities } from './oddities.js';

const lerp = (a, b, t) => a + (b - a) * t;
const mixc = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
const BUDGET = { low: 36000, medium: 60000, high: 100000 };

// The sky through a day: hour → horizon, top, fog (0..255), ambient and moon/sun light (0..1).
const KEYS = [
    { h: 0, top: [4, 5, 10], hor: [18, 20, 30], amb: [0.12, 0.13, 0.19], sun: [0.14, 0.16, 0.24] },
    { h: 4.5, top: [8, 8, 16], hor: [26, 24, 36], amb: [0.13, 0.13, 0.19], sun: [0.14, 0.15, 0.2] },
    { h: 6.5, top: [52, 50, 72], hor: [168, 112, 92], amb: [0.3, 0.27, 0.28], sun: [0.45, 0.32, 0.25] },
    { h: 9, top: [82, 88, 98], hor: [146, 146, 142], amb: [0.42, 0.42, 0.44], sun: [0.4, 0.38, 0.34] },
    { h: 15, top: [78, 84, 94], hor: [140, 140, 136], amb: [0.4, 0.4, 0.42], sun: [0.4, 0.37, 0.32] },
    { h: 18.5, top: [48, 34, 58], hor: [176, 96, 66], amb: [0.28, 0.22, 0.24], sun: [0.5, 0.3, 0.2] },
    { h: 20.5, top: [14, 12, 26], hor: [56, 36, 52], amb: [0.16, 0.14, 0.2], sun: [0.18, 0.14, 0.2] },
    { h: 24, top: [4, 5, 10], hor: [18, 20, 30], amb: [0.12, 0.13, 0.19], sun: [0.14, 0.16, 0.24] },
];
function skyAt(hour) {
    const h = ((hour % 24) + 24) % 24;
    let i = 0;
    while (i < KEYS.length - 2 && KEYS[i + 1].h <= h) i++;
    const A = KEYS[i], B = KEYS[i + 1], t = (h - A.h) / (B.h - A.h);
    return { top: mixc(A.top, B.top, t), hor: mixc(A.hor, B.hor, t), amb: mixc(A.amb, B.amb, t), sun: mixc(A.sun, B.sun, t) };
}

const WEATHER = {
    clear: { far: 175, near: 30, tint: null, k: 0 },
    rain: { far: 105, near: 14, tint: [70, 78, 88], k: 0.35 },
    fog: { far: 72, near: 6, tint: [120, 124, 128], k: 0.55 },
    dust: { far: 92, near: 10, tint: [150, 112, 74], k: 0.5 },
    ash: { far: 120, near: 18, tint: [92, 90, 90], k: 0.3 },
};

/** The stretch of road [sA, sB] worth drawing: everything along it that comes within the fog of the eye
 *  (ex, ez) looking along (fx, fz). Straight on, that is the fog's own distance ahead; round a bend the road
 *  comes back toward the eye, so it reaches further along, and after a hairpin the leg behind is in view. */
export function reach(T, s, len, ex, ez, fx, fz, fogFar) {
    const lim = fogFar + 60, lim2 = lim * lim;            // the widest scenery stands about 60 m off the road
    const near = (x, back) => {
        const F = frameAt(T, x), dx = F.x - ex, dz = F.z - ez;
        return dx * dx + dz * dz < lim2 && (!back || dx * fx + dz * fz > -40);
    };
    let sB = s + fogFar + 10, sA = s - 25;
    const end = Math.min(len, s + fogFar * 3);
    for (let x = sB; x <= end; x += 8) if (near(x, false)) sB = Math.min(len + 120, x + 12);
    for (let x = sA - 8, lo = Math.max(0, s - fogFar * 2.5); x >= lo; x -= 8) if (near(x, true)) sA = Math.max(0, x - 12);
    return [sA, sB];
}

export class View {
    constructor(canvas) {
        this.canvas = canvas;
        this.ctx = canvas.getContext('2d', { alpha: false });
        this.R = new Raster();
        this.quality = 'medium';
        this.fx = [];
        this.legKey = null;
        this.odd = new Oddities();        // paper, crows, a deer, moths, jellyfish, lightning
        this.L = null;
        this.cam = { h: 0, x: 0, y: 0, z: 0, init: false, fh: 0, finit: false };
        this.shake = 0;
        this.red = 0;
        this.white = 0;
        this.muzzle = 0;
        this.hp = new Map();
        this.hitT = new Map();
        this.drops = [];
        this.fade = 0;
        this.resize();
        const onResize = () => this.resize(true);
        window.addEventListener('resize', onResize);
        window.visualViewport?.addEventListener('resize', onResize);
    }

    setQuality(q) { if (BUDGET[q] && q !== this.quality) { this.quality = q; this.resize(true); } }

    resize(force = false) {
        const vv = window.visualViewport;
        const w = Math.max(1, Math.round(vv ? vv.width : innerWidth));
        const h = Math.max(1, Math.round(vv ? vv.height : innerHeight));
        if (!force && w === this.w && h === this.h) return;
        this.w = w; this.h = h;
        this.canvas.style.width = w + 'px';
        this.canvas.style.height = h + 'px';
        const budget = BUDGET[this.quality];
        const H = Math.max(90, Math.round(Math.sqrt(budget * h / w)));
        const W = Math.max(90, Math.round(H * w / h));
        this.canvas.width = W; this.canvas.height = H;
        this.R.resize(W, H);
        // vertical field of view about 62° on a wide screen; on a tall one the width keeps 74°
        this.focal = Math.min(H / 2 / Math.tan((31 * Math.PI) / 180), W / 2 / Math.tan((37 * Math.PI) / 180));
        // inside the car the windscreen is the picture: a little wider than the chase camera on a wide screen,
        // and narrower on a tall one, where a 74° width would leave a thin strip of glass between roof and dash
        this.focalIn = Math.max(this.focal * 0.86, Math.min(H / 2 / Math.tan((35 * Math.PI) / 180), W / 2 / Math.tan((27 * Math.PI) / 180)));
    }

    /** CSS px → internal pixel (for the tests). */
    get scale() { return this.canvas.width / this.w; }

    // ------------------------------------------------------------------ events → effects
    onEvents(G, events) {
        const D = G.drive, T = D && trackOf(G);
        const W = (s, d, up = 1) => T ? toWorld(T, s, d, up) : null;
        for (const e of events) {
            switch (e.type) {
                case 'shot': {
                    this.muzzle = 1;
                    if (!T) break;
                    const car = D.car, F = this.carFrame(G);
                    const m = M.muzzle(F, D.tur.ang);
                    const p = W(e.s, e.d, e.alt);
                    this.fx.push({ k: 'tracer', a: m, b: [p.x + (e.hit ? 0 : Math.sin(car.s * 7) * 1.5), p.y, p.z], life: 0.07, max: 0.07 });
                    if (e.hit) this.burst(p, e.what === 'drone' || e.what === 'sentinel' || e.what === 'heart' ? [255, 220, 120] : [90, 30, 25], 4, 3);
                    break;
                }
                case 'kill': {
                    const p = W(e.s, e.d, 1);
                    if (!p) break;
                    if (e.what === 'wraith') this.burst(p, [190, 220, 255], 16, 5, -1);
                    else if (e.what === 'drone' || e.what === 'sentinel') { this.burst(p, [255, 160, 60], 18, 9); this.burst(p, [60, 60, 60], 8, 3); }
                    else this.burst(p, [70, 22, 20], 12, 5);
                    break;
                }
                case 'splat': { const p = W(e.s, e.d, 0.8); if (p) this.burst(p, [80, 20, 18], 16, 7); this.shake = Math.max(this.shake, 0.25); break; }
                case 'crash': { const p = W(e.s, e.d, 0.8); if (p) this.burst(p, [255, 200, 120], 14, 8); this.shake = Math.max(this.shake, 0.6); break; }
                case 'boom': { const p = W(e.s, e.d, 1.5); if (p) { this.burst(p, [255, 150, 50], 24, 10); this.burst(p, [50, 50, 50], 10, 4); } this.shake = 0.7; break; }
                case 'hole': {
                    this.shake = Math.max(this.shake, e.hard ? 0.3 + Math.min(0.3, e.v / 60) : 0.08);
                    const p = W(e.s, e.d, 0.2);
                    if (p && e.hard) this.burst(p, [95, 88, 76], 7, 3);
                    break;
                }
                case 'skid': {
                    for (const w of [-0.85, 0.85]) { const p = W(D.car.s - 1.4, D.car.d + w, 0.15); if (p) this.burst(p, [150, 150, 152], 3, 1.5, -0.5); }
                    break;
                }
                case 'gateopen': { const p = W(e.s, D.car.d, 0.4); if (p) this.burst(p, [110, 100, 85], 10, 2.5); break; }
                case 'hurt': this.red = Math.min(0.5, this.red + e.dmg * 0.025); break;
                case 'drain': { const p = W(e.s, e.d, 1.2); if (p) this.burst(p, [160, 200, 255], 20, 4, -2); break; }
                case 'pickup': { const p = W(e.s, e.d, 0.8); if (p) this.burst(p, e.kind === 'fuel' ? [255, 140, 90] : e.kind === 'ammo' ? [200, 255, 120] : [255, 220, 140], 12, 4, -3); break; }
                case 'heart': this.white = 1; this.shake = 1.2; break;
                case 'leg': this.fx.length = 0; this.cam.init = false; this.hp.clear(); break;
                case 'stranded': this.fade = 1; break;
            }
        }
    }

    burst(p, col, n, speed, grav = 9) {
        for (let i = 0; i < n; i++) {
            const a = Math.random() * Math.PI * 2, u = Math.random() * 2 - 1, v = speed * (0.4 + Math.random() * 0.6);
            const k = Math.sqrt(1 - u * u);
            this.fx.push({ k: 'p', x: p.x, y: p.y, z: p.z, vx: Math.cos(a) * k * v, vy: Math.abs(u) * v * 0.8, vz: Math.sin(a) * k * v, life: 0.5 + Math.random() * 0.5, max: 1, c: col, g: grav, size: 0.12 + Math.random() * 0.1 });
        }
        if (this.fx.length > 500) this.fx.splice(0, this.fx.length - 500);
    }

    carFrame(G) {
        const D = G.drive, T = trackOf(G), c = D.car;
        const P = toWorld(T, c.s, c.d);
        return { x: P.x, y: P.y, z: P.z, h: P.h + c.a };
    }

    // ------------------------------------------------------------------ lighting
    light(G, biome, weather, lamps) {
        const R = this.R, L = R.L;
        const sky = skyAt(G.hour);
        const W = WEATHER[weather] || WEATHER.clear;
        const dark = darkness(G.hour);
        let hor = sky.hor, top = sky.top;
        if (W.tint) { hor = mixc(hor, mixc(W.tint, hor, dark), W.k); top = mixc(top, hor, W.k * 0.6); }
        if (biome === 'choir') { hor = mixc(hor, [12, 40, 48], 0.7); top = mixc(top, [2, 8, 12], 0.7); }
        if (biome === 'desert') hor = mixc(hor, [180, 140, 100], 0.15 * (1 - dark));
        if (biome === 'forest') { hor = mixc(hor, [20, 30, 26], 0.3); }
        const dim = weather === 'rain' || weather === 'fog' ? 0.8 : 1;
        L.amb = sky.amb.map((v) => v * dim);
        L.sun = sky.sun.map((v) => v * dim);
        const sh = ((G.hour % 24) + 24) % 24;
        const ang = ((sh - 6) / 12) * Math.PI;
        L.sunDir = [Math.cos(ang) * 0.6, Math.max(0.25, Math.abs(Math.sin(ang))), -0.5];
        L.fog = hor;
        L.fogFar = W.far * (biome === 'forest' ? 0.8 : 1) * (1 - dark * 0.18);
        L.fogNear = W.near;
        this.dark = dark;
        this.weather = weather;
        return { top, hor, dark };
    }

    // ------------------------------------------------------------------ frame
    frame(G, dt, time, opts = {}) {
        this.resize();
        const R = this.R;
        this.shake = Math.max(0, this.shake - dt * 2.5);
        this.red = Math.max(0, this.red - dt * 1.2);
        this.white = Math.max(0, this.white - dt * 0.8);
        this.muzzle = Math.max(0, this.muzzle - dt * 18);
        this.fade = Math.max(0, this.fade - dt * 0.7);
        R.grain = opts.grain ?? 12;
        R.levels = opts.levels ?? 22;
        this.camMode = opts.cam || 'chase';
        this.call = !!opts.call;          // Ivy is waiting on another frequency: the dash radio blinks
        if ((G.mode === 'drive' || G.won) && G.drive) this.drawDrive(G, dt, time);
        else this.drawYard(G, dt, time);
        if (this.red > 0) R.tint(160, 10, 8, this.red);
        if (this.white > 0) R.tint(220, 250, 255, this.white * 0.8);
        if (this.odd.flash > 0) R.tint(205, 215, 245, this.odd.flash * 0.55);
        if (this.fade > 0) R.tint(0, 0, 0, this.fade);
        if (opts.dim) R.tint(0, 0, 0, opts.dim);
        R.post();
        this.ctx.putImageData(R.img, 0, 0);
    }

    drawSky(G, sky, ex, ey, ez, horizonY, biome, seed, time) {
        const R = this.R;
        R.sky(sky.top, sky.hor, horizonY);
        // stars and the moon when it's dark and the sky is open
        if (sky.dark > 0.55 && this.weather !== 'fog' && this.weather !== 'rain') {
            const a = (sky.dark - 0.55) / 0.45;
            const yaw = this.cam.h;
            for (let i = 0; i < 70; i++) {
                const sx = ((hash3(i, 1, 5) * 4 - yaw / Math.PI) % 2 + 2) % 2 * R.W;
                const sy = hash3(i, 2, 5) * horizonY * 0.85;
                if (sx < R.W) R.dot2(sx, sy, 0, 0.6, 200, 205, 220, a * (0.3 + hash3(i, 3, 5) * 0.5) * (0.8 + 0.2 * Math.sin(time * 2 + i)));
            }
            const mx = ((0.3 - yaw / (Math.PI * 2)) % 1 + 1) % 1 * R.W * 1.8 - R.W * 0.4;
            R.dot2(mx, horizonY * 0.3, 0, 10, 210, 215, 225, a * 0.18);
            R.dot2(mx, horizonY * 0.3, 0, 4, 230, 232, 236, a * 0.85);
        }
        drawSkyline(R, BIOME[biome].sky, seed, ex, ey, ez, R.L.fog, time);
    }

    drawDrive(G, dt, time) {
        const R = this.R, D = G.drive, T = trackOf(G), car = D.car;
        const key = D.seed + ':' + D.edge + ':' + D.from;
        if (key !== this.legKey) {
            this.legKey = key;
            this.odd.reset();
            this.L = buildLeg(D, T, G.world.nodes[D.to].kind, G.world.nodes[D.from].kind);
            this.cam.init = false;
        }
        const L = this.L;
        const sky = this.light(G, D.biome, D.weather, G.up?.lamps || 0);
        // ---- camera: behind and above, easing round the bends
        const F = this.carFrame(G);
        const rf = frameAt(T, car.s);
        const want = rf.h + car.a * 0.55;
        const C = this.cam;
        if (!C.init) { C.h = want; C.init = true; }
        let dh = want - C.h;
        while (dh > Math.PI) dh -= Math.PI * 2; while (dh < -Math.PI) dh += Math.PI * 2;
        C.h += dh * Math.min(1, dt * 4);
        const inside = this.camMode === 'cockpit';
        const shk = this.shake * (inside ? 0.12 : 0.25);
        const jx = (Math.random() - 0.5) * shk, jy = (Math.random() - 0.5) * shk;
        let ex, ey, ez, sx, sz;
        const bob = inside ? Math.sin(time * 13) * 0.012 * Math.min(1, car.v / 8) : 0;
        if (inside) {
            // the driver's seat: look where the car points, a little into the bend, a little down at the road
            let dc = F.h - C.fh;
            while (dc > Math.PI) dc -= Math.PI * 2; while (dc < -Math.PI) dc += Math.PI * 2;
            C.fh = C.finit ? C.fh + dc * Math.min(1, dt * 12) : F.h;
            C.finit = true;
            const look = C.fh + (want - car.a * 0.55 - F.h) * 0.25;
            [ex, ey, ez] = M.at(F, M.EYE.x, M.EYE.y + bob, M.EYE.z);
            ex += jx; ey += jy;
            sx = Math.sin(look); sz = Math.cos(look);
            R.camera(ex, ey, ez, ex + sx * 10, ey - 0.55, ez + sz * 10, this.focalIn, -car.steer * car.v * 0.0012);
        } else {
            C.finit = false;
            const back = 7.2 + car.v * 0.06, up = 3.0 + car.v * 0.03;
            sx = Math.sin(C.h); sz = Math.cos(C.h);
            ex = F.x - sx * back + jx; ez = F.z - sz * back; ey = F.y + up + jy;
            R.camera(ex, ey, ez, F.x + sx * 10, F.y + 1.1, F.z + sz * 10, this.focal, -car.a * 0.06);
        }
        // headlights
        const lampsLvl = G.up?.lamps || 0;
        const [lx, ly, lz] = M.at(F, 0, 0.8, 2.2);
        const ld = [Math.sin(F.h), -0.1, Math.cos(F.h)];
        const ll = Math.hypot(...ld);
        R.L.lamp = {
            x: lx, y: ly, z: lz, dx: ld[0] / ll, dy: ld[1] / ll, dz: ld[2] / ll,
            cos0: Math.cos(0.55 + lampsLvl * 0.04), cos1: Math.cos(0.25), range: 20 + lampsLvl * 6,
            power: 0.5 + sky.dark * 7, r: 1, g: 0.88, b: 0.66,
        };
        const [mx, my, mz] = M.muzzle(F, D.tur.ang);
        R.L.flash = { x: mx, y: my, z: mz, range: 9, power: this.muzzle * 1.6, r: 1, g: 0.8, b: 0.5 };
        // ---- sky, ground, props
        const hz = R.project(ex + sx * 2000, ey, ez + sz * 2000);
        const horizonY = hz ? Math.max(4, Math.min(R.H, hz[1])) : R.H / 2;
        this.drawSky(G, sky, ex, ey, ez, horizonY, D.biome, D.seed, time);
        const far = R.L.fogFar + 10;
        // what can be seen: by distance from the eye, not along the road, so the far side of a bend or the
        // other leg of a hairpin is drawn while it is still in the fog, not when it is suddenly near
        const [sA, sB] = reach(T, car.s, D.len, ex, ez, sx, sz, R.L.fogFar);
        drawGround(R, L, car.s, sA, sB, time);
        drawProps(R, L, sA, sB, time, sky.dark, car.s + Math.max(120, R.L.fogFar * 0.75));
        // ---- wrecks, pickups, the dead
        for (const o of D.obs) {
            if (o.s < sA || o.s > sB) continue;
            const P = toWorld(T, o.s, o.d);
            M.wreck(R, { x: P.x, y: P.y, z: P.z, h: P.h + o.rot }, o.kind, (o.s * 13) | 0);
        }
        // ---- the road's own trouble: holes in it and gates across it
        const wet = D.weather === 'rain';
        for (const h of D.holes || []) {
            if (h.s < car.s - 8) continue;
            if (h.s > car.s + Math.min(far, 120)) break;
            const P = toWorld(T, h.s, h.d);
            M.hole(R, { x: P.x, y: P.y, z: P.z, h: P.h }, h.r, (h.s * 97) | 0, wet);
        }
        // cracks across the broken stretches: only paint, the holes are what bite
        for (const r of D.rough || []) {
            if (r.s1 < car.s - 8 || r.s0 > car.s + 45) continue;
            for (let s = Math.max(r.s0, Math.ceil((car.s - 8) / 2.5) * 2.5); s < Math.min(r.s1, car.s + 45); s += 2.5) {
                const fade = 0.6 * Math.min(1, (car.s + 45 - s) / 25);
                const n = (s * 4) | 0, h = hash3(n, 77, D.seed);
                if (h < 0.35) continue;
                let ps = s, pd = (h - 0.5) * 2 * (ROAD.half - 0.6);
                let A = toWorld(T, ps, pd, 0.04);
                for (let k = 0; k < 4; k++) {
                    ps += 0.5 + hash3(n, k, 3) * 0.9;
                    pd += (hash3(n, k, 4) - 0.5) * 1.6;
                    const B = toWorld(T, ps, pd, 0.04);
                    R.line(A.x, A.y, A.z, B.x, B.y, B.z, 14, 13, 12, fade);
                    A = B;
                }
            }
        }
        for (const g of D.gates || []) {
            if (g.s < sA || g.s > sB) continue;
            const Fg = frameAt(T, g.s);
            M.roadGate(R, { x: Fg.x, y: Fg.y, z: Fg.z, h: Fg.h }, g.kind, g.open, g.burst, (g.s * 13) | 0);
        }
        for (const p of D.picks) {
            if (p.taken || p.s < sA || p.s > sB) continue;
            const P = toWorld(T, p.s, p.d);
            M.pickup(R, P.x, P.y, P.z, p.kind, time + p.s);
        }
        for (const e of D.ents) {
            if (e.hp <= 0 || e.s < sA || e.s > sB) continue;
            const def = ENEMY[e.type];
            const last = this.hp.get(e.id);
            if (last != null && e.hp < last) this.hitT.set(e.id, 0.12);
            this.hp.set(e.id, e.hp);
            const ht = Math.max(0, (this.hitT.get(e.id) || 0) - dt);
            this.hitT.set(e.id, ht);
            const P = toWorld(T, e.s, e.d, e.type === 'drone' ? e.alt || 4 : 0);
            const y = e.type === 'drone' ? P.y : P.y + terrain(L, e.s, e.d);
            const face = P.h + Math.atan2(car.d - e.d, car.s - e.s);
            const Fe = { x: P.x, y, z: P.z, h: face };
            switch (e.type) {
                case 'shambler': case 'runner': case 'brute': M.corpse(R, Fe, e.ph + e.id, e.type, ht); break;
                case 'wraith': M.wraith(R, Fe, e.ph + e.id); break;
                case 'drone': M.drone(R, Fe, e.ph + e.id); break;
                case 'sentinel': M.sentinel(R, Fe, e.ph + e.id); break;
                case 'heart': M.heart(R, P.x, P.y + 6, P.z, time, e.hp / def.hp); break;
            }
        }
        // ---- the things that are nobody's business: paper, birds, a deer, moths, jellyfish, lightning
        this.odd.frame(R, { T, L, car, F, dt, time, dark: sky.dark, weather: D.weather, biome: D.biome, horizonY });
        // ---- the car
        if (inside) M.cockpit(R, F, time, { steer: car.steer, speed: car.v, fuel: G.fuel / Math.max(1, maxFuel(G)), bob, lit: 1 - sky.dark, flash: this.muzzle + this.odd.flash, call: this.call });
        else M.car(R, F, D.tur.ang, time, { flash: this.muzzle, lamps: true, brake: (car.thr === 0 && car.v > 2), cargo: G.cargo.length, steer: car.steer });
        // ---- effects
        this.drawFx(dt);
        this.drawWeather(G, D, dt, car, horizonY);
    }

    drawFx(dt) {
        const R = this.R;
        for (let i = this.fx.length - 1; i >= 0; i--) {
            const f = this.fx[i];
            f.life -= dt;
            if (f.life <= 0) { this.fx.splice(i, 1); continue; }
            if (f.k === 'tracer') {
                R.line(f.a[0], f.a[1], f.a[2], f.b[0], f.b[1], f.b[2], 255, 230, 150, Math.min(1, f.life / f.max + 0.3));
            } else {
                f.vy -= f.g * dt;
                f.x += f.vx * dt; f.y += f.vy * dt; f.z += f.vz * dt;
                R.dot(f.x, f.y, f.z, f.size, f.c[0], f.c[1], f.c[2], Math.min(1, f.life * 2));
            }
        }
    }

    drawWeather(G, D, dt, car, horizonY) {
        const R = this.R, W = R.W, H = R.H;
        const w = D.weather;
        const want = w === 'rain' ? 140 : w === 'ash' ? 90 : w === 'dust' ? 70 : 0;
        while (this.drops.length < want) this.drops.push({ x: Math.random() * W, y: Math.random() * H, z: 0.3 + Math.random() * 0.7 });
        this.drops.length = Math.min(this.drops.length, want);
        const v = car.v;
        for (const d of this.drops) {
            if (w === 'rain') {
                const fall = (220 + v * 6) * d.z * dt * H / 200;
                const sxv = (d.x - W / 2) / W * v * 4 * d.z * dt;
                d.y += fall; d.x += sxv;
                const len = 3 + d.z * 5;
                R.line2(d.x, d.y, 0, d.x - sxv * 2, d.y - len, 0, 170, 180, 195, 0.18 + d.z * 0.22);
            } else if (w === 'ash') {
                d.y += 12 * d.z * dt * H / 200; d.x += (Math.sin(d.y * 0.05 + d.z * 9) * 8 + (d.x - W / 2) / W * v * 2) * dt;
                R.dot2(d.x, d.y, 0, 0.6 + d.z * 0.7, 160, 158, 152, 0.35 + d.z * 0.3);
            } else {
                d.x -= (60 + v * 3) * d.z * dt * W / 300; d.y += Math.sin(d.x * 0.1) * 0.3;
                R.line2(d.x, d.y, 0, d.x + 6 * d.z, d.y, 0, 190, 150, 105, 0.15 + d.z * 0.15);
            }
            if (d.y > H + 6 || d.x < -10 || d.x > W + 10) { d.y = -Math.random() * 20; d.x = Math.random() * W; if (w === 'dust') { d.x = W + 5; d.y = Math.random() * H; } }
        }
    }

    // ------------------------------------------------------------------ between legs
    drawYard(G, dt, time) {
        const R = this.R;
        const node = G.world?.nodes?.[G.at];
        const kind = node?.kind || 'haven';
        const biome = node?.biome && BIOME[node.biome] ? node.biome : 'wastes';
        const weather = biome === 'coast' ? 'rain' : biome === 'desert' ? 'clear' : biome === 'forest' ? 'fog' : 'ash';
        const sky = this.light(G, biome, weather, 0);
        R.L.fogFar = 90; R.L.fogNear = 12;
        const a = time * 0.07 + (G.at || 0);
        const ex = Math.sin(a) * 9.5, ez = Math.cos(a) * 9.5 - 1, ey = 3.1 + Math.sin(time * 0.2) * 0.3;
        R.camera(ex, ey, ez, 0, 1.0, 0, this.focal);
        this.cam.h = Math.atan2(-ex, -ez);
        R.L.lamp = null;
        const fire = 0.8 + Math.sin(time * 11) * 0.12 + Math.sin(time * 23) * 0.08;
        R.L.flash = kind === 'haven' ? { x: -4, y: 1.2, z: 3, range: 7, power: 1.3 * fire, r: 1, g: 0.6, b: 0.3 } : null;
        const hz = R.project(ex - ex * 100, ey, ez - ez * 100);
        const horizonY = hz ? Math.max(4, Math.min(R.H, hz[1])) : R.H / 2;
        this.drawSky(G, sky, ex, ey, ez, horizonY, biome, (G.seed | 0) + (G.at | 0) * 31, time);
        const B = BIOME[biome];
        // the yard: a patch of tiles
        for (let i = -6; i < 6; i++) for (let j = -6; j < 6; j++) {
            const c = (hash3(i, j, G.at | 0) > 0.5 ? B.ground : B.ground2);
            const x0 = i * 5, z0 = j * 5;
            M.quad(R, x0, 0, z0, x0 + 5, 0, z0, x0 + 5, 0, z0 + 5, x0, 0, z0 + 5, Math.abs(i) < 1 && true ? [0.17, 0.17, 0.18] : c);
        }
        const F = { x: 0, y: 0, z: 0, h: 0.4 };
        M.car(R, F, Math.sin(time * 0.3) * 0.6, 0, { lamps: kind === 'haven', cargo: G.cargo?.length || 0 });
        if (kind === 'haven') {
            // walls of scrap, a gate lamp, a fire barrel, and a window or two still lit
            const wall = [0.26, 0.22, 0.18];
            for (let k = 0; k < 14; k++) {
                const ang = (k / 14) * Math.PI * 2;
                if (k === 3) continue;
                M.box(R, Math.cos(ang) * 17, 2, Math.sin(ang) * 17, 3.6, 2 + (k % 3) * 0.4, 0.4, -ang + Math.PI / 2, k & 1 ? wall : [0.22, 0.2, 0.17]);
            }
            M.box(R, -4, 0.55, 3, 0.4, 0.55, 0.4, 0, [0.25, 0.2, 0.18]);
            for (let i = 0; i < 4; i++) R.dot(-4 + Math.sin(time * 5 + i) * 0.15, 1.3 + i * 0.25, 3, 0.5 - i * 0.08, 255, 150 - i * 25, 60, 0.7);
            M.box(R, 6, 2.5, -7, 3, 2.5, 2.5, 0.3, [0.28, 0.25, 0.22]);
            M.panel(R, 4.7, 2.6, -5.6, 0.4, 0.45, 0.3, [0.95, 0.7, 0.35], EMIT);
            R.dot(4.7, 2.6, -5.6, 1.5, 255, 180, 90, 0.3);
            M.box(R, -9, 2, -6, 2.5, 2, 2.2, -0.4, [0.24, 0.22, 0.2]);
            M.panel(R, -7.2, 2.4, -4.9, 0.35, 0.4, -0.4, [0.95, 0.7, 0.35], EMIT);
            // a string of bulbs
            for (let i = 0; i < 9; i++) {
                const x = -8 + i * 2, y = 4.5 - Math.sin((i / 8) * Math.PI) * 0.8;
                R.dot(x, y, -2, 0.35, 255, 200, 120, 0.6 + 0.3 * Math.sin(time * 2 + i));
            }
        } else {
            const c = [0.24, 0.23, 0.22];
            M.box(R, 8, 5, -4, 3.5, 5, 3, 0.2, c);
            M.box(R, -8, 3.5, -5, 3, 3.5, 3.5, -0.3, [0.27, 0.25, 0.23]);
            M.box(R, -2, 2, -12, 4, 2, 2, 0.1, [0.2, 0.2, 0.2]);
            M.panel(R, 4.6, 2.2, -3.3, 0.4, 0.5, 0.2, [0.9, 0.62, 0.3], EMIT);
            R.dot(4.6, 2.2, -3.3, 1.2, 255, 170, 80, 0.25);
        }
        this.drawFx(dt);
        // weather over the yard
        const fake = { weather, edge: 0 };
        this.drawWeather(G, fake, dt, { v: 0 }, horizonY);
    }
}

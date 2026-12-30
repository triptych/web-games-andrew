/**
 * player.js — the walker's body: acceleration, slopes, steps, walls, stairs, the cave, benches.
 * `camera.pos` is the true eye position; head bob is added on top for the renderer only (eye()).
 */
import { PLAYER_EYE_HEIGHT as EYE, PLAYER_RADIUS as RAD, PLAYER_SPEED, PLAYER_SPRINT_MULT, GRAVITY, JUMP_SPEED, WADE_FLOOR } from '../config.js';
import { playFootstep, playSplash, playLand } from '../sounds.js';
import { TOWER } from '../world/structures.js';
import { settings } from './settings.js';

const TAU = Math.PI * 2, STEP = 0.62;

export class Player {
    constructor(camera, world, spawn) {
        this.cam = camera; this.world = world; this.vx = this.vz = this.vy = 0; this.grounded = true;
        this.keys = new Set(); this.stick = [0, 0]; this.stride = 0; this.bobAmt = 0; this.dip = 0; this.bench = null; this.cave = false; this.surface = 'grass'; this.speed = 0;
        camera.pos = [spawn[0], world.h(spawn[0], spawn[2]) + EYE, spawn[2]];
        this.enabled = false;
        window.addEventListener('keydown', (e) => { if (!this.enabled || e.ctrlKey || e.metaKey || e.altKey) return; if (e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault(); this.keys.add(e.code); });
        window.addEventListener('keyup', (e) => this.keys.delete(e.code));
        window.addEventListener('blur', () => this.release());
    }
    release() { this.keys.clear(); this.stick = [0, 0]; }
    get inCave() { return this.cave; }

    /** After a load or a teleport: work out what we are standing in. */
    settle() {
        const p = this.cam.pos; this.vx = this.vz = this.vy = 0; this.bench = null;
        this.cave = this.world.isInsideCave(p);
        const f = this.floor(p[0], p[2], p[1] - EYE + 0.4);
        if (f.y > p[1] - EYE - 0.05 || p[1] - EYE - f.y > 3) p[1] = f.y + EYE;
    }

    /** The surface underfoot at (x, z) for feet at height `feet`: { y, kind }. */
    floor(x, z, feet) {
        const w = this.world, s = w.sites;
        if (this.cave) { const c = w.caveAt(x, z); return { y: c.y, kind: 'rock' }; }
        // The ground climbs over the cave mouth; feet at floor level go under it.
        if (Math.hypot(x - s.cave.x, z - s.cave.z) < 6 && feet < s.cave.y + 1.3) { const c = w.caveAt(x, z), t = (x - s.cave.x) * s.cave.dir[0] + (z - s.cave.z) * s.cave.dir[1]; if (t > -0.7 && c.d < c.r) return { y: c.y, kind: 'rock' }; }
        for (const n of ['library', 'museum']) {
            const b = s[n], [u, v] = b.local(x, z);
            if (Math.abs(u) < b.floor.w / 2 + 0.2 && Math.abs(v) < b.floor.d / 2 + 0.2) return { y: b.y + 0.02, kind: 'wood' };
            if (n === 'museum' && Math.abs(u) < 7 && v > 0 && v < 8.4) return { y: b.y - 0.02, kind: 'stone' };
        }
        const [pu, pv] = s.pier.local(x, z);
        if (Math.abs(pu) < 1.08 && pv > -0.35 && pv < s.pier.len + 0.1 && feet > s.pier.y - 0.95) return { y: s.pier.y + 0.05, kind: 'wood' };
        const l = s.lighthouse, dx = x - l.x, dz = z - l.z, r = Math.hypot(dx, dz);
        if (r < TOWER.gallery + 0.2) {
            const st = this._stair(l, dx, dz, r, feet);
            if (st !== null) return { y: st, kind: 'stone' };
            if (r < 4.2) return { y: l.y + 0.08, kind: 'stone' };
        }
        const y = w.h(x, z);
        if (w.land.wet[w.land._k(x, z)] > 0.5) for (const q of w.steps) if (Math.hypot(q.x - x, q.z - z) < 0.62) return { y: Math.max(y, q.y + 0.02), kind: 'stone' };
        return { y, kind: y < 0.02 ? 'water' : y < 2.3 ? 'sand' : w.land.wet[w.land._k(x, z)] > 0.86 ? 'water' : w.land.wear[w.land._k(x, z)] > 0.88 ? 'dirt' : w.grassAt(x, z) < 45 ? 'rock' : 'grass' };
    }

    /** Height of the lighthouse stair or gallery here, if our feet could be on it. */
    _stair(l, dx, dz, r, feet) {
        const f = feet - l.y, a = (((Math.atan2(dx, dz) - l.rot) % TAU) + TAU) % TAU, end = (TOWER.turns * TAU) % TAU, back = ((end - a) % TAU + TAU) % TAU;
        if (f > TOWER.h - 1 && (back > 1.35 || r < TOWER.stairIn - 0.05)) return l.y + TOWER.h;
        let best = null;
        for (let k = 0; k <= TOWER.turns; k++) { const t = (a + k * TAU) / (TOWER.turns * TAU); if (t > 1) break; const y = t * TOWER.h + 0.1; if (y <= f + STEP + 0.12) best = y; }
        return best === null ? null : l.y + best;
    }

    /** Push (x, z) out of anything solid. */
    _collide(x, z, feet) {
        const w = this.world;
        if (this.cave) {
            // The tunnel wall: slide along it. The only way out is the mouth.
            // The last stretch draws in to a rounded end: stop short of it, and narrow with it.
            const P = w.cavePath, e = P[P.length - 1], b = P[P.length - 2], el = Math.hypot(e.x - b.x, e.z - b.z), ex = (e.x - b.x) / el, ez = (e.z - b.z) / el, over = (x - e.x) * ex + (z - e.z) * ez + 2.1;
            if (over > 0 && w.caveAt(x, z).i > P.length - 6) { x -= ex * over; z -= ez * over; }
            // Then the rock itself decides: look from the middle of the passage toward the walker.
            for (let n = 0; n < 2; n++) { const c = w.caveAt(x, z); if (c.d < 0.4 || c.i < 0.05) break; const dx = (x - c.x) / c.d, dz = (z - c.z) / c.d, lim = Math.min(c.r * 0.86 - 0.3, w.caveWall(c.x, c.y, c.z, dx, dz) - 0.5); if (c.d <= lim) break; const k = Math.max(0.05, lim); x = c.x + dx * k; z = c.z + dz * k; }
            return [x, z];
        }
        for (let n = 0; n < 2; n++) {
            for (const s of w.solidsNear(x, z)) { if (s.h && feet > w.h(s.x, s.z) + s.h) continue; const dx = x - s.x, dz = z - s.z, d = Math.hypot(dx, dz), m = s.r + RAD; if (d < m && d > 1e-4) { x = s.x + dx / d * m; z = s.z + dz / d * m; } }
            for (const [ax, az, bx, bz] of w.walls) {
                if (Math.min(ax, bx) - 1 > x || Math.max(ax, bx) + 1 < x || Math.min(az, bz) - 1 > z || Math.max(az, bz) + 1 < z) continue;
                const ex = bx - ax, ez = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * ex + (z - az) * ez) / (ex * ex + ez * ez))), dx = x - ax - ex * t, dz = z - az - ez * t, d = Math.hypot(dx, dz), m = RAD + 0.17;
                if (d < m && d > 1e-4) { x += dx / d * (m - d); z += dz / d * (m - d); }
            }
        }
        const l = w.sites.lighthouse, dx = x - l.x, dz = z - l.z, r = Math.hypot(dx, dz);
        if (r < 5) {
            const f = feet - l.y, wall = TOWER.r + (TOWER.r1 - TOWER.r) * Math.max(0, Math.min(1, f / TOWER.h)) + RAD; let m = r;
            if (f > TOWER.h - 0.6) m = Math.max(1.35 + RAD, Math.min(TOWER.gallery - 0.35, r));
            else if (f > 1) m = Math.max(wall, Math.min(TOWER.stairOut - 0.3, r));
            else { m = Math.max(wall, r); if (r < 4.05) { const a = (((Math.atan2(dx, dz) - l.rot) % TAU) + TAU) % TAU, y = a / (TOWER.turns * TAU) * TOWER.h; if (y > f + STEP + 0.1 && y < f + 1.95) m = 4.05; } }
            if (m !== r && r > 0.01) { x = l.x + dx / r * m; z = l.z + dz / r * m; }
        }
        const p = w.sites.pier, [pu, pv] = p.local(x, z);
        if (feet > p.y - 0.4 && pv > 1.5 && pv < p.len + 1 && Math.abs(pu) < 1.6) { const u = Math.max(-0.85, Math.min(0.85, pu)), v = Math.min(p.len - 0.35, pv); if (u !== pu || v !== pv) [x, z] = p.at(u, v); }
        return [x, z];
    }

    sit(b) { this.bench = b; this.release(); this.sitFrom = [...this.cam.pos]; this.sitT = 0; this.sitYaw = this.cam.yaw; this.vx = this.vz = 0; }
    stand() { const b = this.bench; if (!b) return; this.bench = null; const x = b.x + Math.sin(b.rot) * 1.05, z = b.z + Math.cos(b.rot) * 1.05; this.cam.pos = [x, this.world.h(x, z) + EYE, z]; }

    update(dt) {
        const cam = this.cam, K = this.keys, on = (...c) => c.some((k) => K.has(k));
        let f = (on('KeyW', 'ArrowUp') ? 1 : 0) - (on('KeyS', 'ArrowDown') ? 1 : 0) - this.stick[1], s = (on('KeyD', 'ArrowRight') ? 1 : 0) - (on('KeyA', 'ArrowLeft') ? 1 : 0) + this.stick[0];
        const len = Math.hypot(f, s); if (len > 1) { f /= len; s /= len; }
        if (this.bench) {
            this.speed = 0; this.sitT = Math.min(1, this.sitT + dt / 1.4);
            const b = this.bench, t = this.sitT * this.sitT * (3 - 2 * this.sitT), to = [b.x + Math.sin(b.rot) * 0.12, b.y + 1.2, b.z + Math.cos(b.rot) * 0.12];
            cam.pos = this.sitFrom.map((v, i) => v + (to[i] - v) * t);
            if (this.sitT < 1) { let d = (Math.PI - b.rot - this.sitYaw) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; cam.yaw = this.sitYaw + d * t; }
            if (this.sitT > 0.6 && (len > 0.3 || on('Space'))) this.stand();
            return;
        }
        const sprint = on('ShiftLeft', 'ShiftRight') || Math.hypot(...this.stick) > 0.97, [fx, , fz] = cam.forwardXZ();
        const dx = fx * f - fz * s, dz = fz * f + fx * s;
        let sp = PLAYER_SPEED * (sprint ? PLAYER_SPRINT_MULT : 1);
        const feet0 = cam.pos[1] - EYE, wade = !this.cave && feet0 < 0.02 ? 0.62 : 1;
        if (len > 0.01 && !this.cave) { const g = (this.world.h(cam.pos[0] + dx * 0.8, cam.pos[2] + dz * 0.8) - this.world.h(cam.pos[0], cam.pos[2])) / 0.8; sp *= g > 0 ? 1 / (1 + g * 0.75) : 1 + Math.max(-0.12, g * 0.12); }
        const k = 1 - Math.exp(-dt * (this.grounded ? (len > 0.01 ? 8 : 11) : 2));
        this.vx += (dx * sp * wade - this.vx) * k; this.vz += (dz * sp * wade - this.vz) * k;
        const x0 = cam.pos[0], z0 = cam.pos[2]; let x = x0, z = z0;
        // Short steps, so a slow frame cannot carry you through a wall.
        const n = Math.max(1, Math.ceil(Math.hypot(this.vx, this.vz) * dt / 0.18));
        for (let i = 0; i < n; i++) {
            const px = x, pz = z; [x, z] = this._collide(x + this.vx * dt / n, z + this.vz * dt / n, feet0);
            // Too deep, or too sheer to climb: slide along instead.
            const no = (a, b) => { if (this.cave) return false; const q = this.floor(a, b, feet0); if (q.y < WADE_FLOOR) return true; const run = Math.hypot(a - px, b - pz); return q.kind !== 'stone' && q.kind !== 'wood' && run > 1e-4 && q.y - this.floor(px, pz, feet0).y > Math.max(run * 1.7, 0.02) && q.y > feet0 + 0.1; };
            if (no(x, z)) { if (!no(x, pz)) z = pz; else if (!no(px, z)) x = px; else { x = px; z = pz; } }
        }
        cam.pos[0] = x; cam.pos[2] = z;
        // Cave mouth: crossing it changes which floor we belong to.
        const c = this.world.caveAt(x, z);
        if (this.cave) { if (c.i < 0.02) this.cave = false; } else if (c.i > 0.08 && c.i < 4 && c.d < c.r && Math.abs(feet0 - c.y) < 1.3) this.cave = true;

        const fl = this.floor(x, z, feet0), ground = Math.max(fl.y, WADE_FLOOR);
        if (on('Space') && this.grounded) { this.vy = JUMP_SPEED; this.grounded = false; }
        let feet = feet0;
        if (this.grounded) {
            // Follow the ground: up steps smoothly, down slopes without hopping.
            if (ground < feet - 0.75) { this.grounded = false; this.vy = 0; } else feet += (ground - feet) * Math.min(1, dt * (Math.abs(ground - feet) > 0.12 ? 13 : 24));
        }
        if (!this.grounded) { this.vy -= GRAVITY * dt; feet += this.vy * dt; if (feet <= ground) { feet = ground; this.dip = Math.min(0.22, -this.vy * 0.025); if (this.vy < -3) playLand(fl.kind); this.vy = 0; this.grounded = true; } }
        cam.pos[1] = feet + EYE;
        this.dip *= Math.exp(-dt * 7);

        const moved = Math.hypot(x - x0, z - z0); this.speed += (moved / Math.max(dt, 1e-3) - this.speed) * Math.min(1, dt * 10);
        this.surface = fl.kind;
        const walking = this.grounded && moved > 0.002;
        this.bobAmt += ((walking ? 1 : 0) - this.bobAmt) * Math.min(1, dt * 6);
        if (walking) { const L = sprint ? 1.25 : 0.88, was = Math.floor(this.stride); this.stride += moved / L; if (Math.floor(this.stride) !== was) (fl.kind === 'water' ? playSplash : playFootstep)(fl.kind, sprint, was & 1); }
    }

    /** Eye position for drawing: a small rise and sway per step. */
    eye() {
        const p = this.cam.pos, b = settings.get('bob') ? this.bobAmt : 0, a = this.stride * Math.PI, u = Math.sin(a) * 0.022 * b;
        return { pos: [p[0] + Math.cos(this.cam.yaw) * u, p[1] - (1 - Math.abs(Math.sin(a))) * 0.038 * b - this.dip, p[2] + Math.sin(this.cam.yaw) * u], yaw: this.cam.yaw, pitch: this.cam.pitch };
    }
}

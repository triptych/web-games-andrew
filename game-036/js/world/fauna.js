/**
 * fauna.js — things that live here. Each animal has a small state machine; all of them notice you.
 * getInstances() output goes into the renderer's dynamic list: [name, x, y, z, turn, size].
 */
const TAU = Math.PI * 2;
const turnTo = (a, b, k) => { let d = (b - a) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return a + d * k; };

/** Deer and rabbits: graze, look about, amble, and bolt if you come too close too fast. */
class Grazer {
    constructor(kind, x, z, world, rng) {
        Object.assign(this, { kind, x, z, hx: x, hz: z, world, rng, rot: rng() * TAU, state: 'graze', t: rng() * 4, phase: 0, speed: 0 });
        this.big = kind === 'deer'; this.y = world.heightmap.heightAt(x, z);
    }
    update(dt, p, pace) {
        const dx = this.x - p[0], dz = this.z - p[2], d = Math.hypot(dx, dz);
        if (d > 130) return;
        const shy = (this.big ? 11 : 5) + pace * (this.big ? 1.5 : 0.9);   // walk slowly and you can get close
        if (d < shy && this.state !== 'flee') { this.state = 'flee'; this.t = 2.2 + this.rng() * 1.5; this.aim = Math.atan2(dx, dz) + (this.rng() - 0.5); this.startled = true; }
        else if (d < shy * 1.9 && (this.state === 'graze' || this.state === 'walk')) { this.state = 'look'; this.t = 1.6; }
        this.t -= dt;
        if (this.t <= 0) {
            const r = this.rng();
            if (this.state === 'flee') { this.hx = this.x; this.hz = this.z; }
            this.state = r < 0.5 ? 'graze' : r < 0.65 ? 'look' : 'walk'; this.t = this.state === 'walk' ? 2 + this.rng() * 3 : 2.5 + this.rng() * 5;
            this.aim = Math.atan2(this.hx - this.x, this.hz - this.z) + (this.rng() - 0.5) * 2.4;
        }
        const want = this.state === 'flee' ? (this.big ? 8.5 : 5.5) : this.state === 'walk' ? (this.big ? 0.95 : 0.9) : 0;
        this.speed += (want - this.speed) * Math.min(1, dt * 5);
        if (this.state === 'look' && d < 40) this.rot = turnTo(this.rot, Math.atan2(-dx, -dz), Math.min(1, dt * 3));
        if (this.speed > 0.05) {
            this.rot = turnTo(this.rot, this.aim, Math.min(1, dt * (this.state === 'flee' ? 7 : 2)));
            const nx = this.x + Math.sin(this.rot) * this.speed * dt, nz = this.z + Math.cos(this.rot) * this.speed * dt, h = this.world.heightmap.heightAt(nx, nz);
            if (h > 0.6 && Math.abs(h - this.y) < 1.2 && !this.world.solidAt(nx, nz, 0.3)) { this.x = nx; this.z = nz; } else this.aim += 1.1 * dt * 6;
            this.phase += this.speed * dt * (this.big ? 1.9 : 3.2);
        }
        this.y += (this.world.heightmap.heightAt(this.x, this.z) - this.y) * Math.min(1, dt * 14);
    }
    emit(out, p) {
        if (Math.hypot(this.x - p[0], this.z - p[2]) > 130) return;
        const f = this.speed > 0.2 ? 1 + (Math.floor(this.phase * 2) & 3) : 0, hop = this.speed > 0.2 ? Math.abs(Math.sin(this.phase * Math.PI / 2 * 2)) * (this.big ? (this.state === 'flee' ? 0.45 : 0.02) : 0.2) : 0;
        out.push(this.big && this.state === 'graze' ? 'deerG' : this.kind + f, this.x, this.y + hop - 0.02, this.z, this.rot, this.big ? 0.95 : 1.15);
    }
}

/** Birds in loose flocks and gulls over the shore. Height is always above the ground below. */
class Flyer {
    constructor(kind, x, z, r, h, rng, world, ph) { Object.assign(this, { kind, cx: x, cz: z, r, h, a: ph, world, k: 0.8 + rng() * 0.4, o: rng() * TAU, v: (kind === 'gull' ? 5.5 : 7) / r, wob: rng() * 3, d: 1 }); this.y = 20; }
    update(dt, t) {
        this.a += this.v * dt;
        const q = this.r * (1 + 0.25 * Math.sin(t * 0.13 + this.o));
        this.x = this.cx + Math.cos(this.a) * q + Math.sin(t * 0.3 + this.o) * this.wob; this.z = this.cz + Math.sin(this.a) * q + Math.cos(t * 0.27 + this.o) * this.wob;
        const g = Math.max(0, this.world.heightmap.heightAt(this.x, this.z)) + this.h + Math.sin(t * 0.5 + this.o) * 1.6;
        this.y += (g - this.y) * Math.min(1, dt * 0.9); this.glide = Math.sin(t * 0.37 + this.o) > (this.kind === 'gull' ? -0.35 : 0.55);
    }
    emit(out, p, t) {
        if (Math.hypot(this.x - p[0], this.z - p[2]) > 230) return;
        const f = this.glide ? 0 : ((t * (this.kind === 'gull' ? 9 : 17) * this.k + this.o * 6) | 0) % 6;
        out.push(this.kind + f, this.x, this.y, this.z, -this.a, this.kind === 'gull' ? 1.25 : 1.3);
    }
}

export class Fauna {
    constructor(world, rng) {
        this.world = world; this.rng = rng; this.grazers = []; this.flyers = [];
        const hm = world.heightmap, spot = (types, n, fn) => { const P = world.regionMap.points.filter((p) => types.includes(p.type)); for (let i = 0, tries = 0; i < n && tries < n * 30; tries++) { const p = P[(rng() * P.length) | 0], a = rng() * TAU, d = 8 + rng() * 38, x = p.x + Math.cos(a) * d, z = p.z + Math.sin(a) * d, h = hm.heightAt(x, z); if (h < 2 || hm.slopeAt(x, z) > 0.2 || world.solidAt(x, z, 1)) continue; fn(x, z); i++; } };
        spot(['meadow', 'forest'], 6, (x, z) => { for (let i = 0; i < 2 + rng() * 2; i++) this.grazers.push(new Grazer('deer', x + rng() * 6 - 3, z + rng() * 6 - 3, world, rng)); });
        spot(['meadow', 'garden', 'cemetery', 'library'], 16, (x, z) => this.grazers.push(new Grazer('rabbit', x, z, world, rng)));
        for (let f = 0; f < 7; f++) { const a = rng() * TAU, d = 40 + rng() * 130, x = Math.cos(a) * d, z = Math.sin(a) * d, r = 16 + rng() * 16, h = 13 + rng() * 9, ph = rng() * TAU; for (let i = 0; i < 6; i++) this.flyers.push(new Flyer('bird', x, z, r + rng() * 3, h + rng() * 2, rng, world, ph + i * 0.09 + rng() * 0.05)); }
        for (const p of world.regionMap.points.filter((q) => q.type === 'shore' || q.type === 'lighthouse')) for (let i = 0; i < 5; i++) this.flyers.push(new Flyer('gull', p.x * 1.04, p.z * 1.04, 12 + rng() * 20, 7 + rng() * 10, rng, world, rng() * TAU));
        this.moths = Array.from({ length: 14 }, () => ({ x: 0, z: 0, y: 0, o: rng() * 50, on: false, blue: rng() < 0.4 }));
        this.flies = Array.from({ length: 46 }, () => ({ x: 0, z: 0, o: rng() * 50 }));
        this.motes = Array.from({ length: 34 }, () => ({ x: 0, z: 0, y: 0, o: rng() * 50 }));
        this.pod = { t: 6 + rng() * 20, on: false };
    }
    update(dt, t, p, pace, env) {
        for (const g of this.grazers) g.update(dt, p, pace);
        for (const f of this.flyers) f.update(dt, t);
        // Dolphins pass offshore now and then, on whichever side you can see.
        const q = this.pod; q.t -= dt;
        if (!q.on && q.t < 0) { const a = Math.atan2(p[2], p[0]) + (this.rng() - 0.5) * 0.7; let d = 200; while (d < 330 && this.world.heightmap.heightAt(Math.cos(a) * d, Math.sin(a) * d) > -5) d += 6; Object.assign(q, { on: true, a, d: d + 14, s: 0, dir: this.rng() < 0.5 ? 1 : -1 }); }
        if (q.on) { q.s += dt; if (q.s > 26) { q.on = false; q.t = 35 + this.rng() * 60; } }
    }
    emit(out, t, p, env) {
        const hm = this.world.heightmap;
        for (const g of this.grazers) g.emit(out, p);
        if (env.night < 0.75) for (const f of this.flyers) f.emit(out, p, t);
        const q = this.pod;
        if (q.on) for (let i = 0; i < 4; i++) { const c = q.s * 0.42 - i * 0.31, f = c - Math.floor(c); if (c < 0) continue; const a = q.a + q.dir * (q.s * 4.4 - i * 5) / q.d, y = Math.sin(f * TAU) * 1.7 - 0.55; if (y > -0.9) out.push('dolphin', Math.cos(a) * (q.d + i * 1.7), y, Math.sin(a) * (q.d + i * 1.7), Math.atan2(-Math.sin(a), Math.cos(a)) + (q.dir < 0 ? Math.PI : 0), 1.7); }
        const wrap = (o, r) => { if (Math.abs(o.x - p[0]) > r || Math.abs(o.z - p[2]) > r) { o.x = p[0] + (this.rng() * 2 - 1) * r; o.z = p[2] + (this.rng() * 2 - 1) * r; o.h = hm.heightAt(o.x, o.z); } };
        if (env.night < 0.3) for (const m of this.moths) { wrap(m, 22); if (m.h < 1.5 || this.world.grassAt(m.x, m.z) < 60) continue; const x = m.x + Math.sin(t * 0.7 + m.o) * 1.6 + Math.sin(t * 2.3 + m.o) * 0.4, z = m.z + Math.cos(t * 0.6 + m.o * 2) * 1.6; out.push((m.blue ? 'blue' : 'moth') + (((t * 16 + m.o) | 0) % 6), x, hm.heightAt(x, z) + 0.65 + Math.sin(t * 3.1 + m.o) * 0.22, z, t * 0.7 + m.o, 1); }
        if (env.night > 0.35) for (const m of this.flies) { wrap(m, 26); if (m.h < 1.5 || this.world.grassAt(m.x, m.z) < 70) continue; const on = Math.sin(t * 1.3 + m.o * 3); if (on < 0.1) continue; const x = m.x + Math.sin(t * 0.4 + m.o) * 1.3, z = m.z + Math.cos(t * 0.35 + m.o * 2) * 1.3; out.push('firefly', x, hm.heightAt(x, z) + 0.7 + Math.sin(t * 0.8 + m.o) * 0.5, z, 0, 0.6 + on); }
        else if (env.el > 0.05) for (const m of this.motes) { wrap(m, 12); if (m.h < 1.5) continue; const x = m.x + Math.sin(t * 0.25 + m.o) * 1.2, z = m.z + Math.cos(t * 0.21 + m.o) * 1.2; out.push('mote', x, m.h + 1.1 + Math.sin(t * 0.33 + m.o * 2) * 0.9, z, 0, Math.max(0, Math.min(1, (Math.hypot(x - p[0], z - p[2]) - 1.6) / 2))); }
    }
}

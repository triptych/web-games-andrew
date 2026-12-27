// First-person walking: keyboard, mouse-drag look, a floating touch joystick
// plus drag-to-look on phones, tap/click-to-walk, and auto-walks that follow
// the paths through the hub. Collides with columns, statues, trees and the sea.

import * as THREE from 'three';
import { clamp, damp, lerp, smoothstep, angleDiff, TAU } from './util.js';
import { PLAZA_R, projectOnPath, samplePath } from './layout.js';
import { NavGrid } from './nav.js';

const EYE = 1.65;
const WALK = 4.2, STRIDE = 6.4, RUN = 8.5;
const RADIUS = 0.32;
const JUMP_V = 5.4, GRAVITY = 16;   // a hop of about 0.9 m, ~0.67 s in the air

export class Controls {
    constructor(world, camera, dom) {
        this.world = world;
        this.camera = camera;
        this.dom = dom;
        const sp = world.layout.spawn;
        this.pos = new THREE.Vector3(sp.x, 0, sp.z);
        this.yaw = sp.yaw;
        this.pitch = -0.02;
        this.eyeY = world.walkHeight(sp.x, sp.z) + EYE;
        this.keys = new Set();
        this.vel = new THREE.Vector2();
        this.route = null;
        this.bob = 0;
        this.moving = 0;
        this.stride = 0;      // 0 strolling .. 1 in full stride along a path
        this.joy = null;      // { id, x0, y0, dx, dy }
        this.look = null;     // { id, x, y, moved }
        this.enabled = false;
        this.seated = false;  // in a cart: the head turns, nothing else moves
        this.onTap = null;    // (clientX, clientY, pointerType) => void
        this.onHoverMove = null;
        this.stepDist = 0;
        this.onStep = null;
        this.air = 0;         // height above the ground while jumping
        this.airV = 0;
        this.canJump = null;  // () => bool, lets modes that use Space say no
        this.gravity = 1;     // a planet's pull, as a share of the garden's: the moon's floaty hops
        this.sensitivity = 0.0032;
        this._bind();
    }

    get speed() {
        return this.vel.length();
    }

    _bind() {
        const d = this.dom;
        addEventListener('keydown', (e) => {
            if (!this.enabled || this.seated || e.target.closest?.('input, textarea, [contenteditable]')) return;
            const k = e.key.toLowerCase();
            if (k === ' ') {
                // leave Space to a focused button, and to anything else that wants it
                if (e.target.closest?.('button, a, select, summary') || this.canJump?.() === false) return;
                e.preventDefault();
                if (!e.repeat && this.air === 0) this.airV = JUMP_V, this.air = 1e-3;
                return;
            }
            if (['w', 'a', 's', 'd', 'q', 'e', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'shift'].includes(k)) {
                this.keys.add(k);
                this.route = null;
                if (k.startsWith('arrow')) e.preventDefault();
            }
        });
        addEventListener('keyup', (e) => this.keys.delete(e.key.toLowerCase()));
        addEventListener('blur', () => this.keys.clear());

        d.addEventListener('contextmenu', (e) => e.preventDefault());
        d.addEventListener('pointerdown', (e) => {
            if (!this.enabled) return;
            d.setPointerCapture?.(e.pointerId);
            const touch = e.pointerType === 'touch';
            const rect = d.getBoundingClientRect();
            const leftZone = e.clientX - rect.left < rect.width * 0.4 && e.clientY - rect.top > rect.height * 0.35;
            if (touch && leftZone && !this.joy && !this.seated) {
                this.joy = { id: e.pointerId, x0: e.clientX, y0: e.clientY, dx: 0, dy: 0, t0: e.timeStamp, far: 0 };
                this.route = null;
                this.world.ui?.showJoystick(e.clientX, e.clientY, 0, 0);
                return;
            }
            if (!this.look) this.look = { id: e.pointerId, x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, moved: false, t0: e.timeStamp, type: e.pointerType, button: e.button };
        });
        d.addEventListener('pointermove', (e) => {
            if (this.joy && e.pointerId === this.joy.id) {
                const max = 55;
                let dx = e.clientX - this.joy.x0, dy = e.clientY - this.joy.y0;
                const l = Math.hypot(dx, dy);
                this.joy.far = Math.max(this.joy.far, l);
                if (l > max) {
                    dx *= max / l;
                    dy *= max / l;
                }
                this.joy.dx = dx / max;
                this.joy.dy = dy / max;
                this.world.ui?.showJoystick(this.joy.x0, this.joy.y0, dx, dy);
                return;
            }
            if (this.look && e.pointerId === this.look.id) {
                const dx = e.clientX - this.look.x, dy = e.clientY - this.look.y;
                if (Math.hypot(e.clientX - this.look.sx, e.clientY - this.look.sy) > 7) this.look.moved = true;
                if (this.look.moved) {
                    const s = this.sensitivity * (this.look.type === 'touch' ? 1.25 : 1);
                    this.yaw -= dx * s;
                    this.pitch = clamp(this.pitch - dy * s, -1.25, 1.2);
                    if (this.route && this.look.type !== 'touch') this.route.freeLook = true;
                }
                this.look.x = e.clientX;
                this.look.y = e.clientY;
                return;
            }
            if (e.pointerType === 'mouse') this.onHoverMove?.(e.clientX, e.clientY);
        });
        const end = (e) => {
            if (this.joy && e.pointerId === this.joy.id) {
                const j = this.joy;
                this.joy = null;
                this.world.ui?.hideJoystick();
                // a quick touch in the joystick corner is still a tap (timed by the events' own clock: a slow
                // frame delays the handlers, and used to turn a quick click into a long press and lose it)
                if (e.type === 'pointerup' && j.far < 9 && e.timeStamp - j.t0 < 800) this.onTap?.(e.clientX, e.clientY, 'touch');
                return;
            }
            if (this.look && e.pointerId === this.look.id) {
                const l = this.look;
                this.look = null;
                if (e.type === 'pointerup' && !l.moved && e.timeStamp - l.t0 < 1200 && l.button === 0) this.onTap?.(e.clientX, e.clientY, l.type);
            }
        };
        d.addEventListener('pointerup', end);
        d.addEventListener('pointercancel', end);
        d.addEventListener('pointerleave', (e) => {
            if (e.pointerType === 'mouse') this.onHoverMove?.(-1, -1);
        });
    }

    /**
     * Walk somewhere. Targets: {x,z} (straight), or a planned route of points. Where the
     * world has a nav grid, any leg that would run into something is detoured around it.
     */
    walkTo(points, face) {
        const nav = this.world.nav;
        if (nav && points.length) points = nav.repair(this.pos.x, this.pos.z, points);
        this.route = { points, i: 0, face, stuck: 0, best: Infinity, bestI: -1 };
    }

    /** Stuck against something mid-walk: find a way round to the end of the walk, once. */
    _replan(r) {
        const nav = this.world.nav;
        const end = r.points[r.points.length - 1];
        if (!nav || r.replanned) return false;
        const detour = nav.find(this.pos.x, this.pos.z, end.x, end.z);
        if (!detour?.length) return false;
        const last = detour[detour.length - 1];
        const gain = Math.hypot(this.pos.x - end.x, this.pos.z - end.z) - Math.hypot(last.x - end.x, last.z - end.z);
        // no nearer reachable spot, or only by a long way round (the far side of a building): give up
        const straight = Math.hypot(end.x - this.pos.x, end.z - this.pos.z);
        if (gain < 0.6 || NavGrid.length(this.pos.x, this.pos.z, detour) > straight * 3 + 12) return false;
        r.points = [...detour, end];
        r.i = 0;
        r.stuck = 0;
        r.replanned = true;
        return true;
    }

    teleport(x, z, yaw) {
        this.pos.set(x, 0, z);
        this.yaw = yaw;
        this.pitch = -0.05;
        this.eyeY = this.world.walkHeight(x, z) + EYE;
        this.route = null;
        this.air = this.airV = 0;
    }

    /**
     * Route from the player to (x,z) along the path network: the genre paths, the
     * dock's, the Ring Walk that crosses them all and the hub in the middle,
     * whichever way round is shortest.
     */
    plan(tx, tz) {
        const { layout } = this.world;
        const px = this.pos.x, pz = this.pos.z;
        // close by and in plain sight: walk straight there, not out to the paths and back
        // (clicking a door you stand in front of used to send you 16 m to the path and back)
        const nav = this.world.nav, direct = Math.hypot(tx - px, tz - pz);
        if (nav && direct < 30 && nav.clear(px, pz, tx, tz)) return [{ x: tx, z: tz }];

        const ring = layout.ring;
        const lines = [...layout.spokes.map((s) => s.pts), layout.dock.pts, ring.pts];
        const RING = lines.length - 1, HUB_R = 7.4;
        // places on the network: { li, s } on a line, or { hub: angle }
        const attach = (x, z) => {
            if (Math.hypot(x, z) < PLAZA_R - 0.5) return { hub: Math.atan2(x, z), d: 0 };
            let best = null;
            lines.forEach((pts, li) => {
                const p = projectOnPath(pts, x, z);
                if (!best || p.d < best.d) best = { ...p, li };
            });
            return best;
        };
        const from = attach(px, pz), to = attach(tx, tz);
        const nodes = [from, to];
        lines.forEach((pts, li) => {
            if (li !== RING) nodes.push({ li, s: 0, mouth: Math.atan2(pts[3].x, pts[3].z) });
        });
        for (const c of ring.crossings) {
            const li = c.spoke ? c.spoke.index : RING - 1;
            nodes.push({ li, s: c.s, ringS: c.ringS });
        }
        // the arc length of each node on each line it lies on
        const on = (n, li) => (n.li === li ? n.s : li === RING ? n.ringS : undefined);
        const hubA = (n) => n.hub ?? n.mouth;
        const ringWay = (s0, s1) => {
            const d = s1 - s0, w = ring.length;
            return Math.abs(d) <= w / 2 ? d : d - Math.sign(d) * w;
        };
        const link = (a, b) => {
            let best = null;
            const offer = (cost, go) => {
                if (!best || cost < best.cost) best = { cost, go };
            };
            if (hubA(a) !== undefined && hubA(b) !== undefined) offer(Math.abs(angleDiff(hubA(a), hubA(b))) * HUB_R + (a.mouth !== undefined ? 6 : 0) + (b.mouth !== undefined ? 6 : 0), 'hub');
            for (let li = 0; li < lines.length; li++) {
                const s0 = on(a, li), s1 = on(b, li);
                if (s0 !== undefined && s1 !== undefined) offer(Math.abs(li === RING ? ringWay(s0, s1) : s1 - s0), li);
            }
            return best;
        };
        // Dijkstra over a couple of dozen nodes
        const N = nodes.length, dist = Array(N).fill(Infinity), prev = Array(N).fill(null), done = Array(N).fill(false);
        dist[0] = 0;
        for (;;) {
            let u = -1;
            for (let i = 0; i < N; i++) if (!done[i] && dist[i] < Infinity && (u < 0 || dist[i] < dist[u])) u = i;
            if (u < 0 || u === 1) break;
            done[u] = true;
            for (let v = 0; v < N; v++) {
                if (done[v]) continue;
                const l = link(nodes[u], nodes[v]);
                if (l && dist[u] + l.cost < dist[v]) dist[v] = dist[u] + l.cost, prev[v] = { u, go: l.go };
            }
        }
        const legs = [];
        for (let v = 1; prev[v]; v = prev[v].u) legs.unshift({ a: nodes[prev[v].u], b: nodes[v], go: prev[v].go });

        const pts = [];
        const at = (li, s) => {
            const p = samplePath(lines[li], li === RING ? ((s % ring.length) + ring.length) % ring.length : s);
            pts.push({ x: p.x, z: p.z });
        };
        if (from.hub === undefined && from.d > 2.5) pts.push({ x: from.x, z: from.z });
        for (const { a, b, go } of legs) {
            if (go === 'hub') {
                const a0 = hubA(a), d = angleDiff(a0, hubA(b)), n = Math.max(2, Math.ceil(Math.abs(d) / 0.35));
                for (let i = 0; i <= n; i++) pts.push({ x: Math.sin(a0 + (d * i) / n) * HUB_R, z: Math.cos(a0 + (d * i) / n) * HUB_R });
            } else {
                const s0 = on(a, go), d = go === RING ? ringWay(s0, on(b, go)) : on(b, go) - s0;
                const n = Math.ceil(Math.abs(d) / 2.5);
                for (let i = 0; i < n; i++) at(go, s0 + (d * i) / n);
                at(go, s0 + d);
            }
        }
        pts.push({ x: tx, z: tz });
        return pts;
    }

    /** Where to stand to look at a statue, and which way to face. */
    standFor(statue) {
        const dx = statue.x - statue.pathX, dz = statue.z - statue.pathZ;
        const l = Math.hypot(dx, dz) || 1;
        const x = statue.pathX + (dx / l) * 0.6, z = statue.pathZ + (dz / l) * 0.6;
        return { x, z, yaw: Math.atan2(-(statue.x - x), -(statue.z - z)) };
    }

    update(dt) {
        if (!this.enabled || this.seated) return;
        const k = this.keys;
        let fx = 0, fz = 0, turn = 0;
        if (k.has('w') || k.has('arrowup')) fz += 1;
        if (k.has('s') || k.has('arrowdown')) fz -= 1;
        if (k.has('a')) fx -= 1;
        if (k.has('d')) fx += 1;
        if (k.has('arrowleft') || k.has('q')) turn += 1;
        if (k.has('arrowright') || k.has('e')) turn -= 1;
        this.yaw += turn * dt * 1.9;
        let run = k.has('shift');
        if (this.joy) {
            fx += this.joy.dx;
            fz -= this.joy.dy;
            run = run || Math.hypot(this.joy.dx, this.joy.dy) > 0.92;
            // gentle auto-turn when steering mostly sideways
            this.yaw -= this.joy.dx * Math.abs(this.joy.dx) * dt * 1.2;
        }

        let wantX = 0, wantZ = 0;
        const sin = Math.sin(this.yaw), cos = Math.cos(this.yaw);
        // camera looks along -z when yaw = 0
        const fwdX = -sin, fwdZ = -cos, rightX = cos, rightZ = -sin;
        const mag = Math.min(1, Math.hypot(fx, fz));
        if (mag > 0.05) {
            const l = Math.hypot(fx, fz);
            // a good paved way draws you along: hold your course on one and the stroll lengthens
            // into a stride (off the paving, or on turning back, it eases away again)
            const strolling = !run && fz > 0.7 && mag > 0.9 && this.air === 0 && this.world.paved?.(this.pos.x, this.pos.z);
            this.stride = clamp(this.stride + (strolling ? dt / 2.5 : -dt * 1.5), 0, 1);
            const speed = (run ? RUN : lerp(WALK, STRIDE, smoothstep(0.25, 1, this.stride))) * mag;
            wantX = ((fwdX * fz + rightX * fx) / l) * speed;
            wantZ = ((fwdZ * fz + rightZ * fx) / l) * speed;
            this.route = null;
        } else if (this.route) {
            this.stride = 0;
            const r = this.route;
            let tgt = r.points[r.i];
            let d = Math.hypot(tgt.x - this.pos.x, tgt.z - this.pos.z);
            // pass a waypoint once within reach of this frame's step
            const reach = Math.max(1.2, (r.run ? RUN : WALK) * dt * 1.5);
            // ...but only cut the corner when the shortcut to the next one is clear
            const nav = this.world.nav;
            const cut = (next) => d < 0.35 || !nav || nav.clear(this.pos.x, this.pos.z, next.x, next.z);
            while (d < reach && r.i < r.points.length - 1 && cut(r.points[r.i + 1])) {
                r.i++;
                tgt = r.points[r.i];
                d = Math.hypot(tgt.x - this.pos.x, tgt.z - this.pos.z);
            }
            const last = r.i === r.points.length - 1;
            if (last && d < 0.25) {
                this.route = null;
                if (r.face !== undefined) this.faceYaw = r.face;
                this.world.onArrive?.(r);
            } else {
                // never step past the final point, whatever the frame time
                const speed = Math.min(r.run ? RUN : WALK * 1.15, last ? Math.max(1.2, d * 2.5) : 99, last ? d / Math.max(dt, 1e-3) : 99);
                wantX = ((tgt.x - this.pos.x) / d) * speed;
                wantZ = ((tgt.z - this.pos.z) / d) * speed;
                if (!r.freeLook) {
                    const want = Math.atan2(-wantX, -wantZ);
                    this.yaw += angleDiff(this.yaw, want) * (1 - Math.exp(-dt * 4));
                    this.pitch = damp(this.pitch, -0.04, 3, dt);
                }
                // Stuck means no nearer the waypoint for a while: pressed against something or
                // circling it. (The velocity is what we ask for, so it stays high against a wall.)
                if (r.i !== r.bestI || d < r.best - 0.3) {
                    r.bestI = r.i;
                    r.best = d;
                    r.stuck = 0;
                } else r.stuck += dt;
                if (r.stuck > 1.5 && !this._replan(r)) {
                    this.route = null;
                    // pressed up against the very spot we were heading for: that's arriving
                    if (last && d < 0.7) {
                        if (r.face !== undefined) this.faceYaw = r.face;
                        this.world.onArrive?.(r);
                    }
                }
            }
        }
        if (mag <= 0.05) this.stride = 0;
        if (this.faceYaw !== undefined) {
            this.yaw += angleDiff(this.yaw, this.faceYaw) * (1 - Math.exp(-dt * 4));
            this.pitch = damp(this.pitch, 0.05, 3, dt);
            if (Math.abs(angleDiff(this.yaw, this.faceYaw)) < 0.01 || mag > 0.05) this.faceYaw = undefined;
        }
        this.yaw = ((this.yaw % TAU) + TAU) % TAU;

        // accelerate smoothly
        const accel = mag > 0.05 || this.route ? 10 : 12;
        this.vel.x = damp(this.vel.x, wantX, accel, dt);
        this.vel.y = damp(this.vel.y, wantZ, accel, dt);
        this._move(this.vel.x * dt, this.vel.y * dt);

        const ground = this.world.walkHeight(this.pos.x, this.pos.z);
        this.pos.y = ground;
        const sp = this.speed;
        const airborne = this.air > 0;
        if (airborne) {
            this.airV -= GRAVITY * this.gravity * dt;
            this.air += this.airV * dt;
            if (this.air <= 0) {
                this.air = this.airV = 0;
                this.onStep?.(ground, sp);   // the landing
                this.stepDist = 0;
            }
        }
        this.moving = damp(this.moving, sp > 0.3 && !airborne ? 1 : 0, 6, dt);
        if (!airborne) {
            this.bob += sp * dt * 1.9;
            this.stepDist += sp * dt;
            if (this.stepDist > (sp > 6 ? 1.6 : 1.25)) {
                this.stepDist = 0;
                this.onStep?.(ground, sp);
            }
        }
        this.eyeY = damp(this.eyeY, ground + EYE, ground + EYE > this.eyeY ? 14 : 9, dt);
        const bobY = Math.sin(this.bob * 2) * 0.035 * this.moving;
        this.camera.position.set(this.pos.x, this.eyeY + this.air + bobY, this.pos.z);
        this.camera.rotation.set(this.pitch, this.yaw, Math.sin(this.bob) * 0.004 * this.moving, 'YXZ');
    }

    _blocked(x, z, fromGround) {
        const w = this.world;
        const g = w.walkHeight(x, z);
        if (!w.onDeck(x, z) && w.island.heightAt(x, z) < 0.35) return true;
        if (g - fromGround > 1.0) return true;
        return false;
    }

    _move(dx, dz) {
        const w = this.world;
        const g0 = w.walkHeight(this.pos.x, this.pos.z);
        // sub-step long moves so we can't tunnel through thin things
        const steps = Math.ceil(Math.hypot(dx, dz) / 0.25) || 1;
        for (let s = 0; s < steps; s++) {
            let nx = this.pos.x + dx / steps, nz = this.pos.z + dz / steps;
            // push out of circles
            for (const c of w.collidersNear(nx, nz)) {
                const ox = nx - c.x, oz = nz - c.z;
                const d = Math.hypot(ox, oz);
                const min = c.r + RADIUS;
                if (d < min && d > 1e-5) {
                    nx = c.x + (ox / d) * min;
                    nz = c.z + (oz / d) * min;
                }
            }
            if (!this._blocked(nx, nz, g0)) {
                this.pos.x = nx;
                this.pos.z = nz;
            } else if (!this._blocked(nx, this.pos.z, g0)) this.pos.x = nx;
            else if (!this._blocked(this.pos.x, nz, g0)) this.pos.z = nz;
        }
    }
}

export { EYE };

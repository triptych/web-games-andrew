// The creatures, built from simple shapes and animated from the sim's state: sandpipers scurry after the
// water's edge, gulls stroll and take off, a crab scuttles and digs in, pool things wait for low water, and on
// some days a grey seal lies on the far rock.

import * as THREE from 'three';
import { ground, ROCKS, SEAL_ROCK, poolExposed } from '../sim/shore.js';
import { SPAWN } from '../config.js';

const M = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.8, ...o });

function bird({ body, back, belly, beak, legC, size, legLen }) {
    const g = new THREE.Group();
    const b = new THREE.Mesh(new THREE.SphereGeometry(size, 14, 10), back);
    b.scale.set(0.8, 0.75, 1.35);
    const be = new THREE.Mesh(new THREE.SphereGeometry(size * 0.92, 12, 8), belly);
    be.scale.set(0.78, 0.6, 1.2); be.position.y = -size * 0.18;
    const head = new THREE.Mesh(new THREE.SphereGeometry(size * 0.48, 12, 8), body);
    head.position.set(0, size * 0.55, size * 1.05);
    const bk = new THREE.Mesh(new THREE.ConeGeometry(size * 0.12, size * (legLen > 0.1 ? 0.7 : 1.1), 6), beak);
    bk.rotation.x = Math.PI / 2; bk.position.set(0, size * 0.5, size * 1.6);
    const tail = new THREE.Mesh(new THREE.ConeGeometry(size * 0.35, size * 0.9, 4), back);
    tail.rotation.x = -Math.PI / 2 - 0.2; tail.position.set(0, size * 0.1, -size * 1.35);
    const legs = [-1, 1].map((s) => {
        const l = new THREE.Mesh(new THREE.CylinderGeometry(size * 0.05, size * 0.05, legLen, 4), legC);
        l.geometry.translate(0, -legLen / 2, 0);
        l.position.set(s * size * 0.3, -size * 0.5, 0);
        g.add(l);
        return l;
    });
    const body0 = new THREE.Group();
    body0.add(b, be, head, bk, tail);
    body0.position.y = legLen + size * 0.5;
    legs.forEach((l) => { l.position.y += legLen + size * 0.5; });
    g.add(body0);
    // wings, folded unless flying
    const wings = [-1, 1].map((s) => {
        const w = new THREE.Mesh(new THREE.BoxGeometry(size * 2.6, size * 0.06, size * 1.1), back);
        w.geometry.translate(s * size * 1.3, 0, 0);
        w.position.set(s * size * 0.3, size * 0.25, 0);
        w.visible = false;
        body0.add(w);
        return w;
    });
    return { g, body: body0, legs, wings, head };
}

function build(id) {
    if (id === 'sandpiper') return bird({ body: M(0x8a7458), back: M(0x8f7a5c), belly: M(0xf1ece2), beak: M(0x222222), legC: M(0x2c2c2c), size: 0.06, legLen: 0.09 });
    if (id === 'gull') return bird({ body: M(0xf4f4f0), back: M(0xa8b2ba), belly: M(0xf7f7f4), beak: M(0xe6b632), legC: M(0xe0a8a0), size: 0.16, legLen: 0.14 });
    const g = new THREE.Group();
    const out = { g, legs: [] };
    if (id === 'crab') {
        const mat = M(0x5e6a3a);
        const body = new THREE.Mesh(new THREE.SphereGeometry(0.06, 14, 8), mat);
        body.scale.set(1.3, 0.45, 1); body.position.y = 0.04;
        g.add(body);
        for (let s of [-1, 1]) for (let i = 0; i < 3; i++) {
            const l = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.005, 0.09, 4), mat);
            l.rotation.z = s * 1.0; l.position.set(s * 0.08, 0.03, (i - 1) * 0.03);
            g.add(l); out.legs.push(l);
        }
        for (let s of [-1, 1]) {
            const c = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 6), M(0x7d5a2e));
            c.scale.set(1, 0.7, 1.4); c.position.set(s * 0.05, 0.07, 0.08);
            g.add(c);
        }
        out.body = body;
    } else if (id === 'starfish') {
        const sh = new THREE.Shape();
        for (let i = 0; i < 10; i++) {
            const a = (i / 10) * Math.PI * 2, r = i % 2 ? 0.035 : 0.11;
            i ? sh.lineTo(Math.cos(a) * r, Math.sin(a) * r) : sh.moveTo(Math.cos(a) * r, Math.sin(a) * r);
        }
        const geo = new THREE.ExtrudeGeometry(sh, { depth: 0.015, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 2 });
        geo.rotateX(-Math.PI / 2);
        const m = new THREE.Mesh(geo, M(0xe07a3a));
        m.position.y = 0.01;
        g.add(m);
    } else if (id === 'hermit') {
        const shell = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.08, 10), M(0xc9ad8a));
        shell.rotation.x = -1.2; shell.position.set(0, 0.035, -0.01);
        const claw = new THREE.Mesh(new THREE.SphereGeometry(0.014, 8, 6), M(0xb5562f));
        claw.position.set(0.01, 0.015, 0.04);
        g.add(shell, claw);
    } else if (id === 'anemone') {
        const mat = M(0xb22a30, { roughness: 0.45 });
        const base = new THREE.Mesh(new THREE.SphereGeometry(0.05, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), mat);
        base.scale.y = 0.8;
        g.add(base);
        for (let i = 0; i < 14; i++) {
            const a = (i / 14) * Math.PI * 2;
            const t = new THREE.Mesh(new THREE.CapsuleGeometry(0.006, 0.04, 2, 4), mat);
            t.position.set(Math.cos(a) * 0.03, 0.05, Math.sin(a) * 0.03);
            t.rotation.set(Math.sin(a) * 0.6, 0, -Math.cos(a) * 0.6);
            g.add(t); out.legs.push(t);
        }
    } else if (id === 'jelly') {
        const m = new THREE.Mesh(new THREE.SphereGeometry(0.16, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2),
            new THREE.MeshStandardMaterial({ color: 0xdfe6f4, roughness: 0.1, transparent: true, opacity: 0.5 }));
        m.scale.y = 0.25;
        g.add(m);
        for (let i = 0; i < 4; i++) {
            const r = new THREE.Mesh(new THREE.TorusGeometry(0.03, 0.008, 6, 16), M(0x9b82c4, { transparent: true, opacity: 0.8 }));
            const a = (i / 4) * Math.PI * 2 + 0.4;
            r.rotation.x = Math.PI / 2; r.position.set(Math.cos(a) * 0.05, 0.03, Math.sin(a) * 0.05);
            g.add(r);
        }
    } else if (id === 'seal') {
        const mat = M(0x6e7176, { roughness: 0.5 });
        const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.32, 1.1, 6, 14), mat);
        body.rotation.z = Math.PI / 2; body.position.y = 0.3;
        const head = new THREE.Mesh(new THREE.SphereGeometry(0.22, 14, 10), mat);
        head.position.set(0.85, 0.52, 0);
        const nose = new THREE.Mesh(new THREE.SphereGeometry(0.1, 10, 8), M(0x5a5c60));
        nose.position.set(1.04, 0.47, 0);
        const flip = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.4, 4), mat);
        flip.rotation.z = Math.PI / 2; flip.position.set(-0.95, 0.24, 0);
        g.add(body, head, nose, flip);
        out.head = head;
        out.body = body;
        g.rotation.y = 2.2;
    }
    return out;
}

export class Creatures {
    constructor(scene, view) {
        this.view = view;
        this.group = new THREE.Group();
        scene.add(this.group);
        this.map = new Map();
        this.shadowMat = new THREE.MeshBasicMaterial({ map: view.blob, color: 0x000000, transparent: true, opacity: 0.25, depthWrite: false });
        this.shadowGeo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
    }

    reset() {
        for (const r of this.map.values()) this.group.remove(r.g, r.shadow);
        this.map.clear();
    }

    sketched() { /* the UI shows the sketch */ }

    frame(G, dt, time) {
        for (const a of G.animals) {
            let r = this.map.get(a.a);
            if (!r) {
                r = build(a.id);
                r.shadow = new THREE.Mesh(this.shadowGeo, this.shadowMat);
                r.shadow.renderOrder = 1;
                const s = { sandpiper: 0.2, gull: 0.5, crab: 0.25, seal: 0 }[a.id] ?? 0.15;
                r.shadow.scale.setScalar(s);
                r.shadow.visible = s > 0;
                r.face = 0;
                this.group.add(r.g, r.shadow);
                this.map.set(a.a, r);
            }
            const pool = a.pool != null ? ROCKS.pools[a.pool] : null;
            const shown = !pool || poolExposed(pool, G.sea, 0) ;
            r.g.visible = shown && !(a.id === 'crab' && a.st === 'hide');
            const gh = a.id === 'seal' ? ground(SEAL_ROCK.x, SEAL_ROCK.y) + SEAL_ROCK.h - 0.2 : ground(a.x, a.y);
            r.g.position.set(a.x, gh + (a.h || 0), -a.y);
            r.shadow.position.set(a.x, ground(a.x, a.y) + 0.02, -a.y);
            r.shadow.visible = r.g.visible && a.id !== 'seal' && a.id !== 'starfish';
            // face where it's going
            const vx = a.vx || 0, vy = a.vy || 0;
            if (a.id === 'crab') { /* crabs go sideways */ }
            else if (Math.hypot(vx, vy) > 0.05) {
                const goal = Math.atan2(vx, -(-vy));
                let d = goal - r.face;
                while (d > Math.PI) d -= Math.PI * 2;
                while (d < -Math.PI) d += Math.PI * 2;
                r.face += d * Math.min(1, dt * 8);
                r.g.rotation.y = Math.atan2(vx, -vy);
            }
            const fast = a.st === 'flee' || a.st === 'run' || Math.abs(vy) > 0.05;
            if (a.id === 'sandpiper' || a.id === 'gull') {
                const flying = a.st === 'fly';
                r.wings.forEach((w, i) => { w.visible = flying; w.rotation.z = (i ? -1 : 1) * Math.sin(time * 9 + a.a) * 0.7; });
                const sp = a.id === 'sandpiper' ? (fast ? 26 : 3) : 5;
                r.legs.forEach((l, i) => { l.rotation.x = flying ? 0.9 : Math.sin(time * sp + i * Math.PI) * (fast ? 0.7 : 0.15); });
                r.body.position.y = r.legs[0].position.y + (a.id === 'sandpiper' && !fast ? Math.max(0, Math.sin(time * 2 + a.a)) * -0.03 : 0);
                if (r.head) r.head.rotation.x = a.id === 'sandpiper' && !fast ? Math.max(0, Math.sin(time * 1.3 + a.a * 3)) * 0.8 : 0;
            } else if (a.id === 'crab') {
                r.legs.forEach((l, i) => { l.rotation.x = Math.sin(time * (a.st === 'run' ? 30 : 6) + i) * 0.4; });
            } else if (a.id === 'anemone') {
                r.legs.forEach((l, i) => { l.scale.y = 0.8 + Math.sin(time * 1.2 + i) * 0.2; });
            } else if (a.id === 'seal') {
                r.g.position.set(SEAL_ROCK.x, gh, -SEAL_ROCK.y);
                r.body.scale.y = 1 + Math.sin(time * 0.8) * 0.03;
                r.head.rotation.z = Math.sin(time * 0.3) * 0.25;
            }
        }
        // drop the ones the sim no longer has
        if (this.map.size > G.animals.length) {
            const live = new Set(G.animals.map((a) => a.a));
            for (const [k, r] of this.map) if (!live.has(k)) { this.group.remove(r.g, r.shadow); this.map.delete(k); }
        }
    }
}

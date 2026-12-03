// The arena: the playfield as a neon three.js diorama. It reads G (never writes it) and answers G.events with sparks,
// beams, rings and shakes. World mapping: cell (x, y) → world (x - W/2, 0, y - H/2); y = 0 is the floor, +y is up.

import * as THREE from 'three';
import { W, H, SLOT_Y, PZ_TOP, ENEMY_ROWS, MUSH_HP } from '../config.js';
import { segPos } from '../sim/game.js';
import { Fx } from './fx.js';
import { setFlash, setChill } from './models.js';

const wx = (x) => x - W / 2, wz = (y) => y - H / 2;
const TOWER_COL = { blaster: 0x26f6ff, rail: 0xffd23a, scatter: 0xff4fd8, cryo: 0x8fe8ff, arc: 0xb58cff, mortar: 0xff8c3a };
const PICK_COL = { rapid: 0xffe14a, spread: 0xff4fd8, shield: 0x4ff0ff, bomb: 0xff8c3a, gold: 0xffd23a };
const v3 = (x, y, z) => new THREE.Vector3(x, y, z);

export class Arena {
    constructor(stage, models) {
        this.stage = stage; this.models = models;
        this.scene = stage.scene;
        this.t = 0;
        this.fx = new Fx(this.scene);
        this.towerObjs = new Map();                 // slot index → { obj, id, kind, lvl, born }
        this.segYaw = new Map();                    // seg id → smoothed yaw
        this.pools = {};
        this.selected = -1;
        this.popup = null;                          // set by the UI: (x, y, text, kind) → floating text
        this.lastWave = 0;
        this._buildWorld();
        this._buildPieces();
    }

    // ------------------------------------------------------------------------------------------ the world
    _buildWorld() {
        const sc = this.scene;
        sc.add(new THREE.HemisphereLight(0x9ab8ff, 0x3a1060, 1.25));
        const sun = new THREE.DirectionalLight(0xffffff, 1.9); sun.position.set(-7, 16, 9); sc.add(sun);
        const mag = new THREE.PointLight(0xff3fd0, 90, 42, 1.6); mag.position.set(-9, 5, -4); sc.add(mag);
        const cyan = new THREE.PointLight(0x26f6ff, 90, 42, 1.6); cyan.position.set(9, 5, 9); sc.add(cyan);
        this.shipLight = new THREE.PointLight(0x40f0ff, 22, 9, 1.8); sc.add(this.shipLight);

        // the field: a dark glass panel with a neon cell grid and the zone tints
        const floorMat = new THREE.ShaderMaterial({
            uniforms: { time: { value: 0 }, sel: { value: -1 } },
            transparent: true, depthWrite: true,
            vertexShader: 'varying vec2 vP; void main() { vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
            fragmentShader: `varying vec2 vP; uniform float time;
                void main() {
                    vec2 cell = vec2(vP.x + ${W / 2}.0, ${H / 2}.0 - vP.y);          // field coords: x 0..W, y 0..H
                    vec2 g = abs(fract(cell) - 0.5);
                    float line = smoothstep(0.455, 0.5, max(g.x, g.y));
                    vec3 base = vec3(0.025, 0.012, 0.06);
                    float zone = step(${PZ_TOP}.0, cell.y);
                    float buf = step(${ENEMY_ROWS}.0, cell.y) * (1.0 - zone);
                    vec3 gridCol = mix(vec3(0.55, 0.15, 1.0), vec3(0.1, 0.9, 1.0), zone);
                    gridCol = mix(gridCol, vec3(1.0, 0.2, 0.7), buf);
                    float sweep = 0.5 + 0.5 * sin(cell.y * 0.5 - time * 2.0);
                    vec3 c = base + gridCol * line * (0.55 + 0.35 * sweep);
                    c += vec3(0.0, 0.12, 0.2) * zone * 0.5 + vec3(0.22, 0.02, 0.14) * buf * 0.6;
                    gl_FragColor = vec4(c, 0.93);
                }`,
        });
        const floor = new THREE.Mesh(new THREE.PlaneGeometry(W, H), floorMat);
        floor.rotation.x = -Math.PI / 2;
        sc.add(floor); this.floorMat = floorMat;

        // beyond the field: an endless magenta grid scrolling toward the player
        const far = new THREE.ShaderMaterial({
            uniforms: { time: { value: 0 } }, transparent: true, depthWrite: false,
            vertexShader: 'varying vec2 vP; void main() { vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
            fragmentShader: `varying vec2 vP; uniform float time;
                void main() {
                    vec2 q = vec2(vP.x, vP.y + time * 3.0) / 3.0;
                    vec2 g = abs(fract(q) - 0.5);
                    float line = smoothstep(0.46, 0.5, max(g.x, g.y));
                    float d = length(vP);
                    float fade = (1.0 - smoothstep(25.0, 85.0, d)) * smoothstep(12.0, 18.0, max(abs(vP.x), abs(vP.y) * 0.8));
                    gl_FragColor = vec4(vec3(1.0, 0.25, 0.8) * line * 0.9, line * fade * 0.8);
                }`,
        });
        const farPlane = new THREE.Mesh(new THREE.PlaneGeometry(220, 220), far);
        farPlane.rotation.x = -Math.PI / 2; farPlane.position.y = -0.05;
        sc.add(farPlane); this.farMat = far;

        // the frame: neon rails round the field, and a bright line where the towers stand
        const rail = (x0, z0, x1, z1, hex, hdr = 2.2, w = 0.14) => {
            const m = new THREE.Mesh(new THREE.BoxGeometry(1, 0.12, 1), new THREE.MeshBasicMaterial({ color: new THREE.Color(hex).multiplyScalar(hdr), toneMapped: false }));
            m.position.set((x0 + x1) / 2, 0.06, (z0 + z1) / 2); m.scale.set(Math.abs(x1 - x0) + w, 1, Math.abs(z1 - z0) + w); sc.add(m); return m;
        };
        rail(-W / 2, -H / 2, W / 2, -H / 2, 0xff3fd0); rail(-W / 2, H / 2, W / 2, H / 2, 0x26f6ff);
        rail(-W / 2, -H / 2, -W / 2, H / 2, 0xa070ff); rail(W / 2, -H / 2, W / 2, H / 2, 0xa070ff);
        rail(-W / 2, wz(ENEMY_ROWS), W / 2, wz(ENEMY_ROWS), 0xff3fd0, 1.2, 0.06);
        rail(-W / 2, wz(PZ_TOP), W / 2, wz(PZ_TOP), 0x26f6ff, 1.4, 0.08);
    }

    _buildPieces() {
        const sc = this.scene, M = this.models;
        // slots
        this.slotPads = [];
        const padGeo = new THREE.CylinderGeometry(0.74, 0.82, 0.08, 10);
        const ringGeo = new THREE.TorusGeometry(0.86, 0.035, 8, 40); ringGeo.rotateX(Math.PI / 2);
        for (let i = 0; i < 10; i++) {
            const g = new THREE.Group();
            const pad = new THREE.Mesh(padGeo, new THREE.MeshStandardMaterial({ color: 0x140a2a, emissive: 0x6a2cff, emissiveIntensity: 0.7, metalness: 0.6, roughness: 0.3 }));
            pad.position.y = 0.05; g.add(pad);
            const ring = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color: new THREE.Color(0xa070ff).multiplyScalar(2), toneMapped: false }));
            ring.position.y = 0.1; g.add(ring);
            g.userData = { pad, ring }; this.slotPads.push(g); sc.add(g);
        }
        // mushrooms + body segments (instanced)
        this.mush = M.instanced('mushroom', W * H); this.mush.forEach((im) => sc.add(im));
        this.mushSig = '';
        this.bodies = M.instanced('body', 320); this.bodies.forEach((im) => sc.add(im));
        for (const im of [...this.mush, ...this.bodies]) { im.setColorAt(0, new THREE.Color(1, 1, 1)); im.instanceColor.setUsage(THREE.DynamicDrawUsage); }
        // pools of individual pieces
        const pool = (key, kind, n) => { this.pools[key] = []; for (let i = 0; i < n; i++) { const o = M.make(kind); o.visible = false; sc.add(o); this.pools[key].push(o); } };
        pool('head', 'head', 48); pool('flea', 'flea', 8); pool('spider', 'spider', 5); pool('scorpion', 'scorpion', 4);
        // the ship, its flame and its shield
        this.ship = new THREE.Group();
        this.shipModel = M.make('ship'); this.ship.add(this.shipModel);
        this.flame = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.8, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.4, 1.6, 3), toneMapped: false, transparent: true, opacity: 0.9 }));
        this.flame.rotation.x = Math.PI / 2; this.flame.position.set(0, 0.2, 0.85); this.ship.add(this.flame);
        this.shield = new THREE.Mesh(new THREE.SphereGeometry(1.0, 20, 14), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.3, 1.2, 2.0), transparent: true, opacity: 0.18, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
        this.shield.position.y = 0.3; this.shield.visible = false; this.ship.add(this.shield);
        sc.add(this.ship);
        // bullets and spit
        this.bulletMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(0.1, 0.1, 0.7), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.5, 3, 3), toneMapped: false }), 96);
        this.bulletMesh.count = 0; this.bulletMesh.frustumCulled = false; sc.add(this.bulletMesh);
        this.shotMesh = new THREE.InstancedMesh(new THREE.SphereGeometry(0.26, 10, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 0.5, 2.2), toneMapped: false }), 32);
        this.shotMesh.count = 0; this.shotMesh.frustumCulled = false; sc.add(this.shotMesh);
        // pickups
        this.pickups = [];
        for (let i = 0; i < 10; i++) {
            const m = new THREE.Mesh(new THREE.OctahedronGeometry(0.34), new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }));
            m.visible = false; sc.add(m); this.pickups.push(m);
        }
        this.dummy = new THREE.Object3D();
        this.tmpC = new THREE.Color();
    }

    // ------------------------------------------------------------------------------------------ per frame
    /** Bring the picture up to date with G. `dt` is real seconds (animation), not sim time. */
    sync(G, dt) {
        this.t += dt; this._dt = dt;
        this.floorMat.uniforms.time.value = this.t;
        this.farMat.uniforms.time.value = this.t;
        this._slots(G);
        this._mushrooms(G);
        this._chains(G);
        this._pests(G);
        this._ship(G);
        this._bullets(G);
        this._pickups(G);
        this.fx.update(dt, this.stage.camera, this.stage.height);
        // trail embers behind every head
        if (this.t % 0.05 < dt && this.lastHeads) for (const h of this.lastHeads) this.fx.spawn(h[0], 0.5, h[1], (Math.random() - 0.5) * 0.4, 0.5, (Math.random() - 0.5) * 0.4, 0xff3fd0, 0.35, 0.5, 0, 1.6);
    }

    _slots(G) {
        const t = this.t;
        G.slots.forEach((s, i) => {
            const g = this.slotPads[i], tw = s.tower;
            g.position.set(wx(s.x + 0.5), 0, wz(s.y + 0.5));
            const sel = i === this.selected;
            const { pad, ring } = g.userData;
            const col = tw ? (tw.wrecked ? 0xff2a2a : TOWER_COL[tw.kind]) : 0xa070ff;
            pad.material.emissive.set(col);
            pad.material.emissiveIntensity = tw ? (tw.wrecked ? 0.5 + 0.4 * Math.sin(t * 9) : 0.9) : 0.35 + 0.15 * Math.sin(t * 2 + i);
            ring.material.color.set(col).multiplyScalar(sel ? 3.4 + Math.sin(t * 8) : tw ? 1.6 : 1.0);
            ring.scale.setScalar(sel ? 1.12 + 0.05 * Math.sin(t * 8) : 1);
            // the tower itself
            let rec = this.towerObjs.get(i);
            if (tw && (!rec || rec.id !== tw.id)) {
                if (rec) this.scene.remove(rec.obj);
                const obj = this.models.make('t-' + tw.kind); obj.position.set(wx(s.x + 0.5), 0.08, wz(s.y + 0.5));
                this.scene.add(obj);
                rec = { obj, id: tw.id, kind: tw.kind, lvl: -1, born: t, aim: 0, kick: 0 };
                this.towerObjs.set(i, rec);
            }
            if (!tw && rec) { this.scene.remove(rec.obj); this.towerObjs.delete(i); rec = null; }
            if (rec) {
                const age = Math.min(1, (t - rec.born) * 3.2);
                const pop = age < 1 ? 1 + Math.sin(age * Math.PI) * 0.35 - (1 - age) * 0.6 : 1;
                const lvlScale = 1 + 0.12 * tw.lvl;
                rec.obj.scale.setScalar(Math.max(0.05, pop) * lvlScale);
                rec.kick = Math.max(0, rec.kick - dtOf(this) * 8);
                const target = tw.aim || 0;
                let d = target - rec.aim; d = Math.atan2(Math.sin(d), Math.cos(d));
                rec.aim += d * 0.35;
                rec.obj.rotation.y = rec.aim;
                rec.obj.position.z = wz(s.y + 0.5) + rec.kick * 0.12;
                setFlash(rec.obj, rec.kick * 0.5 + (tw.wrecked ? -0.3 : 0));
                rec.obj.visible = true;
                rec.obj.traverse((o) => { if (o.isMesh && o.material.color) o.material.color.setScalar(tw.wrecked ? 0.18 : 1); });
                if (tw.wrecked && Math.random() < 0.15) this.fx.spawn(wx(s.x + 0.5) + (Math.random() - 0.5) * 0.5, 0.8, wz(s.y + 0.5), 0, 1.2, 0, 0x888888, 0.5, 0.9, 0, 0.7);
                if (rec.lvl !== tw.lvl) {
                    rec.lvl = tw.lvl;
                    for (const c of [...(rec.pips || [])]) rec.obj.remove(c);
                    rec.pips = [];
                    for (let k = 0; k < tw.lvl; k++) {
                        const pip = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 6), new THREE.MeshBasicMaterial({ color: new THREE.Color(TOWER_COL[tw.kind]).multiplyScalar(3), toneMapped: false }));
                        pip.position.set((k - (tw.lvl - 1) / 2) * 0.28 / (1 + 0.12 * tw.lvl), 0.04, 0.9 / (1 + 0.12 * tw.lvl)); rec.obj.add(pip); rec.pips.push(pip);
                    }
                }
            }
        });
    }

    _mushrooms(G) {
        let sig = '';
        for (let i = 0; i < G.mush.length; i++) sig += G.mush[i] ? G.mush[i] + (G.poison[i] ? 'p' : '') : '0';
        if (sig === this.mushSig) { this._mushPulse(G); return; }
        this.mushSig = sig;
        let n = 0;
        const d = this.dummy, c = this.tmpC;
        for (let i = 0; i < G.mush.length; i++) {
            const hp = G.mush[i];
            if (!hp) continue;
            const cx = i % W, cy = (i / W) | 0;
            const s = 0.55 + 0.45 * (hp / MUSH_HP);
            d.position.set(wx(cx + 0.5), 0, wz(cy + 0.5));
            d.rotation.set(0, ((cx * 7 + cy * 13) % 6) * 1.047, 0);
            d.scale.setScalar(s); d.updateMatrix();
            if (G.poison[i]) c.setRGB(0.5, 2.2, 0.5); else c.setRGB(1, 1, 1).multiplyScalar(0.7 + 0.3 * hp / MUSH_HP);
            for (const im of this.mush) { im.setMatrixAt(n, d.matrix); im.setColorAt(n, c); }
            n++;
        }
        for (const im of this.mush) { im.count = n; im.instanceMatrix.needsUpdate = true; im.instanceColor.needsUpdate = true; }
    }
    _mushPulse() { /* poisoned mushrooms are tinted green by instance colour */ }

    _chains(G) {
        const d = this.dummy, t = this.t, c = this.tmpC;
        let nb = 0, nh = 0;
        const heads = this.pools.head;
        this.lastHeads = [];
        const wave = G.wave;
        const bodyHue = ((wave * 0.11) % 1);
        for (const im of this.bodies) for (const m of [].concat(im.material)) { m.emissive.setHSL(bodyHue, 0.9, 0.42); }
        const live = new Set();
        for (const ch of G.chains) {
            const boss = ch.boss;
            ch.segs.forEach((seg, i) => {
                const [x, y] = segPos(ch, seg);
                live.add(seg.id);
                let dx = seg.x - seg.px, dy = seg.y - seg.py;
                let yaw = this.segYaw.get(seg.id);
                if (dx || dy) {
                    const target = Math.atan2(-dx, -dy);
                    if (yaw === undefined) yaw = target;
                    let dd = target - yaw; dd = Math.atan2(Math.sin(dd), Math.cos(dd));
                    yaw += dd * 0.25;
                } else if (yaw === undefined) yaw = -Math.PI / 2;
                this.segYaw.set(seg.id, yaw);
                const bob = Math.sin(t * 9 + i * 0.7) * 0.08;
                const sc = (boss ? 1.9 : 1) * (1 + Math.min(0.35, (seg.mhp - 1) * 0.02));
                if (i === 0) {
                    const o = heads[nh++]; if (!o) return;
                    o.visible = true; o.position.set(wx(x), bob, wz(y)); o.rotation.y = yaw; o.scale.setScalar(sc * (ch.dive ? 1.15 : 1));
                    setFlash(o, seg.flash * 1.2 + (ch.dive ? 0.5 + 0.4 * Math.sin(t * 20) : 0)); setChill(o, ch.slow > 0 ? 1 : 0);
                    this.lastHeads.push([wx(x), wz(y)]);
                } else {
                    d.position.set(wx(x), bob, wz(y)); d.rotation.set(0, yaw, 0); d.scale.setScalar(sc); d.updateMatrix();
                    const f = 1 + seg.flash * 2.6;
                    if (ch.slow > 0) c.setRGB(0.5 * f, 0.9 * f, 1.8 * f); else c.setRGB(f, f, f);
                    for (const im of this.bodies) { im.setMatrixAt(nb, d.matrix); im.setColorAt(nb, c); }
                    nb++;
                }
            });
        }
        for (let i = nh; i < heads.length; i++) heads[i].visible = false;
        for (const im of this.bodies) { im.count = nb; im.instanceMatrix.needsUpdate = true; im.instanceColor.needsUpdate = true; }
        if (this.segYaw.size > 400) for (const k of this.segYaw.keys()) if (!live.has(k)) this.segYaw.delete(k);
    }

    _pests(G) {
        const used = { flea: 0, spider: 0, scorpion: 0 };
        for (const p of G.pests) {
            const o = this.pools[p.type][used[p.type]++]; if (!o) continue;
            o.visible = true;
            const bob = p.type === 'flea' ? Math.abs(Math.sin(this.t * 14)) * 0.25 : Math.sin(this.t * 12) * 0.06;
            o.position.set(wx(p.x), bob, wz(p.y));
            if (p.type === 'flea') o.rotation.set(0, Math.PI, 0);
            else o.rotation.set(0, p.vx > 0 ? -Math.PI / 2 : Math.PI / 2, 0);
            o.scale.setScalar(1 + (p.type === 'spider' ? Math.sin(this.t * 20) * 0.04 : 0));
            setFlash(o, p.flash * 1.2); setChill(o, p.slow > 0 ? 1 : 0);
        }
        for (const k of Object.keys(used)) for (let i = used[k]; i < this.pools[k].length; i++) this.pools[k][i].visible = false;
    }

    _ship(G) {
        const s = G.ship, o = this.ship, t = this.t;
        o.visible = s.alive && !(s.inv > 0 && s.inv < 3 && Math.floor(t * 16) % 2 === 0);
        o.position.set(wx(s.x), 0.35 + Math.sin(t * 5) * 0.04, wz(s.y));
        const roll = -(s.vx || 0) * 0.035;
        this.shipModel.rotation.z += (roll - this.shipModel.rotation.z) * 0.25;
        this.shipModel.rotation.x = (s.vy || 0) * 0.01;
        this.flame.scale.set(1, 0.7 + Math.random() * 0.6, 1);
        this.shield.visible = s.shield > 0;
        this.shield.material.opacity = 0.12 + 0.06 * Math.sin(t * 6) + (s.shield - 1) * 0.04;
        this.shipLight.position.set(wx(s.x), 2.2, wz(s.y));
        this.shipLight.intensity = o.visible ? 22 : 0;
        if (s.rapid > 0 || s.spread > 0) this.fx.spawn(wx(s.x), 0.4, wz(s.y) + 0.6, (Math.random() - 0.5) * 1.2, 0.8, 1.5, s.spread > 0 ? 0xff4fd8 : 0xffe14a, 0.25, 0.35, 0, 2.5);
    }

    _bullets(G) {
        const d = this.dummy;
        let n = 0;
        for (const b of G.bullets) {
            if (n >= 96) break;
            d.position.set(wx(b.x), 0.35, wz(b.y)); d.rotation.set(0, Math.atan2(-(b.vx || 0), -b.vy), 0); d.scale.setScalar(1); d.updateMatrix();
            this.bulletMesh.setMatrixAt(n++, d.matrix);
        }
        this.bulletMesh.count = n; this.bulletMesh.instanceMatrix.needsUpdate = true;
        n = 0;
        for (const s of G.shots) {
            if (n >= 32) break;
            d.position.set(wx(s.x), 0.4, wz(s.y)); d.rotation.set(0, 0, 0); d.scale.setScalar(1 + 0.2 * Math.sin(this.t * 20 + n)); d.updateMatrix();
            this.shotMesh.setMatrixAt(n++, d.matrix);
        }
        this.shotMesh.count = n; this.shotMesh.instanceMatrix.needsUpdate = true;
    }

    _pickups(G) {
        this.pickups.forEach((m, i) => {
            const p = G.pickups[i];
            if (!p) { m.visible = false; return; }
            m.visible = true;
            m.position.set(wx(p.x), 0.55 + Math.sin(this.t * 5 + i) * 0.12, wz(p.y));
            m.rotation.y = this.t * 3; m.rotation.x = this.t * 1.7;
            m.material.color.set(PICK_COL[p.kind]).multiplyScalar(2.4);
        });
    }

    // ------------------------------------------------------------------------------------------ events
    /** Called once per frame with the events the sim emitted. */
    events(list, G) {
        const fx = this.fx, st = this.stage;
        for (const e of list) {
            switch (e.type) {
                case 'pop': {
                    const x = wx(e.x), z = wz(e.y);
                    fx.burst(x, 0.5, z, e.head ? 0xffd23a : 0xff3fd0, e.head ? 26 : 12, e.head ? 6 : 4, 0.3, 0.7);
                    if (e.head) fx.ring(x, z, 0xffd23a, 0.3, 2.4, 0.4);
                    this.popup?.(e.x, e.y, '+' + e.pts, e.head ? 'head' : 'body');
                    st.kick(e.head ? 0.1 : 0.03);
                    break;
                }
                case 'pestdie': fx.burst(wx(e.x), 0.5, wz(e.y), 0xffe14a, 24, 6, 0.32, 0.8); fx.ring(wx(e.x), wz(e.y), 0xffe14a, 0.3, 2.2, 0.4); this.popup?.(e.x, e.y, '+' + e.pts, 'pest'); st.kick(0.12); break;
                case 'hit': fx.burst(wx(e.x), 0.6, wz(e.y), 0xffffff, 4, 2.5, 0.2, 0.3); break;
                case 'mushhit': fx.burst(wx(e.x), 0.4, wz(e.y), 0xff9ad8, 3, 2.2, 0.18, 0.3); break;
                case 'mushdie': fx.burst(wx(e.x), 0.4, wz(e.y), e.eaten ? 0x66ff99 : 0xff9ad8, 10, 3.5, 0.24, 0.5); break;
                case 'mushgrow': fx.ring(wx(e.x), wz(e.y), 0xff9ad8, 0.1, 0.8, 0.3, 1.4); break;
                case 'poison': fx.burst(wx(e.x), 0.4, wz(e.y), 0x66ff44, 6, 2, 0.22, 0.6, -0.5); break;
                case 'dive': fx.ring(wx(e.x + 0.5), wz(e.y + 0.5), 0x66ff44, 0.2, 1.8, 0.4); break;
                case 'tfire': this._towerFire(e); break;
                case 'boom': fx.burst(wx(e.x), 0.4, wz(e.y), 0xff8c3a, 36, 7, 0.4, 0.8); fx.ring(wx(e.x), wz(e.y), 0xff8c3a, 0.3, e.r + 0.4, 0.45); st.kick(0.18); break;
                case 'bomb': {
                    fx.ring(wx(e.x), wz(e.y), 0xffffff, 0.5, 30, 0.9, 3); fx.ring(wx(e.x), wz(e.y), 0x26f6ff, 0.5, 22, 0.7, 3);
                    fx.burst(wx(e.x), 0.5, wz(e.y), 0xffffff, 80, 14, 0.5, 1.0);
                    st.kick(1.0); st.flash(0.65, 0xffffff); break;
                }
                case 'death': {
                    fx.burst(wx(e.x), 0.5, wz(e.y), 0x26f6ff, 70, 9, 0.45, 1.1); fx.burst(wx(e.x), 0.5, wz(e.y), 0xff3fd0, 40, 6, 0.4, 1.0);
                    fx.ring(wx(e.x), wz(e.y), 0x26f6ff, 0.4, 7, 0.8); st.kick(1.1); st.flash(0.5, 0xff3030); break;
                }
                case 'shieldbreak': fx.ring(wx(e.x), wz(e.y), 0x4ff0ff, 0.5, 4, 0.5); fx.burst(wx(e.x), 0.5, wz(e.y), 0x4ff0ff, 30, 6, 0.3, 0.6); st.kick(0.4); break;
                case 'towerdown': fx.burst(wx(e.x + 0.5), 0.6, wz(e.y + 0.5), 0xff3030, 40, 7, 0.4, 0.9); fx.ring(wx(e.x + 0.5), wz(e.y + 0.5), 0xff3030, 0.3, 3, 0.5); st.kick(0.5); st.flash(0.25, 0xff2020); break;
                case 'build': { const c = TOWER_COL[e.kind] || 0xffffff; fx.burst(wx(e.x + 0.5), 0.2, wz(e.y + 0.5), c, 30, 5, 0.32, 0.7); fx.ring(wx(e.x + 0.5), wz(e.y + 0.5), c, 0.2, 2.4, 0.5); break; }
                case 'upgrade': { const c = TOWER_COL[e.kind] || 0xffffff; fx.burst(wx(e.x + 0.5), 0.5, wz(e.y + 0.5), c, 40, 6, 0.3, 0.9, -2); fx.ring(wx(e.x + 0.5), wz(e.y + 0.5), c, 0.2, 3, 0.6); break; }
                case 'sell': fx.burst(wx(e.x + 0.5), 0.5, wz(e.y + 0.5), 0xffd23a, 20, 4, 0.3, 0.7); this.popup?.(e.x + 0.5, e.y, '+$' + e.gold, 'gold'); break;
                case 'pickup': fx.burst(wx(e.x), 0.5, wz(e.y), PICK_COL[e.kind], 24, 5, 0.3, 0.7); fx.ring(wx(e.x), wz(e.y), PICK_COL[e.kind], 0.3, 2.2, 0.4); this.popup?.(e.x, e.y, e.kind === 'gold' ? '+$40' : e.kind.toUpperCase(), 'pick'); break;
                case 'spawn': fx.ring(wx(e.x + 0.5), wz(e.y + 0.5), 0xff3fd0, 0.2, 2, 0.4); break;
                case 'pest': fx.ring(wx(Math.max(0.5, Math.min(W - 0.5, e.x))), wz(Math.max(0.5, Math.min(H - 0.5, e.y))), 0xffe14a, 0.2, 1.6, 0.4); break;
                case 'spit': fx.burst(wx(e.x), 0.6, wz(e.y), 0xff3fd0, 10, 3, 0.3, 0.5); break;
                case 'bossdown': fx.ring(wx(e.x), wz(e.y), 0xffffff, 0.5, 26, 1.2, 3); fx.burst(wx(e.x), 0.8, wz(e.y), 0xffd23a, 120, 14, 0.55, 1.4); st.kick(1.2); st.flash(0.7, 0xffffff); break;
                case 'wavestart': if (e.boss) { st.kick(0.8); st.flash(0.4, 0xff3fd0); } break;
                case 'regen': break;
                case 'extralife': st.flash(0.3, 0x5dff8f); break;
                case 'combo': this.popup?.(G.ship.x, G.ship.y - 1.2, `×${e.mult} COMBO`, 'combo'); break;
                default: break;
            }
        }
    }

    _towerFire(e) {
        const fx = this.fx, c = TOWER_COL[e.kind] || 0xffffff;
        const a = v3(wx(e.sx), 0.9, wz(e.sy));
        const rec = this.towerObjs.get(e.slot); if (rec) rec.kick = 1;
        fx.burst(a.x, 0.9, a.z, c, 3, 2.5, 0.22, 0.25, 0, 2.5);
        const tip = (tx, ty) => v3(wx(tx), 0.6, wz(ty));
        if (e.kind === 'blaster') fx.beam(a, tip(e.tx, e.ty), c, 0.09, 0.09);
        else if (e.kind === 'cryo') { fx.beam(a, tip(e.tx, e.ty), c, 0.2, 0.2, 2); fx.burst(wx(e.tx), 0.6, wz(e.ty), 0xbff4ff, 8, 2.5, 0.25, 0.7, -1); }
        else if (e.kind === 'rail') { const b = v3(wx(e.ex), 0.7, wz(e.ey)); fx.beam(a, b, c, 0.3, 0.28, 3); fx.beam(a, b, 0xffffff, 0.1, 0.18, 3); this.stage.kick(0.12); }
        else if (e.kind === 'scatter') for (const [x, y] of e.to) { fx.beam(a, tip(x, y), c, 0.1, 0.12); fx.burst(wx(x), 0.6, wz(y), c, 4, 2.5, 0.2, 0.3); }
        else if (e.kind === 'arc') {
            let prev = a;
            for (const [x, y] of e.to) {
                const to = tip(x, y); const n = 4;
                let p = prev;
                for (let k = 1; k <= n; k++) {
                    const q = k === n ? to : prev.clone().lerp(to, k / n).add(v3((Math.random() - 0.5) * 0.7, (Math.random() - 0.5) * 0.4, (Math.random() - 0.5) * 0.7));
                    fx.beam(p, q, c, 0.1, 0.16, 3); p = q;
                }
                fx.burst(to.x, 0.6, to.z, c, 6, 3, 0.22, 0.4);
                prev = to;
            }
        } else if (e.kind === 'mortar') fx.shell(a, v3(wx(e.tx), 0.2, wz(e.ty)), e.flight || 0.6, 5);
    }
}

function dtOf(a) { return a._dt || 0.016; }

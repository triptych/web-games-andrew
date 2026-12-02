// The battle diorama: a painted backdrop far behind, a little tabletop stage, the party on the right facing the
// Hollowed on the left (the classic side-on layout), a camera hung in front and above. Reads G.battle; never changes
// it. Sim events are played one after another as animations (busy while any remain), and the view keeps its own
// "shown" copy of each unit's HP and Shell so the numbers move with the blows, not ahead of them.

import * as THREE from 'three';
import { FOES } from '../sim/data/enemies.js';
import { CHAPTERS } from '../sim/data/world.js';
import { setHollow, setFlash, setTint } from './models.js';
import { FX, KIND_COLOR } from './fx.js';

const BG_OF_CH = ['citadel', 'marches', 'river', 'fen', 'thornwood', 'snow', 'coast', 'lighthouse'];
const GROUND = [0x5a5560, 0x9a8a62, 0x6f9a52, 0x5e7a5a, 0x3f5a32, 0xe8eef6, 0xcdb88a, 0x8a8a8a];
const PHYS = new Set(['blade', 'spear', 'bow', 'staff', 'dagger']);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/** A mottled painted ground: soft blotches of light and dark, tinted by the stage colour. */
function groundTexture() {
    const c = document.createElement('canvas');
    c.width = c.height = 512;
    const g = c.getContext('2d');
    g.fillStyle = '#b8b8b8';
    g.fillRect(0, 0, 512, 512);
    let seed = 7;
    const r = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    for (let i = 0; i < 900; i++) {
        const x = r() * 512, y = r() * 512, rad = 6 + r() * 40, v = 150 + r() * 90;
        const grad = g.createRadialGradient(x, y, 0, x, y, rad);
        grad.addColorStop(0, `rgba(${v},${v},${v},0.35)`);
        grad.addColorStop(1, `rgba(${v},${v},${v},0)`);
        g.fillStyle = grad;
        g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
    }
    for (let i = 0; i < 2500; i++) { const v = 120 + r() * 120; g.fillStyle = `rgba(${v},${v},${v},0.5)`; g.fillRect(r() * 512, r() * 512, 2, 2); }
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(3, 3);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
}

export class BattleView {
    constructor(models, { onPopup, onSound } = {}) {
        this.models = models;
        this.onPopup = onPopup || (() => {});
        this.onSound = onSound || (() => {});
        this.scene = new THREE.Scene();
        this.camera = new THREE.PerspectiveCamera(30, 1, 0.5, 300);
        this.fx = new FX(this.scene);
        this.units = {};
        this.queue = [];
        this.cur = null;           // the event being played and its timer
        this.time = 0;
        this.battleRef = null;
        this.loader = new THREE.TextureLoader();
        this.bgTex = {};

        this.scene.add(new THREE.HemisphereLight(0xfff4e0, 0x4a4050, 1.2));
        this.key = new THREE.DirectionalLight(0xfff0d8, 2.4);
        this.key.position.set(6, 12, 8);
        this.key.castShadow = true;
        this.key.shadow.mapSize.set(1024, 1024);
        Object.assign(this.key.shadow.camera, { left: -12, right: 12, top: 10, bottom: -10, near: 1, far: 40 });
        this.scene.add(this.key);
        const rim = new THREE.DirectionalLight(0x9fb8ff, 0.9);
        rim.position.set(-8, 6, -10);
        this.scene.add(rim);

        // the stage: a rounded tabletop with a lip, the painted world behind it
        const top = new THREE.Mesh(new THREE.CylinderGeometry(13, 13.6, 0.8, 48), new THREE.MeshStandardMaterial({ color: 0x8a8a6a, roughness: 0.95, map: groundTexture() }));
        top.scale.z = 0.55;
        top.position.y = -0.4;
        top.receiveShadow = true;
        this.ground = top;
        this.scene.add(top);
        this.backdrop = new THREE.Mesh(new THREE.PlaneGeometry(90, 50), new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: true, fog: false }));
        this.backdrop.position.set(0, 9, -26);
        this.scene.add(this.backdrop);
        this.props = new THREE.Group();
        this.scene.add(this.props);
        this.scene.fog = new THREE.Fog(0xd8c8b0, 30, 80);
    }

    setChapter(ch) {
        const key = BG_OF_CH[ch] || 'marches';
        if (this.bgKey !== key) {
            this.bgKey = key;
            const tex = this.bgTex[key] || (this.bgTex[key] = this.loader.load(`assets/art/bg-${key}.webp`, (t) => { t.colorSpace = THREE.SRGBColorSpace; }));
            tex.colorSpace = THREE.SRGBColorSpace;
            this.backdrop.material.map = tex;
            this.backdrop.material.needsUpdate = true;
        }
        this.ground.material.color.set(GROUND[ch] || 0x8a8a6a);
        this.scene.fog.color.set(CHAPTERS[ch].sky).lerp(new THREE.Color(0xd8c8b0), 0.5);
        this._props(ch);
    }

    _props(ch) {
        this.props.clear();
        const m = (c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.9 });
        const rnd = (i, k) => { const x = Math.sin(i * 127.1 + k * 311.7 + ch * 17.3) * 43758.5453; return x - Math.floor(x); };
        const tree = (i) => {
            const o = new THREE.Group();
            const t = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.2, 1.4, 6), m(0x5a4330)); t.position.y = 0.7;
            const pine = ch === 4 || ch === 5;
            const crown = pine ? new THREE.Mesh(new THREE.ConeGeometry(0.9, 2.4, 7), m(ch === 5 ? 0x3a5a48 : 0x2f5a2a))
                : new THREE.Mesh(new THREE.SphereGeometry(1, 10, 8), m(ch === 1 ? 0x9a8a4a : ch === 6 || ch === 7 ? 0x5a8a3a : 0x4f7a3a));
            crown.position.y = pine ? 2.2 : 2.0; if (!pine) crown.scale.set(1, 0.85, 1);
            o.add(t, crown);
            if (ch === 5) { const snow = new THREE.Mesh(new THREE.ConeGeometry(0.55, 0.8, 7), m(0xf4f8ff)); snow.position.y = 3.0; o.add(snow); }
            return o;
        };
        const pillar = () => {
            const o = new THREE.Group();
            const h = 1.2 + Math.random() * 2.6;
            const c = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.5, h, 10), m(0x6a6670)); c.position.y = h / 2; c.rotation.z = (Math.random() - 0.5) * 0.15;
            o.add(c);
            return o;
        };
        // a ring of scenery behind and beside the stage; nothing between the camera and the fight
        for (let i = 0; i < 22; i++) {
            const back = i < 15;
            const x = back ? -13 + (i / 14) * 26 + (rnd(i, 1) - 0.5) * 1.5 : (i % 2 ? -1 : 1) * (9.5 + rnd(i, 2) * 2.5);
            const z = back ? -4.2 - rnd(i, 3) * 3.5 : -2.5 + rnd(i, 4) * 4;
            let o;
            const r = rnd(i, 5);
            if (ch === 0 || ch === 7 && r < 0.4) o = ch === 0 ? pillar() : tree(i);
            else if (r < 0.55) o = tree(i);
            else if (r < 0.8) { o = new THREE.Mesh(new THREE.DodecahedronGeometry(0.4 + rnd(i, 6) * 0.6), m(ch === 5 ? 0xe8eef6 : ch === 6 ? 0xb8a888 : 0x8a8478)); o.position.y = 0.2; }
            else { o = new THREE.Group(); for (let k = 0; k < 5; k++) { const g = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.6, 4), m(ch === 1 ? 0xc9b46a : ch === 5 ? 0xdde6f0 : 0x6a9a3a)); g.position.set((k - 2) * 0.18, 0.3, (k % 2) * 0.15); g.rotation.z = (k - 2) * 0.15; o.add(g); } }
            o.position.x = x; o.position.z = z;
            o.scale.multiplyScalar(0.9 + rnd(i, 7) * 0.5);
            o.traverse((q) => { if (q.isMesh) { q.castShadow = true; q.receiveShadow = true; } });
            this.props.add(o);
        }
        // grass tufts and pebbles across the stage floor, low enough never to hide anyone
        for (let i = 0; i < 40; i++) {
            const x = (rnd(i, 8) - 0.5) * 22, z = (rnd(i, 9) - 0.5) * 11;
            if (Math.abs(x) < 6.5 && Math.abs(z) < 4.5) continue;
            const g = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.35, 4), m(ch === 0 ? 0x6a6670 : ch === 5 ? 0xffffff : ch === 1 ? 0xb8a060 : 0x5a8a3a));
            g.position.set(x, 0.17, z);
            this.props.add(g);
        }
    }

    /** Build the units for a new battle. */
    build(G) {
        const B = G.battle;
        this.battleRef = B;
        for (const u of Object.values(this.units)) this.scene.remove(u.obj);
        this.units = {};
        this.queue = [];
        this.cur = null;
        this.setChapter(G.ch);
        const party = B.units.filter((u) => u.side === 'party');
        const foes = B.units.filter((u) => u.side === 'foe');
        party.forEach((u, i) => {
            const n = party.length;
            const z = (i - (n - 1) / 2) * 1.9;
            const x = 3.6 + Math.abs(i - (n - 1) / 2) * 0.55;
            this._add(u, u.key, new THREE.Vector3(x, 0, z), -Math.PI / 2, 1);
        });
        foes.forEach((u, i) => {
            const n = foes.length;
            const f = FOES[u.key];
            const z = (i - (n - 1) / 2) * (f.boss ? 3.2 : 2.6);
            const x = -3.6 - (f.boss ? 1.0 : 0) - Math.abs(i - (n - 1) / 2) * 0.6;
            this._add(u, f.model, new THREE.Vector3(x, 0, z), Math.PI / 2, f.scale || 1, f.tint);
        });
    }

    _add(u, model, home, face, scale, tint) {
        const obj = this.models.make(model, { own: true, hollow: u.side === 'foe' ? 1 : 0, tint: tint ?? null });
        obj.scale.multiplyScalar(scale * 1.25);
        obj.position.copy(home);
        obj.rotation.y = face;
        obj.traverse((o) => { if (o.isMesh) { o.castShadow = true; } });
        this.scene.add(obj);
        const size = obj.userData.size || { h: 1.8 };
        this.units[u.id] = {
            id: u.id, side: u.side, obj, home: home.clone(), base: home.clone(), face, h: (size.h || 1.8) * scale * 1.25,
            hp: u.hp, maxHp: u.maxHp, shell: u.shell, maxShell: u.maxShell, broken: false, ko: u.ko, hollow: u.side === 'foe' ? 1 : 0,
            restoring: 0, fade: 1, lunge: 0, lungeTo: null, shake: 0, flash: 0, glow: 0, glowColor: 0xffffff, charge: false, tilt: 0,
        };
        if (u.ko) this.units[u.id].tilt = 1;
    }

    /** Where to anchor a label over a unit. */
    head(id) {
        const u = this.units[id];
        if (!u) return null;
        return new THREE.Vector3(u.obj.position.x, u.h + 0.35, u.obj.position.z);
    }
    chest(id) {
        const u = this.units[id];
        return u ? new THREE.Vector3(u.obj.position.x, u.h * 0.55, u.obj.position.z) : new THREE.Vector3();
    }

    enqueue(events) { for (const e of events) this.queue.push(e); }
    get busy() { return !!this.cur || this.queue.length > 0; }

    /** Durations, in seconds, of how long each event holds the stage. */
    _start(e) {
        const U = (id) => this.units[id];
        let dur = 0;
        switch (e.type) {
            case 'act': {
                const a = U(e.unit);
                if (!a) break;
                this.banner?.(e.name, a.side);
                const tgt = e.targets?.[0] && U(e.targets[0]);
                const phys = PHYS.has(e.kind) || e.foeSkill && ['strike', 'maul', 'sweep', 'hunt', 'avalanche'].includes(e.foeSkill);
                if (e.foeSkill === 'windup') { a.glow = 1; a.glowColor = 0xff7a3a; a.charge = true; dur = 0.7; this.onSound('windup'); break; }
                if (e.item) { a.glow = 0.7; a.glowColor = 0x8cf09a; dur = 0.45; break; }
                if (e.name === 'Defend') { a.glow = 0.6; a.glowColor = 0x9fc3ff; dur = 0.35; break; }
                if (e.name === 'Let Go') { a.glow = 1.2; a.glowColor = 0xffffff; this.pulse?.(0.75, 0xffffff); this.fx.rise(this.chest(e.unit), 0xffffff, 60, 1.2); dur = 1.1; this.onSound('ebb'); break; }
                if (phys && tgt && tgt !== a) {
                    a.lunge = 0.001; a.lungeTo = tgt.obj.position.clone(); dur = 0.42;
                } else {
                    a.glow = 1; a.glowColor = KIND_COLOR[e.kind] || 0xffffff;
                    this.fx.rise(this.chest(e.unit), KIND_COLOR[e.kind] || 0xffffff, 14, 0.8);
                    if (tgt && tgt !== a && e.targets.length === 1) this.fx.bolt(this.chest(e.unit), this.chest(e.targets[0]), KIND_COLOR[e.kind] || 0xffffff, 0.32);
                    dur = 0.5;
                }
                if (e.boost) this.fx.burst(this.chest(e.unit), KIND_COLOR.ember, 10 * e.boost, 2);
                if (a.side === 'foe' && e.charged) { a.charge = false; a.glow = 0; }
                this.onSound('cast', e);
                break;
            }
            case 'hit': {
                const t = U(e.unit);
                if (!t) break;
                t.hp = Math.max(0, t.hp - e.amount);
                t.shake = 0.35; t.flash = 1;
                const p = this.chest(e.unit);
                this.fx.burst(p, e.kind === 'hollow' ? KIND_COLOR.hollow : (KIND_COLOR[e.kind] || 0xffffff), e.weak ? 22 : 12, e.weak ? 4 : 2.5);
                this.onPopup(String(e.amount), this.head(e.unit), e.weak ? 'weak' : t.side === 'party' ? '' : '');
                this.onSound('hit', e);
                dur = 0.2;
                break;
            }
            case 'shell': { const t = U(e.unit); if (t) { t.shell = e.shell; this.onSound('crack'); } dur = 0.05; break; }
            case 'reveal': this.onPopup('WEAK', this.head(e.unit), 'word small'); dur = 0.05; break;
            case 'resist': dur = 0; break;
            case 'break': {
                const t = U(e.unit);
                if (!t) break;
                t.broken = true; t.shell = 0; t.charge = false; t.glow = 0;
                this.fx.burst(this.chest(e.unit), KIND_COLOR.break, 50, 6);
                this.onPopup('BREAK', this.head(e.unit), 'break');
                this.pulse?.(0.35, 0xffe2a0);
                this.onSound('break');
                dur = 0.55;
                break;
            }
            case 'stunned': this.onPopup('remembering…', this.head(e.unit), 'word small'); dur = 0.4; break;
            case 'recover': { const t = U(e.unit); if (t) { t.broken = false; t.shell = e.shell; } dur = 0.2; break; }
            case 'restored': {
                const t = U(e.unit);
                if (!t) break;
                t.restoring = 0.001; t.ko = true;
                this.fx.rise(this.chest(e.unit), KIND_COLOR.restore, 40, 1.4);
                this.onPopup('RESTORED', this.head(e.unit), 'restored');
                this.onSound('restore');
                dur = 0.9;
                break;
            }
            case 'ko': { const t = U(e.unit); if (t) { t.ko = true; t.tilt = 0.001; } this.onSound('ko'); dur = 0.5; break; }
            case 'revive': { const t = U(e.unit); if (t) { t.ko = false; t.tilt = 0; } dur = 0.3; break; }
            case 'heal': {
                const t = U(e.unit);
                if (!t) break;
                t.hp = Math.min(t.maxHp, t.hp + e.amount);
                if (!e.quiet) { this.fx.rise(this.chest(e.unit), KIND_COLOR.heal, 20, 0.9); this.onPopup('+' + e.amount, this.head(e.unit), 'heal'); this.onSound('heal'); dur = 0.25; }
                break;
            }
            case 'buff': { const t = U(e.unit); if (t) { this.fx.rise(this.chest(e.unit), 0x9fc3ff, 12, 0.8); } dur = 0.12; break; }
            case 'debuff': this.onPopup('slowed', this.head(e.unit), 'word small'); dur = 0.15; break;
            case 'windup': this.onPopup('gathering…', this.head(e.unit), 'word small'); dur = 0.3; break;
            case 'miss': this.onPopup('miss', this.head(e.unit), 'word small'); dur = 0.2; break;
            case 'brand': {
                const t = U(e.unit);
                if (t) { t.hp = Math.max(1, t.hp - e.amount); t.glow = 0.9; t.glowColor = 0xb07aff; this.onPopup(String(e.amount), this.head(e.unit), 'small'); }
                dur = 0.35;
                break;
            }
            case 'victory': dur = 0.9; this.onSound('victory'); break;
            case 'defeat': dur = 0.9; break;
            case 'turn': dur = 0; break;
            case 'round': dur = 0; break;
            default: dur = 0;
        }
        this.cur = { e, t: 0, dur };
    }

    /** Copy the true state onto the shown state once the queue is empty (a safety net). */
    settle(G) {
        const B = G.battle;
        if (!B || B !== this.battleRef) return;
        for (const u of B.units) {
            const v = this.units[u.id];
            if (!v) continue;
            v.hp = u.hp; v.maxHp = u.maxHp; v.shell = u.shell; v.broken = u.broken; v.charge = !!u.charge;
            if (u.side === 'party') { if (u.ko && !v.tilt) v.tilt = 1; if (!u.ko) v.tilt = 0; v.ko = u.ko; }
        }
    }

    frame(dt, G) {
        this.time += dt;
        // play the queue
        let guard = 0;
        while (guard++ < 40) {
            if (this.cur) {
                this.cur.t += dt;
                if (this.cur.t < this.cur.dur) break;
                this.cur = null;
                dt = 0;
            }
            if (!this.queue.length) { if (G) this.settle(G); break; }
            this._start(this.queue.shift());
        }
        // on narrow screens the two lines close up (and the foes step back) so both fit
        const asp = this.camera.aspect || 1.6;
        const spread = clamp(asp / 1.5, 0.42, 1);
        for (const u of Object.values(this.units)) {
            u.home.x = u.base.x * spread;
            u.home.z = u.base.z * (asp < 1 ? 0.8 : 1) - (asp < 1 && u.side === 'foe' ? 2.2 : 0);
        }
        // animate units
        for (const u of Object.values(this.units)) {
            const o = u.obj;
            let x = u.home.x, z = u.home.z, y = 0;
            if (u.lunge > 0 && u.lungeTo) {
                u.lunge = Math.min(1, u.lunge + this.dtLast / 0.42);
                const k = Math.sin(u.lunge * Math.PI);
                x += (u.lungeTo.x - u.home.x) * 0.55 * k;
                z += (u.lungeTo.z - u.home.z) * 0.55 * k;
                y += k * 0.3;
                if (u.lunge >= 1) u.lunge = 0;
            }
            if (u.shake > 0) { u.shake = Math.max(0, u.shake - this.dtLast); x += Math.sin(this.time * 70) * u.shake * 0.4; }
            if (!u.ko && !u.restoring) y += Math.sin(this.time * 2.2 + u.home.z) * 0.03;
            o.position.set(x, y, z);
            // knocked down / lifted away
            if (u.side === 'party') {
                if (u.tilt > 0 && u.tilt < 1) u.tilt = Math.min(1, u.tilt + this.dtLast * 3);
                o.rotation.z = u.tilt * 1.2;
                o.rotation.y = u.face;
            }
            if (u.restoring > 0) {
                u.restoring = Math.min(2.6, u.restoring + this.dtLast);
                const k = Math.min(1, u.restoring / 1.2);
                u.hollow = 1 - k;
                setHollow(o, u.hollow);
                if (u.restoring > 1.3) {
                    const f = Math.min(1, (u.restoring - 1.3) / 1.2);
                    o.position.y += f * 1.6;
                    o.scale.setScalar(o.scale.x);
                    o.traverse((q) => { if (q.isMesh) { q.material.transparent = true; q.material.opacity = 1 - f; } });
                    if (f >= 1) o.visible = false;
                }
            }
            u.flash = Math.max(0, u.flash - this.dtLast * 4);
            u.glow = Math.max(0, u.glow - this.dtLast * (u.charge ? 0 : 1.6));
            if (u.charge) u.glow = 0.5 + Math.sin(this.time * 8) * 0.3;
            if (u.flash > 0) setFlash(o, u.flash * 0.9, 0xffffff);
            else if (u.glow > 0) setFlash(o, u.glow * 0.5, u.glowColor);
            else setFlash(o, 0);
        }
        this.fx.update(dt || this.dtLast || 0.016);
        // camera: a slow drift around the front of the stage
        // fit the whole line-up to the screen: back off on narrow screens, but never into a speck
        const halfW = asp < 1 ? 4.6 : 7.4;
        const dist = clamp(halfW / (Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2)) * asp), 13, 30);
        const sway = Math.sin(this.time * 0.18) * 0.6;
        // a short landscape screen keeps the command menu on the left: slide the stage right of it
        const shift = asp > 1.4 && this.viewH && this.viewH < 520 ? -2.4 : 0;
        this.camera.position.set(0.4 + sway + shift, 2.2 + dist * 0.17, dist);
        this.camera.lookAt(shift, asp < 1 ? 1.0 : 0.55, 0);
    }

    tick(dt, G) { this.dtLast = dt; this.frame(dt, G); }

    project(v, w, h) {
        if (!v) return null;
        const p = v.clone().project(this.camera);
        if (p.z > 1) return null;
        return { x: (p.x + 1) / 2 * w, y: (1 - p.y) / 2 * h };
    }

    /** The foe under a tap, for targeting. */
    unitAt(clientX, clientY, w, h, side = 'foe') {
        let best = null, bd = 90;
        for (const u of Object.values(this.units)) {
            if (u.side !== side || u.ko) continue;
            const p = this.project(this.chest(u.id), w, h);
            if (!p) continue;
            const d = Math.hypot(p.x - clientX, p.y - clientY);
            if (d < bd) { bd = d; best = u.id; }
        }
        return best;
    }
}

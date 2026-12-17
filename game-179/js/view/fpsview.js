// The surface, in first person: terrain, sky, weather, creatures and Corsairs (Meshy models),
// pickups, objectives, the dropship, hazards and their telegraphs, and the gun in your hands.
// Reads the expedition E every frame and answers its events. Never changes E.

import * as THREE from 'three';
import { PLAYER, CELL, EXTRACT } from '../config.js';
import { BIOMES, ENEMIES } from '../sim/data.js';
import { buildLevelMeshes } from './levelmesh.js';
import { Prop } from './models.js';
import { FX, Weather } from './fx.js';
import { ViewModel } from './viewmodel.js';
import { gunOf } from '../sim/player.js';
import { goal } from '../sim/fps.js';

const SKY_VS = `varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`;
const SKY_FS = `
uniform vec3 top; uniform vec3 horizon; uniform float time; uniform float flash; uniform float storm;
varying vec3 vDir;
float h(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); }
float n(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f);
  return mix(mix(h(i),h(i+vec2(1,0)),f.x), mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x), f.y); }
void main(){
  float y = clamp(vDir.y, 0.0, 1.0);
  vec3 c = mix(horizon, top, pow(clamp(y * 1.6, 0.0, 1.0), 0.7));
  vec2 uv = vDir.xz / max(0.12, vDir.y + 0.15) * 1.4 + vec2(time * 0.03, time * 0.012);
  float cl = n(uv) * 0.6 + n(uv * 2.3) * 0.3 + n(uv * 5.1) * 0.1;
  cl = smoothstep(0.45 - storm * 0.2, 0.85, cl) * smoothstep(0.0, 0.25, y);
  c = mix(c, horizon * 0.55, cl * 0.8);
  c += vec3(0.55, 0.65, 0.9) * flash * (0.4 + cl);
  gl_FragColor = vec4(c, 1.0);
}`;

export class FpsView {
    constructor(stage, E) {
        this.stage = stage;
        this.E = E;
        const B = this.B = BIOMES[E.spec.biome];
        const scene = this.scene = new THREE.Scene();
        scene.fog = new THREE.Fog(B.fog, B.fogNear, B.fogFar);
        this.camera = new THREE.PerspectiveCamera(80, stage.aspect, 0.05, 400);
        this.camera.rotation.order = 'YXZ';

        this.skyMat = new THREE.ShaderMaterial({
            vertexShader: SKY_VS, fragmentShader: SKY_FS, side: THREE.BackSide, depthWrite: false, fog: false,
            uniforms: { top: { value: new THREE.Color(B.sky[0]) }, horizon: { value: new THREE.Color(B.fog) }, time: { value: 0 }, flash: { value: 0 }, storm: { value: 0 } },
        });
        this.sky = new THREE.Mesh(new THREE.SphereGeometry(300, 24, 12), this.skyMat);
        scene.add(this.sky);

        this.hemi = new THREE.HemisphereLight(B.light, 0x18120e, 1.25);
        scene.add(this.hemi);
        this.sun = new THREE.DirectionalLight(B.light, B.sun * 1.6);
        this.sun.position.set(30, 60, 20);
        scene.add(this.sun);

        const lv = buildLevelMeshes(E.L);
        this.levelMeshes = lv.meshes;
        this.liquidMat = lv.liquidMat;
        for (const m of lv.meshes) scene.add(m);

        this.fx = new FX(scene);
        this.weather = new Weather(scene, E.spec.biome, this.fx.dot);
        this.vm = new ViewModel();

        this.props = new Map();       // enemy id → { prop, e }
        this.pick = new Map();        // pickup id → mesh
        this.projs = new Map();       // proj id → mesh
        this.sentryMeshes = [];
        this.boulders = [];
        this.shared();
        this.buildObjectives();
        this.buildHazards();

        // the dropship that brought you, and comes back for you
        this.dropship = new Prop('dropship', { ownMaterials: false });
        scene.add(this.dropship.root);
        const lz = E.extract, st = E.L.start;
        this.lz = { x: (st % E.L.W + 0.5) * CELL, z: (((st / E.L.W) | 0) + 0.5) * CELL, y: E.L.floor[st] };
        this.dropship.root.position.set(this.lz.x + 7, this.lz.y, this.lz.z + 2);
        this.dropT = 0;
        void lz;

        // extraction ring and the objective beam
        this.zone = new THREE.Mesh(new THREE.RingGeometry(EXTRACT.hold ? 6.6 : 6.6, 7, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x7fe0a8, transparent: true, opacity: 0.6, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false }));
        this.zone.visible = false;
        scene.add(this.zone);
        this.beam = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 120, 8, 1, true), new THREE.MeshBasicMaterial({ color: 0xffcc66, transparent: true, opacity: 0.35, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
        scene.add(this.beam);

        this.shake = 0; this.flash = 0; this.landDip = 0; this.bobT = 0; this.roll = 0;
        this.sonarSprites = [];
    }

    // ------------------------------------------------------------------ shared assets
    shared() {
        const m = (color, e = 0) => new THREE.MeshLambertMaterial({ color, emissive: color, emissiveIntensity: e });
        this.G = {
            box: new THREE.BoxGeometry(1, 1, 1), oct: new THREE.OctahedronGeometry(0.5), sph: new THREE.SphereGeometry(0.5, 10, 8), cyl: new THREE.CylinderGeometry(0.5, 0.5, 1, 10),
        };
        this.M = {
            health: m(0xf4f4f4, 0.25), red: m(0xff3040, 0.9), medkit: m(0x7fe0a8, 0.5), armor: m(0x4fa8ff, 0.7),
            shell: m(0xffa040, 0.4), rivet: m(0x80ff90, 0.4), cell: m(0xff6a20, 1.1), salvage: m(0x9a9aa6, 0.15),
            spore: m(0x6cffd0, 1.2), fuel: m(0xffd84a, 0.6), datapad: m(0x7fc8ff, 1.0),
            bolt: new THREE.MeshBasicMaterial({ color: 0xff5040 }), spit: new THREE.MeshBasicMaterial({ color: 0x9cff3a }),
            grenade: m(0x30302a, 0.3), lance: new THREE.MeshBasicMaterial({ color: 0xffa050 }),
            node: m(0xffcc66, 0.8), crystal: m(0x7fe8ff, 1.0), crate: m(0x6a5a48, 0.05), beacon: m(0xff8a2a, 1.4),
            vent: new THREE.MeshBasicMaterial({ color: 0xff6a20, transparent: true, opacity: 0.6 }),
            puff: m(0x7cffa0, 0.8), sentry: m(0xd8d4cc, 0.1), sentryEye: m(0x7fe8ff, 1.5), rock: m(0x3a3230, 0.0),
        };
    }

    pickupMesh(kind) {
        const g = new THREE.Group();
        const add = (geo, mat, sx, sy, sz, y = 0, x = 0) => { const o = new THREE.Mesh(geo, mat); o.scale.set(sx, sy, sz); o.position.set(x, y, 0); g.add(o); };
        const G = this.G, M = this.M;
        switch (kind) {
            case 'health': add(G.box, M.health, 0.5, 0.35, 0.5); add(G.box, M.red, 0.34, 0.37, 0.1); add(G.box, M.red, 0.1, 0.37, 0.34); break;
            case 'medkit': add(G.box, M.health, 0.6, 0.4, 0.4); add(G.box, M.medkit, 0.2, 0.42, 0.42); break;
            case 'armor': add(G.oct, M.armor, 0.8, 1, 0.4); break;
            case 'shell': for (let k = 0; k < 3; k++) add(G.cyl, M.shell, 0.14, 0.4, 0.14, 0, -0.18 + k * 0.18); break;
            case 'rivet': add(G.box, M.rivet, 0.45, 0.3, 0.3); break;
            case 'cell': add(G.cyl, M.cell, 0.25, 0.5, 0.25); break;
            case 'salvage': add(G.box, M.salvage, 0.7, 0.25, 0.5); add(G.box, M.salvage, 0.3, 0.3, 0.3, 0.25, 0.1); break;
            case 'spore': for (let k = 0; k < 3; k++) add(G.sph, M.spore, 0.3, 0.3, 0.3, k * 0.12, -0.15 + k * 0.15); break;
            case 'fuel': add(G.cyl, M.fuel, 0.35, 0.6, 0.35); break;
            case 'datapad': add(G.box, M.datapad, 0.45, 0.06, 0.32); break;
        }
        return g;
    }

    buildObjectives() {
        const E = this.E;
        this.objMeshes = E.objectives.map((o) => {
            const g = new THREE.Group();
            g.position.set(o.x, o.y, o.z);
            let prop = null;
            if (o.kind === 'pod') {
                prop = new Prop('pod', { ownMaterials: false });
                prop.root.rotation.set(0.25, 0.7, 0.12);
                g.add(prop.root);
                // the survivors huddle by the hatch
                E.spec.survivors.forEach((sid, k) => {
                    const s = new Prop('survivor', { ownMaterials: false });
                    const a = 2.2 + k * 0.9;
                    s.root.position.set(Math.sin(a) * 2.2, 0, Math.cos(a) * 2.2);
                    s.root.rotation.y = a + Math.PI;
                    s.root.scale.setScalar(0.9 + (k % 2) * 0.1);
                    g.add(s.root);
                });
            } else if (o.kind === 'tempest') {
                prop = new Prop('tempest', { ownMaterials: true });
                g.add(prop.root);
                for (let k = 0; k < 5; k++) {
                    const c = new THREE.Mesh(this.G.box, this.M.crate);
                    const a = k * 1.3;
                    c.position.set(Math.sin(a) * 3.5, 0.5, Math.cos(a) * 3.5); c.scale.set(1.4, 1, 1); c.rotation.y = a;
                    g.add(c);
                }
            } else if (o.kind === 'core') {
                const c = new THREE.Mesh(this.G.box, this.M.crate); c.scale.set(1.4, 1.1, 1); c.position.y = 0.55; g.add(c);
                const core = new THREE.Mesh(this.G.cyl, this.M.beacon); core.scale.set(0.35, 0.8, 0.35); core.position.y = 1.5; g.add(core);
                for (let k = 0; k < 4; k++) { const d = new THREE.Mesh(this.G.box, this.M.crate); const a = k * 1.7 + 0.5; d.position.set(Math.sin(a) * 4, 0.5, Math.cos(a) * 4); d.rotation.y = a; g.add(d); }
            } else if (o.kind === 'blackbox') {
                const c = new THREE.Mesh(this.G.box, this.M.shell); c.scale.set(0.8, 0.5, 0.6); c.position.y = 0.25; c.rotation.y = 0.4; g.add(c);
                const l = new THREE.Mesh(this.G.sph, this.M.red); l.scale.setScalar(0.15); l.position.y = 0.6; g.add(l); g.userData.blink = l;
            } else if (o.kind === 'scan') {
                const c = new THREE.Mesh(this.G.oct, this.M.crystal); c.scale.set(0.8, 1.6, 0.8); c.position.y = 1.6; g.add(c); g.userData.spin = c;
                const r = new THREE.Mesh(new THREE.RingGeometry(4.2, 4.5, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x7fc8ff, transparent: true, opacity: 0.5, side: THREE.DoubleSide, depthWrite: false })); r.position.y = 0.08; g.add(r);
            } else if (o.kind === 'node') {
                const mat = E.spec.mission === 'samples' ? this.M.spore : E.spec.mission === 'fuelcells' ? this.M.fuel : E.spec.mission === 'auric' ? this.M.node : this.M.salvage;
                for (let k = 0; k < 5; k++) { const c = new THREE.Mesh(this.G.oct, mat); const a = k * 1.25; c.position.set(Math.sin(a) * 0.5, 0.5 + (k % 2) * 0.2, Math.cos(a) * 0.5); c.scale.set(0.5, 1.2 + (k % 3) * 0.3, 0.5); c.rotation.set(Math.sin(a) * 0.4, a, Math.cos(a) * 0.4); g.add(c); }
            }
            g.userData.prop = prop;
            this.scene.add(g);
            return g;
        });
    }

    buildHazards() {
        this.ventMeshes = this.E.vents.map((v) => {
            const m = new THREE.Mesh(new THREE.CircleGeometry(1.4, 12).rotateX(-Math.PI / 2), this.M.vent.clone());
            m.position.set(v.x, v.y + 0.06, v.z);
            this.scene.add(m);
            return m;
        });
        this.puffMeshes = this.E.puffs.map((f) => {
            const m = new THREE.Mesh(this.G.sph, this.M.puff);
            m.position.set(f.x, f.y + 0.5, f.z);
            this.scene.add(m);
            return m;
        });
    }

    // ------------------------------------------------------------------ events
    onEvents(events) {
        const E = this.E, p = E.player;
        for (const e of events) {
            switch (e.type) {
                case 'fire': {
                    this.vm.fire(e.gun);
                    const col = { pistol: 0x7fe8ff, shotgun: 0xffc060, rifle: 0x90ffa0, lance: 0xff8040 }[e.gun];
                    this.fx.light(p.x, p.y + PLAYER.eye, p.z, col, 6, 0.08, 10);
                    break;
                }
                case 'tracer': {
                    const [dx, dy, dz] = [Math.sin(p.yaw) * Math.cos(p.pitch), Math.sin(p.pitch), -Math.cos(p.yaw) * Math.cos(p.pitch)];
                    const rx = Math.cos(p.yaw), rz = Math.sin(p.yaw);
                    const from = [p.x + dx * 0.8 + rx * 0.2, p.y + PLAYER.eye - 0.18 + dy * 0.8, p.z + dz * 0.8 + rz * 0.2];
                    const col = { pistol: 0x7fe8ff, shotgun: 0xffd080, rifle: 0xa0ffb0 }[e.gun] || 0xffffff;
                    for (const end of e.ends) this.fx.tracer(from, end, col, 0.07);
                    break;
                }
                case 'impact': this.fx.burst(e.x, e.y, e.z, e.kind === 'bullet' ? 6 : 10, { color: e.kind === 'spit' ? [0.5, 1, 0.2] : e.kind === 'blaster' ? [1, 0.35, 0.25] : [1, 0.85, 0.5], speed: 4, life: 0.35, up: 1 }); break;
                case 'hit': this.fx.burst(e.x, e.y, e.z, 7, { color: e.faction === 'pirate' ? [0.9, 0.15, 0.1] : [0.55, 0.9, 0.3], speed: 5, life: 0.45 }); { const r = this.props.get(e.id); if (r) r.hitT = 0.12; } break;
                case 'kill': this.fx.burst(e.x, e.y + 0.8, e.z, 26, { color: ENEMIES[e.type].faction === 'pirate' ? [0.9, 0.2, 0.1] : [0.5, 0.9, 0.3], speed: 7, life: 0.8, up: 3 }); break;
                case 'explode': {
                    const col = e.kind === 'spit' ? [0.5, 1, 0.2] : [1, 0.6, 0.2];
                    this.fx.burst(e.x, e.y, e.z, 50, { color: col, speed: 10, life: 0.7, up: 3 });
                    this.fx.burst(e.x, e.y, e.z, 20, { color: [0.35, 0.3, 0.28], speed: 3, life: 1.4, up: 2, grav: -1 });
                    this.fx.light(e.x, e.y + 1, e.z, e.kind === 'spit' ? 0x9cff3a : 0xff8030, 30, 0.35, e.r * 4);
                    const d = Math.hypot(e.x - p.x, e.z - p.z);
                    this.shake = Math.max(this.shake, Math.max(0, 1 - d / 14) * 0.6);
                    break;
                }
                case 'strike_warn': {
                    const col = e.kind === 'bolt' ? 0xbfd8ff : e.kind === 'rock' ? 0xffa050 : 0xff4040;
                    this.fx.ring(e.x, e.y, e.z, e.r, e.t, col);
                    if (e.kind === 'rock') {
                        const b = new THREE.Mesh(this.G.oct, this.M.rock);
                        b.scale.set(1.6, 1.3, 1.5); b.position.set(e.x, e.y + 60, e.z);
                        this.scene.add(b);
                        this.boulders.push({ mesh: b, t: e.t, max: e.t, x: e.x, y: e.y, z: e.z });
                    }
                    break;
                }
                case 'bolt': this.fx.bolt(e.x, e.y, e.z); this.flash = 1; { const d = Math.hypot(e.x - p.x, e.z - p.z); this.shake = Math.max(this.shake, Math.max(0, 1 - d / 20) * 0.5); } break;
                case 'rock': this.fx.burst(e.x, e.y + 0.3, e.z, 40, { color: [0.45, 0.38, 0.32], speed: 7, life: 0.9, up: 4, drag: 2 }); this.shake = Math.max(this.shake, 0.35); break;
                case 'vent': this.fx.column(e.x, e.y, e.z, 1.6, 9, 1.6, 0xff7030, 0.55); this.fx.light(e.x, e.y + 2, e.z, 0xff6020, 25, 1.6, 14); break;
                case 'puff': this.fx.sphere(e.x, e.y + 1, e.z, 3.6, 4, 0x7cff9a, 0.35); this.fx.burst(e.x, e.y + 0.6, e.z, 40, { color: [0.4, 1, 0.5], speed: 4, life: 1.6, up: 1, grav: -0.5, drag: 2.5 }); break;
                case 'hurt': this.shake = Math.max(this.shake, Math.min(0.5, e.dmg / 40)); this.roll = (Math.random() - 0.5) * 0.08; break;
                case 'land': this.landDip = Math.min(0.25, e.v / 40); break;
                case 'pickup': this.fx.burst(e.x, e.y + 0.5, e.z, 14, { color: [1, 1, 0.7], speed: 3, life: 0.4, up: 2, grav: 0 }); break;
                case 'objective': this.fx.burst(e.x, e.y + 1, e.z, 50, { color: [1, 0.85, 0.4], speed: 6, life: 1, up: 5, grav: 4 }); this.fx.light(e.x, e.y + 2, e.z, 0xffcc66, 20, 0.8, 16); break;
                case 'ability': if (e.id === 'sonar') this.fx.ring(e.x, p.y, e.z, 16, 0.6, 0x7fe8ff); else if (e.id === 'calm') this.fx.ring(e.x, p.y, e.z, 16, 0.6, 0xc49bff); else if (e.id === 'stim') this.fx.burst(p.x, p.y + 1, p.z, 30, { color: [0.4, 1, 0.6], speed: 3, life: 0.8, up: 2, grav: 0 }); break;
                case 'sentry_fire': this.fx.tracer([e.x, e.y, e.z], [e.tx, e.ty, e.tz], 0x7fe8ff, 0.06); break;
                case 'enemy_fire': this.fx.light(e.x, e.y + 1.4, e.z, 0xff5040, 5, 0.08, 6); break;
                case 'switch': this.vm.setGun(e.gun); break;
                case 'lob': this.fx.ring(e.x, e.y, e.z, e.r, e.t, e.kind === 'spit' ? 0x9fe060 : 0xff7040); break;
                case 'boss_call': this.fx.ring(e.x, p.y, e.z, 7, 0.8, 0xff6040); break;
                case 'gust': this.fx.burst(p.x - e.x * 0.5, p.y + 1.5, p.z - e.z * 0.5, 30, { color: [0.6, 0.65, 0.75], speed: 2, life: 1, up: 0, grav: 0, drag: 0 }); break;
            }
        }
    }

    // ------------------------------------------------------------------ frame
    frame(dt, time, look) {
        const E = this.E, p = E.player, cam = this.camera;
        this.stage.resize();
        cam.aspect = this.stage.aspect;
        cam.fov = this.stage.aspect < 1 ? 92 : 80;
        cam.updateProjectionMatrix();

        // ---------------------------------------------- camera
        this.shake = Math.max(0, this.shake - dt * 2.2);
        this.landDip = Math.max(0, this.landDip - dt * 1.5);
        this.roll *= Math.max(0, 1 - dt * 6);
        const sp = Math.hypot(p.vx, p.vz);
        if (p.ground) this.bobT += dt * sp * 1.15;
        const bob = p.ground ? Math.sin(this.bobT) * 0.045 * Math.min(1, sp / 9) : 0;
        let eye = p.y + (p.dead ? 0.35 : PLAYER.eye) + bob - this.landDip;
        if (E.phase === 'drop') eye += Math.max(0, E.dropT) * 3;
        const sh = this.shake * 0.25;
        cam.position.set(p.x + (Math.random() - 0.5) * sh, eye + (Math.random() - 0.5) * sh, p.z + (Math.random() - 0.5) * sh);
        cam.rotation.y = -p.yaw;
        cam.rotation.x = p.pitch;
        cam.rotation.z = this.roll + (p.dead ? 0.5 : 0) + (E.gust.t > 0 ? Math.sin(time * 9) * 0.006 : 0);

        // ---------------------------------------------- sky, light, weather
        this.flash = Math.max(0, this.flash - dt * 4);
        this.skyMat.uniforms.time.value = time;
        this.skyMat.uniforms.flash.value = this.flash;
        this.skyMat.uniforms.storm.value = E.storm;
        this.sky.position.copy(cam.position);
        this.hemi.intensity = 1.25 - E.storm * 0.35 + this.flash * 2.2;
        this.sun.intensity = this.B.sun * 1.6 * (1 - E.storm * 0.4);
        this.scene.fog.far = this.B.fogFar * (1 - E.storm * 0.35);
        this.scene.fog.near = this.B.fogNear * (1 - E.storm * 0.3);
        this.weather.update(dt, cam.position, E.storm, E.gust.t > 0 ? E.gust : null);
        if (this.liquidMat?.map) { this.liquidMat.map.offset.x = time * 0.03; this.liquidMat.map.offset.y = time * 0.02; }

        // ---------------------------------------------- creatures and Corsairs
        const seen = new Set();
        for (const e of E.enemies) {
            seen.add(e.id);
            let r = this.props.get(e.id);
            if (!r) {
                r = { prop: new Prop(ENEMIES[e.type].model), hitT: 0, walk: Math.random() * 6, deadT: 0 };
                this.scene.add(r.prop.root);
                this.props.set(e.id, r);
            }
            this.placeEnemy(r, e, dt, time);
        }
        for (const [id, r] of this.props) {
            if (seen.has(id)) continue;
            // gone from the sim: finish the death fade then drop it
            r.deadT += dt;
            r.prop.fade(Math.max(0, 1 - r.deadT));
            if (r.deadT > 1) { r.prop.dispose(); this.props.delete(id); }
        }

        // ---------------------------------------------- pickups
        const live = new Set();
        for (const k of E.pickups) {
            live.add(k.id);
            let m = this.pick.get(k.id);
            if (!m) { m = this.pickupMesh(k.kind); this.scene.add(m); this.pick.set(k.id, m); }
            m.position.set(k.x, k.y + 0.55 + Math.sin(time * 2.4 + k.bob) * 0.12, k.z);
            m.rotation.y = time * 1.6 + k.bob;
        }
        for (const [id, m] of this.pick) if (!live.has(id)) { this.scene.remove(m); this.pick.delete(id); }

        // ---------------------------------------------- projectiles
        const lp = new Set();
        for (const b of E.proj) {
            lp.add(b.id);
            let m = this.projs.get(b.id);
            if (!m) {
                const mat = b.kind === 'spit' ? this.M.spit : b.kind === 'grenade' ? this.M.grenade : b.kind === 'lance' ? this.M.lance : this.M.bolt;
                m = new THREE.Mesh(this.G.sph, mat);
                m.scale.setScalar(b.kind === 'lance' ? 0.45 : b.kind === 'blaster' ? 0.22 : 0.35);
                if (b.kind === 'blaster') m.scale.z = 0.7;
                this.scene.add(m); this.projs.set(b.id, m);
            }
            m.position.set(b.x, b.y, b.z);
            m.lookAt(b.x + b.vx, b.y + b.vy, b.z + b.vz);
            if (Math.random() < 0.5) this.fx.burst(b.x, b.y, b.z, 1, { color: b.kind === 'spit' ? [0.4, 0.9, 0.2] : b.kind === 'lance' ? [1, 0.6, 0.3] : b.kind === 'grenade' ? [0.6, 0.5, 0.4] : [1, 0.3, 0.2], speed: 0.4, life: 0.25, up: 0, grav: 0 });
        }
        for (const [id, m] of this.projs) if (!lp.has(id)) { this.scene.remove(m); this.projs.delete(id); }

        // ---------------------------------------------- sentries
        while (this.sentryMeshes.length < E.sentries.length) {
            const g = new THREE.Group();
            const legs = new THREE.Mesh(this.G.cyl, this.M.sentry); legs.scale.set(0.5, 0.8, 0.5); legs.position.y = 0.4; g.add(legs);
            const head = new THREE.Mesh(this.G.box, this.M.sentry); head.scale.set(0.5, 0.35, 0.7); head.position.y = 1.0; g.add(head);
            const eyeM = new THREE.Mesh(this.G.sph, this.M.sentryEye); eyeM.scale.setScalar(0.18); eyeM.position.set(0, 1.0, -0.36); g.add(eyeM);
            g.userData.head = head; this.scene.add(g); this.sentryMeshes.push(g);
        }
        this.sentryMeshes.forEach((g, i) => {
            const s = E.sentries[i];
            g.visible = !!s;
            if (s) { g.position.set(s.x, s.y, s.z); g.rotation.y = -s.yaw; }
        });

        // ---------------------------------------------- objectives, hazards, dropship
        E.objectives.forEach((o, i) => {
            const g = this.objMeshes[i];
            if (g.userData.spin) g.userData.spin.rotation.y = time;
            if (g.userData.blink) g.userData.blink.visible = Math.sin(time * 6) > 0;
            if (o.done) g.visible = o.kind === 'pod' || o.kind === 'scan';
            if (o.kind === 'tempest' && g.userData.prop) g.userData.prop.glow(0xff2040, 0.4 + Math.sin(time * 3) * 0.3);
        });
        E.vents.forEach((v, i) => {
            const m = this.ventMeshes[i];
            m.material.opacity = v.state === 'warn' ? 0.5 + 0.5 * Math.abs(Math.sin(time * 16)) : v.state === 'erupt' ? 1 : 0.25;
            if (v.state === 'erupt' && Math.random() < 0.7) this.fx.burst(v.x, v.y + 0.3, v.z, 3, { color: [1, 0.5, 0.15], speed: 2, up: 10, life: 0.9, grav: 2 });
            if (v.state === 'warn' && Math.random() < 0.3) this.fx.burst(v.x, v.y + 0.1, v.z, 1, { color: [0.6, 0.5, 0.45], speed: 1, up: 3, life: 0.8, grav: -1 });
        });
        E.puffs.forEach((f, i) => {
            const m = this.puffMeshes[i];
            const s = f.state === 'swell' ? 1.2 + (0.75 - f.t) * 1.4 : f.state === 'ready' ? 0.9 + Math.sin(time * 2 + i) * 0.06 : f.state === 'regrow' ? 0.3 : 0.2;
            m.scale.setScalar(s);
        });
        for (const b of this.boulders) {
            b.t -= dt;
            const fall = Math.min(1, Math.max(0, b.t / 0.6));
            b.mesh.position.y = b.y + 0.6 + fall * fall * 40;
            b.mesh.rotation.x += dt * 3;
            if (b.t < -5) { this.scene.remove(b.mesh); b.gone = true; }
        }
        this.boulders = this.boulders.filter((b) => !b.gone);

        this.updateDropship(dt, time);

        // zone and beam
        const ext = E.extract;
        this.zone.visible = E.phase === 'extract' || E.objectives.every((o) => o.done);
        this.zone.position.set(ext.x, ext.y + 0.1, ext.z);
        this.zone.material.opacity = 0.35 + 0.3 * Math.abs(Math.sin(time * 3));
        const g = goal(E);
        this.beam.visible = E.phase !== 'done';
        this.beam.position.set(g.x, 60, g.z);
        this.beam.material.color.setHex(E.phase === 'extract' ? 0x7fe0a8 : 0xffcc66);

        // sonar markers
        this.updateSonar(time);

        this.fx.update(dt);
        const gun = gunOf(p);
        if (gun) this.vm.setGun(gun.id);
        this.vm.update(dt, { speed: sp, ground: p.ground, look, aspect: this.stage.aspect, t: time });

        // ---------------------------------------------- draw
        this.stage.begin();
        this.stage.draw(this.scene, cam);
        if (!p.dead && E.phase !== 'done') { this.stage.clearDepth(); this.stage.draw(this.vm.scene, this.vm.camera); }
    }

    placeEnemy(r, e, dt, time) {
        const root = r.prop.root;
        const D = ENEMIES[e.type];
        root.position.set(e.x, e.y, e.z);
        root.rotation.set(0, -e.yaw, 0);
        const sp = Math.hypot(e.vx, e.vz);
        r.walk += dt * (2 + sp * 1.6);
        if (e.dead) {
            // topple, settle (the sim drops the body to the floor), then sink and fade out for good
            r.deadT = Math.min(3, (r.deadT || 0) + dt);
            const k = Math.min(1, r.deadT / 0.4);
            root.rotation.z = k * 1.4;
            root.position.y = e.y - Math.max(0, r.deadT - 1.4) * 0.6;
            const a = Math.max(0, 1 - Math.max(0, r.deadT - 1.6) / 0.8);
            r.prop.fade(a);
            root.visible = a > 0;
            r.prop.glow(0x000000, 0);
            return;
        }
        // gait
        if (e.fly) {
            root.position.y += Math.sin(time * 3 + e.id) * 0.2;
            const flap = Math.sin(r.walk * 1.5) * 0.18;
            root.rotation.z = flap + Math.max(-0.4, Math.min(0.4, (e.vx * Math.cos(e.yaw) + e.vz * Math.sin(e.yaw)) * -0.05));
            root.scale.set(1, 1 + flap * 0.5, 1);
        } else {
            root.position.y += Math.abs(Math.sin(r.walk)) * (e.type === 'skitter' ? 0.12 : 0.06) * Math.min(1, sp / 2);
            root.rotation.z = Math.sin(r.walk) * 0.05 * Math.min(1, sp / 2);
        }
        if (e.state === 'stun') root.rotation.z = Math.sin(time * 14) * 0.12;
        // telegraphs: windups glow and rear up
        r.hitT = Math.max(0, (r.hitT || 0) - dt);
        if (r.hitT > 0) r.prop.glow(0xffffff, 0.8);
        else if (e.state === 'windup' || (e.burst > 0 && e.burstT > 0.2)) {
            r.prop.glow(D.faction === 'pirate' ? 0xff3020 : e.type === 'spitter' ? 0x9cff3a : 0xff5020, 0.5 + 0.5 * Math.abs(Math.sin(time * 18)));
            if (e.type === 'brute') root.rotation.x = -0.35;
            if (e.type === 'spitter') root.scale.set(1, 1.12, 1);
        } else if (e.state === 'charge') { r.prop.glow(0xff3010, 0.7); root.rotation.x = 0.2; }
        else { r.prop.glow(0x000000, 0); root.rotation.x = 0; if (!e.fly) root.scale.set(1, 1, 1); }
        if (e.type === 'sable' || D.boss) root.scale.setScalar(1.05);
    }

    updateDropship(dt, time) {
        const E = this.E, d = this.dropship.root, ext = E.extract, ds = E.dropship;
        d.visible = true;
        if (ds.state === 'landed') { d.position.set(this.lz.x + 7, this.lz.y, this.lz.z + 2); }
        else if (ds.state === 'away') {
            this.dropT += dt;
            d.position.set(this.lz.x + 7 + this.dropT * 8, this.lz.y + this.dropT * this.dropT * 3, this.lz.z + 2 - this.dropT * 6);
            if (this.dropT > 8) d.visible = false;
        } else if (ds.state === 'inbound' || ds.state === 'down') {
            const k = Math.min(1, E.extract.t / (EXTRACT.hold - 2));
            const h = (1 - k) * 60 + 0.2;
            const off = (1 - k) * 70;
            d.position.set(ext.x + 9 + off, ext.y + h + Math.sin(time * 1.5) * 0.15 * (1 - k), ext.z + 3 - off * 0.5);
            d.rotation.y = 0.6;
            if (Math.random() < 0.4) this.fx.burst(d.position.x, d.position.y, d.position.z, 2, { color: [1, 0.6, 0.3], speed: 1, up: -6, life: 0.4, grav: 0 });
        } else if (ds.state === 'leaving') {
            d.position.y += dt * 6;
        }
    }

    updateSonar(time) {
        const E = this.E;
        const on = E.sonarT > 0;
        const want = on ? E.enemies.filter((e) => !e.dead) : [];
        while (this.sonarSprites.length < want.length) {
            const s = new THREE.Sprite(new THREE.SpriteMaterial({ color: 0x7fe8ff, map: this.fx.dot, depthTest: false, transparent: true, fog: false }));
            s.renderOrder = 10;
            this.scene.add(s); this.sonarSprites.push(s);
        }
        this.sonarSprites.forEach((s, i) => {
            const e = want[i];
            s.visible = !!e;
            if (!e) return;
            s.position.set(e.x, e.y + e.h + 0.4, e.z);
            s.scale.setScalar(0.8 + Math.sin(time * 8) * 0.15);
            s.material.color.setHex(ENEMIES[e.type].faction === 'pirate' ? 0xff7a5a : 0x7fe8ff);
        });
    }

    dispose() {
        for (const [, r] of this.props) r.prop.dispose();
        this.props.clear();
        this.fx.dispose();
        this.weather.dispose();
        for (const m of this.levelMeshes) { m.geometry.dispose(); m.material.dispose(); }
        this.sky.geometry.dispose(); this.skyMat.dispose();
        for (const m of Object.values(this.M)) m.dispose();
        for (const g of Object.values(this.G)) g.dispose();
        for (const m of this.ventMeshes) { m.geometry.dispose(); m.material.dispose(); }
        this.zone.geometry.dispose(); this.zone.material.dispose();
        this.beam.geometry.dispose(); this.beam.material.dispose();
        for (const s of this.sonarSprites) s.material.dispose();
        this.scene.clear();
    }
}

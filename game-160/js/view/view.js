// The three.js view: reads G every frame and turns sim events into effects. Never changes G.
import * as THREE from 'three';
import { groundAt, hAt, getWorld, findPath } from '../sim/world.js';
import { nodeShows, npcState, lowTide, spellOn, isNight, world } from '../sim/game.js';
import { ITEMS } from '../sim/data/items.js';
import { FRIEND_IDS } from '../sim/data/friends.js';
import { buildOverworld } from './world3d.js';
import { buildCave } from './caves.js';
import { Actor } from './actors.js';
import { Sky, dotTexture } from './sky.js';
import * as K from './look.js';
import { textures } from './paint.js';

const RARE_COL = { c: 0xfff6c8, u: 0x9ae8ff, r: 0xffb0f0, l: 0xffe080 };

export class View {
    constructor(canvas, { quality = 'high' } = {}) {
        this.canvas = canvas;
        this.quality = quality;
        this.shadows = quality === 'high';
        this.renderer = new THREE.WebGLRenderer({ canvas, antialias: quality === 'high', powerPreference: 'high-performance' });
        this.renderer.outputColorSpace = THREE.SRGBColorSpace;
        this.renderer.shadowMap.enabled = this.shadows;
        this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
        this.scene = new THREE.Scene();
        this.scene.fog = new THREE.Fog(0x9ab8d0, 60, 260);
        this.camera = new THREE.PerspectiveCamera(52, 1, 0.3, 2000);
        this.uniforms = { uTime: { value: 0 }, uFade: { value: 7 }, uFocus: { value: new THREE.Vector3() }, uSeaY: { value: 0 } };
        // painted textures (assets/tex): code-made stand-ins until the files arrive
        this.tex = textures(this.renderer, { cheap: quality !== 'high' });
        this.sky = new Sky(this.scene, { shadows: this.shadows });
        // camera state: yaw 0 looks north (−z), from the south
        this.yaw = 0; this.yawT = 0; this.pitch = 0.62; this.dist = 12; this.distT = 12;
        this.focus = new THREE.Vector3();
        this.seed = null;
        this.zone = null;
        this.caves = {};
        this.nodeT = 0;
        this.nodeKey = '';
        this.player = new Actor('apprentice', { shadows: this.shadows });
        this.puck = new Actor('puck', { shadows: this.shadows });
        this.scene.add(this.player.group, this.puck.group);
        this.npcs = {};
        for (const id of FRIEND_IDS) { this.npcs[id] = new Actor(id, { shadows: this.shadows }); this.scene.add(this.npcs[id].group); }
        this.orrin = new Actor('orrin', { shadows: this.shadows });
        this.scene.add(this.orrin.group);
        this.props = {};
        for (const id of ['cauldron', 'alembic', 'kiln']) { this.props[id] = new Actor(id, { shadows: this.shadows }); this.scene.add(this.props[id].group); }
        this.critters = [];
        // the light you carry: Glowlight warm, Starlamp blue; a soft lantern at night outdoors
        this.lamp = new THREE.PointLight(0xffd890, 0, 18, 1.4);
        this.scene.add(this.lamp);
        // the ring under whatever is in reach
        this.ring = new THREE.Mesh(new THREE.RingGeometry(0.55, 0.7, 28), new THREE.MeshBasicMaterial({ color: 0xfff0a0, transparent: true, opacity: 0.8, depthWrite: false }));
        this.ring.rotation.x = -Math.PI / 2;
        this.scene.add(this.ring);
        // sparkles over things to pick, and bursts of particles
        this.sparkMax = 500;
        this.sparkPos = new Float32Array(this.sparkMax * 3);
        this.sparkCol = new Float32Array(this.sparkMax * 3);
        this.sparkBase = new Float32Array(this.sparkMax * 3);
        const sg = new THREE.BufferGeometry();
        sg.setAttribute('position', new THREE.BufferAttribute(this.sparkPos, 3));
        sg.setAttribute('color', new THREE.BufferAttribute(this.sparkCol, 3));
        this.sparks = new THREE.Points(sg, new THREE.PointsMaterial({ size: 0.42, vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, map: dotTexture() }));
        this.sparks.frustumCulled = false;
        this.scene.add(this.sparks);
        this.pMax = 700;
        this.parts = [];
        this.pPos = new Float32Array(this.pMax * 3);
        this.pCol = new Float32Array(this.pMax * 3);
        const pg = new THREE.BufferGeometry();
        pg.setAttribute('position', new THREE.BufferAttribute(this.pPos, 3));
        pg.setAttribute('color', new THREE.BufferAttribute(this.pCol, 3));
        this.burst = new THREE.Points(pg, new THREE.PointsMaterial({ size: 0.5, vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, map: dotTexture() }));
        this.burst.frustumCulled = false;
        this.scene.add(this.burst);
        this.hearts = [];
        const hg = K.heartGeometry();
        for (let i = 0; i < 6; i++) {
            const m = new THREE.Mesh(hg, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true }));
            m.visible = false; this.scene.add(m); this.hearts.push({ m, t: 0 });
        }
        this.buildGuide();
        this.tmpM = new THREE.Matrix4();
        this.resize();
        const onResize = () => this.resize();
        window.addEventListener('resize', onResize);
        window.visualViewport?.addEventListener('resize', onResize);
    }

    // ------------------------------------------------------------------ the guide arrow, the beacon and routes
    buildGuide() {
        // a gold arrow on the ground beside the apprentice, pointing the way (along the path) to the next goal
        const sh = new THREE.Shape();
        sh.moveTo(0, 0.95); sh.lineTo(0.62, 0.2); sh.lineTo(0.22, 0.2); sh.lineTo(0.22, -0.6); sh.lineTo(-0.22, -0.6); sh.lineTo(-0.22, 0.2); sh.lineTo(-0.62, 0.2); sh.closePath();
        const ag = new THREE.ShapeGeometry(sh);
        const pos = ag.attributes.position;
        for (let i = 0; i < pos.count; i++) pos.setXYZ(i, pos.getX(i), 0, pos.getY(i));   // lie flat, pointing +z
        ag.computeVertexNormals();
        this.arrow = new THREE.Mesh(ag, new THREE.MeshBasicMaterial({ color: 0xffd24a, transparent: true, opacity: 0.9, depthWrite: false, side: THREE.DoubleSide }));
        this.arrow.renderOrder = 5;
        this.arrow.visible = false;
        this.scene.add(this.arrow);
        // a soft beam of light and a turning gem over the goal, seen from across the valley
        this.beacon = new THREE.Group();
        const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.42, 26, 14, 1, true), new THREE.MeshBasicMaterial({ color: 0xffd870, transparent: true, opacity: 0.28, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }));
        beam.position.y = 13;
        this.gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.36), new THREE.MeshBasicMaterial({ color: 0xffe27a }));
        this.gem.scale.set(1, 1.5, 1);
        this.beacon.add(beam, this.gem);
        this.beam = beam;
        this.beacon.visible = false;
        this.scene.add(this.beacon);
        // a clicked route: dots along the way and a ring where it ends
        this.routeMax = 160;
        this.routePos = new Float32Array(this.routeMax * 3);
        const rg = new THREE.BufferGeometry();
        rg.setAttribute('position', new THREE.BufferAttribute(this.routePos, 3));
        this.route = new THREE.Points(rg, new THREE.PointsMaterial({ size: 0.34, color: 0xe8f4ff, transparent: true, opacity: 0.85, depthWrite: false, map: dotTexture() }));
        this.route.frustumCulled = false;
        this.scene.add(this.route);
        this.navRing = new THREE.Mesh(new THREE.RingGeometry(0.35, 0.5, 24), new THREE.MeshBasicMaterial({ color: 0xe8f4ff, transparent: true, opacity: 0.9, depthWrite: false }));
        this.navRing.rotation.x = -Math.PI / 2;
        this.navRing.visible = false;
        this.scene.add(this.navRing);
        this.guidePath = null; this.guideKey = ''; this.guideT = 0;
        this.guideState = { arrow: false, beacon: false, dir: null };
    }

    /** Point the arrow along the way to goal (a nextGoal() result or null) and keep the beacon over it. */
    updateGuide(G, goal, time, dt, attract) {
        const W = this.W, p = G.player;
        const on = !!goal && !attract && goal.zone === G.zone;
        let gx = goal?.x, gz = goal?.z;
        if (on && goal.kind === 'npc') { const s = npcState(G, goal.id); gx = s.x; gz = s.z; }
        const d = on ? Math.hypot(gx - p.x, gz - p.z) : 0;
        // the way there: an A* path, refreshed now and then; the arrow aims a few steps along it
        this.guideT -= dt;
        const key = on ? `${G.zone}|${Math.round(gx)}|${Math.round(gz)}` : '';
        if (on && (key !== this.guideKey || this.guideT <= 0)) {
            this.guideKey = key; this.guideT = 0.6;
            this.guidePath = d > 4 ? findPath(W, G.zone, p.x, p.z, gx, gz, 80000) : null;
        }
        let ax = gx, az = gz;
        if (on && this.guidePath) {
            for (const q of this.guidePath) { if (Math.hypot(q.x - p.x, q.z - p.z) > 3.2) { ax = q.x; az = q.z; break; } }
        }
        const showArrow = on && d > 3.2;
        this.arrow.visible = showArrow;
        if (showArrow) {
            const dx = ax - p.x, dz = az - p.z, l = Math.hypot(dx, dz) || 1, ux = dx / l, uz = dz / l;
            const slide = 1.75 + ((time * 0.9) % 1) * 0.35;
            const x = p.x + ux * slide, z = p.z + uz * slide;
            this.arrow.position.set(x, groundAt(W, G.zone, x, z) + 0.14, z);
            this.arrow.rotation.y = Math.atan2(ux, uz);
            this.arrow.material.opacity = 0.65 + 0.3 * Math.sin(time * 4);
            this.guideState.dir = { x: ux, z: uz };
        } else this.guideState.dir = null;
        const showBeacon = on && d > 2.6;
        this.beacon.visible = showBeacon;
        if (showBeacon) {
            const y = groundAt(W, G.zone, gx, gz);
            this.beacon.position.set(gx, y, gz);
            this.gem.position.y = 2.4 + Math.sin(time * 2.4) * 0.18;
            this.gem.rotation.y = time * 1.8;
            this.beam.material.opacity = G.zone === 'over' ? Math.min(0.3, 0.08 + d * 0.006) : 0.12;
            this.beam.visible = d > 8;
        }
        this.guideState.arrow = showArrow; this.guideState.beacon = showBeacon;
        this.guideState.goal = on ? { x: gx, z: gz, kind: goal.kind, id: goal.id } : null;
    }

    /** The dots of a clicked route, from where the apprentice is to its end. */
    updateRoute(G, time) {
        const W = this.W, N = G.nav, p = G.player;
        let n = 0;
        this.navRing.visible = !!N;
        if (N) {
            const pts = [{ x: p.x, z: p.z }, ...N.pts.slice(Math.max(0, N.i)), { x: N.x, z: N.z }];
            let carry = (time * 2.2) % 1.3;   // the dots creep along toward the end
            for (let i = 1; i < pts.length && n < this.routeMax; i++) {
                const a = pts[i - 1], b = pts[i], seg = Math.hypot(b.x - a.x, b.z - a.z);
                let t = carry;
                for (; t < seg && n < this.routeMax; t += 1.3) {
                    const x = a.x + ((b.x - a.x) * t) / seg, z = a.z + ((b.z - a.z) * t) / seg;
                    this.routePos[n * 3] = x; this.routePos[n * 3 + 1] = groundAt(W, G.zone, x, z) + 0.12; this.routePos[n * 3 + 2] = z;
                    n++;
                }
                carry = t - seg;
            }
            this.navRing.position.set(N.x, groundAt(W, G.zone, N.x, N.z) + 0.07, N.z);
            this.navRing.scale.setScalar(1 + Math.sin(time * 6) * 0.12);
        }
        this.route.geometry.setDrawRange(0, n);
        this.route.geometry.attributes.position.needsUpdate = true;
    }

    /** The point on the ground under a screen position (px in the canvas), or null (sky). */
    pickGround(G, sx, sy) {
        const W = this.W;
        if (!W) return null;
        const ray = new THREE.Raycaster();
        ray.setFromCamera(new THREE.Vector2((sx / this.w) * 2 - 1, -(sy / this.h) * 2 + 1), this.camera);
        const o = ray.ray.origin, v = ray.ray.direction;
        const below = (t) => o.y + v.y * t < groundAt(W, G.zone, o.x + v.x * t, o.z + v.z * t);
        let lo = 0, hi = -1;
        for (let t = 0.5; t < 260; t += 0.5) { if (below(t)) { hi = t; break; } lo = t; }
        if (hi < 0) return null;
        for (let i = 0; i < 12; i++) { const m = (lo + hi) / 2; if (below(m)) hi = m; else lo = m; }
        return { x: o.x + v.x * hi, z: o.z + v.z * hi };
    }

    /** Of the things you can use (pickables()), the one drawn closest to a screen position, within reach of a finger. */
    pickThing(G, list, sx, sy, radius = 34) {
        const W = this.W;
        let best = null, bd = radius;
        for (const t of list) {
            const y = groundAt(W, G.zone, t.x, t.z);
            for (const h of [0.15, t.h]) {
                const q = this.project(t.x, y + h, t.z);
                if (!q) continue;
                const d = Math.hypot(q.x - sx, q.y - sy);
                if (d < bd) { bd = d; best = t; }
            }
        }
        return best;
    }

    resize() {
        const vv = window.visualViewport;
        const w = Math.max(1, Math.round(vv ? vv.width : innerWidth));
        const h = Math.max(1, Math.round(vv ? vv.height : innerHeight));
        if (w === this.w && h === this.h) return;
        this.w = w; this.h = h;
        this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, this.quality === 'high' ? 2 : 1.25));
        this.renderer.setSize(w, h);
        this.camera.aspect = w / h;
        this.camera.fov = w < h ? 62 : 52;   // a little wider on a phone held upright
        this.camera.updateProjectionMatrix();
    }

    /** Build (or reuse) the 3D world for this game's seed. */
    setWorld(G) {
        if (this.seed === G.seed) return;
        if (this.over) { this.scene.remove(this.over.root); }
        for (const c of Object.values(this.caves)) this.scene.remove(c.root);
        this.caves = {};
        this.seed = G.seed;
        const W = getWorld(G.seed);
        this.W = W;
        this.over = buildOverworld(W, this.uniforms, { shadows: this.shadows, tex: this.tex });
        this.scene.add(this.over.root);
        this.nodeKey = '';
        // place the props in the yard
        const st = W.stations;
        for (const id of ['cauldron', 'alembic', 'kiln']) {
            const s = st[id];
            this.props[id].pose(s.x, groundAt(W, 'over', s.x, s.z), s.z, Math.atan2(W.L.tower.x - s.x, W.L.tower.z - s.z) + Math.PI, false, 1);
        }
        // a few creatures
        for (const c of this.critters) this.scene.remove(c.a.group);
        this.critters = [];
        const spots = [['rabbit', W.L.garden, 10], ['rabbit', W.L.tower, 30], ['rabbit', W.L.oak, 16], ['fox', W.L.stones, 12], ['fox', W.L.oak, 24], ['heron', W.L.heronpool, 3], ['heron', W.L.ford, 6]];
        for (const [kind, at, r] of spots) {
            const a = new Actor(kind, { shadows: this.shadows });
            this.scene.add(a.group);
            this.critters.push({ a, kind, home: at, r, x: at.x + r * 0.5, z: at.z, tx: at.x, tz: at.z, wait: Math.random() * 3, face: 0 });
        }
        this.snapCamera(G);
    }

    ensureCave(zone) {
        if (!this.caves[zone]) {
            this.caves[zone] = buildCave(this.W, zone, { shadows: this.shadows, uniforms: this.uniforms, tex: this.tex });
            this.scene.add(this.caves[zone].root);
        }
        return this.caves[zone];
    }

    rotate(d) { this.yawT += d; }
    zoom(d) { this.distT = Math.max(6, Math.min(22, this.distT + d)); }
    get camYaw() { return this.yaw; }
    snapCamera(G) {
        this.yaw = this.yawT;
        const p = G.player;
        this.focus.set(p.x, (p.y ?? 0) + 1.2, p.z);
    }

    onEvents(G, events) {
        const W = this.W;
        if (!W) return;
        for (const e of events) {
            if (e.type === 'pick') {
                const y = G.zone === 'over' ? groundAt(W, 'over', e.x, e.z) : 0;
                this.emit(e.x, y + 0.5, e.z, RARE_COL[e.rarity] || 0xffffff, e.rarity === 'r' ? 40 : 18, 3.2);
                this.nodeKey = '';
            } else if (e.type === 'craft' || e.type === 'started' || e.type === 'collect') {
                const s = W.stations[e.device];
                if (s) this.emit(s.x, groundAt(W, 'over', s.x, s.z) + 1.4, s.z, ITEMS[e.item]?.glow || 0xb8ffb0, 36, 2.6);
            } else if (e.type === 'heart' || e.type === 'gift' && e.taste === 'love' || e.type === 'locket') {
                const id = e.npc;
                const s = npcState(G, id);
                this.floatHeart(s.x, groundAt(W, 'over', s.x, s.z) + 2.4, s.z);
            } else if (e.type === 'level' || e.type === 'rank' || e.type === 'discover') {
                const p = G.player;
                for (let i = 0; i < 48; i++) { const a = (i / 48) * Math.PI * 2; this.spawn(p.x + Math.cos(a) * 0.6, (p.y || 0) + 0.3, p.z + Math.sin(a) * 0.6, Math.cos(a) * 3, 2 + Math.random(), Math.sin(a) * 3, 0xffe080, 1.2); }
            } else if (e.type === 'spell') {
                const p = G.player;
                const col = e.spell === 'glowlight' ? 0xffd870 : e.spell === 'starlamp' ? 0xb0d0ff : e.spell === 'bloom' ? 0xff9ac8 : 0xa0ffd0;
                for (let i = 0; i < 60; i++) { const a = i * 0.5; this.spawn(p.x + Math.cos(a) * 1.2, (p.y || 0) + i * 0.04, p.z + Math.sin(a) * 1.2, -Math.sin(a) * 1.5, 1.5, Math.cos(a) * 1.5, col, 1.6); }
                this.nodeKey = '';
            } else if (e.type === 'zone' || e.type === 'newday') {
                this.nodeKey = '';
                this.snapCamera(G);
            }
        }
    }
    emit(x, y, z, color, n, speed) {
        for (let i = 0; i < n; i++) {
            const a = Math.random() * Math.PI * 2, u = Math.random();
            this.spawn(x, y, z, Math.cos(a) * speed * u, 1.5 + Math.random() * speed, Math.sin(a) * speed * u, color, 0.8 + Math.random() * 0.5);
        }
    }
    spawn(x, y, z, vx, vy, vz, color, life) {
        if (this.parts.length >= this.pMax) this.parts.shift();
        const c = new THREE.Color(color);
        this.parts.push({ x, y, z, vx, vy, vz, r: c.r, g: c.g, b: c.b, life, t: life });
    }
    floatHeart(x, y, z) {
        const h = this.hearts.find((o) => !o.m.visible) || this.hearts[0];
        h.m.visible = true; h.t = 1.6; h.m.position.set(x, y, z); h.y0 = y;
    }

    /** Which nodes show (changes with the clock, the day, the weather and picks). */
    updateNodes(G, zoneNodes) {
        const W = this.W;
        const key = `${G.zone}|${G.day}|${Math.floor(G.clock / 10)}|${G.weather}|${G.stats.picked}|${Object.keys(G.bloomed).length}|${Object.keys(G.spells).join()}`;
        if (key === this.nodeKey) return;
        this.nodeKey = key;
        const zero = new THREE.Matrix4().makeScale(0, 0, 0);
        const touched = new Set();
        let s = 0;
        this.sparkList = [];
        for (const n of W.nodes) {
            if (n.zone !== G.zone) continue;
            const slot = zoneNodes.slot[n.id];
            if (!slot) continue;
            const show = nodeShows(G, n);
            slot.im.setMatrixAt(slot.i, show ? slot.matrix : zero);
            touched.add(slot.im);
            if (show && s < this.sparkMax) {
                const it = ITEMS[n.item];
                const y = G.zone === 'over' ? groundAt(W, 'over', n.x, n.z) : 0;
                this.sparkList.push({ x: n.x, y: y + 0.9, z: n.z, c: new THREE.Color(RARE_COL[it.rarity]), r: it.rarity, seeker: it.rarity === 'r' && spellOn(G, 'seeker') });
                s++;
            }
        }
        for (const im of touched) im.instanceMatrix.needsUpdate = true;
    }

    frame(G, dt, time, { attract = false, guide = null } = {}) {
        this.resize();
        this.setWorld(G);
        const W = this.W, p = G.player;
        this.uniforms.uTime.value = time;
        // zones
        if (this.zone !== G.zone) {
            this.zone = G.zone;
            this.over.root.visible = G.zone === 'over';
            for (const [z, c] of Object.entries(this.caves)) c.root.visible = z === G.zone;
            if (G.zone !== 'over') this.ensureCave(G.zone).root.visible = true;
            this.nodeKey = '';
            this.distT = G.zone === 'over' ? 12 : 10;
        }
        const zoneNodes = G.zone === 'over' ? this.over.nodes : this.caves[G.zone].nodes;
        this.updateNodes(G, zoneNodes);
        const cave = G.zone === 'over' ? null : this.caves[G.zone];

        // the apprentice and Puck
        const py = p.y ?? groundAt(W, G.zone, p.x, p.z);
        this.player.pose(p.x, py, p.z, p.face, p.moving, dt, p.speed);
        const pa = time * 0.8;
        this.puck.pose(p.x + Math.cos(pa) * 1.1 - Math.sin(p.face) * 0.2, py + 1.9 + Math.sin(time * 2.2) * 0.15, p.z + Math.sin(pa) * 1.1, pa + Math.PI, true, dt);
        this.puck.body.position.y = Math.sin(time * 6) * 0.05;
        // friends
        for (const id of FRIEND_IDS) {
            const s = npcState(G, id), a = this.npcs[id];
            a.group.visible = s.present && G.zone === 'over';
            if (!a.group.visible) continue;
            const near = Math.hypot(s.x - p.x, s.z - p.z) < 4.5;
            const face = near ? Math.atan2(p.x - s.x, p.z - s.z) : s.face;
            a.pose(s.x, groundAt(W, 'over', s.x, s.z), s.z, face, s.walking && !near, dt);
        }
        const o = W.stations.orrin;
        this.orrin.group.visible = G.zone === 'over';
        this.orrin.pose(o.x, groundAt(W, 'over', o.x, o.z), o.z, Math.hypot(o.x - p.x, o.z - p.z) < 6 ? Math.atan2(p.x - o.x, p.z - o.z) : 0, false, dt);
        for (const [id, a] of Object.entries(this.props)) a.group.visible = G.zone === 'over' && (id === 'cauldron' || G.rank >= (id === 'alembic' ? 1 : 2) || !!G.devices[id]);
        // critters wander near home
        for (const c of this.critters) {
            c.a.group.visible = G.zone === 'over';
            if (!c.a.group.visible) continue;
            const scared = Math.hypot(c.x - p.x, c.z - p.z) < 4 && c.kind !== 'heron';
            if (scared) { c.tx = c.x + (c.x - p.x) * 2; c.tz = c.z + (c.z - p.z) * 2; c.wait = 0; }
            const dx = c.tx - c.x, dz = c.tz - c.z, d = Math.hypot(dx, dz);
            let walking = false;
            if (c.wait > 0) c.wait -= dt;
            else if (d < 0.3) { c.wait = 2 + Math.random() * 5; const a = Math.random() * 6.28; c.tx = c.home.x + Math.cos(a) * c.r; c.tz = c.home.z + Math.sin(a) * c.r; }
            else {
                const sp = (c.kind === 'rabbit' ? 3 : c.kind === 'fox' ? 2.4 : 0.8) * (scared ? 2 : 1);
                const nx = c.x + (dx / d) * sp * dt, nz = c.z + (dz / d) * sp * dt;
                const k = Math.floor(nz / W.cell) * W.n + Math.floor(nx / W.cell);
                if (W.WALK[k] || c.kind === 'heron') { c.x = nx; c.z = nz; c.face = Math.atan2(dx, dz); walking = true; } else c.wait = 1;
            }
            c.a.pose(c.x, hAt(W, c.x, c.z) + (c.kind === 'rabbit' && walking ? Math.abs(Math.sin(time * 9)) * 0.25 : 0), c.z, c.face, walking && c.kind !== 'rabbit', dt);
        }

        // camera
        let dy = this.yawT - this.yaw;
        this.yaw += dy * Math.min(1, dt * 8);
        this.dist += (this.distT - this.dist) * Math.min(1, dt * 5);
        const want = new THREE.Vector3(p.x, py + 1.3, p.z);
        this.focus.lerp(want, Math.min(1, dt * (attract ? 1 : 7)));
        if (this.focus.distanceTo(want) > 30) this.focus.copy(want);
        let yaw = this.yaw, pitch = G.zone === 'over' ? this.pitch : 1.05;
        if (attract) { yaw = time * 0.04 + 0.6; pitch = 0.5; }
        const dist = attract ? 34 : this.dist;
        const cam = this.camera.position;
        cam.set(this.focus.x + Math.sin(yaw) * Math.cos(pitch) * dist, this.focus.y + Math.sin(pitch) * dist, this.focus.z + Math.cos(yaw) * Math.cos(pitch) * dist);
        if (G.zone === 'over') cam.y = Math.max(cam.y, hAt(W, cam.x, cam.z) + 1.6, 0.8);
        this.camera.lookAt(this.focus);
        this.uniforms.uFade.value = attract ? 0 : G.zone === 'over' ? Math.min(this.dist * 0.75, 10) : this.dist * 0.92;

        // sky, water, lights
        const hour = G.clock / 60;
        const env = this.sky.update({ hour, weather: G.weather, focus: this.focus, cam, dt, time, zone: G.zone, caveFog: cave?.fog, caveLight: cave?.light });
        if (G.zone === 'over') {
            const tideY = lowTide(G) ? -0.35 : 0.06;
            this.over.sea.position.y += (tideY - this.over.sea.position.y) * Math.min(1, dt * 0.5);
            this.uniforms.uSeaY.value = this.over.sea.position.y;
            this.over.lod(this.focus);
            this.over.seaTex.offset.set(time * 0.004, time * 0.006);
            this.over.riverTex.offset.set(0, -time * 0.18);
            this.over.winMat.color.setRGB(0.3 + env.night * 0.9, 0.28 + env.night * 0.8, 0.24 + env.night * 0.45);
        }
        const glow = spellOn(G, 'starlamp') ? 0xb0d0ff : spellOn(G, 'glowlight') ? 0xffd890 : 0xffc880;
        const lampOn = G.zone !== 'over' ? (spellOn(G, 'glowlight') || spellOn(G, 'starlamp') ? 1 : 0.25) : env.night * 0.6;
        this.lamp.color.set(glow);
        this.lamp.intensity = lampOn * (G.zone !== 'over' ? 26 : 10);
        this.lamp.distance = G.zone !== 'over' ? 22 : 14;
        this.lamp.position.set(p.x, py + 2.4, p.z);

        // the reach ring
        const near = G.near;
        this.ring.visible = !!near && !attract;
        if (near) {
            let x, z;
            if (near.kind === 'node') { const n = W.nodes[near.id]; x = n.x; z = n.z; }
            else if (near.kind === 'npc') { const s = npcState(G, near.id); x = s.x; z = s.z; }
            else if (near.kind === 'gate') { if (G.zone === 'over') { x = W.L.mouth.x; z = W.L.mouth.z; } else { const C = W.caves[G.zone]; const f = near.id === 'cave2' ? C.far : C.entry; x = f.x; z = f.z; } }
            else { const s = W.stations[near.id]; x = s.x; z = s.z; }
            this.ring.position.set(x, groundAt(W, G.zone, x, z) + 0.06, z);
            this.ring.scale.setScalar(1 + Math.sin(time * 5) * 0.08 + (near.kind === 'node' ? 0 : 0.6));
        }

        this.updateGuide(G, guide, time, dt, attract);
        this.updateRoute(G, time);

        // sparkles
        const list = this.sparkList || [];
        let n = 0;
        for (let i = 0; i < list.length && n < this.sparkMax; i++) {
            const sp = list[i];
            if (Math.abs(sp.x - p.x) > 70 || Math.abs(sp.z - p.z) > 70) continue;
            const tw = 0.35 + 0.65 * Math.max(0, Math.sin(time * 3 + i * 1.7)) * (sp.r === 'c' ? 0.5 : 1) + (sp.seeker ? 0.6 : 0);
            this.sparkPos[n * 3] = sp.x + Math.sin(time + i) * 0.15; this.sparkPos[n * 3 + 1] = sp.y + Math.sin(time * 1.3 + i) * 0.12 + (sp.seeker ? 1.2 : 0); this.sparkPos[n * 3 + 2] = sp.z;
            this.sparkCol[n * 3] = sp.c.r * tw; this.sparkCol[n * 3 + 1] = sp.c.g * tw; this.sparkCol[n * 3 + 2] = sp.c.b * tw;
            n++;
        }
        this.sparks.geometry.setDrawRange(0, n);
        this.sparks.geometry.attributes.position.needsUpdate = true;
        this.sparks.geometry.attributes.color.needsUpdate = true;
        this.sparks.material.size = G.zone === 'over' && !isNight(G) ? 0.34 : 0.5;
        // particles
        let m = 0;
        for (let i = this.parts.length - 1; i >= 0; i--) {
            const q = this.parts[i];
            q.t -= dt;
            if (q.t <= 0) { this.parts.splice(i, 1); continue; }
            q.vy -= dt * 3; q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt;
            q.vx *= 0.97; q.vz *= 0.97;
        }
        for (const q of this.parts) {
            const f = q.t / q.life;
            this.pPos[m * 3] = q.x; this.pPos[m * 3 + 1] = q.y; this.pPos[m * 3 + 2] = q.z;
            this.pCol[m * 3] = q.r * f; this.pCol[m * 3 + 1] = q.g * f; this.pCol[m * 3 + 2] = q.b * f;
            m++;
        }
        this.burst.geometry.setDrawRange(0, m);
        this.burst.geometry.attributes.position.needsUpdate = true;
        this.burst.geometry.attributes.color.needsUpdate = true;
        for (const h of this.hearts) {
            if (!h.m.visible) continue;
            h.t -= dt;
            if (h.t <= 0) { h.m.visible = false; continue; }
            h.m.position.y = h.y0 + (1.6 - h.t) * 0.9;
            h.m.rotation.y = time * 3;
            h.m.material.opacity = Math.min(1, h.t * 1.5);
        }
        this.renderer.render(this.scene, this.camera);
    }

    /** Screen position of a world point (for labels), or null when behind the camera. */
    project(x, y, z) {
        const v = new THREE.Vector3(x, y, z).project(this.camera);
        if (v.z > 1) return null;
        return { x: (v.x * 0.5 + 0.5) * this.w, y: (-v.y * 0.5 + 0.5) * this.h };
    }
}
export { world };

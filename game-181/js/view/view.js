// The three.js view: reads G every frame and turns sim events into effects. Never changes G.
// Sim (x, y, h) maps to three.js (x, h, -y): x along the shore, out to sea is -z, up is +y.
//
// Two places: the beach (a camera behind your shoulder that you can turn), and the workshop in the evening (a
// camera inside the hut, with the real beach outside the window at sunset).

import * as THREE from 'three';
import { BEACH, DAY, TIDE } from '../config.js';
import { ground, waterline, seaLevel, ROCKS } from '../sim/shore.js';
import { Sky } from './sky.js';
import { Shore } from './shore3d.js';
import { makeNoiseTexture, makeRippleNormals, makeBlobTexture } from './textures.js';
import { Props } from './props.js';
import { Walker } from './walker.js';
import { Finds } from './finds3d.js';
import { Creatures } from './creatures3d.js';
import { Workshop } from './workshop.js';
import { Prints } from './prints.js';

export const W = (x, y, h, out = new THREE.Vector3()) => out.set(x, h, -y);

const EVENING_HOUR = 18.45;

export class View {
    constructor(canvas, { quality } = {}) {
        this.canvas = canvas;
        const mobile = window.matchMedia?.('(pointer: coarse)').matches;
        this.quality = quality ?? (mobile ? 0.7 : 1);
        this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
        this.renderer.outputColorSpace = THREE.SRGBColorSpace;
        this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
        this.renderer.toneMappingExposure = 1.0;
        this.renderer.setClearColor(0x9fb8d0);
        this.scene = new THREE.Scene();
        this.scene.fog = new THREE.Fog(0xc6daeb, 60, 900);
        this.camera = new THREE.PerspectiveCamera(50, 1, 0.08, 3000);

        const noise = makeNoiseTexture();
        this.U = {
            uTime: { value: 0 }, uSea: { value: 0 },
            uSunDir: { value: new THREE.Vector3(0, 1, 0) }, uSunCol: { value: new THREE.Color(1, 1, 1) },
            uZenith: { value: new THREE.Color() }, uHorizon: { value: new THREE.Color() }, uGlow: { value: new THREE.Color() },
            uAmb: { value: new THREE.Color() }, uHaze: { value: 0 }, uRough: { value: 0 },
            uCam: { value: new THREE.Vector3() }, uNoise: { value: noise },
            uRipples: { value: makeRippleNormals() }, uOrigin: { value: new THREE.Vector2() },
        };
        this.blob = makeBlobTexture(64);
        this.sky = new Sky(this.scene, this.U);
        this.shore = new Shore(this.scene, this.U, { quality: this.quality });
        this.props = new Props(this.scene, this);
        this.prints = new Prints(this.scene, this);
        this.walker = new Walker(this.scene, this);
        this.finds = new Finds(this.scene, this);
        this.creatures = new Creatures(this.scene, this);
        this.workshop = new Workshop(this.scene, this);

        // the camera: yaw is the direction you look along the ground, in the sim's (x, y) plane
        this.yaw = Math.atan2(0.84, 0.55);
        this.yawGoal = this.yaw;
        this.zoom = 1;
        this.camPos = new THREE.Vector3();
        this.camLook = new THREE.Vector3();
        this.camInit = false;
        this.mode = 'beach';        // beach | workshop | title
        this.shot = 'bench';        // in the workshop: bench | window | shelf | wall
        this.fade = 0;
        this.t = 0;
        this.waveT = 0;
        this.tmp = new THREE.Vector3();

        this.resize();
        const onResize = () => this.resize();
        window.addEventListener('resize', onResize);
        window.visualViewport?.addEventListener('resize', onResize);
    }

    resize() {
        const vv = window.visualViewport;
        const w = Math.max(1, Math.round(vv ? vv.width : innerWidth));
        const h = Math.max(1, Math.round(vv ? vv.height : innerHeight));
        if (w === this.w && h === this.h) return;
        this.w = w; this.h = h;
        this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, this.quality < 1 ? 1.5 : 2));
        this.renderer.setSize(w, h);
        this.camera.aspect = w / h;
        // a tall phone sees more of the beach by stepping back a little and widening
        this.camera.fov = w < h ? 62 : 50;
        this.camera.updateProjectionMatrix();
    }

    /** Which way the stick should walk you: screen (sx, sy) → world direction (x along the shore, y out to sea). */
    stickToWorld(sx, sy) {
        const fx = Math.cos(this.yaw), fy = Math.sin(this.yaw);
        // forward is up on the screen; right is forward turned clockwise
        const rx = fy, ry = -fx;
        return { x: rx * sx - fx * sy, y: ry * sx - fy * sy };
    }

    turn(d) { this.yawGoal += d; }

    onEvents(G, events) {
        for (const e of events) {
            if (e.type === 'step') this.prints.add(e, G);
            else if (e.type === 'pick') this.finds.picked(e);
            else if (e.type === 'washup') this.finds.washup(e);
            else if (e.type === 'morning') { this.prints.clear(); this.finds.reset(); this.creatures.reset(); this.camInit = false; }
            else if (e.type === 'sketch') this.creatures.sketched(e);
            else if (e.type === 'craft') this.workshop.refreshArt(G);
            else if (e.type === 'home') this.fade = 1;
        }
    }

    setMode(mode) { this.mode = mode; this.camInit = false; }

    /** The hour the sky shows. */
    hourFor(G) {
        if (this.hourOverride != null) return this.hourOverride;
        if (this.mode === 'workshop') return EVENING_HOUR;
        return DAY.startHour + G.clock * (DAY.endHour - DAY.startHour);
    }

    frame(G, dt, time) {
        this.resize();
        this.t = time;
        // the waves keep coming in the evening, though the sim is still
        if (this.mode === 'workshop') this.waveT += dt; else this.waveT = G.t;
        const U = this.U;
        U.uTime.value = this.waveT;
        const sea = this.mode === 'workshop' ? seaLevel(G.tidePhase, 1) : G.sea;
        U.uSea.value = sea;
        // the sand stays damp down from the highest the tide has been in the last hour or so
        const recent = Math.max(sea, seaLevel(G.tidePhase, Math.max(0, G.clock - 0.12)));
        U.uWetY.value = waterline(recent) - 4.6;
        U.uWrackY.value = G.wrackY;

        const hour = this.hourFor(G);
        if (this.mode === 'workshop') this.workshopCamera(G, dt);
        else this.beachCamera(G, dt);
        U.uCam.value.copy(this.camera.position);
        this.sky.update(hour, this.weatherOverride || G.weather, this.camera.position, this.scene);
        if (this.mode === 'workshop') { this.sky.hemi.intensity *= 0.3; this.sky.sun.intensity *= 0.6; }
        this.renderer.toneMappingExposure = this.mode === 'workshop' ? 0.95 : 0.88;

        const p = G.player;
        const cx = this.mode === 'workshop' ? BEACH.hut.x + 10 : p.x;
        const cy = this.mode === 'workshop' ? 0 : p.y;
        this.shore.follow(cx + Math.cos(this.yaw) * 6, cy + Math.sin(this.yaw) * 6);
        this.props.frame(G, dt, time);
        this.prints.frame(G, dt);
        this.finds.frame(G, dt, time);
        this.creatures.frame(G, dt, time);
        this.walker.visible(this.mode !== 'workshop');
        this.walker.frame(G, dt, time);
        this.workshop.frame(G, dt, time, this.mode === 'workshop');
        this.renderer.render(this.scene, this.camera);
    }

    beachCamera(G, dt) {
        const p = G.player;
        this.yaw += (this.yawGoal - this.yaw) * Math.min(1, dt * 6);
        const fx = Math.cos(this.yaw), fy = Math.sin(this.yaw);
        const tall = this.w < this.h;
        const back = (tall ? 7.4 : 6.2) * this.zoom, up = (tall ? 3.6 : 3.0) * this.zoom;
        const h0 = ground(p.x, p.y);
        let cx = p.x - fx * back, cy = p.y - fy * back;
        // don't stand inside the hut or a boulder; never below the sand
        const hut = BEACH.hut;
        if (cx > hut.x - 2.8 && cx < hut.x + 2.8 && cy < hut.y + 2.4 && cy > hut.y - 2.4) cy = Math.max(cy, hut.y + 2.4);
        const ch = Math.max(h0 + up, ground(cx, cy) + 1.2);
        const pos = W(cx, cy, ch, this.tmp);
        const look = W(p.x + fx * 2.5, p.y + fy * 2.5, h0 + 0.9);
        if (!this.camInit) { this.camPos.copy(pos); this.camLook.copy(look); this.camInit = true; }
        const k = Math.min(1, dt * 4);
        this.camPos.lerp(pos, k);
        this.camLook.lerp(look, k);
        this.camera.position.copy(this.camPos);
        this.camera.lookAt(this.camLook);
    }

    workshopCamera(G, dt) {
        const s = this.workshop.shotFor(this.shot);
        if (!this.camInit) { this.camPos.copy(s.pos); this.camLook.copy(s.look); this.camInit = true; }
        const k = Math.min(1, dt * 2.2);
        this.camPos.lerp(s.pos, k);
        this.camLook.lerp(s.look, k);
        this.camera.position.copy(this.camPos);
        this.camera.lookAt(this.camLook);
    }
}

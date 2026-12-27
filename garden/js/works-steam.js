// What there is to do in the Works. Four boilers: shovel coal into each and,
// with all four in the green at once, the hall runs at full steam for a while.
// Six valve wheels: each lets out a jet of steam on its own note, so the hall
// is also a rather slow organ. And the sounds of all that, and of the lift.

import * as THREE from 'three';
import { clamp, damp, TAU } from './util.js';

export const IDLE = 0.3;        // where a boiler's pressure rests
export const READY = 0.6;       // the bottom of the green
const STOKE = 0.24;             // what one shovelful adds
const LEAK = 0.0045;            // what a stoked boiler loses a second: a good minute in the green
export const FULL_FOR = 45;     // seconds of full steam
const NOTES = [392, 440, 523.25, 587.33, 659.25, 783.99];

/** The hall's own noises, on the garden's audio. All silent until there is sound to make. */
export class WorksSound {
    constructor(audio) {
        this.a = audio;
    }

    get on() {
        return !!this.a?.ctx && !this.a.muted;
    }

    _tone(f, t, dur, vol, type = 'triangle') {
        const ctx = this.a.ctx, o = ctx.createOscillator(), g = ctx.createGain();
        o.type = type;
        o.frequency.setValueAtTime(f * 0.94, t);
        o.frequency.exponentialRampToValueAtTime(f, t + 0.12);
        g.gain.setValueAtTime(0, t);
        g.gain.linearRampToValueAtTime(vol, t + 0.08);
        g.gain.setValueAtTime(vol, t + dur * 0.6);
        g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        o.connect(g).connect(this.a.sfx);
        o.start(t);
        o.stop(t + dur + 0.05);
    }

    shovel() {
        if (!this.on) return;
        const t = this.a.ctx.currentTime;
        this.a._noiseBurst(t, 0.22, 1500, 1.2, 0.16);
        this.a._noiseBurst(t + 0.2, 0.12, 420, 2, 0.2);
        this.a._noiseBurst(t + 0.28, 0.9, 260, 0.7, 0.22, 'lowpass');
    }

    ready() {
        if (this.on) this.a._bell(784, this.a.ctx.currentTime, 0.05);
    }

    pipe(note) {
        if (!this.on) return;
        const t = this.a.ctx.currentTime;
        this.a._noiseBurst(t, 1.3, 3600, 0.6, 0.06, 'highpass');
        this._tone(NOTES[note % NOTES.length], t, 1.2, 0.06);
        this._tone(NOTES[note % NOTES.length] * 2, t, 1.0, 0.018, 'sine');
    }

    whistle() {
        if (!this.on) return;
        const t = this.a.ctx.currentTime;
        for (const [at, dur] of [[0, 0.5], [0.65, 1.7]]) {
            for (const f of [440, 554.37, 659.25]) this._tone(f, t + at, dur, 0.045);
            this.a._noiseBurst(t + at, dur, 2600, 0.8, 0.07, 'highpass');
        }
    }

    gate() {
        if (!this.on) return;
        const t = this.a.ctx.currentTime;
        for (let i = 0; i < 7; i++) this.a._noiseBurst(t + i * 0.085, 0.05, 2600 - i * 120, 5, 0.09);
        this.a._noiseBurst(t + 0.68, 0.16, 300, 2, 0.24);
    }

    ding() {
        if (this.on) this.a._bell(1046.5, this.a.ctx.currentTime, 0.07);
    }

    /** The lift's motor: one voice, kept while it runs and let go afterwards. */
    motor(run) {
        if (!run) {
            const m = this.mot;
            this.mot = null;
            if (!m) return;
            const t = this.a.ctx.currentTime;
            m.g.gain.setTargetAtTime(0, t, 0.12);
            for (const o of m.os) o.stop(t + 0.8);
            return;
        }
        if (!this.on || this.mot) return;
        const ctx = this.a.ctx, t = ctx.currentTime, g = ctx.createGain(), f = ctx.createBiquadFilter();
        f.type = 'lowpass';
        f.frequency.value = 420;
        g.gain.setValueAtTime(0, t);
        g.gain.linearRampToValueAtTime(0.09, t + 0.5);
        f.connect(g).connect(this.a.sfx);
        const os = [58, 87.5].map((hz) => {
            const o = ctx.createOscillator();
            o.type = 'sawtooth';
            o.frequency.setValueAtTime(hz * 0.6, t);
            o.frequency.linearRampToValueAtTime(hz, t + 0.9);
            o.connect(f);
            o.start(t);
            return o;
        });
        this.mot = { g, os };
    }
}

/** A few jets of steam to send off when asked, drawn with the hall's steam shader. */
class Puffs {
    constructor(scene, uniforms, vert, frag) {
        const N = 46, pos = new Float32Array(N * 3), dir = [], par = [];
        for (let i = 0; i < N; i++) {
            dir.push((Math.random() - 0.5) * 0.35, (Math.random() - 0.5) * 0.35, 1, 2.6 + Math.random() * 1.6);
            par.push(0.55 + Math.random() * 0.4, Math.random(), 1.5 + Math.random() * 0.7, 5);
        }
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
        g.setAttribute('aDir', new THREE.Float32BufferAttribute(dir, 4));
        g.setAttribute('aParams', new THREE.Float32BufferAttribute(par, 4));
        g.setAttribute('aEmit', new THREE.BufferAttribute(new Float32Array(N), 1));
        this.pool = Array.from({ length: 6 }, () => {
            const u = { uTime: { value: 0 }, uScale: uniforms.uScale, uMap: uniforms.uMap };
            const p = new THREE.Points(g, new THREE.ShaderMaterial({ uniforms: u, vertexShader: vert, fragmentShader: frag, transparent: true, depthWrite: false }));
            p.frustumCulled = false;
            p.visible = false;
            p.renderOrder = 6;
            scene.add(p);
            return { p, u, t: 99 };
        });
    }

    fire(x, y, z, yaw, up = 0) {
        const s = this.pool.reduce((a, b) => (b.t > a.t ? b : a));
        s.t = 0;
        s.p.position.set(x, y, z);
        s.p.rotation.set(-up, yaw, 0, 'YXZ');
        s.p.visible = true;
    }

    update(dt) {
        for (const s of this.pool) {
            if (!s.p.visible) continue;
            s.t += dt;
            s.u.uTime.value = s.t;
            if (s.t > 4) s.p.visible = false; // a second of jet, and time for the last of it to clear
        }
    }
}

export class SteamPlay {
    constructor(works, sound, vert, frag) {
        this.works = works;
        this.sound = sound;
        this.boilers = works.boilers;
        this.puffs = new Puffs(works.scene, works.steamUniforms, vert, frag);
        this.full = 0;     // seconds of full steam left
        this.speed = 1;    // how fast the machinery runs
        // a pilot lamp over each gauge: red, then green
        this.pilots = new THREE.InstancedMesh(new THREE.SphereGeometry(0.1, 10, 8), new THREE.MeshBasicMaterial(), this.boilers.length);
        this.pilots.frustumCulled = false;
        this.boilers.forEach((b, i) => this.pilots.setMatrixAt(i, b.pilot));
        works.scene.add(this.pilots);
        this._lamps();
    }

    get ready() {
        return this.boilers.filter((b) => b.p >= READY).length;
    }

    _lamps() {
        const c = new THREE.Color();
        this.boilers.forEach((b, i) => {
            b.lit = b.p >= READY;
            this.pilots.setColorAt(i, b.lit ? c.setRGB(0.25, 1.5, 0.4) : c.setRGB(1.1, 0.12, 0.06));
        });
        this.pilots.instanceColor.needsUpdate = true;
    }

    /** One shovelful into a boiler. */
    stoke(b) {
        const ui = this.works.env.ui, n = this.boilers.length;
        b.flare = 1;
        this.sound.shovel();
        if (this.full > 0) {
            ui.hint('Already at full steam · listen to her go', 3000);
            return;
        }
        const was = b.p >= READY;
        b.p = Math.min(1, b.p + STOKE);
        this._lamps();
        if (b.p < READY) return ui.hint(`Boiler ${b.n}: pressure rising · another shovelful will put it in the green`, 4000);
        if (!was) this.sound.ready();
        if (this.ready === n) return this._fullSteam();
        ui.hint(b.p >= 1 ? `Boiler ${b.n} is full · ${this.ready} of ${n} in the green` : `Boiler ${b.n} is in the green · ${this.ready} of ${n} · get all four there before the first one cools`, 5000);
    }

    _fullSteam() {
        this.full = FULL_FOR;
        for (const b of this.boilers) {
            b.p = 1;
            this.puffs.fire(b.valve.x, b.valve.y, b.valve.z, 0, Math.PI / 2);
        }
        this.sound.whistle();
        this.works.env.ui.zone('Full Steam', 'All four boilers · every wheel in the hall', '#ffd98a');
        document.getElementById('hud-zone').textContent = 'The Works'; // the banner is for the moment, the place has not changed
        this.works.env.ui.hint('Full steam! The heart burns white and the great gears race', 6000);
    }

    /** Turn a valve wheel: a jet, and its note. */
    vent(v) {
        v.turn = 1;
        this.puffs.fire(v.x, v.y, v.z, v.yaw, 0.35);
        this.sound.pipe(v.n);
    }

    update(dt) {
        let change = false;
        for (const b of this.boilers) {
            b.flare = Math.max(0, (b.flare || 0) - dt * 0.9);
            if (this.full <= 0) b.p = Math.max(IDLE, b.p - LEAK * dt);
            if ((b.p >= READY) !== b.lit) change = true;
        }
        if (this.full > 0) {
            this.full -= dt;
            if (this.full <= 0) for (const b of this.boilers) b.p = 0.45, change = true;
        }
        if (change) this._lamps();
        this.speed = damp(this.speed, this.full > 0 ? 2.6 : 1, 1.2, dt);
        this.puffs.update(dt);
        for (const v of this.works.valves) {
            if (!v.turn) continue;
            const step = Math.min(v.turn, dt * 0.8);
            v.turn -= step;
            v.wheel.rotation.z += step * TAU * 1.5;
        }
    }

    /** The gauge needle for a pressure of 0..1 over its three-quarter turn. */
    static needle(p) {
        return (0.5 - clamp(p, 0, 1)) * Math.PI * 1.5;
    }
}

// Sound: music, ambience and effects from files made with ElevenLabs (assets/audio/), each with a Web Audio
// fallback made in code, so the beach is never silent if a file fails to load. Answers simulation events;
// the surf follows how close you are to the water.

import { FIND_BY_ID } from './sim/data/finds.js';

const SFX = ['wave', 'step-dry', 'step-wet', 'step-water', 'pick-shell', 'pick-glass', 'pick-stone', 'pick-wood', 'treasure',
    'sketch', 'page', 'place', 'chime', 'door', 'cork', 'gull', 'sandpiper', 'kneel'];
const PICK = { shell: 'pick-shell', glass: 'pick-glass', stone: 'pick-stone', flotsam: 'pick-wood', treasure: 'treasure' };
const rnd = (a, b) => a + Math.random() * (b - a);

export class Audio {
    constructor() {
        this.ctx = null;
        this.vol = { sfx: 0.8, music: 0.5 };
        this.buffers = {};
        this.loading = {};
        this.track = null;
        this.wantMusic = null;
        this.wantAmb = null;
        this.amb = null;
        this.near = 0;
        this.lastStep = 0;
    }

    init() {
        if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        const ctx = this.ctx = new AC();
        const comp = ctx.createDynamicsCompressor();
        comp.threshold.value = -16; comp.ratio.value = 3;
        comp.connect(ctx.destination);
        this.sfx = ctx.createGain(); this.sfx.gain.value = this.vol.sfx; this.sfx.connect(comp);
        this.music = ctx.createGain(); this.music.gain.value = this.vol.music * 0.55; this.music.connect(comp);
        this.ambBus = ctx.createGain(); this.ambBus.gain.value = this.vol.sfx * 0.9; this.ambBus.connect(comp);
        for (const f of SFX) this.load('sfx/' + f);
        if (this.wantMusic) { const w = this.wantMusic; this.wantMusic = null; this.setMusic(w); }
        if (this.wantAmb) { const w = this.wantAmb; this.wantAmb = null; this.setAmbience(w); }
    }

    setVolumes(sfx, music) {
        this.vol = { sfx, music };
        if (!this.ctx) return;
        const t = this.ctx.currentTime;
        this.sfx.gain.setTargetAtTime(sfx, t, 0.02);
        this.ambBus.gain.setTargetAtTime(sfx * 0.9, t, 0.05);
        this.music.gain.setTargetAtTime(music * 0.55, t, 0.05);
    }

    load(name) {
        if (!this.ctx) return Promise.resolve(null);
        if (this.buffers[name] !== undefined) return Promise.resolve(this.buffers[name]);
        if (!this.loading[name]) {
            this.loading[name] = fetch(`assets/audio/${name}.mp3`)
                .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(r.status))))
                .then((b) => this.ctx.decodeAudioData(b))
                .then((buf) => (this.buffers[name] = buf))
                .catch(() => (this.buffers[name] = null));
        }
        return this.loading[name];
    }
    play(name, { vol = 1, rate = 1, bus = this.sfx, pan = 0 } = {}) {
        const buf = this.buffers[name];
        if (!buf || !this.ctx || this.ctx.state !== 'running') return false;
        const s = this.ctx.createBufferSource(), g = this.ctx.createGain();
        s.buffer = buf; s.playbackRate.value = rate; g.gain.value = vol;
        s.connect(g);
        if (pan && this.ctx.createStereoPanner) { const p = this.ctx.createStereoPanner(); p.pan.value = pan; g.connect(p); p.connect(bus); }
        else g.connect(bus);
        s.start();
        return true;
    }

    // ------------------------------------------------------------------ loops: music and ambience, crossfaded
    loop(slot, name, bus, fade = 1.5) {
        const old = this[slot];
        if (old?.name === name) return;
        const cur = this[slot] = { name };
        if (old?.src) { const t = this.ctx.currentTime; old.g.gain.setTargetAtTime(0, t, fade * 0.6); old.src.stop(t + fade * 4); }
        if (old?.fallback) old.fallback.stop();
        if (!name) return;
        this.load(name).then((buf) => {
            if (this[slot] !== cur) return;
            if (!buf) { if (slot === 'amb') cur.fallback = this.noiseSurf(bus); return; }
            const src = this.ctx.createBufferSource(), g = this.ctx.createGain();
            src.buffer = buf; src.loop = true;
            g.gain.value = 0;
            g.gain.setTargetAtTime(1, this.ctx.currentTime, fade);
            src.connect(g); g.connect(bus); src.start(0, Math.random() * buf.duration * 0.5);
            cur.src = src; cur.g = g;
        });
    }
    setMusic(key) {
        if (!this.ctx) { this.wantMusic = key; return; }
        this.loop('track', key ? 'music/' + key : null, this.music, 1.8);
    }
    setAmbience(key) {
        if (!this.ctx) { this.wantAmb = key; return; }
        this.loop('amb', key ? 'music/amb-' + key : null, this.ambBus, 1.2);
    }
    /** Each frame: the surf is louder near the water. */
    update(G, inside) {
        if (!this.ctx || !this.amb?.g) return;
        const want = inside ? 0.8 : 0.45 + this.near * 0.55;
        this.amb.g.gain.setTargetAtTime(want, this.ctx.currentTime, 0.4);
    }
    setNear(d) { this.near = Math.max(0, Math.min(1, 1 - d / 22)); }

    // ------------------------------------------------------------------ made-in-code fallbacks
    tone({ freq = 440, to = freq, dur = 0.12, type = 'sine', vol = 0.2, delay = 0, bus } = {}) {
        if (!this.ctx || this.ctx.state !== 'running') return;
        const t = this.ctx.currentTime + delay;
        const o = this.ctx.createOscillator(), g = this.ctx.createGain();
        o.type = type;
        o.frequency.setValueAtTime(freq, t);
        o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + dur);
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(vol, t + 0.012);
        g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        o.connect(g); g.connect(bus || this.sfx);
        o.start(t); o.stop(t + dur + 0.02);
    }
    chord(notes, { gap = 0.08, dur = 0.35, type = 'triangle', vol = 0.1 } = {}) { notes.forEach((f, i) => this.tone({ freq: f, dur, type, vol, delay: i * gap })); }
    noiseBurst({ dur = 0.2, vol = 0.1, freq = 1200, q = 0.7 } = {}) {
        if (!this.ctx || this.ctx.state !== 'running') return;
        const n = Math.floor(this.ctx.sampleRate * dur);
        const buf = this.ctx.createBuffer(1, n, this.ctx.sampleRate);
        const d = buf.getChannelData(0);
        for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 2);
        const s = this.ctx.createBufferSource(), f = this.ctx.createBiquadFilter(), g = this.ctx.createGain();
        f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q;
        g.gain.value = vol;
        s.buffer = buf; s.connect(f); f.connect(g); g.connect(this.sfx); s.start();
    }
    /** Brown noise through a slowly breathing low-pass: a stand-in surf. */
    noiseSurf(bus) {
        const ctx = this.ctx, n = ctx.sampleRate * 4;
        const buf = ctx.createBuffer(1, n, ctx.sampleRate), d = buf.getChannelData(0);
        let last = 0;
        for (let i = 0; i < n; i++) { last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02; d[i] = last * 3.5; }
        const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(), lfo = ctx.createOscillator(), lg = ctx.createGain();
        s.buffer = buf; s.loop = true;
        f.type = 'lowpass'; f.frequency.value = 600;
        lfo.frequency.value = 1 / 9; lg.gain.value = 400;
        lfo.connect(lg); lg.connect(f.frequency);
        g.gain.value = 0.6;
        s.connect(f); f.connect(g); g.connect(bus);
        s.start(); lfo.start();
        return { stop: () => { try { s.stop(); lfo.stop(); } catch { /* stopped */ } } };
    }
    sound(name, fallback, opts) { if (!this.play(name, opts)) fallback(); }

    ui(kind) {
        if (kind === 'click') this.sound('sfx/place', () => this.tone({ freq: 880, to: 990, dur: 0.05, type: 'triangle', vol: 0.05 }), { vol: 0.25, rate: 1.3 });
        else if (kind === 'open') this.sound('sfx/page', () => this.tone({ freq: 520, to: 780, dur: 0.1, type: 'triangle', vol: 0.06 }), { vol: 0.45 });
        else if (kind === 'close') this.sound('sfx/page', () => this.tone({ freq: 700, to: 480, dur: 0.08, type: 'triangle', vol: 0.05 }), { vol: 0.3, rate: 1.2 });
        else if (kind === 'place') this.sound('sfx/place', () => this.tone({ freq: 400, to: 300, dur: 0.06, vol: 0.08 }), { vol: 0.55, rate: rnd(0.9, 1.15) });
    }

    onEvents(G, events) {
        for (const e of events) {
            switch (e.type) {
                case 'step': {
                    const name = 'sfx/step-' + e.surf;
                    const v = e.surf === 'water' ? 0.35 : e.surf === 'wet' ? 0.26 : 0.22;
                    this.sound(name, () => this.noiseBurst({ dur: 0.09, vol: 0.05, freq: e.surf === 'water' ? 900 : 2400 }), { vol: v, rate: rnd(0.88, 1.12) });
                    break;
                }
                case 'wave': {
                    // only the waves near you are worth a crash of their own
                    const v = Math.max(0, 1 - e.d / 14) * (0.35 + e.amp * 0.5);
                    if (v > 0.06) this.sound('sfx/wave', () => this.noiseBurst({ dur: 2.5, vol: v * 0.15, freq: 500, q: 0.3 }), { vol: v, rate: rnd(0.92, 1.06), pan: rnd(-0.3, 0.3) });
                    break;
                }
                case 'wash': this.sound('sfx/step-water', () => this.noiseBurst({ dur: 0.4, vol: 0.06, freq: 1800 }), { vol: 0.3, rate: 0.7 }); break;
                case 'kneel': this.sound('sfx/kneel', () => this.noiseBurst({ dur: 0.2, vol: 0.04, freq: 1500 }), { vol: 0.35 }); break;
                case 'pick': {
                    const k = FIND_BY_ID[e.id]?.kind;
                    if (e.id === 'bottle') { this.sound('sfx/cork', () => this.tone({ freq: 600, to: 300, dur: 0.1, vol: 0.12 }), { vol: 0.7 }); break; }
                    this.sound('sfx/' + (PICK[k] || 'pick-shell'), () => this.chord([660, 880], { gap: 0.05, dur: 0.2 }), { vol: 0.6, rate: rnd(0.92, 1.08) });
                    if (k === 'treasure') this.sound('sfx/treasure', () => this.chord([523, 659, 784, 1047], { gap: 0.1, dur: 0.6 }), { vol: 0.6 });
                    else if (e.first) setTimeout(() => this.sound('sfx/chime', () => this.chord([988, 1319], { gap: 0.07 }), { vol: 0.3, rate: rnd(1.1, 1.3) }), 250);
                    break;
                }
                case 'letter': setTimeout(() => this.sound('sfx/page', () => this.tone({ freq: 500, to: 700, dur: 0.2, vol: 0.06 }), { vol: 0.6 }), 600); break;
                case 'sketch': this.sound('sfx/sketch', () => this.noiseBurst({ dur: 0.5, vol: 0.05, freq: 3000, q: 2 }), { vol: 0.6 });
                    if (e.first) setTimeout(() => this.sound('sfx/chime', () => this.chord([784, 1047]), { vol: 0.3, rate: 1.2 }), 700);
                    break;
                case 'nothing': break;
                case 'gull': this.sound('sfx/gull', () => this.tone({ freq: 1400, to: 900, dur: 0.3, type: 'sawtooth', vol: 0.03 }), { vol: 0.45, rate: rnd(0.9, 1.1), pan: rnd(-0.6, 0.6) }); break;
                case 'flee': if (e.id === 'sandpiper' && Math.random() < 0.6) this.sound('sfx/sandpiper', () => this.chord([2600, 2900], { gap: 0.05, dur: 0.06, type: 'sine', vol: 0.03 }), { vol: 0.4, rate: rnd(0.95, 1.1), pan: rnd(-0.5, 0.5) }); break;
                case 'home': this.sound('sfx/door', () => this.tone({ freq: 140, to: 90, dur: 0.4, type: 'triangle', vol: 0.1 }), { vol: 0.6 }); break;
                case 'craft': this.sound('sfx/chime', () => this.chord([523, 659, 784, 1047]), { vol: 0.55 }); break;
                case 'golden': this.sound('sfx/chime', () => this.chord([392, 523, 659], { gap: 0.2, dur: 0.8, vol: 0.05 }), { vol: 0.25, rate: 0.8 }); break;
                case 'complete': this.sound('sfx/treasure', () => this.chord([523, 659, 784, 1047, 1319], { gap: 0.15, dur: 0.9 }), { vol: 0.7, rate: 0.9 }); break;
                default: break;
            }
        }
    }
}

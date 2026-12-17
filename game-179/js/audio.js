// Sound. Music, effects and voices are ElevenLabs recordings (assets/audio/); a Web Audio synth
// stands in for any effect that fails to load. Effects on the surface are panned and attenuated
// by where they happen relative to the commander. Voices duck the music.
// The context is made on the first user gesture; ../lib/page-audio.js suspends it in a hidden tab.

const SFX = ['pistol', 'shotgun', 'rifle', 'lance', 'hit', 'die', 'skitter', 'roar', 'spit', 'thunder', 'pod', 'dropship', 'pickup', 'hurt', 'wind', 'hum', 'alarm', 'heal', 'blaster', 'explode'];
const MUSIC = ['orbit', 'expedition', 'storm', 'ending'];
export const VOICES = { okafor: 8, sable: 6, yuki: 8, varga: 6 };

export class Audio {
    constructor(base = 'assets/audio/') {
        this.base = base;
        this.ctx = null;
        this.vol = { sfx: 0.8, music: 0.55, voice: 0.95 };
        this.buffers = {};
        this.tracks = {};
        this.current = null;
        this.last = {};
        this.loops = {};
        this.voiceSrc = null;
        this.listener = { x: 0, z: 0, yaw: 0 };
    }

    init() {
        if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        const ctx = this.ctx = new AC();
        this.master = ctx.createGain();
        const comp = ctx.createDynamicsCompressor();
        comp.threshold.value = -12; comp.ratio.value = 4;
        this.master.connect(comp); comp.connect(ctx.destination);
        this.sfx = ctx.createGain(); this.sfx.connect(this.master);
        this.music = ctx.createGain(); this.music.connect(this.master);
        this.voiceBus = ctx.createGain(); this.voiceBus.connect(this.master);
        this.duck = ctx.createGain(); this.duck.connect(this.music);
        this.setVolumes(this.vol);
        for (const n of SFX) this._load('sfx_' + n, n);
        for (const [who, n] of Object.entries(VOICES)) for (let i = 0; i < n; i++) this._load(`vo_${who}_${i}`, `vo_${who}_${i}`);
        for (const n of MUSIC) {
            const el = new window.Audio();
            el.src = this.base + 'music_' + n + '.mp3';
            el.loop = true; el.preload = 'auto'; el.crossOrigin = 'anonymous';
            try {
                const src = ctx.createMediaElementSource(el);
                const g = ctx.createGain(); g.gain.value = 0;
                src.connect(g); g.connect(this.duck);
                this.tracks[n] = { el, g };
            } catch { /* no element routing */ }
        }
        if (this.wantTrack) { const w = this.wantTrack; this.wantTrack = null; this.playMusic(w); }
    }

    async _load(file, key) {
        try {
            const r = await fetch(this.base + file + '.mp3');
            if (!r.ok) throw new Error(r.status);
            this.buffers[key] = await this.ctx.decodeAudioData(await r.arrayBuffer());
        } catch { /* the synth covers it */ }
    }

    setVolumes({ sfx, music, voice }) {
        Object.assign(this.vol, { sfx, music, voice: voice ?? this.vol.voice });
        if (!this.ctx) return;
        const t = this.ctx.currentTime;
        this.sfx.gain.setTargetAtTime(this.vol.sfx, t, 0.02);
        this.music.gain.setTargetAtTime(this.vol.music * 0.6, t, 0.02);
        this.voiceBus.gain.setTargetAtTime(this.vol.voice, t, 0.02);
    }

    playMusic(name) {
        if (!this.ctx) { this.wantTrack = name; return; }
        if (this.current === name) return;
        const t = this.ctx.currentTime;
        for (const [n, tr] of Object.entries(this.tracks)) {
            tr.g.gain.cancelScheduledValues(t);
            if (n === name) {
                tr.el.play().catch(() => {});
                tr.g.gain.setTargetAtTime(1, t, 0.6);
            } else {
                tr.g.gain.setTargetAtTime(0, t, 0.4);
                const el = tr.el;
                setTimeout(() => { if (this.current !== n) el.pause(); }, 2200);
            }
        }
        this.current = name;
    }

    clip(key, { vol = 1, rate = 1, bus = this.sfx, pan = 0 } = {}) {
        if (!this.ctx || this.ctx.state !== 'running') return 0;
        const buf = this.buffers[key];
        if (!buf) return 0;
        const s = this.ctx.createBufferSource();
        s.buffer = buf; s.playbackRate.value = rate;
        const g = this.ctx.createGain(); g.gain.value = vol;
        s.connect(g);
        if (pan && this.ctx.createStereoPanner) { const p = this.ctx.createStereoPanner(); p.pan.value = pan; g.connect(p); p.connect(bus); }
        else g.connect(bus);
        s.start();
        return buf.duration / rate;
    }

    /** An effect, at most once per gap; at (x, z) it is panned and attenuated round the listener. */
    fx(name, { vol = 1, rate = 1, gap = 0.03, x = null, z = null, range = 45 } = {}) {
        if (!this.ctx || this.ctx.state !== 'running') return;
        const now = this.ctx.currentTime;
        if (now - (this.last[name] || 0) < gap) return;
        this.last[name] = now;
        let pan = 0;
        if (x !== null) {
            const L = this.listener;
            const dx = x - L.x, dz = z - L.z, d = Math.hypot(dx, dz);
            if (d > range) return;
            vol *= Math.max(0.08, 1 - d / range);
            const rx = Math.cos(L.yaw), rz = Math.sin(L.yaw);
            pan = d > 0.5 ? Math.max(-0.85, Math.min(0.85, (dx * rx + dz * rz) / d)) : 0;
        }
        if (this.clip(name, { vol, rate: rate * (0.94 + Math.random() * 0.12), pan })) return;
        this.synth(name, vol);
    }

    /** A looping bed (wind, the ship's hum) faded to a target volume. */
    loop(name, vol) {
        if (!this.ctx || !this.buffers[name]) return;
        let L = this.loops[name];
        if (!L && vol > 0) {
            const s = this.ctx.createBufferSource();
            s.buffer = this.buffers[name]; s.loop = true;
            const g = this.ctx.createGain(); g.gain.value = 0;
            s.connect(g); g.connect(this.sfx); s.start();
            L = this.loops[name] = { s, g };
        }
        if (L) L.g.gain.setTargetAtTime(vol, this.ctx.currentTime, 0.5);
    }

    /** A voice line; ducks the music while it plays. Returns its length (0 if missing). */
    voice(key) {
        if (!this.ctx || this.ctx.state !== 'running' || !this.buffers[key]) return 0;
        try { this.voiceSrc?.stop(); } catch { /* already ended */ }
        const buf = this.buffers[key];
        const s = this.ctx.createBufferSource();
        s.buffer = buf; s.connect(this.voiceBus); s.start();
        this.voiceSrc = s;
        const t = this.ctx.currentTime;
        this.duck.gain.cancelScheduledValues(t);
        this.duck.gain.setTargetAtTime(0.35, t, 0.1);
        this.duck.gain.setTargetAtTime(1, t + buf.duration, 0.4);
        return buf.duration;
    }

    tone({ freq = 440, to = freq, dur = 0.12, type = 'square', vol = 0.2, delay = 0 } = {}) {
        if (!this.ctx || this.ctx.state !== 'running') return;
        const t = this.ctx.currentTime + delay;
        const o = this.ctx.createOscillator(), g = this.ctx.createGain();
        o.type = type;
        o.frequency.setValueAtTime(freq, t);
        o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + dur);
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(vol, t + 0.008);
        g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        o.connect(g); g.connect(this.sfx);
        o.start(t); o.stop(t + dur + 0.02);
    }
    noise({ dur = 0.2, vol = 0.2, freq = 1200, delay = 0 } = {}) {
        if (!this.ctx || this.ctx.state !== 'running') return;
        const t = this.ctx.currentTime + delay;
        const n = Math.ceil(this.ctx.sampleRate * dur);
        const b = this.ctx.createBuffer(1, n, this.ctx.sampleRate);
        const d = b.getChannelData(0);
        for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
        const s = this.ctx.createBufferSource(); s.buffer = b;
        const f = this.ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = freq;
        const g = this.ctx.createGain(); g.gain.value = vol;
        s.connect(f); f.connect(g); g.connect(this.sfx);
        s.start(t);
    }

    /** Stand-ins for effects whose recording didn't load. */
    synth(name, vol = 1) {
        const v = 0.18 * vol;
        switch (name) {
            case 'pistol': this.tone({ freq: 900, to: 300, dur: 0.1, type: 'square', vol: v }); break;
            case 'shotgun': this.noise({ dur: 0.3, vol: v * 1.6, freq: 1800 }); break;
            case 'rifle': this.noise({ dur: 0.07, vol: v, freq: 3000 }); break;
            case 'lance': this.tone({ freq: 200, to: 900, dur: 0.35, type: 'sawtooth', vol: v }); break;
            case 'blaster': this.tone({ freq: 700, to: 200, dur: 0.12, type: 'sawtooth', vol: v * 0.7 }); break;
            case 'explode': case 'thunder': this.noise({ dur: 0.7, vol: v * 2, freq: 500 }); break;
            case 'pickup': this.tone({ freq: 660, to: 1320, dur: 0.12, type: 'triangle', vol: v }); break;
            case 'heal': [523, 659, 784].forEach((f, i) => this.tone({ freq: f, dur: 0.15, type: 'triangle', vol: v, delay: i * 0.07 })); break;
            case 'hurt': this.tone({ freq: 220, to: 90, dur: 0.18, type: 'square', vol: v }); break;
            default: this.tone({ freq: 300, to: 150, dur: 0.12, type: 'triangle', vol: v * 0.6 });
        }
    }

    ui(kind) {
        if (kind === 'click') this.tone({ freq: 760, dur: 0.04, type: 'triangle', vol: 0.08 });
        else if (kind === 'open') this.tone({ freq: 440, to: 660, dur: 0.07, type: 'triangle', vol: 0.08 });
        else if (kind === 'close') this.tone({ freq: 660, to: 440, dur: 0.07, type: 'triangle', vol: 0.08 });
        else if (kind === 'bad') this.tone({ freq: 200, to: 140, dur: 0.14, type: 'square', vol: 0.07 });
        else if (kind === 'good') [660, 880].forEach((f, i) => this.tone({ freq: f, dur: 0.1, type: 'triangle', vol: 0.08, delay: i * 0.06 }));
    }

    /** Surface events → sound. */
    onSurface(events, E) {
        const p = E.player;
        this.listener = { x: p.x, z: p.z, yaw: p.yaw };
        for (const e of events) {
            switch (e.type) {
                case 'fire': this.fx(e.gun, { vol: e.gun === 'rifle' ? 0.55 : 0.8, gap: 0.02 }); break;
                case 'hit': this.fx('hit', { vol: 0.5, x: e.x, z: e.z, gap: 0.04 }); break;
                case 'kill': this.fx(e.type === 'skitter' ? 'skitter' : 'die', { vol: 0.8, x: e.x, z: e.z }); break;
                case 'alert': if (e.type === 'brute' || e.type === 'ray') this.fx('roar', { vol: 0.6, x: e.x, z: e.z, gap: 1 }); else if (e.type === 'skitter') this.fx('skitter', { vol: 0.6, x: e.x, z: e.z, gap: 0.6 }); break;
                case 'windup': if (e.type === 'brute') this.fx('roar', { vol: 1, x: e.x, z: e.z, gap: 0.5 }); else if (e.type === 'spitter') this.fx('spit', { vol: 0.5, x: e.x, z: e.z, rate: 1.3, gap: 0.2 }); else if (e.type === 'ray') this.fx('roar', { vol: 0.5, rate: 1.6, x: e.x, z: e.z, gap: 0.5 }); break;
                case 'enemy_fire': this.fx(e.type === 'spitter' ? 'spit' : 'blaster', { vol: 0.5, x: e.x, z: e.z, gap: 0.05 }); break;
                case 'enemy_attack': this.fx(e.type === 'skitter' ? 'skitter' : 'hit', { vol: 0.6, x: e.x, z: e.z, gap: 0.1 }); break;
                case 'explode': this.fx('explode', { vol: 0.9, x: e.x, z: e.z, range: 70 }); break;
                case 'bolt': this.fx('thunder', { vol: 1, x: e.x, z: e.z, range: 120 }); break;
                case 'rock': this.fx('explode', { vol: 0.6, rate: 0.7, x: e.x, z: e.z }); break;
                case 'vent': this.fx('explode', { vol: 0.5, rate: 0.5, x: e.x, z: e.z }); break;
                case 'vent_warn': this.noise({ dur: 1.2, vol: 0.06, freq: 200 }); break;
                case 'puff': this.noise({ dur: 0.5, vol: 0.12, freq: 900 }); break;
                case 'hurt': this.fx('hurt', { vol: 0.7, gap: 0.25 }); break;
                case 'pickup': this.fx(e.kind === 'health' || e.kind === 'medkit' ? 'heal' : 'pickup', { vol: 0.6 }); break;
                case 'objective': this.fx('pod', { vol: 0.9 }); this.ui('good'); break;
                case 'extract_start': this.fx('dropship', { vol: 0.9 }); this.fx('alarm', { vol: 0.4 }); break;
                case 'done': if (e.outcome === 'extracted') this.fx('dropship', { vol: 1 }); break;
                case 'ability': this.fx(e.id === 'stim' ? 'heal' : e.id === 'barrage' ? 'alarm' : 'pickup', { vol: 0.6, rate: 0.8 }); break;
                case 'sentry_fire': this.fx('pistol', { vol: 0.25, rate: 1.4, x: e.x, z: e.z, gap: 0.08 }); break;
                case 'empty': this.tone({ freq: 180, dur: 0.05, type: 'square', vol: 0.06 }); break;
                case 'jump': this.noise({ dur: 0.08, vol: 0.04, freq: 600 }); break;
                case 'land': this.noise({ dur: 0.12, vol: 0.1, freq: 300 }); break;
                case 'downed': this.fx('die', { vol: 1, rate: 0.7 }); break;
                case 'boss_call': this.fx('alarm', { vol: 0.5 }); break;
                case 'charge': this.fx('roar', { vol: 0.9, rate: 0.8, x: e.x, z: e.z }); break;
                case 'switch': this.tone({ freq: 400, to: 600, dur: 0.05, type: 'triangle', vol: 0.06 }); break;
            }
        }
    }
}

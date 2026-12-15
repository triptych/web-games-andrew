// Sound. The lo-fi music and the effects were generated with ElevenLabs (audio/, see dev/audio/README.md); the
// characters "speak" in soft typing blips made here, each at their own pitch. A small Web Audio synth stands in
// for any file that can't be loaded. The context is made on the first gesture; ../lib/page-audio.js suspends it
// in a hidden tab. Adapted from game-170.
//
// Music plays through <audio> elements routed into Web Audio (so the volume works on iOS too) and crossfades.
// Effects are decoded buffers.

export const MUSIC = ['morning', 'shop', 'evening', 'festival'];
export const SFX = ['water', 'dig', 'pluck', 'coin', 'bell', 'sparkle', 'heart', 'page', 'chime', 'night', 'cheer'];

const NOTE = (n) => 440 * Math.pow(2, (n - 69) / 12);
// synth fallbacks: tempo and chord roots (midi), all gentle major sevenths
const THEMES = {
    morning: { bpm: 78, prog: [53, 50, 46, 48] },
    shop: { bpm: 86, prog: [58, 55, 51, 53] },
    evening: { bpm: 68, prog: [49, 46, 42, 44] },
    festival: { bpm: 92, prog: [55, 60, 52, 50] },
};
const MAJ7 = [0, 4, 7, 11, 14];

export class Audio {
    constructor() {
        this.ctx = null;
        this.vol = { sfx: 0.8, music: 0.55 };
        this.blips = true;
        this.want = null;
        this.current = null;
        this.tracks = {};
        this.buffers = {};
        this.synthOnly = false;
        this.theme = null;
        this.last = {};
    }

    init() {
        if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        const ctx = this.ctx = new AC();
        const comp = ctx.createDynamicsCompressor();
        comp.threshold.value = -14; comp.ratio.value = 3;
        comp.connect(ctx.destination);
        this.sfxBus = ctx.createGain(); this.sfxBus.connect(comp);
        this.musicBus = ctx.createGain(); this.musicBus.connect(comp);
        this.setVolumes(this.vol);
        for (const n of SFX) this._loadSfx(n);
        this.timer = setInterval(() => this._schedule(), 70);
        if (this.want !== null) { const w = this.want; this.want = null; this.current = null; this.play(w); }
    }

    get ok() { return !!this.ctx && this.ctx.state === 'running'; }

    setVolumes({ sfx = this.vol.sfx, music = this.vol.music } = {}) {
        this.vol = { sfx, music };
        if (!this.ctx) return;
        const t = this.ctx.currentTime;
        this.sfxBus.gain.setTargetAtTime(sfx, t, 0.02);
        this.musicBus.gain.setTargetAtTime(music * 0.8, t, 0.05);
    }

    // ------------------------------------------------------------ music
    _track(name) {
        let el = this.tracks[name];
        if (el) return el;
        el = new window.Audio(`audio/music/${name}.mp3`);
        el.loop = true;
        el.preload = 'auto';
        const g = this.ctx.createGain();
        g.gain.value = 0;
        try { this.ctx.createMediaElementSource(el).connect(g); } catch { /* already routed */ }
        g.connect(this.musicBus);
        el._gain = g;
        el.addEventListener('error', () => {
            if (this.synthOnly) return;
            this.synthOnly = true;
            const w = this.current; this.current = null; this.play(w);
        });
        this.tracks[name] = el;
        return el;
    }

    /** Switch the music (null for silence). */
    play(name) {
        if (name && !MUSIC.includes(name)) return;
        this.want = name;
        if (!this.ctx || this.current === name) return;
        this.current = name;
        const t = this.ctx.currentTime;
        for (const [n, el] of Object.entries(this.tracks)) {
            if (n === name) continue;
            el._gain.gain.cancelScheduledValues(t);
            el._gain.gain.setTargetAtTime(0, t, 0.6);
            setTimeout(() => { if (this.current !== n) el.pause(); }, 3000);
        }
        this.theme = null;
        if (!name) return;
        if (!this.synthOnly) {
            const el = this._track(name);
            el._gain.gain.cancelScheduledValues(t);
            el._gain.gain.setTargetAtTime(1, t, 0.8);
            el.play().catch(() => { /* blocked until a gesture, or missing: the error handler falls back */ });
            return;
        }
        this.theme = name;
        this.step = 0;
        this.nextT = t + 0.1;
    }

    _schedule() {
        const ctx = this.ctx;
        if (!ctx || ctx.state !== 'running' || !this.theme) return;
        const th = THEMES[this.theme];
        const spb = 60 / th.bpm / 2;
        while (this.nextT < ctx.currentTime + 0.3) {
            const t = this.nextT;
            const root = th.prog[Math.floor(this.step / 16) % th.prog.length];
            if (this.step % 16 === 0) for (const i of [0, 1, 2, 3]) this._tone('sine', NOTE(root - 12 + MAJ7[i]), t, spb * 15, 0.025, this.musicBus);
            if (this.step % 2 === 0 && (this.step * 7) % 5 !== 0) this._tone('triangle', NOTE(root + 12 + MAJ7[(this.step * 3) % 5]), t, spb * 3, 0.025, this.musicBus);
            this.step++;
            this.nextT += spb;
        }
    }

    _tone(type, freq, t, dur, vol, dest, to = null) {
        const o = this.ctx.createOscillator(), g = this.ctx.createGain();
        o.type = type;
        o.frequency.setValueAtTime(freq, t);
        if (to) o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + dur);
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(vol, t + 0.012);
        g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        o.connect(g); g.connect(dest);
        o.start(t); o.stop(t + dur + 0.05);
    }

    // ------------------------------------------------------------ effects
    _loadSfx(name) {
        fetch(`audio/sfx/${name}.mp3`).then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(r.status))))
            .then((b) => this.ctx.decodeAudioData(b)).then((buf) => { this.buffers[name] = buf; }).catch(() => { /* synth stands in */ });
    }

    /** Play an effect. `gap` drops repeats of the same effect closer together than that many seconds. */
    sfx(name, vol = 1, gap = 0.06) {
        if (!this.ok) return;
        const t = this.ctx.currentTime;
        if (t - (this.last[name] ?? -9) < gap) return;
        this.last[name] = t;
        const buf = this.buffers[name];
        if (buf) {
            const s = this.ctx.createBufferSource(), g = this.ctx.createGain();
            s.buffer = buf; g.gain.value = vol;
            s.connect(g); g.connect(this.sfxBus);
            s.start();
            return;
        }
        const B = this.sfxBus;
        const chord = (fs, d = 0.08, type = 'sine', v = 0.06) => fs.forEach((f, i) => this._tone(type, f, t + i * d, 0.35, v * vol, B));
        switch (name) {
            case 'page': this._tone('sine', 1400, t, 0.05, 0.03 * vol, B, 700); break;
            case 'water': this._tone('sine', 900, t, 0.25, 0.03 * vol, B, 500); break;
            case 'dig': this._tone('triangle', 180, t, 0.1, 0.06 * vol, B, 120); break;
            case 'pluck': this._tone('triangle', 660, t, 0.08, 0.05 * vol, B, 990); break;
            case 'coin': chord([1319, 1760], 0.06); break;
            case 'bell': chord([1568, 1976, 1568], 0.09, 'sine', 0.05); break;
            case 'sparkle': chord([1760, 2093, 2637, 3136], 0.05, 'sine', 0.03); break;
            case 'heart': chord([659, 784, 988], 0.11); break;
            case 'chime': chord([784, 988, 1175, 1568], 0.09); break;
            case 'night': chord([392, 494, 587], 0.25, 'sine', 0.04); break;
            case 'cheer': chord([523, 659, 784, 1047, 1319], 0.1); break;
            default: this._tone('triangle', 660, t, 0.06, 0.04 * vol, B);
        }
    }

    /** One soft typing blip in a character's voice (pitch 0..1). */
    blip(pitch = 0.5) {
        if (!this.ok || !this.blips || this.vol.sfx <= 0) return;
        const t = this.ctx.currentTime;
        if (t - (this.last.blip ?? -9) < 0.055) return;
        this.last.blip = t;
        const f = 180 + pitch * 520 + (Math.random() - 0.5) * 40;
        this._tone('triangle', f, t, 0.045, 0.035, this.sfxBus, f * 1.08);
    }

    /** Effects for a batch of sim events. */
    onEvents(events) {
        for (const e of events) {
            switch (e.type) {
                case 'plant': this.sfx('dig', 0.8); break;
                case 'water': this.sfx('water', 0.7); break;
                case 'fert': this.sfx('dig', 0.5); break;
                case 'harvest': this.sfx('pluck'); break;
                case 'clear': this.sfx('dig', 0.5); break;
                case 'bell': this.sfx('bell', 0.8, 0.3); break;
                case 'sale': case 'ship': this.sfx('coin', 0.9); break;
                case 'bought': case 'order': case 'upgrade': this.sfx('coin', 0.7); break;
                case 'arrange': case 'unlock': this.sfx('sparkle'); break;
                case 'heart': this.sfx('heart', 0.9, 0.3); break;
                case 'quest': this.sfx('page'); break;
                case 'questDone': this.sfx('chime'); break;
                case 'dawn': this.sfx('night', 0.6); break;
                case 'festival': this.sfx('cheer'); break;
                case 'build': this.sfx('dig', 0.9); break;
                case 'gift': this.sfx('sparkle', 0.6, 0.2); break;
                case 'outing': this.sfx('page', 0.6); break;
                default: break;
            }
        }
    }
}

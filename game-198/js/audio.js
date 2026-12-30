// Sound, all made in Web Audio: no files. A look-ahead sequencer plays seven small pieces (pad, bass, a plucked
// arpeggio and a bell melody written from the seed of the piece); effects answer the simulation's events.

const hz = (m) => 440 * 2 ** ((m - 69) / 12);
// prog: chord roots as [midi, 'M' | 'm' | '7']; mood sets how full the arrangement is
const PIECES = {
    title: { bpm: 76, prog: [[57, 'm'], [53, 'M'], [60, 'M'], [55, 'M'], [57, 'm'], [53, 'M'], [50, 'm'], [52, '7']], arp: 1, bell: 0.6, seed: 5 },
    day: { bpm: 92, prog: [[60, 'M'], [57, 'm'], [62, 'm'], [55, '7']], arp: 0.8, bell: 0.3, seed: 11 },
    class: { bpm: 100, prog: [[55, 'M'], [52, 'm'], [60, 'M'], [50, '7'], [55, 'M'], [59, 'm'], [60, 'M'], [62, '7']], arp: 1, bell: 0.45, seed: 23 },
    night: { bpm: 84, prog: [[62, 'm'], [58, 'M'], [53, 'M'], [60, 'M']], arp: 0.8, bell: 0.4, seed: 31 },
    tender: { bpm: 62, prog: [[53, 'M'], [52, 'm'], [50, 'm'], [60, 'M'], [58, 'M'], [57, 'm'], [55, 'm'], [60, '7']], arp: 0.7, bell: 0.7, seed: 47 },
    tense: { bpm: 72, prog: [[50, 'm'], [50, 'm'], [58, 'M'], [57, '7']], arp: 0.5, bell: 0.12, seed: 53 },
    bright: { bpm: 108, prog: [[60, 'M'], [65, 'M'], [57, 'm'], [67, 'M'], [65, 'M'], [64, 'm'], [62, 'm'], [67, '7']], arp: 1, bell: 0.6, seed: 61 },
};
const CH = { M: [0, 4, 7, 12, 16], m: [0, 3, 7, 12, 15], 7: [0, 4, 7, 10, 16] };
const LANE = [60, 64, 67, 72];

export class Audio {
    constructor() { this.ctx = null; this.vol = { sfx: 0.8, music: 0.6 }; this.want = null; this.piece = null; this.played = {}; this.duck = 1; }

    init() {
        if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        const c = this.ctx = new AC(), comp = c.createDynamicsCompressor();
        comp.threshold.value = -16; comp.ratio.value = 3; comp.connect(c.destination);
        this.sfxBus = c.createGain(); this.sfxBus.connect(comp);
        this.musicBus = c.createGain(); this.musicBus.connect(comp);
        // a small room: decaying noise as the impulse
        const len = c.sampleRate * 2.2, ir = c.createBuffer(2, len, c.sampleRate);
        for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 3; }
        const rev = c.createConvolver(), wet = c.createGain(); rev.buffer = ir; wet.gain.value = 0.32;
        this.send = c.createGain(); this.send.connect(rev); rev.connect(wet); wet.connect(this.musicBus);
       this.fxSend = this.send;
        this.setVolumes(this.vol);
        setInterval(() => this._schedule(), 60);
        if (this.want) { const w = this.want; this.want = null; this.play(w); }
    }
    get ok() { return !!this.ctx && this.ctx.state === 'running'; }
    get playing() { return this.ok && this.piece ? this.want : null; }

    setVolumes({ sfx = this.vol.sfx, music = this.vol.music } = {}) {
        this.vol = { sfx, music };
        if (!this.ctx) return;
        const t = this.ctx.currentTime;
        this.sfxBus.gain.setTargetAtTime(sfx * 0.9, t, 0.02);
        this.musicBus.gain.setTargetAtTime(music * 0.55 * this.duck, t, 0.15);
    }
    /** Turn the music down while a tune of the player's own is being played. */
    setDuck(d) { if (this.duck !== d) { this.duck = d; this.setVolumes(); } }

    play(name) {
        if (this.want === name) return;
        this.want = name;
        if (!this.ctx) return;
        const P = PIECES[name];
        this.piece = P ? { ...P, step: 0, next: this.ctx.currentTime + (this.piece ? 0.7 : 0.15), tune: melody(P) } : null;
    }

    _schedule() {
        const c = this.ctx, P = this.piece;
        if (!c || c.state !== 'running' || !P) return;
        if (P.next < c.currentTime - 1) P.next = c.currentTime + 0.1;          // back from a hidden tab
        const s8 = 60 / P.bpm / 2;
        while (P.next < c.currentTime + 0.25) {
            const bar = Math.floor(P.step / 8), k = P.step % 8, [root, q] = P.prog[bar % P.prog.length], ch = CH[q], t = P.next;
            if (k === 0) {
                for (const i of [0, 1, 2]) this._pad(hz(root + ch[i]), t, s8 * 8.4, 0.028);
                this._pluck(hz(root - 12), t, 1.4, 0.13, 420);
            }
            if (k === 4 && P.arp > 0.7) this._pluck(hz(root - 5), t, 0.9, 0.07, 420);
            if (hash(P.seed, P.step) < P.arp) this._pluck(hz(root + 12 + ch[[0, 2, 1, 3, 2, 4, 3, 1][k]]), t + (k % 2 ? s8 * 0.06 : 0), 0.7, 0.045, 2200);
            const n = P.tune[P.step % P.tune.length];
            if (n !== null) this._bell(hz(root + 12 + n), t, 1.6, 0.05);
            P.step++; P.next += s8;
        }
    }

    // ------------------------------------------------------------ instruments
    _env(t, a, d, v) { const g = this.ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + d); return g; }
    _osc(type, f, t, d, out, det = 0) { const o = this.ctx.createOscillator(); o.type = type; o.frequency.value = f; o.detune.value = det; o.connect(out); o.start(t); o.stop(t + d + 0.05); return o; }
    _pad(f, t, d, v) {
        const g = this._env(t, d * 0.35, d, v), lp = this.ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 900;
        this._osc('sawtooth', f, t, d, lp, -7); this._osc('sawtooth', f, t, d, lp, 7); lp.connect(g); g.connect(this.musicBus); g.connect(this.send);
    }
    _pluck(f, t, d, v, cut, bus = this.musicBus) {
        const g = this._env(t, 0.006, d, v), lp = this.ctx.createBiquadFilter(); lp.type = 'lowpass';
        lp.frequency.setValueAtTime(cut * 2, t); lp.frequency.exponentialRampToValueAtTime(cut * 0.5, t + d);
        this._osc('triangle', f, t, d, lp); this._osc('sawtooth', f, t, d * 0.5, lp, 4); lp.connect(g); g.connect(bus); g.connect(this.send);
    }
    _bell(f, t, d, v, bus = this.musicBus) {
        const g = this._env(t, 0.008, d, v); this._osc('sine', f, t, d, g); g.connect(bus); g.connect(bus === this.musicBus ? this.send : this.fxSend);
        const h = this._env(t, 0.004, d * 0.35, v * 0.35); this._osc('sine', f * 2.76, t, d * 0.4, h); h.connect(bus);
    }
    _tone(type, f, to, d, v, delay = 0) {
        const t = this.ctx.currentTime + delay, g = this._env(t, 0.01, d, v), o = this._osc(type, f, t, d, g);
        o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + d); g.connect(this.sfxBus);
    }
    _noise(d, v, freq, type = 'bandpass', delay = 0) {
        const c = this.ctx, n = Math.floor(c.sampleRate * d), b = c.createBuffer(1, n, c.sampleRate), a = b.getChannelData(0);
        for (let i = 0; i < n; i++) a[i] = Math.random() * 2 - 1;
        const s = c.createBufferSource(), f = c.createBiquadFilter(), t = c.currentTime + delay, g = this._env(t, 0.008, d, v);
        s.buffer = b; f.type = type; f.frequency.value = freq; s.connect(f); f.connect(g); g.connect(this.sfxBus); s.start(t);
    }

    // ------------------------------------------------------------ effects
    sfx(name, x = 0) {
        this.played[name] = (this.played[name] || 0) + 1;
        if (!this.ok) return;
        const now = this.ctx.currentTime, bell = (m, dt = 0, v = 0.14, d = 0.9) => this._bell(hz(m), now + dt, d, v, this.sfxBus);
        switch (name) {
            case 'page': this._noise(0.07, 0.05, 2600); break;
            case 'click': this._tone('triangle', 660, 620, 0.05, 0.1); break;
            case 'open': this._tone('triangle', 440, 660, 0.09, 0.1); break;
            case 'close': this._tone('triangle', 660, 440, 0.09, 0.1); break;
            case 'knock': for (const d of [0, 0.16, 0.32]) this._tone('sine', 150, 70, 0.09, 0.35, d); break;
            case 'door': this._noise(0.25, 0.12, 300, 'lowpass'); this._tone('sine', 110, 60, 0.18, 0.2, 0.12); break;
            case 'window': this._noise(0.3, 0.08, 1500); this._tone('sine', 180, 60, 0.16, 0.3, 0.26); this._tone('square', 900, 700, 0.03, 0.05, 0.34); break;
            case 'crash': this._noise(0.7, 0.25, 900, 'lowpass'); for (const d of [0.1, 0.22, 0.31]) bell(88 + d * 20, d, 0.05, 0.4); break;
            case 'bell': bell(67, 0, 0.2, 2); bell(60, 0.4, 0.2, 2.4); break;
            case 'coin': bell(88, 0, 0.09, 0.3); bell(93, 0.06, 0.09, 0.5); break;
            case 'heart': [72, 76, 79, 84].forEach((m, i) => bell(m, i * 0.09, 0.12)); break;
            case 'gift': [79, 83, 86].forEach((m, i) => bell(m, i * 0.07, 0.1, 0.6)); break;
            case 'win': [67, 72, 76, 79].forEach((m, i) => bell(m, i * 0.1, 0.13)); break;
            case 'ok': bell(72, 0, 0.12); bell(76, 0.1, 0.12); break;
            case 'fail': this._tone('triangle', 330, 160, 0.5, 0.18); break;
            case 'dot': bell(67 + [0, 2, 4, 7, 9, 12, 14, 16][Math.min(7, x)], 0, 0.13, 0.7); break;
            case 'slip': this._tone('sawtooth', 160, 110, 0.18, 0.12); break;
            case 'pour': this._noise(0.12, 0.06, 1800); break;
            case 'trickle': this._noise(0.09, 0.03, 900 + x * 1800); break;
            case 'poured': if (x > 0.6) { bell(76, 0, 0.12); if (x > 0.9) bell(83, 0.08, 0.12); } else this._tone('sine', 220, 90, 0.3, 0.2); break;
            case 'note': { this._pluck(hz(LANE[x.lane] + (x.q === 2 ? 12 : 0)), now, 0.9, x.q === 2 ? 0.3 : 0.22, 2600, this.sfxBus); break; }
            case 'pluck': this._pluck(hz(LANE[x] - 13), now, 0.2, 0.1, 500, this.sfxBus); break;
            case 'beat': this._tone('sine', x % 4 === 0 ? 120 : 90, 45, 0.12, 0.16); if (x % 2) this._noise(0.04, 0.03, 6000, 'highpass'); break;
            case 'turn': this._tone('triangle', 300, 340, 0.05, 0.12); if (x > 0) bell(79, 0.02, 0.12, 0.8); break;
            default: break;
        }
    }
}

const hash = (a, b) => { let h = Math.imul(a + 1, 374761393) ^ Math.imul(b + 7, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
/** A 32-step tune in chord tones, the second half answering the first. */
function melody(P) {
    const half = Array.from({ length: 16 }, (_, i) => (hash(P.seed, i * 3) < P.bell * (i % 2 ? 0.45 : 1) ? [0, 2, 4, 7, 9, 12][Math.floor(hash(P.seed + 9, i) * 6)] : null));
    for (const i of [3, 11]) if (P.bell < 0.7) half[i] = null;
    const pc = (n) => (n === null ? null : [0, 7, 12].reduce((a, b) => (Math.abs(b - n) < Math.abs(a - n) ? b : a)));
    return [...half.map((n, i) => (i % 8 === 0 ? pc(n) : n)), ...half.map((n, i) => (i > 11 ? pc(n) : n))];
}

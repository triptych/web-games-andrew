// All sound is made here, with no files: dings that climb with the combo, ticks, fanfares and a quiet fairground tune.
const SCALE = [0, 2, 4, 7, 9], hz = (n) => 440 * 2 ** ((n - 69) / 12);
const CHORDS = [[60, 64, 67], [57, 60, 64], [65, 69, 72], [67, 71, 74]], TUNE = [76, 0, 79, 0, 81, 79, 76, 0, 72, 0, 76, 74, 0, 72, 0, 0, 77, 0, 81, 0, 84, 81, 77, 0, 79, 0, 83, 81, 79, 0, 74, 0];
export class Audio {
    constructor() { this.ctx = null; this.v = { sfx: 0.7, music: 0.4 }; this.last = {}; this.step = 0; this.next = 0; }
    init() {
        if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
        const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
        const c = this.ctx = new AC(), comp = c.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 5; comp.connect(c.destination);
        this.sfx = c.createGain(); this.music = c.createGain(); this.sfx.connect(comp); this.music.connect(comp); this.setVolumes(this.v);
        setInterval(() => this.tune(), 120);
    }
    setVolumes(v) { this.v = v; if (this.ctx) { this.sfx.gain.value = v.sfx; this.music.gain.value = v.music * 0.45; } }
    tone(f, { to = f, dur = 0.12, type = 'triangle', vol = 0.18, delay = 0, out = this.sfx } = {}) {
        const c = this.ctx; if (!c || c.state !== 'running') return;
        const t = c.currentTime + delay, o = c.createOscillator(), g = c.createGain(); o.type = type;
        o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + dur);
        g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        o.connect(g); g.connect(out); o.start(t); o.stop(t + dur + 0.03);
    }
    /** Never more often than every ms: forty coins landing at once are still one nice sound. */
    often(k, ms) { const t = performance.now(); if (t - (this.last[k] || -1e9) < ms) return true; this.last[k] = t; return false; }
    play(k, n = 0) {
        const run = (notes, gap, o) => notes.forEach((x, i) => this.tone(hz(x), { ...o, delay: i * gap }));
        if (k === 'tap') { if (this.often(k, 30)) return; const s = Math.min(24, Math.floor(n / 3)); this.tone(hz(72 + SCALE[s % 5] + 12 * Math.floor(s / 5) * 0.5 + (s >= 5 ? 6 * Math.floor(s / 5) : 0)), { dur: 0.09, vol: 0.13 }); this.tone(hz(96), { dur: 0.05, vol: 0.04, type: 'sine' }); }
        else if (k === 'coin') { if (this.often(k, 45)) return; this.tone(hz(88), { dur: 0.05, type: 'square', vol: 0.035 }); this.tone(hz(93), { dur: 0.12, type: 'square', vol: 0.035, delay: 0.05 }); }
        else if (k === 'crit') run([84, 91, 96], 0.05, { dur: 0.16, vol: 0.14 });
        else if (k === 'click') this.tone(620, { to: 760, dur: 0.05, vol: 0.12 });
        else if (k === 'open') this.tone(400, { to: 720, dur: 0.1, vol: 0.12 });
        else if (k === 'close') this.tone(640, { to: 380, dur: 0.09, vol: 0.1 });
        else if (k === 'no') { this.tone(180, { to: 140, dur: 0.12, type: 'square', vol: 0.07 }); this.tone(150, { to: 110, dur: 0.14, type: 'square', vol: 0.07, delay: 0.12 }); }
        else if (k === 'buy') run([67, 72, 76], 0.045, { dur: 0.1, vol: 0.12 });
        else if (k === 'claim') run([72, 76, 79, 84], 0.055, { dur: 0.2, vol: 0.13 });
        else if (k === 'big') { run([60, 64, 67, 72, 76, 79, 84, 88], 0.07, { dur: 0.35, vol: 0.13 }); run([48, 55, 60], 0.18, { dur: 0.6, vol: 0.12, type: 'sawtooth' }); }
        else if (k === 'level') run([67, 67, 72, 79], 0.1, { dur: 0.3, vol: 0.15, type: 'square' });
        else if (k === 'tick') { if (!this.often(k, 25)) this.tone(1500, { to: 900, dur: 0.025, type: 'square', vol: 0.06 }); }
        else if (k === 'peg') { if (!this.often(k, 30)) this.tone(hz(84 + SCALE[n % 5]), { dur: 0.07, vol: 0.1, type: 'sine' }); }
        else if (k === 'stop') this.tone(220, { to: 90, dur: 0.1, vol: 0.2, type: 'square' });
        else if (k === 'pop') this.tone(300 + n * 260, { to: 90, dur: 0.07, vol: 0.28, type: 'sine' });
        else if (k === 'scratch') { if (this.often(k, 55) || !this.ctx) return; const c = this.ctx, b = c.createBuffer(1, 1500, c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < 1500; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / 1500); const s = c.createBufferSource(), g = c.createGain(); g.gain.value = 0.12; s.buffer = b; s.connect(g); g.connect(this.sfx); s.start(); }
        else if (k === 'sad') run([67, 64], 0.13, { dur: 0.2, vol: 0.08 });
    }
    tune() {                                      // a look-ahead sequencer: 32 steps of eighth notes
        const c = this.ctx; if (!c || c.state !== 'running' || !this.v.music) return;
        const beat = 0.24; if (this.next < c.currentTime) this.next = c.currentTime + 0.06;
        while (this.next < c.currentTime + 0.3) {
            const s = this.step % 32, ch = CHORDS[Math.floor(s / 8) % 4], d = this.next - c.currentTime, o = { out: this.music, delay: d };
            if (s % 4 === 0) this.tone(hz(ch[0] - 24 + (s % 8 ? 7 : 0)), { ...o, dur: 0.3, vol: 0.3 });
            if (s % 4 === 2) for (const x of ch) this.tone(hz(x), { ...o, dur: 0.12, vol: 0.07, type: 'square' });
            const m = TUNE[s]; if (m && Math.floor(this.step / 32) % 3 !== 2) this.tone(hz(m), { ...o, dur: 0.24, vol: 0.13 });
            this.step++; this.next += beat;
        }
    }
}

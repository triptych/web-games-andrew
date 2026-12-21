// One voice, one square wave, on or off: the speaker inside a 286. A new sound cuts off the last one, as it did then.
// ../lib/page-audio.js suspends the context while the tab is hidden.

// [pitch in Hz, milliseconds] pairs; 0 is a rest.
const FX = {
    key: [[1500, 3]], ok: [[880, 25], [1320, 35]], no: [[160, 90]],
    take: [[660, 40], [990, 60]], buzz: [[95, 70], [0, 35], [95, 70], [0, 35], [95, 110]], send: [[1200, 25], [1600, 25], [2000, 35]],
    enchant: [[440, 45], [554, 45], [659, 45], [880, 45], [1109, 45], [1319, 45], [1760, 120]], fizz: [[900, 30], [700, 30], [500, 30], [300, 50], [140, 80]],
    thread: [[523, 90], [659, 90], [784, 90], [1047, 90], [784, 90], [1047, 220]], sting: [[311, 90], [294, 90], [277, 90], [262, 420]],
    knock: [[80, 35], [0, 130], [80, 35], [0, 130], [80, 35]], bell: [[1319, 130], [1047, 320]],
    alarm: [[740, 210], [494, 210], [740, 210], [494, 210], [740, 210], [494, 210]], static: 'static', slow: [[220, 200], [196, 200], [165, 200], [110, 520]],
    glass: [[2600, 18], [3100, 14], [2200, 16], [3500, 12], [2800, 16], [1900, 22], [3300, 12], [1500, 26]], zap: [[2400, 18], [300, 18], [2100, 18], [240, 18], [1700, 18], [180, 40]], shot: [[1100, 10], [420, 12], [180, 16], [90, 40]],
    harmony: [[392, 110], [494, 110], [587, 110], [784, 110], [988, 110], [1175, 320]], unlock: [[200, 25], [0, 60], [320, 25], [0, 50], [480, 60]], click: [[1000, 8]],
    surge: 'surge', heli: 'heli', fall: 'fall', fly: 'fly', dead: [[330, 160], [311, 160], [294, 160], [277, 160], [262, 160], [131, 620]],
    win: [[392, 120], [523, 120], [659, 120], [784, 220], [659, 120], [784, 420]],
};
const SWEEP = {
    static: () => Array.from({ length: 34 }, (_, i) => [300 + ((i * 7919) % 2600), 11]),
    surge: () => Array.from({ length: 26 }, (_, i) => [110 * 1.13 ** i, 22]),
    heli: () => Array.from({ length: 16 }, (_, i) => [i % 2 ? 0 : 62, 48]),
    fall: () => Array.from({ length: 34 }, (_, i) => [1900 * 0.92 ** i, 24]),
    fly: () => Array.from({ length: 30 }, (_, i) => [260 * 1.05 ** i + (i % 2) * 40, 30]),
};
// Tunes, in beats: [note number, beats]. Note 0 rests.
const TUNES = {
    title: { ms: 165, notes: [[57, 1], [64, 1], [69, 1], [72, 1], [71, 2], [64, 2], [57, 1], [64, 1], [69, 1], [72, 1], [76, 2], [71, 2], [53, 1], [60, 1], [65, 1], [69, 1], [68, 2], [64, 2], [52, 1], [59, 1], [64, 1], [68, 1], [69, 4], [57, 4]] },
    chapter: { ms: 130, notes: [[57, 1], [60, 1], [64, 1], [68, 3], [69, 1], [64, 1], [57, 4]] },
    end: { ms: 190, notes: [[57, 1], [61, 1], [64, 1], [69, 1], [73, 2], [71, 1], [69, 1], [66, 1], [69, 1], [74, 1], [73, 1], [69, 4], [57, 4]] },
};
const hz = (n) => (n ? 440 * 2 ** ((n - 69) / 12) : 0);

export class Audio {
    constructor() { this.ctx = null; this.sfxVol = 0.6; this.musicVol = 0.5; this.busy = 0; this.beat = 0; this.want = null; this.heard = {}; }
    init() {
        if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
        const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
        try { this.ctx = new AC(); } catch { return; }
        const box = this.ctx.createBiquadFilter(); box.type = 'bandpass'; box.frequency.value = 1300; box.Q.value = 0.35; box.connect(this.ctx.destination);   // a two-inch paper cone
        const voice = (vol) => { const o = this.ctx.createOscillator(), gate = this.ctx.createGain(), g = this.ctx.createGain(); o.type = 'square'; gate.gain.value = 0; g.gain.value = vol; o.connect(gate); gate.connect(g); g.connect(box); o.start(); return { o, gate: gate.gain, g }; };
        this.fx = voice(this.sfxVol * 0.22); this.mu = voice(this.musicVol * 0.12);
        if (this.want) { const w = this.want; this.want = null; this.tune(w); }
    }
    setVolumes(sfx, music) { this.sfxVol = sfx; this.musicVol = music; if (!this.ctx) return; const t = this.ctx.currentTime; this.fx.g.gain.setTargetAtTime(sfx * 0.22, t, 0.02); this.mu.g.gain.setTargetAtTime(music * 0.12, t, 0.02); }
    run(v, seq) {
        let t = this.ctx.currentTime + 0.005;
        v.o.frequency.cancelScheduledValues(0); v.gate.cancelScheduledValues(0);
        for (const [f, ms] of seq) { if (f) v.o.frequency.setValueAtTime(Math.min(9000, f), t); v.gate.setValueAtTime(f ? 1 : 0, t); t += ms / 1000; }
        v.gate.setValueAtTime(0, t); return t;
    }
    play(id) {
        this.heard[id] = (this.heard[id] ?? 0) + 1;
        const s = FX[id]; if (!s || !this.ctx) return !!s;
        const now = this.ctx.currentTime;
        if ((id === 'key' || id === 'click') && now < this.busy) return true;          // typing never cuts off something that matters
        this.busy = this.run(this.fx, typeof s === 'string' ? SWEEP[s]() : s); return true;
    }
    tune(id) {
        if (!this.ctx) { this.want = id; return; }
        const { ms, notes } = TUNES[id];
        this.run(this.mu, notes.flatMap(([n, b]) => [[hz(n), ms * b * 0.82], [0, ms * b * 0.18]]));
    }
    hush() { this.want = null; if (this.ctx) this.run(this.mu, []); }
    /** While somebody is hunting you: two low ticks a second or so, closer together as the turns run out. */
    pulse(dt, left) {
        if (left == null || !this.ctx) return; this.beat -= dt;
        if (this.beat > 0) return; this.beat = left <= 2 ? 0.55 : left <= 5 ? 0.85 : 1.25;
        this.run(this.mu, [[55, 45], [0, 110], [52, 45]]);
    }
}
export const SOUNDS = Object.keys(FX);

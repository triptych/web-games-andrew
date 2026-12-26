// All sound is made here: a hull that hums, a heart that quickens, a motion tracker, a sparse piano, and one cat.
import { AudioCore, Sequencer, mtof } from '../../lib/core/audio.js';
import { hops } from './sim/data/ship.js';

const NIGHT = [[45, 52, 57, 60], [41, 48, 53, 57], [43, 50, 55, 58], [40, 47, 52, 55]], DAY = [[48, 55, 60, 64], [45, 52, 60, 64], [41, 53, 57, 60], [43, 55, 59, 62]];
const TUNE = [76, null, 72, null, 71, 69, null, 64, null, null, 67, null, 69, null, null, null];

export class Audio extends AudioCore {
    constructor() { super({ reverb: 0.55 }); this.mood = 'title'; this.near = 9; }
    onInit(ctx) {
        // the hull: two low saws and slow air
        const g = this.hum = ctx.createGain(); g.gain.value = 0.05; const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 130; lp.connect(g); g.connect(this.music);
        for (const f of [41.2, 41.7, 61.9]) { const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; o.connect(lp); o.start(); }
        const n = ctx.createBufferSource(), nf = ctx.createBiquadFilter(), ng = ctx.createGain(); n.buffer = this.makeNoise(4); n.loop = true; nf.type = 'bandpass'; nf.frequency.value = 340; nf.Q.value = 0.6; ng.gain.value = 0.03; n.connect(nf); nf.connect(ng); ng.connect(this.music); n.start();
        this.seq = new Sequencer(this, { bpm: 66, stepsPerBeat: 2, onStep: (s, t) => this.step(s, t) }); this.seq.start();
    }
    step(s, t) {
        const day = this.mood !== 'night', C = (day ? DAY : NIGHT)[Math.floor(s / 16) % 4], i = s % 16, m = this.music;
        const key = (note, vol, dur = 2.2, at = t) => { this.tone({ freq: mtof(note), type: 'triangle', dur, vol, at, bus: m, send: 0.7, att: 0.006 }); this.tone({ freq: mtof(note + 12), type: 'sine', dur: dur * 0.5, vol: vol * 0.3, at, bus: m, send: 0.6, att: 0.004 }); };
        if (i === 0) for (const n of C) this.tone({ freq: mtof(n), type: 'sine', dur: 7, vol: day ? 0.10 : 0.08, at: t, bus: m, send: 0.5, att: 1.6 });
        if (day) { const n = TUNE[i]; if (n) key(n - (Math.floor(s / 16) % 2 ? 3 : 0), 0.13); if (i % 4 === 2) key(C[(i >> 2) % 4] + 12, 0.05, 1.4); }
        else {
            if ((i === 3 || i === 10) && Math.floor(s / 16) % 2 === 0) key(C[3] + (i === 3 ? 12 : 15), 0.09, 3); if (i === 14 && this.near < 4) key(C[0] + 13, 0.08, 3);
            const fast = this.near <= 2, on = fast ? i % 2 === 0 : this.near <= 4 ? i % 4 === 0 : i % 8 === 0; if (on && this.mood === 'night') { const v = fast ? 0.42 : 0.2; this.thump({ freq: 72, to: 38, dur: 0.17, vol: v, at: t, bus: m }); this.thump({ freq: 62, to: 34, dur: 0.17, vol: v * 0.7, at: t + 0.19, bus: m }); }
        }
    }
    setMood(m) { this.mood = m; if (this.hum) this.hum.gain.setTargetAtTime(m === 'night' ? 0.09 : 0.04, this.now, 0.8); }
    tension(G) { this.near = G && G.phase === 'night' && G.th.length ? Math.min(...G.th.map((t) => hops(t.room, 'med'))) : 9; }
    ui(k) { if (k === 'no') this.tone({ freq: 180, to: 130, dur: 0.14, type: 'triangle', vol: 0.2 }); else if (k === 'open') this.tone({ freq: 420, to: 620, dur: 0.09, type: 'sine', vol: 0.14 }); else if (k === 'close') this.tone({ freq: 600, to: 420, dur: 0.09, type: 'sine', vol: 0.12 }); else if (k === 'sel') this.tone({ freq: 880, dur: 0.035, type: 'sine', vol: 0.07 }); else this.tone({ freq: 680, dur: 0.05, type: 'triangle', vol: 0.12 }); }
    blips(n) { for (let i = 0; i < Math.min(3, n); i++) this.tone({ freq: 1500 - this.near * 90, dur: 0.05, type: 'sine', vol: 0.13, delay: i * 0.13, send: 0.4 }); }
    meow(kind = 0) {
        if (!this.running) return; const c = this.ctx, t = c.currentTime + 0.02, o = c.createOscillator(), f = c.createBiquadFilter(), g = c.createGain(), d = kind === 1 ? 0.9 : 0.42; o.type = 'sawtooth'; f.type = 'bandpass'; f.Q.value = 4;
        const p = kind === 1 ? [420, 760, 700, 380] : [520, 840, 780, 610]; o.frequency.setValueAtTime(p[0], t); o.frequency.linearRampToValueAtTime(p[1], t + d * 0.3); o.frequency.linearRampToValueAtTime(p[2], t + d * 0.6); o.frequency.linearRampToValueAtTime(p[3], t + d);
        f.frequency.setValueAtTime(700, t); f.frequency.linearRampToValueAtTime(2100, t + d * 0.4); f.frequency.linearRampToValueAtTime(900, t + d); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.3, t + 0.06); g.gain.exponentialRampToValueAtTime(0.0001, t + d); o.connect(f); f.connect(g); g.connect(this.sfx); const s = c.createGain(); s.gain.value = 0.4; g.connect(s); if (this.verbIn) s.connect(this.verbIn); o.start(t); o.stop(t + d + 0.05);
    }
    purr() { for (let i = 0; i < 26; i++) this.noiseHit({ dur: 0.045, vol: 0.13 * (i % 13 < 6 ? 1 : 0.7), lp: 240, delay: i * 0.05 }); }
    creak() { this.tone({ freq: 95 + Math.random() * 40, to: 60, dur: 0.5, type: 'sawtooth', vol: 0.07, send: 0.8 }); }
    /** One event, as the view shows it. */
    event(e) {
        const N = (o) => this.noiseHit(o), T = (o) => this.tone(o);
        switch (e.type) {
            case 'spawn': T({ freq: 110, to: 52, dur: 1.1, type: 'sawtooth', vol: 0.22, send: 0.9 }); N({ dur: 0.7, vol: 0.18, lp: 500, send: 0.7 }); break;
            case 'move': if (this.free('move', 0.06)) for (let i = 0; i < 3; i++) N({ dur: 0.045, vol: 0.13, bp: 1500 + i * 300, q: 3, delay: i * 0.08, send: 0.3 }); break;
            case 'shove': N({ dur: 0.3, vol: 0.22, lp: 700 }); break;
            case 'claw': for (let i = 0; i < 3; i++) N({ dur: 0.13, vol: 0.24, bp: 2600 - i * 500, q: 5, delay: i * 0.07, send: 0.3 }); T({ freq: 140, to: 80, dur: 0.2, vol: 0.12 }); break;
            case 'break': N({ dur: 0.5, vol: 0.45, lp: 1400, send: 0.6 }); this.thump({ vol: 0.55 }); break;
            case 'attack': this.thump({ freq: 130, to: 30, dur: 0.6, vol: 0.8 }); T({ freq: 700, to: 180, dur: 0.6, type: 'sawtooth', vol: 0.2, send: 0.7 }); T({ freq: 1000, dur: 0.7, type: 'sine', vol: 0.12, delay: 0.25 }); break;
            case 'hurt': T({ freq: 520, to: 170, dur: 0.22, type: 'sawtooth', vol: 0.13, send: 0.4 }); N({ dur: 0.12, vol: 0.2, bp: 900 }); break;
            case 'die': T({ freq: 600, to: 60, dur: 0.9, type: 'sawtooth', vol: 0.2, send: 0.9 }); break;
            case 'eject': case 'cycle': N({ dur: 1.1, vol: 0.5, bp: 700, q: 0.7, send: 0.5 }); T({ freq: 380, to: 60, dur: 0.9, vol: 0.12, type: 'triangle' }); break;
            case 'door': this.thump({ freq: e.shut ? 170 : 110, to: 60, dur: 0.16, vol: 0.4 }); N({ dur: 0.14, vol: 0.2, hp: 1500 }); break;
            case 'sys': ({ steam: () => N({ dur: 0.9, vol: 0.4, hp: 1800, send: 0.3 }), water: () => { N({ dur: 1.0, vol: 0.25, hp: 3000 }); for (let i = 0; i < 6; i++) T({ freq: 900 + Math.random() * 900, dur: 0.05, type: 'sine', vol: 0.06, delay: Math.random() * 0.6 }); }, arc: () => { for (let i = 0; i < 5; i++) N({ dur: 0.05, vol: 0.4, hp: 2500, delay: i * 0.05 }); T({ freq: 100, dur: 0.4, vol: e.wet ? 0.3 : 0.16, type: 'sawtooth' }); }, cryo: () => { N({ dur: 0.8, vol: 0.2, hp: 5000, send: 0.6 }); this.arp([96, 91, 88], { vol: 0.07 }); }, flame: () => N({ dur: 1.0, vol: 0.5, lp: 800, send: 0.4 }), grav: () => T({ freq: 60, to: 240, dur: 0.4, type: 'sine', vol: 0.4 }), airlock: () => { for (let i = 0; i < 3; i++) T({ freq: 740, dur: 0.1, vol: 0.12, delay: i * 0.16 }); } })[e.s]?.(); break;
            case 'shot': N({ dur: 0.12, vol: 0.5, lp: 2600, send: 0.4 }); this.thump({ freq: 200, vol: 0.4, dur: 0.12 }); break;
            case 'lure': [392, 440, 392, 330].forEach((f, i) => T({ freq: f, dur: 0.22, type: 'triangle', vol: 0.12, delay: i * 0.14, send: 0.8 })); break;
            case 'lift': T({ freq: 120, to: 180, dur: 0.5, type: 'sawtooth', vol: 0.09 }); this.thump({ vol: 0.4, delay: 0.42 }); break;
            case 'cat': if (this.free('meow', 6)) this.meow(); break; case 'yowl': this.meow(1); break; case 'catlost': case 'hiss': N({ dur: 0.5, vol: 0.35, hp: 3500 }); break; case 'catfound': this.meow(); this.purr(); break; case 'nap': case 'care': this.purr(); break;
            case 'push': N({ dur: 0.4, vol: 0.25, lp: 400 }); break; case 'drop': this.thump({ freq: 180, vol: 0.8, dur: 0.4, delay: 0.1 }); N({ dur: 0.3, vol: 0.4, lp: 1200, delay: 0.1 }); break;
            case 'bot': T({ freq: 700, to: 1000, dur: 0.12, type: 'square', vol: 0.06 }); T({ freq: 1000, to: 800, dur: 0.12, type: 'square', vol: 0.06, delay: 0.14 }); break; case 'mend': this.arp([76, 81], { vol: 0.1, step: 0.07 }); break; case 'botlost': T({ freq: 900, to: 100, dur: 0.6, type: 'square', vol: 0.1 }); break;
            case 'acid': N({ dur: 0.6, vol: 0.2, bp: 4200, q: 2 }); break; case 'defib': this.thump({ freq: 220, vol: 0.8 }); N({ dur: 0.2, vol: 0.4, hp: 2000 }); break;
            case 'dawn': this.arp([60, 64, 67, 72, 76], { step: 0.16, dur: 1.6, vol: 0.13 }); break; case 'dead': T({ freq: 1000, dur: 3, type: 'sine', vol: 0.14 }); break; case 'buy': this.arp([72, 79], { vol: 0.12 }); break;
        }
    }
}

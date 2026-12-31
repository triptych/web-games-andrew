// Every sound is made here with Web Audio: the rolling ball, bricks, pins and planks, dynamite, and a small house band.

import { AudioCore, Sequencer, mtof } from '../../lib/core/audio.js';

const ROOT = { neon: 45, yard: 43, ice: 48, temple: 41, moon: 40 };
const PROG = [0, 0, 5, 3];                       // bars, in semitones from the root
const BASS = [1, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0, 1, 0, 1, 0, 0];
const LEAD = { neon: [0, 3, 7, 10, 12, 10, 7, 3], yard: [0, 5, 7, 5, 10, 7, 5, 3], ice: [12, 7, 15, 10, 19, 15, 10, 7], temple: [0, 1, 5, 7, 8, 7, 5, 1], moon: [0, 7, 14, 10, 17, 14, 7, 10] };

export class Audio extends AudioCore {
    constructor(o) { super({ ...o, reverb: 0.3 }); this.alley = 'neon'; this.energy = 0.5; }
    onInit(ctx) {
        this.seq = new Sequencer(this, { bpm: 104, onStep: (n, t) => this.beat(n, t) }); this.seq.start();
        const src = this.rollSrc = ctx.createBufferSource(); src.buffer = this.noiseBuf; src.loop = true;
        const f = this.rollF = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 200; f.Q.value = 3;
        const g = this.rollG = ctx.createGain(); g.gain.value = 0; src.connect(f); f.connect(g); g.connect(this.sfx); src.start();
    }
    beat(n, t) {
        const s = n % 16, bar = Math.floor(n / 16), root = ROOT[this.alley] + PROG[bar % 4], bus = this.music, L = LEAD[this.alley];
        if (s % 8 === 0) this.thump({ at: t, bus, vol: 0.5, freq: 120 });
        if (s % 8 === 4) this.noiseHit({ at: t, bus, dur: 0.12, vol: 0.13, hp: 1600 });
        if (s % 2 === 0) this.noiseHit({ at: t, bus, dur: 0.03, vol: s % 4 === 2 ? 0.07 : 0.035, hp: 7000 });
        if (BASS[s]) this.tone({ at: t, bus, freq: mtof(root - 12 + (s === 13 ? 7 : 0)), dur: 0.17, type: 'triangle', vol: 0.34 });
        if (bar % 8 > 1 && s % 2 === 0 && (n * 7 + bar) % 5 < 3) this.tone({ at: t, bus, freq: mtof(root + 24 + L[(s / 2 + bar) % 8]), dur: 0.2, type: 'square', vol: 0.035, send: 0.5 });
        if (s === 0 || s === 6) for (const i of [0, 3, 7]) this.tone({ at: t, bus, freq: mtof(root + 12 + i), dur: 0.32, type: 'sawtooth', vol: 0.02, send: 0.4 });
    }
    setAlley(id) { this.alley = id; }
    /** Called every frame: speed of the ball on the lane, 0 when it is not rolling. */
    roll(speed) {
        if (!this.running || !this.rollG) return;
        this.rollG.gain.setTargetAtTime(speed > 1 ? Math.min(0.5, speed / 60) : 0, this.now, 0.05); this.rollF.frequency.setTargetAtTime(120 + speed * 12, this.now, 0.05);
    }
    ui(k) { this.tone({ freq: k === 'back' ? 520 : 660, to: k === 'back' ? 390 : 880, dur: 0.07, type: 'triangle', vol: 0.14 }); }
    onEvents(G, events) {
        for (const e of events) {
            switch (e.type) {
                case 'pick': this.tone({ freq: 300, to: 480, dur: 0.09, type: 'triangle', vol: 0.18 }); break;
                case 'bowl': this.thump({ freq: 190, to: 60, vol: 0.5 }); this.noiseHit({ dur: 0.25, bp: 700, vol: 0.16 }); if (e.pure) this.arp([79, 86], { step: 0.05, vol: 0.12 }); break;
                case 'bounce': if (this.free('bounce', 0.08)) this.tone({ freq: 240, to: 130, dur: 0.12, type: 'triangle', vol: 0.3 }); break;
                case 'hit': if (this.free('hit', 0.06)) { this.thump({ freq: 170, to: 38, dur: 0.3, vol: 0.75 }); this.noiseHit({ dur: 0.2, lp: 2200, vol: 0.35, send: 0.4 }); } break;
                case 'crack': if (this.free('crack', 0.05)) this.tone({ freq: 1250, to: 830, dur: 0.22, type: 'triangle', vol: 0.2, send: 0.4 }); break;
                case 'break':
                    if (!this.free('break', 0.035)) break;
                    if (e.k === 'p') { this.tone({ freq: 1500, to: 900, dur: 0.08, type: 'triangle', vol: 0.3, send: 0.5 }); this.noiseHit({ dur: 0.05, bp: 2400, vol: 0.3 }); }
                    else if (e.k === '=') this.noiseHit({ dur: 0.16, bp: 900, q: 3, vol: 0.5 });
                    else { this.noiseHit({ dur: 0.13, bp: G && this.alley === 'ice' ? 4200 : 1500 + e.combo * 150, q: 1.2, vol: 0.3 }); this.tone({ freq: mtof(60 + e.combo * 3), dur: 0.12, type: 'triangle', vol: 0.12, send: 0.3 }); }
                    break;
                case 'split': this.arp([72, 79, 84], { step: 0.03, dur: 0.1, vol: 0.14 }); break;
                case 'boom': if (this.free('boom', 0.09)) { this.thump({ freq: 110, to: 24, dur: 0.75, vol: 0.95 }); this.noiseHit({ dur: 0.7, lp: 900, vol: 0.6, send: 0.7 }); } break;
                case 'gutter': this.arp([55, 50, 43], { step: 0.12, dur: 0.2, vol: 0.18 }); break;
                case 'won': this.arp(e.used === 1 ? [60, 64, 67, 72, 76, 79, 84] : [60, 64, 67, 72, 76], { step: 0.09, dur: 0.35, vol: 0.24, delay: 0.1 }); break;
                case 'lost': this.arp([60, 56, 53, 48], { step: 0.2, dur: 0.4, vol: 0.2 }); break;
                case 'gift': this.arp([72, 76, 83], { step: 0.07, vol: 0.18 }); break;
            }
        }
    }
}

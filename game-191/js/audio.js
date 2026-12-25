// Every sound and note, made with Web Audio. Effects answer simulation events, panned and faded by where they happen.
import { AudioCore, Sequencer, mtof } from '../../lib/core/audio.js';

// one song per place: a bass line, a chord loop and how busy it gets when something is hunting you
const SONGS = {
    topside: { bpm: 84, root: 45, bass: [0, null, null, 7, null, 5, null, null, 3, null, null, 10, null, 7, null, null], chords: [[0, 7, 15, 19], [3, 10, 15, 22], [-2, 5, 14, 17], [5, 12, 15, 20]], lead: [24, null, 22, 19, null, 15, null, 17, 19, null, null, 22, null, 19, 15, null], soft: 1 },
    s0: { bpm: 104, root: 40, bass: [0, null, 0, null, null, 0, null, 3, 0, null, 0, null, null, -2, null, null], chords: [[0, 7, 12, 15], [0, 7, 12, 15], [-4, 3, 8, 12], [-2, 5, 10, 14]] },
    s1: { bpm: 112, root: 38, bass: [0, 0, null, 0, null, 0, 1, null, 0, 0, null, 0, null, 6, 5, null], chords: [[0, 6, 12, 15], [0, 7, 12, 13], [1, 8, 13, 17], [-2, 5, 10, 13]] },
    s2: { bpm: 98, root: 42, bass: [0, null, null, 0, null, null, 11, null, 0, null, null, 0, null, 8, null, null], chords: [[0, 7, 14, 15], [0, 8, 12, 19], [-4, 3, 11, 15], [-1, 6, 11, 14]] },
    s3: { bpm: 118, root: 36, bass: [0, null, 0, 1, null, 0, null, 0, 6, null, 0, 1, null, -1, null, 0], chords: [[0, 1, 7, 13], [0, 6, 7, 12], [-2, 4, 5, 10], [-4, 3, 4, 8]] },
};

export class Audio extends AudioCore {
    constructor() { super({ reverb: 0.3 }); this.song = null; this.heat = 0; this.heatT = 0; this.boss = false; this.ear = { x: 0, y: 0 }; }
    onInit(ctx) {
        this.seq = new Sequencer(this, { bpm: 100, stepsPerBeat: 4, onStep: (n, t) => this.step(n, t) }); if (this.song) this.play(this.song, true);
        // the station's hum
        const o = ctx.createOscillator(), o2 = ctx.createOscillator(), f = ctx.createBiquadFilter(), g = this.hum = ctx.createGain(); o.type = 'sawtooth'; o.frequency.value = 41; o2.type = 'sine'; o2.frequency.value = 61.6; f.type = 'lowpass'; f.frequency.value = 130; g.gain.value = 0; o.connect(f); o2.connect(f); f.connect(g); g.connect(this.sfx); o.start(); o2.start(); this.humSet();
    }
    humSet() { if (this.hum) this.hum.gain.setTargetAtTime(this.song && this.song !== 'title' ? (this.song === 'topside' ? 0.03 : 0.07) : 0, this.now, 0.6); }
    play(id, force) { if (this.song === id && !force) return; this.song = id; this.humSet(); if (!this.seq) return; this.seq.stop(); this.seq.step = 0; this.seq.bpm = (SONGS[id] || SONGS.topside).bpm; this.seq.start(); }
    step(n, t) {
        const s = SONGS[this.song] || SONGS.topside, i = n % 16, bar = Math.floor(n / 16), M = this.music, h = this.heat, ch = s.chords[Math.floor(bar / 2) % 4], d = this.seq.stepDur; this.heat += (this.heatT - this.heat) * 0.06; const hot = this.boss ? 1 : h;
        if (i === 0 && bar % 2 === 0) for (const k of ch) { this.tone({ freq: mtof(s.root + 12 + k), dur: d * 34, type: s.soft ? 'triangle' : 'sawtooth', vol: s.soft ? 0.05 : 0.018, att: 0.9, send: 0.7, bus: M, at: t }); }
        const b = s.bass[i]; if (b !== null && (s.soft || hot > 0.12 || i % 8 === 0)) this.tone({ freq: mtof(s.root - (s.soft ? 0 : 0) + b + (Math.floor(bar / 2) % 4 === 2 ? ch[0] : 0)), dur: d * (s.soft ? 3.4 : 1.7), type: s.soft ? 'triangle' : 'square', vol: s.soft ? 0.2 : 0.075 + hot * 0.05, att: 0.008, bus: M, at: t });
        if (s.soft) { const l = s.lead[(i + (bar % 4 === 3 ? 5 : 0)) % 16]; if (l !== null && bar % 4 > 0) this.tone({ freq: mtof(s.root + l + 12 + (bar % 8 > 3 ? 0 : -5)), dur: d * 3, type: 'sine', vol: 0.09, send: 0.6, bus: M, at: t }); if (i % 4 === 2) this.noiseHit({ dur: 0.05, vol: 0.03, hp: 7000, bus: M, at: t }); if (i === 0 || i === 10) this.tone({ freq: 96, to: 44, dur: 0.2, type: 'sine', vol: 0.22, bus: M, at: t }); return; }
        if (hot > 0.25) { if (i % 4 === 0 || (this.boss && i === 14)) this.tone({ freq: 130, to: 40, dur: 0.2, type: 'sine', vol: 0.42, att: 0.003, bus: M, at: t }); if (i % 8 === 4) this.noiseHit({ dur: 0.16, vol: 0.16, bp: 1900, q: 0.6, send: 0.3, bus: M, at: t }); }
        if (hot > 0.5 && i % 2 === 0) this.noiseHit({ dur: 0.035, vol: 0.06, hp: 8000, bus: M, at: t });
        if (hot > 0.55 || this.boss) { const a = [0, 1, 2, 3, 2, 1, 3, 0][(i >> 1) % 8]; if (i % 2 === 0) this.tone({ freq: mtof(s.root + 24 + ch[a]), dur: d * 1.4, type: 'sawtooth', vol: 0.035, send: 0.4, bus: M, at: t }); }
        else if (hot < 0.3 && i % 8 === 6 && (bar * 7 + i) % 5 < 2) this.tone({ freq: mtof(s.root + 36 + ch[(bar + i) % 4]), dur: 1.6, type: 'sine', vol: 0.05, send: 1, bus: M, at: t });
    }
    /** Loudness by distance from Dolly. */
    at(e) { if (e?.x === undefined) return 1; const d = Math.hypot(e.x - this.ear.x, e.y - this.ear.y); return d > 24 ? 0 : 1 / (1 + (d / 8) ** 2); }
    ui(k) { const T = (f, to, d, v = 0.1, ty = 'triangle') => this.tone({ freq: f, to, dur: d, type: ty, vol: v }); if (k === 'click') T(620, 740, 0.05); else if (k === 'open') T(330, 660, 0.1); else if (k === 'close') T(560, 300, 0.09); else if (k === 'no') T(170, 120, 0.16, 0.14, 'square'); else if (k === 'move') T(880, 880, 0.03, 0.05); }
    step1() { if (this.free('foot', 0.12)) { this.tone({ freq: 74, to: 36, dur: 0.13, type: 'sine', vol: 0.34, att: 0.003 }); this.noiseHit({ dur: 0.05, vol: 0.07, bp: 900 + Math.random() * 500, q: 2 }); this.tone({ freq: 210 + Math.random() * 60, to: 150, dur: 0.07, type: 'square', vol: 0.014, delay: 0.05 }); } }
    shoot(k, v) {
        const N = (o) => this.noiseHit(o), T = (o) => this.tone(o);
        if (k === 'autocannon') { if (!this.free('ac', 0.05)) return; N({ dur: 0.07, vol: 0.26 * v, bp: 1300 + Math.random() * 300, q: 0.7 }); T({ freq: 190, to: 60, dur: 0.08, type: 'square', vol: 0.13 * v, att: 0.002 }); }
        else if (k === 'scattergun') { N({ dur: 0.26, vol: 0.55 * v, lp: 2600, send: 0.3 }); T({ freq: 150, to: 38, dur: 0.22, type: 'sine', vol: 0.5 * v, att: 0.002 }); T({ freq: 900, to: 1300, dur: 0.05, type: 'square', vol: 0.03 * v, delay: 0.3 }); }
        else if (k === 'flamer') { if (this.free('fl', 0.09)) N({ dur: 0.2, vol: 0.16 * v, bp: 520 + Math.random() * 260, q: 0.5 }); }
        else if (k === 'pulse') { T({ freq: 1500, to: 320, dur: 0.12, type: 'sawtooth', vol: 0.09 * v, att: 0.002 }); T({ freq: 760, to: 160, dur: 0.14, type: 'square', vol: 0.05 * v, att: 0.002 }); }
        else if (k === 'rail') { T({ freq: 2400, to: 90, dur: 0.4, type: 'sawtooth', vol: 0.18 * v, att: 0.002, send: 0.6 }); N({ dur: 0.4, vol: 0.4 * v, lp: 1500, send: 0.5 }); T({ freq: 110, to: 30, dur: 0.4, type: 'sine', vol: 0.6 * v, att: 0.002 }); }
        else if (k === 'slug') { if (this.free('sl', 0.1)) T({ freq: 240, to: 110, dur: 0.06, type: 'square', vol: 0.07 * v }); }
        else if (this.free('dr', 0.08)) T({ freq: 1100, to: 500, dur: 0.05, type: 'square', vol: 0.035 * v });
    }
    onEvents(G, ev) {
        this.ear = G.m; if (!this.running) return;
        const T = (o) => this.tone(o), N = (o) => this.noiseHit(o);
        for (const e of ev) {
            const v = this.at(e); if (v <= 0.02) continue;
            switch (e.type) {
                case 'shoot': this.shoot(e.k, v); break;
                case 'arc': if (this.free('arc', 0.07)) { N({ dur: 0.13, vol: 0.2, hp: 2400, q: 2 }); T({ freq: 260 + Math.random() * 400, to: 90, dur: 0.12, type: 'sawtooth', vol: 0.09 }); } break;
                case 'rocket': N({ dur: 0.5, vol: 0.3, bp: 700, q: 0.5, send: 0.2 }); T({ freq: 160, to: 420, dur: 0.3, type: 'sawtooth', vol: 0.06 }); break;
                case 'norocket': this.ui('no'); break;
                case 'hit': if (e.src !== 'burn' && this.free('hit', 0.045)) { if (e.block) T({ freq: 1500 + Math.random() * 500, to: 900, dur: 0.05, type: 'triangle', vol: 0.09 * v }); else N({ dur: 0.05, vol: 0.13 * v, bp: 760, q: 1.4 }); if (e.crit) T({ freq: 1250, to: 1700, dur: 0.07, type: 'square', vol: 0.06 }); } break;
                case 'kill': if (this.free('kill', 0.04)) { N({ dur: 0.18, vol: 0.26 * v, lp: 1100, rate: 0.7 }); T({ freq: 420 + Math.random() * 260, to: 70, dur: 0.2 + e.r * 0.1, type: 'sawtooth', vol: 0.07 * v }); } break;
                case 'boom': if (e.src === 'cryo') { N({ dur: 0.5, vol: 0.3 * v, hp: 3000, send: 0.5 }); T({ freq: 1800, to: 500, dur: 0.5, type: 'sine', vol: 0.12 * v, send: 0.5 }); } else if (e.src === 'tracer') { if (this.free('tr', 0.06)) N({ dur: 0.09, vol: 0.14 * v, bp: 600 }); } else if (this.free('boom', 0.05)) { const k = Math.min(1.3, e.r / 2.8); N({ dur: 0.7 * k, vol: 0.62 * v * k, lp: 900, send: 0.5, rate: 0.6 }); T({ freq: 120, to: 26, dur: 0.55 * k, type: 'sine', vol: 0.8 * v, att: 0.003 }); N({ dur: 0.12, vol: 0.35 * v, bp: 1800, q: 0.5 }); } break;
                case 'nestdead': T({ freq: 180, to: 40, dur: 0.9, type: 'sawtooth', vol: 0.2, send: 0.6 }); break;
                case 'bossdead': T({ freq: 240, to: 28, dur: 2.2, type: 'sawtooth', vol: 0.26, send: 0.8 }); this.arp([57, 60, 64, 69, 72, 76], { step: 0.14, dur: 0.7, vol: 0.13, delay: 1.1 }); break;
                case 'fuse': T({ freq: 1500, to: 2600, dur: Math.max(0.08, e.T), type: 'square', vol: 0.05 * v }); break;
                case 'shards': N({ dur: 0.3, vol: 0.28 * v, hp: 3200 }); T({ freq: 2400, to: 1200, dur: 0.22, type: 'sine', vol: 0.08 * v }); break;
                case 'flare': N({ dur: 0.35, vol: 0.22 * v, bp: 700, q: 0.6 }); break;
                case 'backhand': T({ freq: 500, to: 1300, dur: 0.12, type: 'triangle', vol: 0.12 }); break;
                case 'burrow': T({ freq: 900, to: 120, dur: 0.7, type: 'sawtooth', vol: 0.14, send: 0.8 }); N({ dur: 0.5, vol: 0.25, lp: 500 }); break;
                case 'alphadead': T({ freq: 400, to: 40, dur: 1, type: 'sawtooth', vol: 0.18, send: 0.7 }); this.arp([64, 69, 76], { step: 0.09, vol: 0.12, delay: 0.3 }); break;
                case 'holdon': T({ freq: 40, to: 130, dur: 2.4, type: 'sawtooth', vol: 0.16, send: 0.4 }); for (let i = 0; i < 2; i++) T({ freq: 620, to: 420, dur: 0.32, type: 'square', vol: 0.07, delay: 0.6 + i * 0.4, send: 0.4 }); break;
                case 'held': case 'loaded': this.arp([60, 64, 67, 72], { step: 0.09, vol: 0.13 }); N({ dur: 0.6, vol: 0.2, hp: 2500 }); break;
                case 'fuel': N({ dur: 0.12, vol: 0.3, lp: 700 }); T({ freq: e.on ? 140 : 220, to: e.on ? 260 : 90, dur: 0.14, type: 'square', vol: 0.07 }); break;
                case 'spit': T({ freq: 520, to: 160, dur: 0.16, type: 'sawtooth', vol: 0.08 * v }); N({ dur: 0.12, vol: 0.12 * v, bp: 1500 }); break;
                case 'splat': if (this.free('spl', 0.05)) N({ dur: 0.12, vol: 0.12 * v, bp: 1100, q: 2 }); break;
                case 'wind': if (this.free('wind', 0.12)) T({ freq: e.k === 'brute' ? 90 : 340, to: e.k === 'brute' ? 150 : 620, dur: 0.24, type: 'sawtooth', vol: 0.05 * v }); break;
                case 'leap': T({ freq: 300, to: 900, dur: 0.22, type: 'sawtooth', vol: 0.06 * v }); break;
                case 'charge': N({ dur: 0.6, vol: 0.2 * v, lp: 300 }); T({ freq: 70, to: 120, dur: 0.6, type: 'sawtooth', vol: 0.12 * v }); break;
                case 'slam': N({ dur: 0.35, vol: 0.4 * v, lp: 500, send: 0.3 }); T({ freq: 90, to: 28, dur: 0.35, type: 'sine', vol: 0.6 * v, att: 0.003 }); break;
                case 'wake': if (this.free('wake', 0.18)) T({ freq: 700 + Math.random() * 500, to: 300, dur: 0.16, type: 'sawtooth', vol: 0.035 * v, send: 0.6 }); break;
                case 'sing': [0, 7, 13].forEach((k) => T({ freq: mtof(57 + k), dur: 1.4, type: 'sine', vol: 0.1 * v, att: 0.2, send: 1 })); break;
                case 'shell': T({ freq: 180, to: 60, dur: 0.5, type: 'square', vol: 0.12, send: 0.5 }); [0, 6, 11].forEach((k, i) => T({ freq: mtof(52 + k), dur: 2.6, type: 'sine', vol: 0.1, att: 0.3, delay: i * 0.12, send: 1 })); break;
                case 'rage': T({ freq: 70, to: 210, dur: 0.9, type: 'sawtooth', vol: 0.24, send: 0.6 }); break;
                case 'lob': T({ freq: 200, to: 700, dur: 0.5, type: 'sine', vol: 0.08 * v }); break;
                case 'hurt': if (e.hull) { N({ dur: 0.18, vol: 0.4, bp: 480, q: 0.8 }); T({ freq: 200, to: 80, dur: 0.18, type: 'square', vol: 0.13 }); } else if (this.free('sh', 0.06)) T({ freq: 1100, to: 600, dur: 0.12, type: 'sine', vol: 0.14 }); break;
                case 'shieldbreak': T({ freq: 1400, to: 150, dur: 0.4, type: 'sawtooth', vol: 0.12, send: 0.4 }); break;
                case 'heal': this.arp([72, 76, 79], { step: 0.05, dur: 0.16, vol: 0.09 }); break;
                case 'mechdown': T({ freq: 160, to: 24, dur: 2.4, type: 'sawtooth', vol: 0.26, send: 0.8 }); N({ dur: 1.2, vol: 0.5, lp: 700, send: 0.7 }); break;
                case 'saved': this.arp([60, 67, 72, 79], { step: 0.07, vol: 0.16 }); break;
                case 'dash': N({ dur: 0.24, vol: 0.28, bp: 1100, q: 0.5 }); T({ freq: 130, to: 340, dur: 0.18, type: 'sawtooth', vol: 0.07 }); break;
                case 'crush': N({ dur: 0.12, vol: 0.32, lp: 900 }); break;
                case 'lowbat': this.ui('no'); break;
                case 'crate': N({ dur: 0.2, vol: 0.26 * v, bp: 900, q: 0.6 }); T({ freq: 260, to: 90, dur: 0.1, type: 'square', vol: 0.05 * v }); break;
                case 'tank': N({ dur: 0.4, vol: 0.28 * v, hp: 2600 }); [2100, 2700, 3300].forEach((f, i) => T({ freq: f, to: f * 0.8, dur: 0.2, type: 'sine', vol: 0.05 * v, delay: i * 0.03 })); break;
                case 'clang': if (this.free('cl', 0.07)) T({ freq: 900, to: 620, dur: 0.06, type: 'triangle', vol: 0.06 * v }); break;
                case 'wallbreak': N({ dur: 1, vol: 0.6 * v, lp: 700, send: 0.6 }); this.arp([64, 71, 76], { step: 0.09, vol: 0.1, delay: 0.5 }); break;
                case 'door': N({ dur: 0.22, vol: 0.1 * v, bp: e.open ? 1500 : 900, q: 0.8 }); T({ freq: e.open ? 160 : 230, to: e.open ? 250 : 130, dur: 0.18, type: 'sawtooth', vol: 0.03 * v }); break;
                case 'locked': this.ui('no'); break;
                case 'unlock': this.arp([67, 74, 79], { step: 0.07, vol: 0.13 }); break;
                case 'key': this.arp([72, 76, 79, 84], { step: 0.06, vol: 0.13 }); break;
                case 'pickup': { const m = { scrip: 84, ammo: 67, cell: 72, hull: 69, rocket: 64, core: 88, item: 76, power: 79 }[e.k] || 72; if (e.k === 'scrip') { if (this.free('scr', 0.045)) T({ freq: mtof(84 + (this.c = ((this.c || 0) + 1) % 5) * 2), dur: 0.07, type: 'triangle', vol: 0.09 }); } else if (e.k === 'power') { this.arp([67, 72, 76, 79, 84], { step: 0.045, dur: 0.24, type: 'square', vol: 0.07 }); } else this.arp([m, m + 7], { step: 0.06, dur: 0.12, vol: 0.11 }); break; }
                case 'powend': T({ freq: 500, to: 220, dur: 0.24, type: 'triangle', vol: 0.1 }); break;
                case 'chest': this.arp([60, 67, 72, 76], { step: 0.07, vol: 0.13 }); break;
                case 'locker': N({ dur: 0.1, vol: 0.18, bp: 1300 }); break;
                case 'gen': if (e.on) { T({ freq: 50, to: 220, dur: 1.4, type: 'sawtooth', vol: 0.16, send: 0.3 }); this.arp([60, 64, 67, 72], { step: 0.12, vol: 0.12, delay: 0.7 }); } else T({ freq: 40, to: 90, dur: 2.2, type: 'sawtooth', vol: 0.1 }); break;
                case 'alarm': case 'ambush': for (let i = 0; i < 3; i++) { T({ freq: 620, to: 420, dur: 0.32, type: 'square', vol: 0.09, delay: i * 0.4, send: 0.4 }); } break;
                case 'archive': case 'rescued': this.arp([64, 67, 71, 76], { step: 0.1, vol: 0.13 }); break;
                case 'ambushover': this.arp([72, 79], { step: 0.1, vol: 0.12 }); break;
                case 'boss': T({ freq: 55, to: 30, dur: 2, type: 'sawtooth', vol: 0.3, send: 0.8 }); this.boss = true; break;
                case 'cleared': this.arp([60, 64, 67, 72, 76, 79], { step: 0.09, dur: 0.4, vol: 0.14 }); break;
                case 'wave': if (e.pack) T({ freq: 220, to: 330, dur: 0.6, type: 'sawtooth', vol: 0.06, send: 1 }); break;
                case 'use': this.arp([69, 76], { step: 0.05, vol: 0.12 }); break;
                case 'perk': case 'upgraded': case 'bench': this.arp([64, 71, 76, 80], { step: 0.06, vol: 0.12 }); N({ dur: 0.15, vol: 0.12, hp: 3000 }); break;
                case 'bought': T({ freq: 700, to: 1100, dur: 0.08, type: 'triangle', vol: 0.12 }); break;
                case 'sold': this.arp([79, 84], { step: 0.05, dur: 0.1, vol: 0.12 }); break;
                case 'swap': T({ freq: 340, to: 520, dur: 0.07, type: 'square', vol: 0.06 }); N({ dur: 0.05, vol: 0.12, bp: 2000 }); break;
                case 'ach': case 'questdone': this.arp([67, 71, 74, 79, 83], { step: 0.08, dur: 0.35, vol: 0.13 }); break;
                case 'questready': this.arp([74, 79], { step: 0.1, vol: 0.12 }); break;
                case 'won': this.arp([48, 55, 60, 64, 67, 72, 76, 79, 84], { step: 0.16, dur: 1.2, vol: 0.14 }); break;
            }
            if (e.type === 'bossdead' || e.type === 'mechdown' || e.type === 'deck' || e.type === 'topside') this.boss = false;
        }
    }
}

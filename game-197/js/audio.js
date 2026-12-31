// Sound: FM chimes, solenoids and a little two-operator band, all made here, plus a speech chip (the announcer clips).
import { AudioCore, Sequencer, mtof } from '../../lib/core/audio.js';

const MAJ = [0, 2, 4, 7, 9], MIN = [0, 3, 5, 7, 10], LYD = [0, 2, 4, 6, 7, 9, 11], DOR = [0, 2, 3, 5, 7, 9, 10], JP = [0, 2, 3, 7, 8], WHO = [0, 2, 4, 6, 8, 10];
/** bpm, key, scale, chord roots a bar, drum feel, lead voice. */
export const SONGS = {
    title: [84, 60, MAJ, [0, 9, 5, 7], 'soft', 'bell'], sunny: [132, 60, MAJ, [0, 9, 5, 7], 'swing', 'organ'], camp: [104, 57, MAJ, [0, 5, 0, 7], 'walk', 'pluck'], koi: [96, 62, JP, [0, 8, 3, 7], 'soft', 'koto'], rink: [120, 57, DOR, [0, 10, 5, 7], 'disco', 'saw'], snow: [112, 64, MAJ, [0, 7, 9, 5], 'bells', 'bell'],
    deep: [116, 55, DOR, [0, 5, 3, 10], 'disco', 'marimba'], tea: [100, 58, WHO, [0, 3, 6, 1], 'waltz', 'theremin'], moon: [126, 60, LYD, [0, 2, 0, 11], 'electro', 'square'], dragon: [138, 57, MIN, [0, 8, 3, 10], 'march', 'brass'], lucky: [128, 59, MAJ, [0, 5, 9, 7], 'disco', 'saw'],
};
/** Eight bars for each machine, a character a sixteenth: a step of its scale, or a rest. Written, not generated, so each machine has a tune you can hum. */
export const HOOKS = {
    title: '5.......7...9... 7.......5....... 4.......5...7... 5............... 9.......a...9... 7.......5....... 4...5...7...4... 5...............',
    sunny: '7.7.9.7.5...4... 5.5.7.5.4....... 7.7.9.7.a...9... 7.5.4.5.7....... 9.9.a.9.7...5... 7.7.9.7.5...4... 5.4.5.7.9.7.5.4. 5.......5.......',
    camp: '5...4...5...7... 5...4...2....... 4...5...7...9... 7.......5....... 9...7...5...7... 5...4...2...4... 5.4.2.4.5...7... 5...............',
    koi: '9.......8...7... 5.......7....... 9...a...8...7... 5............... c.......a...9... 8...7...5...7... 9..8..7.5...3... 5...............',
    rink: '9..9..9.b.9.7... 9..9..9.7.5..... 9..9..9.b.9.c... b...9...7...9... c..c..c.b.9.7... 9..9..9.b.9.7... 5.7.9.b.c.b.9.7. 9.......9..9....',
    snow: '9...7...5...7... 9...a...9....... 7...5...4...5... 7...9...7....... c...a...9...7... 9...a...c....... a.9.7.5.7...9... a...............',
    deep: '7.7...9.7...5... 7.7...9.b....... 9.9...b.9...7... 5...7...9....... b.b...c.b...9... 7.7...9.7...5... 4.5.7.9.7.5.4.2. 7...............',
    tea: '6...8...7... 6...4...5... 6...8...a... 9........... a...9...8... 7...6...5... 4.5.6.7.8.7. 6...........',
    moon: '7.9.b...9...7... 8.a.c...a....... 7.9.b...e...c... b...9...7....... c...b...9...b... a...8...7....... 7.8.9.b.c.b.9.8. 7.......7.7.....',
    dragon: '7..7..7.9.a..... 9..9..9.7.5..... 7..7..7.9.a...c. a...9...7....... c..c..c.a.9..... a..a..a.9.7..... 5.7.9.a.9.7.5.4. 5..5..5.5.......',
    lucky: '9.7.9.a.c...a... 9.7.5.7.9....... 9.7.9.a.c...e... c...a...9....... e.c.a.c.e...c... a.9.7.9.a....... 7.9.a.9.7.5.4.5. 7..7..7.7.......',
};
/** A second section for each, four bars, higher up. */
export const BRIDGE = {
    sunny: 'c...a...9...7... 9.9.7.5.7....... c...a...9.a.c... e.c.a.9.a.......',
    camp: '7...7.9.a...9... 7...5...4....... 7...7.9.a...c... b.a.9.7.9.......',
    koi: '5.7.8.........7. 5.3.5........... 5.7.8.......a... 9...8...7.......',
    rink: 'e.e...e.c.b...9. 7.7...9.b....... e.e...e.c.e...g. e...c...b.......',
    snow: 'c.c.a...c.c.a... e...c...a....... c.c.a...9.9.7... 5...7...9.......',
    deep: 'c..b..9.7..9..7. 5..7..9.b....... c..b..9.c..e..c. b..9..7.9.......',
    tea: 'c...b...a... 9...8...9... c...e...c... b...a.......',
    moon: 'e...e.g.e...c... b.c.e.....9..... e...e.g.i...g... e.c.b.9.b.......',
    dragon: 'c.c...c.b.a...9. a.a...a.9.7..... c.c...c.e.c...a. 9...a...c.......',
    lucky: 'e...g.e.c...a... c...e.c.a....... e...g.e.c.e.g... i...g...e.......',
    title: 'c.......b...a... 9.......7....... a...9...7...5... 7...............',
};
const TAKES = [...'nice super jackpot saved mission multiball skill'.split(' ').flatMap((k) => [`${k}2`, `${k}3`]), ...'hen bear frog fox yeti octopus ghost mouse dragon cat'.split(' ').flatMap((k) => [`${k}1`, `${k}2`])];
/** The seven-note mode each scale belongs to (whole tone has six), so that chords stay in key. */
const IONIAN = [0, 2, 4, 5, 7, 9, 11], AEOLIAN = [0, 2, 3, 5, 7, 8, 10];
export const modeOf = (sc) => (sc === MAJ ? IONIAN : sc === MIN || sc === JP ? AEOLIAN : sc);
/** A triad on a step of the mode, in semitones above the key note. */
export const triad = (mode, d) => [0, 2, 4].map((k) => mode[(d + k) % mode.length] + 12 * Math.floor((d + k) / mode.length));
/** A chord for each bar, chosen to fit the tune over it: chord notes on the beat count most, notes a semitone off a chord note count against, and so does staying put. */
export function harmony(bars, sc) {
    const mode = modeOf(sc), D = mode.map((_, d) => d).filter((d) => mode.length < 7 || triad(mode, d)[2] - triad(mode, d)[0] === 7); let last = 0, prev = -1; const used = {};
    return bars.map((bar, b) => {
        const notes = []; [...bar].forEach((ch, i) => { if (ch === '.') return; let len = 1; while (i + len < bar.length && bar[i + len] === '.' && len < 6) len++; const k = parseInt(ch, 36); notes.push([sc[k % sc.length], (i % 4 ? 1 : 2) + len * 0.5]); });
        if (!notes.length) return last; let best = last, bs = -1e9;
        for (const d of D) { const T = triad(mode, d).map((x) => x % 12); let v = (d === 0 ? (b === 0 || b === bars.length - 1 ? 4 : 1.6) : d === 3 || d === 4 ? 1.4 : d === 5 ? -0.6 : 0) - (d === last ? 4 : d === prev ? 1.2 : 0) - ((used[d] || 0) / bars.length) * 14; for (const [pc, w] of notes) v += T.includes(pc) ? w : T.some((x) => [1, 11].includes((pc - x + 12) % 12)) ? -w * 1.4 : -w * 0.2; if (v > bs) { bs = v; best = d; } }
        prev = last; used[best] = (used[best] || 0) + 1; return (last = best);
    });
}
/** The whole tune as it is played: twice through with a bridge, and round again. */
export const formOf = (id) => { const m = HOOKS[id].split(' '), b = BRIDGE[id].split(' '); return [...m, ...b, ...m.slice(4), ...b, ...b.slice(0, 2), ...m.slice(6)]; };
/** Three eras of sound: struck bells (1981 to 83), square-wave chips (1984 to 86), FM stabs and drums (1987 on). */
const ERA = {
    bell: { chime: { ratio: 3.5, index: 1.6, dur: 0.55, vol: 0.1, send: 0.35 }, fan: { ratio: 3.5, index: 1.4 } },
    chip: { chime: { type: 'square', ratio: 1, index: 0.25, dur: 0.13, vol: 0.05, slide: 1.02, send: 0.12 }, fan: { type: 'square', ratio: 1, index: 0.2, vol: 0.05 } },
    stab: { chime: { ratio: 1, index: 4.4, dur: 0.26, vol: 0.085, send: 0.42 }, fan: { ratio: 1, index: 3.8 } },
};
/** Each machine's era, and the voice of its bumpers and targets. */
const KIT = {
    title: ['bell', {}], sunny: ['bell', { note: 88, ratio: 2.76, index: 2.2, dur: 0.35 }], camp: ['bell', { note: 62, ratio: 1.6, index: 5, dur: 0.09, vol: 0.18 }], koi: ['bell', { note: 74, ratio: 3.01, index: 3.4, dur: 0.5, send: 0.4 }],
    rink: ['chip', { type: 'square', note: 70, ratio: 1, index: 0.5, dur: 0.16, slide: 2.6, vol: 0.06 }], snow: ['chip', { note: 98, ratio: 5.4, index: 1.4, dur: 0.4, send: 0.5 }], deep: ['chip', { note: 58, ratio: 0.5, index: 2.4, dur: 0.18, slide: 2.4 }],
    tea: ['stab', { note: 69, ratio: 1.005, index: 1, dur: 0.4, slide: 0.75, send: 0.6 }], moon: ['stab', { note: 93, ratio: 1.01, index: 8, dur: 0.22, slide: 0.12 }], dragon: ['stab', { note: 57, ratio: 2.83, index: 8, dur: 0.3, vol: 0.15 }], lucky: ['stab', { note: 91, ratio: 2.8, index: 1.6, dur: 0.5, send: 0.4 }],
};
/** The animatronics' own voices and three ball sounds (made with fal). */
const SFX = 'hen bear frog fox yeti octopus ghost mouse dragon cat roll plunge ramp flipper popper reset knock drain kick clack'.split(' ');
const CALLS = 'nice super jackpot superjackpot multiball skill extraball saved again tilt wizard mission lastcall cleared match over sunny camp koi rink snow deep tea moon dragon lucky'.split(' ');

export class Audio extends AudioCore {
    constructor() { super({ reverb: 0.22 }); this.voiceVol = 0.8; this.clips = {}; this.fxb = {}; this.balls = 0; this.heat = 0; this.song = 'sunny'; this.duck = 1; this.sayT = 0; this.land = 0; }
    onInit(ctx) {
        this.voice = ctx.createGain(); this.voice.gain.value = this.voiceVol; this.voice.connect(this.master);
        this.seq = new Sequencer(this, { bpm: 120, stepsPerBeat: 4, onStep: (n, t) => this.beat(n, t) }); if (this.want) this.play(this.want);
        // a few at a time: eighty at once would hold up the pictures of the machine being started
        const jobs = [...SFX.map((k) => ['sfx', k, this.fxb]), ...CALLS.concat(TAKES).map((k) => ['voice', k, this.clips])], next = () => { const j = jobs.shift(); if (!j) return; const [dir, k, to] = j; fetch(`audio/${dir}/${k}.mp3`, { priority: 'low' }).then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(r.status))).then((b) => ctx.decodeAudioData(b)).then((b) => { to[k] = b; if (k === 'roll') this.rollOn(); }).catch(() => {}).finally(next); }; next(); next(); next();
    }
    setAll(s) { this.setVolumes(s.sfx, s.music); this.voiceVol = s.voice; if (this.voice) this.voice.gain.setTargetAtTime(s.voice, this.ctx.currentTime, 0.02); }
    /** The speech chip: one line at a time, louder calls cut in over quieter ones. */
    /** Never the same take twice running. */
    take(k) { const L = [k, `${k}2`, `${k}3`].filter((q) => this.clips[q]); if (L.length < 2) return k; const M = L.filter((q) => q !== this.last?.[k]), q = M[Math.floor(Math.random() * M.length)]; (this.last ||= {})[k] = q; return q; }
    /** The toy says one of its two lines. */
    toyLine() { if (this.toyKind) this.say(`${this.toyKind}${(this.lineN = 3 - (this.lineN || 2))}`, 7); }
    say(k, pri = 1) { const b = this.clips[this.take(k)]; if (!this.running || !b || !this.voiceVol) return; if (this.now < this.sayT && pri <= this.sayP) return; try { this.sayS?.stop(); } catch { /* already over */ } const s = this.sayS = this.ctx.createBufferSource(); s.buffer = b; s.connect(this.voice); s.start(); this.sayT = this.now + b.duration; this.sayP = pri; if (pri >= 4) { const g = (this.out || this.sfx).gain, v = this.sfxVol ?? 0.8; g?.setTargetAtTime?.(v * 0.55, this.now, 0.03); g?.setTargetAtTime?.(v, this.now + b.duration * 0.9, 0.12); } this.music.gain.setTargetAtTime(this.musicVol * 0.2, this.now, 0.03); this.music.gain.setTargetAtTime(this.musicVol * 0.5, this.now + b.duration, 0.15); }

    clip(k, vol = 0.7, rate = 1) { const b = this.fxb[k]; if (!this.running || !b) return false; const s = this.ctx.createBufferSource(), g = this.ctx.createGain(); s.buffer = b; s.playbackRate.value = rate; g.gain.value = vol; s.connect(g); g.connect(this.sfx); s.start(); return true; }
    /** The toy speaks. */
    toyVoice(vol = 0.75) { if (this.toyKind && this.free('toyvoice', 0.35)) this.clip(this.toyKind, vol, 0.96 + Math.random() * 0.08); }
    /** The rolling ball: a loop whose loudness and pitch follow its speed. */
    rollOn() { const c = this.ctx, s = c.createBufferSource(), g = (this.rollG = c.createGain()); this.rollS = s; s.buffer = this.fxb.roll; s.loop = true; g.gain.value = 0; s.connect(g); if (c.createStereoPanner) { this.rollP = c.createStereoPanner(); g.connect(this.rollP); this.rollP.connect(this.sfx); } else g.connect(this.sfx); s.start(); }
    roll(speed, n = 1, x = 0) { this.balls = n; if (!this.rollG) return; const t = this.now; this.rollP?.pan.setTargetAtTime(Math.max(-0.65, Math.min(0.65, x * 0.65)), t, 0.06); this.rollG.gain.setTargetAtTime(speed ? Math.min(0.5, 0.05 + speed * 0.035) : 0, t, 0.05); this.rollS.playbackRate.setTargetAtTime(0.7 + Math.min(16, speed) * 0.055, t, 0.08); }
    /** Two-operator FM: the sound of every machine from 1984 on. */
    fm({ note = 60, freq, ratio = 2, index = 3, dur = 0.3, vol = 0.12, att = 0.004, dec = 0.5, wide = 0, vib = 0, at = null, delay = 0, bus = null, send = 0, type = 'sine', slide = 0 } = {}) {
        if (!this.running) return; const c = this.ctx, t = at ?? c.currentTime + delay, f = freq ?? mtof(note), o = c.createOscillator(), m = c.createOscillator(), mg = c.createGain(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, f * slide), t + dur); m.frequency.value = f * ratio; mg.gain.setValueAtTime(f * index, t); mg.gain.exponentialRampToValueAtTime(Math.max(0.01, f * index * 0.02), t + dur * dec); m.connect(mg); mg.connect(o.frequency); if (vib && dur > 0.2) { const l = c.createOscillator(), lg = c.createGain(); l.frequency.value = 5.6; lg.gain.setValueAtTime(0, t); lg.gain.setValueAtTime(0, t + dur * 0.35); lg.gain.linearRampToValueAtTime(vib, t + dur * 0.8); l.connect(lg); lg.connect(o.detune); l.start(t); l.stop(t + dur + 0.03); } if (wide) { o.detune.value = -wide; const o2 = c.createOscillator(), g2 = c.createGain(), pan = c.createStereoPanner?.(); o2.type = 'triangle'; o2.frequency.value = f; o2.detune.value = wide; g2.gain.setValueAtTime(0.0001, t); g2.gain.linearRampToValueAtTime(vol * 0.45, t + att * 2); g2.gain.exponentialRampToValueAtTime(0.0001, t + dur * 0.9); o2.connect(g2); if (pan) { pan.pan.value = 0.45; g2.connect(pan); pan.connect(bus || this.sfx); } else g2.connect(bus || this.sfx); o2.start(t); o2.stop(t + dur + 0.03); }
        g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + att); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); o.connect(g); g.connect(bus || this.sfx); if (send && this.verbIn) { const s = c.createGain(); s.gain.value = send; g.connect(s); s.connect(this.verbIn); } o.start(t); m.start(t); o.stop(t + dur + 0.03); m.stop(t + dur + 0.03);
    }
    scale(n) { const [, root, sc] = SONGS[this.song]; return root + sc[((n % sc.length) + sc.length) % sc.length] + 12 * Math.floor(n / sc.length); }
    /** Chimes share a budget: past ten in a quarter of a second the rest are let go, and each after the fourth is quieter. */
    chime(n, o = {}) { const t = this.now || 0; if (t > (this.chT || 0) + 0.25) { this.chT = t; this.chN = 0; } this.chN = (this.chN || 0) + 1; if (this.chN > 10) return; const q = this.chN > 4 ? 0.62 : 1; if (o.vol) o = { ...o, vol: o.vol * q }; this.fm({ note: this.scale(n) + 12, ...ERA[KIT[this.song][0]].chime, ...o }); }
    /** A coil firing: the knock you feel through the cabinet. */
    /** This machine's own voice. */
    own(o = {}) { const v = KIT[this.song][1]; this.fm({ vol: 0.12, ...v, note: (v.note || 80) + (o.up || 0), ...(o.delay ? { delay: o.delay } : {}) }); }
    coil(v = 1, f = 95) { const era = KIT[this.song][0]; if (era === 'chip') this.tone({ freq: f * 5, to: f * 1.4, dur: 0.05, type: 'square', vol: 0.05 * v }); else if (era === 'stab') this.noiseHit({ dur: 0.09, vol: 0.14 * v, hp: 1400, send: 0.25 }); this.thump({ freq: f * 1.7, to: f * 0.45, dur: 0.075, vol: 0.42 * v }); this.noiseHit({ dur: 0.03, vol: 0.2 * v, lp: 2600, hp: 300 }); }
    knock() { if (this.clip('knock', 1)) return; this.thump({ freq: 420, to: 90, dur: 0.09, vol: 0.75 }); this.noiseHit({ dur: 0.05, vol: 0.5, bp: 1300, q: 0.8, send: 0.4 }); }
    ui(k) { if (k === 'no') { this.fm({ note: 45, ratio: 1.4, index: 5, dur: 0.14, vol: 0.12 }); return; } if (k === 'coin') { [0, 0.07].forEach((d, i) => this.fm({ note: 88 + i * 5, ratio: 2.8, index: 1.2, dur: 0.35, vol: 0.1, delay: d, send: 0.3 })); this.noiseHit({ dur: 0.05, vol: 0.12, hp: 4000 }); return; } this.fm({ note: k === 'close' ? 67 : k === 'pick' ? 76 : 72, ratio: 2, index: 2, dur: 0.09, vol: 0.1 }); }
    /** The plunger's spring, tighter the further it is pulled. */
    creak(p) { this.noiseHit({ dur: 0.035, vol: 0.05 + p * 0.07, bp: 500 + p * 1900, q: 7 }); this.tone({ freq: 90 + p * 210, to: 80 + p * 230, dur: 0.045, type: 'triangle', vol: 0.05 }); }
    tick() { if (this.free('land', 0.022)) this.noiseHit({ dur: 0.02, vol: 0.05, bp: 1800 + Math.random() * 1500, q: 3 }); }

    /** Every sound comes from where it happens: seven fixed places across the cabinet, and the event picks one. */
    place(e) { const c = (i) => (i % 7 + 0.5) / 3.5 - 1; const T = e.type; return T === 'flip' ? (e.s === 'l' ? -0.75 : 0.75) : T === 'sling' ? (e.s ? 0.8 : -0.8) : T === 'ramp' ? (e.s || 0) * 0.8 : T === 'launch' || T === 'lit' ? 0.9 : T === 'clear' && e.gone?.length ? e.gone.reduce((a, g) => a + c(g.i), 0) / e.gone.length : e.x !== undefined ? e.x / 3.5 - 1 : e.i !== undefined && ['bumper', 'target', 'sink', 'kickout', 'coil', 'spin', 'magnet', 'pierce', 'marked', 'crack'].includes(T) ? c(e.i) : 0; }
    event(e, G) {
        const p = this.running && this.ctx.createStereoPanner ? this.place(e) : 0, k = Math.round(p * 3) + 3; if (k === 3 || this.out) { this.ring(e, G); return; }
        if (!this.pans) this.pans = Array.from({ length: 7 }, (_, i) => { const n = this.ctx.createStereoPanner(); n.pan.value = (i - 3) * 0.21; n.connect(this.sfx); return n; });
        this.out = this.sfx; this.sfx = this.pans[k]; try { this.ring(e, G); } finally { this.sfx = this.out; this.out = null; }
    }
    ring(e, G) {
        const T = e.type; if (T === 'swap') { this.fm({ note: 64, ratio: 1, index: 1.4, dur: 0.1, vol: 0.09, slide: 1.4 }); this.noiseHit({ dur: 0.05, vol: 0.05, bp: 2400 }); } else if (T === 'noswap') { this.fm({ note: 55, ratio: 1.5, index: 2, dur: 0.12, vol: 0.1, slide: 0.7 }); }
        else if (T === 'clear') {
            const live = e.live, n = live ? 2 + (this.hitN = (this.hitN || 0) + 1) % 10 : Math.min(14, (e.chain - 1) * 2); if (live) { if (this.free('hit', 0.03)) { this.chime(n, { dur: 0.3, vol: 0.09 }); this.coil(0.25, 170); } } else { [0, 2, 4].forEach((k, i) => this.chime(n + k, { delay: i * 0.045 })); if (e.gone.length > 5) this.chime(n + 7, { delay: 0.14 }); this.coil(0.35 + e.chain * 0.05, 120); }
            for (const s of e.shots) if (this.free('shot' + s.sp, 0.05)) { if (s.sp === 'h' || s.sp === 'v') { this.fm({ note: 84, ratio: 1.01, index: 6, dur: 0.3, vol: 0.11, slide: 0.18, delay: s.d }); this.noiseHit({ dur: 0.22, vol: 0.12, bp: 2600, delay: s.d }); } else if (s.sp === 'bump' || s.sp === 'big') { this.thump({ freq: 170, to: 34, dur: 0.4, vol: 0.7, delay: s.d }); this.fm({ note: 40, ratio: 1.41, index: 9, dur: 0.4, vol: 0.16, delay: s.d, send: 0.3 }); } else if (s.sp === 'silver' || s.sp === 'all') for (let i = 0; i < 9; i++) this.fm({ note: this.scale(i * 2) + 12, ratio: 7, index: 2, dur: 0.25, vol: 0.07, delay: s.d + i * 0.035, send: 0.5 }); else if (s.sp === 'slap') this.thump({ freq: 260 - (s.i % 5) * 34, to: 70, dur: 0.16, vol: 0.4, delay: s.d }); else if (s.sp === 'tongue') this.fm({ note: 60 + (s.i % 7) * 2, ratio: 0.5, index: 4, dur: 0.09, vol: 0.09, slide: 2, delay: s.d }); else this.noiseHit({ dur: 0.8, vol: 0.25, lp: s.sp === 'fire' ? 1100 : 3000, delay: s.d }); }
            if (e.made.length) [0, 1, 2, 3].forEach((i) => this.fm({ note: this.scale(5 + i * 2) + 12, ratio: 2, index: 2.4, dur: 0.2, vol: 0.08, delay: 0.16 + i * 0.04 })); if (e.cracked.length) this.noiseHit({ dur: 0.12, vol: 0.18, hp: 4200, send: 0.3 });
        } else if (T === 'bumper') { if (!this.free('bumper', 0.04)) return; if (!this.clip('popper', 0.85, 0.94 + Math.random() * 0.12)) this.coil(1, 105); this.own({ up: [0, 4, 7][Math.floor(Math.random() * 3)] }); if (e.pop) this.fm({ note: 91, ratio: 3.5, index: 2, dur: 0.6, vol: 0.12, send: 0.5 }); }
        else if (T === 'target') { if (!this.clip('clack', 0.8, 0.95 + Math.random() * 0.1)) this.coil(0.5, 190); this.noiseHit({ dur: 0.045, vol: 0.25, bp: 900, q: 2 }); this.own({ up: -5 }); } else if (T === 'bank') { this.fan([0, 2, 4, 7, 4, 7], 0.07); this.knock(); }
        else if (T === 'sink') { this.noiseHit({ dur: 0.18, vol: 0.12, bp: 700 }); this.fm({ note: 48, ratio: 2, index: 3, dur: 0.3, vol: 0.14, slide: 0.6 }); } else if (T === 'kickout') { this.coil(1.2, 80); this.fan([0, 4, 7, 9, 11, 14], 0.05); if (e.award === 'swaps') this.say('extraball', 2); }
        else if (T === 'coil') this.fm({ note: 50 + e.n * 7, ratio: 1.01, index: 4, dur: 0.22, vol: 0.12 }); else if (T === 'magnet') { this.fm({ freq: 55, ratio: 2.01, index: 14, dur: 0.8, vol: 0.2, slide: 3 }); this.noiseHit({ dur: 0.5, vol: 0.15, bp: 3400, q: 4 }); }
        else if (T === 'spin') { for (let i = 0; i < Math.min(8, 3 + e.n); i++) { const d = i * (0.028 + i * 0.008); this.noiseHit({ dur: 0.016, vol: 0.13, bp: 2700, q: 5, delay: d }); this.fm({ note: 74 + (i % 2) * 5, ratio: 1, index: 3, dur: 0.035, vol: 0.05, delay: d }); } }
        else if (T === 'turn') { this.fm({ freq: 200, ratio: 0.5, index: 9, dur: 0.12, vol: 0.13, slide: 3 }); this.fm({ freq: 600, ratio: 0.5, index: 9, dur: 0.14, vol: 0.12, slide: 0.3, delay: 0.12 }); } else if (T === 'morph') e.list.forEach((l, i) => this.chime(i * 2 + 3, { delay: i * 0.05, dur: 0.25, ratio: 5 }));
        else if (T === 'call') { this.fan([[0, 4, 7], [0, 4, 7, 9], [0, 4, 7, 11, 14], [0, 4, 7, 11, 14, 11, 14, 18], [0, 2, 4, 7, 9, 11, 14, 16, 18, 21]][e.tier - 1], 0.075 - e.tier * 0.005); if (e.tier >= 4 || (e.tier === 3 && this.free('bigcall', 8)) || (e.tier === 2 && this.free('call2', 25))) this.say(e.say, 1 + e.tier); if (e.tier >= 3) this.knock(); }
        else if (T === 'lit') { [0, 0.12, 0.24].forEach((d) => this.fm({ note: 86, ratio: 2, index: 3, dur: 0.09, vol: 0.12, delay: d })); } else if (T === 'letters') { this.fan([0, 2, 4, 5, 7, 9, 11, 14], 0.06); this.knock(); } else if (T === 'egg') { this.fan([7, 9, 11, 14], 0.09); }
        else if (T === 'shuffle') { for (let i = 0; i < 9; i++) this.noiseHit({ dur: 0.03, vol: 0.09, bp: 900 + Math.random() * 2000, q: 3, delay: i * 0.035 }); } else if (T === 'nudge') { this.thump({ freq: 90, to: 38, dur: 0.18, vol: 0.6 }); this.noiseHit({ dur: 0.2, vol: 0.15, bp: 500 }); [0, 0.13].forEach((d) => this.fm({ note: 50, ratio: 1.41, index: 5, dur: 0.1, vol: 0.12, delay: 0.1 + d })); }
        else if (T === 'tilt') { this.say('tilt', 9); this.fm({ freq: 400, ratio: 1.01, index: 6, dur: 1.4, vol: 0.2, slide: 0.06 }); this.quiet = this.now + 1.9; } else if (T === 'toy') { this.toyVoice(0.8); setTimeout(() => this.toyLine(), 420); this.fan([0, 4, 7, 11, 14, 18, 14, 18, 21], 0.06); this.knock(); }
        else if (T === 'launch') { this.coil(1.2, 70); if (!this.clip('plunge', 0.9)) this.noiseHit({ dur: 0.5, vol: 0.2, bp: 1500 }); this.fm({ freq: 120, ratio: 1.01, index: 5, dur: 0.7, vol: 0.08, slide: 9 }); if (e.n > 1) this.say('multiball', 5); } else if (T === 'skill') { this.say('skill', 4); this.fan([0, 7, 14, 21], 0.05); }
        else if (T === 'pierce') { if (this.free('pierce', 0.02)) this.chime(e.n * 2, { dur: 0.35, vol: 0.13 + e.n * 0.008 }); } else if (T === 'power') { this.clip('kick', 0.9, 0.8); this.fan([0, 4, 7, 12, 16], 0.035); } else if (T === 'ready') { [0, 4, 7, 12].forEach((q, i) => this.fm({ note: this.scale(q) + 12, ratio: 3.5, index: 1.4, dur: 0.6, vol: 0.09, delay: i * 0.11, send: 0.5 })); this.toyVoice(0.6); } else if (T === 'party') { this.wild = 15; this.fan([0, 4, 7, 11, 12, 16, 19, 24], 0.06); this.knock(); } else if (T === 'partyover') this.wild = 0;
        else if (T === 'flip') { if (!this.clip('flipper', e.hot ? 0.35 : 0.7, (e.hot ? 0.75 : 1) * (0.96 + Math.random() * 0.08))) this.coil(0.6, 130); } else if (T === 'refill') { for (let i = 0; i < 8; i++) this.noiseHit({ dur: 0.02, vol: 0.09, bp: 1200 + i * 200, q: 3, delay: i * 0.03 }); this.fan([0, 2, 4, 7], 0.04); } else if (T === 'cascade') { [0, 2, 4].forEach((k, i) => this.chime(e.n * 2 + k, { delay: i * 0.04 })); this.coil(0.5, 120); } else if (T === 'clean') this.fm({ note: 96, ratio: 3.5, index: 1, dur: 0.12, vol: 0.05 }); else if (T === 'toast') { this.coil(1, 140); this.own({ up: e.n % 5 * 2 }); } else if (T === 'hole') { this.noiseHit({ dur: 0.2, vol: 0.14, bp: 600 }); this.fan([0, 4, 7, 11, 14], 0.07); } else if (T === 'kick') this.coil(1.3, 75); else if (T === 'post') { this.coil(0.8, 200); this.own(); } else if (T === 'captive') { this.noiseHit({ dur: 0.03, vol: 0.4, bp: 3200, q: 3 }); this.own({ up: (e.n % 3) * 4 }); } else if (T === 'combo') { if (e.kind === 'all') for (let i = 0; i < 12; i++) this.chime(i, { delay: i * 0.05 }); else this.fan([0, 7, 12], 0.05); } else if (T === 'toyhit') { this.coil(0.8, 90); this.toyVoice(0.8); } else if (T === 'ramp') { if (!this.clip('ramp', 0.7)) this.noiseHit({ dur: 0.5, vol: 0.15, bp: 2600 }); } else if (T === 'reset') this.clip('reset', 0.7); else if (T === 'sling') { if (!this.clip('kick', 0.75, 0.96 + Math.random() * 0.08)) this.coil(0.9, 150); this.fm({ freq: 900, ratio: 1.5, index: 5, dur: 0.07, vol: 0.09, slide: 0.4 }); } else if (T === 'lane') this.chime(e.c + 2, { ratio: 7, dur: 0.4 }); else if (T === 'lanes') this.fan([0, 2, 4, 5, 7, 9, 11], 0.05); else if (T === 'shot') { if (e.lit) { this.fan([0, 4, 7, 9 + e.n], 0.055); this.knock(); } else this.chime(4); } else if (T === 'disco') this.fan([7, 11, 14], 0.03); else if (T === 'trick') { if (e.k === 'cups') this.fm({ freq: 300, ratio: 2, index: 6, dur: 0.25, vol: 0.12, slide: 3 }); else this.fan([0, 7, 11, 14], 0.045); } else if (T === 'spit') { this.coil(1.2, 80); this.fm({ freq: 180, ratio: 0.5, index: 5, dur: 0.2, vol: 0.16, slide: 4 }); } else if (T === 'addball') { this.clip('plunge', 0.8); this.say('multiball', 5); } else if (T === 'tired') this.fm({ note: 50, ratio: 1.5, index: 4, dur: 0.7, vol: 0.14, slide: 0.6 }); else if (T === 'eggdown') this.chime(6, { ratio: 2 }); else if (T === 'saved') { this.say('saved', 5); this.fan([4, 7, 11], 0.08); } else if (T === 'out') { this.clip('drain', 0.9); this.fm({ freq: 420, ratio: 0.5, index: 3, dur: 0.6, vol: 0.12, slide: 0.2 }); }
        else if (T === 'belt') this.noiseHit({ dur: 0.24, vol: 0.07, bp: 600 }); else if (T === 'freeze') this.fm({ note: 96, ratio: 3.5, index: 1, dur: 0.5, vol: 0.05, send: 0.5 }); else if (T === 'mission') { this.fan([0, 0, 4, 7, 4, 7, 11, 14, 11, 14, 18], 0.075); this.knock(); setTimeout(() => this.knock(), 160); this.say('mission', 6); }
        else if (T === 'lastcall') this.say('lastcall', 7); else if (T === 'won') { this.fan([0, 4, 7, 11, 14, 11, 14, 18, 21, 18, 21, 25], 0.08); [0, 180, 360].forEach((d) => setTimeout(() => this.knock(), d)); setTimeout(() => this.say('cleared', 8), 500); this.tally(e.pts); } else if (T === 'ballend') { this.tally(e.pts); if (e.again) this.say('again', 5); }
        else if (T === 'ballup') { this.coil(1, 75); this.noiseHit({ dur: 0.3, vol: 0.1, bp: 500 }); } else if (T === 'lost') { [7, 5, 4, 0, -3].forEach((n, i) => this.fm({ note: this.scale(n), ratio: 2, index: 2.5, dur: 0.4, vol: 0.12, delay: i * 0.16 })); this.say('over', 6); } void G;
    }
    /** The last three swaps: a heart under the band. */
    beatHeart() { if (this.free('heart', 0.4)) [0, 0.17].forEach((d) => this.thump({ freq: 78, to: 40, dur: 0.12, vol: d ? 0.3 : 0.42, delay: d })); }
    /** Score reels: a tick a step, faster and higher the more there is to count. */
    tally(pts) { const n = Math.min(22, 6 + Math.floor(pts / 4000)); for (let i = 0; i < n; i++) { this.noiseHit({ dur: 0.015, vol: 0.12, bp: 2200, q: 4, delay: i * 0.055 }); this.fm({ note: 64 + i, ratio: 1, index: 3, dur: 0.045, vol: 0.07, delay: i * 0.055 }); } }
    fan(L, step = 0.08) { L.forEach((n, i) => { this.fm({ note: this.scale(n) + 12, dur: step * 2.6, vol: 0.1, delay: i * step, send: 0.2, ...ERA[KIT[this.song][0]].fan }); if (i % 2 === 0) this.fm({ note: this.scale(n), ratio: 2, index: 2, dur: step * 2, vol: 0.06, delay: i * step }); }); }

    // ------------------------------------------------------------------ music: a small band per machine that plays harder as the machine heats up
    play(id, kind) { this.want = id; if (kind) this.toyKind = kind; if (!this.ctx) return; this.song = id; this.seq.bpm = SONGS[id][0]; this.form = formOf(id); this.chords = harmony(this.form, SONGS[id][2]); this.arpP = Array.from({ length: 8 }, (_, i) => [0, 2, 4, 2, 3, 1, 4, 2][(i + id.length) % 8]); if (!this.seq.playing) this.seq.start(); }
    stop() { this.want = null; this.seq?.stop(); }
    beat(n, t) {
        if (this.song === 'title') { if (n % 48 === 0) this.noiseHit({ dur: 6, vol: 0.05, lp: 420, bus: this.music, at: t }); if (n % 16 === 5 && Math.random() < 0.45) { const a = Math.floor(Math.random() * 6); [0, 2, 4].forEach((k, i) => this.fm({ note: 84 + a + k * 2, ratio: 3.5, index: 1.4, dur: 0.5, vol: 0.012, send: 0.8, bus: this.music, at: t + i * 0.07 })); } if (n % 32 === 21 && Math.random() < 0.5) this.thump({ freq: 150, to: 50, dur: 0.07, vol: 0.05, bus: this.music, at: t }); }
        if (this.musicVol <= 0 || t < (this.quiet || 0)) return; const [, root, sc, , feel, lead] = SONGS[this.song], bus = this.music, long = feel === 'waltz' ? 12 : 16, i = n % long, bar = Math.floor(n / long), mode = modeOf(sc), tri = triad(mode, this.chords[bar % this.chords.length]), fifth = tri[2] - tri[0], h = this.heat, r = root + tri[0], F = (o) => this.fm({ bus, at: t, ...o }), K = (v = 0.5) => this.thump({ freq: 130, to: 42, dur: 0.16, vol: v, bus, at: t }), S = (v = 0.18) => { const era = KIT[this.song][0]; if (era === 'stab') { this.noiseHit({ dur: 0.16, vol: v * 1.1, hp: 900, bus, at: t, send: 0.55 }); this.noiseHit({ dur: 0.05, vol: v * 0.7, bp: 2200, q: 0.8, bus, at: t + 0.012 }); } else for (const d of era === 'chip' ? [0] : [0, 0.011, 0.024]) this.noiseHit({ dur: d === 0.024 ? 0.13 : 0.05, vol: v * (d === 0.024 ? 1 : 0.6), bp: 1700, q: 0.7, bus, at: t + d, send: d === 0.024 ? 0.25 : 0 }); this.noiseHit({ dur: 0.1, vol: v * 0.5, hp: 1500, bus, at: t }); this.tone({ freq: 200, to: 120, dur: 0.07, type: 'triangle', vol: v, bus, at: t }); }, Hh = (v = 0.07, d = 0.03) => this.noiseHit({ dur: d, vol: v, hp: 7500, bus, at: t }), low = r - 24 + (r - 24 > 40 ? -12 : 0), B = (o = 0, d = 0.2) => F({ note: low + o + 12, ratio: 1, index: 2.6, dur: d, vol: 0.27 });
        const w = i; this.seq.bpm = SONGS[this.song][0] * (this.wild > 0 ? 1.12 : this.balls > 1 ? 1.08 : this.balls ? 1.04 : 1); if (!this.balls) this.wild = 0; // a fill at the end of every eighth bar
        if (bar % 8 === 7 && i >= long - 4 && feel !== 'soft') { this.thump({ freq: [260, 220, 180, 140][i - long + 4], to: 60, dur: 0.14, vol: 0.3, bus, at: t }); if (i === long - 1) Hh(0.14, 0.2); }
        // multiball has its own pattern on the same chords: a galloping bass, stabs off the beat and a run that climbs with the bar
        if (this.balls > 1 || this.wild > 0) {
            if (i % 4 !== 1) B([0, 0, 12, fifth, 0, 0, 12, 7][(i >> 1) % 8] === 7 ? fifth : [0, 0, 12, fifth, 0, 0, 12, fifth][(i >> 1) % 8], 0.09); if (i % 4 === 0) K(0.5); if (i % 8 === 4) S(0.17); if (i % 2) Hh(0.08, 0.025);
            if ([3, 6, 11, 14].includes(i)) for (const c of tri) F({ note: root + c, ratio: 1, index: 3.2, dur: 0.1, vol: 0.06, wide: 9, send: 0.2 });
            F({ note: root + tri[i % 3] + 12 * (1 + Math.floor(i / 6)), ratio: 2, index: 1.6, dur: 0.09, vol: 0.03 }); if (this.wild > 0 && i === 0) F({ note: root + tri[0] + 24, ratio: 3.5, index: 1.4, dur: 0.9, vol: 0.06, send: 0.6 }); return;
        }
        if (feel === 'disco' || feel === 'electro') { if (i % 4 === 0) K(); if (i % 8 === 4) S(); if (i % 4 === 2) Hh(0.12, 0.08); else if (h > 1) Hh(0.05); if (feel === 'disco' ? i % 2 === 0 : [0, 3, 6, 10, 12, 14].includes(i)) B(i % 4 === 2 ? 12 : 0, 0.17); }
        else if (feel === 'march') { if (i % 4 === 0) K(0.42); if ([4, 12, 14, 15].includes(i) || (h > 2 && i % 2)) S(0.13); if (i % 4 === 0) B(i % 8 === 4 ? fifth : 0, 0.22); if (i % 2 === 0) Hh(0.05); } else if (feel === 'waltz') { if (w === 0) { K(0.35); B(0, 0.4); } if (w === 4 || w === 8) { Hh(0.08, 0.06); for (const c of tri) F({ note: root + c - 12, ratio: 2, index: 1, dur: 0.22, vol: 0.05 }); } }
        else if (feel === 'soft' || feel === 'bells') { if (i === 0) { K(0.3); B(0, 0.9); } if (i === 8) B(fifth, 0.6); if (i % 4 === 2) Hh(0.035); if (feel === 'bells' && i % 4 === 0) Hh(0.09, 0.05); if (h > 1 && i % 8 === 4) S(0.08); } else { if (i % 8 === 0) K(0.4); if (i % 8 === 4) S(0.11); if (i % 4 === 0 || (feel === 'swing' && i % 4 === 3)) Hh(0.07); if (i % 4 === 0) B([0, fifth, 12, fifth][i / 4], 0.24); }
        if (i % 4 === 2 && feel !== 'waltz' && feel !== 'soft') for (const c of tri) F({ note: root + c - (r > 66 ? 12 : 0), ratio: 1, index: 1.8, dur: 0.13, vol: 0.04, wide: 8 });
        if (h > 0.5 && i % 2 === 0) F({ note: root + tri[[0, 1, 2, 1, 2, 0, 1, 2][this.arpP[(n >> 1) % 8] % 8]] + 12 + (this.arpP[(n >> 1) % 8] > 2 ? 12 : 0), ratio: 2, index: 1.5 + h * 0.4, dur: 0.12, vol: 0.026 + Math.min(0.03, h * 0.008) });
        const q = this.form?.[bar % this.form.length]?.[i], m = q && q !== '.' ? parseInt(q, 36) : null; if (m !== null && (bar % 32 < 26 || h > 1.5 || this.balls)) { const note = root + sc[m % sc.length] + 12 * Math.floor(m / sc.length), V = { organ: { ratio: 2, index: 1.3, dur: 0.22 }, pluck: { ratio: 3, index: 1.8, dur: 0.3 }, koto: { ratio: 3.01, index: 2.6, dur: 0.55, send: 0.4 }, saw: { ratio: 1, index: 2.2, dur: 0.2, send: 0.15 }, bell: { ratio: 3.5, index: 1.3, dur: 0.7, send: 0.4 }, marimba: { ratio: 4, index: 1.1, dur: 0.24, send: 0.2 }, theremin: { ratio: 1.005, index: 0.4, dur: 0.42, att: 0.06, send: 0.5 }, square: { ratio: 2, index: 2.6, dur: 0.15 }, brass: { ratio: 1, index: 3, dur: 0.24, att: 0.02 } }[lead]; { const row = this.form[bar % this.form.length], held = [...row.slice(i + 1)].findIndex((q2) => q2 !== '.'), len = held < 0 ? long - i : held + 1; F({ note, vol: 0.07, ...V, dur: Math.max(V.dur, Math.min(1.1, len * 60 / this.seq.bpm / 4 * 0.95)), wide: 6, vib: 14 }); } if (this.balls) { F({ note: note + 12, vol: 0.035, ...V, dur: 0.1 }); if (this.balls > 1) F({ note: note - 12, vol: 0.03, ...V, dur: 0.1, delay: 0.09 }); } }
    }
}

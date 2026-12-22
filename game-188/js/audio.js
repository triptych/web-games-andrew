// Sound. The voices are ElevenLabs recordings (audio/voice/*.mp3, see dev/audio/README.md). Music and effects are played
// here in code with Web Audio: a little folk band (plucked strings, a reedy whistle, a bass, brushes) driven by a
// look-ahead sequencer. Any name listed in FILES is played from audio/ instead, and the band is the stand-in.
// The context is made on the first gesture; ../lib/page-audio.js suspends it in a hidden tab.

import { LINES } from './script.js';

/** Recorded files that exist. Names only, so nothing is ever requested that isn't there. */
export const FILES = { music: [], sfx: [] };

const HZ = (n) => 440 * Math.pow(2, (n - 69) / 12);
const MAJOR = [0, 2, 4, 5, 7, 9, 11], MINOR = [0, 2, 3, 5, 7, 8, 10], DORIAN = [0, 2, 3, 5, 7, 9, 10];
const deg = (scale, d) => scale[((d % 7) + 7) % 7] + 12 * Math.floor(d / 7);

// A tune is bars of scale steps, one per beat-half (null = hold/rest). Chords are roots in scale steps.
const _ = null;
const TUNES = {
    title: { bpm: 92, beats: 3, root: 60, scale: MAJOR, chords: [0, 3, 0, 4, 5, 3, 1, 4], lead: [
        [4, _, 5, 4, 2, _], [3, _, 5, _, 7, _], [6, _, 4, _, 2, _], [1, _, 2, 3, 4, _], [5, _, 7, 6, 5, _], [5, 4, 3, _, 5, _], [3, _, 2, _, 1, _], [4, _, _, _, _, _]] },
    village: { bpm: 84, beats: 4, root: 62, scale: MAJOR, chords: [0, 5, 3, 4, 0, 2, 3, 4], lead: [
        [2, _, 4, _, 7, 6, 4, _], [5, _, _, 4, 2, _, _, _], [3, _, 5, _, 7, _, 5, 3], [4, _, _, _, _, _, 1, 2], [4, _, 2, _, 0, _, 2, 4], [6, _, 4, _, 2, _, _, _], [3, 4, 5, _, 3, _, 1, _], [0, _, _, _, _, _, _, _]] },
    winter: { bpm: 72, beats: 3, root: 57, scale: DORIAN, bells: true, chords: [0, 3, 0, 6, 2, 3, 4, 0], lead: [
        [4, _, 2, _, 0, _], [3, _, 5, _, 7, _], [4, _, _, _, 2, 3], [1, _, _, _, _, _], [2, _, 4, _, 6, _], [5, _, 3, _, 5, _], [4, _, 1, _, 3, _], [0, _, _, _, _, _]] },
    raid: { bpm: 126, beats: 4, root: 57, scale: DORIAN, drums: 1, chords: [0, 0, 3, 4, 0, 6, 3, 4], lead: [
        [0, _, 2, 4, _, 4, 3, 2], [0, _, 2, 4, 7, _, 4, _], [5, _, 5, 4, 3, _, 5, _], [4, 3, 2, 1, 4, _, _, _], [7, _, 6, 4, _, 4, 2, 4], [6, _, 4, 1, 3, _, 1, _], [3, 4, 5, 3, 5, 6, 7, 5], [4, _, 4, 4, 4, _, _, _]] },
    raid2: { bpm: 134, beats: 4, root: 55, scale: MINOR, drums: 1, chords: [0, 5, 2, 6, 0, 5, 3, 4], lead: [
        [7, _, 4, _, 2, 3, 4, _], [5, _, 5, 7, 5, 4, 2, _], [4, _, 2, 4, 6, _, 4, _], [3, 1, 3, _, 6, _, 3, _], [7, 8, 9, _, 7, _, 4, _], [5, 7, 5, _, 2, _, 5, _], [3, 4, 5, _, 7, 5, 3, _], [4, _, _, 4, 4, _, 4, _]] },
    boss: { bpm: 112, beats: 4, root: 50, scale: MINOR, drums: 2, chords: [0, 0, 5, 4, 0, 3, 5, 4], lead: [
        [7, _, 7, _, 4, _, 7, _], [9, _, 8, 7, 4, _, _, _], [5, _, 7, _, 9, _, 7, _], [8, _, 6, _, 4, _, _, _], [11, _, 9, _, 7, 8, 9, _], [10, _, 7, _, 5, _, 7, _], [9, 8, 7, 5, 7, _, 5, _], [4, _, 4, 4, 4, _, 4, _]] },
    ending: { bpm: 76, beats: 3, root: 60, scale: MAJOR, bells: true, chords: [0, 4, 5, 3, 0, 3, 4, 0], lead: [
        [2, _, 4, _, 7, _], [6, _, 4, _, 1, _], [5, _, 7, _, 9, _], [7, _, 5, _, 3, _], [4, _, 2, _, 4, _], [5, _, 3, _, 5, 6], [4, _, 1, _, 4, _], [7, _, _, _, _, _]] },
};

export class Audio {
    constructor() {
        this.ctx = null;
        this.v = { sfx: 0.8, music: 0.55, voice: 0.9, muted: false };
        this.want = null; this.tune = null; this.i = 0; this.at = 0;
        this.buf = {}; this.els = {};
        this.last = {};
        this.talking = null; this.quietUntil = 0;
        this.said = 0;
        window.addEventListener('visibilitychange', () => { if (this.el) { if (document.hidden) this.el.pause(); else this.el.play().catch(() => {}); } });
    }

    init() {
        if (this.ctx) { if (this.ctx.state === 'suspended' && !document.hidden) this.ctx.resume(); return; }
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        const c = this.ctx = new AC();
        const comp = c.createDynamicsCompressor();
        comp.threshold.value = -15; comp.ratio.value = 4; comp.connect(c.destination);
        const bus = (to) => { const g = c.createGain(); g.connect(to); return g; };
        this.master = bus(comp);
        this.sfx = bus(this.master); this.duck = bus(this.master); this.music = bus(this.duck); this.voice = bus(this.master);
        // a small wooden room
        const len = c.sampleRate * 1.4, ir = c.createBuffer(2, len, c.sampleRate);
        for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3.2); }
        this.room = c.createConvolver(); this.room.buffer = ir;
        const wet = bus(this.music); wet.gain.value = 0.22; this.room.connect(wet);
        this.noise = c.createBuffer(1, c.sampleRate, c.sampleRate);
        const n = this.noise.getChannelData(0); for (let i = 0; i < n.length; i++) n[i] = Math.random() * 2 - 1;
        this.volumes(this.v);
        this.timer = setInterval(() => this._band(), 50);
        for (const f of FILES.sfx) this._load('sfx/' + f);
        if (this.want) { const w = this.want; this.want = null; this.play(w); }
    }
    volumes(v) {
        this.v = { ...this.v, ...v };
        if (!this.ctx) return;
        const t = this.ctx.currentTime, set = (g, x) => g.gain.setTargetAtTime(x, t, 0.04);
        set(this.master, this.v.muted ? 0 : 1); set(this.sfx, this.v.sfx); set(this.music, this.v.music); set(this.voice, this.v.voice * 1.1);
    }
    get on() { return !!this.ctx && this.ctx.state === 'running'; }

    _load(name) {
        return (this.buf[name] ||= fetch(`audio/${name}.mp3`).then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(String(r.status)))))
            .then((b) => this.ctx.decodeAudioData(b)).then((b) => { this.buf[name] = b; return b; }).catch(() => { this.buf[name] = null; return null; }));
    }

    // ------------------------------------------------------------------ voices
    /** Say a line. Lines never overlap: a quiet one gives way, a story one (force) cuts in. Returns true if it will be heard. */
    say(who, line, { force = false, gap = 7 } = {}) {
        if (!LINES[who]?.[line] || !this.ctx) return false;
        const now = this.ctx.currentTime;
        if (!force && (this.talking || now < this.said + gap)) return false;
        this.hush();
        const me = this.talking = { who, line };
        Promise.resolve(this._load(`voice/${who}_${line}`)).then((b) => {
            if (this.talking !== me) return;
            if (!b || !this.on) { this.talking = null; return; }
            const s = me.src = this.ctx.createBufferSource();
            s.buffer = b; s.connect(this.voice); s.start();
            this.said = this.ctx.currentTime + b.duration;
            this.duck.gain.setTargetAtTime(0.4, this.ctx.currentTime, 0.12);
            s.onended = () => { if (this.talking === me) { this.talking = null; this.duck.gain.setTargetAtTime(1, this.ctx.currentTime, 0.4); } };
        });
        return true;
    }
    hush() {
        const t = this.talking;
        this.talking = null;
        if (t?.src) { t.src.onended = null; try { t.src.stop(); } catch { /* over already */ } }
        if (this.ctx) this.duck.gain.setTargetAtTime(1, this.ctx.currentTime, 0.2);
    }

    // ------------------------------------------------------------------ music
    play(name) {
        if (this.want === name) return;
        this.want = name;
        if (!this.ctx) return;
        const c = this.ctx, t = c.currentTime;
        if (this.el) { const e = this.el, g = this.elG; g.gain.setTargetAtTime(0, t, 0.5); setTimeout(() => e.pause(), 2000); this.el = null; }
        this.tune = null;
        if (this.bandG) { const g = this.bandG; g.gain.setTargetAtTime(0, t, 0.35); setTimeout(() => g.disconnect(), 2500); this.bandG = null; }
        if (!name) return;
        if (FILES.music.includes(name)) {
            let m = this.els[name];
            if (!m) {
                const el = new window.Audio(`audio/music/${name}.mp3`); el.loop = true;
                const g = c.createGain(); g.gain.value = 0; c.createMediaElementSource(el).connect(g); g.connect(this.music);
                m = this.els[name] = { el, g };
            }
            this.el = m.el; this.elG = m.g;
            m.g.gain.cancelScheduledValues(t); m.g.gain.setTargetAtTime(1, t, 0.6);
            m.el.play().catch(() => {});
            return;
        }
        this.bandG = c.createGain(); this.bandG.gain.value = 0; this.bandG.gain.setTargetAtTime(1, t, 0.4); this.bandG.connect(this.music);
        this.bandG.connect(this.room);
        this.tune = TUNES[name] || TUNES.village; this.i = 0; this.at = t + 0.25;
    }
    /** Look ahead a fifth of a second and write down what the band plays next, half a beat at a time. */
    _band() {
        if (!this.on || !this.tune) return;
        const T = this.tune, half = 30 / T.bpm, now = this.ctx.currentTime;
        if (this.at < now - 0.5) this.at = now + 0.05;             // back from a long sleep: don't play the backlog
        while (this.at < now + 0.2) {
            const n = T.beats * 2, bars = T.lead.length, bar = Math.floor(this.i / n), k = this.i % n, pass = Math.floor(bar / bars), b = bar % bars, t = this.at;
            const ch = T.chords[b], R = T.root, up = (d) => HZ(R + deg(T.scale, d));
            const rest = pass % 3 === 2;                           // every third time round the whistle rests and the strings answer
            if (k === 0) this._pluck(up(ch) / 4, t, 0.5, 1.1, 'bass');
            if (k === n / 2 || (T.beats === 3 && k === 4)) this._pluck(up(ch + 4) / 4, t, 0.32, 0.8, 'bass');
            const arp = T.beats === 3 ? [0, 2, 4, 7, 4, 2] : [0, 4, 2, 7, 4, 2, 4, 2];
            if (k > 0 || pass % 2) this._pluck(up(ch + arp[k]) / 1, t + (k % 2 ? half * 0.12 : 0), k % 2 ? 0.13 : 0.18, 0.9);
            const d = T.lead[b][k];
            if (d !== null) {
                let hold = 1; while (k + hold < n && T.lead[b][k + hold] === null) hold++;
                if (rest) this._pluck(up(d) * 2, t, 0.2, 1.2, 'bell');
                else { this._reed(up(d) * (T.root < 56 ? 1 : 1), t, half * hold * 0.94, 0.12); if (T.bells) this._pluck(up(d) * 2, t, 0.09, 1.4, 'bell'); }
            }
            if (T.drums) {
                if (k === 0 || (T.drums === 2 && k === 3) || k === n / 2 + 1) this._thud(t, 0.4);
                if (k % 4 === 2) this._brush(t, 0.13, 0.14);
                this._brush(t, k % 2 ? 0.035 : 0.05, 0.04);
            } else if (k % 2 === 0 && k > 0) this._brush(t, 0.03, 0.06);
            this.i++; this.at += half;
        }
    }
    _env(t, a, vol, dur, to) { const g = this.ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); g.connect(to || this.bandG); return g; }
    _osc(type, f, t, dur, to) { const o = this.ctx.createOscillator(); o.type = type; o.frequency.value = f; o.connect(to); o.start(t); o.stop(t + dur + 0.05); return o; }
    _pluck(f, t, vol, dur, kind) {
        if (kind === 'bell') { const g = this._env(t, 0.003, vol, dur); this._osc('sine', f, t, dur, g); const h = this._env(t, 0.003, vol * 0.35, dur * 0.4); this._osc('sine', f * 3.01, t, dur * 0.4, h); return; }
        const g = this._env(t, 0.004, vol, dur), lp = this.ctx.createBiquadFilter();
        lp.type = 'lowpass'; lp.frequency.setValueAtTime(Math.min(9000, f * (kind === 'bass' ? 5 : 7)), t); lp.frequency.exponentialRampToValueAtTime(f * 1.4, t + dur * 0.6); lp.connect(g);
        this._osc('sawtooth', f, t, dur, lp).detune.value = -4; this._osc('triangle', f * (kind === 'bass' ? 1 : 2), t, dur, lp).detune.value = 5;
    }
    _reed(f, t, dur, vol) {
        const c = this.ctx, g = c.createGain(), lp = c.createBiquadFilter();
        g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.045); g.gain.setValueAtTime(vol * 0.85, t + Math.max(0.05, dur * 0.7)); g.gain.linearRampToValueAtTime(0.0001, t + dur + 0.05);
        lp.type = 'lowpass'; lp.frequency.value = f * 3.2; lp.connect(g); g.connect(this.bandG);
        const o = this._osc('square', f, t, dur + 0.05, lp), s = this._osc('sine', f, t, dur + 0.05, g);
        const v = c.createOscillator(), vg = c.createGain(); v.frequency.value = 5.2; vg.gain.setValueAtTime(0, t); vg.gain.linearRampToValueAtTime(9, t + Math.min(0.5, dur)); v.connect(vg); vg.connect(o.detune); vg.connect(s.detune); v.start(t); v.stop(t + dur + 0.1);
    }
    _thud(t, vol) { const g = this._env(t, 0.003, vol, 0.22); const o = this._osc('sine', 120, t, 0.22, g); o.frequency.exponentialRampToValueAtTime(48, t + 0.16); }
    _brush(t, vol, dur) { this._hiss(t, vol, dur, 5200, 'highpass', this.bandG); }
    _hiss(t, vol, dur, f, type = 'bandpass', to = this.sfx, f2 = f) {
        const s = this.ctx.createBufferSource(), fl = this.ctx.createBiquadFilter(), g = this._env(t, 0.004, vol, dur, to);
        s.buffer = this.noise; fl.type = type; fl.frequency.setValueAtTime(f, t); fl.frequency.exponentialRampToValueAtTime(f2, t + dur); fl.Q.value = 0.9; s.connect(fl); fl.connect(g); s.start(t, Math.random() * 0.5, dur + 0.05);
    }

    // ------------------------------------------------------------------ effects
    tone(f, to, dur, { type = 'sine', vol = 0.2, delay = 0 } = {}) {
        const t = this.ctx.currentTime + delay, g = this._env(t, 0.006, vol, dur, this.sfx), o = this._osc(type, f, t, dur, g);
        if (to !== f) o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + dur);
    }
    /** Play an effect: the recording if there is one, otherwise the hand-made sound. Each is limited to once every `gap` seconds. */
    fx(name, { vol = 1, gap = 0.06, rate = 1 } = {}) {
        if (!this.on) return;
        const now = this.ctx.currentTime;
        if (now - (this.last[name] ?? -9) < gap) return;
        this.last[name] = now;
        const b = this.buf['sfx/' + name];
        if (b?.duration) {
            const s = this.ctx.createBufferSource(), g = this.ctx.createGain();
            s.buffer = b; s.playbackRate.value = rate * (0.95 + Math.random() * 0.1); g.gain.value = vol; s.connect(g); g.connect(this.sfx); s.start();
            return;
        }
        const T = (f, to, d, o = {}) => this.tone(f, to, d, { ...o, vol: (o.vol ?? 0.2) * vol });
        const H = (v, d, f, f2, delay = 0, ty) => this._hiss(now + delay, v * vol, d, f, ty, this.sfx, f2);
        const arp = (ns, gapS, o = {}) => ns.forEach((n, i) => T(HZ(n), HZ(n), o.d || 0.3, { type: 'triangle', vol: 0.16, ...o, delay: i * gapS }));
        const wob = 0.9 + Math.random() * 0.2;
        switch (name) {
            case 'click': T(620, 760, 0.06, { type: 'triangle', vol: 0.12 }); break;
            case 'tab': T(420, 520, 0.07, { type: 'triangle', vol: 0.12 }); break;
            case 'no': T(210, 160, 0.14, { type: 'triangle', vol: 0.16 }); break;
            case 'coin': T(HZ(88), HZ(88), 0.09, { vol: 0.06 }); T(HZ(93), HZ(93), 0.2, { vol: 0.06, delay: 0.05 }); break;
            case 'pop': T(300 * wob, 720 * wob, 0.09, { vol: 0.1 }); break;
            case 'fling': H(0.12, 0.14, 900, 2600); T(260 * wob, 520 * wob, 0.09, { type: 'triangle', vol: 0.05 }); break;
            case 'bonk': T(330 * wob, 130, 0.1, { type: 'triangle', vol: 0.12 }); H(0.05, 0.05, 1400); break;
            case 'crit': arp([79, 84, 91], 0.04, { d: 0.2, vol: 0.09 }); break;
            case 'splodge': H(0.2, 0.2, 700, 180, 0, 'lowpass'); T(180 * wob, 70, 0.16, { vol: 0.14 }); break;
            case 'splat': H(0.26, 0.26, 1200, 240, 0, 'lowpass'); T(150, 55, 0.2, { vol: 0.2 }); break;
            case 'buzz': T(210 * wob, 250 * wob, 0.25, { type: 'sawtooth', vol: 0.03 }); T(216 * wob, 240, 0.25, { type: 'sawtooth', vol: 0.03 }); break;
            case 'harp': arp([72, 76, 79, 84].map((n) => n + (Math.random() < 0.5 ? 0 : -5)), 0.06, { d: 0.6, vol: 0.06 }); break;
            case 'zap': T(1500, 300, 0.14, { type: 'sawtooth', vol: 0.05 }); H(0.1, 0.12, 4200, 1500); break;
            case 'ribbit': T(170, 240, 0.09, { type: 'square', vol: 0.05 }); T(190, 290, 0.12, { type: 'square', vol: 0.05, delay: 0.1 }); break;
            case 'happy': arp([76, 81], 0.06, { d: 0.14, vol: 0.06 }); break;
            case 'munch': H(0.22, 0.07, 1500, 700); H(0.22, 0.07, 1300, 600, 0.13); H(0.2, 0.09, 1100, 500, 0.27); T(300, 180, 0.3, { type: 'triangle', vol: 0.12 }); break;
            case 'bell': for (const [m, v] of [[1, 0.2], [2.76, 0.09], [5.4, 0.04]]) for (const d of [0, 0.42]) T(523 * m, 521 * m, 1.3 / m + 0.3, { vol: v, delay: d }); break;
            case 'place': H(0.12, 0.1, 500, 200, 0, 'lowpass'); arp([67, 74], 0.07, { d: 0.18, vol: 0.12 }); break;
            case 'train': arp([67, 71, 74, 79], 0.07, { vol: 0.12 }); break;
            case 'master': arp([67, 71, 74, 79, 83, 86], 0.07, { d: 0.5, vol: 0.12 }); break;
            case 'sell': arp([74, 67], 0.08, { d: 0.18, vol: 0.12 }); break;
            case 'hammer': for (let i = 0; i < 3; i++) { H(0.18, 0.05, 1800, 900, i * 0.15); T(420, 300, 0.07, { type: 'triangle', vol: 0.12, delay: i * 0.15 }); } arp([72, 76, 79], 0.06, { delay: 0.5, vol: 0.08 }); break;
            case 'hello': arp([72, 76, 72, 79], 0.08, { d: 0.16, vol: 0.1 }); break;
            case 'idea': arp([79, 84, 88], 0.08, { d: 0.5, vol: 0.1 }); break;
            case 'goal': arp([72, 76, 79, 84], 0.09, { d: 0.45, vol: 0.13 }); break;
            case 'levelup': arp([84, 91], 0.07, { d: 0.3, vol: 0.05 }); break;
            case 'wave': arp([62, 67], 0.14, { type: 'sawtooth', d: 0.3, vol: 0.05 }); break;
            case 'boss': arp([45, 44, 45, 40], 0.24, { type: 'sawtooth', d: 0.5, vol: 0.09 }); break;
            case 'pies': for (let i = 0; i < 6; i++) { H(0.2, 0.22, 1300, 250, 0.32 + i * 0.05, 'lowpass'); T(160, 60, 0.18, { vol: 0.14, delay: 0.32 + i * 0.05 }); } H(0.14, 0.35, 600, 2400); break;
            case 'lull': arp([76, 72, 67, 64, 60], 0.17, { d: 1, vol: 0.1 }); break;
            case 'rally': for (const d of [0, 0.14, 0.28, 0.35, 0.42]) T(150, 60, 0.18, { vol: 0.3, delay: d }); break;
            case 'nap': T(330, 220, 0.35, { vol: 0.05 }); break;
            case 'bubble': T(400, 900, 0.2, { vol: 0.1 }); break;
            case 'yawn': T(240, 90, 1.1, { type: 'sawtooth', vol: 0.05 }); H(0.12, 1.1, 500, 200); break;
            case 'charge': T(330, 660, 0.35, { type: 'sawtooth', vol: 0.06 }); break;
            case 'meow': T(700, 950, 0.12, { type: 'triangle', vol: 0.1 }); T(950, 560, 0.26, { type: 'triangle', vol: 0.1, delay: 0.12 }); break;
            case 'heal': arp([84, 88, 91, 96], 0.05, { d: 0.4, vol: 0.05 }); break;
            case 'won': arp([67, 67, 67, 72, 76, 74, 76, 79], 0.13, { d: 0.32, type: 'triangle', vol: 0.15 }); arp([48, 48, 48, 52, 55, 55, 55, 60], 0.13, { d: 0.3, vol: 0.12 }); break;
            case 'lost': arp([67, 64, 60, 55], 0.22, { d: 0.5, vol: 0.12 }); break;
            default: T(500, 600, 0.06, { vol: 0.08 });
        }
    }
    ui(k) { this.fx(k === 'click' ? 'click' : k, { gap: 0.03 }); }

    /** Answer the simulation's events. `road` is whether the road is on screen: from the village, the raid is quieter. */
    events(ev, road) {
        const v = road ? 1 : 0.35, w = road ? 0.25 : 1;
        for (const e of ev) switch (e.type) {
            case 'throw': this.fx({ turnip: 'fling', mud: 'fling', bees: 'buzz', harp: 'harp', pie: 'fling', zap: 'zap', frog: 'ribbit' }[e.kind] || 'fling', { vol: v * 0.8, gap: 0.12 }); break;
            case 'land': if (e.crit) this.fx('crit', { vol: v }); this.fx({ turnip: 'bonk', mud: 'splodge', bees: 'bonk', pie: 'splat', frog: 'bonk' }[e.kind] || 'bonk', { vol: v * 0.8, gap: 0.09 }); break;
            case 'happy': this.fx('happy', { vol: v, gap: 0.12 }); this.fx('coin', { vol: v, gap: 0.12 }); break;
            case 'leak': this.fx('munch', { gap: 0.3 }); break;
            case 'nap': this.fx('nap', { vol: v, gap: 0.5 }); break;
            case 'trick': this.fx({ heal: 'heal', bubble: 'bubble', charge: 'charge', summon: 'meow', yawn: 'yawn' }[e.trick], { vol: v }); break;
            case 'ability': this.fx({ pie: 'pies', lull: 'lull', drum: 'rally' }[e.id]); break;
            case 'raidstart': this.fx('bell'); break;
            case 'wave': if (e.w > 1) this.fx('wave', { vol: v }); break;
            case 'boss': this.fx('boss'); break;
            case 'raidwon': this.fx('won'); break;
            case 'raidlost': this.fx('lost'); break;
            case 'made': this.fx('pop', { vol: w * 0.4, gap: 0.5 }); break;
            case 'goblinup': this.fx('levelup', { vol: w, gap: 0.6 }); break;
            case 'place': this.fx('place'); break;
            case 'train': this.fx(e.lvl === 4 ? 'master' : 'train'); break;
            case 'sell': case 'farewell': this.fx('sell'); break;
            case 'built': case 'deco': this.fx('hammer'); break;
            case 'recruit': case 'legend': case 'friend': case 'offers': this.fx('hello'); break;
            case 'idea': this.fx('idea'); break;
            case 'goal': this.fx('goal'); break;
            case 'trade': this.fx('coin'); break;
        }
    }
}

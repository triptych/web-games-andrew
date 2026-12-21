// Sound. Effects answer simulation events; music is a little look-ahead sequencer (a spooky-cute
// waltz in the lab, a bouncy march in battle). All Web Audio, no files, unless audio/manifest.js
// lists ElevenLabs recordings: then those play instead, and the synth covers anything that fails.
// The context is made on the first user gesture, and ../lib/page-audio.js suspends it while the
// tab is hidden.

import { AUDIO } from '../audio/manifest.js';

const NOTE = (n) => 440 * Math.pow(2, (n - 69) / 12);

// A minor-key waltz: melody notes (MIDI, 0 = rest) per beat, three beats a bar.
const LAB_MEL = [69, 72, 76, 74, 72, 69, 71, 68, 64, 0, 0, 64, 69, 72, 76, 77, 76, 74, 72, 71, 69, 71, 0, 0,
                 76, 77, 79, 77, 76, 74, 72, 74, 71, 68, 0, 64, 69, 71, 72, 71, 68, 71, 69, 0, 0, 0, 0, 0];
const LAB_BASS = [45, 52, 52, 44, 52, 52, 40, 47, 47, 45, 52, 52, 41, 48, 48, 38, 45, 45, 40, 47, 47, 45, 52, 45];
// A bouncy battle march: two eighths a beat.
const BAT_MEL = [69, 0, 72, 69, 76, 0, 74, 72, 71, 0, 68, 71, 74, 72, 71, 68, 69, 0, 72, 69, 77, 76, 74, 72, 71, 72, 74, 76, 69, 0, 0, 0];
const BAT_BASS = [45, 57, 45, 57, 44, 56, 44, 56, 41, 53, 41, 53, 40, 52, 40, 52];

export class Audio {
    constructor() {
        this.ctx = null;
        this.sfxVol = 0.8;
        this.musicVol = 0.55;
        this.voiceVol = 0.9;
        this.theme = null;
        this.wantTheme = null;
        this.buffers = {};       // sfx name → [AudioBuffer]
        this.tracks = {};        // music name → <audio>
        this.lastTalk = 0;
    }

    init() {
        if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        const ctx = this.ctx = new AC();
        const comp = ctx.createDynamicsCompressor();
        comp.threshold.value = -14; comp.ratio.value = 4;
        comp.connect(ctx.destination);
        this.sfx = ctx.createGain(); this.sfx.gain.value = this.sfxVol; this.sfx.connect(comp);
        this.music = ctx.createGain(); this.music.gain.value = this.musicVol * 0.45; this.music.connect(comp);
        this.voice = ctx.createGain(); this.voice.gain.value = this.voiceVol; this.voice.connect(comp);
        // a short room reverb for the music, from a noise impulse
        const len = ctx.sampleRate * 1.4, ir = ctx.createBuffer(2, len, ctx.sampleRate);
        for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.5); }
        this.verb = ctx.createConvolver(); this.verb.buffer = ir;
        const vg = ctx.createGain(); vg.gain.value = 0.35;
        this.verb.connect(vg); vg.connect(this.music);
        this.loadFiles();
        this.nextT = ctx.currentTime + 0.1;
        this.step = 0;
        this.timer = setInterval(() => this.schedule(), 60);
        if (this.wantTheme) this.setTheme(this.wantTheme);
    }

    /** ElevenLabs recordings, if any are listed. Each one that fails to load just leaves the synth in charge. */
    loadFiles() {
        for (const name in AUDIO.sfx) {
            for (const f of [].concat(AUDIO.sfx[name])) {
                fetch('audio/' + f).then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(r.status)))
                    .then((b) => this.ctx.decodeAudioData(b))
                    .then((buf) => { (this.buffers[name] ||= []).push(buf); })
                    .catch(() => {});
            }
        }
        for (const name in AUDIO.music) {
            const el = new window.Audio('audio/' + AUDIO.music[name]);
            el.loop = name !== 'victory';
            el.preload = 'auto';
            try {
                const src = this.ctx.createMediaElementSource(el);
                const g = this.ctx.createGain(); g.gain.value = 0;
                src.connect(g); g.connect(this.music);
                this.tracks[name] = { el, g };
                el.onerror = () => this.fallback(name);
            } catch { /* no routing: skip the file */ }
        }
    }

    setVolumes(sfx, music, voice = this.voiceVol) {
        this.sfxVol = sfx; this.musicVol = music; this.voiceVol = voice;
        if (!this.ctx) return;
        const t = this.ctx.currentTime;
        this.sfx.gain.setTargetAtTime(sfx, t, 0.02);
        this.music.gain.setTargetAtTime(music * 0.45, t, 0.02);
        this.voice.gain.setTargetAtTime(voice, t, 0.02);
    }

    fallback(name) {
        delete this.tracks[name];
        if (this.theme !== name) return;
        this.nextT = this.ctx.currentTime;
        this.step = 0;
        if (name === 'victory') this.setTheme('lab');
    }

    /** Recorded tracks crossfade; otherwise the sequencer switches patterns. */
    setTheme(name) {
        this.wantTheme = name;
        if (!this.ctx || this.theme === name) return;
        this.theme = name;
        const t = this.ctx.currentTime;
        this.nextT = t + 0.05;
        for (const k in this.tracks) {
            const tr = this.tracks[k];
            const on = k === name;
            tr.g.gain.setTargetAtTime(on ? 1 : 0, t, 0.4);
            if (on) {
                tr.el.currentTime = 0;
                tr.el.play().catch(() => { if (this.theme === k) this.fallback(k); });
            }
            else setTimeout(() => { if (this.theme !== k) tr.el.pause(); }, 1600);
        }
        this.step = 0;
    }
    get synthMusic() { return !this.tracks[this.theme]; }

    // ------------------------------------------------------------------ the sequencer
    schedule() {
        if (!this.ctx || this.ctx.state !== 'running' || !this.theme || !this.synthMusic) return;
        const ahead = this.ctx.currentTime + 0.2;
        while (this.nextT < ahead) {
            if (this.theme === 'lab') this.labBeat(this.step, this.nextT);
            else this.battleBeat(this.step, this.nextT);
            this.nextT += this.theme === 'lab' ? 0.36 : 0.16;
            this.step++;
        }
        if (this.nextT < this.ctx.currentTime) this.nextT = this.ctx.currentTime + 0.05;
    }

    note(f, t, dur, { type = 'triangle', vol = 0.1, to = this.music, attack = 0.01, verb = true, detune = 0 } = {}) {
        const o = this.ctx.createOscillator(), g = this.ctx.createGain();
        o.type = type; o.frequency.value = f; o.detune.value = detune;
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(vol, t + attack);
        g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        o.connect(g); g.connect(to);
        if (verb && to === this.music) g.connect(this.verb);
        o.start(t); o.stop(t + dur + 0.05);
    }

    labBeat(i, t) {
        const m = LAB_MEL[i % LAB_MEL.length];
        if (m) { this.note(NOTE(m + 12), t, 0.5, { type: 'sine', vol: 0.09 }); this.note(NOTE(m + 24), t, 0.25, { type: 'triangle', vol: 0.025 }); }   // a celesta-ish bell
        const b = LAB_BASS[i % LAB_BASS.length];
        this.note(NOTE(b - 12), t, i % 3 === 0 ? 0.32 : 0.16, { type: 'triangle', vol: i % 3 === 0 ? 0.12 : 0.05, verb: false });   // oom-pah-pah
        if (i % 12 === 0) for (const k of [0, 3, 7]) this.note(NOTE(LAB_BASS[i % LAB_BASS.length] + k), t, 4, { type: 'sine', vol: 0.025, attack: 0.6 });   // a soft organ pad
    }

    battleBeat(i, t) {
        const m = BAT_MEL[i % BAT_MEL.length];
        if (m) this.note(NOTE(m + 12), t, 0.14, { type: 'square', vol: 0.035 });
        if (i % 2 === 0) this.note(NOTE(BAT_BASS[(i / 2) % BAT_BASS.length] - 12), t, 0.15, { type: 'triangle', vol: 0.13, verb: false });
        if (i % 4 === 0) this.noise(t, 0.08, 0.07, 120);           // kick-ish thump
        if (i % 4 === 2) this.noise(t, 0.06, 0.05, 2500);          // snare-ish tick
    }

    noise(t, dur, vol, freq, to = this.music) {
        const len = Math.ceil(this.ctx.sampleRate * dur);
        const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate), d = buf.getChannelData(0);
        for (let k = 0; k < len; k++) d[k] = (Math.random() * 2 - 1) * (1 - k / len);
        const s = this.ctx.createBufferSource(); s.buffer = buf;
        const f = this.ctx.createBiquadFilter(); f.type = freq < 500 ? 'lowpass' : 'highpass'; f.frequency.value = freq;
        const g = this.ctx.createGain(); g.gain.value = vol;
        s.connect(f); f.connect(g); g.connect(to);
        s.start(t);
    }

    // ------------------------------------------------------------------ effects
    ok() { return this.ctx && this.ctx.state === 'running'; }

    /** A recorded effect if there is one, else false. */
    file(name, vol = 1, rate = 1) {
        const list = this.buffers[name];
        if (!list?.length || !this.ok()) return false;
        const s = this.ctx.createBufferSource();
        s.buffer = list[Math.floor(Math.random() * list.length)];
        s.playbackRate.value = rate;
        const g = this.ctx.createGain(); g.gain.value = vol;
        s.connect(g); g.connect(this.sfx);
        s.start();
        return true;
    }

    tone({ freq = 440, to = freq, dur = 0.12, type = 'square', vol = 0.2, delay = 0 } = {}) {
        if (!this.ok()) return;
        const t = this.ctx.currentTime + delay;
        const o = this.ctx.createOscillator(), g = this.ctx.createGain();
        o.type = type;
        o.frequency.setValueAtTime(freq, t);
        o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + dur);
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(vol, t + 0.01);
        g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        o.connect(g); g.connect(this.sfx);
        o.start(t); o.stop(t + dur + 0.02);
    }

    ui(kind) {
        if (kind === 'click') this.file('click', 0.5) || this.tone({ freq: 660, dur: 0.05, type: 'triangle', vol: 0.12 });
        else if (kind === 'open') this.tone({ freq: 440, to: 660, dur: 0.08, type: 'triangle', vol: 0.12 });
        else if (kind === 'close') this.tone({ freq: 660, to: 440, dur: 0.08, type: 'triangle', vol: 0.12 });
    }

    /** A chirpy "voice" for a talk line: low burbles for the Doctor, quick chirps for Ivy. */
    talk(line) {
        if (!this.ok()) return;
        const now = performance.now();
        if (now - this.lastTalk < 300) return;
        this.lastTalk = now;
        const base = line.who === 'doc' ? 150 : 520;
        const n = line.who === 'doc' ? 5 : 7;
        for (let i = 0; i < n; i++) {
            const f = base * (1 + ((i * 7) % 5) * 0.12);
            this.tone({ freq: f, to: f * (line.who === 'doc' ? 0.8 : 1.3), dur: 0.07, type: line.who === 'doc' ? 'sawtooth' : 'triangle', vol: 0.05, delay: i * 0.07 });
        }
    }

    onEvents(G, events) {
        let hits = 0;
        for (const e of events) {
            switch (e.type) {
                case 'hit':
                    if (hits++ > 2) break;     // a busy frame doesn't stack ten bonks
                    if (e.crit) { if (!this.file('crit') && this.ok()) { this.tone({ freq: 300, to: 90, dur: 0.18, type: 'square', vol: 0.16 }); this.noise(this.ctx.currentTime, 0.1, 0.12, 900, this.sfx); } }
                    else this.file('hit', 0.8, 0.9 + Math.random() * 0.25) || this.tone({ freq: 220 + Math.random() * 60, to: 110, dur: 0.1, type: 'triangle', vol: 0.18 });
                    break;
                case 'miss': this.file('miss') || this.tone({ freq: 900, to: 300, dur: 0.14, type: 'sine', vol: 0.06 }); break;
                case 'pop':
                    this.file('pop') || [0, 0.05, 0.1].forEach((d, i) => this.tone({ freq: 400 + i * 200, to: 1200 + i * 300, dur: 0.12, type: 'sine', vol: 0.12, delay: d }));
                    break;
                case 'harvest': this.file('harvest') || [784, 988, 1175].forEach((f, i) => this.tone({ freq: f, dur: 0.15, type: 'triangle', vol: 0.1, delay: 0.25 + i * 0.07 })); break;
                case 'zap':
                    if (!this.file('zap') && this.ok()) {
                        this.noise(this.ctx.currentTime, 0.45, 0.2, 3000, this.sfx);
                        this.tone({ freq: 80, to: 1600, dur: 0.35, type: 'sawtooth', vol: 0.12 });
                    }
                    break;
                case 'equip': this.file('stitch') || [0, 0.05, 0.1, 0.15].forEach((d) => this.tone({ freq: 1400, to: 700, dur: 0.04, type: 'square', vol: 0.05, delay: d })); break;
                case 'unequip': this.tone({ freq: 500, to: 250, dur: 0.12, type: 'triangle', vol: 0.1 }); break;
                case 'level': this.file('level') || [523, 659, 784, 1047].forEach((f, i) => this.tone({ freq: f, dur: 0.18, type: 'triangle', vol: 0.12, delay: i * 0.07 })); break;
                case 'scrap': this.file('scrap') || this.tone({ freq: 300, to: 60, dur: 0.25, type: 'sawtooth', vol: 0.1 }); break;
                case 'quest': this.file('quest') || [523, 659, 784, 1047, 784, 1047].forEach((f, i) => this.tone({ freq: f, dur: 0.2, type: 'square', vol: 0.06, delay: i * 0.09 })); break;
                case 'fightwon': if (e.last && !this.tracks.victory) this.file('win') || [392, 523, 659, 784, 1047].forEach((f, i) => this.tone({ freq: f, dur: 0.3, type: 'triangle', vol: 0.12, delay: i * 0.1 })); break;
                case 'fightlost': this.file('lose') || [392, 330, 262, 196].forEach((f, i) => this.tone({ freq: f, dur: 0.3, type: 'triangle', vol: 0.12, delay: i * 0.14 })); break;
                case 'fight': this.tone({ freq: 196, to: 392, dur: 0.25, type: 'square', vol: 0.06 }); break;
            }
        }
    }
}

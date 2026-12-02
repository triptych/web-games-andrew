// Sound: ElevenLabs effects (assets/audio), with a small Web Audio synth as the fallback for anything that fails to
// load, and music played live as chip voices (see music.js). Everything goes through one context, so ../lib/page-audio.js
// silences a hidden tab. The context is made on the first user gesture (browsers block audio before one).

import { compile, hz } from './music.js';

const SFX = ['modem', 'carrier', 'key', 'beep', 'chime', 'hit', 'loot', 'levelup', 'quest', 'defeat', 'rest', 'hangup', 'boss', 'recruit', 'equip'];
const FALLBACK = {
    key: { freq: 1800, dur: 0.02, type: 'square', vol: 0.05 }, beep: { freq: 880, dur: 0.06, type: 'square', vol: 0.08 },
    chime: [{ freq: 660, dur: 0.1 }, { freq: 990, dur: 0.14, delay: 0.1 }], hit: { freq: 220, to: 80, dur: 0.1, type: 'sawtooth' },
    loot: [{ freq: 880, dur: 0.07 }, { freq: 1320, dur: 0.1, delay: 0.07 }], levelup: [523, 659, 784, 1047].map((f, i) => ({ freq: f, dur: 0.14, delay: i * 0.1, type: 'triangle' })),
    quest: [523, 659, 784, 1047, 1319].map((f, i) => ({ freq: f, dur: 0.18, delay: i * 0.12, type: 'triangle' })), defeat: [392, 330, 262, 196].map((f, i) => ({ freq: f, dur: 0.3, delay: i * 0.25, type: 'sawtooth' })),
    rest: [330, 392, 494].map((f, i) => ({ freq: f, dur: 0.4, delay: i * 0.2, type: 'sine' })), hangup: { freq: 400, to: 60, dur: 0.4, type: 'square' },
    boss: { freq: 80, to: 40, dur: 0.9, type: 'sawtooth', vol: 0.3 }, recruit: [440, 554].map((f, i) => ({ freq: f, dur: 0.12, delay: i * 0.1 })), equip: { freq: 300, to: 500, dur: 0.08, type: 'square' },
    modem: { freq: 1200, to: 2200, dur: 1.2, type: 'sawtooth', vol: 0.05 }, carrier: [{ freq: 1200, to: 2400, dur: 0.6, type: 'sawtooth', vol: 0.05 }, { freq: 2100, dur: 1.2, type: 'sine', vol: 0.06, delay: 0.6 }],
};

export class Audio {
    constructor(base = 'assets/audio/') {
        this.base = base;
        this.ctx = null;
        this.vol = { sfx: 0.8, music: 0.5 };
        this.buffers = {};
        this.loaded = { sfx: 0, failed: 0 };
        this.track = null;
        this.els = {};
        this.lastAt = {};
        this.wantMusic = null;
        this.style = 'chip';
        this.notesPlayed = 0;
        this.seq = null;
        this.modemSrc = null;
        this.modemTok = 0;
        this.ready = {};
        // fetch the files now, before any tap: the first tap is the dial, and the handshake must be there to play
        this.raw = {};
        for (const n of SFX) this.raw[n] = fetch(`${this.base}sfx-${n}.mp3`).then((r) => (r.ok ? r.arrayBuffer() : null)).catch(() => null);
    }

    init() {
        if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        const ctx = this.ctx = new AC();
        const comp = ctx.createDynamicsCompressor();
        comp.threshold.value = -12; comp.ratio.value = 3;
        comp.connect(ctx.destination);
        this.sfxGain = ctx.createGain(); this.sfxGain.connect(comp);
        this.musicGain = ctx.createGain(); this.musicGain.connect(comp);
        this.meter = ctx.createAnalyser(); this.meter.fftSize = 256; comp.connect(this.meter);
        this.setVolumes(this.vol);
        for (const n of SFX) {
            this.ready[n] = this.raw[n].then((ab) => (ab ? ctx.decodeAudioData(ab.slice(0)) : Promise.reject(new Error(n))))
                .then((b) => { this.buffers[n] = b; this.loaded.sfx++; }, () => { this.loaded.failed++; });
        }
        if (this.wantMusic) this.music(this.wantMusic, true);
    }

    setVolumes(v) {
        Object.assign(this.vol, v);
        if (!this.ctx) return;
        const t = this.ctx.currentTime;
        this.sfxGain.gain.setTargetAtTime(this.vol.sfx, t, 0.02);
        this.musicGain.gain.setTargetAtTime(this.vol.music * 0.6, t, 0.02);
    }

    async _fetch(url) {
        const r = await fetch(url);
        if (!r.ok) throw new Error(url);
        return this.ctx.decodeAudioData(await r.arrayBuffer());
    }

    // ------------------------------------------------------------ music: chip voices, played from notes (see music.js)
    /** A pulse wave of the given duty, from its Fourier series (the classic 12.5%, 25% and 50% chip timbres). */
    _pulse(duty) {
        this._waves ||= {};
        if (this._waves[duty]) return this._waves[duty];
        const N = 48, real = new Float32Array(N), imag = new Float32Array(N);
        for (let n = 1; n < N; n++) { real[n] = (2 * Math.sin(2 * Math.PI * n * duty)) / (Math.PI * n); imag[n] = (2 * (1 - Math.cos(2 * Math.PI * n * duty))) / (Math.PI * n); }
        return (this._waves[duty] = this.ctx.createPeriodicWave(real, imag));
    }
    _noiseBuf() {
        if (this._noise) return this._noise;
        const b = this.ctx.createBuffer(1, this.ctx.sampleRate, this.ctx.sampleRate), d = b.getChannelData(0);
        let x = 12345;
        for (let i = 0; i < d.length; i++) { x = (x * 1664525 + 1013904223) >>> 0; d[i] = (x / 4294967296) * 2 - 1; }   // a fixed LCG: the same hiss every time
        return (this._noise = b);
    }
    _voice(type, midiNote, t, len, { vol = 0.2, duty = 0.5, vibrato = false } = {}) {
        const ctx = this.ctx, o = ctx.createOscillator(), g = ctx.createGain();
        if (type === 'triangle') o.type = 'triangle'; else o.setPeriodicWave(this._pulse(duty));
        o.frequency.value = hz(midiNote);
        const end = t + len;
        g.gain.setValueAtTime(0.0001, t);
        g.gain.linearRampToValueAtTime(vol, t + 0.004);
        g.gain.setValueAtTime(vol * 0.8, t + Math.min(0.06, len * 0.4));         // the little decay every chip note had
        g.gain.setValueAtTime(vol * 0.8, Math.max(t + 0.01, end - 0.03));
        g.gain.linearRampToValueAtTime(0.0001, end);
        o.connect(g); g.connect(this.chipGain);
        if (vibrato) {
            const l = ctx.createOscillator(), lg = ctx.createGain();
            l.frequency.value = 5.5; lg.gain.value = 0; lg.gain.setValueAtTime(0, t); lg.gain.linearRampToValueAtTime(14, t + 0.25);
            l.connect(lg); lg.connect(o.detune); l.start(t); l.stop(end + 0.02);
        }
        o.start(t); o.stop(end + 0.02);
        this.notesPlayed++;
    }
    _hit(kind, t) {
        const ctx = this.ctx, g = ctx.createGain();
        g.connect(this.chipGain);
        if (kind === 'kick') {
            const o = ctx.createOscillator(); o.type = 'triangle';
            o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(40, t + 0.1);
            g.gain.setValueAtTime(0.35, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
            o.connect(g); o.start(t); o.stop(t + 0.14);
        } else {
            const n = ctx.createBufferSource(), f = ctx.createBiquadFilter();
            n.buffer = this._noiseBuf(); f.type = 'highpass'; f.frequency.value = kind === 'snare' ? 1200 : 7000;
            g.gain.setValueAtTime(kind === 'snare' ? 0.16 : 0.06, t); g.gain.exponentialRampToValueAtTime(0.001, t + (kind === 'snare' ? 0.11 : 0.03));
            n.connect(f); f.connect(g); n.start(t, 0, 0.15);
        }
        this.notesPlayed++;
    }
    _scheduleStep(song, i, t) {
        const a = song.at[i], sec = song.stepSec, pc = this.style === 'pcspeaker';
        if (a.lead) this._voice('pulse', a.lead.midi, t, a.lead.len * sec * 0.95, { vol: pc ? 0.16 : 0.2, duty: pc ? 0.5 : song.duty.lead, vibrato: a.lead.len >= 6 });
        if (pc) {            // the PC speaker had one voice: the tune, and the bass on the beat when the tune rests
            if (!a.lead && a.bass) this._voice('pulse', a.bass.midi + 12, t, a.bass.len * sec * 0.6, { vol: 0.12, duty: 0.5 });
            return;
        }
        if (a.arp) this._voice('pulse', a.arp.midi, t, sec * 0.8, { vol: 0.07, duty: song.duty.arp });
        if (a.bass) this._voice('triangle', a.bass.midi, t, a.bass.len * sec * 0.9, { vol: 0.32 });
        if (a.kick) this._hit('kick', t);
        if (a.snare) this._hit('snare', t);
        if (a.hat) this._hit('hat', t);
    }
    _musicTick() {
        const m = this.seq;
        if (!m || !this.ctx || this.ctx.state !== 'running') return;
        while (m.next < this.ctx.currentTime + 0.25) {
            this._scheduleStep(m.song, m.i, Math.max(m.next, this.ctx.currentTime));
            m.next += m.song.stepSec; m.i = (m.i + 1) % m.song.steps;
        }
    }
    _stopSeq(fade = 0.4) {
        if (!this.seq) return;
        const old = this.seq; this.seq = null;
        const g = old.gain, t = this.ctx.currentTime;
        g.gain.cancelScheduledValues(t); g.gain.setValueAtTime(g.gain.value, t); g.gain.linearRampToValueAtTime(0.0001, t + fade);
        setTimeout(() => { try { g.disconnect(); } catch { /* gone */ } }, fade * 1000 + 100);
    }
    /** 'bbs', 'quest' or null. */
    music(name, force = false) {
        this.wantMusic = name;
        if (!this.ctx) return;
        if (this.track === name && !force && (name === null || this.seq)) return;
        this.track = name;
        this._stopSeq();
        if (!name) return;
        const gain = this.ctx.createGain(); gain.gain.value = 0.55; gain.connect(this.musicGain);
        this.chipGain = gain;
        this.seq = { name, song: compile(name), i: 0, next: this.ctx.currentTime + 0.1, gain };
        if (!this.tickTimer) this.tickTimer = setInterval(() => this._musicTick(), 40);
        this._musicTick();
    }
    musicPlaying() { return !!this.seq && this.ctx?.state === 'running'; }
    /** 'chip' (four voices) or 'pcspeaker' (one voice, for the Hercules look). */
    setStyle(style) { this.style = style; }

    // ------------------------------------------------------------ effects
    play(name, { vol = 1, rate = 1, gap = 0.06 } = {}) {
        if (!this.ctx || this.ctx.state !== 'running') return null;
        const now = this.ctx.currentTime;
        if (now - (this.lastAt[name] || 0) < gap) return null;
        this.lastAt[name] = now;
        const b = this.buffers[name];
        if (!b) { this._synth(name); return null; }
        const s = this.ctx.createBufferSource();
        s.buffer = b; s.playbackRate.value = rate;
        const g = this.ctx.createGain(); g.gain.value = vol;
        s.connect(g); g.connect(this.sfxGain);
        s.start();
        return s;
    }
    /** The dial-up handshake, once; stoppable (a tap skips it). */
    modem() {
        this.stopModem();
        const tok = this.modemTok;
        // the first tap is the dial: wait for the recording to decode rather than falling back to the synth
        this.ready.modem?.then(() => { if (tok === this.modemTok) this.modemSrc = this.play('modem', { gap: 0 }); });
    }
    stopModem() { this.modemTok++; try { this.modemSrc?.stop(); } catch { /* already done */ } this.modemSrc = null; }
    /** The carrier locking on, for signing in (waits for the file if the tap came first). */
    carrier() {
        this.stopModem();
        this.ready.carrier?.then(() => { this.carrierSrc = this.play('carrier', { gap: 0 }); });
    }

    _synth(name) {
        const spec = FALLBACK[name];
        if (!spec || !this.ctx) return;
        for (const n of [].concat(spec)) {
            const { freq = 440, to = freq, dur = 0.1, type = 'square', vol = 0.15, delay = 0 } = n;
            const t = this.ctx.currentTime + delay, o = this.ctx.createOscillator(), g = this.ctx.createGain();
            o.type = type;
            o.frequency.setValueAtTime(freq, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + dur);
            g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
            o.connect(g); g.connect(this.sfxGain);
            o.start(t); o.stop(t + dur + 0.02);
        }
    }

    /** The sim's events, as sound. */
    onEvents(events) {
        for (const e of events) {
            if (e.type === 'hit') this.play(e.boss ? 'loot' : 'hit', { vol: 0.5, rate: 0.95 + (e.kills || 1) * 0.04, gap: 0.2 });
            else if (e.type === 'loot') this.play('loot', { vol: e.rar >= 3 ? 1 : 0.55, rate: 1 + e.rar * 0.06, gap: 0.3 });
            else if (e.type === 'levelup') this.play('levelup', { vol: 0.8, gap: 1 });
            else if (e.type === 'questdone' || e.type === 'ending' || e.type === 'unlock') this.play('quest', { gap: 1 });
            else if (e.type === 'wipe') this.play('defeat');
            else if (e.type === 'boss') this.play('boss');
            else if (e.type === 'rest' || e.type === 'swap') this.play('rest', { vol: 0.6, gap: 1 });
            else if (e.type === 'recruit') this.play('recruit');
            else if (e.type === 'equip') this.play('equip', { vol: 0.7, gap: 0.3 });
            else if (e.type === 'story') this.play('chime', { gap: 1 });
            else if (e.type === 'newchar') this.play('chime');
        }
    }
    ui(kind = 'beep') { this.play(kind === 'key' ? 'key' : 'beep', { vol: kind === 'key' ? 0.7 : 0.6, gap: 0.03 }); }
}

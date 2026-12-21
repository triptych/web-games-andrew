// Aetherial Genesis — sound. Music, effects and every voice were generated with ElevenLabs (audio/*.mp3, see
// dev/audio/README.md). A small Web Audio synth (square and triangle voices, a noise channel and a look-ahead
// chiptune sequencer) stands in for any file that can't be loaded, and plays the menu blips.
// The context is made on the first gesture; ../lib/page-audio.js suspends it in a hidden tab.

import { LINES } from './script.js';

const NOTE = (n) => 440 * Math.pow(2, (n - 69) / 12);
const MAJOR = [0, 2, 4, 5, 7, 9, 11, 12, 14, 16];
const MINOR = [0, 2, 3, 5, 7, 8, 10, 12, 14, 15];

// Fallback themes: tempo, chord progression (root midi, minor?), lead and bass patterns in scale steps (-1 rest).
const THEMES = {
    title: { bpm: 76, prog: [[57, 1], [53, 0], [48, 0], [55, 0]], lead: [0, 2, 4, 7, 6, 4, 2, 4], bass: [0, 0, 4, 0], wave: 'triangle', leadVol: 0.07 },
    genesis: { bpm: 70, prog: [[60, 0], [57, 1], [65, 0], [67, 0]], lead: [7, -1, 4, -1, 9, -1, 7, 4, 2, -1, 4, -1, 0, -1, -1, -1], bass: [0, 4, 7, 4], wave: 'triangle', leadVol: 0.06 },
    night: { bpm: 60, prog: [[62, 1], [58, 0], [60, 0], [57, 1]], lead: [4, -1, -1, 7, -1, -1, 6, 4, -1, 2, -1, -1, 0, -1, -1, -1], bass: [0, 7, 4, 7], wave: 'sine', leadVol: 0.07 },
    morning: { bpm: 100, prog: [[60, 0], [65, 0], [57, 1], [67, 0]], lead: [4, 2, 0, 2, 4, 4, 4, -1, 2, 2, 2, -1, 4, 7, 7, -1], bass: [0, 4, 7, 4], wave: 'square', leadVol: 0.045 },
    battle: { bpm: 152, prog: [[57, 1], [57, 1], [53, 0], [55, 0]], lead: [0, 2, 3, 4, 3, 2, 0, -1, 4, 6, 7, 6, 4, 3, 2, 3], bass: [0, 0, 7, 0, 0, 7, 0, 5], wave: 'square', leadVol: 0.05 },
    boss: { bpm: 168, prog: [[52, 1], [53, 0], [52, 1], [50, 1]], lead: [7, 6, 7, 4, 7, 6, 7, 2, 3, 4, 3, 2, 0, 2, 3, 6], bass: [0, 0, 0, 0, 7, 7, 5, 5], wave: 'sawtooth', leadVol: 0.035 },
    victory: { bpm: 140, prog: [[60, 0]], lead: [0, 0, 0, 0, -1, -2, 1, 0, 4, 7], bass: [0], wave: 'square', leadVol: 0.06, once: true },
};
const SFX_FILES = ['mote', 'paint', 'place', 'bell', 'levelup', 'dawn', 'dusk', 'hit', 'crit', 'fire', 'heal', 'holy', 'divine', 'dissolve',
    'roar', 'rift', 'fanfare', 'guard', 'hurt', 'dark', 'march', 'rain', 'rally', 'whoosh'];

export class Audio {
    constructor() {
        this.ctx = null;
        this.sfxVol = 0.75; this.musicVol = 0.5; this.voiceVol = 0.9; this.muted = false;
        this.theme = null; this.want = null; this.current = null;
        this.step = 0; this.nextT = 0;
        this.buffers = {};
        this.tracks = {};
        this.lastVoice = 0;
        this.last = {};              // rate limits per effect
        this.synthOnly = false;
        this.loop = null;
    }

    init() {
        if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        const ctx = this.ctx = new AC();
        const comp = ctx.createDynamicsCompressor();
        comp.threshold.value = -16; comp.ratio.value = 4;
        comp.connect(ctx.destination);
        this.master = ctx.createGain(); this.master.gain.value = this.muted ? 0 : 1; this.master.connect(comp);
        this.sfx = ctx.createGain(); this.sfx.gain.value = this.sfxVol; this.sfx.connect(this.master);
        this.music = ctx.createGain(); this.music.gain.value = this.musicVol * 0.6; this.music.connect(this.master);
        this.voice_ = ctx.createGain(); this.voice_.gain.value = this.voiceVol; this.voice_.connect(this.master);
        const len = ctx.sampleRate * 0.5;
        this.noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
        const d = this.noiseBuf.getChannelData(0);
        for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
        this.timer = setInterval(() => this._schedule(), 60);
        this._loadClips();
        if (this.want !== null) { const w = this.want; this.want = null; this.play(w); }
    }

    _loadClips() {
        const names = [...SFX_FILES.map((n) => 'sfx-' + n), ...Object.keys(LINES).map((n) => 'vo-' + n)];
        for (const n of names) {
            fetch(`audio/${n}.mp3`).then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(r.status))))
                .then((b) => this.ctx.decodeAudioData(b)).then((buf) => { this.buffers[n] = buf; }).catch(() => { /* the synth stands in */ });
        }
    }

    get ok() { return !!this.ctx && this.ctx.state === 'running'; }

    setVolumes({ sfx = this.sfxVol, music = this.musicVol, voice = this.voiceVol, muted = this.muted } = {}) {
        this.sfxVol = sfx; this.musicVol = music; this.voiceVol = voice; this.muted = muted;
        if (!this.ctx) return;
        const t = this.ctx.currentTime;
        this.master.gain.setTargetAtTime(muted ? 0 : 1, t, 0.03);
        this.voice_.gain.setTargetAtTime(voice, t, 0.02);
        this.sfx.gain.setTargetAtTime(sfx, t, 0.02);
        this.music.gain.setTargetAtTime(music * 0.6, t, 0.05);
    }

    /** A decoded clip; false if it isn't loaded (the caller then plays the synth version). */
    clip(name, { vol = 1, rate = 1, bus = 'sfx', loop = false } = {}) {
        if (!this.ok || !this.buffers[name]) return false;
        const s = this.ctx.createBufferSource(), g = this.ctx.createGain();
        s.buffer = this.buffers[name];
        s.playbackRate.value = rate;
        s.loop = loop;
        g.gain.value = vol;
        s.connect(g); g.connect(bus === 'voice' ? this.voice_ : this.sfx);
        s.start();
        return { s, g };
    }

    /** A voice line. Returns its length in seconds (0 if it did not play). Lines never stack. */
    say(key, { chance = 1, gap = 0, force = false } = {}) {
        if (!this.ok || !this.buffers['vo-' + key]) return 0;
        const now = this.ctx.currentTime;
        if (!force && (now < this.lastVoice + gap || Math.random() > chance)) return 0;
        if (this.speaking) { try { this.speaking.s.stop(); } catch { /* ended */ } }
        const buf = this.buffers['vo-' + key];
        this.lastVoice = now + buf.duration;
        this.speaking = this.clip('vo-' + key, { bus: 'voice' });
        // music ducks under a voice
        this.music.gain.cancelScheduledValues(now);
        this.music.gain.setTargetAtTime(this.musicVol * 0.6 * 0.45, now, 0.1);
        this.music.gain.setTargetAtTime(this.musicVol * 0.6, now + buf.duration, 0.4);
        return buf.duration;
    }
    hush() { if (this.speaking) { try { this.speaking.s.stop(); } catch { /* ended */ } this.speaking = null; this.lastVoice = 0; } }
    voiceLeft() { return this.ctx ? Math.max(0, this.lastVoice - this.ctx.currentTime) : 0; }

    // ------------------------------------------------------------ music
    _track(name) {
        let el = this.tracks[name];
        if (el) return el;
        el = new window.Audio(`audio/music-${name}.mp3`);
        el.loop = name !== 'victory';
        el.preload = 'auto';
        el.crossOrigin = 'anonymous';
        const g = this.ctx.createGain();
        g.gain.value = 0;
        try { this.ctx.createMediaElementSource(el).connect(g); } catch { /* already connected */ }
        g.connect(this.music);
        el._gain = g;
        el.addEventListener('error', () => { if (!this.synthOnly) { this.synthOnly = true; const w = this.current; this.current = null; this.play(w); } });
        this.tracks[name] = el;
        return el;
    }

    /** Switch the music (no-op if it is already playing). null for silence. */
    play(name) {
        this.want = name;
        if (!this.ctx || this.current === name) return;
        this.current = name;
        const t = this.ctx.currentTime;
        for (const [n, el] of Object.entries(this.tracks)) {
            if (n === name) continue;
            el._gain.gain.setTargetAtTime(0, t, 0.35);
            setTimeout(() => { if (this.current !== n) el.pause(); }, 1600);
        }
        if (!name) { this.theme = null; return; }
        if (!this.synthOnly) {
            this.theme = null;
            const el = this._track(name);
            if (name === 'victory' || el.ended) el.currentTime = 0;
            el._gain.gain.cancelScheduledValues(t);
            el._gain.gain.setTargetAtTime(1, t, name === 'victory' ? 0.02 : 0.5);
            el.play().catch(() => { /* autoplay or missing: the error handler falls back */ });
            return;
        }
        this.theme = THEMES[name] ? name : null;
        this.step = 0;
        this.nextT = t + 0.08;
    }

    _schedule() {
        const ctx = this.ctx;
        if (!ctx || ctx.state !== 'running' || !this.theme) return;
        const th = THEMES[this.theme];
        const spb = 60 / th.bpm / 2;
        while (this.nextT < ctx.currentTime + 0.25) {
            const t = this.nextT;
            const bar = Math.floor(this.step / 8) % th.prog.length;
            const [root, minor] = th.prog[bar];
            const scale = minor ? MINOR : MAJOR;
            const li = th.lead[this.step % th.lead.length];
            if (li >= 0) this.voice(th.wave, NOTE(root + 12 + scale[li]), t, spb * 0.9, th.leadVol, this.music);
            if (this.step % 2 === 0) {
                const bi = th.bass[(this.step / 2) % th.bass.length];
                this.voice('triangle', NOTE(root - 12 + scale[bi % scale.length]), t, spb * 1.8, 0.09, this.music);
            }
            if (this.theme === 'battle' || this.theme === 'boss') {
                if (this.step % 4 === 0) this.noise(t, 0.06, 0.05, 900, this.music);
                if (this.step % 4 === 2) this.noise(t, 0.04, 0.03, 4000, this.music);
            }
            this.step++;
            this.nextT += spb;
            if (th.once && this.step >= th.lead.length) { this.theme = null; return; }
        }
    }

    voice(type, freq, t, dur, vol, dest, to = null) {
        const o = this.ctx.createOscillator(), g = this.ctx.createGain();
        o.type = type;
        o.frequency.setValueAtTime(freq, t);
        if (to) o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + dur);
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(vol, t + 0.008);
        g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        o.connect(g); g.connect(dest);
        o.start(t); o.stop(t + dur + 0.02);
    }
    noise(t, dur, vol, freq, dest) {
        const s = this.ctx.createBufferSource(), f = this.ctx.createBiquadFilter(), g = this.ctx.createGain();
        s.buffer = this.noiseBuf;
        f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = 0.8;
        g.gain.setValueAtTime(vol, t);
        g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        s.connect(f); f.connect(g); g.connect(dest);
        s.start(t); s.stop(t + dur + 0.02);
    }
    tone(freq, dur = 0.1, type = 'square', vol = 0.12, to = null, delay = 0) {
        if (!this.ok) return;
        this.voice(type, freq, this.ctx.currentTime + delay, dur, vol, this.sfx, to);
    }

    // ------------------------------------------------------------ effects
    /** A named effect: the ElevenLabs clip, or its synth stand-in. gap: the least time between two of them. */
    fx(name, { vol = 0.8, rate = 1, gap = 0.04 } = {}) {
        if (!this.ok) return;
        const now = this.ctx.currentTime;
        if (now - (this.last[name] || 0) < gap) return;
        this.last[name] = now;
        if (this.clip('sfx-' + name, { vol, rate })) return;
        const t = now;
        const S = {
            mote: () => this.tone(1568 * rate, 0.12, 'triangle', 0.06 * vol, 2093 * rate),
            paint: () => this.noise(t, 0.08, 0.12 * vol, 1200, this.sfx),
            place: () => { this.tone(660, 0.08, 'triangle', 0.08); this.tone(990, 0.1, 'triangle', 0.06, null, 0.05); },
            bell: () => [1047, 1568].forEach((f, i) => this.tone(f, 0.5, 'sine', 0.08, null, i * 0.08)),
            levelup: () => [523, 659, 784, 1047].forEach((f, i) => this.tone(f, 0.14, 'square', 0.06, null, i * 0.07)),
            dawn: () => [392, 523, 659, 784].forEach((f, i) => this.tone(f, 0.5, 'triangle', 0.05, null, i * 0.12)),
            dusk: () => [784, 659, 523, 392].forEach((f, i) => this.tone(f, 0.5, 'triangle', 0.05, null, i * 0.12)),
            hit: () => { this.noise(t, 0.08, 0.28, 1800, this.sfx); this.tone(180, 0.09, 'square', 0.08, 60); },
            crit: () => { this.noise(t, 0.12, 0.35, 2500, this.sfx); this.tone(1800, 0.08, 'square', 0.06, 2600, 0.03); },
            hurt: () => { this.noise(t, 0.1, 0.25, 900, this.sfx); this.tone(220, 0.12, 'sawtooth', 0.07, 90); },
            fire: () => { this.noise(t, 0.3, 0.3, 700, this.sfx); this.tone(200, 0.25, 'sawtooth', 0.06, 80); },
            heal: () => [1047, 1319, 1568].forEach((f, i) => this.tone(f, 0.18, 'triangle', 0.06, null, i * 0.06)),
            holy: () => { this.tone(1568, 0.35, 'triangle', 0.08, 2093); this.tone(1175, 0.35, 'triangle', 0.06); },
            divine: () => [523, 659, 784, 1047, 1319, 1568].forEach((f, i) => this.tone(f, 0.4, 'triangle', 0.06, null, i * 0.07)),
            dissolve: () => { this.noise(t, 0.4, 0.2, 3000, this.sfx); this.tone(880, 0.4, 'triangle', 0.05, 220); },
            roar: () => { this.noise(t, 0.6, 0.3, 300, this.sfx); this.tone(110, 0.6, 'sawtooth', 0.1, 55); },
            rift: () => { this.tone(220, 0.9, 'sawtooth', 0.08, 55); this.noise(t, 0.9, 0.2, 500, this.sfx); },
            fanfare: () => [523, 523, 523, 698, 659, 698, 784].forEach((f, i) => this.tone(f, 0.16, 'square', 0.06, null, i * 0.11)),
            guard: () => this.tone(440, 0.15, 'triangle', 0.08, 660),
            dark: () => this.tone(220, 0.4, 'sawtooth', 0.08, 70),
            march: () => {},
            rain: () => this.noise(t, 0.8, 0.15, 5000, this.sfx),
            rally: () => [392, 523, 659].forEach((f, i) => this.tone(f, 0.12, 'square', 0.07, null, i * 0.06)),
            whoosh: () => this.noise(t, 0.15, 0.15, 1500, this.sfx),
        };
        S[name]?.();
    }

    /** The march loop runs while the party walks. */
    marching(on) {
        if (!this.ctx) return;
        if (on && !this.loop) this.loop = this.clip('sfx-march', { vol: 0.5, loop: true }) || null;
        if (!on && this.loop) { try { this.loop.g.gain.setTargetAtTime(0, this.ctx.currentTime, 0.1); this.loop.s.stop(this.ctx.currentTime + 0.5); } catch { /* ended */ } this.loop = null; }
    }

    ui(kind) {
        if (!this.ok) return;
        if (kind === 'move') this.tone(880, 0.03, 'square', 0.04);
        else if (kind === 'click') { this.tone(988, 0.04, 'square', 0.07); this.tone(1319, 0.06, 'square', 0.05, null, 0.035); }
        else if (kind === 'back') this.tone(660, 0.06, 'square', 0.06, 440);
        else if (kind === 'no') this.tone(180, 0.15, 'square', 0.08, 140);
    }

    /** Sounds for the map and the menus; the battle's own come from the fight scene as it plays. */
    onEvents(G, events) {
        if (!this.ok) return;
        for (const e of events) {
            switch (e.type) {
                case 'collect': this.fx('mote', e.click ? { vol: 0.8, rate: 0.9 + Math.random() * 0.3, gap: 0.03 } : { vol: 0.22, rate: 1.25 + Math.random() * 0.2, gap: 0.12 }); break;
                case 'devour': this.fx('dark', { vol: 0.3, gap: 0.3 }); break;
                case 'paint': if (!e.quiet) this.fx('paint', { vol: 0.5, rate: 0.9 + Math.random() * 0.2, gap: 0.06 }); break;
                case 'feature': if (!e.quiet) this.fx('place', { vol: 0.6 }); break;
                case 'village': this.fx('place', { vol: 0.7 }); this.fx('bell', { vol: 0.4 }); break;
                case 'unfeature': this.ui('back'); break;
                case 'inspire': this.fx('rally', { vol: 0.5 }); break;
                case 'gstep': this.fx('bell', { vol: 0.6 }); break;
                case 'night': this.fx('dusk', { vol: 0.6 }); this.play('night'); break;
                case 'dawn': this.fx('dawn', { vol: 0.6 }); this.play('morning'); break;
                case 'skipNight': this.fx('whoosh', { vol: 0.7 }); break;
                case 'level': this.fx('levelup', { vol: 0.7 }); break;
                case 'form': this.fx('divine', { vol: 0.8 }); break;
                case 'rifts': this.fx('rift', { vol: 0.9 }); break;
                case 'lordMove': this.fx('dark', { vol: 0.5 }); break;
                case 'siege': this.fx('roar', { vol: 0.8 }); break;
                case 'grant': this.fx(e.id === 'rain' ? 'rain' : 'bell', { vol: 0.6 }); break;
                case 'boon': this.fx('levelup', { vol: 0.6 }); break;
                case 'recruit': case 'quest': this.fx('bell', { vol: 0.6 }); break;
                case 'endure': case 'suffer': this.fx('hurt', { vol: 0.5 }); break;
                case 'march': this.marching(true); break;
                case 'arrive': this.marching(false); break;
                case 'battle': this.marching(false); this.play(e.kind === 'lord' ? 'boss' : 'battle'); break;
                case 'return': this.play('morning'); break;
                case 'victory': this.play('victory'); break;
                case 'gameover': this.play(null); [392, 349, 311, 262].forEach((f, i) => this.tone(f, 0.4, 'triangle', 0.08, null, i * 0.3)); break;
            }
        }
    }
}

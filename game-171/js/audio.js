// One More Spin: sound. Music, effects and voices were generated with ElevenLabs (audio/*.mp3, see
// dev/audio/README.md). A small Web Audio synth stands in for any effect that can't be loaded and plays the UI blips; a
// slow music-box sequencer stands in for the music. The context is made on the first gesture; ../lib/page-audio.js
// suspends it in a hidden tab (music plays through <audio> elements routed into a gain node, so that still silences it).
//
// main.js decides what plays when (it plays sim events back in time with the reels); this module only plays things.

import { BARKS, MEMORIES, FINAL, ENDINGS } from './sim/data/story.js';

const SFX = ['lever', 'reels', 'stop', 'coins', 'jackpot', 'letter', 'curse', 'haunt', 'possess', 'storm', 'tithe',
    'whisper', 'flip', 'sink', 'hold', 'waves', 'bell', 'rescue'];
const VOICES = [...new Set([
    ...Object.values(BARKS).map((b) => b.vo), ...MEMORIES.map((m) => m.vo), FINAL.vo, ENDINGS.free.vo, ENDINGS.bound.vo,
])];
const NOTE = (n) => 440 * Math.pow(2, (n - 69) / 12);
// fallback tune: a slow music box in A minor, one bar per chord
const FALLBACK = { bpm: 84, prog: [57, 53, 55, 52], lead: [0, -1, 4, -1, 7, -1, 4, -1, 9, -1, 7, -1, 4, -1, 2, -1] };
const MINOR = [0, 2, 3, 5, 7, 8, 10, 12, 14, 15];

export class Audio {
    constructor() {
        this.ctx = null;
        this.sfxVol = 0.8; this.musicVol = 0.55; this.voiceVol = 0.95;
        this.buffers = {};
        this.tracks = {};
        this.loops = {};
        this.current = null; this.want = null;
        this.lastVoice = 0;
        this.voiceSrc = null;
        this.synthMusic = false;
        this.step = 0; this.nextT = 0;
        this.rand = 12345;
        this.wantLoops = new Set();
    }

    get ok() { return !!this.ctx && this.ctx.state === 'running'; }
    r() { this.rand = (this.rand * 1103515245 + 12345) & 0x7fffffff; return this.rand / 0x7fffffff; }

    init() {
        if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        const ctx = this.ctx = new AC();
        const comp = ctx.createDynamicsCompressor();
        comp.threshold.value = -14; comp.ratio.value = 4;
        comp.connect(ctx.destination);
        this.sfx = ctx.createGain(); this.sfx.gain.value = this.sfxVol; this.sfx.connect(comp);
        this.music = ctx.createGain(); this.music.gain.value = this.musicVol * 0.6; this.music.connect(comp);
        this.voice = ctx.createGain(); this.voice.gain.value = this.voiceVol; this.voice.connect(comp);
        this.timer = setInterval(() => this.schedule(), 80);
        this.pending = 0;
        for (const n of [...SFX.map((s) => 'sfx-' + s), ...VOICES.map((v) => 'vo-' + v)]) {
            this.pending++;
            fetch(`audio/${n}.mp3`).then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(r.status))))
                .then((b) => ctx.decodeAudioData(b)).then((buf) => {
                    this.buffers[n] = buf;
                    if (n.startsWith('sfx-') && this.wantLoops.has(n.slice(4))) this.loop(n.slice(4), true);
                }).catch(() => { /* synth fallback */ }).finally(() => { this.pending--; });
        }
        for (const l of this.wantLoops) this.loop(l, true);
        if (this.want) { const w = this.want; this.want = null; this.play(w); }
    }

    setVolumes(sfx, music, voice) {
        this.sfxVol = sfx; this.musicVol = music; this.voiceVol = voice;
        if (!this.ctx) return;
        const t = this.ctx.currentTime;
        this.sfx.gain.setTargetAtTime(sfx, t, 0.02);
        this.music.gain.setTargetAtTime(music * 0.6, t, 0.05);
        this.voice.gain.setTargetAtTime(voice, t, 0.02);
    }

    // ------------------------------------------------------------------ files
    clip(name, { vol = 1, rate = 1, delay = 0 } = {}) {
        if (!this.ok || !this.buffers['sfx-' + name]) return false;
        const s = this.ctx.createBufferSource(), g = this.ctx.createGain();
        s.buffer = this.buffers['sfx-' + name];
        s.playbackRate.value = rate;
        g.gain.value = vol;
        s.connect(g); g.connect(this.sfx);
        s.start(this.ctx.currentTime + delay);
        return true;
    }

    /** A looping effect (the reels, the waves) on or off, with a short fade. */
    loop(name, on, vol = 1) {
        if (on) this.wantLoops.add(name); else this.wantLoops.delete(name);
        if (!this.ctx) return;
        const t = this.ctx.currentTime;
        const cur = this.loops[name];
        if (!on) {
            if (cur) {
                cur.g.gain.setTargetAtTime(0, t, 0.06);
                const s = cur.s;
                setTimeout(() => { try { s.stop(); } catch { /* */ } }, 400);
                delete this.loops[name];
            }
            return;
        }
        if (cur || !this.buffers['sfx-' + name]) return;
        const s = this.ctx.createBufferSource(), g = this.ctx.createGain();
        s.buffer = this.buffers['sfx-' + name];
        s.loop = true;
        g.gain.setValueAtTime(0, t);
        g.gain.setTargetAtTime(vol, t, 0.08);
        s.connect(g); g.connect(this.sfx);
        s.start(t, this.r() * s.buffer.duration * 0.5);
        this.loops[name] = { s, g };
    }

    /** A character line. One at a time; `gap` seconds of quiet first unless forced (story lines). */
    say(name, { force = false, gap = 6 } = {}) {
        const buf = this.buffers['vo-' + name];
        if (!this.ok || !buf) return false;
        const now = this.ctx.currentTime;
        if (!force && now < this.lastVoice + gap) return false;
        this.hush();
        const s = this.ctx.createBufferSource();
        s.buffer = buf;
        s.connect(this.voice);
        s.start();
        this.voiceSrc = s;
        this.lastVoice = now + buf.duration;
        return true;
    }
    hush() { if (this.voiceSrc) { try { this.voiceSrc.stop(); } catch { /* */ } this.voiceSrc = null; } }
    /** How long a voice line lasts, in seconds (0 if it isn't loaded). */
    voiceLength(name) { return this.buffers['vo-' + name]?.duration || 0; }

    track(name) {
        let el = this.tracks[name];
        if (el) return el;
        el = new window.Audio(`audio/music-${name}.mp3`);
        el.loop = true;
        el.preload = 'auto';
        const g = this.ctx.createGain();
        g.gain.value = 0;
        try { this.ctx.createMediaElementSource(el).connect(g); } catch { /* already connected */ }
        g.connect(this.music);
        el.gain = g;
        el.addEventListener('error', () => { if (!this.synthMusic) { this.synthMusic = true; const w = this.current; this.current = null; this.play(w); } });
        this.tracks[name] = el;
        return el;
    }

    /** Switch the music: title, play, haunt, memory, end, or null for silence. Crossfades. */
    play(name) {
        this.want = name;
        if (!this.ctx || this.current === name) return;
        this.current = name;
        const t = this.ctx.currentTime;
        for (const [n, el] of Object.entries(this.tracks)) {
            if (n === name) continue;
            el.gain.gain.setTargetAtTime(0, t, 0.5);
            setTimeout(() => { if (this.current !== n) el.pause(); }, 2500);
        }
        if (!name || this.synthMusic) return;
        const el = this.track(name);
        if (name === 'end' || name === 'memory') el.currentTime = 0;
        el.gain.gain.cancelScheduledValues(t);
        el.gain.gain.setTargetAtTime(1, t, 0.6);
        el.play().catch(() => { /* autoplay */ });
    }
    playing() { const el = this.tracks[this.current]; return !!el && !el.paused; }

    // ------------------------------------------------------------------ synth
    tone({ freq = 440, to = freq, dur = 0.12, type = 'triangle', vol = 0.15, delay = 0, bus } = {}) {
        if (!this.ok) return;
        const t = this.ctx.currentTime + delay;
        const o = this.ctx.createOscillator(), g = this.ctx.createGain();
        o.type = type;
        o.frequency.setValueAtTime(freq, t);
        o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + dur);
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(vol, t + 0.008);
        g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        o.connect(g); g.connect(bus || this.sfx);
        o.start(t); o.stop(t + dur + 0.02);
    }
    chime(base = 1320, n = 3, gap = 0.06, vol = 0.08) { for (let i = 0; i < n; i++) this.tone({ freq: base * (1 + i * 0.25), dur: 0.35, type: 'sine', vol, delay: i * gap }); }

    schedule() {
        if (!this.ok || !this.synthMusic || !this.current) return;
        const spb = 60 / FALLBACK.bpm / 2;
        if (this.nextT < this.ctx.currentTime) this.nextT = this.ctx.currentTime + 0.05;
        while (this.nextT < this.ctx.currentTime + 0.3) {
            const bar = Math.floor(this.step / 16) % FALLBACK.prog.length, i = this.step % 16;
            const root = FALLBACK.prog[bar];
            const st = FALLBACK.lead[i];
            const dt = this.nextT - this.ctx.currentTime;
            if (st >= 0) this.tone({ freq: NOTE(root + 24 + MINOR[st % 10] - 7) * (1 + (this.r() - 0.5) * 0.006), dur: spb * 3, type: 'sine', vol: 0.05, delay: dt, bus: this.music });
            if (i % 8 === 0) this.tone({ freq: NOTE(root - 12), dur: spb * 7, type: 'triangle', vol: 0.07, delay: dt, bus: this.music });
            this.step++;
            this.nextT += spb;
        }
    }

    ui(kind) {
        if (kind === 'click') this.tone({ freq: 740, dur: 0.06, type: 'sine', vol: 0.08 });
        else if (kind === 'open') this.tone({ freq: 520, to: 780, dur: 0.12, type: 'sine', vol: 0.08 });
        else if (kind === 'close') this.tone({ freq: 780, to: 520, dur: 0.12, type: 'sine', vol: 0.08 });
    }

    // ------------------------------------------------------------------ named cues (file first, synth fallback)
    cue(name, opts = {}) {
        if (this.clip(name, opts)) return;
        switch (name) {
            case 'lever': this.tone({ freq: 140, to: 70, dur: 0.25, type: 'sawtooth', vol: 0.12 }); break;
            case 'stop': this.tone({ freq: 180, to: 90, dur: 0.09, type: 'square', vol: 0.1 }); break;
            case 'coins': this.chime(1500, 5, 0.05, 0.05); break;
            case 'jackpot': this.chime(990, 8, 0.07, 0.07); break;
            case 'letter': this.chime(880, 3, 0.1, 0.06); break;
            case 'curse': this.tone({ freq: 110, to: 55, dur: 0.8, type: 'sawtooth', vol: 0.12 }); break;
            case 'haunt': this.tone({ freq: 300, to: 900, dur: 1.2, type: 'sine', vol: 0.06 }); break;
            case 'possess': this.tone({ freq: 2400, to: 600, dur: 0.6, type: 'triangle', vol: 0.05 }); break;
            case 'storm': this.tone({ freq: 70, to: 40, dur: 1.2, type: 'sawtooth', vol: 0.15 }); break;
            case 'tithe': this.tone({ freq: 400, to: 120, dur: 0.8, type: 'sine', vol: 0.08 }); break;
            case 'whisper': this.chime(660, 4, 0.3, 0.04); break;
            case 'flip': this.tone({ freq: 2600, to: 3200, dur: 0.15, type: 'sine', vol: 0.06 }); break;
            case 'sink': this.tone({ freq: 500, to: 90, dur: 0.4, type: 'sine', vol: 0.1 }); break;
            case 'hold': this.tone({ freq: 1200, dur: 0.05, type: 'square', vol: 0.05 }); break;
            case 'bell': this.tone({ freq: 220, dur: 2.5, type: 'sine', vol: 0.12 }); this.tone({ freq: 550, dur: 1.5, type: 'sine', vol: 0.04 }); break;
            case 'rescue': this.chime(700, 3, 0.12, 0.05); break;
            default: break;
        }
    }
}

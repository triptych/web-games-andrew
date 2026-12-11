// Sound. Music, effects and every recorded line were generated with ElevenLabs (audio/, see dev/audio/README.md).
// A small Web Audio synth stands in for any file that can't be loaded. The context is made on the first gesture;
// ../lib/page-audio.js suspends it in a hidden tab. Adapted from game-140.
//
// Music plays through <audio> elements routed into Web Audio (so the volume works on iOS too) and crossfades.
// Effects are decoded buffers. One voice clip plays at a time; a recorded line's clip is audio/voice/<voiceKey>.mp3.

import { voiceKey } from './voice-key.js';

export const MUSIC = ['title', 'tower', 'deep', 'depths', 'night', 'memory', 'ending'];
export const SFX = ['fire', 'power', 'bells', 'ghost', 'ice', 'stone', 'push', 'slide', 'flip', 'pour', 'click',
    'turn', 'solved', 'caught', 'bump', 'page', 'chime', 'stairs', 'found', 'heart'];

const NOTE = (n) => 440 * Math.pow(2, (n - 69) / 12);
// synth fallbacks: tempo and chord roots (midi), minor flags
const THEMES = {
    title: { bpm: 56, prog: [[57, 1], [53, 0], [48, 0], [52, 1]] },
    tower: { bpm: 60, prog: [[50, 1], [46, 0], [48, 0], [45, 1]] },
    deep: { bpm: 54, prog: [[52, 1], [48, 0], [50, 1], [47, 1]] },
    depths: { bpm: 50, prog: [[45, 1], [46, 0], [45, 1], [44, 0]] },
    night: { bpm: 66, prog: [[53, 0], [50, 1], [46, 0], [48, 0]] },
    memory: { bpm: 58, prog: [[57, 1], [53, 0], [55, 0], [52, 1]] },
    ending: { bpm: 76, prog: [[60, 0], [65, 0], [57, 1], [67, 0]] },
};
const ARP = [0, 2, 4, 7, 4, 2];
const MAJOR = [0, 4, 7, 12, 16, 19, 24, 28];
const MINOR = [0, 3, 7, 12, 15, 19, 24, 27];

export class Audio {
    constructor() {
        this.ctx = null;
        this.vol = { sfx: 0.8, music: 0.55, voice: 0.95 };
        this.want = null;
        this.current = null;
        this.tracks = {};
        this.buffers = {};
        this.synthOnly = false;
        this.theme = null;
        this.voiceEl = null;
        this.voiceKey = null;
        this.last = {};
    }

    init() {
        if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        const ctx = this.ctx = new AC();
        const comp = ctx.createDynamicsCompressor();
        comp.threshold.value = -14; comp.ratio.value = 3;
        comp.connect(ctx.destination);
        this.sfxBus = ctx.createGain(); this.sfxBus.connect(comp);
        this.musicBus = ctx.createGain(); this.musicBus.connect(comp);
        this.voiceBus = ctx.createGain(); this.voiceBus.connect(comp);
        this.setVolumes(this.vol);
        this.voiceEl = new window.Audio();
        this.voiceEl.preload = 'auto';
        try { ctx.createMediaElementSource(this.voiceEl).connect(this.voiceBus); } catch { /* element volume only */ }
        this.voiceEl.addEventListener('error', () => { this.voiceKey = null; });
        this.voiceEl.addEventListener('ended', () => { this.voiceKey = null; });
        for (const n of SFX) this._loadSfx(n);
        this.timer = setInterval(() => this._schedule(), 70);
        if (this.want !== null) { const w = this.want; this.want = null; this.current = null; this.play(w); }
    }

    get ok() { return !!this.ctx && this.ctx.state === 'running'; }

    setVolumes({ sfx = this.vol.sfx, music = this.vol.music, voice = this.vol.voice } = {}) {
        this.vol = { sfx, music, voice };
        if (!this.ctx) return;
        const t = this.ctx.currentTime;
        this.sfxBus.gain.setTargetAtTime(sfx, t, 0.02);
        this.musicBus.gain.setTargetAtTime(music * 0.8, t, 0.05);
        this.voiceBus.gain.setTargetAtTime(voice, t, 0.02);
    }

    // ------------------------------------------------------------ music
    _track(name) {
        let el = this.tracks[name];
        if (el) return el;
        el = new window.Audio(`audio/music/${name}.mp3`);
        el.loop = true;
        el.preload = 'auto';
        const g = this.ctx.createGain();
        g.gain.value = 0;
        try { this.ctx.createMediaElementSource(el).connect(g); } catch { /* already routed */ }
        g.connect(this.musicBus);
        el._gain = g;
        el.addEventListener('error', () => {
            if (this.synthOnly) return;
            this.synthOnly = true;
            const w = this.current; this.current = null; this.play(w);
        });
        this.tracks[name] = el;
        return el;
    }

    /** Switch the music (null for silence). A name that isn't a track keeps the current music. */
    play(name) {
        if (name && !MUSIC.includes(name)) return;
        this.want = name;
        if (!this.ctx || this.current === name) return;
        this.current = name;
        const t = this.ctx.currentTime;
        for (const [n, el] of Object.entries(this.tracks)) {
            if (n === name) continue;
            el._gain.gain.cancelScheduledValues(t);
            el._gain.gain.setTargetAtTime(0, t, 0.5);
            setTimeout(() => { if (this.current !== n) el.pause(); }, 2600);
        }
        this.theme = null;
        if (!name) return;
        if (!this.synthOnly) {
            const el = this._track(name);
            el._gain.gain.cancelScheduledValues(t);
            el._gain.gain.setTargetAtTime(1, t, 0.7);
            el.play().catch(() => { /* blocked until a gesture, or missing: the error handler falls back */ });
            return;
        }
        this.theme = THEMES[name] ? name : 'tower';
        this.step = 0;
        this.nextT = t + 0.1;
    }

    _schedule() {
        const ctx = this.ctx;
        if (!ctx || ctx.state !== 'running' || !this.theme) return;
        const th = THEMES[this.theme];
        const spb = 60 / th.bpm / 2;
        while (this.nextT < ctx.currentTime + 0.3) {
            const t = this.nextT;
            const bar = Math.floor(this.step / 12) % th.prog.length;
            const [root, minor] = th.prog[bar];
            const sc = minor ? MINOR : MAJOR;
            this._tone('triangle', NOTE(root + sc[ARP[this.step % ARP.length]]), t, spb * 2.2, 0.035, this.musicBus);
            if (this.step % 12 === 0) for (const i of [0, 1, 2]) this._tone('sine', NOTE(root - 12 + sc[i]), t, spb * 12, 0.03, this.musicBus);
            this.step++;
            this.nextT += spb;
        }
    }

    _tone(type, freq, t, dur, vol, dest, to = null) {
        const o = this.ctx.createOscillator(), g = this.ctx.createGain();
        o.type = type;
        o.frequency.setValueAtTime(freq, t);
        if (to) o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + dur);
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(vol, t + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        o.connect(g); g.connect(dest);
        o.start(t); o.stop(t + dur + 0.05);
    }

    // ------------------------------------------------------------ effects
    _loadSfx(name) {
        fetch(`audio/sfx/${name}.mp3`).then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(r.status))))
            .then((b) => this.ctx.decodeAudioData(b)).then((buf) => { this.buffers[name] = buf; }).catch(() => { /* synth stands in */ });
    }

    /** Play an effect. `gap` drops repeats of the same effect closer together than that many seconds. */
    sfx(name, vol = 1, gap = 0.06) {
        if (!this.ok) return;
        const t = this.ctx.currentTime;
        if (t - (this.last[name] ?? -9) < gap) return;
        this.last[name] = t;
        const buf = this.buffers[name];
        if (buf) {
            const s = this.ctx.createBufferSource(), g = this.ctx.createGain();
            s.buffer = buf; g.gain.value = vol;
            s.connect(g); g.connect(this.sfxBus);
            s.start();
            return;
        }
        const B = this.sfxBus;
        const chord = (fs, d = 0.08, type = 'triangle', v = 0.08) => fs.forEach((f, i) => this._tone(type, f, t + i * d, 0.3, v * vol, B));
        switch (name) {
            case 'click': case 'flip': this._tone('triangle', 880, t, 0.06, 0.05 * vol, B); break;
            case 'page': this._tone('sine', 1400, t, 0.05, 0.03 * vol, B, 700); break;
            case 'turn': case 'push': case 'slide': this._tone('triangle', 260, t, 0.09, 0.07 * vol, B, 200); break;
            case 'pour': this._tone('sine', 500, t, 0.3, 0.05 * vol, B, 900); break;
            case 'solved': case 'power': chord([523, 659, 784, 1047, 1319], 0.1, 'sine', 0.08); break;
            case 'found': case 'chime': chord([1047, 1319, 1568], 0.07, 'sine', 0.05); break;
            case 'heart': chord([659, 784], 0.12, 'sine', 0.06); break;
            case 'bells': chord([523, 784, 1047, 784], 0.25, 'sine', 0.08); break;
            case 'caught': case 'ghost': this._tone('sawtooth', 330, t, 0.5, 0.05 * vol, B, 110); break;
            case 'bump': this._tone('square', 120, t, 0.08, 0.04 * vol, B, 90); break;
            default: this._tone('sawtooth', 110, t, 0.5, 0.06 * vol, B, 55);
        }
    }

    // ------------------------------------------------------------ voices
    /** Play the recorded clip for a line (stopping any other). */
    say(who, text) {
        this.stopVoice();
        if (!this.ctx || this.vol.voice <= 0) return false;
        const key = voiceKey(who, text);
        this.voiceKey = key;
        this.voiceEl.src = `audio/voice/${key}.mp3`;
        this.voiceEl.play().catch(() => { this.voiceKey = null; });
        return true;
    }

    stopVoice() {
        if (this.voiceEl && this.voiceKey) this.voiceEl.pause();
        this.voiceKey = null;
    }

    /** Effects for a batch of sim events. */
    onEvents(events) {
        for (const e of events) {
            switch (e.type) {
                case 'sfx': this.sfx(e.id); break;
                case 'music': this.play(e.id); break;
                case 'pz-push': this.sfx('push', 0.8); break;
                case 'pz-fill': this.sfx('stone'); break;
                case 'pz-slide': this.sfx('slide', 0.7); break;
                case 'pz-caught': this.sfx('caught'); break;
                case 'pz-flip': this.sfx('flip', 0.7); break;
                case 'pz-turn': this.sfx('turn', 0.7); break;
                case 'pz-pour': this.sfx('pour'); break;
                case 'pz-click': this.sfx('click', 0.7); break;
                case 'pz-step': case 'pz-wait': this.sfx('click', 0.25); break;
                case 'bump': this.sfx('bump', 0.6); break;
                case 'solved': this.sfx('solved'); break;
                case 'found': this.sfx('found', 0.8, 0.3); break;
                case 'stairs': this.sfx('stairs', 0.9, 0.3); break;
                case 'floor': this.sfx('stairs', 0.6, 0.3); break;
                case 'hint': this.sfx('chime', 0.6); break;
                case 'undo': case 'reset': case 'enter': this.sfx('page', 0.6); break;
                case 'romance': case 'gift': this.sfx('heart', 0.8, 0.3); break;
                case 'aff': if (e.d >= 2) this.sfx('heart', 0.5, 0.3); break;
                default: break;
            }
        }
    }
}

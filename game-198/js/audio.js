// Sound. The music, the effects and the voices were made with ElevenLabs (audio/, see dev/audio/README.md). Music plays
// through pairs of <audio> elements that crossfade over their own loop, routed into a gain node, so ../lib/page-audio.js
// still silences a hidden tab; effects are decoded buffers; a voice is one <audio> element. Anything that fails to load
// falls back to js/synth.js, which plays the same tunes and noises in code.

import { Synth } from './synth.js';
import { VOICED } from './voices.js';
import { voiceKey } from './voice-key.js';

export const MUSIC = ['title', 'day', 'class', 'night', 'tender', 'tense', 'bright'];
export const SFX = ['page', 'click', 'open', 'close', 'knock', 'door', 'window', 'crash', 'bell', 'coin', 'heart', 'gift', 'win', 'ok', 'fail',
    'slip', 'pour', 'turn', 'candle', 'lute', 'glass', 'drum'];
const LEVEL = { page: 0.4, click: 0.35, open: 0.4, close: 0.3, knock: 0.7, door: 0.55, window: 0.7, crash: 0.7, bell: 0.55, coin: 0.4, heart: 0.5, gift: 0.5, win: 0.5, ok: 0.45, fail: 0.5, slip: 0.45, turn: 0.45, candle: 0.6 };
const LUTE = 60, GLASS = 96;               // the recorded notes, as midi numbers
const LANE = [60, 64, 67, 72], RUNE = [84, 86, 88, 91, 93, 96, 98, 100];
const XFADE = 2.6;                                       // seconds a tune overlaps its own beginning
const rate = (want, have) => 2 ** ((want - have) / 12);

export class Audio {
    constructor() {
        this.ctx = null; this.vol = { sfx: 0.8, music: 0.6, voice: 0.9 };
        this.want = null; this.track = null; this.duck = 1; this.talk = 1;
        this.buf = {}; this.dead = new Set(); this.played = {}; this.synth = null;
        this.voice = null; this.key = null; this.stream = null;
    }
    init() {
        if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        const c = this.ctx = new AC(), comp = c.createDynamicsCompressor(), bus = () => { const g = c.createGain(); g.connect(comp); return g; };
        comp.threshold.value = -14; comp.ratio.value = 3; comp.connect(c.destination);
        this.sfxBus = bus(); this.musicBus = bus(); this.voiceBus = bus();
        this.synth = new Synth(c, this.sfxBus, this.musicBus);
        this.voice = new window.Audio(); this.voice.preload = 'auto';
        try { c.createMediaElementSource(this.voice).connect(this.voiceBus); } catch { /* plays at the element's own volume */ }
        for (const ev of ['ended', 'error']) this.voice.addEventListener(ev, () => this._quiet());
        for (const n of SFX) this._load(n);
        this.setVolumes();
        setInterval(() => this._loop(), 200);
        if (this.want) { const w = this.want; this.want = null; this.play(w); }
    }
    get ok() { return !!this.ctx && this.ctx.state === 'running'; }
    get playing() { return this.ok && this.track ? this.want : null; }
    get speaking() { return !!this.key; }
    /** True once the recordings are really in use (for the tests). */
    get recorded() { return !!this.track?.els?.some((e) => !e.paused && e.currentTime > 0) && Object.keys(this.buf).length === SFX.length; }

    setVolumes({ sfx = this.vol.sfx, music = this.vol.music, voice = this.vol.voice } = {}) {
        this.vol = { sfx, music, voice };
        if (!this.ctx) return;
        const t = this.ctx.currentTime;
        this.sfxBus.gain.setTargetAtTime(sfx, t, 0.02);
        this.musicBus.gain.setTargetAtTime(music * 0.62 * this.duck * this.talk, t, 0.18);
        this.voiceBus.gain.setTargetAtTime(voice * 1.25, t, 0.02);
    }
    /** Turn the music down while a tune of the player's own is being played. */
    setDuck(d) { if (this.duck !== d) { this.duck = d; this.setVolumes(); } }

    // ------------------------------------------------------------ music
    _el(name, tr) {
        const el = new window.Audio(`audio/music/${name}.mp3`), g = this.ctx.createGain();
        g.gain.value = 0; el.preload = 'auto'; el.gain_ = g;
        try { this.ctx.createMediaElementSource(el).connect(g); } catch { /* */ }
        g.connect(this.musicBus);
        el.addEventListener('error', () => { this.dead.add(name); if (this.track === tr && this.want === name) { this.track = { els: [] }; this.synth.play(name); } }, { once: true });
        return el;
    }
    _fade(el, to, secs) { const g = el.gain_.gain, t = this.ctx.currentTime; g.cancelScheduledValues(t); g.setValueAtTime(g.value, t); g.linearRampToValueAtTime(to, t + secs); }
    play(name) {
        if (this.want === name) return;
        this.want = name;
        if (!this.ctx) return;
        const old = this.track;
        if (old) for (const el of old.els) { this._fade(el, 0, 1.1); setTimeout(() => { el.pause(); el.removeAttribute('src'); el.gain_.disconnect(); }, 1300); }
        this.synth.play(null); this.track = null;
        if (!MUSIC.includes(name)) return;
        if (this.dead.has(name)) { this.track = { els: [] }; this.synth.play(name); return; }
        const tr = this.track = { els: [], i: 0 };
        tr.els.push(this._el(name, tr), this._el(name, tr));
        this._fade(tr.els[0], 1, 0.9);
        tr.els[0].play().catch(() => { /* waits for a gesture, or the error handler takes over */ });
    }
    /** Near the end of the tune, start it again underneath itself. */
    _loop() {
        const tr = this.track, el = tr?.els?.[tr.i];
        if (!el || !this.ok) return;
        if (el.paused && !el.ended && !document.hidden) { el.play().catch(() => {}); return; }
        if (!(el.duration > 0) || el.currentTime < el.duration - XFADE) return;
        const next = tr.els[tr.i = 1 - tr.i];
        next.currentTime = 0; next.play().catch(() => {});
        this._fade(next, 1, XFADE * 0.8); this._fade(el, 0, XFADE);
    }

    // ------------------------------------------------------------ voices
    /** Speak a line if it was recorded. Returns true if it will be heard. */
    say(who, text) {
        this.stopVoice();
        const k = voiceKey(who, text);
        if (!this.ctx || !VOICED.has(k) || this.vol.voice <= 0) return false;
        this.key = k; this.played.voice = (this.played.voice || 0) + 1;
        this.voice.src = `audio/vo/${k}.mp3`;
        this.voice.play().catch(() => { if (this.key === k) this._quiet(); });
        this.talk = 0.55; this.setVolumes();                 // the music leans back while somebody talks
        return true;
    }
    stopVoice() { if (this.key) { this.voice.pause(); this._quiet(); } }
    _quiet() { this.key = null; if (this.talk !== 1) { this.talk = 1; this.setVolumes(); } }

    // ------------------------------------------------------------ effects
    async _load(n) { try { const r = await fetch(`audio/sfx/${n}.mp3`); if (r.ok) this.buf[n] = await this.ctx.decodeAudioData(await r.arrayBuffer()); } catch { /* the synth stands in */ } }
    _hit(n, vol, speed = 1, loop = false) {
        const s = this.ctx.createBufferSource(), g = this.ctx.createGain();
        s.buffer = this.buf[n]; s.playbackRate.value = speed; s.loop = loop; if (loop) { s.loopStart = 0.3; s.loopEnd = 2.6; } g.gain.value = vol; s.connect(g); g.connect(this.sfxBus); s.start();
        return { s, g };
    }
    sfx(name, x = 0) {
        this.played[name] = (this.played[name] || 0) + 1;
        if (!this.ok) return;
        const B = this.buf;
        if (name in LEVEL && B[name]) { if (name === 'turn' && x > 0 && B.candle) this._hit('candle', LEVEL.candle); this._hit(name, LEVEL[name], name === 'page' ? 0.94 + Math.random() * 0.14 : 1); return; }
        if (name === 'dot' && B.glass) { this._hit('glass', 0.55, rate(RUNE[Math.min(7, x)], GLASS)); return; }
        if (name === 'note' && B.lute) { this._hit('lute', x.q === 2 ? 0.75 : 0.5, rate(LANE[x.lane], LUTE)); if (x.q === 2 && B.glass) this._hit('glass', 0.16, rate(LANE[x.lane] + 36, GLASS)); return; }
        if (name === 'pluck' && B.lute) { this._hit('lute', 0.16, rate(LANE[x] - 13, LUTE)); return; }
        if (name === 'beat' && B.drum) { this._hit('drum', x % 4 === 0 ? 0.5 : 0.26, x % 4 === 0 ? 0.95 : 1.12); return; }
        if (name === 'pour' && B.pour) { this.endPour(); this.stream = this._hit('pour', 0.55, 1, true); return; }
        if (name === 'trickle' && this.stream) { this.stream.s.playbackRate.value = 0.85 + x * 0.5; return; }         // it rises as the glass fills
        if (name === 'poured' && B.glass) { if (x > 0.6) { this._hit('glass', 0.5, rate(88, GLASS)); if (x > 0.9) setTimeout(() => this._hit('glass', 0.5, rate(95, GLASS)), 90); } else this._hit('fail', 0.35, 1.2); return; }
        this.synth.sfx(name, x);
    }
    endPour() { if (!this.stream) return; const { s, g } = this.stream, t = this.ctx.currentTime; this.stream = null; g.gain.setTargetAtTime(0, t, 0.03); s.stop(t + 0.2); }
}

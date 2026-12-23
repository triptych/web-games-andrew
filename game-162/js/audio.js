// SAGEBOUND — sound. Music, effects and voices were generated with ElevenLabs (audio/*.mp3, see dev/audio/README.md).
// Effects play from AudioBuffers; music streams through <audio> elements routed into a gain node and crossfades;
// voice lines load when a scene needs them. A small synth stands in for any effect file that can't be loaded.
// The context is made on the first gesture; ../lib/page-audio.js suspends it in a hidden tab.

const SFX = ['hit', 'crit', 'fire', 'frost', 'storm', 'earth', 'tide', 'gale', 'light', 'shadow', 'arcane', 'heal', 'buff', 'debuff', 'ko',
    'encounter', 'chest', 'coins', 'stairs', 'trap', 'levelup', 'splash', 'catch', 'cook', 'forge', 'dig', 'gift', 'flee', 'bell'];
const STINGS = new Set(['victory']);
const EL_SFX = { fire: 'fire', frost: 'frost', storm: 'storm', earth: 'earth', tide: 'tide', gale: 'gale', light: 'light', shadow: 'shadow', arcane: 'arcane' };

export class Audio {
    constructor() {
        this.ctx = null;
        this.sfxVol = 0.8; this.musicVol = 0.55; this.voiceVol = 0.9;
        this.buffers = {};
        this.loading = {};
        this.tracks = {};
        this.current = null; this.want = null;
        this.voiceSrc = null;
        this.lastHit = 0;
    }
    get ok() { return !!this.ctx && this.ctx.state === 'running'; }

    init() {
        if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        const ctx = this.ctx = new AC();
        const comp = ctx.createDynamicsCompressor();
        comp.threshold.value = -12; comp.ratio.value = 4;
        comp.connect(ctx.destination);
        this.sfx = ctx.createGain(); this.sfx.gain.value = this.sfxVol; this.sfx.connect(comp);
        this.music = ctx.createGain(); this.music.gain.value = this.musicVol * 0.6; this.music.connect(comp);
        this.voice = ctx.createGain(); this.voice.gain.value = this.voiceVol; this.voice.connect(comp);
        for (const n of SFX) this.fetch('sfx-' + n);
        if (this.want) { const w = this.want; this.want = null; this.play(w); }
    }
    fetch(name) {
        if (!this.ctx || this.buffers[name] || this.loading[name]) return this.loading[name];
        this.loading[name] = fetch(`audio/${name}.mp3`).then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(r.status))))
            .then((b) => this.ctx.decodeAudioData(b)).then((buf) => { this.buffers[name] = buf; return buf; }).catch(() => null);
        return this.loading[name];
    }
    setVolumes(sfx, music, voice = this.voiceVol) {
        this.sfxVol = sfx; this.musicVol = music; this.voiceVol = voice;
        if (!this.ctx) return;
        const t = this.ctx.currentTime;
        this.sfx.gain.setTargetAtTime(sfx, t, 0.02);
        this.music.gain.setTargetAtTime(music * 0.6, t, 0.05);
        this.voice.gain.setTargetAtTime(voice, t, 0.02);
    }

    clip(name, { vol = 1, rate = 1, delay = 0 } = {}) {
        const buf = this.buffers['sfx-' + name];
        if (!this.ok || !buf) return false;
        const s = this.ctx.createBufferSource(), g = this.ctx.createGain();
        s.buffer = buf; s.playbackRate.value = rate; g.gain.value = vol;
        s.connect(g); g.connect(this.sfx);
        s.start(this.ctx.currentTime + delay);
        return true;
    }
    tone({ freq = 440, to = freq, dur = 0.12, type = 'square', vol = 0.06, delay = 0 } = {}) {
        if (!this.ok) return;
        const t = this.ctx.currentTime + delay;
        const o = this.ctx.createOscillator(), g = this.ctx.createGain();
        o.type = type;
        o.frequency.setValueAtTime(freq, t);
        o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + dur);
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(vol, t + 0.008);
        g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        o.connect(g); g.connect(this.sfx);
        o.start(t); o.stop(t + dur + 0.02);
    }
    blip(kind) {
        if (kind === 'move') this.tone({ freq: 880, dur: 0.04, vol: 0.03 });
        else if (kind === 'ok') { this.tone({ freq: 988, dur: 0.06, vol: 0.05 }); this.tone({ freq: 1319, dur: 0.08, vol: 0.05, delay: 0.05 }); }
        else if (kind === 'back') this.tone({ freq: 660, to: 440, dur: 0.08, vol: 0.05 });
        else if (kind === 'nope') this.tone({ freq: 200, to: 160, dur: 0.14, type: 'triangle', vol: 0.09 });
        else if (kind === 'bump') this.tone({ freq: 120, to: 90, dur: 0.06, type: 'triangle', vol: 0.06 });
        else if (kind === 'step') this.tone({ freq: 180, to: 150, dur: 0.03, type: 'triangle', vol: 0.025 });
    }

    // ------------------------------------------------------------------ voices
    /** Play a recorded line; returns a promise of its duration in seconds (0 when there is no recording). */
    async say(vo) {
        this.hush();
        if (!vo || !this.ctx) return 0;
        const buf = this.buffers['vo-' + vo] || await this.fetch('vo-' + vo);
        if (!buf || !this.ok) return 0;
        const s = this.ctx.createBufferSource();
        s.buffer = buf;
        s.connect(this.voice);
        s.start();
        this.voiceSrc = s;
        this.duck(true, buf.duration);
        return buf.duration;
    }
    prefetch(vos) { for (const v of vos) if (v) this.fetch('vo-' + v); }
    hush() { if (this.voiceSrc) { try { this.voiceSrc.stop(); } catch { /* ended */ } this.voiceSrc = null; this.duck(false); } }
    duck(on, dur = 0) {
        if (!this.ctx) return;
        const t = this.ctx.currentTime, base = this.musicVol * 0.6;
        this.music.gain.cancelScheduledValues(t);
        this.music.gain.setTargetAtTime(on ? base * 0.45 : base, t, 0.15);
        if (on && dur) this.music.gain.setTargetAtTime(base, t + dur, 0.4);
    }

    // ------------------------------------------------------------------ music
    _track(name) {
        let el = this.tracks[name];
        if (el) return el;
        el = new window.Audio(`audio/music-${name}.mp3`);
        el.loop = !STINGS.has(name);
        el.preload = 'auto';
        const g = this.ctx.createGain();
        g.gain.value = 0;
        try { this.ctx.createMediaElementSource(el).connect(g); } catch { /* already connected */ }
        g.connect(this.music);
        el._gain = g;
        this.tracks[name] = el;
        return el;
    }
    play(name) {
        this.want = name;
        if (!this.ctx || this.current === name) return;
        const prev = this.current;
        this.current = name;
        const t = this.ctx.currentTime;
        for (const [n, el] of Object.entries(this.tracks)) {
            if (n === name) continue;
            el._gain.gain.setTargetAtTime(0, t, 0.35);
            setTimeout(() => { if (this.current !== n) el.pause(); }, 1600);
        }
        if (!name) return;
        const el = this._track(name);
        if (STINGS.has(name) || el.ended || (prev !== name && ['battle', 'boss', 'final', 'sage'].includes(name))) el.currentTime = 0;
        el._gain.gain.cancelScheduledValues(t);
        el._gain.gain.setTargetAtTime(1, t, STINGS.has(name) ? 0.01 : 0.5);
        el.play().catch(() => { /* autoplay */ });
    }

    // ------------------------------------------------------------------ simulation events
    onEvents(G, events) {
        for (const e of events) {
            switch (e.type) {
                case 'bstart': this.clip('encounter', { vol: 0.8 }) || this.tone({ freq: 220, to: 880, dur: 0.4, vol: 0.08 }); break;
                case 'bend':
                    if (e.how === 'win' || e.how === 'escaped') this.play('victory');
                    else if (e.how === 'fled') this.clip('flee', { vol: 0.7 });
                    break;
                case 'levelup': case 'classup': this.clip('levelup', { vol: 0.8 }) || [0, 0.08, 0.16].forEach((d, i) => this.tone({ freq: 660 * (1 + i * 0.25), dur: 0.2, vol: 0.06, delay: d })); break;
                case 'chest': this.clip('chest', { vol: 0.8 }); break;
                case 'gather': this.clip('dig', { vol: 0.7 }); break;
                case 'stairs': case 'floor': this.clip('stairs', { vol: 0.6 }); break;
                case 'trap': this.clip('trap', { vol: 0.8 }); break;
                case 'phurt': this.clip('hit', { vol: 0.4, rate: 0.8 }); break;
                case 'bump': this.blip('bump'); break;
                case 'dmove': case 'tmove': this.blip('step'); break;
                case 'buy': case 'sell': case 'quest': this.clip('coins', { vol: 0.7 }) || this.blip('ok'); break;
                case 'forge': this.clip('forge', { vol: 0.8, rate: e.ok ? 1 : 0.8 }); break;
                case 'craft': this.clip('forge', { vol: 0.5, rate: 1.3 }); break;
                case 'cook': case 'eat': this.clip('cook', { vol: 0.8 }); break;
                case 'bite': this.clip('splash', { vol: 0.7 }); break;
                case 'catch': this.clip('catch', { vol: 0.8 }); break;
                case 'escape': this.clip('splash', { vol: 0.5, rate: 0.8 }); break;
                case 'harvest': case 'plant': this.clip('dig', { vol: 0.5 }); break;
                case 'water': this.clip('splash', { vol: 0.4, rate: 1.4 }); break;
                case 'rest': this.clip('heal', { vol: 0.6 }); break;
                case 'fieldheal': this.clip('heal', { vol: 0.6 }); break;
                case 'sage': this.clip('gift', { vol: 0.9 }); this.clip('bell', { vol: 0.7, delay: 0.6 }); break;
                case 'solve': case 'unlock': case 'checkpoint': this.clip('gift', { vol: 0.5, rate: 1.2 }); break;
                case 'lit': this.clip('fire', { vol: 0.4 }); break;
                case 'lever': case 'push': this.blip('bump'); break;
                case 'spring': this.clip('heal', { vol: 0.6 }); break;
                case 'recruit': this.clip('levelup', { vol: 0.5 }); break;
                case 'ending': this.clip('bell', { vol: 1 }); break;
                default: break;
            }
        }
    }
    /** A battle event as it plays out on screen (the view calls this, so sound and picture agree). */
    onBattleBeat(e) {
        switch (e.type) {
            case 'hit': {
                if (e.miss) { this.tone({ freq: 500, to: 300, dur: 0.08, vol: 0.03 }); break; }
                const now = this.ctx?.currentTime || 0;
                if (now - this.lastHit < 0.06) break;
                this.lastHit = now;
                if (e.el && EL_SFX[e.el]) this.clip(EL_SFX[e.el], { vol: 0.65 }) || this.clip('hit');
                else this.clip(e.crit ? 'crit' : 'hit', { vol: e.crit ? 0.9 : 0.7, rate: 0.95 + (e.dmg % 7) * 0.015 }) || this.tone({ freq: 200, to: 80, dur: 0.1, type: 'sawtooth', vol: 0.07 });
                break;
            }
            case 'heal': this.clip('heal', { vol: 0.55 }); break;
            case 'status': if (e.on) this.clip(['guard', 'regen', 'haste', 'ward', 'focus', 'barrier', 'protect', 'shell', 'veil'].some((s) => e.st.startsWith(s)) || e.st.startsWith('en') ? 'buff' : 'debuff', { vol: 0.45 }); break;
            case 'ko': this.clip('ko', { vol: 0.7 }); break;
            case 'revive': this.clip('heal', { vol: 0.7, rate: 1.2 }); break;
            case 'song': this.clip('heal', { vol: 0.7, rate: 1.1 }); break;
            case 'transform': this.clip('shadow', { vol: 1, rate: 0.7 }); break;
            case 'enrage': this.clip('debuff', { vol: 0.8, rate: 0.7 }); break;
            case 'flee': if (e.ok) this.clip('flee', { vol: 0.7 }); break;
            case 'mflee': this.clip('flee', { vol: 0.5 }); break;
            default: break;
        }
    }
}

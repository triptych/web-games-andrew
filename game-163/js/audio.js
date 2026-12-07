// PAGEFORGE — sound. Music and effects were generated with ElevenLabs (audio/*.mp3, see audio/README.md).
// Effects play from decoded buffers; music streams through <audio> elements and crossfades.
// A tiny synth stands in for any effect file that can't be loaded. The context is made on the
// first gesture; ../lib/page-audio.js suspends it in a hidden tab.

const SFX = ['place', 'rotate', 'erase', 'run', 'mix', 'deliver', 'jam', 'pagewin', 'unlock', 'turn', 'freed'];
const TRACKS = { title: 'music-title', a: 'music-puzzle-a', b: 'music-puzzle-b', freed: 'music-freed' };

export class Audio {
    constructor() {
        this.ctx = null; this.sfxVol = 0.8; this.musicVol = 0.5;
        this.buffers = {}; this.loading = {};
        this.want = null; this.cur = null; this.els = {};
        this.last = {};
    }
    get ok() { return !!this.ctx && this.ctx.state === 'running'; }

    init() {
        if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        const ctx = this.ctx = new AC();
        const comp = ctx.createDynamicsCompressor();
        comp.threshold.value = -12; comp.ratio.value = 4; comp.connect(ctx.destination);
        this.sfx = ctx.createGain(); this.sfx.gain.value = this.sfxVol; this.sfx.connect(comp);
        this.music = ctx.createGain(); this.music.gain.value = this.musicVol; this.music.connect(comp);
        for (const n of SFX) this.fetchSfx(n);
        if (this.want) { const w = this.want; this.want = null; this.playMusic(w); }
    }
    fetchSfx(n) {
        fetch(`audio/sfx-${n}.mp3`).then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(r.status))))
            .then((b) => this.ctx.decodeAudioData(b)).then((buf) => { this.buffers[n] = buf; }).catch(() => { /* synth fallback */ });
    }
    setVolumes(sfx, music) {
        this.sfxVol = sfx; this.musicVol = music;
        if (!this.ctx) return;
        const t = this.ctx.currentTime;
        this.sfx.gain.setTargetAtTime(sfx, t, 0.02);
        this.music.gain.setTargetAtTime(music, t, 0.05);
    }

    clip(name, { vol = 1, rate = 1 } = {}) {
        const buf = this.buffers[name];
        if (!this.ok || !buf) return false;
        const s = this.ctx.createBufferSource(), g = this.ctx.createGain();
        s.buffer = buf; s.playbackRate.value = rate; g.gain.value = vol;
        s.connect(g); g.connect(this.sfx); s.start();
        return true;
    }
    tone({ freq = 440, to = freq, dur = 0.12, type = 'sine', vol = 0.08, delay = 0 } = {}) {
        if (!this.ok) return;
        const t = this.ctx.currentTime + delay;
        const o = this.ctx.createOscillator(), g = this.ctx.createGain();
        o.type = type; o.frequency.setValueAtTime(freq, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + dur);
        g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        o.connect(g); g.connect(this.sfx); o.start(t); o.stop(t + dur + 0.02);
    }
    fallback(n) {
        const f = {
            place: () => this.tone({ freq: 520, to: 700, dur: 0.07 }), rotate: () => this.tone({ freq: 660, dur: 0.05, type: 'triangle' }),
            erase: () => this.tone({ freq: 400, to: 200, dur: 0.1, type: 'triangle' }), run: () => this.tone({ freq: 300, to: 600, dur: 0.2 }),
            mix: () => this.tone({ freq: 780, to: 1040, dur: 0.12 }), deliver: () => this.tone({ freq: 1040, to: 1400, dur: 0.1 }),
            jam: () => this.tone({ freq: 180, to: 90, dur: 0.4, type: 'sawtooth', vol: 0.06 }),
            pagewin: () => [523, 659, 784, 1047].forEach((q, i) => this.tone({ freq: q, dur: 0.2, delay: i * 0.1 })),
            unlock: () => [784, 988, 1319].forEach((q, i) => this.tone({ freq: q, dur: 0.18, delay: i * 0.08 })),
            turn: () => this.tone({ freq: 300, to: 500, dur: 0.15, type: 'triangle' }),
            freed: () => [523, 659, 784, 1047, 1319].forEach((q, i) => this.tone({ freq: q, dur: 0.3, delay: i * 0.12 })),
        };
        f[n]?.();
    }
    /** play an effect; rapid repeats of the same one are thinned so a busy machine is not a wall of noise */
    sfxPlay(n, opts) {
        if (!this.ok) return;
        const now = performance.now();
        if (now - (this.last[n] || 0) < 60) return;
        this.last[n] = now;
        if (!this.clip(n, opts)) this.fallback(n);
    }
    event(e) {
        switch (e.type) {
            case 'place': this.sfxPlay('place', { rate: 0.95 + (e.x * 7 + e.y * 3) % 5 * 0.03 }); break;
            case 'rotate': this.sfxPlay('rotate'); break;
            case 'erase': this.sfxPlay('erase'); break;
            case 'run': this.sfxPlay('run'); break;
            case 'mix': case 'split': this.sfxPlay('mix', { vol: 0.8 }); break;
            case 'deliver': this.sfxPlay('deliver', { vol: 0.9 }); break;
            case 'jam': this.sfxPlay('jam'); break;
            case 'pagewin': this.sfxPlay('pagewin'); break;
            case 'unlock': this.sfxPlay('unlock'); break;
            case 'open': this.sfxPlay('turn'); break;
            case 'freed': this.sfxPlay('freed'); break;
        }
    }

    playMusic(key) {
        if (key === this.cur) return;
        if (!this.ctx) { this.want = key; return; }
        const prev = this.cur && this.els[this.cur];
        this.cur = key;
        if (prev) this.fadeOut(prev);
        if (!key) return;
        let el = this.els[key];
        if (!el) {
            el = new window.Audio(`audio/${TRACKS[key]}.mp3`);
            el.loop = key !== 'freed'; el.preload = 'auto';
            try { const src = this.ctx.createMediaElementSource(el); src.connect(this.music); } catch { /* element already routed */ }
            this.els[key] = el;
        }
        el.volume = 0; el.currentTime = 0;
        el.play().catch(() => { /* needs a gesture; retried on the next one */ });
        this.fadeTo(el, 1);
    }
    fadeTo(el, v) {
        clearInterval(el._f);
        el._f = setInterval(() => {
            el.volume = Math.min(1, Math.max(0, el.volume + (v > el.volume ? 0.05 : -0.05)));
            if (Math.abs(el.volume - v) < 0.051) { el.volume = v; clearInterval(el._f); }
        }, 60);
    }
    fadeOut(el) { this.fadeTo(el, 0); setTimeout(() => { if (el.volume === 0) el.pause(); }, 1500); }
}

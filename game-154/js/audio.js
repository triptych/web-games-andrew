// Sound. Effects are procedural Web Audio and answer simulation events. Music is two ElevenLabs
// tracks (audio/music-attic.mp3 while collecting, audio/music-story.mp3 on the title and in Bixie's
// scenes) played by <audio> elements routed through this context, crossfaded on a theme change; if
// a track can't load, the old synth music-box loop plays instead. The context is made on the first gesture, and ../lib/page-audio.js suspends
// it while the tab is hidden.

const PENTA = [0, 2, 4, 7, 9];
const mtof = (m) => 440 * 2 ** ((m - 69) / 12);

export class Audio {
    constructor() {
        this.ctx = null;
        this.sfxVol = 0.8;
        this.musicVol = 0.5;
        this.lastCoin = 0;
        this.tracks = {};         // theme -> { el, gain }
        this.theme = null;
        this.wanted = null;
        this.fallback = false;    // a track failed to load: the synth loop plays instead
    }

    musicLevel() { return this.fallback ? 0.35 : 0.6; }

    // ------------------------------------------------------------------ music
    track(name) {
        if (this.tracks[name]) return this.tracks[name];
        const el = document.createElement('audio');
        el.src = `audio/music-${name}.mp3`;
        el.loop = true;
        el.preload = 'auto';
        el.addEventListener('error', () => this.useSynth());
        const gain = this.ctx.createGain();
        gain.gain.value = 0;
        try { this.ctx.createMediaElementSource(el).connect(gain); } catch { /* already wired */ }
        gain.connect(this.music);
        this.tracks[name] = { el, gain };
        return this.tracks[name];
    }

    /** 'attic' or 'story'. Called every frame; crossfades only when the theme changes. */
    setTheme(name, force = false) {
        this.wanted = name;
        if (!this.ctx || this.fallback || (!force && this.theme === name)) return;
        this.theme = name;
        const t = this.ctx.currentTime;
        for (const [k, tr] of Object.entries(this.tracks)) {
            if (k === name) continue;
            tr.gain.gain.setTargetAtTime(0, t, 0.45);
            clearTimeout(tr.stopT);
            tr.stopT = setTimeout(() => tr.el.pause(), 2500);
        }
        const tr = this.track(name);
        clearTimeout(tr.stopT);
        tr.gain.gain.setTargetAtTime(1, t, 0.5);
        const p = tr.el.play();
        if (p && p.catch) p.catch(() => { /* not allowed yet: the next gesture's init() retries */ this.theme = null; });
    }

    useSynth() {
        if (this.fallback) return;
        this.fallback = true;
        for (const tr of Object.values(this.tracks)) tr.el.pause();
        if (this.ctx) { this.music.gain.value = this.musicVol * this.musicLevel(); this.startMusic(); }
    }

    init() {
        if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); if (!this.theme && this.wanted) this.setTheme(this.wanted); return; }
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        const ctx = this.ctx = new AC();
        const comp = ctx.createDynamicsCompressor();
        comp.threshold.value = -16; comp.ratio.value = 4;
        comp.connect(ctx.destination);
        this.sfx = ctx.createGain(); this.sfx.gain.value = this.sfxVol; this.sfx.connect(comp);
        this.music = ctx.createGain(); this.music.gain.value = this.musicVol * this.musicLevel(); this.music.connect(comp);
        // a short reverb from a decaying noise burst, for the music box and the sparkles
        const len = ctx.sampleRate * 1.6, ir = ctx.createBuffer(2, len, ctx.sampleRate);
        for (let ch = 0; ch < 2; ch++) {
            const d = ir.getChannelData(ch);
            for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 2.6;
        }
        this.verb = ctx.createConvolver(); this.verb.buffer = ir;
        this.wet = ctx.createGain(); this.wet.gain.value = 0.28;
        this.verb.connect(this.wet); this.wet.connect(comp);
        this.noise = ctx.createBuffer(1, ctx.sampleRate * 0.5, ctx.sampleRate);
        const nd = this.noise.getChannelData(0);
        for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
        this.setTheme(this.wanted || 'story', true);
    }

    setVolumes(sfx, music) {
        this.sfxVol = sfx; this.musicVol = music;
        if (!this.ctx) return;
        this.sfx.gain.setTargetAtTime(sfx, this.ctx.currentTime, 0.02);
        this.music.gain.setTargetAtTime(music * this.musicLevel(), this.ctx.currentTime, 0.05);
    }

    get ok() { return this.ctx && this.ctx.state === 'running'; }

    tone({ freq = 440, to = freq, dur = 0.12, type = 'sine', vol = 0.2, delay = 0, bus = this.sfx, verb = 0 } = {}) {
        if (!this.ok) return;
        const t = this.ctx.currentTime + delay;
        const o = this.ctx.createOscillator(), g = this.ctx.createGain();
        o.type = type;
        o.frequency.setValueAtTime(freq, t);
        if (to !== freq) o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + dur);
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(vol, t + 0.008);
        g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        o.connect(g); g.connect(bus);
        if (verb) { const s = this.ctx.createGain(); s.gain.value = verb; g.connect(s); s.connect(this.verb); }
        o.start(t); o.stop(t + dur + 0.02);
    }

    thump(freq = 110, vol = 0.35, delay = 0) {
        if (!this.ok) return;
        const t = this.ctx.currentTime + delay;
        const src = this.ctx.createBufferSource(); src.buffer = this.noise;
        const f = this.ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 500;
        const g = this.ctx.createGain();
        g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.18);
        src.connect(f); f.connect(g); g.connect(this.sfx);
        src.start(t); src.stop(t + 0.2);
        this.tone({ freq, to: freq * 0.55, dur: 0.16, type: 'triangle', vol: vol * 0.8, delay });
    }

    /** The idle chest rattling: three soft wooden knocks and a faint tinkle. */
    rattle() {
        if (!this.ok) return;
        for (let i = 0; i < 3; i++) {
            const t = this.ctx.currentTime + i * 0.09;
            const src = this.ctx.createBufferSource(); src.buffer = this.noise;
            const f = this.ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 900 + i * 120; f.Q.value = 3;
            const g = this.ctx.createGain();
            g.gain.setValueAtTime(0.12, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.06);
            src.connect(f); f.connect(g); g.connect(this.sfx);
            src.start(t, Math.random() * 0.3); src.stop(t + 0.07);
        }
        this.tone({ freq: 2093, dur: 0.25, type: 'sine', vol: 0.03, delay: 0.3, verb: 0.6 });
    }

    coin(delay = 0) {
        this.tone({ freq: 1760, dur: 0.09, type: 'square', vol: 0.05, delay });
        this.tone({ freq: 2637, dur: 0.22, type: 'sine', vol: 0.09, delay: delay + 0.05, verb: 0.3 });
    }

    ui(kind) {
        if (kind === 'click') this.tone({ freq: 720, dur: 0.05, type: 'triangle', vol: 0.1 });
        else if (kind === 'open') this.tone({ freq: 520, to: 780, dur: 0.09, type: 'triangle', vol: 0.1 });
        else if (kind === 'close') this.tone({ freq: 780, to: 520, dur: 0.09, type: 'triangle', vol: 0.1 });
        else if (kind === 'deny') { this.tone({ freq: 200, dur: 0.12, type: 'square', vol: 0.06 }); this.tone({ freq: 160, dur: 0.16, type: 'square', vol: 0.06, delay: 0.1 }); }
    }

    onEvents(G, events) {
        if (!this.ok) return;
        let coins = 0;
        for (const e of events) {
            if (e.type === 'open') {
                this.thump(95 + Math.random() * 20, 0.3);
                // an arpeggio that climbs higher and longer for rarer finds
                const n = 2 + e.rarity + (e.color >= 4 ? 2 : 0) + (e.lucky ? 2 : 0);
                const root = 72 + (e.color === 5 ? 5 : 0);
                for (let i = 0; i < n; i++) {
                    const m = root + 12 * Math.floor(i / 5) + PENTA[i % 5];
                    this.tone({ freq: mtof(m), dur: 0.22 + e.rarity * 0.05, type: 'sine', vol: 0.12, delay: 0.06 + i * 0.055, verb: 0.5 });
                }
                if (e.isNew) this.tone({ freq: mtof(91), dur: 0.3, type: 'triangle', vol: 0.06, delay: 0.06 + n * 0.055, verb: 0.6 });
            } else if (e.type === 'keep') {
                this.tone({ freq: e.isNew ? 660 : 440, to: e.isNew ? 1320 : 660, dur: 0.14, type: 'triangle', vol: 0.12, verb: 0.2 });
            } else if (e.type === 'sell') coins++;
            else if (e.type === 'set') {
                [0, 4, 7, 12, 16].forEach((s, i) => this.tone({ freq: mtof(67 + s), dur: 0.35, type: 'triangle', vol: 0.12, delay: 0.12 + i * 0.09, verb: 0.5 }));
                coins += 3;
            } else if (e.type === 'tier' || e.type === 'rank' || e.type === 'curator') {
                [0, 7, 12, 16, 19, 24].forEach((s, i) => this.tone({ freq: mtof(60 + s), dur: 0.5, type: 'sawtooth', vol: 0.05, delay: i * 0.08, verb: 0.6 }));
                [0, 7, 12, 16, 19, 24].forEach((s, i) => this.tone({ freq: mtof(72 + s), dur: 0.5, type: 'sine', vol: 0.08, delay: i * 0.08, verb: 0.6 }));
            } else if (e.type === 'upgrade') {
                this.tone({ freq: 523, to: 1046, dur: 0.25, type: 'triangle', vol: 0.12, verb: 0.4 });
            } else if (e.type === 'tradeup' || e.type === 'buy') {
                this.thump(140, 0.2);
                [0, 5, 9].forEach((s, i) => this.tone({ freq: mtof(76 + s), dur: 0.2, vol: 0.1, delay: 0.05 + i * 0.07, verb: 0.4 }));
            } else if (e.type === 'deny' || e.type === 'full') this.ui('deny');
        }
        for (let i = 0; i < Math.min(coins, 4); i++) this.coin(i * 0.06);
    }

    // ------------------------------------------------------------------ the fallback music box
    startMusic() {
        if (this.musicTimer) return;
        const ctx = this.ctx;
        const bpm = 84, step = 60 / bpm / 2;
        // a gentle I-vi-IV-V in C, played as a slow music-box arpeggio
        const chords = [[60, 64, 67], [57, 60, 64], [53, 57, 60], [55, 59, 62]];
        let n = 0, next = ctx.currentTime + 0.2;
        const tick = () => {
            if (ctx.state === 'running') {
                while (next < ctx.currentTime + 0.4) {
                    const bar = Math.floor(n / 8) % 4, beat = n % 8;
                    const ch = chords[bar];
                    if (beat === 0) this.musicNote(ch[0] - 12, next, 1.6, 0.12);
                    const pat = [0, 1, 2, 1, 2, 0, 1, 2];
                    const m = ch[pat[beat]] + 12 + (beat === 4 ? 12 : 0);
                    if (beat !== 7 || bar === 3) this.musicNote(m, next, 0.9, beat === 0 ? 0.09 : 0.06);
                    n++;
                    next += step;
                }
            } else next = ctx.currentTime + 0.2;
            this.musicTimer = setTimeout(tick, 120);
        };
        tick();
    }

    musicNote(m, t, dur, vol) {
        const ctx = this.ctx;
        const o = ctx.createOscillator(), o2 = ctx.createOscillator(), g = ctx.createGain();
        o.type = 'sine'; o2.type = 'sine';
        o.frequency.value = mtof(m); o2.frequency.value = mtof(m) * 4.01;
        const g2 = ctx.createGain(); g2.gain.value = 0.12;
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(vol, t + 0.006);
        g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        o.connect(g); o2.connect(g2); g2.connect(g);
        g.connect(this.music);
        const s = ctx.createGain(); s.gain.value = 0.5; g.connect(s); s.connect(this.verb);
        o.start(t); o2.start(t); o.stop(t + dur + 0.05); o2.stop(t + dur + 0.05);
    }
}

// Sound. ElevenLabs recordings (music, effects, god voices) when assets/audio/manifest.json lists them,
// and a Web Audio synth for everything else, so the game is never silent and never blocked on a download.
//
// The context is made on the first user gesture (browsers block audio before one); ../lib/page-audio.js
// suspends it while the tab is hidden. Music plays through <audio> elements routed into a gain node,
// so that suspend still silences it.

const MANIFEST = new URL('../assets/audio/manifest.json', import.meta.url);

export class Audio {
    constructor() {
        this.ctx = null;
        this.vol = { sfx: 0.8, music: 0.6, voice: 0.9 };
        this.buffers = {};                  // 'sfx/raise' | 'voice/sky-meet' → AudioBuffer
        this.manifest = { sfx: {}, voice: {}, music: {} };
        this.music = {};                    // theme → { el, gain }
        this.theme = null;
        this.voiceSrc = null;
        this.voiceUntil = 0;
        this.loaded = false;
        this.padTimer = 0;
        this.padStep = 0;
    }

    init() {
        if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        const ctx = this.ctx = new AC();
        const comp = ctx.createDynamicsCompressor();
        comp.threshold.value = -14; comp.ratio.value = 4;
        comp.connect(ctx.destination);
        const bus = (v) => { const g = ctx.createGain(); g.gain.value = v; g.connect(comp); return g; };
        this.sfxBus = bus(this.vol.sfx);
        this.musicBus = bus(this.vol.music * 0.5);
        this.voiceBus = bus(this.vol.voice);
        this.loadAssets();
        if (this.theme) this.setTheme(this.theme, true);
    }

    setVolumes(sfx, music, voice = this.vol.voice) {
        this.vol = { sfx, music, voice };
        if (!this.ctx) return;
        const t = this.ctx.currentTime;
        this.sfxBus.gain.setTargetAtTime(sfx, t, 0.02);
        this.musicBus.gain.setTargetAtTime(music * 0.5, t, 0.02);
        this.voiceBus.gain.setTargetAtTime(voice, t, 0.02);
    }

    // ------------------------------------------------------------------ recordings
    async loadAssets() {
        if (this.loaded) return;
        this.loaded = true;
        try {
            const res = await fetch(MANIFEST);
            if (!res.ok) return;
            this.manifest = { sfx: {}, voice: {}, music: {}, ...(await res.json()) };
        } catch { return; }
        const base = new URL('../assets/audio/', import.meta.url);
        const jobs = [];
        for (const group of ['sfx', 'voice']) {
            for (const [name, file] of Object.entries(this.manifest[group])) {
                jobs.push(fetch(new URL(file, base)).then((r) => (r.ok ? r.arrayBuffer() : null))
                    .then((ab) => (ab ? this.ctx.decodeAudioData(ab) : null))
                    .then((buf) => { if (buf) this.buffers[`${group}/${name}`] = buf; })
                    .catch(() => { /* a missing clip falls back to the synth */ }));
            }
        }
        for (const [name, file] of Object.entries(this.manifest.music)) {
            const el = new window.Audio(new URL(file, base).href);
            el.loop = true; el.preload = 'auto'; el.crossOrigin = 'anonymous';
            el.addEventListener('error', () => { delete this.music[name]; });
            try {
                const src = this.ctx.createMediaElementSource(el);
                const gain = this.ctx.createGain(); gain.gain.value = 0;
                src.connect(gain); gain.connect(this.musicBus);
                this.music[name] = { el, gain };
            } catch { /* no element source: the synth pad stays */ }
        }
        await Promise.all(jobs);
        if (this.theme) this.setTheme(this.theme, true);
    }
    /** Names of the recordings that decoded (for the tests). */
    recorded() { return Object.keys(this.buffers); }

    play(key, { bus = this.sfxBus, vol = 1, rate = 1 } = {}) {
        const buf = this.buffers[key];
        if (!this.ctx || this.ctx.state !== 'running' || !buf) return null;
        const src = this.ctx.createBufferSource();
        src.buffer = buf; src.playbackRate.value = rate;
        const g = this.ctx.createGain(); g.gain.value = vol;
        src.connect(g); g.connect(bus);
        src.start();
        return src;
    }

    /** A god's line. One voice at a time; returns the clip's length in seconds (0 if there is no recording). */
    voice(god, key) {
        const buf = this.buffers[`voice/${god}-${key}`];
        if (!buf) return 0;
        try { this.voiceSrc?.stop(); } catch { /* already over */ }
        this.voiceSrc = this.play(`voice/${god}-${key}`, { bus: this.voiceBus });
        return buf.duration;
    }
    stopVoice() { try { this.voiceSrc?.stop(); } catch { /* already over */ } this.voiceSrc = null; }

    // ------------------------------------------------------------------ music
    /** Crossfade to a theme ('island', 'rival' or null). Uses the recording if there is one, else a soft synth pad. */
    setTheme(name, force = false) {
        if (name === this.theme && !force) return;
        this.theme = name;
        if (!this.ctx) return;
        const t = this.ctx.currentTime;
        for (const [k, m] of Object.entries(this.music)) {
            const on = k === name;
            m.gain.gain.cancelScheduledValues(t);
            m.gain.gain.setTargetAtTime(on ? 1 : 0, t, 0.8);
            if (on) m.el.play().catch(() => { /* needs a gesture; init() runs on one */ });
            else setTimeout(() => { if (this.theme !== k) m.el.pause(); }, 3500);
        }
        clearInterval(this.padTimer);
        if (name && !this.music[name]) {
            this.padTimer = setInterval(() => this.pad(name), 3800);
            this.pad(name);
        }
    }
    playing() { return Object.entries(this.music).filter(([, m]) => !m.el.paused).map(([k]) => k); }

    pad(theme) {
        if (!this.ctx || this.ctx.state !== 'running') return;
        const chords = theme === 'rival'
            ? [[110, 130.8, 155.6], [98, 123.5, 146.8], [103.8, 130.8, 155.6], [92.5, 110, 138.6]]
            : [[261.6, 329.6, 392], [220, 261.6, 329.6], [174.6, 220, 261.6], [196, 246.9, 293.7]];
        const ch = chords[this.padStep++ % chords.length];
        ch.forEach((f, i) => this.tone({ freq: f * (i === 2 ? 1.003 : 1), dur: 4.6, type: 'sine', vol: 0.05, attack: 1.4, bus: this.musicBus, delay: i * 0.12 }));
        if (theme !== 'rival' && this.padStep % 2 === 0) this.tone({ freq: ch[2] * 2, dur: 1.4, type: 'triangle', vol: 0.025, attack: 0.05, bus: this.musicBus, delay: 1.2 });
    }

    // ------------------------------------------------------------------ the synth
    /** One enveloped oscillator: a blip, a sweep or a thud. */
    tone({ freq = 440, to = freq, dur = 0.12, type = 'square', vol = 0.2, delay = 0, attack = 0.01, bus = this.sfxBus } = {}) {
        if (!this.ctx || this.ctx.state !== 'running') return;
        const t = this.ctx.currentTime + delay;
        const o = this.ctx.createOscillator(), g = this.ctx.createGain();
        o.type = type;
        o.frequency.setValueAtTime(freq, t);
        if (to !== freq) o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + dur);
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(vol, t + attack);
        g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        o.connect(g); g.connect(bus);
        o.start(t); o.stop(t + dur + 0.02);
    }
    /** A burst of filtered noise: waves, steam, a crackle. */
    noise({ dur = 0.3, vol = 0.1, freq = 800, delay = 0 } = {}) {
        if (!this.ctx || this.ctx.state !== 'running') return;
        const n = Math.floor(this.ctx.sampleRate * dur);
        const buf = this.ctx.createBuffer(1, n, this.ctx.sampleRate);
        const d = buf.getChannelData(0);
        let s = 12345;
        for (let i = 0; i < n; i++) { s = (s * 1664525 + 1013904223) >>> 0; d[i] = (s / 2147483648 - 1) * (1 - i / n); }
        const src = this.ctx.createBufferSource(); src.buffer = buf;
        const f = this.ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = freq;
        const g = this.ctx.createGain(); g.gain.value = vol;
        src.connect(f); f.connect(g); g.connect(this.sfxBus);
        src.start(this.ctx.currentTime + delay);
    }

    /** A named effect: the recording if loaded, else a synth sketch of it. */
    sfx(name, opts) {
        if (this.play(`sfx/${name}`, opts)) return;
        const S = {
            ui: () => this.tone({ freq: 660, dur: 0.05, type: 'triangle', vol: 0.12 }),
            click: () => this.tone({ freq: 660, dur: 0.05, type: 'triangle', vol: 0.12 }),
            open: () => this.tone({ freq: 440, to: 660, dur: 0.08, type: 'triangle', vol: 0.12 }),
            close: () => this.tone({ freq: 660, to: 440, dur: 0.08, type: 'triangle', vol: 0.12 }),
            raise: () => { this.noise({ dur: 0.5, vol: 0.12, freq: 500 }); this.tone({ freq: 90, to: 200, dur: 0.4, type: 'sine', vol: 0.25 }); },
            sow: () => { this.tone({ freq: 520, to: 780, dur: 0.12, type: 'sine', vol: 0.15 }); this.tone({ freq: 780, to: 1040, dur: 0.12, type: 'sine', vol: 0.1, delay: 0.08 }); },
            build: () => { this.tone({ freq: 180, to: 120, dur: 0.1, type: 'square', vol: 0.12 }); this.tone({ freq: 240, to: 160, dur: 0.1, type: 'square', vol: 0.1, delay: 0.1 }); },
            clear: () => this.noise({ dur: 0.15, vol: 0.1, freq: 1200 }),
            bomb: () => { this.tone({ freq: 70, to: 35, dur: 0.7, type: 'sawtooth', vol: 0.3 }); this.noise({ dur: 0.6, vol: 0.2, freq: 600 }); },
            totem: () => { this.tone({ freq: 330, to: 660, dur: 0.12, type: 'triangle', vol: 0.2 }); this.tone({ freq: 990, dur: 0.25, type: 'sine', vol: 0.1, delay: 0.1 }); },
            steam: () => this.noise({ dur: 0.7, vol: 0.14, freq: 2400 }),
            strike: () => { this.tone({ freq: 500, to: 60, dur: 0.6, type: 'sawtooth', vol: 0.22 }); this.noise({ dur: 0.5, vol: 0.18, freq: 900, delay: 0.3 }); },
            meet: () => [523, 659, 784, 1047].forEach((f, i) => this.tone({ freq: f, dur: 0.4, type: 'sine', vol: 0.16, delay: i * 0.1 })),
            gift: () => [880, 1320].forEach((f, i) => this.tone({ freq: f, dur: 0.2, type: 'sine', vol: 0.12, delay: i * 0.08 })),
            deal: () => [392, 523, 659].forEach((f, i) => this.tone({ freq: f, dur: 0.3, type: 'triangle', vol: 0.15, delay: i * 0.1 })),
            unlock: () => [659, 784, 988].forEach((f, i) => this.tone({ freq: f, dur: 0.25, type: 'triangle', vol: 0.14, delay: i * 0.07 })),
            birth: () => this.tone({ freq: 880, to: 1175, dur: 0.15, type: 'sine', vol: 0.1 }),
            warn: () => { this.tone({ freq: 60, to: 45, dur: 1.2, type: 'sawtooth', vol: 0.22 }); this.tone({ freq: 62, dur: 1.2, type: 'square', vol: 0.06 }); },
            win: () => [523, 659, 784, 1047, 1319].forEach((f, i) => this.tone({ freq: f, dur: 0.5, type: 'triangle', vol: 0.18, delay: i * 0.14 })),
            lose: () => [392, 330, 262, 196].forEach((f, i) => this.tone({ freq: f, dur: 0.6, type: 'triangle', vol: 0.18, delay: i * 0.22 })),
        };
        S[name]?.();
    }
    ui(kind) { this.sfx(kind); }

    /** Sound for what just happened in the sim. */
    onEvents(G, events) {
        for (const e of events) {
            switch (e.type) {
                case 'terra': this.sfx(e.k === 'sow' || e.k === 'forest' ? 'sow' : 'raise'); break;
                case 'build': this.sfx('build'); break;
                case 'clear': this.sfx('clear'); break;
                case 'bomb': this.sfx(e.result === 'hit' ? 'bomb' : e.result === 'totem' ? 'totem' : 'steam'); break;
                case 'strike': this.sfx('strike'); break;
                case 'meet': this.sfx('meet'); break;
                case 'gift': this.sfx('gift'); break;
                case 'deal': if (e.deal) this.sfx('deal'); break;
                case 'unlock': this.sfx('unlock'); break;
                case 'birth': this.sfx('birth'); break;
                case 'warn': this.sfx('warn'); break;
                case 'over': this.sfx(e.won ? 'win' : 'lose'); break;
            }
        }
    }
}

// Sound. The music, the effects, the rain and wind beds and the voices of Ivy and CANTOR were generated with
// ElevenLabs (audio/, see dev/audio/README.md). The engine hum, the radio squelch between lines and every fallback
// are made here with Web Audio, so a missing file never means silence. The context is made on the first gesture;
// ../lib/page-audio.js suspends it in a hidden tab.
//
// Music plays through <audio> elements routed into Web Audio (so the volume works on iOS too) and crossfades.
// Effects, beds and voices are decoded buffers; voices load on first use.

export const MUSIC = ['title', 'road', 'haven', 'dread', 'cantor', 'dawn', 'polka', 'moth', 'choir'];
export const SFX = ['gun', 'hit', 'crash', 'groan', 'wraith', 'drone', 'fuel', 'ammo', 'scrap', 'radio', 'deliver', 'gate', 'wrench', 'alarm', 'cantor', 'stall', 'thunder', 'crows', 'tune', 'call', 'pothole', 'skid', 'creak'];
const BEDS = ['rain', 'wind'];

const NOTE = (n) => 440 * Math.pow(2, (n - 69) / 12);
// synth fallbacks for the music: slow minor chords
const THEMES = {
    title: { bpm: 60, prog: [45, 41, 48, 43] }, road: { bpm: 72, prog: [43, 39, 46, 41] },
    haven: { bpm: 66, prog: [48, 45, 41, 43] }, dread: { bpm: 54, prog: [40, 41, 40, 39] },
    cantor: { bpm: 50, prog: [38, 39, 38, 44] }, dawn: { bpm: 64, prog: [48, 43, 45, 41] },
    polka: { bpm: 96, prog: [48, 43, 48, 43] }, moth: { bpm: 58, prog: [48, 45, 41, 43] }, choir: { bpm: 70, prog: [50, 47, 45, 43] },
};
const MIN7 = [0, 3, 7, 10, 14];

export class Audio {
    constructor() {
        this.ctx = null;
        this.vol = { sfx: 0.8, music: 0.6, voice: 0.9 };
        this.want = null;
        this.current = null;
        this.tracks = {};
        this.buffers = {};
        this.voices = {};             // id → Promise<AudioBuffer|null>
        this.synthOnly = false;
        this.theme = null;
        this.last = {};
        this.bedWant = null;
        this.speaking = 0;
    }

    init() {
        if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        const ctx = this.ctx = new AC();
        const comp = ctx.createDynamicsCompressor();
        comp.threshold.value = -16; comp.ratio.value = 3;
        comp.connect(ctx.destination);
        this.out = comp;
        this.sfxBus = ctx.createGain(); this.sfxBus.connect(comp);
        this.duck = ctx.createGain(); this.duck.connect(comp);            // music and beds dip under the radio
        // the music runs through a speaker filter that narrows when the dial is off the Lighthouse
        this.musicBus = ctx.createGain();
        this.rHP = ctx.createBiquadFilter(); this.rHP.type = 'highpass'; this.rHP.frequency.value = 10;
        this.rLP = ctx.createBiquadFilter(); this.rLP.type = 'lowpass'; this.rLP.frequency.value = 20000;
        this.musicBus.connect(this.rHP); this.rHP.connect(this.rLP); this.rLP.connect(this.duck);
        // other stations: their talk through a small speaker, and a little hiss under everything
        this.stationBus = ctx.createGain();
        const shp = ctx.createBiquadFilter(); shp.type = 'highpass'; shp.frequency.value = 240;
        const slp = ctx.createBiquadFilter(); slp.type = 'lowpass'; slp.frequency.value = 4200;
        this.stationBus.connect(shp); shp.connect(slp); slp.connect(comp);
        this.hiss = ctx.createGain(); this.hiss.gain.value = 0; this.hiss.connect(comp);
        {
            const n = ctx.sampleRate * 2, buf = ctx.createBuffer(1, n, ctx.sampleRate), d = buf.getChannelData(0);
            for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
            const src = ctx.createBufferSource(); src.buffer = buf; src.loop = true;
            const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 3000; bp.Q.value = 0.6;
            src.connect(bp); bp.connect(this.hiss); src.start();
        }
        this.bedBus = ctx.createGain(); this.bedBus.connect(this.duck);
        // the radio: a band-limited voice, like it comes through a dashboard speaker
        this.voiceBus = ctx.createGain();
        const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 170;
        const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 6200;
        this.voiceBus.connect(hp); hp.connect(lp); lp.connect(comp);
        this.setVolumes(this.vol);
        for (const n of [...SFX, ...BEDS]) this._loadSfx(n);
        this._engine();
        this.timer = setInterval(() => this._schedule(), 80);
        this.current = null; this._apply();
        if (this.radioOn) { const r = this.radioOn; this.radioOn = null; this.radio(r); }
        if (this.bedWant) { const b = this.bedWant; this.bedWant = null; this.bed(b.kind, b.level); }
    }

    get ok() { return !!this.ctx && this.ctx.state === 'running'; }

    setVolumes({ sfx = this.vol.sfx, music = this.vol.music, voice = this.vol.voice } = {}) {
        this.vol = { sfx, music, voice };
        if (!this.ctx) return;
        const t = this.ctx.currentTime;
        this.sfxBus.gain.setTargetAtTime(sfx, t, 0.02);
        this.bedBus.gain.setTargetAtTime(sfx * 0.9, t, 0.02);
        this.musicBus.gain.setTargetAtTime(music * 0.75, t, 0.05);
        this.voiceBus.gain.setTargetAtTime(voice * 1.1, t, 0.02);
        this.stationBus.gain.setTargetAtTime(Math.max(voice, music) * 0.95, t, 0.02);
        if (this.radioOn) this.hiss.gain.setTargetAtTime(0.01 * Math.max(voice, music), t, 0.1);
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
            this.current = null; this._apply();
        });
        this.tracks[name] = el;
        return el;
    }

    /** Switch the score (null for silence). A station on the dial plays over it until it is tuned away. */
    play(name) {
        if (name && !MUSIC.includes(name)) return;
        this.want = name;
        this._apply();
    }

    /** A station's track in place of the score; null for a talk station (no music), undefined to give the score back. */
    station(name) {
        this.over = name;
        this.snap = true;             // a turn of the dial cuts, it doesn't fade
        this._apply();
    }

    _apply() {
        const name = this.over !== undefined ? this.over : this.want;
        const snap = this.snap; this.snap = false;
        if (!this.ctx || this.current === name) return;
        this.current = name;
        const t = this.ctx.currentTime;
        const out = snap ? 0.06 : 0.9, inn = snap ? 0.1 : 1.2;
        for (const [n, el] of Object.entries(this.tracks)) {
            if (n === name) continue;
            el._gain.gain.cancelScheduledValues(t);
            el._gain.gain.setTargetAtTime(0, t, out);
            setTimeout(() => { if (this.current !== n) el.pause(); }, 4000);
        }
        this.theme = null;
        if (!name) return;
        if (!this.synthOnly) {
            const el = this._track(name);
            // a station has been playing all along: join its track somewhere in the middle
            if (snap && el.paused && el.duration) el.currentTime = Math.random() * el.duration * 0.8;
            el._gain.gain.cancelScheduledValues(t);
            el._gain.gain.setTargetAtTime(1, t, inn);
            el.play().catch(() => { /* blocked until a gesture, or missing: the error handler falls back */ });
            return;
        }
        this.theme = name;
        this.step = 0;
        this.nextT = t + 0.1;
    }

    _schedule() {
        const ctx = this.ctx;
        if (!ctx || ctx.state !== 'running') return;
        this._engineTick();
        if (!this.theme) return;
        const th = THEMES[this.theme];
        const spb = 60 / th.bpm / 2;
        while (this.nextT < ctx.currentTime + 0.3) {
            const t = this.nextT;
            const root = th.prog[Math.floor(this.step / 16) % th.prog.length];
            if (this.step % 16 === 0) for (const i of [0, 1, 2, 3]) this._tone('sine', NOTE(root + MIN7[i]), t, spb * 15, 0.03, this.musicBus);
            if (this.step % 4 === 2 && (this.step * 5) % 7 > 2) this._tone('triangle', NOTE(root + 24 + MIN7[(this.step * 3) % 5]), t, spb * 5, 0.018, this.musicBus);
            this.step++;
            this.nextT += spb;
        }
    }

    _tone(type, freq, t, dur, vol, dest = this.sfxBus, to = null) {
        const o = this.ctx.createOscillator(), g = this.ctx.createGain();
        o.type = type;
        o.frequency.setValueAtTime(freq, t);
        if (to) o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + dur);
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(vol, t + 0.012);
        g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        o.connect(g); g.connect(dest);
        o.start(t); o.stop(t + dur + 0.05);
    }

    _noise(dur, vol, freq = 1200, q = 0.8, dest = this.sfxBus, delay = 0) {
        const ctx = this.ctx, t = ctx.currentTime + delay;
        const n = Math.ceil(ctx.sampleRate * dur);
        const buf = ctx.createBuffer(1, n, ctx.sampleRate);
        const d = buf.getChannelData(0);
        for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
        const src = ctx.createBufferSource(); src.buffer = buf;
        const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q;
        const g = ctx.createGain();
        g.gain.setValueAtTime(vol, t);
        g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        src.connect(f); f.connect(g); g.connect(dest);
        src.start(t);
    }

    // ------------------------------------------------------------ effects
    _loadSfx(name) {
        fetch(`audio/sfx/${name}.mp3`).then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(r.status))))
            .then((b) => this.ctx.decodeAudioData(b)).then((buf) => {
                this.buffers[name] = buf;
                if (BEDS.includes(name) && this.bedNow?.kind === name) { const b = this.bedNow; this.bedNow = null; this.bed(b.kind, b.level); }
            }).catch(() => { /* synth stands in */ });
    }

    /** A sample, with a little pitch and level jitter; gap is the least time between two of the same. */
    sfx(name, { vol = 1, rate = 1, jitter = 0.06, gap = 0.04 } = {}) {
        if (!this.ok) return;
        const t = this.ctx.currentTime;
        if (t - (this.last[name] || -9) < gap) return;
        this.last[name] = t;
        const buf = this.buffers[name];
        if (!buf) { this._fallback(name, vol); return; }
        const src = this.ctx.createBufferSource();
        src.buffer = buf;
        src.playbackRate.value = rate * (1 + (Math.random() * 2 - 1) * jitter);
        const g = this.ctx.createGain(); g.gain.value = vol;
        src.connect(g); g.connect(this.sfxBus);
        src.start();
    }

    _fallback(name, vol) {
        const t = this.ctx.currentTime;
        switch (name) {
            case 'gun': this._noise(0.08, 0.3 * vol, 900, 0.6); this._tone('square', 180, t, 0.05, 0.08 * vol, this.sfxBus, 60); break;
            case 'hit': case 'groan': this._tone('sawtooth', 140, t, 0.25, 0.08 * vol, this.sfxBus, 70); break;
            case 'crash': this._noise(0.4, 0.5 * vol, 300, 0.5); break;
            case 'wraith': this._tone('sine', 620, t, 0.9, 0.06 * vol, this.sfxBus, 300); break;
            case 'drone': this._tone('sawtooth', 300, t, 0.4, 0.05 * vol, this.sfxBus, 900); break;
            case 'fuel': case 'ammo': case 'scrap': this._tone('triangle', 660, t, 0.12, 0.1 * vol, this.sfxBus, 990); break;
            case 'radio': this._noise(0.18, 0.1 * vol, 2400, 1.5); break;
            case 'deliver': [523, 659, 784].forEach((f, i) => this._tone('triangle', f, t + i * 0.12, 0.4, 0.08 * vol)); break;
            case 'gate': this._tone('sawtooth', 90, t, 0.8, 0.06 * vol, this.sfxBus, 60); break;
            case 'wrench': this._noise(0.08, 0.2 * vol, 3000, 4); this._noise(0.08, 0.2 * vol, 3400, 4, this.sfxBus, 0.12); break;
            case 'alarm': this._tone('square', 880, t, 0.15, 0.05 * vol); this._tone('square', 660, t + 0.2, 0.15, 0.05 * vol); break;
            case 'cantor': this._tone('sawtooth', 55, t, 2, 0.08 * vol, this.sfxBus, 41); break;
            case 'stall': this._tone('sawtooth', 120, t, 1.2, 0.08 * vol, this.sfxBus, 30); break;
            case 'thunder': this._noise(2.5, 0.5 * vol, 90, 0.4); this._noise(0.4, 0.3 * vol, 400, 0.5); break;
            case 'crows': for (let i = 0; i < 4; i++) this._noise(0.12, 0.15 * vol, 1500, 3, this.sfxBus, i * 0.22); break;
            case 'tune': this._noise(0.6, 0.12 * vol, 2600, 0.8); this._tone('sine', 1800, t, 0.5, 0.02 * vol, this.sfxBus, 600); break;
            case 'pothole': this._noise(0.18, 0.4 * vol, 140, 0.6); this._tone('square', 70, t, 0.12, 0.08 * vol, this.sfxBus, 40); break;
            case 'skid': this._tone('sawtooth', 1400, t, 0.6, 0.025 * vol, this.sfxBus, 1100); this._noise(0.6, 0.06 * vol, 2600, 2); break;
            case 'creak': this._tone('sawtooth', 150, t, 1.6, 0.05 * vol, this.sfxBus, 95); this._tone('sawtooth', 230, t + 0.3, 1.1, 0.03 * vol, this.sfxBus, 170); break;
            case 'call': [0, 0.5].forEach((d) => { this._tone('sine', 880, t + d, 0.12, 0.06 * vol); this._tone('sine', 1175, t + d + 0.15, 0.14, 0.06 * vol); }); break;
        }
    }

    ui(kind) {
        if (!this.ok) return;
        const t = this.ctx.currentTime;
        if (kind === 'click') this._tone('triangle', 520, t, 0.05, 0.08);
        else if (kind === 'open') this._tone('triangle', 392, t, 0.09, 0.08, this.sfxBus, 523);
        else if (kind === 'close') this._tone('triangle', 523, t, 0.09, 0.08, this.sfxBus, 392);
        else if (kind === 'no') this._tone('square', 140, t, 0.12, 0.05);
        else if (kind === 'gun') this._tone('square', 880, t, 0.04, 0.05);
    }

    // ------------------------------------------------------------ beds: rain or wind, looped under everything
    bed(kind, level = 1) {
        if (!this.ctx) { this.bedWant = { kind, level }; return; }
        const t = this.ctx.currentTime;
        if (this.bedNow && this.bedNow.kind === kind && this.bedNow.src) {
            this.bedNow.g.gain.setTargetAtTime(level, t, 1);
            this.bedNow.level = level;
            return;
        }
        if (this.bedNow?.src) {
            const old = this.bedNow;
            old.g.gain.setTargetAtTime(0, t, 0.8);
            setTimeout(() => { try { old.src.stop(); } catch { /* stopped */ } }, 4000);
        }
        this.bedNow = { kind, level };
        const buf = kind && this.buffers[kind];
        if (!buf) return;
        const src = this.ctx.createBufferSource();
        src.buffer = buf; src.loop = true;
        const g = this.ctx.createGain(); g.gain.value = 0;
        g.gain.setTargetAtTime(level, t, 1.2);
        src.connect(g); g.connect(this.bedBus);
        src.start();
        Object.assign(this.bedNow, { src, g });
    }

    // ------------------------------------------------------------ the engine: two detuned saws through a lowpass
    _engine() {
        const ctx = this.ctx;
        this.eng = { v: 0, thr: 0, on: false };
        const g = ctx.createGain(); g.gain.value = 0;
        const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 300; lp.Q.value = 2;
        const o1 = ctx.createOscillator(), o2 = ctx.createOscillator();
        o1.type = 'sawtooth'; o2.type = 'square';
        o1.connect(lp); o2.connect(lp); lp.connect(g); g.connect(this.sfxBus);
        o1.start(); o2.start();
        Object.assign(this.eng, { g, lp, o1, o2 });
    }

    /** Called every frame while driving: speed in m/s and throttle 0..1. */
    engine(on, v = 0, thr = 0) {
        if (!this.eng) return;
        this.eng.on = on; this.eng.v = v; this.eng.thr = thr;
    }

    _engineTick() {
        const e = this.eng; if (!e) return;
        const t = this.ctx.currentTime;
        const gear = e.v % 9 / 9;                          // fake gears: the pitch climbs and drops back
        const f = 34 + gear * 30 + e.v * 1.1;
        e.o1.frequency.setTargetAtTime(f, t, 0.08);
        e.o2.frequency.setTargetAtTime(f * 0.502, t, 0.08);
        e.lp.frequency.setTargetAtTime(220 + e.thr * 500 + e.v * 8, t, 0.1);
        e.g.gain.setTargetAtTime(e.on ? 0.05 + e.thr * 0.05 : 0, t, 0.15);
    }

    // ------------------------------------------------------------ voices
    _voice(id) {
        if (!this.voices[id]) {
            this.voices[id] = fetch(`audio/voice/${id}.mp3`).then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(r.status))))
                .then((b) => this.ctx.decodeAudioData(b)).catch(() => null);
        }
        return this.voices[id];
    }

    /** Warm the cache for lines that are about to be said. */
    preload(ids) { if (this.ctx) for (const id of ids) this._voice(id); }

    /** Say a line. Resolves to its length in seconds, or null if there is no recording (or no sound). */
    async say(id, who = 'ivy') {
        if (!this.ok) return null;
        this.sfx('radio', { vol: who === 'cantor' ? 0.25 : 0.45, gap: 0 });
        if (who === 'cantor') this.sfx('cantor', { vol: 0.5, gap: 1 });
        const buf = await Promise.race([this._voice(id), new Promise((r) => setTimeout(() => r(null), 2500))]);
        if (!buf || !this.ok) return null;
        const src = this.ctx.createBufferSource();
        src.buffer = buf;
        src.connect(this.voiceBus);
        const t = this.ctx.currentTime + 0.12;
        src.start(t);
        this.speaking++;
        this.duck.gain.setTargetAtTime(0.45, t, 0.15);
        src.onended = () => {
            if (--this.speaking <= 0) { this.speaking = 0; this.duck.gain.setTargetAtTime(1, this.ctx.currentTime, 0.5); }
        };
        this.voiceSrc = src;
        return buf.duration + 0.12;
    }

    hush() {
        try { this.voiceSrc?.stop(); } catch { /* done */ }
    }

    // ------------------------------------------------------------ the other stations
    /** true while the dial is off the Lighthouse: the music narrows to a car speaker and a hiss comes up. */
    radio(on) {
        this.radioOn = on;
        if (!this.ctx) return;
        const t = this.ctx.currentTime;
        this.rHP.frequency.setTargetAtTime(on ? 260 : 10, t, 0.05);
        this.rLP.frequency.setTargetAtTime(on ? 3600 : 20000, t, 0.05);
        this.hiss.gain.setTargetAtTime(on ? 0.01 * Math.max(this.vol.voice, this.vol.music) : 0, t, 0.1);
    }

    /** Play a station's clip (audio/radio/<id>.mp3). Resolves to its length in seconds, or null. */
    async clip(id) {
        if (!this.ok) return null;
        if (!this.voices['r:' + id]) {
            this.voices['r:' + id] = fetch(`audio/radio/${id}.mp3`).then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(r.status))))
                .then((b) => this.ctx.decodeAudioData(b)).catch(() => null);
        }
        const buf = await Promise.race([this.voices['r:' + id], new Promise((r) => setTimeout(() => r(null), 3000))]);
        if (!buf || !this.ok) return null;
        this.stopClip();
        const src = this.ctx.createBufferSource();
        src.buffer = buf;
        src.connect(this.stationBus);
        const t = this.ctx.currentTime + 0.05;
        src.start(t);
        this.speaking++;
        this.duck.gain.setTargetAtTime(0.35, t, 0.15);
        src.onended = () => {
            if (this.clipSrc === src) this.clipSrc = null;
            if (--this.speaking <= 0) { this.speaking = 0; this.duck.gain.setTargetAtTime(1, this.ctx.currentTime, 0.5); }
        };
        this.clipSrc = src;
        return buf.duration + 0.05;
    }

    stopClip() {
        try { this.clipSrc?.stop(); } catch { /* done */ }
        this.clipSrc = null;
    }

    /** Little station sounds made here: the news sting, a music box between the numbers. */
    jingle(kind) {
        if (!this.ok) return;
        const t = this.ctx.currentTime;
        if (kind === 'sting') [[67, 0], [72, 0.14], [79, 0.28], [76, 0.5]].forEach(([n, d]) => this._tone('square', NOTE(n), t + d, 0.22, 0.035, this.stationBus));
        else if (kind === 'box') [[84, 0], [88, 0.35], [83, 0.7], [79, 1.05], [86, 1.4]].forEach(([n, d]) => this._tone('triangle', NOTE(n), t + d, 0.9, 0.05, this.stationBus));
    }

    // ------------------------------------------------------------ events
    onEvents(G, events) {
        for (const e of events) {
            switch (e.type) {
                case 'shot': this.sfx('gun', { vol: 0.4, gap: 0.05 }); break;
                case 'kill':
                    if (e.what === 'wraith') this.sfx('wraith', { vol: 0.5, gap: 0.3 });
                    else if (e.what === 'drone') this.sfx('drone', { vol: 0.5, gap: 0.2, rate: 1.3 });
                    else if (e.what === 'heart') this.sfx('cantor', { vol: 1, gap: 0, rate: 0.7 });
                    else this.sfx('groan', { vol: e.what === 'brute' || e.what === 'sentinel' ? 0.9 : 0.5, rate: e.what === 'brute' ? 0.75 : 1, gap: 0.15 });
                    break;
                case 'splat': this.sfx('hit', { vol: 0.8, gap: 0.08 }); break;
                case 'crash': this.sfx('crash', { vol: e.what === 'barrier' ? 1 : 0.8, gap: 0.2 }); break;
                case 'boom': this.sfx('crash', { vol: 0.7, rate: 0.7, gap: 0.2 }); break;
                case 'drain': this.sfx('wraith', { vol: 0.35, gap: 1.2, rate: 0.8 }); break;
                case 'hole': this.sfx('pothole', { vol: e.hard ? 0.55 + Math.min(0.45, e.v / 50) : 0.3, rate: e.hard ? 1 : 1.2, gap: 0.07 }); break;
                case 'skid': this.sfx('skid', { vol: Math.min(0.8, 0.3 + e.k / 25), gap: 0.5 }); break;
                case 'gatepush': this.sfx('creak', { vol: 0.8 }); break;
                case 'gateopen': if (!e.burst) this.sfx('gate', { vol: 0.35, rate: 1.2 }); break;
                case 'scrape': if (this.ok) this._noise(0.25, 0.12, 700, 0.7); break;
                case 'dry': this.ui('no'); break;
                case 'pickup': this.sfx(e.kind === 'fuel' ? 'fuel' : e.kind === 'ammo' ? 'ammo' : 'scrap', { vol: 0.8, gap: 0.1 }); break;
                case 'gunmode': this.ui('gun'); break;
                case 'deliver': this.sfx('deliver', { vol: 0.8, gap: 0.5 }); break;
                case 'buy': this.sfx(e.what === 'fuel' ? 'fuel' : e.what === 'ammo' ? 'ammo' : 'wrench', { vol: 0.6, gap: 0.08 }); break;
                case 'upgrade': this.sfx('wrench', { vol: 0.9 }); break;
                case 'arrive': if (e.kind === 'haven' && !e.towed) this.sfx('gate', { vol: 0.7 }); break;
                case 'stranded': this.sfx('stall', { vol: 0.9 }); break;
                case 'jam': this.sfx('radio', { vol: 0.6 }); break;
                case 'leg': if (e.final) this.sfx('alarm', { vol: 0.5 }); break;
            }
        }
    }
}

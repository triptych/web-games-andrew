// SPIKEFALL — sound. Music, effects and the probe's voice were generated with ElevenLabs (audio/*.mp3, see
// dev/audio/README.md). A small Web Audio synth stands in for any effect that can't be loaded, and a slow pad
// stands in for the music. The context is made on the first gesture; ../lib/page-audio.js suspends it in a
// hidden tab, and music plays through <audio> elements routed into a gain node so that still silences it.

const SFX = ['shot', 'kill', 'bosskill', 'tap', 'comet', 'cometspawn', 'orbital', 'overdrive', 'emp', 'surge', 'level',
    'assimilate', 'takeover', 'launch', 'down', 'buy', 'wave', 'boss', 'arc', 'click', 'rewind'];
export const LINES = {
    landed: 'Seed landed. Beginning assimilation.',
    hostiles: 'Hostiles approaching. Defences online.',
    boss: 'Large signature detected.',
    warden: 'The planetary Warden approaches.',
    assimilated: 'Specimen assimilated. It will defend us now.',
    takeover: 'Planetary takeover complete. The world is ours.',
    launch: 'Launching a new seed. Goodbye, little world.',
    down: 'Integrity critical. Rerouting power. Falling back.',
    comet: 'Data comet detected.',
    protocol: 'New protocol acquired.',
    welcome: 'Welcome back. The swarm kept working while you were away.',
    research: 'Research complete.',
    level: 'Systems upgraded.',
    orbital: 'Orbital strike inbound.',
    adapt: 'Warning. The rival swarm is adapting.',
    rewind: 'Time rewind circuit engaged.',
};
const ONCE = new Set(['takeover']);
const NOTE = (n) => 440 * Math.pow(2, (n - 69) / 12);

export class Audio {
    constructor() {
        this.ctx = null;
        this.sfxVol = 0.7; this.musicVol = 0.5; this.voiceVol = 0.8;
        this.buffers = {};
        this.tracks = {};
        this.current = null; this.want = null;
        this.lastVoice = -99;
        this.voiceSrc = null;
        this.synthMusic = false;
        this.onSay = null;
        this.last = {};            // effect name → last time played (rate limit)
        this.said = {};
    }

    get ok() { return !!this.ctx && this.ctx.state === 'running'; }

    init() {
        if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        const ctx = this.ctx = new AC();
        const comp = ctx.createDynamicsCompressor();
        comp.threshold.value = -16; comp.ratio.value = 4;
        comp.connect(ctx.destination);
        this.master = comp;
        this.meter = ctx.createAnalyser();
        this.meter.fftSize = 256;
        comp.connect(this.meter);
        this.sfx = ctx.createGain(); this.sfx.gain.value = this.sfxVol; this.sfx.connect(comp);
        this.music = ctx.createGain(); this.music.gain.value = this.musicVol * 0.6; this.music.connect(comp);
        this.voice = ctx.createGain(); this.voice.gain.value = this.voiceVol; this.voice.connect(comp);
        for (const n of [...SFX.map((s) => 'sfx-' + s), ...Object.keys(LINES).map((v) => 'vo-' + v)]) {
            fetch(`audio/${n}.mp3`).then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(r.status))))
                .then((b) => ctx.decodeAudioData(b)).then((buf) => { this.buffers[n] = buf; }).catch(() => { /* synth fallback */ });
        }
        this.padT = setInterval(() => this._pad(), 2000);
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

    /** Peak level on the master bus, 0..1 (the browser test uses it to prove sound came out). */
    level() {
        if (!this.meter) return 0;
        const d = new Uint8Array(this.meter.fftSize);
        this.meter.getByteTimeDomainData(d);
        let m = 0;
        for (const v of d) m = Math.max(m, Math.abs(v - 128));
        return m / 128;
    }

    // ------------------------------------------------------------------ files
    clip(name, { vol = 1, rate = 1, gap = 0 } = {}) {
        if (!this.ok) return false;
        const now = this.ctx.currentTime;
        if (gap && now - (this.last[name] || -9) < gap) return true;
        this.last[name] = now;
        const buf = this.buffers['sfx-' + name];
        if (!buf) return false;
        const s = this.ctx.createBufferSource(), g = this.ctx.createGain();
        s.buffer = buf;
        s.playbackRate.value = rate;
        g.gain.value = vol;
        s.connect(g); g.connect(this.sfx);
        s.start();
        return true;
    }

    /** One of the probe's lines: one at a time, with quiet between; `once` lines only the first time a session. */
    say(name, { force = false, gap = 12, once = false } = {}) {
        if (once && this.said[name]) return false;
        const buf = this.buffers['vo-' + name];
        if (!this.ok || !buf) { if (force) this.onSay?.(name); return false; }
        const now = this.ctx.currentTime;
        if (!force && now < this.lastVoice + gap) return false;
        if (this.voiceSrc) { try { this.voiceSrc.stop(); } catch { /* ended */ } }
        const s = this.ctx.createBufferSource();
        s.buffer = buf;
        s.connect(this.voice);
        s.start();
        this.voiceSrc = s;
        this.lastVoice = now + buf.duration;
        this.said[name] = 1;
        this.onSay?.(name);
        return true;
    }

    _track(name) {
        let el = this.tracks[name];
        if (el) return el;
        el = new window.Audio(`audio/music-${name}.mp3`);
        el.loop = !ONCE.has(name);
        el.preload = 'auto';
        const g = this.ctx.createGain();
        g.gain.value = 0;
        try { this.ctx.createMediaElementSource(el).connect(g); } catch { /* already connected */ }
        g.connect(this.music);
        el._gain = g;
        el.addEventListener('error', () => { if (!this.synthMusic) { this.synthMusic = true; } });
        this.tracks[name] = el;
        return el;
    }

    /** Switch the music: title, a planet's theme or boss. Crossfades. */
    play(name) {
        this.want = name;
        if (!this.ctx || this.current === name) return;
        this.current = name;
        const t = this.ctx.currentTime;
        for (const [n, el] of Object.entries(this.tracks)) {
            if (n === name) continue;
            el._gain.gain.setTargetAtTime(0, t, 0.6);
            setTimeout(() => { if (this.current !== n) el.pause(); }, 3000);
        }
        if (!name || this.synthMusic) return;
        const el = this._track(name);
        el._gain.gain.cancelScheduledValues(t);
        el._gain.gain.setTargetAtTime(1, t, 0.8);
        el.play().catch(() => { /* autoplay */ });
    }
    playing() { const el = this.tracks[this.current]; return !!el && !el.paused; }

    /** Lower (or restore) the music under a dramatic moment. */
    duck(k) { if (this.ctx) this.music.gain.setTargetAtTime(this.musicVol * 0.6 * k, this.ctx.currentTime, 0.25); }

    /** A soft heartbeat while integrity is low: faster the lower it gets. Called every frame. */
    heartbeat(frac, broken) {
        if (!this.ok || broken || frac >= 0.3) return;
        const now = this.ctx.currentTime, gap = 0.55 + frac * 2;
        if (now < (this.beatT || 0) + gap) return;
        this.beatT = now;
        this.tone({ freq: 70, to: 45, dur: 0.16, type: 'sine', vol: 0.22 });
        this.tone({ freq: 62, to: 40, dur: 0.18, type: 'sine', vol: 0.16, delay: 0.2 });
    }

    _pad() {
        // the fallback music: a slow, quiet chord every two seconds
        if (!this.ok || !this.synthMusic || !this.current) return;
        const roots = [57, 53, 60, 55];
        const r = roots[Math.floor(this.ctx.currentTime / 8) % roots.length];
        for (const n of [r, r + 7, r + 12, r + 16]) this.tone({ freq: NOTE(n - 12), dur: 2.4, type: 'sine', vol: 0.025, bus: this.music, attack: 0.6 });
    }

    // ------------------------------------------------------------------ synth
    tone({ freq = 440, to = freq, dur = 0.12, type = 'square', vol = 0.1, delay = 0, bus, attack = 0.008 } = {}) {
        if (!this.ok) return;
        const t = this.ctx.currentTime + delay;
        const o = this.ctx.createOscillator(), g = this.ctx.createGain();
        o.type = type;
        o.frequency.setValueAtTime(freq, t);
        o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + dur);
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(vol, t + attack);
        g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        o.connect(g); g.connect(bus || this.sfx);
        o.start(t); o.stop(t + dur + 0.02);
    }

    ui(kind) {
        if (kind === 'click') this.clip('click', { vol: 0.5 }) || this.tone({ freq: 880, dur: 0.05, type: 'triangle', vol: 0.08 });
        else if (kind === 'open') this.clip('click', { vol: 0.5, rate: 1.2 }) || this.tone({ freq: 660, to: 990, dur: 0.08, type: 'triangle', vol: 0.08 });
        else if (kind === 'close') this.clip('click', { vol: 0.45, rate: 0.85 }) || this.tone({ freq: 990, to: 660, dur: 0.08, type: 'triangle', vol: 0.08 });
        else if (kind === 'buy') this.clip('buy', { vol: 0.6, rate: 0.95 + Math.random() * 0.1 }) || this.tone({ freq: 1320, to: 1760, dur: 0.08, type: 'square', vol: 0.05 });
        else if (kind === 'no') this.tone({ freq: 220, to: 160, dur: 0.12, type: 'square', vol: 0.05 });
    }

    // ------------------------------------------------------------------ simulation events
    onEvents(G, events) {
        let shots = 0;
        for (const e of events) {
            switch (e.type) {
                case 'shot': if (shots++ < 2) this.clip('shot', { vol: 0.22, rate: 0.9 + Math.random() * 0.2, gap: 0.07 }) || this.tone({ freq: 1400, to: 700, dur: 0.05, vol: 0.025 }); break;
                case 'rail': this.clip('shot', { vol: 0.5, rate: 0.6 }) || this.tone({ freq: 400, to: 1800, dur: 0.2, type: 'sawtooth', vol: 0.06 }); break;
                case 'arc': case 'ion': case 'tesla': this.clip('arc', { vol: 0.25, rate: 0.9 + Math.random() * 0.3, gap: 0.15 }); break;
                case 'kill': if (e.boss) this.clip('bosskill', { vol: 0.9 }) || this.tone({ freq: 180, to: 40, dur: 0.6, type: 'sawtooth', vol: 0.15 });
                    else this.clip('kill', { vol: 0.3, rate: 0.8 + Math.random() * 0.5, gap: 0.05 }) || this.tone({ freq: 600, to: 200, dur: 0.07, type: 'square', vol: 0.03 }); break;
                case 'click':
                    if (e.auto) break;
                    // pitch climbs with the combo: the satisfying part of tapping fast
                    this.clip('tap', { vol: e.crit ? 0.6 : 0.4, rate: Math.min(2, 0.85 + e.combo * 0.025) * (e.crit ? 1.25 : 1), gap: 0.03 })
                        || this.tone({ freq: 900 + e.combo * 30, to: 600 + e.combo * 20, dur: 0.06, type: 'square', vol: 0.04 });
                    if (e.crit) this.clip('buy', { vol: 0.5, rate: 1.4 });
                    break;
                case 'tap': break;
                case 'comet': this.clip('comet', { vol: 0.8 }) || [1320, 1660, 1980].forEach((f, i) => this.tone({ freq: f, dur: 0.3, type: 'triangle', vol: 0.06, delay: i * 0.06 })); break;
                case 'cometspawn': this.clip('cometspawn', { vol: 0.5 }); this.say('comet', { once: true }); break;
                case 'cast':
                    if (e.id === 'orbital') { this.clip('orbital', { vol: 0.9 }) || this.tone({ freq: 120, to: 30, dur: 0.9, type: 'sawtooth', vol: 0.18 }); }
                    else this.clip(e.id, { vol: 0.7 }) || this.tone({ freq: 300, to: 1200, dur: 0.3, type: 'sawtooth', vol: 0.06 });
                    break;
                case 'level': this.clip('level', { vol: 0.35, gap: 1 }) || [880, 1320].forEach((f, i) => this.tone({ freq: f, dur: 0.18, type: 'triangle', vol: 0.05, delay: i * 0.07 })); break;
                case 'assimilate': this.clip('assimilate', { vol: 0.9 }); this.say('assimilated', { force: true }); break;
                case 'takeover': this.clip('takeover', { vol: 0.9 }); this.say('takeover', { force: true }); break;
                case 'launch': this.clip('launch', { vol: 0.9 }); this.say('launch', { force: true }); break;
                case 'broken':
                    // the music sinks while the probe smokes, and comes back with the rewind
                    this.clip('down', { vol: 0.9 }) || this.tone({ freq: 600, to: 60, dur: 1, type: 'sawtooth', vol: 0.1 });
                    this.clip('bosskill', { vol: 0.35, rate: 0.7 });
                    this.duck(0.2);
                    // at most once every 90 s: farming a wall shouldn't mean hearing the same lines every minute
                    if (this.say('down', { gap: 90 })) setTimeout(() => this.say('rewind', { force: true }), 1750);
                    break;
                case 'down':
                    this.clip('rewind', { vol: 0.9 }) || this.tone({ freq: 120, to: 1800, dur: 0.8, type: 'sawtooth', vol: 0.08 });
                    this.duck(1);
                    break;
                case 'wave': if (!e.boss) this.clip('wave', { vol: 0.35, gap: 4 }); if (e.wave === 1) this.say('hostiles', { once: true }); break;
                case 'boss': this.clip('boss', { vol: 0.8 }) || this.tone({ freq: 90, to: 70, dur: 1.2, type: 'sawtooth', vol: 0.12 }); this.say(e.tier === 2 ? 'warden' : 'boss', { gap: 20 }); break;
                case 'wallbroken': this.clip('level', { vol: 0.9, rate: 1.1 }); this.clip('comet', { vol: 0.6, rate: 0.9 }); this.say('level', { gap: 45 }); break;
                case 'protocol': this.say('protocol', { gap: 40 }); break;
                case 'research': this.clip('level', { vol: 0.4 }); this.say('research', { gap: 40 }); break;
                case 'adapt': this.say('adapt', { gap: 60 }); break;
                case 'recruit': case 'buy': case 'skill': case 'legacy': case 'deftree': case 'study': this.ui('buy'); break;
                case 'udie': if (e.kind === 'def') this.clip('down', { vol: 0.3, rate: 1.6 }); break;
                default: break;
            }
        }
    }
}

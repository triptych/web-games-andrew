// Sound: ElevenLabs effects and two chiptune loops (assets/audio), with a small Web Audio synth as the fallback for
// anything that fails to load. Music plays through <audio> elements routed into a gain node, so ../lib/page-audio.js
// still silences a hidden tab. The context is made on the first user gesture (browsers block audio before one).

const SFX = ['modem', 'carrier', 'key', 'beep', 'chime', 'hit', 'loot', 'levelup', 'quest', 'defeat', 'rest', 'hangup', 'boss', 'recruit', 'equip'];
const FALLBACK = {
    key: { freq: 1800, dur: 0.02, type: 'square', vol: 0.05 }, beep: { freq: 880, dur: 0.06, type: 'square', vol: 0.08 },
    chime: [{ freq: 660, dur: 0.1 }, { freq: 990, dur: 0.14, delay: 0.1 }], hit: { freq: 220, to: 80, dur: 0.1, type: 'sawtooth' },
    loot: [{ freq: 880, dur: 0.07 }, { freq: 1320, dur: 0.1, delay: 0.07 }], levelup: [523, 659, 784, 1047].map((f, i) => ({ freq: f, dur: 0.14, delay: i * 0.1, type: 'triangle' })),
    quest: [523, 659, 784, 1047, 1319].map((f, i) => ({ freq: f, dur: 0.18, delay: i * 0.12, type: 'triangle' })), defeat: [392, 330, 262, 196].map((f, i) => ({ freq: f, dur: 0.3, delay: i * 0.25, type: 'sawtooth' })),
    rest: [330, 392, 494].map((f, i) => ({ freq: f, dur: 0.4, delay: i * 0.2, type: 'sine' })), hangup: { freq: 400, to: 60, dur: 0.4, type: 'square' },
    boss: { freq: 80, to: 40, dur: 0.9, type: 'sawtooth', vol: 0.3 }, recruit: [440, 554].map((f, i) => ({ freq: f, dur: 0.12, delay: i * 0.1 })), equip: { freq: 300, to: 500, dur: 0.08, type: 'square' },
    modem: { freq: 1200, to: 2200, dur: 1.2, type: 'sawtooth', vol: 0.05 }, carrier: [{ freq: 1200, to: 2400, dur: 0.6, type: 'sawtooth', vol: 0.05 }, { freq: 2100, dur: 1.2, type: 'sine', vol: 0.06, delay: 0.6 }],
};

export class Audio {
    constructor(base = 'assets/audio/') {
        this.base = base;
        this.ctx = null;
        this.vol = { sfx: 0.8, music: 0.5 };
        this.buffers = {};
        this.loaded = { sfx: 0, failed: 0 };
        this.track = null;
        this.els = {};
        this.lastAt = {};
        this.wantMusic = null;
        this.modemSrc = null;
        this.modemTok = 0;
        this.ready = {};
        // fetch the files now, before any tap: the first tap is the dial, and the handshake must be there to play
        this.raw = {};
        for (const n of SFX) this.raw[n] = fetch(`${this.base}sfx-${n}.mp3`).then((r) => (r.ok ? r.arrayBuffer() : null)).catch(() => null);
    }

    init() {
        if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        const ctx = this.ctx = new AC();
        const comp = ctx.createDynamicsCompressor();
        comp.threshold.value = -12; comp.ratio.value = 3;
        comp.connect(ctx.destination);
        this.sfxGain = ctx.createGain(); this.sfxGain.connect(comp);
        this.musicGain = ctx.createGain(); this.musicGain.connect(comp);
        this.meter = ctx.createAnalyser(); this.meter.fftSize = 256; comp.connect(this.meter);
        this.setVolumes(this.vol);
        for (const n of SFX) {
            this.ready[n] = this.raw[n].then((ab) => (ab ? ctx.decodeAudioData(ab.slice(0)) : Promise.reject(new Error(n))))
                .then((b) => { this.buffers[n] = b; this.loaded.sfx++; }, () => { this.loaded.failed++; });
        }
        if (this.wantMusic) this.music(this.wantMusic, true);
    }

    setVolumes(v) {
        Object.assign(this.vol, v);
        if (!this.ctx) return;
        const t = this.ctx.currentTime;
        this.sfxGain.gain.setTargetAtTime(this.vol.sfx, t, 0.02);
        this.musicGain.gain.setTargetAtTime(this.vol.music * 0.6, t, 0.02);
    }

    async _fetch(url) {
        const r = await fetch(url);
        if (!r.ok) throw new Error(url);
        return this.ctx.decodeAudioData(await r.arrayBuffer());
    }

    // ------------------------------------------------------------ music
    music(name, force = false) {
        this.wantMusic = name;
        if (!this.ctx) return;
        if (this.track === name && !force) return;
        const old = this.els[this.track];
        this.track = name;
        if (!name) { old?._gain?.gain.setTargetAtTime(0, this.ctx.currentTime, 0.4); return; }
        let el = this.els[name];
        if (!el) {
            el = new window.Audio(`${this.base}music-${name}.mp3`);
            el.loop = true; el.crossOrigin = 'anonymous'; el.preload = 'auto';
            try {
                const src = this.ctx.createMediaElementSource(el);
                el._gain = this.ctx.createGain();
                src.connect(el._gain); el._gain.connect(this.musicGain);
            } catch { /* already connected */ }
            el.addEventListener('error', () => { this.loaded.failed++; });
            this.els[name] = el;
        }
        const t = this.ctx.currentTime;
        if (old && old !== el) { old._gain?.gain.setTargetAtTime(0, t, 0.5); setTimeout(() => { if (this.els[this.track] !== old) old.pause(); }, 2500); }
        el._gain?.gain.cancelScheduledValues(t);
        el._gain?.gain.setValueAtTime(0.0001, t);
        el._gain?.gain.setTargetAtTime(1, t, 0.6);
        el.play().catch(() => {});
    }
    musicPlaying() { const el = this.els[this.track]; return !!el && !el.paused; }

    // ------------------------------------------------------------ effects
    play(name, { vol = 1, rate = 1, gap = 0.06 } = {}) {
        if (!this.ctx || this.ctx.state !== 'running') return null;
        const now = this.ctx.currentTime;
        if (now - (this.lastAt[name] || 0) < gap) return null;
        this.lastAt[name] = now;
        const b = this.buffers[name];
        if (!b) { this._synth(name); return null; }
        const s = this.ctx.createBufferSource();
        s.buffer = b; s.playbackRate.value = rate;
        const g = this.ctx.createGain(); g.gain.value = vol;
        s.connect(g); g.connect(this.sfxGain);
        s.start();
        return s;
    }
    /** The dial-up handshake, once; stoppable (a tap skips it). */
    modem() {
        this.stopModem();
        const tok = this.modemTok;
        // the first tap is the dial: wait for the recording to decode rather than falling back to the synth
        this.ready.modem?.then(() => { if (tok === this.modemTok) this.modemSrc = this.play('modem', { gap: 0 }); });
    }
    stopModem() { this.modemTok++; try { this.modemSrc?.stop(); } catch { /* already done */ } this.modemSrc = null; }
    /** The carrier locking on, for signing in (waits for the file if the tap came first). */
    carrier() {
        this.stopModem();
        this.ready.carrier?.then(() => { this.carrierSrc = this.play('carrier', { gap: 0 }); });
    }

    _synth(name) {
        const spec = FALLBACK[name];
        if (!spec || !this.ctx) return;
        for (const n of [].concat(spec)) {
            const { freq = 440, to = freq, dur = 0.1, type = 'square', vol = 0.15, delay = 0 } = n;
            const t = this.ctx.currentTime + delay, o = this.ctx.createOscillator(), g = this.ctx.createGain();
            o.type = type;
            o.frequency.setValueAtTime(freq, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + dur);
            g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
            o.connect(g); g.connect(this.sfxGain);
            o.start(t); o.stop(t + dur + 0.02);
        }
    }

    /** The sim's events, as sound. */
    onEvents(events) {
        for (const e of events) {
            if (e.type === 'hit') this.play(e.boss ? 'loot' : 'hit', { vol: 0.5, rate: 0.95 + (e.kills || 1) * 0.04, gap: 0.2 });
            else if (e.type === 'loot') this.play('loot', { vol: e.rar >= 3 ? 1 : 0.55, rate: 1 + e.rar * 0.06, gap: 0.3 });
            else if (e.type === 'levelup') this.play('levelup', { vol: 0.8, gap: 1 });
            else if (e.type === 'questdone' || e.type === 'ending') this.play('quest', { gap: 1 });
            else if (e.type === 'wipe') this.play('defeat');
            else if (e.type === 'boss') this.play('boss');
            else if (e.type === 'rest' || e.type === 'swap') this.play('rest', { vol: 0.6, gap: 1 });
            else if (e.type === 'recruit') this.play('recruit');
            else if (e.type === 'equip') this.play('equip', { vol: 0.7, gap: 0.3 });
            else if (e.type === 'story') this.play('chime', { gap: 1 });
            else if (e.type === 'newchar') this.play('chime');
        }
    }
    ui(kind = 'beep') { this.play(kind === 'key' ? 'key' : 'beep', { vol: kind === 'key' ? 0.7 : 0.6, gap: 0.03 }); }
}

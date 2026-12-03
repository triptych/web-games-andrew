// Sound: ElevenLabs music, effects and announcer voice, with a small Web Audio synth for anything that fails to load.
// Music plays through <audio> elements routed into a gain node (so ../lib/page-audio.js still silences a hidden tab) and
// crossfades between themes. Effects and voices are decoded into AudioBuffers.

const SFX = ['laser', 'pop', 'boom', 'mushroom', 'build', 'upgrade', 'coin', 'rail', 'arc', 'mortar', 'cryo', 'bomb', 'death', 'powerup', 'gold', 'bossroar', 'ui', 'wave', 'spider'];
const VOICES = ['insertcoin', 'getready', 'waveclear', 'boss', 'gameover', 'highscore', 'perfect', 'tower'];

// name → [wave, start Hz, end Hz, seconds, gain, noise?]  the synth fallback, in the 8-bit spirit
const SYN = {
    laser: ['square', 1400, 320, 0.09, 0.07], pop: ['square', 520, 90, 0.12, 0.12, 0.3], boom: ['sawtooth', 160, 30, 0.5, 0.2, 0.8],
    mushroom: ['square', 900, 700, 0.04, 0.06], build: ['triangle', 220, 880, 0.3, 0.18], upgrade: ['square', 440, 1320, 0.35, 0.14],
    coin: ['square', 988, 1319, 0.28, 0.14], rail: ['sawtooth', 1800, 90, 0.35, 0.16, 0.4], arc: ['sawtooth', 700, 1500, 0.2, 0.1, 0.9],
    mortar: ['triangle', 140, 60, 0.3, 0.2, 0.3], cryo: ['sine', 2200, 1200, 0.3, 0.1], bomb: ['sawtooth', 300, 20, 1.2, 0.3, 0.9],
    death: ['sawtooth', 600, 40, 1.1, 0.2, 0.5], powerup: ['square', 500, 1800, 0.3, 0.12], gold: ['square', 1175, 1568, 0.12, 0.1],
    bossroar: ['sawtooth', 120, 50, 1.2, 0.25, 0.6], ui: ['square', 880, 880, 0.05, 0.08], wave: ['square', 523, 1046, 0.5, 0.14], spider: ['square', 300, 900, 0.2, 0.08],
};

export class Audio {
    constructor(base = 'assets/audio/') {
        this.base = base;
        this.ctx = null;
        this.vol = { music: 0.6, sfx: 0.8, voice: 0.9 };
        this.buffers = {};
        this.voiceBuf = {};
        this.loaded = { sfx: 0, voice: 0, failed: 0 };
        this.track = null; this.els = {}; this.lastAt = {}; this.voiceSrc = null; this.voiceQueue = [];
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
        this.voiceGain = ctx.createGain(); this.voiceGain.connect(comp);
        this.meter = ctx.createAnalyser(); this.meter.fftSize = 256; comp.connect(this.meter);
        this.setVolumes(this.vol);
        for (const s of SFX) this._fetch(`${this.base}sfx-${s}.mp3`).then((b) => { this.buffers[s] = b; this.loaded.sfx++; }, () => this.loaded.failed++);
        // a noise buffer for the synth
        const n = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate), d = n.getChannelData(0);
        for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
        this.noise = n;
        if (this.wantMusic) this.music(this.wantMusic, true);
    }

    setVolumes(v) {
        Object.assign(this.vol, v);
        if (!this.ctx) return;
        const t = this.ctx.currentTime;
        this.sfxGain.gain.setTargetAtTime(this.vol.sfx, t, 0.02);
        this.musicGain.gain.setTargetAtTime(this.vol.music * 0.7, t, 0.02);
        this.voiceGain.gain.setTargetAtTime(this.vol.voice * 1.3, t, 0.02);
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
        if (this.track === name && !force) { this.els[name]?.paused && this.els[name].play().catch(() => {}); return; }
        const old = this.els[this.track];
        this.track = name;
        let el = this.els[name];
        if (!el) {
            el = new window.Audio(`${this.base}music-${name}.mp3`);
            el.loop = name !== 'hiscore';
            el.crossOrigin = 'anonymous'; el.preload = 'auto';
            try {
                const src = this.ctx.createMediaElementSource(el);
                el._gain = this.ctx.createGain();
                src.connect(el._gain); el._gain.connect(this.musicGain);
            } catch { /* already connected */ }
            el.addEventListener('error', () => { this.loaded.failed++; });
            this.els[name] = el;
        }
        const t = this.ctx.currentTime;
        if (old && old !== el) {
            old._gain?.gain.setTargetAtTime(0, t, 0.35);
            setTimeout(() => { if (this.els[this.track] !== old) old.pause(); }, 1800);
        }
        el._gain?.gain.cancelScheduledValues(t);
        el._gain?.gain.setValueAtTime(0.0001, t);
        el._gain?.gain.setTargetAtTime(1, t, 0.3);
        if (force || name === 'hiscore') el.currentTime = 0;
        el.play().catch(() => {});
    }
    stopMusic() { this.wantMusic = null; const el = this.els[this.track]; if (el) { el._gain?.gain.setTargetAtTime(0, this.ctx.currentTime, 0.2); setTimeout(() => el.pause(), 800); } this.track = null; }
    musicPlaying() { const el = this.els[this.track]; return !!el && !el.paused; }

    // ------------------------------------------------------------ effects
    play(name, { vol = 1, rate = 1, gap = 0.04 } = {}) {
        if (!this.ctx || this.ctx.state !== 'running') return;
        const now = this.ctx.currentTime;
        if (now - (this.lastAt[name] || 0) < gap) return;
        this.lastAt[name] = now;
        const b = this.buffers[name];
        if (!b) return this._synth(name, vol);
        const s = this.ctx.createBufferSource();
        s.buffer = b; s.playbackRate.value = rate;
        const g = this.ctx.createGain(); g.gain.value = vol;
        s.connect(g); g.connect(this.sfxGain);
        s.start();
    }

    _synth(name, vol = 1) {
        const spec = SYN[name]; if (!spec) return;
        const [type, f0, f1, dur, gain, noise = 0] = spec, ctx = this.ctx, t = ctx.currentTime;
        const o = ctx.createOscillator(), g = ctx.createGain();
        o.type = type;
        o.frequency.setValueAtTime(f0, t);
        o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(gain * vol, t + 0.008);
        g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        o.connect(g); g.connect(this.sfxGain);
        o.start(t); o.stop(t + dur + 0.02);
        if (noise && this.noise) {
            const s = ctx.createBufferSource(), ng = ctx.createGain();
            s.buffer = this.noise;
            ng.gain.setValueAtTime(gain * noise * vol, t);
            ng.gain.exponentialRampToValueAtTime(0.0001, t + dur);
            s.connect(ng); ng.connect(this.sfxGain);
            s.start(t); s.stop(t + dur + 0.02);
        }
    }

    ui(kind = 'click') { this.play('ui', { vol: kind === 'back' ? 0.5 : 0.8, rate: kind === 'back' ? 0.85 : 1, gap: 0.03 }); }

    // ------------------------------------------------------------ the announcer
    async voice(id) {
        if (!this.ctx || !VOICES.includes(id)) return;
        if (this.voiceSrc) { try { this.voiceSrc.stop(); } catch { /* */ } this.voiceSrc = null; }
        let b = this.voiceBuf[id];
        if (!b) {
            try { b = this.voiceBuf[id] = await this._fetch(`${this.base}voice-${id}.mp3`); this.loaded.voice++; } catch { this.loaded.failed++; return; }
        }
        if (this.ctx.state !== 'running') return;
        const s = this.ctx.createBufferSource();
        s.buffer = b; s.connect(this.voiceGain); s.start();
        this.voiceSrc = s;
        const t = this.ctx.currentTime;                     // duck the music under the voice
        this.musicGain.gain.setTargetAtTime(this.vol.music * 0.3, t, 0.05);
        this.musicGain.gain.setTargetAtTime(this.vol.music * 0.7, t + b.duration, 0.3);
    }

    /** Sound for one sim event. `n` thins out the busiest ones. */
    event(e) {
        switch (e.type) {
            case 'fire': this.play('laser', { vol: 0.22, gap: 0.085, rate: 0.95 + Math.random() * 0.12 }); break;
            case 'pop': this.play('pop', { vol: e.head ? 0.9 : 0.55, rate: e.head ? 0.8 : 1 + Math.random() * 0.2, gap: 0.03 }); break;
            case 'mushhit': this.play('mushroom', { vol: 0.4, gap: 0.05, rate: 0.9 + Math.random() * 0.3 }); break;
            case 'mushdie': this.play('mushroom', { vol: 0.5, rate: 0.7, gap: 0.04 }); break;
            case 'boom': this.play('mortar', { vol: 0.8, gap: 0.08 }); break;
            case 'bomb': this.play('bomb', { vol: 1 }); break;
            case 'death': this.play('death', { vol: 1 }); break;
            case 'build': this.play('build', { vol: 0.9 }); if (!e.repair) this.voice('tower'); break;
            case 'upgrade': this.play('upgrade', { vol: 0.9 }); break;
            case 'sell': this.play('gold', { vol: 0.8, rate: 0.8 }); break;
            case 'buy': this.play('coin', { vol: 0.8 }); break;
            case 'denied': this.play('ui', { vol: 0.5, rate: 0.5 }); break;
            case 'pickup': this.play(e.kind === 'gold' ? 'gold' : 'powerup', { vol: 0.8 }); break;
            case 'pestdie': this.play('boom', { vol: 0.45, rate: 1.3, gap: 0.05 }); break;
            case 'pest': if (e.type === 'spider') this.play('spider', { vol: 0.6, gap: 0.5 }); break;
            case 'towerdown': this.play('death', { vol: 0.5, rate: 1.4, gap: 0.2 }); break;
            case 'shieldbreak': this.play('powerup', { vol: 0.7, rate: 0.6 }); break;
            case 'extralife': this.play('powerup', { vol: 0.9, rate: 1.2 }); this.voice('perfect'); break;
            case 'combo': this.play('gold', { vol: 0.6, rate: 1 + Math.min(0.8, e.mult * 0.1) }); break;
            case 'spit': this.play('arc', { vol: 0.4, rate: 0.6, gap: 0.2 }); break;
            case 'regen': this.play('powerup', { vol: 0.5, rate: 1.4 }); break;
            case 'bossdown': this.play('boom', { vol: 1, rate: 0.6 }); this.play('bomb', { vol: 0.8 }); break;
            case 'wavestart': if (e.boss) { this.play('bossroar', { vol: 1 }); this.voice('boss'); } else this.play('wave', { vol: 0.6 }); break;
            case 'waveclear': this.play('wave', { vol: 0.9 }); this.voice('waveclear'); break;
            case 'perk': this.play('upgrade', { vol: 0.8 }); break;
            case 'tfire': {
                const k = e.kind;
                if (k === 'blaster') this.play('laser', { vol: 0.28, rate: 1.25, gap: 0.07 });
                else if (k === 'rail') this.play('rail', { vol: 0.8, gap: 0.1 });
                else if (k === 'scatter') this.play('laser', { vol: 0.35, rate: 0.75, gap: 0.1 });
                else if (k === 'cryo') this.play('cryo', { vol: 0.6, gap: 0.1 });
                else if (k === 'arc') this.play('arc', { vol: 0.7, gap: 0.1 });
                else if (k === 'mortar') this.play('mortar', { vol: 0.5, rate: 1.3, gap: 0.1 });
                break;
            }
            default: break;
        }
    }

    level() {
        if (!this.meter) return 0;
        const a = new Uint8Array(this.meter.fftSize);
        this.meter.getByteTimeDomainData(a);
        let m = 0;
        for (const v of a) m = Math.max(m, Math.abs(v - 128));
        return m / 128;
    }
}

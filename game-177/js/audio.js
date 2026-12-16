// WYRM ROM — sound. Music, effects and Old Dot's voice were made with ElevenLabs (audio/, rebuilt by
// dev/audio/process.py). A small Web Audio synth covers the boss's wind-up and any file that fails to load.
// The context is made on the first gesture; ../lib/page-audio.js suspends it while the tab is hidden, and the music
// <audio> elements are routed through it so they fall silent too.

const SFX = ['boot', 'seek', 'hdd', 'click', 'open', 'close', 'chirp', 'purr', 'sneeze', 'crunch', 'step', 'turn', 'bump',
    'swing', 'hit', 'hurt', 'kill', 'fire', 'frost', 'spark', 'moss', 'void', 'pickup', 'chest', 'rescue', 'levelup',
    'hatch', 'build', 'stairs', 'error', 'spell', 'gpf', 'roar'];
const MUSIC = ['desktop', 'dungeon', 'boss', 'deep', 'ending'];
const BREATH_SFX = { data: 'fire', ember: 'fire', frost: 'frost', spark: 'spark', moss: 'moss', void: 'void' };

export class Audio {
    constructor() {
        this.ctx = null;
        this.vol = { sfx: 0.8, music: 0.6, voice: 0.9 };
        this.buf = {};
        this.voiceBuf = {};
        this.music = { name: null, els: [], cur: 0, want: null };
        this.lastAt = {};
        this.voiceSrc = null;
        this.voiceLine = null;
        this.loaded = 0;
        this.failed = 0;
        this.played = {};            // a count of every sound played, for the tests
    }

    init() {
        if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        const ctx = this.ctx = new AC();
        const comp = ctx.createDynamicsCompressor();
        comp.threshold.value = -12; comp.ratio.value = 4; comp.attack.value = 0.004; comp.release.value = 0.2;
        comp.connect(ctx.destination);
        this.sfx = ctx.createGain(); this.sfx.connect(comp);
        this.mus = ctx.createGain(); this.mus.connect(comp);
        this.duck = ctx.createGain(); this.duck.connect(this.mus);
        this.vox = ctx.createGain(); this.vox.connect(comp);
        this.meter = ctx.createAnalyser(); this.meter.fftSize = 256; comp.connect(this.meter);
        this.setVolumes(this.vol);
        const n = ctx.createBuffer(1, ctx.sampleRate * 0.5, ctx.sampleRate);
        const d = n.getChannelData(0);
        for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
        this.noise = n;
        for (const s of SFX) this.load(s);
        if (this.music.want) this.playMusic(this.music.want, true);
    }

    load(name) {
        fetch(`audio/sfx-${name}.mp3`).then((r) => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); })
            .then((ab) => this.ctx.decodeAudioData(ab))
            .then((b) => { this.buf[name] = b; this.loaded++; })
            .catch(() => { this.failed++; });
    }

    setVolumes(v) {
        Object.assign(this.vol, v);
        if (!this.ctx) return;
        const t = this.ctx.currentTime;
        this.sfx.gain.setTargetAtTime(this.vol.sfx, t, 0.02);
        this.mus.gain.setTargetAtTime(this.vol.music * 0.55, t, 0.05);
        this.vox.gain.setTargetAtTime(this.vol.voice * 1.15, t, 0.02);
    }

    /** Peak output level, 0..1 (the browser test checks that something is audible). */
    level() {
        if (!this.meter) return 0;
        const a = new Uint8Array(this.meter.fftSize);
        this.meter.getByteTimeDomainData(a);
        let p = 0;
        for (const v of a) p = Math.max(p, Math.abs(v - 128));
        return p / 128;
    }

    // ------------------------------------------------------------------ music
    playMusic(name, force = false) {
        this.music.want = name;
        if (!this.ctx || (!force && this.music.name === name)) return;
        this.music.name = name;
        const M = this.music;
        const old = M.els[M.cur];
        if (old) {
            old._gain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.4);
            setTimeout(() => { if (M.els[M.cur] !== old) old.pause(); }, 1800);
        }
        if (!name) return;
        M.cur = 1 - M.cur;
        let el = M.els[M.cur];
        if (!el) {
            el = document.createElement('audio');
            el.preload = 'auto'; el.crossOrigin = 'anonymous';
            const src = this.ctx.createMediaElementSource(el);
            el._gain = this.ctx.createGain();
            src.connect(el._gain); el._gain.connect(this.duck);
            M.els[M.cur] = el;
        }
        el.loop = name !== 'ending';
        el.src = `audio/music-${name}.mp3`;
        el._gain.gain.setValueAtTime(0, this.ctx.currentTime);
        el._gain.gain.setTargetAtTime(1, this.ctx.currentTime, 0.5);
        el.play().catch(() => { /* blocked until a gesture; init() retries */ });
    }
    musicPlaying() { const el = this.music.els[this.music.cur]; return !!el && !el.paused; }

    // ------------------------------------------------------------------ one-shots
    play(name, { vol = 1, rate = 1, gap = 0.04 } = {}) {
        if (!this.ctx || this.ctx.state !== 'running') return false;
        const now = this.ctx.currentTime;
        if (now - (this.lastAt[name] || 0) < gap) return false;
        this.lastAt[name] = now;
        this.played[name] = (this.played[name] || 0) + 1;
        const b = this.buf[name];
        if (!b) { this.synthFallback(name, vol); return false; }
        const s = this.ctx.createBufferSource();
        s.buffer = b;
        s.playbackRate.value = rate;
        const g = this.ctx.createGain();
        g.gain.value = vol;
        s.connect(g); g.connect(this.sfx);
        s.start();
        return true;
    }

    tone({ freq = 440, to = freq, dur = 0.12, type = 'square', vol = 0.2, delay = 0 } = {}) {
        if (!this.ctx || this.ctx.state !== 'running') return;
        const t = this.ctx.currentTime + delay;
        const o = this.ctx.createOscillator(), g = this.ctx.createGain();
        o.type = type;
        o.frequency.setValueAtTime(freq, t);
        o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + dur);
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(vol, t + 0.006);
        g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        o.connect(g); g.connect(this.sfx);
        o.start(t); o.stop(t + dur + 0.02);
    }
    hiss({ dur = 0.2, vol = 0.2, freq = 2000, q = 1, delay = 0 } = {}) {
        if (!this.ctx || this.ctx.state !== 'running') return;
        const t = this.ctx.currentTime + delay;
        const s = this.ctx.createBufferSource(); s.buffer = this.noise;
        const f = this.ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q;
        const g = this.ctx.createGain();
        g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        s.connect(f); f.connect(g); g.connect(this.sfx);
        s.start(t); s.stop(t + dur + 0.02);
    }
    /** A PC-speaker beep for anything whose file did not load. */
    synthFallback(name, vol) {
        if (['hit', 'kill', 'hurt', 'bump', 'gpf', 'roar', 'fire', 'void'].includes(name)) { this.hiss({ dur: 0.25, vol: 0.3 * vol, freq: 600 }); this.tone({ freq: 180, to: 60, dur: 0.22, type: 'square', vol: 0.12 * vol }); }
        else if (['pickup', 'chest', 'levelup', 'rescue', 'build', 'hatch', 'spell'].includes(name)) [660, 880, 1320].forEach((f, i) => this.tone({ freq: f, dur: 0.07, type: 'square', vol: 0.08 * vol, delay: i * 0.06 }));
        else if (name === 'step' || name === 'turn') this.tone({ freq: 120, to: 90, dur: 0.05, type: 'triangle', vol: 0.08 * vol });
        else this.tone({ freq: 520, to: 780, dur: 0.08, type: 'square', vol: 0.06 * vol });
    }

    ui(kind) {
        if (kind === 'click') this.play('click', { vol: 0.5, gap: 0.03 });
        else if (kind === 'open') this.play('open', { vol: 0.55 });
        else if (kind === 'close') this.play('close', { vol: 0.5 });
        else if (kind === 'no') this.play('error', { vol: 0.5, gap: 0.2 });
    }

    // ------------------------------------------------------------------ Old Dot
    async getVoice(id) {
        if (this.voiceBuf[id]) return this.voiceBuf[id];
        try {
            const r = await fetch(`audio/vo-${id}.mp3`);
            if (!r.ok) return null;
            return (this.voiceBuf[id] = await this.ctx.decodeAudioData(await r.arrayBuffer()));
        } catch { return null; }
    }
    /** Speak a line. Resolves to the clip's length in seconds (0 if it didn't play). */
    async voice(id) {
        if (!this.ctx) return 0;
        const b = await this.getVoice(id);
        if (!b || this.ctx.state !== 'running') return 0;
        this.stopVoice();
        const s = this.ctx.createBufferSource();
        s.buffer = b;
        s.connect(this.vox);
        s.start();
        this.voiceSrc = s;
        this.voiceLine = { vo: id, end: this.ctx.currentTime + b.duration };
        this.played['vo:' + id] = (this.played['vo:' + id] || 0) + 1;
        this.duck.gain.setTargetAtTime(0.3, this.ctx.currentTime, 0.08);
        s.onended = () => { if (this.voiceSrc === s) { this.voiceSrc = null; this.voiceLine = null; this.duck.gain.setTargetAtTime(1, this.ctx.currentTime, 0.3); } };
        return b.duration;
    }
    talking() { return !!this.voiceLine && !!this.ctx && this.ctx.currentTime < this.voiceLine.end; }
    stopVoice() {
        if (this.voiceSrc) { try { this.voiceSrc.stop(); } catch { /* already stopped */ } this.voiceSrc = null; }
        this.voiceLine = null;
        if (this.ctx) this.duck.gain.setTargetAtTime(1, this.ctx.currentTime, 0.2);
    }

    // ------------------------------------------------------------------ the game
    onEvents(G, events) {
        let hits = 0;
        for (const e of events) {
            const r = 0.92 + Math.random() * 0.16;
            switch (e.type) {
                case 'move': this.play('step', { vol: 0.45, rate: r, gap: 0.06 }); break;
                case 'turn': this.play('turn', { vol: 0.3, rate: r, gap: 0.06 }); break;
                case 'bump': this.play('bump', { vol: 0.5, gap: 0.12 }); break;
                case 'swing': this.play('swing', { vol: 0.5, rate: r }); break;
                case 'miss': this.play('swing', { vol: 0.35, rate: 1.4 }); break;
                case 'hit': if (e.src !== 'breath' && hits++ < 2) this.play('hit', { vol: e.src === 'bite' ? 0.45 : 0.65, rate: e.src === 'bite' ? 1.25 : r, gap: 0.05 }); break;
                case 'kill': this.play('kill', { vol: 0.7, rate: r, gap: 0.05 }); break;
                case 'bossDown': this.play('kill', { vol: 1, rate: 0.6, gap: 0 }); this.play('roar', { vol: 0.9, rate: 0.8 }); break;
                case 'hurt': this.play('hurt', { vol: 0.8, rate: r, gap: 0.08 }); break;
                case 'breath': this.play(BREATH_SFX[e.el] || 'fire', { vol: 0.85 }); if (e.el2) this.play(BREATH_SFX[e.el2], { vol: 0.5, rate: 1.1 }); break;
                case 'heal': if (e.src === 'moss') break; this.play('spell', { vol: 0.5, rate: 1.2 }); break;
                case 'cast': this.play('spell', { vol: 0.75 }); break;
                case 'pickup': case 'spell': case 'floppy': this.play('pickup', { vol: 0.7 }); break;
                case 'app': this.play('pickup', { vol: 0.7 }); this.play('chirp', { vol: 0.6 }); break;
                case 'chest': this.play('chest', { vol: 0.8 }); break;
                case 'rescue': this.play('rescue', { vol: 0.8 }); break;
                case 'egg': this.play('chirp', { vol: 0.7, rate: 1.3 }); break;
                case 'levelup': this.play('levelup', { vol: 0.8 }); break;
                case 'change': this.play('levelup', { vol: 0.6, rate: 0.8 }); break;
                case 'hatch': this.play('hatch', { vol: 0.9 }); break;
                case 'build': this.play('build', { vol: 0.8 }); break;
                case 'kingdom': this.play('levelup', { vol: 0.9, rate: 0.7 }); break;
                case 'stairs': this.play('stairs', { vol: 0.8 }); break;
                case 'refuse': this.play('error', { vol: 0.5 }); break;
                case 'crash': this.play('gpf', { vol: 0.9 }); this.playMusic('desktop'); break;
                case 'leave': this.play('close', { vol: 0.6 }); this.playMusic(G.ended && e.how === 'boss' ? 'ending' : 'desktop'); break;
                case 'enter': this.play('seek', { vol: 0.7 }); this.play('hdd', { vol: 0.5 }); this.playMusic(e.ri >= 3 ? 'deep' : 'dungeon'); break;
                case 'floor': if (G.D && G.D.last) this.playMusic('boss'); break;
                case 'sneeze': this.play('sneeze', { vol: 0.8, rate: r }); if (!e.dungeon) this.play('fire', { vol: 0.35, rate: 1.3 }); break;
                case 'feed': case 'ateFile': case 'eaten': this.play('crunch', { vol: e.type === 'eaten' ? 0.5 : 0.75, rate: r }); break;
                case 'pet': this.play('purr', { vol: 0.75 }); break;
                case 'trash': this.play('crunch', { vol: 0.4, rate: 1.5 }); break;
                case 'newFile': this.play('click', { vol: 0.3, rate: 0.8 }); break;
                case 'upgrade': this.play('boot', { vol: 0.7 }); this.play('hdd', { vol: 0.4 }); break;
                case 'unlock': this.play('open', { vol: 0.7 }); break;
                case 'drawing': this.play('chirp', { vol: 0.6 }); break;
                case 'boss': this.play('roar', { vol: 1 }); this.playMusic('boss'); break;
                case 'bossWind': this.tone({ freq: 110, to: 70, dur: 0.6, type: 'sawtooth', vol: 0.08 }); break;
                case 'ending': this.playMusic('ending'); break;
                case 'pick': this.play('chirp', { vol: 0.6 }); break;
                default: break;
            }
        }
    }
}

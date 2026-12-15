// MIDWAY MORTIS — sound. ElevenLabs music, effects and voices (audio/), with a Web Audio synth for the tiny
// rapid sounds (ticket pings in a stream, glass tinks) and as a fallback for anything that fails to load.
// The context is made on the first user gesture; ../lib/page-audio.js suspends it while the tab is hidden, and
// the music <audio> elements are routed through it so they fall silent too.
//
// Voices: Bleak and Zola share one channel (one line at a time, the music ducks under it). A story line always
// plays; a heckle is dropped if someone is already talking.

const SFX = ['pop', 'hit', 'kill-s', 'kill-l', 'ticket', 'cascade', 'drop', 'legs', 'hurt', 'die', 'bell', 'clear', 'buy',
    'hammer', 'fire', 'laugh', 'souls', 'roar', 'prize', 'zap', 'ring'];

/** Heckles: dropped when a line is already playing. Everything else is story and always plays. */
const CHATTER = /^b_(t\d|hurt|low|jackpot|clear\d)$/;

export class Audio {
    constructor() {
        this.ctx = null;
        this.vol = { sfx: 0.8, music: 0.6, voice: 0.9 };
        this.buf = {};
        this.voiceBuf = {};
        this.music = { name: null, els: [], cur: 0, want: null };
        this.lastAt = {};
        this.voiceSrc = null;
        this.voiceLine = null;       // { vo, prio, end } while a line plays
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
        fetch(`audio/sfx/${name}.mp3`).then((r) => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); })
            .then((ab) => this.ctx.decodeAudioData(ab))
            .then((b) => { this.buf[name] = b; this.loaded++; })
            .catch(() => { this.failed++; });
    }

    setVolumes(v) {
        Object.assign(this.vol, v);
        if (!this.ctx) return;
        const t = this.ctx.currentTime;
        this.sfx.gain.setTargetAtTime(this.vol.sfx, t, 0.02);
        this.mus.gain.setTargetAtTime(this.vol.music * 0.6, t, 0.05);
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
            old._gain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.35);
            setTimeout(() => { if (M.els[M.cur] !== old) old.pause(); }, 1500);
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
        el.src = `audio/music/${name}.mp3`;
        el._gain.gain.setValueAtTime(0, this.ctx.currentTime);
        el._gain.gain.setTargetAtTime(1, this.ctx.currentTime, 0.4);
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
    synthFallback(name, vol) {
        if (name.startsWith('kill') || name === 'die' || name === 'hammer') { this.hiss({ dur: 0.35, vol: 0.35 * vol, freq: 500 }); this.tone({ freq: 160, to: 50, dur: 0.3, type: 'sawtooth', vol: 0.18 * vol }); }
        else if (name === 'ticket' || name === 'prize' || name === 'buy' || name === 'clear' || name === 'bell') [880, 1175, 1760].forEach((f, i) => this.tone({ freq: f, dur: 0.08, type: 'triangle', vol: 0.12 * vol, delay: i * 0.05 }));
        else if (name === 'pop') this.tone({ freq: 900, to: 300, dur: 0.05, type: 'square', vol: 0.05 * vol });
        else this.tone({ freq: 400, to: 700, dur: 0.12, type: 'triangle', vol: 0.1 * vol });
    }

    ui(kind) {
        if (kind === 'click') this.tone({ freq: 880, to: 1320, dur: 0.05, type: 'triangle', vol: 0.1 });
        else if (kind === 'move') this.tone({ freq: 660, dur: 0.03, type: 'square', vol: 0.05 });
        else if (kind === 'open') this.tone({ freq: 440, to: 880, dur: 0.08, type: 'triangle', vol: 0.1 });
        else if (kind === 'close') this.tone({ freq: 880, to: 440, dur: 0.08, type: 'triangle', vol: 0.1 });
        else if (kind === 'no') this.tone({ freq: 200, to: 140, dur: 0.12, type: 'square', vol: 0.06 });
    }

    // ------------------------------------------------------------------ voices
    async getVoice(id) {
        if (this.voiceBuf[id]) return this.voiceBuf[id];
        try {
            const r = await fetch(`audio/vo/${id}.mp3`);
            if (!r.ok) return null;
            return (this.voiceBuf[id] = await this.ctx.decodeAudioData(await r.arrayBuffer()));
        } catch { return null; }
    }

    /** Fetch and decode lines ahead of time. */
    preload(ids) { if (this.ctx) for (const id of ids) this.getVoice(id); }

    /** The priority of a line: story 2, heckles 0. */
    static prio(id) { return CHATTER.test(id) ? 0 : 2; }

    /** Speak a line. Resolves to the clip's length in seconds (0 if it didn't play). */
    async voice(id, prio = Audio.prio(id)) {
        if (!this.ctx) return 0;
        const now = this.ctx.currentTime;
        if (this.voiceLine && now < this.voiceLine.end && prio < 2) return 0;
        const b = await this.getVoice(id);
        if (!b || this.ctx.state !== 'running') return 0;
        if (this.voiceLine && this.ctx.currentTime < this.voiceLine.end && this.voiceLine.prio > prio) return 0;
        this.stopVoice();
        const s = this.ctx.createBufferSource();
        s.buffer = b;
        s.connect(this.vox);
        s.start();
        this.voiceSrc = s;
        this.voiceLine = { vo: id, prio, end: this.ctx.currentTime + b.duration };
        this.played['vo:' + id] = (this.played['vo:' + id] || 0) + 1;
        this.duck.gain.setTargetAtTime(0.35, this.ctx.currentTime, 0.08);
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
        let kills = 0, tix = 0, hits = 0;
        for (const e of events) {
            switch (e.type) {
                case 'shoot': this.play('pop', { vol: 0.32, rate: 0.9 + Math.random() * 0.25, gap: 0.09 }); break;
                case 'hit':
                    if (e.src === 'cloud') break;
                    if (hits++ < 1) this.play('hit', { vol: e.crit ? 0.7 : 0.35, rate: e.crit ? 1.3 : 0.9 + Math.random() * 0.3, gap: 0.05 });
                    break;
                case 'kill':
                    if (e.big) this.play('kill-l', { vol: 0.9, rate: 0.9 + Math.random() * 0.2, gap: 0.08 });
                    else if (kills++ < 2) this.play('kill-s', { vol: 0.6, rate: 0.85 + Math.random() * 0.4, gap: 0.03 });
                    break;
                case 'ticket':
                    // a rising ping in a stream of tickets, the file for the first
                    if (tix++ < 1) this.play('ticket', { vol: 0.35, rate: 1 + Math.min(0.6, (this.tixRun = (this.tixRun || 0) + 0.04)), gap: 0.05 });
                    break;
                case 'jackpot': this.play('cascade', { vol: 1, gap: 0.5 }); this.play('bell', { vol: 0.7, gap: 0.5 }); break;
                case 'fall': if (e.kind === 'ticket') this.tone({ freq: 2400 + Math.random() * 800, dur: 0.03, type: 'triangle', vol: 0.025 }); break;
                case 'drop': this.play('drop', { vol: 0.5, rate: 0.9 + Math.random() * 0.2, gap: 0.15 }); break;
                case 'sprout': this.play('legs', { vol: e.boss ? 1 : 0.32, rate: e.boss ? 0.6 : 0.95 + Math.random() * 0.25, gap: 0.12 }); break;
                case 'glass': this.tone({ freq: 3200 + Math.random() * 600, to: 2400, dur: 0.04, type: 'sine', vol: 0.03 }); break;
                case 'hurt': this.play('hurt', { vol: 0.9, gap: 0.15 }); break;
                case 'dead': this.play('die', { vol: 1, gap: 0 }); this.playMusic(null); break;
                case 'revive': this.play('souls', { vol: 0.8, rate: 1.3 }); break;
                case 'dash': this.hiss({ dur: 0.18, vol: 0.12, freq: 1400, q: 0.7 }); break;
                case 'ring': this.play('ring', { vol: 0.4, gap: 0.2 }); break;
                case 'fire': this.play('fire', { vol: 0.55, gap: 0.2 }); break;
                case 'slam': this.play('hammer', { vol: 0.75, gap: 0.2 }); this.play('bell', { vol: 0.35, rate: 1.2, gap: 0.2 }); break;
                case 'zap': this.play('zap', { vol: 0.8, gap: 0.2 }); break;
                case 'prize': this.play('prize', { vol: 0.85, gap: 0.1 }); if (e.kind === 'rocket') this.play('kill-l', { vol: 0.8, rate: 1.2, gap: 0 }); break;
                case 'wind': if (e.foe === 'teddy') this.tone({ freq: 90, to: 60, dur: 0.8, type: 'sawtooth', vol: 0.08 }); else if (e.foe === 'horse') this.tone({ freq: 300, to: 600, dur: 0.4, type: 'triangle', vol: 0.05 }); break;
                case 'tslam': this.play('hammer', { vol: 1, rate: 0.6, gap: 0 }); this.play('kill-l', { vol: 0.5, rate: 0.6, gap: 0 }); break;
                case 'thud': this.tone({ freq: e.big ? 90 : 160, to: 50, dur: 0.12, type: 'sine', vol: e.big ? 0.25 : 0.06 }); break;
                case 'eshoot': this.play('zap', { vol: 0.2, rate: 1.6, gap: 0.2 }); break;
                case 'hats': this.tone({ freq: 500, to: 250, dur: 0.15, type: 'triangle', vol: 0.06 }); break;
                case 'sweepwarn': this.tone({ freq: 220, to: 880, dur: 0.9, type: 'sawtooth', vol: 0.05 }); break;
                case 'sweep': this.hiss({ dur: 0.35, vol: 0.35, freq: 900, q: 0.5 }); break;
                case 'dive': this.play('laugh', { vol: 0.8, gap: 1 }); break;
                case 'wavestart': this.tixRun = 0; this.playMusic(e.boss === 'bleak' ? 'boss' : 'wave'); break;
                case 'bossin': this.play('roar', { vol: 1, rate: 0.85 }); this.play('laugh', { vol: 0.9, gap: 0 }); break;
                case 'bossready': this.playMusic('boss'); break;
                case 'bossphase': this.play('roar', { vol: 0.9, rate: 1.1 }); break;
                case 'bossdown': this.play('kill-l', { vol: 1, rate: 0.7, gap: 0 }); this.play('souls', { vol: 0.8 }); this.playMusic('wave'); break;
                case 'bossdie': this.play('kill-l', { vol: 1, rate: 0.6, gap: 0 }); this.play('souls', { vol: 1 }); this.playMusic(null); break;
                case 'clear': this.play('clear', { vol: 0.85 }); this.play('souls', { vol: 0.6 }); break;
                case 'learn': this.play('buy', { vol: 0.9, gap: 0 }); break;
                default: break;
            }
        }
        // the teddy's show gets the boss music once he lands
        for (const e of events) if (e.type === 'sprout' && e.boss) this.playMusic('boss');
    }
}

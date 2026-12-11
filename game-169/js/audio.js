// SUPERNOVA SQUADRON — sound. ElevenLabs music, effects and voices (audio/), with a Web Audio synth for the
// tiny rapid sounds (grazes, medals in a chain) and as a fallback for anything that fails to load.
// The context is made on the first user gesture; ../lib/page-audio.js suspends it while the tab is hidden, and
// the music <audio> elements are routed through it so they fall silent too.
//
// Voices: Pip and Vorgoth share one channel (one line at a time, the music ducks under it); the arena announcer
// has his own, so "WAVE CLEAR!" can land over Pip's chatter.

const SFX = ['shot', 'boom-s', 'boom-l', 'boss-die', 'powerup', 'hurt', 'bomb', 'warning', '1up', 'clear', 'nova', 'laser', 'die', 'medal', 'roar'];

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
        this.annSrc = null;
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
        this.mus.gain.setTargetAtTime(this.vol.music * 0.65, t, 0.05);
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
            el.loop = true; el.preload = 'auto'; el.crossOrigin = 'anonymous';
            const src = this.ctx.createMediaElementSource(el);
            el._gain = this.ctx.createGain();
            src.connect(el._gain); el._gain.connect(this.duck);
            M.els[M.cur] = el;
        }
        el.loop = name !== 'victory';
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
        if (name.startsWith('boom') || name === 'boss-die' || name === 'die' || name === 'bomb') { this.hiss({ dur: 0.5, vol: 0.4 * vol, freq: 400 }); this.tone({ freq: 120, to: 40, dur: 0.4, type: 'sawtooth', vol: 0.2 * vol }); }
        else if (name === 'powerup' || name === '1up' || name === 'clear') [660, 880, 1320].forEach((f, i) => this.tone({ freq: f, dur: 0.1, type: 'triangle', vol: 0.15, delay: i * 0.05 }));
        else if (name === 'shot') this.tone({ freq: 1600, to: 700, dur: 0.04, type: 'square', vol: 0.03 * vol });
        else if (name === 'warning') [0, 0.5, 1].forEach((d) => this.tone({ freq: 880, to: 440, dur: 0.4, type: 'sawtooth', vol: 0.12, delay: d }));
        else this.tone({ freq: 500, to: 900, dur: 0.15, type: 'triangle', vol: 0.12 });
    }

    ui(kind) {
        if (kind === 'click') this.tone({ freq: 880, to: 1320, dur: 0.05, type: 'triangle', vol: 0.1 });
        else if (kind === 'move') this.tone({ freq: 660, dur: 0.03, type: 'square', vol: 0.05 });
        else if (kind === 'open') this.tone({ freq: 440, to: 880, dur: 0.08, type: 'triangle', vol: 0.1 });
        else if (kind === 'close') this.tone({ freq: 880, to: 440, dur: 0.08, type: 'triangle', vol: 0.1 });
        else if (kind === 'text') this.tone({ freq: 1400 + Math.random() * 300, dur: 0.02, type: 'square', vol: 0.02 });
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

    /**
     * Speak a line on the character channel. prio: 2 story (always), 1 important call, 0 chatter (dropped if
     * anything is already talking). Resolves to the clip's length in seconds (0 if it didn't play).
     */
    async voice(id, prio = 2) {
        if (!this.ctx) return 0;
        const now = this.ctx.currentTime;
        if (this.voiceLine && now < this.voiceLine.end && this.voiceLine.prio >= prio && prio < 2) return 0;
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
        this.duck.gain.setTargetAtTime(0.4, this.ctx.currentTime, 0.08);
        s.onended = () => { if (this.voiceSrc === s) { this.voiceSrc = null; this.voiceLine = null; this.duck.gain.setTargetAtTime(1, this.ctx.currentTime, 0.3); } };
        return b.duration;
    }
    talking() { return !!this.voiceLine && !!this.ctx && this.ctx.currentTime < this.voiceLine.end; }
    stopVoice() {
        if (this.voiceSrc) { try { this.voiceSrc.stop(); } catch { /* already stopped */ } this.voiceSrc = null; }
        this.voiceLine = null;
        if (this.ctx) this.duck.gain.setTargetAtTime(1, this.ctx.currentTime, 0.2);
    }

    /** The announcer: his own channel, newest call wins. */
    async announce(id) {
        if (!this.ctx) return;
        const b = await this.getVoice(id);
        if (!b || this.ctx.state !== 'running') return;
        if (this.annSrc) { try { this.annSrc.stop(); } catch { /* */ } }
        const s = this.ctx.createBufferSource();
        s.buffer = b;
        const g = this.ctx.createGain(); g.gain.value = 0.85;
        s.connect(g); g.connect(this.vox);
        s.start();
        this.annSrc = s;
        this.played['vo:' + id] = (this.played['vo:' + id] || 0) + 1;
    }

    // ------------------------------------------------------------------ the game
    onEvents(G, events) {
        let kills = 0, hits = 0;
        for (const e of events) {
            switch (e.type) {
                case 'shoot': this.play('shot', { vol: 0.14, rate: 0.95 + Math.random() * 0.1, gap: 0.17 }); break;
                case 'hit': if (hits++ < 1) this.tone({ freq: e.boss ? 260 : 420, to: e.boss ? 160 : 220, dur: 0.03, type: 'square', vol: 0.02 }); break;
                case 'kill':
                    if (e.big) this.play('boom-l', { vol: 0.9, rate: 0.9 + Math.random() * 0.2, gap: 0.06 });
                    else if (kills++ < 2) this.play('boom-s', { vol: 0.55, rate: 0.85 + Math.random() * 0.35, gap: 0.03 });
                    break;
                case 'bossboom': this.play(e.big ? 'boom-l' : 'boom-s', { vol: 0.7, rate: 0.7 + Math.random() * 0.5, gap: 0.05 }); break;
                case 'pickup':
                    if (e.kind === 'M') this.tone({ freq: 1320 + Math.min(G.star, 10) * 90, to: 2200 + Math.min(G.star, 10) * 120, dur: 0.07, type: 'triangle', vol: 0.06 });
                    else if (e.kind === 'L') this.play('1up', { vol: 0.9 });
                    else this.play('powerup', { vol: 0.75, gap: 0.06 });
                    break;
                case 'hurt': this.play('hurt', { vol: 1 }); break;
                case 'pdie': this.play('die', { vol: 1 }); this.play('boom-l', { vol: 0.8, rate: 0.8, gap: 0 }); break;
                case 'bomb': this.play('bomb', { vol: 1, gap: 0.2 }); break;
                case 'nova': this.play('nova', { vol: 1 }); break;
                case 'graze': this.tone({ freq: 2600, to: 3600, dur: 0.03, type: 'sine', vol: 0.035 }); break;
                case 'warning': this.play('warning', { vol: 0.9, gap: 1 }); this.playMusic(null); break;
                case 'bossready': this.play('roar', { vol: 0.9, rate: e.bk === 'vorgoth' ? 0.8 : e.bk === 'junk' ? 1.15 : 1 }); this.playMusic('boss'); break;
                case 'bossphase': this.play('roar', { vol: 0.8, rate: 0.9 }); this.play('boom-l', { vol: 0.6, rate: 0.7, gap: 0 }); break;
                case 'laser': this.play('laser', { vol: 0.65, gap: 0.2 }); break;
                case 'laserwarn': this.tone({ freq: 220, to: 880, dur: 0.5, type: 'sawtooth', vol: 0.05 }); break;
                case 'inhale': this.hiss({ dur: 2.2, vol: 0.12, freq: 600, q: 0.6 }); break;
                case 'bossdie': this.play('boss-die', { vol: 1 }); this.playMusic(null); break;
                case 'waveclear': this.play('clear', { vol: 0.75 }); break;
                case 'sectorclear': this.playMusic('victory'); break;
                case '1up': this.play('1up', { vol: 0.9, gap: 0.5 }); break;
                case 'maxpower': this.play('powerup', { vol: 1, rate: 1.25, gap: 0 }); break;
                case 'combo': this.tone({ freq: 880, to: 1760, dur: 0.12, type: 'triangle', vol: 0.08 }); break;
                default: break;
            }
        }
    }
}

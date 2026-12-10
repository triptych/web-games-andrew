// Broadside Bay — sound. Music, effects and the beach ambience were generated with ElevenLabs (audio/*.mp3, see
// dev/audio/README.md). Effects are decoded into buffers and answer sim events, rationed so a big wave doesn't turn
// into a wall of noise; music streams through <audio> elements and crossfades between screens. A small Web Audio
// synth stands in for any effect file that can't be loaded and plays the UI blips.
// The context is made on the first gesture; ../lib/page-audio.js suspends it in a hidden tab.

const SFX = ['cannon', 'musket', 'mortar', 'kaboom', 'splash', 'crunch', 'clash', 'harpoon', 'coins', 'levelup', 'bell', 'siren', 'roar', 'bonk', 'cheer', 'leak'];
const STINGS = ['win', 'lose'];
const LOOPS = ['title', 'chart', 'battle', 'boss'];
// per effect: volume, and the shortest gap between two plays (s)
const MIX = {
    cannon: [0.45, 0.07], musket: [0.3, 0.05], mortar: [0.5, 0.15], kaboom: [0.7, 0.12], splash: [0.35, 0.08],
    crunch: [0.4, 0.08], clash: [0.3, 0.1], harpoon: [0.35, 0.08], coins: [0.35, 0.1], levelup: [0.6, 0.3],
    bell: [0.55, 0.5], siren: [0.5, 0.8], roar: [0.8, 0.8], bonk: [0.55, 0.2], cheer: [0.55, 0.8], leak: [0.7, 0.25],
};

export class Audio {
    constructor() {
        this.ctx = null;
        this.sfxVol = 0.8;
        this.musicVol = 0.6;
        this.buffers = {};
        this.tracks = {};
        this.last = {};                  // effect -> context time it last played
        this.current = null;
        this.want = null;
        this.amb = null;
        this.ambOn = false;
    }

    get ok() { return !!this.ctx && this.ctx.state === 'running'; }

    init() {
        if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        const ctx = this.ctx = new AC();
        const comp = ctx.createDynamicsCompressor();
        comp.threshold.value = -14; comp.ratio.value = 4;
        comp.connect(ctx.destination);
        this.sfx = ctx.createGain(); this.sfx.gain.value = this.sfxVol; this.sfx.connect(comp);
        this.music = ctx.createGain(); this.music.gain.value = this.musicVol * 0.55; this.music.connect(comp);
        this.ambGain = ctx.createGain(); this.ambGain.gain.value = 0; this.ambGain.connect(this.sfx);
        const len = ctx.sampleRate * 0.4;
        this.noise = ctx.createBuffer(1, len, ctx.sampleRate);
        const d = this.noise.getChannelData(0);
        for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
        const load = (name, file) => fetch(`audio/${file}.mp3`)
            .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(r.status))))
            .then((b) => ctx.decodeAudioData(b))
            .then((buf) => { this.buffers[name] = buf; if (name === 'waves') this.ambient(this.ambOn); })
            .catch(() => { /* the synth stands in */ });
        for (const n of SFX) load(n, 'sfx-' + n);
        for (const n of STINGS) load('mus-' + n, 'music-' + n);
        load('waves', 'amb-waves');
        if (this.want !== null) { const w = this.want; this.want = null; this.current = null; this.play(w); }
    }

    setVolumes(sfx, music) {
        this.sfxVol = sfx; this.musicVol = music;
        if (!this.ctx) return;
        this.sfx.gain.setTargetAtTime(sfx, this.ctx.currentTime, 0.02);
        this.music.gain.setTargetAtTime(music * 0.55, this.ctx.currentTime, 0.05);
    }

    // ------------------------------------------------------------------ music
    _track(name) {
        let el = this.tracks[name];
        if (el) return el;
        el = new window.Audio(`audio/music-${name}.mp3`);
        el.loop = true;
        el.preload = 'auto';
        const g = this.ctx.createGain();
        g.gain.value = 0;
        try { this.ctx.createMediaElementSource(el).connect(g); } catch { /* already connected */ }
        g.connect(this.music);
        el._gain = g;
        this.tracks[name] = el;
        return el;
    }

    /** Crossfade to a looping track (title, chart, battle, boss), or to silence with null. */
    play(name) {
        this.want = name;
        if (!this.ctx || this.current === name) return;
        this.current = name;
        const t = this.ctx.currentTime;
        for (const [n, el] of Object.entries(this.tracks)) {
            if (n === name) continue;
            el._gain.gain.cancelScheduledValues(t);
            el._gain.gain.setTargetAtTime(0, t, 0.3);
            setTimeout(() => { if (this.current !== n) el.pause(); }, 1500);
        }
        if (!name || !LOOPS.includes(name)) return;
        const el = this._track(name);
        el._gain.gain.cancelScheduledValues(t);
        el._gain.gain.setTargetAtTime(1, t, 0.4);
        el.play().catch(() => { /* autoplay blocked or no file: silence */ });
    }

    /** A one-shot music sting (win, lose): ducks the loop under it. */
    sting(name) {
        if (!this.ok) return;
        const buf = this.buffers['mus-' + name];
        if (!buf) { this.fanfare(name === 'win'); return; }
        const s = this.ctx.createBufferSource();
        s.buffer = buf;
        s.connect(this.music);
        s.start();
        const el = this.tracks[this.current];
        if (el) {
            const t = this.ctx.currentTime;
            el._gain.gain.cancelScheduledValues(t);
            el._gain.gain.setTargetAtTime(0.15, t, 0.1);
            el._gain.gain.setTargetAtTime(1, t + buf.duration - 0.5, 0.6);
        }
    }

    /** The beach: waves and gulls under the battle. */
    ambient(on) {
        this.ambOn = on;
        if (!this.ctx) return;
        const t = this.ctx.currentTime;
        if (on && !this.amb && this.buffers.waves) {
            const s = this.ctx.createBufferSource();
            s.buffer = this.buffers.waves;
            s.loop = true;
            s.connect(this.ambGain);
            s.start();
            this.amb = s;
        }
        this.ambGain.gain.setTargetAtTime(on ? 0.5 : 0, t, 0.6);
    }

    // ------------------------------------------------------------------ effects
    /** Play an effect clip (rationed); falls back to a synth sound when the file isn't there. */
    fx(name, { vol = 1, rate = 1, jitter = 0.08 } = {}) {
        if (!this.ok) return;
        const [v, gap] = MIX[name] || [0.5, 0.05];
        const t = this.ctx.currentTime;
        if (t - (this.last[name] || -1) < gap) return;
        this.last[name] = t;
        const buf = this.buffers[name];
        if (!buf) { this.synth(name); return; }
        const s = this.ctx.createBufferSource(), g = this.ctx.createGain();
        s.buffer = buf;
        s.playbackRate.value = rate * (1 + (Math.random() - 0.5) * 2 * jitter);
        g.gain.value = v * vol;
        s.connect(g); g.connect(this.sfx);
        s.start();
    }

    tone({ freq = 440, to = freq, dur = 0.12, type = 'square', vol = 0.2, delay = 0 } = {}) {
        if (!this.ok) return;
        const t = this.ctx.currentTime + delay;
        const o = this.ctx.createOscillator(), g = this.ctx.createGain();
        o.type = type;
        o.frequency.setValueAtTime(freq, t);
        o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + dur);
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(vol, t + 0.01);
        g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        o.connect(g); g.connect(this.sfx);
        o.start(t); o.stop(t + dur + 0.02);
    }
    thump(vol = 0.4, dur = 0.25, f = 600) {
        if (!this.ok) return;
        const t = this.ctx.currentTime;
        const s = this.ctx.createBufferSource(), flt = this.ctx.createBiquadFilter(), g = this.ctx.createGain();
        s.buffer = this.noise;
        flt.type = 'lowpass'; flt.frequency.setValueAtTime(f, t); flt.frequency.exponentialRampToValueAtTime(60, t + dur);
        g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        s.connect(flt); flt.connect(g); g.connect(this.sfx);
        s.start(t); s.stop(t + dur);
    }
    synth(name) {
        switch (name) {
            case 'cannon': case 'mortar': case 'kaboom': case 'crunch': case 'leak': this.thump(name === 'kaboom' ? 0.6 : 0.35, name === 'kaboom' ? 0.6 : 0.25); break;
            case 'musket': case 'clash': this.thump(0.25, 0.08, 3000); break;
            case 'splash': this.thump(0.2, 0.3, 1500); break;
            case 'coins': [1320, 1760].forEach((f, i) => this.tone({ freq: f, dur: 0.08, type: 'triangle', vol: 0.1, delay: i * 0.06 })); break;
            case 'levelup': [523, 659, 784, 1047].forEach((f, i) => this.tone({ freq: f, dur: 0.12, type: 'triangle', vol: 0.14, delay: i * 0.07 })); break;
            case 'bell': [0, 0.25].forEach((d) => this.tone({ freq: 880, to: 870, dur: 0.6, type: 'sine', vol: 0.18, delay: d })); break;
            case 'bonk': this.tone({ freq: 500, to: 120, dur: 0.3, type: 'triangle', vol: 0.2 }); break;
            case 'harpoon': this.tone({ freq: 900, to: 300, dur: 0.15, type: 'sawtooth', vol: 0.06 }); break;
            case 'siren': this.tone({ freq: 880, to: 990, dur: 0.6, type: 'sine', vol: 0.08 }); break;
            case 'roar': this.tone({ freq: 90, to: 50, dur: 0.8, type: 'sawtooth', vol: 0.15 }); break;
            case 'cheer': this.fanfare(true); break;
            default: this.tone({ freq: 440, dur: 0.05, vol: 0.05 });
        }
    }
    fanfare(up) {
        const notes = up ? [523, 659, 784, 1047] : [392, 370, 349, 262];
        notes.forEach((f, i) => this.tone({ freq: f, dur: 0.22, type: 'triangle', vol: 0.15, delay: i * 0.14 }));
    }

    ui(kind) {
        if (kind === 'click') this.tone({ freq: 660, dur: 0.05, type: 'triangle', vol: 0.1 });
        else if (kind === 'open') this.tone({ freq: 440, to: 660, dur: 0.08, type: 'triangle', vol: 0.1 });
        else if (kind === 'close') this.tone({ freq: 660, to: 440, dur: 0.08, type: 'triangle', vol: 0.1 });
        else if (kind === 'no') this.tone({ freq: 200, to: 150, dur: 0.15, type: 'square', vol: 0.06 });
        else if (kind === 'select') this.tone({ freq: 880, dur: 0.04, type: 'triangle', vol: 0.08 });
    }

    onEvents(G, events) {
        for (const e of events) {
            switch (e.type) {
                case 'shot':
                    if (e.kind === 'ball') this.fx('cannon', { vol: 0.8 });
                    else if (e.kind === 'big') this.fx('cannon', { vol: 1.2, rate: 0.8 });
                    else if (e.kind === 'shot') this.fx('musket');
                    else if (e.kind === 'harpoon') this.fx('harpoon');
                    else if (e.kind === 'mortar') this.fx('mortar');
                    else if (e.kind === 'bottle') this.tone({ freq: 700, to: 500, dur: 0.08, type: 'triangle', vol: 0.04 });
                    break;
                case 'boom': if (e.water) this.fx('splash'); else this.fx('kaboom', { vol: e.kind === 'mortar' || e.kind === 'big' ? 1 : 0.6 }); break;
                case 'miss': this.fx('splash', { vol: 0.6 }); break;
                case 'hit': if (e.crit) this.fx('clash'); break;
                case 'kill':
                    if (e.boss || e.elite) { this.fx('kaboom', { vol: 1.3, rate: 0.8 }); this.fx('cheer'); }
                    else this.fx('crunch', { vol: 0.7 });
                    if (e.gold) this.fx('coins', { vol: 0.5 });
                    break;
                case 'blast': this.fx('kaboom', { vol: 1.2 }); break;
                case 'foeHit': this.fx(e.big ? 'cannon' : 'clash', { vol: 0.8 }); break;
                case 'broadside': this.fx('kaboom', { vol: 1, rate: 0.7 }); break;
                case 'slam': this.fx('roar', { vol: 0.7 }); this.fx('crunch', { vol: 1.2, rate: 0.7 }); break;
                case 'charm': this.fx('siren'); break;
                case 'summon': if (e.id === 'shark') this.fx('roar', { vol: 0.8 }); else this.fx('bell', { vol: 0.5, rate: 0.7 }); break;
                case 'spawn': if (e.boss) this.fx('roar', { rate: 0.85 }); break;
                case 'leak': this.fx('leak'); break;
                case 'ko': this.fx('bonk'); break;
                case 'revive': this.tone({ freq: 400, to: 800, dur: 0.2, type: 'triangle', vol: 0.1 }); break;
                case 'levelup': this.fx('levelup'); break;
                case 'wave': this.fx('bell'); break;
                case 'early': this.fx('coins'); break;
                case 'place': this.fx(e.kind === 'ship' ? 'splash' : 'crunch', { vol: 0.5, rate: 1.3 }); break;
                case 'battleWon': this.sting('win'); this.fx('cheer', { vol: 1.2 }); break;
                case 'battleLost': this.sting('lose'); break;
                case 'won': this.sting('win'); break;
                case 'gold': case 'buy': case 'repair': this.fx('coins'); break;
                case 'recruit': if (G.screen !== 'chart') this.fx('cheer', { vol: 0.7 }); break;
                case 'trinket': case 'perk': this.fx('levelup', { vol: 0.7 }); break;
                default: break;
            }
        }
    }
}

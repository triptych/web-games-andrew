// THRESHOLD: sound. The music and effects were generated with ElevenLabs (audio/*.mp3, see dev/README.md);
// a few Web Audio tones stand in for any effect that can't be loaded, and a low two-oscillator drone for the music.
// The context is made on the first gesture; ../lib/page-audio.js suspends it (and pauses the <audio> music) in a
// hidden tab.

const SFX = ['portal', 'admit', 'refuse', 'chain', 'snap', 'coin', 'paper', 'bell', 'gong', 'chime', 'steps', 'hit', 'lull', 'snuff'];
const TRACKS = ['desk', 'deep', 'battle', 'end'];

// Fallback sounds: [freq, to, dur, type, vol]
const SYNTH = {
    portal: [[110, 330, 0.7, 'sine', 0.18]], admit: [[196, 130, 0.12, 'square', 0.16], [660, 880, 0.2, 'triangle', 0.1, 0.1]],
    refuse: [[220, 70, 0.3, 'sawtooth', 0.14]], chain: [[900, 500, 0.08, 'square', 0.06], [700, 400, 0.08, 'square', 0.06, 0.09]],
    snap: [[1200, 150, 0.25, 'sawtooth', 0.2]], coin: [[1568, 2093, 0.18, 'triangle', 0.14]], paper: [[400, 300, 0.06, 'triangle', 0.05]],
    bell: [[130, 125, 1.4, 'sine', 0.2]], gong: [[80, 60, 1.2, 'sine', 0.22]], chime: [[523, 523, 0.18, 'triangle', 0.14], [659, 659, 0.18, 'triangle', 0.14, 0.12], [784, 784, 0.3, 'triangle', 0.14, 0.24]],
    steps: [[90, 60, 0.1, 'square', 0.1], [90, 60, 0.1, 'square', 0.1, 0.4], [90, 60, 0.1, 'square', 0.1, 0.8]],
    hit: [[160, 40, 0.2, 'sawtooth', 0.2]], lull: [[392, 330, 0.5, 'sine', 0.12], [330, 262, 0.6, 'sine', 0.12, 0.4]], snuff: [[600, 200, 0.2, 'sine', 0.05]],
};

export class Audio {
    constructor() {
        this.ctx = null;
        this.sfxVol = 0.8;
        this.musicVol = 0.55;
        this.want = null;
        this.current = null;
        this.buffers = {};
        this.tracks = {};
        this.synthOnly = false;
    }

    init() {
        if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        const ctx = this.ctx = new AC();
        const comp = ctx.createDynamicsCompressor();
        comp.threshold.value = -16; comp.ratio.value = 4;
        comp.connect(ctx.destination);
        this.sfx = ctx.createGain(); this.sfx.gain.value = this.sfxVol; this.sfx.connect(comp);
        this.music = ctx.createGain(); this.music.gain.value = this.musicVol * 0.7; this.music.connect(comp);
        for (const n of SFX) {
            fetch(`audio/sfx-${n}.mp3`).then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(r.status))))
                .then((b) => ctx.decodeAudioData(b)).then((buf) => { this.buffers[n] = buf; }).catch(() => { /* synth stands in */ });
        }
        if (this.want) { const w = this.want; this.want = null; this.play(w); }
    }

    setVolumes(sfx, music) {
        this.sfxVol = sfx; this.musicVol = music;
        if (!this.ctx) return;
        this.sfx.gain.setTargetAtTime(sfx, this.ctx.currentTime, 0.02);
        this.music.gain.setTargetAtTime(music * 0.7, this.ctx.currentTime, 0.05);
    }

    get ok() { return !!this.ctx && this.ctx.state === 'running'; }

    tone(freq, to, dur, type = 'square', vol = 0.12, delay = 0) {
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

    /** Play a generated effect, or its synth stand-in. rate nudges the pitch so repeats don't sound identical. */
    play_sfx(name, { vol = 1, rate = 1, delay = 0 } = {}) {
        if (!this.ok) return false;
        const buf = this.buffers[name];
        if (buf) {
            const s = this.ctx.createBufferSource(), g = this.ctx.createGain();
            s.buffer = buf; s.playbackRate.value = rate; g.gain.value = vol;
            s.connect(g); g.connect(this.sfx);
            s.start(this.ctx.currentTime + delay);
            return true;
        }
        for (const [f, to, d, ty, v, dl = 0] of SYNTH[name] || []) this.tone(f, to, d, ty, v * vol, dl + delay);
        return false;
    }

    ui(kind) {
        if (kind === 'click') this.tone(660, 600, 0.05, 'triangle', 0.1);
        else if (kind === 'open') this.tone(440, 660, 0.08, 'triangle', 0.1);
        else if (kind === 'close') this.tone(660, 440, 0.08, 'triangle', 0.1);
    }

    _track(name) {
        let el = this.tracks[name];
        if (el) return el;
        el = new window.Audio(`audio/music-${name}.mp3`);
        el.loop = name !== 'end';
        el.preload = 'auto';
        el.crossOrigin = 'anonymous';
        const g = this.ctx.createGain();
        g.gain.value = 0;
        try { this.ctx.createMediaElementSource(el).connect(g); } catch { /* already connected */ }
        g.connect(this.music);
        el._gain = g;
        el.addEventListener('error', () => { this.synthOnly = true; this._drone(true); });
        this.tracks[name] = el;
        return el;
    }

    /** The music theme: desk | deep | battle | end | null. Crossfades; a no-op if already playing. */
    play(name) {
        this.want = name;
        if (!this.ctx || this.current === name) return;
        this.current = name;
        const t = this.ctx.currentTime;
        for (const [n, el] of Object.entries(this.tracks)) {
            if (n === name) continue;
            el._gain.gain.setTargetAtTime(0, t, 0.5);
            setTimeout(() => { if (this.current !== n) el.pause(); }, 2200);
        }
        if (!name || !TRACKS.includes(name)) return;
        const el = this._track(name);
        if (name === 'end') el.currentTime = 0;
        el._gain.gain.cancelScheduledValues(t);
        el._gain.gain.setTargetAtTime(1, t, 0.6);
        el.play().catch(() => { /* autoplay blocked or missing file */ });
    }

    /** A quiet drone when the music files can't load. */
    _drone(on) {
        if (!this.ctx || (this.drone && on) || (!this.drone && !on)) return;
        if (!on) { this.drone.forEach((o) => o.stop()); this.drone = null; return; }
        const g = this.ctx.createGain(); g.gain.value = 0.05; g.connect(this.music);
        this.drone = [55, 82.4].map((f) => { const o = this.ctx.createOscillator(); o.type = 'sine'; o.frequency.value = f; o.connect(g); o.start(); return o; });
    }

    /** Which theme a phase wants. */
    themeFor(G, inGame) {
        if (!inGame) return 'desk';
        if (G.phase === 'battle' || G.phase === 'lost') return 'battle';
        if (G.phase === 'won') return 'end';
        if (G.phase === 'climb') return 'deep';
        return G.day >= 4 ? 'deep' : 'desk';
    }

    onEvents(G, events) {
        for (const e of events) {
            const jitter = 0.95 + ((G.day * 7 + (e.id ? e.id.length : 0)) % 10) / 100;
            switch (e.type) {
                case 'arrive': this.play_sfx('portal', { vol: 0.8 }); this.play_sfx('paper', { delay: 0.5, rate: jitter, vol: 0.7 }); break;
                case 'asked': this.play_sfx('paper', { rate: jitter, vol: 0.6 }); break;
                case 'coin': this.play_sfx('coin', { rate: jitter }); break;
                case 'nocoin': this.ui('close'); break;
                case 'decision': this.play_sfx(e.act === 'admit' ? 'admit' : 'refuse'); if (e.act === 'admit') this.play_sfx('steps', { delay: 0.25, vol: 0.35 }); break;
                case 'trouble': this.play_sfx('gong', { delay: 0.2, vol: 0.8 }); break;
                case 'quota': if (e.ok) this.play_sfx('chime', { delay: 0.1 }); break;
                case 'dayend': this.play_sfx('bell'); this.play_sfx('snuff', { delay: 1.4 }); break;
                case 'link': this.play_sfx('chain'); this.play_sfx('snap', { delay: 0.3 }); break;
                case 'fail': this.play_sfx('gong'); break;
                case 'climb': this.play_sfx('steps'); break;
                case 'round': this.play_sfx('hit', { rate: 0.9 + (e.dmg % 5) / 20 }); break;
                case 'wave': this.play_sfx('lull', { vol: 0.5 }); break;
                case 'win': this.play_sfx('chime'); break;
                case 'lose': this.play_sfx('lull'); break;
                default: break;
            }
        }
    }
}

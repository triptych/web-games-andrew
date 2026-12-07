// StoryCrafter — sound. Music and effects were generated with ElevenLabs (audio/*.mp3, see dev/audio/README.md).
// Effects are decoded into AudioBuffers; music plays through <audio> elements routed into a gain node (so
// ../lib/page-audio.js still silences a hidden tab) with a crossfade between themes. Anything that fails to load falls
// back to a small Web Audio synth: chimes and plucks for the effects, a music-box waltz for the music.

const SFX = ['peel', 'place', 'page', 'book', 'nope', 'craft', 'quest', 'spark', 'travel', 'curtain', 'cheer', 'roar', 'morph',
    'magic', 'wed', 'fight', 'boom', 'splash', 'fly', 'eat', 'gold', 'sleep', 'freeze', 'steal', 'grow', 'love', 'flee', 'burn',
    'laugh', 'cry', 'sail', 'dance', 'build'];
const MUSIC = { title: true, village: true, stage: true, finale: true, win: false, stars: true, monsters: true, pirates: true, multiverse: true };

// stage verbs that borrow another verb's sound
const VERB = {
    wed: 'wed', love: 'love', kiss: 'love', cheer: 'cheer', roar: 'roar', morph: 'morph', magic: 'magic', spark: 'magic', glow: 'magic',
    appear: 'craft', fight: 'fight', chase: 'flee', flee: 'flee', boom: 'boom', splash: 'splash', swim: 'splash', fly: 'fly', eat: 'eat',
    gold: 'gold', sleep: 'sleep', freeze: 'freeze', steal: 'steal', trick: 'steal', hide: 'steal', grow: 'grow', shrink: 'grow',
    burn: 'burn', laugh: 'laugh', cry: 'cry', sail: 'sail', dance: 'dance', sing: 'dance', build: 'build', give: 'place', place: 'place',
    climb: 'build', blow: 'fly', wake: 'magic',
};

// fallback synth voices for each effect: [notes (semitones from A4), wave, length]
const SYNTH = {
    peel: [[7], 'triangle', 0.08], place: [[12, 19], 'sine', 0.18], page: [[0], 'noise', 0.15], book: [[0, 4, 7, 12], 'sine', 0.5],
    nope: [[-5, -9], 'triangle', 0.18], craft: [[12, 16, 19, 24, 28], 'sine', 0.6], quest: [[7, 12, 16, 19], 'sine', 0.8],
    spark: [[0, 7, 12, 19, 24], 'sine', 1.2], travel: [[-12, -5], 'triangle', 0.3], curtain: [[0], 'noise', 0.6],
};

const NOTE = (n) => 440 * Math.pow(2, n / 12);
// fallback music: a gentle 3/4 music box in F, one chord a bar
const BOX = { bpm: 96, prog: [[-4, 0, 3], [-2, 1, 5], [-7, -3, 0], [-9, -5, -2]], lead: [8, 7, 3, 5, 3, 0, 1, 3, 5, 7, 5, 3] };

export class Audio {
    constructor() {
        this.ctx = null;
        this.sfxVol = 0.8; this.musicVol = 0.5;
        this.buffers = {};
        this.tracks = {};
        this.current = null; this.want = null;
        this.synthMusic = false; this.step = 0; this.nextT = 0;
        this.last = {};
    }

    get ok() { return !!this.ctx && this.ctx.state === 'running'; }

    init() {
        if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        const ctx = this.ctx = new AC();
        const comp = ctx.createDynamicsCompressor();
        comp.threshold.value = -12; comp.ratio.value = 4;
        comp.connect(ctx.destination);
        this.sfx = ctx.createGain(); this.sfx.gain.value = this.sfxVol; this.sfx.connect(comp);
        this.music = ctx.createGain(); this.music.gain.value = this.musicVol * 0.6; this.music.connect(comp);
        this.timer = setInterval(() => this._schedule(), 90);
        for (const n of SFX) {
            fetch(`audio/sfx-${n}.mp3`).then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(r.status))))
                .then((b) => ctx.decodeAudioData(b)).then((buf) => { this.buffers[n] = buf; }).catch(() => { /* synth fallback */ });
        }
        if (this.want) { const w = this.want; this.want = null; this.play(w); }
    }

    setVolumes(sfx, music) {
        this.sfxVol = sfx; this.musicVol = music;
        if (!this.ctx) return;
        const t = this.ctx.currentTime;
        this.sfx.gain.setTargetAtTime(sfx, t, 0.02);
        this.music.gain.setTargetAtTime(music * 0.6, t, 0.05);
    }

    /** An effect by name. `gap` keeps a repeated sound from machine-gunning. */
    fx(name, { vol = 1, rate = 1, gap = 0.05 } = {}) {
        if (!this.ok) return;
        const now = this.ctx.currentTime;
        if (now - (this.last[name] || -1) < gap) return;
        this.last[name] = now;
        const buf = this.buffers[name];
        if (buf) {
            const s = this.ctx.createBufferSource(), g = this.ctx.createGain();
            s.buffer = buf; s.playbackRate.value = rate; g.gain.value = vol;
            s.connect(g); g.connect(this.sfx); s.start();
            return;
        }
        this._synth(SYNTH[name] || [[0, 7], 'sine', 0.25], vol);
    }

    /** The sound for a stage verb, if it has one. */
    verb(v) { const n = VERB[v]; if (n) this.fx(n, { vol: 0.9, gap: 0.3 }); }

    _synth([notes, wave, len], vol) {
        const ctx = this.ctx, t0 = ctx.currentTime;
        if (wave === 'noise') {
            const n = Math.floor(ctx.sampleRate * len), b = ctx.createBuffer(1, n, ctx.sampleRate), d = b.getChannelData(0);
            for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
            const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
            s.buffer = b; f.type = 'bandpass'; f.frequency.value = 1800; g.gain.value = 0.3 * vol;
            s.connect(f); f.connect(g); g.connect(this.sfx); s.start();
            return;
        }
        notes.forEach((n, i) => {
            const o = ctx.createOscillator(), g = ctx.createGain(), t = t0 + i * 0.07;
            o.type = wave; o.frequency.value = NOTE(n);
            g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.18 * vol, t + 0.01); g.gain.exponentialRampToValueAtTime(0.001, t + len);
            o.connect(g); g.connect(this.sfx); o.start(t); o.stop(t + len + 0.05);
        });
    }

    // ------------------------------------------------------------------ music
    _track(name) {
        if (this.tracks[name]) return this.tracks[name];
        const el = new window.Audio(`audio/music-${name}.mp3`);
        el.loop = MUSIC[name]; el.preload = 'auto'; el.crossOrigin = 'anonymous';
        const t = { el, node: null, gain: null, failed: false };
        el.addEventListener('error', () => { t.failed = true; if (this.current === name && MUSIC[name]) this.synthMusic = true; });
        try {
            t.node = this.ctx.createMediaElementSource(el);
            t.gain = this.ctx.createGain(); t.gain.gain.value = 0;
            t.node.connect(t.gain); t.gain.connect(this.music);
        } catch { t.failed = true; }
        this.tracks[name] = t;
        return t;
    }

    /** Switch the music: 'title', 'village', 'stage', 'finale', or 'win' (a sting that then returns to `after`). */
    play(name, after = null) {
        if (!this.ctx) { this.want = name; return; }
        if (name === this.current && name !== 'win') return;
        const t = this.ctx.currentTime;
        for (const [n, tr] of Object.entries(this.tracks)) {
            if (n === name || !tr.gain) continue;
            tr.gain.gain.setTargetAtTime(0, t, 0.35);
            setTimeout(() => { if (this.current !== n) tr.el.pause(); }, 1400);
        }
        this.current = name;
        this.synthMusic = false;
        const tr = this._track(name);
        if (tr.failed) { this.synthMusic = MUSIC[name]; return; }
        if (name === 'win') { tr.el.currentTime = 0; tr.el.onended = () => { if (after && this.current === 'win') this.play(after); }; }
        tr.el.play().catch(() => { this.synthMusic = MUSIC[name]; });
        tr.gain.gain.setTargetAtTime(1, t, 0.4);
    }

    _schedule() {
        if (!this.ok || !this.synthMusic) { this.nextT = 0; return; }
        const ctx = this.ctx, beat = 60 / BOX.bpm;
        if (this.nextT < ctx.currentTime) this.nextT = ctx.currentTime + 0.05;
        while (this.nextT < ctx.currentTime + 0.3) {
            const s = this.step++, bar = Math.floor(s / 3) % BOX.prog.length;
            const chord = BOX.prog[bar];
            this._pluck(NOTE(chord[s % 3] - 12), this.nextT, 0.05);
            const n = BOX.lead[s % BOX.lead.length];
            if (s % 3 !== 1) this._pluck(NOTE(n + 3), this.nextT, 0.06);
            this.nextT += beat;
        }
    }

    _pluck(f, t, v) {
        const o = this.ctx.createOscillator(), g = this.ctx.createGain();
        o.type = 'sine'; o.frequency.value = f;
        g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + 0.005); g.gain.exponentialRampToValueAtTime(0.001, t + 0.9);
        o.connect(g); g.connect(this.music); o.start(t); o.stop(t + 1);
    }
}

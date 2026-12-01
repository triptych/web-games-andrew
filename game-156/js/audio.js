// Sound. The effects and the three music loops were made with ElevenLabs (see dev/audio/README.md);
// every one falls back to a Web Audio blip if its file has not loaded, so the game is never silent
// because of a slow connection. The context is made on the first user gesture, and ../lib/page-audio.js
// suspends it while the tab is hidden (the music plays through a MediaElementSource, so it stops too).

const SFX = ['throw', 'deliver', 'crash', 'ollie', 'boost', 'bosshit', 'bossdown', 'pickup'];
const MUSIC = { title: 'assets/audio/music-title.mp3', stage: 'assets/audio/music-stage.mp3', boss: 'assets/audio/music-boss.mp3' };

export class GameAudio {
    constructor() {
        this.ctx = null;
        this.sfxVol = 0.85;
        this.musicVol = 0.55;
        this.buffers = {};
        this.tracks = {};
        this.current = null;
        this.want = null;
        this.loaded = 0;
    }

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
        for (const n of SFX) {
            fetch(`assets/audio/sfx-${n}.mp3`)
                .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(String(r.status)))))
                .then((b) => new Promise((res, rej) => ctx.decodeAudioData(b, res, rej)))
                .then((buf) => { this.buffers[n] = buf; this.loaded++; })
                .catch(() => { /* the synth stand-in plays instead */ });
        }
        if (this.want) this.setMusic(this.want);
    }

    setVolumes(sfx, music) {
        this.sfxVol = sfx; this.musicVol = music;
        if (!this.ctx) return;
        this.sfx.gain.setTargetAtTime(sfx, this.ctx.currentTime, 0.02);
        this.music.gain.setTargetAtTime(music * 0.6, this.ctx.currentTime, 0.02);
    }

    // ------------------------------------------------------------------ music
    /** Crossfade to a loop: 'title' | 'stage' | 'boss' | null for silence. */
    setMusic(name) {
        this.want = name;
        if (!this.ctx) return;
        if (name === this.current) return;
        const old = this.current && this.tracks[this.current];
        this.current = name;
        const t = this.ctx.currentTime;
        if (old) {
            old.g.gain.cancelScheduledValues(t);
            old.g.gain.setTargetAtTime(0, t, 0.25);
            setTimeout(() => { if (this.current !== old.name) old.el.pause(); }, 1400);
        }
        if (!name) return;
        let tr = this.tracks[name];
        if (!tr) {
            const el = new window.Audio(MUSIC[name]);
            el.loop = true; el.preload = 'auto'; el.crossOrigin = 'anonymous';
            const g = this.ctx.createGain(); g.gain.value = 0;
            try { this.ctx.createMediaElementSource(el).connect(g); g.connect(this.music); } catch { return; }
            tr = this.tracks[name] = { el, g, name };
        }
        tr.el.currentTime = 0;
        const p = tr.el.play();
        if (p?.catch) p.catch(() => { /* blocked until a gesture: init() runs setMusic again */ });
        tr.g.gain.cancelScheduledValues(t);
        tr.g.gain.setTargetAtTime(1, t, 0.3);
    }

    // ------------------------------------------------------------------ effects
    play(name, { vol = 1, rate = 1, delay = 0 } = {}) {
        if (!this.ctx || this.ctx.state !== 'running') return false;
        const buf = this.buffers[name];
        if (!buf) return false;
        const src = this.ctx.createBufferSource();
        src.buffer = buf; src.playbackRate.value = rate;
        const g = this.ctx.createGain(); g.gain.value = vol;
        src.connect(g); g.connect(this.sfx);
        src.start(this.ctx.currentTime + delay);
        return true;
    }

    /** One enveloped oscillator: a blip, a sweep or a thud. */
    tone({ freq = 440, to = freq, dur = 0.12, type = 'square', vol = 0.2, delay = 0 } = {}) {
        if (!this.ctx || this.ctx.state !== 'running') return;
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

    ui(kind) {
        if (kind === 'click') this.tone({ freq: 660, dur: 0.05, type: 'triangle', vol: 0.12 });
        else if (kind === 'open') this.tone({ freq: 440, to: 660, dur: 0.08, type: 'triangle', vol: 0.12 });
        else if (kind === 'close') this.tone({ freq: 660, to: 440, dur: 0.08, type: 'triangle', vol: 0.12 });
        else if (kind === 'blip') this.tone({ freq: 880, dur: 0.03, type: 'square', vol: 0.05 });
        else if (kind === 'star') this.tone({ freq: 700, to: 1400, dur: 0.18, type: 'square', vol: 0.14 });
    }

    fanfare(notes = [523, 659, 784, 1047]) { notes.forEach((f, i) => this.tone({ freq: f, dur: 0.22, type: 'square', vol: 0.14, delay: i * 0.11 })); }

    onEvents(G, events) {
        for (const e of events) {
            switch (e.type) {
                case 'throw': if (!this.play('throw', { vol: 0.8, rate: 1 + Math.random() * 0.15 })) this.tone({ freq: 500, to: 900, dur: 0.1, type: 'sawtooth', vol: 0.1 }); break;
                case 'deliver': {
                    const rate = Math.min(1.5, 1 + Math.min(e.combo, 10) * 0.035);
                    if (!this.play('deliver', { vol: 0.9, rate })) this.fanfare([784, 988, 1175]);
                    if (e.perfect) this.tone({ freq: 1568, to: 2093, dur: 0.18, type: 'triangle', vol: 0.12, delay: 0.08 });
                    break;
                }
                case 'crash': if (!this.play('crash', { vol: 1 })) this.tone({ freq: 200, to: 40, dur: 0.4, type: 'sawtooth', vol: 0.3 }); break;
                case 'smash': this.tone({ freq: 300, to: 90, dur: 0.12, type: 'square', vol: 0.18 }); break;
                case 'ollie': if (!this.play('ollie', { vol: 0.7 })) this.tone({ freq: 220, to: 440, dur: 0.12, type: 'triangle', vol: 0.12 }); break;
                case 'land': this.tone({ freq: 140, to: 60, dur: 0.1, type: 'triangle', vol: e.big ? 0.3 : 0.14 }); break;
                case 'ramp': this.play('boost', { vol: 0.55, rate: 1.3 }); break;
                case 'heat': if (!this.play('boost', { vol: 1 })) this.tone({ freq: 200, to: 900, dur: 0.5, type: 'sawtooth', vol: 0.2 }); break;
                case 'trick': if (!this.play('pickup', { vol: 0.9, rate: 1.25 })) this.fanfare([880, 1175]); break;
                case 'pickup': {
                    if (e.kind === 'coin') this.tone({ freq: 1200, to: 1700, dur: 0.07, type: 'square', vol: 0.09 });
                    else this.play('pickup', { vol: 0.9, rate: e.kind === 'heart' ? 0.8 : 1 }) || this.fanfare([660, 880]);
                    break;
                }
                case 'dry': this.tone({ freq: 160, dur: 0.08, type: 'square', vol: 0.1 }); break;
                case 'nothrow': this.tone({ freq: 300, to: 240, dur: 0.06, type: 'triangle', vol: 0.06 }); break;
                case 'missed': this.tone({ freq: 330, to: 180, dur: 0.18, type: 'sawtooth', vol: 0.1 }); break;
                case 'slip': this.tone({ freq: 700, to: 200, dur: 0.35, type: 'triangle', vol: 0.12 }); break;
                case 'volley': this.tone({ freq: 880, dur: 0.09, type: 'square', vol: 0.08 }); this.tone({ freq: 880, dur: 0.09, type: 'square', vol: 0.08, delay: 0.16 }); break;
                case 'torp': this.tone({ freq: 1000, to: 300, dur: 0.25, type: 'sawtooth', vol: 0.08 }); break;
                case 'bosshit': if (!this.play('bosshit', { vol: 1, rate: 0.9 + Math.random() * 0.2 })) this.tone({ freq: 180, to: 80, dur: 0.15, type: 'square', vol: 0.2 }); break;
                case 'bossdown': if (!this.play('bossdown', { vol: 1 })) this.tone({ freq: 220, to: 30, dur: 1, type: 'sawtooth', vol: 0.3 }); break;
                case 'bossstart': this.tone({ freq: 110, to: 70, dur: 0.8, type: 'sawtooth', vol: 0.22 }); break;
                case 'clear': case 'win': this.fanfare([523, 659, 784, 1047, 1319]); break;
                case 'over': [392, 330, 262, 196].forEach((f, i) => this.tone({ freq: f, dur: 0.3, type: 'triangle', vol: 0.18, delay: i * 0.2 })); break;
                default: break;
            }
        }
    }
}

// Sound: music, effects and voices from files made with ElevenLabs (assets/audio/), each with a Web Audio
// fallback made in code so the game is never silent if a file is missing. Answers simulation events.

const MUSIC = { title: 'title', meadow: 'meadow', forest: 'forest', shore: 'shore', night: 'night', cave: 'cave', grotto: 'cave' };
const SFX_FILES = ['pick', 'rare', 'brew', 'grind', 'discover', 'level', 'quest', 'heart', 'sleep', 'splash', 'hoot', 'chime', 'door'];
const VOICES = ['orrin', 'elowen', 'pip', 'sylas', 'grubnik', 'nerissa', 'puck'];
const PITCH = { orrin: 150, elowen: 330, pip: 260, sylas: 210, grubnik: 180, nerissa: 300, puck: 420, apprentice: 280 };

export class Audio {
    constructor() {
        this.ctx = null;
        this.vol = { sfx: 0.8, music: 0.5, voice: 0.9 };
        this.buffers = {};
        this.loading = {};
        this.track = null;
        this.want = null;
        this.lastVoice = 0;
    }

    init() {
        if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        const ctx = this.ctx = new AC();
        const comp = ctx.createDynamicsCompressor();
        comp.threshold.value = -14; comp.ratio.value = 4;
        comp.connect(ctx.destination);
        this.sfx = ctx.createGain(); this.sfx.gain.value = this.vol.sfx; this.sfx.connect(comp);
        this.music = ctx.createGain(); this.music.gain.value = this.vol.music * 0.6; this.music.connect(comp);
        this.voiceBus = ctx.createGain(); this.voiceBus.gain.value = this.vol.voice; this.voiceBus.connect(comp);
        for (const f of SFX_FILES) this.load('sfx/' + f);
        if (this.want) { const w = this.want; this.want = null; this.setMusic(w); }
    }

    setVolumes(sfx, music, voice = this.vol.voice) {
        this.vol = { sfx, music, voice };
        if (!this.ctx) return;
        const t = this.ctx.currentTime;
        this.sfx.gain.setTargetAtTime(sfx, t, 0.02);
        this.music.gain.setTargetAtTime(music * 0.6, t, 0.05);
        this.voiceBus.gain.setTargetAtTime(voice, t, 0.02);
    }

    load(name) {
        if (!this.ctx) return Promise.resolve(null);
        if (this.buffers[name] !== undefined) return Promise.resolve(this.buffers[name]);
        if (!this.loading[name]) {
            this.loading[name] = fetch(`assets/audio/${name}.mp3`)
                .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(r.status))))
                .then((b) => this.ctx.decodeAudioData(b))
                .then((buf) => (this.buffers[name] = buf))
                .catch(() => (this.buffers[name] = null));
        }
        return this.loading[name];
    }
    play(name, { vol = 1, rate = 1, bus = this.sfx } = {}) {
        const buf = this.buffers[name];
        if (!buf || !this.ctx || this.ctx.state !== 'running') return false;
        const s = this.ctx.createBufferSource(), g = this.ctx.createGain();
        s.buffer = buf; s.playbackRate.value = rate; g.gain.value = vol;
        s.connect(g); g.connect(bus); s.start();
        return true;
    }

    // ------------------------------------------------------------------ music: one loop at a time, crossfaded
    setMusic(key) {
        if (!this.ctx) { this.want = key; return; }
        const name = MUSIC[key];
        if (!name || this.track?.name === name) return;
        const old = this.track;
        this.track = { name };
        const cur = this.track;
        if (old?.src) {
            const t = this.ctx.currentTime;
            old.g.gain.setTargetAtTime(0, t, 0.8);
            old.src.stop(t + 4);
        }
        this.load('music/' + name).then((buf) => {
            if (this.track !== cur || !buf) return;
            const src = this.ctx.createBufferSource(), g = this.ctx.createGain();
            src.buffer = buf; src.loop = true;
            g.gain.value = 0;
            g.gain.setTargetAtTime(1, this.ctx.currentTime, 1.2);
            src.connect(g); g.connect(this.music); src.start();
            cur.src = src; cur.g = g;
        });
    }

    // ------------------------------------------------------------------ made-in-code fallbacks
    tone({ freq = 440, to = freq, dur = 0.12, type = 'sine', vol = 0.2, delay = 0, bus } = {}) {
        if (!this.ctx || this.ctx.state !== 'running') return;
        const t = this.ctx.currentTime + delay;
        const o = this.ctx.createOscillator(), g = this.ctx.createGain();
        o.type = type;
        o.frequency.setValueAtTime(freq, t);
        o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + dur);
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(vol, t + 0.012);
        g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        o.connect(g); g.connect(bus || this.sfx);
        o.start(t); o.stop(t + dur + 0.02);
    }
    chord(notes, { gap = 0.08, dur = 0.35, type = 'triangle', vol = 0.12 } = {}) { notes.forEach((f, i) => this.tone({ freq: f, dur, type, vol, delay: i * gap })); }
    sound(name, fallback, opts) { if (!this.play(name, opts)) fallback(); }

    ui(kind) {
        if (kind === 'click') this.tone({ freq: 880, to: 990, dur: 0.05, type: 'triangle', vol: 0.06 });
        else if (kind === 'open') this.sound('sfx/chime', () => this.tone({ freq: 520, to: 780, dur: 0.1, type: 'triangle', vol: 0.08 }), { vol: 0.35, rate: 1.2 });
        else if (kind === 'close') this.tone({ freq: 700, to: 480, dur: 0.08, type: 'triangle', vol: 0.06 });
    }
    stir(hit) {
        if (hit) this.sound('sfx/chime', () => this.chord([784, 988, 1319], { gap: 0.04, dur: 0.25 }), { vol: 0.6, rate: 1 + Math.random() * 0.2 });
        else this.tone({ freq: 220, to: 160, dur: 0.18, type: 'sine', vol: 0.12 });
    }
    device(dev) {
        if (dev === 'mortar') this.sound('sfx/grind', () => this.tone({ freq: 90, to: 70, dur: 0.3, type: 'sawtooth', vol: 0.05 }), { vol: 0.7 });
        else this.sound('sfx/brew', () => [0, 0.15, 0.3].forEach((d) => this.tone({ freq: 180 + d * 300, to: 380, dur: 0.12, delay: d, vol: 0.08 })), { vol: 0.7 });
    }
    /** A soft blip per typed word, pitched to the speaker. */
    blip(who) {
        const f = PITCH[who] || 260;
        this.tone({ freq: f * (0.95 + Math.random() * 0.1), to: f * 1.05, dur: 0.045, type: 'sine', vol: 0.035, bus: this.voiceBus });
    }
    /** A voiced line from a character (hello, love…), at most one every few seconds. */
    voice(who, kind) {
        if (!this.ctx || !VOICES.includes(who)) return;
        const now = this.ctx.currentTime;
        if (now - this.lastVoice < 2.5) return;
        const file = kind === 'love' || kind === 'like' ? 'love' : kind === 'hello' || kind === 'hi' || kind === 'scene' ? 'hello' : null;
        if (!file) return;
        const name = `voice/${who}-${file}`;
        this.lastVoice = now;
        this.load(name).then(() => this.play(name, { bus: this.voiceBus, vol: kind === 'hi' ? 0.7 : 1 }));
    }

    onEvents(G, events) {
        for (const e of events) {
            switch (e.type) {
                case 'pick': e.rarity === 'r' ? this.sound('sfx/rare', () => this.chord([988, 1319, 1568, 1976], { gap: 0.06 }), { vol: 0.8 })
                    : this.sound('sfx/pick', () => this.chord([660, 880], { gap: 0.05, dur: 0.2 }), { vol: 0.65, rate: 0.92 + Math.random() * 0.16 }); break;
                case 'craft': case 'collect': this.sound('sfx/chime', () => this.chord([523, 659, 784, 1047]), { vol: 0.6 }); break;
                case 'discover': this.sound('sfx/discover', () => this.chord([523, 784, 1047, 1319, 1568], { gap: 0.1, dur: 0.5 })); break;
                case 'level': case 'rank': this.sound('sfx/level', () => this.chord([523, 659, 784, 1047], { gap: 0.12, dur: 0.6, vol: 0.15 })); break;
                case 'skill': this.chord([784, 1047], { gap: 0.08, dur: 0.3, vol: 0.08 }); break;
                case 'quest': case 'sell': case 'buy': this.sound('sfx/quest', () => this.chord([1319, 1568], { gap: 0.06, dur: 0.2 }), { vol: 0.7 }); break;
                case 'heart': case 'locket': this.sound('sfx/heart', () => this.chord([587, 740, 880], { gap: 0.1, dur: 0.5 }), { vol: 0.7 }); break;
                case 'spell': this.sound('sfx/discover', () => this.chord([392, 523, 659, 784], { gap: 0.07 }), { vol: 0.5, rate: 1.2 }); break;
                case 'fizzle': this.tone({ freq: 300, to: 90, dur: 0.5, type: 'sine', vol: 0.1 }); break;
                case 'zone': this.sound('sfx/door', () => this.tone({ freq: 110, to: 70, dur: 0.6, type: 'triangle', vol: 0.15 }), { vol: 0.6 }); break;
                case 'sleep': case 'doze': this.sound('sfx/sleep', () => this.chord([392, 330, 262], { gap: 0.25, dur: 0.8, vol: 0.1 }), { vol: 0.7 }); break;
                case 'newday': this.sound('sfx/hoot', () => this.tone({ freq: 400, to: 330, dur: 0.4, vol: 0.08 }), { vol: 0.5 }); break;
                case 'blocked': case 'bagfull': this.tone({ freq: 260, to: 200, dur: 0.15, vol: 0.08 }); break;
                default: break;
            }
        }
    }
}

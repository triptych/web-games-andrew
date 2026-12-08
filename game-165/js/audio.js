// Sound: ElevenLabs music and effects from ../audio/, with small synthesized stand-ins while a file
// loads or if it can't (file:// pages, a failed fetch). The context is made on the first gesture;
// ../lib/page-audio.js suspends it, and pauses the music element, while the tab is hidden.

const SFX = ['tile', 'word', 'learn', 'bad', 'bag', 'sweep', 'steps', 'take', 'page', 'match', 'meow', 'door',
    'clock', 'stone', 'dome', 'lens', 'golden', 'unlock', 'case'];
const MUSIC = { title: 'music-title', explore: 'music-explore', dawn: 'music-dawn' };
const SFX_GAIN = { tile: 0.7, bag: 0.6, steps: 0.6, take: 0.8, page: 0.8, clock: 0.8, unlock: 1 };

export class Audio {
    constructor() {
        this.ctx = null;
        this.sfxVol = 0.8;
        this.musicVol = 0.5;
        this.buf = {};
        this.track = null;       // the music asked for
        this.el = null;          // <audio> for music
        this.amb = null;         // <audio> for the room tone
        this.last = {};          // throttle repeats
    }

    init() {
        if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        const ctx = this.ctx = new AC();
        this.sfx = ctx.createGain(); this.sfx.gain.value = this.sfxVol; this.sfx.connect(ctx.destination);
        for (const n of SFX) {
            fetch(`audio/sfx-${n}.mp3`).then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(r.status)))
                .then((b) => ctx.decodeAudioData(b)).then((d) => { this.buf[n] = d; }).catch(() => { /* synth stand-in */ });
        }
        this.el = new window.Audio();
        this.el.loop = true;
        this.el.preload = 'auto';
        this.amb = new window.Audio('audio/sfx-ambience.mp3');
        this.amb.loop = true;
        this._vol();
        if (this.track) { const t = this.track; this.track = null; this.music(t); }
    }

    setVolumes(sfx, music) {
        this.sfxVol = sfx; this.musicVol = music;
        if (this.ctx) this.sfx.gain.setTargetAtTime(sfx, this.ctx.currentTime, 0.02);
        this._vol();
    }
    _vol() {
        if (this.el) this.el.volume = Math.min(1, this.musicVol * (this.track === 'title' ? 0.8 : 0.55));
        if (this.amb) this.amb.volume = Math.min(1, this.sfxVol * 0.5);
    }

    get live() { return !!this.ctx && this.ctx.state === 'running'; }

    /** title | explore | dawn | null */
    music(name) {
        if (name === this.track) return;
        this.track = name;
        if (!this.el) return;
        if (!name) { this.el.pause(); this.amb.pause(); return; }
        this.el.src = `audio/${MUSIC[name]}.mp3`;
        this.el.loop = name !== 'dawn';
        this._vol();
        this.el.play().catch(() => { /* blocked until a gesture */ });
        if (name === 'explore') this.amb.play().catch(() => {}); else this.amb.pause();
    }

    play(name) {
        if (!this.live) return;
        const now = this.ctx.currentTime;
        if (this.last[name] && now - this.last[name] < 0.05) return;
        this.last[name] = now;
        const b = this.buf[name];
        if (b) {
            const s = this.ctx.createBufferSource();
            s.buffer = b;
            const g = this.ctx.createGain();
            g.gain.value = SFX_GAIN[name] ?? 0.9;
            s.connect(g); g.connect(this.sfx);
            s.start();
            return;
        }
        this.synth(name);
    }

    /** Stand-ins: a click, a thud, a chime. */
    synth(name) {
        const c = this.ctx, t = c.currentTime;
        const tone = (f, f2, dur, type = 'triangle', vol = 0.18, delay = 0) => {
            const o = c.createOscillator(), g = c.createGain();
            o.type = type;
            o.frequency.setValueAtTime(f, t + delay);
            o.frequency.exponentialRampToValueAtTime(Math.max(20, f2), t + delay + dur);
            g.gain.setValueAtTime(0.0001, t + delay);
            g.gain.exponentialRampToValueAtTime(vol, t + delay + 0.01);
            g.gain.exponentialRampToValueAtTime(0.0001, t + delay + dur);
            o.connect(g); g.connect(this.sfx);
            o.start(t + delay); o.stop(t + delay + dur + 0.02);
        };
        switch (name) {
            case 'tile': case 'take': tone(900, 600, 0.05, 'square', 0.06); break;
            case 'bad': case 'bump': tone(140, 70, 0.18, 'sine', 0.3); break;
            case 'learn': case 'word': [0, 4, 7].forEach((s, i) => tone(523 * 2 ** (s / 12), 523 * 2 ** (s / 12), 0.3, 'triangle', 0.12, i * 0.07)); break;
            case 'golden': case 'unlock': [0, 4, 7, 12].forEach((s, i) => tone(660 * 2 ** (s / 12), 660 * 2 ** (s / 12), 0.5, 'sine', 0.14, i * 0.09)); break;
            default: tone(300, 200, 0.1, 'triangle', 0.08);
        }
    }

    /** Answer a batch of sim events. */
    events(evs) {
        let drew = false;
        for (const e of evs) {
            switch (e.type) {
                case 'place': this.play('tile'); break;
                case 'lift': this.play('tile'); break;
                case 'play': this.play(e.fresh.length ? 'learn' : 'word'); break;
                case 'bad': this.play('bad'); break;
                case 'draw': drew = true; break;
                case 'swap': case 'shuffle': drew = true; break;
                case 'sweep': this.play('sweep'); break;
                case 'sfx': this.play(e.name); break;
                case 'win': this.music('dawn'); break;
                default: break;
            }
        }
        if (drew) this.play('bag');
    }
}

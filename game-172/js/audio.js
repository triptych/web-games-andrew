// Chrome Dragon Dice: sound. The music, effects and the dragon's voice were generated with ElevenLabs
// (audio/*.mp3, see dev/audio/README.md). A small Web Audio synth stands in for any effect that can't be loaded, and a
// slow arpeggio stands in for the music. The context is made on the first gesture; ../lib/page-audio.js suspends it in
// a hidden tab (the music plays through <audio> elements routed into a gain node, so that silences it too).

const SFX = ['bump', 'buy', 'clack', 'click', 'coin', 'combo', 'crystal', 'ember', 'fire', 'jackpot', 'lucky', 'prestige',
    'snore', 'throw', 'thud', 'tray', 'trophy', 'wake', 'warp', 'well'];
export const VOICES = ['greet', 'wake1', 'wake2', 'fire1', 'fire2', 'sleep', 'hoard', 'big', 'streak', 'well', 'tray',
    'offer', 'welcome', 'trophy', 'newdie'];
// what the dragon says, for the subtitles
export const LINES = {
    greet: 'Ahh. A roller of bones. Throw, little thief, and fill my hoard.',
    wake1: 'Mmm… who rattles my gold? Tap me, quickly, before I doze.',
    wake2: 'I smell luck. Wake me properly, and I’ll breathe on your dice.',
    fire1: 'Dragonfire! Every pip is worth three!',
    fire2: 'Burn bright, little bones. Burn bright!',
    sleep: 'Too slow… I’ll dream of gold instead.',
    hoard: 'All alike! A chrome hoard! Mine… all mine.',
    big: 'Now that… is a roll worth guarding.',
    streak: 'Hot dice! Don’t you dare stop now.',
    well: 'Into the well. Make a wish, thief.',
    tray: 'A new lair for the bones. I approve.',
    offer: 'You offer me the whole hoard? Then take my scales… and begin again.',
    welcome: 'Back at last. While you were gone, my thrower kept rolling. Your gold, as promised. Mostly.',
    trophy: 'A trophy for the shelf. How shiny.',
    newdie: 'Another die? Greedy. I like that.',
};
const NOTE = (n) => 440 * Math.pow(2, (n - 69) / 12);
const PITCH = { d4: 1.25, d6: 1, d8: 0.92, d12: 0.84, d20: 0.78 };

export class Audio {
    constructor() {
        this.ctx = null;
        this.sfxVol = 0.8; this.musicVol = 0.5; this.voiceVol = 0.9;
        this.buffers = {};
        this.tracks = {};
        this.current = null; this.want = null;
        this.synthMusic = false;
        this.lastVoice = -99;
        this.voiceSrc = null;
        this.lastClack = 0; this.clacks = 0;
        this.step = 0; this.nextT = 0;
        this.onLine = null;               // (name, text, seconds) → the UI shows a subtitle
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
        this.music = ctx.createGain(); this.music.gain.value = this.musicVol * 0.55; this.music.connect(comp);
        this.voice = ctx.createGain(); this.voice.gain.value = this.voiceVol; this.voice.connect(comp);
        this.timer = setInterval(() => this.schedule(), 90);
        this.pending = 0;
        for (const n of [...SFX.map((s) => 'sfx-' + s), ...VOICES.map((v) => 'vo-dragon-' + v)]) {
            this.pending++;
            fetch(`audio/${n}.mp3`).then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(r.status))))
                .then((b) => ctx.decodeAudioData(b)).then((buf) => { this.buffers[n] = buf; })
                .catch(() => { /* the synth stands in */ }).finally(() => { this.pending--; });
        }
        if (this.want !== null) { const w = this.want; this.want = null; this.play(w); }
    }

    setVolumes(sfx, music, voice) {
        this.sfxVol = sfx; this.musicVol = music; this.voiceVol = voice;
        if (!this.ctx) return;
        const t = this.ctx.currentTime;
        this.sfx.gain.setTargetAtTime(sfx, t, 0.02);
        this.music.gain.setTargetAtTime(music * 0.55, t, 0.05);
        this.voice.gain.setTargetAtTime(voice, t, 0.02);
    }

    // ------------------------------------------------------------------ files
    clip(name, { vol = 1, rate = 1, delay = 0 } = {}) {
        const buf = this.buffers['sfx-' + name];
        if (!this.ok || !buf) return false;
        const s = this.ctx.createBufferSource(), g = this.ctx.createGain();
        s.buffer = buf;
        s.playbackRate.value = rate;
        g.gain.value = vol;
        s.connect(g); g.connect(this.sfx);
        s.start(this.ctx.currentTime + delay);
        return true;
    }

    /** The dragon speaks. One line at a time, and not too often unless forced. */
    say(name, { force = false, gap = 9 } = {}) {
        if (!this.ok) return false;
        const now = this.ctx.currentTime;
        if (!force && now < this.lastVoice + gap) return false;
        const buf = this.buffers['vo-dragon-' + name];
        if (!buf) return false;
        if (this.voiceSrc) { try { this.voiceSrc.stop(); } catch { /* */ } }
        const s = this.ctx.createBufferSource();
        s.buffer = buf;
        s.connect(this.voice);
        s.start();
        this.voiceSrc = s;
        s.onended = () => { if (this.voiceSrc === s) this.voiceSrc = null; };
        this.lastVoice = now + buf.duration;
        // the music ducks under the dragon
        this.music.gain.cancelScheduledValues(now);
        this.music.gain.setTargetAtTime(this.musicVol * 0.55 * 0.45, now, 0.08);
        this.music.gain.setTargetAtTime(this.musicVol * 0.55, now + buf.duration, 0.4);
        this.onLine?.(name, LINES[name], buf.duration);
        return true;
    }

    track(name) {
        let el = this.tracks[name];
        if (el) return el;
        el = new window.Audio(`audio/music-${name}.mp3`);
        el.loop = true;
        el.preload = 'auto';
        const g = this.ctx.createGain();
        g.gain.value = 0;
        try { this.ctx.createMediaElementSource(el).connect(g); } catch { /* already connected */ }
        g.connect(this.music);
        el.gain = g;
        el.addEventListener('error', () => {
            if (this.synthMusic) return;
            this.synthMusic = true;
            const w = this.current; this.current = null; this.play(w);
        });
        this.tracks[name] = el;
        return el;
    }

    /** Switch the music: 'title', 'play', 'fire', or null. Crossfades. */
    play(name) {
        this.want = name;
        if (!this.ctx || this.current === name) return;
        this.current = name;
        const t = this.ctx.currentTime;
        for (const [n, el] of Object.entries(this.tracks)) {
            if (n === name) continue;
            el.gain.gain.setTargetAtTime(0, t, 0.6);
            setTimeout(() => { if (this.current !== n) el.pause(); }, 3000);
        }
        if (!name || this.synthMusic) return;
        const el = this.track(name);
        if (name === 'fire') el.currentTime = 0;
        el.gain.gain.cancelScheduledValues(t);
        el.gain.gain.setTargetAtTime(1, t, 0.7);
        el.play().catch(() => { /* waits for a gesture */ });
    }

    // ------------------------------------------------------------------ synth
    tone({ freq = 440, to = freq, dur = 0.12, type = 'triangle', vol = 0.15, delay = 0, bus } = {}) {
        if (!this.ok) return;
        const t = this.ctx.currentTime + delay;
        const o = this.ctx.createOscillator(), g = this.ctx.createGain();
        o.type = type;
        o.frequency.setValueAtTime(freq, t);
        o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + dur);
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(vol, t + 0.008);
        g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        o.connect(g); g.connect(bus || this.sfx);
        o.start(t); o.stop(t + dur + 0.02);
    }
    noise(dur = 0.08, vol = 0.12, freq = 2000) {
        if (!this.ok) return;
        const t = this.ctx.currentTime;
        const len = Math.ceil(this.ctx.sampleRate * dur), buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
        const d = buf.getChannelData(0);
        for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 2;
        const s = this.ctx.createBufferSource(), f = this.ctx.createBiquadFilter(), g = this.ctx.createGain();
        s.buffer = buf; f.type = 'bandpass'; f.frequency.value = freq; g.gain.value = vol;
        s.connect(f); f.connect(g); g.connect(this.sfx);
        s.start(t);
    }
    chime(base = 1320, n = 3, gap = 0.06, vol = 0.07) { for (let i = 0; i < n; i++) this.tone({ freq: base * (1 + i * 0.25), dur: 0.35, type: 'sine', vol, delay: i * gap }); }

    /** The stand-in music: a slow synthwave arpeggio. */
    schedule() {
        if (!this.ok || !this.synthMusic || !this.current) return;
        const bpm = this.current === 'fire' ? 132 : 96, spb = 60 / bpm / 4;
        const prog = [45, 41, 43, 40];
        if (this.nextT < this.ctx.currentTime) this.nextT = this.ctx.currentTime + 0.05;
        while (this.nextT < this.ctx.currentTime + 0.3) {
            const bar = Math.floor(this.step / 16) % prog.length, i = this.step % 16, root = prog[bar];
            const dt = this.nextT - this.ctx.currentTime;
            this.tone({ freq: NOTE(root + 24 + [0, 7, 12, 15][i % 4]), dur: spb * 1.6, type: 'triangle', vol: 0.035, delay: dt, bus: this.music });
            if (i % 8 === 0) this.tone({ freq: NOTE(root), dur: spb * 7, type: 'sawtooth', vol: 0.04, delay: dt, bus: this.music });
            this.step++;
            this.nextT += spb;
        }
    }

    ui(kind) {
        if (this.clip('click', { vol: 0.5, rate: kind === 'close' ? 0.85 : kind === 'open' ? 1.15 : 1 })) return;
        if (kind === 'click') this.tone({ freq: 760, dur: 0.05, type: 'sine', vol: 0.08 });
        else if (kind === 'open') this.tone({ freq: 520, to: 780, dur: 0.1, type: 'sine', vol: 0.08 });
        else this.tone({ freq: 780, to: 520, dur: 0.1, type: 'sine', vol: 0.08 });
    }

    /** A named effect: the file if it loaded, the synth otherwise. */
    cue(name, opts = {}) {
        if (this.clip(name, opts)) return;
        const r = opts.rate || 1;
        switch (name) {
            case 'clack': this.noise(0.05, 0.1 * (opts.vol || 1), 2400 * r); break;
            case 'thud': this.tone({ freq: 120, to: 60, dur: 0.12, type: 'sine', vol: 0.15 * (opts.vol || 1) }); break;
            case 'throw': this.noise(0.25, 0.08, 900); break;
            case 'bump': this.tone({ freq: 880 * r, to: 1320 * r, dur: 0.12, type: 'square', vol: 0.07 }); break;
            case 'well': this.tone({ freq: 900, to: 120, dur: 0.6, type: 'sine', vol: 0.12 }); break;
            case 'warp': this.tone({ freq: 300, to: 2400, dur: 0.4, type: 'sawtooth', vol: 0.05 }); break;
            case 'lucky': this.chime(1500, 4, 0.05, 0.06); break;
            case 'coin': this.chime(1800, 2, 0.04, 0.04 * (opts.vol || 1)); break;
            case 'combo': this.chime(990, 5, 0.06, 0.06); break;
            case 'jackpot': this.chime(660, 10, 0.07, 0.07); break;
            case 'ember': this.noise(0.4, 0.08, 500); break;
            case 'crystal': this.chime(2200, 3, 0.08, 0.05); break;
            case 'buy': this.chime(1200, 2, 0.05, 0.06); break;
            case 'tray': this.tone({ freq: 200, to: 800, dur: 0.6, type: 'triangle', vol: 0.1 }); break;
            case 'trophy': this.chime(880, 6, 0.08, 0.06); break;
            case 'wake': this.tone({ freq: 90, to: 220, dur: 0.8, type: 'sawtooth', vol: 0.1 }); break;
            case 'fire': this.noise(1.0, 0.18, 400); this.tone({ freq: 80, to: 50, dur: 1, type: 'sawtooth', vol: 0.12 }); break;
            case 'snore': this.tone({ freq: 70, to: 55, dur: 0.9, type: 'sawtooth', vol: 0.06 }); break;
            case 'prestige': this.chime(440, 12, 0.09, 0.07); break;
            default: break;
        }
    }

    // ------------------------------------------------------------------ sim events
    onEvents(G, events) {
        if (!this.ok) return;
        const now = this.ctx.currentTime;
        for (const e of events) {
            switch (e.type) {
                case 'throw': this.cue('throw', { vol: 0.7, rate: 0.9 + Math.random() * 0.2 }); break;
                case 'clack': {
                    // a crowd of dice must not become a wall of noise
                    if (now - this.lastClack > 0.25) this.clacks = 0;
                    if (this.clacks > 7 || now - this.lastClack < 0.022) break;
                    this.clacks++;
                    this.lastClack = now;
                    const b = G.dice.find((d) => d.id === e.id);
                    const p = (b ? PITCH[b.type] : 1) * (0.9 + Math.random() * 0.22);
                    const v = Math.min(1, e.s / 9);
                    if (e.k === 'felt' && e.s > 6) this.cue('thud', { vol: v * 0.6, rate: p });
                    this.cue('clack', { vol: 0.25 + v * 0.6, rate: p });
                    break;
                }
                case 'bump': this.cue('bump', { vol: 0.7, rate: 0.9 + Math.random() * 0.25 }); break;
                case 'well': this.cue('well', { vol: 0.9 }); this.say('well', { gap: 40 }); break;
                case 'warp': this.cue('warp', { vol: 0.7 }); break;
                case 'lucky': this.cue('lucky', { vol: 0.8 }); break;
                case 'roll': this.onRoll(G, e); break;
                case 'trophy': this.cue('trophy', { vol: 0.8 }); this.say('trophy', { gap: 30 }); break;
                case 'buy':
                    this.cue(e.what === 'tray' ? 'tray' : 'buy', { vol: 0.7, rate: 0.95 + Math.random() * 0.1 });
                    if (e.what === 'tray') this.say('tray', { force: true });
                    else if (e.what === 'die') this.say('newdie', { gap: 60 });
                    break;
                case 'tray': this.cue('tray', { vol: 0.5 }); break;
                case 'dragonWake': this.cue('wake', { vol: 0.9 }); this.say(Math.random() < 0.5 ? 'wake1' : 'wake2', { force: true }); break;
                case 'dragonFire':
                    this.cue('fire', { vol: 1 });
                    this.say(Math.random() < 0.5 ? 'fire1' : 'fire2', { force: true });
                    this.play('fire');
                    break;
                case 'fireOut': if (this.current === 'fire') this.play('play'); break;
                case 'dragonSleep': this.cue('snore', { vol: 0.7 }); this.say('sleep', { gap: 4 }); break;
                case 'prestige': this.cue('prestige', { vol: 1 }); this.say('offer', { force: true }); break;
                case 'offline': this.say('welcome', { force: true }); break;
                default: break;
            }
        }
    }

    onRoll(G, R) {
        if (R.allSame) { this.cue('jackpot', { vol: 1 }); this.say('hoard', { force: true }); }
        else if (R.combo.mult >= 3) this.cue('combo', { vol: 0.8, rate: Math.min(1.3, 0.9 + R.combo.mult / 40) });
        else this.cue('coin', { vol: 0.5 + Math.min(0.4, R.dice.length * 0.04), rate: 0.95 + Math.random() * 0.1 });
        if (R.zones) this.cue(G.tray === 'cavern' ? 'crystal' : 'ember', { vol: 0.6, delay: 0.08 });
        if (!R.allSame) {
            if (R.streak === 5) this.say('streak', { gap: 30 });
            else if (R.gain >= G.stats.best && G.rolls > 25) this.say('big', { gap: 45 });
        }
    }
}

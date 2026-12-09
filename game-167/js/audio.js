// Sound: ElevenLabs recordings in audio/ (music, effects and the announcer). Every effect has a small
// Web Audio synth stand-in, used until its file has loaded or if it never does (file://, offline).
// The context is made on the first user gesture; ../lib/page-audio.js suspends it in a hidden tab.

const SFX = ['hit_l', 'hit_h', 'hit_x', 'block', 'whiff_l', 'whiff_h', 'jump', 'land', 'dash', 'throw', 'fall', 'fireball', 'boom', 'beam',
    'superflash', 'tag', 'ko', 'clash', 'slam', 'electric', 'fire', 'ice', 'wind', 'magic', 'meter', 'ui_move', 'ui_ok', 'ui_back', 'crowd', 'glitch'];
const VO = ['worldbreak', 'choose', 'round1', 'round2', 'round3', 'final', 'ready', 'fight', 'ko', 'doubleko', 'time', 'perfect', 'youwin',
    'youlose', 'draw', 'great', 'challenger', 'continue', 'gameover'];
// synth stand-ins: [freq, to, dur, type, vol]
const SYNTH = {
    hit_l: [260, 90, 0.07, 'square', 0.12], hit_h: [160, 50, 0.14, 'square', 0.16], hit_x: [120, 40, 0.22, 'sawtooth', 0.18], block: [900, 700, 0.06, 'triangle', 0.1],
    whiff_l: [900, 400, 0.06, 'sawtooth', 0.04], whiff_h: [600, 200, 0.12, 'sawtooth', 0.05], jump: [300, 600, 0.1, 'triangle', 0.06], land: [140, 80, 0.06, 'sine', 0.08],
    dash: [500, 200, 0.1, 'triangle', 0.08], throw: [200, 80, 0.2, 'square', 0.14], fall: [100, 50, 0.25, 'sine', 0.16], fireball: [400, 900, 0.18, 'sawtooth', 0.07],
    boom: [90, 40, 0.4, 'sawtooth', 0.18], beam: [700, 1200, 0.4, 'sawtooth', 0.06], superflash: [300, 1600, 0.4, 'triangle', 0.12], tag: [660, 990, 0.12, 'triangle', 0.1],
    ko: [200, 40, 0.8, 'sawtooth', 0.18], clash: [1500, 500, 0.15, 'square', 0.08], slam: [80, 30, 0.35, 'square', 0.18], electric: [1800, 300, 0.15, 'square', 0.06],
    fire: [200, 500, 0.2, 'sawtooth', 0.07], ice: [1400, 900, 0.18, 'triangle', 0.07], wind: [700, 300, 0.25, 'triangle', 0.05], magic: [880, 1760, 0.25, 'sine', 0.08],
    meter: [660, 1320, 0.15, 'triangle', 0.08], ui_move: [660, 660, 0.04, 'triangle', 0.05], ui_ok: [660, 990, 0.08, 'triangle', 0.08], ui_back: [660, 440, 0.08, 'triangle', 0.07],
    glitch: [120, 1800, 0.2, 'square', 0.05],
};
const EL_SFX = { fire: 'fire', ice: 'ice', volt: 'electric', wind: 'wind', arcane: 'magic', nature: 'wind', shadow: 'magic', tech: 'electric', water: 'ice', light: 'magic', earth: 'slam', glitch: 'glitch' };
export const STAGE_MUSIC = { neon: 'synth', hangar: 'rock', deepwood: 'folk', crypt: 'rock', castle: 'rock', arcade: 'synth', harbor: 'folk', candy: 'synth', village: 'folk', library: 'folk', roost: 'rock', void: 'boss' };

export class Audio {
    constructor() {
        this.ctx = null;
        this.sfxVol = 0.8; this.musicVol = 0.6; this.voiceVol = 0.9;
        this.buf = {}; this.last = {}; this.tracks = {};
        this.current = null; this.want = null; this.voiceSrc = null;
    }

    init() {
        if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        const ctx = this.ctx = new AC();
        const comp = ctx.createDynamicsCompressor();
        comp.threshold.value = -10; comp.ratio.value = 3;
        comp.connect(ctx.destination);
        this.sfx = ctx.createGain(); this.sfx.gain.value = this.sfxVol; this.sfx.connect(comp);
        this.voice = ctx.createGain(); this.voice.gain.value = this.voiceVol; this.voice.connect(comp);
        this.music = ctx.createGain(); this.music.gain.value = this.musicVol * 0.6; this.music.connect(comp);
        for (const n of SFX) this.load('sfx-' + n, n);
        for (const n of VO) this.load('vo-' + n, 'vo-' + n);
        if (this.want) { const w = this.want; this.want = null; this.playMusic(w); }
    }

    load(file, name) {
        fetch(`audio/${file}.mp3`).then((r) => (r.ok ? r.arrayBuffer() : null)).then((ab) => {
            if (!ab) return;
            this.ctx.decodeAudioData(ab, (b) => { this.buf[name] = b; }, () => {});
        }).catch(() => {});
    }

    setVolumes(sfx, music, voice = this.voiceVol) {
        this.sfxVol = sfx; this.musicVol = music; this.voiceVol = voice;
        if (!this.ctx) return;
        const t = this.ctx.currentTime;
        this.sfx.gain.setTargetAtTime(sfx, t, 0.02);
        this.music.gain.setTargetAtTime(music * 0.6, t, 0.05);
        this.voice.gain.setTargetAtTime(voice, t, 0.02);
    }

    play(name, { vol = 1, rate = 1, gap = 0.03, pan = 0 } = {}) {
        if (!this.ctx || this.ctx.state !== 'running') return;
        const now = this.ctx.currentTime;
        if (now - (this.last[name] ?? -1) < gap) return;
        this.last[name] = now;
        const b = this.buf[name];
        if (!b) { const s = SYNTH[name]; if (s) this.tone(s[0], s[1], s[2], s[3], s[4] * vol); return; }
        const src = this.ctx.createBufferSource();
        src.buffer = b; src.playbackRate.value = rate;
        const g = this.ctx.createGain(); g.gain.value = vol;
        let out = g;
        if (pan && this.ctx.createStereoPanner) { const p = this.ctx.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, pan)); g.connect(p); out = p; }
        src.connect(g); out.connect(this.sfx);
        src.start(now);
    }
    tone(freq, to, dur, type, vol) {
        const t = this.ctx.currentTime;
        const o = this.ctx.createOscillator(), g = this.ctx.createGain();
        o.type = type;
        o.frequency.setValueAtTime(freq, t);
        o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + dur);
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), t + 0.01);
        g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        o.connect(g); g.connect(this.sfx);
        o.start(t); o.stop(t + dur + 0.02);
    }
    ui(kind) { this.play(kind === 'move' ? 'ui_move' : kind === 'back' ? 'ui_back' : 'ui_ok', { vol: 0.6, gap: 0.02 }); }

    /** The announcer. Ducks the music under the line. */
    say(name) {
        if (!this.ctx || this.ctx.state !== 'running') return;
        const b = this.buf['vo-' + name];
        if (!b) return;
        try { this.voiceSrc?.stop(); } catch { /* over */ }
        const src = this.ctx.createBufferSource();
        src.buffer = b; src.connect(this.voice); src.start();
        this.voiceSrc = src;
        const t = this.ctx.currentTime;
        this.music.gain.cancelScheduledValues(t);
        this.music.gain.setTargetAtTime(this.musicVol * 0.3, t, 0.05);
        this.music.gain.setTargetAtTime(this.musicVol * 0.6, t + b.duration, 0.3);
    }

    playMusic(name) {
        if (!this.ctx) { this.want = name; return; }
        if (this.current === name) return;
        const t = this.ctx.currentTime;
        for (const [n, tr] of Object.entries(this.tracks)) {
            if (n === name) continue;
            tr.gain.gain.cancelScheduledValues(t);
            tr.gain.gain.setTargetAtTime(0, t, 0.4);
            clearTimeout(tr.stopT);
            tr.stopT = setTimeout(() => { if (this.current !== n) tr.el.pause(); }, 2500);
        }
        this.current = name;
        if (!name) return;
        let tr = this.tracks[name];
        if (!tr) {
            const el = new window.Audio(`audio/music-${name}.mp3`);
            el.loop = true; el.preload = 'auto';
            const gain = this.ctx.createGain(); gain.gain.value = 0;
            try { this.ctx.createMediaElementSource(el).connect(gain); } catch { return; }
            gain.connect(this.music);
            tr = this.tracks[name] = { el, gain };
        }
        clearTimeout(tr.stopT);
        tr.el.currentTime = 0;
        tr.el.play().catch(() => {});
        tr.gain.gain.cancelScheduledValues(t);
        tr.gain.gain.setTargetAtTime(1, t, 0.3);
    }

    /** Sim events → sounds. pan places a sound left or right of the camera. */
    onEvents(G, ev, camX = 0, opts = {}) {
        const pan = (x) => (x === undefined ? 0 : (x - camX) / 600);
        for (const e of ev) {
            switch (e.type) {
                case 'swing': this.play(e.heavy ? 'whiff_h' : 'whiff_l', { vol: 0.5, rate: 0.95 + Math.random() * 0.1 }); break;
                case 'hit':
                    if (e.lock) { this.play('hit_l', { vol: 0.7, rate: 1 + (e.combo % 4) * 0.05, gap: 0.02, pan: pan(e.x) }); break; }
                    this.play(e.rank >= 3 || e.heavy ? (e.rank >= 3 ? 'hit_x' : 'hit_h') : 'hit_l', { vol: 0.95, rate: 0.95 + Math.random() * 0.1, pan: pan(e.x) });
                    break;
                case 'block': case 'tech': this.play('block', { vol: 0.8, rate: e.rank >= 3 ? 0.85 : 1.05, pan: pan(e.x) }); break;
                case 'armor': this.play('block', { vol: 0.9, rate: 0.7 }); break;
                case 'jump': this.play('jump', { vol: 0.4, rate: e.double ? 1.3 : 1 }); break;
                case 'land': this.play('land', { vol: 0.35, gap: 0.08 }); break;
                case 'dash': this.play('dash', { vol: 0.5 }); break;
                case 'special': this.play(EL_SFX[e.el] || 'magic', { vol: 0.55 }); break;
                case 'proj':
                    if (e.kind === 'barrage') this.play('magic', { vol: 0.7 });
                    else this.play(e.kind === 'beam' ? 'beam' : 'fireball', { vol: 0.6, rate: 0.95 + Math.random() * 0.1 });
                    break;
                case 'super': this.play('superflash', { vol: 1 }); if (e.ult) this.play('boom', { vol: 0.7 }); break;
                case 'tag': this.play('tag', { vol: 0.9 }); break;
                case 'assist': this.play('tag', { vol: 0.6, rate: 1.25 }); break;
                case 'grab': this.play('throw', { vol: 0.6, rate: 1.2 }); break;
                case 'throw': this.play('throw', { vol: 0.9 }); break;
                case 'kd': this.play('fall', { vol: 0.7, gap: 0.08 }); break;
                case 'quake': this.play('slam', { vol: 0.9 }); break;
                case 'pillar': case 'trap': this.play('boom', { vol: e.big ? 0.8 : 0.6, rate: 1.1 }); break;
                case 'clash': case 'counter': this.play('clash', { vol: 0.8 }); break;
                case 'power': case 'bar': this.play('meter', { vol: 0.5 }); break;
                case 'warp': this.play('glitch', { vol: 0.5, rate: 1.4 }); break;
                case 'finish': this.play('hit_x', { vol: 1, rate: 0.8 }); break;
                case 'ko':
                    this.play('ko', { vol: 1 });
                    this.say(G.teams.every((T) => T.f.every((f) => f.dead)) ? 'doubleko' : 'ko');
                    if (e.last) this.play('crowd', { vol: 0.5 });
                    break;
                case 'round': this.say(e.final ? 'final' : `round${Math.min(3, e.n)}`); break;
                case 'fight': this.say('fight'); break;
                case 'timeup': this.say('time'); break;
                case 'roundWin': if (e.perfect) setTimeout(() => this.say('perfect'), 1300); break;
                case 'comboEnd': if (e.hits >= 10 && !opts.quiet) this.say('great'); break;
                case 'enter': this.play('tag', { vol: 0.6, rate: 0.9 }); break;
            }
        }
    }
}

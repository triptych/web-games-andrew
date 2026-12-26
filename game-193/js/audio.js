// Sound. Music, effects and voices were made on fal (ElevenLabs models); see dev/audio/README.md. Koto plucks for the Flow and a
// soft fallback for anything that fails to load are made here. ../lib/page-audio.js silences a hidden tab.
const SFX = ['brush', 'hit', 'tear', 'fire', 'water', 'wood', 'earth', 'metal', 'ink', 'heal', 'snap', 'collapse', 'gong', 'curtain', 'scroll', 'build', 'coins', 'break', 'void', 'applause', 'tap', 'roar', 'shield', 'release', 'clapper', 'lord-nian', 'lord-leshy', 'lord-umibozu', 'lord-ifrit', 'lord-fenrir', 'lord-orochi'];
const PENTA = [293.66, 349.23, 392, 440, 523.25, 587.33];       // each step of Flow is one note higher
export class Audio {
    constructor() { this.ctx = null; this.vol = { sfx: 0.8, music: 0.55, voice: 0.95 }; this.buf = {}; this.tracks = {}; this.cur = null; this.want = null; this.voiceEnd = 0; this.last = {}; }
    init() {
        if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
        const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
        const c = this.ctx = new AC(), comp = c.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 3.5; comp.connect(c.destination);
        for (const k of ['sfx', 'music', 'voice']) { this[k] = c.createGain(); this[k].connect(comp); }
        this.duck = c.createGain(); this.duck.connect(this.music); this.setVolumes(this.vol);
        SFX.forEach((n) => this.load('sfx-' + n));
        if (this.want) { const w = this.want; this.want = null; this.play(w); }
    }
    load(n) { if (this.buf[n]) return this.buf[n].p; const o = this.buf[n] = { b: null }; o.p = fetch(`audio/${n}.mp3`).then((r) => r.ok ? r.arrayBuffer() : Promise.reject()).then((b) => this.ctx.decodeAudioData(b)).then((b) => { o.b = b; return b; }).catch(() => null); return o.p; }
    get ok() { return this.ctx?.state === 'running'; }
    setVolumes(v) { Object.assign(this.vol, v); if (!this.ctx) return; const t = this.ctx.currentTime; this.sfx.gain.setTargetAtTime(this.vol.sfx, t, 0.03); this.music.gain.setTargetAtTime(this.vol.music * 0.8, t, 0.05); this.voice.gain.setTargetAtTime(this.vol.voice * 1.15, t, 0.03); }
    fx(n, { vol = 1, rate = 1, gap = 0.04, delay = 0 } = {}) {
        if (!this.ok) return; const now = this.ctx.currentTime; if (now - (this.last[n] || -9) < gap) return; this.last[n] = now;
        const b = this.buf['sfx-' + n]?.b; if (!b) { this.pluck(n === 'hit' ? 110 : 330, 0.1, 0.12); return; }
        const s = this.ctx.createBufferSource(), g = this.ctx.createGain(); s.buffer = b; s.playbackRate.value = rate * (0.96 + Math.random() * 0.08); g.gain.value = vol; s.connect(g); g.connect(this.sfx); s.start(now + delay);
    }
    /** A koto-like pluck: a quick bright triangle over a softer sine. */
    pluck(f, vol = 0.22, dur = 0.7) { if (!this.ok) return; const t = this.ctx.currentTime; for (const [m, v, ty] of [[1, vol, 'triangle'], [2.01, vol * 0.35, 'sine'], [3.02, vol * 0.12, 'sine']]) { const o = this.ctx.createOscillator(), g = this.ctx.createGain(); o.type = ty; o.frequency.setValueAtTime(f * m * 1.012, t); o.frequency.exponentialRampToValueAtTime(f * m, t + 0.06); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t + dur / m ** 0.5); o.connect(g); g.connect(this.sfx); o.start(t); o.stop(t + dur + 0.05); } }
    flow(n, move) { if (move === 'grow' || move === 'start') this.pluck(PENTA[Math.min(5, Math.max(0, n - 1))], 0.26); else if (move === 'break' || move === 'snip' || move === 'smudge') this.pluck(196, 0.14, 0.35); }
    /** One voice at a time; music steps back while someone speaks. Returns the length in seconds, or 0.
     *  A voice belongs to the words on the screen: whoever turns the page calls hush(), and a recording still loading by then is never played. */
    async say(n, { force = false, chance = 1 } = {}) {
        if (!this.ctx || this.vol.voice <= 0 || Math.random() > chance) return 0;
        if (this.ctx.currentTime < this.voiceEnd && !force) return 0;
        this.hush(); const turn = this.turn, b = await this.load('vo-' + n); if (!b || !this.ok || turn !== this.turn) return 0;
        const t = this.ctx.currentTime, s = this.ctx.createBufferSource(), g = this.ctx.createGain(); s.buffer = b; s.connect(g); g.connect(this.voice); s.start(); this.voiceSrc = { s, g }; this.speaking = n; this.voiceEnd = t + b.duration; s.onended = () => { if (this.voiceSrc?.s === s) { this.voiceSrc = null; this.speaking = null; } };
        this.duck.gain.cancelScheduledValues(t); this.duck.gain.setTargetAtTime(0.38, t, 0.12); this.duck.gain.setTargetAtTime(1, t + b.duration, 0.5);
        return b.duration;
    }
    hush() {
        this.turn = (this.turn || 0) + 1; const v = this.voiceSrc; this.voiceSrc = null; this.speaking = null; this.voiceEnd = 0; if (!v) return;
        const t = this.ctx.currentTime; v.g.gain.setTargetAtTime(0, t, 0.025); try { v.s.stop(t + 0.15); } catch { /* it had finished */ }
        this.duck.gain.cancelScheduledValues(t); this.duck.gain.setTargetAtTime(1, t, 0.2);
    }
    track(n) {
        if (this.tracks[n]) return this.tracks[n];
        const el = new window.Audio(`audio/${n === 'camp-fire' ? 'sfx-camp' : 'music-' + n}.mp3`); el.loop = true; el.preload = 'auto'; const g = this.ctx.createGain(); g.gain.value = 0; try { this.ctx.createMediaElementSource(el).connect(g); } catch { /* */ } g.connect(this.duck); el.g = g; return this.tracks[n] = el;
    }
    play(n) {
        this.want = n; if (!this.ctx || this.cur === n) return; this.cur = n; const t = this.ctx.currentTime, on = n === 'camp' ? ['camp', 'camp-fire'] : n ? [n] : [];
        for (const [k, el] of Object.entries(this.tracks)) if (!on.includes(k)) { el.g.gain.cancelScheduledValues(t); el.g.gain.setTargetAtTime(0, t, 0.35); setTimeout(() => { if (!(this.cur === k || (this.cur === 'camp' && k === 'camp-fire'))) el.pause(); }, 1700); }
        for (const k of on) { const el = this.track(k); if (['battle', 'battle2', 'battle3', 'battle4', 'boss', 'wedding', 'void'].includes(k)) el.currentTime = 0; el.g.gain.cancelScheduledValues(t); el.g.gain.setTargetAtTime(k === 'camp-fire' ? 0.8 : 1, t, 0.4); el.play().catch(() => { /* waits for a gesture */ }); }
    }
    /** What each moment of a battle sounds like. Called as the audience sees it, not when the rules decided it. */
    battle(e, vm) {
        const el = { wood: 'wood', fire: 'fire', earth: 'earth', metal: 'metal', water: 'water', ink: 'ink' };
        switch (e.type) {
        case 'battle': this.fx('curtain'); break;
        case 'act': this.fx('brush', { vol: 0.8 }); if (e.duet) this.fx('gong', { vol: 0.5 }); break;
        case 'hit': if (!e.dot) { this.fx('hit', { vol: 0.8 }); this.fx(el[e.el] || 'ink', { vol: e.crit ? 0.9 : 0.55, gap: 0.12 }); } else this.fx('fire', { vol: 0.25, gap: 0.2 }); break;
        case 'cut': this.fx('snap', { vol: 0.8, gap: 0.08 }); break;
        case 'collapse': this.fx('collapse', { gap: 0.15 }); break;
        case 'flow': this.flow(e.n, e.move); break;
        case 'character': this.fx('gong', { vol: 1 }); this.fx(el[e.el], { delay: 0.5, vol: 0.9, gap: 0 }); break;
        case 'heal': if (!e.quiet) this.fx('heal', { vol: 0.6, gap: 0.3 }); break;
        case 'shield': case 'brace': this.fx('shield', { vol: 0.6, gap: 0.25 }); break;
        case 'hurt': this.fx('hit', { vol: 0.75, rate: 0.82 }); break;
        case 'foeact': if (e.k === 'unleash' || (vm[e.uid]?.boss && e.k !== 'hit')) this.fx('roar', { vol: 0.5, gap: 1.2 }); else this.fx('brush', { vol: 0.35, rate: 0.8 }); break;
        case 'charge': this.fx('roar', { vol: 0.35, rate: 1.2, gap: 0.8 }); break;
        case 'fall': this.fx('tear', { vol: 0.8 }); break; case 'release': this.fx('release', { vol: 0.9 }); break; case 'kneel': this.fx('collapse', { rate: 0.7 }); this.fx('gong', { vol: 0.6, delay: 0.3 }); break;
        case 'down': this.fx('collapse', { rate: 1.2 }); break; case 'revive': case 'rise': this.fx('heal', { rate: 0.8 }); break; case 'half': this.fx('roar'); break;
        case 'won': this.fx('applause', { vol: 0.7, delay: 0.25 }); break; case 'lost': this.fx('curtain', { rate: 0.8 }); break; case 'tea': this.fx('water', { vol: 0.3, rate: 1.4 }); break;
        case 'status': if (e.on && e.st === 'blank') this.fx('void', { vol: 0.5, gap: 1 }); break; default:
        }
    }
}

// Sound. Files from audio/, fetched when first needed; a small synth stands in for any that is missing.
// Music and weather fade into each other. ../lib/page-audio.js hushes it all while the tab is hidden.
const ROOT = new URL('../audio/', import.meta.url).href;
const FALL = { chop: [180, 90, 0.09, 'triangle'], mine: [900, 500, 0.08, 'square'], water: [500, 900, 0.16, 'sine'], ding: [880, 1320, 0.2, 'sine'], coins: [990, 1480, 0.12, 'triangle'], heart: [660, 990, 0.3, 'sine'], goal: [523, 1046, 0.4, 'triangle'], click: [660, 660, 0.04, 'triangle'] };
const GAIN = { step: 0.16, chop: 0.55, mine: 0.5, clean: 0.45, crumble: 0.5, treefall: 0.6, water: 0.5, plant: 0.6, plop: 0.55, click: 0.35, page: 0.45, coins: 0.55, moo: 0.55, baa: 0.5, cluck: 0.5, dawn: 0.55, ding: 0.5, goal: 0.6 };
const VARY = ['chop', 'mine', 'step', 'plant', 'clean', 'water', 'harvest', 'cluck', 'moo', 'baa', 'plop'];

export class Audio {
    constructor() { this.ctx = null; this.vol = { sfx: 0.8, music: 0.55, voice: 0.9 }; this.buf = new Map(); this.last = {}; this.want = { music: null, amb: null }; this.now = {}; this.live = true; }
    init() {
        if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
        const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
        const c = this.ctx = new AC(), comp = c.createDynamicsCompressor(); comp.threshold.value = -12; comp.ratio.value = 3; comp.connect(c.destination);
        this.bus = {}; for (const k of ['sfx', 'music', 'voice']) { this.bus[k] = c.createGain(); this.bus[k].connect(comp); }
        this.setVolumes(this.vol);
        for (const k of ['click', 'step', 'chop', 'water', 'plant', 'harvest', 'coins', 'page', 'goal']) this.load('sfx/' + k);
        for (const k of ['music', 'amb']) if (this.want[k]) this.loop(k, this.want[k]);
    }
    setVolumes(v) {
        this.vol = { sfx: v.sfx, music: v.music, voice: v.voice }; if (!this.ctx) return;
        const t = this.ctx.currentTime; this.bus.sfx.gain.setTargetAtTime(v.sfx, t, 0.03); this.bus.music.gain.setTargetAtTime(v.music * 0.75, t, 0.03); this.bus.voice.gain.setTargetAtTime(v.voice, t, 0.03);
    }
    load(k) {
        let p = this.buf.get(k);
        if (!p) { p = fetch(ROOT + k + '.mp3').then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(r.status))).then((b) => new Promise((ok, no) => this.ctx.decodeAudioData(b, ok, no))).catch(() => null); this.buf.set(k, p); }
        return p;
    }
    async play(k, { vol = 1, rate = 1, bus = 'sfx', gap = 0.05 } = {}) {
        const c = this.ctx; if (!c || c.state !== 'running') return; const t = c.currentTime; if (t - (this.last[k] ?? -9) < gap) return; this.last[k] = t;
        const b = await this.load(bus === 'voice' ? 'voice/' + k : 'sfx/' + k); if (c.currentTime - t > 0.6) return;
        if (!b) { if (bus !== 'voice') this.synth(k); return; }
        const s = c.createBufferSource(), g = c.createGain(); s.buffer = b; s.playbackRate.value = rate * (VARY.includes(k) ? 0.93 + Math.random() * 0.14 : 1); g.gain.value = vol * (bus === 'sfx' ? GAIN[k] ?? 0.6 : 1);
        s.connect(g); g.connect(this.bus[bus]); s.start();
        if (bus === 'voice') { try { this.talk?.stop(); } catch { /* already over */ } this.talk = s; }
    }
    synth(k) {
        const [a, b, d, type] = FALL[k] || [440, 520, 0.08, 'triangle'], c = this.ctx, t = c.currentTime, o = c.createOscillator(), g = c.createGain();
        o.type = type; o.frequency.setValueAtTime(a, t); o.frequency.exponentialRampToValueAtTime(b, t + d); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.14, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + d); o.connect(g); g.connect(this.bus.sfx); o.start(t); o.stop(t + d + 0.02);
    }
    /** Fade the music or the weather over to another loop. */
    set(kind, k) { if (this.want[kind] === k) return; this.want[kind] = k; if (this.ctx) this.loop(kind, k); }
    async loop(kind, k) {
        const c = this.ctx, b = k ? await this.load('music/' + k) : null; if (this.want[kind] !== k) return;
        const old = this.now[kind], t = c.currentTime; if (old) { old.g.gain.cancelScheduledValues(t); old.g.gain.setTargetAtTime(0, t, 0.8); old.s.stop(t + 4); if (kind === 'music') this.buf.delete('music/' + old.k); }
        this.now[kind] = null; if (!b) return;
        const s = c.createBufferSource(), g = c.createGain(); s.buffer = b; s.loop = true; g.gain.value = 0; g.gain.setTargetAtTime(kind === 'amb' ? 0.5 : 1, t, 1.1); s.connect(g); g.connect(this.bus.music); s.start(); this.now[kind] = { s, g, k };
    }
    /** What should be playing, from how things stand. */
    mood(G, playing) {
        if (!playing) { this.set('music', 'title'); this.set('amb', null); return; }
        const h = G.t / 60, id = G.scene?.id || '', soft = /_(4|6|8|10)$/.test(id) || id.startsWith('wed_');
        this.set('music', soft ? 'romance' : id.startsWith('fest_') || (G.day === 10 && h >= 17) ? 'festival' : h >= 19.5 ? 'night' : G.season === 3 ? 'winter' : 'day');
        this.set('amb', G.weather === 'rain' ? 'amb_rain' : h >= 19 || h < 6.5 ? 'amb_night' : 'amb_day');
    }
    voice(who, face) { this.play(`${who}_${face === 'h' ? 'h' : face === 'b' && who !== 'ines' && who !== 'pip' ? 'b' : 'n'}`, { bus: 'voice', gap: 1 }); }
    onEvents(G, ev) {
        const animal = { cow: 'moo', hen: 'cluck', fluff: 'baa' };
        for (const e of ev) switch (e.type) {
            case 'hit': this.play(e.k === 'tree' || e.k === 'log' || e.k === 'stump' ? 'chop' : e.k === 'tuft' || e.k === 'bush' ? 'harvest' : 'mine'); break;
            case 'fell': if (e.k === 'tree') this.play('treefall'); else if (e.k !== 'tuft' && e.k !== 'bush') this.play('crumble'); break;
            case 'harvest': if (!e.bot) this.play('harvest'); break;
            case 'pet': case 'milk': { const a = G.animals[e.k]; if (a) this.play(animal[a.k], { gap: 0.6 }); break; }
            case 'animal': this.play(animal[e.k]); this.play('coins'); break;
            case 'scrub': this.play('clean'); break;
            case 'pick': case 'lift': this.play('harvest'); break;
            case 'place': case 'plant': this.play('plant'); break;
            case 'water': case 'log': case 'craft': case 'built': case 'goal': case 'heart': case 'eat': case 'ding': this.play(e.type); break;
            case 'cast': this.play('plop'); break; case 'bite': this.play('ding', { rate: 1.4 }); break; case 'catch': this.play('splash'); break; case 'reel': this.play('plop', { rate: 0.8 }); break;
            case 'buy': case 'sell': case 'order': this.play('coins'); break; case 'cook': case 'fill': case 'build': this.play('craft'); break;
            case 'upgrade': case 'date': case 'engaged': case 'wed': case 'charter': case 'season': this.play('built'); break; case 'star': case 'wish': case 'found': this.play('heart', { vol: 0.6, rate: 1.2 }); break;
            case 'morning': this.play('dawn'); break;
        }
    }
}

// Effects are made here with Web Audio and answer the sim's events. Music and voices are recordings (audio/, see
// dev/audio/make.py), fetched after the art. Until a track is there, or if it never comes, two synthesized loops play:
// a bright march for the day and a music-box waltz for the night.

import { PAD, LOOPS, VOICES } from './voices.js';

const N = (m) => 440 * 2 ** ((m - 69) / 12);
// one bar per entry: [bass, chord…]; melodies are scale steps, 0 = rest
const DAY = { bpm: 116, beats: 4, chords: [[48, 64, 67, 72], [45, 64, 69, 72], [41, 65, 69, 72], [43, 62, 67, 71], [48, 64, 67, 72], [40, 64, 67, 71], [41, 65, 69, 72], [43, 65, 67, 71]], tune: [76, 0, 79, 76, 84, 0, 83, 79, 81, 0, 76, 0, 72, 74, 76, 0, 77, 0, 81, 77, 84, 0, 81, 77, 79, 0, 74, 0, 71, 72, 74, 0, 76, 0, 79, 76, 84, 0, 86, 88, 83, 0, 79, 0, 76, 0, 79, 0, 81, 0, 84, 81, 77, 0, 81, 0, 83, 0, 79, 0, 74, 0, 0, 0] };
const NIGHT = { bpm: 132, beats: 3, chords: [[45, 60, 64, 69], [45, 60, 64, 69], [50, 62, 65, 69], [50, 62, 65, 69], [43, 62, 67, 71], [43, 62, 65, 71], [48, 60, 64, 67], [40, 62, 64, 68]], tune: [76, 0, 0, 0, 81, 0, 0, 0, 84, 0, 83, 0, 81, 0, 0, 0, 77, 0, 0, 0, 76, 0, 77, 0, 74, 0, 0, 0, 79, 0, 0, 0, 77, 0, 74, 0, 76, 0, 79, 0, 84, 0, 0, 0, 80, 0, 83, 0] };

export class Audio {
    constructor() { this.ctx = null; this.sfxVol = .8; this.musicVol = .5; this.voiceVol = .8; this.theme = 'night'; this.track = 'title'; this.buf = {}; this.busy = {}; this.on = null; this.talk = 0; this.step = 0; this.next = 0; this.last = {}; }
    init() {
        if (this.ctx) { if (this.ctx.state !== 'running') this.ctx.resume?.(); return; }
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        const c = this.ctx = new AC(), comp = c.createDynamicsCompressor();
        comp.threshold.value = -16; comp.ratio.value = 4; comp.connect(c.destination);
        this.sfx = c.createGain(); this.sfx.gain.value = this.sfxVol; this.sfx.connect(comp);
        this.music = c.createGain(); this.music.gain.value = this.musicVol * .55; this.music.connect(comp);
        this.talkOut = c.createGain(); this.talkOut.gain.value = this.voiceVol; this.talkOut.connect(comp);
        const len = c.sampleRate * 1.6, ir = c.createBuffer(2, len, c.sampleRate);
        for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 2.6; }
        this.verb = c.createConvolver(); this.verb.buffer = ir; const wet = c.createGain(); wet.gain.value = .3; this.verb.connect(wet); wet.connect(this.music);
        this.noise = c.createBuffer(1, c.sampleRate, c.sampleRate); const nd = this.noise.getChannelData(0); for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
        this.next = c.currentTime + .1;
        this.timer = setInterval(() => this.pump(), 90);
        this.crowd = c.createGain(); this.crowd.gain.value = 0; const hum = c.createBufferSource(), f = c.createBiquadFilter(); hum.buffer = this.noise; hum.loop = true; f.type = 'bandpass'; f.frequency.value = 520; f.Q.value = .8; hum.connect(f); f.connect(this.crowd); this.crowd.connect(this.sfx); hum.start();
        this.play(this.track, true);
    }
    /** Fetch and decode once. A failure is remembered, and the synth goes on. */
    get(name) {
        if (this.buf[name] || !this.ctx) return Promise.resolve(this.buf[name]);
        return (this.busy[name] ??= fetch(`audio/${name}.mp3`).then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(r.status)))).then((b) => new Promise((ok, no) => this.ctx.decodeAudioData(b, ok, no))).then((b) => (this.buf[name] = b)).catch(() => null));
    }
    /** Crossfade to a track: title, day, battle, boss, carnival or gala. Only the current one and the next are kept decoded. */
    play(track, force) {
        if (track === this.track && !force) return;
        this.track = track; this.theme = { title: 'night', carnival: 'night', gala: 'night', day: 'day', battle: 'battle', boss: 'battle', battle2: 'battle', boss2: 'battle' }[track] || 'day';
        if (!this.ctx) return;
        const old = this.on; this.on = null;
        if (old) { const t = this.ctx.currentTime; old.g.gain.cancelScheduledValues(t); old.g.gain.setTargetAtTime(0, t, .28); old.s.stop(t + 1.6); }
        this.get('bgm-' + track).then((b) => {
            if (!b || this.track !== track || this.on) return;
            const c = this.ctx, s = c.createBufferSource(), g = c.createGain(); s.buffer = b;
            if (LOOPS[track]) { s.loop = true; s.loopStart = PAD; s.loopEnd = PAD + LOOPS[track]; }
            g.gain.setValueAtTime(.0001, c.currentTime); g.gain.setTargetAtTime(1.7, c.currentTime, .35); s.connect(g); g.connect(this.music); s.start(0, LOOPS[track] ? PAD : 0); this.on = { s, g, track };
            for (const k of Object.keys(this.buf)) if (k.startsWith('bgm-') && k !== 'bgm-' + track && Object.keys(this.buf).filter((q) => q.startsWith('bgm-')).length > 3) { delete this.buf[k]; delete this.busy[k]; }
        });
    }
    /** One of a girl's five lines: 0 her skill, 1 and 2 more Encores, 3 hurt, 4 joining. Nobody talks over anybody, except a skill. */
    say(girl, line, sure) {
        if (!this.ctx || this.ctx.state !== 'running' || this.voiceVol <= 0 || !VOICES[girl]) return;
        const t = this.ctx.currentTime; if (!sure && t < this.talk) return;
        const [at, len] = VOICES[girl][line]; this.talk = t + len + (sure ? 0 : 2.5);
        this.get('v-' + girl).then((b) => { if (!b || this.ctx.currentTime - t > .6) return; this.spoke?.stop(); const s = this.spoke = this.ctx.createBufferSource(); s.buffer = b; s.connect(this.talkOut); s.start(0, at, len); });
    }
    warm(girls) { for (const g of girls) if (g) this.get('v-' + g); }
    /** The murmur of the midway: how many are there, and how happy they are. */
    hum(n, mood) { if (this.crowd) this.crowd.gain.setTargetAtTime(n ? Math.min(.055, .012 + n * .0009) * (.6 + mood / 140) : 0, this.ctx.currentTime, .6); }
    setVolumes(s, m, v = 0) { this.sfxVol = s; this.musicVol = m; this.voiceVol = v; if (!this.ctx) return; this.talkOut.gain.setTargetAtTime(v, this.ctx.currentTime, .02); this.sfx.gain.setTargetAtTime(s, this.ctx.currentTime, .02); this.music.gain.setTargetAtTime(m * .55, this.ctx.currentTime, .02); }

    voice(f, t, dur, type, vol, out, { to, attack = .006 } = {}) {
        const c = this.ctx, o = c.createOscillator(), g = c.createGain();
        o.type = type; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + dur);
        g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + attack); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
        o.connect(g); for (const q of out) g.connect(q); o.start(t); o.stop(t + dur + .03);
    }
    hiss(t, dur, vol, freq, q, out, to) {
        const c = this.ctx, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
        s.buffer = this.noise; f.type = 'bandpass'; f.frequency.setValueAtTime(freq, t); if (to) f.frequency.exponentialRampToValueAtTime(to, t + dur); f.Q.value = q;
        g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0001, t + dur); s.connect(f); f.connect(g); g.connect(out); s.start(t, Math.random() * .5); s.stop(t + dur + .02);
    }
    /** The look-ahead sequencer: eighth notes by day, sixteenths of a waltz bar by night. */
    pump() {
        const c = this.ctx;
        if (c.state !== 'running') return;
        if (this.next < c.currentTime) this.next = c.currentTime + .05;
        while (this.next < c.currentTime + .28) {
            if (this.musicVol > 0 && !this.on && !(this.busy['bgm-' + this.track] && !this.failed(this.track))) this.note(this.next);
            const T = this.theme === 'night' ? NIGHT : DAY, fast = this.theme === 'battle' ? 1.16 : 1;
            this.next += 60 / T.bpm / 2 / fast; this.step++;
        }
    }
    /** Still coming? Then stay quiet for a moment instead of playing one bar of something else. */
    failed(track) { const k = 'bgm-' + track; if (this.buf[k]) return false; this.since ??= {}; this.since[k] ??= this.ctx.currentTime; return this.ctx.currentTime - this.since[k] > 4; }
    note(t) {
        const night = this.theme === 'night', T = night ? NIGHT : DAY, per = T.beats * 2, i = this.step % (T.chords.length * per), bar = Math.floor(i / per), k = i % per, ch = T.chords[bar], out = [this.music, this.verb], turn = Math.floor(this.step / (T.chords.length * per)) % 3;
        if (night) {
            if (k === 0) this.voice(N(ch[0]), t, .5, 'triangle', .3, [this.music]);
            if (k === 2 || k === 4) for (const m of ch.slice(1)) this.voice(N(m), t, .2, 'triangle', .055, out);
            const m = T.tune[i % T.tune.length]; if (m && turn < 2) { this.voice(N(m), t, 1.1, 'sine', .15, out); this.voice(N(m + 12), t, .5, 'sine', .05, out); }
            if (turn === 2) this.voice(N(ch[1 + k % 3] + 12), t, .7, 'sine', .09, out);
        } else {
            if (k % 4 === 0) this.voice(N(ch[0] - (k ? 5 : 0)), t, .3, 'triangle', .3, [this.music]);
            if (k % 2) for (const m of ch.slice(1)) this.voice(N(m), t, .1, 'triangle', .05, out);
            const m = T.tune[i % T.tune.length]; if (m && turn < 2) { this.voice(N(m), t, .34, 'triangle', .13, out); this.voice(N(m + 12), t, .16, 'sine', .05, out); }
            if (turn === 2 && k % 2 === 0) this.voice(N(ch[1 + (k / 2) % 3] + 12), t, .3, 'triangle', .1, out);
            if (this.theme === 'battle') { if (k % 4 === 0) this.voice(140, t, .14, 'sine', .42, [this.music], { to: 46 }); if (k % 4 === 2) this.hiss(t, .11, .15, 1800, .8, this.music); }
            this.hiss(t, .03, k % 2 ? .05 : .025, 8500, 1.2, this.music);
        }
    }

    // ------------------------------------------------------------------ effects
    can(key, gap) { if (!this.ctx || this.ctx.state !== 'running') return false; const t = this.ctx.currentTime; if (t - (this.last[key] ?? -9) < gap) return false; this.last[key] = t; return true; }
    tone(f, dur, type = 'triangle', vol = .2, delay = 0, to) { this.voice(f, this.ctx.currentTime + delay, dur, type, vol, [this.sfx], { to }); }
    air(dur, vol, f, q = 1, to, delay = 0) { this.hiss(this.ctx.currentTime + delay, dur, vol, f, q, this.sfx, to); }
    chime(notes, gap = .07, vol = .16, dur = .4, type = 'triangle') { notes.forEach((n, i) => this.tone(N(n), dur, type, vol, i * gap)); }
    /** A syllable for the talking boxes: each girl has her own pitch. */
    blip(g, big) { if (!this.can('blip', .05)) return; const f = { bella: 520, sylvie: 430, mimi: 560, pip: 700, luna: 390, roxy: 350, choco: 620, mei: 590, anaya: 460 }[g] || 500; this.tone(f * (.94 + Math.random() * .14), .05, 'triangle', big ? .16 : .06); if (big) this.chime([76, 83, 88], .07, .1); }
    drum() { if (!this.can('drum', .4)) return; for (let i = 0; i < 16; i++) this.air(.05, .1 + i * .02, 320, .9, 0, i * .044); this.air(.5, .4, 5200, .5, 0, .72); }
    cheer(g) { this.fanfare(); setTimeout(() => this.say(g, 4, true), 500); }
    ui(kind) {
        if (!this.can('ui', .03)) return;
        if (kind === 'open') this.tone(520, .1, 'triangle', .13, 0, 780); else if (kind === 'close') this.tone(700, .09, 'triangle', .12, 0, 460); else if (kind === 'no') { this.tone(220, .12, 'square', .06); this.tone(180, .16, 'square', .06, .1); } else this.tone(660, .07, 'triangle', .14, 0, 880);
    }
    onEvents(events) {
        for (const e of events) {
            const S = {
                hit: () => {
                    if (!this.can('hit', .045)) return;
                    const v = e.crit ? 1.7 : 1, W = { bella: () => { this.tone(520, .07, 'triangle', .1 * v, 0, 260); this.air(.05, .15 * v, 2100, 1.4); }, sylvie: () => { this.air(.05, .24 * v, 3200, 3); this.tone(300, .08, 'triangle', .1 * v, 0, 120); }, mimi: () => { this.tone(760, .16, 'sine', .07 * v, 0, 540); this.air(.04, .1 * v, 1500); }, cub: () => { this.air(.08, .22 * v, 700, 1.4, 300); this.tone(170, .1, 'sawtooth', .05 * v, 0, 80); }, pip: () => { this.tone(210, .09, 'sine', .22 * v, 0, 420); this.tone(620, .05, 'square', .03 * v); }, luna: () => this.tone(1180, .22, 'sine', .07 * v, 0, 1600), roxy: () => { this.air(.04, .2 * v, 4200, 2); this.tone(430, .06, 'square', .05 * v, 0, 250); }, choco: () => { this.air(.12, .14 * v, 1100, .8, 500); this.tone(330, .12, 'sine', .1 * v, 0, 210); } }[e.by];
                    if (W) W(); else { this.tone(190, .12, 'triangle', .16, 0, 70); this.air(.07, .18, 900); }
                    if (e.crit) this.tone(1320, .12, 'triangle', .09, .02);
                },
                ko: () => this.can('ko', .06) && (this.tone(560, .24, 'triangle', .17, 0, 120), e.side === 0 && this.say(e.kind, 3), e.big && (this.tone(110, .5, 'sine', .42, 0, 40), this.air(.45, .4, 500, .6, 120))),
                shoot: () => this.can('shoot', .05) && (/arrow/.test(e.look) ? (this.air(.13, .32, 2600, 2.4, 900), this.tone(420, .06, 'triangle', .08, 0, 240)) : /card|hex|flame/.test(e.look) ? this.tone(980, .16, 'sine', .08, 0, 1560) : this.tone(420, .12, 'sine', .11, 0, 720)),
                swing: () => this.can('swing', .07) && this.air(.09, .13, 900, 1.4, 1900),
                heal: () => e.n && this.can('heal', .12) && this.chime([79, 84], .06, .09),
                ready: () => this.can('ready', .1) && this.chime([84, 91], .07, .12),
                ult: () => { if (e.n === 4) for (const [m, d, l] of [[67, 0, .12], [72, .12, .12], [76, .24, .12], [79, .36, .7], [84, .36, .7], [55, .36, .8]]) this.tone(N(m), l, 'sawtooth', .07, d); if (!this.can('ult', .05)) return; const base = { bella: 72, mimi: 69, pip: 76, sylvie: 74, luna: 71, roxy: 67, choco: 79, mei: 77, anaya: 73 }[e.kind] || 72; this.chime([base, base + 4, base + 7, base + 12], .055, .15); if (e.kind === 'bella') { this.tone(2100, .5, 'square', .05, 0, 2300); this.tone(2160, .5, 'square', .05, .02, 2360); } if (e.encore) { this.chime([base + 12, base + 16, base + 19, base + 24], .06, .1, .5); this.say(e.kind, e.n > 1 || e.dbl ? 1 + (Math.random() * 2 | 0) : 0, true); } if (e.n === 4) this.fanfare(); },
                lanterns: () => this.chime([76, 79, 83, 88, 91], .1, .1, .7, 'sine'), lantern: () => { this.air(.35, .45, 900, .6, 240); this.tone(150, .25, 'sine', .3, 0, 50); this.chime([88, 95], .05, .08, .5); }, tie: () => this.can('tie', .08) && this.tone(300, .3, 'triangle', .16, 0, 900), step: () => this.tone(N(72 + e.n * 4), .2, 'triangle', .2),
                charm: () => { this.tone(520, .5, 'sine', .14, 0, 980); this.tone(660, .4, 'sine', .08, .08, 1240); }, sheltered: () => this.tone(300, .3, 'sine', .2, 0, 120), toosoon: () => this.tone(220, .16, 'square', .05, 0, 170), faded: () => this.tone(700, .3, 'sine', .07, 0, 300),
                popped: () => { this.tone(900, .09, 'sine', .32, 0, 220); this.air(.12, .3, 3200, 1, 900); if (e.clean) this.chime([79, 84, 88, 91, 96], .05, .15, .5); },
                stopped: () => { if (e.fine) this.chime([72, 76, 79, 84, 88], .05, .16, .5); this.air(.25, .5, 2400, .6, 400); this.tone(N(60), .3, 'sawtooth', .1); this.chime([79, 84, 91], .05, .16, .4); }, twelve: () => { this.tone(N(76), 1.1, 'sine', .32); this.tone(N(83), .8, 'sine', .12); }, bluff: () => this.chime([79, 75, 79, 75], .07, .12, .12, 'square'), eyes: () => this.tone(260, .5, 'sawtooth', .07, 0, 150), emptied: () => this.tone(900, .5, 'sine', .16, 0, 120), gown: () => {}, mastered: () => this.fanfare(),
                break: () => { for (const [m, d, l] of [[60, 0, .16], [60, .16, .1], [67, .26, .55], [72, .26, .55], [76, .26, .55]]) this.tone(N(m), l, 'sawtooth', .075, d); this.air(.5, .5, 3000, .5, 300); this.tone(90, .6, 'sine', .55, 0, 36); this.chime([84, 88, 91, 96], .05, .16, .6); }, phase: () => { this.tone(70, .9, 'sawtooth', .14, 0, 40); this.chime([60, 63, 66, 69], .1, .14, .4); }, enter: () => { this.tone(60, 1.2, 'sawtooth', .2, 0, 34); this.air(.9, .4, 260, .6, 90); this.tone(98, .5, 'square', .09, .5, 92); }, tick: () => this.tone(e.n % 2 ? 1500 : 1200, .04, 'square', .07), strike12: () => { for (let i = 0; i < 3; i++) this.tone(196, 1.4, 'triangle', .3, i * .22, 190); }, sealed: () => this.tone(700, .5, 'sine', .14, 0, 180), freed: () => this.chime([76, 83], .06, .12), caught: () => this.chime([84, 88, 91, 96, 100], .05, .14), fled: () => this.tone(500, .4, 'triangle', .1, 0, 160), pair: () => 0,
                card: () => this.chime(e.card === 'sun' ? [76, 83] : e.card === 'star' ? [88, 81, 76] : [71, 78, 83], .06, .12, .5, 'sine'),
                die: () => { for (let i = 0; i < 5; i++) { this.tone(300 + 60 * i, .05, 'square', .06, i * .13); this.air(.04, .2, 1200, 2, 0, i * .13); } },
                roll: () => { this.tone(120, .3, 'sine', .4, 0, 50); this.air(.25, .3, 700, .7); },
                jackpot: () => { this.tone(100, .6, 'sine', .5, 0, 38); this.air(.5, .4, 900, .5, 200); for (let i = 0; i < 12; i++) this.tone(N(84 + [0, 4, 7, 12][i % 4]), .22, 'triangle', .12, .1 + i * .055); },
                hoop: () => { this.air(.5, .3, 500, .7, 1600); this.tone(240, .4, 'sawtooth', .06, .2, 150); this.tone(300, .3, 'sawtooth', .05, .35, 170); },
                flip: () => this.tone(400, .35, 'triangle', .14, 0, 1300), confetti: () => { this.air(.2, .4, 2600, .6); this.chime([79, 83, 86], .04, .09); }, cloud: () => { this.air(.7, .2, 2200, .8, 600); for (let i = 0; i < 6; i++) this.tone(700 + Math.random() * 900, .09, 'sine', .07, i * .07); },
                slam: () => { this.tone(95, .5, 'sine', .55, 0, 34); this.air(.35, .42, 360, .6, 100); }, telegraph: () => { this.tone(330, .16, 'square', .07); this.tone(330, .16, 'square', .07, .22); },
                wave: () => this.chime(e.boss ? [55, 58, 61, 55] : [67, 72, 76], .1, .13, .3), cleared: () => this.chime([72, 76, 79, 84], .08, .15),
                won: () => this.fanfare(), lost: () => this.chime([67, 65, 62, 55], .19, .15, .6),
                level: () => this.can('level', .2) && this.chime([76, 81, 88], .06, .12),
                pay: () => { if (!this.can('pay', .06)) return; const g = 84 + (Math.random() * 3 | 0) * 2; this.tone(N(g), .1, 'square', .035); this.tone(N(g + 5), .3, 'triangle', .1, .06); if (e.luck === 8) this.chime([84, 88, 91, 96, 100], .06, .13); if (e.star) this.chime([91, 95, 98], .08, .09, .7, 'sine'); },
                tip: () => { this.tone(900, .08, 'sine', .2, 0, 1700); this.chime(e.kind === 'tip' ? [88, 93, 100] : [83, 86, 91, 95], .05, .12); if (e.kind !== 'tip') this.air(.2, .3, 3000, .7); },
                'tip-up': () => this.can('tipup', .3) && this.tone(1200, .18, 'sine', .035, 0, 1600),
                open: () => this.fanfare(), closed: () => this.chime([84, 79, 76, 72], .13, .13, .7, 'sine'),
                upgrade: () => { for (let i = 0; i < 3; i++) this.air(.05, .4, 2200, 3, 0, i * .12); this.chime([72, 76, 79, 84, 88], .07, .13, .5); }, assign: () => this.chime(e.match ? [76, 83] : [72], .06, .13), squad: () => this.ui('click'),
                draft: () => { this.air(.5, .14, 800, .7, 3600); this.chime([72, 74, 76, 79, 81, 84], .07, .1, .6, 'sine'); }, starshow: () => { for (let i = 0; i < e.n; i++) this.tone(N(76 + i * 5), .5, 'triangle', .2, i * .22); this.chime([88, 91, 95, 100], .06, .12, .8); }, act: () => this.chime([83, 88], .08, .12), acted: () => (e.q ? this.chime([[76, 79], [76, 81, 84], [79, 84, 88, 91, 96]][e.q - 1], .06, .15) : this.ui('no')), granted: () => this.chime([84, 88, 93], .06, .13), task: () => this.chime([79, 84, 88], .07, .14), bond: () => this.chime([72, 79, 84, 88], .09, .13, .7, 'sine'), talent: () => this.chime([76, 81, 86], .06, .13), equip: () => this.chime([84, 79], .05, .12), bought: () => this.chime([84, 88, 91], .06, .13), relic: () => this.fanfare(), trade: () => this.chime([79, 76], .06, .12), keepsake: () => this.chime([84, 89], .07, .13), treat: () => this.chime([81, 85, 88], .06, .13),
            }[e.type];
            if (S && this.ctx?.state === 'running') S();
        }
    }
    fanfare() { if (!this.can('fan', .5)) return; [[67, 0], [67, .12], [67, .24], [72, .36], [76, .52], [72, .68], [79, .82]].forEach(([m, d]) => { this.tone(N(m), .26, 'sawtooth', .055, d); this.tone(N(m - 12), .26, 'square', .04, d); this.tone(N(m + 12), .4, 'triangle', .08, d); }); this.air(.5, .2, 6000, .6, 0, .82); }
}

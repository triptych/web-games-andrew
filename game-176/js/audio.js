// DEAD AIR '89 — all the sound, made in Web Audio, no files. Static shaped by the receiver's filter, the whistle of
// a carrier you're not quite on, voices babbled from formants (slowed and reversed on tape), the modem squeal, the
// tape motor, the phone bell, the wind. Effects answer simulation events; update() follows the dial every frame.
// The context is made on the first gesture; ../lib/page-audio.js suspends it while the tab is hidden.

const VOWELS = [[730, 1090], [270, 2290], [300, 870], [530, 1840], [640, 1190], [490, 1350], [400, 2000]];
const VOICES = {
    announcer: { p: 118, type: 'sawtooth', f: 1, glide: 0.12 },
    dale: { p: 90, type: 'sawtooth', f: 0.92, glide: 0.1 },
    june: { p: 265, type: 'sawtooth', f: 1.22, glide: 0.18 },
    preacher: { p: 124, type: 'sawtooth', f: 1, glide: 0.22, vib: 7 },
    numbers: { p: 196, type: 'square', f: 1.1, glide: 0 },
    larry: { p: 102, type: 'sawtooth', f: 0.96, glide: 0.14 },
    future: { p: 132, type: 'sawtooth', f: 1.02, glide: 0.08 },
    rosa: { p: 205, type: 'sawtooth', f: 1.15, glide: 0.15 },
};
const WHO_VOICE = { Dale: 'dale', June: 'june', Rosa: 'rosa', you: 'future' };
const PENTA = [262, 294, 330, 392, 440, 523, 587];
const FILTER_Q = { wide: [1500, 0.45], mid: [1300, 0.9], narrow: [1000, 2.4] };

export class Audio {
    constructor() {
        this.ctx = null;
        this.sfxVol = 0.8; this.musicVol = 0.5; this.staticAmt = 1;
        this.ringT = -1;
        this.noteI = 0;
    }

    init() {
        if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        const ctx = this.ctx = new AC();
        const comp = ctx.createDynamicsCompressor();
        comp.threshold.value = -16; comp.ratio.value = 4;
        comp.connect(ctx.destination);
        this.sfx = this.gain(this.sfxVol, comp);
        this.room = this.gain(this.musicVol * 0.6, comp);

        const len = ctx.sampleRate * 2;
        this.noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
        const d = this.noiseBuf.getChannelData(0);
        for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;

        // the receiver: static through the IF filter, the beat whistle, the tube hum
        this.rxBP = ctx.createBiquadFilter(); this.rxBP.type = 'bandpass';
        this.staticG = this.gain(0, this.sfx);
        this.rxBP.connect(this.staticG);
        this.loopNoise(this.rxBP);
        this.whistle = ctx.createOscillator(); this.whistle.type = 'sine';
        this.whistleG = this.gain(0, this.sfx);
        this.whistle.connect(this.whistleG); this.whistle.start();
        this.hum = ctx.createOscillator(); this.hum.frequency.value = 60; this.hum.type = 'triangle';
        this.humG = this.gain(0, this.sfx); this.hum.connect(this.humG); this.hum.start();
        // voices off the air sound like AM: a band in the middle; voices off tape lose their top
        this.airBus = ctx.createBiquadFilter(); this.airBus.type = 'bandpass'; this.airBus.frequency.value = 1300; this.airBus.Q.value = 0.6;
        this.airBus.connect(this.sfx);
        this.tapeBus = ctx.createBiquadFilter(); this.tapeBus.type = 'lowpass'; this.tapeBus.frequency.value = 2600;
        this.tapeBus.connect(this.sfx);
        this.phoneBus = ctx.createBiquadFilter(); this.phoneBus.type = 'bandpass'; this.phoneBus.frequency.value = 1600; this.phoneBus.Q.value = 1.1;
        this.phoneBus.connect(this.sfx);
        // the tape hiss and motor
        const hissF = ctx.createBiquadFilter(); hissF.type = 'highpass'; hissF.frequency.value = 3000;
        this.hissG = this.gain(0, this.sfx); hissF.connect(this.hissG); this.loopNoise(hissF);
        // the wind outside
        const windF = ctx.createBiquadFilter(); windF.type = 'lowpass'; windF.frequency.value = 420;
        this.windG = this.gain(0, this.room); windF.connect(this.windG); this.loopNoise(windF);
    }

    gain(v, to) { const g = this.ctx.createGain(); g.gain.value = v; if (to) g.connect(to); return g; }
    loopNoise(to) {
        const s = this.ctx.createBufferSource();
        s.buffer = this.noiseBuf; s.loop = true; s.connect(to);
        s.start(0, Math.random() * 2);
    }
    ok() { return this.ctx && this.ctx.state === 'running'; }
    set(param, v, tc = 0.05) { param.setTargetAtTime(v, this.ctx.currentTime, tc); }

    setVolumes(sfx, music, staticAmt = this.staticAmt) {
        this.sfxVol = sfx; this.musicVol = music; this.staticAmt = staticAmt;
        if (!this.ctx) return;
        this.set(this.sfx.gain, sfx, 0.02);
        this.set(this.room.gain, music * 0.6, 0.02);
    }

    /** Follow the dial: static, whistle, hum, hiss, wind, the phone. */
    update(G, dt, playing, time) {
        if (!this.ok()) return;
        const snow = G && G.night >= 3;
        this.set(this.windG.gain, (snow ? 0.22 : 0.07) * (0.6 + 0.4 * Math.sin(time * 0.27) * Math.sin(time * 0.13 + 1)), 0.3);
        if (!playing || !G) {
            for (const g of [this.staticG, this.whistleG, this.humG, this.hissG]) this.set(g.gain, 0, 0.1);
            this.ringT = -1;
            return;
        }
        const L = G.lock, talk = !!G.talk, deck = G.deck;
        const [fc, q] = FILTER_Q[G.dial.filter];
        this.set(this.rxBP.frequency, fc); this.set(this.rxBP.Q, q);
        let st = L.id ? 0.02 + 0.22 * Math.pow(1 - L.clarity, 1.3) : 0.2;
        if (G.crash > 0) st += 0.5;
        if (talk) st = 0.03;
        if (deck.play) st *= 0.35;
        this.set(this.staticG.gain, st * this.staticAmt * (G.dial.filter === 'narrow' ? 1.3 : 1), G.crash > 0 ? 0.01 : 0.06);
        const df = Math.abs(L.df);
        const wh = L.id && !talk && df > 0.05 && df < 3 ? 0.06 * Math.min(1, L.S * 1.5) * (1 - df / 3) : 0;
        this.set(this.whistleG.gain, wh); this.set(this.whistle.frequency, 80 + df * 900, 0.03);
        this.set(this.humG.gain, 0.012);
        this.set(this.hissG.gain, deck.play || deck.rec ? 0.025 : 0);
        // the phone: two bursts of the bell every four seconds
        if (G.phone && !talk) {
            if (this.ringT < 0) { this.ringT = 0; this.nextRing = 0; } else this.ringT += dt;
            if (this.ringT >= this.nextRing) { this.bell(); this.nextRing += this.nextRing % 4 < 1 ? 1.1 : 2.9; }
        } else this.ringT = -1;
    }

    // ------------------------------------------------------------------ building blocks
    tone({ freq = 440, to = freq, dur = 0.12, type = 'square', vol = 0.2, delay = 0, bus = null, attack = 0.01 } = {}) {
        if (!this.ok()) return;
        const t = this.ctx.currentTime + delay;
        const o = this.ctx.createOscillator(), g = this.ctx.createGain();
        o.type = type;
        o.frequency.setValueAtTime(freq, t);
        o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + dur);
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(vol, t + attack);
        g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        o.connect(g); g.connect(bus || this.sfx);
        o.start(t); o.stop(t + dur + 0.02);
    }
    burst({ dur = 0.2, vol = 0.2, freq = 2000, type = 'bandpass', q = 0.7, delay = 0 } = {}) {
        if (!this.ok()) return;
        const t = this.ctx.currentTime + delay;
        const s = this.ctx.createBufferSource(); s.buffer = this.noiseBuf;
        const f = this.ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
        const g = this.ctx.createGain();
        g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        s.connect(f); f.connect(g); g.connect(this.sfx);
        s.start(t, Math.random() * 1.5); s.stop(t + dur + 0.02);
    }
    bell() { for (let i = 0; i < 14; i++) { this.tone({ freq: 1020, dur: 0.04, vol: 0.06, type: 'square', delay: i * 0.05 }); this.tone({ freq: 1290, dur: 0.04, vol: 0.04, type: 'square', delay: i * 0.05 + 0.02 }); } }

    /** One spoken word, babbled from formants. opts: { vol, rev, speed, bus, muffled } */
    word(voiceName, text, { vol = 0.2, rev = false, speed = 1, bus = this.airBus, muffled = false } = {}) {
        if (!this.ok()) return;
        const V = VOICES[voiceName] || VOICES.announcer;
        const ctx = this.ctx, t0 = ctx.currentTime + 0.01;
        const len = Math.max(1, (text || '').length);
        const syl = Math.max(1, Math.min(3, Math.round(len / 3)));
        const total = 0.36 / speed, each = total / syl;
        for (let s = 0; s < syl; s++) {
            const t = t0 + s * each, dur = each * 0.85;
            const o = ctx.createOscillator(); o.type = V.type;
            const p = V.p * speed * (1 + (Math.random() - 0.5) * 0.12);
            const glide = 1 + V.glide * (rev ? 1 : -1) * (Math.random() * 0.8 + 0.2);
            o.frequency.setValueAtTime(p, t); o.frequency.linearRampToValueAtTime(p * glide, t + dur);
            if (V.vib) {
                const lfo = ctx.createOscillator(), lg = ctx.createGain();
                lfo.frequency.value = V.vib; lg.gain.value = 6 * speed; lfo.connect(lg); lg.connect(o.frequency);
                lfo.start(t); lfo.stop(t + dur + 0.05);
            }
            const vw = VOWELS[Math.floor(Math.random() * VOWELS.length)];
            const env = ctx.createGain();
            env.gain.setValueAtTime(0.0001, t);
            if (rev) { env.gain.linearRampToValueAtTime(vol, t + dur * 0.85); env.gain.linearRampToValueAtTime(0.0001, t + dur); }
            else { env.gain.linearRampToValueAtTime(vol, t + Math.min(0.03, dur * 0.2)); env.gain.exponentialRampToValueAtTime(0.0001, t + dur); }
            for (let k = 0; k < 2; k++) {
                const f = ctx.createBiquadFilter(); f.type = 'bandpass';
                f.frequency.value = vw[k] * V.f * speed * (muffled ? 0.7 : 1); f.Q.value = k ? 9 : 6;
                const g = ctx.createGain(); g.gain.value = k ? (muffled ? 0.25 : 0.7) : 1.2;
                o.connect(f); f.connect(g); g.connect(env);
            }
            env.connect(bus);
            o.start(t); o.stop(t + dur + 0.05);
        }
    }
    squeal(dur = 0.4, speed = 1, bus = this.airBus) {
        if (!this.ok()) return;
        const ctx = this.ctx, t = ctx.currentTime + 0.01, o = ctx.createOscillator(), g = ctx.createGain();
        o.type = 'square';
        for (let i = 0; i < dur / 0.03; i++) o.frequency.setValueAtTime((1000 + Math.random() * 1600) * speed, t + i * 0.03 / speed);
        g.gain.setValueAtTime(0.06, t); g.gain.setValueAtTime(0.0001, t + dur / speed);
        o.connect(g); g.connect(bus); o.start(t); o.stop(t + dur / speed + 0.02);
    }
    say(voice, text, k, opts) {
        if (voice === 'music') { this.tone({ freq: PENTA[(this.noteI++ * 3) % PENTA.length] * (opts.speed || 1), dur: 0.38 / (opts.speed || 1), type: 'triangle', vol: opts.vol * 0.6, bus: opts.bus }); return; }
        if (voice === 'morse') {
            let at = 0;
            for (const ch of text || '') { const d = ch === '-' ? 0.15 : 0.05; if (ch === '.' || ch === '-') this.tone({ freq: 720 * (opts.speed || 1), dur: d, type: 'sine', vol: opts.vol * 0.6, delay: at, bus: opts.bus, attack: 0.005 }); at += d + 0.05; }
            return;
        }
        if (voice === 'fax') { this.tone({ freq: 1500, to: 2300, dur: 0.35, type: 'square', vol: opts.vol * 0.25, bus: opts.bus }); return; }
        if (k === 'burst') { this.squeal(0.4, opts.speed || 1, opts.bus); return; }
        this.word(voice, text, { ...opts, rev: opts.rev || k === 'rev' });
    }

    ui(kind) {
        if (kind === 'click') this.tone({ freq: 1800, to: 900, dur: 0.03, type: 'square', vol: 0.05 });
        else if (kind === 'open') this.tone({ freq: 440, to: 660, dur: 0.08, type: 'triangle', vol: 0.1 });
        else if (kind === 'close') this.tone({ freq: 660, to: 440, dur: 0.08, type: 'triangle', vol: 0.1 });
    }

    onEvents(G, events) {
        if (!this.ok()) return;
        for (const e of events) {
            switch (e.type) {
                case 'word': {
                    const c = e.clarity || 0;
                    this.say(e.voice, e.text, e.k, { vol: 0.05 + 0.2 * Math.pow(c, 0.7), muffled: !e.ok, bus: this.airBus });
                    break;
                }
                case 'tapeword':
                    if (!e.voice) { this.burst({ dur: 0.2 / e.speed, vol: 0.05, freq: 1500 }); break; }
                    this.say(e.voice, e.text, e.k, { vol: e.ok ? 0.22 : 0.08, muffled: !e.ok, speed: e.speed, rev: e.dir === -1, bus: this.tapeBus });
                    break;
                case 'line': if (e.who && e.who !== 'you') {
                    const v = WHO_VOICE[e.who] || 'announcer', bus = e.who === 'Rosa' ? this.phoneBus : this.airBus;
                    for (let i = 0; i < 5; i++) setTimeout(() => this.word(v, 'abcdef'.slice(0, 2 + (i % 4)), { vol: 0.16, bus }), i * 330);
                } break;
                case 'talk':
                    if (e.phone) this.tone({ freq: 300, dur: 0.06, type: 'square', vol: 0.08 });
                    else { this.burst({ dur: 0.18, vol: 0.18, freq: 2500 }); this.tone({ freq: 1200, dur: 0.05, vol: 0.06, delay: 0.16 }); }
                    if (G.talk) { const who = G.talk.tree.startsWith('rosa') ? 'Rosa' : G.talk.tree.startsWith('june') ? 'June' : 'Dale'; this.onEvents(G, [{ type: 'line', who }]); }
                    break;
                case 'key': this.burst({ dur: 0.2, vol: 0.2, freq: 2400 }); if (!e.ok) this.burst({ dur: 0.5, vol: 0.1, freq: 900, delay: 0.2 }); break;
                case 'talkEnd': this.burst({ dur: 0.25, vol: 0.15, freq: 2600 }); break;
                case 'clue': [880, 1175, 1568, 2093].forEach((f, i) => this.tone({ freq: f, dur: 1.2, type: 'sine', vol: 0.09, delay: i * 0.14, attack: 0.02 })); break;
                case 'goal': this.tone({ freq: 660, dur: 0.18, type: 'triangle', vol: 0.12 }); this.tone({ freq: 990, dur: 0.3, type: 'triangle', vol: 0.12, delay: 0.12 }); break;
                case 'catch': [740, 698, 523].forEach((f, i) => { this.tone({ freq: f, dur: 0.9, type: 'sine', vol: 0.07, delay: i * 0.22 }); this.tone({ freq: f * 1.01, dur: 0.9, type: 'sine', vol: 0.05, delay: i * 0.22 }); }); break;
                case 'bearing': this.tone({ freq: 2200, dur: 0.02, vol: 0.08 }); this.tone({ freq: 1400, dur: 0.05, vol: 0.06, type: 'triangle', delay: 0.05 }); break;
                case 'pin': this.burst({ dur: 0.12, vol: 0.12, freq: 4000, type: 'highpass' }); if (e.ok) this.tone({ freq: 523, to: 784, dur: 0.6, type: 'sine', vol: 0.1, delay: 0.1 }); break;
                case 'refuse': this.tone({ freq: 140, dur: 0.15, type: 'square', vol: 0.07 }); break;
                case 'compare': if (e.ok) [1200, 1200, 1600].forEach((f, i) => this.tone({ freq: f, dur: 0.06, vol: 0.06, delay: i * 0.1 })); else this.tone({ freq: 220, dur: 0.2, vol: 0.06 }); break;
                case 'rec': case 'deck': this.burst({ dur: 0.05, vol: 0.15, freq: 300, type: 'lowpass' }); this.tone({ freq: 90, dur: 0.06, type: 'square', vol: 0.06 }); break;
                case 'wait': this.tone({ freq: 200, to: 1200, dur: 0.5, type: 'sawtooth', vol: 0.03 }); break;
                case 'night': this.tone({ freq: 55, to: 110, dur: 2.4, type: 'sine', vol: 0.18, attack: 0.8 }); break;
                case 'dawn': [2600, 3100, 2800, 3300].forEach((f, i) => this.tone({ freq: f, to: f * 1.3, dur: 0.08, type: 'sine', vol: 0.05, delay: 0.3 + i * 0.18 })); break;
                case 'ringStop': this.ringT = -1; break;
                case 'over': [262, 330, 392, 523].forEach((f, i) => this.tone({ freq: f, dur: 2.5, type: 'triangle', vol: 0.08, delay: i * 0.25, attack: 0.1 })); break;
            }
        }
    }
}

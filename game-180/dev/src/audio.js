// Hearthbloom: sound. Two styles, chosen in Settings:
//   Storybook: the ElevenLabs recordings (music, effects, villager voices), synth for anything missing
//   Chiptune:  everything made live with Web Audio oscillators, a music box and no files at all
// The context is made on the first gesture; ../lib/page-audio.js suspends it while the tab is hidden.

const Sound = (() => {
    let ctx = null, master, sfxG, musG, voxG, comp;
    const S = { mute: false, sfx: 0.8, music: 0.5, voice: 0.9, voices: true, style: 'storybook' };
    const buffers = {};            // name -> AudioBuffer
    const music = {};              // theme -> { el, gain }
    let theme = null, boxTimer = null, boxStep = 0, voiceSrc = null, lastVoice = 0;
    const MEDIA_SFX = ['step', 'pickup', 'blip', 'bonk', 'morning', 'fanfare', 'chest', 'befriend', 'bloom', 'hurt', 'nap', 'page', 'coin'];

    function init() {
        if (ctx) { if (ctx.state === 'suspended') ctx.resume().catch(() => {}); return; }
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        ctx = new AC();
        comp = ctx.createDynamicsCompressor();
        comp.threshold.value = -16; comp.ratio.value = 3;
        comp.connect(ctx.destination);
        master = ctx.createGain(); master.connect(comp);
        sfxG = ctx.createGain(); sfxG.connect(master);
        musG = ctx.createGain(); musG.connect(master);
        voxG = ctx.createGain(); voxG.connect(master);
        apply();
        loadMedia();
        if (theme) { const t = theme; theme = null; setTheme(t); }
    }
    function apply() {
        if (!ctx) return;
        const t = ctx.currentTime;
        master.gain.setTargetAtTime(S.mute ? 0 : 1, t, 0.03);
        sfxG.gain.setTargetAtTime(S.sfx, t, 0.03);
        musG.gain.setTargetAtTime(S.music * 0.55, t, 0.05);
        voxG.gain.setTargetAtTime(S.voice, t, 0.03);
        for (const k in music) music[k].el.muted = S.mute;
    }
    function set(o) {
        const was = S.style;
        Object.assign(S, o);
        apply();
        if (ctx && was !== S.style && theme) { const t = theme; theme = null; setTheme(t); }
    }

    // ---------------------------------------------------------------- media
    async function decode(name) {
        const url = MEDIA[name];
        if (!url || buffers[name] !== undefined) return;
        buffers[name] = null;
        try {
            const ab = await (await fetch(url)).arrayBuffer();
            buffers[name] = await new Promise((res, rej) => ctx.decodeAudioData(ab, res, rej));
        } catch (e) { buffers[name] = null; }
    }
    function loadMedia() {
        for (const n of MEDIA_SFX) decode('sfx-' + n);
        for (const v of [...VILLAGER_IDS, 'elodie']) { decode(`voice-${v}-hello`); decode(`voice-${v}-thanks`); }
        for (const th of ['village', 'explore']) {
            const url = MEDIA['music-' + th];
            if (!url || music[th]) continue;
            const el = new window.Audio();
            el.src = url; el.loop = true; el.preload = 'auto'; el.crossOrigin = 'anonymous';
            el.muted = S.mute;
            const gain = ctx.createGain(); gain.gain.value = 0;
            try { ctx.createMediaElementSource(el).connect(gain); gain.connect(musG); } catch { /* already wired */ }
            music[th] = { el, gain };
        }
    }
    const ready = (n) => !!buffers[n];

    // ---------------------------------------------------------------- synth
    function tone({ f = 440, to = f, dur = 0.12, type = 'triangle', vol = 0.18, at = 0, attack = 0.008, bus = null }) {
        if (!ctx || ctx.state !== 'running') return;
        const t = ctx.currentTime + at;
        const o = ctx.createOscillator(), g = ctx.createGain();
        o.type = type;
        o.frequency.setValueAtTime(f, t);
        if (to !== f) o.frequency.exponentialRampToValueAtTime(Math.max(30, to), t + dur);
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(vol, t + attack);
        g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        o.connect(g); g.connect(bus || sfxG);
        o.start(t); o.stop(t + dur + 0.05);
    }
    function noise({ dur = 0.08, vol = 0.12, at = 0, freq = 1200, q = 1 }) {
        if (!ctx || ctx.state !== 'running') return;
        const t = ctx.currentTime + at;
        const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
        const b = ctx.createBuffer(1, len, ctx.sampleRate), d = b.getChannelData(0);
        for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
        const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
        s.buffer = b; f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q; g.gain.value = vol;
        s.connect(f); f.connect(g); g.connect(sfxG);
        s.start(t);
    }
    const bell = (f, at = 0, vol = 0.14, dur = 1.1) => { tone({ f, dur, type: 'sine', vol, at }); tone({ f: f * 2.01, dur: dur * 0.6, type: 'sine', vol: vol * 0.35, at }); tone({ f: f * 3.02, dur: dur * 0.3, type: 'sine', vol: vol * 0.15, at }); };
    const SYNTH = {
        step: () => { noise({ dur: 0.05, vol: 0.05, freq: 500, q: 0.7 }); },
        pickup: () => { [1047, 1319, 1568, 2093].forEach((f, i) => tone({ f, dur: 0.16, type: 'triangle', vol: 0.12, at: i * 0.05 })); tone({ f: 3136, dur: 0.3, type: 'sine', vol: 0.05, at: 0.2 }); },
        blip: () => { tone({ f: 660, to: 990, dur: 0.07, type: 'square', vol: 0.06 }); tone({ f: 880, to: 1320, dur: 0.07, type: 'square', vol: 0.05, at: 0.08 }); },
        bonk: () => { tone({ f: 320, to: 110, dur: 0.14, type: 'triangle', vol: 0.25 }); noise({ dur: 0.06, vol: 0.12, freq: 900 }); },
        morning: () => { [784, 988, 1175, 1568].forEach((f, i) => bell(f, i * 0.28, 0.12, 1.3)); },
        fanfare: () => { [523, 659, 784, 1047].forEach((f, i) => tone({ f, dur: 0.22, type: 'triangle', vol: 0.16, at: i * 0.13 })); [523, 659, 784].forEach((f) => tone({ f: f * 2, dur: 0.9, type: 'triangle', vol: 0.09, at: 0.55 })); },
        chest: () => { tone({ f: 180, to: 260, dur: 0.25, type: 'sawtooth', vol: 0.05 }); setTimeout(() => SYNTH.pickup(), 220); },
        befriend: () => { [523, 659, 784, 1047, 1319].forEach((f, i) => tone({ f, dur: 0.4, type: 'sine', vol: 0.13, at: i * 0.1 })); },
        bloom: () => { [523, 587, 659, 784, 880, 1047, 1175, 1319].forEach((f, i) => bell(f, i * 0.07, 0.08, 0.8)); },
        hurt: () => { tone({ f: 420, to: 220, dur: 0.14, type: 'square', vol: 0.07 }); },
        nap: () => { [784, 659, 523, 392].forEach((f, i) => tone({ f, dur: 0.6, type: 'sine', vol: 0.12, at: i * 0.35 })); },
        page: () => { noise({ dur: 0.07, vol: 0.06, freq: 3000, q: 0.6 }); },
        coin: () => { tone({ f: 988, dur: 0.08, type: 'square', vol: 0.06 }); tone({ f: 1319, dur: 0.22, type: 'square', vol: 0.06, at: 0.08 }); },
        bump: () => { tone({ f: 140, to: 90, dur: 0.08, type: 'triangle', vol: 0.12 }); },
        secret: () => { [392, 523, 784, 1047].forEach((f, i) => bell(f, i * 0.12, 0.1, 0.9)); },
        stairs: () => { [659, 523, 440, 349].forEach((f, i) => tone({ f, dur: 0.12, type: 'triangle', vol: 0.1, at: i * 0.08 })); },
        click: () => { tone({ f: 880, dur: 0.04, type: 'triangle', vol: 0.06 }); },
    };
    function play(name, vol = 1, rate = 1) {
        if (!ctx) return;
        if (ctx.state === 'suspended') ctx.resume().catch(() => {});
        const key = 'sfx-' + name;
        if (S.style === 'storybook' && ready(key)) {
            const src = ctx.createBufferSource(), g = ctx.createGain();
            src.buffer = buffers[key]; src.playbackRate.value = rate; g.gain.value = vol * 0.9;
            src.connect(g); g.connect(sfxG); src.start();
            return;
        }
        (SYNTH[name] || SYNTH.blip)();
    }

    // ---------------------------------------------------------------- voices (one at a time, never chattering)
    function voice(who, kind, force = false) {
        if (!ctx || !S.voices || S.style !== 'storybook') return false;
        const now = performance.now();
        if (!force && now - lastVoice < 2500) return false;
        const b = buffers[`voice-${who}-${kind}`];
        if (!b) return false;
        try { voiceSrc && voiceSrc.stop(); } catch { /* ended */ }
        const src = ctx.createBufferSource();
        src.buffer = b; src.connect(voxG); src.start();
        voiceSrc = src; lastVoice = now;
        // duck the music while someone talks
        musG.gain.setTargetAtTime(S.music * 0.2, ctx.currentTime, 0.1);
        src.onended = () => { if (voiceSrc === src) musG.gain.setTargetAtTime(S.music * 0.55, ctx.currentTime, 0.4); };
        return true;
    }

    // ---------------------------------------------------------------- music
    const BOX = {
        village: { bpm: 96, notes: [72, 76, 79, 76, 74, 77, 81, 77, 72, 76, 79, 84, 83, 79, 76, 74], bass: [48, 48, 53, 53, 48, 48, 55, 55] },
        explore: { bpm: 88, notes: [69, 72, 76, 72, 74, 77, 81, 77, 76, 72, 69, 71, 72, 76, 74, 71], bass: [45, 45, 50, 50, 41, 41, 43, 43] },
    };
    const midi = (n) => 440 * Math.pow(2, (n - 69) / 12);
    function musicBox(th) {
        clearInterval(boxTimer);
        const P = BOX[th];
        if (!P) return;
        const dt = 60 / P.bpm / 2;
        boxStep = 0;
        boxTimer = setInterval(() => {
            if (!ctx || ctx.state !== 'running' || theme !== th) return;
            const i = boxStep++ % P.notes.length;
            const n = P.notes[i];
            if ((i * 7) % 5 !== 3) tone({ f: midi(n), dur: 0.9, type: 'sine', vol: 0.07, bus: musG });
            tone({ f: midi(n + 12), dur: 0.3, type: 'triangle', vol: 0.015, bus: musG });
            if (i % 2 === 0) tone({ f: midi(P.bass[(i / 2) % P.bass.length]), dur: 0.7, type: 'triangle', vol: 0.06, bus: musG });
        }, dt * 1000);
    }
    function setTheme(th) {
        if (th === theme) return;
        theme = th;
        if (!ctx) return;
        const t = ctx.currentTime;
        for (const k in music) {
            const m = music[k];
            if (k === th && S.style === 'storybook') {
                m.gain.gain.setTargetAtTime(1, t, 0.6);
                const p = m.el.play();
                if (p && p.catch) p.catch(() => {});
            } else {
                m.gain.gain.setTargetAtTime(0, t, 0.4);
                const el = m.el;
                setTimeout(() => { if (theme !== k || S.style !== 'storybook') el.pause(); }, 1600);
            }
        }
        if (S.style !== 'storybook' || !music[th]) musicBox(th); else clearInterval(boxTimer);
        if (!th) clearInterval(boxTimer);
    }
    function playing() {
        if (S.style !== 'storybook') return !!boxTimer;
        return Object.keys(music).some((k) => !music[k].el.paused);
    }

    return { init, set, S, play, voice, setTheme, playing, ready, buffers, get ctx() { return ctx; }, get theme() { return theme; } };
})();

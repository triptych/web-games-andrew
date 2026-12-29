/**
 * sounds.js — everything you hear, made with Web Audio; no files.
 *
 * The island is a handful of always-running beds (surf, wind, leaves, stream, cave, night insects)
 * whose loudness and place follow you, with sparse one-off sounds on top (birds, gulls, an owl,
 * drips, footsteps by surface) and a slow, quiet piece of music that never repeats.
 */
import { settings } from './game/settings.js';

let ctx = null, probe = null, master, dry, wet, musicBus, beds = {}, noise, brown, here = null;
const R = Math.random, clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

export function initAudio() {
    if (ctx) { ctx.resume?.(); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    ctx = new AC(); const sr = ctx.sampleRate;
    master = ctx.createGain(); master.gain.value = settings.get('volume');
    // Gentle levelling, then a soft ceiling that nothing can push past.
    const lev = ctx.createDynamicsCompressor(); lev.threshold.value = -22; lev.knee.value = 14; lev.ratio.value = 3; lev.attack.value = 0.02; lev.release.value = 0.35;
    const lim = ctx.createDynamicsCompressor(); lim.threshold.value = -6; lim.knee.value = 2; lim.ratio.value = 20; lim.attack.value = 0.002; lim.release.value = 0.12;
    const clip = ctx.createWaveShaper(), curve = new Float32Array(1025); for (let i = 0; i < 1025; i++) curve[i] = Math.tanh((i / 512 - 1) * 1.15) * 0.58; clip.curve = curve;
    const low = ctx.createBiquadFilter(); low.type = 'highpass'; low.frequency.value = 62; low.Q.value = 0.6;
    master.connect(low); low.connect(lev); lev.connect(lim); lim.connect(clip); clip.connect(ctx.destination);
    probe = ctx.createAnalyser(); probe.fftSize = 32768; clip.connect(probe);
    dry = ctx.createGain(); dry.connect(master);
    // Reverb: outdoors barely there, a long tail in the cave.
    const ir = ctx.createBuffer(2, sr * 2.6, sr); for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); let l = 0; for (let i = 0; i < d.length; i++) { const t = i / d.length; l += ((R() * 2 - 1) - l) * (0.75 - t * 0.6); d[i] = l * (1 - t) ** 2.6; } }
    const cv = ctx.createConvolver(); cv.buffer = ir; wet = ctx.createGain(); wet.gain.value = 0.12; dry.connect(cv); cv.connect(wet); wet.connect(master);
    musicBus = ctx.createGain(); musicBus.gain.value = settings.get('music') * 0.5; const mv = ctx.createGain(); mv.gain.value = 0.8; musicBus.connect(master); musicBus.connect(mv); mv.connect(cv);
    noise = buf(5, () => { return () => R() * 2 - 1; }); brown = buf(7, () => { let l = 0; return () => { l = (l + (R() * 2 - 1) * 0.06) / 1.004; return l * 2.6; }; });

    beds.surf = bed(brown, 'lowpass', 620, 0.4); beds.hiss = bed(noise, 'bandpass', 2300, 0.4); beds.wind = bed(brown, 'bandpass', 380, 0.7); beds.leaves = bed(noise, 'bandpass', 3400, 0.5);
    beds.stream = bed(noise, 'bandpass', 1150, 1.1); beds.trickle = bed(noise, 'bandpass', 2600, 4); beds.cave = bed(brown, 'lowpass', 150, 0.8); beds.fire = bed(brown, 'lowpass', 420, 0.5);
    // Crickets: a high tone chopped into chirps.
    const o = ctx.createOscillator(), am = ctx.createGain(), g = ctx.createGain(), ch = ctx.createOscillator(), sl = ctx.createOscillator(), sg = ctx.createGain(); o.frequency.value = 4300; am.gain.value = 0; ch.type = 'square'; ch.frequency.value = 23; sl.type = 'square'; sl.frequency.value = 1.35; sg.gain.value = 0.5; ch.connect(sg); sg.connect(am.gain); const gate = ctx.createGain(); gate.gain.value = 0.5; sl.connect(gate.gain); o.connect(am); am.connect(gate); gate.connect(g); g.gain.value = 0; g.connect(dry); [o, ch, sl].forEach((q) => q.start()); beds.crickets = { g };
    document.addEventListener('visibilitychange', () => { if (document.hidden) ctx.suspend(); else ctx.resume(); });
    setTimeout(music, 5000); tick();
}

function buf(sec, make) { const b = ctx.createBuffer(1, sec * ctx.sampleRate, ctx.sampleRate), d = b.getChannelData(0), f = make(), n = d.length, x = ctx.sampleRate * 0.5 | 0; for (let i = 0; i < n; i++) d[i] = f(); for (let i = 0; i < x; i++) { const t = i / x; d[i] = d[i] * t + d[n - x + i] * (1 - t); } b.loop = (n - x) / ctx.sampleRate; return b; }
function bed(b, type, f, q) { const s = ctx.createBufferSource(), fl = ctx.createBiquadFilter(), g = ctx.createGain(), p = ctx.createStereoPanner?.(); s.buffer = b; s.loop = true; s.loopEnd = b.loop; s.playbackRate.value = 0.9 + R() * 0.2; fl.type = type; fl.frequency.value = f; fl.Q.value = q; g.gain.value = 0; s.connect(fl); fl.connect(g); if (p) { g.connect(p); p.connect(dry); } else g.connect(dry); s.start(0, R() * 3); return { g, fl, p }; }
const to = (p, v, t = 0.4) => p.setTargetAtTime(v, ctx.currentTime, t);

/** Called a few times a second with what surrounds the walker (see main.js). */
export function setSoundscape(s) { here = s; }

function tick() {
    setTimeout(tick, 120);
    if (!here || ctx.state !== 'running') return;
    const s = here, t = ctx.currentTime, out = s.cave ? 0 : s.indoors ? 0.4 : 1;
    // Waves arrive about every eight seconds, two sets slightly out of step.
    const w = Math.max(0, Math.sin(t * 0.78)) ** 2 * 0.7 + Math.max(0, Math.sin(t * 0.53 + 2)) ** 2 * 0.5, sea = clamp(1 - s.sea / 95, 0, 1) ** 1.7;
    to(beds.surf.g.gain, (0.05 + sea * (0.17 + w * 0.2)) * out, 0.35); to(beds.surf.fl.frequency, s.indoors ? 260 : 330 + sea * 500 + w * 260);
    to(beds.hiss.g.gain, sea * sea * w * 0.075 * out, 0.3); if (beds.surf.p) { to(beds.surf.p.pan, s.seaPan * 0.55); to(beds.hiss.p.pan, s.seaPan * 0.75); }
    const gust = 0.5 + 0.5 * Math.sin(t * 0.31) * Math.sin(t * 0.13 + 1);
    to(beds.wind.g.gain, (0.07 + clamp(s.height / 60, 0, 1) * 0.3) * (0.45 + gust) * out + (s.indoors ? 0.02 : 0), 0.8); to(beds.wind.fl.frequency, 260 + gust * 320);
    to(beds.leaves.g.gain, s.trees * (0.008 + gust * 0.034) * out, 0.6);
    const st = clamp(1 - s.stream / 24, 0, 1) ** 2; to(beds.stream.g.gain, st * 0.075 * out); to(beds.trickle.g.gain, st * 0.05 * out * (0.7 + 0.5 * Math.sin(t * 7) * Math.sin(t * 4.3)), 0.06); if (beds.stream.p) to(beds.stream.p.pan, s.streamPan * 0.7);
    to(beds.cave.g.gain, s.cave ? 0.17 : s.indoors ? 0.085 : 0, 0.6); to(beds.cave.fl.frequency, s.cave ? 170 : 240); to(wet.gain, s.cave ? 0.6 : s.indoors ? 0.3 : 0.1, 0.5);
    const fire = clamp(1 - s.fire / 15, 0, 1) ** 2; to(beds.fire.g.gain, fire * 0.3); if (fire > 0.02 && R() < 0.3 * fire) burst(noise, 1800 + R() * 2200, 3, 0.02 + R() * 0.03, 0.12 * fire, 'bandpass', 0);
    to(beds.crickets.g.gain, s.night * 0.011 * (s.sea > 25 ? 1 : 0.4) * out, 1);
    const dt = 0.12, chance = (perMin) => R() < perMin / 60 * dt;
    if (!s.cave) {
        const day = 1 - s.night;
        if (chance((s.dawn ? 26 : 13) * day * (0.35 + s.trees))) bird(out);
        if (chance(8 * day * sea)) gull(out);
        if (chance(2.4 * s.night * s.trees)) owl(out);
    }
}

function env(g, a, peak, d, t = ctx.currentTime) { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); }
function out(pan) { if (!ctx.createStereoPanner) return dry; const p = ctx.createStereoPanner(); p.pan.value = clamp(pan, -1, 1); p.connect(dry); return p; }
function burst(b, f, q, dur, vol, type = 'lowpass', pan = 0, delay = 0, f1 = 0) { if (!ctx) return; const t = ctx.currentTime + delay, s = ctx.createBufferSource(), fl = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = b; fl.type = type; fl.Q.value = q; fl.frequency.setValueAtTime(f, t); if (f1) fl.frequency.exponentialRampToValueAtTime(f1, t + dur); env(g, Math.min(0.012, dur * 0.25), vol, dur, t); s.connect(fl); fl.connect(g); g.connect(out(pan)); s.start(t, R() * 3); s.stop(t + dur + 0.1); }
function tone(f, f1, a, d, vol, { type = 'sine', delay = 0, pan = 0, dest = null, vib = 0 } = {}) { if (!ctx) return; const t = ctx.currentTime + delay, o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (f1 !== f) o.frequency.exponentialRampToValueAtTime(f1, t + a + d); if (vib) { const l = ctx.createOscillator(), lg = ctx.createGain(); l.frequency.value = 26; lg.gain.value = vib; l.connect(lg); lg.connect(o.frequency); l.start(t); l.stop(t + a + d); } env(g, a, vol, d, t); o.connect(g); g.connect(dest || out(pan)); o.start(t); o.stop(t + a + d + 0.05); }

const SONGS = [
    (b, v, p) => { for (let i = 0; i < 3 + R() * 3; i++) tone(b * (1 + i * 0.03), b * 1.22, 0.012, 0.07, v, { delay: i * 0.11, pan: p }); },
    (b, v, p) => { tone(b * 1.2, b * 1.1, 0.03, 0.22, v, { pan: p }); tone(b * 0.92, b * 0.88, 0.03, 0.3, v, { delay: 0.29, pan: p }); },
    (b, v, p) => { for (let i = 0; i < 9; i++) tone(b * 1.4, b * 1.05, 0.006, 0.035, v * (0.5 + i * 0.06), { delay: i * 0.055, pan: p }); },
    (b, v, p) => { tone(b, b * 1.35, 0.05, 0.14, v, { pan: p, vib: 60 }); tone(b * 1.35, b * 0.8, 0.02, 0.22, v, { delay: 0.2, pan: p }); tone(b * 1.1, b * 1.5, 0.02, 0.1, v * 0.8, { delay: 0.5, pan: p }); },
    (b, v, p) => { [1, 1.12, 0.9, 1.26, 1].forEach((k, i) => tone(b * k, b * k * 0.97, 0.02, 0.1, v, { delay: i * 0.15, pan: p })); },
];
function bird(k) { const b = 2100 + R() * 1900, v = (0.008 + R() * 0.024) * k, p = R() * 2 - 1, f = SONGS[(R() * SONGS.length) | 0]; f(b, v, p); if (R() < 0.35) setTimeout(() => f(b * (0.97 + R() * 0.06), v * 0.55, -p), 900 + R() * 900); }
function gull(k) { const p = R() * 2 - 1, v = (0.012 + R() * 0.02) * k, n = 2 + ((R() * 4) | 0); for (let i = 0; i < n; i++) { tone(1050 + R() * 120, 720, 0.05, 0.24, v, { type: 'triangle', delay: i * 0.34, pan: p, vib: 22 }); tone(2120, 1450, 0.05, 0.2, v * 0.35, { delay: i * 0.34, pan: p }); } }
function owl(k) { const p = R() * 1.6 - 0.8; [0, 0.42, 0.62, 1].forEach((d, i) => tone(392, i === 3 ? 340 : 380, 0.06, i === 3 ? 0.6 : 0.16, 0.035 * k, { delay: d, pan: p })); }
/** Called as each drop lands in the cave pool (main.js), quieter the farther off it is. */
export function playDrip(far) { if (!ctx) return; const f = 900 + R() * 1300; tone(f, f * 1.7, 0.004, 0.07, (0.1 + R() * 0.06) / (1 + far * 0.05), { pan: R() * 1.6 - 0.8 }); }

const STEP = { grass: [900, 0.11, 0.085, 0], dirt: [560, 0.09, 0.12, 0], sand: [1500, 0.15, 0.06, 0], rock: [1900, 0.05, 0.1, 150], stone: [2100, 0.05, 0.1, 170], wood: [640, 0.07, 0.12, 118] };
export function playFootstep(kind = 'grass', run = false, left = 0) { if (!ctx) return; const [f, d, v, thud] = STEP[kind] || STEP.grass, k = (0.8 + R() * 0.4) * (run ? 2.3 : 1.75), p = left ? -0.14 : 0.14, w = 0.85 + R() * 0.3; burst(noise, f * w, 0.7, d, v * k, kind === 'grass' || kind === 'sand' ? 'bandpass' : 'lowpass', p); burst(brown, 160, 0.6, 0.08, 0.3 * k, 'lowpass', p); if (kind === 'grass') burst(noise, 3800 * w, 0.8, 0.09, 0.018 * k, 'bandpass', p, 0.05); if (thud) tone(thud * w, thud * 0.7, 0.003, 0.07, 0.07 * k, { type: 'triangle', pan: p }); }
export function playSplash(kind, run) { burst(noise, 900 + R() * 400, 0.9, 0.2, run ? 0.16 : 0.1, 'bandpass', R() * 0.4 - 0.2, 0, 2200); burst(noise, 2600, 1.4, 0.14, 0.04, 'bandpass', 0, 0.09); }
export function playLand(kind) { playFootstep(kind, true, 0); burst(brown, 130, 0.6, 0.16, 0.5); }

const bell = (f, v, delay = 0, d = 1.6, dest) => { tone(f, f, 0.005, d, v, { delay, dest }); tone(f * 2.01, f * 2.01, 0.004, d * 0.5, v * 0.3, { delay, dest }); tone(f * 3.98, f * 3.98, 0.003, d * 0.18, v * 0.12, { delay, dest }); };
export function playPickupBook() { burst(noise, 2600, 0.7, 0.16, 0.07, 'bandpass', 0, 0, 1200); burst(noise, 3300, 0.7, 0.12, 0.05, 'bandpass', 0, 0.16, 1600); bell(587, 0.05, 0.1); bell(880, 0.04, 0.28); }
export function playPickupArtifact() { bell(659, 0.05); bell(988, 0.045, 0.14); bell(1319, 0.03, 0.3, 2); }
export function playPage() { burst(noise, 2400, 0.7, 0.2, 0.05, 'bandpass', 0, 0, 1300); }
export function playDeposit() { burst(brown, 260, 0.8, 0.14, 0.5); [392, 494, 587, 784].forEach((f, i) => bell(f, 0.045, 0.12 + i * 0.13, 2)); }
export function playComplete() { [294, 392, 494, 587, 740, 988].forEach((f, i) => bell(f, 0.05, i * 0.24, 3.4)); }
export function playUiClick() { burst(noise, 1800, 1.5, 0.03, 0.06, 'bandpass'); }
export function playArrive() { bell(294, 0.022, 0, 3); bell(440, 0.018, 0.22, 3); }
export function applyVolume() { if (!ctx) return; to(master.gain, settings.get('volume'), 0.05); to(musicBus.gain, settings.get('music') * 0.5, 0.1); }

/** Slow chords and a few plucked notes, chosen as it goes. Darker at night, silent for long stretches. */
const DAY = [[147, 220, 294, 370], [123, 185, 294, 370], [98, 196, 247, 370], [110, 165, 277, 330]], NIGHT = [[110, 165, 220, 262], [87, 131, 220, 330], [131, 196, 247, 330], [98, 147, 247, 294]];
let bar = 0, rest = 0;
function music() {
    const night = here && here.night > 0.5, set = night ? NIGHT : DAY; let wait = 9500;
    if (settings.get('music') > 0.01 && ctx.state === 'running' && rest <= 0) {
        const ch = set[bar % 4], t = ctx.currentTime;
        ch.forEach((f, i) => { for (const dt of [-3, 3]) { const o = ctx.createOscillator(), g = ctx.createGain(), l = ctx.createBiquadFilter(); o.type = 'triangle'; o.frequency.value = f; o.detune.value = dt * 1.6; l.type = 'lowpass'; l.frequency.setValueAtTime(260, t); l.frequency.linearRampToValueAtTime(760, t + 5); l.frequency.linearRampToValueAtTime(240, t + 11); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.03 / (1 + i * 0.25), t + 3.6); g.gain.linearRampToValueAtTime(0, t + 12); o.connect(l); l.connect(g); g.connect(musicBus); o.start(t); o.stop(t + 12.2); } });
        const scale = [...ch.slice(1), ch[1] * 2, ch[2] * 2, ch[3] * 2]; let at = 0.8 + R() * 1.5;
        for (let i = 0; i < 2 + R() * 4; i++) { bell(scale[(R() * scale.length) | 0], 0.03 + R() * 0.02, at, 3, musicBus); at += [0.6, 1.2, 1.8, 2.4][(R() * 4) | 0]; if (at > 8.6) break; }
        if (++bar % 8 === 0) rest = 3 + ((R() * 4) | 0);
    } else if (rest > 0) rest--;
    setTimeout(music, wait);
}

/** Loudness right now, for dev/audiotest.mjs: { rms (dBFS), peak }. */
export function meter() { if (!probe) return null; const d = new Float32Array(probe.fftSize); probe.getFloatTimeDomainData(d); let s = 0, p = 0; for (const v of d) { s += v * v; if (Math.abs(v) > p) p = Math.abs(v); } return { rms: 10 * Math.log10(s / d.length + 1e-12), peak: p }; }

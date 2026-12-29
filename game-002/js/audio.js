// audio.js — the ElevenLabs sound effects, voice callouts and music, on one AudioContext.
// Nothing loads until the first tap (browsers only allow sound after a gesture). A clip that is
// missing or fails to decode plays a small synthesised blip instead, so the game is never silent by accident.
// ../lib/page-audio.js already suspends this context in a hidden tab.

import { portal } from './platform.js';

const SFX = ['ui', 'swap', 'bad', 'match', 'forge', 'blast', 'bomb', 'rainbow', 'combo', 'star', 'claim', 'shuffle', 'hammer', 'win', 'lose'];
const VOICE = ['sweet', 'sparkly', 'dazzling', 'gemtastic', 'letsplay', 'ohno', 'yay'];
const MUSIC = ['menu', 'play'];

// name -> [frequency, seconds, wave, volume] for the fallback blips
const BLIPS = {
  ui: [700, .05, 'sine', .05], swap: [330, .08, 'sine', .05], bad: [150, .14, 'triangle', .06], match: [620, .12, 'triangle', .06],
  forge: [880, .22, 'sine', .06], blast: [300, .22, 'sawtooth', .04], bomb: [110, .3, 'square', .05], rainbow: [1000, .3, 'sine', .05],
  combo: [900, .2, 'triangle', .06], star: [1200, .2, 'sine', .05], claim: [800, .18, 'triangle', .05], shuffle: [400, .25, 'triangle', .05],
  hammer: [200, .15, 'square', .05], win: [660, .5, 'triangle', .06], lose: [220, .5, 'triangle', .05],
};

let ctx = null;
let buses = null;
const buffers = new Map();
const missing = new Set();
const loading = new Map();
const last = new Map();
let vols = { music: 0.7, sfx: 0.9, voice: true };
let muted = false;
let hostMuted = false;
let wantMusic = null;
let music = null;       // { name, src, gain }
let unlocked = false;

export const audio = {
  get ready() { return !!ctx; },
  get muted() { return muted; },

  /** Call from a user gesture. Safe to call repeatedly. */
  unlock() {
    if (unlocked) { if (ctx?.state === 'suspended') ctx.resume().catch(() => {}); return; }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      ctx = new AC();
      const master = ctx.createGain(); master.connect(ctx.destination);
      const make = () => { const g = ctx.createGain(); g.connect(master); return g; };
      buses = { master, music: make(), sfx: make(), voice: make() };
      unlocked = true;
      applyVolumes();
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});
      // sound effects first (small), then the music
      Promise.all(['ui', 'swap', 'match', 'bad'].map(load)).then(() => Promise.all([...SFX, ...VOICE].map(load))).catch(() => {});
      if (wantMusic) audio.music(wantMusic);
      else MUSIC.forEach((m) => load('music-' + m));
    } catch { ctx = null; }
  },

  configure(s) {
    vols = { music: s.music, sfx: s.sfx, voice: s.voice };
    applyVolumes();
  },

  setMuted(m) { muted = m; applyVolumes(); },
  setHostMuted(m) { hostMuted = m; applyVolumes(); },

  /** One sound effect. opts: rate (pitch), vol, delay (seconds). */
  play(name, opts = {}) {
    if (muted || hostMuted || !ctx || !buses) return;
    const now = ctx.currentTime;
    const gap = opts.gap ?? (name === 'match' ? 0.045 : 0.02);
    if (now - (last.get(name) || 0) < gap) return;
    last.set(name, now);
    const buf = buffers.get('sfx-' + name);
    if (!buf) { if (!missing.has('sfx-' + name)) load(name); if (!portal) blip(name, opts); return; }
    start(buf, buses.sfx, opts);
  },

  /** One of Jewel's callouts (silent if voice is off). */
  voice(name, opts = {}) {
    if (muted || hostMuted || !ctx || !buses || !vols.voice) return;
    const now = ctx.currentTime;
    if (now - (last.get('voice') || 0) < 0.6) return;
    last.set('voice', now);
    const buf = buffers.get('voice-' + name);
    if (!buf) { load(name); return; }
    start(buf, buses.voice, { vol: 1, ...opts });
  },

  /** Fade to a music track ('menu', 'play') or to silence (null). */
  music(name) {
    wantMusic = name;
    if (!ctx || !buses) return;
    if (music && music.name === name) return;
    const old = music;
    if (old) { fade(old.gain, 0, 0.9); setTimeout(() => { try { old.src.stop(); } catch { /* done */ } }, 1000); music = null; }
    if (!name) return;
    load('music-' + name).then((buf) => {
      if (!buf || wantMusic !== name || music) return;
      const src = ctx.createBufferSource();
      src.buffer = buf; src.loop = true;
      const gain = ctx.createGain(); gain.gain.value = 0;
      src.connect(gain); gain.connect(buses.music);
      src.start();
      fade(gain, 1, 1.4);
      music = { name, src, gain };
    }).catch(() => { /* a closed context: no music, nothing else breaks */ });
  },

  /** Dip the music for a moment (a fanfare, a callout). */
  duck(seconds = 1.6, to = 0.35) {
    if (!ctx || !buses) return;
    const g = buses.music.gain, t = ctx.currentTime;
    g.cancelScheduledValues(t); g.setValueAtTime(g.value, t);
    g.linearRampToValueAtTime(vols.music * to, t + 0.12);
    g.linearRampToValueAtTime(vols.music, t + seconds);
  },
};

// A sound must never be able to break a move: a context the phone has closed or suspended throws from
// createBufferSource and friends. Every public call is wrapped, so the worst case is silence.
for (const k of ['unlock', 'configure', 'setMuted', 'setHostMuted', 'play', 'voice', 'music', 'duck']) {
  const f = audio[k];
  audio[k] = (...args) => { try { return f.apply(audio, args); } catch { return undefined; } };
}

function applyVolumes() {
  if (!ctx || !buses) return;
  const t = ctx.currentTime;
  const master = buses.master.gain;
  master.cancelScheduledValues(t);
  if (hostMuted) master.setValueAtTime(0, t);
  else master.setTargetAtTime(muted ? 0 : 1, t, 0.03);
  buses.music.gain.setTargetAtTime(vols.music * 0.6, t, 0.05);
  buses.sfx.gain.setTargetAtTime(vols.sfx, t, 0.05);
  buses.voice.gain.setTargetAtTime(vols.voice ? 1 : 0, t, 0.05);
}

function fade(gain, to, sec) {
  const t = ctx.currentTime;
  gain.gain.cancelScheduledValues(t);
  gain.gain.setValueAtTime(gain.gain.value, t);
  gain.gain.linearRampToValueAtTime(to, t + sec);
}

function start(buf, bus, opts) {
  const src = ctx.createBufferSource();
  src.buffer = buf;
  if (opts.rate) src.playbackRate.value = opts.rate;
  const g = ctx.createGain();
  g.gain.value = opts.vol ?? 1;
  src.connect(g); g.connect(bus);
  src.start(ctx.currentTime + (opts.delay || 0));
}

function load(name) {
  const key = /^(music|sfx|voice)-/.test(name) ? name : (VOICE.includes(name) ? 'voice-' + name : 'sfx-' + name);
  if (buffers.has(key)) return Promise.resolve(buffers.get(key));
  if (missing.has(key) || !ctx) return Promise.resolve(null);
  if (loading.has(key)) return loading.get(key);
  const p = fetch(`audio/${key}.mp3`)
    .then((r) => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); })
    .then((data) => new Promise((res, rej) => { const d = ctx.decodeAudioData(data, res, rej); if (d?.then) d.then(res, rej); }))
    .then((buf) => { buffers.set(key, buf); loading.delete(key); return buf; })
    .catch((error) => {
      if (portal) console.error(`Gemcore: could not load audio ${key}`, error);
      missing.add(key); loading.delete(key); return null;
    });
  loading.set(key, p);
  return p;
}

function blip(name, opts) {
  const b = BLIPS[name];
  if (!b) return;
  try {
    const [f, d, type, v] = b;
    const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime + (opts.delay || 0);
    o.type = type;
    const fr = f * (opts.rate || 1);
    o.frequency.setValueAtTime(fr, t);
    o.frequency.exponentialRampToValueAtTime(Math.max(60, fr * 0.7), t + d);
    g.gain.setValueAtTime(v * (opts.vol ?? 1), t);
    g.gain.exponentialRampToValueAtTime(0.001, t + d);
    o.connect(g); g.connect(buses.sfx);
    o.start(t); o.stop(t + d);
  } catch { /* nothing to do */ }
}

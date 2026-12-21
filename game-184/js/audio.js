// Sound. The effects and the two music loops were generated with ElevenLabs (audio/, see dev/assets/README.md).
// Effects are decoded once into buffers; music plays through <audio> elements routed into a gain node and
// crossfades between the battle and boss loops. The original oscillator synth stands in for any effect that
// can't load. The context is made on the first gesture; ../lib/page-audio.js silences a hidden tab.

const SFX = ['select', 'swap', 'match', 'hit', 'hurt', 'skill', 'victory', 'tame_throw', 'tame_ok', 'tame_fail',
  'boss', 'levelup', 'evolve', 'coin', 'shuffle', 'heal', 'secondwind'];
const MUSIC = ['battle', 'boss'];
const GAP = 0.045;   // the same effect retriggered closer than this (a cascade of hits) plays once

export const Sound = {
  ctx: null,
  _muted: false,
  buffers: {},
  tracks: {},
  last: {},
  want: null,
  current: null,

  get muted() { return this._muted; },
  set muted(value) {
    this._muted = value;
    if (!this.ctx) return;
    this.master.gain.setTargetAtTime(value ? 0 : 1, this.ctx.currentTime, 0.03);
    const el = this.tracks[this.current];
    if (value) el?.pause();
    else if (el && !el._bad) el.play().catch(() => {});
  },

  init() {
    if (this._muted || document.hidden) return;
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      const ctx = this.ctx = new AC();
      this.master = ctx.createGain();
      this.master.connect(ctx.destination);
      this.sfxBus = ctx.createGain();
      this.sfxBus.gain.value = 0.7;
      this.sfxBus.connect(this.master);
      this.musicBus = ctx.createGain();
      this.musicBus.gain.value = 0.42;
      this.musicBus.connect(this.master);
      for (const name of SFX) this.load(name);
      if (this.want) { const name = this.want; this.want = null; this.music(name); }
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(error => console.warn('[Aether Tamer] Could not resume audio.', error));
    }
  },

  get ok() { return !this._muted && !document.hidden && this.ctx?.state === 'running'; },

  async load(name) {
    try {
      const response = await fetch(`audio/sfx/${name}.mp3`);
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      this.buffers[name] = await this.ctx.decodeAudioData(await response.arrayBuffer());
    } catch (error) {
      this.buffers[name] = null;
      console.warn(`[Aether Tamer] Sound "${name}" could not load; using the synth.`, error);
    }
  },

  /** Play a generated effect. Returns false when it isn't loaded, so the caller can fall back to the synth. */
  play(name, { vol = 1, rate = 1, delay = 0 } = {}) {
    if (!this.ok) return true;
    const buffer = this.buffers[name];
    if (!buffer) return false;
    const at = this.ctx.currentTime + delay;
    if (at - (this.last[name] ?? -1) < GAP) return true;
    this.last[name] = at;
    const source = this.ctx.createBufferSource();
    const gain = this.ctx.createGain();
    source.buffer = buffer;
    source.playbackRate.value = rate;
    gain.gain.value = vol;
    source.connect(gain).connect(this.sfxBus);
    source.start(at);
    return true;
  },

  // ---------------------------------------------------------------- music
  track(name) {
    if (this.tracks[name]) return this.tracks[name];
    const el = new window.Audio(`audio/music/${name}.mp3`);
    el.loop = true;
    el.preload = 'auto';
    el._gain = this.ctx.createGain();
    el._gain.gain.value = 0;
    try { this.ctx.createMediaElementSource(el).connect(el._gain); } catch { /* falls back to element volume */ }
    el._gain.connect(this.musicBus);
    el.addEventListener('error', () => {
      el._bad = true;
      console.warn(`[Aether Tamer] Music "${name}" could not load.`);
    });
    this.tracks[name] = el;
    return el;
  },

  /** Crossfade to a loop ('battle' or 'boss'), or to silence with null. */
  music(name) {
    if (!this.ctx) { this.want = name; return; }
    if (this.current === name) return;
    this.current = name;
    const t = this.ctx.currentTime;
    for (const [other, el] of Object.entries(this.tracks)) {
      if (other === name) continue;
      el._gain.gain.cancelScheduledValues(t);
      el._gain.gain.setTargetAtTime(0, t, 0.35);
      setTimeout(() => { if (this.current !== other) el.pause(); }, 1800);
    }
    if (!name || !MUSIC.includes(name)) return;
    const el = this.track(name);
    if (el._bad) return;
    el.currentTime = 0;
    el._gain.gain.cancelScheduledValues(t);
    el._gain.gain.setTargetAtTime(1, t, 0.4);
    if (!this._muted) el.play().catch(() => {});
  },

  // ---------------------------------------------------------------- synth fallback
  tone(freq, dur = 0.12, type = 'sine', vol = 0.08, slide = null) {
    if (!this.ok) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, this.ctx.currentTime);
    if (slide) osc.frequency.exponentialRampToValueAtTime(slide, this.ctx.currentTime + dur);
    gain.gain.setValueAtTime(vol, this.ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + dur);
    osc.connect(gain); gain.connect(this.master);
    osc.start(); osc.stop(this.ctx.currentTime + dur);
  },
  chime(notes, step = 85, type = 'triangle') {
    notes.forEach((f, i) => setTimeout(() => this.tone(f, 0.24, type, 0.08), i * step));
  },

  // ---------------------------------------------------------------- game events
  click() { this.play('select', { vol: 0.8 }) || this.tone(520, 0.05, 'triangle', 0.05); },
  swap() { this.play('swap', { vol: 0.7 }) || this.tone(300, 0.08, 'sine', 0.05, 420); },
  match(combo = 1) {
    // Each step of a cascade rings a little higher.
    const step = Math.min(combo, 8) - 1;
    if (this.play('match', { rate: Math.pow(1.06, step) })) return;
    const base = 360 * Math.pow(1.12, step + 1);
    this.tone(base, 0.16, 'sine', 0.09, base * 1.25);
    setTimeout(() => this.tone(base * 1.5, 0.14, 'triangle', 0.06), 45);
  },
  /** A swap that makes no match bumps and slides back. */
  nope() { this.play('select', { vol: 0.7, rate: 0.62 }) || this.tone(180, 0.12, 'triangle', 0.06, 120); },
  /** A special rune forms: a bright rising shimmer. */
  forge() { this.play('levelup', { vol: 0.55, rate: 1.35 }) || this.chime([784, 1046.5, 1318.5], 55); },
  /** A Surge rune sweeps its line, a Nova bursts; deeper links of a chain ring lower. */
  blast(kind = 'row', depth = 0) {
    const rate = (kind === 'nova' ? 0.82 : 1.18) * Math.pow(0.94, Math.min(depth, 4));
    if (this.play('skill', { vol: 0.75, rate })) return;
    this.tone(kind === 'nova' ? 120 : 700, 0.3, 'sawtooth', 0.08, kind === 'nova' ? 50 : 180);
  },
  /** Runes land after a fall. */
  land() { this.play('swap', { vol: 0.3, rate: 0.7 }) || this.tone(140, 0.06, 'sine', 0.04, 90); },
  hit() { this.play('hit', { vol: 0.75, rate: 0.94 + Math.random() * 0.12 }) || this.tone(160, 0.14, 'sawtooth', 0.08, 60); },
  hurt() { this.play('hurt', { vol: 0.7 }) || this.tone(220, 0.16, 'square', 0.05, 110); },
  heal() { this.play('heal', { vol: 0.8 }) || this.tone(660, 0.3, 'sine', 0.06, 990); },
  skill() {
    if (this.play('skill')) return;
    this.tone(240, 0.25, 'sawtooth', 0.09, 680);
    setTimeout(() => this.tone(520, 0.3, 'triangle', 0.08, 880), 90);
  },
  victory() { this.play('victory', { vol: 0.85 }) || this.chime([523.25, 659.25, 783.99, 1046.5]); },
  boss() { this.play('boss') || this.tone(90, 0.6, 'sawtooth', 0.1, 55); },
  /** The orb is thrown, then it holds or bursts. */
  tame(caught) {
    const thrown = this.play('tame_throw', { vol: 0.85 });
    if (this.play(caught ? 'tame_ok' : 'tame_fail', { delay: thrown ? 0.75 : 0 })) return;
    if (caught) this.chime([523.25, 659.25, 783.99, 1046.5]);
    else this.tone(520, 0.05, 'triangle', 0.05);
  },
  levelup() { this.play('levelup') || this.match(3); },
  evolve() { this.play('evolve') || this.chime([523.25, 659.25, 783.99, 1046.5]); },
  coin() { this.play('coin', { vol: 0.8 }) || this.match(2); },
  shuffle() { this.play('shuffle', { vol: 0.8 }) || this.tone(520, 0.05, 'triangle', 0.05); },
  secondWind() { this.play('secondwind') || this.chime([392, 523.25, 659.25]); }
};

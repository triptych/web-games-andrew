export const Sound = {
  ctx: null,
  muted: false,
  init() {
    if (this.muted || document.hidden) return;
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) this.ctx = new AC();
    }
    if (this.ctx?.state === 'suspended') {
      this.ctx.resume().catch(error => console.warn('[Aether Tamer] Could not resume audio.', error));
    }
  },
  tone(freq, dur = 0.12, type = 'sine', vol = 0.08, slide = null) {
    if (this.muted || document.hidden || this.ctx?.state !== 'running') return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, this.ctx.currentTime);
    if (slide) osc.frequency.exponentialRampToValueAtTime(slide, this.ctx.currentTime + dur);
    gain.gain.setValueAtTime(vol, this.ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + dur);
    osc.connect(gain); gain.connect(this.ctx.destination);
    osc.start(); osc.stop(this.ctx.currentTime + dur);
  },
  click() { this.tone(520, 0.05, 'triangle', 0.05); },
  match(combo = 1) {
    const base = 360 * Math.pow(1.12, Math.min(combo, 8));
    this.tone(base, 0.16, 'sine', 0.09, base * 1.25);
    setTimeout(() => this.tone(base * 1.5, 0.14, 'triangle', 0.06), 45);
  },
  hit() { this.tone(160, 0.14, 'sawtooth', 0.08, 60); },
  skill() {
    this.tone(240, 0.25, 'sawtooth', 0.09, 680);
    setTimeout(() => this.tone(520, 0.3, 'triangle', 0.08, 880), 90);
  },
  fanfare() {
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
      setTimeout(() => this.tone(f, 0.24, 'triangle', 0.08), i * 85);
    });
  }
};

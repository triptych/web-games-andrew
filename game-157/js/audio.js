// Sound: ElevenLabs music, effects and voices, with a small Web Audio synth as the fallback for anything that fails
// to load. Music plays through <audio> elements routed into a gain node (so ../lib/page-audio.js still silences a
// hidden tab) and crossfades between themes. Effects and voices are decoded into AudioBuffers. One voice at a time.

const MUSIC = { title: 'title', road: 'road', fen: 'fen', snow: 'fen', coast: 'coast', citadel: 'ebb', battle: 'battle', boss: 'boss', camp: 'camp', ebb: 'ebb', ending: 'ending' };
const SFX = ['slash', 'arrow', 'blunt', 'fire', 'frost', 'storm', 'light', 'water', 'heal', 'crack', 'break', 'restore', 'ko', 'victory', 'ebb', 'ui', 'bell', 'gift'];
const KIND_SFX = { blade: 'slash', dagger: 'slash', spear: 'slash', bow: 'arrow', staff: 'blunt', fire: 'fire', frost: 'frost', storm: 'storm', light: 'light', shadow: 'storm', earth: 'blunt', tide: 'water', hollow: 'blunt' };

export class Audio {
    constructor(base = 'assets/audio/') {
        this.base = base;
        this.ctx = null;
        this.vol = { music: 0.6, sfx: 0.8, voice: 0.9 };
        this.buffers = {};
        this.voiceBuf = {};
        this.loaded = { sfx: 0, voice: 0, failed: 0 };
        this.track = null;
        this.els = {};
        this.lastAt = {};
        this.voiceSrc = null;
        this.amb = null;
    }

    init() {
        if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        const ctx = this.ctx = new AC();
        const comp = ctx.createDynamicsCompressor();
        comp.threshold.value = -12; comp.ratio.value = 3;
        comp.connect(ctx.destination);
        this.master = comp;
        this.sfxGain = ctx.createGain(); this.sfxGain.connect(comp);
        this.musicGain = ctx.createGain(); this.musicGain.connect(comp);
        this.voiceGain = ctx.createGain(); this.voiceGain.connect(comp);
        this.ambGain = ctx.createGain(); this.ambGain.connect(comp);
        this.meter = ctx.createAnalyser(); this.meter.fftSize = 256; comp.connect(this.meter);
        this.setVolumes(this.vol);
        this._loadAll();
        if (this.wantMusic) this.music(this.wantMusic, true);
    }

    setVolumes(v) {
        Object.assign(this.vol, v);
        if (!this.ctx) return;
        const t = this.ctx.currentTime;
        this.sfxGain.gain.setTargetAtTime(this.vol.sfx, t, 0.02);
        this.musicGain.gain.setTargetAtTime(this.vol.music * 0.7, t, 0.02);
        this.voiceGain.gain.setTargetAtTime(this.vol.voice * 1.3, t, 0.02);
        this.ambGain.gain.setTargetAtTime(this.vol.sfx * 0.35, t, 0.02);
    }

    async _fetch(url) {
        const r = await fetch(url);
        if (!r.ok) throw new Error(url);
        return this.ctx.decodeAudioData(await r.arrayBuffer());
    }

    _loadAll() {
        for (const s of SFX) this._fetch(`${this.base}sfx-${s}.mp3`).then((b) => { this.buffers[s] = b; this.loaded.sfx++; }, () => this.loaded.failed++);
        for (const a of ['fire', 'sea']) this._fetch(`${this.base}amb-${a}.mp3`).then((b) => { this.buffers['amb-' + a] = b; if (this.wantAmb === a) this.ambience(a); }, () => this.loaded.failed++);
    }

    // ------------------------------------------------------------ music
    music(key, force = false) {
        const name = MUSIC[key] || key;
        this.wantMusic = key;
        if (!this.ctx) return;
        if (this.track === name && !force) return;
        const old = this.els[this.track];
        this.track = name;
        let el = this.els[name];
        if (!el) {
            el = new window.Audio(`${this.base}music-${name}.mp3`);
            el.loop = true;
            el.crossOrigin = 'anonymous';
            el.preload = 'auto';
            try {
                const src = this.ctx.createMediaElementSource(el);
                el._gain = this.ctx.createGain();
                src.connect(el._gain);
                el._gain.connect(this.musicGain);
            } catch { /* already connected */ }
            el.addEventListener('error', () => { this.loaded.failed++; });
            this.els[name] = el;
        }
        const t = this.ctx.currentTime;
        if (old && old !== el) {
            old._gain?.gain.setTargetAtTime(0, t, 0.6);
            setTimeout(() => { if (this.els[this.track] !== old) old.pause(); }, 2600);
        }
        el._gain?.gain.cancelScheduledValues(t);
        el._gain?.gain.setValueAtTime(0.0001, t);
        el._gain?.gain.setTargetAtTime(1, t, 0.7);
        if (name !== 'title' || force) el.currentTime = name === 'battle' || name === 'boss' ? 0 : el.currentTime;
        el.play().catch(() => {});
    }

    musicPlaying() { const el = this.els[this.track]; return !!el && !el.paused; }

    ambience(key) {
        this.wantAmb = key;
        if (!this.ctx) return;
        if (this.amb) { try { this.amb.stop(); } catch { /* */ } this.amb = null; }
        if (!key || !this.buffers['amb-' + key]) return;
        const s = this.ctx.createBufferSource();
        s.buffer = this.buffers['amb-' + key];
        s.loop = true;
        s.connect(this.ambGain);
        s.start();
        this.amb = s;
    }

    // ------------------------------------------------------------ effects
    play(name, { vol = 1, rate = 1, gap = 0.05 } = {}) {
        if (!this.ctx || this.ctx.state !== 'running') return;
        const now = this.ctx.currentTime;
        if (now - (this.lastAt[name] || 0) < gap) return;
        this.lastAt[name] = now;
        const b = this.buffers[name];
        if (!b) { this._synth(name); return; }
        const s = this.ctx.createBufferSource();
        s.buffer = b;
        s.playbackRate.value = rate;
        const g = this.ctx.createGain();
        g.gain.value = vol;
        s.connect(g); g.connect(this.sfxGain);
        s.start();
    }

    _synth(name) {
        const t = this.ctx.currentTime;
        const o = this.ctx.createOscillator(), g = this.ctx.createGain();
        const f = { ui: 660, crack: 1200, break: 220, restore: 880, heal: 740, victory: 523, ko: 140, ebb: 110, gift: 990 }[name] || 330;
        o.type = name === 'break' || name === 'ko' ? 'sawtooth' : 'triangle';
        o.frequency.setValueAtTime(f, t);
        o.frequency.exponentialRampToValueAtTime(Math.max(40, name === 'restore' || name === 'heal' ? f * 1.5 : f * 0.6), t + 0.25);
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(0.15, t + 0.01);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.3);
        o.connect(g); g.connect(this.sfxGain);
        o.start(t); o.stop(t + 0.32);
    }

    ui(kind = 'click') { this.play('ui', { vol: kind === 'back' ? 0.5 : 0.8, rate: kind === 'back' ? 0.85 : 1, gap: 0.03 }); }

    /** Battle sounds, from the battle view. */
    battle(what, e) {
        if (what === 'hit') this.play(KIND_SFX[e.kind] || 'slash', { vol: e.weak ? 1 : 0.8, rate: 0.95 + Math.random() * 0.1 });
        else if (what === 'cast' && e && !['blade', 'spear', 'bow', 'staff', 'dagger'].includes(e.kind) && !e.foeSkill) this.play(KIND_SFX[e.kind] || 'light', { vol: 0.55, gap: 0.1 });
        else if (what === 'crack') this.play('crack', { vol: 0.8, gap: 0.03 });
        else if (what === 'break') this.play('break');
        else if (what === 'restore') this.play('restore', { vol: 0.9, gap: 0.3 });
        else if (what === 'heal') this.play('heal', { vol: 0.7, gap: 0.12 });
        else if (what === 'ko') this.play('ko');
        else if (what === 'victory') this.play('victory', { vol: 0.9 });
        else if (what === 'windup') this.play('ebb', { vol: 0.35, rate: 1.4, gap: 0.5 });
        else if (what === 'ebb') this.play('ebb', { vol: 0.8 });
    }

    // ------------------------------------------------------------ voices
    async voice(id) {
        if (!this.ctx || !id) return;
        if (this.voiceSrc) { try { this.voiceSrc.stop(); } catch { /* */ } this.voiceSrc = null; }
        let b = this.voiceBuf[id];
        if (!b) {
            try { b = this.voiceBuf[id] = await this._fetch(`${this.base}voice/${id}.mp3`); this.loaded.voice++; } catch { this.loaded.failed++; return; }
        }
        if (this.ctx.state !== 'running') return;
        const s = this.ctx.createBufferSource();
        s.buffer = b;
        s.connect(this.voiceGain);
        s.start();
        this.voiceSrc = s;
        // duck the music under the voice
        const t = this.ctx.currentTime;
        this.musicGain.gain.setTargetAtTime(this.vol.music * 0.35, t, 0.1);
        this.musicGain.gain.setTargetAtTime(this.vol.music * 0.7, t + b.duration, 0.4);
    }
    stopVoice() { if (this.voiceSrc) { try { this.voiceSrc.stop(); } catch { /* */ } this.voiceSrc = null; } }

    /** A short bark from a party member as they act (rate-limited: battles must not turn into chatter). */
    bark(who) {
        if (!this.ctx) return;
        const now = this.ctx.currentTime;
        if (now - (this.lastBark || -99) < 14 || Math.random() > 0.35) return;
        this.lastBark = now;
        this.voice(who === 'corwen' ? (Math.random() < 0.5 ? 'b_corwen1' : 'b_corwen2') : 'b_' + who);
    }

    level() {
        if (!this.meter) return 0;
        const a = new Uint8Array(this.meter.fftSize);
        this.meter.getByteTimeDomainData(a);
        let m = 0;
        for (const v of a) m = Math.max(m, Math.abs(v - 128));
        return m / 128;
    }
}

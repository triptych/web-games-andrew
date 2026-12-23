// Sound. The music, effects and voices are ElevenLabs recordings in audio/; every effect also has a
// small Web Audio synth fallback, used until its file has loaded or if it never does (file://, offline).
//
// The score is adaptive: one track per place (Oakhaven, each biome, the Mistdeep, each guardian), crossfaded, through a
// low-pass filter that opens when foes are hunting you and closes again when the floor is calm.
// The context is made on the first user gesture; ../lib/page-audio.js suspends it in a hidden tab.

import { isMistdeep } from './sim/data.js';

const SFX = ['anvil', 'beacon', 'chest', 'clank', 'click', 'coin', 'dash', 'fire', 'frost', 'gears', 'goblin', 'heavy', 'hit', 'hurt',
    'leap', 'levelup', 'loot', 'pickup', 'potion', 'roar', 'slime', 'spark', 'stairs', 'swing', 'swing3', 'telegraph', 'wisp'];
// audio/music-<name>.mp3: hub (Oakhaven), ruins, caverns, heart, mistdeep; a guardian's own (Mossback's is `boss`);
// and the victory stinger
const BOSS_TRACK = { troll: 'boss', gearmother: 'gearmother', warden: 'warden' };
const OVERLAP = 1.9;      // seconds a looping track's next pass starts before this one has faded out
// synth stand-ins: [freq, to, dur, type, vol]
const SYNTH = {
    swing: [900, 300, 0.08, 'sawtooth', 0.06], swing3: [600, 160, 0.18, 'sawtooth', 0.08], hit: [220, 90, 0.08, 'square', 0.12], heavy: [140, 50, 0.2, 'square', 0.16],
    hurt: [300, 120, 0.2, 'sawtooth', 0.16], dash: [500, 200, 0.12, 'triangle', 0.1], leap: [300, 700, 0.18, 'triangle', 0.1], fire: [200, 600, 0.15, 'sawtooth', 0.08],
    frost: [1400, 900, 0.15, 'triangle', 0.08], spark: [1800, 600, 0.1, 'square', 0.06], coin: [1320, 1760, 0.08, 'square', 0.07], pickup: [880, 1320, 0.08, 'triangle', 0.1],
    chest: [440, 880, 0.25, 'triangle', 0.12], loot: [660, 1320, 0.3, 'triangle', 0.12], levelup: [523, 1046, 0.4, 'triangle', 0.14], potion: [400, 800, 0.2, 'sine', 0.12],
    beacon: [330, 660, 0.6, 'sine', 0.14], stairs: [440, 220, 0.4, 'triangle', 0.12], telegraph: [700, 700, 0.06, 'square', 0.04], slime: [200, 120, 0.12, 'sine', 0.12],
    goblin: [500, 300, 0.12, 'sawtooth', 0.07], clank: [900, 400, 0.1, 'square', 0.08], gears: [300, 200, 0.2, 'square', 0.06], wisp: [800, 300, 0.3, 'sine', 0.08],
    roar: [120, 60, 0.6, 'sawtooth', 0.16], anvil: [1200, 1100, 0.2, 'triangle', 0.12], click: [660, 660, 0.05, 'triangle', 0.08],
};

export class Audio {
    constructor() {
        this.ctx = null;
        this.sfxVol = 0.8; this.musicVol = 0.6; this.voiceVol = 0.9;
        this.buf = {};            // name → AudioBuffer
        this.last = {};           // name → time last played (throttle)
        this.tracks = {};         // name → { el, spare, gain }: spare is the element the next pass plays on
        this.current = null;
        this.calm = 1;            // 1 calm … 0 in battle
        this.voiceSrc = null;
    }

    init() {
        if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        const ctx = this.ctx = new AC();
        const comp = ctx.createDynamicsCompressor();
        comp.threshold.value = -12; comp.ratio.value = 3;
        comp.connect(ctx.destination);
        this.sfx = ctx.createGain(); this.sfx.gain.value = this.sfxVol; this.sfx.connect(comp);
        this.voice = ctx.createGain(); this.voice.gain.value = this.voiceVol; this.voice.connect(comp);
        this.music = ctx.createGain(); this.music.gain.value = this.musicVol * 0.7; this.music.connect(comp);
        this.filter = ctx.createBiquadFilter(); this.filter.type = 'lowpass'; this.filter.frequency.value = 20000; this.filter.Q.value = 0.5;
        this.filter.connect(this.music);
        for (const n of SFX) this.load('sfx-' + n, n);
        for (const who of ['fennick', 'brun', 'pip']) for (let i = 0; i < 4; i++) this.load(`vo-${who}-${i}`, `vo-${who}-${i}`);
        for (const who of ['fennick', 'brun', 'pip']) for (let i = 0; i < 2; i++) this.load(`intro-${who}-${i}`, `intro-${who}-${i}`);
        if (this.want) this.playMusic(this.want);
    }

    load(file, name) {
        fetch(`audio/${file}.mp3`).then((r) => (r.ok ? r.arrayBuffer() : null)).then((ab) => {
            if (!ab) return;
            // Safari's decodeAudioData wants callbacks
            this.ctx.decodeAudioData(ab, (b) => { this.buf[name] = b; }, () => {});
        }).catch(() => {});
    }

    setVolumes(sfx, music, voice = this.voiceVol) {
        this.sfxVol = sfx; this.musicVol = music; this.voiceVol = voice;
        if (!this.ctx) return;
        const t = this.ctx.currentTime;
        this.sfx.gain.setTargetAtTime(sfx, t, 0.02);
        this.music.gain.setTargetAtTime(music * 0.7, t, 0.05);
        this.voice.gain.setTargetAtTime(voice, t, 0.02);
    }

    // ------------------------------------------------------------------ effects
    play(name, { vol = 1, rate = 1, gap = 0.035, delay = 0 } = {}) {
        if (!this.ctx || this.ctx.state !== 'running') return;
        const now = this.ctx.currentTime;
        if (now - (this.last[name] ?? -1) < gap) return;
        this.last[name] = now;
        const b = this.buf[name];
        if (!b) { this.synth(name, vol, delay); return; }
        const src = this.ctx.createBufferSource();
        src.buffer = b;
        src.playbackRate.value = rate;
        const g = this.ctx.createGain(); g.gain.value = vol;
        src.connect(g); g.connect(this.sfx);
        src.start(now + delay);
    }
    synth(name, vol = 1, delay = 0) {
        const s = SYNTH[name];
        if (!s) return;
        this.tone({ freq: s[0], to: s[1], dur: s[2], type: s[3], vol: s[4] * vol, delay });
    }
    tone({ freq = 440, to = freq, dur = 0.12, type = 'square', vol = 0.2, delay = 0 } = {}) {
        if (!this.ctx || this.ctx.state !== 'running') return;
        const t = this.ctx.currentTime + delay;
        const o = this.ctx.createOscillator(), g = this.ctx.createGain();
        o.type = type;
        o.frequency.setValueAtTime(freq, t);
        o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + dur);
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), t + 0.01);
        g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        o.connect(g); g.connect(this.sfx);
        o.start(t); o.stop(t + dur + 0.02);
    }
    ui(kind) {
        if (kind === 'click') this.play('click', { vol: 0.5 });
        else if (kind === 'open') this.tone({ freq: 440, to: 660, dur: 0.08, type: 'triangle', vol: 0.08 });
        else if (kind === 'close') this.tone({ freq: 660, to: 440, dur: 0.08, type: 'triangle', vol: 0.08 });
        else if (kind === 'no') this.tone({ freq: 180, to: 140, dur: 0.14, type: 'square', vol: 0.07 });
    }

    // ------------------------------------------------------------------ voices
    say(who, n) { this.sayClip(`vo-${who}-${n}`); }
    stopVoice() { try { this.voiceSrc?.stop(); } catch { /* already over */ } }
    sayClip(key) {
        if (!this.ctx || this.ctx.state !== 'running') return;
        const b = this.buf[key];
        if (!b) return;
        try { this.voiceSrc?.stop(); } catch { /* already over */ }
        const src = this.ctx.createBufferSource();
        src.buffer = b;
        src.connect(this.voice);
        src.start();
        this.voiceSrc = src;
        // duck the music under the voice
        const t = this.ctx.currentTime;
        this.music.gain.cancelScheduledValues(t);
        this.music.gain.setTargetAtTime(this.musicVol * 0.35, t, 0.08);
        this.music.gain.setTargetAtTime(this.musicVol * 0.7, t + b.duration, 0.4);
    }

    // ------------------------------------------------------------------ music
    playMusic(name) {
        this.want = name;
        if (!this.ctx || this.current === name) return;
        const t = this.ctx.currentTime;
        for (const [n, tr] of Object.entries(this.tracks)) {
            if (n === name) continue;
            tr.gain.gain.cancelScheduledValues(t);
            tr.gain.gain.setTargetAtTime(0, t, 0.6);
            clearTimeout(tr.stopT);
            tr.stopT = setTimeout(() => { if (this.current !== n) { tr.el.pause(); tr.spare?.pause(); } }, 4000);
        }
        this.current = name;
        if (!name) return;
        let tr = this.tracks[name];
        if (!tr) {
            const gain = this.ctx.createGain(); gain.gain.value = 0;
            const el = this.trackEl(name, gain);
            if (!el) return;
            gain.connect(this.filter);
            tr = this.tracks[name] = { el, spare: null, gain };
        }
        clearTimeout(tr.stopT);
        if (name === 'victory') tr.el.currentTime = 0;
        tr.el.play().catch(() => {});
        tr.gain.gain.cancelScheduledValues(t);
        tr.gain.gain.setTargetAtTime(1, t, name === 'victory' ? 0.05 : 0.8);
    }
    trackEl(name, gain) {
        const el = new window.Audio(`audio/music-${name}.mp3`);
        el.preload = 'auto';
        try { this.ctx.createMediaElementSource(el).connect(gain); } catch { return null; }
        el.addEventListener('ended', () => {
            if (this.current !== name) return;
            if (name === 'victory') this.playMusic(this.after || 'hub');
            // the next pass normally started already; if it couldn't, go round on this element
            else if (this.tracks[name].el === el) { el.currentTime = 0; el.play().catch(() => {}); }
        });
        return el;
    }
    /** Every track fades in and out at its ends, so its next pass starts on a second element while this one is
     *  still fading: no gap at the seam. */
    loopMusic() {
        const name = this.current, tr = name && this.tracks[name];
        if (!tr || name === 'victory' || tr.el.paused || !(tr.el.duration > OVERLAP * 4)) return;
        const left = tr.el.duration - tr.el.currentTime;
        if (left > 15) return;
        if (!tr.spare) tr.spare = this.trackEl(name, tr.gain);
        if (!tr.spare || left > OVERLAP || tr.turning) return;
        const next = tr.spare;
        tr.turning = true;
        next.currentTime = 0;
        next.play().then(() => { tr.spare = tr.el; tr.el = next; tr.turning = false; }, () => { tr.turning = false; });
    }
    stinger(name, after) { this.after = after; this.playMusic(name); }

    /** Called every frame: picks the track and opens or closes the filter. */
    update(G, mode, dt) {
        if (!this.ctx) return;
        let want = 'hub';
        if (mode === 'play' && G.scene === 'dungeon' && G.run) {
            const R = G.run;
            const boss = R.foes.find((f) => f.boss && f.hp > 0);
            const fight = R.sealed && boss && !R.bossDone;
            want = fight ? BOSS_TRACK[boss.kind] || 'boss' : isMistdeep(R.depth) ? 'mistdeep' : R.map.biome;
            // battle: any foe close by that knows you're there
            const p = G.p;
            let hunt = 0;
            for (const f of R.foes) if (f.aware && f.hp > 0 && Math.abs(f.x - p.x) + Math.abs(f.y - p.y) < 12) { hunt++; if (hunt > 1) break; }
            const target = hunt || fight ? 0 : 1;
            this.calm += (target - this.calm) * Math.min(1, dt * (target ? 0.4 : 2.5));
        } else this.calm += (1 - this.calm) * Math.min(1, dt);
        if (this.current !== 'victory') this.playMusic(want);
        else this.after = want;
        this.loopMusic();
        const f = 900 + (1 - this.calm) * 19000;
        this.filter.frequency.setTargetAtTime(f, this.ctx.currentTime, 0.1);
    }

    // ------------------------------------------------------------------ the game's events
    onEvents(G, events) {
        if (!this.ctx) return;
        for (const e of events) {
            switch (e.type) {
                case 'swing': this.play(e.i === 2 ? 'swing3' : 'swing', { rate: 0.95 + e.i * 0.06, vol: 0.7 }); break;
                case 'hit': if (e.el === 'burn') { this.play('fire', { vol: 0.15, rate: 1.7, gap: 0.2 }); break; } this.play(e.heavy || e.crit ? 'heavy' : 'hit', { rate: e.boss ? 0.8 : 0.9 + Math.random() * 0.2, vol: e.heavy ? 0.8 : 0.6 }); if (e.kind === 'beetle' || e.kind === 'gearmother') this.play('clank', { vol: 0.4 }); break;
                case 'phase': this.play('wisp', { vol: 0.3, rate: 1.6 }); break;
                case 'kill':
                    if (e.boss) break;
                    this.play({ slime: 'slime', goblin: 'goblin', slinger: 'goblin', beetle: 'gears', wisp: 'wisp', hexer: 'wisp' }[e.kind] || 'hit', { vol: 0.6, rate: e.big ? 0.8 : 1 });
                    break;
                case 'hurt': this.play('hurt', { vol: 0.8 }); break;
                case 'dash': this.play('dash', { vol: 0.6 }); break;
                case 'charge': this.tone({ freq: 300, to: 900, dur: 0.7, type: 'triangle', vol: 0.04 }); break;
                case 'leap': this.play('leap', { vol: 0.7 }); break;
                case 'land': this.play('heavy', { vol: 0.5, rate: 1.2 }); break;
                case 'fall': this.tone({ freq: 700, to: 120, dur: 0.6, type: 'triangle', vol: 0.1 }); break;
                case 'cast': this.play(e.el, { vol: e.big ? 0.9 : 0.6, rate: e.big ? 0.85 : 1 }); break;
                case 'burst': this.play('fire', { vol: 0.5, rate: 0.7 }); break;
                case 'zap': this.play('spark', { vol: 0.4, rate: 1.2 }); break;
                case 'nova': this.play('frost', { vol: 0.6, rate: 0.8 }); break;
                case 'pulse': this.play('fire', { vol: 0.7, rate: 0.6 }); break;
                case 'break': this.play('hit', { vol: 0.5, rate: 1.4 }); break;
                case 'chest': this.play('chest', { vol: 0.8 }); if (e.relic) this.play('loot', { vol: 0.6, delay: 0.25 }); break;
                case 'loot': this.play('loot', { vol: e.rarity === 'relic' ? 0.9 : e.rarity === 'enchanted' ? 0.6 : 0.35, rate: e.rarity === 'common' ? 1.2 : 1 }); break;
                case 'pickup': this.play(e.what === 'gold' ? 'coin' : 'pickup', { vol: 0.45, rate: 0.95 + Math.random() * 0.15, gap: 0.05 }); if (e.what === 'star') this.tone({ freq: 1760, to: 2640, dur: 0.2, type: 'sine', vol: 0.05 }); break;
                case 'drain': this.play('wisp', { vol: 0.4, rate: 0.7, gap: 0.2 }); break;
                case 'potion': this.play('potion', { vol: 0.7 }); break;
                case 'nomana': case 'nopotion': case 'bagfull': this.ui('no'); break;
                case 'heal': break;
                case 'levelup': this.play('levelup', { vol: 0.8 }); break;
                case 'questReady': this.play('chest', { vol: 0.6, rate: 1.2 }); this.tone({ freq: 880, to: 1320, dur: 0.25, type: 'triangle', vol: 0.12 }); break;
                case 'questDone': this.play('coin', { vol: 0.8 }); this.play('loot', { vol: 0.5, delay: 0.12 }); break;
                case 'post': this.play('beacon', { vol: 0.5, rate: 1.3 }); break;
                case 'tele': this.play('telegraph', { vol: 0.25, gap: 0.12 }); break;
                case 'alert': if (e.kind === 'goblin' || e.kind === 'slinger') this.play('goblin', { vol: 0.4, gap: 0.4, rate: 1.15 }); break;
                case 'slam': this.play('heavy', { vol: 1, rate: 0.7 }); break;
                case 'squish': this.play('slime', { vol: 0.6, rate: 0.8 }); break;
                case 'bonk': this.play('clank', { vol: e.boss ? 1 : 0.6, rate: e.boss ? 0.7 : 1 }); break;
                case 'shot': if (e.kind === 'gear') this.play('gears', { vol: 0.6 }); else if (e.kind === 'orb') this.play('wisp', { vol: 0.35, rate: 1.4, gap: 0.1 }); break;
                case 'rune': this.play('spark', { vol: 0.5, rate: 0.6 }); break;
                case 'roots': this.play('heavy', { vol: 0.7, rate: 0.8 }); break;
                case 'beam': this.play('spark', { vol: 0.7, rate: 0.5 }); break;
                case 'blink': this.play('wisp', { vol: 0.4, rate: 0.8 }); break;
                case 'seal': this.play('clank', { vol: 1, rate: 0.6 }); break;
                case 'boss': this.play('roar', { vol: 1, rate: e.phase ? 1.1 : 0.9 }); break;
                case 'bossDead': this.play('roar', { vol: 0.8, rate: 0.7 }); this.stinger('victory', G.run?.map.biome || 'hub'); break;
                case 'secondwind': this.play('levelup', { vol: 0.6, rate: 0.8 }); break;
                case 'depart': case 'descend': this.play('stairs', { vol: 0.7 }); break;
                case 'home': this.play('stairs', { vol: 0.6, rate: 1.2 }); break;
                case 'death': this.play('hurt', { vol: 1, rate: 0.6 }); this.tone({ freq: 400, to: 80, dur: 1.2, type: 'triangle', vol: 0.12 }); break;
                // Oakhaven
                case 'returnPotion': this.play('coin', { vol: 0.5 }); break;
                case 'buy': this.play('potion', { vol: 0.6 }); this.play('coin', { vol: 0.4 }); break;
                case 'stall': this.play('levelup', { vol: 0.6, rate: 0.9 }); this.play('anvil', { vol: 0.4, delay: 0.1 }); break;
                case 'bless': this.play('beacon', { vol: 0.6, rate: 1.2 }); break;
                case 'star': this.play('beacon', { vol: 0.6, rate: 1.6 }); this.tone({ freq: 1320, to: 1980, dur: 0.35, type: 'sine', vol: 0.06 }); break;
                case 'beacon': this.play('beacon', { vol: 1 }); break;
                case 'ending': this.stinger('victory', 'hub'); break;
                case 'learn': this.play('levelup', { vol: 0.5, rate: 1.2 }); break;
                case 'equip': this.play('pickup', { vol: 0.5, rate: 0.8 }); break;
                case 'salvage': this.play('anvil', { vol: 0.6, rate: 1.2 }); this.play('coin', { vol: 0.4, delay: 0.1 }); break;
                case 'upgrade': this.play('anvil', { vol: 0.8 }); break;
            }
        }
    }
}

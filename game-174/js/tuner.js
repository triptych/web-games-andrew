// The car radio's dial: which station is on, what the talk stations say next, and Ivy waiting on 104.1.
//
// The dial only matters on the road. Off the Lighthouse, Ivy can't get through: her lines are held, an alert note
// comes up ("Ivy is calling"), the dash light blinks, and a pager chime repeats now and then. Tune back (R, the
// radio chip, or a tap on the note) and she says what she had to say. Story lines wait as long as it takes; her
// passing remarks go stale after half a minute. CANTOR is not polite: he breaks in on every frequency.
// At a stop, or when the run ends, everything held is said.

import { STATIONS, CLIPS } from './stations.js';

const $ = (id) => document.getElementById(id);
const rnd = ([a, b]) => a + Math.random() * (b - a);
const now = () => performance.now() / 1000;
const BARK_STALE = 30;        // seconds a remark stays worth saying
const CALL_EVERY = 12;        // seconds between reminder chimes while she waits

export class Tuner {
    constructor({ audio, ui }) {
        this.audio = audio;
        this.ui = ui;
        this.i = 0;
        this.active = false;
        this.held = [];           // { id, bark, t }
        this.ptr = {};            // where each talk station is up to
        this.playing = null;
        this.nextAt = 0;
        this.callT = 0;
        $('tuner').addEventListener('click', (e) => { e.currentTarget.blur(); this.next(); });
        $('ivy-call').addEventListener('click', (e) => { e.currentTarget.blur(); this.toIvy(); });
        this.render();
    }

    get st() { return STATIONS[this.i]; }
    /** The dial is somewhere Ivy isn't. */
    get away() { return this.active && this.st.kind !== 'ivy'; }
    /** Ivy has something to say and can't. */
    get calling() { return this.away && this.held.length > 0; }

    /** On while driving; off at a stop, the title or the end (everything held is said then). */
    setActive(on) {
        if (on === this.active) return;
        this.active = on;
        if (on) this.enter(false);
        else {
            this.leave();
            this.audio.station(undefined);
            this.audio.radio(false);
            this.release();
        }
        this.render();
    }

    /** A new run starts on the Lighthouse. */
    reset() {
        this.leave();
        this.held.length = 0;
        this.i = 0;
        if (this.active) this.enter(false);
        this.render();
    }

    /** Up the dial; while Ivy is calling, straight to her. */
    next() {
        if (!this.active) return;
        if (this.calling) { this.toIvy(); return; }
        this.tune((this.i + 1) % STATIONS.length);
    }
    toIvy() { if (this.active) this.tune(0); }

    tune(i) {
        if (i === this.i) return;
        this.leave();
        this.i = i;
        this.audio.sfx('tune', { vol: 0.55, gap: 0, jitter: 0.1 });
        this.enter(true);
        if (this.st.kind === 'ivy') this.release();
        else for (const id of this.ui.takeBack()) this.hold(id, false);
        this.render();
    }

    enter(turned) {
        const st = this.st;
        this.audio.radio(st.kind !== 'ivy');
        this.audio.station(st.kind === 'ivy' ? undefined : st.kind === 'music' ? st.track : null);
        // a talk station starts talking soon after you find it; an ad waits its turn
        this.nextAt = now() + (st.kind === 'talk' ? (turned ? 0.9 : 2) : st.ads ? rnd([6, 14]) : 1e9);
    }

    leave() {
        if (this.playing) { this.playing = null; this.audio.stopClip(); this.ui.stationLine(null); }
    }

    /** A line of Ivy's that can't get through. */
    hold(id, bark) {
        const t = now();
        if (bark && this.held.some((h) => h.bark)) return;     // one remark waiting is enough
        if (!this.held.length) { this.callT = t; this.audio.sfx('call', { vol: 0.55, gap: 0 }); }
        this.held.push({ id, bark, t });
        this.render();
    }

    /** Say everything that is still worth saying. */
    release() {
        const t = now();
        const out = this.held.filter((h) => !h.bark || t - h.t < BARK_STALE);
        this.held.length = 0;
        this.render();
        for (const h of out) this.ui.radio(h.id, { force: true });
    }

    /** Ivy or CANTOR is on: whatever the station was saying stops. */
    interrupt() {
        if (!this.playing) return;
        this.leave();
        this.nextAt = now() + 3;
    }

    /** Every frame. running: on the road and not paused. */
    update(running) {
        const t = now();
        if (this.held.length) {
            const before = this.held.length;
            this.held = this.held.filter((h) => !h.bark || t - h.t < BARK_STALE);
            if (this.held.length !== before) this.render();
            if (this.calling && t - this.callT > CALL_EVERY) { this.callT = t; this.audio.sfx('call', { vol: 0.3, gap: 0 }); }
        }
        $('ivy-call').classList.toggle('blink', this.calling && Math.sin(t * 6) > 0);
        if (!this.active || !running || this.playing || this.ui.radioOn || t < this.nextAt) return;
        const st = this.st;
        let id;
        if (st.kind === 'talk') {
            const k = this.ptr[st.id] || 0;
            id = st.clips[k % st.clips.length];
            this.ptr[st.id] = k + 1;
        } else if (st.ads) id = st.ads[Math.floor(Math.random() * st.ads.length)];
        else return;
        this.say(st, id);
    }

    async say(st, id) {
        const tok = this.playing = { id };
        if (st.sting && (this.ptr[st.id] || 0) % 3 === 1) {
            this.audio.jingle('sting');
            await new Promise((r) => setTimeout(r, 900));
            if (this.playing !== tok) return;
        }
        this.ui.stationLine(st, CLIPS[id]);
        const dur = await this.audio.clip(id);
        if (this.playing !== tok) return;
        const hold = dur ? dur + 0.4 : 2 + CLIPS[id].length * 0.055;
        setTimeout(() => {
            if (this.playing !== tok) return;
            this.playing = null;
            this.ui.stationLine(null);
            this.nextAt = now() + rnd(st.ads ? st.adGap : st.gap);
            if (st.chime) this.audio.jingle('box');
        }, hold * 1000);
    }

    render() {
        const st = this.st;
        $('tuner-wrap').hidden = !this.active;
        $('tuner-freq').textContent = st.freq;
        $('tuner-name').textContent = st.name;
        $('tuner').title = `${st.freq} ${st.name} · ${st.tag} (R for the next station)`;
        $('tuner').setAttribute('aria-label', `Radio: ${st.freq} ${st.name}, ${st.tag}. Next station.`);
        $('tuner').classList.toggle('away', st.kind !== 'ivy');
        $('ivy-call').hidden = !this.calling;
    }
}

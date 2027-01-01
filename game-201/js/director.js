// Story Mode: the show runs itself. The bot that tests the game makes the choices, at a pace a person can follow, and
// lets go the moment somebody touches the screen. It takes over again after a few quiet seconds.

import { makeBot, botAct, choice } from './sim/bot.js';

const HANDS = 7;                       // quiet seconds before the show goes on by itself
const AT_ONCE = ['result', 'summary', 'scene', 'reveal', 'recruit', 'gala', 'daybook', 'star'];      // screens it knows how to turn the page of

export class Director {
    constructor({ ui, act, go }) {
        Object.assign(this, { ui, act, go }); this.bot = makeBot({ hold: true }); this.book = null; this.paused = false; this.wait = 1.5; this.hands = 0; this.n = 0; this.key = '';
        const touch = (e) => { if (!e.isTrusted || e.target?.closest?.('#story-pill')) return; this.hands = HANDS; };
        window.addEventListener('pointerdown', touch, { capture: true }); window.addEventListener('keydown', touch, { capture: true });
        document.getElementById('story-pill').addEventListener('click', () => { this.paused = !this.paused; this.hands = 0; this.wait = .4; ui.audio.ui(this.paused ? 'close' : 'open'); this.pill(); });
    }
    /** Is it playing right now? */
    running(G) { return !!G?.story && !this.paused && this.hands <= 0; }
    /** Called before each step of a battle or an open carnival, like the test bot. */
    play(G) { if ((G.phase === 'battle' || G.phase === 'open') && this.running(G) && this.n++ % 6 === 0) botAct(G, this.bot); }

    frame(G, dt) {
        this.hands = Math.max(0, this.hands - dt); this.pill(G);
        if (!this.running(G)) return;
        const ui = this.ui, top = ui.top(), key = `${G.phase} ${top} ${G.day} ${G.opened} ${ui.line ?? ''} ${!!G.draft}`;
        if (key !== this.key) { this.key = key; this.wait = this.pause(G, top); }
        if (top && !AT_ONCE.includes(top)) { this.wait = 1.5; return; }                    // a sheet somebody opened stays open
        this.wait -= dt; if (this.wait > 0) return;
        this.wait = 1;
        if (top !== 'recruit') ui.hintPick = null;
        if (top === 'scene') { if (ui.typing) this.wait = .3; else ui.nextLine(); }
        else if (top === 'star') { if (!G.job) { this.act({ t: 'job', id: G.cloth < 8 ? 'lift' : 'show' }); ui.refresh(true); this.wait = 1.6; } else ui.closeTop(); }
        else if (top === 'reveal' || top === 'summary' || top === 'daybook') ui.closeTop();
        else if (top === 'gala') { if (document.querySelector('#gala-in.end')) ui.closeTop(); }
        else if (top === 'result') { if (G.offer) { botAct(G, this.bot); ui.refresh(true); this.wait = 1.6; } else this.go('dusk'); }
        else if (top === 'recruit') { if (!G.draft) ui.closeTop(); else if (!ui.hintPick) { ui.hintPick = choice(G); ui.paint(); this.wait = 2; } else { ui.hintPick = null; botAct(G, this.bot); ui.refresh(true); } }
        else if (G.phase === 'day' || G.phase === 'night') {
            if (G.draft) { this.hired = true; ui.open('recruit'); return; }
            if (G.phase === 'night' && G.guest && !G.job && !G.opened) { ui.askedStar = G.day; ui.open('star'); return; }
            const from = G.phase + G.day;
            if (G.phase === 'night') this.evening(G); else botAct(G, this.bot);
            ui.refresh(true); this.wait = .85; if (!G.draft && from !== G.phase + G.day) this.wait = 1.2;
        }
    }
    /** Rehearsals, and every caller after the night's first, go on one page instead of one page each. */
    evening(G) {
        if (this.night !== G.day) { this.night = G.day; this.hired = false; this.book = { up: {}, calls: [] }; }
        const book = this.book;
        for (let i = 0; i < 80; i++) {
            const n = G.events.length, lv = Object.fromEntries(Object.entries(G.girls).map(([g, o]) => [g, o.lv])), end = botAct(G, this.bot) === 'dawn';
            if (end) {                                                     // the last thing before the sun comes up: what went on tonight, if it was more than one line
                const lines = Object.keys(book.up).length + book.calls.length; this.book = { up: {}, calls: [] };
                if (lines > 1) { this.ui.book(book); return; }
                this.act({ t: 'dawn' }); return;
            }
            const E = G.events.slice(n), up = E.find((e) => e.type === 'level' && e.trained), call = E.find((e) => ['joined', 'starup', 'copy', 'keepsake'].includes(e.type));
            if (up) { up.quiet = true; (book.up[up.girl] ??= [lv[up.girl], 0])[1] = up.lv; continue; }
            if (call && this.hired) { call.quiet = true; book.calls.push({ ...call }); continue; }
            if (G.draft) { if (this.hired) { for (const e of E) e.quiet = true; continue; } this.hired = true; this.ui.open('recruit'); }
            break;
        }
    }
    /** How long each page stays up. */
    pause(G, top) {
        if (top === 'scene') { const s = this.ui.scene, t = s?.lines[this.ui.line]?.[2] || ''; return 1.8 + t.length * .055; }
        return { result: 5, summary: 4.5, reveal: 3.8, recruit: G.draft ? 3 : 1, daybook: 4.6, star: 4, gala: 6 }[top] ?? (G.phase === 'day' ? 3 : G.opened ? 1.6 : 1.8);
    }
    pill(G = this.ui.G) {
        const el = document.getElementById('story-pill'), on = !!G?.story && !['title', 'trailer', 'gala'].includes(this.ui.top()), t = this.paused ? 'You are playing' : this.hands > 0 ? 'Over to you…' : 'Story Mode';
        if (el.hidden === on) el.hidden = !on;
        if (el.dataset.t !== t) { el.dataset.t = t; el.innerHTML = `<img class="i" src="art/ic/${this.paused || this.hands > 0 ? 'hand' : 'book'}.webp" alt=""><span>${t}</span><b>${this.paused ? 'Resume' : 'Take over'}</b>`; el.classList.toggle('off', this.paused); el.setAttribute('aria-label', this.paused ? 'Let Story Mode play' : 'Story Mode is playing. Take over'); }
    }
}

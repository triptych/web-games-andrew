// Story Mode: the show runs itself. The bot that tests the game makes the choices, at a pace a person can follow, and
// lets go the moment somebody touches the screen. It takes over again after a few quiet seconds.

import { makeBot, botAct } from './sim/bot.js';

const HANDS = 7;                       // quiet seconds before the show goes on by itself
const AT_ONCE = ['result', 'summary', 'scene', 'reveal', 'recruit', 'gala'];      // screens it knows how to turn the page of

export class Director {
    constructor({ ui, act, go }) {
        Object.assign(this, { ui, act, go }); this.bot = makeBot(); this.paused = false; this.wait = 1.5; this.hands = 0; this.n = 0; this.key = '';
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
        if (top === 'scene') { if (ui.typing) this.wait = .3; else ui.nextLine(); }
        else if (top === 'reveal' || top === 'summary') ui.closeTop();
        else if (top === 'gala') { if (document.querySelector('#gala-in.end')) ui.closeTop(); }
        else if (top === 'result') { if (G.offer) { botAct(G, this.bot); ui.refresh(true); this.wait = 1.6; } else this.go('dusk'); }
        else if (top === 'recruit') { if (G.draft) { botAct(G, this.bot); ui.refresh(true); } else ui.closeTop(); }
        else if (G.phase === 'day' || G.phase === 'night') {
            if (G.draft) { ui.open('recruit'); return; }
            const from = G.phase + G.day; botAct(G, this.bot); ui.refresh(true); this.wait = .85;
            if (G.draft) ui.open('recruit'); else if (from !== G.phase + G.day) this.wait = 1.2;
        }
    }
    /** How long each page stays up. */
    pause(G, top) {
        if (top === 'scene') { const s = this.ui.scene, t = s?.lines[this.ui.line]?.[2] || ''; return 1.8 + t.length * .055; }
        return { result: 5, summary: 4.5, reveal: 4.2, recruit: G.draft ? 4.5 : 1, gala: 6 }[top] ?? (G.phase === 'day' ? 3 : G.opened ? 1.6 : 1.8);
    }
    pill(G = this.ui.G) {
        const el = document.getElementById('story-pill'), on = !!G?.story && !['title', 'trailer', 'gala'].includes(this.ui.top()), t = this.paused ? 'You are playing' : this.hands > 0 ? 'Over to you…' : 'Story Mode';
        if (el.hidden === on) el.hidden = !on;
        if (el.dataset.t !== t) { el.dataset.t = t; el.innerHTML = `<img class="i" src="art/ic/${this.paused || this.hands > 0 ? 'hand' : 'book'}.webp" alt=""><span>${t}</span><b>${this.paused ? 'Resume' : 'Take over'}</b>`; el.classList.toggle('off', this.paused); el.setAttribute('aria-label', this.paused ? 'Let Story Mode play' : 'Story Mode is playing. Take over'); }
    }
}

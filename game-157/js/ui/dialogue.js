// The dialogue box: a painted portrait, a name plate, typewriter text and choices. It reads sceneView(G) and asks
// main.js to send { t: 'next' } or { t: 'choose', i } when the player continues.

import { SPEAKERS } from '../sim/data/scenes.js';
import { COMPANIONS } from '../sim/data/party.js';

const $ = (id) => document.getElementById(id);
const SPEED = { slow: 28, normal: 55, fast: 120, instant: 1e9 };   // characters per second

export class Dialogue {
    constructor({ audio, settings, send }) {
        this.audio = audio;
        this.settings = settings;
        this.send = send;
        this.el = $('dialogue');
        this.box = this.el.querySelector('.dlg-box');
        this.portrait = this.el.querySelector('.dlg-portrait');
        this.img = this.portrait.querySelector('img');
        this.name = this.el.querySelector('.dlg-name');
        this.text = this.el.querySelector('.dlg-text');
        this.choices = this.el.querySelector('.dlg-choices');
        this.next = this.el.querySelector('.dlg-next');
        this.key = null;           // identity of the line on show
        this.full = '';
        this.shown = 0;
        this.voiced = null;
        this.el.addEventListener('click', (e) => {
            if (e.target.closest('.dlg-choices') || e.target.closest('#btn-skip')) return;
            this.advance();
        });
        $('btn-skip').addEventListener('click', (e) => { e.stopPropagation(); this.skip = true; this.advance(); });
    }

    get open() { return !this.el.hidden; }
    get typing() { return this.shown < this.full.length; }

    hide() { if (!this.el.hidden) { this.el.hidden = true; this.audio.stopVoice(); } this.key = null; this.skip = false; }

    /** Show the current line of G's scene. `lineKey` changes whenever the sim moves to another line. */
    show(view, lineKey) {
        this.el.hidden = false;
        if (lineKey === this.key) return;
        this.key = lineKey;
        this.choices.innerHTML = '';
        if (view.choice) {
            this.skip = false;
            this.full = ''; this.shown = 0;
            this.text.textContent = '';
            this.next.hidden = true;
            view.choice.forEach((label, i) => {
                const b = document.createElement('button');
                b.className = 'opt';
                b.textContent = label;
                b.addEventListener('click', (e) => { e.stopPropagation(); this.audio.ui(); this.send({ t: 'choose', i }); });
                this.choices.appendChild(b);
            });
            this.choices.querySelector('button')?.focus({ preventScroll: true });
            return;
        }
        const who = view.who;
        const sp = SPEAKERS[who];
        const isNarr = who === 'narrator';
        this.name.textContent = isNarr ? '' : (sp?.name || COMPANIONS[who]?.short || who);
        this.name.style.color = sp?.color || '';
        this.portrait.classList.toggle('none', isNarr);
        if (!isNarr) {
            const src = `assets/art/portrait-${who}.webp`;
            if (!this.img.src.endsWith(src)) this.img.src = src;
            this.img.onerror = () => this.portrait.classList.add('none');
        }
        this.text.classList.toggle('narration', isNarr);
        this.full = view.text;
        this.shown = (SPEED[this.settings.text] || 55) >= 1e9 ? this.full.length : 0;
        this.text.textContent = this.full.slice(0, this.shown);
        this.next.hidden = this.typing;
        if (view.voice && this.voiced !== lineKey) { this.voiced = lineKey; this.audio.voice(view.voice); }
        if (this.skip) this.advance();
    }

    frame(dt) {
        if (this.el.hidden || !this.typing) return;
        this.shown = Math.min(this.full.length, this.shown + dt * (SPEED[this.settings.text] || 55));
        this.text.textContent = this.full.slice(0, Math.floor(this.shown));
        if (!this.typing) this.next.hidden = false;
    }

    /** Continue: finish the line if it is still typing, otherwise ask for the next one. */
    advance() {
        if (this.el.hidden || this.choices.children.length) { this.skip = false; return false; }
        if (this.typing && !this.skip) { this.shown = this.full.length; this.text.textContent = this.full; this.next.hidden = false; return true; }
        this.audio.stopVoice();
        this.send({ t: 'next' });
        return true;
    }
}

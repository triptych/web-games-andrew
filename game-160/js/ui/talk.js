// Conversations: a portrait, a name, lines that type themselves out, and choices.
// Lines: plain text is the speaker; '>' starts the apprentice's line; '*' starts narration.
import { portrait, esc } from './icons.js';

const $ = (id) => document.getElementById(id);

export class Talk {
    constructor(ui, audio) {
        this.ui = ui;
        this.audio = audio;
        this.queue = [];
        this.busy = false;
        this.typing = false;
        this.choosing = false;
        $('talk').addEventListener('click', (e) => {
            if (e.target.closest('button')) return;
            this.advance();
        });
    }

    /**
     * Play some lines. opts: { who: id, name, hearts (html), lines, choices: [{ text, primary }] }.
     * Resolves with the index of the chosen option (or -1 when there were none).
     */
    say(opts) {
        return new Promise((resolve) => {
            this.opts = opts;
            this.lines = opts.lines || [];
            this.i = -1;
            this.resolve = resolve;
            if (!this.ui.stack.includes('talk')) this.ui.openScreen('talk');
            // closing the conversation (Esc) ends whatever was waiting on it
            this.ui.onClose.talk = () => { clearInterval(this.timer); const r = this.resolve; this.resolve = null; r?.(-2); };
            if (opts.voice) this.audio.voice(opts.who, opts.voice);
            this.next();
        });
    }
    next() {
        this.i++;
        $('talk-choices').innerHTML = '';
        this.choosing = false;
        if (this.i >= this.lines.length) {
            if (this.opts.choices?.length) return this.showChoices();
            return this.finish(-1);
        }
        let line = this.lines[this.i];
        let who = this.opts.who, nm = this.opts.name, cls = '';
        if (line.startsWith('>')) { line = line.slice(1).trim(); who = 'apprentice'; nm = 'You'; cls = 'me'; }
        else if (line.startsWith('*')) { line = line.slice(1).trim(); who = null; nm = ''; cls = 'narr'; }
        const img = $('talk-portrait');
        if (who) { if (img.dataset.who !== who) { img.src = portrait(who); img.dataset.who = who; } img.hidden = false; }
        else { img.removeAttribute('src'); img.dataset.who = ''; }
        $('talk-name').textContent = nm;
        $('talk-hearts').innerHTML = cls ? '' : this.opts.hearts || '';
        const el = $('talk-text');
        el.className = cls;
        this.full = line;
        this.shown = 0;
        this.typing = true;
        $('talk-more').hidden = true;
        clearInterval(this.timer);
        el.textContent = '';
        this.timer = setInterval(() => {
            this.shown = Math.min(this.full.length, this.shown + 2);
            el.textContent = this.full.slice(0, this.shown);
            if (this.shown % 6 === 0 && cls !== 'narr') this.audio.blip(who);
            if (this.shown >= this.full.length) this.doneTyping();
        }, 22);
    }
    doneTyping() {
        clearInterval(this.timer);
        this.typing = false;
        $('talk-text').textContent = this.full;
        const last = this.i >= this.lines.length - 1;
        $('talk-more').hidden = false;
        $('talk-more').textContent = last && !this.opts.choices?.length ? '▼' : '▼';
        if (last && this.opts.choices?.length) this.showChoices();
    }
    showChoices() {
        this.choosing = true;
        $('talk-more').hidden = true;
        const box = $('talk-choices');
        box.innerHTML = this.opts.choices.map((c, k) => `<button class="btn${c.primary ? ' primary' : ''}" data-k="${k}"${c.disabled ? ' disabled' : ''}>${esc(c.text)}</button>`).join('');
        for (const b of box.querySelectorAll('button')) b.addEventListener('click', () => { this.audio.ui('click'); this.finish(+b.dataset.k); });
        this.ui.focusFirst('talk');
    }
    /** Space, Enter, a tap: finish the line, or go on. */
    advance() {
        if (this.choosing || !this.resolve) return;
        if (this.typing) { this.doneTyping(); return; }
        this.audio.ui('click');
        this.next();
    }
    finish(k) {
        clearInterval(this.timer);
        const r = this.resolve;
        this.resolve = null;
        this.choosing = false;
        r?.(k);
    }
    close() {
        clearInterval(this.timer);
        this.resolve = null;
        this.ui.closeScreen('talk');
    }
}

// Everything on the page that isn't the picture: the text, the tap buttons, the status line and the sheets.
import { MAX_SCORE, MAX_ENERGY } from './config.js';
import { W, val } from './sim/core.js';

const $ = (id) => document.getElementById(id);
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const RATE = { slow: 110, normal: 460, instant: Infinity };        // letters a second
const KEEP = 160;

export class UI {
    constructor({ settings, onCommand, onKey }) {
        this.settings = settings; this.send = onCommand; this.onKey = onKey;
        this.lines = []; this.queue = []; this.anchor = null; this.stack = []; this.pick = null; this.use = null; this.S = null; this.speaking = false;
        this.log = $('log');
        this.log.addEventListener('scroll', () => this.more());
        window.addEventListener('resize', () => requestAnimationFrame(() => this.fit()));
        for (const b of document.querySelectorAll('[data-close]')) b.addEventListener('click', () => this.close());
    }

    // ---------------------------------------------------------------- text
    clear() { $('card').hidden = true; $('toasts').textContent = ''; this.log.textContent = ''; this.lines = []; this.queue = []; this.anchor = null; }
    /** Starts the answer to one command: the page will show it from its first line. */
    page() { this.flush(); this.anchor = null; }
    print(text, kind = 'p', { quick = false } = {}) {
        this.lines.push([text, kind]); if (this.lines.length > KEEP) this.lines.shift();
        const p = el('p', 'k-' + kind), m = (kind === 'speech' || kind === 'phone' || kind === 'me') && /^([A-Z][A-Z .]+:) ?([\s\S]*)$/.exec(text);
        if (m) { p.append(el('b', '', m[1]), ' '); text = m[2]; }
        const shown = el('span', '', ''), rest = el('span', 'rest', text); p.append(shown, rest);
        this.log.append(p); while (this.log.childElementCount > KEEP) this.log.firstElementChild.remove();
        this.anchor ??= p;
        const job = { p, shown, rest, text, n: 0, kind };
        if (quick || this.rate() === Infinity) this.finish(job); else this.queue.push(job);
        return p;
    }
    rate() { return RATE[this.settings.speed] ?? RATE.normal; }
    finish(j) { j.shown.textContent = j.text; j.rest.remove(); }
    flush() { for (const j of this.queue) this.finish(j); this.queue = []; this.speaking = false; }
    idle() { return !this.queue.length; }
    update(dt) {
        let n = this.rate() * dt; const foot = this.log.scrollTop + this.log.clientHeight;
        while (n > 0 && this.queue.length) {
            const j = this.queue[0];
            if (j.p.offsetTop > foot) { this.flush(); break; }        // nobody watches letters appear below the edge of the screen
            const take = Math.min(n, j.text.length - j.n); j.n += take; n -= take;
            if (j.n >= j.text.length) { this.finish(j); this.queue.shift(); } else { const k = Math.floor(j.n); j.shown.textContent = j.text.slice(0, k); j.rest.textContent = j.text.slice(k); }
        }
        this.speaking = this.queue[0]?.kind === 'speech';
    }
    /** Scrolls so the newest answer can be read from its top; what doesn't fit waits behind MORE. */
    fit() {
        const l = this.log, a = this.anchor;
        l.scrollTop = Math.min(l.scrollHeight - l.clientHeight, a?.isConnected ? a.offsetTop - 2 : 1e9);
        this.more();
    }
    hasMore() { const l = this.log; return l.scrollHeight - l.clientHeight - l.scrollTop > 6; }
    more() { $('more').hidden = !this.hasMore(); }
    pageDown() { if (!this.hasMore()) return false; this.flush(); this.log.scrollTop += Math.max(40, this.log.clientHeight - $('more').offsetHeight - 26); this.more(); return true; }

    // ---------------------------------------------------------------- status line
    status(G) {
        $('b-name').textContent = val(W.rooms[G.room].name, G) ?? ''; $('b-score').textContent = `${G.score}/${MAX_SCORE}`;
        const e = $('b-energy'); e.hidden = G.ch < 4; e.textContent = '█'.repeat(G.energy) + '░'.repeat(MAX_ENERGY - G.energy); e.setAttribute('aria-label', `Energy ${G.energy} of ${MAX_ENERGY}`);
        const t = $('b-clock'); t.hidden = !G.timer; if (G.timer) t.textContent = `TIME ${Math.max(0, G.timer.n)}`;
        t.classList.toggle('low', !!G.timer && G.timer.n <= 3);
    }

    // ---------------------------------------------------------------- tap buttons
    btn(label, fn, cls = '') { const b = el('button', 'chip ' + cls, label); b.type = 'button'; b.addEventListener('click', () => { this.onKey?.(); fn(); }); return b; }
    group(name, list) { if (!list.length) return []; const g = el('div', 'grp'); g.setAttribute('role', 'group'); g.setAttribute('aria-label', name); g.append(el('span', 'lbl', name), ...list); return [g]; }
    /** s is what the sim suggests; end replaces it with one button. */
    chips(s) {
        this.S = s; const o = $('opts'), q = $('quick');
        o.textContent = ''; o.hidden = !s?.opts; o.classList.toggle('grid', !!s?.grid);
        if (s?.opts) { s.opts.forEach(([label, cmd, fn], i) => { const b = this.btn('', () => (fn ? fn() : this.send(cmd, label)), 'opt'); b.append(el('i', '', s.opts.length > 1 ? `${i + 1}` : '►'), el('span', '', label)); o.append(b); }); }
        q.textContent = ''; document.body.classList.toggle('choosing', !!s?.opts);
        if (!s || s.opts) { this.pick = this.use = null; return; }
        const T = (id) => s.things.find((t) => t.id === id);
        if (this.pick && !T(this.pick)) this.pick = this.use = null;
        const again = () => this.chips(this.S), run = (c) => { this.pick = this.use = null; this.send(c); };
        const back = this.btn('✕ back', () => { this.pick = this.use = null; again(); }, 'back');
        if (this.use) {
            const t = T(this.use);
            q.append(...this.group(`USE ${t.name} ON`, [...s.things.filter((x) => x.id !== t.id).map((x) => this.btn(x.name, () => run(`use ${t.name} on ${x.name}`), 'thing')), back])); return;
        }
        if (this.pick) {
            const t = T(this.pick), n = t.name, can = s.verbs.some((v) => v[1] === 'enchant');
            q.append(...this.group(n.toUpperCase(), [
                this.btn('examine', () => run(`examine ${n}`)),
                ...(t.person ? [this.btn('talk to', () => run(`talk to ${n}`))] : []),
                ...(t.get ? [this.btn('take', () => run(`take ${n}`))] : []),
                ...(!t.person || t.held ? [this.btn('use', () => run(`use ${n}`)), this.btn('use on…', () => { this.use = t.id; again(); })] : []),
                ...(can && !t.person ? [this.btn('enchant', () => run(`enchant ${n}`), 'magic')] : []), back])); return;
        }
        const things = (held) => s.things.filter((t) => t.held === held).map((t) => this.btn(t.name, () => { this.pick = t.id; again(); }, 'thing'));
        q.append(...this.group('GO', s.exits.map(([l, c]) => this.btn(l, () => run(c), 'exit'))), ...this.group('HERE', things(false)), ...this.group('DO', [...s.acts, ...s.more].map((c) => this.btn(c, () => run(c)))), ...this.group('CARRYING', things(true)));
    }

    // ---------------------------------------------------------------- picture title and small messages
    card(n, title) { const c = $('card'); c.textContent = ''; c.append(el('small', '', `CHAPTER ${n}`), el('span', '', title)); c.hidden = false; clearTimeout(this.cardT); this.cardT = setTimeout(() => { c.hidden = true; }, 2600); }
    toast(text) { const t = el('div', 'toast', text); $('toasts').append(t); while ($('toasts').childElementCount > 3) $('toasts').firstElementChild.remove(); setTimeout(() => t.remove(), 2200); window.A11Y?.announce?.(text); }

    // ---------------------------------------------------------------- sheets
    open(id) { const s = $(id); if (this.stack.includes(id)) return; this.last ??= document.activeElement; this.stack.push(id); s.hidden = false; s.style.zIndex = 100 + this.stack.length; s.querySelector('.mid')?.scrollTo(0, 0); (s.querySelector('button.primary:not([hidden])') ?? s.querySelector('button'))?.focus({ preventScroll: true }); }
    close() { const id = this.stack.pop(); if (!id) return false; $(id).hidden = true; if (!this.stack.length) { const l = this.last; this.last = null; if (l?.isConnected) l.focus?.({ preventScroll: true }); } return true; }
    closeAll() { while (this.close()); }
    top() { return this.stack[this.stack.length - 1]; }
}

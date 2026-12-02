// The DOM layer: turns the screens' lines into text, the soft keys into buttons, and picks the font size and column
// count that fit the window (about 40 columns on a phone, up to 80 on a desktop). It reads the game; it never changes it.

import { HGC } from './view/hgc.js';

const $ = (id) => document.getElementById(id);
const esc = (s) => s.replace(/[&<>"]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]));
const CLS = { h: 't-h', d: 't-d', r: 't-r', y: 't-y', c: 't-c', m: 't-m', o: 't-o' };

/** One line of tagged text as HTML. Tags may nest (a dim row holding a red bar); graphics tokens are dropped. */
export function textHTML(t) {
    let out = '', depth = 0;
    for (let i = 0; i < t.length; i++) {
        const ch = t[i];
        if (ch === '\u0001') { const k = t[++i]; out += CLS[k] ? `<span class="${CLS[k]}">` : '<span>'; depth++; }
        else if (ch === '\u0002') { if (depth > 0) { out += '</span>'; depth--; } }
        else if (ch === '\u0003') { const j = t.indexOf('\u0004', i); i = j < 0 ? t.length : j; }
        else out += esc(ch);
    }
    return out + '</span>'.repeat(depth);
}

export class UI {
    constructor() {
        this.screen = $('screen'); this.term = $('term'); this.keysEl = $('keys');
        this.W = 80; this.fs = 16; this.ratio = 0.6;
        this.lastHTML = ''; this.lastKeys = '';
        this.mode = 'ascii'; this.scale = 1; this.canvas = $('hgc'); this.hgc = new HGC(this.canvas); this.lastSig = ''; this.lastLines = [];
        this.coarse = !!window.matchMedia?.('(pointer: coarse)').matches;
    }

    // ------------------------------------------------------------------ size
    /** Visible viewport in px: the app is that tall, never 100vh. */
    fitViewport() {
        const vv = window.visualViewport;
        const h = Math.round(vv ? vv.height : innerHeight);
        document.documentElement.style.setProperty('--vh', h + 'px');
    }
    layout(sizePref = 0) {
        this.fitViewport();
        const m = $('measure');
        m.style.cssText = 'position:absolute;left:-9999px;top:0;font:inherit;font-family:\'Courier New\',Courier,\'Liberation Mono\',\'DejaVu Sans Mono\',monospace;font-size:100px;white-space:pre;visibility:hidden';
        const r = m.getBoundingClientRect().width / 40 / 100;
        if (r > 0.3 && r < 0.9) this.ratio = r;
        const cs = getComputedStyle(this.term);
        const availW = this.term.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight) - (this.term.offsetWidth - this.term.clientWidth);
        if (this.mode === 'hgc') {
            // Whole device pixels only: every canvas pixel becomes a k x k block of screen pixels, so edges stay sharp. A cell is
            // 9 css px wide at k=1 on a plain screen; pick the biggest k that keeps a wide layout (60 columns or more) and cells
            // no bigger than 18 css px, else the smallest k whose cells are still readable (8 css px or more).
            const dpr = window.devicePixelRatio || 1, dev = availW * dpr;
            let k = 0;
            for (let t = 1; t <= 8; t++) { const cell = (9 * t) / dpr; if (cell >= 8 && cell <= 18 && Math.floor(dev / (9 * t)) >= 60) k = t; }
            if (!k) { k = 1; while ((9 * k) / dpr < 8 && k < 8) k++; }
            const W = Math.max(34, Math.min(80, Math.floor(dev / (9 * k))));
            this.W = W; this.scale = k / dpr; this.lastSig = '';
            return W;
        }
        const ratio = this.ratio;
        let fs = availW / (80 * ratio), W;
        if (fs >= 15) { W = 80; fs = Math.min(fs, 17); }
        else { fs = 15; W = Math.floor(availW / (fs * ratio)); if (W < 38) { fs = Math.max(11.5, availW / (38 * ratio)); W = Math.floor(availW / (fs * ratio)); } }
        const mult = sizePref === 1 ? 1.12 : sizePref === 2 ? 0.9 : 1;
        fs *= mult;
        W = Math.floor(availW / (fs * ratio));
        W = Math.max(34, Math.min(80, W));
        this.W = W; this.fs = fs;
        this.screen.style.setProperty('--fs', fs.toFixed(2) + 'px');
        document.documentElement.style.setProperty('--fs', fs.toFixed(2) + 'px');
        return W;
    }

    // ------------------------------------------------------------------ text
    /** Render lines ({ t, sel?, act? } or strings). Returns true when the picture changed. */
    renderLines(lines, selIndex, opts = {}) {
        this.lastLines = lines;
        if (this.mode === 'hgc') this._drawHGC(lines, selIndex, opts);
        let html = '';
        for (const l of lines) {
            const o = typeof l === 'string' ? { t: l } : l;
            let cls = o.tall ? 'ln tall' : 'ln', attrs = '';
            if (o.sel != null) { cls += ' pick'; attrs += ` data-sel="${o.sel}"`; if (o.sel === selIndex) cls += ' on'; }
            if (o.act) { cls += ' act'; attrs += ` data-act="${esc(o.act)}"`; }
            const inner = o.parts ? o.parts.map((p) => (p.act ? `<span class="seg" data-act="${esc(p.act)}">${textHTML(p.t)}</span>` : textHTML(p.t))).join('') : textHTML(o.t || ' ');
            html += `<span class="${cls}"${attrs}>${inner}</span>`;
        }
        if (html === this.lastHTML) return false;
        this.lastHTML = html;
        this.screen.innerHTML = html;
        return true;
    }
    scrollTo(top) { this.term.scrollTop = top; }
    scrollToSelected() {
        if (this.mode === 'hgc') {
            const i = this.lastLines.findIndex((l) => typeof l !== 'string' && l.sel != null && l.sel === this._sel);
            if (i < 0) return;
            const y = this.hgc.yOf(i) * this.scale, t = this.term, hh = 44 * this.scale;
            if (y < t.scrollTop) t.scrollTop = y; else if (y + hh > t.scrollTop + t.clientHeight) t.scrollTop = y + hh - t.clientHeight;
            return;
        }
        const on = this.screen.querySelector('.ln.on'); on?.scrollIntoView({ block: 'nearest' });
    }

    // ------------------------------------------------------------------ the Hercules view
    _drawHGC(lines, sel, opts) {
        this._sel = sel;
        const sig = `${this.W}|${sel}|${opts.header ? 1 : 0}|${this.coarse ? 1 : 0}|${this.hgc.ready ? 1 : 0}|${JSON.stringify(lines)}`;
        if (sig === this.lastSig && !this.hgc.dirty) return;
        this.lastSig = sig;
        const { w, h } = this.hgc.draw(lines, { W: this.W, sel, header: !!opts.header, coarse: this.coarse });
        this.canvas.style.width = `${w * this.scale}px`;
        this.canvas.style.height = `${h * this.scale}px`;
    }
    setMode(mode) { if (mode !== this.mode) { this.mode = mode; this.lastSig = ''; this.lastHTML = ''; } }
    /** Client coordinates over the canvas to { row, seg }. */
    hit(x, y) { return this.hgc.hit(x, y); }

    // ------------------------------------------------------------------ keys
    renderKeys(keys) {
        keys = keys.filter((x) => !x.hidden);        // hidden keys are keyboard-only shortcuts
        const sig = keys.map((x) => `${x.k}|${x.label}|${x.act}|${x.primary ? 1 : 0}`).join(';');
        if (sig === this.lastKeys) return;
        this.lastKeys = sig;
        this.keysEl.innerHTML = keys.map((x, i) => {
            // every button shows its keyboard shortcut: [P] Party, [Esc] Back, [Enter] Pick, [<] Prev
            const label = esc(x.label), tag = esc(x.k);
            const inner = x.label === x.k ? `<b>[${tag}]</b>` : `<b>[${tag}]</b>${label}`;
            return `<button class="key${x.primary ? ' primary' : ''}" type="button" data-i="${i}" data-act="${esc(x.act)}">${inner}</button>`;
        }).join('');
    }

    // ------------------------------------------------------------------ text entry
    showEntry(label, value, okLabel) {
        const row = $('entry'), input = $('entry-input');
        if (row.hidden) { row.hidden = false; }
        $('entry-label').textContent = label;
        $('entry-ok').textContent = okLabel;
        if (document.activeElement !== input && value !== input.value) input.value = value;
    }
    focusEntry() { $('entry-input').focus({ preventScroll: true }); }
    hideEntry() { const row = $('entry'); if (!row.hidden) { row.hidden = true; $('entry-input').blur(); } }
    entryActive() { return !$('entry').hidden; }

    // ------------------------------------------------------------------ misc
    theme(settings, mode) {
        this.setMode(mode ?? (settings.display === 'hgc' ? 'hgc' : 'ascii'));
        document.body.className = `theme-${settings.theme}${settings.crt ? '' : ' no-crt'}${this.mode === 'hgc' ? ' hgc' : ''}`;
        const cs = getComputedStyle(document.body);
        this.hgc.setColors(cs.getPropertyValue('--fg'), cs.getPropertyValue('--bg'));
        document.querySelector('meta[name="theme-color"]')?.setAttribute('content', getComputedStyle(document.body).getPropertyValue('--bg').trim() || '#000');
    }
    status(text) { $('bar-status').textContent = text; }
    toast(text) {
        const el = document.createElement('div');
        el.className = 'toast';
        el.textContent = text;
        $('toasts').appendChild(el);
        setTimeout(() => el.remove(), 2800);
    }
}

// The workbench: lay your finds out on a board, turn them, size them, and finish the piece. Works with a finger,
// a mouse or the keyboard (Tab to the board, arrows move the chosen piece, [ ] turn it, - + size it, Delete).
// Nothing is spent until you press Finish: then main.js runs act(G, { type: 'craft', ... }).

import { BASES, ART } from './config.js';
import { FINDS, FIND_BY_ID } from './sim/data/finds.js';
import { canAffordBase, craftable } from './sim/game.js';
import { drawPiece, iconURL, icon } from './art.js';

const $ = (id) => document.getElementById(id);
const BW = 800, BH = 600;

export class Bench {
    constructor({ audio, onFinish }) {
        this.audio = audio;
        this.onFinish = onFinish;
        this.canvas = $('bench-board');
        this.canvas.width = BW; this.canvas.height = BH;
        this.ctx = this.canvas.getContext('2d');
        this.piece = { base: 'plank', parts: [], n: 1 };
        this.sel = -1;
        this.drag = null;
        this.G = null;

        this.canvas.addEventListener('pointerdown', (e) => this.down(e));
        this.canvas.addEventListener('pointermove', (e) => this.move(e));
        for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) this.canvas.addEventListener(ev, () => { this.drag = null; });
        this.canvas.addEventListener('keydown', (e) => this.key(e));
        $('bench-tools').addEventListener('click', (e) => {
            const b = e.target.closest('[data-tool]');
            if (!b || this.sel < 0) return;
            this.tool(b.dataset.tool);
        });
        $('bench-done').addEventListener('click', () => this.finish());
        $('bench-cancel').addEventListener('click', () => { this.piece.parts = []; this.sel = -1; this.audio.ui('close'); this.render(); });
    }

    open(G) {
        this.G = G;
        this.piece = { base: 'plank', parts: [], n: G.pieces.length + 1 };
        this.sel = -1;
        this.render();
    }

    /** What's left in the bag after the base and the parts already on the board. */
    left() {
        const G = this.G;
        const left = { ...G.bag };
        for (const [id, n] of Object.entries(BASES[this.piece.base].needs)) left[id] = (left[id] || 0) - n;
        for (const q of this.piece.parts) left[q.id] = (left[q.id] || 0) - 1;
        return left;
    }

    render() {
        const G = this.G;
        if (!G) return;
        // bases
        const bases = $('bench-bases');
        bases.innerHTML = '';
        for (const [k, b] of Object.entries(BASES)) {
            const btn = document.createElement('button');
            btn.setAttribute('role', 'radio');
            btn.setAttribute('aria-checked', this.piece.base === k ? 'true' : 'false');
            const needs = Object.entries(b.needs).map(([id, n]) => `${n} ${FIND_BY_ID[id].name.toLowerCase()}`).join(', ');
            btn.textContent = b.name;
            btn.title = needs ? `Uses ${needs}` : 'Always to hand';
            // a base must leave its materials free of the parts already placed
            const used = {};
            for (const q of this.piece.parts) used[q.id] = (used[q.id] || 0) + 1;
            btn.disabled = !canAffordBase(G, k) || Object.entries(b.needs).some(([id, n]) => (G.bag[id] || 0) - (used[id] || 0) < n);
            btn.addEventListener('click', () => { this.piece.base = k; this.audio.ui('click'); this.render(); });
            bases.appendChild(btn);
        }
        // the tray
        const left = this.left();
        const tray = $('bench-tray');
        tray.innerHTML = '';
        const ids = FINDS.filter((f) => craftable(f.id) && (G.bag[f.id] || 0) > 0).map((f) => f.id);
        if (!ids.length) tray.innerHTML = '<p class="dim">Nothing in the satchel yet. The beach will give you something tomorrow.</p>';
        for (const id of ids) {
            const b = document.createElement('button');
            b.setAttribute('aria-label', `Add ${FIND_BY_ID[id].name} (${Math.max(0, left[id] || 0)} left)`);
            b.innerHTML = `<img src="${iconURL(id)}" alt=""><span class="n">${Math.max(0, left[id] || 0)}</span>`;
            b.disabled = (left[id] || 0) <= 0 || this.piece.parts.length >= ART.maxParts;
            b.addEventListener('click', () => this.add(id));
            tray.appendChild(b);
        }
        for (const b of $('bench-tools').querySelectorAll('button')) b.disabled = this.sel < 0;
        $('bench-hint').textContent = this.piece.parts.length ? `${this.piece.parts.length} of ${ART.maxParts}. Drag to move.` : 'Tap something below to put it on.';
        $('bench-done').disabled = this.piece.parts.length < ART.minParts;
        this.draw();
    }

    draw() {
        const g = this.ctx;
        drawPiece(g, this.piece, BW, BH, () => this.draw());
        const q = this.piece.parts[this.sel];
        if (q) {
            const r = this.radius(q);
            g.save();
            g.strokeStyle = 'rgba(255, 255, 255, 0.9)';
            g.setLineDash([10, 8]);
            g.lineWidth = 3;
            g.beginPath(); g.arc(q.x * BW, q.y * BH, r * 1.05, 0, Math.PI * 2); g.stroke();
            g.restore();
        }
    }

    radius(q) { return Math.min(BW, BH) * 0.2 * q.s * (FIND_BY_ID[q.id].kind === 'flotsam' ? 1.35 : 1) * 0.45; }

    add(id) {
        if (this.piece.parts.length >= ART.maxParts) return;
        const n = this.piece.parts.length;
        // a little spiral out from the middle, so new things don't all stack
        const a = n * 2.4, d = 0.06 * Math.sqrt(n);
        this.piece.parts.push({ id, x: 0.5 + Math.cos(a) * d, y: 0.5 + Math.sin(a) * d * 1.2, r: ((n * 37) % 13 - 6) * 0.08, s: 1 });
        this.sel = this.piece.parts.length - 1;
        icon(id);
        this.audio.ui('place');
        this.render();
    }

    tool(t) {
        const q = this.piece.parts[this.sel];
        if (!q) return;
        if (t === 'rl') q.r -= 0.26;
        else if (t === 'rr') q.r += 0.26;
        else if (t === 'sm') q.s = Math.max(0.5, +(q.s - 0.15).toFixed(2));
        else if (t === 'lg') q.s = Math.min(1.8, +(q.s + 0.15).toFixed(2));
        else if (t === 'del') { this.piece.parts.splice(this.sel, 1); this.sel = Math.min(this.sel, this.piece.parts.length - 1); }
        this.audio.ui('click');
        this.render();
    }

    pos(e) {
        const r = this.canvas.getBoundingClientRect();
        return { x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height };
    }
    down(e) {
        e.preventDefault();
        const p = this.pos(e);
        let hit = -1;
        for (let i = this.piece.parts.length - 1; i >= 0; i--) {
            const q = this.piece.parts[i];
            if (Math.hypot((q.x - p.x) * BW, (q.y - p.y) * BH) < this.radius(q)) { hit = i; break; }
        }
        this.sel = hit;
        if (hit >= 0) {
            // bring it to the front
            const [q] = this.piece.parts.splice(hit, 1);
            this.piece.parts.push(q);
            this.sel = this.piece.parts.length - 1;
            this.drag = { id: e.pointerId, dx: q.x - p.x, dy: q.y - p.y };
            try { this.canvas.setPointerCapture(e.pointerId); } catch { /* synthetic */ }
        }
        this.render();
    }
    move(e) {
        if (!this.drag || e.pointerId !== this.drag.id) return;
        const q = this.piece.parts[this.sel];
        if (!q) return;
        const p = this.pos(e);
        q.x = Math.min(1, Math.max(0, p.x + this.drag.dx));
        q.y = Math.min(1, Math.max(0, p.y + this.drag.dy));
        this.draw();
    }
    key(e) {
        const q = this.piece.parts[this.sel];
        if (e.code === 'Tab') return;
        if (!q) {
            if (this.piece.parts.length && (e.code.startsWith('Arrow'))) { this.sel = this.piece.parts.length - 1; this.render(); e.preventDefault(); }
            return;
        }
        const step = 0.02;
        const map = { ArrowLeft: () => (q.x = Math.max(0, q.x - step)), ArrowRight: () => (q.x = Math.min(1, q.x + step)),
            ArrowUp: () => (q.y = Math.max(0, q.y - step)), ArrowDown: () => (q.y = Math.min(1, q.y + step)),
            BracketLeft: () => this.tool('rl'), BracketRight: () => this.tool('rr'), Minus: () => this.tool('sm'), Equal: () => this.tool('lg'),
            Delete: () => this.tool('del'), Backspace: () => this.tool('del'),
            KeyN: () => { this.sel = (this.sel + 1) % this.piece.parts.length; this.render(); } };
        if (map[e.code]) { map[e.code](); e.preventDefault(); e.stopPropagation(); this.draw(); }
    }

    finish() {
        if (this.piece.parts.length < ART.minParts) return;
        const parts = this.piece.parts.map((q) => ({ ...q }));
        this.onFinish(this.piece.base, parts);
    }
}

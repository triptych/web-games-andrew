// Draws the four mini-games on one canvas and turns pointers and keys into their inputs. It reads G.mg and never
// changes it: every input goes out through send({ t: 'mg', a }).

import { MG, SKILL } from '../config.js';
import { DIRS } from '../sim/minigames.js';

const TAU = Math.PI * 2;
const LANES = ['#ff9d5c', '#b7a6ff', '#4fd6c8', '#ff8aa6'];
const KEYS = { charm: { KeyD: 0, KeyF: 1, KeyJ: 2, KeyK: 3, ArrowLeft: 0, ArrowDown: 1, ArrowUp: 2, ArrowRight: 3 } };
const ARROWS = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0], KeyW: [0, -1], KeyS: [0, 1], KeyA: [-1, 0], KeyD: [1, 0] };

export class Mini {
    constructor(canvas, send) {
        this.c = canvas; this.g = canvas.getContext('2d'); this.send = send;
        this.cur = null; this.drag = null; this.pressed = [0, 0, 0, 0]; this.fx = []; this.t = 0; this.spin = {}; this.keys = false;
        this.hasKeys = !!window.matchMedia?.('(hover: hover)').matches;
        canvas.addEventListener('pointerdown', (e) => { e.preventDefault(); this.keys = false; this.down(e); });
        canvas.addEventListener('pointermove', (e) => this.move(e));
        for (const ev of ['pointerup', 'pointercancel']) window.addEventListener(ev, (e) => this.up(e));
        canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    }
    begin(G) { this.G = G; this.mg = G.mg; this.fx = []; this.spin = {}; this.drag = null; this.pressed = [0, 0, 0, 0]; const n = G.mg.size || G.mg.n || 1; this.cur = Math.floor(n / 2) * n + Math.floor(n / 2); }
    get live() { return this.mg && !this.mg.done; }
    go(a) { return this.send({ t: 'mg', a }); }

    // ------------------------------------------------------------ input
    at(e) { const r = this.c.getBoundingClientRect(); return [(e.clientX - r.left) * this.w / r.width, (e.clientY - r.top) * this.h / r.height]; }
    down(e) {
        if (!this.live) return;
        const [x, y] = this.at(e), k = this.mg.game;
        if (k === 'charm') { const l = Math.floor((x - this.bx) / this.lw); if (l >= 0 && l < 4) { this.pressed[l] = 1; this.go(l); } }
        else if (k === 'brew') { this.drag = e.pointerId; this.go('down'); }
        else if (k === 'runes') { this.drag = e.pointerId; this.touchDot(x, y, 0.5); }
        else { const i = this.cell(x, y); if (i >= 0) { this.cur = i; this.turn(i); } }
    }
    move(e) { if (this.live && this.mg.game === 'runes' && this.drag === e.pointerId) this.touchDot(...this.at(e), 0.34); }
    up(e) { if (this.drag !== e.pointerId) return; this.drag = null; if (this.live && this.mg.game === 'brew') this.go('up'); }
    touchDot(x, y, reach) {
        const n = this.mg.size;
        for (let i = 0; i < n * n; i++) {
            const [px, py] = this.dot(i);
            if (Math.hypot(px - x, py - y) < this.cs * reach) { if (this.lastDot !== i) { this.lastDot = i; this.go(i); } return; }
        }
        this.lastDot = -1;
    }
    turn(i) { if (this.go(i)) this.spin[i] = 1; }
    /** Returns true if the key was used. */
    key(code, isDown, repeat) {
        if (!this.live) return false;
        const k = this.mg.game, act = code === 'Space' || code === 'Enter' || code === 'KeyZ';
        if (k === 'charm') { const l = KEYS.charm[code]; if (l === undefined) return false; if (isDown && !repeat) { this.pressed[l] = 1; this.go(l); } return true; }
        if (k === 'brew') { if (!act) return false; if (!repeat) this.go(isDown ? 'down' : 'up'); return true; }
        if (!isDown) return act;
        const d = ARROWS[code], n = this.mg.size || this.mg.n;
        if (d) { this.keys = true; const x = Math.max(0, Math.min(n - 1, this.cur % n + d[0])), y = Math.max(0, Math.min(n - 1, Math.floor(this.cur / n) + d[1])); this.cur = y * n + x; return true; }
        if (act) { this.keys = true; if (!repeat) { if (k === 'ward') this.turn(this.cur); else this.go(this.cur); } return true; }
        return false;
    }
    onEvents(ev) {
        const mg = this.mg;
        if (!mg || !this.w) return;
        for (const e of ev) {
            if (e.type === 'note') this.burst(this.bx + (e.lane + 0.5) * this.lw, this.lineY, LANES[e.lane], e.q === 2 ? 14 : 7);
            else if (e.type === 'dot') this.burst(...this.dot(mg.glyphs[mg.i][Math.max(0, e.n - 1)]), '#d9ceff', 8);
            else if (e.type === 'poured' && e.mark > 0.6) this.burst(this.w / 2, this.h * 0.45, '#ffe2a8', 16);
            else if (e.type === 'turn' && e.lit > 0) for (const c of mg.lit) this.burst(...this.mid(c), '#ffd58a', 5);
        }
    }
    burst(x, y, col, n) { for (let i = 0; i < n; i++) { const a = (i / n) * TAU + this.t, v = 60 + (i * 37) % 90; this.fx.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 30, life: 0.7, col }); } }

    // ------------------------------------------------------------ drawing
    fit() {
        const r = this.c.parentElement.getBoundingClientRect(), d = Math.min(devicePixelRatio || 1, 2);
        const w = Math.max(50, Math.round(r.width)), h = Math.max(50, Math.round(r.height));
        if (w !== this.w || h !== this.h || d !== this.d) { this.w = w; this.h = h; this.d = d; this.c.width = w * d; this.c.height = h * d; this.c.style.width = w + 'px'; this.c.style.height = h + 'px'; }
    }
    draw(dt) {
        const mg = this.mg, g = this.g;
        if (!mg) return;
        this.fit(); this.t += dt;
        g.setTransform(this.d, 0, 0, this.d, 0, 0); g.clearRect(0, 0, this.w, this.h);
        g.lineCap = g.lineJoin = 'round'; g.textAlign = 'center'; g.textBaseline = 'middle';
        this['draw_' + mg.game](g, mg, dt);
        for (const p of this.fx) { p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 160 * dt; g.globalAlpha = Math.max(0, p.life / 0.7); g.fillStyle = p.col; g.beginPath(); g.arc(p.x, p.y, 3.2, 0, TAU); g.fill(); }
        g.globalAlpha = 1; this.fx = this.fx.filter((p) => p.life > 0);
    }
    glow(col, b) { this.g.shadowColor = col; this.g.shadowBlur = b * this.d; }
    label(t, x, y, size = 15, col = '#e9e4ff') { const g = this.g; g.font = `700 ${size}px Nunito, system-ui, sans-serif`; g.fillStyle = col; g.fillText(t, x, y); }
    pips(n, marks, y) {
        const g = this.g;
        for (let i = 0; i < n; i++) { const m = marks[i], x = this.w / 2 + (i - (n - 1) / 2) * 24; g.beginPath(); g.arc(x, y, 7, 0, TAU); g.fillStyle = m === undefined ? 'rgba(255,255,255,.14)' : m > 0.85 ? '#ffd58a' : m > 0.5 ? '#b7a6ff' : '#6b5f8f'; g.fill(); }
    }
    square(n, top = 34) { const s = Math.min(this.w - 20, this.h - top - 14); this.cs = s / n; this.ox = (this.w - s) / 2; this.oy = top + (this.h - top - 14 - s) / 2; }
    dot(i) { const n = this.mg.size; return [this.ox + (i % n + 0.5) * this.cs, this.oy + (Math.floor(i / n) + 0.5) * this.cs]; }
    mid(i) { const n = this.mg.n; return [this.ox + (i % n + 0.5) * this.cs, this.oy + (Math.floor(i / n) + 0.5) * this.cs]; }
    cell(x, y) { const n = this.mg.n, a = Math.floor((x - this.ox) / this.cs), b = Math.floor((y - this.oy) / this.cs); return a >= 0 && b >= 0 && a < n && b < n ? b * n + a : -1; }

    draw_runes(g, mg) {
        this.square(mg.size); this.pips(mg.glyphs.length, mg.marks, 16);
        const path = mg.glyphs[mg.i], show = mg.phase === 'show', total = MG.runes.show[mg.level] * mg.ease;
        const upto = show ? Math.min(path.length - 1, (1 - mg.pt / total) * (path.length - 1) * 1.45) : mg.phase === 'draw' ? Math.max(0, mg.pos - 1) : path.length - 1;
        const col = mg.phase === 'rest' && mg.pos < path.length ? '#ff8aa6' : show ? '#ffd58a' : '#b7a6ff';
        if (show || mg.pos > 0 || mg.phase === 'rest') {
            g.beginPath();
            const p0 = this.dot(path[0]); g.moveTo(...p0);
            for (let k = 1; k <= Math.ceil(upto); k++) { const a = this.dot(path[k - 1]), b = this.dot(path[k]), f = Math.min(1, upto - k + 1); g.lineTo(a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f); }
            this.glow(col, 16); g.strokeStyle = col; g.lineWidth = Math.max(6, this.cs * 0.09); g.stroke(); this.glow('transparent', 0);
        }
        for (let i = 0; i < mg.size ** 2; i++) {
            const [x, y] = this.dot(i), k = path.indexOf(i), on = show ? k >= 0 && k <= upto : k >= 0 && k < mg.pos, first = show && k === 0;
            g.beginPath(); g.arc(x, y, this.cs * (on ? 0.15 : 0.1), 0, TAU);
            g.fillStyle = mg.wrong === i ? '#ff6f8f' : on ? col : 'rgba(217,206,255,.4)'; g.fill();
            if (first) { g.beginPath(); g.arc(x, y, this.cs * 0.25, 0, TAU); g.strokeStyle = '#ffd58a'; g.lineWidth = 3; g.stroke(); }
            if (this.keys && !show && this.cur === i) { g.beginPath(); g.arc(x, y, this.cs * 0.3, 0, TAU); g.strokeStyle = '#fff'; g.lineWidth = 3; g.stroke(); }
        }
    }

    draw_brew(g, mg) {
        const P = mg.pours[mg.i], w = Math.min(this.w * 0.42, 190), h = Math.min(this.h - 150, 330), x = (this.w - w) / 2, y = this.h - h - 26;
        this.pips(mg.pours.length, mg.marks, 16);
        this.label(P.name, this.w / 2, 42, 20, '#ffe2a8');
        const at = (f) => y + h - f * h * 0.92;
        // the bottle, tipping as you hold
        this.tip = (this.tip || 0) + ((mg.held ? 1 : 0) - (this.tip || 0)) * 0.25;
        const mx = x + w * 0.62, my = Math.max(84, y - 22);
        g.save(); g.translate(mx + 34 * (1 - this.tip), my - 8 * (1 - this.tip)); g.rotate(0.35 + this.tip * 1.5); g.translate(0, -62); g.scale(1, -1); g.translate(0, -38);
        g.fillStyle = P.col; g.strokeStyle = '#efe9ff'; g.lineWidth = 3; g.beginPath(); g.roundRect(-17, -4, 34, 54, 10); g.fill(); g.stroke(); g.beginPath(); g.roundRect(-8, -24, 16, 22, 4); g.fillStyle = 'rgba(239,233,255,.25)'; g.fill(); g.stroke(); g.restore();
        if (mg.held) { g.strokeStyle = P.col; g.lineWidth = 5 + P.flow * 9; g.beginPath(); g.moveTo(mx - 2, my + 2); g.quadraticCurveTo(x + w * 0.52, my + 12, x + w * 0.5, at(Math.min(1, mg.fill))); g.stroke(); }
        // the glass
        g.save(); g.beginPath(); g.roundRect(x, y, w, h, [6, 6, 34, 34]); g.fillStyle = 'rgba(20,16,44,.55)'; g.fill(); g.clip();
        const top = at(mg.fill), wave = mg.held ? 5 : 2;
        g.beginPath(); g.moveTo(x, y + h); for (let i = 0; i <= 16; i++) g.lineTo(x + w * i / 16, top + Math.sin(i * 0.9 + this.t * 7) * wave); g.lineTo(x + w, y + h); g.closePath(); g.fillStyle = P.col; g.globalAlpha = 0.85; g.fill(); g.globalAlpha = 1;
        const b = mg.band, t0 = at(P.target + b / 2), t1 = at(P.target - b / 2);
        g.fillStyle = 'rgba(255,226,168,.3)'; g.fillRect(x, t0, w, t1 - t0); g.strokeStyle = '#ffe2a8'; g.lineWidth = 2; g.setLineDash([8, 6]); g.beginPath(); g.moveTo(x, t0); g.lineTo(x + w, t0); g.moveTo(x, t1); g.lineTo(x + w, t1); g.stroke(); g.setLineDash([]);
        g.beginPath(); g.moveTo(x, at(P.target)); g.lineTo(x + w, at(P.target)); g.lineWidth = 3; g.stroke(); g.restore();
        g.strokeStyle = '#efe9ff'; g.lineWidth = 4; g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + h - 34); g.arcTo(x, y + h, x + 34, y + h, 34); g.lineTo(x + w - 34, y + h); g.arcTo(x + w, y + h, x + w, y + h - 34, 34); g.lineTo(x + w, y); g.stroke();
        if (mg.phase === 'rest') { const m = mg.marks[mg.marks.length - 1]; this.glow('#000', 6); this.label(m > 0.93 ? 'Perfect!' : m > 0.6 ? 'Good' : mg.fill > P.target ? 'Too much' : 'Too little', this.w / 2, y + h / 2, 28, m > 0.6 ? '#fff3d6' : '#ffc2d0'); this.glow('transparent', 0); }
        else if (!mg.held) { g.strokeStyle = 'rgba(255,255,255,.18)'; g.lineWidth = 6; const cx = x - 40; g.beginPath(); g.arc(cx, y + 30, 18, 0, TAU); g.stroke(); g.strokeStyle = '#ffb067'; g.beginPath(); g.arc(cx, y + 30, 18, -TAU / 4, -TAU / 4 + TAU * Math.max(0, mg.left / (MG.brew.time * mg.ease))); g.stroke(); }
    }

    draw_charm(g, mg, dt) {
        this.lw = Math.min(110, (this.w - 16) / 4); this.bx = (this.w - this.lw * 4) / 2; this.lineY = this.h - 74;
        const speed = (this.lineY - 10) / MG.charm.fall;
        for (let l = 0; l < 4; l++) {
            this.pressed[l] = Math.max(0, this.pressed[l] - dt * 6);
            const x = this.bx + (l + 0.5) * this.lw;
            g.fillStyle = `rgba(255,255,255,${l % 2 ? 0.03 : 0.06})`; g.fillRect(this.bx + l * this.lw, 0, this.lw, this.h);
            g.strokeStyle = LANES[l]; g.globalAlpha = 0.4 + this.pressed[l] * 0.6; g.lineWidth = 2 + this.pressed[l] * 3; g.beginPath(); g.moveTo(x + Math.sin(this.t * 60) * this.pressed[l] * 3, 0); g.lineTo(x, this.h); g.stroke(); g.globalAlpha = 1;
            g.beginPath(); g.arc(x, this.lineY, this.lw * 0.3, 0, TAU); g.fillStyle = 'rgba(14,10,34,.8)'; g.fill(); g.lineWidth = 4; g.strokeStyle = LANES[l]; g.stroke();
            if (this.pressed[l]) { g.globalAlpha = this.pressed[l] * 0.5; g.fillStyle = LANES[l]; g.fill(); g.globalAlpha = 1; }
            if (this.hasKeys) this.label('DFJK'[l], x, this.lineY, 17, '#efe9ff');
        }
        for (const n of mg.notes) {
            const y = this.lineY - (n.t - mg.t) * speed;
            if (n.hit > 0 || y < -30 || y > this.h + 30) continue;
            const x = this.bx + (n.lane + 0.5) * this.lw, r = this.lw * 0.23;
            g.globalAlpha = n.hit < 0 ? 0.25 : 1; this.glow(LANES[n.lane], 12); g.fillStyle = LANES[n.lane]; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); this.glow('transparent', 0);
            g.fillStyle = 'rgba(255,255,255,.75)'; g.beginPath(); g.arc(x - r * 0.28, y - r * 0.3, r * 0.3, 0, TAU); g.fill(); g.globalAlpha = 1;
        }
        const L = mg.last;
        if (L && mg.t - L.t < 0.5 && L.q >= 0) { g.globalAlpha = 1 - (mg.t - L.t) * 2; this.label(L.q === 2 ? 'Perfect' : L.q === 1 ? 'Good' : 'Oh!', this.bx + (L.lane + 0.5) * this.lw, this.lineY - 52, 16, L.q ? '#fff3d6' : '#ffb3c4'); g.globalAlpha = 1; }
        if (mg.combo > 2) this.label(`${mg.combo} in a row`, this.w / 2, 24, 17, '#ffe2a8');
        const lead = 2 - mg.t; if (lead > 0) this.label(lead > 1.3 ? 'Ready…' : 'Listen…', this.w / 2, this.h * 0.35, 28, '#fff3d6');
        g.fillStyle = 'rgba(255,255,255,.12)'; g.fillRect(this.bx, 0, this.lw * 4, 4); g.fillStyle = '#ffd58a'; g.fillRect(this.bx, 0, this.lw * 4 * Math.min(1, mg.t / mg.end), 4);
    }

    draw_ward(g, mg, dt) {
        this.square(mg.n);
        const f = mg.left / mg.total, on = new Set(mg.on), bw = this.cs * mg.n;
        g.fillStyle = 'rgba(255,255,255,.12)'; g.beginPath(); g.roundRect(this.ox, 12, bw, 8, 4); g.fill(); g.fillStyle = f > 0.3 ? '#ffd58a' : '#ff8aa6'; g.beginPath(); g.roundRect(this.ox, 12, Math.max(8, bw * f), 8, 4); g.fill();
        for (let pass = 0; pass < 2; pass++) for (let i = 0; i < mg.n ** 2; i++) {
            const [x, y] = this.mid(i), s = this.cs, lit = on.has(i);
            if (!pass) { g.fillStyle = lit ? 'rgba(255,213,138,.13)' : 'rgba(185,175,255,.08)'; g.beginPath(); g.roundRect(x - s / 2 + 2, y - s / 2 + 2, s - 4, s - 4, 9); g.fill(); if (this.keys && this.cur === i) { g.strokeStyle = '#fff'; g.lineWidth = 3; g.stroke(); } continue; }
            this.spin[i] = Math.max(0, (this.spin[i] || 0) - dt * 7);
            g.save(); g.translate(x, y); g.rotate(-this.spin[i] * TAU / 4);
            g.strokeStyle = lit ? '#ffd58a' : '#746aa6'; g.lineWidth = s * 0.15; if (lit) this.glow('#ffb84d', 10);
            g.beginPath(); DIRS.forEach(([dx, dy], k) => { if (mg.cells[i] & (1 << k)) { g.moveTo(0, 0); g.lineTo(dx * s * 0.47, dy * s * 0.47); } }); g.stroke(); g.restore(); this.glow('transparent', 0);
            if (i === mg.src) { this.glow('#fff3d6', 18); g.fillStyle = '#fff3d6'; g.beginPath(); g.arc(x, y, s * 0.25, 0, TAU); g.fill(); this.glow('transparent', 0); g.fillStyle = '#d9cfae'; g.beginPath(); g.arc(x + s * 0.07, y - s * 0.05, s * 0.05, 0, TAU); g.arc(x - s * 0.08, y + s * 0.07, s * 0.035, 0, TAU); g.fill(); }
            else if (mg.candles.includes(i)) {
                g.fillStyle = '#241a4a'; g.beginPath(); g.arc(x, y, s * 0.29, 0, TAU); g.fill(); g.fillStyle = lit ? '#ff8aa6' : '#a898cf'; g.beginPath(); g.roundRect(x - s * 0.085, y - s * 0.03, s * 0.17, s * 0.23, 3); g.fill();
                if (lit) { this.glow('#ffb84d', 16); g.fillStyle = '#ffd58a'; const fl = Math.sin(this.t * 9 + i) * s * 0.015; g.beginPath(); g.moveTo(x + fl, y - s * 0.24); g.quadraticCurveTo(x + s * 0.1, y - s * 0.08, x, y - s * 0.045); g.quadraticCurveTo(x - s * 0.1, y - s * 0.08, x + fl, y - s * 0.24); g.fill(); this.glow('transparent', 0); }
            }
        }
    }
}
export const skillColor = (s) => SKILL[s].color;

// The receiver's dial, the oscilloscope and the cassette window. Each reads G and draws; none changes it.

import { BAND, TAPE } from '../config.js';
import { chartFor } from '../sim/game.js';
import { fit, PENCIL_FONT, MONO_FONT } from './fit.js';

export const DIAL_SPAN = 40;   // kHz across the magnified strip

/** The slide-rule dial: a magnified strip around the needle, Walt's pencil marks, the whole band below. */
export class Dial {
    constructor(canvas) { this.canvas = canvas; this.glow = 0; }

    /** Geometry the UI needs to turn drags into kHz. */
    layout() {
        const w = this.canvas.clientWidth, h = this.canvas.clientHeight;
        const meter = Math.min(76, w * 0.2);
        const stripH = Math.round(h * 0.64);
        return { w, h, meter, stripX: meter, stripW: w - meter, stripH, pxPerKHz: (w - meter) / DIAL_SPAN };
    }

    frame(G, dt, time) {
        const f = fit(this.canvas);
        if (!f) return;
        const { ctx, w, h } = f;
        const L = this.layout();
        const lock = G.lock;
        this.glow += ((lock.id ? Math.min(1, lock.S * 1.4) : 0.1) - this.glow) * Math.min(1, dt * 6);
        ctx.clearRect(0, 0, w, h);

        // S-meter: an arc with a needle, lit from behind
        const m = L.meter;
        ctx.fillStyle = '#e9d7a8'; ctx.fillRect(2, 2, m - 6, h - 4);
        ctx.fillStyle = `rgba(255, 170, 60, ${0.15 + this.glow * 0.35})`; ctx.fillRect(2, 2, m - 6, h - 4);
        const cx = (m - 4) / 2, cy = h - 8, r = Math.min(m * 0.42, h * 0.62);
        ctx.strokeStyle = '#4b3a22'; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.arc(cx, cy, r, Math.PI * 1.15, Math.PI * 1.85); ctx.stroke();
        ctx.fillStyle = '#4b3a22'; ctx.font = `9px ${MONO_FONT}`; ctx.textAlign = 'center';
        ctx.fillText('S', cx, cy - r * 0.35);
        for (let i = 0; i <= 9; i++) {
            const a = Math.PI * (1.15 + 0.7 * (i / 9));
            ctx.beginPath(); ctx.moveTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r); ctx.lineTo(cx + Math.cos(a) * (r - (i % 3 ? 3 : 6)), cy + Math.sin(a) * (r - (i % 3 ? 3 : 6))); ctx.stroke();
        }
        const sv = Math.min(1, Math.sqrt(Math.max(0, lock.S)) * 1.05 + (G.crash > 0 ? 0.3 : 0) + Math.sin(time * 37) * 0.01);
        const na = Math.PI * (1.15 + 0.7 * sv);
        ctx.strokeStyle = '#b3200f'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(na) * (r + 2), cy + Math.sin(na) * (r + 2)); ctx.stroke();

        // magnified strip
        const sx = L.stripX, sw = L.stripW, sh = L.stripH, ppk = L.pxPerKHz;
        const back = ctx.createLinearGradient(0, 0, 0, sh);
        back.addColorStop(0, '#2a1606'); back.addColorStop(0.5, `rgba(${120 + this.glow * 90}, ${70 + this.glow * 50}, 20, 1)`); back.addColorStop(1, '#2a1606');
        ctx.fillStyle = back; ctx.fillRect(sx, 0, sw, sh);
        const f0 = G.dial.f - DIAL_SPAN / 2;
        ctx.strokeStyle = '#ffe0a8'; ctx.fillStyle = '#ffe0a8'; ctx.lineWidth = 1;
        ctx.font = `bold 11px ${MONO_FONT}`; ctx.textAlign = 'center';
        for (let k = Math.ceil(f0); k <= f0 + DIAL_SPAN; k++) {
            const x = sx + (k - f0) * ppk;
            const big = k % 5 === 0;
            ctx.globalAlpha = big ? 0.95 : 0.55;
            ctx.beginPath(); ctx.moveTo(x, sh); ctx.lineTo(x, sh - (big ? 12 : 6)); ctx.stroke();
            if (k % (ppk * 5 > 44 ? 5 : 10) === 0) ctx.fillText(String(k), x, sh - 15);
        }
        ctx.globalAlpha = 1;
        // Walt's pencil marks
        ctx.font = `11px ${PENCIL_FONT}`;
        for (const c of chartFor(G)) {
            const x = sx + (c.f - f0) * ppk;
            if (x < sx - 40 || x > w + 40) continue;
            ctx.strokeStyle = 'rgba(40, 40, 50, 0.85)'; ctx.lineWidth = 1.5;
            if (c.tol) { ctx.fillStyle = 'rgba(60, 60, 70, 0.25)'; ctx.fillRect(x - c.tol * ppk, 2, c.tol * 2 * ppk, 6); }
            ctx.beginPath(); ctx.moveTo(x - 3, 2); ctx.lineTo(x + 3, 8); ctx.moveTo(x + 3, 2); ctx.lineTo(x - 3, 8); ctx.stroke();
            ctx.fillStyle = 'rgba(30, 30, 40, 0.9)';
            ctx.fillText(shortLabel(c), x, 19);
        }
        // the needle
        const nx = sx + sw / 2;
        ctx.fillStyle = '#d0281a'; ctx.fillRect(nx - 1, 0, 2.5, sh);
        ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.fillRect(sx, 0, 6, sh); ctx.fillRect(w - 6, 0, 6, sh);

        // the whole band
        const by = sh + 4, bh = h - by - 2;
        ctx.fillStyle = '#16100a'; ctx.fillRect(sx, by, sw, bh);
        const bx = (fq) => sx + 6 + ((fq - BAND.lo) / (BAND.hi - BAND.lo)) * (sw - 12);
        ctx.fillStyle = '#b8955c'; ctx.font = `9px ${MONO_FONT}`;
        for (let fq = 5800; fq <= 7400; fq += 200) {
            const x = bx(fq);
            ctx.fillRect(x, by + 1, 1, 4);
            if (sw > 260 || fq % 400 === 0) ctx.fillText((fq / 1000).toFixed(1), x, by + bh - 2);
        }
        ctx.fillStyle = 'rgba(233, 223, 198, 0.8)';
        for (const c of chartFor(G)) ctx.fillRect(bx(c.f) - 1, by + 1, 2, 6);
        ctx.fillStyle = '#ff3b2a'; ctx.fillRect(bx(G.dial.f) - 1, by, 3, bh);
    }
}

function shortLabel(c) {
    if (c.f === 6000) return c.night === 5 ? 'voice?' : 'WKTS';
    if (c.f === 7185) return 'Dale';
    if (c.f === 6440) return '6440';
    return c.night >= 3 ? (c.label.startsWith('JUNE') ? 'JUNE 3:00' : 'June?') : 'HP??';
}

/** A green phosphor scope: a Lissajous figure that stands still when the dial is on the carrier. */
export class Scope {
    constructor(canvas) { this.canvas = canvas; this.ph = 0; }
    frame(G, dt, time) {
        const f = fit(this.canvas, 1.5);
        if (!f) return;
        const { ctx, w, h } = f;
        ctx.fillStyle = 'rgba(2, 14, 6, 0.32)'; ctx.fillRect(0, 0, w, h);
        ctx.strokeStyle = 'rgba(80, 160, 100, 0.18)'; ctx.lineWidth = 1;
        for (let i = 1; i < 4; i++) { ctx.beginPath(); ctx.moveTo((w * i) / 4, 0); ctx.lineTo((w * i) / 4, h); ctx.moveTo(0, (h * i) / 4); ctx.lineTo(w, (h * i) / 4); ctx.stroke(); }
        const lock = G.lock;
        ctx.strokeStyle = '#6dff9a'; ctx.shadowColor = '#6dff9a'; ctx.shadowBlur = 6; ctx.lineWidth = 1.6;
        ctx.beginPath();
        const crash = G.crash > 0 ? 1 : 0;
        if (lock.id) {
            this.ph += lock.df * 5 * dt;
            const a = Math.min(1, 0.25 + lock.S * 1.3), jit = (1 - lock.clarity) * 0.35 + crash * 0.4;
            for (let i = 0; i <= 120; i++) {
                const t = (i / 120) * Math.PI * 2;
                const x = w / 2 + Math.sin(t) * (w * 0.4) * a + (Math.random() - 0.5) * jit * w * 0.2;
                const y = h / 2 + Math.sin(2 * t + this.ph) * (h * 0.38) * a + (Math.random() - 0.5) * jit * h * 0.3;
                i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
            }
        } else {
            for (let i = 0; i <= 60; i++) {
                const x = (i / 60) * w, y = h / 2 + (Math.random() - 0.5) * h * (0.12 + crash * 0.7) + Math.sin(i * 0.5 + time * 9) * 2;
                i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
            }
        }
        ctx.stroke();
        ctx.shadowBlur = 0;
    }
}

/** The cassette window: two reels that turn while the tape runs, the label on the shell. */
export class Reels {
    constructor(canvas) { this.canvas = canvas; this.a = 0; }
    frame(G, dt) {
        const f = fit(this.canvas);
        if (!f) return;
        const { ctx, w, h } = f;
        const d = G.deck, tape = G.tapes[d.slot];
        const moving = d.play || d.rec;
        this.a += (moving ? (d.rec ? 1 : d.speed * d.dir) : 0) * dt * 5;
        ctx.clearRect(0, 0, w, h);
        const cw = Math.min(w - 4, h * 1.62), chh = cw / 1.62, x0 = (w - cw) / 2, y0 = (h - chh) / 2;
        rr(ctx, x0, y0, cw, chh, 6); ctx.fillStyle = '#2c2a27'; ctx.fill();
        rr(ctx, x0 + cw * 0.06, y0 + chh * 0.08, cw * 0.88, chh * 0.6, 4); ctx.fillStyle = '#efe6cf'; ctx.fill();
        ctx.fillStyle = d.slot === 'A' ? '#c0392b' : '#2a6fb0'; ctx.fillRect(x0 + cw * 0.06, y0 + chh * 0.08, cw * 0.88, chh * 0.1);
        ctx.fillStyle = '#2a2520'; ctx.font = `bold ${Math.round(chh * 0.13)}px ${MONO_FONT}`; ctx.textAlign = 'left';
        ctx.fillText(d.slot, x0 + cw * 0.09, y0 + chh * 0.32);
        ctx.font = `${Math.round(chh * 0.12)}px ${PENCIL_FONT}`;
        ctx.fillText(labelOf(G, d.slot), x0 + cw * 0.2, y0 + chh * 0.32, cw * 0.72);
        // window
        const wy = y0 + chh * 0.38, wh = chh * 0.26, wx = x0 + cw * 0.2, wwid = cw * 0.6;
        rr(ctx, wx, wy, wwid, wh, wh / 2); ctx.fillStyle = '#1a1512'; ctx.fill();
        const frac = tape.length ? Math.min(1, d.rec ? tape.length / TAPE.max : d.p / Math.max(1, tape.length)) : 0;
        const R = wh * 0.46;
        reel(ctx, wx + wh * 0.55, wy + wh / 2, R * (0.55 + 0.45 * (1 - frac)), this.a);
        reel(ctx, wx + wwid - wh * 0.55, wy + wh / 2, R * (0.55 + 0.45 * frac), this.a);
        if (d.rec) { ctx.fillStyle = Math.floor(performance.now() / 400) % 2 ? '#ff3b2a' : '#5a1a12'; ctx.beginPath(); ctx.arc(x0 + cw * 0.92, y0 + chh * 0.88, chh * 0.05, 0, 7); ctx.fill(); }
    }
}

export function labelOf(G, slot) {
    const t = G.tapes[slot];
    if (!t.length) return 'blank';
    const ids = [...new Set(t.filter((x) => x.s).map((x) => x.s))];
    const name = (id) => ({ khpw: 'Hollow Pine wx', khpwA: 'HP wx — snow', khpwB: 'HP wx — 6440', june: 'June', future: '??? (6000)', june5: 'June', dale: 'Dale', khpw5: 'HP wx' }[id] || (id.startsWith('xo-') ? '???' : id));
    return ids.length ? ids.slice(0, 2).map(name).join(' + ') : 'static';
}

function rr(ctx, x, y, w, h, r) {
    ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}
function reel(ctx, x, y, r, a) {
    ctx.fillStyle = '#5a3d22'; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
    ctx.fillStyle = '#ddd'; ctx.beginPath(); ctx.arc(x, y, r * 0.42, 0, 7); ctx.fill();
    ctx.strokeStyle = '#333'; ctx.lineWidth = 2;
    for (let i = 0; i < 6; i++) { const t = a + (i * Math.PI) / 3; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(t) * r * 0.4, y + Math.sin(t) * r * 0.4); ctx.stroke(); }
}

// The back garden: the flower beds drawn over the painted soil of the garden backdrop. Canvas 2D at device
// resolution, sized in px from visualViewport (never 100vh). Sprouts and stems are drawn in code; a ready bed shows
// the painted flower from the item sheet. Reads G; never writes it. Taps come back to main.js through onTap(bed).

import { COLS, MAX_DPR } from '../config.js';
import { FLOWERS, FERTS } from '../sim/game.js';
import { ready, canGrow } from '../sim/game.js';

const SHEET = new Image();
SHEET.src = 'art/items.webp';
const CELL = 192;

function icon(ctx, idx, x, y, size, alpha = 1) {
    if (!SHEET.complete || !SHEET.naturalWidth) return;
    const sx = (idx % 4) * CELL, sy = Math.floor(idx / 4) * CELL;
    ctx.globalAlpha = alpha;
    ctx.drawImage(SHEET, sx, sy, CELL, CELL, x - size / 2, y - size / 2, size, size);
    ctx.globalAlpha = 1;
}

function rrect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
}

/** A tiny deterministic hash for per-bed variety (clod positions, sway phase). */
const hh = (a, b) => { let h = (a * 374761393 + b * 668265263) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };

export class Garden {
    constructor(canvas) {
        this.canvas = canvas;
        this.ctx = canvas.getContext('2d');
        this.sel = 0;
        this.visible = false;
        this.parts = [];
        this.rects = [];
        this.bottomPad = 160;
        this.topPad = 60;
        this.onTap = null;
        canvas.addEventListener('pointerdown', (e) => {
            if (!this.visible) return;
            const r = canvas.getBoundingClientRect();
            const x = e.clientX - r.left, y = e.clientY - r.top;
            const i = this.rects.findIndex((b) => x >= b.x - 4 && x <= b.x + b.w + 4 && y >= b.y - 4 && y <= b.y + b.h + 4);
            if (i >= 0) { e.preventDefault(); this.onTap?.(i); }
        });
        this.resize();
    }

    show(on) {
        this.visible = on;
        this.canvas.style.display = on ? 'block' : 'none';
    }

    resize() {
        const vv = window.visualViewport;
        const w = Math.max(1, Math.round(vv ? vv.width : innerWidth));
        const h = Math.max(1, Math.round(vv ? vv.height : innerHeight));
        const dpr = Math.min(window.devicePixelRatio || 1, MAX_DPR);
        if (w === this.w && h === this.h && dpr === this.dpr) return;
        this.w = w; this.h = h; this.dpr = dpr;
        this.canvas.style.width = w + 'px';
        this.canvas.style.height = h + 'px';
        this.canvas.width = Math.round(w * dpr);
        this.canvas.height = Math.round(h * dpr);
    }

    /** Lay the beds out between the HUD and the garden bar, in the soil part of the picture. */
    layout(n) {
        const rows = Math.ceil(n / COLS);
        const top = Math.max(this.topPad, this.h * 0.36);
        const bottom = this.h - this.bottomPad - 8;
        const availH = Math.max(120, bottom - top);
        const availW = Math.min(this.w - 20, 640);
        const gap = Math.max(8, Math.min(16, this.w * 0.025));
        let bw = (availW - gap * (COLS - 1)) / COLS;
        let bh = Math.min(bw * 0.72, (availH - gap * (rows - 1)) / rows);
        bw = Math.min(bw, bh * 1.6);
        const totalW = bw * COLS + gap * (COLS - 1);
        const totalH = bh * rows + gap * (rows - 1);
        const x0 = (this.w - totalW) / 2, y0 = bottom - totalH;
        this.rects = [];
        for (let i = 0; i < n; i++) {
            const c = i % COLS, r = Math.floor(i / COLS);
            this.rects.push({ x: x0 + c * (bw + gap), y: y0 + r * (bh + gap), w: bw, h: bh });
        }
    }

    onEvents(G, events) {
        for (const e of events) {
            if (e.type === 'water') for (const i of e.beds) this.burst(i, '#8fc8ff', 14, -1);
            else if (e.type === 'plant') this.burst(e.bed, '#7a5a3c', 8, 0);
            else if (e.type === 'fert') this.burst(e.bed, '#c9a26a', 8, 0);
            else if (e.type === 'harvest') this.burst(e.bed, FLOWERS[e.flower].color, 18, 1);
        }
    }

    burst(i, color, n, kind) {
        const b = this.rects[i];
        if (!b) return;
        for (let k = 0; k < n; k++) {
            const a = Math.random() * Math.PI * 2, s = 30 + Math.random() * 90;
            this.parts.push({
                x: b.x + b.w * (0.2 + Math.random() * 0.6), y: b.y + b.h * (kind < 0 ? 0.1 : 0.5),
                vx: Math.cos(a) * s * (kind < 0 ? 0.3 : 1), vy: kind < 0 ? 60 + Math.random() * 80 : -Math.abs(Math.sin(a) * s) - 40,
                life: 0.7 + Math.random() * 0.5, t: 0, color, r: kind > 0 ? 3 + Math.random() * 3 : 2 + Math.random() * 2,
            });
        }
    }

    frame(G, dt, time) {
        this.resize();
        if (!this.visible) return;
        const { ctx } = this;
        ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
        ctx.clearRect(0, 0, this.w, this.h);
        this.layout(G.beds.length);
        G.beds.forEach((b, i) => this.bed(ctx, G, b, i, this.rects[i], time));
        // particles
        for (let k = this.parts.length - 1; k >= 0; k--) {
            const p = this.parts[k];
            p.t += dt;
            if (p.t > p.life) { this.parts.splice(k, 1); continue; }
            p.vy += 260 * dt; p.x += p.vx * dt; p.y += p.vy * dt;
            ctx.globalAlpha = 1 - p.t / p.life;
            ctx.fillStyle = p.color;
            ctx.beginPath();
            ctx.ellipse(p.x, p.y, p.r, p.r * 0.7, p.t * 4, 0, Math.PI * 2);
            ctx.fill();
        }
        ctx.globalAlpha = 1;
    }

    bed(ctx, G, b, i, R, time) {
        const { x, y, w, h } = R;
        const sel = i === this.sel;
        // shadow and wooden edging
        ctx.fillStyle = 'rgba(30, 18, 8, 0.28)';
        rrect(ctx, x + 2, y + 5, w, h, 12); ctx.fill();
        ctx.fillStyle = '#9a7650';
        rrect(ctx, x, y, w, h, 12); ctx.fill();
        ctx.strokeStyle = '#6b4c30'; ctx.lineWidth = 2; ctx.stroke();
        // plank seams
        ctx.strokeStyle = 'rgba(70, 48, 28, 0.4)'; ctx.lineWidth = 1;
        for (const f of [0.33, 0.66]) { ctx.beginPath(); ctx.moveTo(x + w * f, y + 1); ctx.lineTo(x + w * f, y + 6); ctx.stroke(); }
        // soil
        const pad = Math.max(5, w * 0.05);
        const sx = x + pad, sy = y + pad, sw = w - pad * 2, sh = h - pad * 2;
        const wet = b.wet;
        ctx.fillStyle = wet ? '#4a3324' : (b.f && b.dry > 0 ? '#9b7b5c' : '#7d5d42');
        rrect(ctx, sx, sy, sw, sh, 8); ctx.fill();
        // clods and furrows
        ctx.fillStyle = wet ? 'rgba(20, 12, 6, 0.35)' : 'rgba(60, 40, 24, 0.35)';
        for (let k = 0; k < 7; k++) {
            const cx = sx + sw * (0.1 + hh(i, k) * 0.8), cy = sy + sh * (0.15 + hh(k, i + 9) * 0.7);
            ctx.beginPath(); ctx.ellipse(cx, cy, sw * 0.04, sh * 0.03, 0, 0, Math.PI * 2); ctx.fill();
        }
        if (wet) {
            ctx.fillStyle = 'rgba(180, 210, 255, 0.18)';
            for (let k = 0; k < 3; k++) {
                ctx.beginPath(); ctx.ellipse(sx + sw * (0.2 + k * 0.3), sy + sh * (0.3 + hh(i, k + 3) * 0.4), sw * 0.08, sh * 0.04, -0.3, 0, Math.PI * 2); ctx.fill();
            }
        } else if (b.f && b.dry > 0) {
            ctx.strokeStyle = 'rgba(60, 40, 24, 0.5)'; ctx.lineWidth = 1.2;
            ctx.beginPath();
            ctx.moveTo(sx + sw * 0.2, sy + sh * 0.3); ctx.lineTo(sx + sw * 0.3, sy + sh * 0.45); ctx.lineTo(sx + sw * 0.26, sy + sh * 0.6);
            ctx.moveTo(sx + sw * 0.7, sy + sh * 0.5); ctx.lineTo(sx + sw * 0.78, sy + sh * 0.62);
            ctx.stroke();
        }
        // plants
        if (b.f) {
            const F = FLOWERS[b.f];
            const frac = Math.min(1, b.g / F.days);
            const isReady = ready(b);
            const n = 3;
            for (let k = 0; k < n; k++) {
                const px = sx + sw * ((k + 0.5) / n), base = sy + sh * 0.82;
                const sway = Math.sin(time * 1.6 + i * 1.3 + k) * (isReady ? 0.05 : 0.03);
                if (isReady) {
                    const s = Math.min(sw / n * 1.25, sh * 1.05);
                    ctx.save();
                    ctx.translate(px, base);
                    ctx.rotate(sway);
                    icon(ctx, F.icon, 0, -s * 0.42, s);
                    ctx.restore();
                } else this.sprout(ctx, px, base, sh, frac, F.color, sway);
            }
            if (isReady) {
                // a twinkle so a ready bed reads at a glance
                const tw = (Math.sin(time * 3 + i) + 1) / 2;
                ctx.fillStyle = `rgba(255, 244, 190, ${0.4 + tw * 0.5})`;
                this.star(ctx, x + w - 12, y + 12, 5 + tw * 3);
            }
            if (!canGrow(b)) {
                // needs a feed it hasn't got: show the missing one, faded, with a question mark
                const need = FERTS[F.needs];
                icon(ctx, need.icon, x + w - 16, y + h - 16, 26, 0.55 + Math.sin(time * 4) * 0.2);
            }
            if (!wet && !isReady) {
                // thirsty: a little droplet bobbing over the bed
                const bob = Math.sin(time * 3 + i) * 3;
                ctx.fillStyle = '#7fb7ea';
                ctx.strokeStyle = '#fff'; ctx.lineWidth = 2;
                const dx = x + w / 2, dy = y - 2 + bob;
                ctx.beginPath(); ctx.moveTo(dx, dy - 10); ctx.quadraticCurveTo(dx + 8, dy + 2, dx, dy + 6); ctx.quadraticCurveTo(dx - 8, dy + 2, dx, dy - 10); ctx.fill(); ctx.stroke();
            }
        }
        if (b.fert) icon(ctx, FERTS[b.fert].icon, x + 15, y + h - 15, 24);
        if (sel) {
            const pulse = (Math.sin(time * 4) + 1) / 2;
            ctx.strokeStyle = `rgba(255, 214, 120, ${0.7 + pulse * 0.3})`;
            ctx.lineWidth = 3.5;
            rrect(ctx, x - 3, y - 3, w + 6, h + 6, 14); ctx.stroke();
        }
    }

    sprout(ctx, x, base, sh, frac, color, sway) {
        ctx.save();
        ctx.translate(x, base);
        ctx.rotate(sway);
        if (frac <= 0) {
            // a seed mound with a tiny green tip
            ctx.fillStyle = '#5b3f2a';
            ctx.beginPath(); ctx.ellipse(0, 0, sh * 0.09, sh * 0.045, 0, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = '#8fbf6a';
            ctx.beginPath(); ctx.ellipse(0, -sh * 0.04, sh * 0.015, sh * 0.03, 0.3, 0, Math.PI * 2); ctx.fill();
            ctx.restore();
            return;
        }
        const H = sh * (0.18 + frac * 0.5);
        ctx.strokeStyle = '#5f8f45'; ctx.lineWidth = Math.max(2, sh * 0.025); ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(sh * 0.03, -H * 0.5, 0, -H); ctx.stroke();
        ctx.fillStyle = '#79ad57';
        const leaf = (yy, dir, s) => {
            ctx.beginPath();
            ctx.ellipse(dir * s * 0.9, -yy, s, s * 0.42, dir * -0.5, 0, Math.PI * 2);
            ctx.fill();
        };
        leaf(H * 0.3, -1, sh * 0.08);
        leaf(H * 0.45, 1, sh * 0.08);
        if (frac >= 0.5) leaf(H * 0.7, -1, sh * 0.06);
        if (frac >= 0.5) {
            // a closed bud showing the flower's colour
            ctx.fillStyle = color;
            ctx.beginPath(); ctx.ellipse(0, -H - sh * 0.04, sh * 0.045, sh * 0.065, 0, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = '#5f8f45';
            ctx.beginPath(); ctx.ellipse(0, -H - sh * 0.005, sh * 0.04, sh * 0.025, 0, 0, Math.PI); ctx.fill();
        }
        ctx.restore();
    }

    star(ctx, x, y, r) {
        ctx.beginPath();
        for (let k = 0; k < 8; k++) {
            const a = (k / 8) * Math.PI * 2, rr = k % 2 ? r * 0.35 : r;
            ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
        }
        ctx.closePath(); ctx.fill();
    }
}

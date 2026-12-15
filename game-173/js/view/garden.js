// The back garden: the flower beds drawn over the painted soil of the garden backdrop. Canvas 2D at device
// resolution, sized in px from visualViewport (never 100vh). Sprouts and stems are drawn in code; a ready bed shows
// the painted flower from the item sheet. Reads G; never writes it. Taps come back to main.js through onTap(bed).

import { COLS, MAX_DPR } from '../config.js';
import { FLOWERS, FERTS, KITS } from '../sim/game.js';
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

    /**
     * Lay the beds out between the HUD and the garden bar, in the soil part of the picture. A row of COLS beds always
     * stays together (the watering can waters a row); on a wide, short screen whole rows sit side by side, k to a
     * line, when one column of rows would leave the beds too small. With many rows the beds climb higher up the
     * picture.
     */
    layout(n) {
        const rows = Math.ceil(n / COLS);
        const bottom = this.h - this.bottomPad - 8;
        // on a short screen the beds may use everything below the HUD, sky or not
        const top = Math.max(this.topPad, Math.min(this.h * Math.max(0.2, 0.36 - Math.max(0, rows - 3) * 0.07), bottom - 240));
        const availH = Math.max(60, bottom - top);
        const left = this.leftPad || 0;
        const gap = Math.max(8, Math.min(16, Math.min(this.w, this.h) * 0.025));
        const blockGap = gap * 2;
        let best = null;
        for (let k = 1; k <= Math.min(3, rows); k++) {
            const lines = Math.ceil(rows / k), cols = COLS * k;
            const availW = Math.min(this.w - left - 20, 640 + (k - 1) * 600);
            let bw = (availW - gap * (COLS - 1) * k - blockGap * (k - 1)) / cols;
            const fitH = (availH - gap * (lines - 1)) / lines;
            // squarer beds when the usual shape would be too short to tap
            const bh = Math.min(fitH, Math.max(bw * 0.72, Math.min(44, bw)));
            bw = Math.min(bw, bh * 1.6);
            // rows side by side only when one column of rows would make the beds too small to tap and read;
            // then whichever way gives the biggest smallest side
            if (bh > 0 && (!best || (best.bh < 64 && Math.min(bw, bh) > Math.min(best.bw, best.bh) * 1.15))) best = { k, lines, bw, bh };
        }
        const { k, lines, bw, bh } = best;
        const rowW = bw * COLS + gap * (COLS - 1);
        const totalW = rowW * k + blockGap * (k - 1);
        const totalH = bh * lines + gap * (lines - 1);
        const x0 = left + (this.w - left - totalW) / 2, y0 = bottom - totalH;
        this.perLine = COLS * k;            // beds on one line, for Up and Down on the keyboard
        this.rects = [];
        for (let i = 0; i < n; i++) {
            const r = Math.floor(i / COLS), c = i % COLS;
            const line = Math.floor(r / k), blk = r % k;
            // a last line with fewer rows than the others is centred under them
            const inLine = Math.min(k, rows - line * k), shift = (k - inLine) * (rowW + blockGap) / 2;
            this.rects.push({ x: x0 + shift + blk * (rowW + blockGap) + c * (bw + gap), y: y0 + line * (bh + gap), w: bw, h: bh });
        }
    }

    onEvents(G, events) {
        for (const e of events) {
            if (e.type === 'water') for (const i of e.beds) this.burst(i, '#8fc8ff', 14, -1);
            else if (e.type === 'plant') this.burst(e.bed, '#7a5a3c', 8, 0);
            else if (e.type === 'fert') this.burst(e.bed, '#c9a26a', 8, 0);
            else if (e.type === 'harvest') this.burst(e.bed, FLOWERS[e.flower].color, 18, 1);
            else if (e.type === 'build') this.burst(e.bed, '#d8b07a', 14, 1);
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
        if (b.kind === 'raised') {
            // a raised bed: a tall front face of planks under the edging, so the box stands up off the ground
            const fh = Math.max(6, Math.min(10, h * 0.09));
            ctx.fillStyle = '#6e4d2f';
            rrect(ctx, x, y + h - 12, w, 12 + fh, 10); ctx.fill();
            ctx.strokeStyle = 'rgba(30, 18, 8, 0.5)'; ctx.lineWidth = 1;
            ctx.beginPath(); ctx.moveTo(x + 4, y + h + fh * 0.45); ctx.lineTo(x + w - 4, y + h + fh * 0.45); ctx.stroke();
            for (const f of [0.25, 0.5, 0.75]) { ctx.beginPath(); ctx.moveTo(x + w * f, y + h); ctx.lineTo(x + w * f, y + h + fh); ctx.stroke(); }
        }
        ctx.fillStyle = b.kind === 'raised' ? '#b08a5e' : '#9a7650';
        rrect(ctx, x, y, w, h, 12); ctx.fill();
        ctx.strokeStyle = '#6b4c30'; ctx.lineWidth = 2; ctx.stroke();
        if (b.kind === 'raised') {
            // the thicker top rails of a raised box
            ctx.strokeStyle = 'rgba(90, 60, 34, 0.55)'; ctx.lineWidth = 1.2;
            rrect(ctx, x + 3, y + 3, w - 6, h - 6, 10); ctx.stroke();
        }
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
        if (b.kind === 'cloche') this.cloche(ctx, sx, sy, sw, sh);
        else if (b.kind === 'frame') this.frameLid(ctx, sx, sy, sw, sh);
        if (b.kind) {
            // a badge in the corner names the improvement at a glance
            ctx.fillStyle = 'rgba(255, 248, 232, 0.9)';
            ctx.beginPath(); ctx.arc(x + 15, y + 15, 13, 0, Math.PI * 2); ctx.fill();
            icon(ctx, KITS[b.kind].icon, x + 15, y + 15, 22);
        }
        if (b.fert) icon(ctx, FERTS[b.fert].icon, x + 15, y + h - 15, 24);
        if (sel) {
            const pulse = (Math.sin(time * 4) + 1) / 2;
            ctx.strokeStyle = `rgba(255, 214, 120, ${0.7 + pulse * 0.3})`;
            ctx.lineWidth = 3.5;
            rrect(ctx, x - 3, y - 3, w + 6, h + 6, 14); ctx.stroke();
        }
    }

    /** A glass dome over the soil: a pale outline and a highlight, so the plants show through. */
    cloche(ctx, sx, sy, sw, sh) {
        const cx = sx + sw / 2, by = sy + sh * 0.95, rx = sw * 0.46, ry = sh * 0.9;
        ctx.fillStyle = 'rgba(220, 240, 255, 0.12)';
        ctx.strokeStyle = 'rgba(240, 250, 255, 0.65)'; ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.ellipse(cx, by, rx, ry, 0, Math.PI, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)'; ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.ellipse(cx, by, rx * 0.8, ry * 0.82, 0, Math.PI * 1.15, Math.PI * 1.4); ctx.stroke();
    }

    /** A cold frame: a glass lid with a wooden frame, propped open over the back half of the bed. */
    frameLid(ctx, sx, sy, sw, sh) {
        const lx = sx + sw * 0.04, ly = sy - sh * 0.08, lw = sw * 0.92, lh = sh * 0.5;
        ctx.fillStyle = 'rgba(215, 235, 255, 0.25)';
        ctx.fillRect(lx, ly, lw, lh);
        ctx.strokeStyle = '#7a5636'; ctx.lineWidth = 2.5;
        ctx.strokeRect(lx, ly, lw, lh);
        ctx.beginPath(); ctx.moveTo(lx + lw / 2, ly); ctx.lineTo(lx + lw / 2, ly + lh); ctx.stroke();
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.6)'; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.moveTo(lx + lw * 0.1, ly + lh * 0.75); ctx.lineTo(lx + lw * 0.3, ly + lh * 0.2); ctx.stroke();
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

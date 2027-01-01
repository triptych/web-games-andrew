// Particles, floating numbers, rings and glows, in world units (x along the lane, y depth 0..1, h height).
// `calm` (reduced motion) thins them out and keeps flashes and shaking away.

import { icon } from './assets.js';

const R = Math.random;                        // looks only: the sim never sees these
export class Fx {
    constructor() { this.p = []; this.shake = 0; this.stop = 0; this.slow = 0; this.calm = false; }
    clear() { this.p.length = 0; this.shake = this.stop = this.slow = 0; }
    add(o) { if (this.p.length >= 420) return null; const p = { t: 0, life: 1, vx: 0, vh: 0, g: 0, rot: 0, vr: 0, size: 20, ...o }; this.p.push(p); return p; }
    burst(kind, x, y, h, n, o = {}) {
        n = Math.ceil(n * (this.calm ? .35 : 1));
        for (let i = 0; i < n; i++) {
            const a = R() * Math.PI * 2, v = (o.v || 160) * (.4 + R() * .8);
            this.add({ kind, x, y, h, vx: Math.cos(a) * v, vh: Math.sin(a) * v * .8 + (o.up || 60), g: o.g ?? 320, life: (o.life || .8) * (.7 + R() * .6), size: (o.size || 14) * (.7 + R() * .6), rot: R() * 6, vr: (R() - .5) * 9, ...o.p, color: o.colors ? o.colors[i % o.colors.length] : o.p?.color });
        }
    }
    /** Words with a `slot` are the big ones: a new one takes the old one's place. */
    text(str, x, y, h, color, size = 24, o = {}) { if (o.slot) this.p = this.p.filter((p) => !p.slot); return this.add({ kind: 'text', str, x: x + (R() - .5) * 24, y, h, vh: 74, g: 90, life: .95, color, size, ...o }); }
    dust(x, y, n = 3) { for (let i = 0; i < n; i++) this.add({ kind: 'dust', behind: true, x: x + (R() - .5) * 26, y, h: 4, vx: (R() - .5) * 60, vh: 16 + R() * 22, life: .5, size: 9 + R() * 9 }); }
    ring(x, y, h, r, color, life = .5) { this.add({ kind: 'ring', x, y, h, r, color, life }); }
    /** Lights add up to white, so there are never more than two at once. */
    glow(x, y, h, r, color, life = .4) { const on = this.p.filter((p) => p.kind === 'glow'); if (on.length > 1) on[0].t = on[0].life; this.add({ kind: 'glow', x, y, h, r, color, life }); }
    kick(n) { if (!this.calm) this.shake = Math.min(14, this.shake + n); }
    hold(s) { if (!this.calm) this.stop = Math.max(this.stop, s); }

    step(dt) {
        this.shake = Math.max(0, this.shake - dt * 34);
        for (const p of this.p) {
            p.t += dt;
            if (p.wait > 0) { p.wait -= dt; p.t = 0; continue; }
            p.x += p.vx * dt; p.h += p.vh * dt; p.vh -= p.g * dt; p.rot += p.vr * dt;
            if (p.h < 0 && p.g > 0 && p.kind !== 'text') { p.h = 0; p.vh *= -.35; p.vx *= .5; p.vr *= .4; }
            p.step?.(p, dt);
        }
        this.p = this.p.filter((p) => p.t < p.life);
    }
    /** P(x, y, h) → [screenX, screenY, scale] */
    draw(ctx, P, behind = false) {
        for (const p of this.p) {
            if (!!p.behind !== behind || p.wait > 0) continue;
            let [x, y, s] = P(p.x, p.y, p.h); const k = p.t / p.life, a = Math.min(1, (1 - k) * 2.2);
            if (p.kind === 'text') {
                const pop = 1 + .5 * Math.max(0, 1 - p.t * 7), z = p.size * s * pop;
                ctx.save(); ctx.globalAlpha = a; ctx.font = `700 ${z}px Fredoka, system-ui, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
                { const half = ctx.measureText(p.str).width / 2 + 8, b = this.box; if (b) { x = Math.max(half, Math.min(b.W - half, x)); y = Math.max(b.top + z * .75 + 10, y); } }     // words stay on the screen and off the purse
                ctx.lineJoin = 'round'; ctx.lineWidth = Math.max(3, z * .22); ctx.strokeStyle = 'rgba(48,18,52,.92)'; ctx.strokeText(p.str, x, y); ctx.fillStyle = p.color; ctx.fillText(p.str, x, y); ctx.restore();
            } else if (p.kind === 'ring') {
                ctx.save(); ctx.globalAlpha = a * .8; ctx.strokeStyle = p.color; ctx.lineWidth = 7 * s * (1 - k) + 1; ctx.beginPath(); const e = 1 - (1 - k) ** 3; ctx.ellipse(x, y, p.r * e * s, p.r * e * s * (p.h > 20 ? 1 : .34), 0, 0, 7); ctx.stroke(); ctx.restore();
            } else if (p.kind === 'glow') {
                ctx.save(); ctx.globalCompositeOperation = 'screen'; ctx.globalAlpha = a * (this.calm ? .25 : .5); const r = p.r * s * (.7 + .3 * k), g = ctx.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, p.color); g.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2); ctx.restore();
            } else if (p.kind === 'dust') {
                ctx.save(); ctx.globalAlpha = a * .55; ctx.fillStyle = p.color || '#fff6e0'; ctx.beginPath(); ctx.arc(x, y, p.size * s * (.6 + k * .8), 0, 7); ctx.fill(); ctx.restore();
            } else if (p.kind === 'bit') {
                ctx.save(); ctx.globalAlpha = a; ctx.translate(x, y); ctx.rotate(p.rot); ctx.fillStyle = p.color; ctx.fillRect(-p.size * s / 2, -p.size * s / 4, p.size * s, p.size * s * .5 * (.3 + .7 * Math.abs(Math.cos(p.rot * 2)))); ctx.restore();
            } else if (p.kind === 'spark') {
                ctx.save(); ctx.globalAlpha = a; ctx.fillStyle = p.color || '#ffe9a0'; ctx.translate(x, y); ctx.rotate(p.rot); const z = p.size * s * (1 - k * .5); ctx.beginPath(); for (let i = 0; i < 8; i++) { const r = i % 2 ? z * .22 : z; ctx.lineTo(Math.cos(i * Math.PI / 4) * r, Math.sin(i * Math.PI / 4) * r); } ctx.fill(); ctx.restore();
            } else icon(ctx, p.kind, x, y, p.size * s, p.rot, a);
        }
    }
}
export const CONFETTI = ['#ff5c8a', '#ffd24a', '#58c9f5', '#9b7bff', '#ff9340', '#fff2d0'];

// Aetherial Genesis — particles, floating numbers and glows, in a scene's own virtual coordinates.
// Each scene (the map, the battle) owns one Fx and draws it inside its own transform. Never touches the sim.

export const FONT = '"Press Start 2P", "Courier New", monospace';

// Particle randomness is cosmetic, so the view keeps its own little generator (the sim never sees it).
let seed = 12345;
export function rnd() {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
}
export const rr = (a, b) => a + rnd() * (b - a);

export class Fx {
    constructor() {
        this.parts = [];
        this.floaters = [];
    }

    clear() { this.parts.length = 0; this.floaters.length = 0; }

    /** n particles from (x, y). o: { color, speed, life, size, grav, spread, dir, add, drag, shape } */
    burst(x, y, n, o = {}) {
        for (let k = 0; k < n; k++) {
            const a = (o.dir ?? 0) + (o.spread ?? Math.PI * 2) * (rnd() - 0.5);
            const sp = (o.speed ?? 60) * rr(0.35, 1);
            const life = (o.life ?? 0.7) * rr(0.6, 1.2);
            this.parts.push({
                x: x + rr(-1, 1) * (o.jitter ?? 2), y: y + rr(-1, 1) * (o.jitter ?? 2),
                vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
                life, max: life, size: (o.size ?? 2.5) * rr(0.6, 1.3),
                color: Array.isArray(o.color) ? o.color[k % o.color.length] : (o.color || '#ffe9a0'),
                grav: o.grav ?? 0, drag: o.drag ?? 1.5, add: o.add ?? true, shape: o.shape || 'dot',
            });
        }
    }

    /** A rising number or word. o: { color, size, life, rise } */
    float(x, y, text, o = {}) {
        if (this.floaters.length > 40) this.floaters.shift();     // a fast-forwarded night must not bury the map in numbers
        this.floaters.push({ x, y, text: String(text), t: 0, life: o.life ?? 1.1, color: o.color || '#fff', size: o.size ?? 12, rise: o.rise ?? 26, pop: o.pop ?? true });
    }

    update(dt) {
        for (let i = this.parts.length - 1; i >= 0; i--) {
            const p = this.parts[i];
            p.life -= dt;
            if (p.life <= 0) { this.parts.splice(i, 1); continue; }
            const k = Math.exp(-p.drag * dt);
            p.vx *= k; p.vy = p.vy * k + p.grav * dt;
            p.x += p.vx * dt; p.y += p.vy * dt;
        }
        for (let i = this.floaters.length - 1; i >= 0; i--) {
            const f = this.floaters[i];
            f.t += dt;
            if (f.t >= f.life) this.floaters.splice(i, 1);
        }
    }

    draw(ctx) {
        for (const add of [false, true]) {
            ctx.globalCompositeOperation = add ? 'lighter' : 'source-over';
            for (const p of this.parts) {
                if (p.add !== add) continue;
                const a = Math.max(0, p.life / p.max);
                ctx.globalAlpha = a;
                ctx.fillStyle = p.color;
                const s = p.size * (p.shape === 'spark' ? 1 : 0.6 + a * 0.4);
                if (p.shape === 'spark') {
                    ctx.save();
                    ctx.translate(p.x, p.y);
                    ctx.rotate(Math.atan2(p.vy, p.vx));
                    ctx.fillRect(-s * 2, -s * 0.35, s * 4, s * 0.7);
                    ctx.restore();
                } else if (p.shape === 'square') {
                    ctx.fillRect(p.x - s / 2, p.y - s / 2, s, s);
                } else {
                    ctx.beginPath();
                    ctx.arc(p.x, p.y, s, 0, Math.PI * 2);
                    ctx.fill();
                }
            }
        }
        ctx.globalCompositeOperation = 'source-over';
        ctx.globalAlpha = 1;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        for (const f of this.floaters) {
            const k = f.t / f.life;
            // a little hop, then a drift up and a fade
            const hop = f.pop ? Math.sin(Math.min(1, f.t / 0.25) * Math.PI) * 6 : 0;
            const y = f.y - hop - Math.max(0, f.t - 0.25) * f.rise;
            ctx.globalAlpha = k < 0.7 ? 1 : 1 - (k - 0.7) / 0.3;
            ctx.font = `${f.size}px ${FONT}`;
            ctx.lineWidth = Math.max(2, f.size * 0.28);
            ctx.strokeStyle = 'rgba(0,0,0,0.85)';
            ctx.lineJoin = 'round';
            ctx.strokeText(f.text, f.x, y);
            ctx.fillStyle = f.color;
            ctx.fillText(f.text, f.x, y);
        }
        ctx.globalAlpha = 1;
    }
}

/** A soft round glow (additive). */
export function glow(ctx, x, y, r, color, alpha = 1) {
    if (r <= 0) return;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, color);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = alpha;
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
    ctx.restore();
}

/** A text label with a dark outline, in the pixel font. */
export function label(ctx, text, x, y, size = 8, color = '#fff', align = 'center') {
    ctx.font = `${size}px ${FONT}`;
    ctx.textAlign = align;
    ctx.textBaseline = 'middle';
    ctx.lineWidth = Math.max(2, size * 0.35);
    ctx.lineJoin = 'round';
    ctx.strokeStyle = 'rgba(0,0,0,0.85)';
    ctx.strokeText(text, x, y);
    ctx.fillStyle = color;
    ctx.fillText(text, x, y);
}

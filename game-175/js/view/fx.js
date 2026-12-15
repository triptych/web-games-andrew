// Particles, floating numbers and screen shake. Everything here is cosmetic and lives in world units; the view
// draws it. Uses Math.random freely: none of it feeds back into the simulation.

const R = (a, b) => a + Math.random() * (b - a);
const CONFETTI = ['#ff5a5a', '#ffd23f', '#5ad1ff', '#ff7fd0', '#8aff7a', '#fff3d6'];
const MAX = 900;

export class Fx {
    constructor() {
        this.p = [];          // particles
        this.text = [];       // floating text
        this.rings = [];      // shockwaves
        this.bolts = [];      // lightning
        this.trauma = 0;      // screen shake 0..1
        this.flash = 0;       // a white flash 0..1
        this.red = 0;         // the hurt vignette 0..1
    }

    clear() { this.p.length = 0; this.text.length = 0; this.rings.length = 0; this.bolts.length = 0; this.trauma = 0; this.flash = 0; this.red = 0; }
    shake(v) { this.trauma = Math.min(1, this.trauma + v); }

    add(o) { if (this.p.length < MAX) this.p.push(o); }

    burst(x, y, { n = 10, speed = 6, colors = CONFETTI, size = 0.16, life = 0.7, kind = 'confetti', grav = 14, up = 3 } = {}) {
        for (let i = 0; i < n; i++) {
            const a = Math.random() * Math.PI * 2, sp = R(0.3, 1) * speed;
            this.add({ kind, x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - up, grav, life: R(0.6, 1) * life, max: life, size: R(0.6, 1.2) * size, color: colors[(Math.random() * colors.length) | 0], rot: Math.random() * 6, vr: R(-12, 12) });
        }
    }
    puff(x, y, { n = 6, color = 'rgba(220,210,200,0.6)', size = 0.4, life = 0.5, speed = 1.5 } = {}) {
        for (let i = 0; i < n; i++) {
            const a = Math.random() * Math.PI * 2;
            this.add({ kind: 'puff', x, y, vx: Math.cos(a) * speed * R(0.3, 1), vy: Math.sin(a) * speed * R(0.3, 1) - 0.4, grav: 0, life: R(0.6, 1) * life, max: life, size: R(0.6, 1.2) * size, color });
        }
    }
    ring(x, y, r, { color = '#fff', life = 0.35, width = 0.18 } = {}) { this.rings.push({ x, y, r, color, life, max: life, width }); }
    num(x, y, value, { color = '#fff', size = 0.55, life = 0.7, crit = false } = {}) {
        if (this.text.length > 70) this.text.shift();
        this.text.push({ x: x + R(-0.2, 0.2), y, vy: -2.6, txt: String(value), color, size: crit ? size * 1.5 : size, life, max: life, pop: 0.12, font: crit ? 'creep' : 'ui' });
    }
    big(x, y, txt, { color = '#ffd23f', size = 1.8, life = 1.6 } = {}) {
        this.text.push({ x, y, vy: -0.6, txt, color, size, life, max: life, pop: 0.25, font: 'creep' });
    }
    bolt(x0, y0, x1, y1) {
        const pts = [[x0, y0]];
        const n = 7;
        for (let i = 1; i < n; i++) pts.push([x0 + (x1 - x0) * (i / n) + R(-0.6, 0.6), y0 + (y1 - y0) * (i / n) + R(-0.3, 0.3)]);
        pts.push([x1, y1]);
        this.bolts.push({ pts, life: 0.28, max: 0.28 });
    }
    souls(x, y, n) {
        for (let i = 0; i < n; i++) this.add({ kind: 'soul', x: x + R(-3, 3), y: y + R(-0.5, 1.5), vx: R(-0.6, 0.6), vy: R(-4.5, -2), grav: 0, life: R(1.6, 2.6), max: 2.6, size: R(0.18, 0.32), color: '#dff8ff', ph: Math.random() * 6 });
    }

    update(dt) {
        this.trauma = Math.max(0, this.trauma - dt * 1.8);
        this.flash = Math.max(0, this.flash - dt * 4);
        this.red = Math.max(0, this.red - dt * 2.5);
        for (let i = this.p.length - 1; i >= 0; i--) {
            const p = this.p[i];
            p.life -= dt;
            if (p.life <= 0) { this.p[i] = this.p[this.p.length - 1]; this.p.pop(); continue; }
            p.vy += (p.grav || 0) * dt;
            if (p.kind === 'confetti') { p.vx *= 1 - dt * 1.5; p.vy = Math.min(p.vy, 3.2); }
            if (p.kind === 'puff') { p.vx *= 1 - dt * 3; p.vy *= 1 - dt * 3; }
            if (p.kind === 'soul') p.vx += Math.sin((p.ph += dt * 3)) * dt * 2;
            p.x += p.vx * dt; p.y += p.vy * dt;
            if (p.vr) p.rot += p.vr * dt;
        }
        for (let i = this.text.length - 1; i >= 0; i--) { const t = this.text[i]; t.life -= dt; t.y += t.vy * dt; t.vy *= 1 - dt * 2; t.pop = Math.max(0, t.pop - dt); if (t.life <= 0) this.text.splice(i, 1); }
        for (let i = this.rings.length - 1; i >= 0; i--) { const r = this.rings[i]; r.life -= dt; if (r.life <= 0) this.rings.splice(i, 1); }
        for (let i = this.bolts.length - 1; i >= 0; i--) { const b = this.bolts[i]; b.life -= dt; if (b.life <= 0) this.bolts.splice(i, 1); }
    }

    /** Draw, with the context already in field px space; s = px per unit. */
    draw(ctx, s) {
        for (const r of this.rings) {
            const k = 1 - r.life / r.max;
            ctx.globalAlpha = Math.max(0, r.life / r.max);
            ctx.strokeStyle = r.color; ctx.lineWidth = r.width * s * (1 - k * 0.6);
            ctx.beginPath(); ctx.arc(r.x * s, r.y * s, r.r * s * (0.25 + k * 0.85), 0, Math.PI * 2); ctx.stroke();
        }
        ctx.globalAlpha = 1;
        for (const p of this.p) {
            const a = Math.min(1, p.life / (p.max * 0.4));
            ctx.globalAlpha = a;
            if (p.kind === 'confetti') {
                ctx.save(); ctx.translate(p.x * s, p.y * s); ctx.rotate(p.rot);
                ctx.fillStyle = p.color; ctx.fillRect(-p.size * s, -p.size * s * 0.5, p.size * s * 2, p.size * s);
                ctx.restore();
            } else if (p.kind === 'puff') {
                ctx.fillStyle = p.color;
                ctx.beginPath(); ctx.arc(p.x * s, p.y * s, p.size * s * (1.6 - p.life / p.max * 0.6), 0, Math.PI * 2); ctx.fill();
            } else if (p.kind === 'spark' || p.kind === 'soul' || p.kind === 'flame') {
                ctx.globalCompositeOperation = 'lighter';
                const rr = p.size * s * (p.kind === 'flame' ? 0.6 + p.life / p.max : 1);
                const g = ctx.createRadialGradient(p.x * s, p.y * s, 0, p.x * s, p.y * s, rr * 2);
                g.addColorStop(0, p.color); g.addColorStop(1, 'rgba(0,0,0,0)');
                ctx.fillStyle = g; ctx.beginPath(); ctx.arc(p.x * s, p.y * s, rr * 2, 0, Math.PI * 2); ctx.fill();
                ctx.globalCompositeOperation = 'source-over';
                if (p.kind === 'soul') {
                    // a little happy face
                    ctx.fillStyle = 'rgba(30,40,60,0.8)';
                    ctx.fillRect(p.x * s - rr * 0.35, p.y * s - rr * 0.2, rr * 0.16, rr * 0.22);
                    ctx.fillRect(p.x * s + rr * 0.2, p.y * s - rr * 0.2, rr * 0.16, rr * 0.22);
                }
            } else if (p.kind === 'stuffing') {
                ctx.fillStyle = p.color;
                ctx.beginPath(); ctx.arc(p.x * s, p.y * s, p.size * s, 0, Math.PI * 2); ctx.fill();
            }
        }
        ctx.globalAlpha = 1;
        ctx.lineCap = 'round';
        for (const b of this.bolts) {
            ctx.globalAlpha = b.life / b.max;
            for (const [w, c] of [[0.35, 'rgba(160,120,255,0.6)'], [0.12, '#f4eaff']]) {
                ctx.strokeStyle = c; ctx.lineWidth = w * s;
                ctx.beginPath(); b.pts.forEach(([x, y], i) => (i ? ctx.lineTo(x * s, y * s) : ctx.moveTo(x * s, y * s))); ctx.stroke();
            }
        }
        ctx.globalAlpha = 1;
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        for (const t of this.text) {
            const k = 1 + t.pop * 3;
            ctx.globalAlpha = Math.min(1, t.life / (t.max * 0.35));
            ctx.font = `${t.font === 'creep' ? '' : '700 '}${Math.round(t.size * s * k)}px ${t.font === 'creep' ? "Creepster, 'Fredoka', cursive" : "Fredoka, system-ui, sans-serif"}`;
            ctx.lineWidth = Math.max(2, t.size * s * 0.18); ctx.strokeStyle = '#1a0f16';
            ctx.strokeText(t.txt, t.x * s, t.y * s);
            ctx.fillStyle = t.color; ctx.fillText(t.txt, t.x * s, t.y * s);
        }
        ctx.globalAlpha = 1;
    }
}

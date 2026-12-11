// The juice: particles, shockwaves, comic words, score popups, screen shake, flashes and the zoom punch.
// All in field pixels. The view feeds it sim events; it never touches the sim. Math.random is fine here.

const R = Math.random;
const rr = (a, b) => a + R() * (b - a);

export const PALETTE = {
    bat: ['#b36bff', '#ffcf3a', '#ff7ad9'], manta: ['#8a6bff', '#ff9a3a', '#5ad1ff'], saucer: ['#c08bff', '#ffb347', '#ff5ea0'],
    tusk: ['#8f6bd6', '#ff8a3a', '#ffd23f'], gunship: ['#9aa3b5', '#ff9a3a', '#ffd23f'], mine: ['#a259ff', '#ff4a8a', '#ffd23f'],
    jelly: ['#c77dff', '#ff7a3a', '#ff9de2'], jellet: ['#d49bff', '#ffb36b'], elite: ['#7a4dff', '#ff3a5a', '#ffd23f'],
    boss: ['#ffd23f', '#ff7a1a', '#ffffff', '#ff4fd8'], player: ['#ff4a3a', '#ffd23f', '#ffffff', '#4dfcff'],
};
const WORDS = {
    small: ['POW!', 'ZAP!', 'BLAM!', 'POP!', 'WHAM!', 'BOP!'],
    big: ['KA-BOOM!', 'KRAKOOM!', 'BLAMMO!', 'KER-SPLAT!', 'WHAMMO!', 'KABLOOEY!'],
    boss: ['KA-BLAMMO!!', 'MEGA BOOM!!', 'SUPER SMASH!!'],
};

export class FX {
    constructor() {
        this.parts = [];      // { x, y, vx, vy, life, max, size, color, kind, drag, grav, rot, vr }
        this.rings = [];      // shockwaves { x, y, r, max, life, maxLife, color, width }
        this.texts = [];      // { x, y, text, life, max, size, color, stroke, vy, pop }
        this.trauma = 0;      // screen shake, 0..1 (shake = trauma²)
        this.flash = 0; this.flashColor = '#fff';
        this.zoom = 0;        // zoom punch, decays
        this.slowmo = 0;
        this.chromatic = 0;
        this.cap = 900;
    }

    clear() { this.parts.length = 0; this.rings.length = 0; this.texts.length = 0; this.trauma = 0; this.flash = 0; this.zoom = 0; }

    shake(a) { this.trauma = Math.min(1, this.trauma + a); }
    doFlash(a, color = '#fff') { if (a >= this.flash) { this.flash = a; this.flashColor = color; } }
    punch(a) { this.zoom = Math.max(this.zoom, a); }

    spark(x, y, n, colors, speed = 220, life = 0.5, size = 3) {
        for (let i = 0; i < n && this.parts.length < this.cap; i++) {
            const a = R() * Math.PI * 2, s = speed * rr(0.3, 1);
            this.parts.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: life * rr(0.6, 1.2), max: life, size: size * rr(0.6, 1.4), color: colors[(R() * colors.length) | 0], kind: 'spark', drag: 2.6, grav: 0 });
        }
    }
    debris(x, y, n, colors, speed = 180) {
        for (let i = 0; i < n && this.parts.length < this.cap; i++) {
            const a = R() * Math.PI * 2, s = speed * rr(0.4, 1);
            this.parts.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 40, life: rr(0.6, 1.2), max: 1.2, size: rr(3, 7), color: colors[(R() * colors.length) | 0], kind: 'chunk', drag: 1.2, grav: 260, rot: R() * 6, vr: rr(-12, 12) });
        }
    }
    smoke(x, y, n, size = 18, color = '#3a2a55') {
        for (let i = 0; i < n && this.parts.length < this.cap; i++) {
            this.parts.push({ x: x + rr(-8, 8), y: y + rr(-8, 8), vx: rr(-30, 30), vy: rr(-50, 10), life: rr(0.5, 1.0), max: 1.0, size: size * rr(0.6, 1.3), color, kind: 'smoke', drag: 1.5, grav: -20 });
        }
    }
    fireball(x, y, n, size = 22) {
        for (let i = 0; i < n && this.parts.length < this.cap; i++) {
            const a = R() * Math.PI * 2, s = rr(10, 90);
            this.parts.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: rr(0.25, 0.55), max: 0.55, size: size * rr(0.5, 1.2), color: R() < 0.5 ? '#ffd23f' : '#ff7a1a', kind: 'fire', drag: 3, grav: -30 });
        }
    }
    ring(x, y, max, color = '#fff', life = 0.45, width = 6) { this.rings.push({ x, y, r: 4, max, life, maxLife: life, color, width }); }
    word(x, y, text, size = 22, color = '#ffd23f', stroke = '#2a0a3a', life = 0.8) {
        if (this.texts.length > 40) this.texts.shift();
        this.texts.push({ x, y, text, life, max: life, size, color, stroke, vy: -40, rot: rr(-0.25, 0.25) });
    }

    // ------------------------------------------------------------------ recipes
    hit(x, y, boss) { this.spark(x, y, boss ? 2 : 3, ['#ffffff', '#ffe066', '#4dfcff'], 160, 0.22, 2); }
    pop(x, y, kind) {
        const c = PALETTE[kind] || PALETTE.bat;
        this.spark(x, y, 18, ['#ffffff', ...c], 260, 0.55, 3);
        this.fireball(x, y, 6, 18);
        this.debris(x, y, 5, c, 160);
        this.ring(x, y, 46, '#ffffff', 0.3, 4);
        if (R() < 0.35) this.word(x, y - 10, WORDS.small[(R() * WORDS.small.length) | 0], 18, '#fff27a');
        this.shake(0.06);
    }
    boom(x, y, kind) {
        const c = PALETTE[kind] || PALETTE.tusk;
        this.spark(x, y, 40, ['#ffffff', '#ffd23f', ...c], 380, 0.8, 4);
        this.fireball(x, y, 16, 34);
        this.debris(x, y, 14, c, 240);
        this.smoke(x, y, 8, 26);
        this.ring(x, y, 110, '#ffd23f', 0.45, 8);
        this.ring(x, y, 70, '#ffffff', 0.3, 5);
        this.word(x, y - 16, WORDS.big[(R() * WORDS.big.length) | 0], 26, '#ffd23f');
        this.shake(0.28);
        this.doFlash(0.18, '#fff6c8');
    }
    bossBoom(x, y, big) {
        this.spark(x, y, big ? 50 : 26, ['#ffffff', '#ffd23f', '#ff7a1a', '#ff4fd8'], big ? 460 : 300, 0.9, 5);
        this.fireball(x, y, big ? 22 : 12, big ? 46 : 32);
        this.debris(x, y, big ? 14 : 6, PALETTE.boss, 300);
        this.smoke(x, y, 5, 34);
        this.ring(x, y, big ? 160 : 90, big ? '#ffffff' : '#ffd23f', 0.5, big ? 10 : 6);
        this.shake(big ? 0.45 : 0.22);
        if (big) this.doFlash(0.35, '#fff');
    }
    bossDie(x, y) {
        this.bossBoom(x, y, true);
        this.ring(x, y, 520, '#ffffff', 1.1, 18);
        this.ring(x, y, 360, '#ffd23f', 0.9, 12);
        this.word(x, y, WORDS.boss[(R() * WORDS.boss.length) | 0], 40, '#ffffff', '#ff2a6a', 1.6);
        this.doFlash(1, '#ffffff');
        this.punch(0.16);
        this.shake(1);
        this.slowmo = 0.9;
    }
    playerDie(x, y) {
        this.spark(x, y, 60, PALETTE.player, 420, 1, 5);
        this.fireball(x, y, 18, 40);
        this.debris(x, y, 16, PALETTE.player, 260);
        this.ring(x, y, 200, '#ff4a3a', 0.7, 12);
        this.word(x, y - 20, 'KER-RUNCH!', 30, '#ff6a5a', '#1a0420', 1.2);
        this.shake(0.9);
        this.doFlash(0.7, '#ff3a3a');
        this.punch(0.08);
    }
    playerHurt(x, y) {
        this.spark(x, y, 24, ['#4dfcff', '#ffffff', '#ff4a3a'], 300, 0.5, 3);
        this.ring(x, y, 70, '#4dfcff', 0.35, 6);
        this.word(x, y - 22, 'OUCH!', 22, '#ff8a7a', '#1a0420', 0.8);
        this.shake(0.45);
        this.doFlash(0.35, '#ff2a4a');
    }
    bomb(x, y) {
        this.ring(x, y, 700, '#ffffff', 1.0, 30);
        this.ring(x, y, 560, '#4dfcff', 0.9, 18);
        this.ring(x, y, 420, '#ff4fd8', 0.8, 12);
        this.spark(x, y, 80, ['#ffffff', '#4dfcff', '#ff4fd8', '#ffd23f'], 600, 1, 5);
        this.word(x, y - 60, 'SMART BOMB!', 34, '#4dfcff', '#0a1440', 1.2);
        this.doFlash(0.9, '#e6fbff');
        this.shake(0.8);
        this.punch(0.06);
    }
    nova(x, y) {
        this.ring(x, y, 600, '#ffd23f', 1.0, 24);
        this.ring(x, y, 400, '#ffffff', 0.7, 14);
        this.spark(x, y, 70, ['#ffffff', '#ffd23f', '#ff7a1a'], 500, 0.9, 5);
        this.doFlash(0.8, '#fff2b0');
        this.shake(0.6);
        this.punch(0.1);
    }
    pickup(x, y, kind) {
        const col = { P: '#ff4a6a', S: '#7de8ff', B: '#ffb347', W: '#ffd23f', M: '#ffe14d', L: '#ff4a6a', R: '#fff27a', G: '#ff6b6b' }[kind] || '#fff';
        this.spark(x, y, kind === 'M' ? 6 : 16, ['#ffffff', col], 160, 0.4, 3);
        this.ring(x, y, kind === 'M' ? 22 : 40, col, 0.3, 3);
    }
    graze(x, y) { this.spark(x, y, 2, ['#ffffff', '#7df9ff'], 90, 0.2, 2); }

    // ------------------------------------------------------------------ update and draw
    update(dt) {
        this.trauma = Math.max(0, this.trauma - dt * 1.6);
        this.flash = Math.max(0, this.flash - dt * 3.2);
        this.zoom = Math.max(0, this.zoom - dt * 0.6);
        this.slowmo = Math.max(0, this.slowmo - dt);
        const P = this.parts;
        for (let i = P.length - 1; i >= 0; i--) {
            const p = P[i];
            p.life -= dt;
            if (p.life <= 0) { P[i] = P[P.length - 1]; P.pop(); continue; }
            const d = Math.exp(-p.drag * dt);
            p.vx *= d; p.vy = p.vy * d + p.grav * dt;
            p.x += p.vx * dt; p.y += p.vy * dt;
            if (p.vr) p.rot += p.vr * dt;
        }
        for (let i = this.rings.length - 1; i >= 0; i--) {
            const r = this.rings[i];
            r.life -= dt;
            if (r.life <= 0) { this.rings.splice(i, 1); continue; }
            const k = 1 - r.life / r.maxLife;
            r.r = 4 + (r.max - 4) * (1 - (1 - k) ** 3);
        }
        for (let i = this.texts.length - 1; i >= 0; i--) {
            const t = this.texts[i];
            t.life -= dt;
            if (t.life <= 0) { this.texts.splice(i, 1); continue; }
            t.y += t.vy * dt; t.vy *= Math.exp(-3 * dt);
        }
    }

    /** Shake offset for this frame, in field px. */
    offset(time) {
        const s = this.trauma * this.trauma * 14;
        return { x: Math.sin(time * 71) * s + Math.sin(time * 37) * s * 0.5, y: Math.cos(time * 63) * s + Math.sin(time * 29) * s * 0.5, rot: Math.sin(time * 41) * this.trauma * this.trauma * 0.025 };
    }

    drawBelow(ctx, glow) {
        // smoke under everything bright
        for (const p of this.parts) {
            if (p.kind !== 'smoke') continue;
            const k = p.life / p.max;
            ctx.globalAlpha = k * 0.55;
            ctx.fillStyle = p.color;
            ctx.beginPath(); ctx.arc(p.x, p.y, p.size * (1.6 - k * 0.6), 0, Math.PI * 2); ctx.fill();
        }
        ctx.globalAlpha = 1;
    }

    drawAbove(ctx, glow) {
        ctx.globalCompositeOperation = 'lighter';
        for (const p of this.parts) {
            const k = p.life / p.max;
            if (p.kind === 'spark') {
                ctx.globalAlpha = Math.min(1, k * 1.5);
                ctx.strokeStyle = p.color;
                ctx.lineWidth = p.size * k + 0.5;
                ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x - p.vx * 0.03, p.y - p.vy * 0.03); ctx.stroke();
            } else if (p.kind === 'fire') {
                ctx.globalAlpha = k;
                const g = p.color === '#ffd23f' ? glow.gold : glow.red;
                const s = p.size * (1.4 - k * 0.6);
                ctx.drawImage(g, p.x - s, p.y - s, s * 2, s * 2);
            }
        }
        ctx.globalCompositeOperation = 'source-over';
        for (const p of this.parts) {
            if (p.kind !== 'chunk') continue;
            ctx.globalAlpha = Math.min(1, p.life * 2);
            ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot);
            ctx.fillStyle = p.color; ctx.fillRect(-p.size / 2, -p.size / 3, p.size, p.size * 0.66);
            ctx.restore();
        }
        for (const r of this.rings) {
            const k = r.life / r.maxLife;
            ctx.globalAlpha = k;
            ctx.strokeStyle = r.color;
            ctx.lineWidth = r.width * k + 1;
            ctx.beginPath(); ctx.arc(r.x, r.y, r.r, 0, Math.PI * 2); ctx.stroke();
        }
        ctx.globalAlpha = 1;
    }

    drawTexts(ctx) {
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        for (const t of this.texts) {
            const age = t.max - t.life;
            const pop = age < 0.12 ? 0.4 + (age / 0.12) * 0.9 : age < 0.22 ? 1.3 - ((age - 0.12) / 0.1) * 0.3 : 1;
            ctx.globalAlpha = Math.min(1, t.life / 0.25);
            ctx.save();
            ctx.translate(t.x, t.y); ctx.rotate(t.rot); ctx.scale(pop, pop);
            ctx.font = `900 ${t.size}px "Bangers", "Impact", "Arial Black", sans-serif`;
            ctx.lineJoin = 'round';
            ctx.lineWidth = Math.max(4, t.size * 0.22);
            ctx.strokeStyle = t.stroke; ctx.strokeText(t.text, 0, 0);
            ctx.fillStyle = t.color; ctx.fillText(t.text, 0, 0);
            ctx.restore();
        }
        ctx.globalAlpha = 1;
    }
}

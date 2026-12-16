// The desktop view: a full-screen canvas behind the icons. It draws the teal desktop, your dragon in the space the
// icons leave free (asleep when you leave it alone), the other dragons in the sanctuary, eggs, the Bitlings and
// their buildings, and the sneezes that send pixel flames across the screen. Reads G; never writes it.

import { BUILDINGS, ELEMENTS } from '../sim/data.js';
import { dragon, stageOf } from '../sim/game.js';
import { SHEETS, dragonSheet, drawCell, blob } from './sprites.js';

const STAGE_SCALE = [1.1, 1.4, 1.7, 2.0];

export class Desk {
    constructor(canvas) {
        this.cv = canvas;
        this.ctx = canvas.getContext('2d');
        this.area = { x: 0, y: 60, w: 300, h: 300 };
        this.parts = [];
        this.idle = 0;               // seconds since you last did something on the desktop
        this.breathT = 0;
        this.sneezeDir = 1;
        this.hop = 0;
        this.dragonRect = null;
        this.kingdomT = 0;
        this.resize();
    }

    resize() {
        const vv = window.visualViewport;
        const w = Math.max(1, Math.round(vv ? vv.width : innerWidth));
        const h = Math.max(1, Math.round(vv ? vv.height : innerHeight));
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        if (w === this.w && h === this.h && dpr === this.dpr) return;
        this.w = w; this.h = h; this.dpr = dpr;
        this.cv.style.width = w + 'px';
        this.cv.style.height = h + 'px';
        this.cv.width = Math.round(w * dpr);
        this.cv.height = Math.round(h * dpr);
    }

    poke() { this.idle = 0; }

    /** Is a client point on the dragon? (pets it) */
    hitDragon(cx, cy) {
        const r = this.dragonRect, b = this.cv.getBoundingClientRect();
        if (!r) return false;
        const x = cx - b.left, y = cy - b.top;
        return x >= r.x + r.w * 0.12 && x <= r.x + r.w * 0.88 && y >= r.y + r.h * 0.2 && y <= r.y + r.h;
    }

    onEvents(G, events) {
        const r = this.dragonRect;
        const mx = r ? r.x + r.w * (this.sneezeDir > 0 ? 0.85 : 0.15) : this.w / 2, my = r ? r.y + r.h * 0.42 : this.h / 2;
        for (const e of events) {
            switch (e.type) {
                case 'sneeze':
                    if (e.dungeon) break;
                    this.sneezeDir = e.dir || 1;
                    this.breathT = 0.7;
                    this.idle = Math.min(this.idle, 10);
                    this.flames(G, e.dir || 1);
                    break;
                case 'pet': this.hop = 0.4; this.idle = 0; for (let i = 0; i < 6; i++) this.part(mx - 10 + Math.random() * 20, my - 20, (Math.random() - 0.5) * 40, -40 - Math.random() * 30, '♥', '#ff4080', 1.2); break;
                case 'feed': case 'ateFile': {
                    this.hop = 0.25; this.idle = 0;
                    const col = e.el ? ELEMENTS[e.el].colour : '#ffffff';
                    for (let i = 0; i < 12; i++) this.part(mx, my + 10, (Math.random() - 0.5) * 120, -60 - Math.random() * 60, null, col, 0.8, 200);
                    break;
                }
                case 'levelup': if (r) for (let i = 0; i < 24; i++) this.part(r.x + Math.random() * r.w, r.y + r.h, 0, -40 - Math.random() * 80, '✦', '#ffff60', 1.2); this.idle = 0; break;
                case 'change': case 'hatch': if (r) for (let i = 0; i < 40; i++) this.part(r.x + r.w / 2, r.y + r.h / 2, (Math.random() - 0.5) * 200, (Math.random() - 0.5) * 200, null, ELEMENTS[e.el]?.colour || '#fff', 1, 0); this.idle = 0; break;
                case 'build': case 'kingdom': this.kingdomT = 1.5; break;
                default: break;
            }
        }
    }

    part(x, y, vx, vy, ch, col, t, g = 0) { this.parts.push({ x, y, vx, vy, ch, col, t, max: t, g, sz: 3 + (Math.random() * 3 | 0) }); }

    /** A sneeze: a stream of pixel flames right across the screen, over the icons. */
    flames(G, dir) {
        const r = this.dragonRect;
        if (!r) return;
        const el = dragon(G).el;
        const cols = el === 'data' ? ['#ffffff', '#a0ffa0', '#60e0ff'] : [ELEMENTS[el].colour, '#ffffff', '#ffd040'];
        const x = r.x + r.w * (dir > 0 ? 0.88 : 0.12), y = r.y + r.h * 0.42;
        for (let i = 0; i < 140; i++) {
            const sp = 260 + Math.random() * 420;
            const a = (Math.random() - 0.5) * 0.5 + (dir > 0 ? 0 : Math.PI) - 0.15 * dir;
            this.parts.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, ch: null, col: cols[i % 3], t: 2.5, max: 2.5, g: -10, sz: 4 + (Math.random() * 5 | 0), delay: Math.random() * 0.5 });
        }
    }

    frame(G, dt, time) {
        this.resize();
        const { ctx } = this;
        ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
        ctx.imageSmoothingEnabled = false;
        this.idle += dt;
        this.breathT = Math.max(0, this.breathT - dt);
        this.hop = Math.max(0, this.hop - dt);
        this.kingdomT = Math.max(0, this.kingdomT - dt);

        // the desktop: teal with a faint dither, a brighter crown when the kingdom stands
        ctx.fillStyle = G && G.kingdom ? '#0a8a7a' : '#008080';
        ctx.fillRect(0, 0, this.w, this.h);
        ctx.fillStyle = 'rgba(0,0,0,0.07)';
        for (let y = 0; y < this.h; y += 4) for (let x = (y / 4) % 2 ? 2 : 0; x < this.w; x += 4) ctx.fillRect(x, y, 1, 1);
        if (!G) return;

        const A = this.area;
        if (A.w < 40 || A.h < 40) { this.dragonRect = null; this.drawParts(dt); return; }
        const band = Math.min(92, Math.max(54, A.h * 0.28));
        const showKingdom = G.apps.castle || G.folk > 0;
        const groundY = A.y + A.h - (showKingdom ? band : 8);

        // the active dragon, bottom-right of the free area
        const d = dragon(G);
        const st = stageOf(d);
        // the dragon grows with its stage, and with the room the screen gives it
        let size = Math.max(96, Math.min(150, Math.min(A.w, A.h) * 0.32)) * STAGE_SCALE[st];
        size = Math.min(size, (groundY - A.y) * 0.95, A.w * 0.6);
        size = Math.max(48, Math.floor(size));
        const asleep = this.idle > 25 || d.energy < 20;
        const pose = this.breathT > 0 ? 2 : asleep ? 1 : 0;
        const dx = A.x + A.w - size - Math.min(40, A.w * 0.08), dy = groundY - size + size * 0.06;
        const bob = pose === 1 ? Math.sin(time * 1.2) * 1.5 : Math.sin(time * 2.6) * 3 - this.hop * 40 * Math.sin(this.hop * Math.PI / 0.4);
        this.dragonRect = { x: dx, y: dy + bob, w: size, h: size };
        // a shadow
        ctx.fillStyle = 'rgba(0,0,0,0.25)';
        ctx.beginPath(); ctx.ellipse(dx + size / 2, groundY, size * 0.38, size * 0.07, 0, 0, Math.PI * 2); ctx.fill();
        // the other dragons in the sanctuary, small and asleep, to its left
        let ox = dx - 8;
        G.dragons.forEach((o, i) => {
            if (i === G.active) return;
            const s = Math.max(40, Math.floor(size * 0.5));
            if (ox - s < A.x) return;
            ox -= s;
            this.drawDragon(o, 1, ox, groundY - s + s * 0.06 + Math.sin(time + i) * 1, s, false);
            ox -= 4;
        });
        // eggs
        G.eggs.forEach((e, i) => {
            const s = 34, x = ox - s - i * (s + 4), y = groundY - s;
            if (x < A.x) return;
            if (G.apps.incub) { ctx.fillStyle = `rgba(255,140,60,${0.2 + 0.25 * (e.warmth / 100) * (0.6 + 0.4 * Math.sin(time * 3 + i))})`; ctx.beginPath(); ctx.arc(x + s / 2, y + s / 2, s * 0.6, 0, Math.PI * 2); ctx.fill(); }
            const wob = e.warmth > 80 ? Math.sin(time * 18) * 2 : 0;
            if (!drawCell(ctx, 'items', 6, x + wob, y, s, s)) blob(ctx, x, y, s, s, '#f0e0c0');
        });
        this.drawDragon(d, pose, dx, dy + bob, size, this.sneezeDir < 0 && this.breathT > 0);
        if (pose === 1) {
            ctx.fillStyle = '#e0f0ff'; ctx.font = `${Math.round(12 + size * 0.08)}px 'Pixelify Sans', monospace`;
            for (let k = 0; k < 3; k++) {
                const t = (time * 0.5 + k / 3) % 1;
                ctx.globalAlpha = 1 - t;
                ctx.fillText('z', dx + size * (0.75 + t * 0.2), dy + size * (0.3 - t * 0.35));
            }
            ctx.globalAlpha = 1;
        }

        if (showKingdom) this.drawKingdom(G, A, groundY, band, time, dx);
        this.drawParts(dt);
    }

    drawDragon(d, pose, x, y, size, flip) {
        const src = dragonSheet(d.el, d.el2);
        if (!src) { blob(this.ctx, x, y, size, size, ELEMENTS[d.el]?.colour || '#80ffa0', 'D'); return; }
        drawCell(this.ctx, 'dragons', stageOf(d) * 3 + pose, x, y, size, size, flip, src);
    }

    drawKingdom(G, A, groundY, band, time, dragonX) {
        const ctx = this.ctx;
        // the ground: a strip of grass growing between the icons
        ctx.fillStyle = G.kingdom ? '#2a9a4a' : '#1a7a5a';
        ctx.fillRect(A.x, groundY + 2, A.w, A.y + A.h - groundY - 2);
        ctx.fillStyle = 'rgba(255,255,255,0.08)';
        for (let x = A.x + ((time * 0) | 0); x < A.x + A.w; x += 6) ctx.fillRect(x, groundY + 2, 2, 2);
        const s = Math.min(64, band - 6);
        const perRow = Math.max(1, Math.floor(A.w / (s + 6)));
        const sorted = [...G.buildings].sort((a, b) => a.plot - b.plot);
        sorted.forEach((b, k) => {
            const big = b.type === 'castle';
            const bs = big ? s * 1.25 : s;
            const col = k % perRow, row = Math.floor(k / perRow);
            const x = A.x + 4 + col * (s + 6) - (big ? s * 0.12 : 0);
            const y = groundY + band - bs - 2 - row * (s * 0.5);
            const pop = this.kingdomT > 0 && k === sorted.length - 1 ? 1 + Math.sin(this.kingdomT * 10) * 0.08 : 1;
            if (!drawCell(ctx, 'kingdom', BUILDINGS[b.type].sprite, x, y - bs * (pop - 1), bs, bs * pop)) blob(ctx, x, y, bs, bs, '#c09060', 'B');
        });
        // Bitlings walking about
        const n = Math.min(G.folk, 24);
        const bw = 26;
        for (let i = 0; i < n; i++) {
            const span = A.w - bw;
            const sp = 14 + (i * 7) % 11;
            const ph = (time * sp + i * 97) % (span * 2);
            const right = ph < span;
            const x = A.x + (right ? ph : span * 2 - ph);
            const y = groundY + band * 0.55 - bw + ((i * 13) % Math.max(1, band * 0.35)) - Math.abs(Math.sin(time * 9 + i)) * 2;
            if (!drawCell(ctx, 'kingdom', 7, x, y, bw, bw, !right)) blob(ctx, x, y, bw, bw, '#ffe080');
        }
    }

    drawParts(dt) {
        const ctx = this.ctx;
        for (const p of this.parts) {
            if (p.delay > 0) { p.delay -= dt; continue; }
            p.t -= dt;
            p.x += p.vx * dt; p.y += p.vy * dt; p.vy += p.g * dt;
            ctx.globalAlpha = Math.max(0, Math.min(1, p.t / p.max * 2));
            ctx.fillStyle = p.col;
            if (p.ch) { ctx.font = "16px 'Pixelify Sans', sans-serif"; ctx.fillText(p.ch, p.x, p.y); }
            else ctx.fillRect(p.x | 0, p.y | 0, p.sz, p.sz);
        }
        ctx.globalAlpha = 1;
        this.parts = this.parts.filter((p) => p.t > 0 && p.x > -20 && p.x < this.w + 20 && p.y > -40 && p.y < this.h + 40);
    }
}

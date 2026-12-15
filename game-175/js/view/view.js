// The Canvas 2D view: reads G every frame and turns sim events into effects. Never changes G.
// The portrait field (FIELD.w × FIELD.h units) is fitted to the window under the HUD bar and drawn at device
// resolution, over the painted midway backdrop. Top to bottom: the Ringmaster's prize machine, the pusher tray
// (glass over its back half), the brass lip, a velvet rope, and the arena where the creeps walk.

import { FIELD, MACHINE_Y, LIP, TRAY, ARENA, FOES, PLAYER, TRAY_OBJ } from '../config.js';
import { Sprites } from './sprites.js';
import { Fx } from './fx.js';

const TAU = Math.PI * 2;
const HUD_H = 52;
const INK = '#1a0f16';
const img = (src) => { const i = new Image(); i.src = src; return i; };

export class View {
    constructor(canvas) {
        this.canvas = canvas;
        this.ctx = canvas.getContext('2d');
        this.sprites = new Sprites();
        this.fx = new Fx();
        this.bg = img('art/bg.webp');
        this.seen = new Map();     // per-creep view state: walk phase, facing, last x
        this.pw = { walk: 0, face: 1, lx: 0, ly: 0, trail: [] };
        this.chomp = 0;            // the machine's slot snapping open after a drop
        this.jackT = 0;            // jackpot light show
        this.talk = { t: 0, mood: '' };
        this.hitStop = 0;          // main reads and clears this
        this.shakeOn = true;
        this.sweepFx = null;
        this.time = 0;
        this.resize();
        const onResize = () => this.resize();
        window.addEventListener('resize', onResize);
        window.visualViewport?.addEventListener('resize', onResize);
    }

    resize() {
        const vv = window.visualViewport;
        const w = Math.max(1, Math.round(vv ? vv.width : innerWidth));
        const h = Math.max(1, Math.round(vv ? vv.height : innerHeight));
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        if (w === this.w && h === this.h && dpr === this.dpr) return;
        this.w = w; this.h = h; this.dpr = dpr;
        // CSS size in px, never 100vw/100vh; backing store at device pixels
        this.canvas.style.width = w + 'px';
        this.canvas.style.height = h + 'px';
        this.canvas.width = Math.round(w * dpr);
        this.canvas.height = Math.round(h * dpr);
        const top = HUD_H + 4;
        this.s = Math.min(w / FIELD.w, (h - top - 4) / FIELD.h);
        this.ox = Math.round((w - FIELD.w * this.s) / 2);
        // portrait phones: the field sits right under the HUD, and the spare room below is for the thumbs
        const spare = h - top - 4 - FIELD.h * this.s;
        this.oy = Math.round(top + (h > w ? Math.min(spare, 10) : spare / 2));
        this.bakeStatic();
    }

    /** Screen (client) px → world units, through the canvas's own rect. */
    toWorld(cx, cy) {
        const r = this.canvas.getBoundingClientRect();
        return { x: (cx - r.left - this.ox) / this.s, y: (cy - r.top - this.oy) / this.s };
    }
    /** World units → client px (for DOM overlays). */
    toScreen(x, y) {
        const r = this.canvas.getBoundingClientRect();
        return { x: r.left + this.ox + x * this.s, y: r.top + this.oy + y * this.s };
    }

    // ------------------------------------------------------------------ static layers, baked on resize
    bakeStatic() {
        const s = this.s, dpr = this.dpr;
        const mk = (wu, hu) => {
            const c = document.createElement('canvas');
            c.width = Math.ceil(wu * s * dpr); c.height = Math.ceil(hu * s * dpr);
            const x = c.getContext('2d'); x.scale(dpr * s, dpr * s);
            return [c, x];
        };
        // the arena floor: old boardwalk planks and the faded circus ring
        {
            const H = FIELD.h - LIP;
            const [c, x] = mk(FIELD.w, H);
            x.fillStyle = '#2a1c1f'; x.fillRect(0, 0, FIELD.w, H);
            for (let i = 0; i * 1.1 < H; i++) {
                x.fillStyle = i % 2 ? '#33222a' : '#2d1f25';
                x.fillRect(0, i * 1.1, FIELD.w, 1.05);
                x.fillStyle = 'rgba(0,0,0,0.35)'; x.fillRect(0, i * 1.1 + 1.05, FIELD.w, 0.05);
                for (let j = 0; j < 4; j++) { const xx = ((i * 7 + j * 5.3) % FIELD.w); x.fillRect(xx, i * 1.1, 0.05, 1.05); }
                for (let j = 0; j < 6; j++) { x.fillStyle = 'rgba(0,0,0,0.25)'; x.beginPath(); x.arc((i * 3.7 + j * 3.3) % FIELD.w, i * 1.1 + 0.5, 0.05, 0, TAU); x.fill(); }
            }
            // the ring
            x.strokeStyle = 'rgba(220,180,120,0.12)'; x.lineWidth = 0.35;
            x.beginPath(); x.ellipse(FIELD.w / 2, H * 0.55, 8.5, 6.5, 0, 0, TAU); x.stroke();
            x.strokeStyle = 'rgba(200,60,60,0.10)'; x.lineWidth = 0.18;
            x.beginPath(); x.ellipse(FIELD.w / 2, H * 0.55, 7.8, 5.9, 0, 0, TAU); x.stroke();
            // sawdust and popcorn litter
            for (let i = 0; i < 90; i++) { x.fillStyle = `rgba(230,200,150,${0.04 + (i % 5) * 0.015})`; x.beginPath(); x.arc((i * 7.31) % FIELD.w, (i * 3.17) % H, 0.06 + (i % 3) * 0.04, 0, TAU); x.fill(); }
            this.floor = c;
        }
        // the tray: scuffed steel with rivets, side cabinets in faded stripes
        {
            const H = LIP - MACHINE_Y;
            const [c, x] = mk(FIELD.w, H);
            for (let i = 0; i < FIELD.w; i += 1) { x.fillStyle = Math.floor(i) % 2 ? '#b23a36' : '#e8d5b0'; x.fillRect(i, 0, 1, H); }
            x.fillStyle = 'rgba(30,10,20,0.45)'; x.fillRect(0, 0, FIELD.w, H);
            const g = x.createLinearGradient(0, 0, 0, H);
            g.addColorStop(0, '#3c4a4c'); g.addColorStop(1, '#5c6b68');
            x.fillStyle = g; x.fillRect(TRAY.x0, 0, TRAY.x1 - TRAY.x0, H);
            x.strokeStyle = 'rgba(0,0,0,0.25)'; x.lineWidth = 0.04;
            for (let yy = 0.6; yy < H; yy += 0.9) { x.beginPath(); x.moveTo(TRAY.x0, yy); x.lineTo(TRAY.x1, yy); x.stroke(); }
            x.fillStyle = 'rgba(255,255,255,0.18)';
            for (let yy = 0.3; yy < H; yy += 1.8) for (let xx = TRAY.x0 + 0.4; xx < TRAY.x1; xx += 1.5) { x.beginPath(); x.arc(xx, yy, 0.06, 0, TAU); x.fill(); }
            // rust blotches
            for (let i = 0; i < 14; i++) { x.fillStyle = 'rgba(140,70,30,0.22)'; x.beginPath(); x.ellipse(TRAY.x0 + ((i * 5.7) % (TRAY.x1 - TRAY.x0)), (i * 2.3) % H, 0.6 + (i % 3) * 0.3, 0.3, i, 0, TAU); x.fill(); }
            // side rails
            for (const xx of [TRAY.x0, TRAY.x1]) {
                x.fillStyle = '#b08040'; x.fillRect(xx - 0.16, 0, 0.32, H);
                x.fillStyle = 'rgba(255,240,200,0.35)'; x.fillRect(xx - 0.12, 0, 0.08, H);
            }
            this.tray = c;
        }
    }

    // ------------------------------------------------------------------ events
    onEvents(G, events) {
        const fx = this.fx;
        let nums = 0;
        for (const e of events) {
            switch (e.type) {
                case 'shoot': fx.puff(G.player.x + Math.cos(e.a) * 0.6, G.player.y + Math.sin(e.a) * 0.6 - 0.2, { n: 2, size: 0.18, life: 0.25, color: 'rgba(255,240,220,0.6)', speed: 1 }); break;
                case 'hit':
                    fx.burst(e.x, e.y, { n: e.crit ? 7 : 3, speed: 5, size: 0.08, life: 0.3, kind: 'spark', colors: e.crit ? ['#ffd23f'] : ['#fff3d6'], grav: 0, up: 0 });
                    if (nums++ < 6 && e.src !== 'cloud') fx.num(e.x, e.y - 0.6, e.dmg, { color: e.crit ? '#ffd23f' : e.boss ? '#c9ffb0' : '#fff', crit: e.crit });
                    break;
                case 'kill': {
                    const big = e.big;
                    fx.burst(e.x, e.y, { n: big ? 34 : 12, speed: big ? 10 : 6.5, size: big ? 0.2 : 0.14, life: big ? 1.2 : 0.8 });
                    fx.burst(e.x, e.y, { n: big ? 14 : 5, speed: 3, size: 0.2, life: 0.6, kind: 'stuffing', colors: ['#fff6ea', '#f3e6d0'], grav: 8, up: 2 });
                    fx.ring(e.x, e.y, big ? 3 : 1.2, { color: '#fff3d6', life: 0.25, width: 0.14 });
                    fx.shake(big ? 0.35 : 0.05);
                    if (big) this.hitStop = Math.max(this.hitStop, 0.07);
                    break;
                }
                case 'sprout':
                    fx.puff(e.x, e.y + 0.4, { n: e.boss ? 14 : 4, size: e.boss ? 0.8 : 0.35, life: 0.45, color: 'rgba(200,180,160,0.5)' });
                    if (e.boss) { fx.shake(0.6); fx.big(FIELD.w / 2, LIP + 4, 'BIG TOP TEDDY!', { color: '#ffb36b', size: 1.5 }); }
                    break;
                case 'fall': if (e.kind !== 'creep') fx.burst(e.x, LIP, { n: 2, speed: 2, size: 0.07, life: 0.3, kind: 'spark', colors: ['#ffd23f'], grav: 0, up: 0 }); break;
                case 'drop': this.chomp = 1; fx.puff(e.x, MACHINE_Y, { n: 3, size: 0.3, life: 0.4, color: 'rgba(150,255,140,0.35)' }); break;
                case 'land': fx.puff(e.x, G.shelf.s + 0.6, { n: 2, size: 0.2, life: 0.3 }); break;
                case 'ticket': fx.burst(e.x, e.y, { n: 2, speed: 2.5, size: 0.08, life: 0.3, kind: 'spark', colors: ['#ffd23f'], grav: 0, up: 1 }); break;
                case 'jackpot':
                    this.jackT = 2;
                    fx.flash = 0.6; fx.shake(0.5);
                    fx.big(FIELD.w / 2, (MACHINE_Y + LIP) / 2 + 1, 'JACKPOT!', { color: '#ffd23f', size: 2.4, life: 1.8 });
                    for (let i = 0; i < 6; i++) fx.burst(2 + i * 3.2, LIP, { n: 10, speed: 7, size: 0.15, life: 1.1 });
                    break;
                case 'hurt':
                    fx.red = 0.8; fx.shake(0.3);
                    fx.num(e.x, e.y - 1, '-' + e.dmg, { color: '#ff5a5a', size: 0.7 });
                    this.hitStop = Math.max(this.hitStop, 0.06);
                    break;
                case 'revive': fx.ring(e.x, e.y, 4, { color: '#ffd23f', life: 0.6, width: 0.3 }); fx.big(e.x, e.y - 2, 'SECOND CHANCE!', { color: '#8aff7a', size: 1.1 }); fx.souls(e.x, e.y, 8); break;
                case 'dead': fx.shake(0.6); fx.puff(e.x ?? G.player.x, G.player.y, { n: 12, size: 0.5, life: 1, color: 'rgba(60,50,70,0.7)' }); break;
                case 'dash': this.pw.trail.length = 0; this.pw.dashT = 0.25; break;
                case 'fire': {
                    for (let i = 0; i < 26; i++) {
                        const a = e.a + (Math.random() - 0.5) * e.arc, d = Math.random() * e.range;
                        fx.add({ kind: 'flame', x: e.x + Math.cos(a) * 0.5, y: e.y + Math.sin(a) * 0.5, vx: Math.cos(a) * d * 3, vy: Math.sin(a) * d * 3, grav: -2, life: 0.35 + Math.random() * 0.2, max: 0.55, size: 0.3 + Math.random() * 0.3, color: Math.random() < 0.5 ? 'rgba(255,170,60,0.9)' : 'rgba(255,90,40,0.9)' });
                    }
                    break;
                }
                case 'slam': fx.ring(e.x, e.y, e.r * 1.1, { color: '#ffd23f', life: 0.35, width: 0.35 }); fx.puff(e.x, e.y + 0.4, { n: 8, size: 0.4, speed: 4 }); fx.shake(0.25); break;
                case 'zap': for (const p of e.pts) { fx.bolt(p.x + (Math.random() - 0.5) * 2, MACHINE_Y - 0.5, p.x, p.y); fx.burst(p.x, p.y, { n: 6, speed: 4, size: 0.1, life: 0.3, kind: 'spark', colors: ['#d8c4ff'], grav: 0, up: 0 }); } fx.flash = 0.25; fx.shake(0.2); break;
                case 'glass': fx.burst(e.x, e.y, { n: 2, speed: 2, size: 0.06, life: 0.2, kind: 'spark', colors: ['#dff8ff'], grav: 0, up: 0 }); break;
                case 'tslam': fx.ring(e.x, e.y, e.r, { color: '#ffb36b', life: 0.45, width: 0.4 }); fx.puff(e.x, e.y + 1, { n: 16, size: 0.6, speed: 5 }); fx.shake(0.6); break;
                case 'thud': fx.puff(e.x, e.y + 0.4, { n: e.big ? 10 : 2, size: e.big ? 0.6 : 0.2, life: 0.35 }); if (e.big) fx.shake(0.4); break;
                case 'eshoot': fx.burst(e.x, e.y, { n: 4, speed: 3, size: 0.1, life: 0.3, kind: 'spark', colors: ['#c79bff'], grav: 0, up: 0 }); break;
                case 'hats': fx.puff(e.x, e.y, { n: 3, size: 0.3, life: 0.3, color: 'rgba(160,255,140,0.4)' }); break;
                case 'sweep': this.sweepFx = { y: e.y, life: 0.3 }; fx.shake(0.4); break;
                case 'dive': fx.shake(0.2); break;
                case 'bossin': fx.flash = 0.5; fx.shake(0.8); fx.big(FIELD.w / 2, LIP + 5, 'THE RINGMASTER!', { color: '#b7ff6a', size: 1.5, life: 2.2 }); break;
                case 'bossphase': fx.flash = 0.6; fx.shake(0.5); break;
                case 'bossdie': fx.flash = 1; fx.shake(1); fx.burst(e.x, e.y, { n: 60, speed: 12, size: 0.22, life: 1.6 }); fx.souls(e.x, e.y, 70); fx.big(FIELD.w / 2, LIP + 6, 'FREEDOM!', { color: '#dff8ff', size: 2.2, life: 3 }); this.hitStop = 0.25; break;
                case 'bossdown': fx.souls(e.x, e.y, 30); fx.shake(0.8); fx.flash = 0.4; this.hitStop = 0.15; break;
                case 'clear':
                    fx.souls(FIELD.w / 2, MACHINE_Y, Math.min(60, e.souls));
                    if (!e.last) fx.big(FIELD.w / 2, LIP + 6, 'SHOW CLEAR!', { color: '#ffd23f', size: 1.8, life: 2.4 });
                    break;
                case 'prize': {
                    const t = e.kind === 'candy' ? ['+HEALTH', '#ff9ad5'] : e.kind === 'magnet' ? ['MAGNET!', '#ff6a5a'] : ['BOOM!', '#ffd23f'];
                    fx.big(e.x, e.y - 1.2, t[0], { color: t[1], size: 1, life: 1.1 });
                    fx.burst(e.x, e.y, { n: 16, speed: 6, size: 0.12, life: 0.7 });
                    break;
                }
                case 'boom': fx.ring(e.x, e.y, 9, { color: '#ffd23f', life: 0.5, width: 0.5 }); fx.flash = 0.5; fx.shake(0.6); break;
                case 'wavestart': case 'retry': this.seen.clear(); fx.clear(); break;
                case 'say': break;
                default: break;
            }
        }
    }

    /** Make the machine's face talk for a while (main calls this when Bleak speaks). */
    speak(secs, mood = '') { this.talk.t = secs; this.talk.mood = mood; }

    // ------------------------------------------------------------------ the frame
    frame(G, dt, time) {
        this.resize();
        this.time = time;
        const { ctx, s } = this;
        this.fx.update(dt);
        this.chomp = Math.max(0, this.chomp - dt * 5);
        this.jackT = Math.max(0, this.jackT - dt);
        this.talk.t = Math.max(0, this.talk.t - dt);
        if (this.sweepFx && (this.sweepFx.life -= dt) <= 0) this.sweepFx = null;

        ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
        this.drawBackdrop(ctx);

        // shake
        let sx = 0, sy = 0;
        if (this.shakeOn && this.fx.trauma > 0) {
            const k = this.fx.trauma ** 2 * 0.55 * s;
            sx = (Math.random() * 2 - 1) * k; sy = (Math.random() * 2 - 1) * k;
        }
        ctx.save();
        ctx.translate(this.ox + sx, this.oy + sy);
        ctx.lineJoin = 'round'; ctx.lineCap = 'round';

        // arena
        ctx.drawImage(this.floor, 0, LIP * s, FIELD.w * s, (FIELD.h - LIP) * s);
        this.drawLantern(ctx, G);
        this.drawAuras(ctx, G);
        this.drawItems(ctx, G);
        this.drawTelegraphs(ctx, G);
        this.drawFoes(ctx, G, dt);
        this.drawPlayer(ctx, G, dt);
        if (G.boss) this.drawBleak(ctx, G);
        this.drawShots(ctx, G);
        this.drawRope(ctx);

        // tray and machine
        this.drawTray(ctx, G, time);
        this.drawMachine(ctx, G, time);
        if (G.boss && G.boss.st === 'enter') this.drawBleak(ctx, G);

        this.fx.draw(ctx, s);
        this.drawDark(ctx, G);
        ctx.restore();

        // full-screen flashes
        if (this.fx.flash > 0) { ctx.fillStyle = `rgba(255,250,235,${this.fx.flash * 0.45})`; ctx.fillRect(0, 0, this.w, this.h); }
        if (this.fx.red > 0) {
            const g = ctx.createRadialGradient(this.w / 2, this.h / 2, Math.min(this.w, this.h) * 0.3, this.w / 2, this.h / 2, Math.max(this.w, this.h) * 0.75);
            g.addColorStop(0, 'rgba(255,0,0,0)'); g.addColorStop(1, `rgba(200,10,30,${this.fx.red * 0.55})`);
            ctx.fillStyle = g; ctx.fillRect(0, 0, this.w, this.h);
        }
    }

    drawBackdrop(ctx) {
        ctx.fillStyle = '#140b1c';
        ctx.fillRect(0, 0, this.w, this.h);
        const b = this.bg;
        if (b.complete && b.naturalWidth) {
            const k = Math.max(this.w / b.naturalWidth, this.h / b.naturalHeight);
            const bw = b.naturalWidth * k, bh = b.naturalHeight * k;
            ctx.globalAlpha = 0.55;
            ctx.drawImage(b, (this.w - bw) / 2, (this.h - bh) / 2, bw, bh);
            ctx.globalAlpha = 1;
        }
        // frame the field: a soft dark border around it
        const s = this.s;
        ctx.fillStyle = 'rgba(10,4,16,0.55)';
        ctx.fillRect(this.ox - 8, this.oy - 6, FIELD.w * s + 16, FIELD.h * s + 12);
    }

    drawLantern(ctx, G) {
        const p = G.player, s = this.s;
        const flick = 1 + Math.sin(this.time * 13) * 0.04 + Math.sin(this.time * 5.1) * 0.05;
        const r = 6.5 * s * flick;
        ctx.globalCompositeOperation = 'lighter';
        const g = ctx.createRadialGradient(p.x * s, p.y * s, 0, p.x * s, p.y * s, r);
        g.addColorStop(0, 'rgba(255,190,90,0.32)'); g.addColorStop(0.5, 'rgba(255,140,60,0.10)'); g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g;
        ctx.fillRect(0, LIP * s, FIELD.w * s, (FIELD.h - LIP) * s);
        ctx.globalCompositeOperation = 'source-over';
    }

    drawDark(ctx, G) {
        // the dark of the midway, lit by the lantern
        const p = G.player, s = this.s;
        const top = LIP * s, H = (FIELD.h - LIP) * s;
        const g = ctx.createRadialGradient(p.x * s, p.y * s, 3 * s, p.x * s, p.y * s, 16 * s);
        g.addColorStop(0, 'rgba(8,3,14,0)'); g.addColorStop(1, 'rgba(8,3,14,0.5)');
        ctx.fillStyle = g; ctx.fillRect(0, top, FIELD.w * s, H);
    }

    drawAuras(ctx, G) {
        const p = G.player, st = G.st, s = this.s;
        if (st.cloud.on && G.phase === 'wave') {
            const r = st.cloud.r * s;
            ctx.fillStyle = 'rgba(255,150,210,0.13)';
            ctx.beginPath();
            for (let i = 0; i <= 24; i++) {
                const a = (i / 24) * TAU, rr = r * (1 + Math.sin(a * 5 + this.time * 2) * 0.05);
                const x = p.x * s + Math.cos(a) * rr, y = p.y * s + Math.sin(a) * rr;
                i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
            }
            ctx.fill();
            ctx.strokeStyle = 'rgba(255,190,230,0.35)'; ctx.lineWidth = 2; ctx.stroke();
        }
    }

    drawRope(ctx) {
        const s = this.s, y = (ARENA.top - 0.45) * s;
        ctx.strokeStyle = '#7a1424'; ctx.lineWidth = 0.16 * s;
        for (let x = 0; x < FIELD.w; x += 5) {
            ctx.beginPath(); ctx.moveTo(x * s, y); ctx.quadraticCurveTo((x + 2.5) * s, y + 0.5 * s, (x + 5) * s, y); ctx.stroke();
        }
        for (let x = 0; x <= FIELD.w; x += 5) {
            ctx.fillStyle = '#b08040'; ctx.fillRect(x * s - 0.08 * s, y - 0.1 * s, 0.16 * s, 0.6 * s);
            ctx.beginPath(); ctx.arc(x * s, y - 0.12 * s, 0.16 * s, 0, TAU); ctx.fillStyle = '#e0b060'; ctx.fill();
        }
    }

    // ------------------------------------------------------------------ the tray
    drawTray(ctx, G, time) {
        const s = this.s;
        ctx.drawImage(this.tray, 0, MACHINE_Y * s, FIELD.w * s, (LIP - MACHINE_Y) * s);
        // the shelf: the pusher block sweeping back and forth
        const sh = G.shelf.s;
        const x0 = TRAY.x0 * s, w = (TRAY.x1 - TRAY.x0) * s;
        ctx.fillStyle = '#6a1c22'; ctx.fillRect(x0, MACHINE_Y * s, w, (sh - MACHINE_Y) * s);
        for (let i = 0; i < 10; i++) { ctx.fillStyle = i % 2 ? 'rgba(232,213,176,0.25)' : 'rgba(0,0,0,0.1)'; ctx.fillRect(x0 + (w * i) / 10, MACHINE_Y * s, w / 10, (sh - MACHINE_Y) * s); }
        ctx.fillStyle = '#b08040'; ctx.fillRect(x0, sh * s - 0.28 * s, w, 0.28 * s);
        ctx.fillStyle = 'rgba(255,240,200,0.5)'; ctx.fillRect(x0, sh * s - 0.28 * s, w, 0.06 * s);
        ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fillRect(x0, sh * s, w, 0.18 * s);

        // what's on the tray, back to front
        const things = G.tray.slice().sort((a, b) => a.y - b.y);
        for (const o of things) {
            let x = o.x, y = o.y, sc = 1;
            if (o.drop > 0) {
                const k = 1 - o.drop / 0.35;
                y = MACHINE_Y - 0.2 + (sh + o.r - MACHINE_Y + 0.2) * k;
                sc = 0.6 + 0.4 * k;
            }
            if (o.kind === 'ticket') this.drawTicket(ctx, x * s, y * s, s, o.id, o.val, sc);
            else if (o.kind === 'prize') this.drawPrize(ctx, o.prize, x * s, y * s, s * sc, time);
            else {
                const jig = Math.sin(time * 9 + o.id) * 0.03;
                ctx.fillStyle = 'rgba(0,0,0,0.3)';
                ctx.beginPath(); ctx.ellipse(x * s, (y + o.r * 0.7) * s, o.r * s * 0.9, o.r * s * 0.3, 0, 0, TAU); ctx.fill();
                const open = y + o.r > TRAY.open;
                this.sprites.creep(ctx, o.type, x * s, y * s, o.r * s * sc, { legs: 0, sleep: !open, flash: false, tilt: jig, face: o.id % 2 ? 1 : -1 });
            }
        }

        // the glass over the back of the tray
        const gy = TRAY.open * s;
        ctx.fillStyle = 'rgba(170,220,255,0.10)';
        ctx.fillRect(x0, MACHINE_Y * s, w, gy - MACHINE_Y * s);
        ctx.strokeStyle = 'rgba(230,250,255,0.18)'; ctx.lineWidth = 0.25 * s;
        for (let i = 0; i < 5; i++) {
            const xx = x0 + w * (0.08 + i * 0.22);
            ctx.beginPath(); ctx.moveTo(xx, MACHINE_Y * s + 0.2 * s); ctx.lineTo(xx + 1.2 * s, gy - 0.2 * s); ctx.stroke();
        }
        // a crack in the glass
        ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(x0 + w * 0.72, MACHINE_Y * s + 0.4 * s); ctx.lineTo(x0 + w * 0.76, MACHINE_Y * s + 1.6 * s); ctx.lineTo(x0 + w * 0.73, MACHINE_Y * s + 2.6 * s); ctx.moveTo(x0 + w * 0.76, MACHINE_Y * s + 1.6 * s); ctx.lineTo(x0 + w * 0.81, MACHINE_Y * s + 2.1 * s); ctx.stroke();
        ctx.fillStyle = '#b08040'; ctx.fillRect(x0 - 0.1 * s, gy - 0.12 * s, w + 0.2 * s, 0.22 * s);
        ctx.fillStyle = 'rgba(255,240,200,0.45)'; ctx.fillRect(x0 - 0.1 * s, gy - 0.12 * s, w + 0.2 * s, 0.06 * s);

        // the lip, with chasing bulbs
        const ly = LIP * s;
        ctx.fillStyle = '#8a5a2a'; ctx.fillRect(0, ly - 0.1 * s, FIELD.w * s, 0.5 * s);
        ctx.fillStyle = '#d6a94a'; ctx.fillRect(0, ly - 0.1 * s, FIELD.w * s, 0.14 * s);
        this.bulbs(ctx, 0.5, FIELD.w - 0.5, LIP + 0.18, 0.85, time, 0);
    }

    bulbs(ctx, x0, x1, y, step, time, off) {
        const s = this.s;
        const n = Math.round((x1 - x0) / step);
        const jack = this.jackT > 0;
        for (let i = 0; i <= n; i++) {
            const x = x0 + (i * (x1 - x0)) / n;
            // most bulbs are dead; the live ones chase
            const dead = !jack && ((i * 7 + off) % 5 === 0);
            const on = jack ? (Math.floor(time * 12) + i) % 2 === 0 : (Math.floor(time * 4) + i + off) % 3 === 0;
            ctx.beginPath(); ctx.arc(x * s, y * s, 0.13 * s, 0, TAU);
            ctx.fillStyle = dead ? '#3a2a22' : on ? '#fff0b0' : '#a07040';
            ctx.fill();
            if (on && !dead) {
                ctx.globalCompositeOperation = 'lighter';
                ctx.fillStyle = jack ? 'rgba(255,220,90,0.4)' : 'rgba(255,200,110,0.22)';
                ctx.beginPath(); ctx.arc(x * s, y * s, 0.35 * s, 0, TAU); ctx.fill();
                ctx.globalCompositeOperation = 'source-over';
            }
        }
    }

    drawTicket(ctx, x, y, s, id, val = 1, sc = 1) {
        const n = Math.min(3, Math.max(1, Math.round(val)));
        for (let k = n - 1; k >= 0; k--) {
            ctx.save();
            ctx.translate(x + k * 0.08 * s, y - k * 0.1 * s);
            ctx.rotate(((id * 37) % 60 - 30) / 60 * 0.9);
            const w = 0.78 * s * sc, h = 0.46 * s * sc;
            ctx.fillStyle = k ? '#d88a2a' : '#ffb648';
            ctx.strokeStyle = INK; ctx.lineWidth = Math.max(1, 0.06 * s);
            ctx.beginPath(); ctx.roundRect(-w / 2, -h / 2, w, h, h * 0.18); ctx.fill(); ctx.stroke();
            ctx.fillStyle = '#c8243a';
            ctx.beginPath(); ctx.arc(-w / 2, 0, h * 0.18, -Math.PI / 2, Math.PI / 2); ctx.arc(w / 2, 0, h * 0.18, Math.PI / 2, Math.PI * 1.5); ctx.fill();
            ctx.strokeStyle = 'rgba(120,40,20,0.6)'; ctx.setLineDash([2, 2]); ctx.beginPath(); ctx.moveTo(w * 0.18, -h / 2); ctx.lineTo(w * 0.18, h / 2); ctx.stroke(); ctx.setLineDash([]);
            ctx.restore();
        }
    }

    drawPrize(ctx, kind, x, y, s, time) {
        ctx.save();
        ctx.translate(x, y);
        ctx.lineWidth = Math.max(1.2, 0.07 * s); ctx.strokeStyle = INK;
        ctx.globalCompositeOperation = 'lighter';
        const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 0.9 * s);
        g.addColorStop(0, 'rgba(255,230,140,0.35)'); g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, 0.9 * s * (1 + Math.sin(time * 6) * 0.1), 0, TAU); ctx.fill();
        ctx.globalCompositeOperation = 'source-over';
        if (kind === 'candy') {
            ctx.fillStyle = '#eadcc0'; ctx.fillRect(-0.05 * s, 0, 0.1 * s, 0.55 * s);
            for (const [xx, yy, r] of [[0, -0.2, 0.38], [-0.25, 0, 0.26], [0.25, 0, 0.26], [0, 0.08, 0.26]]) { ctx.beginPath(); ctx.arc(xx * s, yy * s, r * s, 0, TAU); ctx.fillStyle = '#ff9ad5'; ctx.fill(); }
            ctx.beginPath(); ctx.arc(0, -0.1 * s, 0.45 * s, 0, TAU); ctx.stroke();
        } else if (kind === 'magnet') {
            ctx.lineWidth = 0.24 * s; ctx.strokeStyle = '#e8433a';
            ctx.beginPath(); ctx.arc(0, -0.05 * s, 0.3 * s, Math.PI, 0); ctx.lineTo(0.3 * s, 0.3 * s); ctx.moveTo(-0.3 * s, -0.05 * s); ctx.lineTo(-0.3 * s, 0.3 * s); ctx.stroke();
            ctx.fillStyle = '#e8e8f0'; ctx.fillRect(-0.42 * s, 0.24 * s, 0.24 * s, 0.14 * s); ctx.fillRect(0.18 * s, 0.24 * s, 0.24 * s, 0.14 * s);
        } else {
            ctx.rotate(-0.5);
            ctx.fillStyle = '#5ad1ff'; ctx.beginPath(); ctx.roundRect(-0.14 * s, -0.4 * s, 0.28 * s, 0.7 * s, 0.05 * s); ctx.fill(); ctx.stroke();
            ctx.fillStyle = '#e8433a'; ctx.beginPath(); ctx.moveTo(-0.17 * s, -0.4 * s); ctx.lineTo(0, -0.62 * s); ctx.lineTo(0.17 * s, -0.4 * s); ctx.closePath(); ctx.fill(); ctx.stroke();
            ctx.fillStyle = '#ffd23f'; ctx.fillRect(-0.14 * s, -0.1 * s, 0.28 * s, 0.1 * s);
            ctx.strokeStyle = '#d6a94a'; ctx.beginPath(); ctx.moveTo(0, 0.3 * s); ctx.lineTo(0, 0.6 * s); ctx.stroke();
        }
        ctx.restore();
    }

    // ------------------------------------------------------------------ the machine
    drawMachine(ctx, G, time) {
        const s = this.s, W = FIELD.w * s, H = MACHINE_Y * s;
        // cabinet
        const g = ctx.createLinearGradient(0, 0, 0, H);
        g.addColorStop(0, '#4a1622'); g.addColorStop(1, '#2a0c14');
        ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
        for (let i = 0; i < 20; i++) { ctx.fillStyle = i % 2 ? 'rgba(232,213,176,0.10)' : 'rgba(0,0,0,0)'; ctx.fillRect(i * s, 0, s, H); }
        ctx.fillStyle = '#b08040'; ctx.fillRect(0, 0, W, 0.22 * s); ctx.fillRect(0, H - 0.25 * s, W, 0.25 * s);
        ctx.fillStyle = 'rgba(255,240,200,0.35)'; ctx.fillRect(0, 0, W, 0.06 * s);
        this.bulbs(ctx, 0.5, FIELD.w - 0.5, 0.11, 0.95, time, 2);
        // the slot the creeps tumble out of
        const open = 0.35 + this.chomp * 0.4;
        ctx.fillStyle = '#0a0408';
        ctx.beginPath(); ctx.roundRect(TRAY.x0 * s, H - 0.25 * s - open * s, (TRAY.x1 - TRAY.x0) * s, open * s + 0.1 * s, 0.2 * s); ctx.fill();
        ctx.fillStyle = 'rgba(150,255,140,0.25)'; ctx.fillRect(TRAY.x0 * s, H - 0.28 * s, (TRAY.x1 - TRAY.x0) * s, 0.05 * s);
        // flaps like teeth
        ctx.fillStyle = '#d8ccb0';
        for (let x = TRAY.x0 + 0.4; x < TRAY.x1 - 0.2; x += 0.9) {
            ctx.beginPath(); ctx.moveTo(x * s, H - 0.25 * s - open * s); ctx.lineTo((x + 0.35) * s, H - 0.25 * s - open * s); ctx.lineTo((x + 0.175) * s, H - 0.25 * s - open * s + 0.28 * s); ctx.closePath(); ctx.fill();
        }
        // side wheels of fortune, turning
        for (const [cx, dir] of [[2.2, 1], [FIELD.w - 2.2, -1]]) {
            ctx.save(); ctx.translate(cx * s, 1.4 * s); ctx.rotate(time * 0.7 * dir);
            for (let i = 0; i < 8; i++) {
                ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, 0.95 * s, (i * TAU) / 8, ((i + 1) * TAU) / 8); ctx.closePath();
                ctx.fillStyle = ['#b23a36', '#e8d5b0', '#2f6f8f', '#e8d5b0'][i % 4]; ctx.fill();
            }
            ctx.lineWidth = 0.1 * s; ctx.strokeStyle = '#b08040'; ctx.beginPath(); ctx.arc(0, 0, 0.95 * s, 0, TAU); ctx.stroke();
            ctx.beginPath(); ctx.arc(0, 0, 0.15 * s, 0, TAU); ctx.fillStyle = '#d6a94a'; ctx.fill();
            ctx.restore();
        }
        // the dome, and the Ringmaster's face in it
        const cx = FIELD.w / 2 * s, cy = 1.25 * s, r = 1.75 * s;
        const left = G.boss && G.boss.kind === 'bleak';
        const done = G.phase === 'won' || (G.wave === 9 && !G.boss && G.endT > 0);
        ctx.save();
        ctx.beginPath(); ctx.arc(cx, cy, r, 0, TAU); ctx.clip();
        const dg = ctx.createRadialGradient(cx, cy - r * 0.3, r * 0.1, cx, cy, r);
        dg.addColorStop(0, done ? '#2a2a3a' : '#2c4a2a'); dg.addColorStop(1, '#0a120a');
        ctx.fillStyle = dg; ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
        if (!left && !done) this.drawFace(ctx, cx, cy + r * 0.15, r * 0.8, time);
        else if (!done) {
            // an empty swirl: he's out
            ctx.strokeStyle = 'rgba(160,255,140,0.35)'; ctx.lineWidth = 0.12 * s;
            for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.arc(cx, cy, r * (0.3 + i * 0.22), time * (1 + i * 0.5), time * (1 + i * 0.5) + 2.5); ctx.stroke(); }
        }
        ctx.restore();
        ctx.lineWidth = 0.18 * s; ctx.strokeStyle = '#b08040'; ctx.beginPath(); ctx.arc(cx, cy, r, 0, TAU); ctx.stroke();
        ctx.strokeStyle = 'rgba(255,255,255,0.3)'; ctx.lineWidth = 0.1 * s; ctx.beginPath(); ctx.arc(cx, cy, r * 0.82, -2.6, -1.9); ctx.stroke();
        if (done) {
            ctx.strokeStyle = 'rgba(255,255,255,0.6)'; ctx.lineWidth = 1.5;
            ctx.beginPath(); ctx.moveTo(cx - r * 0.2, cy - r); ctx.lineTo(cx, cy - r * 0.2); ctx.lineTo(cx - r * 0.4, cy + r * 0.4); ctx.moveTo(cx, cy - r * 0.2); ctx.lineTo(cx + r * 0.5, cy + r * 0.1); ctx.stroke();
        }
    }

    drawFace(ctx, x, y, r, time) {
        const talking = this.talk.t > 0;
        const mood = this.talk.mood;
        const jaw = talking ? Math.abs(Math.sin(time * 13)) * 0.35 + 0.1 : 0.05 + Math.sin(time * 1.5) * 0.03;
        ctx.save();
        ctx.translate(x, y + Math.sin(time * 1.8) * r * 0.04);
        ctx.shadowColor = '#b7ff6a'; ctx.shadowBlur = r * 0.4;
        ctx.fillStyle = 'rgba(190,255,170,0.85)';
        ctx.beginPath(); ctx.ellipse(0, 0, r * 0.62, r * 0.72, 0, 0, TAU); ctx.fill();
        ctx.shadowBlur = 0;
        ctx.fillStyle = INK;
        const angry = mood === 'angry';
        for (const sd of [-1, 1]) {
            ctx.beginPath(); ctx.ellipse(sd * r * 0.24, -r * 0.18, r * 0.12, r * (angry ? 0.08 : 0.15), sd * 0.3, 0, TAU); ctx.fill();
            ctx.fillStyle = angry ? '#ff5a5a' : '#b7ff6a'; ctx.beginPath(); ctx.arc(sd * r * 0.24, -r * 0.17, r * 0.05, 0, TAU); ctx.fill(); ctx.fillStyle = INK;
            ctx.lineWidth = r * 0.07; ctx.strokeStyle = INK;
            ctx.beginPath(); ctx.moveTo(sd * r * 0.42, -r * (angry ? 0.3 : 0.42)); ctx.lineTo(sd * r * 0.1, -r * (angry ? 0.22 : 0.36)); ctx.stroke();
        }
        // mouth
        ctx.beginPath(); ctx.moveTo(-r * 0.35, r * 0.18); ctx.quadraticCurveTo(0, r * (0.25 + jaw * 1.4), r * 0.35, r * 0.18); ctx.quadraticCurveTo(0, r * 0.3, -r * 0.35, r * 0.18); ctx.fill();
        ctx.fillStyle = '#f6efe4';
        for (let i = -2; i <= 2; i++) ctx.fillRect(i * r * 0.12 - r * 0.04, r * 0.2, r * 0.08, r * 0.07);
        // mustache
        ctx.lineWidth = r * 0.1; ctx.strokeStyle = INK;
        ctx.beginPath(); ctx.moveTo(0, r * 0.08); ctx.quadraticCurveTo(-r * 0.3, -r * 0.02, -r * 0.5, r * 0.15); ctx.moveTo(0, r * 0.08); ctx.quadraticCurveTo(r * 0.3, -r * 0.02, r * 0.5, r * 0.15); ctx.stroke();
        // hat
        ctx.fillStyle = '#1e1822';
        ctx.beginPath(); ctx.ellipse(0, -r * 0.62, r * 0.68, r * 0.12, 0, 0, TAU); ctx.fill();
        ctx.fillRect(-r * 0.4, -r * 1.3, r * 0.8, r * 0.7);
        ctx.fillStyle = '#a3262c'; ctx.fillRect(-r * 0.4, -r * 0.82, r * 0.8, r * 0.12);
        ctx.restore();
    }

    // ------------------------------------------------------------------ the arena
    drawItems(ctx, G) {
        const s = this.s;
        for (const it of G.items) {
            ctx.fillStyle = 'rgba(0,0,0,0.3)';
            ctx.beginPath(); ctx.ellipse(it.x * s, (it.y + 0.15) * s, 0.3 * s, 0.1 * s, 0, 0, TAU); ctx.fill();
            if (it.kind === 'ticket') this.drawTicket(ctx, it.x * s, (it.y - it.h) * s, s * 0.8, it.id, 1);
            else this.drawPrize(ctx, it.kind, it.x * s, (it.y - it.h - 0.2) * s, s, this.time);
        }
    }

    drawTelegraphs(ctx, G) {
        const s = this.s, t = this.time;
        for (const f of G.foes) {
            if (f.type === 'teddy' && f.st === 'wind') {
                const k = 1 - f.st_t / 0.95;
                ctx.fillStyle = `rgba(255,60,60,${0.12 + k * 0.2})`;
                ctx.beginPath(); ctx.arc(f.x * s, f.y * s, 3.4 * s, 0, TAU); ctx.fill();
                ctx.strokeStyle = `rgba(255,90,90,${0.5 + Math.sin(t * 30) * 0.3})`; ctx.lineWidth = 3;
                ctx.beginPath(); ctx.arc(f.x * s, f.y * s, 3.4 * s * k, 0, TAU); ctx.stroke();
            }
            if (f.type === 'horse' && f.st === 'wind') {
                ctx.strokeStyle = 'rgba(255,80,80,0.5)'; ctx.lineWidth = 0.5 * s;
                ctx.beginPath(); ctx.moveTo(f.x * s, f.y * s); ctx.lineTo((f.x + Math.cos(f.dir) * 7) * s, (f.y + Math.sin(f.dir) * 7) * s); ctx.stroke();
            }
        }
        const B = G.boss;
        if (B && B.sweep) {
            const k = 1 - B.sweep.t / 1.1;
            ctx.fillStyle = `rgba(255,40,60,${0.15 + k * 0.25 + Math.sin(t * 25) * 0.05})`;
            ctx.fillRect(0, (B.sweep.y - 0.95) * s, FIELD.w * s, 1.9 * s);
            ctx.strokeStyle = 'rgba(255,120,120,0.8)'; ctx.lineWidth = 2;
            ctx.strokeRect(0, (B.sweep.y - 0.95) * s, FIELD.w * s * k, 1.9 * s);
        }
        if (this.sweepFx) {
            ctx.fillStyle = `rgba(255,240,220,${this.sweepFx.life * 2})`;
            ctx.fillRect(0, (this.sweepFx.y - 0.95) * s, FIELD.w * s, 1.9 * s);
        }
        if (B && B.dive && B.dive.st === 'go') {
            ctx.strokeStyle = 'rgba(255,60,60,0.6)'; ctx.lineWidth = 3; ctx.setLineDash([8, 6]);
            ctx.beginPath(); ctx.arc(B.dive.tx * s, B.dive.ty * s, 1.4 * s, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
        }
    }

    drawFoes(ctx, G, dt) {
        const s = this.s, t = this.time;
        const list = G.foes.slice().sort((a, b) => a.y - b.y);
        for (const f of list) {
            let v = this.seen.get(f.id);
            if (!v) { v = { lx: f.x, ly: f.y, walk: Math.random() * 6, face: 1 }; this.seen.set(f.id, v); }
            const dx = f.x - v.lx, dy = f.y - v.ly;
            const moved = Math.hypot(dx, dy);
            v.walk += moved * 4.5;
            if (Math.abs(dx) > 0.005) v.face = dx > 0 ? 1 : -1;
            v.lx = f.x; v.ly = f.y;
            const r = f.r * s;
            const legs = f.sprout > 0 ? Math.max(0, 1 - f.sprout / 0.45) : 1;
            let squash = 0, lift = 0, tilt = 0;
            if (f.type === 'jack') { lift = f.st === 'hop' ? Math.sin((1 - f.st_t / 0.36) * Math.PI) * 1.2 : 0; squash = f.st === 'hop' ? -0.3 : Math.max(0, 0.3 - f.ct) ; }
            if (f.st === 'wind') { tilt = Math.sin(t * 40) * 0.12; squash = 0.25; }
            if (f.type === 'balloon') tilt = Math.sin(f.ph * 4) * 0.25;
            if (f.type === 'bumper') tilt = Math.sin(t * 3 + f.id) * 0.1;
            if (f.st === 'dash') tilt = v.face * 0.25;
            // shadow
            ctx.fillStyle = 'rgba(0,0,0,0.35)';
            ctx.beginPath(); ctx.ellipse(f.x * s, (f.y + f.r * 0.6) * s, r * 0.9, r * 0.3, 0, 0, TAU); ctx.fill();
            this.sprites.creep(ctx, f.type, f.x * s, (f.y - lift) * s, r, { walk: v.walk, legs, flash: f.flash > 0, face: v.face, squash, tilt });
            if (f.slow > 0 || f.cloudAcc > 0) { /* sticky: drawn by the cloud */ }
            if (f.type === 'teddy') {
                // the boss bar over the teddy
                const w = 3 * s, k = Math.max(0, f.hp / f.max);
                ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillRect(f.x * s - w / 2, (f.y - 2.4) * s, w, 0.25 * s);
                ctx.fillStyle = '#ff8a4a'; ctx.fillRect(f.x * s - w / 2, (f.y - 2.4) * s, w * k, 0.25 * s);
            }
            if (f.type === 'horse' && f.st === 'wind') this.bang(ctx, f.x * s, (f.y - 1.4) * s, s);
        }
        if (this.seen.size > 400) this.seen.clear();
    }

    bang(ctx, x, y, s) {
        ctx.font = `${Math.round(0.9 * s)}px Creepster, cursive`;
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.lineWidth = 3; ctx.strokeStyle = INK; ctx.strokeText('!', x, y);
        ctx.fillStyle = '#ff5a5a'; ctx.fillText('!', x, y);
    }

    drawPlayer(ctx, G, dt) {
        const p = G.player, s = this.s, pw = this.pw;
        const moved = Math.hypot(p.x - pw.lx, p.y - pw.ly);
        pw.walk += moved * 3.2;
        if (Math.abs(p.vx) > 0.2) pw.face = p.vx > 0 ? 1 : -1;
        pw.lx = p.x; pw.ly = p.y;
        if (p.dash > 0) { pw.trail.push({ x: p.x, y: p.y, life: 0.25 }); }
        for (let i = pw.trail.length - 1; i >= 0; i--) {
            const tr = pw.trail[i];
            tr.life -= dt;
            if (tr.life <= 0) { pw.trail.splice(i, 1); continue; }
            ctx.globalAlpha = tr.life * 1.6;
            ctx.fillStyle = 'rgba(120,200,255,0.5)';
            ctx.beginPath(); ctx.arc(tr.x * s, (tr.y - 0.3) * s, 0.5 * s, 0, TAU); ctx.fill();
        }
        ctx.globalAlpha = 1;
        // pins orbit
        const st = G.st;
        for (let i = 0; i < st.pins.n; i++) {
            const a = p.pinA + (i * TAU) / st.pins.n;
            const x = (p.x + Math.cos(a) * st.pins.r) * s, y = (p.y + Math.sin(a) * st.pins.r) * s;
            ctx.save(); ctx.translate(x, y); ctx.rotate(a * 3);
            ctx.fillStyle = '#f6efe4'; ctx.strokeStyle = INK; ctx.lineWidth = 1.5;
            ctx.beginPath(); ctx.ellipse(0, 0.1 * s, 0.16 * s, 0.3 * s, 0, 0, TAU); ctx.fill(); ctx.stroke();
            ctx.beginPath(); ctx.ellipse(0, -0.25 * s, 0.08 * s, 0.14 * s, 0, 0, TAU); ctx.fill(); ctx.stroke();
            ctx.fillStyle = '#e8433a'; ctx.fillRect(-0.15 * s, -0.08 * s, 0.3 * s, 0.07 * s);
            ctx.restore();
        }
        if (G.phase === 'dead') return;
        // blink while invulnerable after a hit
        if (p.inv > 0 && p.dash <= 0 && Math.floor(this.time * 20) % 2) ctx.globalAlpha = 0.45;
        ctx.fillStyle = 'rgba(0,0,0,0.35)';
        ctx.beginPath(); ctx.ellipse(p.x * s, (p.y + 0.55) * s, 0.45 * s, 0.14 * s, 0, 0, TAU); ctx.fill();
        this.sprites.player(ctx, p.x * s, p.y * s - 0.25 * s, s, { face: pw.face, walk: pw.walk, moving: Math.hypot(p.vx, p.vy) > 0.3, hurt: p.inv > PLAYER.iframes - 0.1 && p.dash <= 0, t: this.time });
        ctx.globalAlpha = 1;
        // the magnet's reach while a magnet prize runs
        if (G.magnetT > 0) {
            ctx.strokeStyle = `rgba(255,100,90,${0.25 + Math.sin(this.time * 12) * 0.1})`; ctx.lineWidth = 2;
            ctx.beginPath(); ctx.arc(p.x * s, p.y * s, (1.2 + (this.time * 6) % 2) * s, 0, TAU); ctx.stroke();
        }
    }

    drawBleak(ctx, G) {
        const B = G.boss, s = this.s;
        if (!B) return;
        const enter = B.st === 'enter';
        if (!enter) {
            ctx.fillStyle = 'rgba(0,0,0,0.3)';
            ctx.beginPath(); ctx.ellipse(B.x * s, (B.y + 1.6) * s, 1.2 * s, 0.35 * s, 0, 0, TAU); ctx.fill();
        }
        this.sprites.bleak(ctx, B.x * s, B.y * s, s, { t: this.time, flash: B.flash > 0.085 && Math.floor(this.time * 20) % 3 === 0, ph: B.ph, grin: this.talk.t > 0 ? Math.abs(Math.sin(this.time * 13)) : 0.3, alpha: enter ? 0.85 : 1 });
    }

    drawShots(ctx, G) {
        const s = this.s, t = this.time;
        for (const b of G.bul) {
            if (b.kind === 'cork') {
                const a = Math.atan2(b.vy, b.vx);
                ctx.save(); ctx.translate(b.x * s, b.y * s); ctx.rotate(a);
                ctx.fillStyle = '#d9a05a'; ctx.strokeStyle = INK; ctx.lineWidth = 1.2;
                ctx.beginPath(); ctx.roundRect(-0.22 * s, -0.12 * s, 0.38 * s, 0.24 * s, 0.06 * s); ctx.fill(); ctx.stroke();
                ctx.fillStyle = 'rgba(255,255,255,0.6)'; ctx.fillRect(-0.3 * s, -0.03 * s, 0.08 * s, 0.06 * s);
                ctx.restore();
            } else {
                ctx.save(); ctx.translate(b.x * s, b.y * s); ctx.rotate(t * 14);
                ctx.lineWidth = 0.14 * s;
                ctx.strokeStyle = INK; ctx.beginPath(); ctx.ellipse(0, 0, b.r * s, b.r * s * 0.75, 0, 0, TAU); ctx.stroke();
                ctx.lineWidth = 0.09 * s;
                ctx.strokeStyle = ['#ff5a5a', '#ffd23f', '#5ad1ff'][b.hit.length % 3]; ctx.beginPath(); ctx.ellipse(0, 0, b.r * s, b.r * s * 0.75, 0, 0, TAU); ctx.stroke();
                ctx.restore();
            }
        }
        for (const b of G.ebul) {
            if (b.kind === 'hat') {
                ctx.save(); ctx.translate(b.x * s, b.y * s); ctx.rotate(Math.sin(b.spin) * 0.6); ctx.scale(1.3, 1.3);
                ctx.fillStyle = '#1e1822'; ctx.strokeStyle = '#b7ff6a'; ctx.lineWidth = 1.5;
                ctx.beginPath(); ctx.ellipse(0, 0.15 * s, 0.42 * s, 0.1 * s, 0, 0, TAU); ctx.fill(); ctx.stroke();
                ctx.fillRect(-0.24 * s, -0.4 * s, 0.48 * s, 0.55 * s); ctx.strokeRect(-0.24 * s, -0.4 * s, 0.48 * s, 0.55 * s);
                ctx.fillStyle = '#a3262c'; ctx.fillRect(-0.24 * s, -0.02 * s, 0.48 * s, 0.1 * s);
                ctx.restore();
            } else {
                ctx.globalCompositeOperation = 'lighter';
                const g = ctx.createRadialGradient(b.x * s, b.y * s, 0, b.x * s, b.y * s, b.r * s * 2);
                g.addColorStop(0, '#f2d8ff'); g.addColorStop(0.4, 'rgba(170,100,255,0.8)'); g.addColorStop(1, 'rgba(0,0,0,0)');
                ctx.fillStyle = g; ctx.beginPath(); ctx.arc(b.x * s, b.y * s, b.r * s * 2, 0, TAU); ctx.fill();
                ctx.globalCompositeOperation = 'source-over';
            }
        }
    }
}

export { HUD_H };
export const TICKET_R = TRAY_OBJ.ticketR;
export const FOE_KINDS = Object.keys(FOES);

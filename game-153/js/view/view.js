// The Canvas 2D view: reads G every frame and turns sim events into effects. Never changes G.
// World (0, 0) is the probe; the arena (radius ARENA.viewR) is fitted into the area the UI leaves free.
// Sprites are pixel art drawn with smoothing off and animated in code: a waddle and hop for walkers, a float for
// fliers, squash on spawn, a white flash when hit, a burst of their own colours when they fall.

import { ARENA, PROBE, COMET, WAVE } from '../config.js';
import { PLANETS, BOSS_BY_ID } from '../sim/data/planets.js';
import { S, planetOf } from '../sim/stats.js';
import { Sprites } from './sprites.js';
import { fmt } from '../fmt.js';

const TAU = Math.PI * 2;
const DRONE_SPRITE = { spark: 'spark', bulwark: 'bulwark', mender: 'mender', harvester: 'harvester', mite: 'goldmite' };
const SHOT = { kinetic: '#ffd27a', energy: '#8fe6ff' };

export class View {
    constructor(canvas) {
        this.canvas = canvas;
        this.ctx = canvas.getContext('2d');
        this.sprites = new Sprites();
        this.sprites.load();
        this.fx = [];            // short-lived effects
        this.parts = [];         // square particles
        this.motes = [];         // nanites flying home
        this.nums = [];          // floating numbers
        this.smoke = [];         // the broken probe's smoke
        this.seen = new Map();   // uid → time first drawn (spawn pop)
        this.area = { x: 0, y: 0, w: 100, h: 100 };
        this.shake = 0;
        this.flashT = 0;
        this.numbers = true;
        this.calm = false;
        this.shakeOn = true;
        this.t = 0;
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
    }

    /** The UI tells the view which part of the screen the arena may use (CSS px). */
    setArea(a) { this.area = a; }
    // a small screen shows less of the ring (creatures appear a little later) so they stay big enough to see
    get radius() { const m = Math.min(this.area.w, this.area.h); return Math.min(ARENA.viewR, Math.max(11, ARENA.viewR * m / 560)); }
    get scale() { return Math.max(4, Math.min(this.area.w, this.area.h) / (2 * this.radius)); }
    get cx() { return this.area.x + this.area.w / 2; }
    get cy() { return this.area.y + this.area.h / 2; }
    toScreen(x, y) { return { x: this.cx + x * this.scale, y: this.cy + y * this.scale }; }
    /** Client px → world units, through the canvas's own rect. */
    toWorld(clientX, clientY) {
        const r = this.canvas.getBoundingClientRect();
        return { x: (clientX - r.left - this.cx) / this.scale, y: (clientY - r.top - this.cy) / this.scale };
    }

    // ------------------------------------------------------------------ events
    burst(x, y, colours, n, speed = 6, size = 0.18, life = 0.7) {
        if (this.parts.length > 500) this.parts.splice(0, n);
        for (let i = 0; i < n; i++) {
            const a = Math.random() * TAU, v = speed * (0.3 + Math.random());
            this.parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 2, t: life * (0.6 + Math.random() * 0.6), life, c: colours[i % colours.length], s: size * (0.6 + Math.random() * 0.8) });
        }
    }
    num(x, y, text, colour, big = false) {
        if (!this.numbers) return;
        if (this.nums.length > 40) this.nums.shift();
        this.nums.push({ x, y, text, colour, t: 1, big });
    }

    onEvents(G, events) {
        for (const e of events) {
            switch (e.type) {
                case 'shot': this.fx.push({ k: 'line', x1: 0, y1: -1.6, x2: e.x2, y2: e.y2, c: e.crit ? '#fff2a8' : SHOT.kinetic, w: e.crit ? 0.22 : 0.12, t: 0.09 }); if (e.crit) this.num(e.x2, e.y2 - 1, 'CRIT', '#ffe066'); this.muzzle = 0.08; break;
                case 'rail': this.fx.push({ k: 'line', x1: 0, y1: -1.6, x2: e.x2, y2: e.y2, c: '#bff6ff', w: 0.5, t: 0.25 }); this.shake = Math.max(this.shake, 0.15); break;
                case 'arc': this.fx.push({ k: 'arc', pts: e.pts, t: 0.18 }); break;
                case 'ushot': this.fx.push({ k: 'line', x1: e.x1, y1: e.y1 - 0.5, x2: e.x2, y2: e.y2, c: '#7dffd8', w: 0.1, t: 0.08 }); break;
                case 'eshot': this.fx.push({ k: 'line', x1: e.x1, y1: e.y1 - 0.4, x2: e.x2, y2: e.y2 - 1, c: '#ff6b8a', w: 0.1, t: 0.1 }); break;
                case 'beam': this.fx.push({ k: 'line', x1: e.x1, y1: e.y1 - 0.5, x2: e.x2, y2: e.y2, c: '#d9a8ff', w: 0.45, t: 0.3 }); break;
                case 'swing': this.fx.push({ k: 'ring', x: e.x, y: e.y, r0: 0.2, r1: 0.9, c: '#ffffff', t: 0.15, life: 0.15 }); break;
                case 'bite': this.parts.push({ x: e.x, y: e.y, vx: 0, vy: -1, t: 0.25, life: 0.25, c: '#ff8a8a', s: 0.15 }); break;
                case 'kill': {
                    const cols = this.sprites.colours[e.enemy] || ['#ccc', '#999'];
                    this.burst(e.x, e.y - e.size * 0.6, cols, e.boss ? 60 : 10, e.boss ? 9 : 5, e.boss ? 0.35 : 0.2);
                    const n = e.boss ? 14 : 2;
                    if (this.motes.length < 120) for (let i = 0; i < n; i++) this.motes.push({ x: e.x + (Math.random() - 0.5), y: e.y + (Math.random() - 0.5), v: 4 + Math.random() * 4, t: 0 });
                    if (e.boss) { this.shake = 0.6; this.flashT = 0.25; this.num(e.x, e.y - 2, '+' + fmt(e.n), '#7dffd8', true); }
                    break;
                }
                case 'tap': this.fx.push({ k: 'ring', x: e.x, y: e.y, r0: 0.2, r1: 1.4, c: e.crit ? '#ffe066' : '#7dfff0', t: 0.25, life: 0.25 }); this.burst(e.x, e.y, ['#7dfff0', '#fff'], 5, 5, 0.15, 0.3); if (e.crit) this.num(e.x, e.y - 1, 'CRIT', '#ffe066'); break;
                case 'click': {
                    // every tap pays: a ring where the finger landed, the nanites it earned, motes flying home
                    if (!e.auto) {
                        this.fx.push({ k: 'ring', x: e.x, y: e.y, r0: 0.3, r1: 1.2 + Math.min(1.5, e.combo * 0.05), c: e.crit ? '#ffe066' : '#7dfff0', t: 0.22, life: 0.22 });
                        // no tap numbers piled on a passing comet
                        if (!G.comet || Math.hypot(G.comet.x - e.x, G.comet.y - e.y + 0.6) > COMET.r * 2.2) this.num(e.x + (Math.random() - 0.5) * 0.6, e.y - 0.6, (e.crit ? 'CRIT +' : '+') + fmt(e.n), e.crit ? '#ffe066' : '#9ffff4', e.crit);
                        if (Math.hypot(e.x, e.y) < 2.6) this.probePulse = 1;
                        this.fx.push({ k: 'zap', x2: e.tx, y2: e.ty, t: 0.14, life: 0.14, a: 1, crit: e.crit });
                        this.muzzle = 0.1;
                        this.tapped = (this.tapped || 0) + 1;
                    }
                    else if (e.hit) this.fx.push({ k: 'zap', x2: e.tx, y2: e.ty, t: 0.1, life: 0.1, a: 0.45 });
                    if (this.motes.length < 120) this.motes.push({ x: e.x, y: e.y, v: 6, t: 0 });
                    break;
                }
                case 'freeze': this.burst(e.x, e.y, ['#bff6ff', '#fff'], 6, 3, 0.15, 0.4); break;
                case 'shatter': this.burst(e.x, e.y, ['#8fe6ff', '#e8fbff'], 10, 6, 0.18, 0.5); break;
                case 'barrage': for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; this.fx.push({ k: 'line', x1: 0, y1: -1, x2: Math.cos(a) * e.r, y2: Math.sin(a) * e.r, c: '#ffb35c', w: 0.2, t: 0.2 }); } break;
                case 'tesla': this.fx.push({ k: 'ring', x: 0, y: 0, r0: 3.6, r1: 4, c: '#8fe6ff', t: 0.2, life: 0.2 }); break;
                case 'ion': this.fx.push({ k: 'bolt', x: e.x, y: e.y, t: 0.25 }); this.burst(e.x, e.y, ['#8fe6ff', '#fff'], 8, 5); break;
                case 'repulse': this.fx.push({ k: 'ring', x: 0, y: 0, r0: 1, r1: 5, c: '#c59bff', t: 0.4, life: 0.4 }); break;
                case 'horizon': this.fx.push({ k: 'ring', x: e.x, y: e.y, r0: 5, r1: 0.5, c: '#c59bff', t: 0.6, life: 0.6 }); break;
                case 'boom': this.fx.push({ k: 'ring', x: e.x, y: e.y, r0: 0.3, r1: 2.4, c: '#ffb35c', t: 0.35, life: 0.35 }); this.burst(e.x, e.y, ['#ffb35c', '#ff6b3d', '#fff'], 14, 7); break;
                case 'cast': this.onCast(e); break;
                case 'sig': this.fx.push({ k: 'ring', x: e.x, y: e.y, r0: 0.4, r1: e.sig === 'slam' ? 3 : 2, c: e.sig === 'heal' ? '#9dff7a' : '#ffe07a', t: 0.35, life: 0.35 }); break;
                case 'heal': this.parts.push({ x: e.x, y: e.y - 1, vx: 0, vy: -2, t: 0.6, life: 0.6, c: '#9dff7a', s: 0.2 }); break;
                case 'udie': this.burst(e.x, e.y, ['#7dffd8', '#c8d6e0', '#5a6a7a'], 10, 4); break;
                case 'urise': this.fx.push({ k: 'ring', x: e.x, y: e.y, r0: 1.5, r1: 0.2, c: '#7dffd8', t: 0.4, life: 0.4 }); break;
                case 'hack': this.burst(e.x, e.y - 1, ['#ff4df0', '#fff'], 8, 3); break;
                case 'broken':
                    this.brokenInfo = { from: e.wave, to: e.to };
                    this.shake = 1; this.redFlash = 0.6;
                    this.burst(0, -1.8, ['#ffd27a', '#ff8a3d', '#ff5a5a', '#fff'], 50, 9, 0.22);
                    break;
                case 'down':
                    // the rewind lands: a cyan flash and a ring pulling back into the probe
                    this.brokenInfo = null; this.smoke = [];
                    this.flashT = 0.35; this.flashColour = '125,255,240';
                    this.fx.push({ k: 'ring', x: 0, y: -1, r0: 16, r1: 0.5, c: '#7dfff0', t: 0.6, life: 0.6 });
                    this.burst(0, -1.5, ['#7dfff0', '#fff'], 30, 7);
                    break;
                case 'emergency': this.fx.push({ k: 'ring', x: 0, y: 0, r0: 0.5, r1: 4, c: '#9dff7a', t: 0.5, life: 0.5 }); break;
                case 'assimilate': this.fx.push({ k: 'ring', x: 0, y: 0, r0: 10, r1: 1, c: '#7dffd8', t: 1, life: 1 }); break;
                case 'level': this.fx.push({ k: 'ring', x: 0, y: -1, r0: 0.5, r1: 3, c: '#ffe07a', t: 0.5, life: 0.5 }); break;
                case 'comet': this.burst(e.x, e.y, ['#8fd8ff', '#fff', '#7dfff0'], 24, 8, 0.22); this.num(e.x, e.y - 1.5, e.kind === 'frenzy' ? 'FRENZY!' : '+' + fmt(e.amount) + (e.kind === 'data' ? ' data' : ''), '#bff6ff', true); break;
                case 'takeover': this.flashT = 1; break;
                case 'wallbroken':
                    this.fx.push({ k: 'ring', x: 0, y: -1, r0: 0.5, r1: 9, c: '#ffe07a', t: 0.7, life: 0.7 });
                    this.burst(0, -2, ['#ffe07a', '#7dfff0', '#fff'], 36, 9, 0.22);
                    this.num(0, -4.2, 'WALL BROKEN!', '#ffe07a', true);
                    break;
                default: break;
            }
        }
        if (this.calm) this.shake = 0;
    }

    onCast(e) {
        if (e.id === 'orbital') {
            this.fx.push({ k: 'orbital', x: e.x, y: e.y, t: 0.6, life: 0.6 });
            this.burst(e.x, e.y, ['#ff6b3d', '#ffd27a', '#fff'], 40, 10, 0.25);
            this.shake = Math.max(this.shake, 0.5);
        } else if (e.id === 'emp') { this.fx.push({ k: 'ring', x: 0, y: 0, r0: 1, r1: 22, c: '#8fe6ff', t: 0.7, life: 0.7 }); this.flashT = 0.2; }
        else if (e.id === 'overdrive') this.fx.push({ k: 'ring', x: 0, y: -1, r0: 3, r1: 0.5, c: '#ff6b3d', t: 0.4, life: 0.4 });
        else if (e.id === 'surge') this.fx.push({ k: 'ring', x: 0, y: -1, r0: 0.5, r1: 6, c: '#7dffd8', t: 0.6, life: 0.6 });
    }

    // ------------------------------------------------------------------ drawing
    frame(G, dt, time) {
        this.resize();
        this.t = time;
        const { ctx } = this;
        const s = this.scale;
        ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
        ctx.imageSmoothingEnabled = false;
        const P = G ? planetOf(G) : PLANETS[0];
        let sx = 0, sy = 0;
        if (this.shake > 0 && this.shakeOn && !this.calm) { sx = (Math.random() - 0.5) * this.shake * s * 0.6; sy = (Math.random() - 0.5) * this.shake * s * 0.6; }
        this.shake = Math.max(0, this.shake - dt * 2);
        ctx.fillStyle = P.sky;
        ctx.fillRect(0, 0, this.w, this.h);
        ctx.save();
        ctx.translate(sx, sy);
        this.drawGround(P);
        if (G) {
            this.drawRange(G);
            this.drawClouds(G);
            this.drawWorld(G, dt);
            this.drawFx(dt);
            this.drawBossBar(G);
        }
        ctx.restore();
        if (G) this.drawDanger(G, dt);
        this.drawNums(dt);
        // the comet goes over the tap numbers and effects: a tapping frenzy must never hide it
        if (G) this.drawComet(G);
        if (this.flashT > 0 && !this.calm) {
            ctx.fillStyle = `rgba(${this.flashColour || '255,255,255'},${Math.min(0.5, this.flashT) * 0.6})`;
            ctx.fillRect(0, 0, this.w, this.h);
        }
        this.flashT = Math.max(0, this.flashT - dt);
        if (this.flashT <= 0) this.flashColour = null;
    }

    drawGround(P) {
        const { ctx } = this, s = this.scale;
        const img = this.sprites.loadBg(P.id);
        const side = 2 * ARENA.viewR * s * 1.32;
        if (img) {
            ctx.drawImage(img, this.cx - side / 2, this.cy - side / 2, side, side);
            // the image ends: fade its square into the sky
            const g = ctx.createRadialGradient(this.cx, this.cy, side * 0.42, this.cx, this.cy, side * 0.72);
            g.addColorStop(0, 'rgba(0,0,0,0)');
            g.addColorStop(1, P.sky);
            ctx.fillStyle = g;
            ctx.fillRect(0, 0, this.w, this.h);
        } else {
            ctx.fillStyle = P.ground;
            ctx.beginPath(); ctx.arc(this.cx, this.cy, ARENA.viewR * s, 0, TAU); ctx.fill();
        }
    }

    drawRange(G) {
        const { ctx } = this, s = this.scale;
        const r = S(G).range * s;
        ctx.save();
        ctx.strokeStyle = 'rgba(125,255,240,0.22)';
        ctx.lineWidth = Math.max(1, s * 0.08);
        ctx.setLineDash([s * 0.5, s * 0.5]);
        ctx.lineDashOffset = -this.t * s;
        ctx.beginPath(); ctx.arc(this.cx, this.cy, r, 0, TAU); ctx.stroke();
        ctx.restore();
    }

    drawClouds(G) {
        const { ctx } = this, s = this.scale;
        for (const c of G.clouds) {
            const p = this.toScreen(c.x, c.y);
            const a = Math.min(1, c.t) * 0.35;
            ctx.fillStyle = c.pull ? `rgba(120,60,200,${a + 0.15})` : `rgba(140,255,110,${a})`;
            const px = Math.max(2, Math.round(s * 0.35));
            // a dithered blob of square pixels, so the clouds read as pixel art
            for (let i = 0; i < 26; i++) {
                const ang = i * 2.4 + this.t * (c.pull ? 4 : 0.6), rr = c.r * s * Math.sqrt((i + 0.5) / 26);
                const x = Math.round((p.x + Math.cos(ang) * rr) / px) * px, y = Math.round((p.y + Math.sin(ang) * rr) / px) * px;
                ctx.fillRect(x, y, px, px);
            }
        }
    }

    drawWorld(G, dt) {
        const { ctx } = this, s = this.scale, T = this.t;
        const list = [];
        for (const e of G.enemies) list.push(['e', e, e.y]);
        for (const u of G.units) list.push(['u', u, u.down ? -99 : u.y]);
        list.push(['p', null, 0.01]);
        list.sort((a, b) => a[2] - b[2]);
        // shadows first
        ctx.fillStyle = 'rgba(0,0,0,0.25)';
        for (const [k, o] of list) {
            if (k === 'p' || (k === 'u' && o.down)) continue;
            const p = this.toScreen(o.x, o.y), r = (k === 'e' ? o.size : 0.6) * s;
            ctx.beginPath(); ctx.ellipse(p.x, p.y, r * 0.9, r * 0.35, 0, 0, TAU); ctx.fill();
        }
        for (const [k, o] of list) {
            if (k === 'p') this.drawProbe(G);
            else if (k === 'e') this.drawEnemy(G, o, T);
            else this.drawUnit(G, o, T);
        }
        // nanite motes fly home
        ctx.fillStyle = '#7dfff0';
        const px = Math.max(2, Math.round(s * 0.22));
        for (const m of this.motes) {
            m.t += dt;
            const d = Math.hypot(m.x, m.y + 1) || 1, v = m.v + m.t * 14;
            m.x -= (m.x / d) * Math.min(d, v * dt); m.y -= ((m.y + 1) / d) * Math.min(d, v * dt);
            const p = this.toScreen(m.x, m.y);
            ctx.fillRect(Math.round(p.x), Math.round(p.y), px, px);
            if (d < 0.5) m.done = 1;
        }
        this.motes = this.motes.filter((m) => !m.done && m.t < 3);
        if (this.seen.size > 600) this.seen.clear();
    }

    drawEnemy(G, e, T) {
        const s = this.scale, p = this.toScreen(e.x, e.y);
        if (!this.seen.has(e.uid)) this.seen.set(e.uid, T);
        const age = T - this.seen.get(e.uid);
        const pop = Math.min(1, age * 4);
        const ph = e.uid * 1.7;
        const walking = e.stun <= 0;
        const fly = e.flier;
        const step = walking ? T * (6 + e.spd * 3) + ph : ph;
        const hop = fly ? Math.sin(T * 3 + ph) * 0.25 * s - 0.4 * s : -Math.abs(Math.sin(step)) * 0.18 * s;
        const rot = walking && !fly ? Math.sin(step) * 0.08 : 0;
        const squash = 1 + (walking ? Math.sin(step * 2) * 0.05 : 0);
        const h = e.size * 2.6 * s * (e.boss ? 1.3 : 1) * (0.3 + 0.7 * pop);
        const id = e.kind;
        if (e.boss) {
            // a slow pulse under a boss
            this.ctx.strokeStyle = e.boss === 2 ? 'rgba(255,90,90,0.6)' : 'rgba(255,210,120,0.5)';
            this.ctx.lineWidth = Math.max(1, s * 0.1);
            this.ctx.beginPath(); this.ctx.ellipse(p.x, p.y, e.size * s * (1.1 + 0.1 * Math.sin(T * 4)), e.size * s * 0.45, 0, 0, TAU); this.ctx.stroke();
        }
        const ok = this.sprites.draw(this.ctx, id, p.x, p.y + hop, h, {
            flip: e.face < 0, white: e.flash > 0 ? 0.85 : 0, sx: 1 / squash, sy: squash * pop, rot,
        });
        if (!ok) this.blob(p.x, p.y + hop, e.size * s, planetOf(G).accent, e.flash > 0);
        if (e.stun > 0) {
            this.ctx.fillStyle = 'rgba(160,230,255,0.35)';
            this.ctx.fillRect(p.x - h * 0.35, p.y - h, h * 0.7, h);
        }
        if (e.shield > 0) {
            this.ctx.strokeStyle = 'rgba(143,230,255,0.7)';
            this.ctx.lineWidth = Math.max(1, s * 0.08);
            this.ctx.beginPath(); this.ctx.arc(p.x, p.y - h * 0.45, h * 0.55, 0, TAU); this.ctx.stroke();
        }
        if (!e.boss && e.hp < e.maxHp) this.bar(p.x, p.y - h - s * 0.3, s * 1.2, e.hp / e.maxHp, '#ff6b6b');
    }

    drawUnit(G, u, T) {
        const s = this.scale, ctx = this.ctx;
        const isDef = u.kind === 'def';
        const id = isDef ? u.ref : DRONE_SPRITE[u.kind === 'mite' ? 'mite' : u.ref];
        const size = isDef ? (BOSS_BY_ID[u.ref]?.size || 1.5) * 0.62 : u.kind === 'mite' ? 0.4 : 0.55;
        if (u.down > 0) {
            // a hologram where it will rise, with its respawn ring
            const hx = Math.cos(u.home) * 2.2, hy = Math.sin(u.home) * 2.2, p = this.toScreen(hx, hy);
            this.sprites.draw(ctx, id, p.x, p.y, size * 2.2 * s, { alpha: 0.25 + 0.1 * Math.sin(T * 5) });
            ctx.strokeStyle = 'rgba(125,255,216,0.7)';
            ctx.lineWidth = Math.max(1, s * 0.08);
            const full = isDef ? 25 : 12;
            ctx.beginPath(); ctx.arc(p.x, p.y - size * s, size * s * 1.2, -Math.PI / 2, -Math.PI / 2 + TAU * (1 - Math.min(1, u.down / full))); ctx.stroke();
            return;
        }
        const p = this.toScreen(u.x, u.y);
        const moving = Math.hypot(u.tx - u.x, u.ty - u.y) > 0.1;
        const fly = id === 'spark' || id === 'mender';
        const ph = u.uid * 2.3, step = T * 9 + ph;
        const hop = fly ? Math.sin(T * 3 + ph) * 0.2 * s - 0.6 * s : moving ? -Math.abs(Math.sin(step)) * 0.15 * s : 0;
        if (isDef) {
            ctx.strokeStyle = 'rgba(125,255,216,0.55)';
            ctx.lineWidth = Math.max(1, s * 0.08);
            ctx.beginPath(); ctx.ellipse(p.x, p.y, size * s * 1.1, size * s * 0.42, 0, 0, TAU); ctx.stroke();
        }
        const ok = this.sprites.draw(ctx, id, p.x, p.y + hop, size * 2.3 * s, {
            flip: u.face < 0, rot: moving && !fly ? Math.sin(step) * 0.07 : 0, alpha: u.hacked > 0 ? 0.5 : 1,
        });
        if (!ok) this.blob(p.x, p.y + hop, size * s, '#7dffd8', false);
        if (isDef) {
            const d = G.defenders[u.ref];
            ctx.font = `bold ${Math.max(9, Math.round(s * 0.55))}px ui-monospace, monospace`;
            ctx.textAlign = 'center';
            ctx.fillStyle = '#7dffd8';
            ctx.fillText(d ? 'L' + d.lvl : '', p.x, p.y - size * 2.3 * s - s * 0.2);
        }
        if (u.kind !== 'mite') {
            const max = Math.max(1, u.maxShown || u.hp);
            u.maxShown = Math.max(max, u.hp);
            if (u.hp < u.maxShown * 0.999) this.bar(p.x, p.y - size * 2.3 * s - s * (isDef ? 0.9 : 0.3), s * 1.1, u.hp / u.maxShown, '#7dffd8');
        }
    }

    drawProbe(G) {
        const { ctx } = this, s = this.scale, T = this.t;
        const p = this.toScreen(0, 0);
        const st = S(G);
        // landing scorch and a soft ring of light
        ctx.fillStyle = 'rgba(0,0,0,0.3)';
        ctx.beginPath(); ctx.ellipse(p.x, p.y, 1.6 * s, 0.6 * s, 0, 0, TAU); ctx.fill();
        const glow = 0.35 + 0.15 * Math.sin(T * 2) + (this.muzzle > 0 ? 0.3 : 0);
        ctx.strokeStyle = `rgba(125,255,240,${glow})`;
        ctx.lineWidth = Math.max(1, s * 0.12);
        ctx.beginPath(); ctx.ellipse(p.x, p.y, (1.8 + 0.2 * Math.sin(T * 2)) * s, 0.7 * s, 0, 0, TAU); ctx.stroke();
        if (G.buffs.overdrive > 0) { ctx.strokeStyle = 'rgba(255,107,61,0.7)'; ctx.beginPath(); ctx.ellipse(p.x, p.y, 2.4 * s, 0.9 * s, 0, 0, TAU); ctx.stroke(); }
        const h = 3.6 * s;
        const pulse = this.probePulse || 0;
        this.probePulse = Math.max(0, pulse - 0.08);
        // a red flash on every hit, retriggered at most three times a second so constant chewing reads as hits
        const hp = G.probe.hp;
        if (this.hpPrev != null && hp < this.hpPrev - st.maxHp * 0.002 && (this.hurtCd || 0) <= 0 && !G.broken) {
            this.hurtT = 0.2; this.hurtCd = 0.33;
            this.burst(0, -1.6, ['#ff5a5a', '#ffb0a0'], 3, 4, 0.14, 0.3);
        }
        this.hpPrev = hp;
        this.hurtT = Math.max(0, (this.hurtT || 0) - 0.016);
        this.hurtCd = Math.max(0, (this.hurtCd || 0) - 0.016);
        let ok;
        if (G.broken > 0) {
            // broken: dark, tilted, sparking, smoke pouring out of the core
            const shake = (Math.random() - 0.5) * s * 0.06;
            ok = this.sprites.draw(ctx, 'probe', p.x + shake, p.y + s * 0.25, h, { rot: 0.32, filter: 'brightness(0.45) saturate(0.3)', red: 0.25 + 0.2 * Math.sin(T * 9) });
            if (Math.random() < 0.5) this.smoke.push({ x: 0.3 + (Math.random() - 0.5) * 0.6, y: -2.2, vx: 0.4 + Math.random() * 0.5, vy: -1.4 - Math.random(), t: 0, life: 1.8 + Math.random(), r: 0.3 + Math.random() * 0.3 });
            if (Math.random() < 0.08) this.burst(0.4, -2.2, ['#ffd27a', '#ff8a3d', '#fff'], 6, 6, 0.12, 0.35);
        } else {
            ok = this.sprites.draw(ctx, 'probe', p.x, p.y + Math.sin(T * 1.5) * 0.05 * s, h, { white: pulse * 0.4, red: this.hurtT / 0.2 * 0.85, sx: 1 + pulse * 0.12, sy: 1 - pulse * 0.08 });
            this.drawTapUi(G, p, h);
        }
        if (!ok) this.blob(p.x, p.y - s, 1.2 * s, '#7dfff0', false);
        if (G.probe.shield > 0 && st.shieldMax > 0 && !G.broken) {
            ctx.strokeStyle = `rgba(255,224,122,${0.25 + 0.5 * G.probe.shield / st.shieldMax})`;
            ctx.lineWidth = Math.max(1, s * 0.1);
            ctx.beginPath(); ctx.arc(p.x, p.y - h * 0.45, h * 0.6, 0, TAU); ctx.stroke();
        }
        this.muzzle = Math.max(0, (this.muzzle || 0) - 0.016);
    }

    /** Low integrity: a red haze closing in. Broken: smoke, then the time rewind. */
    drawDanger(G, dt) {
        const { ctx } = this, s = this.scale, T = this.t, A = this.area;
        const st = S(G);
        const frac = Math.max(0, G.probe.hp / st.maxHp);
        const cx = this.cx, cy = this.cy, R = Math.hypot(A.w, A.h) / 2;
        let k = G.broken > 0 ? 1 : frac < 0.35 ? 1 - frac / 0.35 : 0;
        this.haze = (this.haze || 0) + (k - (this.haze || 0)) * Math.min(1, dt * 4);
        if (this.haze > 0.01) {
            const beat = this.calm ? 1 : 0.7 + 0.3 * Math.pow(Math.abs(Math.sin(T * Math.PI * (1 + this.haze))), 6);
            // dark crimson, so it reads even on Ferrum's red ground, plus a pulsing red frame at the field's edge
            const g = ctx.createRadialGradient(cx, cy, R * (0.6 - 0.35 * this.haze), cx, cy, R);
            g.addColorStop(0, 'rgba(110,0,10,0)');
            g.addColorStop(0.6, `rgba(110,0,10,${0.35 * this.haze * beat})`);
            g.addColorStop(1, `rgba(70,0,8,${0.8 * this.haze * beat})`);
            ctx.fillStyle = g;
            ctx.fillRect(A.x, A.y, A.w, A.h);
            ctx.strokeStyle = `rgba(255,40,50,${0.7 * this.haze * beat})`;
            ctx.lineWidth = Math.max(3, s * 0.3);
            ctx.strokeRect(A.x + ctx.lineWidth / 2, A.y + ctx.lineWidth / 2, A.w - ctx.lineWidth, A.h - ctx.lineWidth);
        }
        if (this.redFlash > 0) { ctx.fillStyle = `rgba(255,40,40,${this.calm ? 0.15 : this.redFlash * 0.5})`; ctx.fillRect(A.x, A.y, A.w, A.h); this.redFlash -= dt; }
        // smoke from the broken probe (drawn even as it clears)
        for (const m of this.smoke) {
            m.t += dt; m.x += m.vx * dt; m.y += m.vy * dt; m.vx *= 0.99;
            const q = this.toScreen(m.x, m.y), a = Math.max(0, 1 - m.t / m.life), r = (m.r + m.t * 0.6) * s;
            const px = Math.max(2, Math.round(s * 0.25));
            ctx.fillStyle = `rgba(70,70,78,${0.55 * a})`;
            for (let i = 0; i < 6; i++) {
                const ang = i * 1.05 + m.r * 9, rr = r * (0.4 + 0.6 * ((i * 37) % 10) / 10);
                ctx.fillRect(Math.round((q.x + Math.cos(ang) * rr) / px) * px, Math.round((q.y + Math.sin(ang) * rr * 0.8) / px) * px, px * 2, px * 2);
            }
        }
        this.smoke = this.smoke.filter((m) => m.t < m.life);
        if (!(G.broken > 0) || !this.brokenInfo) return;
        const el = WAVE.broken - G.broken, info = this.brokenInfo;
        ctx.fillStyle = 'rgba(0,0,0,0.3)';
        ctx.fillRect(A.x, A.y, A.w, A.h);
        ctx.textAlign = 'center';
        const big = Math.round(Math.max(18, Math.min(34, A.w / 18)));
        const text = (str, y, size, col) => { ctx.font = `bold ${size}px ui-monospace, monospace`; ctx.fillStyle = '#000'; ctx.fillText(str, cx + 2, y + 2); ctx.fillStyle = col; ctx.fillText(str, cx, y); };
        if (el < WAVE.broken * 0.55) {
            const blink = this.calm || Math.sin(T * 12) > -0.3;
            if (blink) text('INTEGRITY LOST', A.y + A.h * 0.72, big, '#ff5a5a');
            text('core breach · systems failing', A.y + A.h * 0.72 + big, Math.round(big * 0.5), '#ffb0a0');
        } else {
            // the rewind: glitch bands, the wave counter running backwards
            const k2 = Math.min(1, (el - WAVE.broken * 0.55) / (WAVE.broken * 0.4));
            if (!this.calm) for (let i = 0; i < 7; i++) {
                const y = A.y + ((T * 900 + i * 137) % A.h), hgt = 3 + (i % 3) * 4;
                ctx.fillStyle = `rgba(125,255,240,${0.12 + 0.08 * (i % 2)})`;
                ctx.fillRect(A.x + Math.sin(T * 40 + i) * 12, y, A.w, hgt);
            }
            ctx.fillStyle = `rgba(20,60,80,${0.25 * k2})`;
            ctx.fillRect(A.x, A.y, A.w, A.h);
            text('⟲ TIME REWIND CIRCUIT ENGAGED', A.y + A.h * 0.72, Math.round(big * 0.8), '#7dfff0');
            const w = Math.round(info.from - (info.from - info.to) * k2);
            text(`WAVE ${w}`, A.y + A.h * 0.72 + big * 1.1, big, '#bff6ff');
        }
    }

    /** The combo meter over the probe, and a pulsing hint until the player has tapped a few times. */
    drawTapUi(G, p, h) {
        const { ctx } = this, s = this.scale, T = this.t;
        if ((G.combo || 0) >= 2) {
            const m = 1 + G.combo * 0.03;
            ctx.font = `bold ${Math.round(Math.max(12, s * 0.75))}px ui-monospace, monospace`;
            ctx.textAlign = 'center';
            ctx.fillStyle = '#000';
            ctx.fillText(`COMBO ×${m.toFixed(2)}`, p.x + 1, p.y - h - s * 0.4 + 1);
            ctx.fillStyle = G.combo >= 15 ? '#ffe066' : '#7dfff0';
            ctx.fillText(`COMBO ×${m.toFixed(2)}`, p.x, p.y - h - s * 0.4);
        }
        if ((G.life.clicks || 0) < 8) {
            const a = 0.55 + 0.45 * Math.sin(T * 5);
            ctx.strokeStyle = `rgba(255,224,122,${a})`;
            ctx.lineWidth = Math.max(2, s * 0.12);
            ctx.beginPath(); ctx.arc(p.x, p.y - h * 0.45, h * (0.55 + 0.08 * Math.sin(T * 5)), 0, Math.PI * 2); ctx.stroke();
            ctx.font = `bold ${Math.round(Math.max(13, s * 0.8))}px ui-monospace, monospace`;
            ctx.textAlign = 'center';
            ctx.fillStyle = '#000';
            ctx.fillText('TAP ANYWHERE TO HARVEST!', p.x + 1, p.y + s * 1.9 + 1);
            ctx.fillStyle = `rgba(255,224,122,${0.6 + 0.4 * a})`;
            ctx.fillText('TAP ANYWHERE TO HARVEST!', p.x, p.y + s * 1.9);
        }
    }

    drawComet(G) {
        const c = G.comet;
        if (!c) return;
        const { ctx } = this, s = this.scale;
        const p = this.toScreen(c.x, c.y), px = Math.max(2, Math.round(s * 0.3));
        const len = Math.hypot(c.vx, c.vy) || 1;
        // a soft dark halo so it reads over any backdrop or pile of numbers, then the catch ring at the real catch radius
        const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, COMET.r * s * 1.2);
        g.addColorStop(0, 'rgba(10,20,40,0.45)'); g.addColorStop(1, 'rgba(10,20,40,0)');
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(p.x, p.y, COMET.r * s * 1.2, 0, TAU); ctx.fill();
        for (let i = 12; i >= 0; i--) {
            const q = this.toScreen(c.x - (c.vx / len) * i * 0.35, c.y - (c.vy / len) * i * 0.35);
            ctx.fillStyle = i === 0 ? '#ffffff' : `rgba(143,216,255,${1 - i / 13})`;
            const sz = px * (i === 0 ? 3 : Math.max(1, 2.4 - i * 0.15));
            ctx.fillRect(Math.round(q.x - sz / 2), Math.round(q.y - sz / 2), sz, sz);
        }
        ctx.strokeStyle = `rgba(191,246,255,${0.55 + 0.45 * Math.sin(this.t * 10)})`;
        ctx.lineWidth = Math.max(2, s * 0.12);
        ctx.beginPath(); ctx.arc(p.x, p.y, COMET.r * s, 0, TAU); ctx.stroke();
        ctx.font = `bold ${Math.round(Math.max(11, s * 0.55))}px ui-monospace, monospace`;
        ctx.textAlign = 'center';
        ctx.fillStyle = '#000';
        ctx.fillText('DATA', p.x + 1, p.y - COMET.r * s - 3);
        ctx.fillStyle = '#bff6ff';
        ctx.fillText('DATA', p.x, p.y - COMET.r * s - 4);
    }

    drawFx(dt) {
        const { ctx } = this, s = this.scale;
        for (const f of this.fx) {
            // every effect is drawn at least once before it ages: a slow frame must not swallow a 0.1 s bolt
            if (f.drawn) f.t -= dt; else f.drawn = 1;
            const a = Math.max(0, Math.min(1, f.t * 8));
            if (f.k === 'line') {
                const p1 = this.toScreen(f.x1, f.y1), p2 = this.toScreen(f.x2, f.y2);
                ctx.strokeStyle = f.c; ctx.globalAlpha = a;
                ctx.lineWidth = Math.max(1, f.w * s);
                ctx.beginPath(); ctx.moveTo(p1.x, p1.y); ctx.lineTo(p2.x, p2.y); ctx.stroke();
            } else if (f.k === 'arc' || f.k === 'bolt') {
                const pts = f.k === 'arc' ? f.pts : [[f.x, f.y - 12], [f.x, f.y]];
                ctx.strokeStyle = '#bff6ff'; ctx.globalAlpha = a;
                ctx.lineWidth = Math.max(1, 0.14 * s);
                ctx.beginPath();
                pts.forEach(([x, y], i) => {
                    const p = this.toScreen(x, y);
                    if (!i) { ctx.moveTo(p.x, p.y); return; }
                    const q = this.toScreen(pts[i - 1][0], pts[i - 1][1]);
                    for (let k = 1; k < 4; k++) ctx.lineTo(q.x + (p.x - q.x) * k / 4 + (Math.random() - 0.5) * s * 0.6, q.y + (p.y - q.y) * k / 4 + (Math.random() - 0.5) * s * 0.6);
                    ctx.lineTo(p.x, p.y);
                });
                ctx.stroke();
            } else if (f.k === 'zap') {
                // a thin jagged bolt from the probe's core to whatever the tap hit
                const p1 = this.toScreen(0, -2.1), p2 = this.toScreen(f.x2, f.y2);
                const dx = p2.x - p1.x, dy = p2.y - p1.y, len = Math.hypot(dx, dy) || 1, nx = -dy / len, ny = dx / len;
                const pts = [[p1.x, p1.y]];
                const segs = Math.max(4, Math.round(len / (s * 1.2)));
                for (let i = 1; i < segs; i++) { const k = i / segs, j = (Math.random() - 0.5) * s * 0.7; pts.push([p1.x + dx * k + nx * j, p1.y + dy * k + ny * j]); }
                pts.push([p2.x, p2.y]);
                const fade = Math.max(0, f.t / f.life) * f.a;
                for (const [w, col] of [[Math.max(3, s * 0.28), `rgba(125,255,240,${0.25 * fade})`], [Math.max(1, s * 0.09), f.crit ? `rgba(255,240,150,${fade})` : `rgba(230,255,255,${fade})`]]) {
                    ctx.strokeStyle = col; ctx.lineWidth = w; ctx.globalAlpha = 1;
                    ctx.beginPath(); pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.stroke();
                }
            } else if (f.k === 'ring') {
                const k = 1 - Math.max(0, f.t) / f.life;
                const p = this.toScreen(f.x, f.y);
                ctx.strokeStyle = f.c; ctx.globalAlpha = Math.max(0, 1 - k);
                ctx.lineWidth = Math.max(1, s * 0.15);
                ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(0.1, (f.r0 + (f.r1 - f.r0) * k) * s), 0, TAU); ctx.stroke();
            } else if (f.k === 'orbital') {
                const k = 1 - f.t / f.life, p = this.toScreen(f.x, f.y);
                ctx.globalAlpha = Math.max(0, 1 - k);
                ctx.fillStyle = '#ff6b3d';
                ctx.fillRect(p.x - s * 0.8 * (1 - k), 0, s * 1.6 * (1 - k), p.y);
                ctx.strokeStyle = '#ffd27a'; ctx.lineWidth = Math.max(1, s * 0.25);
                ctx.beginPath(); ctx.arc(p.x, p.y, 3.5 * s * k, 0, TAU); ctx.stroke();
            }
            ctx.globalAlpha = 1;
        }
        this.fx = this.fx.filter((f) => f.t > 0);
        for (const q of this.parts) {
            q.t -= dt; q.x += q.vx * dt; q.y += q.vy * dt; q.vy += 9 * dt; q.vx *= 0.96;
            const p = this.toScreen(q.x, q.y), sz = Math.max(2, Math.round(q.s * s));
            ctx.globalAlpha = Math.max(0, Math.min(1, q.t / q.life * 2));
            ctx.fillStyle = q.c;
            ctx.fillRect(Math.round(p.x), Math.round(p.y), sz, sz);
        }
        ctx.globalAlpha = 1;
        this.parts = this.parts.filter((q) => q.t > 0);
    }

    drawBossBar(G) {
        const b = G.enemies.find((e) => e.boss);
        if (!b) return;
        const { ctx } = this;
        const w = Math.min(this.area.w * 0.7, 420), x = this.cx - w / 2, y = this.area.y + this.area.h - 16;
        const def = BOSS_BY_ID[b.kind];
        ctx.fillStyle = 'rgba(10,12,20,0.75)';
        ctx.fillRect(x - 4, y - 18, w + 8, 30);
        ctx.font = 'bold 12px ui-monospace, monospace';
        ctx.textAlign = 'center';
        ctx.fillStyle = b.boss === 2 ? '#ff8a8a' : '#ffe07a';
        ctx.fillText(`${b.boss === 2 ? 'WARDEN · ' : ''}${def?.name || b.kind}`, this.cx, y - 5);
        this.bar(this.cx, y + 2, w, b.hp / b.maxHp, b.boss === 2 ? '#ff6b6b' : '#ffb35c', 7);
    }

    drawNums(dt) {
        const { ctx } = this;
        ctx.textAlign = 'center';
        for (const n of this.nums) {
            n.t -= dt * 0.8; n.y -= dt * 1.5;
            const p = this.toScreen(n.x, n.y);
            ctx.globalAlpha = Math.max(0, Math.min(1, n.t * 2));
            ctx.font = `bold ${n.big ? 18 : 12}px ui-monospace, monospace`;
            ctx.fillStyle = '#000';
            ctx.fillText(n.text, p.x + 1, p.y + 1);
            ctx.fillStyle = n.colour;
            ctx.fillText(n.text, p.x, p.y);
        }
        ctx.globalAlpha = 1;
        this.nums = this.nums.filter((n) => n.t > 0);
    }

    bar(cx, y, w, f, colour, h = 4) {
        const { ctx } = this;
        ctx.fillStyle = 'rgba(0,0,0,0.6)';
        ctx.fillRect(Math.round(cx - w / 2) - 1, Math.round(y) - 1, Math.round(w) + 2, h + 2);
        ctx.fillStyle = colour;
        ctx.fillRect(Math.round(cx - w / 2), Math.round(y), Math.round(w * Math.max(0, Math.min(1, f))), h);
    }

    blob(x, y, r, colour, white) {
        const { ctx } = this;
        ctx.fillStyle = white ? '#fff' : colour;
        ctx.beginPath(); ctx.arc(x, y - r, r, 0, TAU); ctx.fill();
        ctx.fillStyle = '#111';
        ctx.fillRect(x + r * 0.2, y - r * 1.3, r * 0.25, r * 0.3);
    }
}

export { PROBE };

// The Canvas 2D view: reads G every frame and answers sim events. Never changes G.
//
// The ElevenLabs art is drawn "cover" into an art region; the DOM panel (ui.js) takes the rest of the screen
// (a right column on a wide window, a bottom sheet on a tall one). layout() mirrors the CSS breakpoints.

import { CAST, BY_ID } from '../sim/data/cast.js';
import { CLIMB } from '../sim/data/days.js';

/** The art region and the panel, from the visible viewport. Must match the media query in style.css. */
export function layout(w, h) {
    const wide = w / h >= 1.1;
    if (wide) {
        const pw = Math.round(Math.min(460, Math.max(340, w * 0.34)));
        return { wide, art: { x: 0, y: 0, w: w - pw, h }, panel: { x: w - pw, y: 0, w: pw, h } };
    }
    const ph = Math.round(h * 0.54);
    return { wide, art: { x: 0, y: 0, w, h: h - ph }, panel: { x: 0, y: h - ph, w, h: ph } };
}

// where things sit in the room picture, as fractions of its width and height
const ARCH = { x0: 0.405, x1: 0.595, top: 0.15, bottom: 0.705 };
const CANDLE = { x: 0.187, y: 0.60 };
const IMAGES = ['room', 'stairs', 'hall', 'hypnos'];

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const ease = (t) => 1 - Math.pow(1 - clamp(t, 0, 1), 3);

export class View {
    constructor(canvas, { base = '', speed = 1 } = {}) {
        this.canvas = canvas;
        this.ctx = canvas.getContext('2d');
        this.base = base;
        this.speed = speed;
        this.calm = false;
        this.img = {};
        this.port = {};
        this.shown = null;          // the soul waiting at the portal: { id, t, mode: 'in' }
        this.leaving = null;        // the soul just decided on, on its way out: { id, t, mode: 'out', act }
        this.fx = [];               // floating numbers { x, y, text, t, color }
        this.shake = 0;
        this.flash = 0; this.flashColor = '#bfe8ff';
        this.pulse = 0;
        this.fog = 0;
        this.bgKey = 'room';
        this.bgFade = 1; this.bgPrev = null;
        this.loaded = 0;
        this.load();
        this.resize();
        const onResize = () => this.resize();
        window.addEventListener('resize', onResize);
        window.visualViewport?.addEventListener('resize', onResize);
    }

    load() {
        const get = (key, url, store) => {
            const im = new Image();
            im.onload = () => { store[key] = im; this.loaded++; };
            im.onerror = () => { /* the silhouette stands in */ };
            im.src = this.base + url;
        };
        for (const n of IMAGES) get(n, `art/${n}.webp`, this.img);
        for (const c of CAST) get(c.id, `art/portraits/${c.id}.webp`, this.port);
    }

    get ready() { return this.loaded >= IMAGES.length + CAST.length; }

    resize() {
        const vv = window.visualViewport;
        const w = Math.max(1, Math.round(vv ? vv.width : innerWidth));
        const h = Math.max(1, Math.round(vv ? vv.height : innerHeight));
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        if (w === this.w && h === this.h && dpr === this.dpr) return;
        this.w = w; this.h = h; this.dpr = dpr;
        // CSS size in px, never 100vw/100vh: on phones 100vh is taller than the visible area
        this.canvas.style.width = w + 'px';
        this.canvas.style.height = h + 'px';
        this.canvas.width = Math.round(w * dpr);
        this.canvas.height = Math.round(h * dpr);
        this.lay = layout(w, h);
    }

    // ------------------------------------------------------------------ events
    onEvents(G, events) {
        for (const e of events) {
            switch (e.type) {
                case 'arrive': this.shown = { id: e.id, t: this.leaving ? -0.55 : 0, mode: 'in', act: null }; this.pulse = 1; break;
                case 'decision': this.leaving = { id: e.id, t: 0, mode: 'out', act: e.act }; this.shown = null; break;
                case 'trouble': this.shake = this.calm ? 0.2 : 1; this.flash = 0.5; this.flashColor = '#ff4a4a'; break;
                case 'link': this.shake = this.calm ? 0.2 : 1.2; this.flash = 1; this.flashColor = '#ffe9a6'; break;
                case 'coin': this.flash = Math.max(this.flash, 0.25); this.flashColor = '#ffe29a'; break;
                case 'round': this.fx.push({ x: 0.5, y: 0.3, text: e.dmg ? `-${e.dmg}` : `+${e.heal}`, t: 0, color: e.dmg ? '#ffd166' : '#7dffb0' }); this.shake = this.calm ? 0.1 : 0.5; break;
                case 'wave': this.fx.push({ x: 0.5, y: 0.78, text: `-${e.taken}`, t: 0, color: '#ff6b8b' }); this.flash = 0.3; this.flashColor = '#7a5cff'; break;
                case 'win': this.flash = 1; this.flashColor = '#fff3c4'; break;
                case 'dayend': this.shown = null; break;
                default: break;
            }
        }
    }

    // ------------------------------------------------------------------ drawing helpers
    /** Draw an image "cover" into rect r; returns the mapping from image fractions to screen px. */
    cover(img, r, fx = 0.5, fy = 0.5) {
        const s = Math.max(r.w / img.width, r.h / img.height);
        const dw = img.width * s, dh = img.height * s;
        const ox = r.x + (r.w - dw) * fx, oy = r.y + (r.h - dh) * fy;
        this.ctx.drawImage(img, ox, oy, dw, dh);
        return { ox, oy, dw, dh, px: (u) => ox + u * dw, py: (v) => oy + v * dh };
    }

    background(G, r, key) {
        const { ctx } = this;
        const img = this.img[key];
        if (!img) { ctx.fillStyle = '#10141c'; ctx.fillRect(r.x, r.y, r.w, r.h); return null; }
        return this.cover(img, r, key === 'room' ? 0.4 : 0.5);
    }

    wantBg(G, inGame) {
        if (!inGame) return 'room';
        if (G.phase === 'climb') return CLIMB[Math.min(G.page, CLIMB.length - 1)].bg;
        if (G.phase === 'battle' || G.phase === 'lost' || G.phase === 'won') return 'hall';
        return 'room';
    }

    // ------------------------------------------------------------------ the frame
    frame(G, dt, time, inGame = true) {
        this.resize();
        dt *= this.speed;
        const { ctx, w, h, dpr } = this;
        const A = this.lay.art;
        this.shake = Math.max(0, this.shake - dt * 2.2);
        this.flash = Math.max(0, this.flash - dt * 1.6);
        this.pulse = Math.max(0, this.pulse - dt * 1.5);
        if (this.shown) this.shown.t += dt;
        if (this.leaving) this.leaving.t += dt;
        for (const f of this.fx) f.t += dt;
        this.fx = this.fx.filter((f) => f.t < 1.4);

        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.fillStyle = '#07090d';
        ctx.fillRect(0, 0, w, h);

        // background, crossfaded when the scene changes
        const want = this.wantBg(G, inGame);
        if (want !== this.bgKey) { this.bgPrev = this.bgKey; this.bgKey = want; this.bgFade = 0; }
        this.bgFade = Math.min(1, this.bgFade + dt * 1.6);

        ctx.save();
        ctx.beginPath(); ctx.rect(A.x, A.y, A.w, A.h); ctx.clip();
        if (this.shake > 0) ctx.translate((Math.sin(time * 61) * 5) * this.shake, (Math.cos(time * 53) * 4) * this.shake);
        let m = null;
        if (this.bgFade < 1 && this.bgPrev) { this.background(G, A, this.bgPrev); ctx.globalAlpha = this.bgFade; }
        m = this.background(G, A, this.bgKey);
        ctx.globalAlpha = 1;

        if (m && this.bgKey === 'room') this.drawRoom(G, m, time, inGame);
        else if (m && this.bgKey === 'hall') this.drawHall(G, m, time);
        else if (m) this.drawMist(m, time);

        // vignette and unrest tint
        const vg = ctx.createRadialGradient(A.x + A.w / 2, A.y + A.h * 0.5, Math.min(A.w, A.h) * 0.35, A.x + A.w / 2, A.y + A.h * 0.5, Math.max(A.w, A.h) * 0.75);
        const unrest = G.unrest ? Math.min(1, G.unrest / 8) : 0;
        vg.addColorStop(0, 'rgba(0,0,0,0)');
        vg.addColorStop(1, `rgba(${Math.round(8 + 60 * unrest)},4,10,${0.55 + 0.15 * unrest})`);
        ctx.fillStyle = vg; ctx.fillRect(A.x, A.y, A.w, A.h);

        if (this.flash > 0) { ctx.globalAlpha = this.flash * (this.calm ? 0.25 : 0.55); ctx.fillStyle = this.flashColor; ctx.fillRect(A.x, A.y, A.w, A.h); ctx.globalAlpha = 1; }
        this.drawFx(A);
        ctx.restore();
    }

    drawMist(m, time) {
        const { ctx } = this;
        ctx.save();
        for (let i = 0; i < 22; i++) {
            const u = (i * 0.137 + time * 0.012 * (1 + (i % 3))) % 1;
            const v = (0.9 - ((i * 0.211 + time * 0.02) % 1));
            ctx.globalAlpha = 0.18 + 0.1 * Math.sin(time + i);
            ctx.fillStyle = i % 3 === 0 ? '#d94a5e' : '#9a8fd8';
            ctx.beginPath(); ctx.arc(m.px(u), m.py(v), 1.5 + (i % 3), 0, Math.PI * 2); ctx.fill();
        }
        ctx.restore();
    }

    // ---- the desk and the portal
    drawRoom(G, m, time, inGame) {
        const { ctx } = this;
        const archW = (ARCH.x1 - ARCH.x0) * m.dw, archH = (ARCH.bottom - ARCH.top) * m.dh;
        const ax = m.px(ARCH.x0), ay = m.py(ARCH.top);

        // portal shimmer behind the figure
        const gx = ax + archW / 2, gy = ay + archH * 0.55;
        const gl = ctx.createRadialGradient(gx, gy, 4, gx, gy, archW * (0.9 + this.pulse * 0.4));
        gl.addColorStop(0, `rgba(170,240,255,${0.35 + this.pulse * 0.4})`);
        gl.addColorStop(1, 'rgba(120,100,255,0)');
        ctx.fillStyle = gl; ctx.fillRect(gx - archW * 1.4, gy - archW * 1.4, archW * 2.8, archW * 2.8);

        // the figure in the arch
        const sh = inGame ? this.shown : null;
        if (inGame && this.leaving) this.drawFigure(this.leaving, ax, ay, archW, archH, time);
        if (sh) this.drawFigure(sh, ax, ay, archW, archH, time);
        else if (G.phase === 'queue' && G.cur && !G.cur.decided) {
            // reload into a game mid-queue: the soul is already waiting
            this.shown = { id: G.cur.id, t: 1, mode: 'in', act: null };
        }

        // candle light
        const cx = m.px(CANDLE.x), cy = m.py(CANDLE.y);
        const fl = this.calm ? 1 : 0.85 + 0.15 * Math.sin(time * 9.1) * Math.sin(time * 5.3 + 1);
        const low = G.candleMax ? G.candle / G.candleMax : 1;
        const rad = Math.max(m.dw, m.dh) * (0.2 + 0.12 * low) * fl;
        const cg = ctx.createRadialGradient(cx, cy, 2, cx, cy, rad);
        cg.addColorStop(0, `rgba(255,190,110,${0.28 + 0.12 * low})`);
        cg.addColorStop(1, 'rgba(255,150,60,0)');
        ctx.globalCompositeOperation = 'screen';
        ctx.fillStyle = cg; ctx.fillRect(cx - rad, cy - rad, rad * 2, rad * 2);
        ctx.globalCompositeOperation = 'source-over';

        // a dark veil as the candle burns down
        if (inGame && G.phase === 'queue' && low < 0.3) {
            ctx.fillStyle = `rgba(0,0,10,${(0.3 - low) * 0.9})`;
            ctx.fillRect(m.ox, m.oy, m.dw, m.dh);
        }
        this.drawMist(m, time);
    }

    drawFigure(sh, ax, ay, aw, ah, time) {
        const { ctx } = this;
        const dur = sh.mode === 'in' ? 0.75 : 0.8;
        const k = ease(sh.t / dur);
        let alpha = 1, scale = 1, lift = 0, tint = null;
        if (sh.mode === 'in') { alpha = k; scale = 0.9 + 0.1 * k; lift = (1 - k) * ah * 0.05; }
        else if (sh.act === 'admit') { alpha = 1 - k; scale = 1 + 0.55 * k; lift = k * ah * 0.1; tint = 'rgba(255,214,140,0.35)'; }
        else { alpha = 1 - k; scale = 1 - 0.5 * k; tint = 'rgba(90,120,255,0.35)'; }
        if (alpha <= 0.01) { if (sh.mode === 'out' && this.leaving === sh) this.leaving = null; return; }
        const bob = this.calm ? 0 : Math.sin(time * 1.6) * ah * 0.006;
        const cx = ax + aw / 2, bottom = ay + ah;
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.translate(cx, bottom + lift + bob);
        ctx.scale(scale, scale);
        ctx.translate(-cx, -bottom);
        // arch-shaped window
        ctx.beginPath();
        const r = aw / 2;
        ctx.moveTo(ax, ay + ah); ctx.lineTo(ax, ay + r);
        ctx.arc(ax + r, ay + r, r, Math.PI, 0);
        ctx.lineTo(ax + aw, ay + ah); ctx.closePath();
        ctx.clip();
        ctx.fillStyle = '#1b2430'; ctx.fillRect(ax, ay, aw, ah);
        const im = this.port[sh.id];
        if (im) {
            const side = ah * 1.02;
            ctx.drawImage(im, ax + aw / 2 - side / 2, ay + ah * 0.0, side, side);
        } else this.silhouette(sh.id, ax, ay, aw, ah);
        const vg = ctx.createLinearGradient(0, ay, 0, ay + ah);
        vg.addColorStop(0, 'rgba(10,20,40,0.35)'); vg.addColorStop(0.5, 'rgba(10,20,40,0)'); vg.addColorStop(1, 'rgba(5,8,14,0.65)');
        ctx.fillStyle = vg; ctx.fillRect(ax, ay, aw, ah);
        if (tint) { ctx.fillStyle = tint; ctx.fillRect(ax, ay, aw, ah); }
        ctx.restore();
    }

    /** What stands in for a portrait that has not loaded. */
    silhouette(id, ax, ay, aw, ah) {
        const { ctx } = this;
        const c = BY_ID[id];
        ctx.fillStyle = '#313c4d';
        ctx.beginPath(); ctx.arc(ax + aw / 2, ay + ah * 0.36, aw * 0.26, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.ellipse(ax + aw / 2, ay + ah * 0.92, aw * 0.5, ah * 0.36, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#9fb4c9'; ctx.font = `${Math.round(aw * 0.14)}px system-ui, sans-serif`; ctx.textAlign = 'center';
        ctx.fillText(c ? c.name.split(' ')[0] : '?', ax + aw / 2, ay + ah * 0.7);
    }

    // ---- the hall: Hypnos and the army
    drawHall(G, m, time) {
        const { ctx } = this;
        const B = G.battle;
        // Hypnos on the throne
        const hy = this.img.hypnos;
        const side = m.dh * 0.46;
        const hx = m.px(0.5) - side / 2, hyy = m.py(0.10);
        if (hy && (G.phase === 'battle' || G.phase === 'lost' || (G.phase === 'won' && false))) {
            const hp = B ? B.hypnos / B.hypnosMax : 1;
            ctx.save();
            ctx.globalAlpha = 0.55 + 0.45 * hp;
            ctx.beginPath(); ctx.arc(hx + side / 2, hyy + side / 2, side / 2, 0, Math.PI * 2); ctx.clip();
            ctx.drawImage(hy, hx, hyy + (this.calm ? 0 : Math.sin(time * 1.2) * 3), side, side);
            if (B && B.fog > 0) { ctx.fillStyle = `rgba(120,90,220,${0.15 * B.fog})`; ctx.fillRect(hx, hyy, side, side); }
            ctx.restore();
            ctx.strokeStyle = 'rgba(200,170,255,0.6)'; ctx.lineWidth = 2;
            ctx.beginPath(); ctx.arc(hx + side / 2, hyy + side / 2, side / 2, 0, Math.PI * 2); ctx.stroke();
        }
        // the army, a row of portrait coins along the floor
        const army = G.army || [];
        if (army.length) {
            const n = Math.min(army.length, 24);
            const rowW = m.dw * 0.86, d = Math.min(m.dh * 0.14, rowW / Math.max(8, n * 0.62));
            const y0 = m.py(0.8);
            const lines = n > 12 ? 2 : 1;
            army.slice(0, n).forEach((a, i) => {
                const per = Math.ceil(n / lines), row = Math.floor(i / per), col = i % per;
                const x = m.px(0.5) - (per * d * 0.78) / 2 + col * d * 0.78 + (row ? d * 0.39 : 0);
                const y = y0 + row * d * 0.55 + (this.calm ? 0 : Math.sin(time * 2 + i) * 1.5);
                ctx.save();
                ctx.beginPath(); ctx.arc(x + d / 2, y + d / 2, d / 2, 0, Math.PI * 2); ctx.clip();
                const im = this.port[a.id];
                if (im) ctx.drawImage(im, x, y, d, d); else { ctx.fillStyle = '#3a4658'; ctx.fillRect(x, y, d, d); }
                if (a.bad) { ctx.fillStyle = 'rgba(130,60,200,0.5)'; ctx.fillRect(x, y, d, d); }
                ctx.restore();
                ctx.strokeStyle = a.bad ? '#b07cff' : '#ffd88a'; ctx.lineWidth = 2;
                ctx.beginPath(); ctx.arc(x + d / 2, y + d / 2, d / 2, 0, Math.PI * 2); ctx.stroke();
            });
        }
        this.drawMist(m, time);
    }

    drawFx(A) {
        const { ctx } = this;
        for (const f of this.fx) {
            const k = f.t / 1.4;
            ctx.globalAlpha = 1 - k;
            ctx.fillStyle = f.color;
            ctx.font = `800 ${Math.round(Math.min(A.w, A.h) * 0.09)}px system-ui, sans-serif`;
            ctx.textAlign = 'center';
            ctx.strokeStyle = '#000'; ctx.lineWidth = 4;
            const x = A.x + A.w * f.x, y = A.y + A.h * f.y - k * 50;
            ctx.strokeText(f.text, x, y); ctx.fillText(f.text, x, y);
        }
        ctx.globalAlpha = 1;
    }
}

// The Canvas 2D stage: the attic, the chest, the find rising out of it, and the sparkle and coin
// effects. Reads G every frame and answers sim events; never changes G.

import { ITEMS, RARITIES, baseOf, colorOf } from '../sim/data/catalog.js';
import { tintedNow } from './tint.js';

const TAU = Math.PI * 2;
const lerp = (a, b, t) => a + (b - a) * t;
const ease = (t) => 1 - (1 - t) ** 3;
const BG_W = 900, BG_H = 1612;   // art/backdrop.webp (dev/art/chests.py)
const PRISM = ['#ff5f6d', '#ffc371', '#5be37d', '#4fa8ff', '#b06bff'];

function loadImg(src) {
    const im = new Image();
    im.src = src;
    return im;
}

export class View {
    constructor(canvas) {
        this.canvas = canvas;
        this.ctx = canvas.getContext('2d');
        this.bg = loadImg('art/backdrop.webp');
        this.chests = [0, 1, 2, 3, 4, 5].map((t) => ({ closed: loadImg(`art/chest-${t}.webp`), open: loadImg(`art/chest-${t}-open.webp`) }));
        this.tier = 0;
        // Bixie, beside the chest: a pose held until `until`, then back to idle
        this.bixieImgs = Object.fromEntries(['idle', 'cheer', 'wow', 'think', 'sad', 'wave'].map((p) => [p, loadImg(`art/cast/bixie-${p}.webp`)]));
        this.bixie = { pose: 'wave', until: 2.5, t: 0 };
        this.bounce = 0;          // squash after a tap
        this.lid = 0;             // 1 open .. 0 closed
        this.shake = 0;
        this.rattle = 0;          // seconds of anticipation left: a tapped chest rattles, then bursts open
        this.rattleLen = 0.15;
        this.later = [];          // effects waiting for the rattle to end
        this.lastTap = null;      // the idle wobble: a chest left alone shakes now and then
        this.nextWobble = 0;
        this.wob = 0;             // start time of the current wobble (0 = none)
        this.wobbles = 0;         // a count, for the tests
        this.idleOn = false;      // main.js: playing, no sheet open
        this.flash = 0;
        this.flashColor = '#fff';
        this.item = null;         // { uid, t, rarity, lucky } the hovering find
        this.flying = [];         // finds flying to the book
        this.parts = [];          // sparkles, coins, confetti
        this.floats = [];         // floating text
        this.targets = () => ({ book: { x: this.w / 2, y: this.h }, coins: { x: this.w - 40, y: 24 } });
        this.reduced = !!window.A11Y?.reducedMotion;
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
        this.canvas.style.width = w + 'px';
        this.canvas.style.height = h + 'px';
        this.canvas.width = Math.round(w * dpr);
        this.canvas.height = Math.round(h * dpr);
        this.landscape = w > h * 1.15;
        // Landscape: the chest is the point of the game, so it is sized from the painting behind it,
        // about a quarter of the painting's width on screen (a big chest on the rug, in front of the
        // painted ones), and stands with Bixie in the middle; the find card on the right may overlap it
        // (except on a phone on its side, where it would hide the whole chest).
        // Portrait phone: the chest stands on the rug just above the nav and never moves (a fast second
        // tap must land on it again), the find card sits at the top under the goal, and the find floats
        // between the two.
        if (this.landscape) {
            const paintW = BG_W * Math.max(w / BG_W, h / BG_H);       // the backdrop's width on screen (cover)
            this.cw = Math.min(paintW * 0.26, h * 0.5);
            this.base = h * 0.86;
        } else {
            this.cx = w / 2;
            const room = h - 72 - 34 - 116 - 250;     // nav, lucky bar, HUD and goal, the card
            this.cw = Math.max(100, Math.min(w * 0.48, room * 0.62, 250));
            this.base = h - 72 - 34;                  // a first guess; glide() measures the nav
        }
        this.ch = this.cw * 0.86;
        // Bixie stands to the chest's left, a little taller than it, never off the edge
        this.bh = Math.min(this.ch * (this.landscape ? 1.05 : 1.3), this.landscape ? h * 0.5 : 190);
        const bw = this.bh * 0.62;
        // the pair spans [cx - 0.78 cw - bw/2, cx + cw/2]: put its middle in the middle of the screen
        if (this.landscape) {
            this.cx = Math.min(w / 2 + this.cw * 0.14 + bw / 4, w - this.cw / 2 - 8);
            // a phone on its side is too short for the card to sit over the chest: step left of it
            if (h < 500) this.cx = Math.min(this.cx, w - 16 - Math.min(420, w * 0.46) - 12 - this.cw / 2);
        }
        this.bx = Math.max(bw / 2 + 4, this.landscape ? this.cx - this.cw * 0.78 : this.cx - this.cw / 2 - bw * 0.18);
        const root = document.documentElement.style;
        root.setProperty('--bixie-x', this.bx + 'px');
        root.setProperty('--chest-x', this.cx + 'px');
        root.setProperty('--chest-w', this.cw + 'px');
        this.setBaseVars();
    }

    setBaseVars() {
        const root = document.documentElement.style;
        root.setProperty('--bixie-top', (this.base - this.bh - 6) + 'px');
        root.setProperty('--chest-base', this.base + 'px');
        this.varBase = this.base;
    }

    /** Portrait: stand on the rug just above the nav. main.js supplies layout() → { navTop, cardBottom }
     *  from the DOM; the card's bottom is where the floating find may start. */
    glide() {
        this.L = this.layout?.() || {};
        if (this.landscape) return;
        if (this.L.navTop) this.base = Math.round(this.L.navTop - 34);   // room for the lucky bar under the chest
        if (Math.abs(this.base - this.varBase) > 0.5) this.setBaseVars();
    }

    /** Is a client point on (or just around) the chest? */
    hitChest(clientX, clientY) {
        const r = this.canvas.getBoundingClientRect();
        const x = clientX - r.left, y = clientY - r.top;
        const pad = 24;
        return x > this.cx - this.cw / 2 - pad && x < this.cx + this.cw / 2 + pad &&
            y > this.base - this.ch * 1.9 - pad && y < this.base + pad;
    }

    /** Is a client point on Bixie? */
    hitBixie(clientX, clientY) {
        const r = this.canvas.getBoundingClientRect();
        const x = clientX - r.left, y = clientY - r.top, w = this.bh * 0.62;
        return x > this.bx - w / 2 && x < this.bx + w / 2 && y > this.base - this.bh && y < this.base + 6;
    }
    pose(p, secs = 1.6) { this.bixie.pose = p; this.bixie.until = this.bixie.t + secs; }

    itemPos(time) {
        const bob = Math.sin(time * 2.2) * 5;
        const cardBottom = !this.landscape && this.L?.cardBottom;
        if (cardBottom) {
            // between the card and the chest, shrunk to fit the gap on a short phone
            const top = cardBottom + 4, chestTop = this.base - this.ch;
            const s = Math.max(60, Math.min(this.itemSize(), chestTop - top - 12));
            return { x: this.cx, y: (top + chestTop) / 2 + bob * 0.5, s };
        }
        const s = this.itemSize();
        return { x: this.cx, y: this.base - this.ch - s * 0.55 + bob, s };
    }
    itemSize() {
        if (!this.landscape) return Math.min(this.cw * 0.8, 170);
        // over a big chest the find must still fit under the HUD
        return Math.max(60, Math.min(this.cw * 0.8, this.h * 0.34, (this.base - this.ch - 70) / 1.1));
    }

    burst(x, y, n, colors, speed = 260, kind = 'spark') {
        if (this.reduced) n = Math.ceil(n / 3);
        for (let i = 0; i < n; i++) {
            const a = Math.random() * TAU, v = speed * (0.3 + Math.random() * 0.8);
            this.parts.push({
                kind, x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - speed * 0.4, life: 0.7 + Math.random() * 0.7, t: 0,
                c: colors[i % colors.length], r: kind === 'confetti' ? 4 + Math.random() * 4 : 2 + Math.random() * 3, spin: Math.random() * TAU,
            });
        }
    }

    coinsTo(x, y, n) {
        const tgt = this.targets().coins;
        for (let i = 0; i < Math.min(n, 14); i++) {
            this.parts.push({ kind: 'coin', x: x + (Math.random() - 0.5) * 40, y: y + (Math.random() - 0.5) * 30, sx: x, sy: y, tx: tgt.x, ty: tgt.y, t: -i * 0.035, life: 0.75 });
        }
    }

    floatText(text, x, y, color = '#ffe08a') { this.floats.push({ text, x, y, t: 0, color }); }

    onEvents(G, events, time) {
        for (const e of events) {
            if (e.type === 'open') {
                if (e.rarity >= 3 || e.color >= 4) this.pose('wow', 1.8);
                else if (e.lucky) this.pose('cheer', 1.4);
                // a short rattle of the shut chest, then the lid bursts open and the find rises
                const R = this.reduced ? 0.05 : this.rattleLen;
                this.rattle = R;
                this.lastTap = time;
                this.wob = 0;
                const r = e.rarity;
                this.item = { uid: e.uid, t: time + R, rarity: r, lucky: e.lucky };
                const cols = colorOf(e.uid) === 5 ? PRISM : [RARITIES[r].color, '#fff3c4', '#ffd56b'];
                this.later = [{ at: time + R, fn: () => {
                    this.bounce = 1;
                    this.lid = 1;
                    this.burst(this.cx, this.base - this.ch * 0.7, 10 + r * 10 + (e.lucky ? 30 : 0), cols, 220 + r * 60);
                    if (r >= 3 || e.lucky || colorOf(e.uid) >= 4) { this.flash = 0.6; this.flashColor = RARITIES[Math.max(r, 3)].color; }
                } }];
            } else if (e.type === 'keep') {
                if (this.item && this.item.uid === e.uid) {
                    const p = this.itemPos(time);
                    const tg = this.targets().book;
                    this.flying.push({ uid: e.uid, x: p.x, y: p.y, s: p.s, tx: tg.x, ty: tg.y, t: 0 });
                    if (e.isNew) this.burst(p.x, p.y, 12, ['#fff3c4', '#ffe08a', '#a3f7bf'], 160);
                    this.item = null;
                }
            } else if (e.type === 'sell') {
                const p = this.item && this.item.uid === e.uid ? this.itemPos(time) : { x: this.w / 2, y: this.h * 0.55 };
                this.coinsTo(p.x, p.y, 4 + Math.round(Math.log2(e.coins + 1) * 1.5));
                this.floatText('+' + e.coins.toLocaleString(), p.x, p.y - 20, e.wanted ? '#7fffb0' : '#ffe08a');
                if (this.item && this.item.uid === e.uid) this.item = null;
            } else if (e.type === 'set') {
                this.burst(this.w / 2, this.h * 0.35, 46, ['#ff6b8b', '#ffd56b', '#6be0ff', '#a3f7bf', '#c38bff'], 380, 'confetti');
            } else if (e.type === 'tier') {
                this.tier = e.tier;
                this.flash = 1; this.flashColor = '#fff6d0';
                this.burst(this.cx, this.base - this.ch * 0.5, 60, ['#ffe08a', '#fff', '#ffd56b'], 420);
            } else if (e.type === 'tradeup' || e.type === 'buy') {
                const tg = this.targets().book;
                this.flying.push({ uid: e.uid, x: this.w / 2, y: this.h * 0.45, s: 120, tx: tg.x, ty: tg.y, t: -0.35 });
                this.burst(this.w / 2, this.h * 0.45, 24, ['#a3f7bf', '#fff3c4', '#6be0ff'], 240);
            } else if (e.type === 'full') {
                this.shake = 0.4;
                this.pose('sad', 1.8);
            } else if (e.type === 'deny' && e.why === 'pending') {
                this.shake = 0.25;                     // a locked little jolt: choose first
                this.pose('think', 1.2);
            } else if (e.type === 'deny') this.pose('sad', 1.4);
            if (e.type === 'set' || e.type === 'chapter' || e.type === 'tier' || e.type === 'upgrade' || e.type === 'tradeup' || e.type === 'buy') this.pose('cheer', 1.8);
            else if (e.type === 'keep' && e.isNew && ITEMS[baseOf(e.uid)].rarity >= 2 && this.bixie.pose === 'idle') this.pose('cheer', 0.9);
        }
    }

    sync(G) {
        if (this.tier !== G.tier) this.tier = G.tier;
        if (G.pending && (!this.item || this.item.uid !== G.pending.uid)) {
            this.item = { uid: G.pending.uid, t: -10, rarity: ITEMS[baseOf(G.pending.uid)].rarity, lucky: G.pending.lucky };
        }
        if (!G.pending) this.item = null;
    }

    frame(G, dt, time) {
        this.resize();
        this.glide();
        this.sync(G);
        const { ctx } = this;
        ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
        this.drawBackdrop(ctx);

        for (let i = this.later.length - 1; i >= 0; i--) if (time >= this.later[i].at) { this.later[i].fn(); this.later.splice(i, 1); }
        this.rattle = Math.max(0, this.rattle - dt);
        this.bounce = Math.max(0, this.bounce - dt * 3.5);
        // shut while it rattles (a find from the last tap is replaced), open while a find waits
        this.lid = this.rattle > 0 ? 0 : G.pending ? 1 : Math.max(0, this.lid - dt * 3);
        // left alone, the chest wobbles every few seconds: there is still something inside
        if (this.lastTap === null) this.lastTap = time;
        if (!this.idleOn) this.lastTap = Math.max(this.lastTap, time - 4);
        if (this.idleOn && time - this.lastTap > 5 && time >= this.nextWobble) {
            this.wob = time;
            this.nextWobble = time + 3.2;
            this.wobbles++;
            this.burst(this.cx, this.base - this.ch * 0.85, this.reduced ? 3 : 7, ['#fff3c4', '#ffd56b', '#ffe8b0'], 120);
            this.onWobble?.();
        }
        this.shake = Math.max(0, this.shake - dt);
        this.flash = Math.max(0, this.flash - dt * 1.8);

        // glow under the chest, coloured by the find it holds
        const glowCol = this.item ? (colorOf(this.item.uid) === 5 ? PRISM[Math.floor(time * 3) % 5] : RARITIES[this.item.rarity].color) : '#ffcf6b';
        const gr = ctx.createRadialGradient(this.cx, this.base - this.ch * 0.4, 10, this.cx, this.base - this.ch * 0.4, this.cw * 1.1);
        gr.addColorStop(0, hexA(glowCol, 0.28 + this.lid * 0.25));
        gr.addColorStop(1, hexA(glowCol, 0));
        ctx.fillStyle = gr;
        ctx.fillRect(this.cx - this.cw * 1.2, this.base - this.ch * 1.8, this.cw * 2.4, this.ch * 2.2);

        // the chest
        const set = this.chests[this.tier];
        const im = this.lid > 0.5 ? set.open : set.closed;
        if (im.complete && im.naturalWidth) {
            const k = this.cw / 360;           // chests.py scales every closed chest to 360 px wide
            const sq = Math.sin(this.bounce * Math.PI) * 0.08;
            const iw = im.naturalWidth * k * (1 + sq), ih = im.naturalHeight * k * (1 - sq);
            let dx = this.shake ? Math.sin(time * 60) * 6 * this.shake : 0, dy = 0, ang = 0;
            const calm = this.reduced ? 0.35 : 1;
            if (this.rattle > 0) {                     // the tap: a quick tight rattle
                const p = this.rattle / this.rattleLen;
                ang += Math.sin(time * 85) * 0.07 * p * calm;
                dx += Math.sin(time * 97) * 3 * p * calm;
            }
            if (this.wob) {                            // idle: a wobble and a little hop
                const p = (time - this.wob) / 0.7;
                if (p >= 1) this.wob = 0;
                else {
                    const env = Math.sin(p * Math.PI);
                    ang += Math.sin(p * Math.PI * 6) * 0.06 * env * calm;
                    dy -= env * 7 * calm;
                }
            }
            ctx.save();
            ctx.shadowColor = 'rgba(0,0,0,0.45)';
            ctx.shadowBlur = 18;
            ctx.shadowOffsetY = 8;
            ctx.translate(this.cx + dx, this.base + dy);
            ctx.rotate(ang);
            ctx.drawImage(im, -iw / 2, -ih, iw, ih);
            ctx.restore();
        }

        this.drawBixie(ctx, dt, time);

        // the find, hovering over the open chest
        if (this.item) this.drawItem(ctx, time);

        // finds flying into the scrapbook
        for (let i = this.flying.length - 1; i >= 0; i--) {
            const f = this.flying[i];
            f.t += dt;
            const k = ease(Math.max(0, Math.min(1, f.t / 0.55)));
            const c = tintedNow(f.uid);
            if (c && f.t > 0) {
                const s = lerp(f.s, 26, k);
                const x = lerp(f.x, f.tx, k), y = lerp(f.y, f.ty, k) - Math.sin(k * Math.PI) * 60;
                ctx.globalAlpha = 1 - Math.max(0, k - 0.85) / 0.15;
                ctx.drawImage(c, x - s / 2, y - s / 2, s, s);
                ctx.globalAlpha = 1;
            }
            if (f.t > 0.6) this.flying.splice(i, 1);
        }

        this.drawParticles(ctx, dt);

        for (let i = this.floats.length - 1; i >= 0; i--) {
            const f = this.floats[i];
            f.t += dt;
            ctx.globalAlpha = Math.max(0, 1 - f.t / 1.1);
            ctx.font = '700 26px Fredoka, system-ui, sans-serif';
            ctx.textAlign = 'center';
            ctx.lineWidth = 5;
            ctx.strokeStyle = 'rgba(40,20,10,0.8)';
            ctx.strokeText(f.text, f.x, f.y - f.t * 50);
            ctx.fillStyle = f.color;
            ctx.fillText(f.text, f.x, f.y - f.t * 50);
            ctx.globalAlpha = 1;
            if (f.t > 1.1) this.floats.splice(i, 1);
        }

        if (this.flash > 0 && !this.reduced) {
            ctx.fillStyle = hexA(this.flashColor, this.flash * 0.25);
            ctx.fillRect(0, 0, this.w, this.h);
        }
    }

    drawBixie(ctx, dt, time) {
        const b = this.bixie;
        b.t += dt;
        if (b.pose !== 'idle' && b.t > b.until) b.pose = 'idle';
        const im = this.bixieImgs[b.pose], ref = this.bixieImgs.idle;
        if (!im.complete || !im.naturalWidth || !ref.naturalHeight) return;
        const k = this.bh / ref.naturalHeight;          // one scale for every pose: a cheer is taller
        const w = im.naturalWidth * k, hgt = im.naturalHeight * k;
        const breathe = 1 + Math.sin(time * 2.4) * 0.012;
        const hop = b.pose === 'cheer' && !this.reduced ? Math.abs(Math.sin(b.t * 9)) * 10 : 0;
        ctx.save();
        ctx.fillStyle = 'rgba(0,0,0,0.3)';
        ctx.beginPath(); ctx.ellipse(this.bx, this.base + 2, w * 0.36, 7, 0, 0, TAU); ctx.fill();
        ctx.translate(this.bx, this.base - hop);
        ctx.scale(1, breathe);
        ctx.drawImage(im, -w / 2, -hgt, w, hgt);
        ctx.restore();
    }

    drawBackdrop(ctx) {
        const { w, h } = this;
        ctx.fillStyle = '#1b1020';
        ctx.fillRect(0, 0, w, h);
        const bg = this.bg;
        if (bg.complete && bg.naturalWidth) {
            // cover, anchored so the rug sits under the resting chest (it stays put while the chest glides)
            const k = Math.max(w / bg.naturalWidth, h / bg.naturalHeight);
            const iw = bg.naturalWidth * k, ih = bg.naturalHeight * k;
            const rugY = 0.78 * ih;                         // the rug in the painting
            let oy = this.base - rugY + this.ch * 0.1;
            oy = Math.min(0, Math.max(h - ih, oy));
            const ox = this.landscape ? Math.min(0, Math.max(w - iw, this.cx - iw / 2)) : (w - iw) / 2;
            ctx.drawImage(bg, ox, oy, iw, ih);
        }
        const v = ctx.createRadialGradient(this.cx, this.base - this.ch, Math.min(w, h) * 0.2, this.cx, this.base - this.ch, Math.max(w, h) * 0.8);
        v.addColorStop(0, 'rgba(20,10,25,0)');
        v.addColorStop(1, 'rgba(20,10,25,0.6)');
        ctx.fillStyle = v;
        ctx.fillRect(0, 0, w, h);
    }

    drawItem(ctx, time) {
        const it = this.item;
        if (it.t > time) return;                        // still rattling: the find isn't out yet
        const age = it.t < 0 ? 1 : Math.min(1, (time - it.t) / 0.45);
        const p = this.itemPos(time);
        const k = ease(age);
        const s = p.s * (0.3 + 0.7 * k);
        const y = lerp(this.base - this.ch * 0.6, p.y, k);
        const col = colorOf(it.uid);
        const rc = col === 5 ? PRISM[Math.floor(time * 4) % 5] : RARITIES[it.rarity].color;
        // aura
        const a = ctx.createRadialGradient(p.x, y, s * 0.1, p.x, y, s * 0.85);
        a.addColorStop(0, hexA(rc, 0.55));
        a.addColorStop(1, hexA(rc, 0));
        ctx.fillStyle = a;
        ctx.beginPath(); ctx.arc(p.x, y, s * 0.85, 0, TAU); ctx.fill();
        // rays for rare and better, or a lucky open
        if ((it.rarity >= 2 || it.lucky || col >= 4) && !this.reduced) {
            ctx.save();
            ctx.translate(p.x, y);
            ctx.rotate(time * 0.6);
            const n = 8 + it.rarity * 2;
            for (let i = 0; i < n; i++) {
                ctx.rotate(TAU / n);
                ctx.fillStyle = hexA(col === 5 ? PRISM[i % 5] : rc, 0.16);
                ctx.beginPath();
                ctx.moveTo(0, 0);
                ctx.lineTo(s * 1.15, -s * 0.09);
                ctx.lineTo(s * 1.15, s * 0.09);
                ctx.fill();
            }
            ctx.restore();
        }
        const c = tintedNow(it.uid);
        if (c) {
            ctx.save();
            ctx.shadowColor = hexA(rc, 0.9);
            ctx.shadowBlur = 16;
            ctx.drawImage(c, p.x - s / 2, y - s / 2, s, s);
            ctx.restore();
        }
        // twinkles on gilded and prismatic finds
        if (col >= 4) {
            for (let i = 0; i < 4; i++) {
                const ph = time * 2 + i * 1.7;
                const tw = Math.max(0, Math.sin(ph));
                const ang = i * 1.9 + Math.floor(ph / Math.PI) * 2.3;
                star(ctx, p.x + Math.cos(ang) * s * 0.42, y + Math.sin(ang) * s * 0.42, 4 + tw * 7, hexA(col === 5 ? PRISM[i] : '#fff7d0', tw));
            }
        }
    }

    drawParticles(ctx, dt) {
        for (let i = this.parts.length - 1; i >= 0; i--) {
            const p = this.parts[i];
            p.t += dt;
            if (p.kind === 'coin') {
                if (p.t < 0) continue;
                const k = ease(Math.min(1, p.t / p.life));
                const x = lerp(p.x, p.tx, k), y = lerp(p.y, p.ty, k) - Math.sin(k * Math.PI) * 50;
                coin(ctx, x, y, 9 - k * 3);
                if (p.t >= p.life) { this.parts.splice(i, 1); this.onCoin?.(); }
                continue;
            }
            p.vy += 420 * dt * (p.kind === 'confetti' ? 0.5 : 1);
            p.vx *= 1 - dt * 1.5;
            p.x += p.vx * dt; p.y += p.vy * dt;
            p.spin += dt * 8;
            const al = Math.max(0, 1 - p.t / p.life);
            if (p.kind === 'confetti') {
                ctx.save();
                ctx.translate(p.x, p.y); ctx.rotate(p.spin);
                ctx.fillStyle = hexA(p.c, al);
                ctx.fillRect(-p.r, -p.r * 0.4, p.r * 2, p.r * 0.8);
                ctx.restore();
            } else star(ctx, p.x, p.y, p.r * 1.6, hexA(p.c, al));
            if (p.t >= p.life) this.parts.splice(i, 1);
        }
    }
}

function star(ctx, x, y, r, color) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(x, y - r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.quadraticCurveTo(x, y, x, y + r);
    ctx.quadraticCurveTo(x, y, x - r, y);
    ctx.quadraticCurveTo(x, y, x, y - r);
    ctx.fill();
}

function coin(ctx, x, y, r) {
    ctx.fillStyle = '#b9781d';
    ctx.beginPath(); ctx.arc(x, y + 1.5, r, 0, TAU); ctx.fill();
    ctx.fillStyle = '#ffd35c';
    ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
    ctx.fillStyle = '#fff1b0';
    ctx.beginPath(); ctx.arc(x - r * 0.3, y - r * 0.3, r * 0.35, 0, TAU); ctx.fill();
}

/** '#rrggbb' + alpha → rgba(). */
function hexA(hex, a) {
    const n = parseInt(hex.slice(1), 16);
    return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${Math.max(0, Math.min(1, a))})`;
}

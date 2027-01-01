// The Canvas 2D view. Reads G every frame and turns the sim's events into effects; never changes G.

import { img, sprite, loadTitle, loadRest, loadTall } from './assets.js';
import { Fx, CONFETTI } from './fx.js';
import { BattleView } from './battle.js';
import { NightView, glow } from './night.js';
import { GIRL_IDS } from '../sim/data.js';

export class View {
    constructor(canvas) {
        this.canvas = canvas; this.ctx = canvas.getContext('2d');
        this.fx = new Fx(); this.battle = new BattleView(this.fx); this.night = new NightView(this.fx);
        this.top = 60; this.bottom = 80; this.fade = 0; this.last = ''; this.muted = false;
        this.resize();
        const on = () => this.resize();
        window.addEventListener('resize', on); window.visualViewport?.addEventListener('resize', on);
    }
    async load(onProgress) { await loadTitle(); onProgress?.(0); await loadRest(onProgress); this.ready = true; }
    resize() {
        const vv = window.visualViewport, w = Math.max(1, Math.round(vv ? vv.width * vv.scale : innerWidth)), h = Math.max(1, Math.round(vv ? vv.height * vv.scale : innerHeight)), dpr = Math.min(window.devicePixelRatio || 1, 2);
        if (w === this.w && h === this.h && dpr === this.dpr) return;
        Object.assign(this, { w, h, dpr }); this.night.dpr = dpr;
        this.canvas.style.width = w + 'px'; this.canvas.style.height = h + 'px';
        this.canvas.width = Math.round(w * dpr); this.canvas.height = Math.round(h * dpr);
        if (w < h * .85) loadTall();
        this.onresize?.();
    }
    get box() { return { W: this.w, H: this.h, top: this.top, bottom: this.bottom, card: this.card || 0 }; }
    onEvents(G, events) {
        for (const e of events) {
            if (['battle', 'dusk', 'dawn'].includes(e.type)) { this.fx.clear(); this.battle.reset(); this.fade = 1; if (e.type !== 'battle') { this.wipe = 0; this.wipeTo = e.type; } }
            if (G.battle || ['ko', 'hit', 'won', 'drop'].includes(e.type)) this.battle.onEvent(e, G.battle);
            this.night.onEvent(e);
        }
    }
    /** What is under a tap at client coordinates, at night. */
    hit(cx, cy, G) { const r = this.canvas.getBoundingClientRect(); return this.night.hit(cx - r.left, cy - r.top, G, this.box); }

    frame(G, mode, dt, time) {
        this.resize();
        if (this.muted) return;
        const { ctx } = this;
        ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
        ctx.imageSmoothingQuality = 'high';
        this.fx.step(dt); this.fx.box = mode === 'title' ? null : this.box;
        const scene = mode === 'title' ? 'title' : ['night', 'open'].includes(G.phase) ? 'night' : 'day';
        if (scene !== this.last) { if (this.last) this.fade = 1; this.last = scene; this.fx.clear(); this.battle.snap = true; }
        if (scene === 'title') this.title(dt, time);
        else if (scene === 'night') this.night.draw(ctx, G, dt, time, this.box);
        else this.battle.draw(ctx, G, dt, time, this.box);
        if (this.fade > 0) { ctx.fillStyle = `rgba(28,14,48,${this.fade})`; ctx.fillRect(0, 0, this.w, this.h); this.fade = Math.max(0, this.fade - dt * 2.2); }
        if (this.wipe !== undefined && this.wipe < 1) this.sky(dt, time);
    }

    /** Dusk and dawn: the evening sky comes down like a curtain and the lamps light one by one, or the morning rises. */
    sky(dt, time) {
        const { ctx, w: W, h: H } = this, night = this.wipeTo === 'dusk'; this.wipe = Math.min(1, this.wipe + dt / (this.fx.calm ? .5 : 1.25));
        const k = this.wipe, e = k * k * (3 - 2 * k), y = night ? -H * 1.25 + e * H * 2.5 : H * 1.25 - e * H * 2.5, g = ctx.createLinearGradient(0, y, 0, y + H * 1.25), C = night ? ['#1b1238', '#4a2a80', '#d8607a', '#ffb06a'] : ['#ffe9a8', '#ffc58a', '#9fdcff', '#6cc0f5'];
        C.forEach((c, i) => g.addColorStop(i / 3, c)); ctx.save(); ctx.globalAlpha = Math.min(1, Math.sin(k * Math.PI) * 2.4); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
        if (night) for (let i = 0; i < 9; i++) { const on = k * 1.5 > i / 9 + .12, x = W * (i + .5) / 9, yy = H * .4 + Math.sin(i / 8 * Math.PI) * H * .06; ctx.fillStyle = on ? '#fff0c0' : '#5a4a7a'; if (on) glow(ctx, x, yy, 46, '#ffc85a', .9); ctx.beginPath(); ctx.arc(x, yy, 8, 0, 7); ctx.fill(); }
        else glow(ctx, W / 2, H * (1 - e * .75), Math.min(W, H) * .5, '#ffe27a', .9);
        ctx.restore();
    }
    sparkle() { this.fx.burst('bit', 550, .5, 260, 40, { v: 420, up: 120, size: 15, life: 2, colors: CONFETTI }); }

    /** The whole cast waving in front of the lit tents. */
    title(dt, time) {
        const { ctx, w: W, h: H } = this, im = img('bg-title');
        ctx.fillStyle = '#1b1238'; ctx.fillRect(0, 0, W, H);
        if (im) { const k = Math.max(W / im.width, H / im.height) * 1.03, x = (W - im.width * k) / 2 + Math.sin(time * .12) * W * .008; ctx.drawImage(im, x, H - im.height * k + 2, im.width * k, im.height * k); }
        glow(ctx, W / 2, H * .7, Math.max(W, H) * .5, '#ff9a4a', .18 + .03 * Math.sin(time * 1.4));
        const small = W < 620, order = small ? ['mimi', 'pip', 'luna', 'choco', 'roxy', 'sylvie', 'bella'] : ['roxy', 'mimi', 'sylvie', 'bella', 'luna', 'pip', 'choco'];
        for (const g of this.met || []) { if (small) order.splice(2, 0, g); else order.splice(g === 'mei' ? 1 : order.length - 1, 0, g); }          // the two who join later stand on the title once they have
        const N = order.length, rear = N - 3, foot = H - Math.max(16, H * .035);
        order.forEach((g, i) => {
            let x, y, h;
            if (small) { const back = i < rear; h = Math.min(H * .2, W * .36); x = W * (back ? .12 + .76 / Math.max(1, rear - 1) * i : .22 + .28 * (i - rear)); y = foot - (back ? h * .62 : 0); if (g === 'bella') { x = W * .5; } if (g === 'choco') x = W * .85; if (g === 'roxy') x = W * .2; if (g === 'sylvie') x = W * .8; }
            else { h = Math.min(H * .34, W * .17); const mid = (N - 1) / 2, o = Math.abs(i - mid); x = W / 2 + (i - mid) * Math.min(W * .924 / N, h * .98); y = foot - o * h * .035; if (g === 'bella') h *= 1.1; }
            const t = time * 1 + i * .9, wave = (t % 4.6) < 2.3, hop = wave ? Math.abs(Math.sin(t * 5.2)) * h * .07 : 0, br = Math.sin(t * 3.2) * .018;
            ctx.save(); ctx.fillStyle = 'rgba(18,8,34,.45)'; ctx.beginPath(); ctx.ellipse(x, y, h * .27, h * .05, 0, 0, 7); ctx.fill(); ctx.restore();
            sprite(ctx, g, wave ? 'joy' : 'idle', x, y - hop, h, { flip: small ? g === 'choco' : i > (N - 1) / 2, sy: 1 + br, sx: 1 - br });
        });
        if (Math.random() < dt * (this.fx.calm ? 1 : 6)) this.fx.add({ kind: 'bit', x: Math.random() * W, y: .5, h: H, vh: -40, vx: (Math.random() - .5) * 30, g: 0, life: 9, size: 9, vr: 3, color: CONFETTI[Math.random() * 6 | 0] });
        this.fx.draw(ctx, (x, y, h) => [x, H - h, 1]);
    }
}
export { GIRL_IDS };

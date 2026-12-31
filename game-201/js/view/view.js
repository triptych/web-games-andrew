// The Canvas 2D view. Reads G every frame and turns the sim's events into effects; never changes G.

import { img, sprite, loadTitle, loadRest } from './assets.js';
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
        this.onresize?.();
    }
    get box() { return { W: this.w, H: this.h, top: this.top, bottom: this.bottom }; }
    onEvents(G, events) {
        for (const e of events) {
            if (['battle', 'dusk', 'dawn'].includes(e.type)) { this.fx.clear(); this.battle.reset(); this.fade = 1; }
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
    }

    /** The whole cast waving in front of the lit tents. */
    title(dt, time) {
        const { ctx, w: W, h: H } = this, im = img('bg-title');
        ctx.fillStyle = '#1b1238'; ctx.fillRect(0, 0, W, H);
        if (im) { const k = Math.max(W / im.width, H / im.height) * 1.03, x = (W - im.width * k) / 2 + Math.sin(time * .12) * W * .008; ctx.drawImage(im, x, H - im.height * k + 2, im.width * k, im.height * k); }
        glow(ctx, W / 2, H * .7, Math.max(W, H) * .5, '#ff9a4a', .18 + .03 * Math.sin(time * 1.4));
        const small = W < 620, order = small ? ['mimi', 'pip', 'luna', 'choco', 'roxy', 'sylvie', 'bella'] : ['roxy', 'mimi', 'sylvie', 'bella', 'luna', 'pip', 'choco'];
        const foot = H - Math.max(16, H * .035);
        order.forEach((g, i) => {
            let x, y, h;
            if (small) { const back = i < 4; h = Math.min(H * .2, W * .36); x = W * (back ? .14 + .24 * i : .22 + .28 * (i - 4)); y = foot - (back ? h * .62 : 0); if (g === 'bella') { x = W * .5; } if (g === 'roxy') x = W * .2; if (g === 'sylvie') x = W * .8; }
            else { h = Math.min(H * .34, W * .17); const o = Math.abs(i - 3); x = W / 2 + (i - 3) * Math.min(W * .132, h * .98); y = foot - o * h * .035; if (i === 3) h *= 1.1; }
            const t = time * 1 + i * .9, wave = (t % 4.6) < 2.3, hop = wave ? Math.abs(Math.sin(t * 5.2)) * h * .07 : 0, br = Math.sin(t * 3.2) * .018;
            ctx.save(); ctx.fillStyle = 'rgba(18,8,34,.45)'; ctx.beginPath(); ctx.ellipse(x, y, h * .27, h * .05, 0, 0, 7); ctx.fill(); ctx.restore();
            sprite(ctx, g, wave ? 'joy' : 'idle', x, y - hop, h, { flip: i > 3 && !small, sy: 1 + br, sx: 1 - br });
        });
        if (Math.random() < dt * (this.fx.calm ? 1 : 6)) this.fx.add({ kind: 'bit', x: Math.random() * W, y: .5, h: H, vh: -40, vx: (Math.random() - .5) * 30, g: 0, life: 9, size: 9, vr: 3, color: CONFETTI[Math.random() * 6 | 0] });
        this.fx.draw(ctx, (x, y, h) => [x, H - h, 1]);
    }
}
export { GIRL_IDS };

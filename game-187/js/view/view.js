// Aetherial Genesis — the canvas: sizes it to the stage rect (in px, from visualViewport via main.js), switches
// between the world map and the battle with a fade through black, and hands events to both. Never writes G.

import { MapScene } from './map.js';
import { FightScene } from './fight.js';

export class View {
    constructor(canvas, cb) {
        this.canvas = canvas;
        this.ctx = canvas.getContext('2d');
        this.map = new MapScene();
        this.fight = new FightScene(cb);
        this.scene = 'map';         // what is on screen
        this.fade = 0;              // 0 clear .. 1 black
        this.fading = null;         // the scene being faded to
        this.speed = 1;
        this.rect = { x: 0, y: 0, w: 1, h: 1 };
        this.dpr = 1;
    }

    /** Put the canvas over the stage rect (css px). */
    setRect(x, y, w, h) {
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        w = Math.max(1, Math.round(w)); h = Math.max(1, Math.round(h));
        const r = this.rect;
        if (r.x === x && r.y === y && r.w === w && r.h === h && dpr === this.dpr) return;
        this.rect = { x, y, w, h };
        this.dpr = dpr;
        const s = this.canvas.style;
        s.left = x + 'px'; s.top = y + 'px'; s.width = w + 'px'; s.height = h + 'px';
        this.canvas.width = Math.round(w * dpr);
        this.canvas.height = Math.round(h * dpr);
    }

    /** The scene the game wants on screen now. */
    want(G) {
        if (!G) return 'map';
        if (G.phase === 'battle' || this.fight.busy) return 'battle';
        return 'map';
    }

    get busy() { return this.fight.busy || this.fading !== null || (this.scene === 'battle' && this.fade > 0.02); }

    onEvents(G, events) {
        this.map.onEvents(G, events);
        this.fight.onEvents(G, events);
    }

    /** Jump straight to the right scene (a loaded game, a fresh start). */
    snap(G) {
        this.scene = this.want(G);
        this.fade = 0;
        this.fading = null;
        if (G?.battle) this.fight.sync(G);
    }

    frame(G, dt) {
        const want = this.want(G);
        if (want !== this.scene && this.fading !== want) this.fading = want;
        if (this.fading) {
            this.fade = Math.min(1, this.fade + dt * 3.2 * this.speed);
            if (this.fade >= 1) { this.scene = this.fading; this.fading = null; }
        } else this.fade = Math.max(0, this.fade - dt * 2.6 * this.speed);

        if (G) this.map.update(G, dt);
        // battle playback waits for the fade-in
        this.fight.speed = this.speed;
        this.fight.update(G, this.scene === 'battle' && !this.fading && this.fade < 0.3 ? dt : 0);
        if (this.scene !== 'battle') this.fight.fx.update(dt);

        const { ctx } = this;
        const { w, h } = this.rect;
        ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
        ctx.imageSmoothingEnabled = true;
        if (this.scene === 'battle') this.fight.draw(ctx, G, w, h);
        else if (G) this.map.draw(ctx, G, w, h);
        if (this.fade > 0) {
            ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
            ctx.fillStyle = `rgba(0, 0, 0, ${this.fade})`;
            ctx.fillRect(0, 0, w, h);
        }
    }
}

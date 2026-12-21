// The picture window: about 720 by 176 one-bit pixels, the top half of a Hercules screen. A scene is drawn in greys, then
// turned into dots with a fixed 4 by 4 pattern, so only things that move change, and nothing crawls.
import { PIC, VIEW } from '../config.js';
import { kit } from './kit.js';
import { S } from './scenes.js';
import { face, hasFace } from './faces.js';
import { W, val } from '../sim/core.js';

export const PHOSPHOR = { green: [74, 255, 128], amber: [255, 182, 56], white: [232, 238, 232] };
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16 * 255);
const FPS = 8, LINES = 260;            // redraws a second, and lines a second when a new picture arrives

export class View {
    constructor(canvas) {
        this.cv = canvas; this.cx = canvas.getContext('2d'); this.buf = document.createElement('canvas');
        this.bx = this.buf.getContext('2d', { willReadFrequently: true }); this.d = kit(this.bx);
        this.size(PIC.w, PIC.h);
        this.t = 0; this.acc = 1; this.reveal = this.h; this.key = ''; this.calm = false; this.color = PHOSPHOR.green; this.talking = false; this.glow = 0; this.flicker = 0; this.frames = 0;
    }
    size(w, h) { this.w = w; this.h = h; for (const c of [this.cv, this.buf]) { c.width = w; c.height = h; } this.out = this.cx.createImageData(w, h); this.acc = 1; this.reveal = h; }
    /** Fits the box with whole dots: each is k by about 1.55k device pixels, so the dot pattern never beats against the screen. */
    fit() {
        const box = this.cv.parentElement, r = window.devicePixelRatio || 1, dw = Math.floor(box.clientWidth * r), dh = Math.floor(box.clientHeight * r); if (dw < 50 || dh < 20) return;
        const k = Math.max(1, Math.round(dw / PIC.w)), ky = Math.max(1, Math.round(k * 1.55)), w = Math.ceil(dw / k), h = Math.ceil(dh / ky);
        this.cv.style.width = w * k / r + 'px'; this.cv.style.height = h * ky / r + 'px';
        if (w !== this.w || h !== this.h) this.size(w, h);
    }
    setPhosphor(id) { this.color = PHOSPHOR[id] ?? PHOSPHOR.green; this.acc = 1; }
    fx(id) { if (id === 'flicker') this.flicker = this.calm ? 0 : 1.1; else this.glow = 1; }
    sceneOf(G, scene) { return scene ?? (G ? val(W.rooms[G.room].pic, G) : 'title'); }
    frame(G, dt, scene) {
        this.t += this.calm ? 0 : dt; this.acc += dt * FPS;
        const id = this.sceneOf(G, scene), key = `${id}:${G?.room}:${scene ?? ''}`;
        if (key !== this.key) { this.key = key; this.reveal = this.calm ? this.h : 0; this.acc = 1; }
        const was = this.reveal;
        if (this.reveal < this.h) this.reveal = Math.min(this.h, this.reveal + dt * LINES * this.h / PIC.h);
        this.glow = Math.max(0, this.glow - dt * 0.7); this.flicker = Math.max(0, this.flicker - dt);
        if (this.acc < 1 && was === this.reveal) return;
        this.acc = this.acc >= 1 ? 0 : this.acc;
        this.paint(G, id);
    }
    paint(G, id) {
        const c = this.bx; this.frames++;
        c.setTransform(this.w / VIEW.w, 0, 0, this.h / VIEW.h, 0, 0); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; c.lineJoin = 'round';
        this.d.clear(0);
        (S[id] ?? S.title)(this.d, G ?? {}, this.t);
        if (this.flicker > 0 && Math.sin(this.flicker * 11) > 0) { c.fillStyle = 'rgba(0,0,0,0.72)'; c.fillRect(0, 0, VIEW.w, VIEW.h); }       // a slow dip in the lights, not a strobe
        if (this.glow > 0) this.d.glow(360, 150, 420, this.glow * 0.4, 200);
        if (G?.who && hasFace(G.who) && id !== 'dead' && id !== 'title') face(this.d, G.who, 580, 104, this.t, this.talking && !this.calm);
        this.dots();
    }
    dots() {
        const { w, h } = this, src = this.bx.getImageData(0, 0, w, h).data, o = this.out.data, [r, g, b] = this.color, stop = Math.floor(this.reveal);
        let i = 0;
        for (let y = 0; y < h; y++) {
            if (y >= stop) break;              // the old picture stays until the new one has been drawn over it
            const row = (y & 3) * 4;
            for (let x = 0; x < w; x++, i += 4) { const on = src[i] > BAYER[row + (x & 3)]; o[i] = on ? r : 0; o[i + 1] = on ? g : 0; o[i + 2] = on ? b : 0; o[i + 3] = 255; }
        }
        if (stop < h) for (let x = 0, k = stop * w * 4; x < w; x++, k += 4) { o[k] = r; o[k + 1] = g; o[k + 2] = b; o[k + 3] = 255; }
        this.cx.putImageData(this.out, 0, 0);
    }
    /** share of lit pixels, for the tests: a picture that is all one colour is a broken picture */
    lit() { const o = this.out.data; let n = 0; for (let i = 0; i < o.length; i += 4) if (o[i] + o[i + 1] + o[i + 2]) n++; return n / (o.length / 4); }
}

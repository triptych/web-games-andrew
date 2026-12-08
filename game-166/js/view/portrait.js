// A villager's bust portrait on a warm vignette, alive: it breathes, sways, brightens with lantern
// flicker, beams (the joy frame and a hop) when you buy something, and shakes its head when you can't.

import { PORTRAITS } from './atlas.js';

let sheet = null;
const ready = new Promise((res) => {
    const im = new Image();
    im.onload = () => { sheet = im; res(im); };
    im.onerror = () => res(null);
    im.src = 'art/portraits.png';
});
export const portraitsReady = ready;

function lighten(hex, k) {
    const n = parseInt(hex.slice(1), 16);
    const f = (v) => Math.min(255, Math.round(v + (255 - v) * k));
    return `rgb(${f((n >> 16) & 255)},${f((n >> 8) & 255)},${f(n & 255)})`;
}

export class Portrait {
    constructor(canvas) {
        this.c = canvas;
        this.g = canvas.getContext('2d');
        this.who = null;
        this.bg = '#4a3222';
        this.joyT = 0;
        this.noT = 0;
        this.t = 0;
        this.motes = Array.from({ length: 14 }, () => ({ x: Math.random(), y: Math.random(), s: 0.2 + Math.random() * 0.6, p: Math.random() * 6 }));
    }
    set(who, bg) { this.who = who; this.bg = bg; this.joyT = 0; this.noT = 0; }
    joy() { this.joyT = 1.6; }
    no() { this.noT = 0.45; }

    draw(dt) {
        this.t += dt;
        this.joyT = Math.max(0, this.joyT - dt);
        this.noT = Math.max(0, this.noT - dt);
        const g = this.g, W = this.c.width, H = this.c.height, t = this.t;
        g.setTransform(1, 0, 0, 1, 0, 0);
        g.imageSmoothingEnabled = false;
        // the vignette: the villager's own colour, warm in the middle, dark at the rim
        const flick = 1 + 0.04 * Math.sin(t * 7) + 0.02 * Math.sin(t * 17);
        const gr = g.createRadialGradient(W * 0.5, H * 0.45, 4, W * 0.5, H * 0.5, W * 0.75 * flick);
        gr.addColorStop(0, lighten(this.bg, 0.32));
        gr.addColorStop(0.45, this.bg);
        gr.addColorStop(1, '#0a0605');
        g.fillStyle = gr; g.fillRect(0, 0, W, H);
        // a lantern's glow from the upper left
        const lg = g.createRadialGradient(W * 0.18, H * 0.2, 0, W * 0.18, H * 0.2, W * 0.55);
        lg.addColorStop(0, `rgba(255,200,120,${0.22 * flick})`); lg.addColorStop(1, 'rgba(255,200,120,0)');
        g.fillStyle = lg; g.fillRect(0, 0, W, H);
        // dust in the light
        for (const m of this.motes) {
            const x = ((m.x + t * 0.01 * m.s) % 1) * W, y = ((m.y - t * 0.015 * m.s + 1) % 1) * H;
            g.fillStyle = `rgba(255,230,180,${0.25 + 0.25 * Math.sin(t * 2 + m.p)})`;
            g.fillRect(Math.round(x), Math.round(y), 2, 2);
        }
        // the villager
        const f = PORTRAITS[(this.joyT > 0 ? this.who + '_joy' : this.who)] || PORTRAITS[this.who];
        if (sheet && f) {
            const [sx, sy, sw, sh] = f;
            const sc = Math.floor(H / sh) || 1;
            const w = sw * sc, h = sh * sc;
            const breathe = 1 + 0.014 * Math.sin(t * 2.1);
            const sway = Math.sin(t * 0.8) * 1.5;
            const hop = this.joyT > 0 ? -Math.abs(Math.sin((1.6 - this.joyT) * 9)) * 6 * (this.joyT / 1.6) : 0;
            const shake = this.noT > 0 ? Math.sin(this.noT * 60) * 3 * (this.noT / 0.45) : 0;
            g.save();
            g.translate(Math.round(W / 2 + sway + shake), H + 4 + Math.round(hop));
            g.scale(1, breathe);
            g.drawImage(sheet, sx, sy, sw, sh, Math.round(-w / 2), -h, w, h);
            g.restore();
        }
        // a soft inner vignette over everything
        const vg = g.createRadialGradient(W / 2, H / 2, W * 0.35, W / 2, H / 2, W * 0.72);
        vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,0.55)');
        g.fillStyle = vg; g.fillRect(0, 0, W, H);
    }
}

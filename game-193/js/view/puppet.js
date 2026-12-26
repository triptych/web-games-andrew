// One paper puppet: a flat cut-out in two pinned pieces, held up by a rod (the party) or by strings (the foes).
// Every number here is a pose; the director in stage.js moves the poses with tweens.
import { PUP } from './pupsize.js';
import { RIG, PROP } from './rig.js';

const cache = {}, props = {};
export function prop(id) { if (!props[id]) { const i = props[id] = new Image(); i.src = `art/prop/${id}.webp`; i.size = PROP[id]; } return props[id]; }
/** A blurred shadow and a white silhouette (for flashes) of one picture. */
function shades(img, w, h, k) {
    const make = (fill, blur) => {
        const c = document.createElement('canvas'), pad = 16; c.width = w * k + pad * 2; c.height = h * k + pad * 2;
        const x = c.getContext('2d'); if (blur) x.filter = `blur(${blur}px)`;
        x.drawImage(img, pad, pad, w * k, h * k); x.filter = 'none';
        x.globalCompositeOperation = 'source-in'; x.fillStyle = fill; x.fillRect(0, 0, c.width, c.height);
        return { c, pad: pad / k };
    };
    return { shadow: make('#120c08', 5), white: make('#fff8e8', 0) };
}
const picture = (src) => new Promise((res) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = src; });
/** The sprite; for the principals and the lords also their pieces: body, head, weapon arm, tail, necks (dev/art/rig.py). */
export function loadPuppet(id) {
    if (cache[id]) return cache[id];
    const p = cache[id] = { img: new Image(), ready: false, w: PUP[id]?.[0] || 300, h: PUP[id]?.[1] || 400, rig: null };
    p.promise = new Promise((res) => {
        p.img.onload = async () => {
            const k = Math.min(1, 220 / Math.max(p.w, p.h)); Object.assign(p, shades(p.img, p.w, p.h, k));
            if (RIG[id]) {
                const [body, ...ps] = await Promise.all([picture(`art/rig/${id}-body.webp`), ...RIG[id].map((r) => picture(`art/rig/${id}-${r[0]}.webp`))]);
                if (body && ps.every(Boolean)) p.rig = { body: { img: body, ...shades(body, p.w, p.h, k) }, parts: RIG[id].map(([pid, kind, px, py, z, x, y, w, h], i) => ({ pid, kind, px, py, z, x, y, w, h, img: ps[i], n: i, ...shades(ps[i], ps[i].width, ps[i].height, k) })) };
            }
            p.ready = true; res(p);
        };
        p.img.onerror = () => res(p);
    });
    p.img.src = `art/pup/${id}.webp`;
    return p;
}

// wide beasts are pinned at the neck, upright figures at the waist
const WIDE = 1.12;
const PIN = { umibozu: [0.5, 0.72], kasa: [0.5, 0.62], wisp: [0.5, 0.55], void2: [0.42, 0.66], orochi: [0.58, 0.62], salamander: [0.55, 0.5], karkinos: [0.5, 0.55], moth: [0.5, 0.5], strix: [0.5, 0.55], tsuchigumo: [0.4, 0.55] };

export class Puppet {
    constructor(ref, side) {
        this.ref = ref; this.side = side; this.art = loadPuppet(ref);
        this.x = 0; this.y = 0; this.h = 100;               // feet, and drawn height in px
        this.dx = 0; this.dy = 0; this.rot = 0; this.bend = 0; this.flip = 1; this.sx = 1; this.alpha = 1; this.flash = 0; this.grey = 0;
        this.tear = 0; this.seed = Math.random() * 10; this.strings = side === 'e' ? 3 : 0; this.snaps = []; this.gone = false; this.glow = 0; this.slump = 0; this.shake = 0;
        this.arm = 0; this.nod = 0; this.reach = 0; this.strike = -1; this.gather = 0;           // poses of the jointed ones
    }
    get w() { return this.h * this.art.w / this.art.h; }
    /** Where a pin sits on stage, for effects. */
    centre() { return { x: this.x + this.dx, y: this.y + this.dy - this.h * 0.52 }; }
    setRef(ref) { this.ref = ref; this.art = loadPuppet(ref); }

    draw(c, t, topY, floorY, calm) {
        if (this.gone || !this.art.ready || this.alpha <= 0.01) return;
        const { art } = this, wide = art.w / art.h > WIDE, h = this.h, w = this.w;
        const amp = calm ? 0.3 : 1, s = this.seed;
        // the puppeteer's hand is never quite still, and moves in small steps, not smoothly
        const tick = Math.floor((t + s) * 9) / 9;
        const sway = Math.sin(tick * 1.7 + s) * 0.018 * amp * (1 - this.slump), bob = Math.abs(Math.sin(tick * 2.1 + s)) * h * 0.012 * amp * (1 - this.slump);
        const jx = this.shake ? Math.sin(t * 70) * this.shake * h * 0.03 : 0;
        const X = this.x + this.dx + jx, Y = this.y + this.dy - bob, rot = this.rot + sway;
        const pin = PIN[this.ref] || (wide ? [0.42, 0.52] : [0.5, 0.6]);
        const bend = (this.bend + Math.sin(tick * 1.3 + s * 2) * 0.03 * amp * (1 - this.slump)) + this.slump * (wide ? 0.42 : 0.9);
        const fx = this.flip * this.sx;

        // strings and rod, behind the figure
        c.save(); c.globalAlpha = this.alpha;
        if (this.side === 'e') {
            const n = this.strings;
            c.strokeStyle = 'rgba(40,28,20,.75)'; c.lineWidth = Math.max(1, h * 0.0055);
            for (let i = 0; i < n; i++) {
                const k = n === 1 ? 0.5 : i / (n - 1), tx = X + (k - 0.5) * w * 0.62, ty = Y - h * (0.93 - Math.abs(k - 0.5) * 0.5);
                c.beginPath(); c.moveTo(this.x + (k - 0.5) * w * 0.34, topY); c.quadraticCurveTo(tx + Math.sin(tick * 2 + i) * 3, (topY + ty) / 2, tx, ty); c.stroke();
                c.fillStyle = '#a9812f'; c.beginPath(); c.arc(tx, ty, h * 0.011, 0, 7); c.fill();
            }
        } else {
            c.strokeStyle = '#7b5a33'; c.lineCap = 'round'; c.lineWidth = Math.max(2, h * 0.018);
            c.beginPath(); c.moveTo(this.x + this.dx * 0.4, floorY + h * 0.2); c.lineTo(X, Y - h * 0.4); c.stroke();
            c.strokeStyle = 'rgba(255,235,190,.35)'; c.lineWidth = Math.max(1, h * 0.005); c.stroke();
        }
        c.restore();
        for (const z of this.snaps) {                                 // cut strings fall in curls
            const a = Math.min(1, (t - z.t) / 0.9); if (a >= 1) continue;
            c.save(); c.globalAlpha = 1 - a; c.strokeStyle = 'rgba(40,28,20,.8)'; c.lineWidth = Math.max(1, h * 0.006); c.beginPath();
            const bx = X + z.x * w, by = Y - h * 0.85 + a * a * h * 0.9;
            for (let i = 0; i <= 14; i++) { const q = i / 14; c.lineTo(bx + Math.sin(q * 9 + z.x * 9 + a * 5) * h * 0.05 * (1 + a), by - q * h * 0.42 * (1 - a * 0.5)); }
            c.stroke(); c.restore();
        }

        if (art.rig && !this.tear) { this.drawRig(c, t, X, Y, rot, fx, bend, pin, wide, amp); this.drawPin(c, X, Y, rot, fx, pin); return; }
        const paint = (img, ox, oy, k, alpha) => {                     // img is a whole-figure picture; draw it in its two pieces
            const iw = img.width, ih = img.height, W = w * k.w, H = h * k.h;
            const px = pin[0], py = pin[1], over = 0.035;
            const piece = (sx, sy, sw, sh, r) => {
                c.save();
                c.translate((px - 0.5) * w * 1, (py - 1) * h); c.rotate(r); c.translate(-(px - 0.5) * w, -(py - 1) * h);
                c.drawImage(img, sx * iw, sy * ih, sw * iw, sh * ih, -W / 2 + sx * W + ox, -h - (H - h) / 2 + sy * H + oy, sw * W, sh * H);
                c.restore();
            };
            c.globalAlpha = this.alpha * alpha;
            if (wide) { piece(px - over, 0, 1 - px + over, 1, 0); piece(0, 0, px + over, 1, -bend * 0.6); } else { piece(0, py - over, 1, 1 - py + over, 0); piece(0, 0, 1, py + over, bend * (this.side === 'e' ? -1 : 1)); }
        };
        const body = (img, k, ox, oy, alpha) => { c.save(); c.translate(X, Y); c.rotate(rot); c.scale(fx, 1); paint(img, ox / (fx || 1), oy, k, alpha); c.restore(); };
        const sh = art.shadow, ks = { w: (art.w + sh.pad * 2) / art.w, h: (art.h + sh.pad * 2) / art.h };
        if (!this.tear) body(sh.c, ks, -h * 0.035, h * 0.03, 0.34);
        if (this.tear) { this.drawTorn(c, X, Y, rot, fx); return; }
        if (this.glow > 0) { c.save(); c.globalAlpha = this.glow * 0.5; const g = c.createRadialGradient(X, Y - h * 0.5, 4, X, Y - h * 0.5, h * 0.75); g.addColorStop(0, this.glowCol || '#ffe9b0'); g.addColorStop(1, 'rgba(255,240,200,0)'); c.fillStyle = g; c.fillRect(X - h, Y - h * 1.3, h * 2, h * 1.6); c.restore(); }
        body(art.img, { w: 1, h: 1 }, 0, 0, 1);
        if (this.grey > 0) body(sh.c, ks, 0, 0, this.grey * 0.4);
        if (this.flash > 0) body(art.white.c, ks, 0, 0, Math.min(0.9, this.flash));
        this.drawPin(c, X, Y, rot, fx, pin);
    }
    drawPin(c, X, Y, rot, fx, pin) {
        const h = this.h, w = this.w; if (Math.abs(fx) <= 0.3) return;
        c.save(); c.translate(X, Y); c.rotate(rot); c.globalAlpha = this.alpha; c.fillStyle = '#8f6a22'; c.beginPath(); c.arc((pin[0] - 0.5) * w * fx, (pin[1] - 1) * h, h * 0.014, 0, 7); c.fill(); c.fillStyle = '#ecd08a'; c.beginPath(); c.arc((pin[0] - 0.5) * w * fx - h * 0.003, (pin[1] - 1) * h - h * 0.004, h * 0.006, 0, 7); c.fill(); c.restore();
    }
    /** How far one piece is turned right now (radians), and pushed (shares of height). Foes face left, so their arms swing the other way. */
    pose(p, t, amp) {
        const tick = Math.floor((t + this.seed) * 9) / 9, d = this.side === 'e' ? -1 : 1, idle = (sp, a, o = 0) => Math.sin(tick * sp + this.seed * 3 + o) * a * amp * (1 - this.slump);
        switch (p.kind) {
        case 'head': return [this.nod * d + idle(1.1, 0.035) + this.slump * 0.4 * d, 0, 0];
        case 'maw': return [-(this.nod + this.arm * 0.35) + idle(1.1, 0.03) - this.slump * 0.35 - this.gather * -0.22, -this.arm * 0.05, 0];
        case 'arm': return [(this.arm - this.gather * 0.5) * d + idle(1.4, 0.05) + this.slump * 0.7 * d, 0, 0];
        case 'arm2': return [-(this.arm * 0.5 - this.gather * 0.5) * d + idle(1.3, 0.05, 2) - this.slump * 0.5 * d, 0, 0];
        case 'thrust': return [idle(1.4, 0.02) + this.slump * 0.5, this.arm * 0.26, -this.arm * 0.2];
        case 'tail': return [idle(1.9, 0.11) + this.bend * 0.5 + this.gather * 0.2, 0, 0];
        case 'wing': { const f = Math.sin(tick * 3.1 + this.seed) * 0.1 * amp * (1 - this.slump) + this.arm * 0.45 - this.gather * 0.25; return [-f, 0, 0]; }
        case 'wing2': { const f = Math.sin(tick * 3.1 + this.seed) * 0.1 * amp * (1 - this.slump) + this.arm * 0.45 - this.gather * 0.25; return [f, 0, 0]; }
        case 'whip': return [idle(1.6, 0.09) - this.arm * 0.6 + this.gather * 0.25, 0, 0];
        case 'neck': { const s = this.strike === p.n ? this.arm : 0, left = p.px < 0.55 ? 1 : -1; return [idle(1.2 + p.n * 0.13, 0.09, p.n * 1.7) + this.gather * 0.16 * left - s * 0.35 * left - this.slump * 0.5 * left, -s * 0.2, s * 0.1]; }
        default: return [0, 0, 0];
        }
    }
    drawRig(c, t, X, Y, rot, fx, bend, pin, wide, amp) {
        const { art, h, w } = this, { body, parts } = art.rig, px = pin[0], py = pin[1], over = 0.035, turn = wide || this.ref === 'orochi' ? 0 : bend * (this.side === 'e' ? -1 : 1);
        const layer = (kind, ox, oy, alpha) => {
            const pick = (o) => kind === 'img' ? o.img : o[kind].c, grow = (o, W, H) => kind === 'img' ? [0, 0, W, H] : [-o[kind].pad * W / o.w0, -o[kind].pad * H / o.h0, W * (1 + 2 * o[kind].pad / o.w0), H * (1 + 2 * o[kind].pad / o.h0)];
            body.w0 = art.w; body.h0 = art.h; for (const p of parts) { p.w0 = p.img.width; p.h0 = p.img.height; }
            c.save(); c.translate(X, Y); c.rotate(rot + (wide ? bend * 0.12 : 0)); c.scale(fx, 1); c.translate(ox / (fx || 1), oy); c.globalAlpha = this.alpha * alpha;
            const slab = (y0, y1) => { const im = pick(body), g = grow(body, w, h), top = g[1] / h, tall = g[3] / h, a = Math.max(0, (y0 - top) / tall), b = Math.min(1, (y1 - top) / tall); c.drawImage(im, 0, a * im.height, im.width, (b - a) * im.height, -w / 2 + g[0], -h + g[1] + a * g[3], g[2], (b - a) * g[3]); };
            const piece = (p) => { const [r, dx, dy] = this.pose(p, t, amp), g = grow(p, p.w * w, p.h * h); c.save(); c.translate((p.px - 0.5) * w + dx * h, (p.py - 1) * h + dy * h); c.rotate(r); c.translate(-(p.px - 0.5) * w, -(p.py - 1) * h); c.drawImage(pick(p), (p.x - 0.5) * w + g[0], (p.y - 1) * h + g[1], g[2], g[3]); c.restore(); };
            if (turn) { slab(py - over, 2); c.translate((px - 0.5) * w, (py - 1) * h); c.rotate(turn); c.translate(-(px - 0.5) * w, -(py - 1) * h); }
            for (const p of parts) if (p.z < 0) piece(p);
            if (turn) slab(-1, py + over); else slab(-1, 2);
            for (const p of parts) if (p.z > 0) piece(p);
            c.restore();
        };
        layer('shadow', -h * 0.035, h * 0.03, 0.34);
        if (this.glow > 0) { c.save(); c.globalAlpha = this.glow * 0.5 * this.alpha; const g = c.createRadialGradient(X, Y - h * 0.5, 4, X, Y - h * 0.5, h * 0.75); g.addColorStop(0, this.glowCol || '#ffe9b0'); g.addColorStop(1, 'rgba(255,240,200,0)'); c.fillStyle = g; c.fillRect(X - h, Y - h * 1.3, h * 2, h * 1.6); c.restore(); }
        if (this.reach > 0) this.drawReach(c, X, Y, rot, fx);
        layer('img', 0, 0, 1);
        if (this.grey > 0) layer('shadow', 0, 0, this.grey * 0.4);
        if (this.flash > 0) layer('white', 0, 0, Math.min(0.9, this.flash));
    }
    /** The sea monk and the Ifrit keep an arm behind the scenery until they need it. */
    drawReach(c, X, Y, rot, fx) {
        const i = prop(this.ref === 'umibozu' ? 'armink' : 'armred'), k = this.reach, h = this.h; if (!i.complete || !i.naturalWidth) return;
        const W = h * (this.ref === 'umibozu' ? 1.25 : 0.75), H = W * i.height / i.width;
        c.save(); c.globalAlpha = this.alpha * Math.min(1, k * 3); c.translate(X - h * 0.08 * fx, Y - h * 0.52); c.rotate(rot + 0.95 - k * 0.95 - this.arm * 0.5); c.drawImage(i, -W * (0.35 + k * 0.62), -H * 0.45, W, H); c.restore();
    }
    /** Torn in half along a ragged line: the way every paper villain goes. */
    drawTorn(c, X, Y, rot, fx) {
        const k = this.tear, h = this.h, w = this.w;
        for (const side of [-1, 1]) {
            c.save(); c.globalAlpha = Math.max(0, 1 - k * k);
            c.translate(X + side * k * w * 0.55, Y + k * k * h * 0.5); c.rotate(rot + side * k * 0.9); c.scale(fx || 1, 1);
            c.beginPath();
            const N = 9; c.moveTo(side * w, -h * 1.05);
            for (let i = 0; i <= N; i++) c.lineTo(((i * 7 + Math.floor(this.seed * 10)) % 5 - 2) * w * 0.035 + (i / N - 0.5) * w * 0.18, -h * 1.05 + i / N * h * 1.1);
            c.lineTo(side * w, h * 0.05); c.closePath(); c.clip();
            c.drawImage(this.art.img, -w / 2, -h, w, h); c.restore();
        }
    }
}

// Procedural sprites for the creeps, the player and the Ringmaster. Each creep's body is painted once per size
// (and once more flashed white) into a small offscreen canvas and reused; legs, bobbing and squash are added live.
// Painters work in a unit space where the creep's radius is 1.

const INK = '#1a0f16';
const TAU = Math.PI * 2;

function circle(c, x, y, r) { c.beginPath(); c.arc(x, y, r, 0, TAU); }
function ell(c, x, y, rx, ry, rot = 0) { c.beginPath(); c.ellipse(x, y, rx, ry, rot, 0, TAU); }
function fillStroke(c, fill, w = 0.12) { c.fillStyle = fill; c.fill(); c.lineWidth = w; c.strokeStyle = INK; c.stroke(); }
function shine(c, x, y, r) { c.fillStyle = 'rgba(255,255,255,0.35)'; ell(c, x, y, r, r * 0.6, -0.6); c.fill(); }

/** Eyes: open dots, or shut arcs while a creep still sleeps on the tray. */
function eyes(c, y, gap, r, sleep, color = INK) {
    for (const s of [-1, 1]) {
        const x = s * gap;
        if (sleep) {
            c.beginPath(); c.arc(x, y - r * 0.2, r, 0.2, Math.PI - 0.2); c.lineWidth = 0.09; c.strokeStyle = color; c.stroke();
        } else {
            circle(c, x, y, r); c.fillStyle = color; c.fill();
            circle(c, x - r * 0.3, y - r * 0.35, r * 0.35); c.fillStyle = '#fff'; c.fill();
        }
    }
}
function stitchMouth(c, y, w) {
    c.beginPath(); c.moveTo(-w, y); c.quadraticCurveTo(0, y + w * 0.5, w, y); c.lineWidth = 0.08; c.strokeStyle = INK; c.stroke();
    for (let i = -2; i <= 2; i++) { c.beginPath(); c.moveTo(i * w * 0.4, y + 0.02); c.lineTo(i * w * 0.4, y + 0.16); c.stroke(); }
}

const PAINT = {
    plush(c, sleep) { bear(c, sleep, '#a8744a', '#d9a878', false); },
    teddy(c, sleep) { bear(c, sleep, '#8e5a3a', '#e0b58a', true); },
    duck(c, sleep) {
        ell(c, 0, 0.25, 0.95, 0.72); fillStroke(c, '#ffd23f');
        circle(c, 0.05, -0.45, 0.52); fillStroke(c, '#ffd23f');
        c.beginPath(); c.moveTo(0.45, -0.45); c.quadraticCurveTo(1.05, -0.4, 0.95, -0.22); c.quadraticCurveTo(0.6, -0.15, 0.42, -0.25); c.closePath(); fillStroke(c, '#ff8a2a', 0.09);
        ell(c, -0.35, 0.3, 0.45, 0.28, 0.3); c.fillStyle = '#f0b81e'; c.fill();
        c.save(); c.translate(0.12, 0); eyes(c, -0.55, 0.16, 0.09, sleep); c.restore();
        shine(c, -0.25, -0.65, 0.16);
    },
    clown(c, sleep) {
        for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { circle(c, s * (0.85 + (i % 2) * 0.12), -0.25 + i * 0.32, 0.3); fillStroke(c, '#e8433a', 0.08); }
        circle(c, 0, 0, 0.88); fillStroke(c, '#f6efe4');
        c.beginPath(); c.moveTo(-0.32, -0.88); c.lineTo(0, -1.5); c.lineTo(0.32, -0.88); c.closePath(); fillStroke(c, '#6a4bc4', 0.08);
        circle(c, 0, -1.5, 0.12); c.fillStyle = '#ffd23f'; c.fill();
        // diamond eye paint
        for (const s of [-1, 1]) { c.beginPath(); c.moveTo(s * 0.34, -0.55); c.lineTo(s * 0.48, -0.27); c.lineTo(s * 0.34, 0.0); c.lineTo(s * 0.2, -0.27); c.closePath(); c.fillStyle = '#5aa0e8'; c.fill(); }
        eyes(c, -0.27, 0.34, 0.09, sleep);
        circle(c, 0, 0.05, 0.2); fillStroke(c, '#e8233a', 0.07);
        c.beginPath(); c.moveTo(-0.5, 0.32); c.quadraticCurveTo(0, sleep ? 0.55 : 0.85, 0.5, 0.32); c.quadraticCurveTo(0, 0.5, -0.5, 0.32); c.closePath(); fillStroke(c, '#c8243a', 0.07);
        shine(c, -0.4, -0.55, 0.16);
    },
    balloon(c, sleep) {
        const pink = '#ff6fb5';
        ell(c, -0.55, 0.25, 0.45, 0.3, 0.2); fillStroke(c, pink, 0.09);
        ell(c, 0.1, 0.2, 0.42, 0.32); fillStroke(c, pink, 0.09);
        ell(c, 0.6, -0.25, 0.42, 0.36); fillStroke(c, pink, 0.09);
        ell(c, 0.95, -0.55, 0.2, 0.3, 0.6); fillStroke(c, pink, 0.08);
        ell(c, -0.95, 0.0, 0.25, 0.12, -0.8); fillStroke(c, pink, 0.08);
        c.save(); c.translate(0.6, -0.25); eyes(c, -0.05, 0.14, 0.07, sleep); c.restore();
        shine(c, 0.45, -0.42, 0.12); shine(c, -0.05, 0.08, 0.12);
    },
    popcorn(c, sleep) {
        const pts = [[0, -0.3, 0.6], [-0.45, 0.15, 0.5], [0.45, 0.15, 0.5], [0, 0.45, 0.45], [-0.3, -0.65, 0.35], [0.35, -0.6, 0.35]];
        for (const [x, y, r] of pts) { circle(c, x, y, r); fillStroke(c, '#fff6d8', 0.1); }
        for (const [x, y] of [[0.2, -0.1], [-0.3, 0.3], [0.25, 0.4]]) { circle(c, x, y, 0.13); c.fillStyle = '#ffc93a'; c.fill(); }
        eyes(c, -0.2, 0.22, 0.1, sleep);
    },
    horse(c, sleep) {
        // the brass pole
        c.fillStyle = '#d6a94a'; c.fillRect(-0.09, -1.6, 0.18, 3.2); c.strokeStyle = INK; c.lineWidth = 0.07; c.strokeRect(-0.09, -1.6, 0.18, 3.2);
        ell(c, 0, 0.35, 0.95, 0.55); fillStroke(c, '#f4ecdf');
        c.beginPath(); c.moveTo(0.4, 0.1); c.quadraticCurveTo(0.55, -0.7, 0.85, -0.95); c.quadraticCurveTo(1.25, -0.8, 1.15, -0.45); c.quadraticCurveTo(0.95, -0.35, 0.8, 0.2); c.closePath(); fillStroke(c, '#f4ecdf');
        // mane and saddle
        c.beginPath(); c.moveTo(0.5, -0.1); c.quadraticCurveTo(0.45, -0.75, 0.82, -1.05); c.lineWidth = 0.22; c.strokeStyle = '#ff7fb0'; c.stroke();
        ell(c, -0.1, 0.0, 0.42, 0.22); fillStroke(c, '#c8243a', 0.07);
        circle(c, -0.1, 0.0, 0.08); c.fillStyle = '#ffd23f'; c.fill();
        c.save(); c.translate(0.95, -0.72); circle(c, 0, 0, sleep ? 0 : 0.08); c.fillStyle = INK; c.fill(); c.restore();
        if (sleep) { c.beginPath(); c.arc(0.95, -0.75, 0.08, 0.2, Math.PI - 0.2); c.lineWidth = 0.07; c.strokeStyle = INK; c.stroke(); }
        shine(c, -0.4, 0.15, 0.2);
    },
    jack(c, sleep) {
        // the box, a spring, the head
        c.fillStyle = '#3a6fd8'; c.fillRect(-0.85, 0.05, 1.7, 1.0); c.lineWidth = 0.12; c.strokeStyle = INK; c.strokeRect(-0.85, 0.05, 1.7, 1.0);
        c.fillStyle = '#e8433a'; c.fillRect(-0.85, 0.05, 0.57, 0.5); c.fillRect(0.28, 0.55, 0.57, 0.5);
        c.fillStyle = '#ffd23f'; c.fillRect(-0.28, 0.05, 0.56, 0.5);
        c.strokeStyle = INK; c.strokeRect(-0.85, 0.05, 1.7, 1.0);
        c.beginPath(); for (let i = 0; i < 5; i++) { c.moveTo(-0.25, 0.02 - i * 0.12); c.lineTo(0.25, -0.04 - i * 0.12); } c.lineWidth = 0.08; c.strokeStyle = '#999'; c.stroke();
        circle(c, 0, -0.85, 0.48); fillStroke(c, '#f6efe4');
        c.beginPath(); c.moveTo(-0.45, -1.05); c.lineTo(-0.7, -1.45); c.lineTo(-0.15, -1.25); c.lineTo(0, -1.6); c.lineTo(0.15, -1.25); c.lineTo(0.7, -1.45); c.lineTo(0.45, -1.05); c.closePath(); fillStroke(c, '#6a4bc4', 0.07);
        eyes(c, -0.92, 0.17, 0.07, sleep);
        circle(c, 0, -0.78, 0.09); c.fillStyle = '#e8233a'; c.fill();
        c.beginPath(); c.arc(0, -0.72, 0.22, 0.3, Math.PI - 0.3); c.lineWidth = 0.07; c.strokeStyle = INK; c.stroke();
    },
    bumper(c, sleep) {
        ell(c, 0, 0.2, 1.0, 0.72); fillStroke(c, '#2b2b33', 0.14);
        ell(c, 0, 0.1, 0.85, 0.58); fillStroke(c, '#e8433a', 0.1);
        c.fillStyle = 'rgba(255,255,255,0.25)'; ell(c, -0.35, -0.12, 0.32, 0.14, -0.2); c.fill();
        // the ghost at the wheel
        c.beginPath(); c.moveTo(-0.3, 0.05); c.quadraticCurveTo(-0.32, -0.75, 0, -0.78); c.quadraticCurveTo(0.32, -0.75, 0.3, 0.05); c.closePath(); fillStroke(c, '#dff8ff', 0.08);
        eyes(c, -0.42, 0.11, 0.06, sleep);
        c.beginPath(); c.moveTo(0, -0.12); c.lineTo(0, 0.25); c.lineWidth = 0.08; c.strokeStyle = '#ccc'; c.stroke();
        c.fillStyle = '#ffd23f'; c.fillRect(-0.12, -1.25, 0.06, 0.6); circle(c, -0.09, -1.25, 0.08); c.fill();
    },
    crystal(c, sleep) {
        c.beginPath(); c.moveTo(-0.55, 0.95); c.lineTo(0.55, 0.95); c.lineTo(0.35, 0.55); c.lineTo(-0.35, 0.55); c.closePath(); fillStroke(c, '#c9963a', 0.09);
        circle(c, 0, -0.05, 0.75);
        const g = c.createRadialGradient(-0.2, -0.3, 0.05, 0, -0.05, 0.75);
        g.addColorStop(0, '#f2d8ff'); g.addColorStop(0.5, '#a06ae8'); g.addColorStop(1, '#4b2a8a');
        fillStroke(c, g, 0.1);
        // the eye inside
        ell(c, 0, 0, 0.36, sleep ? 0.05 : 0.22); c.fillStyle = '#fff'; c.fill();
        if (!sleep) { circle(c, 0.04, 0, 0.13); c.fillStyle = '#1aff9a'; c.fill(); circle(c, 0.04, 0, 0.06); c.fillStyle = INK; c.fill(); }
        shine(c, -0.32, -0.42, 0.15);
    },
};

function bear(c, sleep, fur, belly, big) {
    for (const s of [-1, 1]) { circle(c, s * 0.62, -0.72, 0.32); fillStroke(c, fur); circle(c, s * 0.62, -0.72, 0.16); c.fillStyle = belly; c.fill(); }
    circle(c, 0, 0, 0.95); fillStroke(c, fur);
    ell(c, 0, 0.3, 0.38, 0.3); c.fillStyle = belly; c.fill();
    // one button eye, one stitched cross: they're old toys
    if (sleep) eyes(c, -0.2, 0.32, 0.11, true);
    else {
        circle(c, -0.32, -0.2, 0.14); c.fillStyle = INK; c.fill(); circle(c, -0.36, -0.25, 0.05); c.fillStyle = '#fff'; c.fill();
        c.beginPath(); c.moveTo(0.22, -0.32); c.lineTo(0.44, -0.1); c.moveTo(0.44, -0.32); c.lineTo(0.22, -0.1); c.lineWidth = 0.09; c.strokeStyle = INK; c.stroke();
    }
    circle(c, 0, 0.12, 0.1); c.fillStyle = INK; c.fill();
    stitchMouth(c, 0.32, 0.22);
    // a patch and a loose stitch
    c.fillStyle = 'rgba(120,180,140,0.8)'; c.fillRect(0.38, 0.28, 0.28, 0.24);
    c.lineWidth = 0.05; c.strokeStyle = INK; c.strokeRect(0.38, 0.28, 0.28, 0.24);
    if (big) {
        // a bow tie
        c.beginPath(); c.moveTo(0, 0.78); c.lineTo(-0.38, 0.6); c.lineTo(-0.38, 0.98); c.closePath(); fillStroke(c, '#c8243a', 0.08);
        c.beginPath(); c.moveTo(0, 0.78); c.lineTo(0.38, 0.6); c.lineTo(0.38, 0.98); c.closePath(); fillStroke(c, '#c8243a', 0.08);
        circle(c, 0, 0.78, 0.1); fillStroke(c, '#ffd23f', 0.06);
    }
    shine(c, -0.45, -0.5, 0.2);
}

/** Leg count, length and colour per creep (they all sprout spindly cartoon legs when they fall). */
const LEGS = {
    plush: [2, 0.9], teddy: [2, 0.75], duck: [2, 0.7], clown: [2, 1.0], balloon: [4, 0.7], popcorn: [2, 0.9],
    horse: [4, 0.8], jack: [0, 0], bumper: [4, 0.45], crystal: [3, 0.6],
};

export class Sprites {
    constructor() { this.cache = new Map(); }

    /** The cached body of a creep at radius rPx; flash paints it white. */
    body(type, rPx, sleep, flash) {
        const px = Math.max(4, Math.round(rPx));
        const key = `${type}|${px}|${sleep ? 1 : 0}|${flash ? 1 : 0}`;
        let cv = this.cache.get(key);
        if (cv) return cv;
        const pad = 1.9;                       // painters reach a little past the unit circle (hats, poles, ears)
        const dpr = Math.min(2, window.devicePixelRatio || 1);
        const size = Math.ceil(px * pad * 2 * dpr);
        cv = document.createElement('canvas');
        cv.width = cv.height = size;
        const c = cv.getContext('2d');
        c.translate(size / 2, size / 2);
        c.scale(px * dpr, px * dpr);
        c.lineJoin = 'round'; c.lineCap = 'round';
        PAINT[type](c, sleep);
        if (flash) {
            c.setTransform(1, 0, 0, 1, 0, 0);
            c.globalCompositeOperation = 'source-atop';
            c.fillStyle = 'rgba(255,255,255,0.85)';
            c.fillRect(0, 0, size, size);
        }
        cv._half = size / 2 / dpr;
        cv._css = size / dpr;
        if (this.cache.size > 400) this.cache.clear();
        this.cache.set(key, cv);
        return cv;
    }

    /** Draw a creep at (x, y) px with radius rPx. walk: a phase for the legs; legs: 0..1 sprouted; squash: >0 squashes. */
    creep(ctx, type, x, y, rPx, { walk = 0, legs = 1, sleep = false, flash = false, face = 1, squash = 0, tilt = 0 } = {}) {
        rPx *= 1.25;                           // drawn a little bigger than the hit circle: toys read better big
        const [n, len] = LEGS[type];
        const lift = legs * len * rPx;
        if (n && legs > 0.02) {
            ctx.strokeStyle = INK;
            ctx.lineCap = 'round';
            ctx.lineWidth = Math.max(1.5, rPx * 0.13);
            for (let i = 0; i < n; i++) {
                const side = n === 2 ? (i ? 1 : -1) : -1 + (2 * i) / (n - 1);
                const ph = walk + i * Math.PI;
                const hx = x + side * rPx * 0.45;
                const hy = y + rPx * 0.55 - lift;
                const fx = hx + side * rPx * 0.15 + Math.sin(ph) * rPx * 0.35;
                const fy = y + rPx * 0.55 - Math.max(0, Math.cos(ph)) * rPx * 0.18;
                const kx = (hx + fx) / 2 + side * rPx * 0.25, ky = (hy + fy) / 2;
                ctx.beginPath(); ctx.moveTo(hx, hy); ctx.quadraticCurveTo(kx, ky, fx, fy); ctx.stroke();
                // a little boot
                ctx.beginPath(); ctx.ellipse(fx + side * rPx * 0.06, fy, rPx * 0.14, rPx * 0.08, 0, 0, Math.PI * 2);
                ctx.fillStyle = INK; ctx.fill();
            }
        }
        const cv = this.body(type, rPx, sleep, flash);
        const h = cv._half;
        ctx.save();
        ctx.translate(x, y - lift);
        if (tilt) ctx.rotate(tilt);
        ctx.scale(face * (1 + squash * 0.25), 1 - squash * 0.25);
        ctx.drawImage(cv, -h, -h, cv._css, cv._css);
        ctx.restore();
    }

    /** The kid with the lantern. s: px per world unit. */
    player(ctx, x, y, s, { face = 1, walk = 0, moving = false, hurt = false, dash = false, t = 0 } = {}) {
        const r = 0.5 * s;
        const bob = moving ? Math.abs(Math.sin(walk)) * r * 0.18 : Math.sin(t * 2) * r * 0.04;
        ctx.save();
        ctx.translate(x, y - bob);
        ctx.lineJoin = 'round'; ctx.lineCap = 'round';
        ctx.lineWidth = Math.max(1.5, r * 0.14); ctx.strokeStyle = INK;
        // boots
        for (const sd of [-1, 1]) {
            const k = moving ? Math.sin(walk + (sd > 0 ? Math.PI : 0)) * r * 0.25 : 0;
            ctx.beginPath(); ctx.ellipse(sd * r * 0.32 + k, r * 0.95 + bob, r * 0.24, r * 0.15, 0, 0, Math.PI * 2);
            ctx.fillStyle = '#3a2418'; ctx.fill(); ctx.stroke();
        }
        // coat
        ctx.beginPath();
        ctx.moveTo(-r * 0.75, r * 0.85); ctx.quadraticCurveTo(-r * 0.9, -r * 0.1, -r * 0.45, -r * 0.35);
        ctx.lineTo(r * 0.45, -r * 0.35); ctx.quadraticCurveTo(r * 0.9, -r * 0.1, r * 0.75, r * 0.85); ctx.closePath();
        ctx.fillStyle = hurt ? '#fff' : '#2f6f8f'; ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(0, -r * 0.3); ctx.lineTo(0, r * 0.8); ctx.lineWidth = r * 0.06; ctx.stroke();
        ctx.lineWidth = Math.max(1.5, r * 0.14);
        // hood and face
        ctx.beginPath(); ctx.arc(0, -r * 0.75, r * 0.68, 0, Math.PI * 2); ctx.fillStyle = hurt ? '#fff' : '#255a75'; ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.arc(face * r * 0.1, -r * 0.66, r * 0.46, 0, Math.PI * 2); ctx.fillStyle = '#ffdcc0'; ctx.fill();
        // eyes look the way you go
        for (const sd of [-1, 1]) { ctx.beginPath(); ctx.arc(face * r * 0.18 + sd * r * 0.17, -r * 0.7, r * 0.075, 0, Math.PI * 2); ctx.fillStyle = INK; ctx.fill(); }
        ctx.beginPath(); ctx.arc(face * r * 0.32, -r * 0.5, r * 0.08, 0, Math.PI * 2); ctx.fillStyle = '#ff9a8a'; ctx.fill();
        ctx.beginPath(); ctx.arc(face * r * -0.04, -r * 0.5, r * 0.08, 0, Math.PI * 2); ctx.fill();
        // the lantern, held out front
        const lx = face * r * 0.82, ly = r * 0.25;
        ctx.beginPath(); ctx.moveTo(face * r * 0.45, r * 0.05); ctx.lineTo(lx, ly - r * 0.3); ctx.lineWidth = r * 0.1; ctx.stroke();
        ctx.lineWidth = Math.max(1.2, r * 0.1);
        ctx.beginPath(); ctx.roundRect(lx - r * 0.2, ly - r * 0.3, r * 0.4, r * 0.5, r * 0.08);
        const flick = 0.85 + Math.sin(t * 17) * 0.08 + Math.sin(t * 7.3) * 0.07;
        ctx.fillStyle = `rgba(255, ${190 + flick * 50 | 0}, 90, 1)`; ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(lx - r * 0.24, ly - r * 0.3); ctx.lineTo(lx + r * 0.24, ly - r * 0.3); ctx.stroke();
        ctx.restore();
        if (dash) { ctx.globalAlpha = 1; }
    }

    /** Ringmaster Bleak in the arena. */
    bleak(ctx, x, y, s, { t = 0, flash = false, ph = 0, grin = 0, alpha = 1 } = {}) {
        const r = 1.75 * s;                    // drawn bigger than his hit circle: he's the star of the show
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.translate(x, y + Math.sin(t * 2.2) * r * 0.06);
        ctx.lineJoin = 'round'; ctx.lineCap = 'round';
        ctx.lineWidth = Math.max(2, r * 0.07); ctx.strokeStyle = INK;
        const glow = ph >= 2 ? '#ff6a6a' : '#b7ff6a';
        ctx.shadowColor = glow; ctx.shadowBlur = r * 0.5;
        // the ghostly tail
        ctx.beginPath();
        ctx.moveTo(-r * 0.7, r * 0.1);
        for (let i = 0; i <= 6; i++) { const xx = -r * 0.7 + (i / 6) * r * 1.4; ctx.lineTo(xx, r * (1.15 + Math.sin(t * 5 + i * 1.7) * 0.12 + (i % 2) * 0.15)); }
        ctx.lineTo(r * 0.7, r * 0.1); ctx.closePath();
        ctx.fillStyle = flash ? '#fff' : 'rgba(190,255,170,0.55)'; ctx.fill();
        ctx.shadowBlur = 0;
        // tailcoat
        ctx.beginPath(); ctx.moveTo(-r * 0.72, -r * 0.1); ctx.lineTo(-r * 0.62, r * 0.75); ctx.lineTo(0, r * 0.45); ctx.lineTo(r * 0.62, r * 0.75); ctx.lineTo(r * 0.72, -r * 0.1); ctx.quadraticCurveTo(0, -r * 0.45, -r * 0.72, -r * 0.1);
        ctx.fillStyle = flash ? '#fff' : '#a3262c'; ctx.fill(); ctx.stroke();
        for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.arc(-r * 0.12, r * (0.0 + i * 0.18), r * 0.05, 0, Math.PI * 2); ctx.fillStyle = '#d6a94a'; ctx.fill(); }
        // the cane, twirling
        ctx.save(); ctx.translate(r * 0.8, r * 0.2); ctx.rotate(Math.sin(t * 3) * 0.6 + (ph >= 1 ? t * 2 : 0));
        ctx.fillStyle = '#2a1a14'; ctx.fillRect(-r * 0.04, -r * 0.6, r * 0.08, r * 1.2);
        ctx.beginPath(); ctx.arc(0, -r * 0.65, r * 0.13, 0, Math.PI * 2); ctx.fillStyle = '#d6a94a'; ctx.fill(); ctx.stroke();
        ctx.restore();
        // the face
        ctx.beginPath(); ctx.ellipse(0, -r * 0.55, r * 0.5, r * 0.55, 0, 0, Math.PI * 2);
        ctx.fillStyle = flash ? '#fff' : '#c9ffb0'; ctx.fill(); ctx.stroke();
        for (const sd of [-1, 1]) {
            ctx.beginPath(); ctx.ellipse(sd * r * 0.2, -r * 0.65, r * 0.1, r * 0.13, 0, 0, Math.PI * 2); ctx.fillStyle = INK; ctx.fill();
            ctx.beginPath(); ctx.arc(sd * r * 0.2, -r * 0.65, r * 0.05, 0, Math.PI * 2); ctx.fillStyle = glow; ctx.fill();
            ctx.beginPath(); ctx.moveTo(sd * r * 0.34, -r * 0.84); ctx.lineTo(sd * r * 0.08, -r * 0.76); ctx.lineWidth = r * 0.06; ctx.stroke();
        }
        ctx.lineWidth = Math.max(2, r * 0.07);
        // the mustache and grin
        ctx.beginPath(); ctx.moveTo(0, -r * 0.42); ctx.quadraticCurveTo(-r * 0.3, -r * 0.5, -r * 0.45, -r * 0.32); ctx.moveTo(0, -r * 0.42); ctx.quadraticCurveTo(r * 0.3, -r * 0.5, r * 0.45, -r * 0.32);
        ctx.lineWidth = r * 0.09; ctx.stroke();
        ctx.beginPath(); ctx.moveTo(-r * 0.28, -r * 0.3); ctx.quadraticCurveTo(0, -r * (0.05 + grin * 0.12), r * 0.28, -r * 0.3); ctx.closePath();
        ctx.fillStyle = '#1a0f16'; ctx.fill();
        ctx.lineWidth = Math.max(2, r * 0.07);
        // top hat
        ctx.fillStyle = '#1e1822';
        ctx.beginPath(); ctx.ellipse(0, -r * 1.02, r * 0.6, r * 0.13, -0.1, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(-r * 0.36, -r * 1.05); ctx.lineTo(-r * 0.4, -r * 1.8); ctx.lineTo(r * 0.4, -r * 1.85); ctx.lineTo(r * 0.36, -r * 1.08); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#a3262c'; ctx.fillRect(-r * 0.37, -r * 1.25, r * 0.74, r * 0.14);
        ctx.restore();
    }
}

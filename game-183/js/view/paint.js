// Painterly helpers for Canvas 2D: wobbly outlines, brush-dab texture, soft shading and inky rims.
// Everything is seeded, so a part looks the same every time it is baked.

export function seeded(seed) {
    let a = (seed * 2654435761) >>> 0 || 1;
    return () => {
        a = (a + 0x6D2B79F5) | 0;
        let t = Math.imul(a ^ (a >>> 15), 1 | a);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

export function strHash(s) {
    let h = 2166136261;
    for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
    return h >>> 0;
}

/** '#rrggbb' → [r, g, b] */
export function rgb(hex) {
    const n = parseInt(hex.slice(1), 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
export function mix(a, b, t) {
    const A = rgb(a), B = rgb(b);
    const c = A.map((v, i) => Math.round(v + (B[i] - v) * t));
    return `rgb(${c[0]},${c[1]},${c[2]})`;
}
export function mixA(a, b, t, alpha) {
    const A = rgb(a), B = rgb(b);
    const c = A.map((v, i) => Math.round(v + (B[i] - v) * t));
    return `rgba(${c[0]},${c[1]},${c[2]},${alpha})`;
}
export const rgba = (hex, a) => { const c = rgb(hex); return `rgba(${c[0]},${c[1]},${c[2]},${a})`; };

/**
 * A closed blob through points, smoothed with quadratic curves.
 * pts: [[x, y], ...]. wobble jitters each point by up to that much (seeded).
 */
export function blobPath(ctx, pts, rnd = null, wobble = 0) {
    const p = pts.map(([x, y]) => (rnd && wobble ? [x + (rnd() - 0.5) * wobble, y + (rnd() - 0.5) * wobble] : [x, y]));
    const n = p.length;
    ctx.beginPath();
    const mid = (i) => [(p[i][0] + p[(i + 1) % n][0]) / 2, (p[i][1] + p[(i + 1) % n][1]) / 2];
    const m0 = mid(n - 1);
    ctx.moveTo(m0[0], m0[1]);
    for (let i = 0; i < n; i++) {
        const m = mid(i);
        ctx.quadraticCurveTo(p[i][0], p[i][1], m[0], m[1]);
    }
    ctx.closePath();
    return p;
}

/** Points on an ellipse, optionally squashed by a shape function f(angle) → radius multiplier. */
export function ellipsePts(cx, cy, rx, ry, n = 16, f = null) {
    const out = [];
    for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2 - Math.PI / 2;
        const k = f ? f(a, i) : 1;
        out.push([cx + Math.cos(a) * rx * k, cy + Math.sin(a) * ry * k]);
    }
    return out;
}

/**
 * Fill the current path painterly: a base gradient lit from the upper left, then a few hundred
 * brush dabs clipped to the shape, a soft highlight and a dark inky rim.
 * box: { x, y, w, h } bounds of the shape (for the gradient and the dabs).
 */
export function paintFill(ctx, path, box, col, rnd, opt = {}) {
    const { base, shade, light } = col;
    const alpha = opt.alpha ?? 1;
    const dabs = opt.dabs ?? Math.round(40 + (box.w * box.h) / 90);
    ctx.save();
    ctx.globalAlpha = alpha;
    path();
    const g = ctx.createLinearGradient(box.x, box.y, box.x + box.w * 0.6, box.y + box.h);
    g.addColorStop(0, light);
    g.addColorStop(0.35, base);
    g.addColorStop(1, shade);
    ctx.fillStyle = g;
    ctx.fill();
    ctx.clip();
    // brush dabs: short rotated ellipses, lighter towards the top left
    const s = Math.max(box.w, box.h);
    for (let i = 0; i < dabs; i++) {
        const x = box.x + rnd() * box.w, y = box.y + rnd() * box.h;
        const lit = 1 - ((x - box.x) / box.w * 0.4 + (y - box.y) / box.h * 0.6);
        const t = Math.max(0, Math.min(1, lit + (rnd() - 0.5) * 0.5));
        ctx.fillStyle = t > 0.55 ? mixA(base, light, (t - 0.55) / 0.45, 0.35) : mixA(shade, base, t / 0.55, 0.35);
        ctx.beginPath();
        const r = s * (0.02 + rnd() * 0.05);
        ctx.ellipse(x, y, r * 1.8, r * 0.7, (opt.stroke ?? -0.6) + (rnd() - 0.5) * 0.9, 0, Math.PI * 2);
        ctx.fill();
    }
    // a soft glossy highlight
    if (opt.gloss !== false) {
        const hx = box.x + box.w * 0.32, hy = box.y + box.h * 0.26;
        const hg = ctx.createRadialGradient(hx, hy, 0, hx, hy, s * 0.35);
        hg.addColorStop(0, rgba('#ffffff', opt.gloss ?? 0.28));
        hg.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = hg;
        ctx.fillRect(box.x, box.y, box.w, box.h);
    }
    // a soft core shadow along the lower right
    const sg = ctx.createRadialGradient(box.x + box.w * 0.85, box.y + box.h * 0.95, 0, box.x + box.w * 0.85, box.y + box.h * 0.95, s * 0.7);
    sg.addColorStop(0, rgba('#1a0f2a', 0.28));
    sg.addColorStop(1, 'rgba(26,15,42,0)');
    ctx.fillStyle = sg;
    ctx.fillRect(box.x, box.y, box.w, box.h);
    ctx.restore();
    // inky rim: one confident line and one sketchy offset
    ctx.save();
    ctx.globalAlpha = Math.min(1, alpha + 0.1);
    path();
    ctx.lineJoin = 'round';
    ctx.strokeStyle = opt.ink || mix(shade, '#1a0f2a', 0.55);
    ctx.lineWidth = opt.line ?? s * 0.035;
    ctx.stroke();
    ctx.globalAlpha = 0.25 * alpha;
    ctx.translate(s * 0.008, s * 0.01);
    path();
    ctx.lineWidth = (opt.line ?? s * 0.035) * 0.5;
    ctx.stroke();
    ctx.restore();
}

/** A tapered tube along a polyline, as a closed path (for limbs, tails, vines, tentacles). */
export function tubePath(ctx, pts, w0, w1, rnd = null, wob = 0) {
    const L = [], R = [];
    const n = pts.length;
    for (let i = 0; i < n; i++) {
        const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)];
        let dx = b[0] - a[0], dy = b[1] - a[1];
        const l = Math.hypot(dx, dy) || 1;
        dx /= l; dy /= l;
        const w = (w0 + (w1 - w0) * (i / (n - 1))) / 2 * (rnd && wob ? 1 + (rnd() - 0.5) * wob : 1);
        L.push([pts[i][0] - dy * w, pts[i][1] + dx * w]);
        R.push([pts[i][0] + dy * w, pts[i][1] - dx * w]);
    }
    const ring = L.concat(R.reverse());
    return ring;
}

/** Points along a quadratic curve from a to b bending through c. */
export function curvePts(a, c, b, n = 8) {
    const out = [];
    for (let i = 0; i <= n; i++) {
        const t = i / n, u = 1 - t;
        out.push([u * u * a[0] + 2 * u * t * c[0] + t * t * b[0], u * u * a[1] + 2 * u * t * c[1] + t * t * b[1]]);
    }
    return out;
}

export function boundsOf(pts) {
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const [x, y] of pts) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
    return { x: x0, y: y0, w: x1 - x0 || 1, h: y1 - y0 || 1 };
}

/** Paint a blob given by points in one call. */
export function paintBlob(ctx, pts, col, rnd, opt = {}) {
    const box = boundsOf(pts);
    paintFill(ctx, () => blobPath(ctx, pts), box, col, rnd, opt);
    return box;
}

/** A cartoon googly eye. look: pupil offset in [-1, 1]. */
export function eye(ctx, x, y, r, opt = {}) {
    const { look = [0.25, 0.1], white = '#fffdf4', pupil = '#1a1326', lid = 0, glow = null } = opt;
    ctx.save();
    if (glow) {
        const g = ctx.createRadialGradient(x, y, 0, x, y, r * 1.8);
        g.addColorStop(0, rgba(glow, 0.55)); g.addColorStop(1, rgba(glow, 0));
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r * 1.8, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = white;
    ctx.strokeStyle = '#1a0f2a';
    ctx.lineWidth = r * 0.18;
    ctx.beginPath(); ctx.ellipse(x, y, r, r * 1.08, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = pupil;
    ctx.beginPath(); ctx.arc(x + look[0] * r * 0.4, y + look[1] * r * 0.4, r * 0.52, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(x + look[0] * r * 0.4 - r * 0.2, y + look[1] * r * 0.4 - r * 0.22, r * 0.17, 0, Math.PI * 2); ctx.fill();
    if (lid) {
        ctx.fillStyle = opt.lidColor || '#000';
        ctx.beginPath(); ctx.ellipse(x, y - r * (1 - lid), r * 1.05, r * lid * 1.1, 0, Math.PI, 0); ctx.fill();
    }
    ctx.restore();
}

/** A texture of paper grain and soft blotches, drawn once and reused as an overlay pattern. */
let grain = null;
export function grainPattern(ctx) {
    if (grain) return ctx.createPattern(grain, 'repeat');
    const c = document.createElement('canvas');
    c.width = c.height = 256;
    const g = c.getContext('2d');
    const rnd = seeded(77);
    const img = g.createImageData(256, 256);
    for (let i = 0; i < img.data.length; i += 4) {
        const v = 128 + (rnd() - 0.5) * 60;
        img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
        img.data[i + 3] = 22;
    }
    g.putImageData(img, 0, 0);
    for (let i = 0; i < 40; i++) {
        g.fillStyle = `rgba(${rnd() > 0.5 ? 255 : 40},${rnd() > 0.5 ? 220 : 30},${rnd() > 0.5 ? 200 : 60},0.025)`;
        g.beginPath(); g.ellipse(rnd() * 256, rnd() * 256, 20 + rnd() * 60, 10 + rnd() * 30, rnd() * 3, 0, Math.PI * 2); g.fill();
    }
    grain = c;
    return ctx.createPattern(grain, 'repeat');
}

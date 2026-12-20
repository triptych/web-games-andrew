// The monster-part painter. Every part of every family is painted once into an offscreen canvas
// (a "bake") with a pivot at its attach point, then assembled and animated by monster.js.
//
// Units: 1 = a torso's height. A monster faces +x (right). Pivots:
//   head  — bottom centre (the neck)          torso — centre
//   arms  — the shoulder (the right arm)       legs  — the hip (the right leg)
//   back  — between the shoulder blades (the right wing)
//   tail  — its root on the torso's back side (it sweeps towards −x)
//
// If an image exists for a part (art/parts/<fam>-<type>.webp, made with ElevenLabs), art.js swaps it in
// through the same { canvas, ox, oy, s } contract.

import { FAMILIES } from '../sim/data.js';
import { seeded, strHash, blobPath, ellipsePts, paintFill, paintBlob, tubePath, curvePts, boundsOf, eye, mix, rgba } from './paint.js';

/** Where the other parts attach, in torso units (the same for every family, so anything fits anything). */
export const ANCHOR = {
    neck: [0, -0.36], shL: [-0.36, -0.16], shR: [0.36, -0.16],
    hipL: [-0.19, 0.36], hipR: [0.19, 0.36], back: [0, -0.18], tail: [-0.34, 0.24],
};

/** How far each part reaches from its pivot, for the bake canvas (units). */
const EXTENT = {
    head:  { x0: -0.72, x1: 0.72, y0: -1.25, y1: 0.2 },
    torso: { x0: -0.62, x1: 0.62, y0: -0.62, y1: 0.66 },
    arms:  { x0: -0.3,  x1: 0.62, y0: -0.25, y1: 0.95 },
    legs:  { x0: -0.3,  x1: 0.5,  y0: -0.2,  y1: 0.75 },
    back:  { x0: -0.2,  x1: 1.05, y0: -1.0,  y1: 0.4 },
    tail:  { x0: -0.95, x1: 0.15, y0: -0.75, y1: 0.35 },
};

const cache = new Map();

/** The baked part: { canvas, ox, oy, s } with (ox, oy) the pivot in canvas px and s px per unit. */
export function partSprite(fam, type, s = 120, dark = false) {
    const key = `${fam}/${type}/${s}${dark ? '/d' : ''}`;
    let b = cache.get(key);
    if (b) return b;
    if (dark) {
        // the far arm, leg and wing: the same paint in shadow
        const lit = partSprite(fam, type, s, false);
        const c = document.createElement('canvas');
        c.width = lit.canvas.width; c.height = lit.canvas.height;
        const g = c.getContext('2d');
        g.drawImage(lit.canvas, 0, 0);
        g.globalCompositeOperation = 'source-atop';
        g.fillStyle = 'rgba(28,12,48,0.38)';
        g.fillRect(0, 0, c.width, c.height);
        b = { ...lit, canvas: c };
        cache.set(key, b);
        return b;
    }
    const e = EXTENT[type];
    const c = document.createElement('canvas');
    c.width = Math.ceil((e.x1 - e.x0) * s);
    c.height = Math.ceil((e.y1 - e.y0) * s);
    const ctx = c.getContext('2d');
    ctx.translate(-e.x0 * s, -e.y0 * s);
    ctx.scale(s, s);
    const F = FAMILIES[fam];
    const rnd = seeded(strHash(`${fam}/${type}`));
    PAINT[type](ctx, F.look, rnd, fam);
    b = { canvas: c, ox: -e.x0 * s, oy: -e.y0 * s, s };
    cache.set(key, b);
    return b;
}

export function clearPartCache() { cache.clear(); }

const colOf = (L) => ({ base: L.base, shade: L.shade, light: L.light });
const INK = '#1e1030';

// ====================================================================== heads
function head(ctx, L, rnd, fam) {
    const col = colOf(L);
    const a = L.alpha ?? 1;
    const cy = -0.48;
    switch (L.shape) {
        case 'ribbed': {   // pumpkin: wide ribbed gourd with a curly stem and a carved, glowing face
            const pts = ellipsePts(0, cy, 0.56, 0.44, 22, (ang) => 1 + 0.05 * Math.cos(ang * 6));
            const box = paintBlob(ctx, pts, col, rnd, { dabs: 160 });
            ctx.save(); blobPath(ctx, pts); ctx.clip();
            ctx.strokeStyle = rgba(L.shade, 0.75); ctx.lineWidth = 0.025;
            for (const k of [-0.32, -0.12, 0.12, 0.32]) {
                ctx.beginPath(); ctx.moveTo(k * 0.6, cy - 0.44);
                ctx.quadraticCurveTo(k * 1.5, cy, k * 0.6, cy + 0.44); ctx.stroke();
            }
            ctx.restore();
            // stem and vine
            ctx.fillStyle = mix(L.accent, '#1e1030', 0.2); ctx.strokeStyle = INK; ctx.lineWidth = 0.02;
            ctx.beginPath(); ctx.moveTo(-0.05, cy - 0.4); ctx.lineTo(-0.02, cy - 0.58); ctx.lineTo(0.09, cy - 0.6); ctx.lineTo(0.06, cy - 0.4); ctx.closePath(); ctx.fill(); ctx.stroke();
            ctx.strokeStyle = L.accent; ctx.lineWidth = 0.025;
            ctx.beginPath(); ctx.moveTo(0.06, cy - 0.52); ctx.bezierCurveTo(0.25, cy - 0.7, 0.32, cy - 0.45, 0.2, cy - 0.45); ctx.stroke();
            // the carved face glows
            const glow = (path) => {
                ctx.save(); path(); ctx.fillStyle = '#4a1d05'; ctx.fill();
                ctx.shadowColor = L.eye; ctx.shadowBlur = 0; path();
                const g = ctx.createRadialGradient(0, cy, 0, 0, cy, 0.5);
                g.addColorStop(0, '#fff7b0'); g.addColorStop(1, L.eye); ctx.fillStyle = g; ctx.globalAlpha = 0.95; ctx.fill(); ctx.restore();
            };
            glow(() => { ctx.beginPath(); ctx.moveTo(-0.3, cy - 0.02); ctx.lineTo(-0.18, cy - 0.22); ctx.lineTo(-0.06, cy - 0.02); ctx.closePath(); });
            glow(() => { ctx.beginPath(); ctx.moveTo(0.08, cy - 0.02); ctx.lineTo(0.22, cy - 0.24); ctx.lineTo(0.34, cy - 0.02); ctx.closePath(); });
            glow(() => {
                ctx.beginPath(); ctx.moveTo(-0.34, cy + 0.1);
                const teeth = [[-0.24, 0.16], [-0.18, 0.1], [-0.08, 0.2], [0.02, 0.12], [0.12, 0.2], [0.22, 0.11], [0.3, 0.16], [0.36, 0.08]];
                for (const [x, y] of teeth) ctx.lineTo(x, cy + y);
                ctx.quadraticCurveTo(0.05, cy + 0.42, -0.34, cy + 0.1); ctx.closePath();
            });
            return box;
        }
        case 'drip': {     // slime: a glossy dome with drips and huge shiny eyes
            const pts = [];
            for (let i = 0; i < 24; i++) {
                const ang = (i / 24) * Math.PI * 2 - Math.PI / 2;
                let r = 1;
                const low = Math.sin(ang);
                if (low > 0.5) r += (i % 3 === 0 ? 0.22 : 0.02) * low;
                pts.push([Math.cos(ang) * 0.5 * r, cy + Math.sin(ang) * 0.42 * r]);
            }
            paintBlob(ctx, pts, col, rnd, { dabs: 120, gloss: 0.55 });
            for (let i = 0; i < 4; i++) { ctx.fillStyle = 'rgba(255,255,255,0.5)'; ctx.beginPath(); ctx.arc(-0.3 + rnd() * 0.6, cy - 0.3 + rnd() * 0.15, 0.02 + rnd() * 0.03, 0, Math.PI * 2); ctx.fill(); }
            eye(ctx, -0.17, cy - 0.04, 0.13, { look: [0.4, 0.2] });
            eye(ctx, 0.18, cy - 0.06, 0.15, { look: [0.4, 0.2] });
            ctx.strokeStyle = INK; ctx.lineWidth = 0.025; ctx.lineCap = 'round';
            ctx.beginPath(); ctx.arc(0.02, cy + 0.14, 0.09, 0.2, Math.PI - 0.2); ctx.stroke();
            return;
        }
        case 'round': {    // bat: fluffy round head, giant ears, a tiny fang
            for (const sx of [-1, 1]) {
                const ear = [[sx * 0.18, cy - 0.25], [sx * 0.52, cy - 0.78], [sx * 0.46, cy - 0.12]];
                paintBlob(ctx, ear, col, rnd, { dabs: 40 });
                ctx.fillStyle = rgba(L.accent, 0.75);
                blobPath(ctx, [[sx * 0.25, cy - 0.24], [sx * 0.47, cy - 0.62], [sx * 0.42, cy - 0.18]]); ctx.fill();
            }
            const pts = ellipsePts(0, cy, 0.44, 0.38, 26, (ang, i) => 1 + (i % 2 ? 0.04 : -0.01));
            paintBlob(ctx, pts, col, rnd, { dabs: 140 });
            eye(ctx, -0.16, cy - 0.04, 0.12, { look: [0.5, 0.1], pupil: '#2a1405' });
            eye(ctx, 0.17, cy - 0.05, 0.13, { look: [0.5, 0.1], pupil: '#2a1405' });
            ctx.fillStyle = L.accent; ctx.beginPath(); ctx.ellipse(0.02, cy + 0.1, 0.06, 0.04, 0, 0, Math.PI * 2); ctx.fill();
            ctx.strokeStyle = INK; ctx.lineWidth = 0.022;
            ctx.beginPath(); ctx.moveTo(-0.08, cy + 0.18); ctx.quadraticCurveTo(0.02, cy + 0.26, 0.12, cy + 0.18); ctx.stroke();
            ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.moveTo(0.06, cy + 0.2); ctx.lineTo(0.09, cy + 0.29); ctx.lineTo(0.11, cy + 0.19); ctx.fill(); ctx.stroke();
            ctx.fillStyle = rgba('#ff7eb6', 0.35);
            for (const sx of [-1, 1]) { ctx.beginPath(); ctx.ellipse(sx * 0.28, cy + 0.12, 0.07, 0.04, 0, 0, Math.PI * 2); ctx.fill(); }
            return;
        }
        case 'skull': {    // bone: a big goofy skull with glowing sockets and a jaw
            const top = ellipsePts(0, cy - 0.06, 0.46, 0.4, 20);
            paintBlob(ctx, top, col, rnd, { dabs: 120, gloss: 0.4 });
            const jaw = [[-0.26, cy + 0.18], [0.3, cy + 0.18], [0.24, cy + 0.42], [-0.2, cy + 0.42]];
            paintBlob(ctx, jaw, col, rnd, { dabs: 50 });
            for (const [x, r] of [[-0.17, 0.12], [0.18, 0.13]]) {
                ctx.fillStyle = '#26182e'; ctx.beginPath(); ctx.ellipse(x, cy - 0.02, r, r * 1.1, 0, 0, Math.PI * 2); ctx.fill();
                const g = ctx.createRadialGradient(x + 0.03, cy, 0, x + 0.03, cy, r * 0.9);
                g.addColorStop(0, '#ffffff'); g.addColorStop(0.25, L.eye); g.addColorStop(1, rgba(L.eye, 0));
                ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x + 0.03, cy, r * 0.9, 0, Math.PI * 2); ctx.fill();
            }
            ctx.fillStyle = '#26182e'; ctx.beginPath(); ctx.moveTo(0, cy + 0.08); ctx.lineTo(-0.05, cy + 0.16); ctx.lineTo(0.05, cy + 0.16); ctx.fill();
            ctx.strokeStyle = INK; ctx.lineWidth = 0.018;
            for (let i = 0; i < 6; i++) { const x = -0.18 + i * 0.08; ctx.beginPath(); ctx.moveTo(x, cy + 0.2); ctx.lineTo(x, cy + 0.3); ctx.stroke(); }
            ctx.beginPath(); ctx.moveTo(-0.22, cy + 0.25); ctx.lineTo(0.27, cy + 0.25); ctx.stroke();
            // a crack, for character
            ctx.beginPath(); ctx.moveTo(0.1, cy - 0.44); ctx.lineTo(0.15, cy - 0.32); ctx.lineTo(0.1, cy - 0.26); ctx.lineTo(0.16, cy - 0.18); ctx.stroke();
            return;
        }
        case 'sheet': {    // ghost: a soft dome, shy eyes, an O mouth, translucent
            const pts = [];
            for (let i = 0; i < 26; i++) {
                const ang = (i / 26) * Math.PI * 2 - Math.PI / 2;
                const low = Math.sin(ang) > 0.3;
                pts.push([Math.cos(ang) * 0.46, cy - 0.04 + Math.sin(ang) * (low ? 0.48 + (i % 2) * 0.06 : 0.46)]);
            }
            paintBlob(ctx, pts, col, rnd, { alpha: a, dabs: 110, gloss: 0.4 });
            ctx.fillStyle = L.eye;
            for (const [x, y] of [[-0.15, cy - 0.06], [0.17, cy - 0.08]]) { ctx.beginPath(); ctx.ellipse(x, y, 0.065, 0.1, 0, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(x - 0.02, y - 0.04, 0.02, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = L.eye; }
            ctx.beginPath(); ctx.ellipse(0.02, cy + 0.14, 0.05, 0.07, 0, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = rgba('#ff9ac4', 0.4);
            for (const sx of [-1, 1]) { ctx.beginPath(); ctx.ellipse(sx * 0.27, cy + 0.06, 0.07, 0.04, 0, 0, Math.PI * 2); ctx.fill(); }
            return;
        }
        case 'fuzzy': {    // fuzzbeast: a shaggy ball, heavy brows, an underbite with tusks
            const pts = ellipsePts(0, cy, 0.5, 0.44, 40, (ang, i) => (i % 2 ? 1.1 : 0.94) + (rnd() - 0.5) * 0.05);
            paintBlob(ctx, pts, col, rnd, { dabs: 220, stroke: 1.2 });
            ctx.strokeStyle = rgba(L.shade, 0.7); ctx.lineWidth = 0.014;
            for (let i = 0; i < 40; i++) { const x = -0.4 + rnd() * 0.8, y = cy - 0.35 + rnd() * 0.7; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + (rnd() - 0.5) * 0.06, y + 0.06); ctx.stroke(); }
            // horns / ears
            for (const sx of [-1, 1]) paintBlob(ctx, [[sx * 0.28, cy - 0.32], [sx * 0.44, cy - 0.6], [sx * 0.4, cy - 0.28]], { base: L.accent, shade: '#b99a78', light: '#fff' }, rnd, { dabs: 20 });
            // snout
            paintBlob(ctx, ellipsePts(0.06, cy + 0.12, 0.26, 0.16, 14), { base: L.light, shade: L.base, light: '#fff2e0' }, rnd, { dabs: 50 });
            eye(ctx, -0.16, cy - 0.12, 0.1, { look: [0.5, 0.2], white: L.eye, lid: 0.35, lidColor: L.shade });
            eye(ctx, 0.2, cy - 0.13, 0.11, { look: [0.5, 0.2], white: L.eye, lid: 0.35, lidColor: L.shade });
            ctx.fillStyle = '#3a1b10'; ctx.beginPath(); ctx.ellipse(0.12, cy + 0.06, 0.06, 0.04, 0, 0, Math.PI * 2); ctx.fill();
            ctx.strokeStyle = INK; ctx.lineWidth = 0.022;
            ctx.beginPath(); ctx.moveTo(-0.12, cy + 0.18); ctx.quadraticCurveTo(0.08, cy + 0.3, 0.28, cy + 0.17); ctx.stroke();
            ctx.fillStyle = '#fffbea';
            for (const x of [-0.06, 0.2]) { ctx.beginPath(); ctx.moveTo(x, cy + 0.22); ctx.lineTo(x + 0.03, cy + 0.12); ctx.lineTo(x + 0.06, cy + 0.22); ctx.closePath(); ctx.fill(); ctx.stroke(); }
            return;
        }
        case 'bulb': {     // squid: a tall mantle with fins, big low eyes and spots
            for (const sx of [-1, 1]) paintBlob(ctx, [[sx * 0.18, cy - 0.5], [sx * 0.5, cy - 0.78], [sx * 0.3, cy - 0.35]], col, rnd, { dabs: 30 });
            const pts = [];
            for (let i = 0; i < 22; i++) {
                const ang = (i / 22) * Math.PI * 2 - Math.PI / 2;
                const up = Math.sin(ang) < 0 ? 1.35 : 1;
                pts.push([Math.cos(ang) * 0.4, cy - 0.04 + Math.sin(ang) * 0.42 * up]);
            }
            paintBlob(ctx, pts, col, rnd, { dabs: 130, gloss: 0.4 });
            ctx.fillStyle = rgba(L.accent, 0.6);
            for (let i = 0; i < 7; i++) { ctx.beginPath(); ctx.arc(-0.25 + rnd() * 0.5, cy - 0.55 + rnd() * 0.3, 0.025 + rnd() * 0.03, 0, Math.PI * 2); ctx.fill(); }
            eye(ctx, -0.15, cy + 0.04, 0.14, { look: [0.4, 0.15], pupil: L.eye });
            eye(ctx, 0.19, cy + 0.03, 0.15, { look: [0.4, 0.15], pupil: L.eye });
            ctx.fillStyle = L.accent; ctx.strokeStyle = INK; ctx.lineWidth = 0.018;
            ctx.beginPath(); ctx.moveTo(0, cy + 0.22); ctx.lineTo(0.06, cy + 0.32); ctx.lineTo(0.12, cy + 0.22); ctx.closePath(); ctx.fill(); ctx.stroke();
            return;
        }
        case 'wrapped': {  // mummy: a bandaged head, one glowing eye peeking out, a loose end
            const pts = ellipsePts(0, cy, 0.42, 0.42, 20);
            paintBlob(ctx, pts, col, rnd, { dabs: 120 });
            ctx.save(); blobPath(ctx, pts); ctx.clip();
            ctx.strokeStyle = rgba(L.shade, 0.9); ctx.lineWidth = 0.018;
            for (let i = 0; i < 9; i++) {
                const y = cy - 0.4 + i * 0.1, tilt = (rnd() - 0.5) * 0.12;
                ctx.beginPath(); ctx.moveTo(-0.5, y + tilt); ctx.quadraticCurveTo(0, y - 0.04, 0.5, y - tilt); ctx.stroke();
            }
            // the gap where the eye peeks
            ctx.fillStyle = '#2a1a10';
            ctx.beginPath(); ctx.ellipse(0.12, cy - 0.04, 0.22, 0.07, -0.05, 0, Math.PI * 2); ctx.fill();
            ctx.restore();
            const g = ctx.createRadialGradient(0.16, cy - 0.04, 0, 0.16, cy - 0.04, 0.12);
            g.addColorStop(0, '#ffffff'); g.addColorStop(0.3, L.eye); g.addColorStop(1, rgba(L.eye, 0));
            ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0.16, cy - 0.04, 0.12, 0, Math.PI * 2); ctx.fill();
            // a loose wrap flapping off the side
            const strip = tubePath(ctx, curvePts([0.38, cy - 0.18], [0.62, cy - 0.3], [0.6, cy - 0.02], 6), 0.07, 0.05);
            paintBlob(ctx, strip, col, rnd, { dabs: 12, gloss: false });
            ctx.fillStyle = rgba(L.accent, 0.8); ctx.beginPath(); ctx.arc(-0.22, cy + 0.2, 0.03, 0, Math.PI * 2); ctx.fill();
            return;
        }
    }
}

// ====================================================================== torsos
function torso(ctx, L, rnd) {
    const col = colOf(L);
    const a = L.alpha ?? 1;
    let pts;
    switch (L.shape) {
        case 'ribbed': pts = ellipsePts(0, 0, 0.48, 0.48, 22, (ang) => 1 + 0.05 * Math.cos(ang * 6)); break;
        case 'drip': pts = ellipsePts(0, 0, 0.47, 0.48, 24, (ang, i) => 1 + (Math.sin(ang) > 0.55 && i % 3 === 0 ? 0.16 : 0)); break;
        case 'fuzzy': pts = ellipsePts(0, 0, 0.5, 0.5, 44, (ang, i) => (i % 2 ? 1.08 : 0.95)); break;
        case 'sheet': pts = ellipsePts(0, 0.04, 0.44, 0.54, 26, (ang, i) => 1 + (Math.sin(ang) > 0.4 ? (i % 2 ? 0.1 : -0.04) : 0)); break;
        case 'skull': pts = [[-0.32, -0.46], [0.32, -0.46], [0.42, -0.1], [0.3, 0.3], [0.2, 0.5], [-0.2, 0.5], [-0.3, 0.3], [-0.42, -0.1]]; break;
        case 'bulb': pts = ellipsePts(0, 0, 0.43, 0.5, 20); break;
        case 'wrapped': pts = ellipsePts(0, 0, 0.44, 0.5, 18, (ang) => 1 - 0.06 * Math.abs(Math.cos(ang))); break;
        default: pts = ellipsePts(0, 0, 0.45, 0.48, 22, (ang, i) => 1 + (i % 2 ? 0.03 : 0));
    }
    if (L.shape === 'skull') {
        // a ribcage: a dark core with cream ribs, a spine and a pelvis
        paintBlob(ctx, pts, { base: '#3a2a40', shade: '#1e1325', light: '#5a4562' }, rnd, { dabs: 60, gloss: false });
        ctx.lineCap = 'round';
        for (let i = 0; i < 5; i++) {
            const y = -0.34 + i * 0.14, w = 0.4 - i * 0.035;
            ctx.strokeStyle = INK; ctx.lineWidth = 0.09;
            ctx.beginPath(); ctx.moveTo(-w, y + 0.06); ctx.quadraticCurveTo(0, y - 0.08, w, y + 0.06); ctx.stroke();
            ctx.strokeStyle = L.base; ctx.lineWidth = 0.06;
            ctx.beginPath(); ctx.moveTo(-w, y + 0.06); ctx.quadraticCurveTo(0, y - 0.08, w, y + 0.06); ctx.stroke();
            ctx.strokeStyle = rgba('#ffffff', 0.6); ctx.lineWidth = 0.015;
            ctx.beginPath(); ctx.moveTo(-w * 0.8, y + 0.02); ctx.quadraticCurveTo(0, y - 0.1, w * 0.5, y + 0.0); ctx.stroke();
        }
        paintBlob(ctx, [[-0.05, -0.48], [0.05, -0.48], [0.06, 0.36], [-0.06, 0.36]], col, rnd, { dabs: 20 });
        paintBlob(ctx, ellipsePts(0, 0.42, 0.26, 0.11, 12), col, rnd, { dabs: 20 });
        return;
    }
    paintBlob(ctx, pts, col, rnd, { alpha: a, dabs: 200, gloss: L.shape === 'drip' || L.shape === 'bulb' ? 0.5 : 0.25, stroke: L.shape === 'fuzzy' ? 1.2 : -0.6 });
    ctx.save(); blobPath(ctx, pts); ctx.clip();
    switch (L.shape) {
        case 'ribbed':
            ctx.strokeStyle = rgba(L.shade, 0.75); ctx.lineWidth = 0.022;
            for (const k of [-0.3, -0.1, 0.1, 0.3]) { ctx.beginPath(); ctx.moveTo(k * 0.6, -0.5); ctx.quadraticCurveTo(k * 1.5, 0, k * 0.6, 0.5); ctx.stroke(); }
            // a stitched seam: the doctor's handiwork
            seam(ctx, [[-0.3, -0.05], [0.1, 0.05], [0.32, 0.25]]);
            break;
        case 'drip':
            for (let i = 0; i < 6; i++) { ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.beginPath(); ctx.arc(-0.3 + rnd() * 0.6, -0.3 + rnd() * 0.6, 0.02 + rnd() * 0.05, 0, Math.PI * 2); ctx.fill(); }
            ctx.fillStyle = rgba(L.accent, 0.35); ctx.beginPath(); ctx.ellipse(0.05, 0.12, 0.13, 0.1, 0.4, 0, Math.PI * 2); ctx.fill();   // something swallowed
            break;
        case 'round':
            paintBlob(ctx, ellipsePts(0.06, 0.08, 0.26, 0.3, 18, (ang, i) => (i % 2 ? 1.08 : 0.96)), { base: L.light, shade: L.base, light: '#f3e8ff' }, rnd, { dabs: 60, line: 0.012 });
            seam(ctx, [[-0.38, -0.25], [-0.2, -0.35], [0, -0.3]]);
            break;
        case 'fuzzy':
            ctx.strokeStyle = rgba(L.shade, 0.6); ctx.lineWidth = 0.014;
            for (let i = 0; i < 60; i++) { const x = -0.45 + rnd() * 0.9, y = -0.45 + rnd() * 0.9; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + (rnd() - 0.5) * 0.05, y + 0.07); ctx.stroke(); }
            paintBlob(ctx, ellipsePts(0.05, 0.1, 0.24, 0.28, 20, (ang, i) => (i % 2 ? 1.1 : 0.94)), { base: L.accent, shade: L.light, light: '#fff' }, rnd, { dabs: 40, line: 0.01 });
            break;
        case 'sheet':
            ctx.fillStyle = rgba(L.accent, 0.25);
            for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.ellipse(-0.1 + i * 0.12, 0.2 + rnd() * 0.1, 0.06, 0.25, 0.1, 0, Math.PI * 2); ctx.fill(); }
            break;
        case 'bulb':
            ctx.fillStyle = rgba(L.accent, 0.55);
            for (let i = 0; i < 9; i++) { ctx.beginPath(); ctx.arc(-0.3 + rnd() * 0.6, -0.35 + rnd() * 0.7, 0.025 + rnd() * 0.035, 0, Math.PI * 2); ctx.fill(); }
            paintBlob(ctx, ellipsePts(0.06, 0.1, 0.2, 0.28, 16), { base: L.light, shade: L.base, light: '#fff' }, rnd, { dabs: 30, line: 0.01 });
            break;
        case 'wrapped':
            ctx.strokeStyle = rgba(L.shade, 0.85); ctx.lineWidth = 0.018;
            for (let i = 0; i < 11; i++) {
                const y = -0.5 + i * 0.1;
                ctx.beginPath(); ctx.moveTo(-0.5, y + (rnd() - 0.5) * 0.1); ctx.quadraticCurveTo(0, y + 0.06, 0.5, y + (rnd() - 0.5) * 0.14); ctx.stroke();
            }
            ctx.fillStyle = rgba(L.accent, 0.85); ctx.beginPath(); ctx.ellipse(0.12, -0.05, 0.08, 0.08, 0, 0, Math.PI * 2); ctx.fill();   // an amulet
            ctx.strokeStyle = '#ffd36a'; ctx.lineWidth = 0.015; ctx.stroke();
            break;
    }
    ctx.restore();
}

/** Frankenstein stitches: a dark seam with little cross-stitches. */
function seam(ctx, pts) {
    ctx.save();
    ctx.strokeStyle = 'rgba(30,16,48,0.85)'; ctx.lineWidth = 0.014; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]);
    for (const p of pts.slice(1)) ctx.lineTo(p[0], p[1]);
    ctx.stroke();
    for (let i = 0; i < pts.length - 1; i++) {
        const [x0, y0] = pts[i], [x1, y1] = pts[i + 1];
        const n = Math.max(2, Math.round(Math.hypot(x1 - x0, y1 - y0) / 0.06));
        const dx = (x1 - x0), dy = (y1 - y0), l = Math.hypot(dx, dy);
        for (let k = 0; k <= n; k++) {
            const x = x0 + dx * k / n, y = y0 + dy * k / n;
            ctx.beginPath(); ctx.moveTo(x - dy / l * 0.03, y + dx / l * 0.03); ctx.lineTo(x + dy / l * 0.03, y - dx / l * 0.03); ctx.stroke();
        }
    }
    ctx.restore();
}

// ====================================================================== limbs
/** A limb: a tapered tube from the pivot along a gentle curve, ending in a hand or a foot. */
function limb(ctx, L, rnd, pts, w0, w1, opt = {}) {
    const col = colOf(L);
    const ring = tubePath(ctx, pts, w0, w1, rnd, L.shape === 'fuzzy' ? 0.35 : 0.08);
    const box = boundsOf(ring);
    paintFill(ctx, () => blobPath(ctx, ring), box, col, rnd, { alpha: L.alpha ?? 1, dabs: 60, gloss: 0.25, line: 0.025 });
    ctx.save(); blobPath(ctx, ring); ctx.clip();
    if (L.shape === 'wrapped') {
        ctx.strokeStyle = rgba(L.shade, 0.9); ctx.lineWidth = 0.014;
        for (let i = 1; i < pts.length - 1; i++) { const [x, y] = pts[i]; ctx.beginPath(); ctx.moveTo(x - 0.12, y - 0.03); ctx.lineTo(x + 0.12, y + 0.05); ctx.stroke(); }
    } else if (L.shape === 'ribbed') {
        ctx.strokeStyle = rgba(L.shade, 0.6); ctx.lineWidth = 0.016;
        for (let i = 1; i < pts.length; i += 2) { const [x, y] = pts[i]; ctx.beginPath(); ctx.moveTo(x - 0.1, y); ctx.lineTo(x + 0.1, y + 0.02); ctx.stroke(); }
    } else if (L.shape === 'bulb') {
        ctx.fillStyle = rgba(L.accent, 0.8);
        for (let i = 1; i < pts.length; i++) { const [x, y] = pts[i]; ctx.beginPath(); ctx.arc(x + 0.035, y, 0.022, 0, Math.PI * 2); ctx.fill(); }
    } else if (L.shape === 'fuzzy') {
        ctx.strokeStyle = rgba(L.shade, 0.6); ctx.lineWidth = 0.012;
        for (let i = 0; i < 25; i++) { const p = pts[Math.floor(rnd() * pts.length)]; ctx.beginPath(); ctx.moveTo(p[0] + (rnd() - 0.5) * 0.12, p[1]); ctx.lineTo(p[0] + (rnd() - 0.5) * 0.12, p[1] + 0.05); ctx.stroke(); }
    }
    ctx.restore();
    if (opt.joint) {
        const [x, y] = pts[Math.floor(pts.length / 2)];
        paintBlob(ctx, ellipsePts(x, y, w0 * 0.45, w0 * 0.45, 10), col, rnd, { dabs: 10, line: 0.015 });
    }
    return pts[pts.length - 1];
}

function claws(ctx, x, y, dir, n, len, color = '#fff6e6') {
    ctx.fillStyle = color; ctx.strokeStyle = INK; ctx.lineWidth = 0.012;
    for (let i = 0; i < n; i++) {
        const a = dir + (i - (n - 1) / 2) * 0.45;
        const bx = x + Math.cos(a) * 0.03, by = y + Math.sin(a) * 0.03;
        ctx.beginPath();
        ctx.moveTo(bx - Math.sin(a) * 0.022, by + Math.cos(a) * 0.022);
        ctx.quadraticCurveTo(bx + Math.cos(a + 0.4) * len, by + Math.sin(a + 0.4) * len, bx + Math.cos(a) * len, by + Math.sin(a) * len);
        ctx.lineTo(bx + Math.sin(a) * 0.022, by - Math.cos(a) * 0.022);
        ctx.closePath(); ctx.fill(); ctx.stroke();
    }
}

function arms(ctx, L, rnd) {
    const col = colOf(L);
    const end = [0.24, 0.62];
    switch (L.shape) {
        case 'ribbed': {   // vine arm with leaf hands
            const p = limb(ctx, { ...L, base: L.accent, shade: mix(L.accent, '#000', 0.4), light: mix(L.accent, '#fff', 0.4) }, rnd, curvePts([0, 0], [0.32, 0.22], end, 8), 0.1, 0.06);
            for (const a of [-0.3, 0.5, 1.3]) {
                const lx = p[0] + Math.cos(a) * 0.1, ly = p[1] + Math.sin(a) * 0.1;
                paintBlob(ctx, [[p[0], p[1]], [lx + Math.cos(a + 1) * 0.06, ly + Math.sin(a + 1) * 0.06], [lx + Math.cos(a) * 0.08, ly + Math.sin(a) * 0.08], [lx + Math.cos(a - 1) * 0.06, ly + Math.sin(a - 1) * 0.06]], { base: '#5fa83a', shade: '#2f5f20', light: '#a6e070' }, rnd, { dabs: 10, line: 0.012 });
            }
            paintBlob(ctx, ellipsePts(0.02, 0.02, 0.12, 0.12, 12), col, rnd, { dabs: 20, line: 0.015 });   // a pumpkin-ball shoulder
            return;
        }
        case 'drip': {
            const p = limb(ctx, L, rnd, curvePts([0, 0], [0.28, 0.28], end, 8), 0.2, 0.16);
            paintBlob(ctx, ellipsePts(p[0] + 0.02, p[1] + 0.02, 0.13, 0.11, 14, (a, i) => 1 + (i % 4 === 0 ? 0.25 : 0)), col, rnd, { dabs: 25, gloss: 0.5, line: 0.015 });
            return;
        }
        case 'round': {    // bat: a little wing-arm with a clawed hand
            const p = limb(ctx, L, rnd, curvePts([0, 0], [0.34, 0.16], end, 8), 0.13, 0.07);
            claws(ctx, p[0], p[1], 1.0, 3, 0.09);
            return;
        }
        case 'skull': {    // bone arm: two bones and a bony hand
            const mid = [0.2, 0.3];
            bone(ctx, L, rnd, [0, 0], mid, 0.06);
            bone(ctx, L, rnd, mid, end, 0.05);
            ctx.strokeStyle = INK; ctx.lineWidth = 0.035; ctx.lineCap = 'round';
            for (const a of [0.6, 1.0, 1.4]) { ctx.beginPath(); ctx.moveTo(end[0], end[1]); ctx.lineTo(end[0] + Math.cos(a) * 0.11, end[1] + Math.sin(a) * 0.11); ctx.stroke(); }
            ctx.strokeStyle = L.base; ctx.lineWidth = 0.022;
            for (const a of [0.6, 1.0, 1.4]) { ctx.beginPath(); ctx.moveTo(end[0], end[1]); ctx.lineTo(end[0] + Math.cos(a) * 0.11, end[1] + Math.sin(a) * 0.11); ctx.stroke(); }
            return;
        }
        case 'sheet': {    // ghost: a floppy sleeve fading to a wisp
            limb(ctx, L, rnd, curvePts([0, 0], [0.36, 0.2], [0.3, 0.66], 10), 0.22, 0.03);
            return;
        }
        case 'fuzzy': {    // fuzzbeast: a chunky arm and a big paw with claws
            const p = limb(ctx, L, rnd, curvePts([0, 0], [0.32, 0.26], end, 8), 0.24, 0.18);
            paintBlob(ctx, ellipsePts(p[0] + 0.03, p[1] + 0.03, 0.14, 0.12, 18, (a, i) => (i % 2 ? 1.08 : 0.95)), col, rnd, { dabs: 30, line: 0.015 });
            claws(ctx, p[0] + 0.05, p[1] + 0.06, 0.9, 3, 0.12, L.accent);
            return;
        }
        case 'bulb': {     // squid: a tentacle that curls at the end
            limb(ctx, L, rnd, [[0, 0], [0.16, 0.14], [0.28, 0.34], [0.32, 0.52], [0.24, 0.66], [0.14, 0.64], [0.13, 0.56]], 0.16, 0.04);
            return;
        }
        case 'wrapped': {  // mummy: a wrapped arm stretched forward like a sleepwalker
            const p = limb(ctx, L, rnd, curvePts([0, 0], [0.3, 0.1], [0.52, 0.36], 8), 0.17, 0.13);
            paintBlob(ctx, ellipsePts(p[0] + 0.03, p[1], 0.1, 0.08, 12), col, rnd, { dabs: 15, line: 0.015 });
            const strip = tubePath(ctx, curvePts([0.2, 0.12], [0.2, 0.35], [0.12, 0.5], 5), 0.05, 0.03);
            paintBlob(ctx, strip, col, rnd, { dabs: 8, gloss: false, line: 0.012 });
            return;
        }
    }
}

function bone(ctx, L, rnd, a, b, w) {
    const col = colOf(L);
    const ring = tubePath(ctx, [a, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], b], w, w);
    paintFill(ctx, () => blobPath(ctx, ring), boundsOf(ring), col, rnd, { dabs: 12, line: 0.018 });
    for (const p of [a, b]) {
        for (const s of [-1, 1]) {
            const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy);
            paintBlob(ctx, ellipsePts(p[0] - dy / l * w * 0.5 * s, p[1] + dx / l * w * 0.5 * s, w * 0.7, w * 0.7, 10), col, rnd, { dabs: 6, line: 0.014 });
        }
    }
}

function legs(ctx, L, rnd) {
    const col = colOf(L);
    switch (L.shape) {
        case 'ribbed': {
            const p = limb(ctx, { ...L, base: L.accent, shade: mix(L.accent, '#000', 0.4), light: mix(L.accent, '#fff', 0.4) }, rnd, curvePts([0, 0], [0.08, 0.25], [0.04, 0.48], 6), 0.12, 0.09);
            paintBlob(ctx, ellipsePts(p[0] + 0.08, p[1] + 0.06, 0.16, 0.1, 18, (a) => 1 + 0.06 * Math.cos(a * 6)), col, rnd, { dabs: 30, line: 0.015 });
            return;
        }
        case 'drip': {
            const p = limb(ctx, L, rnd, curvePts([0, 0], [0.06, 0.25], [0.04, 0.48], 6), 0.2, 0.18);
            paintBlob(ctx, ellipsePts(p[0] + 0.05, p[1] + 0.07, 0.2, 0.07, 16, (a, i) => 1 + (i % 3 === 0 ? 0.15 : 0)), col, rnd, { dabs: 20, gloss: 0.5, line: 0.015 });
            return;
        }
        case 'round': {
            const p = limb(ctx, L, rnd, curvePts([0, 0], [0.1, 0.25], [0.04, 0.5], 6), 0.12, 0.06);
            claws(ctx, p[0], p[1] + 0.02, 0.2, 3, 0.1, '#3c2758');
            return;
        }
        case 'skull': {
            bone(ctx, L, rnd, [0, 0], [0.06, 0.26], 0.06);
            bone(ctx, L, rnd, [0.06, 0.26], [0.03, 0.5], 0.05);
            paintBlob(ctx, [[-0.04, 0.48], [0.22, 0.5], [0.24, 0.58], [-0.04, 0.58]], col, rnd, { dabs: 10, line: 0.015 });
            return;
        }
        case 'sheet': {    // ghosts float: a trailing wisp instead of a leg
            limb(ctx, L, rnd, curvePts([0, 0], [0.12, 0.3], [-0.06, 0.6], 10), 0.24, 0.02);
            return;
        }
        case 'fuzzy': {
            const p = limb(ctx, L, rnd, curvePts([0, 0], [0.1, 0.24], [0.04, 0.46], 6), 0.24, 0.2);
            paintBlob(ctx, ellipsePts(p[0] + 0.08, p[1] + 0.07, 0.19, 0.1, 18, (a, i) => (i % 2 ? 1.08 : 0.95)), col, rnd, { dabs: 30, line: 0.015 });
            claws(ctx, p[0] + 0.22, p[1] + 0.08, 0.1, 3, 0.08, L.accent);
            return;
        }
        case 'bulb': {
            limb(ctx, L, rnd, [[0, 0], [0.04, 0.2], [0.0, 0.38], [0.08, 0.52], [0.22, 0.55], [0.26, 0.47]], 0.17, 0.04);
            return;
        }
        case 'wrapped': {
            const p = limb(ctx, L, rnd, curvePts([0, 0], [0.06, 0.25], [0.04, 0.48], 6), 0.18, 0.15);
            paintBlob(ctx, [[p[0] - 0.08, p[1] - 0.02], [p[0] + 0.2, p[1] - 0.01], [p[0] + 0.22, p[1] + 0.09], [p[0] - 0.08, p[1] + 0.09]], col, rnd, { dabs: 12, line: 0.015 });
            return;
        }
    }
}

// ====================================================================== wings (the back slot)
function back(ctx, L, rnd) {
    const col = colOf(L);
    switch (L.shape) {
        case 'round': {    // bat: a membrane wing with finger bones
            const tips = [[0.95, -0.7], [0.98, -0.25], [0.78, 0.15]];
            const pts = [[0, 0], [0.3, -0.62], ...tips.flatMap((t, i) => [t, i < tips.length - 1 ? [(t[0] + tips[i + 1][0]) / 2 - 0.12, (t[1] + tips[i + 1][1]) / 2] : t]), [0.35, 0.2]];
            paintBlob(ctx, pts, { base: L.shade, shade: mix(L.shade, '#000', 0.3), light: L.base }, rnd, { dabs: 120, gloss: 0.15 });
            ctx.strokeStyle = mix(L.shade, '#000', 0.5); ctx.lineWidth = 0.03; ctx.lineCap = 'round';
            ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0.3, -0.62); ctx.lineTo(0.95, -0.7); ctx.stroke();
            for (const t of tips.slice(1)) { ctx.beginPath(); ctx.moveTo(0.3, -0.62); ctx.lineTo(t[0], t[1]); ctx.stroke(); }
            claws(ctx, 0.3, -0.62, -1.9, 1, 0.08);
            return;
        }
        case 'sheet': {    // ghost: two wispy trailing sheets
            for (const [k, o] of [[1, 0], [0.7, 0.2]]) {
                const pts = curvePts([0, 0], [0.4 * k, -0.7 * k], [0.95 * k, -0.35 * k + o], 10);
                const ring = tubePath(ctx, pts, 0.28 * k, 0.02);
                paintBlob(ctx, ring, col, rnd, { alpha: 0.75, dabs: 40 });
            }
            return;
        }
        case 'ribbed': {   // pumpkin: a giant leaf with veins
            const pts = [[0, 0], [0.25, -0.35], [0.55, -0.7], [0.9, -0.85], [0.85, -0.5], [0.7, -0.15], [0.35, 0.05]];
            paintBlob(ctx, pts, { base: '#5fa83a', shade: '#2f5f20', light: '#b0ea78' }, rnd, { dabs: 90 });
            ctx.strokeStyle = '#2a4a1a'; ctx.lineWidth = 0.02;
            ctx.beginPath(); ctx.moveTo(0.02, 0); ctx.quadraticCurveTo(0.5, -0.35, 0.88, -0.82); ctx.stroke();
            for (let i = 1; i < 5; i++) { const t = i / 5; const x = 0.02 + t * 0.8, y = -t * 0.75; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 0.12, y + 0.08); ctx.moveTo(x, y); ctx.lineTo(x - 0.06, y - 0.1); ctx.stroke(); }
            return;
        }
        case 'drip': {     // slime: a wobbly translucent bubble fin
            const pts = ellipsePts(0.45, -0.4, 0.45, 0.35, 20, (a, i) => 1 + (i % 4 === 0 ? 0.08 : 0));
            paintBlob(ctx, pts, col, rnd, { alpha: 0.7, dabs: 60, gloss: 0.6 });
            for (let i = 0; i < 6; i++) { ctx.strokeStyle = 'rgba(255,255,255,0.6)'; ctx.lineWidth = 0.012; ctx.beginPath(); ctx.arc(0.2 + rnd() * 0.5, -0.6 + rnd() * 0.4, 0.03 + rnd() * 0.04, 0, Math.PI * 2); ctx.stroke(); }
            return;
        }
        case 'skull': {    // bone: a skeletal wing, a fan of finger bones with a ghostly membrane between
            const tips = [-1.45, -0.95, -0.45].map((a) => [Math.cos(a) * 0.85 + 0.1, Math.sin(a) * 0.85]);
            const mem = [[0, 0], tips[0], [(tips[0][0] + tips[1][0]) / 2 - 0.05, (tips[0][1] + tips[1][1]) / 2 + 0.12], tips[1], [(tips[1][0] + tips[2][0]) / 2 - 0.08, (tips[1][1] + tips[2][1]) / 2 + 0.12], tips[2], [0.4, 0.1]];
            paintBlob(ctx, mem, { base: '#7a5a9a', shade: '#3a2a50', light: '#b090d0' }, rnd, { alpha: 0.6, dabs: 50, gloss: 0.1, line: 0.012 });
            for (const t of tips) bone(ctx, L, rnd, [0, 0], t, 0.045);
            return;
        }
        case 'fuzzy': {    // fuzzbeast: stubby fluffy wings (they don't work, it doesn't care)
            const pts = ellipsePts(0.4, -0.35, 0.4, 0.28, 30, (a, i) => (i % 2 ? 1.12 : 0.92));
            paintBlob(ctx, pts, col, rnd, { dabs: 90, stroke: 1.2 });
            paintBlob(ctx, ellipsePts(0.45, -0.32, 0.22, 0.14, 20, (a, i) => (i % 2 ? 1.12 : 0.9)), { base: L.accent, shade: L.light, light: '#fff' }, rnd, { dabs: 20, line: 0.012 });
            return;
        }
        case 'bulb': {     // squid: a frilly fin
            const pts = [[0, 0], [0.3, -0.55], [0.5, -0.45], [0.62, -0.6], [0.78, -0.42], [0.9, -0.5], [0.85, -0.2], [0.4, 0.05]];
            paintBlob(ctx, pts, col, rnd, { dabs: 70, gloss: 0.4 });
            ctx.strokeStyle = rgba(L.shade, 0.8); ctx.lineWidth = 0.014;
            for (let i = 0; i < 5; i++) { ctx.beginPath(); ctx.moveTo(0.05, 0); ctx.lineTo(0.3 + i * 0.13, -0.5 + Math.abs(i - 2) * 0.06); ctx.stroke(); }
            return;
        }
        case 'wrapped': {  // mummy: a tattered bandage cape, two wide strips flapping out behind
            for (const [ex, ey, w0] of [[0.62, 0.32, 0.2], [0.82, -0.05, 0.16]]) {
                const pts = curvePts([0, 0], [ex * 0.45, ey * 0.2 - 0.25], [ex, ey], 9);
                const ring = tubePath(ctx, pts, w0, w0 * 0.75, rnd, 0.25);
                paintBlob(ctx, ring, col, rnd, { dabs: 40, gloss: 0.15, line: 0.016 });
                ctx.strokeStyle = rgba(L.shade, 0.85); ctx.lineWidth = 0.012;
                for (let i = 2; i < pts.length - 1; i += 2) {
                    const [x, y] = pts[i];
                    ctx.beginPath(); ctx.moveTo(x - w0 * 0.4, y - w0 * 0.25); ctx.lineTo(x + w0 * 0.4, y + w0 * 0.3); ctx.stroke();
                }
                // a frayed end
                const [x, y] = pts[pts.length - 1];
                ctx.strokeStyle = L.base; ctx.lineWidth = 0.02; ctx.lineCap = 'round';
                for (let k = -1; k <= 1; k++) { ctx.beginPath(); ctx.moveTo(x, y + k * w0 * 0.25); ctx.lineTo(x + 0.06, y + k * w0 * 0.3 + 0.03); ctx.stroke(); }
            }
            return;
        }
    }
}

// ====================================================================== tails
function tail(ctx, L, rnd) {
    const col = colOf(L);
    switch (L.shape) {
        case 'ribbed': {
            limb(ctx, { ...L, base: L.accent, shade: mix(L.accent, '#000', 0.4), light: mix(L.accent, '#fff', 0.4) }, rnd, [[0, 0], [-0.25, 0.05], [-0.5, -0.05], [-0.62, -0.25], [-0.52, -0.4], [-0.4, -0.32], [-0.44, -0.22]], 0.06, 0.03);
            paintBlob(ctx, [[-0.55, -0.05], [-0.8, -0.05], [-0.88, 0.1], [-0.7, 0.12]], { base: '#5fa83a', shade: '#2f5f20', light: '#b0ea78' }, rnd, { dabs: 20, line: 0.012 });
            return;
        }
        case 'drip':
            limb(ctx, L, rnd, curvePts([0, 0], [-0.4, 0.15], [-0.75, 0.05], 10), 0.22, 0.05);
            ctx.fillStyle = L.base; ctx.beginPath(); ctx.arc(-0.78, 0.15, 0.04, 0, Math.PI * 2); ctx.fill();
            return;
        case 'round': {    // bat: a thin tail with a heart on the end
            const p = limb(ctx, L, rnd, curvePts([0, 0], [-0.45, 0.2], [-0.7, -0.25], 10), 0.06, 0.03);
            ctx.save(); ctx.translate(p[0], p[1]); ctx.rotate(-0.6);
            ctx.fillStyle = L.accent; ctx.strokeStyle = INK; ctx.lineWidth = 0.016;
            ctx.beginPath(); ctx.moveTo(0, 0.06); ctx.bezierCurveTo(-0.12, -0.02, -0.06, -0.12, 0, -0.05); ctx.bezierCurveTo(0.06, -0.12, 0.12, -0.02, 0, 0.06); ctx.fill(); ctx.stroke();
            ctx.restore();
            return;
        }
        case 'skull': {
            let p = [0, 0];
            for (let i = 0; i < 6; i++) {
                const a = Math.PI + 0.1 - i * 0.28;
                const q = [p[0] + Math.cos(a) * 0.13, p[1] + Math.sin(a) * 0.13];
                paintBlob(ctx, ellipsePts((p[0] + q[0]) / 2, (p[1] + q[1]) / 2, 0.07 - i * 0.006, 0.05 - i * 0.004, 10), colOf(L), rnd, { dabs: 6, line: 0.014 });
                p = q;
            }
            return;
        }
        case 'sheet':
            limb(ctx, L, rnd, curvePts([0, 0], [-0.4, 0.3], [-0.85, -0.1], 12), 0.24, 0.01);
            return;
        case 'fuzzy': {
            const pts = curvePts([0, 0], [-0.5, 0.1], [-0.7, -0.45], 10);
            const ring = tubePath(ctx, pts, 0.18, 0.3, rnd, 0.6);
            paintBlob(ctx, ring, col, rnd, { dabs: 80, stroke: 1.2 });
            paintBlob(ctx, ellipsePts(-0.7, -0.48, 0.13, 0.12, 16, (a, i) => (i % 2 ? 1.15 : 0.9)), { base: L.accent, shade: L.light, light: '#fff' }, rnd, { dabs: 20, line: 0.012 });
            return;
        }
        case 'bulb':
            limb(ctx, L, rnd, [[0, 0], [-0.2, 0.08], [-0.42, 0.04], [-0.58, -0.12], [-0.56, -0.3], [-0.44, -0.34], [-0.38, -0.26]], 0.15, 0.04);
            return;
        case 'wrapped': {
            const strip = tubePath(ctx, curvePts([0, 0], [-0.4, 0.25], [-0.85, 0.12], 10), 0.11, 0.06, rnd, 0.3);
            paintBlob(ctx, strip, col, rnd, { dabs: 30, gloss: false, line: 0.016 });
            ctx.strokeStyle = rgba(L.shade, 0.9); ctx.lineWidth = 0.012;
            for (let i = 1; i < 8; i++) { const x = -i * 0.1, y = 0.12 + Math.sin(i * 0.6) * 0.06; ctx.beginPath(); ctx.moveTo(x, y - 0.05); ctx.lineTo(x - 0.03, y + 0.05); ctx.stroke(); }
            return;
        }
    }
}

const PAINT = { head, torso, arms, legs, back, tail };

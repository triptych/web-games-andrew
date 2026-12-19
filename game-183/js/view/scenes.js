// Painted backdrops: the lab and the six expedition areas. Each is baked once per screen size into
// an offscreen canvas (brush dabs are too slow to paint every frame); the moving bits (bubbles,
// sparks, fireflies, fog) are drawn live on top by view.js.

import { seeded, strHash, mix, rgba, blobPath, ellipsePts, paintBlob } from './paint.js';
import { artScene } from './art.js';

/** Scatter brush dabs over a rectangle in a colour range: the painterly texture for big areas. */
function dabRect(g, x, y, w, h, c0, c1, rnd, n, size = 1, alpha = 0.22) {
    for (let i = 0; i < n; i++) {
        const px = x + rnd() * w, py = y + rnd() * h, r = (6 + rnd() * 18) * size;
        g.fillStyle = rgba(rnd() < 0.5 ? c0 : c1, alpha * (0.5 + rnd()));
        g.beginPath(); g.ellipse(px, py, r * 1.9, r * 0.7, -0.5 + (rnd() - 0.5) * 0.8, 0, Math.PI * 2); g.fill();
    }
}

function vgrad(g, y0, y1, stops) {
    const gr = g.createLinearGradient(0, y0, 0, y1);
    stops.forEach(([t, c]) => gr.addColorStop(t, c));
    return gr;
}

function moon(g, x, y, r, rnd, tint = '#fff3c4') {
    const halo = g.createRadialGradient(x, y, r * 0.5, x, y, r * 3.2);
    halo.addColorStop(0, rgba(tint, 0.45)); halo.addColorStop(1, rgba(tint, 0));
    g.fillStyle = halo; g.beginPath(); g.arc(x, y, r * 3.2, 0, Math.PI * 2); g.fill();
    paintBlob(g, ellipsePts(x, y, r, r, 28), { base: tint, shade: mix(tint, '#c9a76a', 0.5), light: '#ffffff' }, rnd, { dabs: 60, line: 0.5, ink: rgba('#c9a76a', 0.6) });
    g.fillStyle = rgba('#d9b97a', 0.35);
    for (let i = 0; i < 5; i++) { g.beginPath(); g.arc(x + (rnd() - 0.5) * r, y + (rnd() - 0.5) * r, r * (0.08 + rnd() * 0.12), 0, Math.PI * 2); g.fill(); }
}

function batSil(g, x, y, s) {
    g.beginPath();
    g.moveTo(x, y);
    g.quadraticCurveTo(x - s * 0.5, y - s * 0.5, x - s, y - s * 0.1);
    g.quadraticCurveTo(x - s * 0.6, y, x - s * 0.5, y + s * 0.2);
    g.quadraticCurveTo(x - s * 0.2, y + s * 0.05, x, y + s * 0.25);
    g.quadraticCurveTo(x + s * 0.2, y + s * 0.05, x + s * 0.5, y + s * 0.2);
    g.quadraticCurveTo(x + s * 0.6, y, x + s, y - s * 0.1);
    g.quadraticCurveTo(x + s * 0.5, y - s * 0.5, x, y);
    g.fill();
}

function canvasOf(w, h) {
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h));
    return c;
}

function drawImageCover(g, img, w, h) {
    const k = Math.max(w / img.naturalWidth, h / img.naturalHeight);
    const iw = img.naturalWidth * k, ih = img.naturalHeight * k;
    g.drawImage(img, (w - iw) / 2, (h - ih) / 2, iw, ih);
}

// ====================================================================== the lab
/**
 * The lab, sized to the screen. layout: { floorY } in px (where the slabs stand).
 * Returns the canvas; view.js draws the slabs and monsters on top.
 */
export function bakeLab(w, h, layout) {
    const c = canvasOf(w, h), g = c.getContext('2d');
    const img = artScene('lab');
    const rnd = seeded(strHash('lab'));
    const fy = layout.floorY;
    if (img) { drawImageCover(g, img, w, h); return c; }
    // the wall: deep plum stone with green lamp-glow
    g.fillStyle = vgrad(g, 0, fy, [[0, '#2a1840'], [0.6, '#3b2356'], [1, '#4a2c5e']]);
    g.fillRect(0, 0, w, fy);
    dabRect(g, 0, 0, w, fy, '#5b3a78', '#1d1030', rnd, Math.round(w * fy / 900), Math.max(0.6, w / 1400));
    // stone blocks
    g.strokeStyle = 'rgba(20,8,34,0.35)'; g.lineWidth = Math.max(1, w / 700);
    const bh = Math.max(28, fy / 9);
    for (let y = 0, r = 0; y < fy; y += bh, r++) {
        g.beginPath(); g.moveTo(0, y); g.lineTo(w, y + (rnd() - 0.5) * 4); g.stroke();
        for (let x = (r % 2) * bh * 0.9; x < w; x += bh * 1.8) { g.beginPath(); g.moveTo(x, y); g.lineTo(x + (rnd() - 0.5) * 3, y + bh); g.stroke(); }
    }
    // the big arched window with the moon
    const wx = w * 0.5, ww = Math.min(w * 0.32, fy * 0.75), wt = fy * 0.08, wb = fy * 0.62;
    g.save();
    g.beginPath(); g.moveTo(wx - ww / 2, wb); g.lineTo(wx - ww / 2, wt + ww / 2); g.arc(wx, wt + ww / 2, ww / 2, Math.PI, 0); g.lineTo(wx + ww / 2, wb); g.closePath();
    g.fillStyle = vgrad(g, wt, wb, [[0, '#1b2a5a'], [0.7, '#5a3c7c'], [1, '#c96a7a']]); g.fill();
    g.clip();
    dabRect(g, wx - ww / 2, wt, ww, wb - wt, '#2d4080', '#7a4e8f', rnd, 120, Math.max(0.5, ww / 500), 0.25);
    moon(g, wx + ww * 0.12, wt + ww * 0.42, ww * 0.18, rnd);
    g.fillStyle = 'rgba(20,10,35,0.85)';
    for (let i = 0; i < 4; i++) batSil(g, wx - ww * 0.3 + rnd() * ww * 0.5, wt + ww * 0.3 + rnd() * ww * 0.5, ww * (0.03 + rnd() * 0.03));
    // hills on the horizon
    g.fillStyle = '#24183a';
    g.beginPath(); g.moveTo(wx - ww / 2, wb);
    for (let x = 0; x <= 1.001; x += 0.1) g.lineTo(wx - ww / 2 + x * ww, wb - ww * (0.12 + Math.sin(x * 5 + 1) * 0.06));
    g.lineTo(wx + ww / 2, wb); g.fill();
    g.restore();
    // window frame and cross bars
    g.strokeStyle = '#1a0d28'; g.lineWidth = Math.max(4, ww * 0.045);
    g.beginPath(); g.moveTo(wx - ww / 2, wb); g.lineTo(wx - ww / 2, wt + ww / 2); g.arc(wx, wt + ww / 2, ww / 2, Math.PI, 0); g.lineTo(wx + ww / 2, wb); g.closePath(); g.stroke();
    g.lineWidth = Math.max(2, ww * 0.02);
    g.beginPath(); g.moveTo(wx, wt); g.lineTo(wx, wb); g.moveTo(wx - ww / 2, wt + ww * 0.62); g.lineTo(wx + ww / 2, wt + ww * 0.62); g.stroke();
    // shelves of glowing jars, left and right
    const shelf = (sx, sw, sy) => {
        g.fillStyle = '#5a3420'; g.fillRect(sx, sy, sw, Math.max(6, fy * 0.018));
        g.fillStyle = 'rgba(0,0,0,0.3)'; g.fillRect(sx, sy + Math.max(6, fy * 0.018), sw, 4);
        let x = sx + 8;
        while (x < sx + sw - 20) {
            const jw = Math.max(14, fy * (0.035 + rnd() * 0.03)), jh = jw * (1 + rnd() * 0.8);
            const col = ['#7bd65b', '#ff7eb6', '#ffcc4d', '#3cc4c0', '#b98cff', '#ff8a4d'][Math.floor(rnd() * 6)];
            const glow = g.createRadialGradient(x + jw / 2, sy - jh / 2, 0, x + jw / 2, sy - jh / 2, jw * 1.6);
            glow.addColorStop(0, rgba(col, 0.35)); glow.addColorStop(1, rgba(col, 0));
            g.fillStyle = glow; g.fillRect(x - jw, sy - jh * 2, jw * 3, jh * 2.5);
            paintBlob(g, [[x, sy], [x, sy - jh * 0.8], [x + jw * 0.2, sy - jh], [x + jw * 0.8, sy - jh], [x + jw, sy - jh * 0.8], [x + jw, sy]], { base: col, shade: mix(col, '#1e1030', 0.5), light: mix(col, '#ffffff', 0.5) }, rnd, { dabs: 8, line: 1.5, gloss: 0.5 });
            g.fillStyle = '#6b4a30'; g.fillRect(x + jw * 0.25, sy - jh * 1.12, jw * 0.5, jh * 0.14);
            if (rnd() < 0.3) { g.fillStyle = 'rgba(255,255,255,0.7)'; g.beginPath(); g.arc(x + jw * 0.5, sy - jh * 0.45, jw * 0.18, 0, Math.PI * 2); g.fill(); g.fillStyle = '#1e1030'; g.beginPath(); g.arc(x + jw * 0.55, sy - jh * 0.45, jw * 0.08, 0, Math.PI * 2); g.fill(); }   // an eyeball in a jar
            x += jw + 6 + rnd() * 12;
        }
    };
    const sw = Math.max(0, wx - ww / 2 - w * 0.04);
    if (sw > 80) {
        shelf(w * 0.02, sw - w * 0.02, fy * 0.3);
        shelf(w * 0.02, sw - w * 0.02, fy * 0.55);
        shelf(wx + ww / 2 + w * 0.02, sw - w * 0.02, fy * 0.3);
        shelf(wx + ww / 2 + w * 0.02, sw - w * 0.02, fy * 0.55);
    }
    // the floor: checker tiles in perspective
    g.fillStyle = vgrad(g, fy, h, [[0, '#3a2a3e'], [1, '#1c1222']]);
    g.fillRect(0, fy, w, h - fy);
    const rows = 7;
    for (let r = 0; r < rows; r++) {
        const y0 = fy + (h - fy) * Math.pow(r / rows, 1.6), y1 = fy + (h - fy) * Math.pow((r + 1) / rows, 1.6);
        const cols = 14;
        for (let k = -cols; k < cols; k++) {
            if ((k + r) % 2) continue;
            const sp0 = 1 + r / rows * 1.2, sp1 = 1 + (r + 1) / rows * 1.2;
            const x0 = w / 2 + k * (w / cols) * sp0 / 1.4, x1 = w / 2 + (k + 1) * (w / cols) * sp0 / 1.4;
            const x2 = w / 2 + (k + 1) * (w / cols) * sp1 / 1.4, x3 = w / 2 + k * (w / cols) * sp1 / 1.4;
            g.fillStyle = 'rgba(120,90,140,0.22)';
            g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y0); g.lineTo(x2, y1); g.lineTo(x3, y1); g.fill();
        }
    }
    dabRect(g, 0, fy, w, h - fy, '#5a4060', '#120a18', rnd, Math.round(w * (h - fy) / 1200), Math.max(0.6, w / 1400), 0.18);
    // a skirting shadow
    g.fillStyle = 'rgba(10,4,16,0.5)'; g.fillRect(0, fy - 4, w, 8);
    // string lights across the top
    g.strokeStyle = '#120818'; g.lineWidth = 2;
    g.beginPath(); g.moveTo(0, fy * 0.06); g.quadraticCurveTo(w / 2, fy * 0.2, w, fy * 0.06); g.stroke();
    for (let i = 1; i < 14; i++) {
        const t = i / 14, x = t * w, y = (1 - t) * (1 - t) * fy * 0.06 + 2 * (1 - t) * t * fy * 0.2 + t * t * fy * 0.06;
        const col = ['#ffcc4d', '#ff7eb6', '#7bd65b', '#9fe3ff'][i % 4];
        const gl = g.createRadialGradient(x, y + 8, 0, x, y + 8, 26);
        gl.addColorStop(0, rgba(col, 0.6)); gl.addColorStop(1, rgba(col, 0));
        g.fillStyle = gl; g.fillRect(x - 26, y - 18, 52, 52);
        g.fillStyle = col; g.beginPath(); g.ellipse(x, y + 8, 4, 6, 0, 0, Math.PI * 2); g.fill();
    }
    return c;
}

// ====================================================================== expedition areas
const SCENERY = {
    patch(g, w, h, hy, rnd, A) {
        // rolling hills, a crooked fence and pumpkins
        g.fillStyle = mix(A.ground, '#1e1030', 0.35);
        g.beginPath(); g.moveTo(0, hy);
        for (let x = 0; x <= w; x += w / 12) g.lineTo(x, hy - h * (0.05 + Math.sin(x / w * 7) * 0.03));
        g.lineTo(w, hy); g.fill();
        g.strokeStyle = '#3a2418'; g.lineWidth = Math.max(3, w / 400);
        for (let x = w * 0.05; x < w; x += w * 0.07) { g.beginPath(); g.moveTo(x, hy + 2); g.lineTo(x + (rnd() - 0.5) * 6, hy - h * 0.06); g.stroke(); }
        g.beginPath(); g.moveTo(0, hy - h * 0.035); g.lineTo(w, hy - h * 0.04); g.stroke();
        return (gx, gy, s) => {
            const col = { base: '#f28a1e', shade: '#a8480a', light: '#ffc160' };
            paintBlob(g, ellipsePts(gx, gy - s * 0.4, s * 0.6, s * 0.42, 18, (a) => 1 + 0.05 * Math.cos(a * 6)), col, rnd, { dabs: 30, line: Math.max(1, s * 0.05) });
            g.fillStyle = '#3f7a2a'; g.fillRect(gx - s * 0.05, gy - s * 0.95, s * 0.1, s * 0.18);
        };
    },
    woods(g, w, h, hy, rnd) {
        for (let layer = 0; layer < 3; layer++) {
            g.fillStyle = mix('#1a2a3a', '#0d0a1a', layer / 2);
            for (let i = 0; i < 9; i++) {
                const x = rnd() * w, tw = w * (0.03 + rnd() * 0.03), th = h * (0.35 + rnd() * 0.25 + layer * 0.08);
                g.fillRect(x - tw / 2, hy - th, tw, th);
                g.beginPath(); g.ellipse(x, hy - th, tw * 3, th * 0.28, 0, 0, Math.PI * 2); g.fill();
            }
        }
        return (gx, gy, s) => {
            g.fillStyle = '#152018';
            g.beginPath(); g.ellipse(gx, gy - s * 0.3, s * 0.9, s * 0.45, 0, 0, Math.PI * 2); g.fill();
            g.fillStyle = 'rgba(255,240,150,0.8)';
            for (let i = 0; i < 2; i++) { g.beginPath(); g.arc(gx + (rnd() - 0.5) * s, gy - s * 0.5 - rnd() * s * 0.3, s * 0.05, 0, Math.PI * 2); g.fill(); }
        };
    },
    yard(g, w, h, hy, rnd) {
        g.fillStyle = '#1c2230';
        g.beginPath(); g.moveTo(w * 0.62, hy); g.lineTo(w * 0.66, hy - h * 0.28); g.lineTo(w * 0.7, hy - h * 0.36); g.lineTo(w * 0.74, hy - h * 0.28); g.lineTo(w * 0.78, hy); g.fill();  // a chapel
        g.fillStyle = 'rgba(255,220,120,0.7)'; g.fillRect(w * 0.693, hy - h * 0.25, w * 0.014, h * 0.05);
        g.strokeStyle = '#141820'; g.lineWidth = Math.max(2, w / 600);
        for (let x = 0; x < w; x += w / 40) { g.beginPath(); g.moveTo(x, hy); g.lineTo(x, hy - h * 0.06); g.stroke(); g.beginPath(); g.moveTo(x - 3, hy - h * 0.06); g.lineTo(x, hy - h * 0.075); g.lineTo(x + 3, hy - h * 0.06); g.stroke(); }
        return (gx, gy, s) => {
            const col = { base: '#8a92a0', shade: '#4a5060', light: '#c4cad4' };
            const pts = [[gx - s * 0.35, gy], [gx - s * 0.35, gy - s * 0.7], [gx, gy - s * 1.0], [gx + s * 0.35, gy - s * 0.7], [gx + s * 0.35, gy]];
            paintBlob(g, pts, col, rnd, { dabs: 30, line: Math.max(1, s * 0.05) });
            g.strokeStyle = 'rgba(40,40,60,0.7)'; g.lineWidth = Math.max(1, s * 0.05);
            g.beginPath(); g.moveTo(gx, gy - s * 0.75); g.lineTo(gx, gy - s * 0.35); g.moveTo(gx - s * 0.15, gy - s * 0.6); g.lineTo(gx + s * 0.15, gy - s * 0.6); g.stroke();
        };
    },
    pier(g, w, h, hy, rnd) {
        g.fillStyle = vgrad(g, hy - h * 0.1, hy, [[0, '#1d5a6a'], [1, '#0f3040']]);
        g.fillRect(0, hy - h * 0.1, w, h * 0.1);
        g.strokeStyle = 'rgba(160,255,240,0.25)'; g.lineWidth = 2;
        for (let i = 0; i < 30; i++) { const x = rnd() * w, y = hy - rnd() * h * 0.09; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 10 + rnd() * 30, y); g.stroke(); }
        // a lighthouse far off
        g.fillStyle = '#1a1a2a'; g.beginPath(); g.moveTo(w * 0.82, hy - h * 0.1); g.lineTo(w * 0.835, hy - h * 0.38); g.lineTo(w * 0.865, hy - h * 0.38); g.lineTo(w * 0.88, hy - h * 0.1); g.fill();
        const lg = g.createRadialGradient(w * 0.85, hy - h * 0.4, 0, w * 0.85, hy - h * 0.4, h * 0.1);
        lg.addColorStop(0, 'rgba(255,240,170,0.9)'); lg.addColorStop(1, 'rgba(255,240,170,0)');
        g.fillStyle = lg; g.beginPath(); g.arc(w * 0.85, hy - h * 0.4, h * 0.1, 0, Math.PI * 2); g.fill();
        return (gx, gy, s) => {
            g.fillStyle = '#4a3020'; g.fillRect(gx - s * 0.08, gy - s * 1.0, s * 0.16, s * 1.0);
            g.strokeStyle = '#d8c090'; g.lineWidth = Math.max(1, s * 0.04);
            g.beginPath(); g.moveTo(gx - s * 0.08, gy - s * 0.6); g.lineTo(gx + s * 0.08, gy - s * 0.55); g.stroke();
        };
    },
    crypt(g, w, h, hy, rnd) {
        g.fillStyle = '#2a1a22';
        for (let x = w * 0.08; x < w; x += w * 0.18) {
            g.fillRect(x - w * 0.025, hy - h * 0.5, w * 0.05, h * 0.5);
            g.fillRect(x - w * 0.035, hy - h * 0.52, w * 0.07, h * 0.03);
            const t = g.createRadialGradient(x, hy - h * 0.35, 0, x, hy - h * 0.35, h * 0.08);
            t.addColorStop(0, 'rgba(255,170,60,0.8)'); t.addColorStop(1, 'rgba(255,170,60,0)');
            g.fillStyle = t; g.beginPath(); g.arc(x, hy - h * 0.35, h * 0.08, 0, Math.PI * 2); g.fill();
            g.fillStyle = '#2a1a22';
        }
        return (gx, gy, s) => {
            const col = { base: '#9a8060', shade: '#5a4632', light: '#d8c098' };
            paintBlob(g, [[gx - s * 0.6, gy], [gx - s * 0.6, gy - s * 0.4], [gx + s * 0.6, gy - s * 0.45], [gx + s * 0.6, gy]], col, rnd, { dabs: 25, line: Math.max(1, s * 0.05) });
        };
    },
    castle(g, w, h, hy, rnd) {
        g.fillStyle = '#1a0e22';
        const cx = w * 0.72, cw = w * 0.3, ch = h * 0.42;
        g.fillRect(cx - cw / 2, hy - ch, cw, ch);
        for (const [dx, tw, th] of [[-0.5, 0.12, 0.62], [0.5, 0.12, 0.66], [0, 0.16, 0.8], [-0.22, 0.08, 0.52]]) {
            const tx = cx + dx * cw;
            g.fillRect(tx - tw * cw / 2, hy - h * th, tw * cw, h * th);
            g.beginPath(); g.moveTo(tx - tw * cw * 0.7, hy - h * th); g.lineTo(tx, hy - h * (th + 0.14)); g.lineTo(tx + tw * cw * 0.7, hy - h * th); g.fill();
        }
        g.fillStyle = 'rgba(255,140,200,0.85)';
        for (let i = 0; i < 9; i++) g.fillRect(cx - cw / 2 + rnd() * cw, hy - ch * (0.3 + rnd() * 0.6), w * 0.008, h * 0.025);
        g.fillStyle = 'rgba(20,10,35,0.9)';
        for (let i = 0; i < 8; i++) batSil(g, rnd() * w, h * (0.08 + rnd() * 0.25), w * (0.01 + rnd() * 0.012));
        return (gx, gy, s) => {
            g.fillStyle = '#2a1830';
            g.fillRect(gx - s * 0.1, gy - s * 0.9, s * 0.2, s * 0.9);
            g.fillStyle = '#ff9ac4'; g.beginPath(); g.arc(gx, gy - s * 0.95, s * 0.12, 0, Math.PI * 2); g.fill();
        };
    },
};

/** An expedition backdrop. horizon: px y of the far edge of the fighting ground. */
export function bakeArea(A, w, h, horizon) {
    const c = canvasOf(w, h), g = c.getContext('2d');
    const img = artScene(A.id);
    if (img) { drawImageCover(g, img, w, h); return c; }
    const rnd = seeded(strHash(A.id));
    const hy = horizon;
    g.fillStyle = vgrad(g, 0, hy, [[0, A.sky[1]], [1, A.sky[0]]]);
    g.fillRect(0, 0, w, hy);
    dabRect(g, 0, 0, w, hy, mix(A.sky[0], A.sky[1], 0.3), mix(A.sky[1], A.sky[0], 0.3), rnd, Math.round(w * hy / 2400), Math.max(0.5, w / 1600), 0.08);
    // stars
    g.fillStyle = 'rgba(255,255,240,0.8)';
    for (let i = 0; i < 50; i++) { g.beginPath(); g.arc(rnd() * w, rnd() * hy * 0.6, rnd() * 1.6 + 0.3, 0, Math.PI * 2); g.fill(); }
    moon(g, w * (0.15 + rnd() * 0.15), hy * 0.25, Math.min(w, h) * 0.07, rnd, A.id === 'castle' ? '#ffd0e6' : '#fff3c4');
    // painterly clouds
    for (let i = 0; i < 5; i++) {
        const cx = rnd() * w, cy = hy * (0.15 + rnd() * 0.45);
        for (let k = 0; k < 6; k++) {
            g.fillStyle = rgba(mix(A.sky[0], '#ffffff', 0.3), 0.08 + rnd() * 0.06);
            g.beginPath(); g.ellipse(cx + (rnd() - 0.5) * w * 0.14, cy + (rnd() - 0.5) * h * 0.03, w * (0.05 + rnd() * 0.06), h * (0.015 + rnd() * 0.02), 0, 0, Math.PI * 2); g.fill();
        }
    }
    const prop = SCENERY[A.id](g, w, h, hy, rnd, A);
    // the ground
    g.fillStyle = vgrad(g, hy, h, [[0, A.ground], [1, mix(A.ground, '#0a0410', 0.6)]]);
    g.fillRect(0, hy, w, h - hy);
    dabRect(g, 0, hy, w, h - hy, mix(A.ground, '#ffffff', 0.1), mix(A.ground, '#000000', 0.22), rnd, Math.round(w * (h - hy) / 900), Math.max(0.5, w / 1600), 0.14);
    // props in the far ground and at the sides (never in the middle where the fight is)
    const s = Math.min(w, h) * 0.08;
    for (const [fx, fy, k] of [[0.04, 0.12, 0.9], [0.96, 0.1, 0.85], [0.2, 0.04, 0.6], [0.8, 0.05, 0.65], [0.5, 0.02, 0.5], [0.02, 0.6, 1.3], [0.98, 0.55, 1.25]]) {
        prop(w * fx, hy + (h - hy) * fy, s * k);
    }
    // a fog band on the horizon
    const fog = vgrad(g, hy - h * 0.05, hy + h * 0.08, [[0, rgba(A.fog, 0)], [0.5, rgba(A.fog, 0.22)], [1, rgba(A.fog, 0)]]);
    g.fillStyle = fog; g.fillRect(0, hy - h * 0.05, w, h * 0.13);
    // vignette
    const vg = g.createRadialGradient(w / 2, h * 0.55, Math.min(w, h) * 0.3, w / 2, h * 0.55, Math.max(w, h) * 0.75);
    vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(10,4,20,0.55)');
    g.fillStyle = vg; g.fillRect(0, 0, w, h);
    return c;
}

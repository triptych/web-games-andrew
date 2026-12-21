// A small drawing kit. Scenes are drawn in shades (0 black to 1 lit) in square units, 720 by 272, and the view
// turns the shades into dots afterwards, so nothing here has to think about pixels.
import { VIEW } from '../config.js';

const g = (v) => { const n = Math.round(Math.max(0, Math.min(1, v)) * 255); return `rgb(${n},${n},${n})`; };
export const hash = (n) => { const x = Math.sin(n * 127.1 + 11.7) * 43758.5453; return x - Math.floor(x); };

export function kit(c) {
    const W = VIEW.w, H = VIEW.h;
    const d = {
        c, W, H,
        clear(v = 0) { c.fillStyle = g(v); c.fillRect(0, 0, W, H); },
        R(x, y, w, h, v, line) { c.fillStyle = g(v); c.fillRect(x, y, w, h); if (line !== undefined) { c.strokeStyle = g(line); c.lineWidth = 2; c.strokeRect(x, y, w, h); } },
        P(pts, v, line, lw = 2) { c.beginPath(); pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.closePath(); if (v !== null) { c.fillStyle = g(v); c.fill(); } if (line !== undefined) { c.strokeStyle = g(line); c.lineWidth = lw; c.stroke(); } },
        L(pts, v = 1, lw = 2) { c.beginPath(); pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.strokeStyle = g(v); c.lineWidth = lw; c.stroke(); },
        E(x, y, rx, ry, v, line, lw = 2) { c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, 7); if (v !== null) { c.fillStyle = g(v); c.fill(); } if (line !== undefined) { c.strokeStyle = g(line); c.lineWidth = lw; c.stroke(); } },
        A(x, y, r, a, b, v, lw = 2) { c.beginPath(); c.arc(x, y, r, a, b); c.strokeStyle = g(v); c.lineWidth = lw; c.stroke(); },
        grad(x, y, w, h, a, b, side) { const gr = side ? c.createLinearGradient(x, 0, x + w, 0) : c.createLinearGradient(0, y, 0, y + h); gr.addColorStop(0, g(a)); gr.addColorStop(1, g(b)); c.fillStyle = gr; c.fillRect(x, y, w, h); },
        /** light added over what is there: a pool of it */
        glow(x, y, r, a = 0.6, ry = r) { c.save(); c.globalCompositeOperation = 'lighter'; c.translate(x, y); c.scale(1, ry / r); const gr = c.createRadialGradient(0, 0, 0, 0, 0, r); gr.addColorStop(0, `rgba(255,255,255,${a})`); gr.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = gr; c.fillRect(-r, -r, r * 2, r * 2); c.restore(); },
        dark(x, y, r, a = 0.6) { const gr = c.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, `rgba(0,0,0,${a})`); gr.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = gr; c.fillRect(x - r, y - r, r * 2, r * 2); },
        beam(x, y, a, spread, len, v) { c.save(); c.globalCompositeOperation = 'lighter'; const gr = c.createRadialGradient(x, y, 0, x, y, len); gr.addColorStop(0, `rgba(255,255,255,${v})`); gr.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = gr; c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(a - spread) * len, y + Math.sin(a - spread) * len); c.lineTo(x + Math.cos(a + spread) * len, y + Math.sin(a + spread) * len); c.fill(); c.restore(); },
        T(s, x, y, size = 16, v = 1, align = 'center') { c.fillStyle = g(v); c.font = `bold ${size}px "VT323", monospace`; c.textAlign = align; c.textBaseline = 'middle'; c.fillText(s, x, y); },

        stars(n, maxY, seed = 1) { for (let i = 0; i < n; i++) d.R(Math.floor(hash(seed + i) * W), Math.floor(hash(seed + i + 500) * maxY), hash(i + seed * 3) > 0.9 ? 3 : 1.6, 2, 1); },
        moon(x, y, r) { d.glow(x, y, r * 3.4, 0.35); d.E(x, y, r, r, 1); d.E(x - r * 0.3, y - r * 0.2, r * 0.22, r * 0.18, 0.72); d.E(x + r * 0.3, y + r * 0.35, r * 0.28, r * 0.2, 0.75); },
        ridge(y, amp, v, seed, line, step = 40) { const pts = [[-20, H]]; for (let x = -20; x <= W + step; x += step) pts.push([x, y - amp * hash(seed + x * 0.37)]); pts.push([W + 20, H]); d.P(pts, v, line); return pts; },
        hills(y, amp, v, seed) { const pts = [[0, H]]; for (let x = 0; x <= W; x += 12) pts.push([x, y - amp * (0.5 + 0.5 * Math.sin(x * 0.011 + seed)) - amp * 0.3 * Math.sin(x * 0.027 + seed * 2)]); pts.push([W, H]); d.P(pts, v); },
        pine(x, y, h, v = 0, line) { const w = h * 0.24; const p = [[x, y - h]]; for (let i = 1; i <= 4; i++) { p.push([x + w * i / 4, y - h + h * 0.86 * i / 4]); if (i < 4) p.push([x + w * i / 4 * 0.55, y - h + h * 0.86 * i / 4 - h * 0.02]); } const m = p.slice(1).map(([a, b]) => [2 * x - a, b]).reverse(); d.R(x - h * 0.02, y - h * 0.16, h * 0.04, h * 0.16, v); d.P([...p, ...m], v, line); },
        pines(y, h, v, seed, n = 26, line) { for (let i = 0; i < n; i++) d.pine((i + hash(seed + i)) * (W + 40) / n - 20, y + hash(seed + i * 2) * 6, h * (0.6 + 0.5 * hash(seed + i * 3)), v, line); },
        oak(x, y, s, v = 0.12) { d.P([[x - s * 0.07, y], [x - s * 0.04, y - s * 0.5], [x + s * 0.04, y - s * 0.5], [x + s * 0.08, y]], v); for (let i = 0; i < 9; i++) d.E(x + (hash(i + x) - 0.5) * s * 0.75, y - s * 0.72 + (hash(i + x + 9) - 0.5) * s * 0.42, s * 0.22, s * 0.17, v + hash(i) * 0.14); },
        sea(y, t, v = 0.12, n = 60) { d.grad(0, y, W, H - y, v + 0.16, v * 0.4); for (let i = 0; i < n; i++) { const yy = y + 4 + (hash(i) ** 1.6) * (H - y), k = (yy - y) / (H - y), x = (hash(i + 50) * W + Math.sin(t * 0.7 + i) * 12 * (0.3 + k)) % W; d.R(x, yy, 14 + 46 * k, 2, 0.45 + 0.4 * hash(i + 9)); } },
        rain(t, n = 90, v = 0.8) { for (let i = 0; i < n; i++) { const x = (hash(i) * W * 1.2 - t * 60) % W, y = (hash(i + 77) * H + t * 340 * (0.8 + hash(i + 3) * 0.4)) % H; d.L([[x < 0 ? x + W : x, y], [(x < 0 ? x + W : x) - 4, y + 13]], v, 1.4); } },
        fog(y, h, t, v = 0.3) { for (let i = 0; i < 9; i++) d.glow((i * 97 + t * 9) % (W + 200) - 100, y + hash(i) * h, 120, v * (0.5 + hash(i + 4) * 0.5), 26); },

        /** a plain room seen square on: back wall, floor, ceiling, side walls */
        box({ wall = 0.24, floor = 0.1, ceil = 0.05, side = 0.15, x = 120, y = 34, w = 480, h = 150, boards } = {}) {
            d.clear(0); d.P([[0, -30], [x, y], [x + w, y], [W, -30]], ceil); d.P([[0, -30], [x, y], [x, y + h], [0, H + 20]], side); d.P([[W, -30], [x + w, y], [x + w, y + h], [W, H + 20]], side * 0.8); d.R(x, y, w, h, wall); d.P([[0, H + 20], [x, y + h], [x + w, y + h], [W, H + 20]], floor);
            if (boards) for (let i = 0; i <= 12; i++) d.L([[x + w * i / 12, y + h], [W * i / 12 + (i - 6) * 12, H + 20]], floor + 0.18, 1.4);
            d.L([[x, y], [x + w, y], [x + w, y + h], [x, y + h], [x, y]], 0.85, 1.6); d.L([[0, -30], [x, y]], 0.6, 1.6); d.L([[W, -30], [x + w, y]], 0.6, 1.6); d.L([[0, H + 20], [x, y + h]], 0.7, 1.6); d.L([[W, H + 20], [x + w, y + h]], 0.7, 1.6);
        },
        win(x, y, w, h, v = 0.02, bars = 2) { d.R(x, y, w, h, v, 1); for (let i = 1; i < bars; i++) d.L([[x + w * i / bars, y], [x + w * i / bars, y + h]], 1); d.L([[x, y + h / 2], [x + w, y + h / 2]], 1); d.R(x - 5, y + h, w + 10, 5, 0.7); },
        door(x, y, w, h, v = 0.3, line = 0.95) { d.R(x, y, w, h, v, line); d.R(x + w * 0.16, y + h * 0.08, w * 0.68, h * 0.36, v * 0.6, line * 0.7); d.R(x + w * 0.16, y + h * 0.54, w * 0.68, h * 0.36, v * 0.6, line * 0.7); d.E(x + w * 0.86, y + h * 0.52, 2.6, 2.6, 1); },
        shelf(x, y, w, h, rows, seed = 1, kind = 'books') { d.R(x, y, w, h, 0.06, 0.9); for (let r = 0; r < rows; r++) { const yy = y + h * (r + 1) / rows, rh = h / rows; d.L([[x, yy], [x + w, yy]], 0.9); let xx = x + 3, i = 0; while (xx < x + w - 8) { const q = hash(seed + r * 31 + i++), bw = kind === 'books' ? 4 + q * 7 : 10 + q * 12, bh = rh * (0.5 + 0.36 * hash(seed + i * 7 + r)); if (q > 0.1) { if (kind === 'books') d.R(xx, yy - bh, bw - 1, bh - 1, 0.15 + hash(i + r * 9 + seed) * 0.7); else { d.R(xx, yy - bh, bw - 3, bh - 1, 0.12 + q * 0.4, 0.8); } } xx += bw; } } },
        table(x, y, w, dep, v = 0.35, leg = 60) { d.R(x + 8, y + dep, 7, leg, v * 0.7, 0.8); d.R(x + w - 15, y + dep, 7, leg, v * 0.7, 0.8); d.P([[x + 14, y], [x + w - 14, y], [x + w, y + dep], [x, y + dep]], v, 1); d.R(x, y + dep, w, 6, v * 0.6, 1); },
        lampOn(x, y, s = 1, a = 0.5) { d.L([[x, y], [x, y - 24 * s]], 1, 3); d.E(x, y, 11 * s, 4 * s, 0.5, 1); d.P([[x - 9 * s, y - 40 * s], [x + 9 * s, y - 40 * s], [x + 16 * s, y - 22 * s], [x - 16 * s, y - 22 * s]], 1, 1); d.glow(x, y - 28 * s, 120 * s, a); },
        frame(x, y, w, h, v = 0.3) { d.R(x, y, w, h, v, 1); d.R(x + 4, y + 4, w - 8, h - 8, v, 0.6); },
        /** a standing figure, feet at x,y */
        man(x, y, h, { v = 0.05, line = 0.9, hair = 0, coat, tie, skirt, face = 0.8, hairLong, arm = 0, white } = {}) {
            const u = h / 8, body = white ? 0.95 : v;
            d.P([[x - u * 0.75, y - u * 3.6], [x - u * 0.6, y], [x - u * 0.1, y], [x, y - u * 3], [x + u * 0.1, y], [x + u * 0.6, y], [x + u * 0.75, y - u * 3.6]], skirt ? body : v * 0.8, line, 1.6);
            d.P([[x - u * 1.05, y - u * 6.3], [x + u * 1.05, y - u * 6.3], [x + u * (coat ? 1.2 : 0.8), y - u * (coat ? 2.2 : 3.5)], [x - u * (coat ? 1.2 : 0.8), y - u * (coat ? 2.2 : 3.5)]], body, line, 1.6);
            d.P([[x - u * 1.05, y - u * 6.3], [x - u * 1.45, y - u * 3.7], [x - u * 1.05, y - u * 3.6], [x - u * 0.7, y - u * 5.6]], body, line, 1.6);
            if (arm) d.P([[x + u * 1.05, y - u * 6.3], [x + u * (1.2 + arm * 1.4), y - u * (5 + arm)], [x + u * (1.1 + arm * 1.4), y - u * (4.5 + arm)], [x + u * 0.7, y - u * 5.4]], body, line, 1.6);
            else d.P([[x + u * 1.05, y - u * 6.3], [x + u * 1.45, y - u * 3.7], [x + u * 1.05, y - u * 3.6], [x + u * 0.7, y - u * 5.6]], body, line, 1.6);
            if (tie) { d.P([[x - u * 0.4, y - u * 6.3], [x + u * 0.4, y - u * 6.3], [x, y - u * 5]], 1); d.P([[x, y - u * 6.2], [x + u * 0.16, y - u * 4.6], [x, y - u * 4.3], [x - u * 0.16, y - u * 4.6]], 0, 0, 1); }
            if (hairLong) d.E(x, y - u * 6.75, u * 0.85, u * 1.2, hair, line, 1.6);
            d.E(x, y - u * 7.1, u * 0.6, u * 0.78, face, line, 1.6); d.c.save(); d.c.beginPath(); d.c.ellipse(x, y - u * 7.1, u * 0.66, u * 0.84, 0, 0, 7); d.c.clip(); d.R(x - u, y - u * 8.1, u * 2, u * 0.8, hair); d.c.restore();
        },
        car(x, y, s, { v = 0.04, suv, truck, lights, back, line = 0.9 } = {}) {        // side view, wheels on y, facing right
            const hh = suv ? 1.25 : 1; const X = (a) => x + a * s, Y = (b) => y - b * s * hh;
            if (truck) d.P([[X(0), Y(0.18)], [X(0), Y(0.58)], [X(1.25), Y(0.58)], [X(1.3), Y(1)], [X(1.95), Y(1)], [X(2.25), Y(0.6)], [X(2.85), Y(0.54)], [X(2.9), Y(0.18)]], v, line);
            else d.P([[X(0), Y(0.18)], [X(0.02), Y(0.55)], [X(0.35), Y(0.62)], [X(0.65), Y(1)], [X(suv ? 2 : 1.75), Y(1)], [X(2.15), Y(0.6)], [X(2.8), Y(0.5)], [X(2.85), Y(0.18)]], v, line);
            if (truck) d.P([[X(1.4), Y(0.62)], [X(1.42), Y(0.92)], [X(1.9), Y(0.92)], [X(2.12), Y(0.62)]], 0.45, line); else d.P([[X(0.5), Y(0.62)], [X(0.72), Y(0.92)], [X(suv ? 1.94 : 1.7), Y(0.92)], [X(2.02), Y(0.62)]], 0.45, line);
            for (const w of [0.6, 2.25]) { d.E(X(w), y - 0.14 * s, 0.26 * s, 0.26 * s, 0, line); d.E(X(w), y - 0.14 * s, 0.1 * s, 0.1 * s, 0.7); }
            if (lights) { d.E(X(2.78), Y(0.4), 0.09 * s, 0.09 * s, 1); d.beam(X(2.8), Y(0.4), 0.05, 0.16, 3.4 * s, 0.75); } if (back) d.R(X(0), Y(0.48), 0.1 * s, 0.1 * s, 1);
        },
        house(x, y, w, h, { v = 0.12, roof = 0.05, lit = [], door = true, line = 0.9 } = {}) { d.R(x, y - h, w, h, v, line); d.P([[x - w * 0.09, y - h], [x + w / 2, y - h - w * 0.36], [x + w * 1.09, y - h]], roof, line); if (door) d.R(x + w * 0.42, y - h * 0.46, w * 0.16, h * 0.46, v * 0.4, line); for (const k of [0, 1]) { const on = lit.includes(k); d.R(x + w * (k ? 0.68 : 0.13), y - h * 0.68, w * 0.19, h * 0.3, on ? 1 : 0.02, line); d.L([[x + w * (k ? 0.775 : 0.225), y - h * 0.68], [x + w * (k ? 0.775 : 0.225), y - h * 0.38]], on ? 0 : line, 1.4); if (on) d.glow(x + w * (k ? 0.775 : 0.225), y - h * 0.53, w * 0.45, 0.3); } },
        lighthouse(x, y, s, t, on = true) {
            d.P([[x - s * 0.15, y], [x - s * 0.09, y - s], [x + s * 0.09, y - s], [x + s * 0.15, y]], 0.85, 1); for (let i = 0; i < 2; i++) { const a = 0.2 + i * 0.36, b = a + 0.18, w = (k) => s * (0.15 - 0.06 * k); d.P([[x - w(a), y - s * a], [x - w(b), y - s * b], [x + w(b), y - s * b], [x + w(a), y - s * a]], 0.15, 1); }
            d.R(x - s * 0.12, y - s * 1.04, s * 0.24, s * 0.05, 0.1, 1); d.R(x - s * 0.075, y - s * 1.2, s * 0.15, s * 0.16, 1, 1); d.P([[x - s * 0.1, y - s * 1.2], [x, y - s * 1.33], [x + s * 0.1, y - s * 1.2]], 0.1, 1);
            if (on) { const a = t * 0.55, k = Math.cos(a), len = 520 * Math.abs(k) + 60; d.beam(x, y - s * 1.12, k > 0 ? -0.04 : Math.PI + 0.04, 0.05 + 0.1 * (1 - Math.abs(k)), len, 0.85); d.glow(x, y - s * 1.12, s * 0.7, 0.55); }
        },
        cliff(x0, x1, top, v = 0.2, seed = 3, dir = 1) { const pts = [[x0, d.H], [x0, top]]; const far = dir > 0 ? x1 : x0; if (dir > 0) { pts.push([x1 - 20, top + 4]); for (let i = 0; i < 9; i++) pts.push([far - 20 + hash(seed + i) * 26 + i * 5, top + 10 + i * (H - top) / 8]); } d.P(pts, v, 0.95); for (let i = 0; i < 26; i++) { const x = x0 + hash(i + seed) * (x1 - x0 - 24), y = top + 12 + hash(i + seed + 40) * (H - top); d.L([[x, y], [x + 6 + hash(i) * 12, y + 14 + hash(i + 2) * 18]], v + 0.35, 1.4); } },
        monitor(x, y, w, h, t, kind = 0) { d.R(x, y, w, h, 0.02, 1); d.R(x + w * 0.4, y + h, w * 0.2, 6, 0.4, 0.8); if (kind === 0) for (let i = 0; i < 5; i++) d.R(x + 4, y + 5 + i * (h - 8) / 5, (w - 10) * (0.3 + 0.6 * hash(i + Math.floor(t * 0.6) + x)), 2, 0.9); else if (kind === 1) { const p = []; for (let i = 0; i <= 14; i++) p.push([x + 3 + (w - 6) * i / 14, y + h / 2 + Math.sin(i * 1.1 + t * 3) * h * 0.28 * (hash(i + x) * 0.8 + 0.2)]); d.L(p, 1, 1.6); } else d.pines(y + h - 3, h * 0.5, 0.5, x, 1); },
        flip(x, y, s, open = true, lit = 1) { d.P([[x - 11 * s, y], [x + 11 * s, y], [x + 13 * s, y + 13 * s], [x - 13 * s, y + 13 * s]], 0.25, 1); for (let i = 0; i < 9; i++) d.R(x - 7 * s + (i % 3) * 5.4 * s, y + 2.5 * s + Math.floor(i / 3) * 3.4 * s, 3.4 * s, 2 * s, 0.9); if (open) { d.R(x - 11 * s, y - 21 * s, 22 * s, 20 * s, 0.2, 1); d.R(x - 8 * s, y - 18 * s, 16 * s, 14 * s, lit ? 1 : 0.05, 0.8); if (lit) d.glow(x, y - 11 * s, 90 * s ** 0.6, 0.5 * lit); } },
        crate(x, y, w, h) { d.R(x, y - h, w, h, 0.28, 1); d.L([[x, y - h], [x + w, y]], 0.8, 1.6); d.L([[x + w, y - h], [x, y]], 0.8, 1.6); },
        fire(x, y, s, t) { for (let i = 0; i < 7; i++) { const a = hash(i) * 0.6 + 0.6, sw = Math.sin(t * 6 + i * 2) * 3; d.P([[x + (i - 3) * 6 * s - 6 * s, y], [x + (i - 3) * 5 * s + sw, y - 34 * s * a * (1 - Math.abs(i - 3) * 0.16)], [x + (i - 3) * 6 * s + 6 * s, y]], i % 2 ? 1 : 0.6); } d.glow(x, y - 12 * s, 110 * s, 0.45 + 0.05 * Math.sin(t * 7)); },
        candle(x, y, t) { d.R(x - 3, y - 16, 6, 16, 0.85, 1); d.E(x, y - 22 + Math.sin(t * 5) * 0.6, 2.4, 5, 1); d.glow(x, y - 22, 46, 0.4); },
        rune(x, y, s, i, v = 1) { const f = [[[0, -1], [0, 1]], [[-0.6, -0.4], [0, -1], [0.6, -0.4]], [[-0.6, 0.3], [0.6, 0.3]], [[-0.6, -1], [0.6, 1]], [[0.6, -1], [-0.6, 1]], [[-0.6, 0.9], [0, 0.2], [0.6, 0.9]]]; for (let k = 0; k < 6; k++) if (k === 0 || hash(i * 7 + k) > 0.5) d.L(f[k].map(([a, b]) => [x + a * s, y + b * s]), v, 2); },
    };
    return d;
}

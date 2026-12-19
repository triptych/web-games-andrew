// The two lab residents, painted in code: Doctor Mortimer Fizzlebottom (goggles, an explosion of
// white hair, a magnificent mustache) and his student Ivy (twin buns, round glasses, a lab coat three
// sizes too big). Moods: happy, think, shock, sad. Baked per size and mood.

import { seeded, strHash, paintBlob, ellipsePts, eye, rgba, blobPath, mix } from './paint.js';
import { artFace, faceListed } from './art.js';

const cache = new Map();
const INK = '#1e1030';

/** A canvas w×h holding the portrait (head and shoulders, facing slightly right). */
export function portrait(who, mood, w, h) {
    const key = `${who}/${mood}/${w}x${h}`;
    let c = cache.get(key);
    if (c) return c;
    c = document.createElement('canvas');
    c.width = w; c.height = h;
    const g = c.getContext('2d');
    const img = artFace(who, mood);
    if (img) {
        const k = Math.max(w / img.naturalWidth, h / img.naturalHeight);
        g.drawImage(img, (w - img.naturalWidth * k) / 2, (h - img.naturalHeight * k) / 2, img.naturalWidth * k, img.naturalHeight * k);
    } else {
        g.scale(w, h);
        (who === 'doc' ? doc : ivy)(g, mood, seeded(strHash(who + mood)));
    }
    if (img || !faceListed(who, mood)) cache.set(key, c);
    return c;
}

export function clearPortraits() { cache.clear(); }

function mouth(g, mood, x, y, s) {
    g.strokeStyle = INK; g.lineWidth = s * 0.12; g.lineCap = 'round';
    g.fillStyle = '#5a1a2a';
    if (mood === 'happy') {
        g.beginPath(); g.moveTo(x - s, y); g.quadraticCurveTo(x, y + s * 1.3, x + s, y); g.closePath(); g.fill(); g.stroke();
        g.fillStyle = '#ff8aa0'; g.beginPath(); g.ellipse(x, y + s * 0.55, s * 0.4, s * 0.2, 0, 0, Math.PI * 2); g.fill();
    } else if (mood === 'shock') {
        g.beginPath(); g.ellipse(x, y + s * 0.3, s * 0.45, s * 0.6, 0, 0, Math.PI * 2); g.fill(); g.stroke();
    } else if (mood === 'sad') {
        g.beginPath(); g.moveTo(x - s * 0.7, y + s * 0.5); g.quadraticCurveTo(x, y - s * 0.2, x + s * 0.7, y + s * 0.5); g.stroke();
    } else {   // think
        g.beginPath(); g.moveTo(x - s * 0.6, y + s * 0.2); g.quadraticCurveTo(x + s * 0.1, y + s * 0.4, x + s * 0.6, y); g.stroke();
    }
}

function doc(g, mood, rnd) {
    // background glow
    const bg = g.createRadialGradient(0.5, 0.45, 0.05, 0.5, 0.5, 0.7);
    bg.addColorStop(0, '#6a4a9a'); bg.addColorStop(1, '#251536');
    g.fillStyle = bg; g.fillRect(0, 0, 1, 1);
    // lab coat
    paintBlob(g, [[0.08, 1.05], [0.16, 0.8], [0.34, 0.7], [0.66, 0.7], [0.84, 0.8], [0.92, 1.05]], { base: '#f2f0ea', shade: '#a8a4b8', light: '#ffffff' }, rnd, { dabs: 80, line: 0.01 });
    paintBlob(g, [[0.42, 0.72], [0.5, 0.95], [0.58, 0.72]], { base: '#3cc4c0', shade: '#1d7a8a', light: '#9ff5e8' }, rnd, { dabs: 10, line: 0.006 });   // bow tie... sort of
    g.fillStyle = '#e04c6a'; g.beginPath(); g.moveTo(0.5, 0.74); g.lineTo(0.43, 0.7); g.lineTo(0.43, 0.79); g.closePath(); g.moveTo(0.5, 0.74); g.lineTo(0.57, 0.7); g.lineTo(0.57, 0.79); g.closePath(); g.fill();
    // hair: a white explosion
    const hair = ellipsePts(0.5, 0.3, 0.38, 0.25, 34, (a, i) => (i % 2 ? 1.18 : 0.88) + (rnd() - 0.5) * 0.08);
    paintBlob(g, hair, { base: '#eef2ff', shade: '#9aa4c4', light: '#ffffff' }, rnd, { dabs: 120, line: 0.008 });
    // face
    paintBlob(g, ellipsePts(0.5, 0.46, 0.2, 0.24, 22), { base: '#f4c7a0', shade: '#c48a68', light: '#ffe6cf' }, rnd, { dabs: 80, line: 0.008 });
    // ears
    for (const sx of [-1, 1]) paintBlob(g, ellipsePts(0.5 + sx * 0.2, 0.47, 0.04, 0.06, 10), { base: '#f0b994', shade: '#c48a68', light: '#ffe6cf' }, rnd, { dabs: 6, line: 0.006 });
    // goggles pushed up on the forehead
    g.fillStyle = '#5a3420'; g.fillRect(0.28, 0.3, 0.44, 0.04);
    for (const x of [0.41, 0.59]) {
        g.fillStyle = '#8a6a3a'; g.beginPath(); g.arc(x, 0.31, 0.065, 0, Math.PI * 2); g.fill();
        const lg = g.createRadialGradient(x - 0.015, 0.3, 0, x, 0.31, 0.05);
        lg.addColorStop(0, '#d8fff0'); lg.addColorStop(1, '#3cc4c0');
        g.fillStyle = lg; g.beginPath(); g.arc(x, 0.31, 0.048, 0, Math.PI * 2); g.fill();
        g.strokeStyle = INK; g.lineWidth = 0.008; g.stroke();
    }
    // eyes: one bigger than the other, he's mad after all
    const look = mood === 'think' ? [0.6, -0.6] : [0.3, 0.1];
    eye(g, 0.43, 0.44, mood === 'shock' ? 0.045 : 0.036, { look });
    eye(g, 0.57, 0.435, mood === 'shock' ? 0.055 : 0.044, { look });
    g.strokeStyle = '#eef2ff'; g.lineWidth = 0.018; g.lineCap = 'round';
    const by = mood === 'sad' ? 0.01 : mood === 'shock' ? -0.025 : 0;
    g.beginPath(); g.moveTo(0.38, 0.395 + by); g.lineTo(0.47, 0.385 - by); g.moveTo(0.53, 0.38 - by); g.lineTo(0.63, 0.39 + by); g.stroke();
    // nose
    paintBlob(g, ellipsePts(0.51, 0.5, 0.035, 0.03, 10), { base: '#f0a888', shade: '#c47a5a', light: '#ffd8c0' }, rnd, { dabs: 6, line: 0.005 });
    mouth(g, mood, 0.5, 0.585, 0.045);
    // the magnificent mustache
    g.fillStyle = '#eef2ff'; g.strokeStyle = '#8a94b4'; g.lineWidth = 0.006;
    for (const sx of [-1, 1]) {
        g.beginPath(); g.moveTo(0.5, 0.545);
        g.bezierCurveTo(0.5 + sx * 0.06, 0.52, 0.5 + sx * 0.12, 0.56, 0.5 + sx * 0.16, 0.52);
        g.bezierCurveTo(0.5 + sx * 0.17, 0.5, 0.5 + sx * 0.19, 0.53, 0.5 + sx * 0.17, 0.56);
        g.bezierCurveTo(0.5 + sx * 0.12, 0.6, 0.5 + sx * 0.05, 0.58, 0.5, 0.565);
        g.fill(); g.stroke();
    }
    if (mood === 'happy') { g.fillStyle = rgba('#ff7a9a', 0.35); for (const x of [0.36, 0.64]) { g.beginPath(); g.ellipse(x, 0.53, 0.035, 0.02, 0, 0, Math.PI * 2); g.fill(); } }
    if (mood === 'shock') sparks(g, rnd, 0.82, 0.18);
}

function ivy(g, mood, rnd) {
    const bg = g.createRadialGradient(0.5, 0.45, 0.05, 0.5, 0.5, 0.7);
    bg.addColorStop(0, '#3e8a7a'); bg.addColorStop(1, '#172a34');
    g.fillStyle = bg; g.fillRect(0, 0, 1, 1);
    const hairCol = { base: '#e8546e', shade: '#9a2a48', light: '#ff9ab0' };
    // twin buns behind the head
    for (const sx of [-1, 1]) paintBlob(g, ellipsePts(0.5 + sx * 0.2, 0.2, 0.1, 0.1, 18, (a, i) => (i % 2 ? 1.05 : 0.95)), hairCol, rnd, { dabs: 30, line: 0.007 });
    // a bat hair clip on one bun
    g.fillStyle = '#2a1a3a'; g.beginPath(); g.moveTo(0.7, 0.13); g.quadraticCurveTo(0.66, 0.1, 0.63, 0.13); g.quadraticCurveTo(0.67, 0.14, 0.7, 0.16); g.quadraticCurveTo(0.73, 0.14, 0.77, 0.13); g.quadraticCurveTo(0.74, 0.1, 0.7, 0.13); g.fill();
    // lab coat (too big) over a stripy jumper
    paintBlob(g, [[0.06, 1.05], [0.14, 0.82], [0.32, 0.74], [0.68, 0.74], [0.86, 0.82], [0.94, 1.05]], { base: '#f2f0ea', shade: '#a8a4b8', light: '#ffffff' }, rnd, { dabs: 80, line: 0.01 });
    g.save(); blobPath(g, [[0.38, 0.75], [0.62, 0.75], [0.58, 1.05], [0.42, 1.05]]); g.clip();
    for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? '#7a4ab0' : '#ffcc4d'; g.fillRect(0, 0.75 + i * 0.04, 1, 0.04); }
    g.restore();
    // a pencil in the pocket
    g.fillStyle = '#ffcc4d'; g.fillRect(0.72, 0.82, 0.015, 0.09); g.fillStyle = '#ff7eb6'; g.fillRect(0.72, 0.82, 0.015, 0.015);
    // neck and face
    paintBlob(g, [[0.45, 0.66], [0.55, 0.66], [0.55, 0.76], [0.45, 0.76]], { base: '#c98a62', shade: '#9a6040', light: '#e8b48a' }, rnd, { dabs: 8, line: 0.005 });
    paintBlob(g, ellipsePts(0.5, 0.46, 0.2, 0.22, 22, (a) => 1 + (Math.sin(a) > 0.5 ? -0.04 : 0)), { base: '#d89a70', shade: '#a86a48', light: '#f6c8a0' }, rnd, { dabs: 80, line: 0.008 });
    // fringe
    paintBlob(g, [[0.29, 0.42], [0.3, 0.3], [0.4, 0.23], [0.55, 0.22], [0.68, 0.27], [0.72, 0.4], [0.64, 0.33], [0.56, 0.36], [0.48, 0.31], [0.4, 0.36], [0.34, 0.33]], hairCol, rnd, { dabs: 40, line: 0.007 });
    // freckles
    g.fillStyle = 'rgba(120,60,30,0.55)';
    for (let i = 0; i < 10; i++) { g.beginPath(); g.arc(0.36 + (i % 5) * 0.025 + (i > 4 ? 0.17 : 0), 0.52 + ((i * 7) % 3) * 0.012, 0.005, 0, Math.PI * 2); g.fill(); }
    // eyes behind round glasses
    const look = mood === 'think' ? [-0.5, -0.6] : [0.2, 0.15];
    const er = mood === 'shock' ? 0.05 : 0.042;
    if (mood === 'happy') {
        g.strokeStyle = INK; g.lineWidth = 0.012; g.lineCap = 'round';
        for (const x of [0.42, 0.58]) { g.beginPath(); g.arc(x, 0.47, 0.03, Math.PI * 1.1, Math.PI * 1.9); g.stroke(); }
    } else {
        eye(g, 0.42, 0.46, er, { look, pupil: '#2a5a3a' });
        eye(g, 0.58, 0.46, er, { look, pupil: '#2a5a3a' });
    }
    g.strokeStyle = '#4a2a5a'; g.lineWidth = 0.01;
    for (const x of [0.42, 0.58]) { g.beginPath(); g.arc(x, 0.46, 0.065, 0, Math.PI * 2); g.stroke(); g.fillStyle = 'rgba(200,240,255,0.15)'; g.fill(); }
    g.beginPath(); g.moveTo(0.485, 0.46); g.quadraticCurveTo(0.5, 0.45, 0.515, 0.46); g.stroke();
    const by = mood === 'sad' ? 0.012 : mood === 'shock' ? -0.02 : 0;
    g.strokeStyle = '#9a2a48'; g.lineWidth = 0.012; g.lineCap = 'round';
    g.beginPath(); g.moveTo(0.37, 0.375 + by); g.lineTo(0.46, 0.37 - by); g.moveTo(0.54, 0.37 - by); g.lineTo(0.63, 0.375 + by); g.stroke();
    g.fillStyle = rgba('#ff6a8a', 0.4);
    for (const x of [0.35, 0.65]) { g.beginPath(); g.ellipse(x, 0.54, 0.04, 0.022, 0, 0, Math.PI * 2); g.fill(); }
    mouth(g, mood, 0.5, 0.58, 0.04);
    if (mood === 'think') { g.fillStyle = '#fff'; g.font = 'bold 0.12px sans-serif'; g.fillText('?', 0.78, 0.24); }
    if (mood === 'shock') sparks(g, rnd, 0.8, 0.2);
    if (mood === 'sad') { g.fillStyle = 'rgba(150,220,255,0.85)'; g.beginPath(); g.ellipse(0.62, 0.53, 0.012, 0.022, 0, 0, Math.PI * 2); g.fill(); }
}

function sparks(g, rnd, x, y) {
    g.strokeStyle = '#ffe36b'; g.lineWidth = 0.012; g.lineCap = 'round';
    for (let i = 0; i < 5; i++) {
        const a = -Math.PI / 2 + (i - 2) * 0.5;
        g.beginPath(); g.moveTo(x + Math.cos(a) * 0.04, y + Math.sin(a) * 0.04); g.lineTo(x + Math.cos(a) * 0.09, y + Math.sin(a) * 0.09); g.stroke();
    }
}

export const WHO = { doc: 'Dr. Fizzlebottom', ivy: 'Ivy' };
export { mix };

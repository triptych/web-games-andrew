// The icons (ElevenLabs watercolours, assets/icons/<id>.webp) and the drawing of an art piece onto a 2D canvas.
// Shared by the workbench (ui) and the pieces hung on the workshop wall (view), so what you make is what hangs.
// If an icon has not loaded (or failed), a soft coloured blob in the find's colour stands in for it.

import { FIND_BY_ID, CREATURE_BY_ID } from './sim/data/finds.js';
import { makeRng } from './rng.js';

const imgs = {};
const waiting = new Set();

/** The icon <img> for an id (starts loading it on first ask). onLoad is called once it arrives. */
export function icon(id, onLoad) {
    let im = imgs[id];
    if (!im) {
        im = imgs[id] = new Image();
        im.decoding = 'async';
        im.src = `assets/icons/${id}.webp`;
    }
    if (onLoad && !im.complete) {
        const key = id + '|' + waiting.size;
        waiting.add(key);
        im.addEventListener('load', () => { waiting.delete(key); onLoad(); }, { once: true });
    }
    return im;
}
export const iconURL = (id) => `assets/icons/${id}.webp`;
export const ready = (im) => im && im.complete && im.naturalWidth > 0;
export const colorOf = (id) => (FIND_BY_ID[id] || CREATURE_BY_ID[id] || {}).color || '#c9b28a';

/** The board a piece is made on. */
export function drawBase(g, base, w, h, seed = 1) {
    const r = makeRng(seed * 31 + 7);
    g.save();
    if (base === 'wreath') {
        // a ring of rope on a pale linen ground
        g.fillStyle = '#ece4d3';
        g.fillRect(0, 0, w, h);
        const R = Math.min(w, h) * 0.36;
        g.lineCap = 'round';
        for (let k = 0; k < 3; k++) {
            g.strokeStyle = ['#b9905a', '#d0aa72', '#9c7444'][k];
            g.lineWidth = R * 0.13;
            g.setLineDash([R * 0.12, R * 0.06]);
            g.lineDashOffset = k * R * 0.06;
            g.beginPath(); g.arc(w / 2, h / 2, R + (k - 1) * R * 0.05, 0, Math.PI * 2); g.stroke();
        }
        g.setLineDash([]);
    } else {
        const C = { plank: ['#d7b98c', '#c8a676', '#a9865a'], drift: ['#bdb5a6', '#a8a091', '#8c8476'], slate: ['#4c5157', '#5a6067', '#3b3f44'] }[base] || ['#d7b98c', '#c8a676', '#a9865a'];
        g.fillStyle = C[0];
        if (base === 'drift') {
            // an irregular, sea-worn board
            g.beginPath();
            g.moveTo(w * 0.03, h * 0.12);
            for (let i = 0; i <= 10; i++) g.lineTo((w * i) / 10, h * (0.06 + r() * 0.06));
            for (let i = 10; i >= 0; i--) g.lineTo((w * i) / 10, h * (0.88 + r() * 0.07));
            g.closePath();
            g.fill();
            g.clip();
        } else g.fillRect(0, 0, w, h);
        g.strokeStyle = C[2];
        g.globalAlpha = base === 'slate' ? 0.35 : 0.45;
        for (let i = 0; i < 22; i++) {
            const y = r() * h;
            g.lineWidth = 0.6 + r() * 1.6;
            g.beginPath(); g.moveTo(0, y);
            g.bezierCurveTo(w * 0.3, y + (r() - 0.5) * 12, w * 0.7, y + (r() - 0.5) * 12, w, y + (r() - 0.5) * 8);
            g.stroke();
        }
        if (base === 'plank') {
            g.globalAlpha = 0.5;
            g.fillStyle = C[2];
            g.beginPath(); g.ellipse(w * (0.2 + r() * 0.6), h * (0.3 + r() * 0.4), 10, 6, 0.2, 0, Math.PI * 2); g.fill();
        }
        g.globalAlpha = 1;
    }
    g.restore();
}

/**
 * Draw a piece: { base, parts: [{ id, x, y, r, s }] } on a canvas context of size w×h.
 * A part's size is its scale times a fraction of the board; its icon is drawn with a soft shadow.
 */
export function drawPiece(g, piece, w, h, onLoad) {
    g.clearRect(0, 0, w, h);
    drawBase(g, piece.base, w, h, piece.n || 1);
    const unit = Math.min(w, h) * 0.2;
    for (const q of piece.parts) {
        const im = icon(q.id, onLoad);
        const big = (FIND_BY_ID[q.id]?.kind === 'flotsam' ? 1.35 : 1) * q.s * unit;
        g.save();
        g.translate(q.x * w, q.y * h);
        g.rotate(q.r);
        g.shadowColor = 'rgba(40, 28, 10, 0.35)';
        g.shadowBlur = big * 0.12;
        g.shadowOffsetY = big * 0.05;
        if (ready(im)) g.drawImage(im, -big / 2, -big / 2, big, big);
        else {
            g.fillStyle = colorOf(q.id);
            g.beginPath(); g.ellipse(0, 0, big * 0.32, big * 0.24, 0, 0, Math.PI * 2); g.fill();
        }
        g.restore();
    }
}

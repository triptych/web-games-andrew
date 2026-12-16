// Walt's pencil map of the valley: the river and the reservoir, the peaks, the roads, the houses, the bearing lines
// and your pin. North is up; one world unit is a kilometre. Reads G; taps come back through toWorld().

import { MAP } from '../config.js';
import { fit, PENCIL_FONT } from './fit.js';

export class MapView {
    constructor(canvas) {
        this.canvas = canvas;
        this.paper = null;
    }

    geom() {
        const w = this.canvas.clientWidth, h = this.canvas.clientHeight;
        const s = Math.min(w, h - 18) / (MAP.size * 2 + 2);
        return { w, h, s, ox: w / 2, oy: (h - 18) / 2 + 2 };
    }
    /** client px → map km (north up) */
    toWorld(clientX, clientY) {
        const r = this.canvas.getBoundingClientRect(), g = this.geom();
        return { x: (clientX - r.left - g.ox) / g.s, y: -(clientY - r.top - g.oy) / g.s };
    }
    /** map km → client px (the browser test taps through this) */
    toClient(x, y) {
        const r = this.canvas.getBoundingClientRect(), g = this.geom();
        return { x: r.left + g.ox + x * g.s, y: r.top + g.oy - y * g.s };
    }

    frame(G, dt, time) {
        const f = fit(this.canvas);
        if (!f) return;
        const { ctx, w, h } = f;
        const g = this.geom();
        const P = (p) => [g.ox + p.x * g.s, g.oy - p.y * g.s];
        const M = G.map;
        // paper
        ctx.fillStyle = '#e9dfc6'; ctx.fillRect(0, 0, w, h);
        if (!this.paper) this.paper = makePaper();
        ctx.globalAlpha = 0.35; ctx.drawImage(this.paper, 0, 0, w, h); ctx.globalAlpha = 1;
        ctx.lineCap = 'round'; ctx.lineJoin = 'round';
        const pencil = 'rgba(58, 53, 45, 0.85)';

        // grid squares, 10 km
        ctx.strokeStyle = 'rgba(90, 120, 150, 0.15)'; ctx.lineWidth = 1;
        for (let k = -MAP.size; k <= MAP.size; k += 10) {
            const [x1, y1] = P({ x: k, y: -MAP.size }), [x2, y2] = P({ x: k, y: MAP.size });
            ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
            const [a1, b1] = P({ x: -MAP.size, y: k }), [a2, b2] = P({ x: MAP.size, y: k });
            ctx.beginPath(); ctx.moveTo(a1, b1); ctx.lineTo(a2, b2); ctx.stroke();
        }
        // peaks
        ctx.strokeStyle = pencil; ctx.lineWidth = 1.2;
        for (const p of M.peaks) {
            const [x, y] = P(p), s = p.h * g.s * 0.9;
            ctx.beginPath(); ctx.moveTo(x - s, y + s * 0.5); ctx.lineTo(x, y - s * 0.7); ctx.lineTo(x + s, y + s * 0.5); ctx.stroke();
            ctx.beginPath(); ctx.moveTo(x - s * 0.25, y - s * 0.3); ctx.lineTo(x, y - s * 0.7); ctx.lineTo(x + s * 0.2, y - s * 0.35); ctx.stroke();
        }
        // river and reservoir
        ctx.strokeStyle = 'rgba(50, 100, 160, 0.75)'; ctx.lineWidth = 2;
        ctx.beginPath(); M.river.forEach((p, i) => { const [x, y] = P(p); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }); ctx.stroke();
        ctx.beginPath(); M.reservoir.forEach((p, i) => { const [x, y] = P(p); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }); ctx.closePath();
        ctx.fillStyle = 'rgba(80, 130, 190, 0.22)'; ctx.fill(); ctx.stroke();
        ctx.save(); ctx.clip();
        ctx.strokeStyle = 'rgba(50, 100, 160, 0.3)'; ctx.lineWidth = 1;
        for (let k = -60; k < 60; k += 0.8) { const [x1, y1] = P({ x: M.hp.x + k - 8, y: M.hp.y - 8 }), [x2, y2] = P({ x: M.hp.x + k + 8, y: M.hp.y + 8 }); ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke(); }
        ctx.restore();
        // roads
        ctx.strokeStyle = pencil; ctx.lineWidth = 1.3; ctx.setLineDash([5, 4]);
        for (const r of M.roads) { ctx.beginPath(); r.forEach((p, i) => { const [x, y] = P(p); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }); ctx.stroke(); }
        ctx.setLineDash([]);

        // labels and places
        const fs = Math.max(11, Math.min(15, g.s * 0.55));
        ctx.font = `${fs}px ${PENCIL_FONT}`; ctx.fillStyle = 'rgba(40, 36, 30, 0.95)'; ctx.textAlign = 'center';
        house(ctx, P(M.home), g.s * 0.9, '#3a352d'); ctx.textAlign = 'right'; ctx.fillText('Walt\'s (home)', P(M.home)[0] - 14, P(M.home)[1] + 5);
        ctx.textAlign = 'center';
        house(ctx, P(M.dale), g.s * 0.9, '#3a352d'); ctx.fillText('Dale — Sawyer', P(M.dale)[0], P(M.dale)[1] + fs * 1.6);
        const [dx, dy] = P(M.diner);
        ctx.fillRect(dx - 2, dy - 2, 4, 4); ctx.fillText('Night Owl', dx, dy + fs * 1.3);
        const [lx, ly] = P(M.lookout);
        ctx.strokeStyle = pencil; ctx.beginPath(); ctx.moveTo(lx - 5, ly + 6); ctx.lineTo(lx, ly - 8); ctx.lineTo(lx + 5, ly + 6); ctx.moveTo(lx, ly - 8); ctx.lineTo(lx + 6, ly - 6); ctx.stroke();
        ctx.fillText('Pinecrest Lookout', lx, ly - 12);
        ctx.fillStyle = 'rgba(40, 80, 130, 0.9)';
        if (!G.flags.pinned) ctx.fillText('Clearwater Res.', P(M.hp)[0], P(M.hp)[1] + g.s * 4.4 + fs * 0.5);

        // the beam, faint, from home
        const beam = (from, b, color, width, dash) => {
            const r = (b * Math.PI) / 180, L = MAP.size * 3;
            const a = P({ x: from.x - Math.sin(r) * L, y: from.y - Math.cos(r) * L }), c = P({ x: from.x + Math.sin(r) * L, y: from.y + Math.cos(r) * L });
            ctx.strokeStyle = color; ctx.lineWidth = width; ctx.setLineDash(dash || []);
            ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(c[0], c[1]); ctx.stroke(); ctx.setLineDash([]);
        };
        beam(M.home, G.dial.ant, 'rgba(160, 120, 40, 0.35)', 1, [2, 5]);
        for (const b of G.bearings) {
            const from = b.by === 'dale' ? M.dale : M.home;
            beam(from, b.b, b.by === 'dale' ? 'rgba(170, 40, 30, 0.8)' : 'rgba(30, 60, 140, 0.8)', 1.8);
            const [x, y] = P(from);
            ctx.fillStyle = b.by === 'dale' ? 'rgba(170, 40, 30, 0.95)' : 'rgba(30, 60, 140, 0.95)';
            ctx.font = `${fs * 0.9}px ${PENCIL_FONT}`;
            ctx.fillText(`${String(b.b).padStart(3, '0')}°`, x + (b.by === 'dale' ? 26 : -26), y - 10);
        }
        if (G.flags.pinned) {
            const [x, y] = P(M.hp);
            ctx.strokeStyle = 'rgba(170, 30, 20, 0.9)'; ctx.lineWidth = 2;
            ctx.beginPath(); ctx.arc(x, y, MAP.pinRadius * g.s, 0, 7); ctx.stroke();
            ctx.fillStyle = 'rgba(170, 30, 20, 0.95)'; ctx.font = `bold ${fs}px ${PENCIL_FONT}`;
            ctx.fillText('HOLLOW PINE (1959)', x, y + MAP.pinRadius * g.s + fs * 1.1);
            ctx.font = `${fs * 0.85}px ${PENCIL_FONT}`; ctx.fillStyle = 'rgba(40, 80, 130, 0.9)';
            ctx.fillText('under Clearwater Res.', x, y + MAP.pinRadius * g.s + fs * 2.2);
        }
        if (G.pin) {
            const [x, y] = P(G.pin);
            ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.beginPath(); ctx.ellipse(x + 3, y + 2, 4, 2, 0, 0, 7); ctx.fill();
            ctx.strokeStyle = '#555'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y - 12); ctx.stroke();
            ctx.fillStyle = '#d0281a'; ctx.beginPath(); ctx.arc(x, y - 14, 5, 0, 7); ctx.fill();
        }
        // compass and scale
        ctx.fillStyle = pencil; ctx.font = `bold ${fs}px ${PENCIL_FONT}`; ctx.textAlign = 'center';
        ctx.fillText('N', w - 22, 20); ctx.strokeStyle = pencil; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.moveTo(w - 22, 24); ctx.lineTo(w - 22, 46); ctx.moveTo(w - 27, 30); ctx.lineTo(w - 22, 24); ctx.lineTo(w - 17, 30); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(12, h - 26); ctx.lineTo(12 + 5 * g.s, h - 26); ctx.stroke();
        ctx.font = `${fs * 0.85}px ${PENCIL_FONT}`; ctx.textAlign = 'left'; ctx.fillText('5 km', 12, h - 30);
    }
}

function house(ctx, [x, y], s, color) {
    s = Math.max(6, Math.min(12, s));
    ctx.strokeStyle = color; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(x - s, y); ctx.lineTo(x - s, y + s); ctx.lineTo(x + s, y + s); ctx.lineTo(x + s, y); ctx.lineTo(x, y - s); ctx.closePath(); ctx.stroke();
}

function makePaper() {
    const c = document.createElement('canvas');
    c.width = 256; c.height = 256;
    const x = c.getContext('2d');
    for (let i = 0; i < 2600; i++) {
        x.fillStyle = `rgba(${120 + Math.random() * 60}, ${100 + Math.random() * 50}, 60, ${Math.random() * 0.12})`;
        x.fillRect(Math.random() * 256, Math.random() * 256, 1 + Math.random() * 2, 1);
    }
    return c;
}

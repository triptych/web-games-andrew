// A flat canvas over the deck: damage numbers, health bars, what E does, where to go, the sight.

import { ENEMIES, ELITES } from '../sim/data/enemies.js';
import { usable, labelOf, HOLD_R } from '../sim/game.js';
import { WEAPONS, TRACKS } from '../sim/data/weapons.js';

const FONT = '"Barlow Condensed", "Arial Narrow", sans-serif';
export class Overlay {
    constructor(canvas) { this.canvas = canvas; this.c = canvas.getContext('2d'); this.n = []; this.stack = new Map(); }
    resize(w, h) { const d = Math.min(2, window.devicePixelRatio || 1); if (this.w === w && this.h === h) return; this.w = w; this.h = h; this.d = d; this.canvas.width = Math.round(w * d); this.canvas.height = Math.round(h * d); this.canvas.style.width = w + 'px'; this.canvas.style.height = h + 'px'; }
    num(x, y, text, color, size = 17, key = null) {
        // many small hits on one xeno add up into one number, or the screen is only digits
        if (key !== null) { const o = this.stack.get(key); if (o && o.t < 0.32) { o.v += text; o.text = String(o.v); o.size = Math.min(30, o.size + 0.4); o.t = Math.min(o.t, 0.08); return; } const q = { x, y, v: text, text: String(text), color, size, t: 0, dx: (Math.random() - 0.5) * 24 }; this.n.push(q); this.stack.set(key, q); return; }
        this.n.push({ x, y, text, color, size, t: 0, dx: (Math.random() - 0.5) * 16 });
    }
    onEvent(e, G, nums) {
        if (e.type === 'hit') { if (nums) this.num(e.x, e.y, e.n, e.crit ? '#ffe14a' : e.block ? '#a8b4c8' : '#ffffff', e.crit ? 26 : 16, `${Math.round(e.x)},${Math.round(e.y)}${e.crit ? 'c' : ''}`); }
        else if (e.type === 'immune') { if (!this.imm || performance.now() - this.imm > 700) { this.imm = performance.now(); const B = G.bossId && G.foes.find((f) => f.id === G.bossId); this.num(e.x, e.y, B?.shell > 0 ? 'CLOSED UP' : 'NOT THIS ONE', '#c8c0ff', 16); } }
        else if (e.type === 'heal' && e.n >= 1) this.num(e.x, e.y, `+${Math.round(e.n)}`, '#6affa8', 22);
        else if (e.type === 'hurt' && e.hull) this.num(e.x, e.y, `-${e.n}`, '#ff6a5a', 22);
        else if (e.type === 'pickup' && e.k === 'scrip') this.num(e.x, e.y, e.n, '#ffcf5a', 16, 'scrip');
        else if (e.type === 'pickup' && e.k === 'core') this.num(e.x, e.y, '+1 CORE', '#ff8ac4', 20);
    }
    clear() { this.n.length = 0; this.stack.clear(); }
    draw(dt, time, G, S, o) {
        const c = this.c; this.resize(S.w, S.h); c.setTransform(this.d, 0, 0, this.d, 0, 0); c.clearRect(0, 0, this.w, this.h); if (!o.on) return;
        c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round';
        const px = S.toScreen(G.m.x + 1, G.m.y).x - S.toScreen(G.m.x, G.m.y).x;
        for (const f of G.foes) {
            if (f.st === 'sleep' || f.hp >= f.max || f.spawnT > 0 || ENEMIES[f.k].boss || (f.k === 'stalker' && !(f.vis > 0))) { if (!((f.elite || f.alpha) && f.st !== 'sleep')) continue; }
            const p = S.toScreen(f.x, f.y, f.r * 1.6 + 0.9), w = Math.max(20, f.r * px * 1.5); if (p.x < -40 || p.x > this.w + 40) continue;
            c.fillStyle = 'rgba(6,8,14,.75)'; c.fillRect(p.x - w / 2 - 1, p.y - 3, w + 2, 5); c.fillStyle = f.elite ? '#' + ELITES[f.elite].color.toString(16).padStart(6, '0') : '#ff6a55'; c.fillRect(p.x - w / 2, p.y - 2, w * Math.max(0, f.hp / f.max), 3);
            if (f.elite || f.alpha) { c.font = `600 13px ${FONT}`; if (f.alpha) c.fillStyle = '#ffb030'; c.fillText(f.alpha ? 'ALPHA' : [f.elite, f.elite2].filter(Boolean).map((q) => ELITES[q].name.toUpperCase()).join(' + '), p.x, p.y - 10); }
        }
        for (const q of this.n) { q.t += dt; const k = q.t / 0.8, p = S.toScreen(q.x, q.y, 1.6); c.globalAlpha = Math.max(0, 1 - k * k); c.font = `700 ${q.size * (q.t < 0.09 ? 1.35 : 1)}px ${FONT}`; c.lineWidth = 4; c.strokeStyle = 'rgba(8,8,14,.85)'; c.strokeText(q.text, p.x + q.dx, p.y - k * 34); c.fillStyle = q.color; c.fillText(q.text, p.x + q.dx, p.y - k * 34); } c.globalAlpha = 1; this.n = this.n.filter((q) => q.t < 0.8);
        // the lift's pressure, over the pump
        const B = G.L.objs.find((q) => q.k === 'beacon' && q.on && !q.used); if (B) { const p = S.toScreen(B.x, B.y, 3.4), w = 120, k = B.t / B.T; c.fillStyle = 'rgba(8,10,18,.85)'; round(c, p.x - w / 2 - 3, p.y - 8, w + 6, 16, 5); c.fill(); c.fillStyle = Math.hypot(G.m.x - B.x, G.m.y - B.y) < HOLD_R ? '#7dffb0' : '#ff8a5a'; c.fillRect(p.x - w / 2, p.y - 5, w * k, 10); c.font = `700 14px ${FONT}`; c.fillStyle = '#fff'; c.fillText(`${Math.ceil(B.T - B.t)}s`, p.x, p.y + 1); }
        // names Topside
        if (G.phase === 'topside') for (const q of o.tags || []) { const p = S.toScreen(q.x, q.y, 2.5); this.tag(c, p.x, p.y, q.name, q.sub, q.color, q.mark); }
        // what is in reach
        const near = G.m.near !== null && G.L.objs.find((q) => q.id === G.m.near);
        if (near && usable(G, near) && !G.R.over) {
            const p = S.toScreen(near.x, near.y, near.k === 'gun' ? 2.5 : 2.4), label = labelOf(G, near); c.font = `600 17px ${FONT}`; const w = c.measureText(label).width + 48, x = Math.max(w / 2 + 6, Math.min(this.w - w / 2 - 6, p.x)), y = Math.max(90, p.y - (G.phase === 'topside' && near.k === 'npc' ? 34 : 0));
            c.fillStyle = 'rgba(10,13,22,.88)'; round(c, x - w / 2, y - 15, w, 30, 8); c.fill(); c.strokeStyle = '#ffb24a'; c.lineWidth = 1.5; c.stroke(); c.fillStyle = '#ffb24a'; round(c, x - w / 2 + 6, y - 10, 22, 20, 5); c.fill(); c.fillStyle = '#1a1206'; c.font = `700 15px ${FONT}`; c.fillText(o.key, x - w / 2 + 17, y + 1); c.fillStyle = '#fff4e0'; c.font = `600 17px ${FONT}`; c.textAlign = 'left'; c.fillText(label, x - w / 2 + 36, y + 1); c.textAlign = 'center';
            if (near.k === 'gun') { const g = near.g, t = ['dmg', 'rate', 'eff'].filter((k) => g[k]).map((k) => `${TRACKS[k].name} ${g[k]}`).join('  ') || WEAPONS[g.id].desc, two = G.R.guns.length > 1 ? `Swaps with ${WEAPONS[G.R.guns[G.R.gi].id].name}` : 'Goes in the second mount'; c.font = `500 14px ${FONT}`; const w2 = Math.max(c.measureText(t).width, c.measureText(two).width) + 20; const x2 = Math.max(w2 / 2 + 6, Math.min(this.w - w2 / 2 - 6, x)); c.fillStyle = 'rgba(10,13,22,.8)'; round(c, x2 - w2 / 2, y + 18, w2, 40, 6); c.fill(); c.fillStyle = '#d8e0f0'; c.fillText(t, x2, y + 30); c.fillStyle = '#ffcf8a'; c.fillText(two, x2, y + 47); }
            const h = G.m.hold; if (h && h.id === near.id) { c.strokeStyle = 'rgba(10,13,22,.8)'; c.lineWidth = 9; c.beginPath(); c.arc(x, y - 44, 19, 0, 7); c.stroke(); c.strokeStyle = '#ffb24a'; c.lineWidth = 5; c.beginPath(); c.arc(x, y - 44, 19, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * h.t / h.T); c.stroke(); }
        }
        // pointers at the edge of the screen to what matters and has been seen
        for (const q of o.marks || []) {
            const p = S.toScreen(q.x, q.y, 1), mx = 46, top = 118, bot = this.h - (o.touch ? 200 : 118); if (p.x > mx && p.x < this.w - mx && p.y > top && p.y < bot && p.z < 1) continue;
            const cx = this.w / 2, cy = this.h / 2, a = Math.atan2(p.y - cy, p.x - cx), k = Math.min((this.w / 2 - mx) / Math.abs(Math.cos(a) || 1e-4), (a > 0 ? bot - cy : cy - top) / Math.abs(Math.sin(a) || 1e-4)), x = cx + Math.cos(a) * k, y = cy + Math.sin(a) * k;
            c.save(); c.translate(x, y); c.fillStyle = 'rgba(10,13,22,.8)'; c.beginPath(); c.arc(0, 0, 15, 0, 7); c.fill(); c.strokeStyle = q.color; c.lineWidth = 2; c.stroke(); c.fillStyle = q.color; c.font = `700 15px ${FONT}`; c.fillText(q.icon, 0, 1); c.rotate(a); c.beginPath(); c.moveTo(24, 0); c.lineTo(17, -6); c.lineTo(17, 6); c.fill(); c.restore();
        }
        // the sight
        if (o.sight) { const { x, y } = o.sight, g = 7 + (G.m.fireT > 0 ? 3 : 0); c.strokeStyle = 'rgba(0,0,0,.6)'; for (const [w, s] of [[4, 'rgba(0,0,0,.55)'], [2, o.sight.hot ? '#ff7a5a' : '#ffe0a0']]) { c.lineWidth = w; c.strokeStyle = s; c.beginPath(); for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { c.moveTo(x + dx * g, y + dy * g); c.lineTo(x + dx * (g + 7), y + dy * (g + 7)); } c.stroke(); } c.fillStyle = '#fff'; c.fillRect(x - 1, y - 1, 2, 2); if (G.m.rkT > 0) { c.strokeStyle = '#ff9a5a'; c.lineWidth = 2; c.beginPath(); c.arc(x, y, 19, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (1 - Math.min(1, G.m.rkT / G.S.rkCd))); c.stroke(); } }
    }
    tag(c, x, y, name, sub, color, mark) { c.font = `700 19px ${FONT}`; c.lineWidth = 4; c.strokeStyle = 'rgba(8,8,14,.85)'; c.strokeText(name, x, y); c.fillStyle = color; c.fillText(name, x, y); c.font = `500 14px ${FONT}`; c.strokeText(sub, x, y + 17); c.fillStyle = '#e8ecf4'; c.fillText(sub, x, y + 17); if (mark) { c.fillStyle = mark === '!' ? '#ffd23a' : '#7dffb0'; c.font = `700 30px ${FONT}`; c.strokeText(mark, x, y - 26); c.fillText(mark, x, y - 26); } }
}
function round(c, x, y, w, h, r) { c.beginPath(); c.roundRect ? c.roundRect(x, y, w, h, r) : c.rect(x, y, w, h); }

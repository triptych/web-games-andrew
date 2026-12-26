// The drawing on top: where each of them means to go, health, door strength, which systems are ready, sounds and numbers.
import { ROOMS, ROOM_IDS, EDGE, EDGES, SHAFTS } from '../sim/data/ship.js';
import { SYS, KINDS } from '../sim/data/rules.js';
import { visible, unlocked, sysCost } from '../sim/core.js';
import { shaftX } from './ship.js';

export const TINT = { stow: '#d8b8ff', skit: '#ff9ab0', shade: '#8ae4ff', drool: '#d4f05a', ram: '#ffb060', queen: '#ff6a7a' };
const FONT = '600 {s}px "Barlow Condensed", "Arial Narrow", sans-serif';

export class Over {
    constructor(canvas, view) { this.c = canvas; this.x = canvas.getContext('2d'); this.view = view; this.floats = []; this.rings = []; this.plan = null; }
    clear() { this.floats.length = 0; this.rings.length = 0; this.plan = null; }
    float(text, x, y, color, s = 1) { const near = this.floats.filter((f) => Math.abs(f.x - x) < 1 && f.t < 0.5).length; this.floats.push({ text, x, y: y + near * 0.45, color, s, t: 0 }); if (this.floats.length > 24) this.floats.shift(); }
    ring(x, y, color, n = 2) { for (let i = 0; i < n; i++) this.rings.push({ x, y, color, t: -i * 0.14 }); }

    /** Turn the forecast's events into lines: one a creature. */
    setPlan(G, events) {
        const V = this.view, lines = {}, plan = { lines, hits: 0 }; if (!events) { this.plan = null; return; }
        for (const e of events) {
            const t = G.th.find((q) => q.id === e.id); if (!t) continue;
            const L = lines[e.id] ||= { kind: t.kind, pts: [[V.spot(t.room, G.th.filter((o) => o.room === t.room).indexOf(t)), V.box[t.room].y0 + 0.75]], claws: [], end: null };
            if (e.type === 'move') { const b = V.box[e.to]; for (const p of V.way(EDGE[e.e], e.from, e.to, 0, V.spot(e.to, 0))) L.pts.push([p[0], p[1] + 0.75]); L.room = e.to; void b; }
            else if (e.type === 'claw') { const E = EDGE[e.e], D = V.doors[e.e]; L.claws.push([D ? D.x : shaftX(E), D ? D.y : V.box[e.room].cy, e.left]); if (E.kind === 'door') L.pts.push([D.x - Math.sign(D.x - L.pts[L.pts.length - 1][0]) * 0.5, L.pts[L.pts.length - 1][1]]); else L.pts.push([shaftX(E), L.pts[L.pts.length - 1][1]]); }
            else if (e.type === 'attack') { L.end = 'attack'; plan.hits += e.dmg; } else if (e.type === 'eject') L.end = 'eject'; else if (e.type === 'pounce') L.end = 'cat';
        }
        this.plan = plan;
    }

    draw(G, dt, time, playing) {
        const V = this.view, st = V.stage, x = this.x, dpr = Math.min(window.devicePixelRatio || 1, 2); if (this.w !== st.w || this.h !== st.h || this.d !== dpr) { this.w = st.w; this.h = st.h; this.d = dpr; this.c.width = Math.round(st.w * dpr); this.c.height = Math.round(st.h * dpr); this.c.style.width = st.w + 'px'; this.c.style.height = st.h + 'px'; }
        x.setTransform(dpr, 0, 0, dpr, 0, 0); x.clearRect(0, 0, st.w, st.h); if (!G) return;
        const P = (a, b) => { const q = st.toScreen(a, b, 0.6); return [q.x, q.y]; }, a = st.toScreen(0, 0, 1.6), b = st.toScreen(4.4, 0, 1.6), px = (b.x - a.x) / 4.4, small = px < 26;
        const text = (s, X, Y, size, color, al = 'center') => { x.font = FONT.replace('{s}', size); x.textAlign = al; x.textBaseline = 'middle'; x.lineWidth = 3; x.strokeStyle = 'rgba(4,8,12,.85)'; x.lineJoin = 'round'; x.strokeText(s, X, Y); x.fillStyle = color; x.fillText(s, X, Y); };
        const corner = (id, z = 1.6) => { const q = V.box[id], p = st.toScreen(q.x0, q.y1, z), r = st.toScreen(q.x1, q.y0, z); return [p.x, p.y, r.x, r.y]; };
        if (playing) {
            // what each room has, and whether it is ready
            for (const id of ROOM_IDS) {
                const [x0, y0, , y1] = corner(id), R = G.rooms[id]; let i = 0; const s = small ? 9 : Math.min(17, px * 0.34);
                for (const k of ROOMS[id].sys) if (unlocked(G, k)) { const ready = !R.off && !G.cd[`${id}.${k}`] && (k !== 'turret' || G.ammo[id] > 0), can = ready && G.power >= sysCost(G, k); text(SYS[k].icon, x0 + s * 0.8 + i++ * s * 1.12, y0 + s * 0.85, s, ready ? (can ? '#c8ffe8' : '#7fa89a') : '#58646a'); }
                if (!small) { if (id === V.sel || id === V.hover) text(ROOMS[id].name.toUpperCase(), x0 + 6, y1 - 9, 13, '#f2fff8', 'left'); }
                if (R.armed) text('ARMED', (x0 + corner(id)[2]) / 2, (y0 + y1) / 2 - 8, small ? 11 : 16, '#ff8a60');
                if (R.off) text('✕', x0 + s * 0.8 + i * s * 1.12, y0 + s * 0.85, s, '#d4f05a');
            }
            // the room you have picked
            const [sx, sy, ex, ey] = corner(V.sel), l = Math.min(16, (ex - sx) * 0.2); x.strokeStyle = '#d8fff0'; x.lineWidth = 2.5; x.beginPath(); for (const [cx, cy, dx, dy] of [[sx, sy, 1, 1], [ex, sy, -1, 1], [sx, ey, 1, -1], [ex, ey, -1, -1]]) { x.moveTo(cx + dx * l, cy); x.lineTo(cx, cy); x.lineTo(cx, cy + dy * l); } x.stroke();
            // strength of whatever is shut
            const pips = (X, Y, n, color) => { const s = small ? 3.4 : 5, g = s * 1.55; for (let i = 0; i < n; i++) { x.fillStyle = 'rgba(4,8,12,.8)'; x.fillRect(X - (n - 1) * g / 2 + i * g - s / 2 - 1, Y - s / 2 - 1, s + 2, s + 2); x.fillStyle = color; x.fillRect(X - (n - 1) * g / 2 + i * g - s / 2, Y - s / 2, s, s); } };
            for (const id in V.doors) { const D = V.doors[id]; if (D.wall > 0) { const q = st.toScreen(D.x, D.y - (D.e.kind === 'door' ? 0.2 : 0), 1.7); pips(q.x, q.y, D.wall, D.crate.visible ? '#ffcf8a' : '#ffb04a'); } }
            for (const s in V.cars) { const C = V.cars[s]; if (unlocked(G, 'lift') && C.hp > 0) { const q = st.toScreen(C.x, C.y + 0.35, 0.9); pips(q.x, q.y, C.hp, '#c8d4dc'); } }
            // arrivals
            for (const q of G.queue) if (q[0] === G.turn + 1 || (q[0] === G.turn + 2 && !small)) { const soon = q[0] === G.turn + 1, [x0, y0, x1, y1] = corner(q[2]), k = 0.6 + 0.4 * Math.sin(time * 5); x.globalAlpha = soon ? 0.75 + 0.25 * k : 0.55; const n = G.queue.filter((o) => o[2] === q[2] && o[0] <= G.turn + 2).indexOf(q); text(small ? '▼' + (KINDS[q[1]].name.replace('The ', '')) : `▼ ${KINDS[q[1]].name.replace('The ', '')} ${soon ? 'next turn' : 'in 2'}`, (x0 + x1) / 2, y0 + (y1 - y0) * (small ? 0.4 : 0.26) + n * (small ? 10 : 15), small ? 10 : 14, TINT[q[1]]); x.globalAlpha = 1; }
        }
        if (playing && this.plan && !V.busy) {
            for (const id in this.plan.lines) {
                const L = this.plan.lines[id], c = TINT[L.kind], pts = L.pts.map((p) => P(...p)); if (pts.length > 1) {
                    for (const [w, col] of [[6, 'rgba(4,8,12,.6)'], [3, c]]) { x.setLineDash([7, 6]); x.lineDashOffset = -time * 26; x.lineWidth = w; x.strokeStyle = col; x.lineCap = 'round'; x.beginPath(); pts.forEach((p, i) => (i ? x.lineTo(...p) : x.moveTo(...p))); x.stroke(); } x.setLineDash([]);
                    const [ax, ay] = pts[pts.length - 2], [bx, by] = pts[pts.length - 1], an = Math.atan2(by - ay, bx - ax), s = small ? 7 : 11; x.fillStyle = c; x.strokeStyle = 'rgba(4,8,12,.8)'; x.lineWidth = 2; x.beginPath(); x.moveTo(bx + Math.cos(an) * s, by + Math.sin(an) * s); x.lineTo(bx + Math.cos(an + 2.4) * s, by + Math.sin(an + 2.4) * s); x.lineTo(bx + Math.cos(an - 2.4) * s, by + Math.sin(an - 2.4) * s); x.closePath(); x.stroke(); x.fill();
                }
                for (const [cx, cy, left] of L.claws) { const p = P(cx, cy + 0.9); text(left ? '///' : '✕', p[0], p[1], small ? 11 : 15, left ? '#ffb04a' : '#ff6a50'); }
                if (L.end) { const p = P(...L.pts[L.pts.length - 1]); text(L.end === 'attack' ? '♥ −' : L.end === 'cat' ? 'Bosun!' : 'OUT', p[0], p[1] - 16, small ? 12 : 17, L.end === 'eject' ? '#8affd8' : '#ff6a60'); }
            }
        }
        if (playing) for (const A of V.beasts.values()) if (A.shown) {
            const q = st.toScreen(A.x, A.y + (A.kind === 'skit' ? 1.05 : A.kind === 'queen' ? 2.45 : 1.95), A.z), n = A.max, s = small ? 3 : Math.min(7, 70 / n), g = s + 1.6, W = n * g; x.fillStyle = 'rgba(4,8,12,.75)'; x.fillRect(q.x - W / 2 - 2, q.y - 4, W + 2.4, small ? 6 : 8); for (let i = 0; i < n; i++) { x.fillStyle = i < A.hp ? TINT[A.kind] : '#39424a'; x.fillRect(q.x - W / 2 + i * g, q.y - 2, s, small ? 3 : 4); } if (A.stun) text('zz', q.x + W / 2 + 9, q.y - 1, small ? 9 : 13, '#9adfff');
        } else if (!V.busy) { const q = P(V.box[A.room].cx, V.box[A.room].cy); void q; }
        for (let i = this.rings.length - 1; i >= 0; i--) { const r = this.rings[i]; r.t += dt; if (r.t > 0.75) { this.rings.splice(i, 1); continue; } if (r.t < 0) continue; const [cx, cy] = P(r.x, r.y), k = r.t / 0.75; x.strokeStyle = r.color; x.globalAlpha = (1 - k) * 0.9; x.lineWidth = 3; x.beginPath(); x.arc(cx, cy, Math.max(1, k * px * 3.6), 0, 7); x.stroke(); x.globalAlpha = 1; }
        for (let i = this.floats.length - 1; i >= 0; i--) { const f = this.floats[i]; f.t += dt; if (f.t > 1.2) { this.floats.splice(i, 1); continue; } const [cx, cy] = P(f.x, f.y + f.t * 0.6); x.globalAlpha = Math.min(1, (1.2 - f.t) * 3); text(f.text, cx, cy, (small ? 13 : 20) * f.s, f.color); x.globalAlpha = 1; }
        void EDGES; void SHAFTS; void visible;
    }
}

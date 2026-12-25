// The deck plan: the small one in the corner and the big one on its own screen. Rooms you have seen, doors, what matters.
import { usable } from '../sim/game.js';

export const KEYCOL = { 1: '#4aa8ff', 2: '#ffd23a', 3: '#ff4a3a', 4: '#ffb636', 9: '#ff7a2a' };
export const MARKS = {
    fuel: ['#7dffb0', 'Fuel cell'], socket: ['#ffc060', 'Fuel socket'], beacon: ['#ffc060', 'Lift pump'], alpha: ['#ffa020', 'Alpha'],
    gen: ['#ffc060', 'Generator'], pod: ['#90e8ff', 'Cold locker'], archive: ['#8fb0ff', 'Archive drive'], nest: ['#ff5070', 'Hive heart'], lift: ['#8fffe0', 'Lift down'], med: ['#7dffb0', 'Medbay'], fab: ['#ffd060', 'Fabricator'], gun: ['#ffa850', 'Gun'], chest: ['#ffe080', 'Strongbox'], key: ['#ffffff', 'Keycard'], log: ['#9fe8ff', 'Log'],
};
/** Where a fuel cell has to go is never a secret. */
const marked = (G, o) => o.k === 'socket' && G.L.objective.kind === 'haul';
const roomKnown = (G, r) => G.seen[r] || (G.mapped && G.L.deck > 0);

export function drawMap(c, G, { x, y, w, h, scale, cx, cy, big = false, time = 0 }) {
    const L = G.L; c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip(); c.translate(x + w / 2 - cx * scale, y + h / 2 - cy * scale); c.scale(scale, scale);
    for (const r of L.rooms) if (roomKnown(G, r.id)) { const seen = G.seen[r.id]; c.fillStyle = r.id === G.here && L.deck ? '#4a5c86' : seen ? '#303c5c' : '#1b2338'; c.fillRect(r.x, r.y, r.w, r.h); if (seen) { c.fillStyle = r.role === 'medbay' ? 'rgba(125,255,176,.18)' : r.role === 'vault' ? 'rgba(255,208,64,.2)' : r.role === 'hive' ? 'rgba(255,60,90,.16)' : 'transparent'; c.fillRect(r.x, r.y, r.w, r.h); } }
    c.fillStyle = '#171e31'; for (const b of L.blocks) if (roomKnown(G, b.room)) c.fillRect(b.x, b.y, b.w, b.h);
    if (big) { c.fillStyle = 'rgba(150,230,70,.4)'; for (let i = 0; i < L.haz.length; i++) if (L.haz[i] && roomKnown(G, L.roomAt[i])) c.fillRect(i % L.W, (i / L.W) | 0, 1, 1); }
    for (const d of L.doors) { const ka = roomKnown(G, d.a), kb = roomKnown(G, d.b); if (!ka && !kb) continue; if (d.lock === 9 && !d.broken && !(G.seen[d.a] || G.seen[d.b])) continue; const lk = d.lock && !d.unlocked && !d.broken; c.fillStyle = d.seal ? '#ff3030' : lk ? KEYCOL[d.lock] : '#93a4cc'; const p = lk ? 0.5 : 0.1; d.v ? c.fillRect(d.x - p, d.y, 1 + 2 * p, 3) : c.fillRect(d.x, d.y - p, 3, 1 + 2 * p); }
    const s = big ? 1.1 : 1.7, dot = (q, col, r = s, sq) => { c.fillStyle = 'rgba(5,8,15,.9)'; c.beginPath(); sq ? c.rect(q.x - r - 0.35, q.y - r - 0.35, 2 * r + 0.7, 2 * r + 0.7) : c.arc(q.x, q.y, r + 0.4, 0, 7); c.fill(); c.fillStyle = col; c.beginPath(); sq ? c.rect(q.x - r, q.y - r, 2 * r, 2 * r) : c.arc(q.x, q.y, r, 0, 7); c.fill(); };
    const pulse = 1 + 0.2 * Math.sin(time * 5);
    if (L.deck) for (const o of L.objs) if (!o.dead && !o.used && (roomKnown(G, o.room) || marked(G, o)) && MARKS[o.k]) { if (o.k === 'log' && !big) continue; if (o.k === 'lift') dot(o, G.live ? MARKS.lift[0] : '#5a7a80', s * (G.live ? 1.25 * pulse : 1), true); else dot(o, o.k === 'key' ? KEYCOL[o.key] : MARKS[o.k][0], o.job ? s * 1.2 * pulse : s * 0.85, !o.job); }
    if (L.deck) for (const d of G.drops) if (d.k === 'key') dot(d, KEYCOL[d.key], s * pulse, true); else if (d.k === 'item' || d.k === 'power') dot(d, '#b48aff', s * 0.6);
    for (const f of G.foes) if (f.alpha && !f.dead) dot(f, MARKS.alpha[0], s * 1.3 * pulse); else if ((f.k === 'nest' && roomKnown(G, f.room))) dot(f, MARKS.nest[0], s * 1.2 * pulse); else if (f.st !== 'sleep' && (G.seen[f.room] || f.room < 0) && !(f.k === 'stalker' && !(f.vis > 0))) { c.fillStyle = '#ff6a55'; c.fillRect(f.x - s * 0.35, f.y - s * 0.35, s * 0.7, s * 0.7); }
    // on the small map a socket that is far off sits on the edge, in its direction
    if (!big && L.deck) for (const o of L.objs) if (!o.used && marked(G, o)) { const hx = w / 2 / scale - 3, hy = h / 2 / scale - 3, q = { x: Math.max(cx - hx, Math.min(cx + hx, o.x)), y: Math.max(cy - hy, Math.min(cy + hy, o.y)) }; if (q.x !== o.x || q.y !== o.y) dot(q, MARKS.socket[0], s * 1.2 * pulse); }
    const m = G.m; c.translate(m.x, m.y); c.rotate(m.aim); c.fillStyle = '#fff'; c.strokeStyle = '#0a0d16'; c.lineWidth = 0.5; c.beginPath(); c.moveTo(s * 1.7, 0); c.lineTo(-s, s * 1.1); c.lineTo(-s * 0.5, 0); c.lineTo(-s, -s * 1.1); c.closePath(); c.fill(); c.stroke(); c.restore();
}

/** What the arrows at the edge of the screen point to: this deck's job, known keys, and the lift once it is live. */
export function pointers(G) {
    if (G.phase !== 'deck' || G.bossId) return [];
    const out = [], add = (q, icon, color) => out.push({ x: q.x, y: q.y, icon, color, d: Math.hypot(q.x - G.m.x, q.y - G.m.y) }), know = (r) => roomKnown(G, r);
    if (G.live) { const l = G.L.objs.find((o) => o.k === 'lift'); if (l) add(l, '▼', '#8fffe0'); }
    else {
        for (const o of G.L.objs) if (o.job && !o.used && (know(o.room) || marked(G, o)) && usable(G, o)) add(o, '!', MARKS[o.k][0]);
        for (const f of G.foes) if (f.alpha && !f.dead) add(f, '!', MARKS.alpha[0]); else if (f.k === 'nest' && f.job && know(f.room)) add(f, '!', '#ff5070');
        const l = G.L.objs.find((o) => o.k === 'lift' && know(o.room)); if (l && G.bossFoe) add(l, '☠', '#ff6a55');
    }
    for (const o of G.L.objs) if (o.k === 'key' && !o.used && !o.dead && know(o.room)) add(o, 'K', KEYCOL[o.key]);
    for (const d of G.drops) if (d.k === 'key') add(d, 'K', KEYCOL[d.key]);
    // nothing known yet: the nearest door nobody has been through
    if (!out.length) { let b = null, bd = 1e9; for (const d of G.L.doors) { const a = !!G.seen[d.a], q = !!G.seen[d.b]; if (a === q || (d.lock && !d.unlocked && !(G.R.keys || {})[d.lock]) || d.broken) continue; const x = d.v ? d.x + 0.5 : d.x + 1.5, y = d.v ? d.y + 1.5 : d.y + 0.5, z = Math.hypot(x - G.m.x, y - G.m.y); if (z < bd) { bd = z; b = { x, y }; } } if (b) add(b, '?', '#c8d2ea'); }
    return out.sort((a, b) => a.d - b.d).slice(0, 4);
}

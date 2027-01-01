// The picture in the act panel: seven little turns, one for each girl, drawn with the painted props. It only reads the act.

import { ACT, starAt } from './sim/carnival.js';
import { icon, sprite, frame, img } from './view/assets.js';

const T = Math.PI * 2, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), ease = (k) => k * k * (3 - 2 * k);
const line = (c, x, y, w, h, fill) => { c.fillStyle = fill; c.beginPath(); c.roundRect(x, y, w, h, h / 2); c.fill(); };

export function drawAct(c, a, W, H, time) {
    c.clearRect(0, 0, W, H);
    const k = ACT[a.kind].at(a), mid = H * .54;
    if (a.kind === 'beat') {
        line(c, 24, mid - 4, W - 48, 8, 'rgba(255,255,255,.25)');
        for (let i = 1; i <= 3; i++) { const x = 24 + (W - 48) * i / 3.35, on = clamp(1 - Math.abs(k - i) * 5, 0, 1), last = i === 3; if (last) { c.strokeStyle = '#ffe066'; c.lineWidth = 5; c.beginPath(); c.arc(x, mid, H * .36, 0, T); c.stroke(); } icon(c, last ? 'whistle' : 'note', x, mid, H * (last ? .6 : .42) * (1 + .3 * on), 0, i < k - .2 ? .4 : 1); }
        const x = 24 + (W - 48) * clamp(k, 0, 3.35) / 3.35; line(c, x - 4, mid - H * .42, 8, H * .84, '#fff');
    } else if (a.kind === 'drift') {
        icon(c, 'balloon', W * k, mid + Math.sin(a.t * 3) * H * .07, H * .74, Math.sin(a.t * 2) * .12); icon(c, 'sight', W * ACT.drift.goal, mid, H * .92);
    } else if (a.kind === 'jump') {
        const x = W * k, hoop = W * (ACT.jump.goal + .1), up = clamp((k - .6) / .28, 0, 1), im = img('cub'), f = frame('cub', 'hoop');
        line(c, 10, H * .9, W - 20, 7, 'rgba(255,255,255,.3)'); line(c, W * ACT.jump.goal - 22, H * .87, 44, 11, '#ffd84a');
        if (im && f) { const h = H * .8; c.drawImage(im, f[0], f[1], f[2], f[3], hoop - h * .28, H * .08, h * .56, h); }
        sprite(c, 'cub', up > 0 && up < 1 ? 'leap' : Math.sin(a.t * 16) > 0 ? 'walk' : 'idle', x, H * .9 - Math.sin(up * Math.PI) * H * .3, H * .52);
    } else if (a.kind === 'wheel') {
        icon(c, a.girl === 'boss-duke' ? 'lollipop' : 'prize', W / 2, mid + 3, H * .98, k * T); c.fillStyle = '#ffe066'; c.strokeStyle = '#3a1a46'; c.lineWidth = 3; c.beginPath(); c.moveTo(W / 2 - 11, 0); c.lineTo(W / 2 + 11, 0); c.lineTo(W / 2, H * .17); c.closePath(); c.fill(); c.stroke();
    } else if (a.kind === 'aim') {
        const l = H * .8, w = W - l * 1.9; line(c, l, mid - 11, w, 22, 'rgba(30,10,44,.7)');
        for (const [r, q] of [[.2, 'rgba(255,200,90,.4)'], [.12, '#ffb03a'], [.055, '#ffe066']]) { const x0 = clamp(a.goal - r, 0, 1), x1 = clamp(a.goal + r, 0, 1); line(c, l + w * x0, mid - 11, w * (x1 - x0), 22, q); }
        if (a.on) line(c, l + w * k - 4, mid - 22, 8, 44, '#fff');
        icon(c, 'pie', l * .5 - (a.on ? k * 12 : 0), mid, H * (a.on ? .7 : .62 + .05 * Math.sin(time * 7)), a.on ? -.3 : 0); icon(c, 'target', W - l * .46, mid, H * .8);
    } else if (a.kind === 'fill') {
        const x = W * .3, full = clamp(k, 0, 1.1), l = W * .48, w = W * .46;
        if (a.girl === 'boss-jelly') { const z = H * 1.02; icon(c, 'glass', x, mid, z); c.save(); c.beginPath(); c.rect(x - z / 2, mid + z * .42 - z * .86 * Math.min(1, full), z, z); c.clip(); icon(c, 'lemonade', x, mid, z); c.restore(); }
        else icon(c, 'cone', x, H * .68, H * .62); if (k > .02 && a.girl !== 'boss-jelly') icon(c, 'floss', x, H * (.52 - .2 * full), H * (.2 + .72 * full), Math.sin(time * 9) * .05);
        line(c, l, mid - 12, w, 24, 'rgba(30,10,44,.7)'); line(c, l + w * .53, mid - 12, w * .37, 24, 'rgba(255,200,90,.45)'); line(c, l + w * .8, mid - 12, w * .1, 24, '#ffe066'); line(c, l + 2, mid - 8, Math.max(16, (w * .9 - 4) * full), 16, k > 1 ? '#ff5a5a' : '#ff9fd0');
    } else if (a.kind === 'rise') {
        line(c, 14, mid - 2, W - 28, 4, 'rgba(255,224,102,.75)'); [[.9, .22], [-.75, .5], [.5, .78]].forEach(([v, x], i) => { const y = mid + (1 - k) * v * H * .95, hot = Math.abs(k - 1) < .05; icon(c, 'lantern', W * x, y, H * .62 * (hot ? 1.12 : 1), Math.sin(a.t * 3 + i) * .08); });
    } else if (a.kind === 'copy') {
        const X = (p) => W * (p + .5) / 3, show = Math.floor((a.t - .25) / .6), on = a.t > .25 && show < 3 && (a.t - .25) % .6 < .48 ? a.seq[show] : null, turn = a.t >= ACT.copy.ready, last = a.got[a.got.length - 1];
        for (let p = 0; p < 3; p++) { c.fillStyle = on === p ? 'rgba(255,224,102,.55)' : turn ? 'rgba(255,255,255,.2)' : 'rgba(255,255,255,.08)'; c.beginPath(); c.ellipse(X(p), H * .86, W * .13, H * .12, 0, 0, T); c.fill(); if (turn) { c.strokeStyle = `rgba(255,224,102,${.5 + .4 * Math.sin(time * 8)})`; c.lineWidth = 3; c.stroke(); } }
        const at = on ?? (turn ? last ?? 1 : 1), hop = on !== null ? Math.abs(Math.sin(a.t * 11)) * H * .12 : 0; c.strokeStyle = 'rgba(255,240,200,.8)'; c.lineWidth = 2; for (const o of [-12, 12]) { c.beginPath(); c.moveTo(X(at) + o, H * .5 - hop); c.lineTo(X(at) + o * .4, 0); c.stroke(); } icon(c, 'puppet', X(at), H * .5 - hop, H * .8, on !== null ? Math.sin(a.t * 11) * .2 : 0);
        for (let i = 0; i < 3; i++) { c.fillStyle = i < a.got.length ? '#9dffb0' : 'rgba(255,255,255,.3)'; c.beginPath(); c.arc(W - 46 + i * 15, 9, 5, 0, T); c.fill(); }
    } else {
        // where each card is: two pairs change places, one after the other
        const at = [0, 1, 2], moves = a.swaps.map((s, i) => [s, clamp((a.t - 1 - i * .75) / .65, 0, 1)]), X = (p) => W * (p + .5) / 3;
        for (const [p, n] of [[0], [1], [2]]) { let q = p, x = X(p), lift = 0; for (const [[s, e], g] of moves) { if (g <= 0) continue; const to = q === s ? e : q === e ? s : q; if (to !== q) { x = X(q) + (X(to) - X(q)) * ease(g); lift = Math.sin(g * Math.PI) * (q === s ? -1 : 1) * H * .16; q = to; } } at[p] = [x, lift, n]; }
        at.forEach(([x, lift], p) => { const star = p === a.star, show = star && a.t < .95; icon(c, show ? 'cardstar' : 'cardback', x, mid + lift, H * .86 * (show ? 1.06 : 1), show ? Math.sin(time * 8) * .06 : 0); });
        if (a.t >= ACT.cards.ready) { c.strokeStyle = `rgba(255,224,102,${.55 + .4 * Math.sin(time * 8)})`; c.lineWidth = 4; for (let p = 0; p < 3; p++) { c.beginPath(); c.roundRect(X(p) - H * .36, H * .06, H * .72, H * .92, 10); c.stroke(); } }
    }
}
export { starAt };

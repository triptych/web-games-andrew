// Draws the night: the midway, its booths and their keepers, the guests, and the tips that float up. Reads G only.

import { GRAND } from '../config.js';
import { BOOTHS, BOOTH_IDS, MONS, plots } from '../sim/data.js';
import { width, boothX, GUEST_X, recruitX, matched, shut } from '../sim/carnival.js';
import { img, sprite, icon, frame, tinted, dressed } from './assets.js';
import { CONFETTI } from './fx.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const GLOW = { candy: '#ff9fd0', wheel: '#ff6a4a', dart: '#ffcf5a', stage: '#ffb03a', ring: '#ffa040', acro: '#ff9fe0', tarot: '#8f7bff', lantern: '#ff8a4a', puppet: '#ffb04a' };
/** The painted wheels' hubs, as shares of the sprite: x, y, radius (in heights). */
const WHEEL = { v1: [.4986, .5465, .1395], v2: [.4975, .5896, .125] };

export class NightView {
    constructor(fx) { this.fx = fx; this.world = 2720; this.x = boothX('stage'); this.tx = this.x; this.spin = 0; this.pop = {}; this.walk = {}; this.lan = Array.from({ length: 14 }, () => [Math.random(), Math.random(), Math.random()]); }
    look(x) { this.tx = x; }
    pan(dx) { this.tx += dx; this.x += dx; this.away = 6; }                 // somebody walking by hand is left alone for a while

    onEvent(e) {
        const fx = this.fx;
        if (e.type === 'pay') {
            this.pop[e.booth] = 1;
            if (e.gold) fx.text('+' + e.gold, e.x, .5, 150, '#ffe28a', e.luck === 8 ? 44 : 24);
            if (e.luck === 8) { fx.text('BIG WIN!', e.x, .5, 200, '#fff', 34, { life: 1.6 }); fx.burst('gold', e.x, .5, 120, 20, { v: 260, up: 240, size: 28, life: 1.4 }); }
            else fx.burst('gold', e.x, .5, 120, 2, { v: 60, up: 120, size: 20 });
            if (e.tickets) fx.burst('ticket', e.x, .5, 130, e.tickets, { v: 70, up: 140, size: 34, life: 1.1 });
            if (e.star) { fx.burst('star4', e.x, .5, 130, 1, { v: 20, up: 130, g: 60, size: 46, life: 1.5 }); fx.glow(e.x, .5, 140, 120, '#b79bff', .9); }
        } else if (e.type === 'granted') { fx.burst('heart', e.x, .5, 110, 8, { v: 130, g: -40, size: 26 }); fx.text('Wish granted!', e.x, .5, 170, '#ffd0e8', 26, { life: 1.3 }); }
        else if (e.type === 'act') { this.tx = this.away > 0 ? this.tx : e.booth === 'all' ? GUEST_X : e.booth ? boothX(e.booth) : this.tx; }
        else if (e.type === 'job') { this.tx = GUEST_X; fx.burst('tip', GUEST_X, .6, 170, 9, { v: 220, up: 150, size: 28 }); }
        else if (e.type === 'acted') { fx.text(['Oops!', 'Good!', 'Great!', 'PERFECT!'][e.q], e.x, .5, 260, ['#c9bfe0', '#fff', '#9dffb0', '#ffe066'][e.q], [30, 34, 42, 56][e.q], { life: 1.5, slot: 1 }); if (e.q) { fx.burst('bit', e.x, .5, 200, 14 * e.q, { v: 280, up: 170, size: 13, life: 1.6, colors: CONFETTI }); fx.burst('tip', e.x, .5, 190, 3 * e.q, { v: 180, up: 180, size: 26 }); } }
        else if (e.type === 'tip') {
            if (e.kind === 'tip') { fx.burst('spark', e.x, .5, 190 + e.h, 10, { v: 170, g: 60 }); fx.text('+' + e.n, e.x, .5, 210 + e.h, '#ffe28a', 32); } else { fx.burst('bit', e.x, .5, 200 + e.h, 50, { v: 330, up: 120, size: 14, life: 1.7, colors: CONFETTI }); if (e.n) fx.burst('ticket', e.x, .5, 200, 1, { up: 120, size: 40, life: 1.2 }); }
        } else if (e.type === 'open') for (const b of BOOTH_IDS.slice(0, this.world / 340 - 1)) fx.burst('bit', boothX(b), .5, 330, 26, { v: 300, up: 160, size: 13, life: 2, colors: CONFETTI });
        else if (e.type === 'upgrade') { const x = boothX(e.booth); this.tx = x; this.pop[e.booth] = 2; fx.burst('tip', x, .5, 180, 14, { v: 260, up: 160, size: 30, life: 1.2 }); fx.glow(x, .5, 160, 300, '#ffd84a', .8); fx.text('Level ' + e.lv, x, .5, 330, '#ffe28a', 40, { life: 1.6 }); }
        else if (e.type === 'garland') { const x = this.spanOf(e.n - 1); this.tx = x; this.away = 4; this.hang = { i: e.n - 1, t: -.7 }; document.body.classList.add('hanging'); fx.text(`String ${e.n}: +${e.n * 2}% gold every night`, x, .5, 230, '#ffe28a', 30, { life: 3.4, vh: 8, g: 0 }); }
        else if (e.type === 'mastered') { const x = boothX(e.booth); this.tx = x; this.pop[e.booth] = 2; fx.burst('trophy', x, .5, 200, 6, { v: 220, up: 170, size: 40, life: 1.4 }); fx.glow(x, .5, 160, 340, '#ffd84a', .9); fx.text('Mastered!', x, .5, 330, '#ffe28a', 44, { life: 1.8 }); }
        else if (e.type === 'assign' && e.booth) { this.tx = boothX(e.booth); if (e.girl) { this.pop[e.booth] = 1.4; if (e.match) fx.burst('heart', boothX(e.booth), .5, 160, 7, { v: 120, g: -30, size: 28 }); } }
    }

    layout({ W, H, top, bottom }) {
        const up = W < H, free = H - top - bottom, s = clamp(Math.min(free / 505, W / (up ? 740 : 430)), .45, 1.5), ground = top + free * (free < 420 ? .8 : up ? .66 : .72);
        const sx = up ? s * .86 : s, half = W / sx / 2;                 // upright, the booths stand closer together, and the one in the middle steps forward
        this.tx = clamp(this.tx, Math.min(half - 30, this.world / 2), Math.max(this.world - half + 30, this.world / 2));
        return { s, sx, ground, half };
    }
    /** World x to screen x and scale. Upright, whatever is in the middle is a good third larger and its neighbours make room. */
    lens(x, { W, H }, L) { const d = x - this.x; if (W >= H) return [d * L.sx + W / 2, L.s]; const g = Math.exp(-((d / 250) ** 2)); return [d * L.sx + W / 2 + 42 * Math.tanh(d / 190), L.s * (1.02 + .38 * g)]; }
    hit(sx, sy, G, box) {
        const L = this.layout(box), { ground } = L; let lo = this.x - 1500, hi = this.x + 1500; for (let i = 0; i < 24; i++) { const m = (lo + hi) / 2; if (this.lens(m, box, L)[0] < sx) lo = m; else hi = m; }
        const x = (lo + hi) / 2, s = this.lens(x, box, L)[1], h = (ground - sy) / s;
        if (G.night) for (const t of [...G.night.tips].reverse()) if (Math.hypot(t.x + Math.sin(t.t * 2 + t.sway) * 16 - x, 190 + t.h - h) < Math.max(46, 34 / s)) return { tip: t.id };
        if (G.phase === 'open') { const g = G.night.guests.filter((q) => q.wish).sort((a, b) => Math.abs(a.x - x) - Math.abs(b.x - x))[0]; if (g && Math.abs(g.x - x) < Math.max(52, 30 / s) && h > -150 && h < 200) return { wish: g.id }; }
        if (h < -70 || h > 370) return null;
        if (Math.abs(x - this.world + 170) < 160) return { recruit: true };
        if (G.guest && Math.abs(x - GUEST_X) < 75 && h < 200) return { star: true };
        const b = plots(G).find((q) => Math.abs(boothX(q) - x) < 150);
        return b ? { booth: b } : null;
    }

    draw(ctx, G, dt, time, box) {
        this.world = width(G);
        const { W, H } = box, { s, sx, ground, half } = this.layout(box);
        this.card = box.card || 0; this.up = W < H; this.away = Math.max(0, (this.away || 0) - dt);
        this.x += (this.tx - this.x) * (1 - Math.exp(-dt * 7));
        const P = (x, y, h) => { const [X, z] = this.lens(x, box, { s, sx }); return [X, ground + (y - .5) * (W < H ? 190 : 70) * s - h * z, z]; };
        // one painting for the whole midway (it has a moon in it, so it must not repeat): it slides as far as it can
        const up = W < H * .85 && img('tall-midway');
        const bh = Math.max(H * 1.02, (H - ground) / .36, W * 1.2 * 806 / 1900), bw = bh * 1900 / 806, by = clamp(ground - bh * .67, H - bh, 0), im = img('bg-midway'), room = Math.max(1, this.world - 2 * half);
        ctx.fillStyle = '#1b1238'; ctx.fillRect(0, 0, W, H);
        if (up) { const k = Math.max(W * 1.5 / up.width, (ground - 60 * s) / (.585 * up.height), (H - ground + 60 * s) / (.415 * up.height)), w = up.width * k; ctx.drawImage(up, -(w - W) * clamp((this.x - half) / room * .96 + .02, 0, 1), ground - 60 * s - .585 * up.height * k, w, up.height * k); }
        else if (im) ctx.drawImage(im, -(bw - W) * clamp((this.x - half) / room * .96 + .02, 0, 1), by, bw, bh);
        for (const [i, l] of this.lan.entries()) {                        // paper lanterns drifting up
            const x = ((l[0] * 1.2 + time * .004 * (1 + l[2])) % 1.2 - .1) * W, y = H * .55 * (1 - ((l[1] + time * .012 * (.5 + l[2])) % 1)), z = (8 + 10 * l[2]) * Math.max(.8, s);
            glow(ctx, x, y, z * 2.6, '#ffb04a', .3); ctx.fillStyle = 'rgba(255,190,110,.9)'; ctx.beginPath(); ctx.roundRect(x - z * .36, y - z * .5, z * .72, z, z * .24); ctx.fill();
        }
        this.bulbs(ctx, W, box.top, s, time); if (this.hang) { const a = this.hang.t; this.hang.t += dt; for (let k = 1; k < 6; k++) if (a < k * .28 && this.hang.t >= k * .28) this.ping?.(k); if (this.hang.t > 4) { this.hang = null; document.body.classList.remove('hanging'); } } this.garlands(ctx, G, P, W, s, time);
        this.recruit(ctx, P, time);
        for (const b of plots(G)) if (Math.abs(boothX(b) - this.x) < half + 260) this.booth(ctx, G, b, P, dt, time);
        if (G.guest) this.star(ctx, G, P, time);
        const N = G.night, L = (N?.guests || []).map((g) => ({ y: g.y, g })).sort((a, b) => a.y - b.y);
        for (const { g } of L) this.guest(ctx, g, P, time, dt);
        if (N) for (const t of N.tips) this.tip(ctx, t, P, time);
        this.fx.draw(ctx, P);
        // tips nobody can see: an arrow at the edge, with how many
        if (N && G.phase === 'open') for (const side of [-1, 1]) {
            const n = N.tips.filter((t) => (t.x - this.x) * side > half - 20).length; if (!n) continue;
            const x = side < 0 ? 34 : W - 34, y = ground - 170 * s, z = 1 + .08 * Math.sin(time * 7);
            ctx.save(); ctx.translate(x, y); ctx.scale(z, z); ctx.fillStyle = 'rgba(58,26,70,.9)'; ctx.strokeStyle = '#ffc53d'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, 0, 24, 0, 7); ctx.moveTo(side * 26, -11); ctx.lineTo(side * 40, 0); ctx.lineTo(side * 26, 11); ctx.fill(); ctx.stroke(); ctx.restore();
            icon(ctx, 'tip', x, y - 2, 34, 0); if (n > 1) { ctx.save(); ctx.font = '700 15px Fredoka, system-ui'; ctx.textAlign = 'center'; ctx.fillStyle = '#fff'; ctx.strokeStyle = '#3a1a46'; ctx.lineWidth = 4; ctx.strokeText(n, x + 13, y + 19); ctx.fillText(n, x + 13, y + 19); ctx.restore(); }
        }
    }

    /** Tonight's guest star, on the open ground between two booths. */
    star(ctx, G, P, time) {
        const on = G.phase === 'open' && G.night?.act?.girl === G.guest, beat = (time % 5) / 5, hop = on ? Math.abs(Math.sin(time * 7)) * 14 : 0, pose = on ? (Math.sin(time * 5) > 0 ? 'hit' : 'idle') : beat > .8 ? 'hit' : 'idle';
        const [x, y, s] = P(GUEST_X, .62, hop), [, gy] = P(GUEST_X, .62, 0), br = Math.sin(time * 2.6) * .016;
        if (x < -200 || x > 5000) return; shadow(ctx, x, gy, 62 * s, 12 * s); glow(ctx, x, y - 90 * s, 150 * s, '#ffcf7a', .28);
        sprite(ctx, G.guest, pose, x, y, 168 * s, { sy: 1 + br, sx: 1 - br, flip: Math.sin(time * .5) > .4 }); sign(ctx, MONS[G.guest].name, x, y - 192 * s, s);
        if (!G.job && G.phase === 'night' && !G.opened) { const k = 1 + .12 * Math.sin(time * 6); icon(ctx, 'masks', x, y - 236 * s, 46 * s * k); }
    }
    bulbs(ctx, W, top, s, time) {
        const n = Math.ceil(W / 260) + 1, off = (this.x * s * .8) % 260;
        ctx.save(); ctx.strokeStyle = 'rgba(40,18,50,.8)'; ctx.lineWidth = 2;
        for (let i = -1; i < n; i++) {
            const a = i * 260 - off, y = top + 4; ctx.beginPath(); ctx.moveTo(a, y); ctx.quadraticCurveTo(a + 130, y + 62, a + 260, y); ctx.stroke();
            for (let k = 1; k < 8; k++) { const u = k / 8, x = a + 260 * u, yy = y + 2 * u * (1 - u) * 62 + 5, on = .72 + .28 * Math.sin(time * 2 + k * 1.7 + i); glow(ctx, x, yy, 17, ['#ffc85a', '#ff9a6a', '#ffe08a'][(k + i + 30) % 3], .5 * on); ctx.fillStyle = '#fff0c0'; ctx.beginPath(); ctx.arc(x, yy, 3.4, 0, 7); ctx.fill(); }
        }
        ctx.restore();
    }
    /** The strings of lanterns bought after the Gala, each over its own stretch of the midway, and then a second row. */
    /** The first string hangs over the Main Stage, the next ones to its right and left in turn. */
    spanOf(i) { const span = this.world / 8, at = Math.floor(boothX('stage') / span), L = [...Array(8).keys()].sort((a, b) => Math.abs(a - at) - Math.abs(b - at) || b - a); return (L[i % 8] + .5) * span; }
    garlands(ctx, G, P, W, s, time, dt) {
        const n = Math.min(24, G.lights || 0), span = this.world / 8;
        for (let i = 0; i < n; i++) {
            const x0 = this.spanOf(i) - span / 2, new1 = this.hang?.i === i ? this.hang.t : 99, row = i >> 3, h = (this.up ? 520 : 372) + row * 26, [a, y] = P(x0 + 20, .1, h), [b] = P(x0 + span - 20, .1, h); if (b < -60 || a > W + 60) continue;
            const dip = 46 * s, sway = Math.sin(time * 1.1 + i) * 4 * s; ctx.save(); ctx.strokeStyle = 'rgba(50,20,50,.75)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(a, y); ctx.quadraticCurveTo((a + b) / 2 + sway, y + dip * 2, b, y); ctx.stroke(); ctx.restore();
            for (let k = 1; k < 6; k++) { const u = k / 6, x = a + (b - a) * u + sway * .5, yy = y + 4 * u * (1 - u) * dip + 15 * s; const lit = clamp((new1 - k * .28) * 4, 0, 1), flash = new1 < 9 ? Math.max(0, 1 - Math.abs(new1 - k * .28 - .15) * 4) : 0; ctx.save(); if (!lit) ctx.globalAlpha = .45; else glow(ctx, x, yy, (34 + 60 * flash) * s, '#ffb04a', .45 + .5 * flash); icon(ctx, 'lantern', x, yy, (34 + 16 * flash) * s, Math.sin(time * 1.4 + k + i) * .1); ctx.restore(); }
        }
    }
    recruit(ctx, P, time) {
        const [x, y, s] = P(this.world - 170, .1, 0);
        shadow(ctx, x, y, 150 * s, 18 * s); glow(ctx, x, y - 110 * s, 230 * s, '#b98bff', .28 + .05 * Math.sin(time * 1.6));
        sprite(ctx, 'booth-recruit', 'v1', x, y, 320 * s);
        glow(ctx, x, y - 70 * s, 90 * s, '#ffd27a', .4 + .1 * Math.sin(time * 2.3)); sign(ctx, 'Recruit Tent', x, Math.max(y - 338 * s, this.card + 16), s);
    }
    booth(ctx, G, b, P, dt, time) {
        const bx = boothX(b), [x, y, s] = P(bx, .1, 0);
        if (x < -260 * s || x > ctx.canvas.width / (this.dpr || 1) + 260 * s) return;
        const girl = G.assign[b], lv = G.booths[b], look = lv >= GRAND ? 'v2' : 'v1', name = 'booth-' + b, no = shut(G, b), on = !!girl && !no, hot = G.phase === 'open' && G.night?.hot?.[b], act = G.phase === 'open' && G.night?.act?.b === b, open = G.phase === 'open';
        this.pop[b] = Math.max(0, (this.pop[b] || 0) - dt * 3);
        const p = Math.sin(Math.min(1, this.pop[b]) * Math.PI) * .035, h = (252 + 7 * lv) * s;
        shadow(ctx, x, y, 135 * s, 16 * s);
        if (on) glow(ctx, x, y - h * .5, 230 * s, GLOW[b], (open ? .42 : .3) + .05 * Math.sin(time * 2 + bx));
        if (hot || act) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = .16 + .06 * Math.sin(time * 6); ctx.fillStyle = act ? '#fff3c0' : '#ffb03a'; ctx.beginPath(); ctx.moveTo(x - 30 * s, y - 620 * s); ctx.lineTo(x + 30 * s, y - 620 * s); ctx.lineTo(x + 175 * s, y); ctx.lineTo(x - 175 * s, y); ctx.fill(); ctx.restore(); }
        sprite(ctx, name, look, x, y, look === 'v2' ? h * .97 : h, { tint: on ? null : ['#171036', .62], sx: 1 - p, sy: 1 + p });
        if (b === 'wheel' && on) this.wheel(ctx, G, look, x, y, look === 'v2' ? h * .97 : h, dt);
        if (on) {
            for (let i = 0; i < 6 + 3 * lv; i++) { const a = i * 2.39, tw = Math.sin(time * 3.2 + i * 1.9); if (tw > 0) glow(ctx, x + Math.cos(a) * 118 * s * ((i * .29) % 1 + .2), y - h * (.45 + .5 * ((i * .41) % 1)), 11 * s, '#ffe6a0', .6 * tw); }
            this.act(ctx, G, b, girl, bx, P, dt, time, open);
        }
        const top = Math.max(y - h * (look === 'v2' ? 1.09 : 1) - 17 * s, this.card + (this.up ? 34 : 16)), dots = '●'.repeat(lv) + '○'.repeat(5 - lv);
        if (this.up) { sign(ctx, dots, x, top, s, on); sign(ctx, BOOTHS[b].name, x, top - Math.max(11, 14.5 * s) * 1.7, s, on); } else sign(ctx, `${BOOTHS[b].name}  ${dots}`, x, top, s, on);
        if (G.master[b]) icon(ctx, 'trophy', x + 104 * s, y - h * .8, 46 * s, Math.sin(time * 1.5 + bx) * .06);
        if (hot) { ctx.save(); ctx.font = `700 ${30 * s}px Fredoka, system-ui`; ctx.textAlign = 'center'; ctx.lineWidth = 6 * s; ctx.strokeStyle = '#7a1030'; ctx.fillStyle = '#ffe066'; const t = `x${Math.round(hot.x * 100) / 100}`; ctx.strokeText(t, x + 112 * s, y - h * .34); ctx.fillText(t, x + 112 * s, y - h * .34); ctx.restore(); }
        if (no) sign(ctx, 'Shut tonight', x, y - h * .45, s * 1.2, false);
        else if (!on) { ctx.save(); ctx.globalAlpha = .75 + .2 * Math.sin(time * 3); ctx.font = `700 ${46 * s}px Fredoka, system-ui`; ctx.textAlign = 'center'; ctx.fillStyle = '#ffe9b8'; ctx.fillText('+', x, y - h * .4); ctx.restore(); }
    }
    wheel(ctx, G, look, x, y, h, dt) {
        const im = img('booth-wheel'), f = frame('booth-wheel', look), [cx, cy, r] = WHEEL[look], k = h / frame('booth-wheel', 'v1')[3];
        const live = G.phase === 'open' && G.night?.spin > 0 ? 9 * Math.min(1, G.night.spin) : G.phase === 'open' ? .5 : .12;
        this.spin += dt * live;
        if (!im) return;
        const X = f[2] * cx, Y = f[3] * cy, rr = f[3] * r;
        ctx.save(); ctx.translate(x + (X - f[4]) * k, y + (Y - f[5]) * k); ctx.beginPath(); ctx.arc(0, 0, rr * k, 0, 7); ctx.clip(); ctx.rotate(this.spin); ctx.scale(k, k); ctx.drawImage(im, f[0] + X - rr, f[1] + Y - rr, rr * 2, rr * 2, -rr, -rr, rr * 2, rr * 2); ctx.restore();
    }
    /** The girl on duty, and her little show. */
    act(ctx, G, b, girl, bx, P, dt, time, open) {
        const t = time + bx, match = matched(G, b), beat = (t % 3.2) / 3.2, busy = open && beat < .45;
        let pose = open ? (busy ? (beat < .1 ? 'wind' : beat < .28 ? 'hit' : 'joy') : 'idle') : 'idle', lift = pose === 'joy' ? Math.abs(Math.sin(t * 7)) * 16 : 0;
        if (open && match && b === 'acro' && beat > .5 && beat < .8) pose = 'ult';
        if (open && match && (b === 'tarot' || b === 'stage' || b === 'ring' || b === 'wheel') && beat > .55 && beat < .85) pose = 'ult';
        const side = b === 'dart' ? -62 : b === 'stage' || b === 'acro' || b === 'ring' ? 0 : -78, up = b === 'stage' ? 34 : b === 'acro' ? 12 : b === 'ring' ? 14 : -10;
        const [x, y, s] = P(bx + side, .1, up + lift), br = Math.sin(t * 3.2) * .02;
        if (up < 0) shadow(ctx, x, P(bx, .1, up)[1], 40 * s, 9 * s);
        sprite(ctx, dressed(girl, G.girls[girl].gown === 1), pose, x, y, 122 * s, { sy: 1 + br, sx: 1 - br });
        if (!open) return;
        if (b === 'ring' && match) {                                       // the cub goes through the hoop, over and over
            const k = (t * .42) % 1, im = img('cub'), f = frame('cub', 'hoop'), [hx, hy] = P(bx + 80, .1, 62);
            if (im) ctx.drawImage(im, f[0], f[1], f[2], f[3], hx - 26 * s, hy - 46 * s, 52 * s, 92 * s);
            const cx = bx + 10 + k * 140, arc = Math.sin(clamp((k - .15) / .7, 0, 1) * Math.PI) * 62, [px, py] = P(cx, .1, 14 + arc);
            sprite(ctx, 'cub', arc > 4 ? 'leap' : k < .15 ? 'walk' : 'joy', px, py, 50 * s);
        } else if (b === 'acro' && match) for (let i = 0; i < 3; i++) { const k = (t * .9 + i / 3) % 1, [px, py] = P(bx - 46 + 92 * k, .1, 128 + Math.sin(k * Math.PI) * 74); icon(ctx, 'club', px, py, 30 * s, t * 7 + i); }
        else if (b === 'tarot') for (let i = 0; i < 3; i++) { const a = t * 1.1 + i * 2.1, [px, py] = P(bx - 78 + Math.cos(a) * 58, .1, 96 + Math.sin(a * 1.3) * 14); icon(ctx, ['cardheart', 'cardstar', 'cardmoon'][i], px, py, (26 + 6 * Math.sin(a)) * s, Math.sin(a) * .3); }
        else if (b === 'dart' && busy && beat < .3 && beat > .1) { const k = (beat - .1) / .2, [px, py] = P(bx - 30 + 70 * k, .1, 62 + 60 * k); icon(ctx, 'arrow', px, py, 34 * s, .1); if (k > .9 && Math.random() < .3) this.fx.burst('bit', bx + 45, .1, 128, 7, { v: 110, size: 9, colors: CONFETTI }); }
        else if (b === 'stage' && Math.random() < dt * 2.4) this.fx.add({ kind: 'note', x: bx + (Math.random() - .5) * 160, y: .1, h: 120, vh: 46, vx: (Math.random() - .5) * 30, life: 1.7, size: 26, rot: (Math.random() - .5) * .6 });
        else if (b === 'lantern' && Math.random() < dt * 1.5) this.fx.add({ kind: 'lantern', x: bx + (Math.random() - .5) * 130, y: .1, h: 190, vh: 44, g: -4, vx: (Math.random() - .5) * 16, life: 2.6, size: 32 });
        else if (b === 'puppet') for (const i of [0, 1]) { const [px, py] = P(bx + 8 + i * 62, .1, 104 + Math.abs(Math.sin(t * 3.4 + i * 1.6)) * 13); ctx.save(); ctx.strokeStyle = 'rgba(255,240,200,.7)'; ctx.lineWidth = 1.4 * s; for (const o of [-9, 9]) { ctx.beginPath(); ctx.moveTo(px + o * s, py); ctx.lineTo(px + o * .5 * s, py - 62 * s); ctx.stroke(); } ctx.restore(); icon(ctx, 'puppet', px, py, 46 * s, Math.sin(t * 3.4 + i) * .22); }
        else if (b === 'candy' && Math.random() < dt * 1.6) this.fx.add({ kind: 'floss', x: bx - 30, y: .1, h: 80, vh: 34, vx: 20, life: 1.6, size: 30 });
    }
    guest(ctx, g, P, time, dt) {
        const w = (this.walk[g.id] = (this.walk[g.id] || 0) + dt * (g.at ? 0 : 1)), step = Math.sin(w * 8 + g.id), y = .8 + g.y;
        const [x, yy, s] = P(g.x, y, g.at ? Math.abs(Math.sin(time * 4 + g.id)) * 5 : Math.abs(step) * 6), [, gy] = P(g.x, y, 0);
        if (x < -90 || x > 5000) return;
        shadow(ctx, x, gy, 26 * s, 6 * s);
        const face = g.at ? (((g.id + (time * .5 | 0)) & 1) ? 1 : -1) : g.dir;
        sprite(ctx, 'guests', g.kind + (step > 0 ? 'a' : 'b'), x, yy, 98 * s, { flip: face < 0, rot: g.at ? 0 : step * .045 });
        if (this.point === g.id) { ctx.save(); ctx.globalAlpha = .6 + .4 * Math.sin(time * 8); ctx.strokeStyle = '#ffe066'; ctx.lineWidth = 5; ctx.beginPath(); ctx.ellipse(x, gy, (46 + 8 * Math.sin(time * 8)) * s, 16 * s, 0, 0, 7); ctx.stroke(); ctx.restore(); }
        if (g.wish && !g.emote) { const by = yy - 134 * s + Math.sin(time * 5 + g.id) * 4 * s, r = Math.max(30 * s, 23); ctx.save(); ctx.fillStyle = '#fffaf0'; ctx.strokeStyle = '#ff5c8a'; ctx.lineWidth = 3.4 * Math.max(s, .7); ctx.beginPath(); ctx.arc(x, by, r, .72 * Math.PI, 2.3 * Math.PI); ctx.lineTo(x + 2 * s, by + r * 1.4); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.restore(); sprite(ctx, 'booth-' + g.wish, 'v1', x, by + r * .72, r * 1.5); }
        if (g.emote) { const k = Math.min(1, (1.6 - g.et) * 6), by = yy - 124 * s; ctx.save(); ctx.translate(x + 16 * s, by); ctx.scale(k, k); ctx.fillStyle = 'rgba(255,250,238,.96)'; ctx.strokeStyle = '#4a2350'; ctx.lineWidth = 2.4 * s; ctx.beginPath(); ctx.arc(0, 0, 19 * s, .75 * Math.PI, 2.6 * Math.PI); ctx.lineTo(-10 * s, 25 * s); ctx.closePath(); ctx.fill(); ctx.stroke(); icon(ctx, g.emote, 0, 0, 27 * s); ctx.restore(); }
    }
    tip(ctx, t, P, time) {
        const [x, y, s] = P(t.x + Math.sin(t.t * 2 + t.sway) * 16, .5, 190 + t.h), a = Math.min(1, t.t), z = 58 * Math.max(s, .8) * (1 + .07 * Math.sin(time * 6));
        glow(ctx, x, y, z * 1.25, t.kind === 'tip' ? '#ffd84a' : '#ff9fe0', .55 * a);
        icon(ctx, t.kind, x, y, z, Math.sin(time * 3 + t.sway) * .2, a);
    }
}
function shadow(ctx, x, y, rx, ry) { ctx.save(); ctx.fillStyle = 'rgba(18,8,34,.42)'; ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, 7); ctx.fill(); ctx.restore(); }
const GLOWS = {};
/** A soft light, from a sprite made once per colour. */
export function glow(ctx, x, y, r, color, alpha) {
    let c = GLOWS[color];
    if (!c) { c = GLOWS[color] = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), q = g.createRadialGradient(64, 64, 0, 64, 64, 64); q.addColorStop(0, color); q.addColorStop(.4, color + '66'); q.addColorStop(1, color + '00'); g.fillStyle = q; g.fillRect(0, 0, 128, 128); }
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = Math.max(0, alpha); ctx.drawImage(c, x - r, y - r, r * 2, r * 2); ctx.restore();
}
function sign(ctx, text, x, y, s, on = true) {
    ctx.save(); const z = Math.max(11, 14.5 * s); ctx.font = `600 ${z}px Fredoka, system-ui, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const w = ctx.measureText(text).width + z * 1.5; ctx.fillStyle = on ? 'rgba(94,28,52,.94)' : 'rgba(38,24,62,.88)'; ctx.strokeStyle = on ? '#ffcf6a' : '#7a6a9a'; ctx.lineWidth = 2; ctx.beginPath(); ctx.roundRect(x - w / 2, y - z * .85, w, z * 1.7, z * .6); ctx.fill(); ctx.stroke();
    ctx.fillStyle = on ? '#fff1cf' : '#c9bfe0'; ctx.fillText(text, x, y + 1); ctx.restore();
}

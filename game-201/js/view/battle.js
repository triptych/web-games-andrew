// Draws the day: the lane, the squad, the monsters and everything that flies between them. Reads G, never writes it.

import { LANE, BREAK, CRAFT, TWELVE } from '../config.js';
import { atTwelve } from '../sim/battle.js';
import { DOES, MONS, AREAS, GIRLS, PAIRS, areaOf, waves } from '../sim/data.js';
import { img, sprite, icon, frame, can, dressed } from './assets.js';
import { CONFETTI } from './fx.js';
import { glow } from './night.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const sizeOf = (u) => (u.side === 0 ? (u.kind === 'cub' ? (u.small ? 68 : 92) : u.kind === 'cart' ? 150 : 152) : MONS[u.kind].size * (u.elite ? 1.45 : 1) * (u.scale || 1));

/** A wide painting tiled for ever, every other copy mirrored so the seams meet. */
export function tileBg(ctx, name, x, y, w, h, W) {
    const im = img(name);
    if (!im) return;
    const first = Math.floor(-x / w);
    for (let i = first; x + i * w < W; i++) {
        const l = x + i * w;
        if (i & 1) { ctx.save(); ctx.translate(l + w, y); ctx.scale(-1, 1); ctx.drawImage(im, 0, 0, w + .6, h); ctx.restore(); } else ctx.drawImage(im, l, y, w + .6, h);
    }
}

/** What lands on a foe when a girl's ordinary hit does: painted, and gone in a blink. */
const IMPACT = { bella: 'burst', sylvie: 'burst', mimi: 'boom', cub: 'boom', pip: 'pie', luna: 'cardstar', roxy: 'cardheart', choco: 'sugar', mei: 'burst', anaya: 'boom' };

/** Where the ground lies in each tall painting, as a share of its height. */
const GROUND = { meadow: .765, forest: .665, ruins: .735, candy: .642 };

export class BattleView {
    constructor(fx) { this.fx = fx; this.cam = { x: 0, w: 1100 }; this.vis = {}; this.dice = []; this.cut = null; this.scroll = 0; }
    reset() { this.vis = {}; this.dice = []; this.cut = null; this.words = null; this.snap = true; }

    onEvent(e, B) {
        const fx = this.fx, v = this.vis[e.id];
        if (this.tall && v && e.x !== undefined) e = { ...e, x: v.x, y: v.y ?? e.y };
        const h = e.id && this.vis[e.id] ? this.vis[e.id].h * .55 : 70;
        switch (e.type) {
            case 'hit':
                if (v && !(v.cool > 0)) { v.flash = .1; v.cool = .45; }
                this.number(e, v, h);
                if (v) { v.kick = (e.side === 0 ? -1 : 1) * (e.big ? 30 : e.crit ? 18 : 9); if (e.big || e.crit || e.n > v.max * (e.side ? .12 : .06)) v.ouch = .34; }
                if (IMPACT[e.by]) fx.add({ kind: IMPACT[e.by], x: e.x + (e.side ? -18 : 18), y: e.y, h: h + 6, g: 0, life: .2, size: e.crit ? 74 : 50, rot: Math.random() * 2 - 1 });
                fx.burst('spark', e.x, e.y, h, e.crit ? 4 : 2, { v: 190, up: 20, g: 60, life: .3, size: e.crit ? 18 : 12, p: { color: e.side === 0 ? '#ffb0a0' : '#ffe9a0' } });
                if (e.crit && e.big) { fx.kick(5); fx.hold(.045); }
                if (e.fx === 'club' ) fx.burst('club', e.x, e.y, h, 2, { v: 170, up: 170, size: 34 });
                if (e.fx === 'floss' || e.fx === 'fizz') fx.burst('floss', e.x, e.y, h, 1, { v: 60, size: 26, g: 0, up: 30 });
                break;
            case 'ko':
                if (v) v.dead = .01;
                if (e.side === 0 && GIRLS[e.kind]) { fx.slow = Math.max(fx.slow, .3); fx.text('Dizzy!', e.x, e.y, h + 70, '#ffd0d8', 30, { life: 1.3 }); }
                if (e.big && !B?.units.some((u) => u.side && u.hp > 0)) fx.slow = MONS[e.kind]?.boss ? .7 : .3;
                fx.dust(e.x, e.y, 7); fx.burst('tip', e.x, e.y, h, e.big ? 9 : 3, { size: 24, up: 150 });
                if (e.big) { fx.kick(9); fx.hold(.12); fx.burst('bit', e.x, e.y, h, 40, { v: 330, up: 200, size: 14, life: 1.4, colors: CONFETTI }); }
                break;
            case 'poof': fx.dust(e.x, e.y, 8); fx.burst('heart', e.x, e.y, 50, 3, { size: 22, g: -40 }); if (v) v.dead = .3; break;
            case 'drop': fx.burst('gold', e.x, e.y, h, Math.min(8, 2 + e.n / 8), { v: 130, up: 190, size: 26, life: 1.1 }); break;
            case 'heal': if (e.n) { fx.text('+' + e.n, e.x, e.y, h + 50, '#9dffb0', 26); fx.burst('heart', e.x, e.y, h, 3, { v: 60, g: -60, size: 20 }); } break;
            case 'buff': fx.ring(e.x, e.y, 6, 80, '#ffe28a'); fx.burst('note', e.x, e.y, h + 20, 2, { v: 70, g: -30, size: 24 }); break;
            case 'ready': fx.ring(e.x, e.y, 6, 70, '#8fd4ff', .6); break;
            case 'telegraph': if (!e.clock) fx.text('!', e.x, e.y, h * 1.9 + 30, '#ff5a5a', 70, { life: 1.6 }); break;
            case 'stopped': if (e.fine) { fx.glow(e.x, e.y, h, 360, '#ffe066', .8); fx.burst('gold', e.x, e.y, h, 18, { v: 320, up: 200, size: 24, life: 1.1 }); } fx.text(e.fine ? 'PERFECT!' : 'STOPPED!', e.x, e.y, h * 1.7, '#9dffb0', 48, { life: 1.5, slot: 1 }); fx.burst('spark', e.x, e.y, h, 18, { v: 300, up: 110, size: 20 }); fx.ring(e.x, e.y, h, 170, '#9dffb0', .6); fx.kick(8); fx.hold(.12); break;
            case 'bluff': if (v) v.laugh = 1.3; fx.text('Heh! Only joking!', e.x, e.y, h * 1.9, '#ffd0f0', 34, { life: 1.6, slot: 1 }); break;
            case 'twelve': fx.text('DING!', e.x, e.y, h * 2, '#ffef9a', 50, { life: .8, slot: 1 }); fx.ring(e.x, e.y, h * 1.5, 150, '#ffe066', .6); break;
            case 'toosoon': fx.text('Too soon!', e.x, e.y, h * 1.7, '#c8bfe0', 34, { life: 1, slot: 1 }); break;
            case 'charm': fx.text('A bubble charm!', e.x, e.y, h * 1.7, '#ffb8f0', 30, { life: 1.4 }); fx.ring(e.x, e.y, h * .6, 200, '#ffb8f0', .7); break;
            case 'sheltered': fx.text('The bubble drank it!', e.x, e.y, h * 1.8, '#c8bfe0', 30, { life: 1.3, slot: 1 }); fx.ring(e.x, e.y, h * .6, 150, '#c8bfe0', .5); break;
            case 'popped': if (!e.clean) { fx.text('Pop.', e.x, e.y, h * 1.5, '#ffd8f4', 30, { life: .9 }); fx.ring(e.x, e.y, h * .6, 140, '#ffb8f0', .5); break; } fx.text('POP!', e.x, e.y, h * 1.6, '#ff9fe8', 62, { life: 1.5, slot: 1 }); fx.burst('floss', e.x, e.y, h * .6, 18, { v: 340, up: 140, size: 34, life: 1 }); fx.glow(e.x, e.y, h * .6, 420, '#ff9fe8', .8); fx.ring(e.x, e.y, 20, 460, '#ffd0f4', .7); fx.kick(10); fx.hold(.12); break;
            case 'faded': fx.text('The bubble is gone', e.x, e.y, h * 1.5, '#e8d8f4', 24, { life: 1 }); break;
            case 'hushed': fx.text('Hush!', e.x, e.y, 210, '#fff2c0', 40, { life: 1.1, slot: 1 }); break;
            case 'sing': fx.text('They sing again!', 760, .5, 230, '#e0c8ff', 28, { life: 1.3 }); break;
            case 'lanterns': for (let i = 0; i < e.n; i++) fx.add({ kind: 'lantern', x: e.x + 20 + i * 8, y: e.y, h: 90, vx: 150 + i * 46, vh: 210 - i * 8, g: 120, life: .7 + .2 * i, size: 46 }); break;
            case 'lantern': fx.add({ kind: 'lantern', x: e.x, y: e.y, h: 120, vh: -60, g: 0, life: .2, size: 74 }); fx.glow(e.x, e.y, 90, 190, '#ff8a3a', .6); fx.ring(e.x, e.y, 20, 150, '#ffd08a', .45); fx.burst('spark', e.x, e.y, 90, 12, { v: 270, up: 120, size: 18, life: .8, colors: ['#ffd24a', '#ff6a4a', '#ff9fe0', '#fff2c0'] }); fx.kick(4); break;
            case 'tie': fx.ring(e.x, e.y, h, 90, '#ffe066', .5); break;
            case 'laughed': fx.text('Ha! Fooled you!', e.x, e.y, h * 1.9, '#9dffb0', 38, { life: 1.5, slot: 1 }); fx.burst('heart', e.x, e.y, h, 7, { v: 120, g: -40, size: 26 }); break;
            case 'clang': fx.text('CLANG!', e.x, e.y, h * 1.7, '#c9d2e6', 46, { life: 1.1, slot: 1 }); fx.burst('spark', e.x, e.y, h, 12, { v: 260, up: 60, size: 15, p: { color: '#c9d2e6' } }); fx.kick(6); break;
            case 'starved': fx.text('Too late!', e.x, e.y, h * 1.7, '#9dffb0', 44, { life: 1.2, slot: 1 }); break;
            case 'eyes': fx.text('He wants her mana!', e.x, e.y, h + 80, '#ff9fff', 26, { life: 1.3, eyes: true }); fx.ring(e.x, e.y, 60, 90, '#ff9fff', .8); break;
            case 'emptied': fx.text('Gone!', e.x, e.y, h + 80, '#ff9fff', 30, { life: 1.3 }); fx.burst('spark', e.x, e.y, h, 12, { v: 160, up: 60, p: { color: '#c04aff' } }); break;
            case 'break': fx.p = fx.p.filter((p) => !p.eyes); fx.text('BREAK!', e.x, e.y, h * 1.5, '#fff27a', 62, { life: 1.7, slot: 1 }); fx.burst('spark', e.x, e.y, h, 26, { v: 380, up: 120, size: 24, life: 1.1 }); fx.glow(e.x, e.y, h, 380, '#ffe066', .7); fx.kick(12); fx.hold(.18); break;
            case 'phase': fx.kick(10); fx.hold(.12); fx.ring(e.x, e.y, h, 330, '#ff6a8a', .8); fx.glow(e.x, e.y, h, 340, '#ff5a7a', .8); fx.text({ 'boss-jelly': 'He splits in two!', 'boss-toad': 'Mushrooms! They heal him!', 'boss-clock': 'The clock is ticking!', 'boss-duke': 'Mine! All mine!' }[e.kind], e.x, e.y, h * 2 + 20, '#ffd0d8', 32, { life: 2.2, vh: 30, g: 20, slot: 1 }); break;
            case 'enter': fx.kick(8); break;
            case 'tick': if (e.n < 6) fx.text(String(e.n), e.x, e.y, h * 2.1, '#ffef9a', 54); break;
            case 'strike12': fx.kick(14); fx.text('DONG!', e.x, e.y, h * 2, '#ffd84a', 64, { life: 1.6, slot: 1 }); fx.ring(e.x - 300, .5, 60, 520, '#ffe9a0', .9); break;
            case 'mend': fx.add({ kind: 'heart', x: this.vis[e.from]?.x ?? e.x, y: e.y, h: 60, vh: 90, vx: 50, g: 0, life: 1, size: 24 }); break;
            case 'sealed': fx.text('Mana stolen!', e.x, e.y, h + 80, '#ff9fff', 28, { life: 1.5 }); fx.glow(e.x, e.y, 70, 130, '#c04aff', .8); break;
            case 'freed': fx.text('Free again!', e.x, e.y, h + 80, '#bfffcf', 26, { life: 1.3 }); break;
            case 'caught': fx.burst('gold', e.x, e.y, h, 24, { v: 300, up: 240, size: 30, life: 1.4 }); fx.text('Got him!', e.x, e.y, h + 90, '#ffe28a', 40, { life: 1.5, slot: 1 }); break;
            case 'fled': fx.dust(e.x, e.y, 12); break;
            case 'slam': fx.kick(11); fx.ring(e.x, e.y, 6, 300, '#fff2c0', .6); for (let i = -3; i < 4; i++) fx.dust(e.x + i * 45, e.y, 3); break;
            case 'ult': {
                const n = 4 + 5 * e.star;
                fx.glow(e.x, e.y, 80, 170 + 60 * e.star, GIRLS[e.kind].color, .7); fx.ring(e.x, e.y, 6, 120 + 40 * e.star, '#fff', .6);
                fx.burst('spark', e.x, e.y, 80, n, { v: 220, up: 90, g: 40, size: 20, life: .9 }); fx.hold(.07);
                if (e.encore) { this.cut = { kind: e.kind, name: e.name, t: 0, note: e.pair ? PAIRS[e.pair].name + '!' : e.n === 4 ? 'GRAND FINALE!' : e.dbl ? 'DOUBLE ENCORE!' : 'ENCORE!', all: e.n === 4 }; fx.kick(e.n === 4 ? 12 : 4); if (e.n === 4) { fx.burst('bit', e.x + 200, .5, 240, 90, { v: 480, up: 160, size: 15, life: 2, colors: CONFETTI }); fx.hold(.2); } } else fx.text(e.name, e.x, e.y, 200, '#ffe28a', 26, { life: 1.3 });
                break;
            }
            case 'flip': if (this.vis[e.id]) this.vis[e.id].flip = { t: 0, from: e.from }; break;
            case 'confetti': fx.burst('bit', e.x, e.y, 110, 60, { v: 300, up: 180, size: 15, life: 1.6, colors: CONFETTI }); break;
            case 'hoop': fx.add({ kind: 'none', x: e.x, y: .5, life: 0 }); this.hoop = { x: e.x, t: 0 }; fx.glow(e.x, .5, 80, 170, '#ff9a3a', .7); break;
            case 'card': {
                const look = { sun: 'cardheart', star: 'cardstar', moon: 'cardmoon' }[e.card], c = { sun: '#9dffb0', star: '#ffe28a', moon: '#8fd4ff' }[e.card];
                fx.add({ kind: look, x: e.x, y: e.y, h: 190, vh: -20, life: .95, size: 74, vr: .3 }); fx.glow(e.x, e.y, 150, 150, c, .7); fx.burst('spark', e.x, e.y, 110, 9, { g: 30, p: { color: c } });
                if (e.card === 'star') fx.kick(3);
                break;
            }
            case 'die': this.dice.push({ t: 0, from: e.from, x: e.x, y: e.y, roll: e.roll }); break;
            case 'roll': fx.text(e.dud ? 'A dud!' : 'Rolled ' + e.roll, e.x, e.y, 210, '#fff', 34, { slot: 1 }); fx.ring(e.x, e.y, 6, 210, '#ffe9b0'); fx.kick(6); break;
            case 'jackpot': fx.text('JACKPOT!', e.x, e.y, 235, '#ffd84a', 60, { life: 1.6, slot: 1 }); fx.text('+' + e.n, e.x, e.y, 180, '#ffe9a0', 34, { life: 1.4 }); fx.burst('gold', e.x, e.y, 90, 26, { v: 330, up: 260, size: 32, life: 1.5 }); fx.glow(e.x, e.y, 90, 420, '#ffc23a', .8); fx.ring(e.x, e.y, 6, 330, '#ffd84a', .8); fx.kick(12); fx.hold(.12); break;
            case 'cloud': fx.burst('floss', e.x, .5, 60, 12, { v: 180, g: 0, up: 20, size: 60, life: 1.2 }); break;
            case 'won': fx.burst('bit', 550, .5, 260, 90, { v: 420, up: 120, size: 15, life: 2.2, colors: CONFETTI }); break;
        }
    }

    /** Hits on one target within a quarter of a second are one number that grows; at most three float over anybody. */
    number(e, v, h) {
        const N = v ? (v.nums = (v.nums || []).filter((p) => p.t < p.life)) : [], on = N[N.length - 1], size = e.crit ? 38 : e.big ? 30 : 23;
        if (on && v.gap < .25) { on.n += e.n; on.str = String(on.n); on.t = Math.min(on.t, .12); on.size = Math.min(50, Math.max(on.size, size) + 1.5); if (e.crit) on.color = '#ffd84a'; v.gap = 0; return; }
        if (N.length > 2) { const old = N.shift(); old.t = old.life; }
        const p = this.fx.text(String(e.n), e.x + (N.length % 2 ? 34 : -6), e.y, h + 24, e.side === 0 ? '#ff8f8f' : e.crit ? '#ffd84a' : '#ffffff', size);
        if (p) { p.n = e.n; N.push(p); } if (v) v.gap = 0;
    }

    /** Where the camera looks: everyone alive, eased. */
    aim(xs, W, H, dt, tall, front) {
        const up = W < H, most0 = this.wide ? 610 : 540, lo = Math.min(...xs) - (up ? 64 : 95), hi = up ? Math.min(lo + most0, front ?? Math.max(...xs) + 60) : Math.max(...xs) + 115, min = Math.max(W < H ? 430 : 560, W / (H / 330), W * (tall + 60) / (H * .8)), most = up ? most0 : 1300, w = up ? Math.max(clamp(hi - lo, 400, most), this.still ? W * (tall + 50) / (H * .68) : 0) : clamp(hi - lo, Math.min(min, 1500), Math.max(most, Math.min(min, 1500))), mid = up ? lo + w / 2 : (lo + hi) / 2;      // upright, the squad never leaves the picture: foes walk into it from the right
        const x = mid - w / 2, k = this.snap ? 1 : 1 - Math.exp(-dt * (up ? (lo + 34 < this.cam.x ? 13 : 4.5) : 2.6));
        this.snap = false;
        this.cam.x += (x - this.cam.x) * k; this.cam.w += (w - this.cam.w) * k;
    }

    draw(ctx, G, dt, time, box) {
        const { W, H, top, bottom } = box, free = (this.roof = top, H - top - bottom), B = G.battle, stage = B ? B.stage : G.stage, area = AREAS[areaOf(stage)];
        this.tall = W < H; this.still = !G.battle; this.hard = !!G.battle?.hard; this.charm = G.battle?.charm || null; let units; this.rolling = B?.mode === 'march';
        if (B) units = B.units.filter((u) => u.hp > 0 || this.vis[u.id]?.dead < .5 || (GIRLS[u.kind] && B.mode !== 'march'));
        else units = this.camp(G);
        // the sim forgets a wave as soon as it is beaten; the picture lets the last of them fall first
        if (B) for (const id in this.vis) { const q = this.vis[id]; if (q.u?.side === 1 && q.u.hp <= 0 && !q.u.fled && q.dead < .5 && !units.includes(q.u)) units.push(q.u); }
        if (this.tall) this.closeUp(units);
        this.wide = this.tall && units.some((u) => u.hp > 0 && (u.dove > 0 || (u.boss && u.tell > 0)));
        const xs = units.filter((u) => (u.hp > 0 || u.boss) && u.x < LANE.spawn + 60 && (!this.tall || !u.side || !B || u.x > this.back)).map((u) => this.at(u)[0]);
        for (const u of units) if (u.big && (u.hp > 0 || u.boss) && u.side === 1) xs.push(this.at(u)[0] + sizeOf(u) * .3);
        if (B?.mode === 'march') xs.push(...(this.tall ? [] : [150, 560]));
        if (this.tall && B) { const S = units.filter((u) => !u.side && u.slot >= 0); this.back = S.length ? Math.min(...S.map((u) => this.at(u)[0])) - 90 : 0; }
        // upright: keep the nearest foe (or the boss) whole and in view, and stay on him for half a second after he falls
        let front;
        if (W < H && xs.length) {
            const F = units.filter((u) => u.side === 1 && (u.hp > 0 || u.boss) && u.x < LANE.spawn + 60), S = units.filter((u) => !u.side && u.slot >= 0 && u.hp > 0 && !(u.dove > 0)).map((u) => this.at(u)[0]), line = S.length ? Math.max(...S) : 300;
            const t = F.find((u) => u.boss) || F.sort((a, c) => Math.abs(a.x - line) - Math.abs(c.x - line))[0], edge = t ? this.at(t)[0] + sizeOf(t) * .5 + 30 : B ? 480 : 640;
            this.keep = Math.max(0, (this.keep || 0) - dt); if (t && (!B || t.id === this.on || this.keep <= 0)) { this.on = t.id; this.keep = .5; this.edge = edge; } front = Math.max(t || !B ? this.edge ?? edge : edge, line + 90, ...units.filter((u) => u.dove > 0 && u.hp > 0).map((u) => this.at(u)[0] + 56));
        }
        this.aim(xs.length ? xs : [200, 700], W, free, dt, Math.max(160, ...units.map((u) => sizeOf(u) + (MONS[u.kind]?.fly || 0))), front);
        const s = W / this.cam.w, ground = top + free * (free < 420 ? .86 : W < H ? .68 : .8), depth = Math.min(W < H ? 150 : 80, free * .16 / s);
        const sh = this.fx.shake, ox = sh ? Math.sin(time * 71) * sh : 0, oy = sh ? Math.cos(time * 57) * sh * .7 : 0;
        const P = (x, y, h) => [(x - this.cam.x) * s + ox, ground + (y - .5) * depth * s - h * s + oy, s];
        this.P = P;

        // the painting: its track (about three quarters down) lies under the squad's feet
        const bh = Math.max(H * 1.04, (H - ground) / .25), bw = bh * 1900 / 806, by = clamp(ground - bh * .76, H - bh, 0);
        this.scroll += ((B ? B.scroll : 0) - this.scroll) * Math.min(1, dt * 12);
        // One walk crosses the painting once, so its mirrored neighbour (and the twin windmills) stays out of sight. Every other stage walks it the other way round.
        const all = B ? 150 * (1.4 + 2.4 * (B.list.length - 1)) : 1, room = Math.max(0, bw - W - 24), go = clamp(this.scroll / all, 0, 1), flip = stage % 2 === 0, off = 12 + room * (.06 + .88 * go) + clamp(this.cam.x * s * .1, -10, 10);
        const up = W < H * .85 && img('tall-' + area.id), gr = GROUND[area.id];
        ctx.save(); if (flip) { ctx.translate(W, 0); ctx.scale(-1, 1); }
        if (up) { const k = Math.max(W * 1.35 / up.width, ground / (gr * up.height), (H - ground) / ((1 - gr) * up.height)) * 1.01, w = up.width * k, spare = w - W, x = spare * (.06 + .88 * go) + clamp(this.cam.x * s * .1, -8, 8); ctx.drawImage(up, -(flip ? spare - x : x), ground - gr * up.height * k + oy * .5, w, up.height * k); }
        else tileBg(ctx, 'bg-' + area.id, -(flip ? room + 24 - off : off) + ox * .5, by + oy * .5, bw, bh, W); ctx.restore();
        if (stage > 20) { const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, 'rgba(40,16,96,.62)'); g.addColorStop(.6, 'rgba(120,40,110,.4)'); g.addColorStop(1, 'rgba(255,120,60,.22)'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); for (let i = 0; i < 9; i++) { const x = ((i * .137 + time * .006 * (1 + i % 3)) % 1.1 - .05) * W, y = top + free * (.08 + .3 * ((i * .37) % 1)) + Math.sin(time + i) * 6; glow(ctx, x, y, 34, '#ffb04a', .5); ctx.fillStyle = '#ffd08a'; ctx.beginPath(); ctx.roundRect(x - 5, y - 7, 10, 14, 4); ctx.fill(); } }        // the endless road is walked at dusk

        for (const z of B?.zones || []) this.cloud(ctx, z, P, time);
        this.fx.draw(ctx, P, true);
        this.tags = [];
        for (const q of B?.shots || []) if (B.units.find((u) => u.id === q.by)?.side === 0) this.shot(ctx, q, B, P, time);        // the squad's own shots pass behind the squad
        for (const u of [...units].sort((a, b) => !!b.boss - !!a.boss || this.at(a)[1] - this.at(b)[1] || a.id - b.id)) this.unit(ctx, u, P, dt, time, !B);
        for (const q of B?.shots || []) if (B.units.find((u) => u.id === q.by)?.side !== 0) this.shot(ctx, q, B, P, time);
        if (B?.song && !(B.hush > 0) && B.mode === 'fight' && Math.random() < dt * 7) { const F = units.filter((u) => u.side && u.hp > 0), u = F[Math.random() * F.length | 0]; if (u) this.fx.add({ kind: 'note', x: this.at(u)[0] + (Math.random() - .5) * 60, y: this.at(u)[1], h: sizeOf(u) * 1.05, vh: 60, g: -10, vx: (Math.random() - .5) * 30, life: 1.3, size: 30 }); }
        // somebody on the way who cannot be seen yet: an arrow at the edge
        if (this.tall && B?.mode === 'fight') { const F = units.filter((u) => u.side && u.hp > 0 && P(this.at(u)[0], .5, 0)[0] > W - 6); if (F.length) { const y = ground - 70 * s, k = 1 + .1 * Math.sin(time * 9); ctx.save(); ctx.translate(W - 26, y); ctx.scale(k, k); ctx.fillStyle = 'rgba(160,30,50,.92)'; ctx.strokeStyle = '#ffd98a'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, 0, 18, 0, 7); ctx.fill(); ctx.stroke(); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.moveTo(-5, -8); ctx.lineTo(7, 0); ctx.lineTo(-5, 8); ctx.fill(); ctx.restore(); if (this.charm && F.some((u) => u.id === this.charm.by)) { ctx.save(); ctx.fillStyle = '#fff6ff'; ctx.strokeStyle = '#ff7adf'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(W - 30, y - 50, 24, 0, 7); ctx.fill(); ctx.stroke(); ctx.restore(); icon(ctx, DOES[this.charm.does], W - 30, y - 50, 36); } } }
        this.allBars(ctx, top);
        this.hoops(ctx, P, dt); this.roll(ctx, P, dt);
        this.fx.draw(ctx, P);
        this.bubble(ctx, units, P, dt, box);
        if (this.cut) this.cutIn(ctx, dt, box);
    }

    /** A bubble over somebody's head. */
    say(kind, str) { this.words = { kind, str, t: 0 }; }
    bubble(ctx, units, P, dt, box) {
        const w = this.words; if (!w) return; w.t += dt; if (w.t > 2.6) { this.words = null; return; }
        const u = units.find((q) => q.kind === w.kind), v = u && this.vis[u.id]; if (!v) return;
        const [x, y, s] = P(v.x, v.y ?? u.y, v.h * 1.28), z = Math.max(14, 17 * s), k = Math.min(1, w.t * 8) * Math.min(1, (2.6 - w.t) * 5);
        ctx.save(); ctx.globalAlpha = k; ctx.font = `600 ${z}px Fredoka, system-ui, sans-serif`; const tw = ctx.measureText(w.str).width + z * 1.6, h = z * 2, l = clamp(x - tw / 2, 8, box.W - tw - 8), t = Math.max(box.top + 6, y - h);
        ctx.fillStyle = '#fffaf0'; ctx.strokeStyle = '#3a1a46'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.roundRect(l, t, tw, h, z); ctx.fill(); ctx.stroke(); ctx.beginPath(); ctx.moveTo(x - 8, t + h - 2); ctx.lineTo(x, t + h + 11); ctx.lineTo(x + 8, t + h - 2); ctx.fill(); ctx.beginPath(); ctx.moveTo(x - 8, t + h); ctx.lineTo(x, t + h + 11); ctx.lineTo(x + 8, t + h); ctx.stroke();
        ctx.fillStyle = '#3b1f3f'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(w.str, l + tw / 2, t + h / 2 + 1); ctx.restore();
    }

    /** Before a battle: the squad at their places, and tonight's trouble waiting opposite. */
    camp(G) {
        const L = [[LANE.front, .3], [LANE.front - 60, .85], [LANE.back, .1], [LANE.back - 50, .65]], out = [], tall = this.tall;
        G.squad.forEach((k, i) => { if (k) out.push({ id: 'c' + k, kind: k, side: 0, slot: i, x: L[i][0], y: L[i][1], face: 1, hp: 1, max: 1, pose: 'idle', star: G.girls[k].star, gown: G.girls[k].gown === 1, calm: true }); });
        waves(G.stage).at(-1).slice(0, 3).forEach(([k, e], i) => out.push({ id: 'f' + i + k, kind: k, side: 1, x: (tall ? 500 : 620) + i * (tall ? 95 : 130), y: MONS[k].boss ? .12 : [.5, .1, .9][i], face: -1, hp: 1, max: 1, pose: 'idle', elite: e, calm: true }));
        return out;
    }

    /** Where somebody is drawn. Upright phones are narrow, so there the squad closes up: the back row stands just behind the front one, higher in the picture, and the foes a step nearer. */
    at(u) { return (this.tall && this.close?.[u.id]) || [u.x, u.y]; }
    closeUp(units) {
        this.close = {}; const G = units.filter((u) => !u.side && u.slot >= 0), on = G.filter((u) => u.hp > 0 && !(u.dove > 0)); if (!on.length) return;
        const F = Math.max(...on.map((u) => u.x)), n = [0, 0];
        const b0 = units.find((u) => u.boss && u.hp > 0);
        for (const u of [...G].sort((a, b) => b.x - a.x)) { if (u.dove > 0) { this.close[u.id] = [Math.max(F - 190, Math.min(u.x, b0 ? b0.x - .12 * (b0.x - F) + sizeOf(b0) * .42 : F + 430)), u.y]; continue; } const back = u.slot > 1 ? 1 : 0, x = F - 74 * n[back]++ - 36 * back; this.close[u.id] = [Math.max(u.x, x), back ? -.42 + u.y * .25 : .35 + u.y * .6]; }
        const cart = units.find((u) => u.cart && u.hp > 0); if (cart) this.close[cart.id] = [Math.min(...on.map((u) => this.close[u.id][0])) - 46, -.95];
        // whoever fights behind the front line stays at the side of the one he is nearest to
        const near = [...G.filter((u) => u.hp > 0), ...(cart ? [cart] : [])];
        for (const u of units) if (u.side && u.x <= F) { const q = near.reduce((a, c) => (Math.abs(c.x - u.x) < Math.abs(a.x - u.x) ? c : a)); this.close[u.id] = [Math.max(F - 330, this.close[q.id][0] + u.x - q.x), u.y]; }
        for (const u of units) if (u.side && u.x > F) this.close[u.id] = [u.x - .12 * (u.x - F), u.y];
    }

    unit(ctx, u, P, dt, time, camp) {
        const [ux, uy] = this.at(u);
        const v = this.vis[u.id] || (this.vis[u.id] = { x: ux, y: uy, max: u.max, kick: 0, ouch: 0, seed: Math.random() * 6, flash: 0, dead: 0, h: sizeOf(u), pt: 0, pose: '' });
        v.u = u; v.y = uy; const size = (v.h = sizeOf(u)), d = MONS[u.kind];
        if (v.pose !== u.pose) { v.pose = u.pose; v.pt = 0; } v.pt += dt;
        v.flash = Math.max(0, v.flash - dt); v.cool = Math.max(0, (v.cool || 0) - dt); v.gap = (v.gap ?? 9) + dt;
        v.x += (ux - v.x) * Math.min(1, dt * (Math.abs(ux - v.x) > 200 ? 30 : 18));
        if (u.cart) { const [px, py, s] = P(v.x, uy, 0), rock = this.rolling ? Math.sin(time * 9) * .025 : 0; ctx.save(); ctx.globalAlpha = .26; ctx.fillStyle = '#1c1030'; ctx.beginPath(); ctx.ellipse(px, py, 62 * s, 13 * s, 0, 0, 7); ctx.fill(); ctx.restore(); if (u.hp > 0) { sprite(ctx, 'booth-candy', 'v1', px, py, size * s, { rot: rock, tint: v.flash > 0 ? ['#ffffff', .4] : null }); this.tags.push({ u, x: px, y: py - size * 1.02 * s, s, w: 66 * s, h: 17 * s }); } return; }
        let pose = u.pose, x = v.x, lift = d?.fly || 0, rot = 0, sx = 1, sy = 1, alpha = 1;
        const t = time * 1 + v.seed, dir = u.face;
        if (u.side === 1) {
            pose = u.pose === 'hit' || u.pose === 'wind' && d.shot ? 'hit' : 'idle';
            if (u.pose === 'walk' && Math.sin(t * 9) > 0 && can(u.kind, 'walk')) pose = 'walk';
            if (u.tell > 0 && can(u.kind, 'rage')) pose = u.feint && can(u.kind, 'bluff') ? 'bluff' : 'rage';
            if ((v.laugh = Math.max(0, (v.laugh || 0) - dt)) > 0 && can(u.kind, 'laugh')) pose = 'laugh';
            if ((v.ouch > 0 || u.stun > 0) && can(u.kind, 'hurt') && u.pose !== 'hit') pose = 'hurt';
            if ((u.broken > 0 || u.hp <= 0) && can(u.kind, 'down')) pose = 'down'; else if (u.hp <= 0 && can(u.kind, 'hurt')) pose = 'hurt';
        }
        else if (u.kind === 'cub') pose = { walk: 'walk', leap: 'leap', hit: 'hit', joy: 'joy' }[u.pose] || 'idle';
        if (d?.fly) lift += Math.sin(t * 3) * 7;
        if (u.pose === 'walk') { const b = Math.abs(Math.sin(t * 9)); lift += b * 11; rot = Math.sin(t * 9) * .05; if (u.side === 0 && Math.sin(t * 9) > 0) pose = 'idle'; if (b < .12 && Math.random() < dt * 14) this.fx.dust(x - dir * 14, uy, 1); }
        else if (u.pose === 'idle') { const b = Math.sin(t * 3.4); sy = 1 + b * .022; sx = 1 - b * .016; }
        else if (u.pose === 'wind') { rot = -.09 * dir; sy = .96; sx = 1.03; }
        else if (u.pose === 'hit') { const k = Math.sin(Math.min(1, v.pt / .22) * Math.PI); x += dir * k * (u.side === 0 && GIRLS[u.kind]?.shot ? 6 : 26); rot = .06 * k * dir; sx = 1 + .06 * k; }
        else if (u.pose === 'ult') { const k = Math.min(1, v.pt / .18); sy = sx = 1.02 + .13 * Math.sin(k * Math.PI) + .05; lift += 8 * Math.sin(Math.min(1, v.pt / .5) * Math.PI); }
        else if (u.pose === 'joy') lift += Math.abs(Math.sin(t * 6)) * 24;
        if (d?.hop && u.pose !== 'hit') { const b = Math.abs(Math.sin(t * 4.5)); lift += b * 12; sy *= .93 + b * .13; sx *= 1.07 - b * .13; }
        if (u.pose === 'leap') lift += Math.sin(Math.min(1, v.pt / .6) * Math.PI) * 70;
        if (v.flip) { v.flip.t += dt * 2.2; const k = v.flip.t; if (k >= 1) v.flip = null; else { x = v.flip.from + (ux - v.flip.from) * k; v.x = x; lift += Math.sin(k * Math.PI) * 170; rot = k * Math.PI * 2; pose = 'ult'; } }
        if (Math.abs(v.kick) > .4) { x += v.kick; const q = Math.min(1, Math.abs(v.kick) / 20); sx *= 1 - .1 * q; sy *= 1 + .08 * q; v.kick *= Math.exp(-dt * 13); }
        v.ouch = Math.max(0, v.ouch - dt); if (v.ouch > 0 && GIRLS[u.kind] && !['ult', 'hit'].includes(u.pose)) { pose = 'hurt'; lift += 6; }
        if (u.stun > 0) rot = Math.sin(t * 14) * .05;
        if (u.stun > 0 && GIRLS[u.kind]) { pose = 'down'; rot = 0; }
        if (u.hp <= 0 && GIRLS[u.kind]) { v.dead += dt; const k = Math.min(1, v.dead * 3); pose = k < 1 ? 'hurt' : 'down'; lift = Math.sin(k * Math.PI) * 46; x -= 26 * k; rot = 0; sx = sy = 1; }       // she sits down and sees stars, and stays there
        else if (u.hp <= 0 && u.boss && can(u.kind, 'down')) { v.dead += dt * .32; alpha = Math.min(1, (.5 - v.dead) * 5); rot = 0; }      // he has earned a moment on the floor
        else if (u.hp <= 0) { v.dead += dt; alpha = Math.max(0, 1 - v.dead * 2); rot = dir * -1.1 * Math.min(1, v.dead * 3); lift += 40 * Math.sin(Math.min(1, v.dead * 2.4) * Math.PI); }
        const [px, py, s] = P(x, uy, lift), [, gy] = P(x, uy, 0);
        ctx.save(); ctx.globalAlpha = .26 * alpha; ctx.fillStyle = '#1c1030'; ctx.beginPath(); ctx.ellipse(px, gy, size * .33 * s * (1 - lift / 500), size * .085 * s, 0, 0, 7); ctx.fill(); ctx.restore();
        if (u.pose === 'ult') this.aura(ctx, px, py - size * s * .5, size * s, GIRLS[u.kind]?.color || '#fff', time);
        const tint = v.flash > 0 && !this.fx.calm ? ['#ffffff', u.boss ? .2 : .42] : u.broken > 0 ? null : u.slow > 0 && !u.boss ? ['#ff9fd6', .32] : u.tell > 0 && !u.boss ? ['#ff3a2a', .22] : u.thief ? ['#ffd23a', .3] : u.elite ? ['#ff5a3a', .14] : null;
        if (u.tell > 0) { const k = 1 - u.tell / (u.tricks?.includes('twelve') ? TWELVE.tell : BREAK.tell), now = u.elite ? !this.hard || u.tell <= CRAFT.perfect : atTwelve(u) || u.feint; ctx.save(); ctx.lineWidth = 7 * s; for (const [r, a, c] of [[1, .35, '#ff6a5a'], [k, .9, now ? '#ffd84a' : '#b8a6d8']]) { ctx.globalAlpha = a; ctx.strokeStyle = c; ctx.beginPath(); ctx.ellipse(px, gy, 260 * s * r, 60 * s * r, 0, 0, 7); ctx.stroke(); } ctx.restore(); }
        if (u.bound > 0) { ctx.save(); ctx.globalAlpha = Math.min(1, u.bound * 2) * .85; ctx.strokeStyle = '#ffe27a'; ctx.lineWidth = 2.4 * s; for (let i = -1; i < 2; i += .66) { ctx.beginPath(); ctx.moveTo(px + i * size * .34 * s, py - size * (.5 + .2 * Math.abs(i)) * s); ctx.quadraticCurveTo(px + i * size * .2 * s + Math.sin(time * 9 + i * 3) * 7 * s, py - size * 1.3 * s, px + i * size * .1 * s, py - size * 1.3 * s - 260 * s); ctx.stroke(); } ctx.restore(); }
        if (u.burn > 0 && u.hp > 0 && Math.random() < dt * 9) this.fx.add({ kind: 'spark', x: x + (Math.random() - .5) * size * .5, y: uy, h: size * .3, vh: 90, g: -40, life: .6, size: 13, color: ['#ff8a3a', '#ffd24a'][Math.random() * 2 | 0] });
        // who he is pretending to be: a lantern that is lit when he means it and out when he doesn't, and a clock with a hand you can follow
        if (u.boss && u.hp > 0 && u.tricks) {
            const T = u.tell > 0, has = (k) => u.tricks.includes(k), Z = Math.max(64 * s, 44), high = py - size * 1.16 * s, low = (this.roof || 0) + Z * .85, Y = Math.max(high, low), off = Y > high + 4 ? size * .5 * s : 0;
            if (T && has('twelve')) { const t0 = TWELVE.tell - u.tell, X = has('bluff') && u.turn > 1 ? px + off + Z * .62 : px + off, on = atTwelve(u), z = Z * 1.25 * (on ? 1.16 : 1); if (on) glow(ctx, X, Y, z * .9, '#ffe066', .8); icon(ctx, 'dial', X, Y, z); icon(ctx, 'clockhand', X, Y, z * .95, (t0 - 1.2) / 1.5 * Math.PI * 2); }
            if (T && has('bluff') && u.turn > 1) { const X = has('twelve') ? px + off - Z * .62 : px + off; if (!u.feint) glow(ctx, X, Y, Z * 1.1, '#ff9a3a', .9); icon(ctx, 'deadlamp', X, Y, Z * 1.25, Math.sin(time * 5) * .08); if (!u.feint) { glow(ctx, X, Y + Z * .15, Z * .5, '#ffe27a', 1); glow(ctx, X, Y + Z * .15, Z * .3, '#fff6c8', 1); } }
        }
        // the girls are painted facing right and the monsters facing left
        sprite(ctx, dressed(u.kind, u.gown), pose, px, py, size * s, { flip: ((u.side === 0) !== (u.face > 0)) , rot, sx, sy, alpha, tint });
        if (u.shield > (v.sh || 0) + 1) v.shT = 1; v.sh = u.shield; v.shT = Math.max(0, (v.shT || 0) - dt);          // the bubble shows for a moment; after that the health bar has a white edge
        if (u.shield > 0 && v.shT > 0) { ctx.save(); ctx.globalAlpha = .5 * Math.min(1, v.shT * 2); ctx.strokeStyle = '#bff0ff'; ctx.lineWidth = 3 * s; ctx.fillStyle = 'rgba(150,225,255,.14)'; ctx.beginPath(); ctx.ellipse(px, py - size * .5 * s, size * .5 * s, size * .58 * s, 0, 0, 7); ctx.fill(); ctx.stroke(); ctx.restore(); }
        if (u.conf > 0 || u.stun > 0 || (u.hp <= 0 && GIRLS[u.kind])) for (let i = 0; i < 3; i++) { const a = time * 5 + i * 2.1; icon(ctx, 'tip', px + Math.cos(a) * size * .3 * s, py - size * 1.02 * s + Math.sin(a) * 7 * s, 20 * s); }
        if (this.charm && u.side === 1 && u.hp > 0) {                     // the sheltering bubble: big round the one who holds it, thin round the others, and over him what pops it
            const own = this.charm.by === u.id, rr = size * (own ? .78 : .6) * s * (1 + .03 * Math.sin(time * 4 + u.id)), cy = py - size * .48 * s, g = ctx.createRadialGradient(px - rr * .3, cy - rr * .35, rr * .1, px, cy, rr); ctx.save(); ctx.globalAlpha = own ? .9 : .4;
            g.addColorStop(0, 'rgba(255,255,255,.34)'); g.addColorStop(.55, 'rgba(255,190,240,.1)'); g.addColorStop(.86, 'rgba(170,210,255,.26)'); g.addColorStop(1, 'rgba(255,150,230,.55)'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(px, cy, rr, 0, 7); ctx.fill(); ctx.strokeStyle = own ? '#ffd0f6' : 'rgba(255,208,246,.7)'; ctx.lineWidth = (own ? 3.5 : 1.6) * s; ctx.stroke(); ctx.restore();
            if (own) { const z = Math.max(46, 54 * s), Y = Math.max((this.roof || 0) + z * .9, cy - rr - z * .62) + Math.sin(time * 5) * 3; ctx.save(); ctx.fillStyle = '#fff6ff'; ctx.strokeStyle = '#ff7adf'; ctx.lineWidth = 3.5; ctx.beginPath(); ctx.arc(px, Y, z * .56, 0, 7); ctx.fill(); ctx.stroke(); ctx.restore(); icon(ctx, DOES[this.charm.does], px, Y, z * .8); }
        }
        if (u.thief && u.hp > 0) { icon(ctx, 'gold', px, py - size * 1.35 * s, 44 * s, Math.sin(time * 4) * .2); ctx.save(); ctx.font = `700 ${22 * s}px Fredoka, system-ui`; ctx.textAlign = 'center'; ctx.lineWidth = 5 * s; ctx.strokeStyle = '#3a1a46'; ctx.fillStyle = '#ffe28a'; ctx.strokeText(Math.ceil(u.thief) + ' s', px + 48 * s, py - size * 1.3 * s); ctx.fillText(Math.ceil(u.thief) + ' s', px + 48 * s, py - size * 1.3 * s); ctx.restore(); }
        if (u.hp > 0 && !camp && !u.boss) this.tags.push({ u, x: px, y: py - size * 1.06 * s - 6 * s, s, w: (u.big ? 130 : 66) * s, h: (u.big ? 34 : 17) * s });
    }
    aura(ctx, x, y, r, color, time) {
        ctx.save(); ctx.globalCompositeOperation = 'screen'; ctx.globalAlpha = .55; const g = ctx.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, color); g.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = g; ctx.fillRect(x - r, y - r, 2 * r, 2 * r);
        ctx.translate(x, y); ctx.rotate(time * .8); ctx.globalAlpha = .22; ctx.fillStyle = '#fff3c0'; for (let i = 0; i < 8; i++) { ctx.rotate(Math.PI / 4); ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(r * 1.05, -r * .09); ctx.lineTo(r * 1.05, r * .09); ctx.fill(); }
        ctx.restore();
    }
    /** Health bars go on after everybody is drawn, and move up until they are clear of each other. */
    allBars(ctx, top) {
        const done = [];
        for (const t of this.tags.sort((a, b) => b.y - a.y)) {
            for (let i = 0; i < 6; i++) { const hit = done.find((d) => Math.abs(d.x - t.x) < (d.w + t.w) / 2 + 3 && Math.abs(d.y - t.y) < (d.h + t.h) / 2 + 2); if (!hit) break; t.y = hit.y - (hit.h + t.h) / 2 - 3; }
            t.y = Math.max(top + 30 * t.s, t.y); done.push(t); this.bars(ctx, t.u, t.x, t.y, t.s);
        }
    }
    bars(ctx, u, x, y, s) {
        const w = (u.big ? 130 : 66) * s, h = (u.big ? 11 : 7) * s, l = x - w / 2, r = h / 2;
        const bar = (yy, hh, k, c) => { ctx.fillStyle = 'rgba(38,14,46,.82)'; ctx.beginPath(); ctx.roundRect(l - 1.5 * s, yy - 1.5 * s, w + 3 * s, hh + 3 * s, r + 1); ctx.fill(); if (k > 0) { ctx.fillStyle = c; ctx.beginPath(); ctx.roundRect(l, yy, Math.max(hh, w * k), hh, r); ctx.fill(); } };
        bar(y, h, u.hp / u.max, u.side === 0 ? '#6fe07f' : u.big ? '#ff7a3d' : '#ff5c6c');
        if (u.shield > 0) { ctx.strokeStyle = '#eafcff'; ctx.lineWidth = 2 * s; ctx.beginPath(); ctx.roundRect(l - 1.5 * s, y - 1.5 * s, w + 3 * s, h + 3 * s, r + 1); ctx.stroke(); }
        if (u.side === 0 && !u.pet) { bar(y + h + 3.5 * s, h * .62, Math.min(1, u.mana / 100), u.mana >= 100 ? '#ffe066' : '#6cc4ff'); }
        if (u.big) { ctx.save(); ctx.font = `700 ${17 * s}px Fredoka, system-ui, sans-serif`; ctx.textAlign = 'center'; ctx.lineWidth = 4 * s; ctx.lineJoin = 'round'; ctx.strokeStyle = 'rgba(38,14,46,.9)'; ctx.fillStyle = '#fff3d6'; const n = (u.elite ? 'Big ' : '') + MONS[u.kind].name; ctx.strokeText(n, x, y - 8 * s); ctx.fillText(n, x, y - 8 * s); ctx.restore(); }
    }
    shot(ctx, q, B, P, time) {
        const t = B.units.find((u) => u.id === q.tgt), k = Math.min(1, q.t / q.dur), arc = { arrow: 16, 'gold-arrow': 22, hoop: 40, floss: 60, mint: 26 }[q.look] ?? 20;
        const by = B.units.find((u) => u.id === q.by), h0 = by ? sizeOf(by) * .45 + (MONS[by.kind]?.fly || 0) : 60, h1 = t ? sizeOf(t) * .45 + (MONS[t.kind]?.fly || 0) : 60;
        const a = this.tall && by && this.vis[by.id], z = this.tall && t && this.vis[t.id], X = a && z ? a.x + (z.x - a.x) * k : q.x, y0 = a?.y ?? q.y0;
        const [x, y, s] = P(X, y0 + ((z?.y ?? t?.y ?? y0) - y0) * k, h0 + (h1 - h0) * k + Math.sin(k * Math.PI) * arc), dir = (t?.x ?? 0) >= q.x0 ? 1 : -1;
        const orb = (c, r) => { ctx.save(); ctx.globalCompositeOperation = 'lighter'; const g = ctx.createRadialGradient(x, y, 0, x, y, r * s); g.addColorStop(0, '#fff'); g.addColorStop(.35, c); g.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = g; ctx.fillRect(x - r * s, y - r * s, 2 * r * s, 2 * r * s); ctx.restore(); };
        if (q.look === 'arrow' || q.look === 'gold-arrow') {
            if (q.look === 'gold-arrow') { orb('#ffc23a', 46); ctx.save(); ctx.globalAlpha = .5; ctx.strokeStyle = '#ffe28a'; ctx.lineWidth = 5 * s; ctx.beginPath(); ctx.moveTo(x - dir * 90 * s, y); ctx.lineTo(x, y); ctx.stroke(); ctx.restore(); }
            icon(ctx, 'arrow', x, y, 58 * s, dir > 0 ? .74 : .74 + Math.PI);
        } else if (q.look === 'hoop') { const f = frame('cub', 'hoop'), im = img('cub'); if (im) { ctx.save(); ctx.translate(x, y); ctx.rotate(time * 14); const z = 50 * s; ctx.drawImage(im, f[0], f[1], f[2], f[3], -z / 2, -z / 2, z, z); ctx.restore(); } }
        else if (q.look === 'card') { orb('#a78bff', 34); icon(ctx, 'cardstar', x, y, 40 * s, time * 11); }
        else if (q.look === 'cards') for (let i = 0; i < 3; i++) icon(ctx, 'cardheart', x - dir * i * 17 * s, y + (i - 1) * 9 * s, 32 * s, time * 13 + i);
        else if (q.look === 'floss') icon(ctx, 'floss', x, y, 50 * s, time * 6);
        else if (q.look === 'spark') { orb('#ffb03a', 40); icon(ctx, 'burst', x, y, 34 * s, time * 15); }
        else if (q.look === 'mint') { orb('#ffd0d0', 26); ctx.save(); ctx.translate(x, y); ctx.rotate(-time * 12); for (let i = 0; i < 8; i++) { ctx.fillStyle = i & 1 ? '#fff' : '#e2324c'; ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, 13 * s, i * Math.PI / 4, (i + 1) * Math.PI / 4); ctx.fill(); } ctx.restore(); }
        else orb({ pollen: '#ffd83a', hex: '#ff9a2a', flame: '#4ab8ff' }[q.look] || '#fff', 34);
    }
    cloud(ctx, z, P, time) {
        for (let i = 0; i < 11; i++) { const a = i * 2.4, r = z.r * (.25 + .75 * ((i * .37) % 1)); const [x, y, s] = P(z.x + Math.cos(a + time * .4) * r, .5 + Math.sin(a) * .5, 26 + Math.sin(time * 2 + i) * 9); icon(ctx, 'floss', x, y, (90 + 20 * Math.sin(time + i)) * s, 0, .5 * Math.min(1, z.t)); }
    }
    hoops(ctx, P, dt) {
        const q = this.hoop, im = img('cub'), f = frame('cub', 'hoop');
        if (!q || !im) return;
        q.t += dt; if (q.t > .8) { this.hoop = null; return; }
        const [x, y, s] = P(q.x, .5, 85), k = Math.sin(Math.min(1, q.t / .8) * Math.PI), z = 190 * s * k;
        ctx.drawImage(im, f[0], f[1], f[2], f[3], x - z * .36, y - z / 2, z * .72, z);
    }
    roll(ctx, P, dt) {
        for (const d of this.dice) { d.t += dt; const k = Math.min(1, d.t / .75), [x, y, s] = P(d.from + (d.x - d.from) * k, d.y, 80 + Math.abs(Math.sin(k * Math.PI * 1.5)) * 210 * (1 - k * .5)); icon(ctx, 'die', x, y, 120 * s, k * 12); }
        this.dice = this.dice.filter((d) => d.t < .78);
    }
    /** An Encore gets her portrait across the screen for a moment. */
    cutIn(ctx, dt, { W, H, top, bottom }) {
        const c = this.cut, im = img('por-' + c.kind);
        c.t += dt; if (c.t > 1.05) { this.cut = null; return; }
        const k = Math.min(1, c.t / .16) * Math.min(1, (1.05 - c.t) / .2), h = Math.min(W < H ? 116 : 84, (H - top - bottom) * (W < H ? .24 : .17)), y = W < H ? top + (document.body.classList.contains('bossy') ? 6 : 52) : H - bottom - h - 10, slide = (1 - k) * -W * .5;
        ctx.save(); ctx.globalAlpha = k; ctx.translate(slide, y); ctx.transform(1, 0, -.18, 1, 0, 0);
        const g = ctx.createLinearGradient(0, 0, W, 0); g.addColorStop(0, GIRLS[c.kind].color); g.addColorStop(.6, 'rgba(60,20,70,.85)'); g.addColorStop(1, 'rgba(60,20,70,0)');
        ctx.fillStyle = g; ctx.fillRect(-40, 0, W + 80, h); ctx.fillStyle = '#ffe28a'; ctx.fillRect(-40, 0, W + 80, 4); ctx.fillRect(-40, h - 4, W + 80, 4);
        if (im?.width) { const w = h * 1.5; ctx.save(); ctx.beginPath(); ctx.rect(24, 4, w, h - 8); ctx.clip(); const ih = w * im.height / im.width; ctx.drawImage(im, 24, -ih * .16, w, ih); ctx.restore(); }
        let z = Math.min(44, W * .062, h * .44); const room = W - (24 + h * 1.5 + 22) - 26 - h * .18, face = (n) => `700 ${n}px Fredoka, system-ui, sans-serif`;
        ctx.font = face(z); const wide = ctx.measureText(c.name).width; if (wide > room) { z *= room / wide; ctx.font = face(z); }
        ctx.lineJoin = 'round'; ctx.lineWidth = 8; ctx.strokeStyle = 'rgba(48,18,52,.9)'; ctx.fillStyle = '#fff6dc';
        const tx = 24 + h * 1.5 + 22; ctx.strokeText(c.name, tx, h * .76); ctx.fillText(c.name, tx, h * .76);
        ctx.font = `700 ${Math.min(20, W * .036, h * .24)}px Fredoka, system-ui, sans-serif`; ctx.lineWidth = 5; ctx.strokeText(c.note, tx, h * .28); ctx.fillStyle = '#ffd84a'; ctx.fillText(c.note, tx, h * .28);
        ctx.restore();
    }
}

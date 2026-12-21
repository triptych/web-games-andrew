// Aetherial Genesis — the side-view battle. The sim resolves a whole round at once; this scene replays its events
// one by one (a lunge, a spell, the hit, a number), keeping its own copy of every hp and mp bar so they change when
// the blow lands, not when the sim decided it. `busy` is true until the queue is played out. Never writes G.

import { ENEMIES, SPELLS, ITEMS } from '../sim/data.js';
import { stats } from '../sim/battle.js';
import { img, ready, ART } from '../assets.js';
import { Fx, glow, label, rnd, rr, FONT } from './fx.js';

export const VH = 360;              // virtual height; the width follows the stage's shape
const FOE_SLOTS = {
    1: [[0.27, 306]],
    2: [[0.17, 248], [0.34, 318]],
    3: [[0.13, 224], [0.31, 292], [0.16, 344]],
};
const PLAYED = new Set(['heroAct', 'foeAct', 'down', 'guard', 'divine', 'oblivion', 'mark', 'erase', 'round', 'rallyEnd', 'phase', 'win', 'lose', 'turn', 'say']);
const ease = (k) => 1 - Math.pow(1 - Math.min(1, Math.max(0, k)), 3);
const bump = (k) => Math.sin(Math.min(1, Math.max(0, k)) * Math.PI);

export class FightScene {
    constructor(cb) {
        this.cb = cb;               // { sfx(name, o), say(key), banner(text, kind), shake(n), flash(color, a) }
        this.fx = new Fx();
        this.queue = [];
        this.cur = null;
        this.B = null;
        this.t = 0;
        this.speed = 1;
        this.pick = null;           // { side: 'e' | 'h', list: [i], hover } while the UI asks for a target
        this.shakeAmt = 0;
        this.flashA = 0; this.flashC = '#fff';
        this.dark = 0;
    }

    get busy() { return !!this.cur || this.queue.length > 0; }

    // ------------------------------------------------------------------ setup
    begin(e, G) {
        this.fx.clear();
        this.queue.length = 0;
        this.cur = null;
        this.dark = 0;
        this.B = {
            kind: e.kind, bg: e.bg, phase: 1, result: null, mark: null, rally: false, active: null, divine: 0, deity: 0,
            foes: e.foes.map((f) => this._foe(f.key, f.name, f.hp, f.max)),
            party: G.party.map((h, i) => this._hero(G, h, e.party[i])),
        };
    }
    _foe(key, name, hp, max) {
        return { key, name, hp, max, size: ENEMIES[key].size, dead: hp > 0 ? 0 : 1, dying: false, flash: 0, ox: 0, oy: 0, fade: 1, wob: rnd() * 6 };
    }
    _hero(G, h, snap) {
        return { cls: h.cls, name: h.name, hp: snap ? snap.hp : h.hp, mp: snap ? snap.mp : h.mp, flash: 0, ox: 0, oy: 0, guard: false, cast: 0, wob: rnd() * 6, jump: 0 };
    }

    /** Rebuild from a saved fight (a reload mid-battle has no 'battle' event). */
    sync(G) {
        const B = G.battle;
        if (!B) { this.B = null; return; }
        this.begin({ kind: B.kind, bg: B.bg, foes: B.foes.map((f) => ({ key: f.key, name: f.name, hp: f.hp, max: f.max })), party: G.party.map((h) => ({ hp: h.hp, mp: h.mp })) }, G);
        this.B.phase = B.phase;
        this.B.result = B.result;
        this.B.mark = B.mark ? { ...B.mark } : null;
        this.B.rally = B.rally > 0;
        this.B.active = B.await;
    }

    onEvents(G, events) {
        for (const e of events) {
            if (e.type === 'battle') { this.begin(e, G); continue; }
            if (!this.B || !PLAYED.has(e.type)) continue;
            if (e.type === 'say' && !e.who.startsWith('lord')) continue;
            this.queue.push(e);
        }
    }

    /** Play everything still queued at once (tests, a skipped fight). */
    finish() {
        let n = 0;
        while ((this.cur || this.queue.length) && n++ < 2000) this.update(null, 10);
    }

    // ------------------------------------------------------------------ layout
    layout(w, h) {
        this.s = h / VH;
        this.VW = Math.max(400, w / this.s);
        this.w = w; this.h = h;
    }
    foePos(i) {
        const n = this.B.foes.length;
        const [fx, fy] = FOE_SLOTS[Math.min(3, n)][i] || FOE_SLOTS[3][2];
        return { x: this.VW * fx, y: fy };
    }
    heroPos(i) {
        const n = this.B.party.length;
        const top = n <= 2 ? 215 : n === 3 ? 176 : 160;
        return { x: this.VW * 0.69 + i * 30, y: top + i * (n <= 2 ? 70 : n === 3 ? 64 : 56) };
    }
    spriteSize(side, i) {
        const src = side === 'e' ? ART.mon(this.B.foes[i].key) : ART.hero(this.B.party[i].cls);
        const im = img(src);
        if (!ready(im)) return { w: 60, h: 80 };
        return { w: im.naturalWidth, h: im.naturalHeight };
    }
    /** Where to aim at a unit: its chest. */
    aim(side, i) {
        const p = side === 'e' ? this.foePos(i) : this.heroPos(i);
        const s = this.spriteSize(side, i);
        return { x: p.x, y: p.y - s.h * 0.5, top: p.y - s.h };
    }

    /** Which unit is under a client point, for picking targets by tap. */
    hitTest(canvas, cx, cy) {
        if (!this.B) return null;
        const r = canvas.getBoundingClientRect();
        const x = (cx - r.left) / this.s, y = (cy - r.top) / this.s;
        const cands = [];
        this.B.foes.forEach((f, i) => { if (f.hp > 0) cands.push({ side: 'e', i }); });
        this.B.party.forEach((h, i) => cands.push({ side: 'h', i }));
        let best = null, bd = Infinity;
        for (const c of cands) {
            const p = c.side === 'e' ? this.foePos(c.i) : this.heroPos(c.i);
            const s = this.spriteSize(c.side, c.i);
            const pad = 14;
            if (x < p.x - s.w / 2 - pad || x > p.x + s.w / 2 + pad || y < p.y - s.h - pad || y > p.y + pad) continue;
            const d = Math.hypot(x - p.x, y - (p.y - s.h / 2));
            if (d < bd) { bd = d; best = c; }
        }
        return best;
    }

    // ------------------------------------------------------------------ playback
    update(G, dt) {
        this.t += dt;
        const B = this.B;
        this.fx.update(dt);
        this.shakeAmt = Math.max(0, this.shakeAmt - dt * 30);
        this.flashA = Math.max(0, this.flashA - dt * 2.5);
        if (!B) return;
        for (const f of B.foes) {
            f.flash = Math.max(0, f.flash - dt * 4);
            if (f.dying) f.dead = Math.min(1, f.dead + dt * 1.4);
            if (f.fade < 1) f.fade = Math.min(1, f.fade + dt * 1.2);
        }
        for (const h of B.party) { h.flash = Math.max(0, h.flash - dt * 4); h.cast = Math.max(0, h.cast - dt * 2); }
        B.deity = Math.max(0, B.deity - dt * 0.6);
        if (B.result === 'lose') this.dark = Math.min(0.55, this.dark + dt * 0.5);
        // the queue, at the battle speed
        let budget = dt * this.speed;
        for (let guard = 0; guard < 200 && budget > 0; guard++) {
            if (!this.cur) {
                const e = this.queue.shift();
                if (!e) break;
                this.cur = this._start(e);
                if (!this.cur) continue;
            }
            const c = this.cur;
            const step = Math.min(budget, c.dur - c.t);
            c.t += step;
            budget -= step;
            while (c.steps.length && c.steps[0][0] <= c.t) c.steps.shift()[1]();
            if (c.tick) c.tick(c.t / c.dur);
            if (c.t >= c.dur) {
                while (c.steps.length) c.steps.shift()[1]();
                if (c.tick) c.tick(1);
                this.cur = null;
            }
        }
    }

    _start(e) {
        const B = this.B;
        const A = (dur, steps = [], tick = null) => ({ t: 0, dur, steps: steps.sort((a, b) => a[0] - b[0]), tick });
        switch (e.type) {
            case 'turn': B.active = e.i; return null;
            case 'round': for (const h of B.party) h.guard = false; return null;
            case 'rallyEnd': B.rally = false; return null;
            case 'say': this.cb.say(e.who); return null;
            case 'guard': {
                const h = B.party[e.i];
                h.guard = true;
                B.active = null;
                const p = this.aim('h', e.i);
                this.fx.burst(p.x, p.y, 14, { color: ['#9fd6ff', '#ffffff'], speed: 50, life: 0.5 });
                this.fx.float(p.x, p.top - 6, 'Guard', { color: '#9fd6ff', size: 9 });
                this.cb.sfx('guard');
                return A(0.45);
            }
            case 'heroAct': return this._heroAct(e);
            case 'foeAct': return this._foeAct(e);
            case 'down': {
                if (e.side === 'e') {
                    const f = B.foes[e.i];
                    f.dying = true;
                    const p = this.aim('e', e.i);
                    this.fx.burst(p.x, p.y, 34, { color: ['#c79bff', '#ffffff', '#6b3fa0'], speed: 70, life: 1, grav: -40, size: 2.6, shape: 'square' });
                    this.cb.sfx('dissolve');
                    return A(0.55);
                }
                const h = B.party[e.i];
                h.hp = 0;
                this.cb.sfx('hurt');
                return A(0.45);
            }
            case 'divine': return this._divine(e);
            case 'oblivion': {
                const p = this.aim('h', e.i);
                B.mark = { i: e.i, n: e.n };
                this.cb.banner('Oblivion', 'foe');
                this.cb.sfx('dark');
                this.fx.burst(p.x, p.top, 30, { color: ['#b26bff', '#000000', '#ff6bf0'], speed: 80, life: 0.9 });
                this.flash('#5b1a99', 0.5);
                return A(1.1);
            }
            case 'mark': B.mark = { i: e.i, n: e.n }; return A(0.25);
            case 'erase': {
                const h = B.party[e.i];
                B.mark = null;
                const p = this.aim('h', e.i);
                if (e.guarded) {
                    this.fx.float(p.x, p.top - 6, 'Resisted!', { color: '#9fd6ff', size: 10 });
                    this.fx.burst(p.x, p.y, 24, { color: ['#9fd6ff', '#fff'], speed: 90, life: 0.6 });
                    this.cb.sfx('guard');
                } else {
                    h.hp = e.hp;
                    h.flash = 1;
                    this.fx.float(p.x, p.top - 6, e.dmg, { color: '#d8a4ff', size: 14 });
                    this.fx.burst(p.x, p.y, 40, { color: ['#000', '#3a0a5c', '#b26bff'], speed: 120, life: 1, add: false });
                    this.cb.sfx('dark');
                    this.shake(8);
                }
                return A(0.9);
            }
            case 'phase': {
                const old = B.foes[0];
                old.dying = true;
                this.flash('#ffffff', 1);
                this.shake(12);
                this.cb.sfx('roar');
                const p = this.aim('e', 0);
                this.fx.burst(p.x, p.y, 80, { color: ['#b26bff', '#ffffff', '#ff6bf0', '#000'], speed: 180, life: 1.4 });
                return A(2.2, [
                    [0.9, () => {
                        B.foes = [this._foe(e.key, e.name, e.hp, e.max)];
                        B.foes[0].fade = 0;
                        B.phase = e.phase;
                        B.mark = null;
                        this.flash('#7d2bd1', 0.8);
                        this.cb.banner(e.name, 'boss');
                    }],
                ]);
            }
            case 'win': {
                B.result = 'win';
                B.active = null;
                B.mark = null;
                this.cb.sfx('fanfare');
                if (B.kind === 'lord') this.cb.say('lord-defeat');
                return A(1.4, [], (k) => { for (const h of B.party) h.jump = h.hp > 0 ? Math.abs(Math.sin(k * Math.PI * 3)) * 12 * (1 - k) : 0; });
            }
            case 'lose': B.result = 'lose'; B.active = null; return A(1.4);
        }
        return null;
    }

    _hit(hit, o = {}) {
        const B = this.B;
        const unit = hit.side === 'e' ? B.foes[hit.i] : B.party[hit.i];
        if (!unit) return;
        unit.hp = hit.hp;
        unit.flash = 1;
        const p = this.aim(hit.side, hit.i);
        const big = hit.crit || hit.dmg >= 60;
        this.fx.float(p.x + rr(-6, 6), p.top - 4, hit.dmg, { color: hit.side === 'h' ? '#ffffff' : (hit.crit ? '#ffe14d' : '#ffffff'), size: hit.crit ? 16 : 13 });
        if (hit.crit) this.fx.float(p.x, p.top - 22, 'Critical!', { color: '#ffe14d', size: 8, life: 0.9 });
        if (hit.armored) this.fx.float(p.x, p.top - 22, 'Armour', { color: '#b8b8c8', size: 8, life: 0.9 });
        if (hit.guarded) this.fx.float(p.x, p.top - 22, 'Guard', { color: '#9fd6ff', size: 8, life: 0.9 });
        if (!o.quiet) this.fx.burst(p.x, p.y, big ? 18 : 10, { color: o.color || ['#ffffff', '#ffe9a0'], speed: big ? 130 : 90, life: 0.4, shape: 'spark', size: 2.2 });
        if (big) this.shake(hit.crit ? 7 : 5);
        else if (hit.side === 'h') this.shake(3);
        this.cb.sfx(hit.crit ? 'crit' : o.sound || (hit.side === 'h' ? 'hurt' : 'hit'));
    }

    _heal(h, mp = false) {
        const B = this.B;
        const u = B.party[h.i];
        if (!u) return;
        // show what was really restored (a full hero gains nothing)
        const gain = h.mp !== undefined ? h.mp - u.mp : h.hp - Math.max(0, u.hp);
        if (h.mp !== undefined) u.mp = h.mp;
        if (h.hp !== undefined) u.hp = h.hp;
        const p = this.aim('h', h.i);
        if (gain > 0 || h.revived) this.fx.float(p.x, p.top - 4, h.revived ? 'Revived' : gain, { color: h.mp !== undefined ? '#8fd0ff' : '#7dff9a', size: h.revived ? 10 : 13 });
        this.fx.burst(p.x, p.y + 10, 18, { color: h.mp !== undefined ? ['#8fd0ff', '#ffffff'] : ['#7dff9a', '#ffffff', '#fff3a0'], speed: 30, life: 1, grav: -60, size: 2 });
    }

    _heroAct(e) {
        const B = this.B;
        const hero = B.party[e.src];
        B.active = null;
        if (e.mp !== undefined) hero.mp = e.mp;
        const t0 = e.hits[0];
        const tgt = t0 ? this.aim(t0.side, t0.i) : null;
        const me = this.heroPos(e.src);
        const steps = [];
        if (e.act === 'attack') {
            const dx = tgt ? Math.min(-30, tgt.x + 50 - me.x) : -30;
            for (const h of e.hits) steps.push([0.24, () => this._hit(h)]);
            this.cb.sfx('whoosh');
            return { t: 0, dur: 0.7, steps, tick: (k) => { hero.ox = dx * (k < 0.35 ? ease(k / 0.35) : 1 - ease((k - 0.35) / 0.45)); } };
        }
        if (e.act === 'item') {
            const I = ITEMS[e.item];
            this.cb.banner(I.name, 'hero');
            hero.cast = 1;
            for (const h of e.heals) steps.push([0.35, () => { this._heal(h); this.cb.sfx('heal'); }]);
            return { t: 0, dur: 0.8, steps: steps.sort((a, b) => a[0] - b[0]) };
        }
        // magic
        const S = SPELLS[e.spell];
        this.cb.banner(S.name, 'hero');
        hero.cast = 1;
        if (rnd() < 0.35) this.cb.say(`${hero.cls}-cry`, { chance: 1 });
        const at = (k) => k;
        switch (e.spell) {
            case 'power': case 'twin': case 'shadow': {
                const dx = tgt ? Math.min(-30, tgt.x + 55 - me.x) : -30;
                e.hits.forEach((h, k) => steps.push([0.28 + k * 0.18, () => { this._hit(h, { color: e.spell === 'shadow' ? ['#7a6bff', '#fff'] : ['#fff', '#ffcf6b'] }); if (e.spell === 'power') this.shake(8); }]));
                if (e.spell === 'shadow') this.fx.burst(me.x, me.y - 40, 24, { color: ['#3a2a6a', '#7a6bff'], speed: 60, life: 0.5, add: false });
                this.cb.sfx(e.spell === 'power' ? 'whoosh' : 'whoosh');
                const dur = 0.75 + (e.hits.length - 1) * 0.18;
                return { t: 0, dur, steps, tick: (k) => {
                    const kk = k * dur;
                    hero.ox = dx * (kk < 0.26 ? ease(kk / 0.26) : kk < dur - 0.3 ? 1 : 1 - ease((kk - (dur - 0.3)) / 0.3));
                    hero.oy = e.spell === 'shadow' ? -bump(k) * 10 : 0;
                } };
            }
            case 'fire': {
                steps.push([0.25, () => this.cb.sfx('fire')]);
                for (const h of e.hits) steps.push([0.6, () => { this._hit(h, { color: ['#ff9a3d', '#ffe14d', '#ff4d2e'], sound: 'fire' }); const p = this.aim('e', h.i); this.fx.burst(p.x, p.y, 30, { color: ['#ff9a3d', '#ffe14d', '#ff4d2e'], speed: 110, life: 0.6 }); }]);
                const from = { x: me.x - 30, y: me.y - 50 };
                return { t: 0, dur: 0.95, steps, tick: (k) => {
                    if (k > 0.25 && k < 0.62 && tgt) {
                        const q = (k - 0.25) / 0.37;
                        const x = from.x + (tgt.x - from.x) * q, y = from.y + (tgt.y - from.y) * q - bump(q) * 30;
                        this.fx.burst(x, y, 3, { color: ['#ffb23d', '#ff5a1f', '#ffe680'], speed: 20, life: 0.3, size: 3.2 });
                    }
                } };
            }
            case 'firestorm': {
                this.cb.sfx('fire');
                e.hits.forEach((h, k) => steps.push([0.4 + k * 0.12, () => {
                    const p = this.aim('e', h.i);
                    this.fx.burst(p.x, p.y + 30, 40, { color: ['#ff9a3d', '#ffe14d', '#ff4d2e'], speed: 80, life: 0.9, grav: -200, dir: -Math.PI / 2, spread: 0.8, size: 3 });
                    this._hit(h, { quiet: true, sound: 'fire' });
                }]));
                return { t: 0, dur: 1.2, steps };
            }
            case 'holy': {
                this.cb.sfx('holy');
                const p = tgt;
                for (const h of e.hits) steps.push([0.5, () => { this._hit(h, { color: ['#fffbe0', '#ffe680'], sound: 'holy' }); if (e.broke) { this.fx.float(p.x, p.top - 26, 'Armour broken!', { color: '#ffe680', size: 8, life: 1.4 }); this.shake(6); } }]);
                return { t: 0, dur: 1.0, steps, tick: (k) => {
                    if (p && k > 0.2 && k < 0.7) this.fx.burst(p.x + rr(-8, 8), p.top - 40 + rr(0, 60), 2, { color: ['#fffbe0', '#ffe680'], speed: 160, life: 0.3, dir: Math.PI / 2, spread: 0.1, shape: 'spark', size: 2 });
                } };
            }
            case 'heal': case 'raise': {
                this.cb.sfx('heal');
                for (const h of e.heals) steps.push([0.45, () => this._heal(h)]);
                if (e.spell === 'raise') this.flash('#fffbe0', 0.5);
                return { t: 0, dur: 0.9, steps };
            }
            case 'rally': {
                B.rally = true;
                this.cb.sfx('rally');
                steps.push([0.3, () => B.party.forEach((u, i) => { if (u.hp > 0) { const p = this.aim('h', i); this.fx.burst(p.x, p.y + 20, 16, { color: ['#ff6b4d', '#ffcf6b'], speed: 40, life: 0.9, grav: -90 }); } })]);
                steps.push([0.35, () => this.fx.float(me.x, me.y - 90, 'Rally!', { color: '#ffcf6b', size: 11 })]);
                return { t: 0, dur: 0.9, steps };
            }
        }
        for (const h of e.hits) steps.push([at(0.3), () => this._hit(h)]);
        return { t: 0, dur: 0.7, steps };
    }

    _foeAct(e) {
        const B = this.B;
        const f = B.foes[e.src];
        if (!f) return null;
        const me = this.foePos(e.src);
        const t0 = e.hits[0];
        const tgt = t0 ? this.aim('h', t0.i) : null;
        const steps = [];
        if (e.name) {
            this.cb.banner(e.name, 'foe');
            const mag = e.kind === 'mag';
            this.cb.sfx(mag ? 'dark' : 'roar');
            if (e.all) this.flash(mag ? '#7d2bd1' : '#ffffff', 0.35);
            e.hits.forEach((h, k) => steps.push([0.6 + k * 0.08, () => {
                const p = this.aim('h', h.i);
                this.fx.burst(p.x, p.y, 20, { color: mag ? ['#b26bff', '#ff6bf0', '#fff'] : ['#ffffff', '#ffcf6b'], speed: 100, life: 0.5 });
                this._hit(h);
            }]));
            const dx = e.all ? 30 : tgt ? Math.max(30, tgt.x - 70 - me.x) : 30;
            return { t: 0, dur: 1.15, steps, tick: (k) => { f.ox = dx * (k < 0.5 ? ease(k / 0.5) : 1 - ease((k - 0.55) / 0.4)); } };
        }
        for (const h of e.hits) steps.push([0.3, () => this._hit(h)]);
        const dx = tgt ? Math.max(30, tgt.x - 70 - me.x) : 30;
        this.cb.sfx('whoosh');
        return { t: 0, dur: 0.75, steps, tick: (k) => { f.ox = dx * (k < 0.4 ? ease(k / 0.4) : 1 - ease((k - 0.4) / 0.45)); } };
    }

    _divine(e) {
        const B = this.B;
        B.deity = 1;
        B.mark = e.dispel ? null : B.mark;
        this.cb.banner('Divine Intervention', 'divine');
        this.cb.sfx('divine');
        this.flash('#fffbe0', 0.9);
        const steps = [];
        steps.push([0.5, () => { for (const h of e.heals) this._heal(h); }]);
        e.hits.forEach((h, k) => steps.push([0.8 + k * 0.1, () => {
            const p = this.aim('e', h.i);
            this.fx.burst(p.x, p.y, 40, { color: ['#fffbe0', '#ffe680', '#ffffff'], speed: 140, life: 0.8 });
            this._hit(h, { quiet: true, sound: 'holy' });
        }]));
        if (e.broke) steps.push([1.0, () => { const p = this.aim('e', 0); this.fx.float(p.x, p.top - 26, 'Armour broken!', { color: '#ffe680', size: 8, life: 1.4 }); this.shake(8); }]);
        return { t: 0, dur: 1.8, steps, tick: (k) => {
            if (k < 0.7) for (let n = 0; n < 3; n++) this.fx.burst(this.VW * 0.5 + rr(-90, 90), rr(-10, 40), 1, { color: '#fff3c0', speed: 60, life: 0.9, grav: 80, size: 1.6 });
        } };
    }

    shake(n) { this.shakeAmt = Math.max(this.shakeAmt, n); this.cb.shake?.(n); }
    flash(c, a) { this.flashC = c; this.flashA = Math.max(this.flashA, a); }

    // ------------------------------------------------------------------ draw
    draw(ctx, G, w, h) {
        this.layout(w, h);
        const B = this.B;
        ctx.fillStyle = '#05060f';
        ctx.fillRect(0, 0, w, h);
        if (!B) return;
        const s = this.s;
        ctx.save();
        if (this.shakeAmt > 0) ctx.translate((rnd() - 0.5) * this.shakeAmt * s, (rnd() - 0.5) * this.shakeAmt * s);
        // the backdrop, cover-fitted
        const bg = img(ART.bg(B.bg));
        if (ready(bg)) {
            const k = Math.max(w / bg.naturalWidth, h / bg.naturalHeight);
            const bw = bg.naturalWidth * k, bh = bg.naturalHeight * k;
            ctx.drawImage(bg, (w - bw) / 2, (h - bh) * 0.6, bw, bh);
        }
        const fog = ctx.createLinearGradient(0, h * 0.55, 0, h);
        fog.addColorStop(0, 'rgba(0,0,0,0)'); fog.addColorStop(1, 'rgba(0,0,0,0.35)');
        ctx.fillStyle = fog; ctx.fillRect(0, 0, w, h);

        ctx.scale(s, s);
        // the foes, back to front
        const order = B.foes.map((f, i) => i).sort((a, b) => this.foePos(a).y - this.foePos(b).y);
        for (const i of order) this._drawFoe(ctx, i);
        B.party.forEach((u, i) => this._drawHero(ctx, G, i));
        this._drawPick(ctx);
        if (B.deity > 0) this._drawDeity(ctx);
        this.fx.draw(ctx);
        ctx.restore();
        if (this.flashA > 0) { ctx.globalAlpha = this.flashA * 0.7; ctx.fillStyle = this.flashC; ctx.fillRect(0, 0, w, h); ctx.globalAlpha = 1; }
        if (this.dark > 0) { ctx.fillStyle = `rgba(30, 0, 10, ${this.dark})`; ctx.fillRect(0, 0, w, h); }
    }

    _drawFoe(ctx, i) {
        const f = this.B.foes[i];
        if (f.dead >= 1) return;
        const p = this.foePos(i);
        const im = img(ART.mon(f.key));
        if (!ready(im)) return;
        const iw = im.naturalWidth, ih = im.naturalHeight;
        const x = p.x + f.ox, y = p.y + f.oy;
        const breathe = 1 + Math.sin(this.t * 2 + f.wob) * 0.012;
        // shadow
        ctx.fillStyle = 'rgba(0,0,0,0.35)';
        ctx.beginPath(); ctx.ellipse(x, y - 2, iw * 0.36, 7, 0, 0, Math.PI * 2); ctx.fill();
        const a = f.fade * (1 - f.dead);
        if (ENEMIES[f.key].chaos && ENEMIES[f.key].boss) {
            // the Chaos Lord wears a violet aura; the Avatar's black body needs it to be seen at all
            const outline = tinted(ART.mon(f.key), f.key === 'lord3' ? '#c070ff' : '#8a3dff');
            if (outline) {
                ctx.save();
                ctx.globalAlpha = a * (0.55 + 0.25 * Math.sin(this.t * 3));
                ctx.globalCompositeOperation = 'lighter';
                for (const [dx, dy] of [[-3, 0], [3, 0], [0, -3], [0, 2], [-2, -2], [2, -2]]) ctx.drawImage(outline, x - iw / 2 + dx, y - ih * breathe + dy, iw, ih * breathe);
                ctx.restore();
            }
            glow(ctx, x, y - ih * 0.5, ih * 0.7, 'rgba(120, 30, 200, 0.7)', 0.35 * a);
        }
        if (f.dead > 0) {
            // dissolve: the sprite comes apart in drifting rows
            const rows = 24;
            for (let r = 0; r < rows; r++) {
                const sy = (ih / rows) * r;
                const off = (rnd() - 0.5) * f.dead * 30;
                ctx.globalAlpha = Math.max(0, a * (1 - f.dead * (0.4 + (r / rows) * 0.8)));
                ctx.drawImage(im, 0, sy, iw, ih / rows + 1, x - iw / 2 + off, y - ih + sy - f.dead * 10, iw, ih / rows + 1);
            }
            ctx.globalAlpha = 1;
            return;
        }
        ctx.globalAlpha = a;
        ctx.drawImage(im, x - iw / 2, y - ih * breathe, iw, ih * breathe);
        if (f.flash > 0) {
            const wht = tinted(ART.mon(f.key), '#ffffff');
            if (wht) { ctx.globalAlpha = f.flash * 0.85 * a; ctx.drawImage(wht, x - iw / 2, y - ih * breathe, iw, ih * breathe); }
        }
        ctx.globalAlpha = 1;
    }

    _drawHero(ctx, G, i) {
        const u = this.B.party[i];
        const p = this.heroPos(i);
        const im = img(ART.hero(u.cls));
        if (!ready(im)) return;
        const iw = im.naturalWidth, ih = im.naturalHeight;
        const active = this.B.active === i && !this.busy && !this.B.result;
        const x = p.x + u.ox - (active ? 16 : 0), y = p.y + u.oy - u.jump;
        ctx.fillStyle = 'rgba(0,0,0,0.35)';
        ctx.beginPath(); ctx.ellipse(p.x + u.ox, p.y - 1, iw * 0.4, 5, 0, 0, Math.PI * 2); ctx.fill();
        if (u.hp <= 0) {
            // fallen: lying on the ground, dimmed
            ctx.save();
            ctx.globalAlpha = 0.55;
            ctx.translate(x, y - 8);
            ctx.rotate(-Math.PI / 2 * 0.92);
            ctx.drawImage(im, -iw / 2, -ih * 0.5, iw, ih);
            ctx.restore();
            return;
        }
        if (this.B.rally) glow(ctx, x, y - ih * 0.4, ih * 0.6, 'rgba(255, 110, 70, 0.6)', 0.3 + 0.1 * Math.sin(this.t * 5 + i));
        if (u.cast > 0) glow(ctx, x - 10, y - ih * 0.6, 34, 'rgba(255, 240, 180, 0.9)', u.cast * 0.6);
        const bob = Math.sin(this.t * 2.4 + u.wob) * 0.8;
        ctx.drawImage(im, x - iw / 2, y - ih + bob, iw, ih);
        if (u.flash > 0) {
            const red = tinted(ART.hero(u.cls), '#ff4040');
            if (red) { ctx.globalAlpha = u.flash * 0.7; ctx.drawImage(red, x - iw / 2, y - ih + bob, iw, ih); ctx.globalAlpha = 1; }
        }
        if (u.guard) {
            ctx.strokeStyle = `rgba(150, 210, 255, ${0.5 + 0.2 * Math.sin(this.t * 6)})`;
            ctx.lineWidth = 2;
            ctx.beginPath(); ctx.ellipse(x, y - ih * 0.45, iw * 0.55, ih * 0.58, 0, 0, Math.PI * 2); ctx.stroke();
        }
        // low hp: a hero kneels a little and pants
        const mx = stats(G, G.party[i]).hp;
        if (u.hp < mx * 0.25) label(ctx, '!', x + iw * 0.4, y - ih - 2 + Math.sin(this.t * 8) * 1.5, 9, '#ff7070');
        if (active) {
            const by = y - ih - 12 + Math.sin(this.t * 6) * 3;
            ctx.fillStyle = '#fff';
            ctx.beginPath(); ctx.moveTo(x - 6, by - 6); ctx.lineTo(x + 6, by - 6); ctx.lineTo(x, by + 2); ctx.closePath(); ctx.fill();
            ctx.strokeStyle = '#1b2a8a'; ctx.lineWidth = 1.5; ctx.stroke();
        }
        if (this.B.mark && this.B.mark.i === i) {
            const mx2 = x, my = y - ih - 26;
            glow(ctx, mx2, my, 22, 'rgba(180, 80, 255, 0.9)', 0.7);
            ctx.strokeStyle = '#e0b0ff'; ctx.lineWidth = 1.5;
            ctx.beginPath(); ctx.ellipse(mx2, my, 11, 6, 0, 0, Math.PI * 2); ctx.stroke();
            ctx.fillStyle = '#2a0040'; ctx.beginPath(); ctx.arc(mx2, my, 3.5, 0, Math.PI * 2); ctx.fill();
            label(ctx, String(this.B.mark.n), mx2 + 16, my - 6, 8, '#ffb0ff');
        }
    }

    _drawPick(ctx) {
        const P = this.pick;
        if (!P || this.busy) return;
        for (const i of P.list) {
            const a = this.aim(P.side, i);
            const sz = this.spriteSize(P.side, i);
            const hov = P.hover === i;
            const bx = P.side === 'e' ? a.x + sz.w * 0.45 + 8 : a.x - sz.w * 0.5 - 8;
            const bob = Math.sin(this.t * 8) * 3 * (P.side === 'e' ? 1 : -1);
            ctx.save();
            ctx.translate(bx + bob, a.y);
            if (P.side === 'h') ctx.scale(-1, 1);
            ctx.fillStyle = hov ? '#ffe14d' : '#ffffff';
            ctx.strokeStyle = '#1b2a8a';
            ctx.lineWidth = 2;
            ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(14, -8); ctx.lineTo(14, 8); ctx.closePath();
            ctx.fill(); ctx.stroke();
            ctx.restore();
        }
    }

    _drawDeity(ctx) {
        const k = this.B.deity;
        const cx = this.VW * 0.5;
        // a column of light and the goddess within it
        const g = ctx.createLinearGradient(cx - 80, 0, cx + 80, 0);
        g.addColorStop(0, 'rgba(255,245,200,0)'); g.addColorStop(0.5, `rgba(255,245,200,${0.45 * k})`); g.addColorStop(1, 'rgba(255,245,200,0)');
        ctx.fillStyle = g;
        ctx.fillRect(cx - 80, 0, 160, VH);
        const im = img(ART.god('deity'));
        if (ready(im)) {
            ctx.globalAlpha = Math.min(1, k * 1.6);
            const y = 20 + (1 - k) * -20;
            ctx.drawImage(im, cx - im.naturalWidth / 2, y, im.naturalWidth, im.naturalHeight);
            ctx.globalAlpha = 1;
        }
        glow(ctx, cx, 70, 110, 'rgba(255, 240, 190, 0.9)', k * 0.6);
    }
}

// ------------------------------------------------------------------ tinted copies of sprites (flashes, outlines)
const tints = new Map();
function tinted(src, color) {
    const key = src + color;
    let c = tints.get(key);
    if (c) return c;
    const im = img(src);
    if (!ready(im)) return null;
    c = document.createElement('canvas');
    c.width = im.naturalWidth; c.height = im.naturalHeight;
    const g = c.getContext('2d');
    g.drawImage(im, 0, 0);
    g.globalCompositeOperation = 'source-in';
    g.fillStyle = color;
    g.fillRect(0, 0, c.width, c.height);
    tints.set(key, c);
    return c;
}

export { FONT };

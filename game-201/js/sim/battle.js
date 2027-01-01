// The day: an auto-battle on one lane. Pure. Units refer to each other by id, so a battle saves as plain data.

import { tiredFoes, LANE, ENCORE, BREAK, CRAFT, TWELVE, EARLY, GENTLE, KEEN } from '../config.js';
import { rnd, range, int, pick } from '../rng.js';
import { extras, talent } from './troupe.js';
import { GIRLS, MONS, waves, rulesOf, pairOf } from './data.js';

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
/** Half of a big monster's width: fighters stop at its edge, not inside it. */
export const bulk = (u) => (u.side === 1 ? Math.max(0, MONS[u.kind].size * (u.elite ? 1.45 : 1) * (u.scale || 1) * .34 - 30) : 0);
const reach = (u, t) => u.range + bulk(t) + bulk(u);
const SLOT = [[LANE.front, .3], [LANE.front - 30, .78], [LANE.back, .12], [LANE.back - 30, .6]];    // x, depth 0..1

export const levelMul = (lv) => 1 + .08 * (lv - 1);
export const starMul = (s) => 1 + .25 * (s - 1);
/** Monsters grow quickly while the squad is learning, then steadily, then without end after the Gala. */
const grow = (stage, a, b, c) => Math.pow(a, Math.min(stage, 12) - 1) * Math.pow(b, Math.max(0, Math.min(stage, 20) - 12)) * Math.pow(c, Math.max(0, stage - 20));
const TOUGH = [1, 1.1, 1.2, 1.25, 1.2];
/** Props, talents, bonds and tags arrive along the road; the foes have to keep up. */
const ramp = (stage, by) => 1 + by * Math.min(1, Math.max(0, stage - 4) / 14);
export const foeHp = (stage) => ramp(stage, .85) * grow(stage, 1.2, 1.055, 1.055) * (TOUGH[stage - 1] ?? 1.2);
/** The first week has to bite: without this nobody was ever in danger before stage 7. */
const BITE = [1.9, 2.9, 3.6, 4.7, 2.4, 1.9, 1.6, 1.4, 1.35, 1.35, 1.35];
export const foeAtk = (stage) => ramp(stage, .9) * grow(stage, 1.14, 1.025, 1.04) * (BITE[stage - 1] ?? 1.32);

/** A girl's numbers for a battle: level, stars, last night's morale and the row she stands in. */
export function girlStats(G, id, slot = -1) {
    const d = GIRLS[id], o = G.girls[id] || { lv: 1, star: 1 }, k = levelMul(o.lv) * starMul(o.star);
    const m = (G.morale[id] || 0) * (o.tired ? .5 : 1), b = d.morale, on = (key) => (b.key === key ? b.v * m : 0);
    const back = slot >= 2, x = extras(G, id);
    return {
        max: Math.round(d.hp * k * (1 + on('hp') + x.hp)), atk: d.atk * k * (1 + on('atk') + x.atk) * (back ? 1.15 : 1) * (G.treats.apple ? 1.15 : 1),
        int: d.int / (1 + on('aspd') + x.aspd), crit: d.crit + on('crit') + x.crit, manaGain: 1 + on('mana') + x.mana, guard: (slot >= 0 && !back ? .8 : 1) * (1 - Math.min(.4, x.guard)),
    };
}

/** How much harder foes hit a squad that is ahead of its stage. */
export function keen(G) { const s = G.stage, S = G.squad.filter(Boolean); if (G.story || s < KEEN.from || s > KEEN.to) return 1; const lv = S.reduce((a, g) => a + G.girls[g].lv, 0) / S.length; return Math.min(KEEN.cap, 1 + KEEN.per * Math.max(0, lv - s)); }

export function startBattle(G) {
    const B = G.battle = { t: 0, stage: G.stage, wave: 0, mode: 'march', timer: 1.4, units: [], shots: [], zones: [], queue: [], nid: 1, soft: !!G.story, weary: tiredFoes(G.lost), keen: keen(G), scroll: 0, gold: 0, hurt: {}, want: {}, list: waves(G.stage), rules: rulesOf(G.stage), combo: { n: 0, t: -9 }, last: null, best: 0, breaks: 0, fool: { laughed: 0, clang: 0, swat: 0, emptied: 0, slam: 0 }, song: rulesOf(G.stage).includes('choir'), charm: null, hard: G.stage >= CRAFT.from };
    const fog = B.rules.includes('fog'), slow = B.rules.includes('frost') ? 1.2 : 1;
    G.squad.forEach((id, slot) => {
        if (!id) return;
        const d = GIRLS[id], s = girlStats(G, id, slot), [x, y] = SLOT[slot], tired = G.girls[id].tired;
        B.units.push({
            id: B.nid++, kind: id, side: 0, slot, x: x - 260, home: x, y, face: 1, hp: Math.round(s.max * (tired ? .85 : 1)), gown: G.girls[id].gown === 1, ...s, int: s.int * slow, manaGain: s.manaGain * (B.rules.includes('echo') ? 1.4 : 1) * (G.stage <= EARLY.until ? EARLY.fill : 1), range: fog && d.range > 200 ? d.range * .7 : d.range, spd: d.spd, shot: d.shot, star: G.girls[id].star,
            mana: Math.max(G.treats.lemon ? 50 : 0, B.hard && B.rules.includes('elite') ? (G.stage < 10 ? 15 : CRAFT.head) : 0, EARLY.mana[G.stage - 1] || 0), ready: 0, cd: range(G, .1, .5), shield: 0, haste: 0, slow: 0, conf: 0, stun: 0, wind: 0, tgt: 0, pose: 'walk', pt: 0,
        });
    });
    if (B.rules.includes('cart')) { const max = Math.round(420 * foeAtk(G.stage) / BITE[Math.min(10, G.stage - 1)]); B.units.push({ id: B.nid++, kind: 'cart', pet: 1e6, cart: true, side: 0, slot: -1, x: 60, home: 240, y: .5, face: 1, hp: max, max, atk: 0, int: 9, crit: 0, guard: 1, range: 0, spd: 0, shot: null, mana: 0, manaGain: 0, cd: 9, shield: 0, haste: 0, slow: 0, conf: 0, stun: 0, wind: 0, tgt: 0, pose: 'idle', pt: 0 }); }
    G.phase = 'battle';
    G.events.push({ type: 'battle', stage: G.stage });
}

function spawnWave(G) {
    const B = G.battle, list = B.list[B.wave];
    list.forEach(([kind, elite, tag], i) => {
        const x = tag === 'behind' ? 40 - i * 40 : LANE.spawn + i * 75 + (MONS[kind].range > 200 ? 120 : 0);
        const u = addFoe(G, kind, x, MONS[kind].boss ? .12 : list.length === 1 ? .5 : .1 + .8 * ((i * .618 + .2) % 1), elite);
        if (tag === 'behind') u.face = 1;
        if (tag === 'thief') { u.thief = 12; u.x = LANE.spawn - 330; u.hp = u.max = Math.round(u.max * 1.9); }
    });
    // one of them has a bubble charm: it shelters them all until the right girl's Encore pops it
    if (B.hard && !B.song && B.stage % 5 && B.wave % 2 && B.wave < B.list.length - 1) {
        const mine = alive(B, 0).filter((u) => u.slot >= 0), F = alive(B, 1).filter((f) => !f.thief && f.x > 300), f = F.length && pick(G, F), g = mine.sort((a, b) => a.mana - b.mana)[0];                    // always the one who is furthest from ready: that is the question
        if (f && g) { B.charm = { by: f.id, does: GIRLS[g.kind].does, t: CRAFT.charm }; for (const u of mine) if (GIRLS[u.kind].does === B.charm.does) u.mana = Math.min(ENCORE.max, u.mana + CRAFT.keen); say(G, 'charm', f, { does: B.charm.does }); for (const k in B.want) if (GIRLS[k].does !== B.charm.does) delete B.want[k]; }          // nobody's Encore is fed to it unasked: her bar stays full
    }
    if (G.treats.pie) { const s = B.units.find((u) => u.side === 0 && !u.pet && u.hp > 0); for (const f of alive(B, 1)) { f.slow = 4; if (s) hurt(G, s, f, .8, { fx: 'club' }); } }
    G.events.push({ type: 'wave', n: B.wave + 1, of: B.list.length, boss: !!MONS[list[0][0]].boss, kind: list[0][0], elite: !!list[0][1], name: MONS[list[0][0]].name });
}
function addFoe(G, kind, x, y, elite) {
    const B = G.battle, d = MONS[kind], h = foeHp(B.stage) * (elite ? (B.hard ? CRAFT.big : 3) : 1) * (B.soft ? GENTLE.hp : 1) * B.weary * (B.hard && B.stage % 5 && !G.auto ? CRAFT.tough : 1), a = foeAtk(B.stage) * (elite ? 1.3 : 1) * (B.soft ? GENTLE.atk : 1) * B.weary * (B.keen || 1) * (B.hard && B.stage % 5 && !G.auto ? CRAFT.bite : 1);
    const max = Math.round(d.hp * h);
    const u = {
        id: B.nid++, kind, side: 1, slot: -1, x, y, face: -1, hp: max, max, atk: d.atk * a, int: d.int * (B.rules.includes('frost') ? 1.2 : 1), crit: .05, guard: 1, range: d.range * (elite ? 1.2 : 1) * (d.range > 200 && B.rules.includes('fog') ? .7 : 1), spd: d.spd, shot: d.shot || null,
        big: !!(elite || d.boss), elite: !!elite, mana: 0, manaGain: 0, cd: range(G, .3, 1), sp: d.special ? d.special * .6 : elite && B.stage > 1 ? (B.hard && !B.wave ? 8 : 4.5) : 0,
        shield: 0, haste: 0, slow: 0, conf: 0, stun: 0, wind: 0, tgt: 0, pose: 'idle', pt: 0,
    };
    if (d.boss) Object.assign(u, { boss: true, brk: 0, brkMax: BREAK.full, broken: 0, tell: 0, phase: 1, tricks: tricksOf(kind, B.stage), turn: 0 }); else if (elite) u.tell = 0;
    B.units.push(u);
    return u;
}

/** What each boss does to spoil a habit. On the endless road each has borrowed one from another. */
const TRICK = { 'boss-toad': 'bluff', 'boss-clock': 'twelve', 'boss-duke': 'greed' };
function tricksOf(kind, stage) { const T = TRICK[kind] ? [TRICK[kind]] : [], K = Object.values(TRICK).filter((k) => !T.includes(k)); if (stage > 20) T.push(K[(stage / 5 | 0) % K.length]); return T; }
/** Is this the moment? Five for a real wind-up, nothing for a bluff or while the Duke has his eye on a full bar that is still there, and Clockwork's guard only opens at twelve. */
/** Inside one of the two openings as the hand passes twelve. A boss without a clock is always open. */
export const atTwelve = (f) => { if (!f.tricks?.includes('twelve')) return true; const t = TWELVE.tell - f.tell; return TWELVE.open.some(([a, b]) => t >= a && t <= b); };
/** Would her Encore be right at this moment of his wind-up? False too while nobody could know, because he may be bluffing. */
/** Between bosses: should she play now, hold, or go first? For the portraits. */
export function cue(B, u) {
    if (!B.hard) return B.units.some((q) => q.elite && q.hp > 0 && q.tell > 0) ? 'now' : '';
    if (B.charm) return GIRLS[u.kind].does === B.charm.does ? 'now' : 'hold';
    const f = B.units.find((q) => q.elite && q.hp > 0 && q.tell > 0);
    if (f) return f.tell <= CRAFT.perfect ? 'now' : 'hold';
    // he is about to: the last full bar is kept back for him
    return soonBig(B) && B.units.filter((q) => !q.side && q.slot >= 0 && q.hp > 0 && q.mana >= 100).length < 2 ? 'hold' : '';
}
/** A Big one on his feet who will wind up within a few seconds. */
const soonBig = (B) => B.hard && B.units.some((q) => q.elite && q.hp > 0 && !(q.broken > 0) && !(q.stun > 0) && !(q.tell > 0) && q.sp < CRAFT.warn);
export const safe4 = (f, u) => f.tell > 0 && !f.feint && atTwelve(f) && (f.mark ? f.mark === u.id : !(f.tricks?.includes('bluff') && f.turn > 1));
/** And the same for the plate, in words. */
function craftOf(B) {
    const c = B.charm, f = B.units.find((q) => q.elite && q.hp > 0 && q.tell > 0);
    if (c) { const N = B.units.filter((q) => !q.side && q.slot >= 0 && q.hp > 0 && GIRLS[q.kind].does === c.does).sort((a, b) => b.mana - a.mana), n = N[0] && GIRLS[N[0].kind].name; return n ? (N[0].mana >= 100 ? ['now', `A bubble! ${n} pops it!`] : ['want', `A bubble! Wait for ${n}…`]) : ['wait', '']; }
    const ready = B.units.some((q) => !q.side && q.slot >= 0 && q.hp > 0 && q.mana >= 100 && !(q.stun > 0));
    if (f && !ready) return ['wait', 'Nobody is ready. Brace!'];
    if (f) return !B.hard ? ['now', 'Big move coming: Encore now!'] : f.tell <= CRAFT.perfect ? ['now', 'NOW! Encore!'] : ['wait', 'Wait for the gold ring…'];
    if (B.units.some((q) => q.elite && q.broken > 0 && q.hp > 0)) return ['done', 'He is down! Double damage!'];
    return soonBig(B) ? ['wait', ready ? 'Get ready… keep one Encore!' : 'Get ready…'] : ['wait', ''];
}
/** What the boss asks of the player, in one place: the plate, its colour and the tests all follow this. */
export function orderOf(B) {
    const S = B.units.filter((u) => u.boss && u.hp > 0), f = S.find((q) => q.tell > 0), clock = S.find((q) => q.clock > 0);
    if (!f && S.some((q) => q.broken > 0)) return ['done', 'BROKEN! Double damage: Encore!'];
    if (f?.mark) {
        const u = B.units.find((q) => q.id === f.mark), n = GIRLS[u?.kind]?.name || 'someone', full = u?.mana >= 100, clk = f.tricks.includes('twelve'), on = atTwelve(f);
        if (!clk) return ['want', full ? `He wants ${n}'s mana. Play her first!` : `He wants ${n}'s mana. Hold on, or play a pair!`];
        return on ? ['now', full ? `TWELVE! ${n} now!` : 'TWELVE! A pair move now!'] : ['want', full ? `He wants ${n}. Play her AT twelve!` : `He wants ${n}. Wait for twelve…`];
    }
    if (f?.tricks?.includes('bluff') && f.turn > 1) return ['ask', f.tricks.includes('twelve') ? 'Lantern lit? Then wait for twelve!' : 'Does he mean it? Look at his lantern!'];
    if (f?.tricks?.includes('twelve')) return atTwelve(f) ? ['now', 'TWELVE! Encore now!'] : ['wait', 'Not yet. Wait for the hand to pass twelve…'];
    if (f) return ['now', 'Big move coming: Encore now!'];
    if (clock) return ['now', `The clock strikes in ${Math.ceil(clock.clock)}: break him!`];
    if (S.some((q) => q.sp < 3.5 && !(q.stun > 0))) return ['wait', 'Get ready…'];
    if (!S.length) return craftOf(B);
    return S.some((q) => q.seal) ? ['want', "He has someone's mana. Break him!"] : ['wait', ''];
}

export function window4(f) {
    if (f.tell > 0) { if (f.feint || f.mark) return 0; return atTwelve(f) ? BREAK.window : 0; }
    return f.clock > 0 ? BREAK.window : 1;
}

const alive = (B, side) => B.units.filter((u) => u.side === side && u.hp > 0);
const byId = (B, id) => B.units.find((u) => u.id === id && u.hp > 0);
const say = (G, type, u, more) => G.events.push({ type, id: u.id, kind: u.kind, side: u.side, x: u.x, y: u.y, ...more });

/** Deal damage. Returns what landed. */
export function hurt(G, src, t, mult, o = {}) {
    if (t.hp <= 0 || t.safe > 0) return 0;
    const B = G.battle, crit = o.crit || rnd(G) < src.crit;
    let d = src.atk * mult * range(G, .93, 1.07) * (crit ? 1.7 : 1) * (t.guard || 1);
    if (src.gummed > 0) d *= .7;
    if (B.song && !(B.hush > 0) && t.side === 1) { d *= .55; o.dull = true; }
    if (B.charm?.by === t.id) { d *= CRAFT.shelter; o.dull = true; }
    if (t.bound > 0 && t.cross) d *= 1.25;
    if (t.broken > 0) d *= BREAK.hurt; else if (t.boss && src.side === 0 && (o.big || o.fx === 'gold-arrow' || o.fx === 'fizz' || o.fx === 'club')) { d *= BREAK.guard; o.dull = true; }
    if (t.shield > 0) { const s = Math.min(t.shield, d); t.shield -= s; d -= s; }
    d = Math.max(1, Math.round(d));
    t.hp = Math.max(0, t.hp - d);
    if (src.side === 0) B.hurt[src.owner || src.kind] = (B.hurt[src.owner || src.kind] || 0) + d;
    if (t.side === 0 && !t.pet) { gain(t, 4); B.took ??= {}; B.took[t.kind] = (B.took[t.kind] || 0) + d; }
    if (t.boss && src.side === 0 && t.hp > 0) { crack(G, t, BREAK.hit); if (t.phase === 1 && t.hp <= t.max / 2) { t.phase = 2; B.queue.push({ t: .05, act: 'phase', by: t.id }); } }
    say(G, 'hit', t, { n: d, crit, big: !!o.big, by: src.kind, fx: o.fx || null, dull: !!o.dull });
    if (t.hp <= 0) { say(G, 'ko', t, { big: !!t.big }); if (t.side === 1) { const g = Math.round((t.big ? 14 : 4) * (1 + .07 * B.stage)); B.gold += g; say(G, 'drop', t, { n: g }); if (t.thief) { const n = 40 + 14 * B.stage; B.gold += n; say(G, 'caught', t, { n }); } } if (t.boss) free(G, t); }
    return d;
}
/** Fill a boss's break bar. Full: his big move is off, he is stunned, and everything hurts him more. */
function crack(G, t, n, sure) {
    if (t.hp <= 0 || t.broken > 0) return;
    t.brk += n * (G.treats.whistle ? 1.4 : 1);
    if (t.brk < t.brkMax) return;
    const B = G.battle, down = sure ? BREAK.sure : BREAK.stun;
    B.queue = B.queue.filter((q) => !(q.act === 'slam' && q.by === t.id));
    Object.assign(t, { brk: 0, broken: down, stun: down, tell: 0, feint: false, mark: 0, rewind: t.clock > 0 ? 16 : t.rewind, clock: 0, sp: Math.max(t.sp, 5) }); B.breaks++;
    free(G, t); say(G, 'break', t, { sure: !!sure });
}
/** Give back a stolen mana bar. */
function free(G, t) { if (!t.seal) return; const a = G.battle.units.find((u) => u.id === t.seal); t.seal = 0; if (a) { a.sealed = false; say(G, 'freed', a); } }
function heal(G, t, n, by) {
    if (t.hp <= 0) return;
    n = Math.round(Math.min(n, t.max - t.hp));
    t.hp += n;
    if (by && t.side === 0) { const B = G.battle; B.healed ??= {}; B.healed[by.kind] = (B.healed[by.kind] || 0) + n; }
    say(G, 'heal', t, { n });
}
function gain(u, n) { if (u.side === 0 && !u.pet && !u.sealed) u.mana = Math.min(ENCORE.max, u.mana + n * ENCORE.pace * u.manaGain); }

/** Who a unit goes for: confused ones turn on their own side, divers pick the furthest, the rest the nearest. */
function target(G, u) {
    const B = G.battle;
    let foes = alive(B, u.conf > 0 ? u.side : 1 - u.side).filter((t) => t !== u);
    if (!foes.length) return null;
    const cur = foes.find((t) => t.id === u.tgt);
    if (cur && Math.abs(cur.x - u.x) <= reach(u, cur) + 30) return cur;
    const dive = MONS[u.kind]?.dive;
    let best = null, bd = Infinity;
    for (const t of foes) { const d = Math.abs(t.x - u.x) * (dive ? -1 : 1) + Math.abs(t.y - u.y) * 40; if (d < bd) { bd = d; best = t; } }
    u.tgt = best.id;
    return best;
}

function pose(u, p, t) { u.pose = p; u.pt = t; }

function strike(G, u) {
    const B = G.battle, t = byId(B, u.tgt);
    pose(u, 'hit', .26);
    if (!t) return;
    gain(u, 13);
    const mult = (u.kind === 'roxy' ? range(G, .6, 1.6) : 1) * (u.shot && B.rules.includes('wind') ? .75 : 1);
    if (u.shot) {
        const dur = clamp(Math.abs(t.x - u.x) / 900, .12, .6);
        B.shots.push({ id: B.nid++, by: u.id, tgt: t.id, look: u.shot, x0: u.x, y0: u.y, x: u.x, t: 0, dur, mult });
        say(G, 'shoot', u, { look: u.shot });
    } else {
        say(G, 'swing', u);
        hurt(G, u, t, mult);
    }
}

// ------------------------------------------------------------------ the signature skills
const SKILLS = {
    bella(G, u, k, pair) {
        const has = (id) => talent(G, 'bella', id), far = has('finish') ? 330 : 210;
        const B = G.battle;
        if (pair === 'pride') for (const c of alive(B, 0)) if (c.kind === 'cub') { c.hp = c.max; c.shield = c.max * .8; }
        for (const a of alive(B, 0)) { a.haste = has('drum') ? 12 : 8; a.shield = Math.max(a.shield, a.max * (has('rope') ? .2 : .1) * k); if (a !== u && has('cue')) gain(a, 20 / ENCORE.pace); say(G, 'buff', a); }
        for (const f of alive(B, 1)) if (Math.abs(f.x - u.x) < far + bulk(f)) hurt(G, u, f, (has('finish') ? 3.4 : 1.7) * k, { big: true, fx: 'star' });
    },
    sylvie(G, u, k, pair) { for (let i = 0; i < 6; i++) G.battle.queue.push({ t: .12 * i, act: 'arrow', by: u.id, k: k * (talent(G, 'sylvie', 'focus') ? 1.25 : 1), i, on: pair === 'starlit' }); },
    mimi(G, u, k) {
        const B = G.battle, front = nearest(B, u);
        const old = B.units.find((p) => p.pet && p.owner === 'mimi' && p.hp > 0);
        if (old) old.hp = 0;
        const x = front ? front.x - 70 : u.x + 160;
        const two = talent(G, 'mimi', 'twins');
        for (let c = 0; c < (two ? 2 : 1); c++) {
        const max = Math.round(u.max * .6 * k * (two ? .62 : 1) * (talent(G, 'mimi', 'tough') ? 1.8 : 1));
        const cub = { id: B.nid++, kind: 'cub', pet: 12, owner: 'mimi', side: 0, slot: -1, x: x - c * 70, y: .5 + c * .35, face: 1, small: two, hp: max, max, atk: u.atk * (two ? .5 : .8), int: .9, crit: u.crit, guard: .85, range: 95, spd: 190, shot: null, mana: 0, manaGain: 0, cd: .7, shield: 0, haste: u.haste, slow: 0, conf: 0, stun: 0, wind: 0, tgt: 0, pose: 'leap', pt: .6 };
        B.units.push(cub);
        }
        if (talent(G, 'mimi', 'snack')) { const w = alive(B, 0).filter((a) => !a.pet).sort((a, b) => a.hp / a.max - b.hp / b.max)[0]; if (w) heal(G, w, w.max * .22 * k / ENCORE.power, u); }
        if (talent(G, 'mimi', 'roar')) for (const f of alive(B, 1)) if (!f.boss && Math.abs(f.x - x) < 170) f.stun = 1.6;
        G.events.push({ type: 'hoop', x: u.x + 90, y: u.y, to: x });
        for (const f of alive(B, 1)) if (Math.abs(f.x - x) < 170) hurt(G, u, f, 2.1 * k, { big: true, fx: 'bite' });
    },
    pip(G, u, k) {
        const B = G.battle, foes = alive(B, 1).filter((f) => f.x < LANE.w + 60);
        if (!foes.length) return;
        const far = foes.reduce((a, b) => (b.x > a.x ? b : a));
        G.events.push({ type: 'flip', id: u.id, from: u.x, to: far.x + 60 + bulk(far) });
        u.x = Math.min(LANE.w + 60, far.x + 60 + bulk(far)); u.face = -1; u.tgt = far.id; u.dove = 7;
        hurt(G, u, far, (talent(G, 'pip', 'pie') ? 4 : 2.5) * k, { big: true, fx: 'club' });
        for (const f of alive(B, 1)) if (f !== far && Math.abs(f.x - far.x) < 230) { hurt(G, u, f, 1.1 * k, { fx: 'club' }); }
        for (const f of alive(B, 1)) if (Math.abs(f.x - far.x) < 230) f.conf = (f.big ? 1.2 : 3) * (talent(G, 'pip', 'glue') ? 2 : 1);
        if (talent(G, 'pip', 'blur')) u.safe = 3;
        if (talent(G, 'pip', 'party')) for (const a of alive(B, 0)) { a.haste = Math.max(a.haste, 5); say(G, 'buff', a); }
        G.events.push({ type: 'confetti', x: far.x, y: far.y });
    },
    luna(G, u, k) { for (let i = 0; i < (talent(G, 'luna', 'four') ? 4 : 3); i++) G.battle.queue.push({ t: .35 + .4 * i, act: 'card', by: u.id, k, card: !i && talent(G, 'luna', 'sunny') ? 'sun' : pick(G, ['sun', 'star', 'moon']), i }); },
    roxy(G, u, k) {
        const t = target(G, u);
        G.battle.queue.push({ t: .75, act: 'die', by: u.id, k, roll: int(G, talent(G, 'roxy', 'loaded') ? 3 : 1, 6), x: t ? t.x : u.x + 300, y: t ? t.y : .5 });
        const q = G.battle.queue[G.battle.queue.length - 1];
        G.events.push({ type: 'die', from: u.x, x: q.x, y: q.y, roll: q.roll });
    },
    choco(G, u, k) {
        const B = G.battle, t = nearest(B, u), x = t ? t.x + 40 : u.x + 300;
        const wide = talent(G, 'choco', 'wide'), r = wide ? 320 : 230;
        B.zones.push({ id: B.nid++, x, r, t: wide ? 8 : 5, tick: 0, by: u.id, k: k * (talent(G, 'choco', 'fizz') ? 2 : 1), gum: talent(G, 'choco', 'gum') });
        for (const a of alive(B, 0)) heal(G, a, u.atk * (talent(G, 'choco', 'sweet') ? 2.75 : 1.1) * k, u);
        G.events.push({ type: 'cloud', x, r });
    },
    mei(G, u, k, pair) {
        const n = talent(G, 'mei', 'seven') ? 7 : 5;
        for (let i = 0; i < n; i++) G.battle.queue.push({ t: .5 + .24 * i, act: 'lantern', by: u.id, k: k * (talent(G, 'mei', 'bright') ? 1.35 : 1) * (i === n - 1 && talent(G, 'mei', 'rocket') ? 3 : 1), i, tied: pair === 'festival' });
        G.events.push({ type: 'lanterns', x: u.x, y: u.y, n });
    },
    anaya(G, u, k) {
        const B = G.battle, has = (id) => talent(G, 'anaya', id), F = alive(B, 1).filter((f) => f.x < LANE.w + 200).sort((a, b) => Math.abs(a.x - u.x) - Math.abs(b.x - u.x)), secs = 2.6 * (has('tight') ? 1.5 : 1);
        const far = F.filter((f) => !f.boss && !f.heals).pop(), tie = F.slice(0, has('five') ? 5 : 3); if (far && !tie.includes(far)) tie.push(far);
        for (const f of tie) { hurt(G, u, f, 1.5 * k, { big: true, fx: 'star' }); if (f.hp <= 0) continue; f.bound = secs; if (f.boss) { f.slow = Math.max(f.slow, secs); f.gummed = secs * 1.6; } else f.stun = Math.max(f.stun, secs * (f.big ? .6 : 1)); f.cross = has('cross'); say(G, 'tie', f); }
        if (far && far.hp > 0 && far.x > u.x + 150) far.x = u.x + 140;
        const al = alive(B, 0).filter((a) => !a.pet), weak = al.reduce((a, b) => (b.hp / b.max < a.hp / a.max ? b : a), u);
        for (const a of has('honour') ? al : [weak]) { a.shield = Math.max(a.shield, a.max * .22 * k / ENCORE.power * (1 + .1 * (u.star - 1))); say(G, 'buff', a); }
    },
};
function nearest(B, u) { let b = null; for (const f of alive(B, 1)) if (!b || Math.abs(f.x - u.x) < Math.abs(b.x - u.x)) b = f; return b; }

/** tapped = the player's own Encore. A bar full twice over makes it a double one. */
function cast(G, u, tapped) {
    const B = G.battle, dbl = tapped && u.mana >= ENCORE.max, encore = tapped;
    let k = ENCORE.power * (tapped ? (dbl ? ENCORE.double : ENCORE.bonus) : 1), pair = null, n = 0;
    if (tapped) {
        const C = B.combo, linked = B.t - C.t <= ENCORE.link * (G.treats.sparkler ? 2 : 1);
        n = C.n = linked && C.n < ENCORE.combo.length ? C.n + 1 : 1; C.t = B.t; B.best = Math.max(B.best, n);
        k *= ENCORE.combo[n - 1];
        if (linked && B.last) pair = pairOf(B.last, u.kind);
        B.last = u.kind;
        if (pair === 'caramel') k *= 1.5; else if (pair === 'festival') k *= 1.4; else if (pair === 'pie') k *= 1.3;
        if (pair) { G.pairs[pair] = (G.pairs[pair] || 0) + 1; }
        if (n === ENCORE.combo.length) G.finales = (G.finales || 0) + 1;
    }
    if (B.rules.includes('frost')) k *= 1.2;
    if (B.charm) {
        const f = byId(B, B.charm.by);
        if (GIRLS[u.kind].does === B.charm.does) {
            const foul = B.charm.foul; B.charm = null; say(G, 'popped', f || u, { clean: tapped && !foul });
            if (tapped && !foul) { B.pops = (B.pops || 0) + 1; for (const q of alive(B, 1)) { q.stun = Math.max(q.stun, CRAFT.daze); hurt(G, u, q, CRAFT.pop * ENCORE.power, { big: true, fx: 'boom' }); } for (const a of alive(B, 0)) if (a !== u) gain(a, CRAFT.gift / ENCORE.pace); }
        } else if (tapped) { k *= CRAFT.shelter; B.charm.foul = true; B.fool.shelter = (B.fool.shelter || 0) + 1; for (const q of alive(B, 1)) heal(G, q, q.max * CRAFT.drink); say(G, 'sheltered', f || u); }
    }
    if (tapped && alive(B, 1).some((f) => f.boss && f.mark !== u.id && !(f.mark && pair) && window4(f) === 0)) k *= BREAK.dull;                        // thrown at a shut guard, most of it is wasted
    for (const f of alive(B, 1)) if (f.boss) {
        if (f.mark === u.id || (f.mark && pair)) { f.mark = 0; say(G, 'starved', f); }                                                      // the very bar he wanted, gone: now he is open
        const w = window4(f);
        crack(G, f, (tapped ? (dbl ? BREAK.double : BREAK.encore) : BREAK.auto) * w, w > 1);
        if (tapped && w === 0 && f.feint) { heal(G, f, f.max * BREAK.laugh); B.fool.laughed++; say(G, 'laughed', f); f.fooled = true; }                       // fell for it: he enjoys that
        else if (tapped && w === 0) { u.fine = BREAK.clang; B.fool.clang++; if (f.mark) B.fool.swat++; say(G, 'clang', f); if (f.mark) { const s = B.queue.find((q) => q.act === 'slam' && q.by === f.id); if (s && s.t > .2) { s.t = .2; f.tell = .2; } u.stun = 2; } }                                          // his guard was shut: it costs her part of the next bar
    }
        else if (tapped && f.elite && f.tell > 0) {                                                  // a Big one winding up: any Encore stops him
            const fine = f.tell <= CRAFT.perfect;
            if (B.hard && !fine) { B.fool.soon = (B.fool.soon || 0) + 1; say(G, 'toosoon', f); continue; }                  // from the forest on he has to be caught at the very last moment
            if (fine) { f.broken = CRAFT.floor; B.perfect = (B.perfect || 0) + 1; for (const q of alive(B, 1)) if (q !== f) q.stun = Math.max(q.stun, CRAFT.daze); for (const a of alive(B, 0)) if (!a.cart) { heal(G, a, a.max * CRAFT.cheer); if (a !== u) gain(a, CRAFT.gift / ENCORE.pace); } }
            f.tell = 0; f.stun = fine ? CRAFT.floor : 3; f.sp = 9; B.queue = B.queue.filter((q) => !(q.act === 'slam' && q.by === f.id)); B.stops = (B.stops || 0) + 1; say(G, 'stopped', f, { fine });
        }
    if (tapped && B.song) { if (!(B.hush > 0)) G.events.push({ type: 'hushed', x: u.x + 200, y: .5 }); B.hush = 8; }
    u.mana = Math.max(0, u.mana - (dbl ? ENCORE.max : 100)) - (u.fine || 0); u.fine = 0; u.ready = 0; u.wind = 0; u.cd = Math.max(u.cd, .7);
    pose(u, 'ult', .95);
    G.ults++; if (encore) G.encores++;
    say(G, 'ult', u, { encore, dbl, n, pair, star: u.star, name: GIRLS[u.kind].skill });
    SKILLS[u.kind](G, u, k * (1 + .1 * (u.star - 1)), pair);
}

/** A tap during a boss's entrance: he gets on with it. */
export function hurry(G) { const B = G.battle; if (B?.mode !== 'enter') return false; B.timer = 0; for (const u of B.units) if (u.boss) u.x = Math.min(u.x, 860); return true; }

/** The player's tap on a full bar. Between waves it waits, and goes off as the next wave arrives. */
export function encore(G, kind) {
    const u = G.battle?.units.find((q) => q.kind === kind && q.side === 0 && q.hp > 0);
    if (!u || u.mana < 100 || G.battle.want[kind]) return false;
    if (['march', 'enter'].includes(G.battle.mode) || (G.battle.mode === 'fight' && u.stun > 0)) { G.battle.want[kind] = true; say(G, 'queued', u); return true; }
    if (G.battle.mode !== 'fight') return false;
    if (G.battle.charm && GIRLS[kind].does !== G.battle.charm.does && G.battle.charm.t > CRAFT.charm - .7) return false;          // a tap already on its way as the bubble appeared does not count
    cast(G, u, true);
    return true;
}

function queued(G, q) {
    const B = G.battle, u = B.units.find((v) => v.id === q.by);
    if (q.act === 'arrow') {
        const foes = alive(B, 1);
        if (!foes.length || u.hp <= 0) return;
        foes.sort((a, b) => a.hp - b.hp);
        const t = talent(G, 'sylvie', 'spread') ? foes[q.i % foes.length] : foes[0];
        B.shots.push({ id: B.nid++, by: u.id, tgt: t.id, look: 'gold-arrow', x0: u.x, y0: u.y, x: u.x, t: 0, dur: .22, mult: .8 * q.k, crit: true, on: q.on, gold: true });
        say(G, 'shoot', u, { look: 'gold-arrow' });
    } else if (q.act === 'card') {
        const card = q.card;
        let t = u;
        if (card === 'sun') { const al = alive(B, 0); if (al.length) { t = al.reduce((a, b) => (b.hp / b.max < a.hp / a.max ? b : a)); heal(G, t, u.atk * 5 * q.k, u); } }
        else if (card === 'star') { t = nearest(B, u); if (t) hurt(G, u, t, 2.7 * q.k, { big: true, fx: 'star' }); if (t && talent(G, 'luna', 'shower')) for (const f of alive(B, 1).filter((f) => f !== t).slice(0, 2)) hurt(G, u, f, 1.8 * q.k, { big: true, fx: 'star' }); }
        else for (const a of alive(B, 0)) if (a !== u) gain(a, 13 * q.k / ENCORE.pace * (talent(G, 'luna', 'tide') ? 2 : 1) / ENCORE.power);
        G.events.push({ type: 'card', card, i: q.i, x: (t || u).x, y: (t || u).y, id: u.id });
    } else if (q.act === 'die') {
        const dud = talent(G, 'roxy', 'double'); if (dud && q.roll < 3) { G.events.push({ type: 'roll', x: q.x, y: q.y, roll: q.roll, dud: true }); return; }
        if (dud) q.k *= 1.5;
        const jack = q.roll > 3, r = jack ? 300 : 210;
        for (const f of alive(B, 1)) if (Math.abs(f.x - q.x) < r) hurt(G, u, f, (jack ? 1.9 : 1.2 + .25 * q.roll) * q.k, { crit: jack, big: true, fx: 'boom' });
        if (jack) { const g = Math.round((8 + 3 * q.roll) * (1 + .08 * B.stage) * (talent(G, 'roxy', 'bank') ? 3 : 1)); if (talent(G, 'roxy', 'streak')) gain(u, 50 / ENCORE.pace); B.jacks = (B.jacks || 0) + 1; B.gold += g; G.events.push({ type: 'jackpot', x: q.x, y: q.y, n: g, roll: q.roll }); } else G.events.push({ type: 'roll', x: q.x, y: q.y, roll: q.roll });
    } else if (q.act === 'lantern') {
        const F = alive(B, 1).filter((f) => f.x < LANE.w + 200); if (!F.length) return;
        const T = q.tied && F.some((f) => f.bound > 0) ? F.filter((f) => f.bound > 0) : F, t = T[q.i % T.length], x = t.x;
        for (const f of F) if (Math.abs(f.x - x) < 130 + bulk(f)) { hurt(G, u, f, 1.25 * q.k, { big: true, fx: 'boom' }); f.burn = 3; f.burnBy = u.id; f.burnK = q.k; }
        if (talent(G, 'mei', 'wish')) for (const a of alive(B, 0)) if (a !== u) gain(a, 4 / ENCORE.pace);
        G.events.push({ type: 'lantern', x, y: t.y });
    } else if (q.act === 'phase') { if (u && u.hp > 0) phaseTwo(G, u);
    } else if (q.act === 'slam') {
        if (!u || u.hp <= 0) return;
        u.tell = 0;
        const d = MONS[u.kind], fed = u.mark && B.units.find((q) => q.id === u.mark)?.mana >= 60;
        if (u.feint) { u.feint = false; u.sp = u.fooled ? .25 : 2.6; u.fooled = false; say(G, 'bluff', u); return; }            // and if they fell for it, the real one comes at once
        if (u.mark) { const a = byId(B, u.mark); u.mark = 0; if (a && !a.sealed) {
            heal(G, u, u.max * BREAK.laugh * Math.min(1, a.mana / 100)); B.fool.emptied++; say(G, 'emptied', a, { n: a.mana }); a.mana = u.kind === 'boss-duke' ? 0 : a.mana / 2;
        } }
        if (u.elite) { if (B.hard) B.fool.big = (B.fool.big || 0) + 1; const far = B.hard && d.range > 200, L = alive(B, 0).filter((a) => a.slot >= 0), X = far && L.length ? Math.max(...L.map((a) => a.x)) : u.x;          // one who shoots throws it at the front line
            for (const a of alive(B, 0)) if (Math.abs(a.x - X) < 260) hurt(G, u, a, B.stage === 4 ? 3.4 : B.stage < 10 ? 2.2 : CRAFT.slam * (G.auto ? .4 : 1), { big: true, fx: 'boom' }); G.events.push({ type: 'slam', x: far ? X : u.x - 60, y: u.y, kind: u.kind }); return; }
        if (d.boss) B.fool.slam++;
        for (const a of alive(B, 0)) if (d.sweep || Math.abs(a.x - u.x) < 260) { hurt(G, u, a, d.sweep ? BREAK.sweep * (fed ? BREAK.fed : 1) : 3, { big: true, fx: 'boom' }); if (d.stun) a.stun = 1.2; if (d.spores) a.slow = 3.5; }
        if (d.adds && alive(B, 1).length < 4) for (let i = 0; i < (d.sweep ? 1 : 2); i++) addFoe(G, d.adds, u.x + 60 + i * 50, .2 + .6 * i, false);
        G.events.push({ type: 'slam', x: u.x - 100, y: u.y, kind: u.kind });
    }
}

/** Half beaten, every boss has a new idea. */
function phaseTwo(G, u) {
    const B = G.battle;
    say(G, 'phase', u);
    if (u.kind === 'boss-jelly') {
        const hp = Math.round(u.hp * .62), two = addFoe(G, u.kind, u.x + 150, .85, false);
        for (const k of [u, two]) Object.assign(k, { hp, max: hp, scale: .68, phase: 2, atk: u.atk, brkMax: BREAK.full * .6, brk: 0 });
        u.y = .22; two.y = .02; two.tricks = u.tricks; two.atk = u.atk = u.atk * .68; two.sp = u.sp + 3.5;
    } else if (u.kind === 'boss-toad') for (let i = 0; i < 3; i++) { const m = addFoe(G, 'grump', u.x + [-70, 90, 190][i], [.95, .05, .8][i], false); m.hp = m.max = Math.round(u.max * .07); Object.assign(m, { heals: u.id, spd: 0, scale: .62 }); }
    else if (u.kind === 'boss-clock') u.clock = 10;
    else if (u.kind === 'boss-duke') steal(G, u);
}
function steal(G, u) {
    const a = alive(G.battle, 0).filter((q) => !q.pet && !q.sealed).sort((p, q) => q.mana - p.mana)[0];
    if (a) { a.sealed = true; a.mana = 0; u.seal = a.id; u.sealT = 14; say(G, 'sealed', a); }
}

function windUp(G, u) {
    const B = G.battle, d = MONS[u.kind], has = (k) => u.tricks?.includes(k);
    if (u.clock > 0) { u.sp = 2; return; }
    if (B.units.some((q) => q !== u && q.boss && q.hp > 0 && (q.tell > 0 || q.broken > 0))) { u.sp = 1; return; }          // two kings take turns: one question at a time
    if (u.elite && !(B.hard && d.range > 200) && !alive(B, 0).some((a) => Math.abs(a.x - u.x) < 300)) { u.sp = 1; return; }          // nobody near enough to scare
    { const near = alive(B, 0).filter((a) => !a.pet && !(a.dove > 0)).sort((a, b) => Math.abs(a.x - u.x) - Math.abs(b.x - u.x))[0]; if (near) u.face = Math.sign(near.x - u.x) || u.face; }          // he looks at the squad when he means to hit it
    u.sp = d.special || 8; u.turn = (u.turn || 0) + 1;
    u.feint = has('bluff') && u.turn > 1 && !u.last && (u.turn === 2 || rnd(G) < .5); u.last = u.feint;
    const t = has('twelve') ? TWELVE.tell : BREAK.tell;
    if (has('greed') && !u.feint) { const L = alive(B, 0).filter((q) => !q.pet && !q.sealed), a = L.filter((q) => q.mana > 50).sort((p, q) => q.mana - p.mana)[0] || L.sort((p, q) => (B.hurt[q.kind] || 0) - (B.hurt[p.kind] || 0))[0]; u.mark = a ? a.id : 0; if (a) say(G, 'eyes', a); }
    u.tell = t; B.queue.push({ t, act: 'slam', by: u.id }); u.cd = Math.max(u.cd, t + .4); pose(u, 'hit', t + .2); say(G, 'telegraph', u, { feint: u.feint, clock: has('twelve') });
}

export function stepBattle(G, dt) {
    const B = G.battle;
    B.t += dt;
    if (B.charm) { B.charm.t -= dt; if (B.charm.t <= 0 || !byId(B, B.charm.by) || !alive(B, 0).some((u) => u.slot >= 0 && GIRLS[u.kind].does === B.charm.does)) { const f = byId(B, B.charm.by); B.charm = null; if (f) say(G, 'faded', f); } }
    if (B.hush > 0) { B.hush -= dt; if (B.hush <= 0 && alive(B, 1).length) G.events.push({ type: 'sing' }); }
    for (const u of B.units) {
        if (u.pt > 0) { u.pt -= dt; }
        for (const k of ['haste', 'slow', 'conf', 'stun', 'broken', 'tell', 'safe', 'gummed', 'bound', 'burn']) if (u[k] > 0) u[k] = Math.max(0, u[k] - dt);
    }

    if (B.mode === 'march') {
        B.timer -= dt;
        B.scroll += 150 * dt;
        for (const u of alive(B, 0)) {
            const d = u.home - u.x;
            if (u.cart) { u.x += clamp(d, -120 * dt, 120 * dt); continue; }
            if (u.pet) { u.pet -= dt; if (u.pet <= 0) { u.hp = 0; say(G, 'poof', u); } continue; }
            u.x += clamp(d, -260 * dt, 260 * dt); u.face = 1;
            pose(u, 'walk', .1);
        }
        if (B.timer <= 0) {
            spawnWave(G); B.mode = 'fight';
            const b = B.units.find((u) => u.boss);
            if (b) { B.mode = 'enter'; B.timer = 2.6; b.x = LANE.spawn - 60; say(G, 'enter', b); }
        }
        return;
    }
    if (B.mode === 'enter') {                                                                  // he takes his time; a tap hurries him
        B.timer -= dt;
        for (const u of B.units) if (u.boss) { u.x = Math.max(780, u.x - 130 * dt); pose(u, B.timer < 1.5 && B.timer > .7 ? 'hit' : 'idle', .1); } else if (u.side === 0 && u.pt <= 0) pose(u, 'idle', .1);
        if (B.timer <= 0) B.mode = 'fight';
        return;
    }
    if (B.mode !== 'fight') { B.timer -= dt; return; }

    for (const q of [...B.queue]) { q.t -= dt; if (q.t <= 0) { B.queue.splice(B.queue.indexOf(q), 1); queued(G, q); } }
    for (const z of B.zones) {
        z.t -= dt; z.tick -= dt;
        const hit = z.tick <= 0, by = B.units.find((u) => u.id === z.by);
        if (hit) z.tick = .5;
        for (const f of alive(B, 1)) if (Math.abs(f.x - z.x) < z.r) { f.slow = Math.max(f.slow, .3); if (z.gum) f.gummed = .4; if (hit) hurt(G, by, f, .28 * z.k, { fx: 'fizz' }); }
    }
    B.zones = B.zones.filter((z) => z.t > 0);
    for (const s of B.shots) {
        s.t += dt;
        const t = B.units.find((u) => u.id === s.tgt);
        if (!t) { s.done = true; continue; }
        s.x = s.x0 + (t.x - s.x0) * Math.min(1, s.t / s.dur);
        if (s.t >= s.dur) {
            s.done = true;
            const by = B.units.find((u) => u.id === s.by);
            if (by && t.hp > 0) { hurt(G, by, t, s.mult, { crit: s.crit, fx: s.look }); if (s.look === 'floss') t.slow = Math.max(t.slow, 1.8); if (s.look === 'hex' && t.side === 0 && !by.elite) t.mana = Math.max(0, t.mana - 6);
                if (s.gold && by.kind === 'sylvie') { if (t.hp <= 0 && talent(G, 'sylvie', 'refund')) gain(by, 25 / ENCORE.pace); if (t.boss && talent(G, 'sylvie', 'chink')) crack(G, t, 2.5); }
                if (s.on) { const o = alive(B, 1).filter((f) => f !== t).sort((a, b) => Math.abs(a.x - t.x) - Math.abs(b.x - t.x))[0]; if (o) hurt(G, by, o, s.mult * .6, { crit: true, fx: 'gold-arrow' }); } }
        }
    }
    B.shots = B.shots.filter((s) => !s.done);

    for (const u of [...B.units]) {
        if (u.hp <= 0) { if (!u.side && u.slot >= 0) u.x += clamp(u.home - u.x, -170 * dt, 170 * dt); continue; }      // a dizzy girl shuffles back out of the way
        if (u.burn > 0) { u.burnT = (u.burnT || 0) - dt; if (u.burnT <= 0) { u.burnT = .5; const by = B.units.find((q) => q.id === u.burnBy); if (by) hurt(G, by, u, .16 * u.burnK, { fx: 'fizz' }); if (u.hp <= 0) continue; } }
        if (u.dove > 0) u.dove -= dt;
        if (u.tell > 0 && u.tricks?.includes('twelve')) { const on = window4(u) > 1; if (on && !u.rang) say(G, 'twelve', u); u.rang = on; }
        if (u.pet) { u.pet -= dt; if (u.pet <= 0) { u.hp = 0; say(G, 'poof', u); continue; } }
        if (u.cart) { const S = B.units.filter((q) => q.slot >= 0 && q.hp > 0 && !(q.dove > 0)); if (S.length) u.x += clamp(Math.max(60, Math.min(...S.map((q) => q.x)) - 110) - u.x, -90 * dt, 90 * dt); continue; }          // it rolls along behind the back row
        if (u.thief) {                                                                         // he only wants to get away with it
            u.thief -= dt; u.face = Math.sin(u.thief * 2) > 0 ? 1 : -1; if (u.pt <= 0) pose(u, 'idle', .1);
            if (u.thief <= 0) { u.hp = 0; u.fled = true; say(G, 'fled', u); }
            continue;
        }
        if (u.heals) { const b = byId(B, u.heals); if (b) { b.hp = Math.min(b.max, b.hp + b.max * .006 * dt); u.puff = (u.puff || 0) - dt; if (u.puff <= 0) { u.puff = 1.6; say(G, 'mend', b, { from: u.id }); } } continue; }
        if (u.clock > 0 && !(u.stun > 0)) { const was = Math.ceil(u.clock); u.clock -= dt; if (Math.ceil(u.clock) !== was) say(G, 'tick', u, { n: Math.ceil(u.clock) }); if (u.clock <= 0) { u.clock = 0; u.rewind = 16; for (const a of alive(B, 0)) if (!a.pet) { hurt(G, u, a, 1.3, { big: true, fx: 'boom' }); a.stun = 2.6; } say(G, 'strike12', u); } }
        else if (u.rewind > 0) { u.rewind -= dt; if (u.rewind <= 0) { u.clock = 10; say(G, 'wound', u); } }
        if (u.seal) { u.sealT -= dt; if (u.sealT <= 0) { free(G, u); u.again = 9; } } else if (u.again > 0) { u.again -= dt; if (u.again <= 0) steal(G, u); }
        if (u.stun > 0) { pose(u, 'idle', .05); u.wind = 0; continue; }
        if (u.side === 0 && B.want[u.kind] && u.mana >= 100) { delete B.want[u.kind]; cast(G, u, true); continue; }
        gain(u, 3 * dt);
        if (u.mana >= 100) {
            if (!u.ready) say(G, 'ready', u);
            u.ready += dt;
            if (G.auto && u.ready > ENCORE.auto) { cast(G, u, false); continue; }
        }
        const pace = (u.haste > 0 ? 1.3 : 1) * (u.slow > 0 ? .5 : 1);
        u.cd -= dt * pace;
        if (u.sp > 0) { u.sp -= dt; if (u.sp <= 0) { windUp(G, u); if (!(u.tell > 0)) continue; } }
        if (u.tell > 0) continue;
        if (u.wind > 0) { u.wind -= dt; if (u.wind <= 0) strike(G, u); continue; }
        if (u.pose === 'ult' && u.pt > 0) continue;
        const t = target(G, u);
        if (!t) { if (u.pt <= 0) pose(u, 'idle', .1); continue; }
        const dx = t.x - u.x;
        u.face = Math.abs(dx) < 4 ? u.face : Math.sign(dx);
        if (Math.abs(dx) > reach(u, t)) { u.x += Math.sign(dx) * u.spd * (u.slow > 0 ? .5 : 1) * dt; if (u.pt <= 0) pose(u, 'walk', .1); }
        else if (u.cd <= 0) { u.cd = u.int; u.wind = .2; u.tgt = t.id; pose(u, 'wind', .2); }
        else if (u.pt <= 0) pose(u, 'idle', .1);
    }
    // friends don't stand inside each other, whatever their depth
    for (const a of B.units) for (const b of B.units) if (a.id < b.id && a.hp > 0 && b.hp > 0 && a.side === b.side && !a.cart && !b.cart && !a.heals && !b.heals && !a.thief && !b.thief) {
        const d = b.x - a.x, gap = a.side ? 62 + (bulk(a) + bulk(b)) * .8 : LANE.gap;
        if (Math.abs(d) < gap) { const p = Math.min(140 * dt, (gap - Math.abs(d)) * 4 * dt) * (d < 0 || (!d && a.y > b.y) ? -1 : 1); a.x -= p; b.x += p; }
    }
    // nobody stands in front of a boss, or inside him: he is what the player has to watch
    for (const b of B.units) if (b.boss && b.hp > 0) for (const u of B.units) if (!u.side && u.hp > 0 && !u.cart && !(u.dove > 0)) { const edge = b.x - bulk(b) - 60; if (u.x > edge) u.x = Math.max(edge, u.x - 420 * dt); }
    for (const u of B.units) if (u.side === 0) u.x = clamp(u.x, 60, LANE.w + 60); else u.x = clamp(u.x, 40, LANE.spawn + 600);

    if (!alive(B, 1).length) {
        B.shots = []; B.queue = []; B.zones = []; B.want = {};
        for (const u of B.units) if (u.pose !== 'ult') pose(u, 'joy', 1);
        B.units = B.units.filter((u) => u.side === 0);
        if (B.wave < B.list.length - 1) {
            B.wave++; B.mode = 'march'; B.timer = 2.4;
            for (const u of alive(B, 0)) if (!u.pet) heal(G, u, u.max * (G.treats.cocoa ? .24 : .12));
            G.events.push({ type: 'cleared', n: B.wave });
        } else { B.mode = 'won'; B.timer = 2.2; G.events.push({ type: 'won' }); }
    } else if (!alive(B, 0).some((u) => !u.pet)) { B.mode = 'lost'; B.timer = 1.8; G.events.push({ type: 'lost' }); }
    else if (B.t > 300) { B.mode = 'lost'; B.timer = 1.8; G.events.push({ type: 'lost', late: true }); }
}

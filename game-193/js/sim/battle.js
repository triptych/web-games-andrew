// A paper puppet battle. Turn-based: the party acts in any order, then the foes do what their tags said they would.
//
//   Flow       each stroke whose phase is FED by the last one lengthens the Flow; five steps write a Great Character.
//   Strings    weakness, cutting strokes and Flow 3+ cut a foe's strings. None left: it Collapses, loses its turn, takes more harm.
//   Release    a foe that is nearly spent (or Collapsed) will listen. Letting it go ends its fight as surely as a blow does.
//
// All of it goes through battleAct(G, cmd), so the UI, the bot and the tests play the same game. Results are pushed to G.events.
import { QI, FLOW_STEP, CHARACTER_AT, COLLAPSED_BONUS, RELEASE_AT, WEAK, FED } from '../config.js';
import { WHEEL, feeds, overcomes, fedBy } from './data/elements.js';
import { SKILLS } from './data/skills.js';
import { FOES, PLEAS } from './data/foes.js';
import { LESSON } from './data/story.js';
import { COMPANIONS } from './data/companions.js';
import { gather, makeFoe, makeAlly, statsOf, kitOf, realmOf } from './stats.js';

export const LATE = 10;
const ev = (G, type, o = {}) => G.events.push({ type, ...o });
const alive = (B, side) => B.units.filter((u) => u.side === side && u.alive);
export const unit = (B, uid) => B.units.find((u) => u.uid === uid);
export const foes = (B) => alive(B, 'e');
export const allies = (B) => alive(B, 'p');

export function startBattle(G, { kind = 'fight', list, lvl, bg = '1', party = null, hpMul = 1, atkMul = 1, say = null, rules = [], elder = false, lesson = false, gentle = 0 }) {
    const m = gather(G), has = (r) => rules.includes(r);
    if (has('thinair')) m.qiMax = (m.qiMax || 0) - 2;
    if (has('dry')) m.qiStart = (m.qiStart || 0) - 1;
    const ids = party || ['hero', ...G.party];
    const B = G.B = {
        kind, bg, lvl, rules, lesson: lesson ? 0 : null, gentle, round: 0, phase: 'party', units: [], qi: QI.start + (m.qiStart || 0), qiMax: QI.max + (m.qiMax || 0),
        flow: { last: null, n: 0 }, best: 0, tea: false, freed: [], slain: [], firstUsed: false, revived: false, unbroken: false, m, nextUid: 0, chars: 0, say, lastSkill: null,
    };
    ids.forEach((id, i) => B.units.push(makeAlly(G, id, 'p' + i, m)));
    list.forEach((id, i) => { const f = addFoe(G, B, id, lvl, { hpMul, atkMul: atkMul * (1 - gentle), elder: elder && i === 0 }); if (has('stiff')) f.strings = ++f.maxStrings; if (has('remembers') && f.boss) f.acts++; if (has('nightmarket')) f.shield = Math.round(f.maxhp * 0.12); });
    for (const f of foes(B)) G.seen[f.ref] = { met: 0, slain: 0, freed: 0, ...G.seen[f.ref] }, G.seen[f.ref].met++;
    if (m.flowStart) { B.flow.last = fedBy(B.units[0].el === 'ink' ? 'wood' : B.units[0].el); B.flow.n = Math.min(2, m.flowStart); }
    for (const u of allies(B)) {
        let s = (m.startShield || 0) * u.maxhp;
        if (u.ref === 'killa') s += u.guard * 1.4;
        u.shield = Math.round(s);
    }
    walkerGift(G, B);
    if (m.precut) for (const f of foes(B)) if (f.strings > 1) f.strings -= 1;
    ev(G, 'battle', { kind, bg, foes: list });
    if (say) ev(G, 'say', { text: say });
    const swift = foes(B).filter((f) => f.trait === 'swift');
    planIntents(G, B);
    B.soon = [];
    if (swift.length) { ev(G, 'swift', { uids: swift.map((f) => f.uid) }); for (const f of swift) for (const it of f.intents) if (f.alive) foeMove(G, B, f, it); }
    frayNow(G, B);
    newRound(G, B);
    return B;
}
/** The creature that chose to walk with you this journey does one thing, by its phase, as the curtain rises. */
function walkerGift(G, B) {
    const w = G.J?.walker && FOES[G.J.walker]; if (!w) return;
    const h = B.units[0];
    if (w.el === 'wood') for (const a of allies(B)) addSt(G, a, 'regen', 3, h.mercy * 0.35);
    if (w.el === 'fire') for (const f of foes(B)) addSt(G, f, 'burn', 2, h.brush * 0.35);
    if (w.el === 'earth') for (const a of allies(B)) a.shield += Math.round(a.maxhp * 0.1);
    if (w.el === 'metal') { const f = foes(B)[0]; if (f.strings > 1) f.strings--; }
    if (w.el === 'water') B.qi = Math.min(B.qiMax, B.qi + 1);
    if (w.el === 'ink') { B.flow.last = B.flow.last || 'wood'; B.flow.n = Math.max(1, B.flow.n); }
    ev(G, 'walker', { ref: w.id });
}
function addFoe(G, B, id, lvl, o) {
    const f = makeFoe(G, id, lvl, 'e' + B.nextUid++, o);
    B.units.push(f);
    return f;
}

function newRound(G, B) {
    B.round++;
    B.phase = 'party'; B.tea = 0; B.firstUsed = false; B.strokes = 0; B.peakFlow = 0; B.encored = false; B.watered = false;
    for (const u of allies(B)) u.acted = false;
    if (B.round > 1) B.qi = Math.min(B.qiMax, B.qi + QI.round + (B.m.qiRound || 0) + (B.round <= 2 ? B.m.qiEarly || 0 : 0));
    if (allies(B).some((u) => u.ref === 'mei') && B.round > 1) {
        const t = lowest(B); if (t && t.hp < t.maxhp) healUnit(G, B, t, unitByRef(B, 'mei').mercy * 0.45, { quiet: true });
    }
    if (B.rules.includes('springtide') && B.round % 3 === 0) { ev(G, 'rule', { id: 'springtide' }); for (const u of B.units) u.shield = 0; }
    for (const f of foes(B)) {
        f.struck = false;
        if (f.trait === 'mirror' && B.flow.last) { f.el = B.flow.last; ev(G, 'turncolour', { uid: f.uid, el: f.el }); }
        f.flick = f.trait === 'flicker'; f.gone = f.trait === 'vanish' && B.round % 3 === 0 && !f.collapsed;
        if (f.gone) ev(G, 'vanish', { uid: f.uid });
        if (f.trait === 'root' && !f.st.burn && f.hp < f.maxhp && B.round > 1) { const v = Math.round(f.maxhp * 0.05); f.hp = Math.min(f.maxhp, f.hp + v); ev(G, 'heal', { uid: f.uid, v }); }
    }
    if (B.m.procession && B.round === 3) { ev(G, 'procession'); for (const f of foes(B)) cut(G, B, f, 1); }
    if (B.round > 1) planIntents(G, B);
    const er = foes(B).find((f) => f.trait === 'erase' && !f.collapsed);
    if (er && B.round > 1) { const t = G.rng.pick(allies(B)); if (t) { t.st.blank = { n: 1 }; ev(G, 'status', { uid: t.uid, st: 'blank', on: true }); } }
    if (B.lesson !== null && LESSON[B.lesson]?.any) for (const f of foes(B)) f.hp = Math.min(f.hp, Math.round(f.maxhp * 0.07));      // one stroke would do it, either way
    if (B.round === LATE + 1) ev(G, 'late');
    ev(G, 'round', { n: B.round });
}
const unitByRef = (B, ref) => B.units.find((u) => u.ref === ref && u.alive);
const lowest = (B) => allies(B).sort((a, b) => a.hp / a.maxhp - b.hp / b.maxhp)[0];

function planIntents(G, B) {
    const party = allies(B);
    for (const f of foes(B)) {
        f.intents = [];
        if (f.collapsed === 2) { f.intents.push({ ...FOES[f.ref].moves.find((x) => x.k === 'hit'), target: aimAt(G, B), getup: true }); continue; }      // it will be up again when you have finished: the tag says so now
        if (f.collapsed) continue;
        if (f.charging) { const c = f.charging; f.intents.push({ ...c, k: 'unleash', target: c.all ? null : aimAt(G, B, c.target) }); f.charging = null; continue; }
        const def = FOES[f.ref];
        for (let i = 0; i < f.acts; i++) {
            let pool = def.moves.filter((x) => (x.k !== 'summon' || (foes(B).length < 3 && B.round % 3 === 0)) && (x.k !== 'charge' || (B.round > 0 && i === 0 && !f.lastCharge)) && (x.k !== 'smudge' || B.flow.n >= 1) && (x.k !== 'steal' || B.qi >= 1) && (x.k !== 'heal' || f.hp < f.maxhp * 0.7));
            if (!pool.length) pool = def.moves.filter((x) => x.k === 'hit');
            const tot = pool.reduce((a, x) => a + (x.w || 1), 0);
            let r = G.rng() * tot, mv = pool[0];
            for (const x of pool) { r -= x.w || 1; if (r <= 0) { mv = x; break; } }
            f.intents.push({ ...mv, target: ['hit', 'steal', 'curse', 'charge', 'blank'].includes(mv.k) && !mv.all && party.length ? aimAt(G, B) : null });
        }
        f.lastCharge = f.intents.some((x) => x.k === 'charge');
        if (f.trait === 'tide' && B.round % 3 === 2) f.intents.push({ k: 'all', name: 'The tide', pow: 0.85, tide: true });
    }
}
/** Who a blow is for: whoever is Standing Out, else a friend at random. Decided when the tag is written, and shown on it. */
function aimAt(G, B, keep = null) {
    let p = allies(B); const stand = p.find((u) => u.st.taunt);
    if (B.gentle && !stand && p.length > 1) { const free = p.filter((u) => !foes(B).some((f) => f.intents.some((i) => i.target === u.uid))); if (free.length) p = free; }
    const t = stand || (keep && p.find((u) => u.uid === keep)) || G.rng.pick(p);
    return t?.uid ?? null;
}
/** Somebody stands out, or falls: every tag that named another is written again, in front of the player. */
function reaim(G, B) {
    const p = allies(B); if (!p.length) return; const taunt = p.find((u) => u.st.taunt); let any = false;
    for (const f of foes(B)) for (const it of f.intents) if (it.target && it.target !== (taunt?.uid ?? it.target)) { it.target = taunt.uid; any = true; }
    if (any) ev(G, 'reaim');
}
/** What a foe's tag says: the expected harm to its target, before Shields. */
export function intentDamage(B, f, it) {
    if (!['hit', 'all', 'unleash', 'steal'].includes(it.k)) return 0;
    const t = (it.target && unit(B, it.target)) || allies(B)[0];
    if (!t) return 0;
    return Math.round(foeHit(B, f, t, powOf(it) * (it.hits || 1)));
}
const powOf = (it) => it.k === 'steal' ? 0.6 : it.pow ?? (it.all || it.k === 'all' ? 0.7 : 1);
function foeHit(B, f, t, pow) {
    let d = pow * f.atk * (2 * f.atk / (f.atk + t.guard));
    if (f.st.weak) d *= 0.75;
    if (f.st.might) d *= 1.25;
    if (f.trait === 'rage' && f.hp < f.maxhp / 2) d *= 1.3;
    if (f.trait === 'heat') d *= 1 + 0.1 * (B.round - 1);
    if (f.trait === 'riddle' && B.peakFlow >= 3) d *= 0.5;
    if (B.rules.includes('grudge') && B.round >= 4) d *= 1.25;
    if (B.round > LATE) d *= 1 + 0.1 * (B.round - LATE);        // the candles burn low: no fight lasts for ever
    if (t.st.fray) d *= 1.25;
    if (t.ref === 'killa') d *= 0.88;
    if (t.braced) d *= 0.5;
    return d;
}

// ------------------------------------------------------------------ Flow
/** The phase a stroke will count as. Shiori's ink becomes whatever comes next. */
export function strokeEl(B, u, el) { return el === 'ink' ? (u.ref === 'shiori' ? (B.flow.last ? feeds(B.flow.last) : 'wood') : null) : el; }
/** Where the Flow would stand after a stroke of this phase. */
export function nextFlow(B, el, steps = 1) {
    const { last, n } = B.flow;
    if (!el) return { last, n, move: 'hold' };
    if (!last || !n) return { last: el, n: 1, move: 'start' };
    if (el === feeds(last) || (B.m.reverse && el === fedBy(last))) return { last: el, n: n + steps, move: 'grow' };
    if (el === last) return { last, n, move: 'hold' };
    return { last: el, n: 1, move: 'break' };
}
const flowMul = (B, n) => 1 + (FLOW_STEP + (B.m.flow || 0)) * Math.max(0, n - 1);
export const charAt = (B) => CHARACTER_AT - (B.m.charAt || 0);

function setFlow(G, B, u, el, steps = 1) {
    const f = nextFlow(B, el, steps), lost = B.flow.n;
    B.flow = { last: f.last, n: f.n };
    B.best = Math.max(B.best, f.n); B.peakFlow = Math.max(B.peakFlow || 0, f.n);
    ev(G, 'flow', { ...B.flow, move: f.move, uid: u.uid });
    if (el === 'water') B.watered = true;
    if (f.move === 'break') {
        if (B.m.breakDmg) for (const x of foes(B)) hurtFoe(G, B, u, x, Math.max(u.might, u.brush) * 0.45 * lost, { el, char: true });
        if (B.rules.includes('listening')) { ev(G, 'rule', { id: 'listening' }); for (const x of foes(B)) { const v = Math.min(x.maxhp - x.hp, Math.round(x.maxhp * 0.05)); if (v > 0) { x.hp += v; ev(G, 'heal', { uid: x.uid, v }); } } }
    }
    if (f.move === 'grow') {
        train(G, u, 'grace', 1);
        if (B.m.flowQi && f.n >= 3) gainQi(G, B, 1);
        if (B.m.flowHealAll) for (const t of allies(B)) healUnit(G, B, t, t.maxhp * B.m.flowHealAll, { quiet: true, raw: true });
        if (B.m.flowHeal) { const t = lowest(B); if (t && t.hp < t.maxhp) healUnit(G, B, t, t.maxhp * B.m.flowHeal, { quiet: true, raw: true }); }
    }
    return f;
}
function maybeCharacter(G, B, u, force = false) {
    if (!force && B.flow.n < charAt(B)) return;
    const el = B.flow.last || 'wood';
    B.chars++; if (B.kind !== 'prologue') G.stats.characters++;
    const k = (1 + (B.m.character || 0));
    const h = B.units[0].side === 'p' ? B.units[0] : u;
    ev(G, 'character', { el, uid: u.uid });
    B.flow = B.m.charKeep ? { last: el, n: B.m.charKeep } : { last: null, n: 0 };
    const strike = Math.max(h.might, h.brush) * 1.5 * k;
    if (el === 'wood') for (const a of allies(B)) healUnit(G, B, a, h.mercy * 1.5 * k);
    if (el === 'fire') for (const f of foes(B)) { hurtFoe(G, B, u, f, strike * 1.35, { el, char: true }); if (f.alive) addSt(G, f, 'burn', 3, h.brush * 0.45 * (1 + (B.m.burn || 0))); }
    if (el === 'earth') for (const a of allies(B)) giveShield(G, B, a, h.guard * 2.6 * k);
    if (el === 'metal') for (const f of foes(B)) { hurtFoe(G, B, u, f, strike * 0.9, { el, char: true }); if (f.alive) cut(G, B, f, 2); }
    if (el === 'water') { gainQi(G, B, 4); for (const a of allies(B)) cleanse(G, a); for (const f of foes(B)) addSt(G, f, 'weak', 2); for (const a of allies(B)) healUnit(G, B, a, h.mercy * 0.5 * k, { quiet: true }); }
    if (B.m.charBurn) for (const f of foes(B)) addSt(G, f, 'burn', 4, h.brush * 0.4 * (1 + (B.m.burn || 0)));
    if (B.rules.includes('festival')) gainQi(G, B, 2);
    ev(G, 'flow', { ...B.flow, move: 'write' });
}

// ------------------------------------------------------------------ harm, healing, strings
export function matchup(el, foeEl) {
    if (!el || el === 'ink' || foeEl === 'ink') return 1;
    return overcomes(el) === foeEl ? WEAK : feeds(el) === foeEl ? FED : 1;
}
const bothOf = (B) => B.m.both && (B.kind === 'boss' || (B.freed.length && B.slain.length)) ? B.m.both : 0;
function dmgMods(G, B, u, s, f) {
    const m = B.m;
    let k = 1 + (m.dmg || 0) + bothOf(B);
    const qi = B.preQi ?? B.qi, cost = s ? s.cost || 0 : 0;
    if (s && m.fullQi && qi >= 6) k *= 1 + m.fullQi;
    if (s?.id === 'basic' && m.emptyQi && qi <= 2) k *= 2;
    if (cost >= 2) k *= 1 + (m.bigDmg || 0) + (B.rules.includes('thinair') ? 0.25 : 0);
    if (m.soloDmg && foes(B).length === 1) k *= 1 + m.soloDmg;
    if (m.whet && s?.elNow && WHEEL.indexOf(s.elNow) + 1 === m.whet) k *= 1.2;
    if (s?.cut) k += m.cutDmg || 0;
    if (u.st.might) k *= 1.35;
    if (u.st.weak) k *= 0.75;
    if (m.fullDmg && allies(B).every((a) => a.hp >= a.maxhp * 0.7)) k *= 1 + m.fullDmg;
    if (m.lowDmg && allies(B).some((a) => a.hp < a.maxhp * 0.4)) k *= 1 + m.lowDmg;
    if (f) {
        if (f.collapsed) k *= (f.trait === 'bound' ? 2 : COLLAPSED_BONUS) + (m.collapse || 0) + (u.ref === 'oye' ? 0.3 : 0), k *= s?.vsCollapsed || 1;
        if (f.st.fray) k *= 1.25;
        if (f.trait === 'shell' && f.strings === f.maxStrings && !f.collapsed) k *= 0.5;
        if (f.flick && s?.elNow !== 'water') k *= 0.5;
        if (f.gone) k = 0;
        if (f.trait === 'self' && s && B.lastSkill === s.id && s.id !== 'basic') k *= 0.5;
    }
    if (s?.duet) k *= 1 + (m.duet || 0);
    return k;
}
export function rankOf(G, u, s) { return u.ref === 'hero' ? G.hero.skills[s.id]?.rank || 1 : 1 + Math.floor(realmOf(G) / 2); }
const rankMul = (r) => 1 + 0.12 * (r - 1);
export function powerOf(G, u, s) { return s.pow * rankMul(rankOf(G, u, s)) * (u.ref === 'hero' && G.hero.skills[s.id]?.tech === 'heavy' ? 1.3 : 1); }
export function costOf(G, B, u, s) {
    let c = s.cost;
    if (u.ref === 'hero' && G.hero.skills[s.id]?.tech === 'swift') c -= 1;
    if (s.duet && B.m.duet) c -= 1;
    if (B.m.firstCheap && !B.firstUsed) c -= 1;
    if (u.ref === 'sunniva' && !B.sunnivaUsed) c = 0;
    return Math.max(0, c);
}
/** The harm a stroke would do, critical hits aside: shown before the player commits. */
export function expect(G, B, u, s, f, { flow } = {}) {
    const el = strokeEl(B, u, s.el), nf = flow || nextFlow(B, el, 1);
    const atk = u[s.scale] ?? u.brush;
    const base = powerOf(G, u, s) * atk * (s.pierce ? 1.35 : 2 * atk / (atk + f.guard));
    return base * flowMul(B, nf.n) * matchup(el, f.el) * dmgMods(G, B, u, { ...s, elNow: el }, f);
}
export function expectHeal(G, B, u, s) {
    const nf = nextFlow(B, strokeEl(B, u, s.el), 1);
    return powerOf(G, u, s) * (u[s.scale] ?? u.mercy) * flowMul(B, nf.n) * (1 + ((s.kind === 'shield' ? B.m.shield : B.m.heal) || 0)) * (s.duet ? 1 + (B.m.duet || 0) : 1);
}

function hurtFoe(G, B, u, f, v, o = {}) {
    if (!f.alive) return 0;
    if (f.gone) { ev(G, 'miss', { uid: f.uid }); return 0; }
    v = Math.max(1, Math.round(v));
    const ab = o.pierce ? 0 : Math.min(f.shield, v);
    f.shield -= ab;
    f.hp -= v - ab;
    f.flick = false; if (!o.dot && !o.char) f.struck = true;
    if (o.dot && B.m.burnHeal) for (const a of allies(B)) healUnit(G, B, a, v * B.m.burnHeal / Math.max(1, allies(B).length), { quiet: true, raw: true });
    ev(G, 'hit', { from: u?.uid, uid: f.uid, v, ab, el: o.el, crit: !!o.crit, weak: !!o.weak, fed: !!o.fed, char: !!o.char, dot: !!o.dot });
    if (f.trait === 'thorns' && u && !o.dot && !o.char && u.alive) { const r = Math.min(u.hp - 1, Math.max(1, Math.round(v * 0.08))); if (r > 0) u.hp -= r; ev(G, 'hurt', { uid: u.uid, v: r, thorns: true }); }
    const half = FOES[f.ref].half;
    if (half && !f.halfDone && f.hp <= f.maxhp / 2 && f.hp > 0) {
        f.halfDone = true;
        ev(G, 'half', { uid: f.uid, text: half.say });
        if (half.act === 'buff') addSt(G, f, 'might', 3);
        if (half.act === 'heal') { const h = Math.round(f.maxhp * 0.12); f.hp += h; ev(G, 'heal', { uid: f.uid, v: h }); }
    }
    if (B.lesson !== null && B.lesson < LESSON.length) f.hp = Math.max(f.hp, 2);
    if (f.hp <= 0) fell(G, B, f, u);
    return v;
}
function fell(G, B, f, u) {
    if (f.trait === 'undying' && !f.risen && !f.collapsed) {
        f.risen = true; f.hp = Math.round(f.maxhp * 0.4); f.st = {};
        ev(G, 'rise', { uid: f.uid }); return;
    }
    f.hp = 0;
    if (f.boss) { f.kneel = true; f.alive = false; ev(G, 'kneel', { uid: f.uid }); return; }
    f.alive = false;
    B.slain.push(f.ref); G.seen[f.ref].slain++; if (G.J) G.J.slain++;
    ev(G, 'fall', { uid: f.uid, ref: f.ref });
    burnOn(G, B, f);
    // the edge a blow leaves you with: breath, and the others flinch. Mercy has none of this; it has other things.
    gainQi(G, B, 1 + (B.m.slayQi || 0));
    if (foes(B).length) { ev(G, 'momentum', { uid: u?.uid }); for (const o of foes(B)) cut(G, B, o, 1); if (u?.alive && u.side === 'p') addSt(G, u, 'might', 3); }
    if (u && u.side === 'p') encore(G, B, u);
}
function burnOn(G, B, f) { if (B.m.burnSpread && f.st.burn) for (const o of foes(B)) if (o !== f) addSt(G, o, 'burn', f.st.burn.n, f.st.burn.v); }
function encore(G, B, u) { if (!B.m.encore || B.encored || !u.alive || B.phase !== 'party') return; B.encored = true; B.again = u.uid; }
export function cut(G, B, f, n, by = null) {
    if (!f.alive || f.collapsed || n <= 0 || f.gone) return;
    const was = f.strings;
    f.strings = Math.max(0, f.strings - n);
    ev(G, 'cut', { uid: f.uid, n: was - f.strings, left: f.strings });
    if (f.strings === 0) {
        const loud = f.intents.some((i) => i.k === 'unleash' || i.k === 'charge');
        f.collapsed = 1; f.charging = null; f.intents = [];
        G.stats.collapses++;
        if (f.trait === 'heads' && f.acts > 1) { f.acts--; ev(G, 'head', { uid: f.uid }); }
        ev(G, 'collapse', { uid: f.uid });
        if (B.m.interrupt && loud) { gainQi(G, B, 3); for (const a of allies(B)) healUnit(G, B, a, a.maxhp * 0.12, { raw: true }); }
        if (B.m.collapseQi) gainQi(G, B, B.m.collapseQi);
        if (B.m.cutLoose && f.boss) for (const a of allies(B)) healUnit(G, B, a, a.maxhp * 0.15, { raw: true });
        burnOn(G, B, f);
        if (B.m.snapDmg) hurtFoe(G, B, null, f, f.maxhp * B.m.snapDmg, { el: 'metal', char: true });
        if (by) encore(G, B, by);
        if (B.m.chainCut && !B.chaining) { B.chaining = true; for (const o of foes(B)) if (o !== f) cut(G, B, o, 1); B.chaining = false; }
    }
}
function healUnit(G, B, t, v, { quiet = false, raw = false } = {}) {
    if (!t.alive) return 0;
    if (!raw) v *= 1 + (B.m.heal || 0) + bothOf(B);
    if (t.st.curse) v *= 0.5;
    v = Math.round(v);
    const room = t.maxhp - t.hp, got = Math.min(room, v);
    t.hp += got;
    if (B.m.overheal && v > room) giveShield(G, B, t, (v - room) * 0.6, true);
    ev(G, 'heal', { uid: t.uid, v: got, quiet });
    return got;
}
function giveShield(G, B, t, v, raw = false) {
    v = Math.round(v * (raw ? 1 : 1 + (B.m.shield || 0)));
    t.shield = Math.min(t.maxhp, t.shield + v);
    ev(G, 'shield', { uid: t.uid, v });
}
function gainQi(G, B, n) { const b = B.qi; B.qi = Math.min(B.qiMax, B.qi + n); if (B.qi > b) ev(G, 'qi', { n: B.qi - b }); }
function addSt(G, u, id, n, v = 0) {
    if (!u.alive) return;
    const o = u.st[id];
    u.st[id] = { n: Math.max(o?.n || 0, n), v: Math.max(o?.v || 0, v) };
    ev(G, 'status', { uid: u.uid, st: id, on: true });
    if (id === 'taunt' && u.side === 'p') reaim(G, G.B);
    if (id === 'burn' && u.side === 'e' && G.B?.m.burnWeak) addSt(G, u, 'weak', u.st.burn.n);
}
function cleanse(G, u) { let any = false; for (const k of ['burn', 'weak', 'fray', 'curse', 'blank']) if (u.st[k]) { delete u.st[k]; any = true; } if (any) ev(G, 'cleanse', { uid: u.uid }); }
function train(G, u, art, n) { if (u.side === 'p') G.artGain[art] = (G.artGain[art] || 0) + n * (u.ref === 'hero' ? 1 : 0.5); }

// ------------------------------------------------------------------ the party's turn
export const BASIC = (u) => ({ id: 'basic', name: u.ref === 'hero' ? 'Brush Strike' : COMPANIONS[u.ref].basic, el: u.el, cost: 0, kind: 'dmg', target: 'foe', pow: 1, scale: u.might >= u.brush ? 'might' : 'brush', cut: 0, icon: 'ink' });
export function releaseAt(B, f) {
    if (f.boss || f.ref === 'shadow') return 0;
    if (B.m.cutLoose && f.collapsed) return 1;
    return Math.min(0.95, (f.trait === 'breadlover' ? 0.65 : RELEASE_AT) + (f.collapsed ? 0.1 : 0) + (B.m.release || 0));
}
/** What it wants before it will listen: a condition out of its own story. */
export function pleaMet(B, f) {
    const p = PLEAS[f.ref]; if (!p || (B.m.cutLoose && f.collapsed)) return true;
    switch (p[0]) {
    case 'spilt': return !!f.spilt; case 'down': return !!f.collapsed; case 'noburn': return !f.st.burn; case 'calm': return !f.struck; case 'flow': return B.flow.n >= 3;
    case 'alone': return foes(B).length === 1; case 'tea': return !!B.poured; default: return B.flow.last === p[0] && B.flow.n > 0;
    }
}
export const listens = (B, f) => f.alive && f.side === 'e' && !f.gone && releaseAt(B, f) > 0 && f.hp / f.maxhp <= releaseAt(B, f);
export const canRelease = (B, f) => listens(B, f) && pleaMet(B, f) && B.qi >= (B.m.releaseQi ? 0 : 1);
export function usable(G, B, u, id) {
    if (B.phase !== 'party' || !u.alive || u.acted) return false;
    if (id === 'basic' || id === 'brace') return true;
    if (u.st.blank) return false;
    const s = SKILLS[id];
    if (!s || (s.once && u.used[id])) return false;
    if (s.duet && !unitByRef(B, 'hero')) return false;
    return costOf(G, B, u, s) <= B.qi;
}
/** Every command open to the player right now, for the bot and the tests. */
export function options(G) {
    const B = G.B, out = [];
    if (!B || B.phase !== 'party') return out;
    for (const u of allies(B)) {
        if (u.acted) continue;
        for (const id of ['basic', 'brace', ...kitOf(G, u.ref)]) {
            if (!usable(G, B, u, id)) continue;
            const s = id === 'basic' ? BASIC(u) : SKILLS[id];
            if (id === 'brace') { out.push({ t: 'act', u: u.uid, s: id }); continue; }
            if (s.target === 'foe') for (const f of foes(B)) out.push({ t: 'act', u: u.uid, s: id, to: f.uid });
            else if (s.target === 'ally') for (const a of allies(B)) out.push({ t: 'act', u: u.uid, s: id, to: a.uid });
            else out.push({ t: 'act', u: u.uid, s: id });
        }
        for (const f of foes(B)) if (canRelease(B, f)) out.push({ t: 'act', u: u.uid, s: 'release', to: f.uid });
    }
    return out;
}

export function battleAct(G, cmd) {
    const B = G.B;
    if (!B || B.phase !== 'party') return false;
    if (cmd.t === 'unlesson') { B.lesson = null; return true; }
    if (B.lesson !== null) { const l = LESSON[B.lesson]; if (l && cmd.t === 'act' && (l.any || (cmd.u === l.u && cmd.s === l.s))) B.lesson++; else B.lesson = null; }
    if (cmd.t === 'end') { endParty(G, B); return true; }
    if (cmd.t === 'tea') return drinkTea(G, B, cmd);
    const u = unit(B, cmd.u);
    if (!u || u.side !== 'p' || !u.alive || u.acted) return false;
    const to = cmd.to ? unit(B, cmd.to) : null;
    if (cmd.s === 'brace') {
        u.acted = true; u.braced = true;
        giveShield(G, B, u, u.guard * 0.7); gainQi(G, B, 1); train(G, u, 'guard', 1);
        ev(G, 'brace', { uid: u.uid });
        if (B.m.braceHeal) healUnit(G, B, u, u.maxhp * B.m.braceHeal, { raw: true });
        if (B.m.braceFlow && B.flow.n) { setFlow(G, B, u, feeds(B.flow.last)); maybeCharacter(G, B, u); }
    } else if (cmd.s === 'release') {
        if (!to || !canRelease(B, to)) return false;
        if (!B.m.releaseQi) B.qi -= 1; else gainQi(G, B, B.m.releaseQi);
        u.acted = true; to.alive = false; to.freed = true;
        B.freed.push(to.ref); G.seen[to.ref].freed++; if (G.J) G.J.freed++;
        train(G, u, 'mercy', 3);
        if (B.m.releaseHeal) for (const a of allies(B)) healUnit(G, B, a, a.maxhp * B.m.releaseHeal, { raw: true });
        ev(G, 'release', { uid: to.uid, ref: to.ref, by: u.uid });
        burnOn(G, B, to);
    } else {
        if (!usable(G, B, u, cmd.s)) return false;
        const s = cmd.s === 'basic' ? BASIC(u) : SKILLS[cmd.s];
        if (cmd.s !== 'basic' && !kitOf(G, u.ref).includes(cmd.s)) return false;
        if (s.target === 'foe' && (!to || to.side !== 'e' || !to.alive)) return false;
        if (s.target === 'ally' && (!to || to.side !== 'p' || !to.alive)) return false;
        perform(G, B, u, s, to);
    }
    if (B.again) { const a = unit(B, B.again); B.again = null; if (a?.alive && B.phase === 'party') { a.acted = false; ev(G, 'encore', { uid: a.uid }); } }
    settle(G, B);
    if (B.phase === 'party' && allies(B).every((a) => a.acted)) endParty(G, B);
    return true;
}

function perform(G, B, u, s, to) {
    const cost = s.id === 'basic' ? 0 : costOf(G, B, u, s);
    B.preQi = B.qi;                                    // what the strokes that count your Qi go by, so the preview is the truth
    const empty = s.id === 'basic' && B.m.emptyQi && B.qi <= 2;
    B.qi -= cost; B.strokes++;
    if (s.id === 'basic') gainQi(G, B, 1); else { B.firstUsed = true; if (u.ref === 'sunniva') B.sunnivaUsed = true; }
    u.acted = true;
    if (s.once) u.used[s.id] = true;
    ev(G, 'act', { uid: u.uid, s: s.id, name: s.name, el: s.el, to: to?.uid, kind: s.kind, target: s.target, duet: !!s.duet });
    if (s.special === 'ending') { if (!B.flow.last) B.flow.last = 'metal'; maybeCharacter(G, B, u, true); B.preQi = undefined; return; }
    const el = strokeEl(B, u, s.el);
    const f = setFlow(G, B, u, el, s.special === 'copy' ? 2 : 1);
    if (s.special === 'copy') { maybeCharacter(G, B, u); B.preQi = undefined; return; }
    const mul = flowMul(B, f.n);
    const targets = s.target === 'foes' ? foes(B) : s.target === 'allies' ? allies(B) : s.target === 'self' ? [u] : [to];
    if (s.kind === 'dmg') {
        for (const t of targets) {
            if (!t.alive) continue;
            const mt = matchup(el, t.el);
            const crit = (B.m.collCrit && !!t.collapsed) || G.rng() < u.crit + (u.st.focus ? 0.4 : 0);
            const v = expect(G, B, u, s, t, { flow: f }) * (crit ? 1.6 : 1);
            const did = hurtFoe(G, B, u, t, v, { el: s.el, crit, weak: mt > 1, fed: mt < 1, pierce: s.pierce });
            if (s.heal) healUnit(G, B, u, did * s.heal);
            if (B.m.burnPop && t.alive && t.st.burn) hurtFoe(G, B, u, t, t.st.burn.v, { el: 'fire', dot: true });
            if (!t.alive && !t.kneel) continue;
            if (t.alive) {
                let n = (s.cut || 0) + (mt > 1 ? 1 : 0) + (f.n >= 3 ? 1 : 0) + (empty ? 1 : 0);
                if (t.trait === 'dread' && el === 'fire') n++;
                if (t.trait === 'dish' && el === 'earth' && !t.spilt) { t.spilt = true; n = 9; ev(G, 'spill', { uid: t.uid }); }
                cut(G, B, t, n, u); if (!t.alive) continue;
                for (const [id, turns, amt] of s.fx || []) addSt(G, t, id, turns + (id === 'burn' ? B.m.fireBurn || 0 : 0), amt ? amt * u[s.scale] * mul * (1 + (B.m.burn || 0)) * (allies(B).some((a) => a.ref === 'idris') ? 1.5 : 1) : 0);
                if (B.m.fireBurn && el === 'fire' && !(s.fx || []).some((x) => x[0] === 'burn')) addSt(G, t, 'burn', 2, u[s.scale] * 0.25 * (1 + (B.m.burn || 0)));
            }
        }
        for (const [id, turns] of s.selfFx || []) addSt(G, u, id, turns);
        train(G, u, s.scale, targets.length > 1 ? 1.5 : 1);
    } else {
        if (s.revive) for (const a of B.units) if (a.side === 'p' && !a.alive) { a.alive = true; a.acted = true; a.hp = 1; a.st = {}; healUnit(G, B, a, a.maxhp * s.revive, { raw: true }); ev(G, 'revive', { uid: a.uid }); }
        let mended = 0;
        for (const t of s.target === 'allies' ? allies(B) : targets) {
            const v = powerOf(G, u, s) * (u[s.scale] ?? u.mercy) * mul * (s.duet ? 1 + (B.m.duet || 0) : 1);
            if (s.cleanse) cleanse(G, t);
            if (s.kind === 'heal') { healUnit(G, B, t, v); mended += v / (s.target === 'allies' ? 2 : 1); }
            if (s.kind === 'shield') giveShield(G, B, t, v);
            for (const [id, turns, amt] of s.fx || []) addSt(G, t, id, turns, amt ? amt * u.mercy * mul : 0);
        }
        if (mended && B.m.healHit) { const f0 = foes(B).sort((a, b) => b.hp - a.hp)[0]; if (f0) hurtFoe(G, B, u, f0, mended * 0.8 * (1 + (B.m.heal || 0)), { el }); }
        train(G, u, s.kind === 'heal' ? 'mercy' : s.kind === 'shield' ? 'guard' : s.scale, 1.5);
    }
    B.lastSkill = s.id;
    maybeCharacter(G, B, u); B.preQi = undefined;
}

function drinkTea(G, B, { id, to }) {
    if (B.tea >= (B.rules.includes('nightmarket') ? 2 : 1) || !(G.teas[id] > 0)) return false;
    const t = to ? unit(B, to) : lowest(B);
    if (id === 'ginger' && (!t || !t.alive || t.side !== 'p')) return false;
    G.teas[id]--; B.tea++; B.poured = true;
    ev(G, 'tea', { id, uid: t?.uid });
    if (id === 'ginger') healUnit(G, B, t, t.maxhp * (B.m.tea || 0.2) * 1.4);
    if (id === 'jasmine') gainQi(G, B, 3);
    if (id === 'chrysanth') for (const a of allies(B)) { cleanse(G, a); healUnit(G, B, a, a.maxhp * (B.m.tea || 0.2) * 0.5); }
    if (id === 'cloud') { gainQi(G, B, 2); for (const a of allies(B)) healUnit(G, B, a, a.maxhp * (B.m.tea || 0.2) * 0.7); }
    if (id === 'ember') for (const a of allies(B)) { addSt(G, a, 'might', 3); healUnit(G, B, a, a.maxhp * 0.08); }
    if (id === 'moon') for (const a of allies(B)) { cleanse(G, a); addSt(G, a, 'focus', 3); addSt(G, a, 'regen', 3, B.units[0].mercy * 0.35); }
    if (B.m.teaQi) gainQi(G, B, B.m.teaQi);
    return true;
}

// ------------------------------------------------------------------ the foes' turn
function endParty(G, B) {
    B.phase = 'foes';
    ev(G, 'foesturn'); B.soon = [];                        // Frayed by a foe takes hold when they have all moved, so every tag stays true
    // burning, on both sides
    for (const f of foes(B)) if (f.st.burn) hurtFoe(G, B, null, f, (f.st.burn.v || f.maxhp * 0.04) * (B.m.burnSpread && foes(B).length === 1 ? 2 : 1), { el: 'fire', dot: true });
    settle(G, B); if (B.phase !== 'foes') return;
    for (const f of foes(B)) {
        if (!f.alive) continue;
        if (f.collapsed === 1) { f.collapsed = 2; continue; }                // it lies there: this turn is lost, and the party has the next one free
        if (f.collapsed === 2) { f.collapsed = 0; f.maxStrings += f.boss ? 1 : 0; f.strings = f.maxStrings; ev(G, 'getup', { uid: f.uid }); }
        for (const it of f.intents) { if (f.alive && allies(B).length) foeMove(G, B, f, it); }
        if (!allies(B).length) break;
    }
    if (B.rules.includes('noon') && B.round >= 3 && !B.watered && allies(B).length) { ev(G, 'rule', { id: 'noon' }); for (const u of allies(B)) harm(G, B, u, null, u.maxhp * 0.05, { dot: true }); }
    // the round ends: mending, and statuses fade
    for (const u of B.units) {
        if (!u.alive) continue;
        if (u.side === 'p' && u.st.burn) harm(G, B, u, null, u.st.burn.v, { dot: true });
        if (u.alive && u.st.regen) healUnit(G, B, u, u.st.regen.v, { quiet: true });
        for (const k in u.st) if (--u.st[k].n <= 0) { delete u.st[k]; ev(G, 'status', { uid: u.uid, st: k, on: false }); }
        u.braced = false;
        if (u.side === 'p') u.shield = Math.floor(u.shield * 0.5);
        else u.shield = Math.floor(u.shield * 0.6);
    }
    frayNow(G, B);
    settle(G, B);
    if (B.phase === 'foes') newRound(G, B);
}
function frayNow(G, B) { for (const [id, n] of B.soon || []) { const u = unit(B, id); if (u?.alive && n > 1) addSt(G, u, 'fray', n - 1); } B.soon = []; }
function harm(G, B, t, f, v, o = {}) {
    if (!t.alive) return;
    v = Math.max(1, Math.round(v));
    const ab = o.dot ? 0 : Math.min(t.shield, v);
    t.shield -= ab; t.hp -= v - ab;
    ev(G, 'hurt', { from: f?.uid, uid: t.uid, v, ab, dot: !!o.dot });
    if (ab > 0 && f?.alive && B.m.shieldBack) hurtFoe(G, B, null, f, ab, { el: 'earth', char: true });
    train(G, t, 'vigor', 1);
    if (t.hp <= 0) {
        if (B.m.unbroken && !B.unbroken) { B.unbroken = true; t.hp = 1; ev(G, 'unbroken', { uid: t.uid }); return; }
        if (B.m.revive && !B.revived) { B.revived = true; t.hp = Math.round(t.maxhp * B.m.revive); t.st = {}; ev(G, 'revive', { uid: t.uid }); if (B.m.reviveBold) addSt(G, t, 'might', 3); return; }
        t.hp = 0; t.alive = false; t.st = {}; t.shield = 0;
        ev(G, 'down', { uid: t.uid });
    }
}
function foeMove(G, B, f, it) {
    const party = allies(B);
    if (!party.length) return;
    let t = (it.target && party.find((u) => u.uid === it.target)) || party[0];                    // if the one it wanted has fallen, whoever stands first
    ev(G, 'foeact', { uid: f.uid, k: it.k, name: it.name, to: it.all || it.k === 'all' ? null : t.uid, all: !!(it.all || it.k === 'all') });
    const strike = (x, pow) => {
        harm(G, B, x, f, foeHit(B, f, x, pow));
        if (x.alive && it.st === 'fray') B.soon.push([x.uid, it.turns || 2]); else if (x.alive && it.st) addSt(G, x, it.st, it.turns || 2, it.st === 'burn' ? f.atk * 0.28 : 0);
        if (f.trait === 'snip' && B.flow.n > 0) { B.flow.n--; if (!B.flow.n) B.flow.last = null; ev(G, 'flow', { ...B.flow, move: 'snip' }); }
        if (f.trait === 'web' && B.qi > 0) { B.qi--; ev(G, 'qi', { n: -1 }); }
    };
    if (it.k === 'hit' || (it.k === 'unleash' && !it.all)) for (let i = 0; i < (it.hits || 1); i++) { if (!t.alive) { const p = allies(B); if (!p.length) break; t = p[0]; } strike(t, powOf(it)); }
    else if (it.k === 'all' || it.k === 'unleash') for (const x of party) strike(x, powOf(it));
    else if (it.k === 'charge') { f.charging = { ...it }; ev(G, 'charge', { uid: f.uid, name: it.name }); }
    else if (it.k === 'buff') addSt(G, f, 'might', 3);
    else if (it.k === 'heal') { const v = Math.round(f.maxhp * (it.pow || 0.15)); f.hp = Math.min(f.maxhp, f.hp + v); ev(G, 'heal', { uid: f.uid, v }); }
    else if (it.k === 'shield') { f.shield += Math.round(f.guard * (it.pow || 1.5)); ev(G, 'shield', { uid: f.uid, v: f.shield }); }
    else if (it.k === 'smudge') { B.flow.n = Math.max(0, B.flow.n - 2); if (!B.flow.n) B.flow.last = null; ev(G, 'flow', { ...B.flow, move: 'smudge' }); }
    else if (it.k === 'steal') { const n = Math.min(2, B.qi); B.qi -= n; if (n) ev(G, 'qi', { n: -n }); strike(t, powOf(it)); }
    else if (it.k === 'curse') { for (const x of it.all ? party : [t]) if (it.st === 'fray') B.soon.push([x.uid, it.turns || 2]); else addSt(G, x, it.st, it.turns || 2); }
    else if (it.k === 'blank') { addSt(G, t, 'blank', 2); }
    else if (it.k === 'summon') { const n = addFoe(G, B, it.id, Math.max(1, B.lvl - 3), { hpMul: 0.5, atkMul: 0.65 }); G.seen[it.id] = { met: 0, slain: 0, freed: 0, ...G.seen[it.id] }; G.seen[it.id].met++; ev(G, 'summon', { uid: n.uid, ref: it.id }); }
}

function settle(G, B) {
    if (B.phase === 'won' || B.phase === 'lost') return;
    if (!allies(B).length) { B.phase = 'lost'; ev(G, 'lost', { kind: B.kind }); return; }
    const kneeling = B.units.find((u) => u.kneel);
    if (kneeling) { for (const f of foes(B)) { f.alive = false; f.fled = true; ev(G, 'flee', { uid: f.uid }); } }
    if (!foes(B).length) { B.phase = 'won'; ev(G, 'won', { kind: B.kind, boss: kneeling?.ref || null }); }
}

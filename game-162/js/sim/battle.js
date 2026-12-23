// SAGEBOUND — turn-based battles in the style of the early 16-bit RPGs. Pure.
//
// The party gives every hero a command, then act({t:'round'}) resolves the whole round: every living unit acts
// once, fastest first. Statuses tick at the start of the unit's own turn (damage over time, a skipped turn, then
// durations count down), so a 3-turn buff lasts for three of its owner's turns.
//
// Damage: A × pow × A / (A + D) × (0.9..1.1), where A is ATK or MAG (the mean for hybrids) and D is DEF or RES.
// Then crits ×1.6, weakness ×1.5 / resistance ×0.5 / absorption (heals), elemental reactions, resonance,
// glyphs and the status multipliers.

import { ABILITIES, STATUS, REACTIONS, RESONANCE, GLYPHS, EL_STATUS } from './data/skills.js';
import { MONSTERS } from './data/monsters.js';
import { ITEMS, EQUIP } from './data/items.js';
import { heroStats, heroBy, activeParty, abilityCost, gainXp, gainCp, partyBest } from './party.js';
import { rnd, rpick, emit, addItem, takeItem, count, gainGold, rollGear, tierForLevel, itemName, rint, sagesFreed } from './core.js';

// ------------------------------------------------------------------ monsters
export function monStats(mid, lv) {
    const M = MONSTERS[mid];
    const [h, a, d, m, r, g] = M.m;
    return {
        hp: Math.round((26 + lv * 12 + lv * lv * 0.22) * h),
        mp: 999,
        atk: Math.round((6 + lv * 2.45) * a),
        def: Math.round((5 + lv * 2.05) * d),
        mag: Math.round((6 + lv * 2.45) * m),
        res: Math.round((5 + lv * 2.05) * r),
        agi: Math.round((6 + lv * 1.55) * g),
        luk: 5 + lv,
        crit: 0.04,
        el: '',
    };
}
/** Lessons come quicker at first: experience is multiplied by this, by the number of sages freed (1.2.0). */
export const EARLY_XP = [1.5, 1.4, 1.3, 1.2];
/** What the sages' song brings the party back to when Vesper is unsung: a share of full HP and MP. */
export const SONG = { hp: 1, mp: 0.8 };
export function monXp(mid, lv) {
    const M = MONSTERS[mid];
    return Math.round((6 + 3 * lv + 0.62 * lv * lv) * Math.sqrt(M.m[0]) * (M.final ? 2 : 1) * (M.treasure ? 6 : 1));
}
export function monGold(mid, lv) {
    const M = MONSTERS[mid];
    return Math.round((4 + lv * 2.6) * (M.boss ? 10 : M.elite ? 3 : 1) * (M.treasure ? 20 : 1));
}
export const monCp = (mid, lv) => { const M = MONSTERS[mid]; return (1 + lv * 0.12) * (M.boss ? 8 : M.elite ? 2.5 : 1); };

// ------------------------------------------------------------------ setup
/**
 * enemies: [{ mid, lv }]. opts: kind ('normal' | 'elite' | 'boss' | 'final' | 'road'), first ('p' preemptive,
 * 'e' ambush or null), bg, music, ctx (what to do afterwards; the caller reads it in battleEnd).
 */
export function startBattle(G, enemies, opts = {}) {
    const units = [];
    activeParty(G).forEach((h, i) => {
        const s = heroStats(G, h);
        units.push({
            key: `p${i}`, side: 'p', hid: h.id, name: h.name, sprite: h.look, lv: h.lv,
            hp: Math.min(h.hp, s.hp), mhp: s.hp, mp: Math.min(h.mp, s.mp), mmp: s.mp, base: s, P: s.P, st: {}, ward: 0,
            alive: h.hp > 0, weak: [], resist: [], absorb: [], used: {},
        });
    });
    enemies.forEach((e, i) => {
        const M = MONSTERS[e.mid];
        const s = monStats(e.mid, e.lv);
        units.push({
            key: `e${i}`, side: 'e', mid: e.mid, name: M.name, sprite: e.mid, lv: e.lv, hp: s.hp, mhp: s.hp, mp: 999, mmp: 999,
            base: s, P: {}, st: {}, ward: 0, alive: true, boss: !!M.boss, elite: !!M.elite, hush: !!M.hush,
            weak: M.weak, resist: M.resist, absorb: M.absorb, used: {},
        });
    });
    // two of the same monster get letters, as in the old games
    const seen = {};
    for (const u of units) if (u.side === 'e') seen[u.name] = (seen[u.name] || 0) + 1;
    const nth = {};
    for (const u of units) if (u.side === 'e' && seen[u.name] > 1) { nth[u.name] = (nth[u.name] || 0) + 1; u.name += ' ' + 'ABCDE'[nth[u.name] - 1]; }
    const reso = partyBest(G, 'resoStart');
    G.battle = {
        units, round: 1, phase: 'cmd', kind: opts.kind || 'normal', first: opts.first || null, bg: opts.bg || 'bg-meadow',
        music: opts.music || (opts.kind === 'boss' || opts.kind === 'final' ? 'boss' : 'battle'),
        canFlee: !(opts.kind === 'boss' || opts.kind === 'final'), reso: { el: '', n: reso }, ctx: opts.ctx || {}, result: null, stolen: {}, phase2: false,
    };
    for (const u of units) if (u.side === 'p' && u.alive && u.P.lastStand) u.used.lastStand = false;
    G.stats.battles++;
    emit(G, 'bstart', { kind: G.battle.kind, first: G.battle.first });
    if (G.battle.first === 'p') emit(G, 'bmsg', { text: 'You caught them off guard!' });
    if (G.battle.first === 'e') emit(G, 'bmsg', { text: 'Ambush! The enemy strikes first!' });
    return G.battle;
}

// ------------------------------------------------------------------ helpers
const U = (B, key) => B.units.find((u) => u.key === key);
const living = (B, side) => B.units.filter((u) => u.side === side && u.alive);
const foesOf = (B, u) => living(B, u.side === 'p' ? 'e' : 'p');
const alliesOf = (B, u) => living(B, u.side);
export function eff(u, k) {
    let v = u.base[k];
    for (const s of Object.keys(u.st)) { const m = STATUS[s]?.mods?.[k]; if (m) v *= m; }
    if (k === 'atk' && u.P.berserker && u.hp < u.mhp / 2) v *= 1 + u.P.berserker;
    return v;
}
function dmgTakenMul(u) {
    let m = 1;
    for (const s of Object.keys(u.st)) if (STATUS[s]?.dmgTaken) m *= STATUS[s].dmgTaken;
    return m;
}
function hasSkip(u) { return Object.keys(u.st).some((s) => STATUS[s]?.skip); }

export function applyStatus(G, B, u, st, turns, chance = 1) {
    if (!u.alive || !STATUS[st]) return false;
    const bad = STATUS[st].bad;
    if (bad && u.P.immune?.includes(st)) return false;
    if (bad && u.boss && STATUS[st].skip) { chance *= 0.3; turns = 1; }
    if (bad && u.boss && st === 'silence') chance *= 0.25;
    if (rnd(G) >= chance) return false;
    u.st[st] = Math.max(u.st[st] || 0, turns);
    emit(G, 'status', { u: u.key, st, on: true });
    return true;
}
function clearStatus(G, u, st) {
    if (!u.st[st]) return;
    delete u.st[st];
    emit(G, 'status', { u: u.key, st, on: false });
}
function cureBad(G, u) { for (const s of Object.keys(u.st)) if (STATUS[s].bad) clearStatus(G, u, s); }

function ko(G, B, u) {
    u.hp = 0; u.alive = false; u.st = {}; u.ward = 0;
    emit(G, 'ko', { u: u.key });
}
function heal(G, u, amt, mp = false) {
    if (!u.alive) return 0;
    amt = Math.max(0, Math.round(amt));
    if (mp) { const was = u.mp; u.mp = Math.min(u.mmp, u.mp + amt); amt = u.mp - was; }
    else { const was = u.hp; u.hp = Math.min(u.mhp, u.hp + amt); amt = u.hp - was; }
    emit(G, 'heal', { u: u.key, amt, mp });
    return amt;
}
/** Take damage through wards, last stands and death. Returns damage actually taken. */
function hurt(G, B, u, dmg, info = {}) {
    dmg = Math.max(0, Math.round(dmg));
    if (u.ward > 0 && dmg > 0) {
        const soak = Math.min(u.ward, dmg);
        u.ward -= soak; dmg -= soak;
        if (u.ward <= 0) clearStatus(G, u, 'ward');
    }
    u.hp -= dmg;
    if (u.st.sleep && dmg > 0) clearStatus(G, u, 'sleep');
    emit(G, 'hit', { u: u.key, dmg, ...info });
    if (u.hp <= 0) {
        if (u.side === 'p' && u.P.lastStand && !u.used.lastStand) { u.used.lastStand = true; u.hp = 1; emit(G, 'bmsg', { text: `${u.name} refuses to fall!` }); }
        else ko(G, B, u);
    }
    return dmg;
}

// ------------------------------------------------------------------ the strike
function reaction(G, B, src, tgt, el) {
    for (const R of REACTIONS) {
        if (R.el !== el || !tgt.st[R.on]) continue;
        if (R.consume) clearStatus(G, tgt, R.on);
        if (R.add) applyStatus(G, B, tgt, R.add[0], R.add[1], 1);
        if (R.spread) for (const o of living(B, tgt.side)) if (o !== tgt) applyStatus(G, B, o, R.spread[0], R.spread[1], 0.8);
        if (R.blindAll) for (const o of living(B, tgt.side)) applyStatus(G, B, o, 'blind', R.blindAll, 0.8);
        G.stats.reactions++;
        return { mul: R.mul * (1 + (src.P.reaction || 0)), name: R.name };
    }
    return null;
}

/**
 * One damaging hit. spec: { kind, pow, el, crit, pierce, sure, vsHush, vsStatus, drain, glyph mods }.
 * Returns the damage dealt (0 on a miss).
 */
function strike(G, B, src, tgt, spec) {
    if (!tgt.alive) return 0;
    const phys = spec.kind === 'phys';
    // misses: vanish, the Ghost passive, blindness
    if (tgt.st.evade) { emit(G, 'hit', { u: tgt.key, miss: true }); return 0; }
    if (phys && !spec.sure) {
        let hit = 0.97 - Math.max(0, (eff(tgt, 'agi') - eff(src, 'agi')) / 900);
        if (src.st.blind) hit *= STATUS.blind.hitMul;
        if (tgt.P.evade) hit *= 1 - tgt.P.evade;
        if (rnd(G) > hit) { emit(G, 'hit', { u: tgt.key, miss: true }); return 0; }
    }
    let A, D;
    if (spec.kind === 'phys') { A = eff(src, 'atk'); D = eff(tgt, 'def'); }
    else if (spec.kind === 'mag') { A = eff(src, 'mag'); D = eff(tgt, 'res'); }
    else { A = (eff(src, 'atk') + eff(src, 'mag')) / 2; D = (eff(tgt, 'def') + eff(tgt, 'res')) / 2; }
    D *= 1 - Math.min(1, spec.pierce || 0);
    let dmg = A * spec.pow * (A / (A + D)) * (0.9 + rnd(G) * 0.2);
    if (src.st.focus) { dmg *= 1.6; clearStatus(G, src, 'focus'); }
    let crit = false;
    if (phys && rnd(G) < src.base.crit + (spec.crit || 0)) { crit = true; dmg *= 1.6; }
    const el = spec.el || '';
    let weak = false, resist = false, absorb = false;
    if (el) {
        if (tgt.absorb.includes(el)) absorb = true;
        else if (tgt.weak.includes(el)) { weak = true; dmg *= 1.5; }
        else if (tgt.resist.includes(el)) { resist = true; dmg *= 0.5; }
        if (tgt.P.elRes?.[el]) dmg *= 1 - tgt.P.elRes[el];
    }
    const R = absorb ? null : reaction(G, B, src, tgt, el);
    if (R) dmg *= R.mul;
    if (tgt.hush) dmg *= (spec.vsHush || 1) * (1 + (src.P.vsHush || 0));
    if (spec.vsStatus && Object.keys(tgt.st).some((s) => STATUS[s].bad)) dmg *= spec.vsStatus;
    if (spec.reso) dmg *= spec.reso;
    dmg *= dmgTakenMul(tgt);
    if (absorb) { heal(G, tgt, dmg * 0.5); return 0; }
    const done = hurt(G, B, tgt, dmg, { crit, weak, resist, el, react: R?.name || null });
    if (done && (spec.drain || src.P.drain)) heal(G, src, done * ((spec.drain || 0) + (src.P.drain || 0)));
    if (done && spec.siphon) heal(G, src, done * spec.siphon, true);
    // a fresh elemental status, when the ability names none
    if (tgt.alive && el && !spec.noElStatus && EL_STATUS[el]) {
        const st = EL_STATUS[el];
        applyStatus(G, B, tgt, st, STATUS[st].skip ? 1 : 3, (phys ? 0.1 : 0.18) * (spec.hex || 1));
    }
    // counters
    if (phys && spec.single && tgt.alive && tgt.side !== src.side && src.alive && rnd(G) < (tgt.P.counter || 0)) {
        emit(G, 'bmsg', { text: `${tgt.name} counters!` });
        strike(G, B, tgt, src, { kind: 'phys', pow: 1, el: tgt.base.el });
    }
    return done;
}

// ------------------------------------------------------------------ targeting
function pickFoe(G, B, u) {
    const foes = foesOf(B, u);
    if (!foes.length) return null;
    const taunt = foes.filter((f) => f.st.taunt);
    if (taunt.length) return taunt[0];
    if (u.side === 'e' && rnd(G) < 0.3) return foes.reduce((a, b) => (a.hp / a.mhp < b.hp / b.mhp ? a : b));
    return rpick(G, foes);
}
function resolveTargets(G, B, u, tgtMode, tkey) {
    const foes = foesOf(B, u), allies = alliesOf(B, u);
    switch (tgtMode) {
        case 'foe': {
            let t = tkey ? U(B, tkey) : null;
            if (!t || !t.alive || t.side === u.side) t = pickFoe(G, B, u);
            // a guarded ally takes the blow instead
            if (t && t.st.cover && t.coverBy) { const c = U(B, t.coverBy); if (c && c.alive && c !== t) t = c; }
            return t ? [t] : [];
        }
        case 'foes': return foes;
        case 'rnd': return foes;
        case 'ally': {
            let t = tkey ? U(B, tkey) : null;
            if (!t || !t.alive || t.side !== u.side) t = allies.reduce((a, b) => (a.hp / a.mhp <= b.hp / b.mhp ? a : b), allies[0]);
            return t ? [t] : [];
        }
        case 'allies': return allies;
        case 'self': return [u];
        case 'ko': {
            const t = tkey ? U(B, tkey) : null;
            if (t && !t.alive && t.side === u.side) return [t];
            const dead = B.units.filter((x) => x.side === u.side && !x.alive);
            return dead.length ? [dead[0]] : [];
        }
        default: return [];
    }
}

// ------------------------------------------------------------------ abilities
function useAbility(G, B, u, abId, tkey, free = false) {
    const A = ABILITIES[abId];
    const h = u.side === 'p' ? heroBy(G, u.hid) : null;
    const glyphs = h ? (h.glyphs[abId] || []) : [];
    const gm = { pow: 1, spread: false, echo: 0, siphon: 0, linger: false, hex: 1, ward: 0, pierce: 0, el: null };
    for (const g of glyphs) {
        const Gd = GLYPHS[g];
        if (Gd.pow) gm.pow *= Gd.pow;
        if (Gd.spread) gm.spread = true;
        if (Gd.echo) gm.echo = Gd.echo;
        if (Gd.siphon) gm.siphon = Gd.siphon;
        if (Gd.linger) gm.linger = true;
        if (Gd.hex) gm.hex = Gd.hex;
        if (Gd.ward) gm.ward = Gd.ward;
        if (Gd.pierce) gm.pierce = Gd.pierce;
        if (Gd.infuse) gm.el = Gd.infuse;
    }
    const magic = A.kind !== 'phys' && A.kind !== 'steal' && A.kind !== 'scan' && A.kind !== 'flee';
    if (magic && u.st.silence && A.mp > 0) { emit(G, 'bmsg', { text: `${u.name} is silenced!` }); return; }
    if (h && !free) {
        const cost = abilityCost(G, h, abId, u.base);
        if (u.mp < cost) { emit(G, 'bmsg', { text: `${u.name} has too little MP.` }); return; }
        u.mp -= cost;
    }
    let tgtMode = A.tgt;
    if (gm.spread && tgtMode === 'foe') tgtMode = 'foes';
    if (gm.spread && tgtMode === 'ally') tgtMode = 'allies';
    const targets = resolveTargets(G, B, u, tgtMode, tkey);
    if (!targets.length) return;
    let el = gm.el || A.el || '';
    if (A.kind === 'phys' && !el) el = enchant(u) || u.base.el;
    if (A.kind === 'hybrid' && !A.el && !gm.el) el = enchant(u) || u.base.el;
    emit(G, 'act', { u: u.key, ab: abId, name: A.name, el, targets: targets.map((t) => t.key), kind: A.kind });
    // resonance: consecutive party spells of one element
    let reso = 1;
    if (u.side === 'p' && (A.kind === 'mag' || A.kind === 'hybrid') && el) {
        if (B.reso.el === el || (B.reso.el === '' && B.reso.n > 0)) B.reso.n = Math.min(RESONANCE.max, B.reso.n + 1); else B.reso.n = 1;
        B.reso.el = el;
        reso = 1 + RESONANCE.per * (B.reso.n - 1);
        if (B.reso.n > 1) emit(G, 'reso', { el, n: B.reso.n });
        G.stats.maxReso = Math.max(G.stats.maxReso, B.reso.n);
    }
    const pow = A.pow * gm.pow;
    const spec = {
        kind: A.kind === 'hybrid' ? 'hybrid' : A.kind === 'phys' || A.kind === 'steal' ? 'phys' : 'mag', pow, el, crit: A.crit || 0,
        pierce: Math.max(A.pierce || 0, gm.pierce), sure: !!A.sure, vsHush: A.vsHush || 1, vsStatus: A.vsStatus || 0, drain: A.drain || 0,
        siphon: gm.siphon, hex: gm.hex, reso, single: targets.length === 1, noElStatus: !!A.st,
    };
    let total = 0;
    const doHits = () => {
        switch (A.kind) {
            case 'phys': case 'mag': case 'hybrid': {
                const hits = A.hits || 1;
                if (A.tgt === 'rnd') { for (let i = 0; i < hits; i++) { const f = foesOf(B, u); if (!f.length) break; total += strike(G, B, u, rpick(G, f), { ...spec, single: true }); } }
                else for (const t of targets) for (let i = 0; i < hits; i++) if (t.alive) total += strike(G, B, u, t, spec);
                for (const t of targets) if (t.alive) secondary(G, B, u, t, A, gm);
                if (gm.linger) for (const t of targets) if (t.alive) applyStatus(G, B, t, 'burn', 3, 1);
                break;
            }
            case 'heal': {
                const mul = 1 + (u.P.heal || 0);
                for (const t of targets) {
                    if (A.pct) heal(G, t, t.mhp * A.pct * mul);
                    else heal(G, t, (eff(u, 'mag') * 0.95 * A.pow + 12 * A.pow) * gm.pow * mul);
                    if (A.cure) cureBad(G, t);
                    if (A.st) applyStatus(G, B, t, A.st[0], A.st[2], A.st[1]);
                    if (gm.linger) applyStatus(G, B, t, 'regen', 3, 1);
                }
                break;
            }
            case 'buff': case 'debuff': {
                for (const t of targets) {
                    if (A.st) {
                        const ok = applyStatus(G, B, t, A.st[0], A.st[2], A.st[1] * (A.kind === 'debuff' ? gm.hex : 1));
                        if (ok && A.st[0] === 'cover') { t.coverBy = u.key; }
                        if (ok && A.st[0] === 'ward') t.ward = Math.round(u.mhp * (A.wardPct || 0.3));
                        if (!ok && A.kind === 'debuff') emit(G, 'hit', { u: t.key, miss: true });
                    }
                    if (A.st2) applyStatus(G, B, t, A.st2[0], A.st2[2], A.st2[1]);
                }
                if (A.foeSt) for (const f of foesOf(B, u)) applyStatus(G, B, f, A.foeSt[0], A.foeSt[2], A.foeSt[1]);
                break;
            }
            case 'cure': for (const t of targets) cureBad(G, t); break;
            case 'revive':
                for (const t of targets) if (!t.alive) { t.alive = true; t.hp = Math.max(1, Math.round(t.mhp * A.pow)); emit(G, 'revive', { u: t.key, hp: t.hp }); }
                break;
            case 'steal': {
                const t = targets[0];
                if (A.pow > 0) total += strike(G, B, u, t, { ...spec, kind: 'phys' });
                if (A.gold) { const g = Math.round(monGold(t.mid, t.lv) * 0.6); gainGold(G, g); emit(G, 'bmsg', { text: `Pocketed ${g} gold!` }); }
                else stealFrom(G, B, u, t, A.rare);
                break;
            }
            case 'scan': {
                const t = targets[0];
                t.scanned = true;
                if (t.mid) G.dex.scan[t.mid] = true;
                emit(G, 'scan', { u: t.key });
                break;
            }
            case 'flee':
                u.alive = false; u.fled = true;
                emit(G, 'mflee', { u: u.key });
                break;
        }
    };
    doHits();
    if (gm.ward && total > 0) { u.ward += Math.round(total * gm.ward); applyStatus(G, B, u, 'ward', 3, 1); }
    // a second cast: Echo glyph, Spellweave and friends
    if (magic && !free && foesOf(B, u).length && ((gm.echo && rnd(G) < gm.echo) || (u.P.doubleCast && rnd(G) < u.P.doubleCast))) {
        emit(G, 'bmsg', { text: 'The spell echoes!' });
        useAbility(G, B, u, abId, tkey, true);
    }
}
function enchant(u) {
    for (const s of Object.keys(u.st)) if (STATUS[s].enchant) return STATUS[s].enchant;
    return '';
}
function secondary(G, B, u, t, A, gm) {
    if (A.st) applyStatus(G, B, t, A.st[0], A.st[2], Math.min(1, A.st[1] * gm.hex));
    if (A.st2) applyStatus(G, B, t, A.st2[0], A.st2[2], A.st2[1]);
}
function stealFrom(G, B, u, t, rare) {
    if (!t.alive || !t.mid) return;
    if (B.stolen[t.key]) { emit(G, 'bmsg', { text: 'Nothing left to steal.' }); return; }
    const M = MONSTERS[t.mid];
    const chance = 0.45 + (u.P.steal || 0) + (eff(u, 'agi') - eff(t, 'agi')) / 400 + (rare ? 0.1 : 0);
    if (rnd(G) > chance) { emit(G, 'bmsg', { text: `${u.name} couldn't steal anything.` }); return; }
    let item = rare ? (M.drops[M.drops.length - 1]?.[0] || M.steal) : M.steal;
    if (!item) item = 'potion';
    B.stolen[t.key] = true;
    if (item === 'gold_pouch') { const g = monGold(t.mid, t.lv); gainGold(G, g); emit(G, 'bmsg', { text: `Stole ${g} gold!` }); }
    else { addItem(G, item); emit(G, 'bmsg', { text: `Stole ${itemName(item)}!` }); }
    G.stats.steals++;
}

// ------------------------------------------------------------------ items in battle
function useItem(G, B, u, itemId, tkey) {
    const it = ITEMS[itemId];
    if (!it || !takeItem(G, itemId)) { emit(G, 'bmsg', { text: 'None left!' }); return; }
    emit(G, 'act', { u: u.key, item: itemId, name: it.name, targets: [] });
    const tgt = it.tgt || 'ally';
    const targets = resolveTargets(G, B, u, tgt, tkey);
    if (it.escape) { if (B.canFlee) { B.fled = true; emit(G, 'flee', { ok: true }); } else emit(G, 'bmsg', { text: 'There is no escape!' }); return; }
    for (const t of targets) {
        if (it.revive) { if (!t.alive) { t.alive = true; t.hp = Math.max(1, Math.round(t.mhp * it.revive)); emit(G, 'revive', { u: t.key, hp: t.hp }); } continue; }
        if (it.dmg) { const d = it.dmg * (1 + G.battle.units.filter((x) => x.side === 'p').reduce((a, x) => Math.max(a, x.lv), 1) / 12); strikeFlat(G, B, u, t, d, it.el); continue; }
        if (it.heal) heal(G, t, it.heal);
        if (it.pct) heal(G, t, t.mhp * it.pct);
        if (it.mp) heal(G, t, it.mp, true);
        if (it.mpPct) heal(G, t, t.mmp * it.mpPct, true);
        if (it.cure === 'all') cureBad(G, t); else if (it.cure) for (const s of it.cure) clearStatus(G, t, s);
    }
}
function strikeFlat(G, B, u, t, d, el) {
    if (!t.alive) return;
    let dmg = d * (0.9 + rnd(G) * 0.2);
    let weak = false, resist = false;
    if (t.absorb.includes(el)) { heal(G, t, dmg * 0.5); return; }
    if (t.weak.includes(el)) { weak = true; dmg *= 1.5; } else if (t.resist.includes(el)) { resist = true; dmg *= 0.5; }
    if (el === 'light' && t.hush) dmg *= 2;
    const R = reaction(G, B, u, t, el);
    if (R) dmg *= R.mul;
    hurt(G, B, t, dmg, { el, weak, resist, react: R?.name || null });
}

// ------------------------------------------------------------------ monster AI
function monsterMove(G, B, u) {
    const M = MONSTERS[u.mid];
    let moves = M.moves.filter(([ab]) => {
        const A = ABILITIES[ab];
        if (A.kind === 'heal') return alliesOf(B, u).some((a) => a.hp < a.mhp * 0.6);
        if (A.kind === 'buff' && A.tgt === 'self') return !u.st[A.st?.[0]];
        if (A.kind === 'flee') return B.round > 1 || rnd(G) < 0.3;
        return true;
    });
    if (!moves.length) moves = [['attack', 1]];
    let tot = 0;
    for (const m of moves) tot += m[1];
    let r = rnd(G) * tot;
    for (const m of moves) { r -= m[1]; if (r < 0) return m[0]; }
    return moves[0][0];
}

// ------------------------------------------------------------------ the round
/** cmds: [{ u: 'p0', kind: 'attack'|'ability'|'item'|'defend'|'flee', ab, item, tgt }] */
export function runRound(G, cmds) {
    const B = G.battle;
    if (!B || B.phase !== 'cmd') return false;
    const byKey = {};
    for (const c of cmds || []) byKey[c.u] = c;
    const order = B.units.filter((u) => u.alive).map((u) => ({ u, k: eff(u, 'agi') * (0.85 + rnd(G) * 0.3) }));
    order.sort((a, b) => b.k - a.k);
    emit(G, 'round', { n: B.round });
    for (const { u } of order) {
        if (B.fled || over(B)) break;
        if (!u.alive) continue;
        if (B.round === 1 && B.first && u.side !== B.first) continue;
        // start of turn: damage and healing over time, a lost turn, then durations count down
        let skip = false;
        for (const s of Object.keys(u.st)) {
            const S = STATUS[s];
            if (S.dot) {
                const src = u.side === 'e' ? living(B, 'p') : [];
                const up = src.reduce((a, x) => Math.max(a, x.P.dotUp || 0), 0);
                hurt(G, B, u, Math.min(u.mhp * S.dot * (1 + up), u.boss ? u.mhp * 0.02 * (1 + up) + 40 : 1e9), { dot: s });
            }
            if (S.hot) heal(G, u, u.mhp * S.hot);
            if (S.skip) skip = true;
        }
        if (u.alive && u.P.regenTurn) heal(G, u, u.mhp * u.P.regenTurn);
        if (u.alive && u.P.mpRegen) u.mp = Math.min(u.mmp, u.mp + Math.round(u.mmp * u.P.mpRegen));
        for (const s of Object.keys(u.st)) { if (STATUS[s].oneShot) continue; u.st[s]--; if (u.st[s] <= 0) clearStatus(G, u, s); }
        if (!u.alive) continue;
        if (skip) { emit(G, 'bmsg', { text: `${u.name} can't move!` }); continue; }
        if (u.side === 'e') {
            const ab = monsterMove(G, B, u);
            useAbility(G, B, u, ab, null);
            // a boss rallies once at half health
            if (u.boss && u.alive && !u.enraged && u.hp < u.mhp / 2) {
                u.enraged = true;
                u.st.atkUp = 99; u.st.magUp = 99;
                emit(G, 'enrage', { u: u.key });
            }
            continue;
        }
        const c = byKey[u.key] || { kind: 'attack' };
        if (c.kind === 'defend') { u.st.guard = 1; emit(G, 'act', { u: u.key, name: 'Defend', targets: [u.key] }); emit(G, 'status', { u: u.key, st: 'guard', on: true }); continue; }
        if (c.kind === 'flee') { tryFlee(G, B, u); continue; }
        if (c.kind === 'item') { useItem(G, B, u, c.item, c.tgt); continue; }
        if (c.kind === 'ability' && c.ab && c.ab !== 'attack') { useAbility(G, B, u, c.ab, c.tgt); continue; }
        // a plain attack (the Dual Strike passive swings twice)
        if (u.P.dualStrike) {
            const t = resolveTargets(G, B, u, 'foe', c.tgt)[0];
            if (!t) continue;
            emit(G, 'act', { u: u.key, ab: 'attack', name: 'Attack', targets: [t.key], el: enchant(u) || u.base.el });
            for (let i = 0; i < 2; i++) { const tt = t.alive ? t : pickFoe(G, B, u); if (tt) strike(G, B, u, tt, { kind: 'phys', pow: 0.75, el: enchant(u) || u.base.el, single: true }); }
        } else useAbility(G, B, u, 'attack', c.tgt);
    }
    // the seventh sage, unsung
    const ves = B.units.find((u) => u.mid === 'vesper');
    if (B.kind === 'final' && ves && !ves.alive && !B.phase2) {
        B.phase2 = true;
        const s = monStats('vesper_unsung', ves.lv + 2);
        Object.assign(ves, { mid: 'vesper_unsung', name: MONSTERS.vesper_unsung.name, sprite: 'vesper_unsung', lv: ves.lv + 2, hp: s.hp, mhp: s.hp, base: s, alive: true, st: {}, enraged: false, weak: MONSTERS.vesper_unsung.weak, resist: MONSTERS.vesper_unsung.resist, absorb: [] });
        emit(G, 'transform', { u: ves.key, to: 'vesper_unsung' });
        // the six sages' song (1.2.0): the fallen stand up again and everyone gets their breath back for the second half
        for (const u of B.units) {
            if (u.side !== 'p') continue;
            u.alive = true; u.st = {};
            u.hp = Math.max(u.hp, Math.round(u.mhp * SONG.hp)); u.mp = Math.max(u.mp, Math.round(u.mmp * SONG.mp));
            emit(G, 'song', { u: u.key, hp: u.hp, mp: u.mp });
        }
        G.sceneQ.push('vesper_unsung');
    }
    B.round++;
    if (B.fled) return finish(G, B, 'fled');
    if (!living(B, 'p').length) return finish(G, B, 'lose');
    if (!living(B, 'e').length) return finish(G, B, B.units.some((u) => u.side === 'e' && u.fled) && !B.units.some((u) => u.side === 'e' && !u.fled) ? 'escaped' : 'win');
    return true;
}
const over = (B) => !living(B, 'p').length || !living(B, 'e').length;

function tryFlee(G, B, u) {
    emit(G, 'act', { u: u.key, name: 'Flee', targets: [] });
    if (!B.canFlee) { emit(G, 'bmsg', { text: 'There is no escape!' }); return; }
    const pa = living(B, 'p').reduce((a, x) => a + eff(x, 'agi'), 0) / Math.max(1, living(B, 'p').length);
    const ea = living(B, 'e').reduce((a, x) => a + eff(x, 'agi'), 0) / Math.max(1, living(B, 'e').length);
    const chance = G.gifts.windstep ? 1 : Math.max(0.25, Math.min(0.95, 0.55 + (pa - ea) / (pa + ea) + (B.fleeTries || 0) * 0.15));
    B.fleeTries = (B.fleeTries || 0) + 1;
    if (rnd(G) < chance) { B.fled = true; emit(G, 'flee', { ok: true }); }
    else emit(G, 'flee', { ok: false });
}

// ------------------------------------------------------------------ the end of a battle
function finish(G, B, how) {
    B.phase = 'over';
    const res = { how, xp: 0, cp: 0, gold: 0, drops: [], gear: [], ups: [] };
    // write HP and MP back; the fallen get up with 1 HP after a win
    for (const u of B.units) {
        if (u.side !== 'p') continue;
        const h = heroBy(G, u.hid);
        if (!h) continue;
        h.hp = u.alive ? Math.max(1, u.hp) : 0;
        h.mp = Math.max(0, u.mp);
    }
    if (how === 'win' || how === 'escaped') {
        G.stats.wins++;
        const foes = B.units.filter((u) => u.side === 'e' && !u.fled);
        const P = { xp: partyBest(G, 'xp'), gold: partyBest(G, 'gold'), drop: partyBest(G, 'drop'), luk: partyBest(G, 'luk') };
        if (G.meal) { P.xp += G.meal.mods.xp || 0; P.gold += G.meal.mods.gold || 0; P.drop += G.meal.mods.drop || 0; }
        for (const u of foes) {
            res.xp += monXp(u.mid, u.lv);
            res.cp += monCp(u.mid, u.lv);
            res.gold += monGold(u.mid, u.lv);
            G.dex.mon[u.mid] = (G.dex.mon[u.mid] || 0) + 1;
            for (const q of G.quests) if (q.kind === 'hunt' && q.target === u.mid && !q.done) q.have = Math.min(q.n, q.have + 1);
            const M = MONSTERS[u.mid];
            for (const [it, ch] of M.drops) {
                if (rnd(G) < Math.min(1, ch * (1 + P.drop))) {
                    if (it === 'gold_pouch') { res.gold += monGold(u.mid, u.lv); continue; }
                    addItem(G, it); res.drops.push(it);
                }
            }
            const gearCh = M.boss ? 1 : M.elite ? 0.5 : 0.045 * (1 + P.drop);
            if (rnd(G) < gearCh) {
                const g = rollGear(G, tierForLevel(u.lv), { minRar: M.boss ? 2 : M.elite ? 1 : 0, luck: P.luk });
                res.gear.push(g.uid);
            }
            if (rnd(G) < 0.03 * (1 + P.drop)) { const gem = rpick(G, ['ruby', 'sapphire', 'emerald', 'topaz', 'diamond', 'onyx', 'pearl']) + (u.lv > 40 && rnd(G) < 0.3 ? 2 : 1); addItem(G, gem); res.drops.push(gem); }
        }
        res.xp = Math.round(res.xp * (1 + P.xp) * (EARLY_XP[sagesFreed(G)] || 1));
        res.gold = Math.round(res.gold * (1 + P.gold));
        res.cp = Math.max(1, Math.round(res.cp));
        gainGold(G, res.gold);
        const inParty = new Set(G.party);
        for (const h of G.heroes) {
            const share = inParty.has(h.id) ? (h.hp > 0 ? 1 : 0) : 0.3;
            if (!share) continue;
            const lv0 = h.lv;
            gainXp(G, h, res.xp * share);
            gainCp(G, h, h.main, res.cp * share);
            if (h.sub) gainCp(G, h, h.sub, res.cp * share * 0.5);
            if (h.lv > lv0 && inParty.has(h.id)) res.ups.push({ hid: h.id, lv: h.lv });
        }
        const surv = partyBest(G, 'survivalist');
        for (const h of activeParty(G)) {
            if (h.hp <= 0) h.hp = 1;
            if (surv) { const s = heroStats(G, h); h.hp = Math.min(s.hp, h.hp + Math.round(s.hp * surv)); }
        }
        if (G.meal && G.meal.left > 0 && --G.meal.left <= 0) { emit(G, 'msg', { text: 'The meal\'s blessing fades.' }); G.meal = null; }
    }
    if (how === 'fled') for (const h of activeParty(G)) if (h.hp <= 0) h.hp = 1;
    B.result = res;
    emit(G, 'bend', { how });
    return true;
}

/** The commands the party can give a hero, for the menus and the bot. */
export function canAct(B, key) { const u = U(B, key); return !!u && u.alive && u.side === 'p'; }
export { U as unitByKey, living };
export const _test = { strike, reaction, monsterMove };
// silence unused-import lint in some tools
void count; void rint; void EQUIP;

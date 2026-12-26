// An auto-player that uses the same commands as a person. battleBot plays one battle move; lifeBot runs everything else:
// building, cultivating, choosing paths and marks, the campfire, the ending. skill 1 plans; lower skill picks at random more often.
import { options, unit, foes, allies, expect, expectHeal, nextFlow, strokeEl, charAt, matchup, BASIC, intentDamage, releaseAt, costOf, listens, pleaMet } from './battle.js';
import { PLEAS } from './data/foes.js';
import { SKILLS, HERO_SKILLS } from './data/skills.js';
import { STATION_IDS, STATIONS, PATHS, INSIGHTS, CHARMS, MEALS } from './data/base.js';
import { MARKS } from './data/marks.js';
import { COMPANION_IDS } from './data/companions.js';
import * as H from './home.js';
import * as J from './journey.js';
import { act, goalDone, canWed, closest } from './game.js';
import { realmOf, loadoutSize, stationLvl, bondOf, foePower, power } from './stats.js';

export function battleMove(G, { skill = 1, mercy = 0.5, rng = Math.abs } = {}) {
    const B = G.B, opts = options(G);
    if (!opts.length) return { t: 'end' };
    const roll = rng();
    if (roll > skill) return opts[Math.floor(rng() * opts.length)];
    const party = allies(B), es = foes(B);
    const threat = {};
    for (const f of es) for (const it of f.intents) { const d = intentDamage(B, f, it); if (it.k === 'all' || it.all) for (const p of party) threat[p.uid] = (threat[p.uid] || 0) + d; else if (it.target) threat[it.target] = (threat[it.target] || 0) + d; }
    const danger = (p) => Math.max(0, (threat[p.uid] || 0) - p.shield) / Math.max(1, p.hp);
    // tea first when somebody is badly hurt
    if (!B.tea && G.teas.ginger > 0) { const t = party.slice().sort((a, b) => a.hp / a.maxhp - b.hp / b.maxhp)[0]; if (t.hp / t.maxhp < 0.35) return { t: 'tea', id: 'ginger', to: t.uid }; }
    if (!B.tea && G.teas.jasmine > 0 && B.qi <= 1 && B.kind !== 'fight') return { t: 'tea', id: 'jasmine' };
    // a creature that would listen if it had what it wants
    const nearly = mercy > 0.3 ? es.filter((f) => releaseAt(B, f) > 0 && f.hp / f.maxhp <= releaseAt(B, f) + 0.02 && !pleaMet(B, f) && PLEAS[f.ref]) : [];
    if (nearly.length && !B.tea && nearly.some((f) => PLEAS[f.ref][0] === 'tea')) { const id = Object.keys(G.teas).find((t) => G.teas[t] > 0); if (id) return { t: 'tea', id, ...(id === 'ginger' ? { to: party[0].uid } : {}) }; }
    let best = null, bs = -Infinity;
    for (const o of opts) {
        const u = unit(B, o.u);
        let v = 0;
        if (o.s === 'brace') v = 6 + (danger(u) > 0.8 ? 40 : 0) * (u.hp / u.maxhp < 0.5 ? 1 : 0.4) + (B.qi < 2 ? 6 : 0);
        else if (o.s === 'release') v = (B.kindly ??= mercy >= 0.9 || rng() < mercy) ? 130 + (unit(B, o.to).hp / unit(B, o.to).maxhp) * 60 : -50;
        else {
            const s = o.s === 'basic' ? BASIC(u) : SKILLS[o.s];
            const el = strokeEl(B, u, s.el), nf = nextFlow(B, el, s.special === 'copy' ? 2 : 1), cost = o.s === 'basic' ? -1 : costOf(G, B, u, s);
            v -= cost * 7;
            if (nf.move === 'grow') v += 14 * nf.n; else if (nf.move === 'break') v -= 11 * B.flow.n;
            if (nf.n >= charAt(B)) v += 90;
            for (const f of nearly) { const w = PLEAS[f.ref][0]; if ((w === 'flow' && nf.n >= 3) || (w === el && nf.n > 0)) v += 34 * mercy; if (w === 'calm' && (o.to === f.uid || s.target === 'foes') && s.kind === 'dmg') v -= 40 * mercy; if (w === 'noburn' && (s.fx || []).some((x) => x[0] === 'burn')) v -= 40 * mercy; }
            // leave a stroke for the ones who still have to act
            if (nf.move !== 'hold') { const left = party.filter((p) => p !== u && !p.acted); if (left.some((p) => strokeEl({ ...B, flow: nf }, p, p.el) === nextOf(nf.last))) v += 9; }
            if (s.kind === 'dmg') {
                const ts = s.target === 'foes' ? es : [unit(B, o.to)];
                for (const f of ts) {
                    const d = expect(G, B, u, s, f, { flow: nf });
                    const eff = Math.min(f.hp + f.shield, d);
                    v += 100 * eff / Math.max(60, f.maxhp * (f.boss ? 0.3 : 1)) + (d >= f.hp + f.shield ? 45 : 0);
                    let c = (s.cut || 0) + (matchup(el, f.el) > 1 ? 1 : 0) + (nf.n >= 3 ? 1 : 0);
                    if (f.collapsed) c = 0;
                    v += Math.min(c, f.strings) * 13 + (c >= f.strings && !f.collapsed ? 42 + (f.intents.some((i) => i.k === 'unleash' || i.k === 'charge') ? 30 : 0) : 0);
                    if (f.collapsed) v += 14;
                }
            } else if (s.kind === 'heal') {
                const h = expectHeal(G, B, u, s), ts = s.target === 'allies' ? party : [unit(B, o.to)];
                for (const t of ts) { const miss = t.maxhp - t.hp; v += 95 * Math.min(miss, h) / t.maxhp * (t.hp / t.maxhp < 0.45 ? 1.9 : 1); }
                if (s.revive) v += 140 * B.units.filter((x) => x.side === 'p' && !x.alive).length;
            } else if (s.kind === 'shield') {
                const h = expectHeal(G, B, u, s), ts = s.target === 'allies' ? party : [u];
                for (const t of ts) v += 60 * Math.min(h, threat[t.uid] || (s.fx ? 0.35 * t.maxhp : 0)) / t.maxhp;
                if ((s.fx || []).some((x) => x[0] === 'taunt') && u.hp / u.maxhp > 0.5) v += 16;
            } else if (s.special === 'ending') v += 80; else if (s.kind === 'buff') v += (es.reduce((a, f) => a + f.hp, 0) > party[0].might * 6 ? 22 : 4);
        }
        v += rng() * 4;
        if (v > bs) { bs = v; best = o; }
    }
    return best;
}
const nextOf = (el) => ({ wood: 'fire', fire: 'earth', earth: 'metal', metal: 'water', water: 'wood' }[el]);

/** Everything outside a battle. style: { path: 'might' | 'mercy' | 'both', love: companion id or null, rng } */
export function lifeMove(G, style) {
    const { rng, love = null, mercy = 0.5 } = style;
    if (G.pendingInsight) return { t: 'insight', id: INSIGHTS[G.pendingInsight][mercy > 0.6 ? 1 : 0].id };
    if (G.camp) {
        const c = G.camp;
        if ((c.sat || []).length < J.SITS && !(c.scene && c.scene.ch !== undefined && c.scene.said === undefined) && COMPANION_IDS.some((id) => G.comp[id].joined && !(c.sat || []).includes(id))) { const js = COMPANION_IDS.filter((id) => G.comp[id].joined && !(c.sat || []).includes(id)); return { t: 'sit', id: love && js.includes(love) ? love : js.find((id) => J.chapterReady(G, id)) || js[Math.floor(rng() * js.length)] }; }
        if (c.scene && c.scene.ch !== undefined && c.scene.said === undefined) return { t: 'answer', i: rng() < 0.75 ? 0 : 1 };
        return { t: 'breakcamp' };
    }
    if (G.J) {
        const j = G.J;
        if (!j.canRetry && !H.atGate(G) && G.hero.level < 40 && G.res.karma >= H.levelCost(G.hero.level)) return { t: 'cultivate' };
        if (j.canRetry) return { t: 'retry', yes: true };
        if (j.fate === 'void2') { const a = J.endingAllowed(G); return { t: 'end', kind: mercy > 0.6 && a.healer ? 'healer' : mercy < 0.4 && a.warrior ? 'warrior' : a.middle ? 'middle' : a.healer ? 'healer' : 'warrior' }; }
        if (j.fate) return { t: 'fate', how: rng() < mercy ? 'free' : 'slay' };
        if (j.quest) return j.quest.step === 0 ? { t: 'quest' } : { t: 'quest', i: rng() < 0.5 ? 0 : 1 };
        if (goalDone(G)) return { t: 'goal' };
        if (j.pick) { const n = {}; for (const m of j.marks) n[MARKS[m].tag] = (n[MARKS[m].tag] || 0) + 1; const v = (m) => MARKS[m].r + (n[MARKS[m].tag] || 0) * 0.9 + (MARKS[m].pair ? 1.5 : 0); return { t: 'mark', id: style.marks ? style.marks(j, rng) : j.pick.slice().sort((a, b) => v(b) - v(a))[0] }; }
        if (j.event) { for (const i of rng() < 0.5 ? [0, 1] : [1, 0]) { const ok = act(G, { t: 'event', i }); if (ok) return null; } return { t: 'giveup' }; }
        if (j.shop) { const i = j.shop.items.findIndex((it) => !it.sold && it.cost <= G.res.coin); return i >= 0 ? { t: 'buy', i } : { t: 'leave' }; }
        if (j.rest) { const low = ['hero', ...G.party].some((id) => (j.hp[id] ?? 1) < 0.7); return { t: 'rest', how: low ? 'sleep' : 'train' }; }
        const r = J.reachable(G), hp = Math.min(...['hero', ...G.party].map((id) => j.hp[id] ?? 1));
        const want = (n) => ({ fight: 2, elite: hp > 0.75 ? 3 : 0, event: 2.2, chest: 3, quest: 9, gate: 1, rest: hp < 0.7 ? 4 : 1, shop: G.res.coin > 60 ? 2 : 1, boss: 1 }[n.k]);
        const row = j.path[j.at ? j.at.y + 1 : 0];
        return { t: 'go', i: r.slice().sort((a, b) => want(row[b]) - want(row[a]))[0] };
    }
    // ---- home
    if (goalDone(G)) return { t: 'goal' };
    if (H.banked(G) && G.bank.h > 3 && act(G, { t: 'collect' })) return null;
    for (const id of STATION_IDS) { const at = H.openPerk(G, id); if (at) return { t: 'perk', id, perk: STATIONS[id].perks[at][mercy > 0.6 ? 1 : 0].id }; }
    for (const p of mercy > 0.55 ? ['mercy', 'might'] : ['might', 'mercy']) for (const n of PATHS[p].nodes) if (H.nodeState(G, p, n) === 'open') return { t: 'node', id: n.id };
    const L = G.hero.level;
    if (!H.atGate(G) && L < 40 && G.res.karma >= H.levelCost(L)) return { t: 'cultivate' };
    if (H.atGate(G) && G.res.karma >= H.levelCost(L) && !(G.noTrial > 0)) return { t: 'trial' };
    if (H.temper && G.hero.temper < stationLvl(G, 'forge') && H.afford(G, H.temperCost(G))) return { t: 'temper' };
    const order = STATION_IDS.filter((id) => H.isUnlocked(G, id) && stationLvl(G, id) < H.stationCap(G)).sort((a, b) => stationLvl(G, a) - stationLvl(G, b));
    for (const id of order) if (H.afford(G, H.stationCost(G, id))) return { t: 'build', id };
    if (stationLvl(G, 'scribe')) {
        for (const h of HERO_SKILLS) if (!h.path && !G.hero.skills[h.id] && realmOf(G) >= h.realm && G.res.page >= h.pages && Object.keys(G.hero.skills).length < loadoutSize(G) + 2) return { t: 'learn', id: h.id };
        for (const id of G.hero.loadout) { const s = G.hero.skills[id]; if (s.rank < H.rankCap(G) && G.res.page >= [0, 2, 5, 10, 18][s.rank]) return { t: 'deepen', id }; if (s.rank >= 3 && !s.tech) return { t: 'tech', id, tech: 'heavy' }; }
    }
    if (stationLvl(G, 'wood')) for (const id of Object.keys(CHARMS)) if (!G.hero.owned.includes(id) && act(G, { t: 'carve', id })) return null;
    if (stationLvl(G, 'grove') && H.helpersUsed(G) < H.helperSlots(G)) { const free = Object.keys(G.spirits).find((f) => !Object.values(G.stations).some((s) => s.helper === f)), st = STATION_IDS.find((id) => id !== 'grove' && stationLvl(G, id) && !G.stations[id].helper); if (free && st) return { t: 'helper', id: st, foe: free }; }
    if (stationLvl(G, 'dojo') && !G.spar) return { t: 'spar', id: love && G.comp[love].joined ? love : 'mei' };
    if (stationLvl(G, 'garden') && H.teaCount(G) < H.teaCap(G) && G.res.herb > 16 && act(G, { t: 'brew', id: 'ginger' })) return null;
    if (stationLvl(G, 'garden') && !G.bed) act(G, { t: 'plant', id: 'cloud' });
    if (stationLvl(G, 'forge') && !G.whet && G.res.ore > 5 * H.whetCost(G).ore) act(G, { t: 'whet', el: G.hero.el });
    if (stationLvl(G, 'grove') && !G.walker && Object.keys(G.spirits).length > 3) act(G, { t: 'walker', id: Object.keys(G.spirits)[0] });
    if (stationLvl(G, 'scribe') && !G.copied && G.res.page > 25) { const k = Object.keys(G.known).find((m) => MARKS[m].r === 2); if (k) act(G, { t: 'copy', id: k }); }
    if (stationLvl(G, 'mill') && !G.meal) for (const id of Object.keys(MEALS).reverse()) if (G.res.grain > H.mealCost(G, id) * 2 && act(G, { t: 'cook', id })) return null;
    const need = G.hero.skills;
    const best = Object.keys(need).sort((a, b) => score(G, b) - score(G, a)).slice(0, loadoutSize(G));
    if (best.slice().sort().join() !== G.hero.loadout.slice().sort().join()) return { t: 'loadout', list: best };
    // who comes along: the one we love, and the two strongest answers to a balanced party
    const js = COMPANION_IDS.filter((id) => G.comp[id].joined), pref = [love, 'mei', 'killa', 'oye', 'sunniva', 'idris', 'shiori'].filter((id) => js.includes(id));
    const party = [...new Set(pref)].slice(0, 2);
    if (party.join() !== G.party.join() && party.length === 2) return { t: 'party', list: party };
    if (love && G.comp[love].joined && !G.comp[love].gifted && act(G, { t: 'gift', id: love })) return null;
    if (G.ending) { const c = love || closest(G); return canWed(G, c) ? { t: 'wed', id: c } : { t: 'done' }; }
    // where to: the furthest land we are strong enough for
    let r = 1; while (r < 7 && G.regions[r]?.done) r++;
    if (style.fails > 0 && r > 1) { style.fails--; return { t: 'setout', region: r - 1, echo: Math.min(J.maxEcho(G, r - 1), 1) }; }
    return { t: 'setout', region: r };
}
function score(G, id) { const s = SKILLS[id], r = G.hero.skills[id].rank; return ({ bow: 62, sunder: 90, mend: 90, lotus: 55, needle: 52, crescent: 60, phoenix: 58, ember: 57, tiger: 56, stonefall: 50, tide: 53, needles: 49, willow: 54, rain: 45, tortoise: 44 }[id] || 30) + r * 5 + (s.once ? 0 : 0); }

/** Play a whole life. hoursAway: time that passes at home between journeys (the incense clock). Returns the log. */
export function playLife(G, { skill = 1, mercy = 0.5, love = null, marks = null, hoursAway = 0, maxJourneys = 60, rng, onStep = null } = {}) {
    const style = { rng, mercy, love, marks, fails: 0 }, log = [];
    let guard = 0, B0 = null;
    act(G, { t: 'prologue' });
    while (guard++ < 400000) {
        if (onStep) onStep(G);
        if (G.B) {
            if (G.B.phase === 'won' || G.B.phase === 'lost') {
                const k = G.B.kind, won = G.B.phase === 'won';
                log.push({ kind: k, won, rounds: G.B.round, lvl: G.hero.level, flvl: G.B.lvl, region: G.J?.region ?? null, road: G.J?.road, node: G.J?.path && G.J.at ? G.J.path[G.J.at.y][G.J.at.i].k : null, marks: G.J?.marks.length, chars: G.B.chars, hp: allies(G.B).reduce((a, u) => a + u.hp / u.maxhp, 0) / G.B.units.filter((u) => u.side === 'p').length, boss: G.B.units.find((u) => u.boss)?.ref || null });
                act(G, { t: 'curtain' });
                if (k === 'trial') G.noTrial = won ? 0 : 1;
                continue;
            }
            if (G.B.round > 60) { log.push({ kind: 'stall', region: G.J?.region }); return { log, stalled: true }; }
            const m = battleMove(G, { skill, mercy, rng });
            if (!act(G, m)) throw new Error('bot move refused: ' + JSON.stringify(m));
            continue;
        }
        const before = G.J ? null : G.camp;
        const m = lifeMove(G, style);
        if (m === null) continue;
        if (m.t === 'done') return { log, done: true };
        if (m.t === 'setout') {
            if (G.stats.journeys >= maxJourneys) return { log, done: false };
            if (hoursAway) { act(G, { t: 'tick', hours: hoursAway }); act(G, { t: 'collect' }); }
            G.noTrial = 0;
        }
        if (!act(G, m)) throw new Error('bot life move refused: ' + JSON.stringify(m));
        if (!before && G.camp && !G.camp.won) style.fails = 2;
    }
    throw new Error('bot never finished');
}
export { releaseAt, foePower, power, bondOf };

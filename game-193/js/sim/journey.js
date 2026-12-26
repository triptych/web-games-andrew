// A journey: a scroll of stops with a lord at the end, a blessing after every battle, and a campfire when it is over.
import { REGIONS, FAR, ECHO_RULES } from './data/regions.js';
import { QUESTS } from './data/quests.js';
import { MARKS } from './data/marks.js';
import { EVENTS } from './data/events.js';
import { FOES } from './data/foes.js';
import { COMPANIONS, COMPANION_IDS } from './data/companions.js';
import { shuffle } from '../rng.js';
import { gather, bondOf } from './stats.js';
import { startBattle } from './battle.js';
import { gain, artXp, addBond } from './home.js';
import { DIFFICULTY, MATS_GROW, KARMA_GROW } from '../config.js';

const ev = (G, type, o = {}) => G.events.push({ type, ...o });
export const region = (id) => REGIONS.find((r) => r.id === id);
export const matScale = (r) => MATS_GROW ** (r - 1);
export const karmaFor = (lvl) => 6.4 * KARMA_GROW ** (lvl - 1);
/** Which road is next: in by the near one, to the gate; then on by the far one, to the lord. */
export const roadOf = (G, r) => r >= 1 && r <= 6 && !G.regions[r]?.near ? 'near' : 'far';
export const rulesFor = (r, road, echo) => [...(road === 'far' && FAR[r] ? [FAR[r].rule] : []), ...ECHO_RULES.slice(0, echo)];
export const canGo = (G, r) => r === 0 ? !!G.ending : r === 1 || !!G.regions[r - 1]?.done;
export const maxEcho = (G, r) => Math.min(6, G.regions[r]?.done ? (G.regions[r].echo || 0) + 1 : 0);

/** The stops of a journey: rows of 2 or 3, each linked to its neighbours in the next row. Everything is reachable. */
export function makePath(rng, r, road = 'far') {
    const rows = road === 'near' ? 5 : 6, out = [];
    for (let y = 0; y < rows; y++) {
        const n = y === 0 ? 2 : y === rows - 1 ? 2 : rng.chance(0.55) ? 3 : 2;
        const row = [];
        for (let i = 0; i < n; i++) {
            let k = 'fight';
            if (y === rows - 1) k = i === 0 ? 'rest' : 'shop';
            else if (y > 0) {
                const p = rng();
                k = p < 0.44 ? 'fight' : p < 0.68 ? 'event' : p < 0.8 && y >= 2 ? 'elite' : p < 0.9 ? 'chest' : 'event';
            }
            row.push({ k, seed: Math.floor(rng() * 1e9), to: [] });
        }
        out.push(row);
    }
    if (!out.slice(1, -1).flat().some((n) => n.k === 'elite')) { const row = out[Math.min(rows - 2, 3)]; row[row.length - 1].k = 'elite'; }
    for (const y of [1, 2, 3]) if (out[y] && !out[y].some((n) => n.k === 'fight' || n.k === 'elite')) out[y][0].k = 'fight';
    out.push([{ k: road === 'near' ? 'gate' : 'boss', seed: Math.floor(rng() * 1e9), to: [] }]);
    for (let y = 0; y < out.length - 1; y++) {
        const a = out[y], b = out[y + 1];
        a.forEach((n, i) => { const c = b.length === 1 ? 0 : Math.round(i * (b.length - 1) / Math.max(1, a.length - 1)); n.to.push(c); if (b.length > 1) { const d = c + (rng.chance(0.5) ? 1 : -1); if (d >= 0 && d < b.length) n.to.push(d); } });
        b.forEach((_, j) => { if (!a.some((n) => n.to.includes(j))) { const i = Math.min(a.length - 1, Math.round(j * (a.length - 1) / Math.max(1, b.length - 1))); a[i].to.push(j); } });
        for (const n of a) n.to.sort();
    }
    return out;
}

export function setOut(G, r, echo = 0) {
    if (G.J || G.B || G.camp || !canGo(G, r) || (r && echo > maxEcho(G, r)) || G.pendingInsight) return false;
    const road = r ? roadOf(G, r) : 'far', friend = r ? questReady(G) : null;
    if (echo && road === 'near') return false;
    G.J = { region: r, road, rules: r ? [...new Set([...rulesFor(r, road, echo), ...(G.scroll > 1 ? [ECHO_RULES[(r * 2 + G.scroll + (road === 'far' ? 1 : 0)) % 4]] : [])])] : [], walker: G.walker && G.spirits[G.walker] ? G.walker : null, whet: G.whet, echo: r ? echo : 0, path: r ? makePath(G.rng, r, road) : null, quest: null, at: null, marks: [], hp: {}, meal: G.meal, freed: 0, slain: 0, pick: null, event: null, shop: null, seenEvents: [], floor: 0, retries: { story: 99, balanced: 1, strict: 0 }[G.diff] * (r && echo >= 5 ? 0 : 1), got: {}, chosen: [] };
    G.meal = null; G.whet = null; G.flags.set = true;
    if (friend) { const row = G.J.path[2]; row[G.rng.int(0, row.length - 1)] = { ...row[0], k: 'quest', who: friend, to: row[0].to }; for (const n of row) if (n.k === 'quest') n.to = row.length > 1 ? [...new Set(row.flatMap((x) => x.to))].sort() : n.to; }
    if (G.copied) { G.J.marks.push(G.copied); G.copied = null; }
    for (const c of Object.values(G.comp)) c.gifted = false;
    ev(G, 'setout', { region: r, echo });
    if (r === 0) nextFloor(G); else offerMarks(G, 0);            // Grandmother Shou draws one on your sleeve before you go
    return true;
}
export function reachable(G) {
    const J = G.J; if (!J || !J.path) return [];
    if (!J.at) return J.path[0].map((_, i) => i);
    return J.path[J.at.y][J.at.i].to;
}
const lvlAt = (G, y) => { const J = G.J, R = region(J.region); return R.lvl + (J.region === 7 ? 0 : J.road === 'near' ? 0 : 3) + Math.round(y * 0.4) + J.echo * 3; };
export const endLvl = (r, road, echo = 0) => region(r).lvl + (r === 7 ? 3 : road === 'near' ? 2 : 5) + echo * 3;
/** A friend with something to do on the road: once, when three of their stories have been told and they are walking with you. */
export const questReady = (G) => G.party.find((id) => G.comp[id].ch >= 3 && (G.keepsakes || {})[id] === undefined) || null;
function fightList(G, n, k) {
    const J = G.J, R = region(J.region), rng = G.rng;
    if (k === 'gate') return [R.elite, ...shuffle(R.foes, rng).slice(0, R.id >= 4 ? 2 : 1)];
    if (k === 'elite') return J.road === 'near' ? shuffle(R.foes, rng).slice(0, 2) : R.id >= 3 ? [R.elite, rng.pick(R.foes)] : [R.elite];      // the near road's strong foe is an elder of its kind
    const y = J.at.y;
    const size = R.id === 1 ? (y === 0 && J.road === 'near' ? 1 : 2) : y === 0 ? 2 : rng.chance(0.45 + R.id * 0.05) ? 3 : 2;
    const pool = shuffle(R.foes, rng), out = [];
    for (let i = 0; i < size; i++) out.push(i < 2 || rng.chance(0.6) ? pool[i % pool.length] : rng.pick(R.foes));
    return out;
}
function fight(G, o) { const J = G.J; J.tries = 0; o = { rules: J.rules, ...o }; if (J.rules.includes('elders') && o.kind === 'fight') o.elder = true; G.J.setup = { o, hp: { ...G.J.hp }, teas: { ...G.teas } }; startBattle(G, o); }

export function go(G, i) {
    const J = G.J;
    if (!J || G.B || J.pick || J.event || J.shop || J.rest || J.fate || J.quest || !reachable(G).includes(i)) return false;
    J.at = { y: J.at ? J.at.y + 1 : 0, i };
    J.chosen.push(i);
    const n = J.path[J.at.y][i], R = region(J.region), lvl = lvlAt(G, J.at.y);
    ev(G, 'step', { k: n.k });
    if (n.k === 'fight') fight(G, { gentle: J.region === 1 && J.road === 'near' && !G.regions[1]?.near ? [0.3, 0.3, 0.2, 0.1, 0][Math.min(4, J.at.y)] : 0, kind: 'fight', list: fightList(G, n, 'fight'), lvl, bg: R.bg });
    if (n.k === 'elite') fight(G, { kind: 'elite', list: fightList(G, n, 'elite'), lvl: lvl + 1, bg: R.bg, elder: J.road === 'near' });
    if (n.k === 'gate') fight(G, { kind: 'elite', list: fightList(G, n, 'gate'), lvl: endLvl(R.id, 'near'), bg: R.bg, hpMul: R.id === 1 ? 0.75 : 0.95, atkMul: R.id === 1 ? 0.85 : 1 });
    if (n.k === 'quest') J.quest = { who: n.who, step: 0 };
    if (n.k === 'boss') fight(G, { kind: 'boss', list: [R.boss], lvl: endLvl(R.id, 'far', J.echo), bg: R.bg });
    if (n.k === 'event') { const pool = EVENTS.filter((e) => (e.scroll || 1) <= G.scroll && !J.seenEvents.includes(e.id) && !(G.lastEvents || []).includes(e.id)); const e = G.rng.pick(pool.length ? pool : EVENTS); J.event = e.id; J.seenEvents.push(e.id); G.lastEvents = [...(G.lastEvents || []), e.id].slice(-6); }
    if (n.k === 'chest') { const s = matScale(R.id) * 1.35 ** J.echo; const m = R.mats[G.rng.int(0, 1)]; loot(G, m, 7 * s); loot(G, 'coin', 12 * s); loot(G, 'page', 1 + (gather(G).pages || 0) + (G.rng.chance(0.4) ? 1 : 0)); offerMarks(G, 0.3); }
    if (n.k === 'rest') J.rest = true;
    if (n.k === 'shop') J.shop = makeShop(G);
    return true;
}
export function loot(G, k, n) { n = gain(G, k, n * (k === 'coin' ? 1 + (gather(G).coin || 0) : 1)); if (G.J) G.J.got[k] = (G.J.got[k] || 0) + n; return n; }

/** Three marks to choose from. Leans towards the families you already carry; pair marks need one of each. more: how many times in a row. */
function offerMarks(G, luck = 0, more = 1) {
    const J = G.J, tags = J.marks.map((m) => MARKS[m].tag), out = [];
    const pool = Object.values(MARKS).filter((m) => !J.marks.includes(m.id) && (!m.pair || m.pair.every((t) => tags.includes(t))));
    while (out.length < 3 && pool.length) {
        const p = G.rng(), r = p < 0.1 + luck * 0.5 ? 3 : p < 0.42 + luck ? 2 : 1, own = out.length === 0 && tags.length > 0 && G.rng.chance(0.7);
        const free = pool.filter((m) => !out.includes(m.id)), rank = free.filter((m) => m.r === r), mine = own ? (rank.some((m) => tags.includes(m.tag)) ? rank : free).filter((m) => tags.includes(m.tag)) : [];
        const pairs = free.filter((m) => m.pair), list = pairs.length && G.rng.chance(0.3) ? pairs : mine.length ? mine : rank.length ? rank : free;
        if (!list.length) break;
        out.push(G.rng.pick(list).id);
    }
    if (out.length) { J.pick = out; J.more = more - 1; J.luck = luck; }
    else { J.more = 0; if (J.region === 0) nextFloor(G); }           // every mark is on your sleeve already: turn the page
}
export function pickMark(G, id) {
    const J = G.J;
    if (!J?.pick || (id !== null && !J.pick.includes(id))) return false;
    if (id === null) loot(G, 'coin', 8 * matScale(J.region || 7)); else { J.marks.push(id); G.known = { ...G.known, [id]: 1 }; ev(G, 'mark', { id }); }
    J.pick = null;
    if (J.more > 0) { offerMarks(G, J.luck, J.more); return true; }
    if (J.gateDone) { endJourney(G, true); return true; }
    if (J.region === 0) nextFloor(G);
    return true;
}
/** A friend's errand: hear them out, fight what is in the way, and keep one of two things. */
export function quest(G, c) {
    const J = G.J, q = J?.quest; if (!q) return false;
    if (q.step === 0) { const R = region(J.region); q.step = 1; fight(G, { kind: 'elite', elder: true, list: [R.foes[(q.who.length * 3) % R.foes.length], ...shuffle(R.foes, G.rng).slice(0, 2)], lvl: lvlAt(G, J.at.y) + 1, bg: QUESTS[q.who].bg }); return true; }
    if (q.step !== 2 || ![0, 1].includes(c.i)) return false;
    G.keepsakes = { ...G.keepsakes, [q.who]: c.i }; G.flags.errand = true; addBond(G, q.who, 6); J.quest = null;
    ev(G, 'keepsake', { who: q.who, i: c.i });
    offerMarks(G, 0.5);
    return true;
}
function shareHp(G, v) { const J = G.J; for (const id of ['hero', ...G.party]) J.hp[id] = Math.max(0.05, Math.min(1, (J.hp[id] ?? 1) + v)); }

export function chooseEvent(G, i) {
    const J = G.J; if (!J?.event) return false;
    const e = EVENTS.find((x) => x.id === J.event), c = e?.choices[i];
    if (!c) return false;
    const s = matScale(J.region) * 1.35 ** J.echo, o = c.out;
    const coinCost = o.coin < 0 ? Math.round(-o.coin * 8 * s) : 0, grainCost = o.grain < 0 ? Math.round(-o.grain * 3 * s) : 0;
    if (coinCost > G.res.coin || grainCost > G.res.grain) return false;
    G.res.coin -= coinCost; G.res.grain -= grainCost;
    if (o.hp) shareHp(G, o.hp);
    if (o.coin > 0) loot(G, 'coin', o.coin * 12 * s);
    for (const k of ['timber', 'ore', 'herb', 'grain']) if (o[k] > 0) loot(G, k, o[k] * 5 * s);
    if (o.page) loot(G, 'page', o.page);
    if (o.karma) earn(G, o.karma * 3 * karmaFor(lvlAt(G, J.at.y)));
    if (o.resolve) { G.hero.resolve += o.resolve; G.hero.resolveAll += o.resolve; ev(G, 'path', { k: 'resolve', n: o.resolve }); }
    if (o.compassion) { G.hero.compassion += o.compassion; G.hero.compassionAll += o.compassion; ev(G, 'path', { k: 'compassion', n: o.compassion }); }
    if (o.art) artXp(G, o.art[0], o.art[1] * 7 * (1 + J.region * 0.8));
    if (o.bond) for (const id of G.party) addBond(G, id, o.bond);
    J.event = null;
    ev(G, 'eventdone', { id: e.id, say: c.say });
    if (o.mark) offerMarks(G, o.mark > 1 ? 0.5 : 0);
    return true;
}
export function rest(G, how) {
    const J = G.J; if (!J?.rest) return false;
    if (how === 'sleep') shareHp(G, 0.5);
    else if (how === 'train') { for (const k of ['might', 'brush', 'mercy', 'vigor', 'guard', 'grace']) artXp(G, k, 3 * (1 + J.region)); }
    else if (how === 'talk') { shareHp(G, 0.2); for (const id of G.party) addBond(G, id, 1.5); }
    else return false;
    J.rest = null; ev(G, 'rested', { how });
    return true;
}
function makeShop(G) {
    const s = matScale(G.J.region) * 1.3 ** G.J.echo, pool = Object.values(MARKS).filter((m) => !G.J.marks.includes(m.id) && m.r >= 2 && !m.pair);
    return { items: [
        { k: 'mark', id: G.rng.pick(pool).id, cost: Math.round(22 * s) }, { k: 'heal', cost: Math.round(10 * s) },
        { k: 'page', n: 2, cost: Math.round(16 * s) }, { k: 'story', cost: Math.round(14 * s) },
    ] };
}
export function buy(G, i) {
    const J = G.J, it = J?.shop?.items[i];
    if (!it || it.sold || G.res.coin < it.cost) return false;
    G.res.coin -= it.cost; it.sold = true;
    if (it.k === 'mark') { J.marks.push(it.id); G.known = { ...G.known, [it.id]: 1 }; ev(G, 'mark', { id: it.id }); }
    if (it.k === 'heal') shareHp(G, 0.4);
    if (it.k === 'page') loot(G, 'page', it.n);
    if (it.k === 'story') earn(G, 6 * karmaFor(lvlAt(G, J.at.y)));
    ev(G, 'bought', { k: it.k });
    return true;
}
export function leaveShop(G) { if (!G.J?.shop) return false; G.J.shop = null; return true; }

export function earn(G, n) { const v = Math.round(n * (1 + (gather(G).karma || 0))); G.res.karma += v; G.stats.karma += v; if (G.J) G.J.got.karma = (G.J.got.karma || 0) + v; ev(G, 'gain', { k: 'karma', n: v }); return v; }

/** The curtain comes down on a won battle: spoils, training, and what is next. */
export function afterBattle(G) {
    const B = G.B, J = G.J;
    if (!B || (B.phase !== 'won' && B.phase !== 'lost')) return false;
    const won = B.phase === 'won';
    for (const k in G.artGain) artXp(G, k, G.artGain[k] * (1 + (J ? (J.region || 7) : B.lvl / 6) * 0.75));
    G.artGain = {};
    if (B.kind === 'trial') {
        G.B = null;
        if (won) { G.hero.level++; G.pendingInsight = Math.floor((G.hero.level - 1) / 5); G.flags.realm = true; ev(G, 'realm', { realm: G.pendingInsight }); } else { G.res.karma += Math.round(B.cost || 0); ev(G, 'trialfail'); }
        return true;
    }
    if (J && J.marks.length >= 7) G.flags.seven = true;
    if (B.kind === 'prologue') { G.flags.kappa = B.freed.length ? 'freed' : won ? 'beaten' : 'lost'; G.flags.bowed = B.units.some((u) => u.spilt); if (B.freed.length) G.spirits.kappa = 1; G.B = null; G.flags.prologue = true; ev(G, 'prologuedone'); return true; }
    for (const u of B.units) if (u.side === 'p') J.hp[u.ref] = u.alive ? u.hp / u.maxhp : 0.15;
    if (!won) {
        if (J.retries > 0 && J.region) { J.canRetry = true; J.lostKind = B.kind; G.B = null; ev(G, 'maylose'); return true; }
        G.B = null; endJourney(G, false); return true;
    }
    G.stats.battles++;
    const boss = B.units.find((u) => u.kneel);
    let ka = 0, res = 0, com = 0;
    const s = matScale(J.region || 7) * 1.35 ** J.echo, R = region(J.region) || region(7);
    for (const ref of B.slain) { const f = FOES[ref], w = f.elite ? 3 : 1; ka += karmaFor(B.lvl) * w; res += f.elite ? 3 : 1; loot(G, G.rng.pick(R.mats), 4 * s * w); loot(G, 'timber', 1.6 * s * w); }
    for (const ref of B.freed) { const f = FOES[ref], w = f.elite ? 3 : 1; ka += karmaFor(B.lvl) * w * 1.1; com += f.elite ? 3 : 1; if (G.rng.chance(0.6)) loot(G, G.rng.pick(['herb', 'grain']), 2 * s * w); G.spirits[ref] = (G.spirits[ref] || 0) + 1; G.flags.freed = true; }
    const n = B.slain.length + B.freed.length;
    loot(G, 'coin', (3 * n + (B.kind === 'elite' ? 8 : 0) + (boss ? 26 : 0)) * s * (B.slain.concat(B.freed).includes('griffin') ? 2 : 1));
    if (B.kind === 'elite') loot(G, 'page', 2 + (gather(G).pages || 0));
    if (boss) { ka += karmaFor(B.lvl) * 7; loot(G, 'page', 4); for (const m of R.mats) loot(G, m, 9 * s); }
    earn(G, ka * (1 + (gather(G).karmaFight || 0)));
    G.hero.resolve += res; G.hero.resolveAll += res; G.hero.compassion += com; G.hero.compassionAll += com;
    if (B.m.afterHeal) shareHp(G, B.m.afterHeal);
    if (B.chars) G.flags.character = true;
    G.report = { karma: ka, res, com, freed: B.freed.slice(), slain: B.slain.slice(), rounds: B.round };
    const lastBoss = boss?.ref;
    G.B = null;
    if (lastBoss === 'void1') { shareHp(G, 0.6); fight(G, { kind: 'boss', list: ['void2'], lvl: endLvl(7, 'far', J.echo), bg: '7' }); ev(G, 'void2'); return true; }
    if (lastBoss) { J.fate = lastBoss; return true; }
    if (J.quest) { J.quest.step = 2; return true; }
    if (J.path?.[J.at.y][J.at.i].k === 'gate') J.gateDone = true;
    if (J.region === 0) { G.endless = Math.max(G.endless || 0, J.floor); const seals = Math.min(10, Math.floor(G.endless / 5)); if (seals > (G.seals || 0)) { G.seals = seals; ev(G, 'seal', { n: seals }); } if (J.floor % 5 === 0) shareHp(G, 0.35); }
    offerMarks(G, B.kind === 'elite' ? 0.35 : 0, B.kind === 'elite' && !J.gateDone ? 2 : 1);
    return true;
}
export function retry(G, yes) {
    const J = G.J; if (!J?.canRetry) return false;
    J.canRetry = false;
    if (!yes) { endJourney(G, false); return true; }
    J.retries--; J.hp = { ...J.setup.hp }; G.teas = { ...J.setup.teas };
    for (const id of ['hero', ...G.party]) J.hp[id] = Math.max(0.6, J.hp[id] ?? 1);
    J.tries = (J.tries || 0) + 1; const ease = (1 - (DIFFICULTY[G.diff].again || 0)) ** J.tries;                     // the children in the front row shout advice
    startBattle(G, { ...J.setup.o, hpMul: (J.setup.o.hpMul || 1) * ease, atkMul: (J.setup.o.atkMul || 1) * ease });
    return true;
}
/** The lord of the land is on its knees. slay or free: each gives its own lasting boon (the first time). */
export function fate(G, how) {
    const J = G.J; if (!J?.fate || !['slay', 'free'].includes(how)) return false;
    const b = J.fate;
    if (b === 'void2' || b === 'void1') return false;
    const n = 6;
    if (how === 'slay') { G.hero.resolve += n; G.hero.resolveAll += n; G.seen[b].slain++; } else { G.hero.compassion += n; G.hero.compassionAll += n; G.seen[b].freed++; G.spirits[b] = (G.spirits[b] || 0) + 1; G.flags.freed = true; }
    if (!G.boons[b]) G.boons[b] = how;
    J.fate = null;
    ev(G, 'fate', { id: b, how });
    endJourney(G, true);
    return true;
}
export function endingAllowed(G) {
    const r = G.hero.resolveAll, c = G.hero.compassionAll, t = Math.max(1, r + c);
    return { warrior: r / t >= 0.4, healer: c / t >= 0.4, middle: Math.min(r, c) / t >= 0.25 };
}
export function chooseEnding(G, kind) {
    const J = G.J; if (J?.fate !== 'void2' || !endingAllowed(G)[kind]) return false;
    J.fate = null; const first = !G.ending;
    G.ending = kind; G.endings = [...new Set([...(G.endings || []), kind])];
    G.seen.void2[kind === 'warrior' ? 'slain' : 'freed']++;
    ev(G, 'ending', { kind, first });
    endJourney(G, true);
    return true;
}
export function giveUp(G) { if (!G.J || G.B) return false; G.J.pick = G.J.event = G.J.shop = G.J.quest = null; endJourney(G, G.J.region === 0); return true; }

function endJourney(G, won) {
    const J = G.J, r = J.region;
    G.stats.journeys++;
    const joined = [];
    if (won && r) {
        const R = G.regions[r] || (G.regions[r] = { done: 0, echo: 0, near: false });
        if (J.road === 'near') {
            if (!R.near) { R.near = true; G.flags['near' + r] = true; for (const id of COMPANION_IDS) if (COMPANIONS[id].joins === r && !G.comp[id].joined) { join(G, id); joined.push(id); } }
        } else {
            if (!R.done) G.flags['after' + r] = true;
            R.done++; R.echo = Math.max(R.echo, J.echo);
        }
    }
    for (const id of G.party) addBond(G, id, won ? 2 : 1);
    G.camp = { region: r, road: J.road, won, joined, got: J.got, talked: null, scene: null, floor: J.floor, marks: J.marks.length, freed: J.freed, slain: J.slain };
    G.J = null;
    ev(G, 'journeyend', { won, region: r });
}
export function join(G, id) {
    G.comp[id].joined = true; G.comp[id].bond = Math.max(3, G.comp[id].bond);        // close enough to tell you the first thing, the first night
    if (G.party.length < 2) G.party.push(id);
    ev(G, 'join', { id });
}

// ------------------------------------------------------------------ the campfire
/** Sit down beside someone: the next chapter of their story if they trust you enough, or an ordinary evening. Two people a night. */
export const SITS = 2;
export const chapterReady = (G, id) => G.comp[id].ch < 5 && bondOf(G, id) > G.comp[id].ch;
export function sitWith(G, id) {
    const c = G.camp, sat = c?.sat || [];
    if (!c || sat.length >= SITS || sat.includes(id) || !G.comp[id]?.joined || (c.scene && c.scene.ch !== undefined && c.scene.said === undefined)) return false;
    c.sat = [...sat, id]; c.talked = id;
    if (chapterReady(G, id)) c.scene = { who: id, ch: G.comp[id].ch };
    else { const small = COMPANIONS[id].small; c.scene = { who: id, small: small[(G.comp[id].smalls = (G.comp[id].smalls || 0) + 1) % small.length] }; addBond(G, id, 2.5); }
    ev(G, 'sit', { id, chapter: c.scene.ch ?? null });
    return true;
}
export function answer(G, i) {
    const sc = G.camp?.scene;
    if (!sc || sc.ch === undefined || sc.said !== undefined) return false;
    const ch = COMPANIONS[sc.who].chapters[sc.ch], a = ch.a[i];
    if (!a) return false;
    sc.said = i; G.comp[sc.who].ch++; G.comp[sc.who].heard = [...(G.comp[sc.who].heard || []), i]; G.flags.talked = true;
    addBond(G, sc.who, a[2] ? 5 : 3);
    ev(G, 'answer', { id: sc.who, deep: !!a[2] });
    return true;
}
export function breakCamp(G) { if (!G.camp) return false; G.camp = null; ev(G, 'home'); return true; }

// ------------------------------------------------------------------ the Endless Scroll (after the ending)
function nextFloor(G) {
    const J = G.J; J.floor++; J.rules = [...new Set(Array.from({ length: Math.min(4, Math.floor(J.floor / 5)) }, (_, i) => ['festival', 'grudge', 'stiff', 'springtide', 'elders', 'noon', 'dry'][(i * 3 + Math.floor(J.floor / 5)) % 7]))];
    const f = J.floor, lvl = 34 + f, all = REGIONS.slice(0, 6), rng = G.rng, R = rng.pick(all);
    if (f % 5 === 0) fight(G, { kind: 'elite', list: [rng.pick(all).elite, rng.pick(all).elite], lvl, bg: R.bg });
    else { const pool = shuffle(all.flatMap((x) => x.foes), rng); fight(G, { kind: 'fight', list: pool.slice(0, f < 3 ? 2 : 3), lvl, bg: R.bg }); }
}
export { DIFFICULTY };

// The whole game as one pure object and one door: act(G, command). The UI, the bot and the tests all go through it.
import { makeRng } from '../rng.js';
import { ART_IDS, STATION_IDS } from './data/base.js';
import { COMPANION_IDS, BOND_WED } from './data/companions.js';
import { GOALS } from './data/story.js';
import * as H from './home.js';
import * as J from './journey.js';
import { battleAct, startBattle } from './battle.js';
import { bondOf, stationLvl, realmOf } from './stats.js';

export function newGame(seed = 1, { name = 'Ren', diff = 'balanced', carry = null } = {}) {
    const G = {
        v: 1, seed, rng: makeRng(seed, { hashSeed: true }), name, diff, events: [],
        res: { karma: 0, timber: 10, ore: 6, herb: 6, grain: 8, page: 0, coin: 15 },
        hero: { level: 1, el: 'metal', arts: Object.fromEntries(ART_IDS.map((k) => [k, { lv: 0, xp: 0 }])), skills: { ember: { rank: 1, tech: null }, bow: { rank: 1, tech: null }, rain: { rank: 1, tech: null }, crescent: { rank: 1, tech: null } }, loadout: ['ember', 'bow', 'crescent', 'rain'], nodes: [], insights: [], charms: [], owned: [], temper: 0, resolve: 0, compassion: 0, resolveAll: 0, compassionAll: 0 },
        comp: Object.fromEntries(COMPANION_IDS.map((id) => [id, { joined: false, bond: 0, ch: 0, gifted: false }])), party: [],
        stations: {}, spirits: {}, bank: { h: 0 }, focus: 'might', spar: null, teas: { ginger: 1 }, meal: null,
        regions: {}, seen: {}, boons: {}, J: null, B: null, camp: null, pendingInsight: 0, artGain: {}, goals: [], known: {}, keepsakes: {}, seals: 0, scroll: 1, burn: 'even', bed: null, whet: null, copied: null, walker: null, flags: {}, report: null,
        stats: { battles: 0, journeys: 0, levels: 0, characters: 0, collapses: 0, karma: 0 }, ending: null, wed: null, endless: 0,
    };
    if (carry) { G.scroll = carry.scroll; G.boons = { ...carry.boons }; G.keepsakes = { ...carry.keepsakes }; G.seen = carry.seen; G.endings = carry.endings; G.known = carry.known; }
    J.join(G, 'mei');
    G.events.length = 0;
    return G;
}

const goalMet = {
    g_battle: (G) => G.stats.battles > 0, g_collapse: (G) => G.stats.collapses >= 3, g_domovoi: (G) => !!G.regions[1]?.near, g_seven: (G) => (G.J?.marks.length || 0) >= 7 || !!G.flags.seven, g_errand: (G) => !!G.flags.errand || Object.keys(G.keepsakes || {}).length >= 6, g_perk: (G) => Object.values(G.stations).some((s) => s.perks.length >= 2), g_level: (G) => G.hero.level > 1, g_shrine: (G) => stationLvl(G, 'shrine') > 0, g_garden: (G) => stationLvl(G, 'garden') > 0,
    g_character: (G) => G.stats.characters > 0, g_release: (G) => !!G.flags.freed, g_nian: (G) => !!G.regions[1]?.done, g_talk: (G) => !!G.flags.talked, g_realm: (G) => realmOf(G) >= 1,
    g_forge: (G) => G.hero.temper > 0, g_scribe: (G) => !!G.flags.learned, g_mill: (G) => !!G.flags.cooked, g_leshy: (G) => !!G.regions[2]?.done, g_grove: (G) => H.helpersUsed(G) > 0,
    g_dojo: (G) => stationLvl(G, 'dojo') > 0 && !!G.spar, g_wood: (G) => G.hero.charms.length > 0, g_path: (G) => G.hero.nodes.length >= 4, g_umibozu: (G) => !!G.regions[3]?.done, g_ifrit: (G) => !!G.regions[4]?.done,
    g_bond: (G) => COMPANION_IDS.some((id) => bondOf(G, id) >= 4), g_fenrir: (G) => !!G.regions[5]?.done, g_orochi: (G) => !!G.regions[6]?.done, g_void: (G) => !!G.ending,
};
/** Three things to be getting on with: the first three not yet claimed, and anything further on that happens to be done already. */
export function openGoals(G) { const left = GOALS.filter((g) => !G.goals.includes(g.id)), three = left.slice(0, 3); return [...three, ...left.slice(3).filter((g) => goalMet[g.id](G))].map((g) => ({ ...g, done: goalMet[g.id](G) })); }
export const goalDone = (G) => openGoals(G).find((g) => g.done)?.id || null;
/** Claim one, or everything that is done. */
function claimGoal(G, c = {}) {
    const all = openGoals(G).filter((g) => g.done && (!c.id || g.id === c.id)); if (!all.length) return false;
    const got = {};
    for (const g of all) { G.goals.push(g.id); for (const k in g.reward) { got[k] = (got[k] || 0) + g.reward[k]; H.gain(G, k, g.reward[k]); } }
    G.events.push({ type: 'goal', ids: all.map((g) => g.id), got });
    return true;
}
/** After the ending: begin the tale again on a new scroll, keeping one boon, your keepsakes, the bestiary and what the Scriptorium knows. Foes are 6% stronger each time. */
export function newScroll(G, boon) {
    if (!G.ending || G.J || G.B || G.camp || !G.boons[boon]) return null;
    return newGame((G.rng() * 1e9) | 0, { name: G.name, diff: G.diff, carry: { scroll: (G.scroll || 1) + 1, boons: { [boon]: G.boons[boon] }, keepsakes: G.keepsakes, seen: G.seen, endings: G.endings, known: G.known } });
}
export const canWed = (G, id) => !!G.ending && !G.wed && G.comp[id].joined && bondOf(G, id) >= BOND_WED;
export const closest = (G) => COMPANION_IDS.filter((id) => G.comp[id].joined).sort((a, b) => G.comp[b].bond - G.comp[a].bond)[0];
function wed(G, id) {
    if (G.J || G.B || G.camp) return false;
    if (id === null) { if (!G.ending || G.wed) return false; G.flags.nowed = true; return true; }
    if (!canWed(G, id)) return false;
    G.wed = id; G.events.push({ type: 'wedding', id });
    return true;
}

const atHome = (G) => !G.J && !G.B && !G.camp;
const HOME = {
    cultivate: (G) => H.cultivate(G), trial: (G) => H.trial(G), insight: (G, c) => H.insight(G, c.id), node: (G, c) => H.takeNode(G, c.id),
    build: (G, c) => H.build(G, c.id), perk: (G, c) => H.choosePerk(G, c.id, c.perk), helper: (G, c) => H.setHelper(G, c.id, c.foe), collect: (G) => H.collect(G),
    brew: (G, c) => H.brew(G, c.id), cook: (G, c) => H.cook(G, c.id), temper: (G) => H.temper(G), carve: (G, c) => H.carve(G, c.id), wear: (G, c) => H.wear(G, c.id),
    learn: (G, c) => H.learn(G, c.id), deepen: (G, c) => H.deepen(G, c.id), tech: (G, c) => H.technique(G, c.id, c.tech), loadout: (G, c) => H.setLoadout(G, c.list), party: (G, c) => H.setParty(G, c.list),
    gift: (G, c) => H.gift(G, c.id), goal: claimGoal, plant: (G, c) => H.plant(G, c.id), whet: (G, c) => H.whet(G, c.el), copy: (G, c) => H.copyMark(G, c.id), burn: (G, c) => H.burn(G, c.k), walker: (G, c) => H.setWalker(G, c.id), wed: (G, c) => wed(G, c.id),
    focus: (G, c) => ART_IDS.includes(c.k) && (G.focus = c.k, true), spar: (G, c) => (c.id === null || G.comp[c.id]?.joined) && (G.spar = c.id, true),
    phase: (G, c) => ['wood', 'fire', 'earth', 'metal', 'water'].includes(c.el) && (G.hero.el = c.el, true),
    setout: (G, c) => J.setOut(G, c.region, c.echo || 0),
    prologue: (G) => !G.flags.prologue && (startBattle(G, { kind: 'prologue', list: ['kappa'], lvl: 1, bg: '1', party: ['hero', 'mei'], hpMul: 1.05, atkMul: 0.7, lesson: true }), true),
};
const ROAD = {
    cultivate: (G) => H.cultivate(G),                  // you can sit and breathe at any stop; a tribulation waits for home
    goal: claimGoal, quest: (G, c) => J.quest(G, c),
    go: (G, c) => J.go(G, c.i), mark: (G, c) => J.pickMark(G, c.id), event: (G, c) => J.chooseEvent(G, c.i), rest: (G, c) => J.rest(G, c.how), buy: (G, c) => J.buy(G, c.i), leave: (G) => J.leaveShop(G),
    fate: (G, c) => J.fate(G, c.how), end: (G, c) => J.chooseEnding(G, c.kind), retry: (G, c) => J.retry(G, c.yes), giveup: (G) => J.giveUp(G),
};
const CAMP = { goal: claimGoal, sit: (G, c) => J.sitWith(G, c.id), answer: (G, c) => J.answer(G, c.i), breakcamp: (G) => J.breakCamp(G) };

/** One command. Returns false (and changes nothing that matters) if it is not allowed now. */
export function act(G, cmd) {
    if (!cmd) return false;
    if (G.B) {
        if (cmd.t === 'curtain') { if (G.B.kind === 'trial') G.B.cost = Math.round(H.levelCost(G.hero.level) * 0.75); return J.afterBattle(G); }
        return battleAct(G, cmd);
    }
    if (cmd.t === 'tick') { H.tick(G, cmd.hours); return true; }
    if (G.camp) return CAMP[cmd.t]?.(G, cmd) || false;
    if (G.J) return ROAD[cmd.t]?.(G, cmd) || false;
    return (atHome(G) && HOME[cmd.t]?.(G, cmd)) || false;
}
/** Time passes, whatever is happening. */
export function pass(G, hours) { H.tick(G, hours); }

export function serialize(G) {
    const { rng, events, ...rest } = G;
    return JSON.parse(JSON.stringify({ ...rest, rngState: rng.state() }));
}
export function deserialize(d) {
    if (!d || d.v !== 1) throw new Error('unknown save version');
    const { rngState, ...rest } = JSON.parse(JSON.stringify(d));
    const G = { ...rest, rng: makeRng(0), events: [] };
    G.rng.setState(rngState);
    return G;
}
export { STATION_IDS };

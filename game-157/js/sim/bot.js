// The bot plays EBBTIDE through act(), exactly as a player does: battles, the road, camps, villages and every
// Ebb. It is used to prove the game can be finished, to balance it (dev/simtest.mjs prints the table) and as the
// title screen's attract demo. Pure, like the rest of js/sim.
//
// It never reads foe weaknesses it hasn't discovered: only G.known (what has been revealed) and G.tried.
//
// Options: skill (0..1: below 1 it sometimes picks a random legal action), favour (a companion it spends camp time
// on first, to steer the ending), optional (whether it takes the side roads), seed.

import { makeRng } from '../rng.js';
import { SKILLS, SPELLBOOK, RELICS, WEAPONS } from './data/skills.js';
import { FOES, ENCOUNTERS } from './data/enemies.js';
import { NODE, NODES, VILLAGES } from './data/world.js';
import { COMPANIONS, KINDNESS, heartsFor } from './data/party.js';
import { act, campOptions, villageOptions, canTravel, sceneView } from './game.js';
import { partySkills, skillCost } from './battle.js';
import { releasable } from './curse.js';
import { BATTLE } from '../config.js';

export function makeBot({ skill = 1, favour = null, optional = true, seed = 1, release = 'wise' } = {}) {
    return { skill, favour, optional, release, rng: makeRng((seed * 2654435761) >>> 0) };
}

/** The next command for the current mode, or null when the game is over. */
export function botCommand(G, bot) {
    switch (G.mode) {
        case 'scene': {
            const v = sceneView(G);
            if (v?.choice) return { t: 'choose', i: bot.skill < 1 ? Math.floor(bot.rng() * v.choice.length) : 0 };
            return { t: 'next' };
        }
        case 'victory': return { t: 'next' };
        case 'defeat': return { t: 'retry' };
        case 'map': return travelCommand(G, bot);
        case 'battle': return battleChoice(G, bot);
        case 'ebb': return { t: 'release', id: chooseRelease(G, bot) };
        case 'camp': return campCommand(G, bot);
        case 'village': return villageCommand(G, bot);
        default: return null;
    }
}

/** Play until the game ends or `limit` commands have been sent. Returns the number sent. */
export function botPlay(G, bot, limit = 200000, onStep = null) {
    let n = 0;
    while (G.mode !== 'end' && n < limit) {
        const cmd = botCommand(G, bot);
        if (!cmd) break;
        const err = act(G, cmd);
        if (err) throw new Error(`bot sent an illegal command in ${G.mode}: ${JSON.stringify(cmd)} → ${err}`);
        n++;
        if (onStep) onStep(G, cmd);
        G.events.length = 0;
    }
    return n;
}

// ------------------------------------------------------------------ the road
function travelCommand(G, bot) {
    // BFS through the chapter's nodes to the nearest one not yet visited (side roads only if bot.optional)
    const start = G.node;
    const prev = { [start]: null };
    const q = [start];
    let goal = null;
    while (q.length) {
        const c = q.shift();
        if (c !== start && !G.visited[c] && (bot.optional || !NODE[c].optional)) { goal = c; break; }
        for (const nb of NODE[c].links) {
            if (prev[nb] !== undefined) continue;
            if (NODE[nb].ch !== G.ch) continue;
            prev[nb] = c;
            q.push(nb);
        }
    }
    if (!goal) {
        // nothing new: walk on to an uncleared battle (after a retreat) or any legal neighbour
        const opts = NODE[G.node].links.filter((to) => canTravel(G, to));
        const unc = opts.find((to) => (NODE[to].type === 'battle' || NODE[to].type === 'boss') && !G.cleared[to]);
        return { t: 'travel', to: unc || opts[0] };
    }
    let step = goal;
    while (prev[step] !== start) step = prev[step];
    return { t: 'travel', to: step };
}

function villageCommand(G, bot) {
    const opts = villageOptions(G).filter((o) => !o.done && o.affordable).sort((a, b) => a.cost - b.cost);
    if (opts.length) return { t: 'village', act: 'restore', id: opts[0].id };
    return { t: 'village', act: 'leave' };
}

function campCommand(G, bot) {
    const node = G.camp.node;
    // heart scenes first: they are free
    for (const who of G.joined) if (campOptions(G, who).heart) return { t: 'camp', act: 'talk', who };
    if (G.campMoments[node] <= 0) return { t: 'camp', act: 'leave' };
    const order = G.joined.slice().sort((a, b) => {
        if (bot.favour) { if (a === bot.favour) return -1; if (b === bot.favour) return 1; }
        return (G.bond[a] || 0) - (G.bond[b] || 0);
    });
    for (const who of order) {
        const O = campOptions(G, who);
        if (O.kindness.length) return { t: 'camp', act: 'kind', who, spell: O.kindness[0] };
        const C = COMPANIONS[who];
        const loved = O.gifts.find((g) => C.likes.loved.includes(g));
        if (loved) return { t: 'camp', act: 'gift', who, item: loved };
        const liked = O.gifts.find((g) => C.likes.liked.includes(g));
        if (liked) return { t: 'camp', act: 'gift', who, item: liked };
        if (O.talk) return { t: 'camp', act: 'talk', who };
    }
    return { t: 'camp', act: 'leave' };
}

// ------------------------------------------------------------------ the Ebb
/** How much each kind of hit is worth from here on: how many foes still ahead are weak to it. */
function kindValue(G) {
    const v = {};
    for (const n of NODES) {
        if (n.ch < G.ch || !n.enc || G.cleared[n.id]) continue;
        for (const f of ENCOUNTERS[n.enc]) for (const k of FOES[f].weak) v[k] = (v[k] || 0) + (FOES[f].boss ? 3 : 1);
    }
    return v;
}

export function releaseValue(G, id) {
    const R = RELICS[id];
    if (R) {
        if (R.keeper && G.joined.includes(R.keeper)) return id === 'ring' ? -10 : -5;   // give it: Kestrel burns
        return id === 'staff' ? 9 : 50;
    }
    const sk = SKILLS[id];
    const kv = kindValue(G);
    const ilo = G.joined.includes('ilo');
    if (id === 'mend') return ilo ? 4 : 12;
    if (id === 'sanctuary') return ilo ? 6 : 14;
    if (id === 'veil') return 7;
    if (id === 'quicken') return 2;
    if (id === 'unmake') return 11;
    return 2 + (kv[sk.kind] || 0) * (sk.target === 'foes' ? 1.2 : 1);
}

function chooseRelease(G, bot) {
    const opts = releasable(G);
    if (bot.release === 'random' || (bot.skill < 1 && bot.rng() > bot.skill)) return opts[Math.floor(bot.rng() * opts.length)];
    // 'foolish' lets go of the most useful thing first: the test that the choice matters
    const sign = bot.release === 'foolish' ? -1 : 1;
    let best = opts[0], bv = Infinity;
    for (const id of opts) { const v = sign * releaseValue(G, id); if (v < bv) { bv = v; best = id; } }
    return best;
}

// ------------------------------------------------------------------ battle
function battleChoice(G, bot) {
    const B = G.battle;
    const u = B.units.find((x) => x.id === B.actor);
    const party = B.units.filter((x) => x.side === 'party');
    const allies = party.filter((x) => !x.ko);
    const foes = B.units.filter((x) => x.side === 'foe' && !x.ko);
    const skills = partySkills(G, u.key).filter((s) => !SKILLS[s].letgo && u.mp >= skillCost(G, u, s));
    const fallen = party.filter((x) => x.ko);

    if (bot.skill < 1 && bot.rng() > bot.skill + 0.25) {
        // a muddled turn: a random affordable thing
        const s = skills[Math.floor(bot.rng() * (skills.length + 1))];
        const t = foes[Math.floor(bot.rng() * foes.length)];
        return s ? { t: 'battle', kind: 'skill', skill: s, target: SKILLS[s].target === 'ally' ? u.id : t.id, boost: 0 }
            : { t: 'battle', kind: 'attack', target: t.id, boost: 0 };
    }

    // 1. revive the fallen
    if (fallen.length) {
        if (skills.includes('mercies')) return { t: 'battle', kind: 'skill', skill: 'mercies', boost: 0 };
        if (G.items.salts > 0 && (fallen.length >= 2 || fallen.some((f) => f.key === 'ilo' || f.key === 'corwen'))) return { t: 'battle', kind: 'item', item: 'salts', target: fallen[0].id };
    }
    // 2. heal
    const hurt = allies.filter((a) => a.hp / a.maxHp < 0.42).sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp);
    if (hurt.length) {
        const multi = allies.filter((a) => a.hp / a.maxHp < 0.6).length >= 2;
        const groupHeal = ['sanctuary', 'psalm', 'shoals'].find((s) => skills.includes(s));
        if (multi && groupHeal) return { t: 'battle', kind: 'skill', skill: groupHeal, boost: Math.min(u.ember, 1) };
        const one = ['balm', 'mend', 'mendnets'].find((s) => skills.includes(s));
        if (one) return { t: 'battle', kind: 'skill', skill: one, target: hurt[0].id, boost: hurt[0].hp / hurt[0].maxHp < 0.2 ? Math.min(u.ember, 2) : 0 };
        if (groupHeal) return { t: 'battle', kind: 'skill', skill: groupHeal, boost: 0 };
        if (G.items.tonic > 0 && hurt[0].hp / hurt[0].maxHp < 0.25) return { t: 'battle', kind: 'item', item: 'tonic', target: hurt[0].id };
    }
    // 3. the last battle: let go while Shells stand
    if (B.final && u.key === 'corwen' && G.held.length && foes.some((f) => !f.broken && f.shell > 0)) {
        let best = G.held[0], bv = Infinity;
        for (const id of G.held) { const v = releaseValue(G, id); if (v < bv) { bv = v; best = id; } }
        return { t: 'battle', kind: 'letgo', release: best };
    }
    // 4. protect: a charging foe and a party buff to spare
    const charging = foes.some((f) => f.charge);
    if (charging) {
        const guard = ['veil', 'dawnguard', 'smoke'].find((s) => skills.includes(s) && !allies.some((a) => a.buffs.def || a.buffs.evade));
        if (guard) return { t: 'battle', kind: 'skill', skill: guard, boost: 0 };
    }
    // 5. attack: score every option against every target
    let best = null, bs = -Infinity;
    const known = (f) => G.known[f.key] || [];
    const scoreHit = (f, kind, base, hits) => {
        let s = base;
        const isWeak = known(f).includes(kind);
        const untried = !isWeak && !G.tried[f.key + ':' + kind];
        if (isWeak) s *= 1.45 + (f.broken ? 0 : 0.35 * Math.min(hits, f.shell));
        else if (untried) s *= 1.08;
        else s *= 0.85;
        if (f.broken) s *= 2;
        if (f.charge && isWeak && hits >= f.shell) s *= 1.6;        // break a charging foe before it lands
        if (f.hp <= base * 1.1) s *= 1.3;                            // finish it
        return s;
    };
    const attackBase = u.atk * 100 / 135;
    for (const f of foes) {
        const s = scoreHit(f, u.weapon, attackBase, 1);
        if (s > bs) { bs = s; best = { t: 'battle', kind: 'attack', target: f.id, boost: 0, _f: f, _k: u.weapon, _hits: 1 }; }
    }
    for (const sid of skills) {
        const sk = SKILLS[sid];
        if (!sk.power) continue;
        const stat = sk.stat || (WEAPONS.includes(sk.kind) ? 'atk' : 'mag');
        const base = u[stat] * sk.power * (sk.hits || 1) * 100 / 135;
        const cost = skillCost(G, u, sid) / Math.max(1, u.maxMp) * base * 0.6;       // spend MP where it matters
        if (sk.target === 'foes') {
            let s = 0;
            for (const f of foes) s += scoreHit(f, sk.kind, base, sk.hits || 1) + (sk.shatter && !f.broken ? base * 0.6 : 0);
            s -= cost;
            if (s > bs) { bs = s; best = { t: 'battle', kind: 'skill', skill: sid, boost: 0, _f: null, _k: sk.kind }; }
        } else {
            for (const f of foes) {
                const s = scoreHit(f, sk.kind, base, sk.hits || 1) - cost;
                if (s > bs) { bs = s; best = { t: 'battle', kind: 'skill', skill: sid, target: f.id, boost: 0, _f: f, _k: sk.kind, _hits: sk.hits || 1 }; }
            }
        }
    }
    // Embers: pour them into a Broken foe, or crack the last Shell points with extra hits
    const f = best._f;
    let boost = 0;
    if (f?.broken) boost = Math.min(u.ember, BATTLE.maxBoost);
    else if (f && best.kind === 'attack' && known(f).includes(best._k) && f.shell > 1 && f.shell <= 1 + u.ember) boost = Math.min(u.ember, f.shell - 1, BATTLE.maxBoost);
    else if (u.ember >= BATTLE.maxEmber) boost = 1;
    best.boost = boost;
    delete best._f; delete best._k; delete best._hits;
    return best;
}

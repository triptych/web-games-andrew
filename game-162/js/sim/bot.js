// SAGEBOUND — an auto-player. It plays through act(), the same door the player uses, so the tests, the
// balance table and the battle "Auto" button all exercise the real rules. Pure, like the rest of js/sim.

import { ABILITIES } from './data/skills.js';
import { CLASSES } from './data/classes.js';
import { ITEMS, EQUIP, CROPS } from './data/items.js';
import { DUNGEONS, NODES, TOWNS, SAGE_ORDER, PLOTS } from './data/regions.js';
import { CRAFT_BY_ID } from './data/recipes.js';
import { count, gearBy, wornBy, shopTier, sagesFreed, hasFlag, rnd } from './core.js';
import { heroBy, heroStats, activeParty, heroAbilities, abilityCost, nodeState, canWear, gearPower, subUnlocked, classUnlocked } from './party.js';
import { walkable, T, BOSS_FLOOR, floorLevel, bfs } from './dungeon.js';
import { mode, roads, dungeonAt, startFloors, canEndless, fishSpots, life as L } from './game.js';

// ------------------------------------------------------------------ battle
const hpf = (u) => u.hp / u.mhp;
/** Commands for every hero who can act this round: revive, heal, exploit weaknesses, else attack. */
export function autoBattle(G) {
    const B = G.battle;
    const cmds = [];
    const foes = B.units.filter((u) => u.side === 'e' && u.alive);
    const allies = B.units.filter((u) => u.side === 'p');
    const inv = { ...G.inv };
    const big = B.kind === 'boss' || B.kind === 'final' || B.kind === 'elite';
    const healing = new Set();
    for (const u of allies) {
        if (!u.alive) continue;
        const h = heroBy(G, u.hid);
        const s = heroStats(G, h);
        const abs = heroAbilities(G, h).filter((a) => ABILITIES[a] && abilityCost(G, h, a, s) <= u.mp);
        const ko = allies.find((a) => !a.alive && !healing.has(a.key));
        const low = allies.filter((a) => a.alive && !healing.has(a.key)).sort((a, b) => hpf(a) - hpf(b))[0];
        // bring back the fallen
        if (ko) {
            const rv = abs.find((a) => ABILITIES[a].kind === 'revive');
            if (rv) { cmds.push({ u: u.key, kind: 'ability', ab: rv, tgt: ko.key }); healing.add(ko.key); continue; }
            if (inv.phoenix > 0) { inv.phoenix--; cmds.push({ u: u.key, kind: 'item', item: 'phoenix', tgt: ko.key }); healing.add(ko.key); continue; }
        }
        // patch up the most hurt
        if (low && hpf(low) < 0.45) {
            const hurtN = allies.filter((a) => a.alive && hpf(a) < 0.6).length;
            const heals = abs.filter((a) => ABILITIES[a].kind === 'heal' && ABILITIES[a].tgt !== 'self');
            const group = heals.find((a) => ABILITIES[a].tgt === 'allies');
            const ab = hurtN >= 2 && group ? group : heals.find((a) => ABILITIES[a].tgt === 'ally') || group;
            if (ab) { cmds.push({ u: u.key, kind: 'ability', ab, tgt: low.key }); healing.add(low.key); continue; }
            if (hpf(low) < 0.3) {
                const pot = ['x_potion', 'hi_potion', 'potion'].find((p) => inv[p] > 0);
                if (pot) { inv[pot]--; cmds.push({ u: u.key, kind: 'item', item: pot, tgt: low.key }); healing.add(low.key); continue; }
            }
        }
        // hit hardest where it hurts
        const target = foes.slice().sort((a, b) => a.hp - b.hp)[0];
        let best = 'attack', bestScore = s.atk * 1.0;
        const thrifty = !big && u.mp < u.mmp * 0.35;
        for (const a of abs) {
            const A = ABILITIES[a];
            if (!['phys', 'mag', 'hybrid'].includes(A.kind) || !A.pow) continue;
            if (thrifty && A.mp > 0) continue;
            const stat = A.kind === 'mag' ? s.mag : A.kind === 'hybrid' ? (s.atk + s.mag) / 2 : s.atk;
            let k = A.pow * (A.hits || 1) * stat;
            if (A.tgt === 'foes' || A.tgt === 'rnd') k *= A.tgt === 'foes' ? Math.max(1, foes.length * 0.75) : 1;
            if (A.el && target) {
                if (target.absorb?.includes(A.el)) continue;
                if (target.weak?.includes(A.el)) k *= 1.6;
                if (target.resist?.includes(A.el)) k *= 0.5;
            }
            if (k > bestScore * 1.1) { bestScore = k; best = a; }
        }
        cmds.push(best === 'attack' ? { u: u.key, kind: 'attack', tgt: target?.key } : { u: u.key, kind: 'ability', ab: best, tgt: target?.key });
    }
    return cmds;
}

// ------------------------------------------------------------------ the party between fights
const COMPLEMENT = { fighter: 'thief', knight: 'cleric', thief: 'ranger', ranger: 'thief', monk: 'fighter', mage: 'cleric', cleric: 'mage', druid: 'mage' };
const ADVANCE = { fighter: 'spellblade', mage: 'spellblade', knight: 'paladin', cleric: 'paladin', thief: 'shadow', ranger: 'warden', monk: 'shadow', druid: 'warden' };
/** Equipment, skill points and classes: what a careful player would tidy up in town. */
function tidyParty(G, act) {
    for (const h of G.heroes) {
        // skill trees: spend every point, cheapest first
        for (const c of [h.main, h.sub].filter(Boolean)) {
            for (let guard = 0; guard < 30; guard++) {
                const n = CLASSES[c].tree.filter((x) => nodeState(h, c, x) === 'open').sort((a, b) => a.tier - b.tier)[0];
                if (!n || act({ t: 'learn', hid: h.id, c, node: n.id }) !== 'ok') break;
            }
        }
        // a sub class once one is open; an advanced class once earned
        if (G.loc.town === 'hearthmere') {
            const adv = ADVANCE[h.main];
            if (adv && CLASSES[adv] && !h.cls[adv] && classUnlocked(G, h, adv)) act({ t: 'setClass', hid: h.id, main: adv, sub: h.main });
            else if (!h.sub && subUnlocked(h)) {
                const sub = COMPLEMENT[h.main] || 'cleric';
                if (sub !== h.main) act({ t: 'setClass', hid: h.id, main: h.main, sub });
            }
        }
    }
    equipBest(G, act);
}
function equipBest(G, act) {
    for (const h of activeParty(G).concat(G.heroes.filter((x) => !G.party.includes(x.id)))) {
        for (const slot of ['weapon', 'armor', 'acc']) {
            const cur = h.eq[slot] != null ? gearBy(G, h.eq[slot]) : null;
            const score = (g) => (slot === 'acc' ? (EQUIP[g.id].price || 300) * (1 + g.rar) : gearPower(g));
            let best = cur, bs = cur ? score(cur) : -1;
            for (const g of G.gear) {
                if (EQUIP[g.id].slot !== slot || !canWear(h, g)) continue;
                const w = wornBy(G, g.uid);
                if (w && w !== h.id) continue;
                if (score(g) > bs) { best = g; bs = score(g); }
            }
            if (best && best !== cur) act({ t: 'equip', hid: h.id, slot, uid: best.uid });
        }
    }
}
const STARTERS = [['Brigid', 'knight', 'knight_f'], ['Oren', 'cleric', 'cleric_m'], ['Lark', 'mage', 'mage_f'], ['Tobin', 'thief', 'thief_m']];
function hearthChores(G, act, bot) {
    // companions
    while (G.party.length < 4 && G.heroes.length < 8) {
        const [name, cls, look] = STARTERS[G.recruits % STARTERS.length];
        if (act({ t: 'recruit', name, cls, look }) !== 'ok') break;
    }
    // the smith: the best weapon and armour the shop sells, when it beats what is worn
    const top = shopTier(G);
    for (const h of activeParty(G)) {
        for (const [slot, types] of [['weapon', CLASSES[h.main].weapons], ['armor', [CLASSES[h.main].armor]]]) {
            const cur = h.eq[slot] != null ? gearBy(G, h.eq[slot]) : null;
            const id = `${types[0]}${top}`;
            if (!EQUIP[id] || (cur && gearPower(cur) >= EQUIP[id].power * (slot === 'armor' ? 1 : 1) * 1.1)) continue;
            if (G.gold > (EQUIP[id].price || 0) * 1.5) act({ t: 'buy', id, n: 1, shop: 'smithy' });
        }
    }
    // the forge: +1 on weapons while it is cheap
    for (const h of activeParty(G)) {
        const g = h.eq.weapon != null ? gearBy(G, h.eq.weapon) : null;
        if (g && g.plus < 4 && G.gold > 2000) act({ t: 'forge', uid: g.uid });
    }
    // the Skylark, when Jory has what she needs
    if (!G.flags.skylark && G.sages.tide && G.sages.ember) act({ t: 'craft', id: 'workshop:up_skylark' });
    for (const id of ['workshop:up_plots', 'workshop:up_cargo']) if (G.gold > 6000 && CRAFT_BY_ID[id]) act({ t: 'craft', id });
    // the farm: harvest, plant, water
    for (let i = 0; i < G.farm.n; i++) {
        const p = G.farm.plots[i];
        if (p.crop && L.cropReady(p)) act({ t: 'harvest', plot: i });
        if (!p.crop) { const seed = Object.keys(G.inv).find((k) => ITEMS[k]?.crop); if (seed) act({ t: 'plant', plot: i, seed }); else if (G.gold > 300) act({ t: 'buy', id: 'turnip_seed', n: 3, shop: 'farm' }); }
    }
    act({ t: 'water' });
    // the kitchen: cook whatever two ingredients make, now and then
    const ing = Object.keys(G.inv).filter((k) => ['crop', 'fish', 'meat', 'ingr'].includes(ITEMS[k]?.cat));
    if (ing.length >= 2 && rnd(G) < 0.5) { const r = act({ t: 'cook', ings: ing.slice(0, 2) }); if (typeof r === 'string' && ITEMS[r]?.cat === 'meal') bot.meal = r; }
    // the quest board
    for (const q of G.quests.slice()) {
        if (q.taken && L.questReady(G, q)) act({ t: 'turnIn', id: q.id });
        else if (!q.taken) act({ t: 'takeQuest', id: q.id });
    }
    // a little trade: carry grain toward Emberfall
    if (G.flags.sage_forest && G.gold > 1500 && L.cargo(G) === 0) act({ t: 'trade', good: 'grain_sack', n: 5 });
}
function townChores(G, act, bot) {
    tidyParty(G, act);
    const t = G.loc.town;
    if (t === 'hearthmere') hearthChores(G, act, bot);
    // supplies
    const stockAt = t === 'hearthmere' ? 'apothecary' : TOWNS[t].shop;
    const want = [['hi_potion', 8, 1], ['potion', 10, 0], ['ether', 4, 0], ['phoenix', 3, 1], ['warp_wing', 1, 0], ['remedy', 2, 1]];
    for (const [id, n, s] of want) {
        if (sagesFreed(G) < s || count(G, id) >= n) continue;
        const need = n - count(G, id);
        if (G.gold > L.buyPrice(G, id) * need * 2) act({ t: 'buy', id, n: need, shop: stockAt });
    }
    // sell anything the market will pay well for
    for (const g of Object.keys(G.inv)) if (ITEMS[g]?.cat === 'trade') act({ t: 'trade', good: g, n: -count(G, g) });
    // fish once a visit
    const spot = fishSpots(G)[0];
    if (spot && L.bestRod(G) && act({ t: 'cast', spot, bait: count(G, 'worm_bait') ? 'worm_bait' : null }) === 'ok') act({ t: 'reel', q: 0.5 + rnd(G) * 0.5 });
    // a meal before setting out
    if (!G.meal && bot.meal && count(G, bot.meal)) act({ t: 'use', id: bot.meal });
    act({ t: 'rest' });
    act({ t: 'close' });
}

// ------------------------------------------------------------------ where to go next
/** The dungeon the story is waiting on, or null once everything is done. */
export function storyGoal(G) {
    if (!G.sages.forest) return 'forest';
    if (!G.sages.tide) return 'tide';
    if (!G.sages.ember) return 'ember';
    if (!G.sages.sky) return G.flags.skylark ? 'sky' : null;
    if (!G.sages.academy) return 'academy';
    if (!G.sages.desert) return 'desert';
    if (!hasFlag(G, 'ending')) return 'hush';
    if (!hasFlag(G, 'starwell_clear')) return 'starwell';
    return null;
}
const nodeOf = (d) => Object.keys(NODES).find((k) => NODES[k].dungeon === d);
function routeTo(G, from, to) {
    const prev = { [from]: null };
    const q = [from];
    while (q.length) {
        const n = q.shift();
        if (n === to) break;
        for (const r of roads(G, n)) if (r.open && !(r.to in prev)) { prev[r.to] = n; q.push(r.to); }
    }
    if (!(to in prev)) return null;
    const path = [];
    for (let n = to; n !== from; n = prev[n]) path.unshift(n);
    return path;
}
const avgLv = (G) => activeParty(G).reduce((a, h) => a + h.lv, 0) / Math.max(1, G.party.length);
const needsRest = (G) => activeParty(G).some((h) => { const s = heroStats(G, h); return h.hp < s.hp * 0.6 || h.mp < s.mp * 0.4; });

// ------------------------------------------------------------------ the dungeon
function dungeonStep(G, bot) {
    const D = G.dun;
    const party = activeParty(G);
    const frac = party.reduce((a, h) => a + h.hp / heroStats(G, h).hp, 0) / party.length;
    const mpFrac = party.reduce((a, h) => { const s = heroStats(G, h); return a + (s.mp ? h.mp / s.mp : 1); }, 0) / party.length;
    const potions = count(G, 'potion') + count(G, 'hi_potion') + count(G, 'x_potion');
    // patch up between fights
    if (frac < 0.6 && potions) {
        const h = party.filter((x) => x.hp > 0).sort((a, b) => a.hp / heroStats(G, a).hp - b.hp / heroStats(G, b).hp)[0];
        const p = ['hi_potion', 'potion', 'x_potion'].find((k) => count(G, k));
        if (h && p && h.hp < heroStats(G, h).hp * 0.6) return { t: 'use', id: p, hid: h.id };
    }
    const fallen = party.find((h) => h.hp <= 0);
    if (fallen && count(G, 'phoenix')) return { t: 'use', id: 'phoenix', hid: fallen.id };
    if (count(G, 'tent') && frac < 0.4) return { t: 'use', id: 'tent' };
    // time to go home?
    const goal = storyGoal(G);
    const tooHard = D.lv > avgLv(G) + 4;
    const spent = (frac < 0.35 && !potions) || (mpFrac < 0.15 && frac < 0.6) || (D.floor !== BOSS_FLOOR && tooHard && D.floor > 1);
    if (spent || D.endless || (D.boss?.dead && D.d !== goal)) {
        if (G.gifts.timesand || count(G, 'warp_wing')) return { t: 'warp' };
        bot.leaving = true;
    } else bot.leaving = false;
    // pick a target: the way out, the boss or altar, else the stairs
    const want = (t) => { const out = []; for (let i = 0; i < D.t.length; i++) if (D.t[i] === t) out.push(i); return out; };
    let goals;
    if (bot.leaving) goals = want(T.UP);
    else if (D.floor === BOSS_FLOOR) goals = D.boss.dead ? want(T.ALTAR) : D.mons.filter((m) => m.kind === 'boss' || m.kind === 'final').map((m) => m.y * D.w + m.x);
    else goals = want(T.DOWN);
    // pick up unopened chests that are near
    // (after a long time on one floor it lets them be: it could dither for ever between a chest and the stairs)
    const chests = D.steps > 1200 ? [] : D.chests.filter((c) => !c.open && !c.locked).map((c) => c.y * D.w + c.x);
    const step = pathStep(G, D, [...goals, ...(bot.leaving ? [] : chests.filter((i) => Math.abs(i % D.w - D.px) + Math.abs(((i / D.w) | 0) - D.py) < 8))]);
    if (step) return { t: 'dmove', dx: step[0], dy: step[1] };
    if (bot.leaving && (G.gifts.timesand || count(G, 'warp_wing'))) return { t: 'warp' };
    const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    const [dx, dy] = dirs[Math.floor(rnd(G) * 4)];
    return { t: 'dmove', dx, dy };
}
/** The first step on a shortest path to any goal cell (bumping a goal that is a wall, monster or altar counts).
 *  Currents carry the walker as they do in play, so a path never relies on swimming upstream. */
const DIRS4 = [[0, -1], [1, 0], [0, 1], [-1, 0]];
function pathStep(G, D, goals) {
    if (!goals.length) return null;
    const goal = new Set(goals);
    const W = D.w, N = W * D.h;
    const prev = new Int32Array(N).fill(-2), how = new Int8Array(N);
    const start = D.py * W + D.px;
    prev[start] = -1;
    const q = [start];
    const mons = new Set(D.mons.map((m) => m.y * W + m.x));
    const boul = new Set(D.boulders.map((b) => b[1] * W + b[0]));
    const drift = !G.gifts.tidebreath;
    let hit = -1;
    for (let qi = 0; qi < q.length && hit < 0; qi++) {
        const c = q[qi];
        const cx = c % W, cy = (c / W) | 0;
        for (let k = 0; k < 4; k++) {
            let x = cx + DIRS4[k][0], y = cy + DIRS4[k][1];
            if (x < 0 || y < 0 || x >= W || y >= D.h) continue;
            let n = y * W + x;
            if (goal.has(n) && prev[n] === -2) { prev[n] = c; how[n] = k; hit = n; break; }
            if (!walkable(G, D, x, y) || boul.has(n) || mons.has(n)) continue;
            for (let g = 0; drift && D.t[n] === T.CURRENT && g < 20; g++) {
                const [ux, uy] = DIRS4[D.cur[n] ?? 2];
                if (!walkable(G, D, x + ux, y + uy) || mons.has((y + uy) * W + x + ux)) break;
                x += ux; y += uy; n = y * W + x;
            }
            if (prev[n] !== -2) continue;
            prev[n] = c; how[n] = k; q.push(n);
            if (goal.has(n)) { hit = n; break; }
        }
    }
    if (hit < 0) return null;
    let c = hit;
    while (prev[c] !== start) c = prev[c];
    return DIRS4[how[c]];
}

// ------------------------------------------------------------------ the one entry point
export function makeBot() { return { leaving: false, meal: null, choresDay: -1, choresAt: null, homeAt: -1, idle: 0 }; }

/** The next command the bot would give. act is game.act bound to G (chores give several commands at once). */
export function botCommand(G, bot, act) {
    switch (mode(G)) {
        case 'scene': return { t: 'scene' };
        case 'create': return { t: 'create', name: 'Ash', cls: 'fighter', look: 'fighter_m' };
        case 'battle': return G.battle.phase === 'over' ? { t: 'battleEnd' } : { t: 'round', cmds: autoBattle(G) };
        case 'prompt': {
            const P = G.prompt;
            if (P.kind === 'riddle') return { t: 'answer', i: 0 };
            if (P.kind === 'leave') return { t: 'answer', i: bot.leaving || G.dun.boss?.dead ? 0 : 1 };
            if (P.kind === 'crystal') return { t: 'answer', i: needsRest(G) && G.dun.floor > 1 ? 0 : 1 };
            if (P.kind === 'sanctum' || P.kind === 'alone') return { t: 'answer', i: 0 };
            return { t: 'answer', i: 0 };
        }
        case 'fishing': return { t: 'reel', q: 0.6 };
        case 'talk': case 'shop': return { t: 'close' };
        case 'dungeon': return dungeonStep(G, bot);
        case 'town': {
            const key = `${G.loc.town}:${G.day}`;
            if (bot.choresAt !== key) { bot.choresAt = key; townChores(G, act, bot); } else if (needsRest(G)) act({ t: 'rest' });     // back the same day, and hurt
            if (G.loc.town === 'hearthmere' && !G.flags.skylark && G.sages.tide && G.sages.ember) act({ t: 'craft', id: 'workshop:up_skylark' });
            return { t: 'leave' };
        }
        case 'world': {
            const here = G.loc.node;
            let goal = storyGoal(G);
            // Jory's skiff needs a trip home
            if (!goal && G.sages.tide && G.sages.ember && !G.flags.skylark) {
                const ready = count(G, 'forge_core') && count(G, 'choir_bell_shard') && count(G, 'spider_silk') >= 4;
                if (ready) return here === 'hearthmere' ? { t: 'visit' } : go(G, here, 'hearthmere');
                goal = !count(G, 'forge_core') ? 'ember' : !count(G, 'choir_bell_shard') ? 'tide' : 'forest';
                bot.farm = goal;
            }
            if (!goal) return null;
            // go home after each sage (the smith has better stock), rest when hurt
            if (bot.homeAt !== sagesFreed(G) && here !== 'hearthmere' && sagesFreed(G) > 0) { const r = go(G, here, 'hearthmere'); if (r) return r; }
            if (bot.homeAt !== sagesFreed(G) && here === 'hearthmere') bot.homeAt = sagesFreed(G);
            if (needsRest(G)) {
                const town = NODES[here].kind === 'town' ? here : DUNGEONS[NODES[here].dungeon]?.town || 'hearthmere';
                const r = go(G, here, town);
                if (r) return r;
            }
            const d = bot.farm && goal === bot.farm ? goal : goal;
            const node = nodeOf(d);
            if (here === node) {
                const floors = startFloors(G, d);
                const lv = avgLv(G);
                // start as deep as is comfortable; farming trips for Jory's parts go straight to the boss
                const ok = floors.filter((f) => floorLevel(d, f, false) <= lv + 2);
                const floor = ok.length ? ok[ok.length - 1] : 1;
                return { t: 'enter', d, floor };
            }
            return go(G, here, node);
        }
        default: return null;
    }
}
function go(G, from, to) {
    if (from === to) {
        if (NODES[to].kind === 'town') return null;
        return null;
    }
    const path = routeTo(G, from, to);
    return path && path.length ? { t: 'travel', to: path[0] } : null;
}
export { canEndless as _canEndless, dungeonAt as _dungeonAt, bfs as _bfs, CROPS as _CROPS, PLOTS as _PLOTS, SAGE_ORDER as _SAGE_ORDER };

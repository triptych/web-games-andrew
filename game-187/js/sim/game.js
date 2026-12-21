// Aetherial Genesis — the simulation. Pure: no DOM, no rendering, no Math.random, no clock.
// Phases: genesis -> (night -> morning [-> march -> battle -> morning]...) -> victory | over.
// step(G, dt) runs the real-time parts (the night's motes, a marching party); act(G, cmd) is every decision.

import { MAP, SHRINE, GENESIS, NIGHT, VILLAGE, BAG_CAP, ENDGAME } from '../config.js';
import { makeRng } from '../rng.js';
import { BIOME, TOOLS, CLASS_ORDER, CREATURES, CREATURE_ORDER, QUESTS, PLEAS, BOONS, RECRUIT_COST, ROAMERS, BIOME_KEYS } from './data.js';
import * as W from './world.js';
import { gainFaith, spendFaith, auraRadius, has } from './goddess.js';
import { newHero, startBattle, command, stats } from './battle.js';

export function newGame(seed = 1) {
    const G = {
        v: 1, seed, rng: makeRng(seed), t: 0,
        phase: 'genesis', gstep: 1,
        map: W.newMap(),
        villages: [], nextId: 1, nextPid: 1,
        faith: 0, devotion: 0, level: 1,
        day: 0, night: null, motes: [],
        party: [], bag: { herb: 0, sap: 0 }, artifacts: [],
        quests: { open: [], done: [], sites: {} }, visited: [],
        petitions: [], placing: null, march: null, battle: null,
        chaos: { awake: false, rifts: [], fortress: null, lord: null, siege: false },
        stats: { faith: 0, motes: 0, clicked: 0, devoured: 0, wins: 0, losses: 0, divine: 0, nights: 0 },
        result: null,
        events: [],
    };
    return G;
}

// ------------------------------------------------------------------ queries the view and UI use
export const population = (G) => G.villages.reduce((a, v) => a + v.pop, 0);
export const villageCap = (G) => VILLAGE.cap + G.level * VILLAGE.capPerLevel;
export function moteRate(G) {
    let r = 0;
    for (const v of G.villages) r += villageRate(v);
    return r + W.featCounts(G).tree * NIGHT.tree;
}
const villageRate = (v) => (NIGHT.base + v.pop * NIGHT.perPop) * (v.fervor ? 2 : 1);
export const moteValue = (G) => (has(G, 'heart') ? 2 : 1);
export const endgameNear = (G) => !G.chaos.awake && (G.level >= ENDGAME.level - 1 || G.quests.done.length >= ENDGAME.quests - 1);
export const genesisStatus = (G) => [W.step1Ready(G), W.step2Ready(G), W.step3Ready(G)][G.gstep - 1];

// ------------------------------------------------------------------ the real-time step
export function step(G, dt) {
    if (G.result) return;
    G.t += dt;
    if (G.phase === 'night') stepNight(G, dt);
    else if (G.phase === 'march') stepMarch(G, dt);
}

function stepNight(G, dt) {
    const N = G.night;
    N.t += dt;
    if (N.t <= NIGHT.seconds) {
        for (const v of G.villages) emit(G, `v${v.id}`, villageRate(v) * dt, v.x, v.y);
        G.map.feat.forEach((f, i) => { if (f === 'tree') emit(G, `t${i}`, NIGHT.tree * dt, i % MAP.w, Math.floor(i / MAP.w)); });
    }
    const sx = SHRINE.x + 0.5, sy = SHRINE.y + 0.5, aura = auraRadius(G);
    for (let k = G.motes.length - 1; k >= 0; k--) {
        const m = G.motes[k];
        m.age += dt;
        const dx = sx - m.x, dy = sy - m.y, d = Math.hypot(dx, dy) || 1;
        // a slow rise first, then a drift toward the shrine with a gentle sway; inside the aura they are drawn in fast
        const sp = NIGHT.speed * Math.min(1, 0.35 + m.age * 0.8) * (d < aura ? 2.2 : 1);
        const sway = Math.sin(m.age * 2.2 + m.ph) * 0.55;
        m.x += (dx / d * sp - dy / d * sway) * dt;
        m.y += (dy / d * sp + dx / d * sway) * dt;
        if (d < 0.35) { take(G, k, false); continue; }
        for (const r of G.chaos.rifts) {
            if (Math.hypot(m.x - (r.x + 0.5), m.y - (r.y + 0.5)) < NIGHT.riftRange) {
                G.motes.splice(k, 1);
                G.stats.devoured++;
                G.events.push({ type: 'devour', id: m.id, x: m.x, y: m.y });
                break;
            }
        }
    }
    if (N.t >= NIGHT.seconds && (!G.motes.length || N.t >= NIGHT.seconds + NIGHT.linger)) {
        while (G.motes.length) take(G, G.motes.length - 1, false);
        dawn(G);
    }
}

function emit(G, key, amount, x, y) {
    const acc = G.night.acc;
    acc[key] = (acc[key] || 0) + amount;
    while (acc[key] >= 1) {
        acc[key] -= 1;
        const m = { id: G.nextId++, x: x + 0.5 + (G.rng() - 0.5) * 0.5, y: y + 0.4, val: moteValue(G), ph: G.rng() * 6.28, age: 0 };
        G.motes.push(m);
        G.events.push({ type: 'mote', id: m.id, x: m.x, y: m.y });
    }
}

function take(G, k, click) {
    const m = G.motes[k];
    G.motes.splice(k, 1);
    const val = m.val * (click ? NIGHT.clickMul : 1);
    G.stats.motes++;
    if (click) G.stats.clicked++;
    G.events.push({ type: 'collect', id: m.id, x: m.x, y: m.y, val, click });
    gainFaith(G, val);
}

function stepMarch(G, dt) {
    const M = G.march;
    M.f += dt * 3.2;
    while (M.f >= 1 && M.i < M.path.length - 1) { M.f -= 1; M.i++; }
    if (M.i >= M.path.length - 1) arrive(G);
}

// ------------------------------------------------------------------ commands
/** Every decision goes through here. Returns true if the command did something. */
export function act(G, cmd) {
    if (G.result && cmd.type !== 'continue') return false;
    switch (G.phase) {
        case 'genesis': return genesisAct(G, cmd);
        case 'night': return nightAct(G, cmd);
        case 'morning': return morningAct(G, cmd);
        case 'march': if (cmd.type === 'skipMarch') { arrive(G); return true; } return false;
        case 'battle': return battleAct(G, cmd);
        default: return false;
    }
}

// ------------------------------------------------------------------ phase 1: genesis
function genesisAct(G, cmd) {
    if (cmd.type === 'paint') return paint(G, cmd.tool, cmd.x, cmd.y);
    if (cmd.type === 'inspire') {
        if (G.gstep === 1) {
            const ch = W.inspireBiomes(G);
            for (const [x, y] of ch) G.events.push({ type: 'paint', x, y, biome: W.biomeAt(G, x, y), quiet: true });
            G.events.push({ type: 'inspire', step: 1, n: ch.length });
            return ch.length > 0;
        }
        if (G.gstep === 2) {
            const out = W.inspireFeatures(G);
            for (const [x, y, feat] of out) G.events.push({ type: 'feature', x, y, feat, quiet: true });
            G.events.push({ type: 'inspire', step: 2, n: out.length });
            return out.length > 0;
        }
        let n = 0;
        while (G.villages.length < GENESIS.villages) {
            const s = W.bestVillageSpot(G);
            if (!s) break;
            addVillage(G, s.x, s.y, VILLAGE.startPop);
            n++;
        }
        G.events.push({ type: 'inspire', step: 3, n });
        return n > 0;
    }
    if (cmd.type === 'next') {
        if (!genesisStatus(G).ok) return false;
        if (G.gstep === 1) {
            // the remaining mist settles into the sea
            G.map.tiles.forEach((t, i) => { if (t === BIOME.VOID) G.map.tiles[i] = BIOME.OCEAN; });
            G.gstep = 2;
            G.events.push({ type: 'gstep', step: 2 });
            return true;
        }
        if (G.gstep === 2) {
            G.gstep = 3;
            G.events.push({ type: 'gstep', step: 3 });
            G.events.push({ type: 'say', who: 'narrator-world' });
            return true;
        }
        G.events.push({ type: 'genesisDone' });
        G.events.push({ type: 'say', who: 'narrator-mortals' });
        startNight(G);
        return true;
    }
    return false;
}

function paint(G, tool, x, y) {
    const T = TOOLS[tool];
    if (!T || T.step !== G.gstep || !W.inMap(x, y) || W.isShrine(x, y)) return false;
    const i = W.idx(x, y);
    if (T.step === 1) {
        if (G.map.tiles[i] === T.biome) return false;
        G.map.tiles[i] = T.biome;
        G.events.push({ type: 'paint', x, y, biome: T.biome });
        return true;
    }
    if (tool === 'village') {
        const at = G.villages.findIndex((v) => v.x === x && v.y === y);
        if (at >= 0) {
            G.villages.splice(at, 1);
            G.map.feat[i] = null;
            G.events.push({ type: 'unfeature', x, y, feat: 'village' });
            return true;
        }
        if (G.villages.length >= GENESIS.maxVillages || !W.canSettle(G, x, y)) return false;
        addVillage(G, x, y, VILLAGE.startPop);
        return true;
    }
    if (G.map.feat[i] === tool) {
        G.map.feat[i] = null;
        G.events.push({ type: 'unfeature', x, y, feat: tool });
        return true;
    }
    if (!W.canPlace(G, tool, x, y) || G.map.feat[i] || W.featCounts(G)[tool] >= GENESIS.maxFeat[tool]) return false;
    G.map.feat[i] = tool;
    G.events.push({ type: 'feature', x, y, feat: tool });
    return true;
}

function addVillage(G, x, y, pop) {
    const v = { id: G.nextId++, x, y, pop, crops: 0, fervor: false, ward: 0 };
    G.villages.push(v);
    G.map.feat[W.idx(x, y)] = 'village';
    G.events.push({ type: 'village', x, y, id: v.id });
    return v;
}

// ------------------------------------------------------------------ phase 2: night
function startNight(G) {
    G.phase = 'night';
    G.day++;
    G.stats.nights++;
    G.night = { t: 0, acc: {} };
    G.motes = [];
    G.petitions = [];
    G.placing = null;
    G.events.push({ type: 'night', day: G.day });
}

function nightAct(G, cmd) {
    if (cmd.type === 'collect') {
        const k = G.motes.findIndex((m) => m.id === cmd.id);
        if (k < 0) return false;
        take(G, k, true);
        return true;
    }
    if (cmd.type === 'dawn') {
        // skip the rest of the night: what would still have come in arrives now, less what the rifts would have eaten
        const left = Math.max(0, NIGHT.seconds - G.night.t);
        let n = 0;
        for (const v of G.villages) n += villageRate(v) * left + (G.night.acc[`v${v.id}`] || 0);
        n += W.featCounts(G).tree * NIGHT.tree * left;
        n = Math.floor(n) * moteValue(G);
        const loss = Math.min(0.6, G.chaos.rifts.length * NIGHT.riftSkipLoss);
        let gained = Math.round(n * (1 - loss));
        for (const m of G.motes) gained += Math.round(m.val * (1 - loss));
        G.stats.devoured += Math.round((n + G.motes.length) * loss);
        G.motes = [];
        G.events.push({ type: 'skipNight', gained });
        gainFaith(G, gained);
        dawn(G);
        return true;
    }
    return false;
}

function dawn(G) {
    G.night = null;
    const cap = villageCap(G);
    const beasts = [];
    G.map.feat.forEach((f, i) => { if (f === 'beast') beasts.push([i % MAP.w, Math.floor(i / MAP.w)]); });
    for (const v of G.villages) {
        const near = beasts.filter(([x, y]) => Math.max(Math.abs(x - v.x), Math.abs(y - v.y)) <= 2).length;
        const grow = VILLAGE.growth + near * VILLAGE.beastBonus + (v.crops > 0 ? VILLAGE.cropsBonus : 0);
        v.pop = Math.min(cap, v.pop + grow);
        if (v.crops > 0) v.crops--;
        if (v.ward > 0) v.ward--;
        v.fervor = false;
    }
    const fc = W.featCounts(G);
    G.bag.herb = Math.min(BAG_CAP.herb, G.bag.herb + fc.herb);
    if (G.day % 2 === 0) G.bag.sap = Math.min(BAG_CAP.sap, G.bag.sap + fc.tree);
    for (const h of G.party) { const s = stats(G, h); h.hp = s.hp; h.mp = s.mp; }

    G.phase = 'morning';
    G.events.push({ type: 'dawn', day: G.day });
    if (!G.chaos.awake && (G.level >= ENDGAME.level || G.quests.done.length >= ENDGAME.quests)) awaken(G);
    else if (G.chaos.awake) lordAdvance(G);
    genPetitions(G);
}

// ------------------------------------------------------------------ the Chaos Lord
function awaken(G) {
    const C = G.chaos;
    C.awake = true;
    // the fortress rises on the most central land that holds nothing
    let best = null, bs = Infinity;
    for (let y = 0; y < MAP.h; y++) for (let x = 0; x < MAP.w; x++) {
        if (W.isShrine(x, y) || W.featAt(G, x, y) === 'village' || W.dist(x, y, SHRINE.x, SHRINE.y) < 5) continue;
        const s = W.dist(x, y, MAP.w / 2 - 0.5, MAP.h / 2 - 2.5) + (W.biomeAt(G, x, y) === BIOME.OCEAN ? 3 : 0);
        if (s < bs) { bs = s; best = { x, y }; }
    }
    C.fortress = best;
    const fi = W.idx(best.x, best.y);
    G.map.feat[fi] = null;
    G.map.tiles[fi] = BIOME.OBSIDIAN;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const x = best.x + dx, y = best.y + dy;
        if (W.inMap(x, y) && !W.isShrine(x, y) && !W.featAt(G, x, y)) G.map.tiles[W.idx(x, y)] = BIOME.OBSIDIAN;
    }
    // rifts tear open across the land, between the villages and the shrine where they can
    const cand = [];
    for (let y = 0; y < MAP.h; y++) for (let x = 0; x < MAP.w; x++) {
        if (W.isShrine(x, y) || W.featAt(G, x, y) || W.biomeAt(G, x, y) === BIOME.OBSIDIAN) continue;
        if (W.dist(x, y, SHRINE.x, SHRINE.y) < 2.5) continue;
        let s = G.rng() * 2;
        for (const v of G.villages) s += Math.max(0, 3 - W.dist(x, y, (v.x + SHRINE.x) / 2, (v.y + SHRINE.y) / 2));
        cand.push({ x, y, s });
    }
    cand.sort((a, b) => b.s - a.s);
    for (const c of cand) {
        if (C.rifts.length >= ENDGAME.rifts) break;
        if (C.rifts.some((r) => W.dist(r.x, r.y, c.x, c.y) < 3)) continue;
        C.rifts.push({ x: c.x, y: c.y });
    }
    const path = W.findPath(G, best.x, best.y, SHRINE.x, SHRINE.y);
    C.lord = { x: best.x, y: best.y, path, pi: 0, per: Math.max(1, Math.ceil((path.length - 2) / ENDGAME.lordDays)) };
    G.events.push({ type: 'rifts', fortress: best, rifts: C.rifts.slice() });
    G.events.push({ type: 'say', who: 'narrator-rifts' });
}

function lordAdvance(G) {
    const L = G.chaos.lord;
    if (!L || G.chaos.siege) return;
    L.pi = Math.min(L.path.length - 2, L.pi + L.per);
    [L.x, L.y] = L.path[Math.max(0, L.pi)];
    G.events.push({ type: 'lordMove', x: L.x, y: L.y });
    if (L.pi >= L.path.length - 2) {
        G.chaos.siege = true;
        G.events.push({ type: 'siege' });
        G.events.push({ type: 'say', who: 'narrator-march' });
    }
}

// ------------------------------------------------------------------ phase 2: morning petitions
function genPetitions(G) {
    const P = [];
    const add = (p) => P.push({ pid: G.nextPid++, ...p });
    const rng = G.rng;
    if (G.chaos.siege) add({ kind: 'siege', who: 'lord' });

    // a raid on an unwarded village
    const open = G.villages.filter((v) => v.ward <= 0);
    if (!G.chaos.siege && G.day >= 3 && open.length && rng() < (G.chaos.awake ? 0.5 : 0.35)) {
        const v = rng.pick(open);
        const b = W.biomeAt(G, v.x, v.y) === BIOME.FOREST ? 'forest' : 'plains';
        const table = G.chaos.awake ? ROAMERS.chaos : ROAMERS[b];
        const n = G.day >= 7 ? 3 : 2;
        const foes = [];
        for (let k = 0; k < n; k++) foes.push(rng.pick(table));
        add({ kind: 'raid', vid: v.id, foes, bg: G.chaos.awake ? 'chaos' : b, who: 'guard' });
    }

    // a magical creature with a sacred quest
    if (G.day >= 2 && G.quests.open.length < 2) {
        const c = CREATURE_ORDER.find((id) => !G.visited.includes(id) && W.counts(G)[CREATURES[id].needs] > 0);
        if (c) add({ kind: 'creature', id: c, who: c });
    }

    // a wandering hero asks to join
    if (G.party.length < CLASS_ORDER.length) {
        const cls = CLASS_ORDER.find((c) => !G.party.some((h) => h.cls === c));
        add({ kind: 'recruit', cls, cost: RECRUIT_COST[G.party.length], who: cls });
    }

    // a hero asks for a blessing
    if (G.party.length && G.day >= 2 && (G.day % 2 === 0 || rng() < 0.4)) {
        const hi = rng.int(0, G.party.length - 1);
        const left = Object.keys(BOONS).filter((b) => !G.party[hi].boons.includes(b));
        if (left.length) { const b = rng.pick(left); add({ kind: 'boon', hero: hi, id: b, cost: BOONS[b].cost, who: G.party[hi].cls }); }
    }

    // villagers' pleas
    const pool = ['rain', 'crops', 'healing'];
    if (G.day >= 3) pool.push('ward');
    const cap = villageCap(G);
    if (G.villages.length < 6 && G.villages.some((v) => v.pop >= cap * 0.75) && W.bestVillageSpot(G)) pool.push('settle', 'settle');
    const nPleas = G.day <= 1 ? 1 : 2;
    const used = new Set();
    for (let k = 0; k < nPleas && G.villages.length; k++) {
        const opts = pool.filter((p) => !used.has(p));
        if (!opts.length) break;
        const id = rng.pick(opts);
        used.add(id);
        let v = rng.pick(G.villages);
        if (id === 'settle') v = G.villages.reduce((a, b) => (b.pop > a.pop ? b : a));
        if (id === 'ward') v = G.villages.find((x) => x.ward <= 0) || v;
        add({ kind: 'plea', id, vid: v.id, cost: PLEAS[id].cost, who: PLEAS[id].who });
    }
    G.petitions = P;
    G.events.push({ type: 'petitions', n: P.length });
}

const village = (G, id) => G.villages.find((v) => v.id === id);

function morningAct(G, cmd) {
    if (G.placing) {
        if (cmd.type === 'place') {
            if (!W.canSettle(G, cmd.x, cmd.y)) return false;
            const from = village(G, G.placing.from);
            const settlers = Math.min(10, Math.max(4, Math.floor((from?.pop || 10) * 0.3)));
            if (from) from.pop -= settlers;
            addVillage(G, cmd.x, cmd.y, settlers + 4);
            G.placing = null;
            return true;
        }
        if (cmd.type === 'cancelPlace') {
            G.faith += G.placing.refund;
            G.placing = null;
            G.events.push({ type: 'cancelPlace' });
            return true;
        }
        return false;
    }
    if (cmd.type === 'grant') return grant(G, cmd.pid);
    if (cmd.type === 'decline') return decline(G, cmd.pid);
    if (cmd.type === 'dispatch') {
        const q = cmd.quest;
        if (!G.quests.open.includes(q) || !G.party.length) return false;
        const s = G.quests.sites[q];
        startMarch(G, s.x, s.y, { kind: 'quest', ref: q });
        return true;
    }
    if (cmd.type === 'assault') {
        const L = G.chaos.lord;
        if (!L || !G.party.length || G.chaos.siege) return false;
        startMarch(G, L.x, L.y, { kind: 'lord' });
        return true;
    }
    if (cmd.type === 'night') {
        if (G.chaos.siege) return false;
        for (const p of G.petitions.slice()) if (p.kind === 'raid' || (p.kind === 'plea' && PLEAS[p.id].decline)) decline(G, p.pid);
        startNight(G);
        return true;
    }
    return false;
}

function grant(G, pid) {
    const p = G.petitions.find((x) => x.pid === pid);
    if (!p) return false;
    if (p.kind === 'raid') {
        if (!G.party.length) return false;
        const v = village(G, p.vid);
        removePetition(G, pid);
        startMarch(G, v.x, v.y, { kind: 'raid', ref: v.id, foes: p.foes, bg: p.bg });
        return true;
    }
    if (p.kind === 'siege') {
        if (!G.party.length) return false;
        removePetition(G, pid);
        startBattle(G, 'lord', ['lord1'], 'shrine', 'siege');
        return true;
    }
    if (p.kind === 'creature') {
        const q = CREATURES[p.id].quest;
        G.visited.push(p.id);
        G.quests.open.push(q);
        G.quests.sites[q] = W.questSite(G, QUESTS[q].biome);
        removePetition(G, pid);
        G.events.push({ type: 'quest', id: q, creature: p.id, site: G.quests.sites[q] });
        return true;
    }
    if (!spendFaith(G, p.cost)) return false;
    removePetition(G, pid);
    if (p.kind === 'recruit') {
        const lv = G.party.length ? Math.max(1, Math.round(G.party.reduce((a, h) => a + h.lv, 0) / G.party.length) - 1) : 1;
        G.party.push(newHero(p.cls, lv));
        G.events.push({ type: 'recruit', cls: p.cls, lv });
        G.events.push({ type: 'say', who: `${p.cls}-join` });
        return true;
    }
    if (p.kind === 'boon') {
        const h = G.party[p.hero], B = BOONS[p.id];
        for (const k of ['hp', 'mp', 'atk', 'def', 'mag', 'spd']) if (B[k]) h.base[k] += B[k];
        h.boons.push(p.id);
        const s = stats(G, h);
        h.hp = s.hp; h.mp = s.mp;
        G.events.push({ type: 'boon', hero: p.hero, id: p.id });
        return true;
    }
    // a villager's plea
    const v = village(G, p.vid);
    const g = PLEAS[p.id].grant;
    if (g.pop) v.pop = Math.min(villageCap(G) + 10, v.pop + g.pop);
    if (g.fervor) v.fervor = true;
    if (g.growth) v.crops = g.growth;
    if (g.ward) v.ward = g.ward;
    G.stats.granted = (G.stats.granted || 0) + 1;
    G.events.push({ type: 'grant', id: p.id, vid: v.id, x: v.x, y: v.y });
    if (g.settle) {
        G.placing = { from: v.id, refund: p.cost };
        G.events.push({ type: 'placing' });
    }
    return true;
}

function decline(G, pid) {
    const p = G.petitions.find((x) => x.pid === pid);
    if (!p || p.kind === 'siege') return false;
    removePetition(G, pid);
    if (p.kind === 'raid') {
        const v = village(G, p.vid);
        const lost = Math.ceil(v.pop * 0.3);
        v.pop -= lost;
        G.events.push({ type: 'endure', vid: v.id, x: v.x, y: v.y, lost });
    } else if (p.kind === 'plea' && PLEAS[p.id].decline) {
        const v = village(G, p.vid);
        const lost = Math.ceil(v.pop * PLEAS[p.id].decline.popFrac);
        v.pop -= lost;
        G.events.push({ type: 'suffer', vid: v.id, x: v.x, y: v.y, lost });
    } else G.events.push({ type: 'decline', kind: p.kind });
    return true;
}
const removePetition = (G, pid) => { G.petitions = G.petitions.filter((x) => x.pid !== pid); };

// ------------------------------------------------------------------ marching and fighting
function startMarch(G, tx, ty, goal) {
    const path = W.findPath(G, SHRINE.x, SHRINE.y, tx, ty);
    G.march = { path, i: 0, f: 0, goal };
    G.phase = 'march';
    G.events.push({ type: 'march', kind: goal.kind, to: { x: tx, y: ty } });
    if (path.length <= 1) arrive(G);
}

function arrive(G) {
    const goal = G.march.goal;
    const [x, y] = G.march.path[G.march.path.length - 1];
    G.march.i = G.march.path.length - 1;
    G.events.push({ type: 'arrive', kind: goal.kind });
    if (goal.kind === 'quest') {
        const Q = QUESTS[goal.ref];
        startBattle(G, 'quest', [...Q.escort.slice(0, 1), Q.boss, ...Q.escort.slice(1)], BIOME_KEYS[Q.biome], goal.ref);
    } else if (goal.kind === 'raid') {
        startBattle(G, 'raid', goal.foes, goal.bg, goal.ref);
    } else {
        const b = W.biomeAt(G, x, y);
        startBattle(G, 'lord', ['lord1'], b === BIOME.OBSIDIAN ? 'chaos' : 'chaos', 'assault');
    }
}

function battleAct(G, cmd) {
    const B = G.battle;
    if (cmd.type === 'battle') return command(G, cmd);
    if (cmd.type !== 'continue' || !B || !B.result) return false;
    const won = B.result === 'win';
    G.battle = null;
    G.march = null;
    if (B.kind === 'quest' && won) {
        G.quests.open = G.quests.open.filter((q) => q !== B.ref);
        G.quests.done.push(B.ref);
        G.events.push({ type: 'questDone', id: B.ref });
    }
    if (B.kind === 'raid' && !won) {
        const v = village(G, B.ref);
        if (v) {
            const lost = Math.ceil(v.pop * 0.3);
            v.pop -= lost;
            G.events.push({ type: 'endure', vid: v.id, x: v.x, y: v.y, lost });
        }
    }
    if (B.kind === 'lord') {
        if (won) {
            G.phase = 'victory';
            G.result = 'victory';
            G.chaos.rifts = [];
            G.chaos.lord = null;
            G.events.push({ type: 'victory', day: G.day });
            G.events.push({ type: 'say', who: 'narrator-victory' });
            return true;
        }
        if (B.ref === 'siege') {
            G.phase = 'over';
            G.result = 'over';
            G.events.push({ type: 'gameover', day: G.day });
            G.events.push({ type: 'say', who: 'narrator-defeat' });
            return true;
        }
    }
    G.phase = 'morning';
    G.events.push({ type: 'return', won });
    // a lost siege fight is the end; any other fight leaves the morning open
    if (G.chaos.siege && !G.petitions.some((p) => p.kind === 'siege')) G.petitions.unshift({ pid: G.nextPid++, kind: 'siege', who: 'lord' });
    return true;
}

// ------------------------------------------------------------------ saving
export function serialize(G) {
    const { rng, events, ...rest } = G;
    return JSON.parse(JSON.stringify({ ...rest, rngState: rng.state() }));
}

export function deserialize(d) {
    if (!d || d.v !== 1) throw new Error('unknown save version');
    const { rngState, ...rest } = d;
    const G = { ...JSON.parse(JSON.stringify(rest)), rng: makeRng(0), events: [] };
    G.rng.setState(rngState);
    return G;
}

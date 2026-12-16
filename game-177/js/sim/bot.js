// WYRM ROM — an auto-player. It plays through act() like a person would, so the tests, the balance table and the
// debug fast-forward all exercise the real rules. Pure, like the rest of js/sim.
//
// skill (0..1) is how often it makes the sensible choice (heal when low, breathe at a boss, feed a hungry dragon).

import { act, step, dragon, maxHp, hwCost, gateReason, buildReason, mergeReason } from './game.js';
import { DRAGON } from '../config.js';
import { REGIONS, SPELLS, BUILDINGS } from './data.js';
import { foeAt, itemAt, stepToward, distances, DX, DY } from './dungeon.js';

// the order the bot saves up for hardware; gates come first
const HW_PLAN = [['ram', 1], ['cpu', 1], ['cpu', 2], ['ram', 2], ['drive', 1], ['gfx', 1], ['cpu', 3], ['disk', 1], ['ram', 3], ['disk', 2], ['disk', 3]];
const BUILD_PLAN = ['hut', 'mill', 'well', 'library', 'tower', 'market', 'castle'];

export function makeBot({ skill = 1, seed = 7 } = {}) {
    return { skill, r: seed >>> 0, crashStreak: {}, floorTurns: 0, floorKey: '' };
}

/** The bot's own dice: a tiny LCG kept in the bot, so it never touches the game's rng. */
const roll = (bot) => { bot.r = (Math.imul(bot.r, 1103515245) + 12345) >>> 0; return bot.r / 4294967296; };
const sensible = (bot) => roll(bot) < bot.skill;

// ======================================================================= the desktop
/** The next desktop command, or null when there is nothing left to do but go adventuring. */
export function desktopCommand(G, bot) {
    const d = dragon(G);
    if (d.petCd <= 0 && d.mood < 90) return { t: 'pet' };
    if (d.hunger < 70) {
        const els = Object.keys(G.frags).filter((e) => G.frags[e] > 0);
        if (els.length) {
            // keep the dragon on one element (the one it eats most) unless that runs out
            els.sort((a, b) => (d.diet[b] || 0) - (d.diet[a] || 0) || G.frags[b] - G.frags[a]);
            return { t: 'feed', el: els[0] };
        }
        if (G.files.length && d.hunger < 50) return { t: 'snack', name: G.files[0] };
    }
    for (let i = 0; i < G.eggs.length; i++) if (G.eggs[i].warmth >= 100 && G.dragons.length < 6) {
        const c = { t: 'hatchNow', i };
        return c;
    }
    // the strongest dragon goes into the dungeons
    let best = G.active;
    G.dragons.forEach((x, i) => { if (x.level > G.dragons[best].level) best = i; });
    if (best !== G.active) return { t: 'pick', i: best };

    const next = HW_PLAN.find(([k, lv]) => G.hw[k] < lv);
    if (next) {
        const cost = hwCost(G, next[0]);
        if (cost !== null && G.bytes >= cost) return { t: 'buy', hw: next[0] };
    }
    // build with what is left over beyond the next hardware target (or freely once the gates are open)
    const reserve = next && (next[0] !== 'disk' || G.buildings.length >= 4) ? hwCost(G, next[0]) || 0 : 0;
    const gatesDone = G.hw.cpu >= 2 && G.hw.ram >= 1;
    for (const b of BUILD_PLAN) {
        if (!buildReason(G, b) && (G.bytes - BUILDINGS[b].cost >= (gatesDone ? reserve * 0.5 : reserve))) return { t: 'build', type: b };
    }
    // breed the two strongest grown dragons when there is room
    if (G.apps.merge && G.dragons.length >= 2) {
        const idx = G.dragons.map((x, i) => i).sort((a, b) => G.dragons[b].level - G.dragons[a].level);
        if (!mergeReason(G, idx[0], idx[1]) && G.bytes > 400) return { t: 'merge', a: idx[0], b: idx[1] };
    }
    if (next && sensible(bot) && G.files.length > 7) return { t: 'trash', name: G.files[0] };
    return null;
}

/** Where to go next: the first open region whose boss still stands, else the deepest open one. */
export function pickRegion(G, bot) {
    let target = -1;
    for (let ri = 0; ri < REGIONS.length; ri++) {
        if (gateReason(G, ri)) break;
        target = ri;
        if (!G.regions[ri].beaten) break;
    }
    // after crashing in a region again and again, go back a folder and grow stronger
    if (target > 0 && (bot.crashStreak[target] || 0) >= 2) { bot.crashStreak[target] = 0; target--; }
    return target;
}

// ======================================================================= the dungeon
function face(D, k) { return k === D.dir ? null : { t: 'face', dir: k }; }

function moveCmd(D, k) {
    if (k === D.dir) return { t: 'fwd' };
    if (k === (D.dir + 2) % 4) return { t: 'back' };
    if (k === (D.dir + 1) % 4) return { t: 'right' };
    return { t: 'left' };
}

/** The next dungeon command. */
export function dungeonCommand(G, bot) {
    const D = G.D, u = G.user, d = dragon(G);
    const key = G.run.seed + ':' + D.floor;
    if (bot.floorKey !== key) { bot.floorKey = key; bot.floorTurns = 0; }
    bot.floorTurns++;
    const hpFrac = u.hp / maxHp(G);
    const adj = [0, 1, 2, 3].map((k) => foeAt(D, D.x + DX[k], D.y + DY[k]));
    const near = adj.filter(Boolean);
    const breathCost = d.el === 'void' || d.el2 === 'void' ? DRAGON.voidCost : DRAGON.breathCost;
    const canBreathe = d.energy >= breathCost && d.hunger >= 5;

    if (hpFrac < 0.4 && sensible(bot)) {
        if (G.spells.heal && u.mp >= SPELLS.heal.mp) return { t: 'cast', spell: 'heal' };
        if (near.length && G.spells.ward && !u.ward && u.mp >= SPELLS.ward.mp) return { t: 'cast', spell: 'ward' };
    }
    if (hpFrac < 0.22 && sensible(bot)) {
        if (G.spells.undo && u.mp >= SPELLS.undo.mp) return { t: 'cast', spell: 'undo' };
        const it = itemAt(D, D.x, D.y);
        if (it && it.kind === 'up') return { t: 'leave' };
    }
    if (d.hunger < 25 && sensible(bot)) {
        const el = Object.keys(G.frags).find((e) => G.frags[e] > 0);
        if (el) return { t: 'feed', el };
    }
    if (near.length) {
        // fight the weakest neighbour, the boss last
        const f = near.sort((a, b) => (a.boss - b.boss) || a.hp - b.hp)[0];
        const k = adj.indexOf(f);
        const turn = face(D, k);
        if (turn) return turn;
        const strong = f.boss || f.hp > 10 + d.level * 2 || near.length > 1;
        if (canBreathe && strong && sensible(bot)) return { t: 'breath' };
        return { t: 'attack' };
    }
    // a foe in line ahead: breathe on a boss or a crowd, bolt a lone one
    for (let s = 2; s <= 3; s++) {
        const x = D.x + DX[D.dir] * s, y = D.y + DY[D.dir] * s;
        const f = foeAt(D, x, y);
        if (!f) continue;
        if (f.boss && canBreathe && sensible(bot)) return { t: 'breath' };
        break;
    }
    if (hpFrac < 0.3 && sensible(bot)) {
        // run for the ladder
        const up = D.items.find((it) => it.kind === 'up');
        if (up.x === D.x && up.y === D.y) return { t: 'leave' };
        const k = stepToward(D, D.x, D.y, up.x, up.y, (x, y) => !!foeAt(D, x, y));
        if (k >= 0) return moveCmd(D, k);
    }
    // pick a target: loot first, then foes, then the way down (or the boss)
    const dist = distances(D, D.x, D.y);
    const at = (o) => dist[o.x + o.y * D.n];
    const loot = D.items.filter((it) => it.kind !== 'up' && it.kind !== 'down' && it.kind !== 'exit' && at(it) > 0);
    const foes = D.foes.filter((f) => !f.boss && at(f) > 0);
    const boss = D.foes.find((f) => f.boss);
    const exit = D.items.find((it) => it.kind === 'down' || it.kind === 'exit');
    const nearest = (list) => list.reduce((b, o) => (!b || at(o) < at(b) ? o : b), null);
    let target = nearest(loot);
    if (!target && hpFrac > 0.5) target = nearest(foes);
    if (!target || bot.floorTurns > 400) {
        if (boss) {
            if (hpFrac < 0.75 && G.spells.heal && u.mp >= SPELLS.heal.mp) return { t: 'cast', spell: 'heal' };
            target = boss;
        } else target = exit || nearest(foes);
    }
    if (!target) return { t: 'wait' };
    const k = stepToward(D, D.x, D.y, target.x, target.y);
    if (k < 0) return { t: 'wait' };
    return moveCmd(D, k);
}

// ======================================================================= whole-game driver
/**
 * Play until the ending (or maxRuns dungeon trips). Between trips the desktop gets `rest` seconds of real time so the
 * dragon's needs and the eggs move. Returns a log of the trips. Used by dev/simtest.mjs and the debug fast-forward.
 */
export function botPlay(G, bot, { maxRuns = 200, rest = 60, maxTurns = 4000, onRun = null } = {}) {
    const log = [];
    for (let run = 0; run < maxRuns && !G.ended; run++) {
        for (let i = 0; i < 200; i++) { const c = desktopCommand(G, bot); if (!c || !act(G, c)) break; }
        for (let s = 0; s < rest; s += 1) step(G, 1);
        for (let i = 0; i < 200; i++) { const c = desktopCommand(G, bot); if (!c || !act(G, c)) break; }
        const ri = pickRegion(G, bot);
        if (ri < 0 || !act(G, { t: 'enter', ri })) break;
        let turns = 0;
        while (G.mode === 'dungeon' && turns < maxTurns) {
            const c = dungeonCommand(G, bot);
            if (!act(G, c)) {
                // a refused command (a wall, a tired dragon): fall back to a plain attack, then a wait
                if (!act(G, { t: 'attack' })) act(G, { t: 'wait' });
            }
            turns++;
        }
        if (G.mode === 'dungeon') act(G, { t: 'cast', spell: 'undo' });
        const crashed = G.events.some((e) => e.type === 'crash');
        const beaten = G.events.some((e) => e.type === 'bossDown');
        bot.crashStreak[ri] = crashed ? (bot.crashStreak[ri] || 0) + 1 : beaten ? 0 : bot.crashStreak[ri] || 0;
        const entry = { run, ri, crashed, beaten, turns, bytes: G.bytes, level: dragon(G).level, hw: { ...G.hw }, stuck: G.mode === 'dungeon' };
        log.push(entry);
        if (onRun) onRun(entry, G);
        if (G.mode === 'dungeon') { G.mode = 'desktop'; G.D = null; G.run = null; }   // a hung run: give up on it
        G.events.length = 0;
    }
    return log;
}

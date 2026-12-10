// Movesets. Every fighter gets six normals, a throw, five specials, a super and an ultimate, built from
// their archetype (which kinds of special they may pick), their element and their motif (the names).
//
// Frame data is in 60 Hz frames. A move is { startup, active, recovery } with its hitbox active from
// frame startup to startup+active-1. Boxes are [x0, y0, x1, y1] in front of the fighter (x forward,
// y up from the feet). Pure data: no DOM, no clock, no Math.random.

import { BY_KEY } from './fighters.js';

/** Archetype stats. walk/back/dash in px per frame, jump is the take-off speed, grav per frame². */
export const ARCH = {
    shoto: { label: 'All-rounder', hp: 1000, walk: 4.0, back: 3.2, jump: 20, grav: 1.05, dash: 10, pow: 1.0, def: 1.0, reach: 1.0, spd: 0, air: 0, w: 62 },
    rushdown: { label: 'Rushdown', hp: 960, walk: 4.6, back: 3.6, jump: 20, grav: 1.1, dash: 12, pow: 1.0, def: 1.02, reach: 0.95, spd: -1, air: 0, w: 62 },
    zoner: { label: 'Zoner', hp: 950, walk: 3.4, back: 3.3, jump: 19.5, grav: 1.0, dash: 9, pow: 0.96, def: 1.04, reach: 1.0, spd: 0, air: 0, w: 60 },
    grappler: { label: 'Grappler', hp: 1150, walk: 3.3, back: 2.8, jump: 18, grav: 1.15, dash: 8.5, pow: 1.12, def: 0.9, reach: 1.1, spd: 1, air: 0, w: 76 },
    heavy: { label: 'Heavy', hp: 1150, walk: 3.0, back: 2.6, jump: 18.5, grav: 1.15, dash: 8, pow: 1.12, def: 0.9, reach: 1.15, spd: 2, air: 0, w: 78 },
    speedster: { label: 'Speedster', hp: 930, walk: 5.2, back: 4.2, jump: 21, grav: 1.05, dash: 13, pow: 0.95, def: 1.04, reach: 0.95, spd: -1, air: 1, w: 58 },
    summoner: { label: 'Summoner', hp: 980, walk: 3.6, back: 3.2, jump: 19.5, grav: 1.0, dash: 9, pow: 0.96, def: 1.0, reach: 1.0, spd: 0, air: 0, w: 60 },
    beast: { label: 'Beast', hp: 1010, walk: 4.8, back: 3.8, jump: 22, grav: 1.1, dash: 12, pow: 1.0, def: 1.0, reach: 0.85, spd: -1, air: 1, w: 70 },
    boss: { label: 'Boss', hp: 1500, walk: 3.4, back: 3.4, jump: 20, grav: 1.05, dash: 11, pow: 1.05, def: 1.0, reach: 1.1, spd: 0, air: 1, w: 70 },
};

/** Which special kinds each slot may take, per archetype. N = S, F = forward+S, D = down+S, U = back+S, A = S in the air. */
const POOLS = {
    shoto: { N: ['fireball'], F: ['dashpunch', 'spinkick'], D: ['slide', 'overhead'], U: ['uprising'], A: ['divekick', 'airshot'], sup: ['super_beam', 'super_rush'] },
    rushdown: { N: ['flurry', 'dashpunch'], F: ['dashpunch', 'spinkick', 'armorcharge'], D: ['slide', 'overhead'], U: ['uprising', 'counter'], A: ['divekick', 'stomp'], sup: ['super_rush'] },
    zoner: { N: ['fireball', 'orb', 'multishot'], F: ['beam', 'lob', 'multishot'], D: ['trap', 'pillar', 'lob'], U: ['antiair_shot', 'uprising', 'teleport'], A: ['airshot', 'divekick'], sup: ['super_beam', 'super_barrage'] },
    grappler: { N: ['cmdgrab'], F: ['armorcharge', 'dashpunch'], D: ['slam', 'overhead'], U: ['uprising', 'counter'], A: ['stomp'], sup: ['super_grab'] },
    heavy: { N: ['armorcharge', 'orb', 'fireball'], F: ['slam', 'dashpunch', 'rollattack'], D: ['pillar', 'slam', 'overhead'], U: ['uprising', 'counter'], A: ['stomp', 'airshot'], sup: ['super_pillar', 'super_rush', 'super_beam'] },
    speedster: { N: ['flurry', 'multishot', 'fireball'], F: ['teleport', 'dashpunch', 'spinkick'], D: ['slide', 'overhead'], U: ['spinkick', 'uprising'], A: ['divekick', 'airshot'], sup: ['super_rush', 'super_barrage'] },
    summoner: { N: ['orb', 'lob', 'fireball'], F: ['pillar', 'beam', 'multishot'], D: ['trap', 'charge', 'pillar'], U: ['antiair_shot', 'counter', 'teleport'], A: ['airshot'], sup: ['super_barrage', 'super_pillar'] },
    beast: { N: ['pounce', 'flurry'], F: ['rollattack', 'dashpunch', 'pounce'], D: ['slide', 'slam'], U: ['uprising', 'spinkick'], A: ['divekick', 'stomp'], sup: ['super_rush', 'super_grab'] },
};

const NOUN = {
    fireball: ['Shot', 'Blast', 'Bolt'], lob: ['Lob', 'Toss', 'Mortar'], orb: ['Orb', 'Sphere', 'Halo'], multishot: ['Spread', 'Volley', 'Scatter'],
    beam: ['Beam', 'Ray', 'Lance'], pillar: ['Geyser', 'Pillar', 'Spire'], trap: ['Snare', 'Mine', 'Sigil Trap'], uprising: ['Rising', 'Uppercut', 'Ascent'],
    antiair_shot: ['Skyshot', 'Flak', 'Starburst'], dashpunch: ['Rush', 'Drive', 'Strike'], flurry: ['Flurry', 'Barrage', 'Hundred Hands'],
    spinkick: ['Cyclone', 'Whirl', 'Tornado'], slide: ['Slide', 'Skid', 'Sweep'], overhead: ['Breaker', 'Crash', 'Hammer'],
    cmdgrab: ['Suplex', 'Clutch', 'Driver'], armorcharge: ['Charge', 'Rampart', 'Bulldozer'], slam: ['Quake', 'Slam', 'Tremor'],
    pounce: ['Pounce', 'Leap', 'Ambush'], teleport: ['Blink', 'Warp', 'Phase'], counter: ['Riposte', 'Parry', 'Mirror'],
    divekick: ['Dive', 'Meteor Kick', 'Talon'], airshot: ['Rain', 'Hail', 'Downshot'], stomp: ['Stomp', 'Drop', 'Anvil'],
    rollattack: ['Roll', 'Rollout', 'Wheel'], charge: ['Focus', 'Overclock', 'Tempo'],
    super_beam: ['Requiem', 'Cannon', 'Supernova'], super_rush: ['Frenzy', 'Rampage', 'Storm'], super_grab: ['Finale', 'Crusher', 'Grand Slam'],
    super_pillar: ['Cataclysm', 'Eruption', 'Upheaval'], super_barrage: ['Downpour', 'Starfall', 'Meteor Rain'],
};
const EL_WORD = {
    fire: 'Blaze', ice: 'Frost', volt: 'Volt', wind: 'Gale', arcane: 'Arcane', nature: 'Thorn', shadow: 'Shade',
    tech: 'Servo', water: 'Tide', light: 'Radiant', earth: 'Stone', glitch: 'Null',
};

function h(n, i) { // stable small hash: the same fighter always gets the same picks
    let x = Math.imul(n * 7919 + i * 104729 + 17, 2654435761) >>> 0;
    x ^= x >>> 15; x = Math.imul(x, 2246822519) >>> 0; x ^= x >>> 13;
    return x >>> 0;
}
const pick = (arr, n, i) => arr[h(n, i) % arr.length];

// ---------------------------------------------------------------------------- move factories
// m(…) fills in the defaults every move needs.
function m(o) {
    return {
        startup: 5, active: 3, recovery: 10, dmg: 0, guard: 'mid', box: null, hits: 1, every: 0,
        hs: 16, bs: 11, push: 6, launch: 0, kd: 0, stop: 8, rank: 3, chip: 0, vx: null, vy: null,
        inv: null, armor: null, proj: null, spawn: null, lock: null, air: false, land: false, low: false, otg: false,
        juggle: 1, meter: 0, ...o,
        // hitstop runs a quarter shorter than the numbers below say: a hit lands and play goes on sooner
        stop: Math.max(2, Math.round((o.stop ?? 8) * 0.75)),
    };
}

/** Specials and supers come out sooner and recover sooner than their table entries. A move whose motion
 *  or armour is keyed to its frames (vx, vy, armour, a late hitbox) keeps its start-up so those still line up. */
function quicken(mv) {
    const keyed = mv.vx || mv.vy || mv.armor || mv.activeFrom;
    if (!keyed && mv.startup > 9) mv.startup = Math.max(8, Math.round(mv.startup * 0.78));
    else if (!keyed && mv.startup > 8) mv.startup = 8;
    mv.recovery = Math.round(mv.recovery * 0.85);
    return mv;
}

/** The six normals and the throw, scaled by archetype reach and speed. */
function normals(A) {
    const r = A.reach, s = A.spd;
    const bx = (b) => [b[0], b[1], Math.round(b[2] * r), b[3]];
    return {
        L5: m({ id: 'L5', name: 'Jab', rank: 1, startup: 4 + Math.max(0, s - 1), active: 3, recovery: 7 + s, dmg: 32, box: bx([20, 105, 100, 155]), hs: 14, bs: 10, push: 5, stop: 6 }),
        H5: m({ id: 'H5', name: 'Heavy', rank: 2, startup: 7 + s, active: 4, recovery: 14 + s, dmg: 72, box: bx([20, 85, 140, 160]), hs: 20, bs: 14, push: 8, stop: 10 }),
        L2: m({ id: 'L2', name: 'Low jab', rank: 1, startup: 4, active: 3, recovery: 9 + s, dmg: 28, box: bx([15, 0, 105, 44]), guard: 'low', hs: 13, bs: 9, push: 5, stop: 6, low: true }),
        H2: m({ id: 'H2', name: 'Sweep', rank: 2, startup: 8 + s, active: 4, recovery: 18 + s, dmg: 70, box: bx([10, 0, 150, 38]), guard: 'low', hs: 20, bs: 13, push: 7, launch: 5, kd: 1, stop: 10, low: true }),
        jL: m({ id: 'jL', name: 'Air jab', rank: 1, startup: 4, active: 7, recovery: 6, dmg: 35, box: bx([0, 0, 90, 110]), guard: 'high', hs: 14, bs: 9, push: 4, air: true, stop: 6 }),
        jH: m({ id: 'jH', name: 'Air heavy', rank: 2, startup: 7 + s, active: 6, recovery: 10, dmg: 70, box: bx([0, -30, 115, 90]), guard: 'high', hs: 19, bs: 13, push: 6, air: true, stop: 10, launch: 0 }),
        throw: m({ id: 'throw', name: 'Throw', rank: 1, startup: 3, active: 2, recovery: 20, dmg: 110, guard: 'throw', range: 100, kd: 2, stop: 4 }),
    };
}

/** A special of the given kind. el colours its effects and picks its sound. */
function special(kind, A) {
    switch (kind) {
        case 'fireball': return m({ startup: 13, active: 1, recovery: 30, proj: [{ x: 70, y: 120, vx: 9, vy: 0, w: 52, h: 46, dmg: 70, hs: 18, bs: 12, push: 6, life: 140, chip: 0.12 }] });
        case 'lob': return m({ startup: 16, active: 1, recovery: 28, proj: [{ x: 50, y: 150, vx: 6.5, vy: 13, grav: 0.55, w: 48, h: 48, dmg: 75, launch: 9, kd: 1, life: 160, chip: 0.12 }] });
        case 'orb': return m({ startup: 20, active: 1, recovery: 30, proj: [{ x: 70, y: 125, vx: 3.2, vy: 0, w: 74, h: 74, dmg: 30, hits: 3, every: 10, hs: 14, bs: 10, push: 2, life: 230, chip: 0.12, big: 1 }] });
        case 'multishot': return m({ startup: 14, active: 1, recovery: 30, proj: [0, 2.2, -1.4].map((vy) => ({ x: 60, y: 120, vx: 9, vy, w: 34, h: 30, dmg: 30, hs: 14, bs: 9, push: 3, life: 90, chip: 0.1, small: 1 })) });
        case 'beam': return m({ startup: 16, active: 20, recovery: 24, dmg: 20, hits: 5, every: 4, box: [40, 100, 520, 150], hs: 16, bs: 10, push: 2, chip: 0.15, beam: 1 });
        case 'pillar': return m({ startup: 18, active: 1, recovery: 26, spawn: 'pillar' });
        case 'trap': return m({ startup: 14, active: 1, recovery: 20, spawn: 'trap' });
        case 'uprising': return m({ startup: 4, active: 12, recovery: 26, dmg: 55, hits: 2, every: 6, box: [5, 40, 112, 235], vx: [[3, 3]], vy: [[3, 19]], inv: [1, 7], launch: 16, kd: 1, rise: 1, land: true, stop: 11, juggle: 2 });
        case 'antiair_shot': return m({ startup: 12, active: 1, recovery: 28, proj: [{ x: 50, y: 160, vx: 6, vy: 7, w: 46, h: 46, dmg: 70, launch: 12, kd: 1, life: 80, chip: 0.12 }] });
        case 'dashpunch': return m({ startup: 10, active: 8, recovery: 22, dmg: 95, box: [20, 85, 120, 160], vx: [[7, 14], [18, 3]], launch: 7, kd: 1, push: 10, stop: 12 });
        case 'flurry': return m({ startup: 7, active: 20, recovery: 18, dmg: 22, hits: 5, every: 4, box: [20, 70, 115, 160], hs: 16, bs: 9, push: 1, lastPush: 9, stop: 5 });
        case 'spinkick': return m({ startup: 9, active: 24, recovery: 16, dmg: 35, hits: 3, every: 8, box: [-55, 60, 110, 165], vx: [[8, 6]], vy: [[8, 5]], push: 4, lastLaunch: 8, kd: 1 });
        case 'slide': return m({ startup: 8, active: 14, recovery: 20, dmg: 80, guard: 'low', low: true, box: [20, 0, 125, 40], vx: [[7, 12], [21, 2]], kd: 1, launch: 4, slideBody: 1 });
        case 'overhead': return m({ startup: 15, active: 6, recovery: 18, dmg: 85, guard: 'high', box: [10, 60, 115, 175], vx: [[4, 5]], vy: [[4, 8.5]], launch: 10, kd: 1, stop: 12, land: true });
        case 'cmdgrab': return m({ startup: 6, active: 3, recovery: 30, dmg: 150, guard: 'throw', range: 112, kd: 2, stop: 4, grab: 1 });
        case 'armorcharge': return m({ startup: 14, active: 10, recovery: 24, dmg: 100, box: [20, 60, 125, 170], vx: [[10, 11], [24, 2]], armor: [4, 24], launch: 10, kd: 1, push: 12, stop: 13 });
        case 'slam': return m({ startup: 16, active: 6, recovery: 28, dmg: 80, guard: 'low', low: true, box: [-190, 0, 190, 34], launch: 12, kd: 1, otg: true, quake: 1, stop: 12 });
        case 'pounce': return m({ startup: 12, active: 30, recovery: 10, dmg: 90, guard: 'high', box: [0, 10, 105, 110], vx: [[10, 9]], vy: [[10, 15]], kd: 1, launch: 6, land: true, activeFrom: 20 });
        case 'teleport': return m({ startup: 10, active: 1, recovery: 14, inv: [1, 14], warp: 1 });
        case 'counter': return m({ startup: 3, active: 26, recovery: 20, counterMove: 1, dmg: 110, launch: 12, kd: 1, box: [10, 40, 130, 180] });
        case 'divekick': return m({ startup: 6, active: 60, recovery: 6, dmg: 70, guard: 'high', box: [0, -10, 95, 70], air: true, vx: [[6, 9]], vy: [[6, -14]], land: true, bounce: 1 });
        case 'airshot': return m({ startup: 10, active: 1, recovery: 20, air: true, proj: [{ x: 40, y: 60, vx: 7, vy: -6, w: 44, h: 40, dmg: 60, life: 80, chip: 0.1 }] });
        case 'stomp': return m({ startup: 8, active: 60, recovery: 10, dmg: 90, guard: 'high', box: [-50, -10, 50, 60], air: true, vx: [[8, 0]], vy: [[8, -18]], launch: 12, land: true, otg: true });
        case 'rollattack': return m({ startup: 10, active: 30, recovery: 16, dmg: 35, hits: 3, every: 10, box: [10, 0, 115, 110], vx: [[10, 10], [40, 2]], push: 3, lastLaunch: 8, kd: 1, ball: 1 });
        case 'charge': return m({ startup: 20, active: 1, recovery: 10, buff: 1 });
        // supers: rank 4, cost one bar
        case 'super_beam': return m({ rank: 4, startup: 10, active: 52, recovery: 30, dmg: 22, hits: 12, every: 4, box: [40, 55, 920, 175], inv: [1, 14], hs: 18, bs: 8, push: 2, lastLaunch: 12, kd: 2, chip: 0.2, beam: 2, stop: 6, juggle: 0 });
        case 'super_rush': return m({ rank: 4, startup: 8, active: 14, recovery: 30, dmg: 0, box: [20, 30, 130, 175], vx: [[7, 16], [22, 2]], inv: [1, 12], lock: { hits: 10, every: 5, dmg: 22, fin: 80 }, chip: 0.2, juggle: 0 });
        case 'super_grab': return m({ rank: 4, startup: 4, active: 3, recovery: 34, guard: 'throw', range: 150, inv: [1, 6], lock: { hits: 4, every: 14, dmg: 40, fin: 170 }, grab: 1 });
        case 'super_pillar': return m({ rank: 4, startup: 14, active: 1, recovery: 34, inv: [1, 16], spawn: 'pillars' });
        case 'super_barrage': return m({ rank: 4, startup: 12, active: 1, recovery: 34, inv: [1, 14], spawn: 'barrage' });
    }
    throw new Error('unknown move kind ' + kind);
}

/** The move a fighter drops in with when tagged in: a diving kick from above. */
const TAGIN = () => m({ id: 'tagin', name: 'Tag-in strike', rank: 3, startup: 1, active: 60, recovery: 8, dmg: 60, guard: 'high', box: [0, -10, 100, 90], air: true, land: true, vx: [[1, 8]], vy: [[1, -11]], kd: 0, launch: 7 });

const SLOT_DIR = { N: '', F: '→', D: '↓', U: '←', A: 'air ' };
const SLOT_ORDER = ['N', 'F', 'D', 'U', 'A'];

/** The full kit for a fighter key: stats, normals, specials by slot, super, ultimate, assist, tag-in. */
export function buildKit(key) {
    const F = BY_KEY[key];
    if (!F) throw new Error('unknown fighter ' + key);
    const A = { ...ARCH[F.arch] };
    const n = F.n || (F.boss === 2 ? 9001 : 9000);
    // a little personal variation, so two zoners never play the same
    if (!F.boss) {
        A.hp += ((h(n, 11) % 7) - 3) * 20;
        A.walk = +(A.walk * (0.94 + (h(n, 12) % 13) / 100)).toFixed(2);
        A.pow = +(A.pow * (0.97 + (h(n, 13) % 7) / 100)).toFixed(3);
        A.jump = +(A.jump * (0.97 + (h(n, 14) % 7) / 100)).toFixed(2);
    } else if (F.boss === 2) {
        Object.assign(A, { hp: 2600, walk: 2.8, back: 2.6, jump: 18, grav: 1.15, pow: 1.15, def: 0.85, reach: 1.25, spd: 1, air: 0, w: 96 });
    }
    const kit = { key, arch: F.arch, el: F.el, stats: A, normals: normals(A), sp: {}, list: [] };
    const pools = F.boss === 1
        ? { N: ['fireball'], F: ['teleport'], D: ['pillar'], U: ['uprising'], A: ['airshot'], sup: ['super_barrage'] }
        : F.boss === 2
            ? { N: ['orb'], F: ['armorcharge'], D: ['pillar'], U: ['uprising'], A: ['stomp'], sup: ['super_beam'] }
            : POOLS[F.arch];
    const used = new Set();
    SLOT_ORDER.forEach((slot, i) => {
        // avoid repeating a kind across slots when the pool allows
        const pool = pools[slot];
        let kind = pick(pool, n, i + 1);
        if (used.has(kind)) kind = pool.find((k) => !used.has(k)) || kind;
        used.add(kind);
        const mv = quicken(special(kind, A));
        const word = (i % 2 === 0) ? F.motif : EL_WORD[F.el];
        mv.id = slot; mv.kind = kind; mv.slot = slot;
        mv.name = `${word} ${pick(NOUN[kind], n, i + 20)}`;
        if (slot === 'A') { mv.air = true; if (!mv.vy && !mv.proj) mv.vy = [[mv.startup, 6]]; }
        kit.sp[slot] = mv;
    });
    const supKind = pick(pools.sup, n, 7);
    kit.sup = { ...quicken(special(supKind, A)), id: 'sup', kind: supKind, name: `${F.motif} ${pick(NOUN[supKind], n, 31)}`, meter: 100 };
    kit.ult = { ...quicken(special(supKind, A)), id: 'ult', kind: supKind, name: `${F.motif} Worldbreaker`, meter: 300, ult: true };
    // the ultimate: same shape, more of it
    const u = kit.ult;
    if (u.lock) u.lock = { ...u.lock, hits: u.lock.hits + 6, dmg: Math.round(u.lock.dmg * 1.25), fin: Math.round(u.lock.fin * 1.8) };
    if (u.hits > 1) { u.hits += 6; u.active += 24; u.dmg = Math.round(u.dmg * 1.3); }
    u.inv = [1, 20];
    kit.tagin = TAGIN();
    // the assist: the first special that does something on its own from behind the point fighter
    const bad = new Set(['cmdgrab', 'teleport', 'counter', 'charge', 'trap']);
    const as = ['N', 'F', 'D', 'U'].find((s) => !bad.has(kit.sp[s].kind)) || 'N';
    kit.assist = { ...kit.sp[as], id: 'assist', name: kit.sp[as].name, assist: true };
    for (const k of Object.keys(kit.normals)) kit.normals[k].kind = k;
    // the command list the pause sheet and the select screen show
    for (const s of SLOT_ORDER) kit.list.push({ input: `${SLOT_DIR[s]}S`, name: kit.sp[s].name, kind: kit.sp[s].kind });
    kit.list.push({ input: 'S+H (1 bar)', name: kit.sup.name, kind: supKind, sup: 1 });
    kit.list.push({ input: '↓ S+H (3 bars)', name: kit.ult.name, kind: supKind, sup: 3 });
    kit.combo = signatureCombo(kit);
    return kit;
}

/** A combo that works for this kit, shown in the command list and used by the bot. */
function signatureCombo(kit) {
    const s = kit.sp;
    const ender = ['dashpunch', 'flurry', 'rollattack', 'armorcharge', 'spinkick', 'beam', 'fireball', 'multishot', 'slam', 'pounce', 'orb', 'uprising']
        .map((k) => SLOT_ORDER.find((sl) => sl !== 'A' && s[sl].kind === k)).find(Boolean) || 'N';
    // a grab super can't follow a hit (a fighter in hitstun can't be grabbed), and a super whiffs past a foe the
    // ender knocked down or launched, so those strings end on the ender
    const e = s[ender];
    const floors = e.kd || e.launch || e.lastLaunch || (e.proj || []).some((p) => p.kd || p.launch);
    return kit.sup.grab || floors ? ['L2', 'L5', 'H5', ender] : ['L2', 'L5', 'H5', ender, 'sup'];
}

export const SLOTS = SLOT_ORDER;
export const SLOT_INPUT = SLOT_DIR;

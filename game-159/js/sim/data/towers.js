// The six towers. Damage, range and cooldown scale with level (0..2); `cost` is the build price and `up` the two upgrades.

export const TOWER_KINDS = ['blaster', 'rail', 'scatter', 'cryo', 'arc', 'mortar'];

export const TOWERS = {
    blaster: { name: 'Blaster', blurb: 'Fast single shots. Cheap and reliable.', color: '#26f6ff', cost: 40, up: [35, 70], dmg: 1, cd: 0.34, range: 9 },
    rail:    { name: 'Rail', blurb: 'A piercing beam through everything in line.', color: '#ffd23a', cost: 90, up: [70, 130], dmg: 3, cd: 1.15, range: 15 },
    scatter: { name: 'Scatter', blurb: 'Three targets at once, short range.', color: '#ff4fd8', cost: 70, up: [55, 100], dmg: 1, cd: 0.8, range: 6.5, multi: 3 },
    cryo:    { name: 'Cryo', blurb: 'Slows a whole centipede. A little damage too.', color: '#8fe8ff', cost: 60, up: [50, 90], dmg: 0.5, cd: 0.9, range: 7.5, slow: 0.5, slowFor: 2.2 },
    arc:     { name: 'Arc', blurb: 'Lightning that jumps from body to body.', color: '#b58cff', cost: 110, up: [80, 140], dmg: 1, cd: 1.0, range: 8.5, jumps: 3, jumpR: 3 },
    mortar:  { name: 'Mortar', blurb: 'Slow shells, big blast. Kills clumps.', color: '#ff8c3a', cost: 120, up: [90, 150], dmg: 2, cd: 2.2, range: 13, radius: 1.7, flight: 0.6 },
};

/** Stats of a tower of `kind` at level `lvl` (0..2), with the run's perks folded in. */
export function towerStats(kind, lvl, perks = {}) {
    const d = TOWERS[kind];
    const k = 1 + 0.4 * lvl;
    const dmgPerk = 1 + 0.15 * (perks.dmg || 0);
    return {
        dmg: d.dmg * k * dmgPerk,
        cd: d.cd / (1 + 0.12 * lvl),
        range: d.range * (1 + 0.08 * lvl) + (perks.range || 0),
        multi: (d.multi || 0) + (lvl >= 2 ? 1 : 0),
        jumps: (d.jumps || 0) + lvl,
        jumpR: d.jumpR || 0,
        radius: (d.radius || 0) * (1 + 0.12 * lvl),
        flight: d.flight || 0,
        slow: d.slow || 0,
        slowFor: (d.slowFor || 0) + 0.6 * lvl,
    };
}

export function buildCost(kind, perks = {}) { return Math.round(TOWERS[kind].cost * (1 - 0.15 * (perks.discount || 0))); }
export function upgradeCost(kind, lvl, perks = {}) { return lvl >= 2 ? Infinity : Math.round(TOWERS[kind].up[lvl] * (1 - 0.15 * (perks.discount || 0))); }
/** What a tower is worth in total gold put in. */
export function towerValue(kind, lvl, perks = {}) {
    let v = buildCost(kind, perks);
    for (let i = 0; i < lvl; i++) v += upgradeCost(kind, i, perks);
    return v;
}

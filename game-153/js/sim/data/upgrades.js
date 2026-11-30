// Everything you buy. Four layers, from the fastest to the slowest:
//   UPGRADES  — nanites, reset at every launch: the probe's core systems.
//   DRONES    — nanites, reset at every launch: recruitable minions (count and model level).
//   RESEARCH  — data, kept forever: timed projects that keep running while you are away.
//   LEGACY    — cores, kept forever: what every new seed inherits.
// A cost is base · growth^level (rounded up for cores and data).

// group 'tap' upgrades make every tap and click worth more; the rest are the probe's own systems.
export const UPGRADES = [
    { id: 't_power', group: 'tap', name: 'Harvest Pulse', icon: 9, base: 15, growth: 1.22, max: 1e9, desc: '+25% nanites from every tap.' },
    { id: 't_dmg', group: 'tap', name: 'Zap Coil', icon: 1, base: 25, growth: 1.24, max: 1e9, desc: '+25% tap damage.' },
    { id: 't_crit', group: 'tap', name: 'Lucky Strike', icon: 15, base: 60, growth: 1.25, max: 25, desc: '+2% chance a tap crits (4× nanites and damage).' },
    { id: 't_combo', group: 'tap', name: 'Combo Capacitor', icon: 35, base: 80, growth: 1.45, max: 10, desc: 'Combo holds 5 more taps (+15% top multiplier).' },
    { id: 't_auto', group: 'tap', name: 'Auto-Tapper', icon: 31, base: 500, growth: 1.6, max: 10, desc: 'Taps on its own: +0.5 taps a second (half value, quarter damage), even while you are away.' },
    { id: 'u_dmg', name: 'Spike Caliber', icon: 10, base: 6, growth: 1.11, max: 1e9, desc: '+25% probe damage; doubles every 25 levels.' },
    { id: 'u_rate', name: 'Fire Control', icon: 11, base: 25, growth: 1.19, max: 50, desc: '+4% fire rate.' },
    { id: 'u_hp', name: 'Integrity', icon: 12, base: 9, growth: 1.12, max: 1e9, desc: '+25% integrity; doubles every 25 levels.' },
    { id: 'u_regen', name: 'Repair Nanites', icon: 13, base: 15, growth: 1.14, max: 1e9, desc: '+20% repair rate.' },
    { id: 'u_range', name: 'Sensor Mast', icon: 14, base: 60, growth: 1.3, max: 20, desc: '+3% range.' },
    { id: 'u_crit', name: 'Targeting AI', icon: 15, base: 45, growth: 1.22, max: 30, desc: '+1% critical chance.' },
    { id: 'u_rig', name: 'Excavator', icon: 16, base: 40, growth: 1.15, max: 1e9, desc: 'Mines nanites on its own: +0.12 kills\' worth a second.' },
    { id: 'u_xp', name: 'Learning Core', icon: 17, base: 30, growth: 1.2, max: 1e9, desc: '+12% probe experience.' },
];

// Drones fight as a fraction of the probe's own damage and integrity, so they never fall behind; levels add to that.
export const DRONES = [
    { id: 'spark', name: 'Spark Drone', role: 'ranged', unlock: 1, dmg: 0.35, hp: 0.25, rate: 1.3, range: 6, spd: 4.5,
        buy: 40, buyGrowth: 4, lvl: 30, lvlGrowth: 1.16, desc: 'A quick little gun drone.' },
    { id: 'bulwark', name: 'Bulwark Crawler', role: 'tank', unlock: 5, dmg: 0.25, hp: 1.4, rate: 0.8, range: 1.5, spd: 2.8,
        buy: 250, buyGrowth: 4, lvl: 120, lvlGrowth: 1.16, desc: 'Walks out to meet the wave and holds it.' },
    { id: 'mender', name: 'Mender', role: 'support', unlock: 12, dmg: 0.1, hp: 0.4, rate: 1, range: 6, spd: 3.5, heal: 0.015,
        buy: 2500, buyGrowth: 5, lvl: 900, lvlGrowth: 1.17, desc: 'Repairs the probe and every unit nearby.' },
    { id: 'harvester', name: 'Harvester', role: 'melee', unlock: 20, dmg: 0.2, hp: 0.5, rate: 1, range: 1.5, spd: 3.5, gather: 0.06,
        buy: 2e4, buyGrowth: 5, lvl: 6000, lvlGrowth: 1.17, desc: '+6% nanites from kills per harvester (more with levels).' },
];
export const DRONE_CAP = 2;

// Assimilated defenders: the boss's role sets its share of the probe's power. Planet of origin adds +25% each.
export const ROLES = {
    tank: { dmg: 0.45, hp: 3.2, rate: 0.85, range: 1.6, spd: 2.6 },
    melee: { dmg: 1.0, hp: 1.6, rate: 1.1, range: 1.6, spd: 3.6 },
    ranged: { dmg: 0.85, hp: 0.9, rate: 1.0, range: 7, spd: 3 },
    support: { dmg: 0.5, hp: 1.3, rate: 1.0, range: 6, spd: 2.8 },
};
// Signature moves, by name: cooldown (s) and what they do (js/sim/units.js).
export const SIGS = {
    slam: { cd: 9, name: 'Slam' }, cleave: { cd: 4, name: 'Cleave' }, pounce: { cd: 7, name: 'Pounce' },
    heal: { cd: 8, name: 'Mend' }, roar: { cd: 10, name: 'Bellow' }, poison: { cd: 6, name: 'Hex' },
    volley: { cd: 5, name: 'Volley' }, freeze: { cd: 6, name: 'Freeze' }, beam: { cd: 7, name: 'Beam' },
    mortar: { cd: 6, name: 'Mortar' }, hack: { cd: 12, name: 'Override' }, summon: { cd: 10, name: 'Fabricate' },
    swarm: { cd: 9, name: 'Grey Goo' },
};
// Each defender's own little tree: one point per level.
export const DEF_TREE = [
    { id: 'might', name: 'Might', max: 8, per: 0.2, desc: '+20% damage' },
    { id: 'guard', name: 'Guard', max: 8, per: 0.2, desc: '+20% health' },
    { id: 'haste', name: 'Haste', max: 5, per: 0.08, desc: '+8% speed and attack rate' },
    { id: 'sig', name: 'Signature', max: 8, per: 0.25, desc: '+25% signature power, 5% shorter cooldown' },
    { id: 'ascend', name: 'Ascension', max: 1, per: 1, need: 12, desc: 'Signature moves strike twice (needs level 12)' },
];

export const RESEARCH = [
    { id: 'r_offline', name: 'Compression Algorithms', icon: 18, max: 6, desc: '+8% offline efficiency.' },
    { id: 'r_cap', name: 'Cryo Sleep', icon: 19, max: 10, desc: '+1 hour of offline time.' },
    { id: 'r_drill', name: 'Deep Core Drill', icon: 16, max: 20, desc: '+15% nanites from every source.' },
    { id: 'r_boss', name: 'Xenobiology', icon: 20, max: 20, desc: '+15% damage to bosses.' },
    { id: 'r_data', name: 'Signal Decoding', icon: 21, max: 15, desc: '+15% data.' },
    { id: 'r_mesh', name: 'Neural Mesh', icon: 22, max: 15, desc: 'Defenders learn 15% faster.' },
    { id: 'r_seed', name: 'Seed Engineering', icon: 23, max: 15, desc: '+12% cores at launch.' },
    { id: 'r_comet', name: 'Comet Lure', icon: 24, max: 8, desc: 'Data comets come 10% more often.' },
];
export const RESEARCH_COST = { base: 4, growth: 1.55 };            // data
export const RESEARCH_TIME = { base: 90, growth: 1.65 };           // seconds

export const LEGACY = [
    { id: 'L_dmg', name: 'Ancestral Arsenal', icon: 10, base: 1, growth: 1.45, max: 1e9, desc: '+30% all damage.' },
    { id: 'L_nanite', name: 'Inherited Hoard', icon: 25, base: 1, growth: 1.45, max: 1e9, desc: '+30% nanites.' },
    { id: 'L_hp', name: 'Hardened Seed', icon: 12, base: 1, growth: 1.5, max: 1e9, desc: '+30% integrity.' },
    { id: 'L_sp', name: 'Memory Core', icon: 26, base: 2, growth: 1.6, max: 20, desc: '+2 skill points at every landing.' },
    { id: 'L_start', name: 'Orbital Insertion', icon: 27, base: 4, growth: 2.2, max: 5, desc: 'Land 5 waves further in (skips the early waves).' },
    { id: 'L_slot', name: 'Defender Uplink', icon: 28, base: 5, growth: 3, max: 3, desc: 'Deploy one more assimilated defender.' },
    { id: 'L_drone', name: 'Swarm Templates', icon: 29, base: 3, growth: 2.2, max: 4, desc: 'Build one more drone.' },
    { id: 'L_offline', name: 'Dream Engine', icon: 18, base: 3, growth: 2, max: 4, desc: '+10% offline efficiency.' },
    { id: 'L_labs', name: 'Parallel Labs', icon: 30, base: 6, growth: 3, max: 2, desc: 'Run one more research project at once.' },
    { id: 'L_autocast', name: 'Autonomic Protocols', icon: 31, base: 4, growth: 1, max: 1, desc: 'Abilities fire themselves when ready (toggle).' },
    { id: 'L_autobuy', name: 'Self-Assembly', icon: 31, base: 8, growth: 1, max: 1, desc: 'Buys core upgrades on its own (toggle).' },
    { id: 'L_xp', name: 'Deep Memory', icon: 17, base: 2, growth: 1.6, max: 1e9, desc: '+25% probe and defender experience.' },
];

// Achievements (the sim calls them protocols): milestones, each a lasting +2% damage and +2% nanites.
const R = ['I', 'II', 'III', 'IV', 'V', 'VI'];
const tier = (stat, vals, name, desc, icon) => vals.map((v, i) => ({ id: stat + i, name: `${name} ${R[i]}`, stat, v, icon, desc: desc(v) }));
const n = (v) => v.toLocaleString('en');
export const PROTOCOLS = [
    ...tier('clicks', [50, 500, 5000, 50000, 500000], 'Tapper', (v) => `Tap or click ${n(v)} times.`, 32),
    ...tier('maxCombo', [20, 40, 60], 'Combo Artist', (v) => `Build a tap combo of ${v}.`, 35),
    ...tier('tapDmg', [1e3, 1e6, 1e9, 1e12], 'Hands On', (v) => `Deal ${v.toExponential(0).replace('e+', 'e')} damage by tapping.`, 1),
    ...tier('walls', [1, 10, 50], 'Comeback', (v) => `Push past ${v} wall${v > 1 ? 's' : ''}: a wave that once broke the probe.`, 35),
    ...tier('kills', [100, 1000, 1e4, 1e5, 1e6], 'Exterminator', (v) => `Destroy ${n(v)} creatures.`, 0),
    ...tier('bestWave', [10, 25, 50, 75, 100, 150], 'Deep Landing', (v) => `Reach wave ${v} on any planet.`, 35),
    ...tier('bosses', [1, 5, 15, 40, 100], 'Giant Slayer', (v) => `Defeat ${n(v)} boss${v > 1 ? 'es' : ''}.`, 36),
    ...tier('assimilated', [1, 6, 12, 18], 'Assimilator', (v) => `Assimilate ${v} defender${v > 1 ? 's' : ''}.`, 28),
    ...tier('bestDef', [5, 10, 20], 'Veteran', (v) => `Raise a defender to level ${v}.`, 28),
    ...tier('takeovers', [1, 2, 3, 4, 5, 6], 'Takeover', (v) => `Take over ${v} world${v > 1 ? 's' : ''}.`, 39),
    ...tier('launches', [1, 6, 12], 'Seed Sower', (v) => `Launch ${v} baby probe${v > 1 ? 's' : ''}.`, 37),
    ...tier('buys', [25, 250, 2500], 'Collector', (v) => `Buy ${n(v)} upgrade levels.`, 10),
    ...tier('skillRanks', [10, 50, 150], 'Scholar', (v) => `Learn ${v} skill ranks.`, 5),
    ...tier('recruits', [1, 5, 20], 'Fabricator', (v) => `Build ${v} drone${v > 1 ? 's' : ''}.`, 29),
    ...tier('comets', [1, 10, 50], 'Comet Catcher', (v) => `Catch ${v} data comet${v > 1 ? 's' : ''}.`, 24),
    ...tier('casts', [10, 100, 1000], 'Commander', (v) => `Use abilities ${n(v)} times.`, 6),
    ...tier('research', [1, 10, 30], 'Scientist', (v) => `Finish ${v} research project${v > 1 ? 's' : ''}.`, 30),
    ...tier('awayS', [3600, 36000], 'Dreamer', (v) => `Spend ${v / 3600} hour${v > 3600 ? 's' : ''} away while the probe works.`, 19),
];

export const cost = (base, growth, lvl) => base * Math.pow(growth, lvl);
export const byId = (list) => Object.fromEntries(list.map((x) => [x.id, x]));
export const UPGRADE_BY_ID = byId(UPGRADES), DRONE_BY_ID = byId(DRONES), RESEARCH_BY_ID = byId(RESEARCH), LEGACY_BY_ID = byId(LEGACY);

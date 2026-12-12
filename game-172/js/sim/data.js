// Content tables: dice types, finishes, trays, global upgrades, combos, blessings and trophies.
// Pure data plus small cost formulas, shared by the sim, the UI and the tests. Every `art` line is the
// brief its painting was generated from (dev/art/prompts.json).

export const DICE = {
    d6:  { name: 'Hexa', sides: 6,  mul: 1,   cost: 12,    growth: 3.4, lore: 'The honest cube. Lands flat, pairs up often.' },
    d4:  { name: 'Fang', sides: 4,  mul: 2,   cost: 2000,   growth: 3.4, lore: 'A tooth from the dragon’s first moult. Only four faces, so it matches everything.' },
    d8:  { name: 'Octo', sides: 8,  mul: 55,  cost: 2e6,  growth: 3.4, lore: 'Two pyramids, base to base. Rolls long and lands high.' },
    d12: { name: 'Dodeca', sides: 12, mul: 2700, cost: 3e10, growth: 3.4, lore: 'Twelve pentagons, a dozen chances. Matches rarely, pays a lot.' },
    d20: { name: 'Icosa', sides: 20, mul: 1.2e5, cost: 1e14,  growth: 3.4, lore: 'The wyrm’s own die. Twenty faces of pure gold potential.' },
};
export const DICE_UNLOCK = { d6: 0, d4: 1, d8: 2, d12: 4, d20: 5 };   // the tray index that shows them in the shop

export const MAX_LVL = { val: 50, spd: 10, luck: 10 };
export const dieCost = (type, owned) => Math.ceil(DICE[type].cost * Math.pow(DICE[type].growth, owned));
export const valCost = (type, lvl) => Math.ceil(DICE[type].cost * 2 * Math.pow(1.5, lvl));
export const spdCost = (type, lvl) => Math.ceil(DICE[type].cost * 6 * Math.pow(3.2, lvl));
export const luckCost = (type, lvl) => Math.ceil(DICE[type].cost * 10 * Math.pow(3.4, lvl));
/** Value multiplier of a die type: +1 per level, ×51 at the cap. A new type at level 0 is about as good as the last one maxed. */
export const valMult = (lvl) => 1 + lvl;
export const luckChance = (lvl) => Math.min(0.6, lvl * 0.06);
export const speedFactor = (lvl) => 1 + 0.18 * lvl;

// Airbrushed finishes. Each one owned adds 3% to all gold, and any die type can wear any finish owned.
export const SKINS = [
    { id: 'chrome',  name: 'Mirror Chrome',  cost: 0,     base: '#d9dde6', ink: '#14161c', metal: 1.0, rough: 0.12, glow: '#000000' },
    { id: 'candy',   name: 'Candy Apple',    cost: 400,   base: '#d4102a', ink: '#fff4d6', metal: 0.6, rough: 0.2,  glow: '#000000', fade: '#ff7a3d' },
    { id: 'cobalt',  name: 'Cobalt Flake',   cost: 3e3,   base: '#1f4fd6', ink: '#f2f6ff', metal: 0.7, rough: 0.25, glow: '#000000', fade: '#38d6ff' },
    { id: 'toxic',   name: 'Toxic Glow',     cost: 2e4,   base: '#3cff6a', ink: '#082110', metal: 0.2, rough: 0.35, glow: '#1a8a32', fade: '#e5ff3d' },
    { id: 'sunset',  name: 'Sunset Fade',    cost: 1.5e5, base: '#ff8a1f', ink: '#2a0d3a', metal: 0.4, rough: 0.25, glow: '#000000', fade: '#d6248f' },
    { id: 'violet',  name: 'Ultraviolet',    cost: 1e6,   base: '#7b2cff', ink: '#ffe9ff', metal: 0.5, rough: 0.2,  glow: '#3a0f88', fade: '#ff4fd8' },
    { id: 'pearl',   name: 'Dragon Pearl',   cost: 8e6,   base: '#f5eee6', ink: '#5a2a6e', metal: 0.3, rough: 0.15, glow: '#000000', fade: '#b8e8ff' },
    { id: 'obsidian',name: 'Obsidian Flame', cost: 7e7,   base: '#14101a', ink: '#ffb23d', metal: 0.6, rough: 0.18, glow: '#5a1800', fade: '#ff3d00' },
    { id: 'gold',    name: 'Hoard Gold',     cost: 8e8,   base: '#f2c14e', ink: '#3a1d00', metal: 1.0, rough: 0.18, glow: '#000000', fade: '#fff2a8' },
    { id: 'holo',    name: 'Holo Rainbow',   cost: 1e10,  base: '#9ff3ff', ink: '#1b0f3a', metal: 0.25, rough: 0.12,  glow: '#0a3a4a', fade: '#ff9ff3', rainbow: true },
];
export const SKIN = Object.fromEntries(SKINS.map((s) => [s.id, s]));

// Features: bumper (a post that kicks and adds pips), well (a hole: the die makes a wish and pays its best face
// times the well's mult), zone (a rune on the felt: a die that comes to rest on it is multiplied), portal (warps a
// die to its twin and stars it).
const bumper = (x, z, r, pips, kick = 7, h = 1.4) => ({ kind: 'bumper', x, z, r, h, pips, kick });
const well = (x, z, r, mult, pull = 5) => ({ kind: 'well', x, z, r, mult, pull });
const zone = (x, z, r, mult, look) => ({ kind: 'zone', x, z, r, mult, look });
const portal = (x, z, r, tx, tz, mult) => ({ kind: 'portal', x, z, r, tx, tz, mult });

export const TRAYS = [
    { id: 'velvet', name: 'Velvet Hoard', cost: 0, mult: 1, gravity: 1, feats: [],
      blurb: 'Plush crimson velvet in a chrome rim. Where every hoard begins.',
      art: 'a dice tray of deep crimson crushed velvet inside a polished chrome rim, in a cosy treasure vault lit by candles, gold coins in the shadows' },
    { id: 'arcade', name: 'Neon Pinball', cost: 5e4, mult: 2, gravity: 1,
      feats: [bumper(-3.2, 0.6, 0.62, 2), bumper(3.2, -0.6, 0.62, 2), bumper(0, -1.9, 0.55, 2), bumper(0, 2.0, 0.55, 2)],
      blurb: 'Chrome pop bumpers kick your dice. Every hit adds pips to that die.',
      art: 'a midnight arcade of glowing pinball machines, hot pink and electric cyan neon tubes, chrome pop bumpers, a starry synthwave sky through the windows' },
    { id: 'grove', name: 'Wishing Well Grove', cost: 6e7, mult: 4, gravity: 1,
      feats: [well(-2.65, -1.35, 0.95, 3), well(2.9, 1.3, 0.95, 3), bumper(0, 0, 0.5, 3)],
      blurb: 'Two wishing wells pull at passing dice. A die that falls in pays its best face, three times over, but leaves the hand.',
      art: 'an enchanted moonlit grove with two old stone wishing wells glowing turquoise, giant glowing mushrooms, fireflies, ancient twisted trees' },
    { id: 'forge', name: 'Ember Forge', cost: 1e10, mult: 8, gravity: 1,
      feats: [zone(-3.4, 1.4, 1.5, 5, 'ember'), zone(3.4, -1.4, 1.5, 5, 'ember'), bumper(0, 0, 0.75, 5, 6, 1.2)],
      blurb: 'Rest on a glowing ember rune for five times the value. The anvil in the middle hits hard.',
      art: 'a volcanic dwarven forge, rivers of molten lava, an enormous anvil, showers of sparks, glowing orange rune circles carved into black basalt' },
    { id: 'cavern', name: 'Crystal Cavern', cost: 6e10, mult: 16, gravity: 1,
      feats: [bumper(-4, -2, 0.45, 8), bumper(4, 2, 0.45, 8), bumper(-4, 2, 0.45, 8), bumper(4, -2, 0.45, 8), bumper(0, 0, 0.45, 8),
              zone(-2, 0, 1.0, 5, 'gem'), zone(2, 0, 1.0, 5, 'gem')],
      blurb: 'Five singing crystals ring for pips; two gem circles pay five times.',
      art: 'a vast underground cavern of giant glowing amethyst and aquamarine crystals, prismatic light beams, an underground lake reflecting the crystals' },
    { id: 'void', name: 'Starfall Void', cost: 1e15, mult: 32, gravity: 0.55,
      feats: [portal(-4.2, -2.2, 0.75, 4.2, 2.2, 1.5), portal(4.2, -2.2, 0.75, -4.2, 2.2, 1.5),
              well(1.65, 0.15, 0.9, 8, 7), bumper(-2.2, 1.6, 0.45, 12), bumper(2.2, -1.6, 0.45, 12)],
      blurb: 'Low gravity. Portals star a die (×1.5 per warp); the black hole pays eight times its best face.',
      art: 'deep outer space, a swirling purple and teal nebula, a glowing black hole with an accretion disc, ringed planets, shooting stars' },
    { id: 'lair', name: 'Chrome Dragon’s Lair', cost: 1e19, mult: 64, gravity: 1,
      feats: [bumper(-3.8, -1.8, 0.6, 20), bumper(3.8, -1.8, 0.6, 20), bumper(0, 2.2, 0.6, 20),
              zone(-3.6, 1.6, 1.2, 6, 'ember'), zone(3.6, 1.6, 1.2, 6, 'gem'), well(0, -0.6, 1.0, 12, 6)],
      blurb: 'The dragon’s own bed of gold: everything at once, and his maw pays twelve times.',
      art: 'the lair of a colossal chrome dragon, mountains of gold coins and jewels, a cathedral-sized cave, chrome scales gleaming, shafts of golden light' },
];
export const TRAY = Object.fromEntries(TRAYS.map((t) => [t.id, t]));
export const enchantCost = (tray, lvl) => Math.ceil(Math.max(300, tray.cost * 0.6) * Math.pow(3, lvl));
export const MAX_ENCHANT = 10;
/** A feature's strength at an enchant level: pips and the bonus part of multipliers grow 40% a level. */
export const enchantK = (lvl) => 1 + 0.4 * lvl;

export const GLOBALS = [
    { id: 'auto', name: 'Dragonling Thrower', max: 15, cost: (l) => Math.ceil(60 * Math.pow(4.2, l)),
      desc: (l) => (l ? `Throws by itself every ${autoDelay(l).toFixed(2)} s.` : 'A baby chrome dragon that throws for you, even while you are away.') },
    { id: 'cap', name: 'Bigger Tray', max: 6, cost: (l) => Math.ceil(200 * Math.pow(9, l)),
      desc: (l) => `Room for ${4 + l} dice.` },
    { id: 'quick', name: 'Quicksilver', max: 10, cost: (l) => Math.ceil(500 * Math.pow(6, l)),
      desc: (l) => `Dice tumble ${(timeScaleOf(l) * 100).toFixed(0)}% as fast.` },
    { id: 'combo', name: 'Card Sharp', max: 20, cost: (l) => Math.ceil(800 * Math.pow(3.6, l)),
      desc: (l) => `Combo bonuses ×${(1 + 0.15 * l).toFixed(2)}.` },
    { id: 'streak', name: 'Hot Hand', max: 25, cost: (l) => Math.ceil(1500 * Math.pow(4.2, l)),
      desc: (l) => `+${Math.round(streakStep(l) * 100)}% per hot roll in a row, up to ${streakCap(l)}.` },
];
export const GLOBAL = Object.fromEntries(GLOBALS.map((g) => [g.id, g]));
export const autoDelay = (l) => Math.max(0.25, 3.2 * Math.pow(0.82, Math.max(0, l - 1)));
export const timeScaleOf = (l) => 1 + 0.12 * l;
export const streakStep = (l) => 0.1 + 0.04 * l;
export const streakCap = (l) => 5 + Math.floor(l / 2);

// Combos, from the face values of the dice in the tray. The best one counts; "all the same" multiplies on top.
export const COMBOS = {
    pair:      { name: 'Pair', mult: 1.5 },
    twopair:   { name: 'Two Pair', mult: 2 },
    three:     { name: 'Three of a Kind', mult: 3 },
    straight4: { name: 'Small Straight', mult: 4 },
    full:      { name: 'Full House', mult: 5 },
    straight5: { name: 'Large Straight', mult: 8 },
    four:      { name: 'Four of a Kind', mult: 10 },
    straightN: { name: 'Dragon Spine', mult: 14 },   // a run of 6+, ×1.6 for each beyond 6
    five:      { name: 'Five of a Kind', mult: 16 },
    many:      { name: 'Hoard of a Kind', mult: 24 },  // 6+ alike, ×1.6 for each beyond 6
};
export const ALL_SAME = { name: 'CHROME HOARD', per: 5 };    // n ≥ 3 dice all alike: × 5n on top

// Prestige: offer the run's gold to the dragon for scales (+20% gold each, kept forever).
export const PRESTIGE = { min: 1e12, each: 0.2 };
/** Scales for a hoard: (orders of magnitude past 10^11)², so 1 at 10^12, 4 at 10^13, 64 at 10^19. */
export const scalesFor = (lifetime) => (lifetime >= PRESTIGE.min ? Math.floor((Math.log10(lifetime) - 11) ** 2 + 1e-9) : 0);
export const BLESSINGS = [
    { at: 1, text: 'You start each hoard with a Dragonling Thrower.' },
    { at: 5, text: 'You start with 5,000 gold.' },
    { at: 15, text: 'Every tray you have opened stays open.' },
    { at: 40, text: 'Room for 2 more dice.' },
    { at: 100, text: 'Your finishes stay with you.' },
];

const fmtK = (n) => (n >= 1e3 ? `${n / 1e3}K` : `${n}`);
// Trophies: each one adds 2% to all gold.
export const TROPHIES = [
    { id: 'first', name: 'First Throw', desc: 'Roll the dice.', test: (G) => G.rolls >= 1 },
    { id: 'r100', name: 'Rattled', desc: 'Roll 100 times.', test: (G) => G.rolls >= 100 },
    { id: 'r1000', name: 'Dice Fiend', desc: 'Roll 1,000 times.', test: (G) => G.rolls >= 1000 },
    { id: 'r10000', name: 'Eternal Tumble', desc: 'Roll 10,000 times.', test: (G) => G.rolls >= 10000 },
    { id: 'pair', name: 'Twins', desc: 'Roll a pair.', test: (G, R) => R && R.combo && R.combo.id !== 'none' },
    { id: 'three', name: 'Triplets', desc: 'Roll three of a kind or better.', test: (G, R) => R && R.combo && R.combo.mult >= 3 },
    { id: 'full', name: 'Full House', desc: 'Roll a full house.', test: (G, R) => R && R.combo && R.combo.id === 'full' },
    { id: 'straight', name: 'Straight Shooter', desc: 'Roll a large straight or longer.', test: (G, R) => R && R.combo && /straight5|straightN/.test(R.combo.id) },
    { id: 'five', name: 'High Five', desc: 'Roll five of a kind or better.', test: (G, R) => R && R.combo && R.combo.mult >= 25 && /five|many/.test(R.combo.id) },
    { id: 'hoard', name: 'Chrome Hoard', desc: 'Every die alike (3 or more dice).', test: (G, R) => R && R.allSame },
    { id: 'bump10', name: 'Tilt!', desc: '10 bumper hits in one roll.', test: (G, R) => R && R.bumps >= 10 },
    { id: 'wish', name: 'Make a Wish', desc: 'Drop a die down a well.', test: (G, R) => R && R.wells >= 1 },
    { id: 'warp', name: 'Starstruck', desc: 'Warp a die through a portal.', test: (G, R) => R && R.warps >= 1 },
    { id: 'ember', name: 'Rune Reader', desc: 'Rest a die on a rune.', test: (G, R) => R && R.zones >= 1 },
    { id: 'lucky', name: 'Lucky Nudge', desc: 'A die nudges itself to a better face.', test: (G) => G.stats.lucky >= 1 },
    { id: 'streak10', name: 'On Fire', desc: 'A hot streak of 10.', test: (G) => G.streak >= 10 },
    { id: 'dice10', name: 'Full Tray', desc: 'Have 10 dice in the tray.', test: (G) => G.dice.length >= 10 },
    { id: 'd20', name: 'The Wyrm’s Die', desc: 'Own an Icosa d20.', test: (G) => G.owned.d20 >= 1 },
    { id: 'nat20', name: 'Natural Twenty', desc: 'Roll a 20.', test: (G, R) => R && R.dice.some((d) => d.face === 20) },
    { id: 'fire', name: 'Dragonfire', desc: 'Wake the dragon and catch his fire.', test: (G) => G.stats.fires >= 1 },
    { id: 'skins5', name: 'Airbrush Artist', desc: 'Own five finishes.', test: (G) => G.skins.length >= 5 },
    { id: 'trays', name: 'World Tour', desc: 'Open every tray.', test: (G) => G.trays.length >= 7 },
    { id: 'scales', name: 'Scaled Up', desc: 'Offer a hoard to the dragon.', test: (G) => G.prestiges >= 1 },
    ...[1e3, 1e6, 1e9, 1e12, 1e15, 1e18].map((n, i) => ({ id: `g${i}`, name: ['Pocket Change', 'Millionaire', 'Billionaire', 'Trillionaire', 'Dragon Rich', 'Beyond Counting'][i],
        desc: `Earn ${i ? n.toExponential(0).replace('e+', 'e') : fmtK(n)} gold in one hoard.`, test: (G) => G.lifetime >= n })),
];

// Lanterns of the Deepwood — every table the rules read: foes, bosses, loot, skills, the village.
// Pure data; the sim, the bot, the tests and the UI all read it from here.

// ------------------------------------------------------------------ the depths
// A depth is two floors; the second ends in its boss. Past the third depth the Deepwood goes on forever,
// cycling the three biomes, harder each time.
export const DEPTHS = [
    null,
    { name: 'Mossy Ruins', biome: 'ruins', music: 'ruins', boss: 'troll',
      foes: { slime: 5, goblin: 4, slinger: 2, beetle: 1 } },
    { name: 'Rootdeep Caverns', biome: 'caverns', music: 'caverns', boss: 'gearmother',
      foes: { slime: 2, goblin: 2, slinger: 3, beetle: 4, wisp: 3 } },
    { name: 'The Hollow Heart', biome: 'heart', music: 'heart', boss: 'warden',
      foes: { goblin: 2, slinger: 2, beetle: 3, wisp: 4, hexer: 4 } },
];
export const depthInfo = (d) => DEPTHS[((d - 1) % 3) + 1];
export const FLOORS_PER_DEPTH = 2;

// Checkpoints: every fifth floor of the whole Deepwood (floor 5, 10, 15, ... counted from the top; floor indexes
// 4, 9, 14, ...). Clear one (every foe defeated, every chest opened, every lantern post lit) and later
// expeditions can start on the floor below it.
export const CHECKPOINT_EVERY = 5;
export const isCheckpoint = (floor) => (floor + 1) % CHECKPOINT_EVERY === 0;

// ------------------------------------------------------------------ the Mistdeep (the post-game, from depth 4 on)
// When the beacons lift the mist from Oakhaven it sinks into the Deepwood. Every depth past the third is the
// Mistdeep, and it has no bottom: foes keep growing (config.depthMul), and so do the rewards.
export const MISTDEEP = 4;                                // the first depth of the Mistdeep
export const isMistdeep = (depth) => depth >= MISTDEEP;

// Omens: each Mistdeep floor rolls one (two from depth 7, three from depth 10). good: a kind one.
export const OMENS = {
    thick:   { name: 'Thick Mist', desc: 'Your lantern reaches less far; foes drop more gold.' },
    swarm:   { name: 'Swarming', desc: 'Half again as many foes, and more to learn from them.' },
    iron:    { name: 'Ironbark', desc: 'Foes shrug off a fifth of every hit, and drop more materials.' },
    frenzy:  { name: 'Frenzied', desc: 'Foes move and strike faster.' },
    starlit: { name: 'Starlit', desc: 'A wider lantern, and more Starlight from champions.', good: true },
    hoard:   { name: 'Glittering', desc: 'Every chest holds an extra find.', good: true },
};
export const omenCount = (depth) => (depth < MISTDEEP ? 0 : Math.min(3, 1 + Math.floor((depth - MISTDEEP) / 3)));

// Champions: Mistdeep foes touched by the mist, each with one trait. They are bigger and tougher,
// and always drop gear and Starlight.
export const CHAMPIONS = {
    mighty:    { name: 'Mighty', desc: 'hits much harder', hp: 2.6, dmg: 1.45 },
    swift:     { name: 'Swift', desc: 'fast on its feet', hp: 2.3, speed: 1.45 },
    stoneskin: { name: 'Stoneskin', desc: 'shrugs off a third of every hit', hp: 2.6, ward: 0.33 },
    vampiric:  { name: 'Vampiric', desc: 'heals when it hurts you', hp: 2.4, drain: 0.12 },
};
/** The share of a Mistdeep floor's foes that are champions (one at least). */
export const championShare = (depth) => (depth < MISTDEEP ? 0 : Math.min(0.22, 0.07 + 0.015 * (depth - MISTDEEP)));

// The Starwell: opens at the Oak Shrine once the mist lifts. Constellations have no top rank; each costs
// Starlight (dropped in the Mistdeep) and gold, a little more every rank.
export const CONSTELLATIONS = {
    fox:    { name: 'The Fox', desc: '+4% damage', stat: 'dmg', per: 0.04 },
    bear:   { name: 'The Great Bear', desc: '+8 max health', stat: 'hp', per: 8 },
    owl:    { name: 'The Owl', desc: '+5% spell damage', stat: 'spell', per: 0.05 },
    magpie: { name: 'The Magpie', desc: '+6% gold found and a little luck', stat: 'gold', per: 0.06 },
};
export const constellationCost = (rank) => ({ gold: 100 + 45 * rank, star: 2 + rank });

// ------------------------------------------------------------------ foes
// hp and dmg are at depth 1 (config.depthMul scales them). sight: vision cone range (tiles) and half-angle (rad);
// a cone of 0 half-angle means "senses all round". xp and gold are what a kill gives.
export const FOES = {
    slime:   { name: 'Moss Slime', hp: 20, dmg: 9, speed: 1.6, r: 0.42, sight: [6, Math.PI], xp: 4, gold: [1, 3], mat: 'moss', weight: 1 },
    goblin:  { name: 'Woodland Goblin', hp: 32, dmg: 14, speed: 3.1, r: 0.4, sight: [7.5, 0.9], xp: 6, gold: [2, 5], mat: 'moss' },
    slinger: { name: 'Toadcap Slinger', hp: 23, dmg: 10, speed: 2.7, r: 0.4, sight: [8.5, 0.85], xp: 6, gold: [2, 5], mat: 'moss' },
    beetle:  { name: 'Clockwork Beetle', hp: 46, dmg: 18, speed: 1.9, r: 0.5, sight: [8, 0.55], xp: 9, gold: [3, 7], mat: 'cogs', armor: 0.45 },
    wisp:    { name: 'Shadow Wisp', hp: 24, dmg: 12, speed: 2.2, r: 0.42, sight: [8, Math.PI], xp: 8, gold: [2, 6], mat: 'dust', fly: true },
    hexer:   { name: 'Antler Hexer', hp: 38, dmg: 21, speed: 2.3, r: 0.42, sight: [9, 0.8], xp: 11, gold: [4, 9], mat: 'amber' },
};

// ------------------------------------------------------------------ bosses
// phases: the hp fraction a phase starts below. heart: the Lantern Heart it drops (1-3) the first time.
export const BOSSES = {
    troll: { name: 'Mossback the Bramble Troll', hp: 900, dmg: 21, speed: 2.0, r: 1.25, phases: [1, 0.6, 0.28], xp: 70, heart: 1, gold: [8, 11], mat: 'moss' },
    gearmother: { name: 'Gearmother, the Clockwork Queen', hp: 1150, dmg: 24, speed: 1.7, r: 1.2, phases: [1, 0.55, 0.25], xp: 120, heart: 2, gold: [10, 14], mat: 'cogs' },
    warden: { name: 'The Hollow Warden', hp: 1500, dmg: 27, speed: 2.2, r: 1.1, phases: [1, 0.6, 0.3], xp: 180, heart: 3, gold: [12, 16], mat: 'dust', fly: true },
};

// ------------------------------------------------------------------ materials
export const MATS = {
    moss: { name: 'Moss', color: '#7fbf4a' },
    cogs: { name: 'Cogs', color: '#d9a441' },
    dust: { name: 'Wisp Dust', color: '#8fb6ff' },
    amber: { name: 'Amber', color: '#ff9e2a' },
    star: { name: 'Starlight', color: '#cfe6ff' },
};
// every material, in the order the purse shows them (Starlight only once you have some)
export const MAT_KEYS = ['moss', 'cogs', 'dust', 'amber', 'star'];

// ------------------------------------------------------------------ loot
export const SLOTS = ['blade', 'focus', 'cloak', 'charm'];
export const SLOT_NAMES = { blade: 'Blade', focus: 'Focus', cloak: 'Cloak', charm: 'Charm' };
// base names by slot, one per tier band (the item level picks the band)
export const BASES = {
    blade: ['Twig Sword', 'Hunter\'s Blade', 'Thornsteel Saber', 'Moonsilver Edge', 'Heartwood Brand'],
    focus: ['Oak Wand', 'Ember Staff', 'Rootwood Rod', 'Starlit Sceptre', 'Lanternheart Staff'],
    cloak: ['Leaf Cloak', 'Badger Mantle', 'Mossweave Cape', 'Wardensilk Shroud', 'Beacon Cloak'],
    charm: ['Acorn Charm', 'Clover Token', 'Amber Locket', 'Wisp Lantern', 'Old Oak Sigil'],
};
export const RARITY = {
    common: { name: 'Common', color: '#d8d2c0', affixes: [0, 1], mul: 1 },
    enchanted: { name: 'Enchanted', color: '#6fc3ff', affixes: [2, 2], mul: 1.15 },
    relic: { name: 'Relic', color: '#ffb347', affixes: [3, 3], mul: 1.3 },
};
// Affixes: [min, max] at item level 1 and the growth per item level. pct values are fractions.
// only: the slots it can roll on. relic: only on Relic items. The name words build the item's name.
export const AFFIXES = {
    dmg:     { label: '+{v}% damage', pct: true, roll: [0.06, 0.12], per: 0.006, pre: 'Keen' },
    hp:      { label: '+{v} max health', roll: [6, 12], per: 1.2, pre: 'Sturdy' },
    speed:   { label: '+{v}% move speed', pct: true, roll: [0.05, 0.09], per: 0.002, pre: 'Swift', cap: 0.3 },
    light:   { label: '+{v} lantern radius', roll: [0.4, 0.8], per: 0.03, pre: 'Lanternlit', cap: 3 },
    steal:   { label: '{v}% lifesteal', pct: true, roll: [0.02, 0.04], per: 0.001, pre: 'Thirsting', cap: 0.12 },
    crit:    { label: '+{v}% critical chance', pct: true, roll: [0.04, 0.07], per: 0.002, pre: 'Lucky', cap: 0.4 },
    spell:   { label: '+{v}% spell damage', pct: true, roll: [0.08, 0.15], per: 0.007, pre: 'Arcane' },
    mana:    { label: '+{v} mana regen', roll: [1, 2], per: 0.12, pre: 'Sage\'s' },
    armor:   { label: '{v}% damage reduction', pct: true, roll: [0.03, 0.06], per: 0.002, pre: 'Warded', cap: 0.5 },
    gold:    { label: '+{v}% gold found', pct: true, roll: [0.1, 0.2], per: 0.01, pre: 'Gilded' },
    thorns:  { label: 'Thorns: {v} damage to attackers', roll: [3, 6], per: 0.7, pre: 'Bramble' },
    chain:   { label: '{v}% chance on hit: chain lightning', pct: true, roll: [0.1, 0.16], per: 0.004, suf: 'of Storms', relic: true },
    burn:    { label: '{v}% chance on hit: set ablaze', pct: true, roll: [0.12, 0.2], per: 0.004, suf: 'of Embers', relic: true },
    nova:    { label: 'Dashing sheds a frost nova', flag: true, suf: 'of the North Wind', relic: true },
};
export const AFFIX_SLOTS = {
    blade: ['dmg', 'crit', 'steal', 'speed', 'hp', 'chain', 'burn'],
    focus: ['spell', 'mana', 'light', 'crit', 'dmg', 'chain', 'burn'],
    cloak: ['hp', 'armor', 'speed', 'thorns', 'light', 'nova'],
    charm: ['gold', 'light', 'crit', 'steal', 'mana', 'hp', 'speed', 'chain', 'nova'],
};
// base stat of each slot at item level 1, and its growth per level
export const BASE_STAT = {
    blade: { stat: 'wdmg', v: 6, per: 1.05 },
    focus: { stat: 'sdmg', v: 6, per: 1.0 },
    cloak: { stat: 'hpb', v: 10, per: 2.4 },
    charm: { stat: 'lightb', v: 0.3, per: 0.02 },
};
export const UPGRADE_MAX = 5;          // +1..+5 at the forge; each +1 adds 12% to the base stat and affixes

// ------------------------------------------------------------------ potions (the apothecary)
export const POTIONS = {
    red:    { name: 'Hearthberry Draught', desc: 'Restores 45% of your health.', cost: { gold: 18 }, icon: 'i_red' },
    blue:   { name: 'Moonwell Tonic', desc: 'Fills your mana and halves spell costs for 10 s.', cost: { gold: 16, dust: 1 }, icon: 'i_blue', stall: 1 },
    green:  { name: 'Mossmend Brew', desc: 'Heals 4% of your health a second for 10 s.', cost: { gold: 14, moss: 3 }, icon: 'i_green', stall: 2 },
    orange: { name: 'Emberheart Tonic', desc: '+35% damage for 15 s.', cost: { gold: 22, amber: 1 }, icon: 'i_orange', stall: 3 },
};

// ------------------------------------------------------------------ village stalls
// Each stall levels 0..3. cost(level) is the price to reach the next level.
export const STALLS = {
    apothecary: { name: 'Fennick\'s Apothecary', who: 'fennick', max: 3,
        cost: (l) => ({ gold: [60, 150, 320][l], moss: [6, 12, 20][l], dust: [0, 4, 10][l] }),
        perks: ['Hearthberry Draughts', '+ Moonwell Tonic, belt +1', '+ Mossmend Brew, potions 25% stronger', '+ Emberheart Tonic, belt +1'] },
    smithy: { name: 'Brun\'s Forge', who: 'brun', max: 3,
        cost: (l) => ({ gold: [70, 170, 360][l], cogs: [4, 10, 18][l], amber: [0, 2, 6][l] }),
        perks: ['Salvage and +1 upgrades', 'Upgrades to +3, salvage gives more', 'Upgrades to +4, reforge an affix', 'Upgrades to +5, Relic forging'] },
    cartographer: { name: 'Pip\'s Map Tent', who: 'pip', max: 3,
        cost: (l) => ({ gold: [50, 140, 300][l], dust: [2, 6, 12][l], moss: [4, 8, 0][l] }),
        perks: ['Start at any depth you have reached', 'Maps show every room on arrival', 'Maps mark chests and lantern posts', 'Maps mark the stairs, and +10% gold'] },
};

// ------------------------------------------------------------------ the shrine's blessings (permanent)
export const BLESSINGS = {
    vigor:  { name: 'Blessing of the Oak', desc: '+10 max health', max: 5, cost: (l) => ({ gold: 55 + 60 * l, moss: 3 + 2 * l }) },
    glow:   { name: 'Blessing of the Lantern', desc: '+0.5 lantern radius', max: 4, cost: (l) => ({ gold: 65 + 65 * l, dust: 2 + 2 * l }) },
    edge:   { name: 'Blessing of the Thorn', desc: '+6% damage', max: 5, cost: (l) => ({ gold: 60 + 65 * l, cogs: 2 + 2 * l }) },
    fortune:{ name: 'Blessing of the Clover', desc: '+10% gold and better loot', max: 4, cost: (l) => ({ gold: 80 + 80 * l, amber: 1 + l }) },
    fleet:  { name: 'Blessing of the Hare', desc: '-10% dash cooldown, +3% speed', max: 3, cost: (l) => ({ gold: 90 + 90 * l, dust: 3 + 2 * l, cogs: 2 + l }) },
};

// ------------------------------------------------------------------ the Beacon Lanterns
// Lighting all five drives the mist from Oakhaven: the ending. Each also gives a lasting boon.
export const BEACONS = [
    { name: 'The Hearth Beacon', cost: { gold: 140, moss: 10 }, boon: '+1 potion in your belt' },
    { name: 'The Forge Beacon', cost: { gold: 280, cogs: 10, moss: 8 }, boon: '+8% damage' },
    { name: 'The Mossback Beacon', cost: { gold: 450, moss: 16, heart: 1 }, boon: '+0.6 lantern radius' },
    { name: 'The Gearmother Beacon', cost: { gold: 650, cogs: 18, dust: 10, heart: 2 }, boon: '+20 max health' },
    { name: 'The Hollow Beacon', cost: { gold: 880, dust: 16, amber: 10, heart: 3 }, boon: 'The mist lifts from Oakhaven' },
];

// ------------------------------------------------------------------ the skill tree
// Three paths of six. Tier 1 has three ranks; tier 3 branches; each tier-4 node needs its own tier-3 node.
export const SKILLS = {
    v1: { path: 'valor', tier: 1, max: 3, name: 'Keen Edge', desc: '+8% melee damage per rank.' },
    v2: { path: 'valor', tier: 2, needs: 'v1', name: 'Momentum', desc: 'Your staff spin finisher is 40% wider and knocks foes further.' },
    v3a: { path: 'valor', tier: 3, needs: 'v2', name: 'Dash Strike', desc: 'Dashing through foes cuts them for 70% weapon damage.' },
    v4a: { path: 'valor', tier: 4, needs: 'v3a', name: 'Whirlwind', desc: 'The staff spin strikes twice.' },
    v3b: { path: 'valor', tier: 3, needs: 'v2', name: 'Stalwart', desc: '+25 max health and 10% damage reduction.' },
    v4b: { path: 'valor', tier: 4, needs: 'v3b', name: 'Second Wind', desc: 'Once a floor, a killing blow leaves you at 30% health instead.' },
    a1: { path: 'arcana', tier: 1, max: 3, name: 'Kindled', desc: '+10% spell damage and +0.3 lantern radius per rank.' },
    a2: { path: 'arcana', tier: 2, needs: 'a1', name: 'Frost Shard', desc: 'Learn Frost: piercing shards that chill.' },
    a3a: { path: 'arcana', tier: 3, needs: 'a2', name: 'Spark', desc: 'Learn Spark: lightning that leaps between foes.' },
    a4a: { path: 'arcana', tier: 4, needs: 'a3a', name: 'Overload', desc: 'Spells cost 25% less; every fourth cast is free and twice as strong.' },
    a3b: { path: 'arcana', tier: 3, needs: 'a2', name: 'Lantern Ward', desc: 'Foes inside your lantern light take 15% more damage.' },
    a4b: { path: 'arcana', tier: 4, needs: 'a3b', name: 'Beacon Pulse', desc: 'Landing a leap releases a burst of lantern fire.' },
    c1: { path: 'craft', tier: 1, max: 3, name: 'Lucky Paws', desc: '+12% gold and a better chance of fine loot per rank.' },
    c2: { path: 'craft', tier: 2, needs: 'c1', name: 'Forager', desc: 'Foes drop more materials, and potions now and then.' },
    c3a: { path: 'craft', tier: 3, needs: 'c2', name: 'Treasure Sense', desc: 'Chests show on your map and hold an extra item.' },
    c4a: { path: 'craft', tier: 4, needs: 'c3a', name: 'Relic Hunter', desc: 'Relics turn up twice as often.' },
    c3b: { path: 'craft', tier: 3, needs: 'c2', name: 'Alchemist', desc: 'Potions are 50% stronger and your belt holds one more.' },
    c4b: { path: 'craft', tier: 4, needs: 'c3b', name: 'Thrifty', desc: 'Everything in Oakhaven costs 20% less.' },
};
export const PATHS = {
    valor: { name: 'Blade & Valor', color: '#ff8a5a' },
    arcana: { name: 'Arcana & Lantern', color: '#8fb6ff' },
    craft: { name: 'Craft & Fortune', color: '#ffd36a' },
};

// ------------------------------------------------------------------ villagers' lines (the UI picks one; voice clips are vo-<who>-<n>)
export const CAST = {
    fennick: { name: 'Mother Fennick', role: 'Apothecary', bg: '#4a3222', voice: ['vo-fennick-0', 'vo-fennick-1', 'vo-fennick-2', 'vo-fennick-3'] },
    brun: { name: 'Brun Tallowmane', role: 'Blacksmith', bg: '#22283a', voice: ['vo-brun-0', 'vo-brun-1', 'vo-brun-2', 'vo-brun-3'] },
    pip: { name: 'Pip Quillfeather', role: 'Forest Cartographer', bg: '#2b2440', voice: ['vo-pip-0', 'vo-pip-1', 'vo-pip-2', 'vo-pip-3'] },
};

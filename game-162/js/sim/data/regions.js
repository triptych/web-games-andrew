// SAGEBOUND — the world of Elyndra: sages, dungeons, towns, the world map, the village of Hearthmere,
// shops, fishing spots, trade and riddles. Pure data.

// ------------------------------------------------------------------ the six sages (and the seventh)
/** Each sage, once freed, teaches every hero a Sage Art, grants a field Gift and gives a legendary weapon. */
export const SAGES = {
    forest: { name: 'Sylvara', title: 'Sage of the Green', portrait: 'p_sylvara', art: 'verdant_bloom', weapon: 'rootheart_bow', gift: 'thornpath', color: '#5fd06a' },
    tide: { name: 'Maelis', title: 'Sage of the Deep Choir', portrait: 'p_maelis', art: 'maelstrom', weapon: 'choir_trident', gift: 'tidebreath', color: '#3fa8ff' },
    ember: { name: 'Ignar', title: 'Sage of the Forge', portrait: 'p_ignar', art: 'sunforge', weapon: 'cinder_hammer', gift: 'forgeflame', color: '#ff7a3d' },
    sky: { name: 'Aeris', title: 'Sage of the High Wind', portrait: 'p_aeris', art: 'tempest', weapon: 'galecaller', gift: 'windstep', color: '#9cf0ff' },
    academy: { name: 'Quillon', title: 'Sage of the Written Word', portrait: 'p_quillon', art: 'codex_arcana', weapon: 'quill_of_ages', gift: 'lore', color: '#c08cff' },
    desert: { name: 'Sahra', title: 'Sage of the Hourglass', portrait: 'p_sahra', art: 'hourglass', weapon: 'sunscar_khopesh', gift: 'timesand', color: '#ffc94a' },
};
export const SAGE_ORDER = ['forest', 'tide', 'ember', 'sky', 'academy', 'desert'];

/** Field gifts: what each sage's blessing changes outside battle. */
export const GIFTS = {
    thornpath: { name: 'Thornpath', desc: 'Walk through thorns unharmed. The party heals a little with every step in a dungeon.' },
    tidebreath: { name: 'Tidebreath', desc: 'Wade through deep water and stand against currents.' },
    forgeflame: { name: 'Forgeflame', desc: 'Light braziers with a word, cross lava unharmed, and forge gear past +6.' },
    windstep: { name: 'Windstep', desc: 'Leap across chasms, always strike first when you charge a foe, and always escape when you run.' },
    lore: { name: 'Lore', desc: 'Every spell holds one more glyph. Riddle doors answer to you, and old shelves give up their secrets.' },
    timesand: { name: 'Timesand', desc: 'Quicksand cannot hold you, and you may step out of any dungeon floor straight to town.' },
};

// ------------------------------------------------------------------ dungeons
/**
 * base: monster level on floor 1 (floor n is base + n - 1, the boss floor base + 10).
 * hazard: the region's special terrain. pool: [monster, first floor it appears]. mats: gather-point materials.
 * tiles: palette for the procedural tiles [floor, floor2, wall, wallTop, accent].
 */
export const DUNGEONS = {
    forest: {
        name: 'Thornwood Deep', sage: 'forest', base: 3, hazard: 'thorn', bg: 'bg-forest', music: 'forest', town: 'hearthmere',
        pool: [['mosslet', 1], ['dire_rat', 1], ['goblin', 1], ['thornback', 2], ['bramble_sprite', 3], ['shambler', 4], ['rootweaver', 5], ['hollow_wolf', 6]],
        elite: 'gnarlhorn', boss: 'matriarch', echo: 'sylvan_echo', mats: ['herb', 'mossy_bark', 'glowcap', 'thornwood_resin', 'iron_ore'],
        tiles: ['#3d6b2c', '#47783a', '#1d3a1a', '#2f5a28', '#9a6b3a'],
        intro: 'Grey mist hangs between the trees. Even the birdsong sounds far away.',
    },
    tide: {
        name: 'The Sunken Choir', sage: 'tide', base: 14, hazard: 'water', bg: 'bg-tide', music: 'tide', town: 'saltreach',
        pool: [['bubblefin', 1], ['crab_knight', 1], ['siren_jelly', 2], ['lantern_eel', 3], ['coral_golem', 4], ['chorister', 5]],
        elite: 'angler', boss: 'leviathan', echo: 'tide_echo', mats: ['sea_glass', 'coral_shard', 'herb', 'jelly_gel', 'storm_cell'],
        tiles: ['#2a5a7a', '#336a8a', '#123048', '#1d4762', '#7ad8d0'],
        intro: 'Water stands in the drowned halls without falling. Somewhere below, a great bell does not ring.',
    },
    ember: {
        name: 'Cinderheart Forge', sage: 'ember', base: 16, hazard: 'lava', bg: 'bg-ember', music: 'ember', town: 'emberfall',
        pool: [['cinder_imp', 1], ['ember_bats', 1], ['magma_slug', 2], ['salamander', 3], ['obsidian_golem', 4], ['forge_wraith', 5]],
        elite: 'molten_drake', boss: 'anvilheart', echo: 'ember_echo', mats: ['iron_ore', 'ember_dust', 'obsidian', 'fire_opal', 'star_iron'],
        tiles: ['#5a3428', '#663c2c', '#24120e', '#3e1d16', '#ff8a3a'],
        intro: 'The great forges are cold, yet the stone sweats with heat. Hammers echo where no smith stands.',
    },
    sky: {
        name: 'Gale Spire', sage: 'sky', base: 26, hazard: 'chasm', bg: 'bg-sky', music: 'sky', town: 'skyharbor',
        pool: [['zephyr_wisp', 1], ['cloud_ram', 1], ['thunder_hawk', 2], ['sky_pirate', 3], ['harpy', 4], ['storm_kite', 5]],
        elite: 'roc', boss: 'tempest_seraph', echo: 'sky_echo', mats: ['wind_crystal', 'storm_feather', 'cloud_wool', 'storm_cell', 'silk_cloth'],
        tiles: ['#8fa8c8', '#9ab4d4', '#3a4a6a', '#56688c', '#ffffff'],
        intro: 'The wind howls up through the open floors. One wrong step and the clouds will catch you.',
    },
    academy: {
        name: 'The Endless Athenaeum', sage: 'academy', base: 34, hazard: 'shelf', bg: 'bg-academy', music: 'academy', town: 'quillhaven',
        pool: [['inkling', 1], ['paper_golem', 1], ['biting_grimoire', 2], ['clock_owl', 3], ['runeguard', 4], ['quill_specter', 5]],
        elite: 'arch_lexicon', boss: 'archivist', echo: 'lore_echo', mats: ['ink_vial', 'vellum', 'rune_chip', 'brass_gear', 'mana_dust'],
        tiles: ['#6a4a3a', '#76543f', '#2a1a2a', '#40283c', '#e8c870'],
        intro: 'Shelves climb out of sight. Whole pages have gone blank, as if the words had been listened away.',
    },
    desert: {
        name: 'The Glass Tombs', sage: 'desert', base: 36, hazard: 'sand', bg: 'bg-desert', music: 'desert', town: 'sunscar',
        pool: [['scarab', 1], ['dune_serpent', 1], ['glass_mummy', 2], ['djinn', 3], ['scorpion', 4], ['sundial', 5]],
        elite: 'sphinx', boss: 'sesh_ankh', echo: 'sand_echo', mats: ['scarab_shell', 'glass_shard', 'sun_crystal', 'ancient_linen', 'spices'],
        tiles: ['#c8a060', '#d4ac6a', '#6a4a28', '#8c6434', '#7adcff'],
        intro: 'Sunlight pours through glass ceilings and pools on the sand. Time runs strangely here.',
    },
    hush: {
        name: 'Hushspire', sage: null, base: 48, hazard: 'mixed', bg: 'bg-hush', music: 'hush', town: 'hearthmere',
        pool: [['hushling', 1], ['faceless_knight', 1], ['void_moth', 2], ['silent_choir', 3], ['gargoyle', 3], ['unmade_beast', 4], ['hero_echo', 5]],
        elite: 'hush_warden', boss: 'vesper', final: 'vesper_unsung', echo: 'hero_echo', mats: ['void_dust', 'void_steel', 'echo_shard', 'mana_dust'],
        tiles: ['#5a5a66', '#62626e', '#1c1c24', '#2e2e3a', '#b08cff'],
        intro: 'No sound at all. Not your footsteps, not your breath. Colour leaks out of everything you touch.',
    },
    starwell: {
        name: 'The Starwell', sage: null, base: 60, hazard: 'mixed', bg: 'bg-starwell', music: 'final', town: 'emberfall',
        pool: [['star_wraith', 1], ['gargoyle', 1], ['comet_drake', 5], ['unmade_beast', 3], ['hero_echo', 4]],
        elite: 'comet_drake', boss: 'starwell_wyrm', echo: 'star_wraith', mats: ['stardust', 'star_iron', 'void_steel', 'sun_crystal'],
        tiles: ['#2a2450', '#30295a', '#0a0820', '#16123a', '#ffe8a0'],
        intro: 'The crater floor is a sky turned upside down. Stars drift past your ankles.',
    },
};
export const DUNGEON_ORDER = ['forest', 'tide', 'ember', 'sky', 'academy', 'desert', 'hush', 'starwell'];
export const FLOORS = 8;                  // floors before the boss floor
export const CHECKPOINTS = [1, 4, 7];     // crystals you can start from once touched
/** Which floor hazards each dungeon mixes in (beyond its own), so that later gifts open old vaults. */
export const GIFT_FOR_HAZARD = { thorn: 'thornpath', water: 'tidebreath', lava: 'forgeflame', chasm: 'windstep', shelf: 'lore', sand: 'timesand' };

// ------------------------------------------------------------------ the world map (pixel positions on art/worldmap.webp, 768×429)
export const NODES = {
    hearthmere: { name: 'Hearthmere', kind: 'town', x: 132, y: 268, lv: 2, desc: 'Your home village, at the western edge of Elyndra.' },
    thornwood: { name: 'Thornwood Deep', kind: 'dungeon', dungeon: 'forest', x: 232, y: 150, lv: 4 },
    crossing: { name: 'Greywater Crossing', kind: 'road', x: 300, y: 218, lv: 8, desc: 'A crossroads at the edge of the grey wastes.' },
    saltreach: { name: 'Saltreach', kind: 'town', x: 330, y: 312, lv: 12, desc: 'A fishing port of tar and gulls.' },
    choir: { name: 'The Sunken Choir', kind: 'dungeon', dungeon: 'tide', x: 414, y: 338, lv: 14 },
    emberfall: { name: 'Emberfall', kind: 'town', x: 522, y: 106, lv: 15, desc: 'A mining town on the shoulder of the volcano.' },
    cinderheart: { name: 'Cinderheart Forge', kind: 'dungeon', dungeon: 'ember', x: 470, y: 128, lv: 16 },
    skyharbor: { name: 'Skyharbor', kind: 'town', x: 398, y: 92, lv: 22, desc: 'A cliff harbour where skiffs ride the wind.' },
    galespire: { name: 'Gale Spire', kind: 'dungeon', dungeon: 'sky', x: 420, y: 30, lv: 26 },
    quillhaven: { name: 'Quillhaven', kind: 'town', x: 580, y: 244, lv: 30, desc: 'The scholars\' city on the lake.' },
    athenaeum: { name: 'The Endless Athenaeum', kind: 'dungeon', dungeon: 'academy', x: 612, y: 178, lv: 34 },
    sunscar: { name: 'Sunscar', kind: 'town', x: 560, y: 318, lv: 32, desc: 'An oasis bazaar under palm shade.' },
    glasstombs: { name: 'The Glass Tombs', kind: 'dungeon', dungeon: 'desert', x: 634, y: 322, lv: 36 },
    hushspire: { name: 'Hushspire', kind: 'dungeon', dungeon: 'hush', x: 385, y: 205, lv: 48 },
    starwell: { name: 'The Starwell', kind: 'dungeon', dungeon: 'starwell', x: 664, y: 86, lv: 60 },
};
/** [a, b, days, gate]. gate: a story flag that opens the road (null = open from the start). */
export const EDGES = [
    ['hearthmere', 'thornwood', 1, null],
    ['hearthmere', 'saltreach', 1, 'sage_forest'],
    ['hearthmere', 'crossing', 1, 'sage_forest'],
    ['crossing', 'thornwood', 1, 'sage_forest'],
    ['saltreach', 'choir', 0, 'sage_forest'],
    ['crossing', 'emberfall', 2, 'sage_forest'],
    ['emberfall', 'cinderheart', 0, 'sage_forest'],
    ['crossing', 'skyharbor', 2, 'sage_forest'],
    ['emberfall', 'skyharbor', 1, 'sage_forest'],
    ['skyharbor', 'galespire', 0, 'skylark'],
    ['emberfall', 'quillhaven', 1, 'sage_sky'],
    ['saltreach', 'sunscar', 2, 'sage_sky'],
    ['quillhaven', 'athenaeum', 0, 'sage_sky'],
    ['quillhaven', 'sunscar', 1, 'sage_sky'],
    ['sunscar', 'glasstombs', 0, 'sage_sky'],
    ['crossing', 'hushspire', 1, 'six_sages'],
    ['emberfall', 'starwell', 1, 'ending'],
];

// ------------------------------------------------------------------ towns
/** Outposts are menu towns drawn over their painted scene; Hearthmere is walkable (HEARTHMERE below). */
export const TOWNS = {
    hearthmere: { name: 'Hearthmere', scene: 'town-hearthmere', music: 'village', inn: 20, fish: 'pond', market: 'hearthmere' },
    saltreach: {
        name: 'Saltreach', scene: 'town-saltreach', music: 'saltreach', inn: 60, dungeon: 'choir', fish: 'sea', market: 'saltreach', shop: 'harbor',
        stock: ['potion', 'hi_potion', 'ether', 'antidote', 'remedy', 'frost_bomb', 'storm_bomb', 'tent', 'warp_wing', 'shrimp_bait', 'tide_charm', 'storm_charm'],
        desc: 'Gulls, tar and salt. The fishermen say the old temple in the bay has started singing in their dreams.',
    },
    emberfall: {
        name: 'Emberfall', scene: 'town-emberfall', music: 'emberfall', inn: 80, dungeon: 'cinderheart', fish: 'magma', market: 'emberfall', shop: 'smithy',
        stock: ['potion', 'hi_potion', 'ether', 'remedy', 'frost_bomb', 'fire_bomb', 'tent', 'warp_wing', 'torch', 'lockpick', 'ember_charm', 'earth_charm', 'iron_ore'],
        desc: 'Miners with soot-black faces. The forge-fires under the mountain went out, and the miners blame the quiet.',
    },
    skyharbor: {
        name: 'Skyharbor', scene: 'town-skyharbor', music: 'skyharbor', inn: 120, dungeon: 'galespire', fish: 'sky', market: 'skyharbor', shop: 'harbor',
        stock: ['hi_potion', 'ether', 'hi_ether', 'remedy', 'phoenix', 'earth_charm', 'storm_charm', 'tent', 'warp_wing', 'glow_bait', 'smoke_ball'],
        desc: 'Sail-skiffs tether to iron rings along the cliffs. The Spire above has been wrapped in a silent storm for a month.',
    },
    quillhaven: {
        name: 'Quillhaven', scene: 'town-quillhaven', music: 'quillhaven', inn: 160, dungeon: 'athenaeum', fish: 'lake', market: 'quillhaven', shop: 'arcanum',
        stock: ['hi_potion', 'hi_ether', 'remedy', 'phoenix', 'holy_water', 'warp_wing', 'tent', 'glyph_amplify', 'glyph_thrift', 'glyph_hex', 'glyph_pierce', 'mana_brooch', 'sage_ring'],
        desc: 'White towers on a blue lake. Scholars whisper that books in the Athenaeum are emptying themselves.',
    },
    sunscar: {
        name: 'Sunscar', scene: 'town-sunscar', music: 'sunscar', inn: 160, dungeon: 'glasstombs', fish: 'oasis', market: 'sunscar', shop: 'bazaar',
        stock: ['hi_potion', 'x_potion', 'hi_ether', 'remedy', 'phoenix', 'holy_water', 'smoke_ball', 'warp_wing', 'tent', 'spices', 'swift_boots', 'antidote_charm'],
        desc: 'Merchants under striped awnings, dates and spice in the air. In the glass tombs the sand has started running upward.',
    },
};

// ------------------------------------------------------------------ Hearthmere, the walkable village
// Tiles: t tree, . grass, , tall grass, r flowers, = road, ~ water, b pier, c fence, f farm plot, H building,
// w well, x a prop (DECOR), E world gate, plus a letter for each door. Built in code so the coordinates stay readable.
export const HEARTH_W = 48, HEARTH_H = 34;
/** Doors and signs: bump into one to use it. */
export const DOORS = {
    I: { shop: 'inn', name: 'The Hearth & Kettle (Inn)' },
    G: { shop: 'guild', name: 'Adventurers\' Guild' },
    K: { shop: 'kitchen', name: 'The Copper Pot (Tavern)' },
    W: { shop: 'workshop', name: 'Jory\'s Workshop' },
    S: { shop: 'smithy', name: 'Brannoc\'s Smithy' },
    A: { shop: 'arcanum', name: 'The Arcanum' },
    P: { shop: 'apothecary', name: 'Willowroot Apothecary' },
    T: { shop: 'trading', name: 'Trading Post' },
    B: { shop: 'bell', name: 'The Bell Tower' },
    F: { shop: 'farm', name: 'Your Farm' },
    D: { shop: 'docks', name: 'Mill Pond Pier' },
    E: { shop: 'gate', name: 'World Gate' },
};
const BUILDINGS = [
    // x, y, w, h, door letter (door sits on the bottom row, centred), roof colour
    [4, 3, 7, 5, 'I', '#b04a3a'], [12, 3, 7, 5, 'G', '#3a6ab0'],
    [4, 10, 7, 5, 'K', '#b07a3a'], [12, 10, 7, 5, 'W', '#6a8a4a'],
    [29, 3, 7, 5, 'S', '#5a5a64'], [37, 3, 7, 5, 'A', '#7a4ab0'],
    [29, 10, 7, 5, 'P', '#3a9a7a'], [37, 10, 7, 5, 'T', '#b09a3a'],
    [21, 2, 6, 6, 'B', '#8a6a4a'],
];
export const ROOFS = {};
/** Farm plots in unlock order (the first 9 start unlocked; the Workshop builds the rest). */
export const PLOTS = [];
for (const y of [24, 27]) for (const x of [6, 7, 8, 10, 11, 12, 14, 15, 16]) PLOTS.push([x, y]);

/**
 * 1.1.0: what stands about the village: [sprite in art/field.webp, x, y, tiles wide]. The tiles under a prop block the
 * way (its feet are on row y). None stands on a street, before a door or on a villager's spot.
 */
export const DECOR = [
    ['stall', 26, 13, 2], ['lamp', 18, 13, 1], ['lamp', 29, 20, 1], ['lamp', 18, 20, 1], ['lamp', 22, 31, 1], ['lamp', 25, 31, 1],
    ['bench', 20, 20, 2], ['bench', 26, 20, 2], ['flowerbed', 19, 18, 2], ['flowerbed', 27, 18, 2],
    ['crates', 44, 14, 2], ['crates', 19, 9, 2], ['hay', 17, 22, 1], ['hay', 5, 29, 1], ['scarecrow', 13, 24, 1], ['scarecrow', 9, 27, 1],
    ['bush', 20, 11, 1], ['bush', 27, 9, 1], ['bush', 26, 22, 1], ['bush', 21, 26, 1], ['bush', 45, 18, 1], ['bush', 28, 29, 1],
];
function buildHearthmere() {
    const W = HEARTH_W, H = HEARTH_H;
    const g = Array.from({ length: H }, () => Array(W).fill('.'));
    const set = (x, y, c) => { if (x >= 0 && y >= 0 && x < W && y < H) g[y][x] = c; };
    const rect = (x0, y0, w, h, c) => { for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) set(x, y, c); };
    // a ring of forest
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (x < 2 || y < 2 || x >= W - 2 || y >= H - 2) g[y][x] = 't';
    // tall grass and flowers (fixed, hashed pattern)
    for (let y = 2; y < H - 2; y++) for (let x = 2; x < W - 2; x++) {
        const h = ((x * 73856093) ^ (y * 19349663)) >>> 0;
        if (h % 17 === 0) g[y][x] = 'r'; else if (h % 11 === 0) g[y][x] = ',';
    }
    // roads: the main street north-south to the gate, the cross street, the plaza
    rect(23, 8, 2, H - 8, '=');
    rect(3, 16, W - 6, 2, '=');
    rect(18, 13, 12, 9, '=');
    rect(7, 8, 1, 8, '='); rect(15, 8, 1, 8, '='); rect(32, 8, 1, 8, '='); rect(40, 8, 1, 8, '=');
    rect(7, 15, 1, 1, '='); rect(15, 15, 1, 1, '=');
    // buildings
    for (const [x, y, w, h, d, roof] of BUILDINGS) {
        rect(x, y, w, h, 'H');
        set(x + (w >> 1), y + h - 1, d);
        ROOFS[d] = { x, y, w, h, roof };
    }
    // the well in the plaza
    set(20, 15, 'w');
    // the farm: a fenced field with plots, the sign at its gate
    for (let x = 4; x <= 18; x++) { set(x, 21, 'c'); set(x, 30, 'c'); }
    for (let y = 21; y <= 30; y++) { set(4, y, 'c'); set(18, y, 'c'); }
    rect(5, 22, 13, 8, '.');
    set(11, 21, '='); rect(11, 18, 1, 3, '=');
    set(12, 20, 'F');
    for (const [x, y] of PLOTS) set(x, y, 'f');
    // the mill pond with its pier
    for (let y = 20; y < H - 2; y++) for (let x = 27; x < W - 2; x++) {
        const dx = (x - 37) / 8, dy = (y - 26) / 4.6;
        if (dx * dx + dy * dy <= 1) set(x, y, '~');
    }
    rect(29, 23, 1, 3, 'b'); rect(29, 26, 5, 1, 'b');
    set(34, 26, 'D');
    rect(25, 24, 4, 1, '=');
    // the world gate at the south end of the main street
    set(23, H - 2, 'E'); set(24, H - 2, 'E'); set(23, H - 1, 'E'); set(24, H - 1, 'E');
    // a few trees for shade
    for (const [x, y] of [[3, 9], [20, 10], [27, 11], [27, 20], [44, 17], [44, 20], [20, 23], [27, 30], [3, 19], [36, 16], [11, 16]]) if (g[y][x] === '.' || g[y][x] === ',' || g[y][x] === 'r') set(x, y, 't');
    for (const [, x, y, w] of DECOR) for (let i = 0; i < w; i++) set(x + i, y, 'x');
    return g.map((row) => row.join(''));
}
export const HEARTHMERE = buildHearthmere();
export const HEARTH_START = { x: 23, y: 20 };
export const HEARTH_GATE_IN = { x: 23, y: 30 };
/** Tiles a walker cannot enter (doors are bumped, not entered). */
export const TOWN_BLOCK = new Set(['t', 'H', '~', 'c', 'w', 'f', 'x', ...Object.keys(DOORS)]);

/** Villagers. Fixed ones stand still; the others wander the streets. look: a palette key for the map sprite. */
export const NPCS = [
    { id: 'maribel', name: 'Maribel', x: 21, y: 15, fixed: true, look: 'elder', portrait: 'p_maribel' },
    { id: 'jory', name: 'Jory', x: 16, y: 15, fixed: true, look: 'tinker', portrait: 'p_jory' },
    { id: 'pell', name: 'Pell the Farmer', x: 13, y: 19, look: 'farmer' },
    { id: 'odo', name: 'Old Odo', x: 30, y: 22, fixed: true, look: 'fisher' },
    { id: 'tamsin', name: 'Tamsin', x: 26, y: 15, look: 'girl' },
    { id: 'garrick', name: 'Garrick', x: 9, y: 17, look: 'guard' },
    { id: 'wren', name: 'Wren', x: 35, y: 17, look: 'boy' },
    { id: 'hilde', name: 'Hilde', x: 24, y: 12, look: 'woman' },
];

// ------------------------------------------------------------------ shops
export const SHOP_SCENE = {
    inn: 'shop-inn', guild: 'shop-guild', kitchen: 'shop-kitchen', workshop: 'shop-workshop', smithy: 'shop-smithy', arcanum: 'shop-arcanum',
    apothecary: 'shop-apothecary', trading: 'shop-trading', farm: 'shop-farm', docks: 'shop-docks', bell: 'town-hearthmere', harbor: 'shop-harbor', bazaar: 'shop-bazaar',
};
export const SHOPKEEPERS = {
    inn: 'Maribel', guild: 'Guildmaster Hollis', kitchen: 'Cook Bertha', workshop: 'Jory', smithy: 'Brannoc', arcanum: 'Archmage Ysolde',
    apothecary: 'Fennel', trading: 'Trader Cobb', farm: 'Pell', docks: 'Old Odo', bell: 'Maribel', harbor: 'Harbourmaster', bazaar: 'Bazaar Merchant',
};
/** Apothecary stock by how many sages are free (index = sages freed). */
export const APOTHECARY = [
    ['potion', 'ether', 'antidote', 'remedy', 'phoenix', 'fire_bomb', 'smoke_ball', 'tent', 'warp_wing', 'torch', 'lockpick'],
    ['hi_potion', 'frost_bomb', 'storm_bomb'],
    ['holy_water'],
    ['hi_ether'],
    ['x_potion'],
    [],
    ['elixir'],
];
export const ARCANUM_GLYPHS = ['glyph_amplify', 'glyph_thrift', 'glyph_hex', 'glyph_linger', 'glyph_ward', 'glyph_siphon', 'glyph_spread', 'glyph_pierce', 'glyph_echo',
    'glyph_infuse_fire', 'glyph_infuse_frost', 'glyph_infuse_storm', 'glyph_infuse_earth', 'glyph_infuse_tide', 'glyph_infuse_gale', 'glyph_infuse_light', 'glyph_infuse_shadow'];
/** Echo Shard exchange at the Arcanum: [item, shards, sages needed]. */
export const SHARD_SHOP = [
    ['glyph_echo', 6, 0], ['glyph_spread', 5, 0], ['sage_gem', 12, 2], ['veteran_medal', 15, 2], ['regen_bracelet', 20, 3],
    ['focus_lens', 18, 3], ['star_ribbon', 40, 5], ['echo_earring', 50, 6], ['starbean_seed', 4, 4], ['moonmelon_seed', 2, 3], ['elixir', 8, 4],
];
export const SEED_SHOP = [
    ['turnip_seed', 0], ['potato_seed', 0], ['carrot_seed', 0], ['wheat_seed', 0], ['tomato_seed', 1], ['pumpkin_seed', 1], ['glowcap_spore', 1],
    ['pepper_seed', 2], ['frostberry_seed', 3], ['sunfruit_seed', 4], ['moonmelon_seed', 5], ['fertilizer', 0], ['worm_bait', 0],
];
export const PANTRY = ['rice', 'flour', 'egg', 'milk', 'butter', 'salt', 'honey'];
export const DOCK_SHOP = [['worm_bait', 0], ['shrimp_bait', 1], ['glow_bait', 3], ['rod1', 0], ['rod2', 1], ['rod3', 3], ['rod4', 5]];

// ------------------------------------------------------------------ fishing spots
/** [fish, weight]. A better rod and bait tilt the catch toward rarer fish (see sim/life.js). */
export const FISH_SPOTS = {
    pond: { name: 'Mill Pond', fish: [['minnow', 10], ['perch', 6], ['carp', 4], ['old_boot', 2], ['golden_carp', 0.5]] },
    sea: { name: 'Saltreach Bay', fish: [['sardine', 9], ['mackerel', 6], ['sea_bass', 4], ['puffer_fish', 2], ['swordfish', 1.5], ['old_boot', 1], ['moonray', 0.4]] },
    magma: { name: 'Magma Pools', fish: [['magma_carp', 6], ['cinderfin', 3], ['old_boot', 1], ['ember_koi', 0.4]] },
    sky: { name: 'Cloud Sea', fish: [['cloud_minnow', 8], ['sky_trout', 4], ['wind_marlin', 1.5], ['aurora_fin', 0.3]] },
    lake: { name: 'Quill Lake', fish: [['ink_squid', 6], ['scholar_bass', 3], ['perch', 4], ['lore_pike', 0.4]] },
    oasis: { name: 'Sunscar Oasis', fish: [['sand_catfish', 6], ['oasis_tilapia', 4], ['old_boot', 1], ['mirage_koi', 0.3]] },
    void: { name: 'The Starwell Pool', fish: [['void_eel', 1], ['aurora_fin', 0.4], ['moonray', 0.4]] },
};

// ------------------------------------------------------------------ trade
/** Each market's appetite: below 1 it produces the good (cheap), above 1 it wants it (dear). */
export const MARKETS = {
    hearthmere: { grain_sack: 0.65, wool_bale: 0.7, timber: 0.75, salted_fish: 1.2, iron_bars: 1.25, spice_crate: 1.3, silk_bolt: 1.2, glasswork: 1.15, ink_pots: 1.1 },
    saltreach: { salted_fish: 0.6, pearls: 0.7, timber: 1.25, grain_sack: 1.25, iron_bars: 1.2, incense: 1.2, wool_bale: 1.1 },
    emberfall: { iron_bars: 0.6, glasswork: 0.8, grain_sack: 1.35, salted_fish: 1.3, wool_bale: 1.25, dates: 1.2, timber: 1.1 },
    skyharbor: { sky_amber: 0.65, silk_bolt: 0.8, iron_bars: 1.25, grain_sack: 1.3, spice_crate: 1.25, pearls: 1.25 },
    quillhaven: { ink_pots: 0.6, glasswork: 0.9, pearls: 1.3, sky_amber: 1.35, silk_bolt: 1.25, incense: 1.25, dates: 1.15 },
    sunscar: { spice_crate: 0.6, dates: 0.6, incense: 0.65, glasswork: 0.75, timber: 1.4, salted_fish: 1.3, wool_bale: 1.3, ink_pots: 1.2, sky_amber: 1.2 },
};
/** Which goods each market lists (the ones it neither makes nor wants still trade near their base price). */
export const MARKET_GOODS = {
    hearthmere: ['grain_sack', 'wool_bale', 'timber', 'salted_fish', 'iron_bars', 'spice_crate', 'silk_bolt'],
    saltreach: ['salted_fish', 'pearls', 'timber', 'grain_sack', 'iron_bars', 'incense', 'wool_bale'],
    emberfall: ['iron_bars', 'glasswork', 'grain_sack', 'salted_fish', 'wool_bale', 'dates', 'timber'],
    skyharbor: ['sky_amber', 'silk_bolt', 'iron_bars', 'grain_sack', 'spice_crate', 'pearls'],
    quillhaven: ['ink_pots', 'glasswork', 'pearls', 'sky_amber', 'silk_bolt', 'incense', 'dates'],
    sunscar: ['spice_crate', 'dates', 'incense', 'glasswork', 'timber', 'salted_fish', 'wool_bale', 'ink_pots', 'sky_amber'],
};

// ------------------------------------------------------------------ riddle doors (answer index 0 is right; the view shuffles)
export const RIDDLES = [
    ['The more you take, the more you leave behind. What am I?', ['Footsteps', 'Time', 'Gold']],
    ['I have keys but open no locks, and I sing when I am touched.', ['A harp', 'A gaoler', 'A chest']],
    ['What has roots that nobody sees, is taller than the trees, yet never grows?', ['A mountain', 'An oak', 'A tower']],
    ['I speak without a mouth and hear without ears. Wind brings me to life.', ['An echo', 'A ghost', 'A bell']],
    ['The Hush can take a song, a colour and a name. What can it never take?', ['A song remembered', 'A sword', 'A stone']],
    ['What runs but never walks, has a bed but never sleeps?', ['A river', 'A horse', 'A thief']],
    ['I am always hungry and must be fed; the finger I touch soon turns red.', ['Fire', 'A wolf', 'A thorn']],
    ['Feed me and I live, give me a drink and I die.', ['Fire', 'A seed', 'A slime']],
    ['What can fill a room yet takes up no space?', ['Light', 'Water', 'Smoke']],
    ['The one who makes it sells it; the one who buys it never uses it; the one who uses it never knows.', ['A coffin', 'A crown', 'A map']],
    ['I have cities but no houses, rivers but no water, forests but no trees.', ['A map', 'A dream', 'A painting']],
    ['What breaks when you say its name?', ['Silence', 'A promise', 'Glass']],
    ['Seven sages there were, and six still sing. What did the seventh lose?', ['His voice', 'His staff', 'His way home']],
    ['I am taken from a mine and shut in a wooden case, and nearly everyone uses me.', ['Pencil lead', 'Gold', 'Coal']],
    ['What comes once in a minute, twice in a moment, but never in a thousand years?', ['The letter M', 'A heartbeat', 'A comet']],
    ['The sand in my belly runs only one way, yet the sage of the desert can turn me around.', ['An hourglass', 'A camel', 'A dune']],
];

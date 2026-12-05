// SAGEBOUND — every item. Pure data.
//
// Stackable items live in G.inv as { id: count }. Equipment is unique: G.gear holds instances
// { uid, id, plus, rar, aff: [affix], sock: [gem|null] } made from the bases below.
// `icon` is a cell on an icon sheet (art/icons-*.webp, 8×8 cells) or, before the art loads, an emoji.

const I = (id, name, cat, price, extra = {}) => ({ id, name, cat, price, ...extra });

// ------------------------------------------------------------------ equipment bases
export const WEAPON_TYPES = {
    sword: { name: 'Sword', stat: { atk: 1 }, icon: '🗡' },
    axe: { name: 'Axe', stat: { atk: 1.2, agi: -0.08 }, icon: '🪓' },
    spear: { name: 'Spear', stat: { atk: 1.05, def: 0.2 }, icon: '🔱' },
    dagger: { name: 'Dagger', stat: { atk: 0.8, agi: 0.15 }, crit: 0.08, icon: '🔪' },
    bow: { name: 'Bow', stat: { atk: 0.95, luk: 0.1 }, icon: '🏹' },
    staff: { name: 'Staff', stat: { atk: 0.45, mag: 0.9, res: 0.2 }, icon: '🪄' },
    wand: { name: 'Wand', stat: { atk: 0.3, mag: 1.1, mp: 0.5 }, icon: '✨' },
    mace: { name: 'Mace', stat: { atk: 0.95, res: 0.25 }, icon: '🔨' },
    fist: { name: 'Knuckles', stat: { atk: 0.9, agi: 0.1 }, crit: 0.05, icon: '🥊' },
};
export const ARMOR_TYPES = {
    heavy: { name: 'Plate', stat: { def: 1, res: 0.45, agi: -0.06 }, icon: '🛡' },
    light: { name: 'Leathers', stat: { def: 0.7, res: 0.55, agi: 0.08 }, icon: '🦺' },
    robe: { name: 'Robes', stat: { def: 0.45, res: 1, mag: 0.25 }, icon: '🥻' },
};
/** Seven tiers. power: the weapon's ATK/MAG or the armour's DEF at +0. lv: when a shop starts to sell it. */
export const TIERS = [
    null,
    { name: 'Bronze', wood: 'Oak', cloth: 'Linen', power: 8, lv: 1, price: 60 },
    { name: 'Iron', wood: 'Ashwood', cloth: 'Wool', power: 17, lv: 8, price: 220 },
    { name: 'Steel', wood: 'Yew', cloth: 'Silk', power: 29, lv: 16, price: 640 },
    { name: 'Mithril', wood: 'Moonwood', cloth: 'Moonsilk', power: 44, lv: 26, price: 1500 },
    { name: 'Runic', wood: 'Runewood', cloth: 'Runecloth', power: 62, lv: 34, price: 3400 },
    { name: 'Adamant', wood: 'Elderwood', cloth: 'Starweave', power: 83, lv: 42, price: 7200 },
    { name: 'Starforged', wood: 'Starwood', cloth: 'Aurora', power: 108, lv: 54, price: 15000 },
];
const WOODEN = new Set(['bow', 'staff', 'wand']);
export const EQUIP = {};
for (const [type, T] of Object.entries(WEAPON_TYPES)) {
    for (let t = 1; t < TIERS.length; t++) {
        const tier = TIERS[t];
        const id = `${type}${t}`;
        EQUIP[id] = { id, name: `${WOODEN.has(type) ? tier.wood : tier.name} ${T.name}`, slot: 'weapon', type, tier: t, power: tier.power, price: tier.price, icon: T.icon };
    }
}
for (const [type, T] of Object.entries(ARMOR_TYPES)) {
    for (let t = 1; t < TIERS.length; t++) {
        const tier = TIERS[t];
        const id = `${type}${t}`;
        EQUIP[id] = { id, name: `${type === 'robe' ? tier.cloth : tier.name} ${T.name}`, slot: 'armor', type, tier: t, power: Math.round(tier.power * 0.8), price: Math.round(tier.price * 0.9), icon: T.icon };
    }
}
/** Accessories: flat bonuses (fractions are multipliers) and flags. */
const ACC = (id, name, price, mods, desc, tier = 1) => { EQUIP[id] = { id, name, slot: 'acc', type: 'acc', tier, power: 0, price, mods, desc, icon: '💍' }; };
ACC('power_band', 'Power Band', 300, { atk: 0.1 }, '+10% ATK');
ACC('sage_ring', 'Scholar\'s Ring', 300, { mag: 0.1 }, '+10% MAG');
ACC('swift_boots', 'Swift Boots', 400, { agi: 0.15 }, '+15% AGI');
ACC('iron_bangle', 'Iron Bangle', 260, { def: 0.12 }, '+12% DEF');
ACC('moon_pendant', 'Moon Pendant', 260, { res: 0.12 }, '+12% RES');
ACC('heart_locket', 'Heart Locket', 350, { hp: 0.12 }, '+12% max HP');
ACC('mana_brooch', 'Mana Brooch', 350, { mp: 0.2 }, '+20% max MP');
ACC('lucky_coin', 'Lucky Coin', 500, { luk: 0.3, gold: 0.15 }, '+30% LUK, +15% gold');
ACC('antidote_charm', 'Ward Charm', 600, { immune: ['poison', 'curse'] }, 'Immune to poison and curse', 2);
ACC('star_ribbon', 'Star Ribbon', 4000, { immune: ['poison', 'curse', 'sleep', 'silence', 'blind', 'slow', 'shock', 'frozen'] }, 'Immune to most ailments', 5);
ACC('ember_charm', 'Ember Charm', 700, { elRes: { fire: 0.5 } }, 'Halves Fire damage', 2);
ACC('tide_charm', 'Tide Charm', 700, { elRes: { tide: 0.5 } }, 'Halves Tide damage', 2);
ACC('storm_charm', 'Storm Charm', 700, { elRes: { storm: 0.5 } }, 'Halves Storm damage', 2);
ACC('earth_charm', 'Earth Charm', 700, { elRes: { earth: 0.5 } }, 'Halves Earth damage', 2);
ACC('void_charm', 'Dawn Charm', 2400, { elRes: { shadow: 0.5 } }, 'Halves Shadow damage', 4);
ACC('veteran_medal', 'Veteran\'s Medal', 1600, { xp: 0.25 }, '+25% XP', 3);
ACC('thief_glove', 'Thief\'s Glove', 900, { steal: 0.3 }, 'Steals succeed more often', 2);
ACC('regen_bracelet', 'Regen Bracelet', 2200, { regenTurn: 0.04 }, 'Recover 4% HP every turn', 3);
ACC('focus_lens', 'Focus Lens', 1800, { crit: 0.12 }, '+12% critical', 3);
ACC('echo_earring', 'Echo Earring', 5000, { doubleCast: 0.15 }, '15% chance a spell casts twice', 5);
ACC('crown_of_dawn', 'Crown of Dawn', 0, { atk: 0.15, mag: 0.15, res: 0.15, vsHush: 0.3 }, 'Vesper\'s last gift. +15% ATK/MAG/RES, +30% vs the Hush', 7);
/** The sages' weapons: one each, given when the sage is freed. */
const LEGEND = (id, name, type, power, mods, el, sage) => { EQUIP[id] = { id, name, slot: 'weapon', type, tier: 5, power, price: 0, mods, el, sage, legend: true, icon: WEAPON_TYPES[type].icon }; };
LEGEND('rootheart_bow', 'Rootheart Bow', 'bow', 38, { regenTurn: 0.03, luk: 0.15 }, 'earth', 'forest');
LEGEND('choir_trident', 'Choir Trident', 'spear', 54, { mp: 0.15, res: 0.1 }, 'tide', 'tide');
LEGEND('cinder_hammer', 'Cinderheart Hammer', 'mace', 58, { atk: 0.1 }, 'fire', 'ember');
LEGEND('galecaller', 'Galecaller Blade', 'sword', 74, { agi: 0.2 }, 'storm', 'sky');
LEGEND('quill_of_ages', 'Quill of Ages', 'staff', 86, { mag: 0.15, glyph: 1 }, 'arcane', 'academy');
LEGEND('sunscar_khopesh', 'Sunscar Khopesh', 'dagger', 90, { crit: 0.15, agi: 0.1 }, 'light', 'desert');
LEGEND('star_heart_blade', 'Starheart', 'sword', 140, { atk: 0.15, mag: 0.15 }, 'light', 'starwell');

export const RARITY = [
    { name: 'Common', color: '#d8d8d8', sockets: 0, affixes: 0, mult: 1 },
    { name: 'Fine', color: '#6fe07a', sockets: 1, affixes: 0, mult: 1.08 },
    { name: 'Rare', color: '#5aa8ff', sockets: 1, affixes: 1, mult: 1.15 },
    { name: 'Epic', color: '#c070ff', sockets: 2, affixes: 2, mult: 1.25 },
    { name: 'Legendary', color: '#ffb030', sockets: 3, affixes: 2, mult: 1.35 },
];
export const AFFIXES = {
    mighty: { name: 'Mighty', mods: { atk: 0.1 } },
    wise: { name: 'Wise', mods: { mag: 0.1 } },
    swift: { name: 'Swift', mods: { agi: 0.12 } },
    sturdy: { name: 'Sturdy', mods: { def: 0.12 } },
    warding: { name: 'Warding', mods: { res: 0.12 } },
    vital: { name: 'Vital', mods: { hp: 0.1 } },
    arcane: { name: 'Arcane', mods: { mp: 0.15 } },
    keen: { name: 'Keen', mods: { crit: 0.08 } },
    lucky: { name: 'Lucky', mods: { luk: 0.25 } },
    vampiric: { name: 'Vampiric', mods: { drain: 0.08 } },
    flame: { name: 'of Flame', mods: { el: 'fire' }, weaponOnly: true },
    frost: { name: 'of Frost', mods: { el: 'frost' }, weaponOnly: true },
    storm: { name: 'of Storms', mods: { el: 'storm' }, weaponOnly: true },
    dawn: { name: 'of Dawn', mods: { el: 'light', vsHush: 0.15 }, weaponOnly: true },
};
/** Forging: the cost of +n → +n+1 is ore × FORGE_ORE[n] and gold × the tier price × FORGE_GOLD[n]. Each + adds 7%. */
export const FORGE = { perPlus: 0.07, max: 10, maxNoGift: 6, gold: [0.2, 0.25, 0.3, 0.4, 0.5, 0.6, 0.8, 1, 1.3, 1.6], ore: [1, 1, 2, 2, 3, 3, 4, 5, 6, 8], chance: [1, 1, 1, 0.95, 0.9, 0.8, 0.75, 0.65, 0.55, 0.45] };
/** The ore each tier forges with. */
export const TIER_ORE = [null, 'iron_ore', 'iron_ore', 'star_iron', 'star_iron', 'void_steel', 'void_steel', 'stardust'];

// ------------------------------------------------------------------ gems (socketed)
export const GEMS = {
    ruby: { name: 'Ruby', mods: (g) => ({ atk: 0.04 * g }), desc: 'ATK', color: '#ff4060' },
    sapphire: { name: 'Sapphire', mods: (g) => ({ mag: 0.04 * g }), desc: 'MAG', color: '#4070ff' },
    emerald: { name: 'Emerald', mods: (g) => ({ hp: 0.05 * g }), desc: 'HP', color: '#40e080' },
    topaz: { name: 'Topaz', mods: (g) => ({ agi: 0.05 * g }), desc: 'AGI', color: '#ffc040' },
    diamond: { name: 'Diamond', mods: (g) => ({ def: 0.035 * g, res: 0.035 * g }), desc: 'DEF and RES', color: '#e8f4ff' },
    onyx: { name: 'Onyx', mods: (g) => ({ crit: 0.03 * g }), desc: 'critical', color: '#5a4a70' },
    pearl: { name: 'Pearl', mods: (g) => ({ mp: 0.06 * g }), desc: 'MP', color: '#f4eadc' },
};
export const GEM_GRADE = [null, 'Chipped', 'Clear', 'Flawless'];

// ------------------------------------------------------------------ stackables
export const ITEMS = Object.fromEntries([
    // consumables: heal = HP; mp = MP; pct = fraction of max; tgt like an ability
    I('potion', 'Potion', 'use', 30, { heal: 80, tgt: 'ally', icon: '🧪', desc: 'Restores 80 HP.' }),
    I('hi_potion', 'Hi-Potion', 'use', 140, { heal: 320, tgt: 'ally', icon: '🧪', desc: 'Restores 320 HP.' }),
    I('x_potion', 'X-Potion', 'use', 600, { pct: 1, tgt: 'ally', icon: '🧪', desc: 'Restores all HP.' }),
    I('ether', 'Ether', 'use', 120, { mp: 40, tgt: 'ally', icon: '🔷', desc: 'Restores 40 MP.' }),
    I('hi_ether', 'Hi-Ether', 'use', 480, { mp: 150, tgt: 'ally', icon: '🔷', desc: 'Restores 150 MP.' }),
    I('elixir', 'Elixir', 'use', 2500, { pct: 1, mpPct: 1, tgt: 'ally', icon: '⚗', desc: 'Restores all HP and MP.' }),
    I('antidote', 'Antidote', 'use', 20, { cure: ['poison'], tgt: 'ally', icon: '🌱', desc: 'Cures poison.' }),
    I('remedy', 'Remedy', 'use', 120, { cure: 'all', tgt: 'ally', icon: '💊', desc: 'Cures every ailment.' }),
    I('phoenix', 'Phoenix Feather', 'use', 400, { revive: 0.5, tgt: 'ko', icon: '🪶', desc: 'Revives a fallen ally with half HP.' }),
    I('fire_bomb', 'Fire Bomb', 'use', 90, { dmg: 120, el: 'fire', tgt: 'foes', icon: '💣', desc: 'Fire damage to every foe.' }),
    I('frost_bomb', 'Frost Bomb', 'use', 90, { dmg: 120, el: 'frost', tgt: 'foes', icon: '💣', desc: 'Frost damage to every foe.' }),
    I('storm_bomb', 'Storm Bomb', 'use', 90, { dmg: 120, el: 'storm', tgt: 'foes', icon: '💣', desc: 'Storm damage to every foe.' }),
    I('holy_water', 'Holy Water', 'use', 160, { dmg: 260, el: 'light', tgt: 'foe', icon: '💧', desc: 'Light damage; burns the Hush.' }),
    I('smoke_ball', 'Smoke Ball', 'use', 60, { escape: true, tgt: 'self', icon: '💨', desc: 'Escape from any battle that isn\'t a boss.' }),
    I('tent', 'Tent', 'use', 250, { field: 'tent', icon: '⛺', desc: 'Rest in a dungeon: full HP and MP for the party.' }),
    I('warp_wing', 'Warp Wing', 'use', 180, { field: 'warp', icon: '🕊', desc: 'Leave the dungeon for town at once.' }),
    I('torch', 'Torch', 'use', 25, { field: 'torch', icon: '🔥', desc: 'A wider light for 200 steps; lights braziers.' }),
    I('lockpick', 'Lockpick', 'use', 50, { field: 'pick', icon: '🔑', desc: 'Opens a locked door or chest.' }),
    I('dungeon_key', 'Rusty Key', 'key', 0, { icon: '🗝', desc: 'Opens a locked door on this floor.' }),
    I('gold_pouch', 'Gold Pouch', 'auto', 0, { gold: 1, icon: '💰', desc: 'Coins. Counted at once.' }),
    // materials (region, rarity 1-3)
    I('herb', 'Healing Herb', 'mat', 10, { icon: '🌿', tags: ['herb'] }),
    I('slime_gel', 'Slime Gel', 'mat', 8, { icon: '🟢' }),
    I('mana_dust', 'Mana Dust', 'mat', 20, { icon: '✨' }),
    I('monster_fang', 'Monster Fang', 'mat', 12, { icon: '🦷' }),
    I('monster_hide', 'Monster Hide', 'mat', 14, { icon: '🟫' }),
    I('echo_shard', 'Echo Shard', 'mat', 60, { icon: '🔹', desc: 'A splinter of stolen song. The Arcanum trades rare things for them.' }),
    I('mossy_bark', 'Mossy Bark', 'mat', 10, { icon: '🪵' }),
    I('thornwood_resin', 'Thornwood Resin', 'mat', 25, { icon: '🟠' }),
    I('glowcap', 'Glowcap', 'mat', 18, { icon: '🍄', tags: ['veg'], food: 1 }),
    I('spider_silk', 'Spider Silk', 'mat', 30, { icon: '🕸' }),
    I('heartwood', 'Heartwood', 'mat', 120, { icon: '🪵' }),
    I('gnarl_antler', 'Gnarl Antler', 'mat', 160, { icon: '🦌' }),
    I('verdant_seed', 'Verdant Seed', 'seed', 0, { icon: '🌰', crop: 'sagebloom', desc: 'A seed from the Matriarch\'s heart. Plant it.' }),
    I('sea_glass', 'Sea Glass', 'mat', 20, { icon: '🔷' }),
    I('coral_shard', 'Coral Shard', 'mat', 35, { icon: '🪸' }),
    I('abyss_pearl', 'Abyss Pearl', 'mat', 200, { icon: '⚪' }),
    I('storm_cell', 'Storm Cell', 'mat', 45, { icon: '⚡' }),
    I('jelly_gel', 'Jelly Gel', 'mat', 25, { icon: '🟣' }),
    I('angler_lure', 'Angler Lure', 'mat', 180, { icon: '💡' }),
    I('choir_bell_shard', 'Choir Bell Shard', 'mat', 400, { icon: '🔔' }),
    I('ember_dust', 'Ember Dust', 'mat', 22, { icon: '🔸' }),
    I('fire_opal', 'Fire Opal', 'mat', 150, { icon: '🔴' }),
    I('obsidian', 'Obsidian', 'mat', 40, { icon: '⬛' }),
    I('iron_ore', 'Iron Ore', 'mat', 30, { icon: '⛏' }),
    I('star_iron', 'Star Iron', 'mat', 160, { icon: '🌠' }),
    I('bat_wing', 'Ember Bat Wing', 'mat', 18, { icon: '🦇' }),
    I('drake_scale', 'Drake Scale', 'mat', 220, { icon: '🐉' }),
    I('forge_core', 'Forge Core', 'mat', 600, { icon: '🔥' }),
    I('wind_crystal', 'Wind Crystal', 'mat', 50, { icon: '💠' }),
    I('storm_feather', 'Storm Feather', 'mat', 40, { icon: '🪶' }),
    I('cloud_wool', 'Cloud Wool', 'mat', 45, { icon: '☁' }),
    I('silk_cloth', 'Silk Cloth', 'mat', 60, { icon: '🧵' }),
    I('roc_plume', 'Roc Plume', 'mat', 280, { icon: '🪶' }),
    I('seraph_halo', 'Seraph Halo', 'mat', 700, { icon: '😇' }),
    I('ink_vial', 'Ink Vial', 'mat', 40, { icon: '🖋' }),
    I('vellum', 'Vellum', 'mat', 45, { icon: '📜' }),
    I('rune_chip', 'Rune Chip', 'mat', 90, { icon: '🔣' }),
    I('brass_gear', 'Brass Gear', 'mat', 70, { icon: '⚙' }),
    I('marble', 'Marble', 'mat', 60, { icon: '🪨' }),
    I('lexicon_page', 'Lexicon Page', 'mat', 320, { icon: '📃' }),
    I('blank_codex', 'Blank Codex', 'mat', 900, { icon: '📘' }),
    I('scarab_shell', 'Scarab Shell', 'mat', 70, { icon: '🪲' }),
    I('serpent_skin', 'Serpent Skin', 'mat', 80, { icon: '🐍' }),
    I('ancient_linen', 'Ancient Linen', 'mat', 75, { icon: '🧻' }),
    I('glass_shard', 'Glass Shard', 'mat', 60, { icon: '🔷' }),
    I('mirage_essence', 'Mirage Essence', 'mat', 140, { icon: '🌫' }),
    I('scorpion_tail', 'Scorpion Tail', 'mat', 90, { icon: '🦂' }),
    I('sun_crystal', 'Sun Crystal', 'mat', 260, { icon: '🔆' }),
    I('sphinx_riddle', 'Sphinx Riddle-Stone', 'mat', 420, { icon: '🗿' }),
    I('eternal_sand', 'Eternal Sand', 'mat', 1000, { icon: '⏳' }),
    I('void_steel', 'Void Steel', 'mat', 400, { icon: '🔩' }),
    I('void_dust', 'Void Dust', 'mat', 160, { icon: '🌑' }),
    I('sage_gem', 'Sage Gem', 'mat', 1500, { icon: '💎', desc: 'Polishes any gem up a grade at the Workshop.' }),
    I('stardust', 'Stardust', 'mat', 500, { icon: '🌟' }),
    I('star_heart', 'Star Heart', 'mat', 5000, { icon: '💫' }),
    // gems: id = gem + grade
    ...Object.keys(GEMS).flatMap((g) => [1, 2, 3].map((n) => I(`${g}${n}`, `${GEM_GRADE[n]} ${GEMS[g].name}`, 'gem', [0, 120, 600, 2400][n], { gem: g, grade: n, icon: '💎' }))),
    // glyph components (inscribed into spells at the Arcanum)
    ...Object.entries({ amplify: 300, spread: 380, echo: 600, siphon: 350, linger: 300, thrift: 280, hex: 260, ward: 320, pierce: 480 }).map(([g, p]) => I(`glyph_${g}`, `${g[0].toUpperCase() + g.slice(1)} Glyph`, 'glyph', p, { glyph: g, icon: '🔯' })),
    ...['fire', 'frost', 'storm', 'earth', 'tide', 'gale', 'light', 'shadow'].map((e) => I(`glyph_infuse_${e}`, `${e[0].toUpperCase() + e.slice(1)} Infusion`, 'glyph', 240, { glyph: `infuse_${e}`, icon: '🔯' })),
    // ---------------------------------------------------------------- food
    // seeds: crop, days to grow, regrow days (0 = once)
    I('turnip_seed', 'Turnip Seeds', 'seed', 10, { crop: 'turnip', icon: '🌱' }),
    I('potato_seed', 'Potato Seeds', 'seed', 15, { crop: 'potato', icon: '🌱' }),
    I('carrot_seed', 'Carrot Seeds', 'seed', 15, { crop: 'carrot', icon: '🌱' }),
    I('wheat_seed', 'Wheat Seeds', 'seed', 12, { crop: 'wheat', icon: '🌱' }),
    I('tomato_seed', 'Tomato Seeds', 'seed', 30, { crop: 'tomato', icon: '🌱' }),
    I('pumpkin_seed', 'Pumpkin Seeds', 'seed', 50, { crop: 'pumpkin', icon: '🌱' }),
    I('pepper_seed', 'Ember Pepper Seeds', 'seed', 60, { crop: 'ember_pepper', icon: '🌱' }),
    I('frostberry_seed', 'Frostberry Seeds', 'seed', 70, { crop: 'frostberry', icon: '🌱' }),
    I('sunfruit_seed', 'Sunfruit Seeds', 'seed', 90, { crop: 'sunfruit', icon: '🌱' }),
    I('moonmelon_seed', 'Moonmelon Seeds', 'seed', 140, { crop: 'moonmelon', icon: '🌱' }),
    I('starbean_seed', 'Starbean Seeds', 'seed', 400, { crop: 'starbean', icon: '🌱' }),
    I('glowcap_spore', 'Glowcap Spores', 'seed', 40, { crop: 'glowcap', icon: '🌱' }),
    // crops
    I('turnip', 'Turnip', 'crop', 25, { tags: ['veg'], icon: '🥬' }),
    I('potato', 'Potato', 'crop', 30, { tags: ['veg'], icon: '🥔' }),
    I('carrot', 'Carrot', 'crop', 30, { tags: ['veg'], icon: '🥕' }),
    I('wheat', 'Wheat', 'crop', 25, { tags: ['grain'], icon: '🌾' }),
    I('tomato', 'Tomato', 'crop', 35, { tags: ['veg', 'fruit'], icon: '🍅' }),
    I('pumpkin', 'Pumpkin', 'crop', 120, { tags: ['veg'], icon: '🎃' }),
    I('ember_pepper', 'Ember Pepper', 'crop', 70, { tags: ['spice', 'veg'], icon: '🌶' }),
    I('frostberry', 'Frostberry', 'crop', 70, { tags: ['fruit'], icon: '🫐' }),
    I('sunfruit', 'Sunfruit', 'crop', 90, { tags: ['fruit'], icon: '🍑' }),
    I('moonmelon', 'Moonmelon', 'crop', 260, { tags: ['fruit'], icon: '🍈' }),
    I('starbean', 'Starbean', 'crop', 600, { tags: ['veg'], icon: '🫘' }),
    I('sagebloom', 'Sagebloom', 'crop', 300, { tags: ['herb'], icon: '🌸', desc: 'The Matriarch\'s seed, grown. Cooks into wonders.' }),
    // pantry (the Tavern sells these)
    I('rice', 'Rice', 'ingr', 8, { tags: ['grain'], icon: '🍚' }),
    I('flour', 'Flour', 'ingr', 8, { tags: ['grain'], icon: '🌾' }),
    I('egg', 'Egg', 'ingr', 10, { tags: ['egg'], icon: '🥚' }),
    I('milk', 'Milk', 'ingr', 12, { tags: ['dairy'], icon: '🥛' }),
    I('butter', 'Butter', 'ingr', 18, { tags: ['dairy'], icon: '🧈' }),
    I('salt', 'Salt', 'ingr', 4, { tags: ['spice'], icon: '🧂' }),
    I('honey', 'Honey', 'ingr', 22, { tags: ['sweet'], icon: '🍯' }),
    I('spices', 'Desert Spices', 'ingr', 30, { tags: ['spice'], icon: '🌰' }),
    // meat (monster drops)
    I('boar_meat', 'Boar Meat', 'meat', 30, { tags: ['meat'], icon: '🍖' }),
    I('crab_claw', 'Crab Claw', 'meat', 40, { tags: ['meat', 'sea'], icon: '🦀' }),
    I('eel_fillet', 'Eel Fillet', 'meat', 45, { tags: ['fish'], icon: '🐟' }),
    I('salamander_tail', 'Salamander Tail', 'meat', 50, { tags: ['meat', 'spice'], icon: '🦎' }),
    I('ram_meat', 'Cloud Ram Chop', 'meat', 60, { tags: ['meat'], icon: '🍖' }),
    // fish: diff 1-10 (how hard to reel), w: how often it bites at its spot
    I('minnow', 'Minnow', 'fish', 8, { tags: ['fish'], diff: 1, w: 10, icon: '🐟' }),
    I('perch', 'Perch', 'fish', 22, { tags: ['fish'], diff: 3, w: 6, icon: '🐟' }),
    I('carp', 'River Carp', 'fish', 35, { tags: ['fish'], diff: 4, w: 4, icon: '🐟' }),
    I('golden_carp', 'Golden Carp', 'fish', 400, { tags: ['fish'], diff: 8, w: 0.5, icon: '🐠' }),
    I('old_boot', 'Old Boot', 'junk', 1, { diff: 1, w: 2, icon: '🥾' }),
    I('sardine', 'Sardine', 'fish', 15, { tags: ['fish', 'sea'], diff: 2, w: 9, icon: '🐟' }),
    I('mackerel', 'Mackerel', 'fish', 30, { tags: ['fish', 'sea'], diff: 3, w: 6, icon: '🐟' }),
    I('sea_bass', 'Sea Bass', 'fish', 60, { tags: ['fish', 'sea'], diff: 5, w: 4, icon: '🐟' }),
    I('swordfish', 'Swordfish', 'fish', 160, { tags: ['fish', 'sea'], diff: 7, w: 1.5, icon: '🐡' }),
    I('moonray', 'Moonray', 'fish', 700, { tags: ['fish', 'sea'], diff: 9, w: 0.4, icon: '🐠' }),
    I('puffer_fish', 'Puffer Fish', 'fish', 50, { tags: ['fish', 'sea'], diff: 4, w: 2, icon: '🐡' }),
    I('magma_carp', 'Magma Carp', 'fish', 90, { tags: ['fish', 'spice'], diff: 5, w: 6, icon: '🐟' }),
    I('cinderfin', 'Cinderfin', 'fish', 150, { tags: ['fish', 'spice'], diff: 6, w: 3, icon: '🐠' }),
    I('ember_koi', 'Ember Koi', 'fish', 900, { tags: ['fish'], diff: 9, w: 0.4, icon: '🐠' }),
    I('cloud_minnow', 'Cloud Minnow', 'fish', 40, { tags: ['fish'], diff: 3, w: 8, icon: '🐟' }),
    I('sky_trout', 'Sky Trout', 'fish', 110, { tags: ['fish'], diff: 5, w: 4, icon: '🐟' }),
    I('wind_marlin', 'Wind Marlin', 'fish', 260, { tags: ['fish'], diff: 7, w: 1.5, icon: '🐡' }),
    I('aurora_fin', 'Aurora Fin', 'fish', 1100, { tags: ['fish'], diff: 10, w: 0.3, icon: '🐠' }),
    I('ink_squid', 'Ink Squid', 'fish', 70, { tags: ['fish'], diff: 4, w: 6, icon: '🦑' }),
    I('scholar_bass', 'Scholar Bass', 'fish', 130, { tags: ['fish'], diff: 6, w: 3, icon: '🐟' }),
    I('lore_pike', 'Lore Pike', 'fish', 800, { tags: ['fish'], diff: 9, w: 0.4, icon: '🐠' }),
    I('sand_catfish', 'Sand Catfish', 'fish', 80, { tags: ['fish'], diff: 4, w: 6, icon: '🐟' }),
    I('oasis_tilapia', 'Oasis Tilapia', 'fish', 120, { tags: ['fish'], diff: 5, w: 4, icon: '🐟' }),
    I('mirage_koi', 'Mirage Koi', 'fish', 1000, { tags: ['fish'], diff: 10, w: 0.3, icon: '🐠' }),
    I('void_eel', 'Void Eel', 'fish', 1500, { tags: ['fish'], diff: 10, w: 1, icon: '🐍' }),
    // bait and rods (rods are key items: the best one owned is used)
    I('worm_bait', 'Worm Bait', 'bait', 5, { bait: 1, icon: '🪱' }),
    I('shrimp_bait', 'Shrimp Bait', 'bait', 25, { bait: 2, icon: '🦐' }),
    I('glow_bait', 'Glowbug Bait', 'bait', 80, { bait: 3, icon: '🪲' }),
    I('rod1', 'Bamboo Rod', 'rod', 50, { rod: 1, icon: '🎣' }),
    I('rod2', 'Oak Rod', 'rod', 600, { rod: 2, icon: '🎣' }),
    I('rod3', 'Steel Rod', 'rod', 3000, { rod: 3, icon: '🎣' }),
    I('rod4', 'Sage Rod', 'rod', 12000, { rod: 4, icon: '🎣' }),
    I('fertilizer', 'Fertilizer', 'mat', 40, { icon: '💩', desc: 'Plant with it: the crop grows a day faster and yields one more.' }),
    I('watering_can2', 'Copper Sprinkler', 'key', 2000, { icon: '🚿', desc: 'Waters every plot each morning.' }),
    // ---------------------------------------------------------------- trade goods
    I('grain_sack', 'Grain Sacks', 'trade', 40, { icon: '🌾' }),
    I('wool_bale', 'Wool Bales', 'trade', 60, { icon: '🐑' }),
    I('timber', 'Timber', 'trade', 50, { icon: '🪵' }),
    I('salted_fish', 'Salted Fish', 'trade', 45, { icon: '🐟' }),
    I('pearls', 'Pearls', 'trade', 220, { icon: '⚪' }),
    I('iron_bars', 'Iron Bars', 'trade', 120, { icon: '🔩' }),
    I('glasswork', 'Glasswork', 'trade', 160, { icon: '🏺' }),
    I('silk_bolt', 'Silk Bolts', 'trade', 260, { icon: '🧵' }),
    I('ink_pots', 'Ink Pots', 'trade', 90, { icon: '🖋' }),
    I('spice_crate', 'Spice Crates', 'trade', 180, { icon: '🌶' }),
    I('dates', 'Dates', 'trade', 70, { icon: '🌴' }),
    I('incense', 'Incense', 'trade', 150, { icon: '🪔' }),
    I('sky_amber', 'Sky Amber', 'trade', 340, { icon: '🟡' }),
].map((it) => [it.id, it]));

// meals are generated from RECIPES (data/recipes.js) and added to ITEMS there

/** Crops: days to grow, days to regrow after a harvest (0 = the plant is gone), seasons are not modelled. */
export const CROPS = {
    turnip: { days: 3, regrow: 0, yield: 2 },
    potato: { days: 4, regrow: 0, yield: 3 },
    carrot: { days: 3, regrow: 0, yield: 2 },
    wheat: { days: 4, regrow: 0, yield: 3 },
    tomato: { days: 5, regrow: 3, yield: 2 },
    pumpkin: { days: 7, regrow: 0, yield: 1 },
    ember_pepper: { days: 5, regrow: 3, yield: 2 },
    frostberry: { days: 5, regrow: 3, yield: 3 },
    sunfruit: { days: 6, regrow: 4, yield: 2 },
    moonmelon: { days: 8, regrow: 0, yield: 1 },
    starbean: { days: 10, regrow: 5, yield: 2 },
    glowcap: { days: 4, regrow: 2, yield: 2 },
    sagebloom: { days: 6, regrow: 6, yield: 1 },
};

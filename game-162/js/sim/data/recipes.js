// SAGEBOUND — cooking, crafting, alchemy, glyph-craft and the smith's masterworks. Pure data.
//
// Cooking: pick one to three ingredients. A meal recipe lists what it needs; each need is an item id or a tag
// ('#fish', '#veg', ...). The ingredients must cover the needs exactly, one ingredient per need. The most specific
// recipe wins (most item-id needs, then most needs). Nothing matches: Mystery Stew. A recipe is written into the
// cookbook the first time it is cooked.
//
// A meal heals the party (heal: fraction of max HP) and puts a buff on it for the next `battles` battles
// (mods as in equipment: atk/mag/def/res/agi fractions, xp/gold/drop bonuses). One meal buff at a time.

import { ITEMS } from './items.js';

const ML = (id, name, needs, heal, mods, battles, price, desc) => ({ id, name, needs, heal, mods, battles, price, desc });

export const MEALS = [
    ML('mystery_stew', 'Mystery Stew', null, 0.15, {}, 0, 5, 'It is food. Probably.'),
    ML('roast_veg', 'Roast Vegetables', ['#veg', '#veg'], 0.25, { def: 0.05 }, 3, 40, 'Crisp at the edges.'),
    ML('grilled_fish', 'Grilled Fish', ['#fish', 'salt'], 0.3, { agi: 0.06 }, 3, 50, 'Charred skin, salt, a squeeze of nothing.'),
    ML('boar_steak', 'Boar Steak', ['boar_meat', 'salt'], 0.35, { atk: 0.08 }, 4, 70, 'Thick-cut and seared.'),
    ML('veg_soup', 'Hearth Soup', ['#veg', '#veg', 'milk'], 0.4, { res: 0.08 }, 4, 70, 'Maribel\'s recipe. Warms you to the boots.'),
    ML('bread', 'Farmhouse Bread', ['flour', 'butter'], 0.2, { def: 0.04 }, 3, 30, 'Still warm.'),
    ML('pancakes', 'Honey Pancakes', ['flour', 'egg', 'honey'], 0.3, { xp: 0.1 }, 5, 90, 'Stacked high, glistening.'),
    ML('omelette', 'Herb Omelette', ['egg', '#herb'], 0.3, { mag: 0.06 }, 4, 60, 'Fluffy and green-flecked.'),
    ML('fried_rice', 'Fried Rice', ['rice', 'egg', '#veg'], 0.4, { atk: 0.05, mag: 0.05 }, 5, 80, 'A traveller\'s staple.'),
    ML('fish_stew', 'Fisher\'s Stew', ['#fish', '#veg', 'milk'], 0.5, { def: 0.08, res: 0.05 }, 5, 110, 'Old Odo swears by it.'),
    ML('crab_cakes', 'Crab Cakes', ['crab_claw', 'flour', 'egg'], 0.45, { def: 0.12 }, 5, 140, 'Golden, flaky, a little smug.'),
    ML('eel_kabayaki', 'Glazed Eel', ['eel_fillet', 'honey', 'rice'], 0.5, { agi: 0.12 }, 5, 160, 'Sticky-sweet, quick to the blood.'),
    ML('fire_chili', 'Ember Chili', ['ember_pepper', 'boar_meat', '#veg'], 0.45, { atk: 0.14 }, 5, 170, 'Do not breathe near the torches.'),
    ML('salamander_skewer', 'Salamander Skewer', ['salamander_tail', '#spice'], 0.4, { atk: 0.1, elRes: { fire: 0.3 } }, 5, 150, 'Hot inside and out.'),
    ML('frostberry_tart', 'Frostberry Tart', ['frostberry', 'flour', 'butter'], 0.35, { mag: 0.12 }, 5, 160, 'It frosts your breath.'),
    ML('ram_roast', 'Cloud Ram Roast', ['ram_meat', '#veg', '#herb'], 0.55, { hp: 0.1, def: 0.06 }, 6, 220, 'So tender it floats.'),
    ML('pumpkin_pie', 'Pumpkin Pie', ['pumpkin', 'flour', 'egg'], 0.5, { res: 0.12, gold: 0.15 }, 6, 220, 'A Hearthmere harvest classic.'),
    ML('sunfruit_salad', 'Sunfruit Salad', ['sunfruit', '#fruit', 'honey'], 0.45, { agi: 0.1, crit: 0.05 }, 6, 200, 'Bright as noon.'),
    ML('glowcap_risotto', 'Glowcap Risotto', ['glowcap', 'rice', 'butter'], 0.45, { mag: 0.1, mp: 0.1 }, 6, 190, 'It glows faintly in the dark.'),
    ML('spiced_dates', 'Spiced Dates', ['dates', 'spices'], 0.3, { agi: 0.08, luk: 0.2 }, 5, 140, 'A Sunscar sweet.'),
    ML('seafood_paella', 'Saltreach Paella', ['rice', '#sea', '#sea'], 0.6, { atk: 0.08, def: 0.08 }, 6, 240, 'Big enough for the whole party.'),
    ML('moonmelon_sorbet', 'Moonmelon Sorbet', ['moonmelon', 'honey', 'milk'], 0.5, { mag: 0.15, res: 0.1 }, 7, 380, 'Cool and silver-pale.'),
    ML('koi_sashimi', 'Ember Koi Sashimi', ['ember_koi', 'rice'], 0.7, { atk: 0.2, mag: 0.2 }, 8, 1600, 'Legendary. Hardly anyone has tasted it.'),
    ML('aurora_feast', 'Aurora Feast', ['aurora_fin', '#veg', '#spice'], 0.8, { atk: 0.15, mag: 0.15, agi: 0.15 }, 8, 2000, 'It shimmers green and violet.'),
    ML('lore_pike_pie', 'Scholar\'s Pie', ['lore_pike', 'flour', 'butter'], 0.6, { xp: 0.3, mag: 0.1 }, 8, 1400, 'Eaten in libraries, against the rules.'),
    ML('mirage_curry', 'Mirage Curry', ['mirage_koi', 'rice', 'spices'], 0.7, { agi: 0.2, crit: 0.1 }, 8, 1800, 'You see things. Good things.'),
    ML('starbean_stew', 'Starbean Stew', ['starbean', '#veg', '#veg'], 0.8, { hp: 0.15, mp: 0.15 }, 8, 1200, 'Twinkles in the spoon.'),
    ML('sagebloom_tea', 'Sagebloom Tea', ['sagebloom', 'honey'], 1.0, { atk: 0.1, mag: 0.1, def: 0.1, res: 0.1, xp: 0.2 }, 10, 900, 'The Matriarch\'s flower, steeped. Sylvara\'s favourite.'),
    ML('golden_carp_feast', 'Golden Carp Feast', ['golden_carp', '#veg', 'butter'], 0.7, { gold: 0.5, drop: 0.3 }, 10, 1200, 'Fortune favours the full.'),
    ML('void_eel_broth', 'Void Eel Broth', ['void_eel', '#spice', '#herb'], 1.0, { atk: 0.2, mag: 0.2, def: 0.15, res: 0.15, vsHush: 0.2 }, 10, 3000, 'Tastes of nothing at all, then of everything.'),
    ML('turnip_mash', 'Buttered Turnip Mash', ['turnip', 'butter'], 0.25, { hp: 0.05 }, 3, 35, 'Comfort in a bowl.'),
    ML('carrot_cake', 'Carrot Cake', ['carrot', 'flour', 'honey'], 0.3, { luk: 0.25, drop: 0.1 }, 5, 90, 'Lucky, they say.'),
    ML('potato_gratin', 'Potato Gratin', ['potato', 'milk', 'butter'], 0.4, { def: 0.08, hp: 0.05 }, 5, 90, 'Golden crust, soft heart.'),
    ML('tomato_soup', 'Tomato Soup', ['tomato', '#herb'], 0.3, { res: 0.06 }, 4, 60, 'Red and righteous.'),
];
/** A meal is also an item, so it can be carried, eaten later and sold. */
for (const m of MEALS) ITEMS[m.id] = { id: m.id, name: m.name, cat: 'meal', price: m.price, icon: '🍲', desc: m.desc, meal: true };

/** Recipe item ids and tags, so the cooking UI can show what an ingredient counts as. */
export function ingredientTags(id) {
    const it = ITEMS[id];
    return it ? (it.tags || []) : [];
}
export const COOKABLE = new Set(['crop', 'ingr', 'meat', 'fish', 'mat', 'trade']);

// ------------------------------------------------------------------ crafting
/** { out, n, needs: {item: count}, gold, sages: sages freed needed, at: where it is made } */
const C = (at, out, needs, gold = 0, sages = 0, n = 1, extra = {}) => ({ id: `${at}:${out}`, at, out, n, needs, gold, sages, ...extra });

export const CRAFTS = [
    // ---------------------------------------------------------------- Apothecary: alchemy
    C('apothecary', 'potion', { herb: 2 }, 0, 0, 2),
    C('apothecary', 'hi_potion', { herb: 2, slime_gel: 1, glowcap: 1 }, 20, 1, 2),
    C('apothecary', 'x_potion', { herb: 3, jelly_gel: 2, sun_crystal: 1 }, 80, 4),
    C('apothecary', 'ether', { mana_dust: 2 }, 10),
    C('apothecary', 'hi_ether', { mana_dust: 3, abyss_pearl: 1 }, 60, 2),
    C('apothecary', 'elixir', { sagebloom: 1, mana_dust: 3, herb: 3 }, 200, 1),
    C('apothecary', 'antidote', { herb: 1, mossy_bark: 1 }, 0, 0, 3),
    C('apothecary', 'remedy', { herb: 2, glowcap: 1, honey: 1 }, 10),
    C('apothecary', 'phoenix', { storm_feather: 1, herb: 2, fire_opal: 1 }, 50, 1),
    C('apothecary', 'fire_bomb', { ember_dust: 2, slime_gel: 1 }, 10, 0, 2),
    C('apothecary', 'frost_bomb', { frostberry: 2, jelly_gel: 1 }, 10, 0, 2),
    C('apothecary', 'storm_bomb', { storm_cell: 1, slime_gel: 1 }, 10, 0, 2),
    C('apothecary', 'holy_water', { sun_crystal: 1, sea_glass: 1 }, 30, 2, 2),
    C('apothecary', 'smoke_ball', { glowcap: 1, ember_dust: 1 }, 5, 0, 2),
    // ---------------------------------------------------------------- Workshop: tools, accessories, upgrades
    C('workshop', 'lockpick', { iron_ore: 1 }, 5, 0, 3),
    C('workshop', 'torch', { mossy_bark: 1, ember_dust: 1 }, 0, 0, 3),
    C('workshop', 'tent', { cloud_wool: 1, timber: 1 }, 20),
    C('workshop', 'warp_wing', { storm_feather: 2, mana_dust: 1 }, 20, 1, 2),
    C('workshop', 'fertilizer', { mossy_bark: 1, slime_gel: 1 }, 0, 0, 3),
    C('workshop', 'shrimp_bait', { crab_claw: 1 }, 0, 0, 5),
    C('workshop', 'glow_bait', { glowcap: 1, jelly_gel: 1 }, 0, 0, 5),
    C('workshop', 'power_band', { monster_fang: 3, iron_ore: 2 }, 100),
    C('workshop', 'sage_ring', { mana_dust: 3, sea_glass: 2 }, 100),
    C('workshop', 'iron_bangle', { iron_ore: 3, monster_hide: 2 }, 80),
    C('workshop', 'moon_pendant', { sea_glass: 2, spider_silk: 2 }, 80),
    C('workshop', 'heart_locket', { heartwood: 1, coral_shard: 2 }, 120, 1),
    C('workshop', 'mana_brooch', { abyss_pearl: 1, mana_dust: 3 }, 120, 1),
    C('workshop', 'swift_boots', { monster_hide: 3, storm_feather: 2 }, 150, 1),
    C('workshop', 'lucky_coin', { gnarl_antler: 1, fire_opal: 1 }, 200, 1),
    C('workshop', 'thief_glove', { spider_silk: 3, bat_wing: 2 }, 200, 2),
    C('workshop', 'antidote_charm', { serpent_skin: 2, herb: 4 }, 200, 3),
    C('workshop', 'ember_charm', { fire_opal: 1, obsidian: 2 }, 200, 2),
    C('workshop', 'tide_charm', { abyss_pearl: 1, coral_shard: 2 }, 200, 2),
    C('workshop', 'storm_charm', { storm_cell: 2, wind_crystal: 1 }, 200, 2),
    C('workshop', 'earth_charm', { obsidian: 2, scarab_shell: 1 }, 200, 3),
    C('workshop', 'void_charm', { void_dust: 3, sun_crystal: 1 }, 800, 6),
    C('workshop', 'veteran_medal', { drake_scale: 1, gnarl_antler: 1, roc_plume: 1 }, 600, 4),
    C('workshop', 'focus_lens', { glass_shard: 3, sun_crystal: 1, brass_gear: 2 }, 600, 4),
    C('workshop', 'regen_bracelet', { heartwood: 2, choir_bell_shard: 1 }, 800, 4),
    C('workshop', 'star_ribbon', { seraph_halo: 1, silk_cloth: 3, stardust: 1 }, 2000, 6),
    C('workshop', 'echo_earring', { echo_shard: 20, lexicon_page: 1, eternal_sand: 1 }, 3000, 6),
    // gems: three of a grade make one of the next (the Sage Gem polish is a Workshop action)
    ...['ruby', 'sapphire', 'emerald', 'topaz', 'diamond', 'onyx', 'pearl'].flatMap((g) => [
        C('workshop', `${g}2`, { [`${g}1`]: 3 }, 50),
        C('workshop', `${g}3`, { [`${g}2`]: 3 }, 400, 3),
    ]),
    // upgrades (special: handled by sim/life.js, not added to the inventory)
    C('workshop', 'up_plots', { timber: 4, iron_ore: 4 }, 600, 1, 1, { special: 'plots', name: 'Farm Extension', desc: 'Nine more farm plots.' }),
    C('workshop', 'watering_can2', { brass_gear: 3, iron_bars: 2, sea_glass: 2 }, 1500, 4),
    C('workshop', 'up_cargo', { timber: 6, wool_bale: 4, iron_bars: 2 }, 800, 1, 1, { special: 'cargo', name: 'Caravan Wagon', desc: 'Carry 30 more trade goods.' }),
    C('workshop', 'up_skylark', { forge_core: 1, choir_bell_shard: 1, spider_silk: 4 }, 0, 0, 1, { special: 'skylark', name: 'The Skylark', desc: 'A sky-skiff, to sail the wind up to Gale Spire.', story: true }),
    // ---------------------------------------------------------------- Arcanum: glyph-craft
    C('arcanum', 'glyph_amplify', { mana_dust: 3, fire_opal: 1 }, 80),
    C('arcanum', 'glyph_thrift', { mana_dust: 3, sea_glass: 1 }, 60),
    C('arcanum', 'glyph_hex', { mana_dust: 2, spider_silk: 1 }, 60),
    C('arcanum', 'glyph_linger', { mana_dust: 2, thornwood_resin: 1 }, 60),
    C('arcanum', 'glyph_ward', { mana_dust: 2, coral_shard: 1 }, 60),
    C('arcanum', 'glyph_siphon', { mana_dust: 3, jelly_gel: 1 }, 80, 1),
    C('arcanum', 'glyph_spread', { mana_dust: 4, wind_crystal: 1 }, 120, 2),
    C('arcanum', 'glyph_pierce', { mana_dust: 4, rune_chip: 1 }, 120, 3),
    C('arcanum', 'glyph_echo', { mana_dust: 5, echo_shard: 3 }, 200, 2),
    C('arcanum', 'glyph_infuse_fire', { mana_dust: 2, ember_dust: 2 }, 40),
    C('arcanum', 'glyph_infuse_frost', { mana_dust: 2, frostberry: 1 }, 40),
    C('arcanum', 'glyph_infuse_storm', { mana_dust: 2, storm_cell: 1 }, 40),
    C('arcanum', 'glyph_infuse_earth', { mana_dust: 2, obsidian: 1 }, 40),
    C('arcanum', 'glyph_infuse_tide', { mana_dust: 2, sea_glass: 1 }, 40),
    C('arcanum', 'glyph_infuse_gale', { mana_dust: 2, wind_crystal: 1 }, 40),
    C('arcanum', 'glyph_infuse_light', { mana_dust: 2, sun_crystal: 1 }, 60),
    C('arcanum', 'glyph_infuse_shadow', { mana_dust: 2, void_dust: 1 }, 60),
];
export const CRAFT_BY_ID = Object.fromEntries(CRAFTS.map((c) => [c.id, c]));

/**
 * Masterworks at the Smithy: forge a new weapon or armour of a tier you can buy, from ore and a monster trophy.
 * The result is at least Rare. needs: ore of the tier (TIER_ORE) × ore, plus one trophy material of the list.
 */
export const MASTERWORK = { ore: 4, goldMul: 0.6, trophies: ['monster_fang', 'gnarl_antler', 'heartwood', 'angler_lure', 'drake_scale', 'roc_plume', 'lexicon_page', 'sphinx_riddle', 'void_steel', 'star_heart'] };

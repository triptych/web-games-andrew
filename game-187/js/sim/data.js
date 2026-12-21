// Aetherial Genesis — the content tables. Pure data, shared by the sim, the view, the tests and the art prompts
// (dev/art/prompts.mjs builds every fal prompt from the `art` fields here, so the pictures match the game).

// ------------------------------------------------------------------ the world
// Tile biomes. 0 is the misty void the goddess starts over; 5 is the obsidian the Chaos Lord raises.
export const BIOME = { VOID: 0, OCEAN: 1, PLAINS: 2, FOREST: 3, MOUNTAIN: 4, OBSIDIAN: 5 };
export const BIOME_NAMES = ['Void', 'Ocean', 'Plains', 'Forest', 'Mountain', 'Obsidian'];
export const BIOME_KEYS = ['void', 'ocean', 'plains', 'forest', 'mountain', 'obsidian'];

// Genesis tools. step: which creation step offers it; on: the biomes it can be placed on.
export const TOOLS = {
    ocean: { step: 1, biome: BIOME.OCEAN, name: 'Ocean', desc: 'Deep blue waters. The Water Dragon dwells here.' },
    plains: { step: 1, biome: BIOME.PLAINS, name: 'Plains', desc: 'Open meadows where mortals can settle.' },
    forest: { step: 1, biome: BIOME.FOREST, name: 'Forest', desc: 'Old woods. The Forest Stag wanders them.' },
    mountain: { step: 1, biome: BIOME.MOUNTAIN, name: 'Mountain', desc: 'High peaks. The Phoenix nests on their fire.' },
    herb: { step: 2, feat: 'herb', on: [BIOME.PLAINS, BIOME.FOREST], name: 'Glowherb', desc: 'Each morning a herb ripens: a Healing Herb for battle.' },
    tree: { step: 2, feat: 'tree', on: [BIOME.PLAINS, BIOME.FOREST], name: 'Ancient Tree', desc: 'Worships too: sheds motes at night, and Aether Sap at dawn.' },
    beast: { step: 2, feat: 'beast', on: [BIOME.PLAINS, BIOME.FOREST, BIOME.MOUNTAIN], name: 'Wildlife', desc: 'Game for hunters: villages nearby grow faster.' },
    village: { step: 3, feat: 'village', on: [BIOME.PLAINS, BIOME.FOREST], name: 'Village', desc: 'The first mortals. They pray to you each night.' },
};

// ------------------------------------------------------------------ heroes
// g: growth per level. spells: [id, level learned]. art: sprite prompt (stands on the right, faces left).
export const CLASSES = {
    warrior: {
        name: 'Warrior', hero: 'Brannoc', hp: 62, mp: 8, atk: 14, def: 9, mag: 3, spd: 7,
        g: { hp: 12, mp: 1, atk: 3, def: 2, mag: 0, spd: 1 }, spells: [['power', 1], ['rally', 4]],
        blurb: 'A broad-shouldered sellsword who swore off gold for something to believe in.',
        art: 'Brannoc, a burly human warrior in steel plate armour with a red cape and a long broadsword held ready, short brown beard',
    },
    mage: {
        name: 'Mage', hero: 'Ilsa', hp: 36, mp: 26, atk: 5, def: 4, mag: 15, spd: 8,
        g: { hp: 6, mp: 5, atk: 1, def: 1, mag: 3, spd: 1 }, spells: [['fire', 1], ['firestorm', 4]],
        blurb: 'An elven scholar who heard the new world singing and followed the song.',
        art: 'Ilsa, a young elven mage in deep blue robes with silver trim and a tall pointed hat, holding a staff tipped with a small orange flame',
    },
    cleric: {
        name: 'Cleric', hero: 'Sorel', hp: 46, mp: 22, atk: 7, def: 6, mag: 12, spd: 6,
        g: { hp: 8, mp: 4, atk: 1, def: 1, mag: 2, spd: 1 }, spells: [['heal', 1], ['holy', 3], ['raise', 5]],
        blurb: 'The first mortal to kneel at your shrine. Now they carry your light abroad.',
        art: 'Sorel, a kind cleric in white and gold vestments with a hood, holding a golden sun-disc mace and a small round shield',
    },
    rogue: {
        name: 'Rogue', hero: 'Vex', hp: 42, mp: 10, atk: 11, def: 5, mag: 4, spd: 13,
        g: { hp: 8, mp: 2, atk: 2, def: 1, mag: 1, spd: 2 }, spells: [['twin', 1], ['shadow', 4]],
        blurb: 'A quick-fingered wanderer. Steals from monsters, never from villagers.',
        art: 'Vex, a nimble rogue in a dark teal hooded leather jerkin and a scarf over the mouth, crouched with two curved daggers',
    },
};
export const CLASS_ORDER = ['warrior', 'mage', 'cleric', 'rogue'];

// Spells. kind: phys (x atk), mag (x mag), heal (x mag + base), holy (x mag, x1.5 vs chaos), revive, buff.
// tgt: enemy | enemies | ally | allies | fallen
export const SPELLS = {
    power: { name: 'Power Strike', mp: 4, kind: 'phys', tgt: 'enemy', pow: 1.8, desc: 'A crushing blow.' },
    rally: { name: 'Rally', mp: 6, kind: 'buff', tgt: 'allies', pow: 0, desc: 'The party hits harder for 3 turns.' },
    fire: { name: 'Fire', mp: 5, kind: 'mag', tgt: 'enemy', pow: 2.2, desc: 'A bolt of flame.' },
    firestorm: { name: 'Firestorm', mp: 12, kind: 'mag', tgt: 'enemies', pow: 1.5, desc: 'Flames on every foe.' },
    heal: { name: 'Heal', mp: 5, kind: 'heal', tgt: 'ally', pow: 2.2, base: 12, desc: 'Mend one ally.' },
    holy: { name: 'Holy Light', mp: 8, kind: 'holy', tgt: 'enemy', pow: 2.6, desc: 'Sacred light. Burns chaos, breaks its armour.' },
    raise: { name: 'Raise', mp: 12, kind: 'revive', tgt: 'fallen', pow: 0.35, desc: 'Bring a fallen ally back.' },
    twin: { name: 'Twin Stab', mp: 4, kind: 'phys', tgt: 'enemy', pow: 1.0, hits: 2, desc: 'Two quick cuts.' },
    shadow: { name: 'Shadow Step', mp: 7, kind: 'phys', tgt: 'enemy', pow: 2.4, crit: 0.5, desc: 'Strike from nowhere; often critical.' },
};

// Battle items. Herbs come from Glowherbs, sap from Ancient Trees.
export const ITEMS = {
    herb: { name: 'Healing Herb', heal: 55, desc: 'Restores 55 HP to one ally.' },
    sap: { name: 'Aether Sap', mp: 18, desc: 'Restores 18 MP to one ally.' },
};

// ------------------------------------------------------------------ enemies
// biome: where it roams. chaos: takes x1.5 from holy. skill: { name, every, pow, tgt, kind } used every N of its turns.
// art: sprite prompt (stands on the left, faces right). size: normal | big | boss
const E = (id, name, biome, hp, atk, def, mag, spd, xp, faith, art, extra = {}) =>
    ({ id, name, biome, hp, atk, def, mag, spd, xp, faith, art, size: 'normal', ...extra });

export const ENEMIES = {
    shade_wolf: E('shade_wolf', 'Shade Wolf', 'plains', 46, 13, 4, 2, 11, 14, 4, 'a lean grey wolf wreathed in wisps of black shadow, glowing violet eyes, snarling'),
    chaos_imp: E('chaos_imp', 'Chaos Imp', 'plains', 34, 9, 3, 11, 12, 12, 4, 'a small grinning red imp with bat wings and a crackling dark orb in one claw', { chaos: true, skill: { name: 'Dark Spark', every: 2, pow: 1.8, tgt: 'one', kind: 'mag' } }),
    thornling: E('thornling', 'Thornling', 'forest', 40, 12, 6, 3, 8, 13, 4, 'a knee-high walking bramble creature with a thorny body and a wooden mask face'),
    rotwood: E('rotwood', 'Rotwood Brute', 'forest', 78, 16, 9, 2, 4, 22, 6, 'a hulking mossy tree-stump brute with rotten bark, fungus and long branch arms'),
    gargoyle: E('gargoyle', 'Crag Gargoyle', 'mountain', 60, 14, 12, 3, 7, 18, 5, 'a grey stone gargoyle with cracked wings, crouched and ready to pounce'),
    ember_drake: E('ember_drake', 'Ember Drake', 'mountain', 52, 12, 7, 12, 10, 18, 5, 'a small orange fire drake with ember scales and smoke trailing from its jaws', { skill: { name: 'Cinder Breath', every: 3, pow: 1.2, tgt: 'all', kind: 'mag' } }),
    crab: E('crab', 'Abyssal Crab', 'ocean', 58, 13, 14, 2, 5, 17, 5, 'a big armoured deep-sea crab with a barnacled blue shell and huge pincers'),
    siren: E('siren', 'Drowned Siren', 'ocean', 44, 8, 5, 13, 11, 17, 5, 'a pale drowned siren with seaweed hair and a fish tail, rising from a wave', { skill: { name: 'Lament', every: 2, pow: 1.5, tgt: 'one', kind: 'mag' } }),
    void_hound: E('void_hound', 'Void Hound', 'chaos', 50, 15, 6, 4, 12, 16, 5, 'a black two-headed hound made of void smoke with cracks of violet light', { chaos: true }),
    cultist: E('cultist', 'Rift Cultist', 'chaos', 42, 8, 5, 14, 9, 16, 5, 'a hooded rift cultist in torn purple robes holding a jagged obsidian staff', { chaos: true, skill: { name: 'Rift Bolt', every: 2, pow: 1.7, tgt: 'one', kind: 'mag' } }),

    // quest guardians
    elder_blight: E('elder_blight', 'Blighted Elder', 'forest', 380, 21, 12, 14, 6, 90, 30, 'a towering corrupted elder treant with sickly purple-black rot spreading through its bark and glowing sap wounds', { size: 'big', boss: true, skill: { name: 'Root Snare', every: 3, pow: 1.3, tgt: 'all', kind: 'phys' } }),
    magma_wyrm: E('magma_wyrm', 'Magma Wyrm', 'mountain', 420, 23, 13, 19, 9, 100, 30, 'a great serpentine wyrm of black rock with glowing magma cracks and a fiery mane', { size: 'big', boss: true, skill: { name: 'Flame Breath', every: 3, pow: 1.4, tgt: 'all', kind: 'mag' } }),
    leviathan: E('leviathan', 'Tide Leviathan', 'ocean', 440, 22, 15, 17, 7, 100, 30, 'a huge sea serpent leviathan with teal scales, fins like sails and a gaping maw', { size: 'big', boss: true, skill: { name: 'Tidal Crash', every: 3, pow: 1.3, tgt: 'all', kind: 'mag' } }),
    hollow_king: E('hollow_king', 'Hollow King', 'plains', 400, 25, 14, 10, 10, 100, 30, 'an empty suit of ancient royal armour with a tattered cloak and a ghostly blue flame inside the helm', { size: 'big', boss: true, skill: { name: 'Soul Rend', every: 3, pow: 2.4, tgt: 'one', kind: 'phys' } }),

    // the Chaos Lord, in three phases
    lord1: E('lord1', 'Chaos Lord', 'chaos', 1000, 36, 18, 20, 9, 0, 0, 'the Chaos Lord, a colossal armoured tyrant in jagged obsidian plate with a horned crown, glowing violet eyes and a huge black greatsword', { size: 'boss', boss: true, chaos: true, armor: true, skill: { name: 'Obsidian Cleave', every: 3, pow: 1.3, tgt: 'all', kind: 'phys' } }),
    lord2: E('lord2', 'Chaos Lord Unbound', 'chaos', 900, 37, 14, 30, 12, 0, 0, 'the Chaos Lord unbound, armour shattered, a winged demon of black flame and violet lightning with four burning eyes', { size: 'boss', boss: true, chaos: true, skill: { name: 'Rift Storm', every: 2, pow: 1.25, tgt: 'all', kind: 'mag' } }),
    lord3: E('lord3', 'Avatar of Ruin', 'chaos', 800, 39, 12, 34, 13, 0, 0, 'the Avatar of Ruin, a towering void colossus with a starless black body, a single huge violet eye and a crown of broken rifts', { size: 'boss', boss: true, chaos: true, oblivion: true, skill: { name: 'Void Lash', every: 2, pow: 1.5, tgt: 'one', kind: 'mag' } }),
};

// Encounter tables by battle biome (raids and rifts use chaos).
export const ROAMERS = {
    plains: ['shade_wolf', 'chaos_imp'],
    forest: ['thornling', 'rotwood'],
    mountain: ['gargoyle', 'ember_drake'],
    ocean: ['crab', 'siren'],
    chaos: ['void_hound', 'cultist', 'chaos_imp'],
};

// ------------------------------------------------------------------ the magical creatures and their quests
// needs: the biome the creature comes from and where its quest takes the party.
export const CREATURES = {
    stag: {
        name: 'The Forest Stag', needs: BIOME.FOREST, quest: 'staff',
        line: 'Goddess of the new dawn. Rot gnaws the heart of my wood: an Elder has turned. Beneath its roots lies the Starlight Staff. Send your champions.',
        art: 'the Forest Stag, a majestic white stag spirit with glowing golden antlers hung with tiny leaves and flowers, soft green-gold aura',
    },
    phoenix: {
        name: 'The Phoenix', needs: BIOME.MOUNTAIN, quest: 'sunblade',
        line: 'Bright one. A wyrm of magma has coiled around my nest and drinks its fire. Within the flame is the Sunblade. Free it, and it is yours.',
        art: 'the Phoenix, a radiant firebird with crimson and gold plumes, flaming tail feathers spread wide, wings raised',
    },
    dragon: {
        name: 'The Water Dragon', needs: BIOME.OCEAN, quest: 'aegis',
        line: 'Little goddess. The Leviathan stirs in your deeps and guards a shield that was forged for you, before you were born. Take back the Aegis.',
        art: 'the Water Dragon, a long serene eastern dragon of pale blue and pearl scales with flowing whiskers and fins, coiled in the air',
    },
    owl: {
        name: 'The Moon Owl', needs: BIOME.PLAINS, quest: 'heart',
        line: 'Hoo. On your plains walks a king with no one inside his crown. He holds the Heart of Aether, a piece of you. Bring it home.',
        art: 'the Moon Owl, a large snowy owl spirit with silver feathers, a crescent moon mark on its brow and softly glowing pale blue eyes',
    },
};
export const CREATURE_ORDER = ['stag', 'phoenix', 'dragon', 'owl'];

export const QUESTS = {
    staff: { name: 'The Starlight Staff', creature: 'stag', biome: BIOME.FOREST, boss: 'elder_blight', escort: ['thornling', 'thornling'], artifact: 'staff' },
    sunblade: { name: 'The Sunblade', creature: 'phoenix', biome: BIOME.MOUNTAIN, boss: 'magma_wyrm', escort: ['ember_drake', 'gargoyle'], artifact: 'sunblade' },
    aegis: { name: 'The Aegis Shield', creature: 'dragon', biome: BIOME.OCEAN, boss: 'leviathan', escort: ['crab', 'siren'], artifact: 'aegis' },
    heart: { name: 'The Heart of Aether', creature: 'owl', biome: BIOME.PLAINS, boss: 'hollow_king', escort: ['shade_wolf', 'shade_wolf'], artifact: 'heart' },
};

// Artifacts: permanent passives for the whole party, or for the goddess.
export const ARTIFACTS = {
    sunblade: { name: 'Sunblade', desc: 'Every hero +6 ATK; attacks burn chaos for half again.', atk: 6, holyEdge: true },
    aegis: { name: 'Aegis Shield', desc: 'Every hero +6 DEF; Oblivion is halved.', def: 6, aegis: true },
    staff: { name: 'Starlight Staff', desc: 'Every hero +6 MAG and +12 max MP.', mag: 6, mp: 12 },
    heart: { name: 'Heart of Aether', desc: 'Motes are worth double; Divine Intervention costs less.', moteMul: 2, divineDiscount: 10 },
};

// ------------------------------------------------------------------ petitions
// Villager petitions: cost in faith, and what granting does. decline: what refusing costs.
export const PLEAS = {
    rain: { name: 'Pray for Rain', who: 'farmer', cost: 12, desc: 'The wells are low. +6 people, and the village worships twice as hard tonight.', grant: { pop: 6, fervor: 1 } },
    crops: { name: 'Fertile Crops', who: 'farmer', cost: 16, desc: 'Bless the fields: the village grows faster for 4 nights.', grant: { growth: 4 } },
    healing: { name: 'Healing Light', who: 'healer', cost: 10, desc: 'A fever has come. Heal them, or lose a fifth of the village.', grant: { pop: 2 }, decline: { popFrac: 0.2 } },
    ward: { name: 'Divine Ward', who: 'guard', cost: 18, desc: 'Shadows prowl at the edge of the fields. A ward repels raids for 5 nights.', grant: { ward: 5 } },
    settle: { name: 'A New Settlement', who: 'elder', cost: 20, desc: 'The village is full. Settlers ask where they may build: choose a place.', grant: { settle: 1 } },
};
export const PETITIONERS = {
    farmer: { name: 'Farmer', art: 'a weathered human farmer with a straw hat, a pitchfork over one shoulder and a hopeful smile' },
    healer: { name: 'Village Healer', art: 'a village healer woman with braided hair, a herb satchel and a worried look' },
    guard: { name: 'Village Guard', art: 'a young village guard in a leather cap and padded vest holding a spear, nervous but brave' },
    elder: { name: 'Village Elder', art: 'a kindly old village elder with a long white beard, a wooden staff and a green shawl' },
};
// Hero boons (asked by a hero already in the party).
export const BOONS = {
    might: { name: 'Blessing of Might', cost: 22, desc: '+3 ATK and +2 DEF, for good.', atk: 3, def: 2 },
    wisdom: { name: 'Blessing of Wisdom', cost: 22, desc: '+3 MAG and +8 max MP, for good.', mag: 3, mp: 8 },
    vigor: { name: 'Blessing of Vigor', cost: 18, desc: '+20 max HP, for good.', hp: 20 },
    gear: { name: 'Divine Gear', cost: 28, desc: 'Godforged arms: +4 ATK, +3 DEF, +2 SPD.', atk: 4, def: 3, spd: 2 },
};

export const RECRUIT_COST = [0, 30, 50, 75];      // by party size when they arrive

// ------------------------------------------------------------------ the goddess
// Divine Stature: devotion (all faith ever gathered) needed for each level.
export const LEVELS = [0, 40, 110, 220, 380, 600, 900, 1300, 1800, 2400];
export const FORMS = [
    { from: 1, key: 'wisp', name: 'Flickering Wisp', art: 'a tiny flickering spirit wisp of white and gold light with a soft glowing core and trailing sparkles, no face' },
    { from: 3, key: 'winged', name: 'Radiant Winged One', art: 'a small radiant goddess with long flowing pale gold hair, a white gown and luminous feathered wings, hovering, serene, hands open' },
    { from: 5, key: 'deity', name: 'Celestial Deity', art: 'a celestial goddess in full glory, white and gold robes, six great wings of light and a golden halo ring behind her head, hovering with arms spread' },
];

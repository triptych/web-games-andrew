// The home base at Willowmere: eight stations, each with its own power-up that grows with its level and with your realm.
// yields: what it banks per hour (the incense clock holds 25 hours). perks: at levels 3 and 6 you choose one of two.

export const MATS = {
    karma: { name: 'Karma', icon: 'karma' },
    timber: { name: 'Timber', icon: 'timber' }, ore: { name: 'Ore', icon: 'ore' }, herb: { name: 'Herbs', icon: 'herb' },
    grain: { name: 'Grain', icon: 'grain' }, page: { name: 'Pages', icon: 'page' }, coin: { name: 'Coin', icon: 'coin' },
};
export const MAX_STATION = 10;
export const PERK_AT = [3, 6];            // station levels where you choose a power-up

export const STATIONS = {
    shrine: { name: 'Shrine', icon: 'incense', unlock: 0, yields: { karma: 1 }, cost: { timber: 2, ore: 2, herb: 1 }, blurb: 'Incense burns here while you are away. Meditation banks karma.',
        power: (l) => `+${l * 6}% karma from everything`, mods: (l) => ({ karma: l * 0.06 }),
        perks: { 3: [{ id: 'sh4a', name: 'Long Incense', desc: 'Meditation banks 35% more karma.', idle: { karma: 0.35 } }, { id: 'sh4b', name: 'Battle Sutra', desc: '+30% karma from battles.', mods: { karmaFight: 0.3 } }], 6: [{ id: 'sh8a', name: 'Still Water', desc: 'Begin each battle with 1 more Qi.', mods: { qiStart: 1 } }, { id: 'sh8b', name: 'Bright Mirror', desc: 'Tribulations: your shadow has 20% less HP.', mods: { trial: 0.2 } }] } },
    garden: { name: 'Garden', icon: 'herb', unlock: 0, yields: { herb: 1.4 }, cost: { timber: 2, grain: 3 }, blurb: 'Herbs for teas. A tea can be drunk in battle without using a turn.',
        power: (l) => `Ginger Tea heals ${Math.round((20 + l * 3) * 1.4)}% HP, carry ${2 + Math.floor(l / 3)}`, mods: (l) => ({ tea: 0.2 + l * 0.03 }),
        perks: { 3: [{ id: 'ga4a', name: 'Ginger Bed', desc: 'Drinking a tea also gives 1 Qi.', mods: { teaQi: 1 } }, { id: 'ga4b', name: 'Night Jasmine', desc: 'The party heals 8% HP after every battle.', mods: { afterHeal: 0.08 } }], 6: [{ id: 'ga8a', name: 'Lotus Pond', desc: '+25% to all healing.', mods: { heal: 0.25 } }, { id: 'ga8b', name: 'Medicine Wall', desc: 'Carry 2 more teas.', mods: { teaSlots: 2 } }] } },
    forge: { name: 'Forge', icon: 'ore', unlock: 1, yields: { ore: 1.2 }, cost: { timber: 2, ore: 4 }, blurb: 'Temper everyone\'s arms. The forge\'s level is the highest tempering it can reach.',
        power: (l) => `tempering up to +${l}`, mods: () => ({}),
        perks: { 3: [{ id: 'fo4a', name: 'Folded Edge', desc: 'Every string-cutting stroke does 25% more harm.', mods: { cutDmg: 0.25 } }, { id: 'fo4b', name: 'Lamellar', desc: '+20% Guard, and Shields 15% deeper.', mods: { guard: 0.2, shield: 0.15 } }], 6: [{ id: 'fo8a', name: 'Sun-tempered', desc: '+18% to all harm.', mods: { dmg: 0.18 } }, { id: 'fo8b', name: 'Moon-tempered', desc: '+15% HP, and Shields 25% deeper.', mods: { shield: 0.25, hp: 0.15 } }] } },
    mill: { name: 'Mill', icon: 'grain', unlock: 1, yields: { grain: 1.6 }, cost: { timber: 2, grain: 4 }, blurb: 'Grain becomes a packed meal: one blessing for the whole of the next journey.',
        power: (l) => `meals are ${100 + (l - 1) * 8}% as filling`, mods: () => ({}),
        perks: { 3: [{ id: 'mi4a', name: 'Second Helping', desc: 'Meals also give +10% HP.', mods: {}, meal: { hp: 0.1 } }, { id: 'mi4b', name: 'Miller\'s Toll', desc: '+20% coin.', mods: { coin: 0.2 } }], 6: [{ id: 'mi8a', name: 'Nine-grain Loaf', desc: '+15% HP for all.', mods: { hp: 0.15 } }, { id: 'mi8b', name: 'Village Granary', desc: 'Stations bank 15% more.', idle: { all: 0.15 } }] } },
    scribe: { name: 'Scriptorium', icon: 'page', unlock: 1, yields: { page: 0.28 }, cost: { timber: 2, herb: 4 }, blurb: 'Learn new strokes and deepen old ones with pages.',
        power: (l) => `strokes can reach rank ${Math.min(5, 1 + Math.ceil(l / 2))}`, mods: () => ({}),
        perks: { 3: [{ id: 'sc4a', name: 'Running Hand', desc: 'Flow adds 6% more per step.', mods: { flow: 0.06 } }, { id: 'sc4b', name: 'Copyist', desc: 'Elites and treasures give 1 more page.', mods: { pages: 1 } }], 6: [{ id: 'sc8a', name: 'Seal Script', desc: 'Great Characters are 60% stronger.', mods: { character: 0.6 } }, { id: 'sc8b', name: 'Wet Ink', desc: 'Begin each battle with a Flow of 1.', mods: { flowStart: 1 } }] } },
    wood: { name: 'Wood Shop', icon: 'timber', unlock: 2, yields: { timber: 1.6 }, cost: { timber: 3, ore: 3 }, blurb: 'Carve charms. Wear two; a third at level 6.',
        power: (l) => `${Math.min(10, 2 + l)} patterns, charms at ${100 + (l - 1) * 7}%`, mods: () => ({}),
        perks: { 3: [{ id: 'wo4a', name: 'Lucky Offcuts', desc: '+12% critical chance.', mods: { crit: 0.12 } }, { id: 'wo4b', name: 'Puppet Joinery', desc: 'Everyone starts battle with a small Shield.', mods: { startShield: 0.08 } }], 6: [{ id: 'wo8a', name: 'Heartwood', desc: 'Once a battle, the first ally to fall gets up with 25% HP.', mods: { revive: 0.25 } }, { id: 'wo8b', name: 'Strings of Your Own', desc: 'Collapsed foes take 30% more harm.', mods: { collapse: 0.3 } }] } },
    dojo: { name: 'Training Yard', icon: 'fist', unlock: 2, yields: { art: 1 }, cost: { ore: 3, grain: 5 }, blurb: 'Train an Art while away. A companion sparring here trains their own Art too, and grows closer.',
        power: (l) => `+${l * 12}% training`, mods: (l) => ({ artxp: l * 0.12 }),
        perks: { 3: [{ id: 'do4a', name: 'Dawn Forms', desc: 'Every Art counts as 4 higher.', mods: { arts: 4 } }, { id: 'do4b', name: 'Shared Rice', desc: 'Bonds grow 25% faster.', mods: { bond: 0.25 } }], 6: [{ id: 'do8a', name: 'One Breath', desc: '+1 to the most Qi you can hold, and 1 more each round for the first 2 rounds.', mods: { qiMax: 1, qiEarly: 1 } }, { id: 'do8b', name: 'Duet Practice', desc: 'Duets cost 1 less and do 25% more.', mods: { duet: 0.25 } }] } },
    grove: { name: 'Spirit Grove', icon: 'lamp', unlock: 2, yields: {}, cost: { herb: 6, grain: 2 }, blurb: 'Creatures you Release can live here and help at the stations.',
        power: (l) => `${Math.min(7, 1 + Math.ceil(l * 0.6))} helpers, each +${15 + l * 3}% at their station`, mods: () => ({}),
        perks: { 3: [{ id: 'gr4a', name: 'Open Gate', desc: 'Foes listen sooner: Release at 8% more HP.', mods: { release: 0.08 } }, { id: 'gr4b', name: 'Old Debts', desc: 'Each kind of creature living here adds 1% harm (up to 20%).', mods: { kinDmg: 0.01 } }], 6: [{ id: 'gr8a', name: 'Procession', desc: 'At round 3 a grateful spirit cuts a string from every foe.', mods: { procession: 1 } }, { id: 'gr8b', name: 'Guardian Tree', desc: '+12% HP and healing.', mods: { hp: 0.12, heal: 0.12 } }] } },
};
export const STATION_IDS = Object.keys(STATIONS);

export const TEAS = {
    ginger: { name: 'Ginger Tea', icon: 'tea', herb: 2, realm: 0, desc: 'Heals one ally.' },
    jasmine: { name: 'Jasmine Tea', icon: 'cup', herb: 4, realm: 1, desc: '3 Qi.' },
    chrysanth: { name: 'Chrysanthemum Tea', icon: 'lotus', herb: 5, realm: 2, desc: 'Cleanses the party and heals a little.' },
    // grown, not brewed: two beds side by side at the Garden
    cloud: { name: 'Cloud Tea', icon: 'gust', cross: ['Ginger', 'Jasmine'], realm: 0, desc: '2 Qi, and heals the whole party.' },
    ember: { name: 'Ember Tea', icon: 'flame', cross: ['Ginger', 'Chrysanthemum'], realm: 1, desc: 'Everyone is Bold for 3 turns.' },
    moon: { name: 'Moon Tea', icon: 'halo', cross: ['Jasmine', 'Chrysanthemum'], realm: 2, desc: 'Cleanses everyone; Clear and Mending for 3 turns.' },
};

export const MEALS = {
    congee: { name: 'Rice Congee', grain: 4, lvl: 1, mods: { hp: 0.14 }, desc: '+14% HP' },
    dumpling: { name: 'Pan Dumplings', grain: 5, lvl: 1, mods: { dmg: 0.11 }, desc: '+11% harm' },
    injera: { name: 'Injera and Stew', grain: 7, lvl: 3, mods: { flow: 0.06 }, desc: 'Flow +6% per step' },
    honeycake: { name: 'Honey Cake', grain: 8, lvl: 4, mods: { heal: 0.15, release: 0.05 }, desc: '+15% healing, foes listen sooner' },
    tamales: { name: 'Tamales', grain: 10, lvl: 5, mods: { qiStart: 1 }, desc: '1 more Qi at the start of battle' },
    barnacle: { name: 'Harbour Stew', grain: 9, lvl: 2, land: 3, mods: { shield: 0.25, guard: 0.1 }, desc: 'Shields 25% deeper, +10% Guard' },
    datebread: { name: 'Date Bread', grain: 11, lvl: 3, land: 4, mods: { crit: 0.12 }, desc: '+12% critical chance' },
    snowsoup: { name: 'Butter Tea Soup', grain: 13, lvl: 4, land: 5, mods: { afterHeal: 0.1, hp: 0.05 }, desc: 'Mend 10% after each battle, +5% HP' },
    feast: { name: 'Wedding Feast', grain: 16, lvl: 8, mods: { hp: 0.1, dmg: 0.08, heal: 0.08 }, desc: '+10% HP, +8% harm, +8% healing' },
};

export const CHARMS = {
    tigerclaw: { name: 'Tiger Claw', icon: 'tiger', timber: 6, coin: 20, mods: { dmg: 0.1 }, desc: '+10% harm' },
    peachpit: { name: 'Peach Pit', icon: 'heart', timber: 6, coin: 20, mods: { hp: 0.12 }, desc: '+12% HP' },
    crossedthread: { name: 'Crossed Thread', icon: 'snip', timber: 9, coin: 35, mods: { cutDmg: 0.2 }, desc: '+20% harm from string-cutting strokes' },
    jadedisc: { name: 'Jade Disc', icon: 'charm', timber: 10, coin: 40, mods: { heal: 0.18 }, desc: '+18% healing' },
    fivebead: { name: 'Five Beads', icon: 'karma', timber: 14, coin: 60, mods: { flow: 0.05 }, desc: 'Flow +5% per step' },
    turtlecomb: { name: 'Turtle Comb', icon: 'shell', timber: 14, coin: 60, mods: { guard: 0.18, shield: 0.18 }, desc: '+18% Guard and Shields' },
    oxbell: { name: 'Ox Bell', icon: 'bell', timber: 20, coin: 90, mods: { qiStart: 1 }, desc: '1 more Qi at the start of battle' },
    foxknot: { name: 'Fox Knot', icon: 'tail', timber: 22, coin: 110, mods: { crit: 0.14 }, desc: '+14% critical chance' },
    lanternframe: { name: 'Lantern Frame', icon: 'lantern', timber: 30, coin: 150, mods: { character: 0.5 }, desc: 'Great Characters 50% stronger' },
    maskofmany: { name: 'Mask of Many', icon: 'mask', timber: 36, coin: 200, mods: { collapse: 0.3, release: 0.06 }, desc: '+30% to Collapsed foes, foes listen sooner' },
};
export const CHARM_IDS = Object.keys(CHARMS);

export const ARTS = {
    might: { name: 'Blade', icon: 'swords', desc: 'physical harm', train: 'Strike with the body: Metal and Earth strokes.' },
    brush: { name: 'Brush', icon: 'inkstone', desc: 'ink harm', train: 'Write with the brush: Fire, Water and Wood strokes.' },
    mercy: { name: 'Mercy', icon: 'hands', desc: 'healing', train: 'Heal, and Release.' },
    vigor: { name: 'Body', icon: 'helmet', desc: 'HP', train: 'Take a blow and stay standing.' },
    guard: { name: 'Stone', icon: 'mountain', desc: 'Guard and Shields', train: 'Shield and brace.' },
    grace: { name: 'Wind', icon: 'crane', desc: 'critical strokes', train: 'Keep the Flow moving.' },
};
export const ART_IDS = Object.keys(ARTS);

export const REALMS = [
    { name: 'Village Boy', form: 'boy', say: 'Everyone in Willowmere still calls you that. You are twenty.' },
    { name: 'Breath Gatherer', form: 'boy', say: 'You breathe in, and for the first time the world notices.' },
    { name: 'Bone Temperer', form: 'disciple', say: 'You fall off the mill roof. The path breaks. You do not.' },
    { name: 'Meridian Opener', form: 'disciple', say: 'Something you had thought was a knot turns out to be a gate.' },
    { name: 'Golden Core', form: 'disciple', say: 'There is a small sun under your ribs. It is ticklish.' },
    { name: 'Nascent Soul', form: 'master', say: 'You meet yourself in a dream. You get on quite well.' },
    { name: 'Heaven Walker', form: 'master', say: 'You step off the bridge, forget to fall, and have to be reminded.' },
    { name: 'Living Legend', form: 'god', say: 'They have stopped calling you boy. You find you miss it.' },
];

// One of two at every breakthrough.
export const INSIGHTS = [
    null,
    [{ id: 'i1a', name: 'Deep Lungs', desc: 'Hold 2 more Qi.', mods: { qiMax: 2 } }, { id: 'i1b', name: 'Quick Wrist', desc: '+8% harm.', mods: { dmg: 0.08 } }],
    [{ id: 'i2a', name: 'Iron Bones', desc: '+15% HP.', mods: { hp: 0.15 } }, { id: 'i2b', name: 'Open Hands', desc: '+18% healing.', mods: { heal: 0.18 } }],
    [{ id: 'i3a', name: 'River Hand', desc: 'Flow +5% per step.', mods: { flow: 0.05 } }, { id: 'i3b', name: 'Scissor Hand', desc: '+20% harm from string-cutting strokes.', mods: { cutDmg: 0.2 } }],
    [{ id: 'i4a', name: 'Golden Core', desc: '1 more Qi at the start of battle.', mods: { qiStart: 1 } }, { id: 'i4b', name: 'Molten Core', desc: 'Great Characters 40% stronger.', mods: { character: 0.4 } }],
    [{ id: 'i5a', name: 'Two Shadows', desc: '+12% critical chance.', mods: { crit: 0.12 } }, { id: 'i5b', name: 'Soul Lantern', desc: 'The first ally to fall gets up with 35% HP.', mods: { revive: 0.35 } }],
    [{ id: 'i6a', name: 'Walk on Wind', desc: 'The first stroke of every round costs 1 less Qi.', mods: { firstCheap: 1 } }, { id: 'i6b', name: 'Walk on Stone', desc: '+15% Guard, +20% Shields.', mods: { guard: 0.15, shield: 0.2 } }],
    [{ id: 'i7a', name: 'The Name They Sing', desc: '+15% harm.', mods: { dmg: 0.15 } }, { id: 'i7b', name: 'The Name They Whisper', desc: '+15% healing and HP.', mods: { heal: 0.15, hp: 0.15 } }],
];

// Two paths. Resolve comes from ending fights with your hands; Compassion from ending them with your mouth. Neither is the wrong one.
const N = (id, tier, cost, name, desc, o) => ({ id, tier, cost, name, desc, ...o });
export const PATHS = {
    might: { name: 'Path of the Blade', point: 'Resolve', glyph: '勇', god: 'godlike warrior', nodes: [
        N('m1', 1, 6, 'Iron Wrist', '+8% harm.', { mods: { dmg: 0.08 } }),
        N('m2', 1, 6, 'Tiger Skin', '+10% HP.', { mods: { hp: 0.1 } }),
        N('m3', 1, 8, 'Second Wind', 'Defeating a foe gives 1 more Qi.', { mods: { slayQi: 1 } }),
        N('m4', 2, 16, 'Tiger Breaks the Drum', 'Learn this stroke.', { skill: 'tiger' }),
        N('m5', 2, 18, 'No Loose Ends', '+20% harm to Collapsed foes.', { mods: { collapse: 0.2 } }),
        N('m6', 2, 18, 'Wrath', 'Flow adds 4% more per step.', { mods: { flow: 0.04 } }),
        N('m7', 3, 34, 'Unbroken', 'Once a battle you stay up with 1 HP.', { mods: { unbroken: 1 } }),
        N('m8', 3, 60, 'Sun-Severing Stroke', 'The godlike warrior\'s stroke.', { skill: 'sunder' }),
    ] },
    mercy: { name: 'Path of the Lotus', point: 'Compassion', glyph: '仁', god: 'godlike healer', nodes: [
        N('c1', 1, 6, 'Soft Hands', '+12% healing.', { mods: { heal: 0.12 } }),
        N('c2', 1, 6, 'Open Door', 'Foes listen at 8% more HP.', { mods: { release: 0.08 } }),
        N('c3', 1, 8, 'Kind Word', 'Releasing a foe costs no Qi and gives 1.', { mods: { releaseQi: 1 } }),
        N('c4', 2, 16, 'Red Thread Needle', 'Learn this stroke.', { skill: 'needle' }),
        N('c5', 2, 18, 'Mending Flow', 'Each step of Flow heals the most hurt ally a little.', { mods: { flowHeal: 0.035 } }),
        N('c6', 2, 18, 'The Weight of Mercy', 'A fifth of your Mercy is added to your harm.', { mods: { mercyDmg: 0.2 } }),
        N('c7', 3, 34, 'Second Breath', 'The first ally to fall gets up with 40% HP.', { mods: { revive: 0.4 } }),
        N('c8', 3, 60, 'World-Mending Rain', 'The godlike healer\'s rain.', { skill: 'mend' }),
    ] },
};
export const TIER_NEEDS = { 1: 0, 2: 2, 3: 4 };      // nodes owned on the path before a tier opens

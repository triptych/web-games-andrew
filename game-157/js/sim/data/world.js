// The kingdom of Aldmere from the Hollow Citadel in the north to Saltmere on the southern sea: chapters, the
// nodes on the road and how they link, and the villages that can be restored. World units: x across (-50..50),
// z north (-100) to south (+100). The view builds the diorama map from this.

/** Ebbs: when Corwen's level falls to or below the next threshold, the curse takes one thing. */
export const EBB_THRESHOLDS = [90, 80, 70, 62, 54, 46, 38, 30, 22, 15, 9, 4];

export const CHAPTERS = [
    { id: 0, name: 'Prologue', sub: 'The Hollow Citadel', start: 99, floor: 90, drain: 4, music: 'citadel', sky: 0x3a3550, ground: 0x4a4650 },
    { id: 1, name: 'Chapter I', sub: 'The Ashen Marches', start: 90, floor: 70, drain: 5, music: 'road', sky: 0xc99a6a, ground: 0x7a6a58 },
    { id: 2, name: 'Chapter II', sub: 'The Long River', start: 70, floor: 54, drain: 5, music: 'road', sky: 0x9cc4c8, ground: 0x6f9a5a },
    { id: 3, name: 'Chapter III', sub: 'Greyfen', start: 54, floor: 38, drain: 5, music: 'fen', sky: 0x9aa8a0, ground: 0x5e7a60 },
    { id: 4, name: 'Chapter IV', sub: 'The Thornwood', start: 38, floor: 22, drain: 5, music: 'fen', sky: 0x6a7a60, ground: 0x3f5a38 },
    { id: 5, name: 'Chapter V', sub: 'Skyreach Pass', start: 22, floor: 9, drain: 5, music: 'snow', sky: 0xc8d8ec, ground: 0xdde6f0 },
    { id: 6, name: 'Chapter VI', sub: 'The Lantern Coast', start: 9, floor: 4, drain: 2, music: 'coast', sky: 0xf0c890, ground: 0xc8b088 },
    { id: 7, name: 'Chapter VII', sub: 'Saltmere', start: 4, floor: 0, drain: 1, music: 'coast', sky: 0xf2a878, ground: 0xb8a888 },
];

/**
 * Nodes. type: start | battle | camp | village | boss | story.
 * enc: encounter id. scene: plays on first arrival. after: plays after the battle is won. optional: a side road.
 * join: a companion who joins when the node's story is done. village: restorable village id.
 */
export const NODES = [
    // ---------------------------------------------------------------- Prologue
    { id: 'p_throne', ch: 0, name: 'The Throne of Ash', type: 'boss', x: 0, z: -92, enc: 'vaskhar', scene: 'prologue', after: 'curse', links: ['p_gate'] },
    { id: 'p_gate', ch: 0, name: 'The Broken Gate', type: 'battle', x: -5, z: -84, enc: 'gate', scene: 'gate_before', after: 'meet_pell', join: 'pell', links: ['p_throne', 'p_camp'] },
    { id: 'p_camp', ch: 0, name: 'Orla\'s Cairn', type: 'camp', x: -11, z: -77, scene: 'cairn', end: true, links: ['p_gate', 'a_road'] },
    // ---------------------------------------------------------------- I. The Ashen Marches
    { id: 'a_road', ch: 1, name: 'The Charred Road', type: 'battle', x: -15, z: -68, enc: 'charredroad', scene: 'ch1_open', links: ['p_camp', 'a_emberwick'] },
    { id: 'a_emberwick', ch: 1, name: 'Emberwick', type: 'village', village: 'emberwick', x: -6, z: -60, scene: 'emberwick', links: ['a_road', 'a_scarecrows', 'a_rookery'] },
    { id: 'a_scarecrows', ch: 1, name: 'Scarecrow Field', type: 'battle', optional: true, x: -22, z: -57, enc: 'scarecrows', after: 'scarecrows_after', links: ['a_emberwick'] },
    { id: 'a_rookery', ch: 1, name: 'The Ash Rookery', type: 'battle', x: 3, z: -52, enc: 'rookery', links: ['a_emberwick', 'a_camp'] },
    { id: 'a_camp', ch: 1, name: 'Hayloft Camp', type: 'camp', x: 9, z: -46, links: ['a_rookery', 'a_clover'] },
    { id: 'a_clover', ch: 1, name: 'Clover\'s Pasture', type: 'boss', x: 2, z: -40, enc: 'clover', scene: 'clover_before', after: 'clover_after', end: true, links: ['a_camp', 'b_lockford'] },
    // ---------------------------------------------------------------- II. The Long River
    { id: 'b_lockford', ch: 2, name: 'Lockford', type: 'village', village: 'lockford', x: -6, z: -33, scene: 'lockford', join: 'marisol', links: ['a_clover', 'b_reedbank'] },
    { id: 'b_reedbank', ch: 2, name: 'Reedbank', type: 'battle', x: -14, z: -27, enc: 'reedbank', links: ['b_lockford', 'b_shallows', 'b_millpond'] },
    { id: 'b_shallows', ch: 2, name: 'Silt Shallows', type: 'battle', optional: true, x: -25, z: -22, enc: 'shallows', links: ['b_reedbank'] },
    { id: 'b_millpond', ch: 2, name: 'The Mill Pond', type: 'battle', x: -10, z: -19, enc: 'millpond', after: 'millpond_after', links: ['b_reedbank', 'b_camp'] },
    { id: 'b_camp', ch: 2, name: 'Willow Camp', type: 'camp', x: -2, z: -14, links: ['b_millpond', 'b_gubb'] },
    { id: 'b_gubb', ch: 2, name: 'The Great Lock', type: 'boss', x: 6, z: -9, enc: 'gubb', scene: 'gubb_before', after: 'gubb_after', end: true, links: ['b_camp', 'c_causeway'] },
    // ---------------------------------------------------------------- III. Greyfen
    { id: 'c_causeway', ch: 3, name: 'The Fen Causeway', type: 'battle', x: 13, z: -2, enc: 'causeway', scene: 'ch3_open', links: ['b_gubb', 'c_abbey'] },
    { id: 'c_abbey', ch: 3, name: 'St. Wend\'s Abbey', type: 'village', village: 'stwend', x: 6, z: 5, scene: 'abbey', join: 'ilo', links: ['c_causeway', 'c_boglights', 'c_cloister'] },
    { id: 'c_boglights', ch: 3, name: 'The Bog Lights', type: 'battle', optional: true, x: 19, z: 9, enc: 'boglights', links: ['c_abbey'] },
    { id: 'c_cloister', ch: 3, name: 'The Flooded Cloister', type: 'battle', x: 1, z: 12, enc: 'cloister', after: 'cloister_after', links: ['c_abbey', 'c_camp'] },
    { id: 'c_camp', ch: 3, name: 'Chapter-House Camp', type: 'camp', x: -6, z: 16, links: ['c_cloister', 'c_bell'] },
    { id: 'c_bell', ch: 3, name: 'The Bell Tower', type: 'boss', x: 0, z: 22, enc: 'bell', scene: 'bell_before', after: 'bell_after', end: true, links: ['c_camp', 'd_briar'] },
    // ---------------------------------------------------------------- IV. The Thornwood
    { id: 'd_briar', ch: 4, name: 'The Briar Path', type: 'battle', x: -10, z: 28, enc: 'briar', scene: 'ch4_open', links: ['c_bell', 'd_thornhollow'] },
    { id: 'd_thornhollow', ch: 4, name: 'Thornhollow', type: 'village', village: 'thornhollow', x: -19, z: 34, scene: 'thornhollow', links: ['d_briar', 'd_mothglade', 'd_hound'] },
    { id: 'd_mothglade', ch: 4, name: 'Moth Glade', type: 'battle', optional: true, x: -30, z: 31, enc: 'mothglade', links: ['d_thornhollow'] },
    { id: 'd_hound', ch: 4, name: 'The Hound\'s Clearing', type: 'boss', x: -12, z: 41, enc: 'hound', scene: 'hound_before', after: 'hound_after', join: 'kestrel', links: ['d_thornhollow', 'd_camp'] },
    { id: 'd_camp', ch: 4, name: 'Hunter\'s Camp', type: 'camp', x: -4, z: 45, scene: 'hunters_camp', links: ['d_hound', 'd_hollowoak'] },
    { id: 'd_hollowoak', ch: 4, name: 'The Hollow Oak', type: 'battle', x: 3, z: 50, enc: 'hollowoak', after: 'hollowoak_after', end: true, links: ['d_camp', 'e_switchbacks'] },
    // ---------------------------------------------------------------- V. Skyreach Pass
    { id: 'e_switchbacks', ch: 5, name: 'The Switchbacks', type: 'battle', x: 10, z: 56, enc: 'switchbacks', scene: 'ch5_open', links: ['d_hollowoak', 'e_observatory'] },
    { id: 'e_observatory', ch: 5, name: 'Wennick\'s Observatory', type: 'village', village: 'observatory', x: 19, z: 61, scene: 'observatory', links: ['e_switchbacks', 'e_icecaves', 'e_shelter'] },
    { id: 'e_icecaves', ch: 5, name: 'The Ice Caves', type: 'battle', optional: true, x: 29, z: 58, enc: 'icecaves', links: ['e_observatory'] },
    { id: 'e_shelter', ch: 5, name: 'Storm Shelter', type: 'camp', x: 14, z: 67, scene: 'storm', links: ['e_observatory', 'e_wyrm'] },
    { id: 'e_wyrm', ch: 5, name: 'The Wyrm\'s Saddle', type: 'boss', x: 5, z: 72, enc: 'wyrm', scene: 'wyrm_before', after: 'wyrm_after', end: true, links: ['e_shelter', 'f_cliffroad'] },
    // ---------------------------------------------------------------- VI. The Lantern Coast
    { id: 'f_cliffroad', ch: 6, name: 'The Cliff Road', type: 'battle', x: -4, z: 77, enc: 'cliffroad', scene: 'first_sea', links: ['e_wyrm', 'f_gullhaven'] },
    { id: 'f_gullhaven', ch: 6, name: 'Gullhaven', type: 'village', village: 'gullhaven', x: -14, z: 81, scene: 'gullhaven', links: ['f_cliffroad', 'f_tidepools', 'f_dunes'] },
    { id: 'f_tidepools', ch: 6, name: 'The Tidepools', type: 'battle', optional: true, x: -26, z: 84, enc: 'tidepools', links: ['f_gullhaven'] },
    { id: 'f_dunes', ch: 6, name: 'Dune Camp', type: 'camp', x: -7, z: 87, links: ['f_gullhaven', 'f_greytide'] },
    { id: 'f_greytide', ch: 6, name: 'Gullhaven Bay', type: 'boss', x: 1, z: 90, enc: 'greytide', scene: 'greytide_before', after: 'greytide_after', end: true, links: ['f_dunes', 'g_saltmere'] },
    // ---------------------------------------------------------------- VII. Saltmere
    { id: 'g_saltmere', ch: 7, name: 'Saltmere', type: 'village', village: 'saltmere', x: 10, z: 93, scene: 'saltmere', links: ['f_greytide', 'g_harbour'] },
    { id: 'g_harbour', ch: 7, name: 'The Harbour Wall', type: 'battle', x: 17, z: 96, enc: 'harbour', links: ['g_saltmere', 'g_lastcamp'] },
    { id: 'g_lastcamp', ch: 7, name: 'The Last Fire', type: 'camp', x: 22, z: 92, scene: 'lastnight', links: ['g_harbour', 'g_lighthouse'] },
    { id: 'g_lighthouse', ch: 7, name: 'Saltmere Light', type: 'boss', x: 28, z: 96, enc: 'echo', scene: 'echo_before', after: 'finale', final: true, links: ['g_lastcamp'] },
];
export const NODE = Object.fromEntries(NODES.map((n) => [n.id, n]));

/**
 * Villages: each has three restorations, paid for in Gratitude (earned by restoring the Hollowed). Rewards are
 * items, trinkets and bond with the companion the place matters to.
 */
export const VILLAGES = {
    emberwick: {
        name: 'Emberwick', ch: 1,
        restores: [
            { id: 'well', name: 'The Village Well', cost: 3, text: 'Corwen draws the grey out of the well water. The first bucket comes up so cold and clear that Pell drinks three ladles of it.', reward: { tonic: 2, bond: { pell: 8 } } },
            { id: 'ovens', name: 'The Bakehouse Ovens', cost: 5, text: 'The ovens catch, and by evening the whole village smells of bread. A woman presses something warm into Pell\'s hands.', reward: { trinket: 'honeycake', bond: { pell: 10 } } },
            { id: 'belfry', name: 'The Belfry', cost: 8, text: 'The little bell rings for the first time since the war. People come out of their doors and stand in the street, just listening.', reward: { salts: 1, tonic: 1, bond: { pell: 12 } } },
        ],
    },
    lockford: {
        name: 'Lockford', ch: 2,
        restores: [
            { id: 'ferry', name: 'The Ferry Rope', cost: 4, text: 'The old ferry rope is re-spliced, Marisol doing the knots faster than anyone can follow.', reward: { tonic: 2, bond: { marisol: 8 } } },
            { id: 'market', name: 'The River Market', cost: 6, text: 'Stalls go up along the quay. Marisol haggles for a whetstone purely for sport.', reward: { trinket: 'whetstone', bond: { marisol: 10 } } },
            { id: 'lamps', name: 'The Lamps of the Quay', cost: 9, text: 'One by one the quay lamps light. The river doubles them. "Like home," Marisol says, and then nothing else for a while.', reward: { salts: 1, trinket: 'seaglass', bond: { marisol: 12 } } },
        ],
    },
    stwend: {
        name: 'St. Wend\'s Abbey', ch: 3,
        restores: [
            { id: 'garden', name: 'The Herb Garden', cost: 4, text: 'Under the silt, the brothers\' herb beds are still alive. Ilo kneels in the mud and doesn\'t say anything.', reward: { tonic: 2, bond: { ilo: 8 } } },
            { id: 'library', name: 'The Library', cost: 7, text: 'Corwen dries the drowned library page by page. A pressed flower falls out of a psalter, still purple.', reward: { trinket: 'pressedflower', bond: { ilo: 10 } } },
            { id: 'chapel', name: 'The Chapel Windows', cost: 10, text: 'Light comes through the mended windows and lies on the flagstones in coloured pools. Ilo sits in one for an hour.', reward: { salts: 2, bond: { ilo: 14 } } },
        ],
    },
    thornhollow: {
        name: 'Thornhollow', ch: 4,
        restores: [
            { id: 'paths', name: 'The Forest Paths', cost: 4, text: 'The briars draw back from the doors. Children\'s chalk drawings are still on the stones underneath.', reward: { tonic: 2, bond: { kestrel: 6, pell: 4 } } },
            { id: 'mill', name: 'The Woodmill', cost: 7, text: 'The mill wheel turns. Someone\'s grandfather starts whittling on the step again, as if he never stopped.', reward: { trinket: 'carvedfox', bond: { kestrel: 10 } } },
            { id: 'doors', name: 'The Painted Doors', cost: 10, text: 'Under the grey, every door in Thornhollow is painted with its family\'s name. One of them says VANE.', reward: { salts: 1, tonic: 1, bond: { kestrel: 16 } } },
        ],
    },
    observatory: {
        name: 'Wennick\'s Observatory', ch: 5,
        restores: [
            { id: 'stove', name: 'The Iron Stove', cost: 4, text: 'Corwen lights the stove the old way, with a match, because Wennick always said wasting magic on a stove was vulgar.', reward: { tonic: 3, bond: { marisol: 4, ilo: 4 } } },
            { id: 'lens', name: 'The Great Lens', cost: 8, text: 'The great lens is polished and turned to the sky. Everyone takes a turn. Pell sees Saturn and has to sit down.', reward: { trinket: 'starchart', bond: { pell: 6, ilo: 8 } } },
            { id: 'orrery', name: 'The Orrery', cost: 11, text: 'The brass orrery turns again, ticking, every little world in its place. Corwen winds it and does not trust his voice.', reward: { salts: 2, bond: { pell: 6, marisol: 6, ilo: 6, kestrel: 6 } } },
        ],
    },
    gullhaven: {
        name: 'Gullhaven', ch: 6,
        restores: [
            { id: 'nets', name: 'The Drying Nets', cost: 4, text: 'The nets come down from the poles, grey dust shaken out, and the village women start mending as if it were any morning.', reward: { tonic: 2, bond: { marisol: 8 } } },
            { id: 'boats', name: 'The Beached Boats', cost: 8, text: 'Boats are turned right side up, caulked and pushed to the tideline. A boy finds an old sailor\'s pipe in one.', reward: { trinket: 'pipe', bond: { marisol: 10 } } },
            { id: 'beacon', name: 'The Harbour Beacon', cost: 12, text: 'The beacon catches. For the first time in years, a light shows the boats the way home.', reward: { salts: 2, trinket: 'shell', bond: { marisol: 14 } } },
        ],
    },
    saltmere: {
        name: 'Saltmere', ch: 7,
        restores: [
            { id: 'inn', name: 'The Gull & Lantern Inn', cost: 3, text: 'The inn sign is rehung. Nan Petrie, who runs it, kisses Marisol on both cheeks and then hits her with a towel for being away so long.', reward: { tonic: 3 } },
            { id: 'cottage', name: 'The Cottage on the Point', cost: 6, text: 'A little white cottage at the end of the point, empty since the war. Somebody will need it.', reward: { salts: 1, bond: { pell: 5, marisol: 5, ilo: 5, kestrel: 5 } } },
            { id: 'garden', name: 'The Cliff Garden', cost: 9, text: 'Thrift and sea-kale and heartsease come back up along the cliff path, pink and purple, right down to the water.', reward: { salts: 1, tonic: 2, bond: { pell: 5, marisol: 5, ilo: 5, kestrel: 5 } } },
        ],
    },
};

/** Camps: how many moments of kindness Corwen can give on a first rest. */
export const CAMP = { moments: 3, talk: 6, gift: { loved: 24, liked: 14, other: 6 }, kindness: 14, relicGift: 25 };

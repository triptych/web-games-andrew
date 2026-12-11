// Broadside Bay — everything that wants your treasure. `move` is 'sea' or 'land': which lanes it can use.
// hp, speed (tiles/s), armor (flat damage taken off each hit), gold on a kill, leak = hoard damage if it gets through.
// A boss that reaches the hoard takes its bite and circles back out to sea for another pass.
// tags: beast (harpoons do double), pirate, magic, undead. `from`: the first voyage step (depth) it can appear at, so
// the first battles bring in one new kind of foe at a time (each gets a tutorial card the first time it is seen). `art` is the fal prompt (sprites face LEFT, toward the hoard).

export const ENEMIES = {
    rowboat: {
        name: 'Raider Rowboat', move: 'sea', hp: 30, speed: 1.0, gold: 4, leak: 1, tags: ['pirate'], cost: 4, act: 1,
        art: 'a small wooden rowboat crammed with three scruffy snarling cartoon pirates waving cutlasses, one rowing with oars, seen from a high three-quarter angle, facing left',
    },
    shark: {
        name: 'Shark', from: 1, move: 'sea', hp: 22, speed: 2.0, gold: 4, leak: 1, tags: ['beast'], cost: 4, act: 1,
        art: 'a grinning grey cartoon shark lunging forward with its huge mouth open full of jagged teeth, its whole body and tail visible, swimming toward the left',
    },
    jelly: {
        name: 'Jellyfish Bloom', from: 2, move: 'sea', hp: 40, speed: 0.6, gold: 5, leak: 1, tags: ['beast'], cost: 6, act: 1, splits: 'jellet',
        art: 'a big glowing pink and purple cartoon jellyfish with a grumpy face, wobbly bell and long dangling tentacles, floating',
    },
    jellet: {
        name: 'Jellet', move: 'sea', hp: 12, speed: 1.0, gold: 1, leak: 1, tags: ['beast'], cost: 0, act: 9, scale: 0.6, sprite: 'jelly',
    },
    mermaid: {
        name: 'Vengeful Mermaid', from: 2, move: 'sea', hp: 55, speed: 1.1, gold: 7, leak: 1, tags: ['magic'], cost: 9, act: 1,
        attack: { range: 1.8, dmg: 6, every: 1.5, target: 'ship' },
        art: 'an angry vengeful cartoon mermaid with wild sea-green hair, a teal scaly tail and a coral crown, conjuring a ball of swirling water in her raised hand, her whole tail visible, floating upright',
    },
    siren: {
        name: 'Siren', move: 'sea', hp: 70, speed: 0.8, gold: 10, leak: 2, tags: ['magic'], cost: 14, act: 2,
        charm: { range: 2.0, every: 5, dur: 2 },
        art: 'a beautiful but eerie cartoon siren with long violet hair and pale blue skin, sitting on a small mossy rock and singing with glowing purple music notes swirling from her mouth, facing left',
    },
    brig_e: {
        name: 'Black Brig', move: 'sea', hp: 180, speed: 0.55, armor: 3, gold: 18, leak: 3, tags: ['pirate'], cost: 22, act: 1, elite: true,
        attack: { range: 2.5, dmg: 10, every: 2, target: 'any' },
        art: 'a menacing enemy pirate brig with tattered black sails, a skull and crossbones flag and smoking cannons, seen from a high three-quarter angle, sailing toward the left',
    },
    ghost: {
        name: 'Ghost Ship', move: 'sea', hp: 120, speed: 0.8, gold: 14, leak: 3, tags: ['undead'], cost: 18, act: 3,
        phase: { every: 4, dur: 1.5 },
        art: 'a spooky glowing ghostly green phantom pirate ship, translucent and rotting, with ragged sails and skeleton crew, seen from a high three-quarter angle, sailing toward the left',
    },
    cutlass: {
        name: 'Cutlass Pirate', move: 'land', hp: 35, speed: 1.0, gold: 4, leak: 1, tags: ['pirate'], cost: 4, act: 1,
        attack: { range: 1.4, dmg: 4, every: 1.5, target: 'land' },
        art: 'a scruffy snarling cartoon pirate with a red bandana, an eyepatch and a big curved cutlass, charging forward, full body, facing left',
    },
    monkey: {
        name: 'Powder Monkey', from: 1, move: 'land', hp: 20, speed: 1.8, gold: 5, leak: 1, tags: ['pirate'], cost: 5, act: 1, blast: { r: 1.4, dmg: 18 },
        art: 'a mischievous cartoon monkey in a tiny pirate hat running with a lit round black bomb held over its head, sparks flying from the fuse, full body, facing left',
    },
    crab: {
        name: 'Armored Crab', move: 'land', hp: 60, speed: 0.7, armor: 4, gold: 6, leak: 1, tags: ['beast'], cost: 8, act: 2,
        art: 'a big chunky red armored cartoon crab with huge snapping claws and a barnacle-covered shell, scuttling sideways, facing left',
    },
    skeleton: {
        name: 'Skeleton Buccaneer', move: 'land', hp: 40, speed: 0.9, gold: 6, leak: 1, tags: ['undead'], cost: 8, act: 2, revive: 0.5,
        art: 'a rattling cartoon skeleton pirate with a tattered tricorn hat, a rusty cutlass and glowing green eye sockets, walking, full body, facing left',
    },
    captain_e: {
        name: 'Pirate Captain', move: 'land', hp: 150, speed: 0.7, gold: 16, leak: 3, tags: ['pirate'], cost: 20, act: 2, elite: true,
        rally: { r: 1.6, speed: 0.3 },
        attack: { range: 1.8, dmg: 8, every: 1.6, target: 'land' },
        art: 'a big swaggering rival pirate captain with a huge black beard, a long red coat, a giant feathered hat and a flintlock pistol raised, full body, facing left',
    },
    // ---------------------------------------------------------------- bosses (one per act)
    blackgill: {
        name: 'Captain Blackgill', move: 'sea', hp: 800, speed: 0.28, armor: 2, gold: 120, leak: 10, tags: ['pirate'], boss: true, act: 1,
        broadside: { range: 3.2, dmg: 16, every: 4, n: 2 }, summon: { id: 'rowboat', every: 6, n: 1 },
        art: 'an enormous fearsome black pirate galleon with a giant fish-skull figurehead, green-tinged sails and a fish-faced pirate captain with gills and a huge hat roaring at the bow, cannons blazing, seen from a high three-quarter angle, sailing toward the left',
    },
    morwenna: {
        name: 'Morwenna, the Siren Queen', move: 'sea', hp: 2300, speed: 0.3, armor: 3, gold: 160, leak: 14, tags: ['magic'], boss: true, act: 2,
        charm: { range: 3.0, every: 6, dur: 2.5 }, summon: { id: 'mermaid', every: 9, n: 2 }, heal: { r: 2.2, hps: 8 },
        art: 'a towering regal siren queen seated on a throne of coral and pearls, with flowing silver hair, a jagged crown of shells, a glowing trident and a long shimmering violet tail, singing menacingly, facing left',
    },
    kraken: {
        name: 'The Kraken', move: 'sea', hp: 4200, speed: 0.22, armor: 6, gold: 250, leak: 18, tags: ['beast'], boss: true, act: 3,
        slam: { range: 4.5, dmg: 26, every: 4.5, stun: 1.5 }, summon: { id: 'shark', every: 7, n: 2 },
        art: 'a gigantic angry red-purple cartoon kraken with a huge round head, glaring yellow eyes, a furious beak and many enormous suckered tentacles thrashing, facing left',
    },
};

export const ENEMY_IDS = Object.keys(ENEMIES);
export const BOSS_BY_ACT = { 1: 'blackgill', 2: 'morwenna', 3: 'kraken' };

// Content tables: terrain, tools, gods, wishes and deals. Pure data (the wish tests are pure functions of a census).

export const T = { SEA: 0, SAND: 1, GRASS: 2, FOREST: 3, ROCK: 4, LAVA: 5, ASH: 6, RIVER: 7 };
export const TERRAIN_NAMES = ['Sea', 'Beach', 'Meadow', 'Grove', 'Rock', 'Lava', 'Ash', 'River'];

/** Every tool the player can pick. kind: terra (shapes land), build (a building), act (no tile). */
export const TOOLS = {
    look:      { kind: 'act',   icon: '👁️', label: 'Look',        cost: {},                       tip: 'Tap a tile to see what is on it.' },
    raise:     { kind: 'terra', icon: '🌊', label: 'Raise shore', cost: { lava: 3 },              tip: 'Lift the sea floor next to land into a beach.' },
    lift:      { kind: 'terra', icon: '⛰️', label: 'Lift hill',   cost: { lava: 4 },              tip: 'Raise land one step (up to 4). Rivers need a hill to start from.' },
    sow:       { kind: 'terra', icon: '🌱', label: 'Sow meadow',  cost: { lava: 1 },              tip: 'Turn inland sand, low rock or ash into meadow.' },
    forest:    { kind: 'terra', icon: '🌳', label: 'Plant grove', cost: { lava: 2 },              tip: 'Grow a grove on a meadow. Needs the Land god\'s blessing.' },
    river:     { kind: 'terra', icon: '💧', label: 'Spring',      cost: { lava: 5 },              tip: 'Tap a hill (height 2+): a river runs downhill to the sea.' },
    hut:       { kind: 'build', icon: '🛖', label: 'Hut',         cost: { wood: 4 },              tip: 'Houses 3 villagers.' },
    farm:      { kind: 'build', icon: '🌾', label: 'Farm',        cost: { wood: 4 },              tip: 'Grows food on a meadow. Better beside a river.' },
    lodge:     { kind: 'build', icon: '🪓', label: 'Lodge',       cost: { wood: 4 },              tip: 'Gathers wood from groves around it (and driftwood).' },
    dock:      { kind: 'build', icon: '⚓', label: 'Dock',        cost: { wood: 5 },              tip: 'Fishing on a beach by the sea.' },
    shrine:    { kind: 'build', icon: '⛩️', label: 'Shrine',      cost: { wood: 6, lava: 2 },     tip: 'Makes faith, and raises the lava you can hold.' },
    totem:     { kind: 'build', icon: '🗿', label: 'Totem',       cost: { wood: 5, faith: 3 },    tip: 'Catches the rival\'s lava bombs within 3 tiles.' },
    wall:      { kind: 'build', icon: '🧱', label: 'Sea wall',    cost: { wood: 2 },              tip: 'Cheap block on a beach. Keeps the tide off a hut.' },
    sanctuary: { kind: 'build', icon: '🦌', label: 'Sanctuary',   cost: { wood: 8, faith: 2 },    tip: 'A safe glade: more animals, a little faith.' },
    clear:     { kind: 'act',   icon: '🧹', label: 'Clear',       cost: {},                       tip: 'Remove a building (half the wood back).' },
    strike:    { kind: 'act',   icon: '☄️', label: 'Strike',      cost: { lava: 15 },             tip: 'Hurl lava at the rival volcano. Friends make it hit harder.' },
};
export const BUILDINGS = ['hut', 'farm', 'lodge', 'dock', 'shrine', 'totem', 'wall', 'sanctuary'];
export const TOOL_ORDER = ['look', 'raise', 'sow', 'lift', 'forest', 'river', 'hut', 'farm', 'lodge', 'dock', 'shrine', 'totem', 'wall', 'sanctuary', 'clear', 'strike'];
export const BASE_TOOLS = ['look', 'raise', 'lift', 'sow', 'hut', 'farm', 'lodge', 'clear'];

/** Work buildings need a villager at them; the rest don't. */
export const NEEDS_WORKER = { farm: true, lodge: true, dock: true, shrine: true, sanctuary: true };

/** Tools unlocked by meeting a god. */
export const GOD_UNLOCKS = { sky: ['shrine'], ocean: ['dock', 'wall'], land: ['forest', 'river'], animals: ['sanctuary'] };

const RES_ICON = { lava: '🌋', wood: '🪵', food: '🍖', faith: '✨', pearls: '🦪' };
export const resIcon = (k) => RES_ICON[k] || k;

/**
 * The four gods. `meet` is when they arrive (a pure test of the census); each has two wishes (a
 * goal that raises friendship) and deals (a standing boon, paid for every dawn). Lines are what
 * they say; `voice` names the recorded clip (assets/audio/voice/<god>-<key>.mp3) when there is one.
 */
export const GODS = {
    sky: {
        name: 'Cirra', title: 'Goddess of Sky', emoji: '☁️', color: '#bfe3ff', likes: 'faith',
        hint: 'Cirra drifts in once the first hut has a roof.',
        meet: (c, G) => c.huts >= 1 && G.day >= 2,
        lines: {
            meet: ['Oooh! A volcano! A teeny one! Hello, hello. I am Cirra, and I take care of the weather.',
                   'You have people already? Lovely. Build me a shrine and I will stop by with the rain. Mostly.'],
            wish: 'Bless you! The air is so much sweeter down here now.',
            deal: 'A deal! I will water your fields and you will say nice things about clouds.',
            lapse: 'Oh. Nobody paid me. I am a little cross, but only a little.',
        },
        wishes: [
            { id: 'shrines2', text: 'Build 2 shrines so I have somewhere to land.', test: (c) => c.shrines >= 2 },
            { id: 'land70', text: 'Make a proper island: 70 tiles of land.', test: (c) => c.land >= 70 },
        ],
        deals: [
            { id: 'rain', name: 'Gentle Rains', need: 0, upkeep: { faith: 3 }, desc: 'Farms make half as much again, groves spread twice as fast and ash heals quicker.' },
            { id: 'shield', name: 'Storm Shield', need: 35, upkeep: { faith: 6 }, desc: 'Half of the rival\'s lava bombs are put out in the air.' },
        ],
    },
    ocean: {
        name: 'Old Tidewick', title: 'God of the Sea', emoji: '🌊', color: '#4fb6e8', likes: 'wood',
        hint: 'Tidewick comes to look at an island of 44 tiles or more.',
        meet: (c, G) => c.land >= 44 && G.day >= 3,
        lines: {
            meet: ['Hrrm. The shore is where I used to be. Now there is a little volcano standing in it.',
                   'Do not look so alarmed, pup. I like a good beach. Show me docks, and we shall talk fish.'],
            wish: 'Hrrm! Fine work. The tide agrees with you.',
            deal: 'A bargain with the sea. Mind you keep your end, pup.',
            lapse: 'The tide goes out on a debt, little fire.',
        },
        wishes: [
            { id: 'docks2', text: 'Build 2 docks.', test: (c) => c.docks >= 2 },
            { id: 'turtles4', text: 'Let 4 turtles nest on your beaches.', test: (c) => c.fauna.turtles >= 4 },
        ],
        deals: [
            { id: 'fish', name: 'Fish Run', need: 0, upkeep: { wood: 2 }, desc: 'Docks bring in twice the fish.' },
            { id: 'pearls', name: 'Pearl Divers', need: 20, upkeep: { food: 3 }, desc: 'Docks also bring up pearls: the gift every god loves.' },
            { id: 'tide', name: 'Tidal Wall', need: 35, upkeep: { faith: 5 }, desc: 'Bombs that fall on the shore are swallowed by the sea.' },
        ],
    },
    land: {
        name: 'Mossmother Burr', title: 'Goddess of the Land', emoji: '🪨', color: '#8fcf6a', likes: 'lava',
        hint: 'Burr stirs when there are 6 or more meadow tiles.',
        meet: (c, G) => c.grass + c.forest >= 6 && G.day >= 3,
        lines: {
            meet: ['Mmmm. Warm stone. Somebody has been making soil. Is it you, little hot one?',
                   'I grow groves and I point rivers. Bring me lava to warm my old bones and I will teach you both.'],
            wish: 'Mmmm. The ground feels well tended. Thank you, dear.',
            deal: 'Done. The roots will remember it.',
            lapse: 'The roots forget slowly. But they do forget.',
        },
        wishes: [
            { id: 'groves10', text: 'Grow 10 grove tiles.', test: (c) => c.forest >= 10 },
            { id: 'river', text: 'Run a river to the sea (4 river tiles).', test: (c) => c.river >= 4 },
        ],
        deals: [
            { id: 'regrow', name: 'Heartwood Pact', need: 0, upkeep: { lava: 2 }, desc: 'Groves that lodges cut grow straight back.' },
            { id: 'ward', name: 'Stoneward', need: 35, upkeep: { faith: 4 }, desc: 'Totems catch bombs one tile further away.' },
        ],
    },
    animals: {
        name: 'Fennel', title: 'Spirit of the Wild', emoji: '🦊', color: '#ffb35c', likes: 'food',
        hint: 'Fennel follows the birdsong into 6 or more grove tiles.',
        meet: (c, G) => c.forest >= 6 && G.day >= 3,
        lines: {
            meet: ['Pssst. I have been following your trees. Oh! Do not mind the foxes, they are me.',
                   'I am Fennel. All the small creatures say your island smells of warm stone and good pines.'],
            wish: 'Yip! The whole forest says thank you.',
            deal: 'Shake on it! Gently. The squirrels are watching.',
            lapse: 'The herd got hungry. They are sad.',
        },
        wishes: [
            { id: 'deer6', text: 'Let 6 deer live on the island.', test: (c) => c.fauna.deer >= 6 },
            { id: 'wild12', text: 'Have 12 animals of 3 different kinds.', test: (c) => c.animals >= 12 && c.species >= 3 },
        ],
        deals: [
            { id: 'herds', name: 'Gentle Herds', need: 0, upkeep: { food: 3 }, desc: 'Animals settle twice as fast and bring twice the faith.' },
            { id: 'guard', name: 'Guardian Herd', need: 35, upkeep: { faith: 3 }, desc: 'When a bomb wrecks a hut, the animals lead the villagers away. Nobody is lost.' },
        ],
    },
};
export const GOD_IDS = ['sky', 'ocean', 'land', 'animals'];

export const RIVAL_INFO = {
    name: 'Ashmaw', title: 'The Rival Volcano', emoji: '🔥', color: '#ff5a2e',
    lines: {
        warn: ['RRRRRMBLE. Your little island looks flammable.', 'I am coming for your trees. And your huts. And your tiny feelings.'],
        big: 'THE SKY WILL BE ASH! ALL OF IT! EVEN THE NICE PARTS!',
        defeat: 'Hrrk... fine. Fine! I will sulk at the bottom of the sea. Quietly.',
        peace: 'Hmph. Your island is... not terrible. I will go back to sleep.',
    },
};

export const LIKED_BONUS = 'pearls';

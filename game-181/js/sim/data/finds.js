// Every thing the beach can give you, and every creature you can sketch. Pure data.
//
// zone: where it turns up. 'dry' = the upper beach and the wrack line, 'wash' = left behind by the
//       backwash in the swash zone, 'pool' = the tide pools on the rocky point (low tide only).
// w: how common it is within its zone (relative weight). 0 = never placed at random (treasures are
//    scheduled one at a time instead, see sim/beach.js).
// day: the first day it can appear.
// art: what the icon painting shows (dev/art/prompts.mjs builds the ElevenLabs prompts from this).
// note: the line in the journal, in the beachcomber's own words.

export const KINDS = ['shell', 'glass', 'stone', 'flotsam', 'treasure'];

export const FINDS = [
    // ---------------------------------------------------------------- shells
    { id: 'scallop', name: 'Scallop shell', kind: 'shell', zone: 'dry', w: 10, day: 1, color: '#e9a27c',
        art: 'a ribbed fan-shaped scallop shell, peach and cream stripes', note: 'Ribbed like a little fan. Every one is striped a different sunrise.' },
    { id: 'cockle', name: 'Cockle', kind: 'shell', zone: 'wash', w: 10, day: 1, color: '#e7d8bf',
        art: 'a rounded heart-shaped cockle shell with deep ribs, creamy white and tan', note: 'Fat and ridged, and it fits the hollow of your thumb exactly.' },
    { id: 'whelk', name: 'Whelk', kind: 'shell', zone: 'dry', w: 6, day: 1, color: '#c9a77e',
        art: 'a spiral whelk shell, sandy brown with a pale pink opening', note: 'Hold it to your ear. Yes, the sea is still in there.' },
    { id: 'moonsnail', name: 'Moon snail', kind: 'shell', zone: 'wash', w: 5, day: 1, color: '#c8b6a6',
        art: 'a round glossy moon snail shell, grey-lilac with a dark navel spiral', note: 'A neat round spiral, like a cat asleep in the sun.' },
    { id: 'razor', name: 'Razor clam', kind: 'shell', zone: 'wash', w: 6, day: 1, color: '#b89a74',
        art: 'a long narrow razor clam shell, olive brown with a violet sheen', note: 'Long and straight as an old-fashioned razor. Hence the name.' },
    { id: 'mussel', name: 'Mussel', kind: 'shell', zone: 'dry', w: 8, day: 1, color: '#334a6b',
        art: 'a blue-black mussel shell with a pearly blue inside', note: 'Midnight outside, mother-of-pearl inside.' },
    { id: 'limpet', name: 'Limpet', kind: 'shell', zone: 'pool', w: 6, day: 1, color: '#a99a86',
        art: 'a small conical limpet shell, grey with radiating tan rays', note: 'A tiny tent. They cling so hard the rocks wear grooves for them.' },
    { id: 'sanddollar', name: 'Sand dollar', kind: 'shell', zone: 'wash', w: 2, day: 2, color: '#efe6d6',
        art: 'a flat round white sand dollar with a five-petal flower pattern on top', note: 'Whole ones are rare. This one is perfect, petals and all.' },
    { id: 'cowrie', name: 'Cowrie', kind: 'shell', zone: 'pool', w: 2, day: 2, color: '#d7a46a',
        art: 'a small glossy egg-shaped cowrie shell, spotted honey and white, toothed slit underneath', note: 'Glossy as a sweet. People once used these as money.' },
    { id: 'augur', name: 'Turret shell', kind: 'shell', zone: 'pool', w: 3, day: 1, color: '#bfa58b',
        art: 'a slender pointed turret shell, a tall tight spiral, honey brown', note: 'A spiral staircase for someone very small.' },

    // ---------------------------------------------------------------- sea glass
    { id: 'glass_white', name: 'Clear sea glass', kind: 'glass', zone: 'wash', w: 9, day: 1, color: '#e9f0ee',
        art: 'a frosted clear-white piece of tumbled sea glass, softly rounded', note: 'Frosted like breath on a window. It was a jam jar once, maybe.' },
    { id: 'glass_green', name: 'Green sea glass', kind: 'glass', zone: 'wash', w: 8, day: 1, color: '#6fae72',
        art: 'a frosted bottle-green piece of tumbled sea glass, softly rounded', note: 'Bottle green. Hold it to the sun and the beach turns into a forest.' },
    { id: 'glass_brown', name: 'Amber sea glass', kind: 'glass', zone: 'wash', w: 8, day: 1, color: '#b0743a',
        art: 'a frosted amber-brown piece of tumbled sea glass, softly rounded', note: 'Honey coloured, and warm in the hand.' },
    { id: 'glass_seafoam', name: 'Seafoam glass', kind: 'glass', zone: 'wash', w: 4, day: 1, color: '#a9d8c8',
        art: 'a frosted pale seafoam-green piece of tumbled sea glass, softly rounded', note: 'The colour of the water over sand, kept.' },
    { id: 'glass_cobalt', name: 'Cobalt sea glass', kind: 'glass', zone: 'wash', w: 2, day: 2, color: '#2f5fc4',
        art: 'a frosted deep cobalt-blue piece of tumbled sea glass, softly rounded', note: 'Old medicine bottles were this blue. A lucky find.' },
    { id: 'glass_lavender', name: 'Lavender glass', kind: 'glass', zone: 'wash', w: 1, day: 3, color: '#b9a3d9',
        art: 'a frosted pale lavender piece of tumbled sea glass, softly rounded', note: 'Clear glass from long ago, turned violet by a hundred years of sun.' },
    { id: 'glass_ruby', name: 'Ruby sea glass', kind: 'glass', zone: 'wash', w: 0.5, day: 4, color: '#c23a46',
        art: 'a frosted deep ruby-red piece of tumbled sea glass, softly rounded, glowing', note: 'Red is the rarest of all. Gold was mixed into the glass to make it.' },

    // ---------------------------------------------------------------- stones
    { id: 'granite', name: 'Speckled granite', kind: 'stone', zone: 'dry', w: 9, day: 1, color: '#9b9690',
        art: 'a smooth oval pebble of speckled grey granite', note: 'Salt and pepper. Smooth as a bar of soap.' },
    { id: 'quartz', name: 'White quartz', kind: 'stone', zone: 'wash', w: 7, day: 1, color: '#eeeae2',
        art: 'a smooth milky-white quartz pebble, slightly translucent', note: 'Milky and cool. It glows a little when wet.' },
    { id: 'slate', name: 'Skimming stone', kind: 'stone', zone: 'dry', w: 6, day: 1, color: '#6b7178',
        art: 'a flat thin smooth dark grey slate skimming stone', note: 'Perfectly flat. It wants to skip. You keep it anyway.' },
    { id: 'jasper', name: 'Red jasper', kind: 'stone', zone: 'wash', w: 4, day: 1, color: '#a8513c',
        art: 'a smooth rust-red jasper pebble with faint darker veins', note: 'Brick red, and it shines like it was polished.' },
    { id: 'agate', name: 'Banded agate', kind: 'stone', zone: 'wash', w: 2, day: 2, color: '#d8a879',
        art: 'a smooth translucent agate pebble with concentric orange and cream bands', note: 'Rings inside, like a tree. Hold it up and the light comes through.' },
    { id: 'hagstone', name: 'Hag stone', kind: 'stone', zone: 'dry', w: 1, day: 3, color: '#8f8a80',
        art: 'a smooth grey pebble with a natural round hole worn right through it', note: 'A stone with a hole worn through. Look through it and you see the fairies, they say.' },
    { id: 'heartstone', name: 'Heart stone', kind: 'stone', zone: 'wash', w: 1, day: 3, color: '#c9b9a9',
        art: 'a smooth pale pebble shaped almost exactly like a heart', note: 'The sea made this shape all by itself. It took a very long time.' },

    // ---------------------------------------------------------------- flotsam
    { id: 'driftwood', name: 'Driftwood', kind: 'flotsam', zone: 'dry', w: 7, day: 1, color: '#c2b5a0',
        art: 'a silver-grey bleached driftwood stick, smooth and twisted', note: 'Silver and soft as felt. Good for a board.' },
    { id: 'driftknot', name: 'Driftwood knot', kind: 'flotsam', zone: 'dry', w: 3, day: 1, color: '#a8977e',
        art: 'a rounded knot of bleached driftwood with swirling grain', note: 'The tree grew around something here, and the sea kept only that.' },
    { id: 'rope', name: 'Rope', kind: 'flotsam', zone: 'dry', w: 5, day: 1, color: '#d0a74e',
        art: 'a short frayed coil of faded orange-yellow ship rope', note: 'A bit of a ship\u2019s life, faded to the colour of straw.' },
    { id: 'cork', name: 'Net float', kind: 'flotsam', zone: 'dry', w: 4, day: 1, color: '#c48a52',
        art: 'a round cork fishing-net float with a hole through the middle, weathered', note: 'A cork float from a net. It bobbed all the way here.' },
    { id: 'feather', name: 'Gull feather', kind: 'flotsam', zone: 'dry', w: 6, day: 1, color: '#e8e8e8',
        art: 'a single white and grey seagull feather', note: 'Light as nothing. The wind kept trying to take it back.' },
    { id: 'seabean', name: 'Sea bean', kind: 'flotsam', zone: 'wash', w: 1, day: 3, color: '#6a3f26',
        art: 'a glossy chestnut-brown heart-shaped sea bean seed', note: 'A seed from a rainforest vine, adrift for a year or more. Sailors kept them for luck.' },
    { id: 'glassfloat', name: 'Glass float', kind: 'flotsam', zone: 'dry', w: 0, day: 2, color: '#5fa8a0',
        art: 'a round blue-green glass fishing float wrapped in a faded rope net', note: 'An old glass fishing float, still in its net. It came from very far away.' },

    // ---------------------------------------------------------------- treasures (one of each, ever)
    { id: 'marble', name: 'Glass marble', kind: 'treasure', zone: 'wash', w: 0, day: 1, color: '#4c8fd6',
        art: 'a glass marble with a twist of blue and white inside, slightly frosted', note: 'Somebody lost this a long time ago, and had to go home without it.' },
    { id: 'shard', name: 'Willow-pattern shard', kind: 'treasure', zone: 'wash', w: 0, day: 1, color: '#5e7fb8',
        art: 'a broken shard of white porcelain with blue willow-pattern painting, edges worn smooth', note: 'Blue willow. A plate from someone\u2019s Sunday table, softened by the sea.' },
    { id: 'button', name: 'Brass button', kind: 'treasure', zone: 'wash', w: 0, day: 2, color: '#c2a14a',
        art: 'a tarnished round brass coat button with an anchor stamped on it', note: 'An anchor on it. A sailor\u2019s coat, a long time ago.' },
    { id: 'pipe', name: 'Clay pipe', kind: 'treasure', zone: 'dry', w: 0, day: 2, color: '#e5ddd0',
        art: 'a small white clay tobacco pipe bowl with a short broken stem', note: 'A clay pipe bowl. Fishermen smoked these two hundred years ago.' },
    { id: 'coin', name: 'Old coin', kind: 'treasure', zone: 'wash', w: 0, day: 3, color: '#b98b4d',
        art: 'a worn old copper coin, green-brown patina, a faint crowned head', note: 'The face on it is worn almost away. Whose pocket was it in?' },
    { id: 'key', name: 'Iron key', kind: 'treasure', zone: 'dry', w: 0, day: 3, color: '#7d5b45',
        art: 'a small old rusty iron key with a looped bow', note: 'A little rusty key. Somewhere, a box is still waiting for it.' },
    { id: 'watch', name: 'Pocket watch', kind: 'treasure', zone: 'wash', w: 0, day: 4, color: '#c9a24f',
        art: 'a small closed brass pocket watch, scratched and worn, with a short chain', note: 'Stopped at ten past four. You don\u2019t wind it. Some things should rest.' },
    { id: 'locket', name: 'Locket', kind: 'treasure', zone: 'wash', w: 0, day: 5, color: '#d8b25a',
        art: 'a small heart-shaped gold locket on a fine broken chain, a little tarnished', note: 'A heart-shaped locket. Inside, a tiny photograph: two people laughing on this same beach.' },
    { id: 'bottle', name: 'Message in a bottle', kind: 'treasure', zone: 'wash', w: 0, day: 1, color: '#7fb4a0',
        art: 'a small old green glass bottle with a cork and a rolled paper letter inside', note: 'A corked bottle with a letter rolled up inside.' },
];

// Creatures are sketched, never taken.
export const CREATURES = [
    { id: 'hermit', name: 'Hermit crab', zone: 'pool', day: 1, range: 3,
        art: 'a tiny hermit crab peeking out of a borrowed spiral shell', note: 'Living in a borrowed shell. When it grows, it will move house.' },
    { id: 'crab', name: 'Shore crab', zone: 'wet', day: 1, range: 3.5,
        art: 'a small green-brown shore crab, claws raised', note: 'Walks sideways, waves its claws at you, very brave.' },
    { id: 'sandpiper', name: 'Sandpiper', zone: 'edge', day: 1, range: 6,
        art: 'a small sandpiper shorebird with speckled brown back and thin legs, running', note: 'They chase the waves out and run away from them coming in. Every time.' },
    { id: 'gull', name: 'Herring gull', zone: 'dry', day: 1, range: 7,
        art: 'a herring gull standing, white with grey wings and a yellow beak', note: 'Watching you with one eye, in case you have chips.' },
    { id: 'starfish', name: 'Starfish', zone: 'pool', day: 1, range: 3,
        art: 'an orange five-armed starfish', note: 'Five arms and, at the tip of each, a tiny eye.' },
    { id: 'anemone', name: 'Sea anemone', zone: 'pool', day: 2, range: 3,
        art: 'a red beadlet sea anemone with soft open tentacles', note: 'Closed it is a jelly sweet. Open, a flower that eats shrimp.' },
    { id: 'jelly', name: 'Moon jelly', zone: 'wet', day: 2, range: 3,
        art: 'a translucent pale moon jellyfish with four violet rings, seen from above, a soft white rim', note: 'Washed up and glassy, with four little rings. You don\u2019t touch. You just look.' },
    { id: 'seal', name: 'Grey seal', zone: 'rocks', day: 3, range: 16,
        art: 'a grey seal resting on a rock, looking back, whiskers and big dark eyes', note: 'Lying on the far rocks, watching you with big wet eyes. It sighed, and went back to sleep.' },
];

// The letters in the bottles, in the order they are found.
export const LETTERS = [
    { from: 'June 1951', text: 'Tom, I am throwing this from the end of our beach because you are out past the edge of the map and the post does not go there. The shed is finished. I put a window on the sea side so I can watch for your boat while I work. I have started collecting the green glass. Come home and see. \u2014 Ada' },
    { from: 'August 1951', text: 'Tom, the sandpipers are back, running at the waves and away again like children at a party. I made you a mobile out of sea glass and the old net floats. It turns when the door opens. I think it is the best thing I have ever made, and I am cross that you are not here to be told so. \u2014 A.' },
    { from: 'December 1951', text: 'Dear Tom, a storm last night, and in the morning the beach was covered in treasures, as if the sea had emptied its pockets for me. A blue marble, a clay pipe, a key to nothing. I keep them all on the shelf by the window. The light is gold there in the evenings. \u2014 Ada' },
    { from: 'May 1952', text: 'Tom, I have your locket. It came back to me on the tide, chain and all, the one I gave you on the pier. I won\u2019t write what I thought when I saw it. I sat by the window a long time. I am keeping the lamp lit anyway. \u2014 A.' },
    { from: 'Summer, years later', text: 'To whoever finds this last one: I am old now, and the shed is yours if you want it. This morning I gave Tom\u2019s locket back to the sea; it was always more his than mine. If it finds you, keep it on the shelf by the window. Keep the window clean. Walk the beach in the mornings and bring home what it gives you; make something small and lovely with it in the evening. That is the whole secret. It was a good life. \u2014 Ada' },
];

export const FIND_BY_ID = Object.fromEntries(FINDS.map((f) => [f.id, f]));
export const CREATURE_BY_ID = Object.fromEntries(CREATURES.map((c) => [c.id, c]));
export const TREASURES = FINDS.filter((f) => f.kind === 'treasure');
/** Every journal entry: the finds, then the creatures. */
export const JOURNAL = [...FINDS.map((f) => f.id), ...CREATURES.map((c) => c.id)];

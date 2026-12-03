// The apprentice's road: ranks, the trial that earns each, and what each rank opens. Pure data.
//
// A trial is a list of goals checked against the save: { level }, { brew: id } (ever brewed), { give: { id: n } }
// (handed to Master Orrin when you claim the rank), { hearts: n, friends: k } (k friends at n hearts or more).

export const RANKS = [
    {
        id: 0, name: 'Novice', title: 'Novice Apprentice',
        opens: 'The glade, the Elderwood, Willowrun and Saltmere. The mortar and the cauldron.',
    },
    {
        id: 1, name: 'Initiate', title: 'Initiate of the Hazel Wand',
        trial: { level: 3, brew: 'glowlight', give: { tonic: 1, lavdust: 2 } },
        trialText: 'Reach level 3, brew a Glowlight Draught, and bring me a Meadow Tonic and two Lavender Dust.',
        opens: 'The alembic, spellbook page II, and the dark of Glimmerdeep (with a Glowlight Draught).',
        letter: 'Well done, Initiate! The alembic is yours: mind the copper, it bites when hot. Page II of the spellbook has woken, and with a Glowlight Draught in your belly the caves of Glimmerdeep will not frighten you. Say hello to Grubnik for me. Count your fingers after.',
    },
    {
        id: 2, name: 'Journeyman', title: 'Journeyman of the Moon Kiln',
        trial: { level: 6, brew: 'seekerseye', give: { pearl: 1, amethyst: 1 } },
        trialText: 'Reach level 6, brew a Seeker\'s Eye, and bring me a Moon Pearl and an Amethyst.',
        opens: 'The Moon Kiln and spellbook page III.',
        letter: 'Journeyman! I lit the Moon Kiln for you this morning; it purrs like a cat if you are kind to it. Page III will teach you to fire crystals and salts, and some of the harder brews. Also, Pip tells me you pulled his turnip. The whole valley is talking.',
    },
    {
        id: 3, name: 'Adept', title: 'Adept of the Starlamp',
        trial: { level: 10, brew: 'starlamp', give: { moonmilk: 1, amberglow: 1 }, hearts: 4, friends: 3 },
        trialText: 'Reach level 10, brew a Starlamp, bring me a Moonmilk Elixir and an Amberglow, and be a true friend (four hearts) to three of the valley\'s folk.',
        opens: 'Spellbook page IV and the Underglass Grotto beneath Glimmerdeep (with a Starlamp).',
        letter: 'Adept. I confess I wiped my spectacles twice reading that. The Underglass Grotto lies beneath Glimmerdeep: starmetal grows there, fallen from the sky long ago. With a Starlamp you will see it shine. Page IV is open. And now I can tell you about the Great Working.',
    },
    {
        id: 4, name: 'Magus', title: 'Magus of Hazelmoor',
        trial: { level: 14, brew: 'everbloom', give: { everbloom: 1 } },
        trialText: 'Reach level 14 and brew the Everbloom Elixir: starmetal, moonmilk, and three heirlooms given by friends of six hearts. Bring it to me at the tower.',
        opens: 'The valley blooms. You are a Magus; Hazelmoor is yours to wander.',
        letter: 'There is nothing left for me to teach you, Magus. Only things left for us to discover, together. Now go and pick something. The valley is waiting.',
    },
];

/** What the master writes on the board the first morning, and each new rank's next goal. */
export const PROLOGUE = [
    '*Hazelmoor. A quiet valley of oak woods, a willowed river, a salt-white shore and caves that glitter.',
    '*Master Orrin Hollowell has kept the tower at its heart for a hundred and twelve years. This spring, he took an apprentice.',
    'Ah, there you are! Welcome, welcome. Mind the owl, he bites spectacles.',
    'A wizard is not made by waving wands about. A wizard is made by knowing things: where the moonpetal blooms, what the river is saying, which mushroom is a friend.',
    'So: go out. Walk. Pick things. Bring them home and make them into other things. Each morning I\'ll pin a few errands on the board by the door.',
    'And be kind to the folk you meet out there. Dryads, gnomes, elves, goblins… the valley is full of them. Friends are the rarest ingredient of all.',
    '>I won\'t let you down, Master.',
    'You can\'t, apprentice. That\'s the secret. Off you go. Puck will show you the way.',
];

export const GREAT_WORKING = [
    'Sit, Adept. Tea? No? Then listen.',
    'Once in a lifetime, a wizard brews the Everbloom Elixir. One drop on the valley and every seed in it remembers how to flower.',
    'Hazelmoor has been tired lately. The moonpetals are fewer. The river runs a little thinner every summer.',
    'The Everbloom needs starmetal from the Grotto, moonmilk, and three heirlooms. Heirlooms cannot be found. They can only be given, by friends who trust you with them.',
    '>Then I\'ll earn their trust.',
    'You already have, mostly. I have been watching. Go on.',
];

export const EPILOGUE = [
    '*You climb the tower stairs with the Everbloom Elixir glowing in both hands.',
    '*Master Orrin uncorks it at the window, and lets a single golden drop fall on the wind.',
    '*It drifts over the glade, the Elderwood, the river, the shore. Everywhere it lands, things bloom.',
    'There. Do you hear that? That\'s the valley saying thank you.',
    'Magus of Hazelmoor. It suits you. Now. I believe the moonpetals are out, and you have friends waiting.',
    '*The End… of the apprenticeship. Hazelmoor is still yours to wander, every day, for as long as you like.',
];

/** Puck's hints: the first whose test passes is shown. Tests read the save. */
export const HINTS = [
    { when: (G) => G.stats.picked < 3, text: 'Hoo! Walk up to anything sparkly and press the action button to pick it.' },
    { when: (G) => !G.recipesKnown.includes('lavdust') || !G.stats.crafted, text: 'Back at the tower, the mortar grinds herbs. Try two Lavender into Lavender Dust!' },
    { when: (G) => !Object.keys(G.friends).some((k) => G.friends[k].met), text: 'There are folk out there! Pip gardens just past the glade. Go and say hello.' },
    { when: (G) => G.rank === 0 && !G.brewed.glowlight, text: 'The Glowlight Draught is your trial: Redcap, Lavender Dust and a Hazel Twig, in the cauldron.' },
    { when: (G) => G.rank === 1 && !G.flags.metGrubnik, text: 'Grubnik keeps a stall at the cave mouth up in Cragside, east of the tower.' },
    { when: (G) => G.rank === 1, text: 'Moon Pearls hide in the tidepools at low tide. Low tide comes late morning and near midnight.' },
    { when: (G) => G.rank === 2, text: 'Starlamps want Amberglow, from Dryad\'s Amber in the kiln. Look near Elowen\'s oak.' },
    { when: (G) => G.rank === 3, text: 'Heirlooms come from friends at six hearts. Talk every day, and give them things they love!' },
    { when: () => true, text: 'Hoo. Lovely day for a wander, isn\'t it?' },
];

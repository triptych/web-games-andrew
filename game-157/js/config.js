// EBBTIDE — tuning and constants. Shared by the sim, the view and the tests.

export const VERSION = '1.0.1';
export const SAVE_KEY = 'ebbtide.v1';

export const STEP = 1 / 60;               // the view's animation step; the sim itself is turn-based (act())
export const MAX_FRAME = 0.05;

export const BATTLE = {
    maxEmber: 5,          // Embers a unit can bank
    maxBoost: 3,          // Embers spent on one action at most
    boostPower: 0.7,      // each Ember adds 70% power to a skill (an attack gets an extra hit instead)
    brandBurn: 0.05,      // Kestrel's oath-brand burns 5% of her health each turn until the Ring is hers
    letgoShatter: 3,      // Shell broken on every foe when Corwen lets go of something in the last battle
    resist: 0.75,         // a hit of a kind the foe is not weak to does 75%
    weak: 1.3,            // a hit it is weak to does 130% and cracks one Shell
    resolve: 0.1,         // each defeat in the same battle: the party hits 10% harder and takes 10% less on the retry
    resolveMax: 5,
};

export const START = { tonic: 3, salts: 1 };
export const ITEMS = {
    tonic: { name: 'Tonic', text: 'Heals half of one ally\'s health.' },
    salts: { name: 'Sea Salts', text: 'Wakes a fallen ally with 40% health.' },
};

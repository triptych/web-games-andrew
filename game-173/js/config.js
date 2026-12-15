// Moss & Marigold: tuning and constants. Shared by the sim, the view and the tests.

export const VERSION = '1.2.0';
export const SAVE_KEY = 'moss-and-marigold.v1';

export const START = { coins: 60, rep: 10, beds: 6, energy: 10,
    inv: { 'seed:daisy': 6, 'seed:tulip': 3, compost: 2 },
    flowers: ['daisy', 'tulip', 'lavender', 'rose'] };
export const COLS = 3;                 // beds per row in the back garden
export const FESTIVAL_DAY = 28;        // the Bloom Festival takes the afternoon of this day
export const PERFECT_BONUS = 1;        // an extra stem for a bed that never went a night unwatered
export const SHIP_RATE = 0.5;          // Bramble ships surplus to the city at this share of the price
export const BARGE_RATE = 0.65;        // ...and Sorrel's flower barge at this share, once it sails (sorrel-3)
export const DISCOUNT = 0.8;           // a friendly discount
export const HEART_PTS = 4;            // friendship points per heart
export const MAX_HEARTS = 10;
export const SCENE_HEARTS = [2, 5];    // the first eight's first two chapters (each chapter has its own `hearts`); 5 = a close friend
export const CHAPTER_GAP = 2;          // days between one friend's chapters
export const HANGOUT_PTS = 2;          // friendship for an evening spent together, on top of the choice
export const REST_ENERGY = 2;          // an evening in with Biscuit: this much extra energy the next morning
export const HELPER_DAY = 6;           // Juniper waters the beds on Saturdays (day % 7 === 6) once she helps out
export const VISITS = { base: 4, perRep: 18, max: 10 };
export const CHEER_PTS = 10;          // festival points for each close friend (5+ hearts) cheering you on...
export const CHEER_MAX = 6;            // ...up to this many
export const TIERS = [                 // festival ribbons, best first
    { id: 'gold', name: 'Gold Ribbon', min: 265 },
    { id: 'silver', name: 'Silver Ribbon', min: 205 },
    { id: 'bronze', name: 'Bronze Ribbon', min: 130 },
    { id: 'rosette', name: 'Heartfelt Rosette', min: 0 },
];

/** Improvements bought from the ledger. */
export const UPGRADES = {
    boots: { name: 'Comfy Garden Boots', cost: 60, text: '+3 morning energy.' },
    can: { name: 'Copper Watering Can', cost: 90, text: 'Watering a bed waters its whole row.' },
    sign: { name: 'Painted Shop Sign', cost: 80, text: 'One more customer every afternoon.' },
    beds1: { name: 'Three New Beds', cost: 120, text: 'Dig a third row of beds (9 in all).' },
    window: { name: 'Window Display', cost: 150, text: 'Customers pay 10% more.' },
    beds2: { name: 'Three More Beds', cost: 260, needs: 'beds1', text: 'Dig a fourth row of beds (12 in all).' },
    beds3: { name: 'The Last Three Beds', cost: 420, needs: 'beds2', text: 'Dig a fifth row of beds (15 in all).' },
    tea: { name: 'Thessaly\'s Tea Blend', cost: 200, text: '+3 morning energy.' },
    sprinkler: { name: 'Sprinkler Charm', cost: 420, text: 'Every bed is watered at dawn.' },
};

export const TYPE_CPS = 48;            // dialogue typing speed, characters a second
export const MAX_DPR = 3;

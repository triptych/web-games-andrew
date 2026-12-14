// Moss & Marigold: tuning and constants. Shared by the sim, the view and the tests.

export const VERSION = '1.0.0';
export const SAVE_KEY = 'moss-and-marigold.v1';

export const START = { coins: 60, rep: 10, beds: 6, energy: 10,
    inv: { 'seed:daisy': 6, 'seed:tulip': 3, compost: 2 },
    flowers: ['daisy', 'tulip', 'lavender', 'rose'] };
export const COLS = 3;                 // beds per row in the back garden
export const FESTIVAL_DAY = 28;        // the Bloom Festival takes the afternoon of this day
export const PERFECT_BONUS = 1;        // an extra stem for a bed that never went a night unwatered
export const SHIP_RATE = 0.5;          // Bramble ships surplus to the city at this share of the price
export const DISCOUNT = 0.8;           // a friendly discount
export const HEART_PTS = 4;            // friendship points per heart
export const MAX_HEARTS = 10;
export const SCENE_HEARTS = [2, 5];    // hearts a customer needs for their first and second evening scene
export const VISITS = { base: 3, perRep: 20, max: 8 };
export const TIERS = [                 // festival ribbons, best first
    { id: 'gold', name: 'Gold Ribbon', min: 250 },
    { id: 'silver', name: 'Silver Ribbon', min: 180 },
    { id: 'bronze', name: 'Bronze Ribbon', min: 110 },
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
    tea: { name: 'Thessaly\'s Tea Blend', cost: 200, text: '+3 morning energy.' },
    sprinkler: { name: 'Sprinkler Charm', cost: 420, text: 'Every bed is watered at dawn.' },
};

export const TYPE_CPS = 48;            // dialogue typing speed, characters a second
export const MAX_DPR = 3;

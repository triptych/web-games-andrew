// One More Spin — tuning and constants. Shared by the sim, the view and the tests.

export const VERSION = '1.0.0';
export const SAVE_KEY = 'one-more-spin.v1';

export const STEP = 1 / 120;              // fixed step for the frame loop (the sim itself is turn-based)
export const MAX_FRAME = 0.05;

// ------------------------------------------------------------------ the machine
// The symbols, in sheet order (art/sym-<id>.webp). `pay` is what three on a payline return per line played.
export const SYMBOLS = {
    doubloon: { pay: 10, name: 'Doubloon' },
    rum:      { pay: 16, name: 'Rum' },
    compass:  { pay: 24, name: 'Compass' },
    anchor:   { pay: 24, name: 'Anchor' },
    bell:     { pay: 45, name: "Ship's Bell" },
    lantern:  { pay: 120, name: 'Lantern' },
    ghost:    { pay: 250, name: 'The Captain' },   // wild: stands in for any paying symbol
    skull:    { pay: 0, name: 'Skull' },            // three on a line is a curse
    letter:   { pay: 0, name: 'Sealed Letter' },    // scatter: every one on a played cell is a letter
};
export const SYMBOL_IDS = Object.keys(SYMBOLS);
export const PAIR_PAY = { doubloon: 2 };           // two from the left (with wilds) also pays

// How many of each symbol is on every reel strip. The order is shuffled once from STRIP_SEED, the same in every game.
export const STRIP = { doubloon: 5, rum: 4, compass: 3, anchor: 3, bell: 2, lantern: 1, ghost: 1, skull: 3, letter: 1 };
export const STRIP_SEED = 1717;
export const REELS = 3;
export const ROWS = 3;

// Paylines as the row on each reel (0 top, 1 middle, 2 bottom).
export const LINES = [[1, 1, 1], [0, 0, 0], [2, 2, 2], [0, 1, 2], [2, 1, 0]];
// Stakes: what a spin costs and how many lines it plays. Letters count only on cells a played line crosses.
export const BETS = [
    { cost: 1, lines: 1 },
    { cost: 3, lines: 3 },
    { cost: 5, lines: 5 },
];

export const START_COINS = 40;
export const RESCUE = { coins: 12, unrest: 25 };   // broke: the captain slides you a few coins, and grows restless

// ------------------------------------------------------------------ holds, gamble, curses
export const HOLD = { chance: 0.3, max: 2 };       // after a losing spin, holds light up for the next one
export const GAMBLE = { cap: 240, unrest: 4 };     // double or nothing on a coin flip; at the cap the win is banked
export const CURSE = { take: 0.15, min: 2, unrest: 20 };

// ------------------------------------------------------------------ the haunting
// Unrest rises every spin (faster as the story deepens) and with skulls and ghosts; at 100 a haunting is armed
// and takes the next spin.
export const UNREST = { perSpin: 3, perMemory: 0.6, skull: 4, ghost: 3, after: 15, max: 100 };
export const HAUNTS = {
    possess: { weight: 3 },     // a reel turns to ghosts (wild)
    storm:   { weight: 3 },     // every win this spin pays double
    tithe:   { weight: 2, take: 0.15, min: 2, letters: 1 },   // the sea takes coins and gives back a letter
    whisper: { weight: 2, letters: 2 },                       // she sings; two letters
};

// ------------------------------------------------------------------ the story
// Letters needed for each memory (8), then for the final choice to come round again after "one more spin".
export const MEMORY_COST = [4, 5, 5, 6, 6, 7, 7, 8];
export const FINAL = { again: 4, boundAt: 3 };

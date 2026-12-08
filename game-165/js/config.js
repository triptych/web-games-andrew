// LEXEUM — tuning and constants. Shared by the sim, the view and the tests.

export const VERSION = '1.0.0';
export const SAVE_KEY = 'lexeum.v1';

export const N = 11;                 // the board is N × N
export const CENTER = 5;             // the first word must cover (CENTER, CENTER)
export const RACK = 7;               // tiles in a full rack
export const BINGO = 50;             // bonus for using all seven tiles in one word
export const GOLD_VALUE = 5;         // a golden tile scores this, whatever its letter
export const LOG_MAX = 260;          // story lines kept (and saved)

// The muse: the chance that a drawn tile is one the next needed word is missing.
// Without it a hard word (TELESCOPE, a Q) could take dozens of swaps; with it the bag "knows"
// what you are trying to say. The bot's balance table in game-plan.md is measured with it on.
export const MUSE = 0.35;
// Rack balance: below this many vowels a draw leans to a vowel, at or above MAX_VOWELS to a consonant.
export const MIN_VOWELS = 2;
export const MAX_VOWELS = 5;

// Classic letter values and a 98-tile bag's frequencies (no blanks): the bag never empties,
// each draw is weighted by these counts.
export const VALUES = {
    A: 1, B: 3, C: 3, D: 2, E: 1, F: 4, G: 2, H: 4, I: 1, J: 8, K: 5, L: 1, M: 3,
    N: 1, O: 1, P: 3, Q: 10, R: 1, S: 1, T: 1, U: 1, V: 4, W: 4, X: 8, Y: 4, Z: 10,
};
export const FREQ = {
    A: 9, B: 2, C: 2, D: 4, E: 12, F: 2, G: 3, H: 2, I: 9, J: 1, K: 1, L: 4, M: 2,
    N: 6, O: 8, P: 2, Q: 1, R: 6, S: 4, T: 6, U: 4, V: 2, W: 2, X: 1, Y: 2, Z: 1,
};
export const VOWELS = 'AEIOU';

// Premium squares: T triple word, D double word, L triple letter, l double letter, * the centre (double word).
export const PREMIUM = [
    'T..l.T.l..T',
    '.D...L...D.',
    '..D.l.l.D..',
    'l..D...D..l',
    '..l.....l..',
    'TL...*...LT',
    '..l.....l..',
    'l..D...D..l',
    '..D.l.l.D..',
    '.D...L...D.',
    'T..l.T.l..T',
];

// The opening: WAKE across the centre row, and a rack that can spell LOOK down onto its K.
export const START_WORD = { word: 'WAKE', r: 5, c: 3 };
export const START_RACK = 'LOOTKES';

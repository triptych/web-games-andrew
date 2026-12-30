// Night School for Magic: tuning and constants. Shared by the sim, the UI and the tests.

export const VERSION = '1.0.0';
export const SAVE_KEY = 'night-school-for-magic.v1';
export const SLOTS = 3;                    // manual save slots; slot 0 is the autosave

export const STEP = 1 / 120;               // the mini-games' fixed step (s)
export const MAX_FRAME = 0.05;

export const WEEKS = 8;                    // teaching weeks; the exam follows
export const EVENINGS = ['Tuesday', 'Wednesday', 'Thursday'];

// ------------------------------------------------------------------ the four schools of magic
export const SKILLS = ['runes', 'brew', 'charm', 'ward'];
export const SKILL = {
    runes: { name: 'Runes', verb: 'Trace runes', icon: 0, color: '#b7a6ff', girl: 'isolde', mark: '✒️', blurb: 'Remember the glyph, then draw it back.' },
    brew: { name: 'Brewing', verb: 'Mix potions', icon: 1, color: '#ffb067', girl: 'mari', mark: '⚗️', blurb: 'Hold to pour. Let go on the line.' },
    charm: { name: 'Charms', verb: 'Sing charms', icon: 2, color: '#4fd6c8', girl: 'tam', mark: '🎵', blurb: 'Four strings. Catch each note as it lands.' },
    ward: { name: 'Wards', verb: 'Set wards', icon: 3, color: '#ff8aa6', girl: 'odette', mark: '🕯️', blurb: 'Turn the ley lines until every candle is lit.' },
};
export const CLASS_SUBJECT = ['runes', 'brew', 'charm', 'ward', 'runes', 'brew', 'charm', 'ward'];

// ------------------------------------------------------------------ money and energy
export const START = { coins: 40, energy: 5, skill: 4 };
export const ENERGY_MAX = 6;
export const WAGE = 40;                    // the day job, paid on Sunday
export const RENT = [30, 30, 34, 34, 38, 38, 42, 42, 42];
export const OVERTIME = 24;
export const COST = { study: 2, overtime: 3 };
export const REST = 4;                     // energy from an early night
export const SUNDAY_REST = 2;

// ------------------------------------------------------------------ skill gains. performance p is 0..1
export const GAIN = {
    class: (p) => 3 + 8 * p,
    study: (p) => 2 + 9 * p,
    date: (p, bond) => (4 + 11 * p) * (1 + bond / 250),
};
export const SEAT_HELP = 3;                // sitting beside the girl whose subject it is
export const DRILLED = 1.8;                // resit week: the other four are teaching you
export const TIRED = 0.5;                  // gains when you study with no energy left
export const taper = (s) => 1 - s / 150;   // the higher the skill, the slower it climbs

// ------------------------------------------------------------------ bonds (0..100)
export const BOND = { seat: 4, hang: 6, date: 11, loved: 9, liked: 4 };
export const HEARTS = 5;                   // one per 20 points
export const PARTNER_BOND = 50;            // from here she will say yes
export const BOON_BOND = 40;               // from here she gives you a charm for her paper
export const GUILD_BOND = 65;              // all four this close, and at least a merit: found a guild together

// ------------------------------------------------------------------ the exam
export const EXAM = {
    skillPart: 0.62, playPart: 0.38,       // a paper's mark = skill and performance
    boon: 6,
    theory: 10,                            // five theory questions, two marks each
    papers: 0.9,                           // the papers' share of the final mark
    pass: 53, merit: 72, distinction: 86,
    level: 4,
};
export const GRADES = { fail: 'Not yet', pass: 'Pass', merit: 'Merit', distinction: 'Distinction' };

// ------------------------------------------------------------------ mini-games
export const levelFor = (week) => Math.min(4, 1 + Math.floor((week - 1) / 2.5));
export const MG = {
    runes: { glyphs: 3, len: [0, 4, 5, 6, 7], show: [0, 2.6, 2.6, 2.6, 2.8], size: [0, 3, 3, 4, 4], slips: 3 },
    brew: { pours: 4, time: 5, band: [0, 0.16, 0.14, 0.12, 0.105] },
    charm: { bpm: [0, 84, 92, 100, 108], beats: [0, 28, 32, 36, 40], good: 0.16, perfect: 0.07, fall: 1.7 },
    ward: { size: [0, 4, 4, 5, 5], time: [0, 45, 42, 56, 52], candles: [0, 4, 5, 6, 7] },
};
export const GENTLE = 1.6;                 // how much wider the windows are on Gentle
export const AUTO_SCORE = 0.6;             // what "read it as a story" gives each mini-game

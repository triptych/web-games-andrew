// levels.js — five worlds of six levels, plus the Daily Run.
//
// Map legend (8 rows of 8):  .  plain   #  hole (no gem)   i  ice (clear the gem on it)   I  thick ice (two clears)
//                            r  crate (break it by matching beside it or blasting it)       R  tough crate (two knocks)
// Colours: 0 ruby, 1 sapphire, 2 emerald, 3 topaz, 4 amethyst, 5 sunstone.
// goals: {kind:'score', n} | {kind:'color', t, n} | {kind:'ice'} | {kind:'rock'}
// stars: [one star = the goals met, score for two stars, score for three]. Calibrated against dev/simtest.mjs's bot.

export const GEMS = [
  { id: 'ruby', name: 'Ruby', plural: 'Rubies', color: '#ff4d6d', light: '#ffc2cd', dark: '#8c1230' },
  { id: 'sapphire', name: 'Sapphire', plural: 'Sapphires', color: '#4aa3ff', light: '#bfe0ff', dark: '#123f8c' },
  { id: 'emerald', name: 'Emerald', plural: 'Emeralds', color: '#3fe08a', light: '#c0ffd9', dark: '#0f6b3a' },
  { id: 'topaz', name: 'Topaz', plural: 'Topazes', color: '#ffd23f', light: '#fff0b0', dark: '#8a6500' },
  { id: 'amethyst', name: 'Amethyst', plural: 'Amethysts', color: '#b377ff', light: '#e6d2ff', dark: '#4d1c91' },
  { id: 'sunstone', name: 'Sunstone', plural: 'Sunstones', color: '#ff9340', light: '#ffd9b3', dark: '#8c3a00' },
];

export const WORLDS = [
  { id: 'garden', name: 'Crystal Garden', tag: 'Where every gem begins', bg: 'art/bg-garden.webp', accent: '#3fe08a', tint: '#0c3a3a' },
  { id: 'cavern', name: 'Moonlit Caverns', tag: 'Glow in the dark', bg: 'art/bg-cavern.webp', accent: '#6f8cff', tint: '#141a4a' },
  { id: 'forge', name: 'Ember Forge', tag: 'Crack the crates', bg: 'art/bg-forge.webp', accent: '#ff9340', tint: '#3d1608' },
  { id: 'peaks', name: 'Frostveil Peaks', tag: 'Ice, crates and sky', bg: 'art/bg-peaks.webp', accent: '#7fe3ff', tint: '#10334a' },
  { id: 'aurora', name: 'Aurora Throne', tag: 'The last and brightest', bg: 'art/bg-aurora.webp', accent: '#ff7bd5', tint: '#2d1250' },
];

const P = '........';
const L = (world, name, moves, colors, goals, stars, map = null, extra = {}) => ({ world, name, moves, colors, goals, stars, map: map || Array(8).fill(P), ...extra });
const score = (n) => ({ kind: 'score', n });
const color = (t, n) => ({ kind: 'color', t, n });
const ICE = { kind: 'ice' };
const ROCK = { kind: 'rock' };

const LEVELS_RAW = [
  // ---- world 1: Crystal Garden
  L(0, 'First Sparkle', 20, [0, 1, 2, 3], [score(1500)], [1500, 3000, 4800], null,
    { intro: 'Swap two neighbours to line up three of a kind. Reach the score before you run out of moves!' }),
  L(0, 'Petal Pop', 22, [0, 1, 2, 3], [color(0, 14), color(2, 14)], [1800, 3400, 5000], null,
    { intro: 'Some levels ask you to collect gems. Match rubies and emeralds!' }),
  L(0, 'Four Alike', 22, [0, 1, 2, 3, 4], [score(2600)], [2600, 4400, 6200], null,
    { intro: 'Match FOUR to forge a line blaster. Match it (or swap it) to zap a whole row or column!' }),
  L(0, 'Frosty Patch', 24, [0, 1, 2, 3], [ICE], [2400, 4200, 6000],
    ['........', '........', '...ii...', '..iiii..', '..iiii..', '...ii...', '........', '........'],
    { intro: 'Ice melts when you clear the gem on top of it. Melt every patch!' }),
  L(0, 'Garden Party', 24, [0, 1, 2, 3, 4], [color(3, 16), color(4, 16)], [2600, 4600, 6400], null,
    { intro: 'Make an L or a T of five and you get a bomb. Five in a row makes a prism!' }),
  L(0, 'Gate Keeper', 26, [0, 1, 2, 3, 4], [ICE, score(3200)], [3200, 5200, 7400],
    ['i......i', '.i....i.', '..i..i..', '........', '........', '..i..i..', '.i....i.', 'i......i'],
    { intro: 'Two goals this time. Melt the ice and reach the score!' }),
  // ---- world 2: Moonlit Caverns
  L(1, 'Cave Mouth', 25, [0, 1, 2, 3, 4], [score(3400)], [3400, 5600, 7800],
    ['#......#', '........', '........', '........', '........', '........', '........', '#......#'],
    { intro: 'Gems cannot cross a hole. Look for matches around the edges.' }),
  L(1, 'Deep Freeze', 26, [0, 1, 2, 3, 4], [ICE], [3000, 5000, 7200],
    ['........', '..IIII..', '..IiiI..', '..IiiI..', '..IIII..', '........', '........', '........'],
    { intro: 'Thick ice needs two clears. Blasters and bombs are your friends.' }),
  L(1, 'Gemstone Dive', 26, [0, 1, 2, 3, 4, 5], [color(1, 20), color(5, 20)], [3000, 5400, 7600],
    ['##....##', '#......#', '........', '........', '........', '........', '#......#', '##....##'], null),
  L(1, 'Stripes', 27, [0, 1, 2, 3, 4], [ICE, color(0, 14)], [3200, 5400, 7600],
    ['iiiiiiii', '........', '........', 'iiiiiiii', '........', '........', 'iiiiiiii', '........'], null),
  L(1, 'Hourglass', 28, [0, 1, 2, 3, 4], [score(4800)], [4800, 7600, 10400],
    ['........', '.#....#.', '..#..#..', '...##...', '...##...', '..#..#..', '.#....#.', '........'], null),
  L(1, 'Moon Warden', 30, [0, 1, 2, 3, 4], [ICE, score(4200)], [4200, 6800, 9400],
    ['#.iiii.#', '.i....i.', '.i.##.i.', '.i....i.', '.i....i.', '.i.##.i.', '.i....i.', '#.iiii.#'],
    { boss: true }),
  // ---- world 3: Ember Forge
  L(2, 'Hot Metal', 24, [0, 1, 2, 3, 4], [ROCK],  [3000, 5000, 7000],
    ['........', '........', '..r..r..', '........', '........', '..r..r..', '........', '........'],
    { intro: 'Crates break when you match right beside them, or blast them. Smash every crate!' }),
  L(2, 'Anvil Alley', 26, [0, 1, 2, 3, 4], [ROCK, color(0, 12)], [3200, 5400, 7600],
    ['........', 'r......r', '........', '...rr...', '...rr...', '........', 'r......r', '........'], null),
  L(2, 'Tough Stuff', 26, [0, 1, 2, 3, 4], [ROCK], [3000, 5200, 7400],
    ['........', '.R....R.', '........', '........', '........', '........', '.R....R.', '........'],
    { intro: 'Tough crates take two knocks.' }),
  L(2, 'Slag Heap', 28, [0, 1, 2, 3, 4], [ROCK, score(4000)], [4000, 6600, 9200],
    ['rr....rr', '........', '...rr...', '........', '........', '...rr...', '........', 'rr....rr'], null),
  L(2, 'Cinder Maze', 28, [0, 1, 2, 3, 4, 5], [ROCK, ICE], [3600, 6000, 8400],
    ['..r..r..', '.iiiiii.', '..r..r..', '.iiiiii.', '..r..r..', '.iiiiii.', '..r..r..', '........'], null),
  L(2, 'Forge Master', 30, [0, 1, 2, 3, 4], [ROCK, color(3, 18), score(4400)], [4400, 7000, 9800],
    ['R......R', '.#.rr.#.', '..r..r..', '.r.##.r.', '.r.##.r.', '..r..r..', '.#.rr.#.', 'R......R'],
    { boss: true }),
  // ---- world 4: Frostveil Peaks
  L(3, 'First Frost', 26, [0, 1, 2, 3, 4], [ICE, ROCK], [3600, 6000, 8400],
    ['........', '.ii..ii.', '.ir..ri.', '........', '........', '.ir..ri.', '.ii..ii.', '........'], null),
  L(3, 'Snowdrift', 27, [0, 1, 2, 3, 4, 5], [color(2, 20), color(4, 20)], [3800, 6400, 9000],
    ['#..rr..#', '........', '........', 'r......r', 'r......r', '........', '........', '#..rr..#'], null),
  L(3, 'Glacier Steps', 28, [0, 1, 2, 3, 4], [ICE], [3800, 6400, 9000],
    ['i.......', 'ii......', 'iii.....', '.iii....', '..iii...', '...iii..', '....ii..', '.....i..'], null),
  L(3, 'Icicle Row', 28, [0, 1, 2, 3, 4, 5], [ROCK, ICE, score(4000)], [4000, 6800, 9600],
    ['rrrrrrrr', '........', 'iiiiiiii', 'iiiiiiii', '........', '........', '........', '........'], null),
  L(3, 'Whiteout', 29, [0, 1, 2, 3, 4], [ICE, color(1, 12)], [4200, 7000, 9800],
    ['i#i..i#i', '.i....i.', '..r..r..', 'i......i', 'i......i', '..r..r..', '.i....i.', 'i#i..i#i'], null),
  L(3, 'Frost Giant', 32, [0, 1, 2, 3, 4, 5], [ICE, ROCK, score(5000)], [5000, 8200, 11400],
    ['#i.rr.i#', '.i....i.', 'r.iiii.r', '..iRRi..', '..iRRi..', 'r.iiii.r', '.i....i.', '#i.rr.i#'],
    { boss: true }),
  // ---- world 5: Aurora Throne
  L(4, 'Stairway', 28, [0, 1, 2, 3, 4, 5], [score(6000)], [6000, 9400, 12800],
    ['#......#', '##....##', '.#....#.', '..#..#..', '........', '........', '........', '........'], null),
  L(4, 'Royal Garden', 30, [0, 1, 2, 3, 4, 5], [color(0, 18), color(2, 18), color(4, 18)], [4600, 7800, 11000], null),
  L(4, 'Crystal Court', 30, [0, 1, 2, 3, 4, 5], [ICE, ROCK], [4400, 7400, 10400],
    ['R.iiii.R', '..i..i..', 'r.i..i.r', '..iiii..', '..iiii..', 'r.i..i.r', '..i..i..', 'R.iiii.R'], null),
  L(4, 'Spire', 32, [0, 1, 2, 3, 4, 5], [ROCK, score(6200)], [6200, 9800, 13400],
    ['...##...', '..r##r..', '..r..r..', '.rr..rr.', '.r....r.', 'rr....rr', 'r......r', '........'], null),
  L(4, 'Throne Room', 34, [0, 1, 2, 3, 4, 5], [ICE, ROCK, color(5, 16)], [5200, 8800, 12400],
    ['#i.rr.i#', 'i.i..i.i', '.iR..Ri.', 'r..ii..r', 'r..ii..r', '.iR..Ri.', 'i.i..i.i', '#i.rr.i#'], null),
  L(4, 'Jewel Queen', 36, [0, 1, 2, 3, 4, 5], [ICE, ROCK, score(7000)], [7000, 11400, 15800],
    ['#.rRRr.#', '..iiii..', 'ri....ir', 'Ri.##.iR', 'Ri.##.iR', 'ri....ir', '..iiii..', '#.rRRr.#'],
    { boss: true }),
];

// Calibrated by dev/calibrate.mjs (a casual bot and a goal-aware bot play 24 boards of every level):
// moves so the smart bot wins ~85% (boss levels ~70%); score-only levels set their goal and stars from full-play scores,
// objective levels from the score at the moment the goals are met.
const TUNE = {
  1: { moves: 20, stars: [7200, 38700, 51500] },
  2: { moves: 22, stars: [10200, 13800, 18200] },
  3: { moves: 22, stars: [6900, 17800, 23400] },
  4: { moves: 24, stars: [13000, 17900, 27800] },
  5: { moves: 24, stars: [10800, 13000, 15400] },
  6: { moves: 30, stars: [13700, 18700, 23900] },
  7: { moves: 25, stars: [7800, 17200, 25800] },
  8: { moves: 26, stars: [12000, 15700, 22000] },
  9: { moves: 26, stars: [9700, 12700, 15300] },
  10: { moves: 31, stars: [15500, 19800, 28700] },
  11: { moves: 28, stars: [5500, 6600, 7800] },
  12: { moves: 30, stars: [11500, 15400, 17700] },
  13: { moves: 24, stars: [6300, 8400, 11100] },
  14: { moves: 26, stars: [8500, 12000, 15700] },
  15: { moves: 26, stars: [7700, 11100, 14000] },
  16: { moves: 28, stars: [10400, 13500, 18200] },
  17: { moves: 28, stars: [10200, 12600, 16100] },
  18: { moves: 36, stars: [11500, 13700, 17600] },
  19: { moves: 26, stars: [11300, 14600, 21500] },
  20: { moves: 27, stars: [10300, 12900, 17300] },
  21: { moves: 28, stars: [13700, 17600, 23300] },
  22: { moves: 32, stars: [11300, 13800, 18800] },
  23: { moves: 39, stars: [17300, 22100, 28500] },
  24: { moves: 32, stars: [10900, 14100, 17300] },
  25: { moves: 28, stars: [6800, 10000, 13400] },
  26: { moves: 30, stars: [11000, 13700, 16400] },
  27: { moves: 36, stars: [13200, 17100, 22600] },
  28: { moves: 32, stars: [7800, 10300, 13300] },
  29: { moves: 40, stars: [12700, 16800, 22100] },
  30: { moves: 36, stars: [9800, 12000, 15000] },
};

export const LEVELS = LEVELS_RAW.map((l, i) => {
  const id = i + 1, tune = TUNE[id];
  const goals = l.goals.map((g) => (g.kind === 'score' && tune ? { ...g, n: tune.stars[0] } : g));
  return { ...l, id, index: i, ...(tune || {}), goals };
});
export const LEVEL_COUNT = LEVELS.length;
export const PER_WORLD = 6;
export const STARS_TO_OPEN = [0, 6, 16, 28, 42];   // stars needed before each world opens

export function levelById(id) { return LEVELS[id - 1] || null; }
export function worldOf(level) { return WORLDS[level.world]; }

/** The Daily Run: the same board for everyone on a date, a bit longer than a level. */
export function dailyLevel(dateKey) {
  return {
    id: 0, index: -1, daily: true, world: Number(dateKey.slice(-2)) % WORLDS.length, name: 'Daily Run', moves: 25, colors: [0, 1, 2, 3, 4],
    goals: [{ kind: 'score', n: 4200 }], stars: [4200, 6800, 9600], map: Array(8).fill(P),
    intro: 'Same board for everyone today. Beat your best!',
  };
}

export function goalText(g) {
  if (g.kind === 'score') return `Reach ${g.need ?? g.n} points`;
  if (g.kind === 'color') return `Collect ${g.need ?? g.n} ${GEMS[g.t].plural}`;
  if (g.kind === 'ice') return 'Melt all the ice';
  return 'Break every crate';
}

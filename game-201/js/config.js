// Twilight Midway: constants shared by the sim, the view and the tests.

export const VERSION = '1.16.0';
export const SAVE_KEY = 'twilight-midway.v1';

export const STEP = 1 / 60;               // fixed simulation step (s)
export const MAX_FRAME = 0.05;            // a long frame never runs more than this much game time

export const LANE = { w: 1100, front: 330, back: 170, spawn: 1120, gap: 85 };       // battle lane, world units
export const NIGHT = { secs: 40, slot: 340, max: 60, early: 8 };         // carnival opening time, booth spacing, guests at once, guests at the gate when it opens
// A tap is worth `bonus`; a bar held until it is full twice over is a double Encore. Encores within `link` seconds of each other build a combo.
export const ENCORE = { bonus: 1.2, double: 2.1, max: 200, link: 2.5, combo: [1, 1.35, 1.8, 2.5], auto: .4, pace: .58, power: 1.6 };      // pace: how fast bars fill; power: what a skill is worth for that
// Until he is broken a boss's guard is up, and skills only do `guard` of their damage. Bosses have a break bar. Encores fill it, five times as fast while he winds up his big move.
/** Lost the same stage again and again: from the second loss on they get tired too, a little more each time. */
export const tiredFoes = (lost) => 1 - .05 * Math.min(9, Math.max(0, (lost || 0) - 1));
/** Between bosses. perfect: the last moment of a Big one's wind-up, when one Encore floors him. charm: seconds a bubble shelters the others; shelter: what an Encore is worth while it does; pop: what the right girl's does to everyone. */
export const CRAFT = { from: 6, perfect: .7, floor: 6, charm: 14, shelter: .15, pop: 3, daze: 2.5, gift: 25, slam: 6, tough: 1.2, bite: 1.12, keen: 30, big: 4, warn: 4.5, head: 40, cheer: .12, drink: .3 };
export const BREAK = { full: 60, hit: .1, auto: 1.5, encore: 3, double: 7, window: 12, stun: 5, hurt: 2.5, guard: .24, tell: 2.2, sure: 7, laugh: .1, clang: 80, dull: .2, sweep: 2.2, fed: 2.8 };      // sure: how long he is down when it was done in a real opening; laugh, clang, dull: the price of falling for a trick
// Grandfather Clockwork's guard only opens as his hand passes twelve: twice in each wind-up (seconds since it began).
export const TWELVE = { tell: 3.4, open: [[.7, 1.7], [2.2, 3.2]] };
// The first stages start with part of a bar, so the first Encore glows within seconds.
export const EARLY = { mana: [70, 60, 55, 50, 30], fill: 1.35, until: 4 };
// Story Mode: how much of their usual health and strength the foes bring.
export const GENTLE = { hp: .8, atk: .55 };
// Stages 3 to 7 bite a little harder when the squad is ahead of the road, so that gold buys comfort and not boredom.
export const KEEN = { from: 3, to: 7, per: .1, cap: 1.5 };
// Materials for gold, a few times a day, each dearer than the last.
export const HAGGLE = { cost: 90, step: 70, cloth: 3, times: 4 };
export const MAX_STAR = 3, MAX_BOOTH = 5, GRAND = 3;                      // from GRAND on a booth wears its gilded look
export const DUPES = [0, 2, 8];                                           // copies needed in all for one, two and three stars
export const COST = { gold: 120, star: 10, reroll: 6 };                   // a gold draft costs this much more each time in one night
export const STAGES = 20;

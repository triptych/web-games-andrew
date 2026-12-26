// Ink Against the Void: version, save key and the numbers everything else is tuned from.
// Shared by the sim, the view and the tests.

export const VERSION = '1.0.3';
export const SAVE_KEY = 'ink-against-the-void.v1';

export const MAX_FRAME = 0.05;
export const BANK_HOURS = 25;            // the incense clock: how much cultivation can be banked while away
export const REALM_LEVELS = 5;           // levels per realm; the last one needs a tribulation to pass
export const MAX_LEVEL = 40;
export const MATS_GROW = 1.42, KARMA_GROW = 1.158;     // how spoils and karma grow with the land and the foe's level

// growth per level. Foes grow faster than bare levels do: arts, weapons, skill ranks and paths fill the gap.
export const GROW = 1.05;
export const FOE_GROW = 1.09;

export const ART_STEP = 0.02;           // what one level of an Art adds
export const HERO_BASE = { hp: 118, might: 20, brush: 20, mercy: 20, guard: 16, grace: 5 };
export const FOE_BASE = { hp: 212, atk: 32, guard: 16 };
export const BOSS = { hp: 0.78, atk: 0.95 };      // lords are long fights, not walls: their own tricks are the danger


export const QI = { start: 3, round: 3, max: 8 };
export const FLOW_STEP = 0.18;           // damage and healing per step of Flow after the first
export const CHARACTER_AT = 5;           // steps to write a Great Character
export const COLLAPSED_BONUS = 1.5;
export const RELEASE_AT = 0.35;          // share of HP under which a foe will listen
export const WEAK = 1.5, FED = 0.75;

export const DIFFICULTY = {
    story: { name: 'Lantern-lit', foe: 0.7, hp: 0.62, again: 0.12, desc: 'For the tale. Foes are gentler, and a lost battle can be tried again as often as you like, a little easier each time.' },
    balanced: { name: 'Ink-stained', foe: 1, hp: 1, again: 0.08, desc: 'The intended telling. Plan your strokes.' },
    strict: { name: 'Bone brush', foe: 1.22, hp: 1.11, again: 0, desc: 'Foes hit hard and live long, and a lost battle stays lost. Expect to lose your first road. For players who read every tag.' },
};

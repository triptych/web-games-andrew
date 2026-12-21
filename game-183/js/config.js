// Mad Lab Mash-Up — tuning and constants. Shared by the sim, the view and the tests.

export const VERSION = '1.0.2';
export const SAVE_KEY = 'mad-lab-mash-up.v1';

export const STEP = 1 / 120;              // fixed simulation step (s)
export const MAX_FRAME = 0.05;            // a long frame never runs more than this much game time

// The battle field, in world units. Your squad stands on the left, the wild ones on the right.
export const FIELD = { w: 32, h: 18 };

export const LAB = {
    slabs: 3,              // monsters you can keep at once (your squad)
    startGoo: 40,
    scrapGoo: 6,           // goo per part level when scrapped
};

/** Goo to raise a part from level L to L + 1. */
export const levelCost = (L) => 10 + L * L * 6;
export const MAX_LEVEL = 10;
/** Stats grow 18% a level, compounding gently. */
export const levelMult = (L) => 1 + (L - 1) * 0.18;

export const BATTLE = {
    fights: 3,             // fights per expedition; the last one is the area's champion
    gapSec: 1.6,           // pause between fights, so the harvest pops can be seen
    lunge: 0.28,           // seconds an attack lunge takes
    zapCooldown: 8,        // the ZAP! button (Space / A)
    zapTime: 3,            // how long the zap speeds your squad up
    zapHaste: 1.6,
    critMult: 1.8,
    timeLimit: 90,
    wildBoost: 0.7,        // wild monsters are scrappier than stitched ones (HP ×, attack × its square root)
    champBoost: 1.15,
    bossBoost: 1.9,         // a fight that drags past this is a retreat (nobody stalls forever)
};

export const HARVEST = {
    chance: 0.55,          // per defeated wild monster: chance one of its parts drops
    champChance: 1,        // a champion always drops a part
    goo: (lvl) => 6 + lvl * 3,
};

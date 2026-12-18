// Tideline — tuning and constants. Shared by the sim, the view and the tests.
//
// World axes (sim): x runs along the shore (0 at the workshop end, BEACH.len at the rocky point),
// y runs from the dunes (negative) out to sea (positive). Height is metres above mean sea level.

export const VERSION = '1.0.0';
export const SAVE_KEY = 'tideline.v1';

export const STEP = 1 / 120;              // fixed simulation step (s)
export const MAX_FRAME = 0.05;            // a long frame never runs more than this much game time

export const BEACH = {
    len: 260,            // metres of shore
    slope: 0.035,        // rise of the sand per metre inland (1 in ~29)
    duneToe: -18,        // where the dunes start to rise
    minY: -19.5,         // the player can't climb further into the dunes than this
    minX: 2, maxX: 258,
    hut: { x: 12, y: -21.5 },        // the workshop, on stilts at the foot of the dune
    door: { x: 12, y: -16.8 },       // the foot of its steps: where "Go inside" works
    // the hut, its deck and its steps, as boxes reaching back into the dunes (sim/shore.js collide)
    blocks: [{ x0: 9.2, x1: 14.8, y: -18.7 }, { x0: 11.35, x1: 12.65, y: -17.25 }],
    rocks: { x0: 206, x1: 256 },     // the rocky point
};

export const TIDE = { amp: 0.3 };         // metres either side of mean sea level; half a tide cycle per walk
export const SWASH = { period: 9, runup: 4.6, rise: 0.27, back: 0.22 };
export const WADE = { depth: 0.3 };       // the deepest water the player will walk into (m)

export const PLAYER = { speed: 2.4, wade: 0.72, radius: 0.35, reach: 1.35, kneel: 0.85, stride: 0.72 };

export const DAY = {
    seconds: 420,        // a whole walk, 8 am to 5 pm, in game seconds
    startHour: 8, endHour: 17,
    golden: 0.86,        // past this the light turns gold and a "time to head home" toast shows
};

export const SPAWN = {
    dry: 14, wash: 16, pools: 5,          // items laid out each morning
    stormDry: 9, stormWash: 8,            // extra after a storm
    washChance: 0.2, stormWashChance: 0.42, washMax: 14,   // things the backwash leaves while you watch
    poolExpose: 0.5,                      // a pool shows once the still water line is this far past it (m)
};

export const BASES = {
    plank:  { name: 'Plank', needs: {} },
    drift:  { name: 'Driftwood board', needs: { driftwood: 2 } },
    slate:  { name: 'Slate tile', needs: { slate: 1 } },
    wreath: { name: 'Rope wreath', needs: { rope: 1 } },
};
export const ART = { maxParts: 14, minParts: 1 };

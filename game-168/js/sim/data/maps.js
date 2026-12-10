// Broadside Bay — the battle maps, 16 x 9 tiles. Row strings, one character a tile:
//   ~ water   . sand   o reef (blocked water)   T palm (blocked sand)   ^ rock (blocked sand)   H the hoard (your fort)
// Lanes are waypoint lists [col, row]; consecutive points share a row or a column. A lane starts on the field's edge,
// stays on its own terrain (`kind`), and ends next to the hoard. dev/simtest.mjs proves all of that for every map.
// Crew can't stand on a lane tile (but can cross one while moving).

export const MAPS = {
    half_moon: {
        name: 'Half Moon Beach', act: 1,
        rows: [
            '~~~~~~~~~~~~~~~~',
            '~~~~~~~~~~~~~~~~',
            '~~~~~~~~~~~o~~~~',
            '~~~~~~~~~~~~~~~~',
            'H...............',
            '................',
            '..T......^......',
            '................',
            '...T........T...',
        ],
        lanes: [
            { kind: 'sea', pts: [[15, 1], [3, 1], [3, 3], [0, 3]] },
            { kind: 'land', pts: [[15, 7], [11, 7], [11, 5], [4, 5], [4, 4], [1, 4]] },
        ],
    },
    twin_coves: {
        name: 'Twin Coves', act: 1,
        rows: [
            '......~~~~~~~~~~',
            '..T...~~~~~~~~~~',
            '........~~~o~~~~',
            '.~~~~~~~~~~~~~~~',
            'H~~~~~~~~~~~~~~~',
            '.~~~~~~~~~~~~~~~',
            '........~~~~~~~~',
            '..^....~~~~~~~~~',
            '......~~~~~~~~~~',
        ],
        lanes: [
            { kind: 'sea', pts: [[15, 4], [1, 4]] },
            { kind: 'land', pts: [[5, 0], [5, 2], [0, 2], [0, 3]] },
            { kind: 'land', pts: [[5, 8], [5, 6], [0, 6], [0, 5]] },
        ],
    },
    siren_straits: {
        name: 'Siren Straits', act: 2,
        rows: [
            '~~~~~~~~~~~~~~~~',
            '~~~~o~~~~~~~~~~~',
            '~~~~~~~~~~~~o~~~',
            '~~~~~~~~~~~~~~~~',
            '~~~~~~~~~~~~~~~~',
            'H.....~~~~~~~~~~',
            '..........~~~~~~',
            '...T......^.....',
            '................',
        ],
        lanes: [
            { kind: 'sea', pts: [[15, 1], [7, 1], [7, 4], [0, 4]] },
            { kind: 'sea', pts: [[15, 6], [12, 6], [12, 4], [7, 4]] },
            { kind: 'land', pts: [[15, 8], [5, 8], [5, 6], [1, 6], [1, 5]] },
        ],
    },
    sandbar: {
        name: 'Sandbar Shallows', act: 2,
        rows: [
            '~~~~~~~~~~~~~~~~',
            '~~~~~~~~~~o~~~~~',
            '~~~~~~~~~~~~~~~~',
            '~.T.....^.......',
            'H...............',
            '~...T.......T...',
            '~~~~~~~~~~~~~~~~',
            '~~~~~o~~~~~~~~~~',
            '~~~~~~~~~~~~~~~~',
        ],
        lanes: [
            { kind: 'sea', pts: [[15, 2], [0, 2], [0, 3]] },
            { kind: 'sea', pts: [[15, 6], [0, 6], [0, 5]] },
            { kind: 'land', pts: [[15, 4], [1, 4]] },
        ],
    },
    kraken_deep: {
        name: 'Kraken Deep', act: 3,
        rows: [
            '~~~~~~~~~~~~~~~~',
            '~~~o~~~~~~~~~~~~',
            '~~~~~~~~~~~o~~~~',
            '..~~~~~~~~~~~~~~',
            'H~~~~~~~~~~~~~~~',
            '..~~~~~~~~~~~~~~',
            '....~~~~~~~~~~~~',
            '.......~~~~o~~~~',
            '.T.....~~~~~~~~~',
        ],
        lanes: [
            { kind: 'sea', pts: [[15, 1], [5, 1], [5, 4], [1, 4]] },
            { kind: 'sea', pts: [[15, 6], [10, 6], [10, 4], [5, 4]] },
            { kind: 'land', pts: [[6, 8], [6, 7], [2, 7], [2, 6], [0, 6], [0, 5]] },
        ],
    },
    skull_rock: {
        name: 'Skull Rock', act: 3,
        rows: [
            '~~~~~~~~~.......',
            '~~o~~~~~~.......',
            '~~~~~~~~~...T...',
            '~~~~~~~~~.......',
            'H...............',
            '~~~~~~~~~.......',
            '~~~~o~~~~...^...',
            '~~~~~~~~~.......',
            '~~~~~~~~~.......',
        ],
        lanes: [
            { kind: 'sea', pts: [[7, 0], [7, 3], [0, 3]] },
            { kind: 'sea', pts: [[7, 8], [7, 5], [0, 5]] },
            { kind: 'land', pts: [[15, 1], [9, 1], [9, 4], [1, 4]] },
            { kind: 'land', pts: [[15, 7], [10, 7], [10, 4], [9, 4]] },
        ],
    },
};

export const MAP_IDS = Object.keys(MAPS);
export const MAPS_BY_ACT = { 1: ['half_moon', 'twin_coves'], 2: ['siren_straits', 'sandbar'], 3: ['kraken_deep', 'skull_rock'] };
export const BOSS_MAP = { 1: 'half_moon', 2: 'siren_straits', 3: 'kraken_deep' };

export const PROP_ART = {
    palm: 'a single cartoon coconut palm tree with a curved trunk and bright green fronds, coconuts hanging, seen from a high three-quarter angle, standing on a tiny patch of sand',
    rock: 'a chunky grey cartoon boulder with a few tufts of beach grass, seen from a high three-quarter angle',
    reef: 'a jagged dark rock sticking out of the sea with a ring of white foam and a little seagull perched on top, seen from a high three-quarter angle',
    hoard: 'a small wooden pirate fort built from logs on a sandy mound, with a little watchtower, a skull flag on top and an open treasure chest overflowing with gold coins and jewels at its gate, seen from a high three-quarter angle',
    wreck: 'a smashed sinking wooden ship wreck, broken mast, torn sail, bubbles and planks floating, seen from a high three-quarter angle',
};

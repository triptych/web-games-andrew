// One interface for all ten kinds of contraption: init(def) → state, apply(S, cmd, abil) → events | null,
// won(S), solve(S, abil) → the shortest (or a short) command list to win, or null. The Hint button, the bot and
// the tests all use solve().

import { runes, ice, ghosts, bfs, MOVE_CMDS, GHOST_CMDS } from './grid.js';
import { lights, rings, pour, cipher, slide } from './boards.js';
import { beam, pipes } from './flow.js';

const grid = (K, cmds) => ({
    init: K.init, apply: K.apply, won: K.won,
    solve: (S, abil) => bfs(K, JSON.parse(JSON.stringify(S)), abil, cmds),
});
const board = (K) => ({
    init: K.init, apply: (S, c) => K.apply(S, c), won: K.won,
    solve: (S) => K.solve(JSON.parse(JSON.stringify(S))),
});

export const KINDS = {
    runes: grid(runes, MOVE_CMDS),
    ice: grid(ice, MOVE_CMDS),
    ghosts: grid(ghosts, GHOST_CMDS),
    lights: board(lights),
    rings: board(rings),
    pour: board(pour),
    cipher: board(cipher),
    slide: board(slide),
    beam: board(beam),
    pipes: board(pipes),
};

/** The grid kinds take a direction; their tiles are where the guardians' powers matter. */
export const GRID_KINDS = new Set(['runes', 'ice', 'ghosts']);

export const KIND_NAMES = {
    runes: 'Rune Stones', ice: 'Frost Slide', ghosts: 'Ghost Patrol', lights: 'Sigil Lights', rings: 'Astrolabe',
    pour: 'Alchemy Flasks', cipher: 'Glyph Lock', slide: 'Restoration', beam: 'Moonlight Mirrors', pipes: 'Mana Conduits',
};

export const KIND_HELP = {
    runes: 'Push every rune stone onto a glowing sigil. Stones only push, never pull. A stone pushed into a chasm fills it.',
    ice: 'The floor is frozen: you slide until something stops you. Reach the door. Snow stops a slide.',
    ghosts: 'Each step you take, every ghost takes one too, and each looks three cells ahead. Reach the door unseen. You may wait in place.',
    lights: 'Touching a sigil flips it and the sigils its pattern reaches. Light them all.',
    rings: 'Each lever turns some of the rings. Bring every mark to the top.',
    pour: 'Pour one flask into another: it flows until the first is empty or the second is full. Measure the amount asked for.',
    cipher: 'Turn the wheels until the lock reads the cipher you found elsewhere in the tower.',
    slide: 'Slide a tile into the gap. Restore the painting.',
    beam: 'Touch a mirror to turn it. Light every crystal with a beam of its own colour.',
    pipes: 'Touch a pipe to turn it. Join every pipe to the font with nothing leaking.',
};

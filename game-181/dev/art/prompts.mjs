// Builds the ElevenLabs image prompts from js/sim/data/finds.js, so the art always matches the game's data.
//   node game-181/dev/art/prompts.mjs            # prints every prompt as JSON
// The icon sheets are 4x4 grids, 16 entries each, in JOURNAL order (finds, then creatures): sheet 1 is
// JOURNAL[0..15], and so on. dev/art/slice.py cuts them in the same order.
import { FINDS, CREATURES } from '../../js/sim/data/finds.js';

export const STYLE = 'Soft watercolour and gouache illustration in the style of a cozy seaside naturalist\u2019s sketchbook: '
    + 'delicate warm-grey ink outlines, gentle washes, a little paper grain, warm afternoon light, calm and lovely. ';

const all = [...FINDS, ...CREATURES];
export const SHEETS = [0, 1, 2].map((s) => all.slice(s * 16, s * 16 + 16));

export function sheetPrompt(i) {
    const cells = SHEETS[i];
    const rows = [0, 1, 2, 3].map((r) => `Row ${r + 1}, left to right: ` + cells.slice(r * 4, r * 4 + 4).map((c, k) => `(${k + 1}) ${c.art}`).join('; ') + '.');
    return STYLE + 'A 4 by 4 grid of sixteen separate small illustrations of things found on a beach, each one alone and centred in its own '
        + 'equal square cell with generous empty space around it, all drawn at a similar size, seen from slightly above. '
        + 'Background: one plain flat solid magenta (#ff00ff) colour everywhere, with no texture, no paper, no shadows, no gradients. '
        + 'Sea glass is frosted and opaque, never see-through. No text, no labels, no numbers, no grid lines, no borders, no frames. '
        + rows.join(' ');
}

export const TITLE = STYLE + 'A wide landscape painting: a quiet sandy beach at golden late afternoon, gentle turquoise waves rolling in '
    + 'and spreading thin lacy foam across glistening wet sand, a long curve of shore, low dunes with marram grass on the left, '
    + 'and on the dune a small weathered wooden beach hut workshop with a big window and a warm lamp glowing inside. '
    + 'A few shells and a piece of green sea glass in the foreground sand, a sandpiper at the water\u2019s edge, soft pastel sky. '
    + 'Leave the upper middle of the sky fairly plain. No people, no text.';

if (import.meta.url === `file://${process.argv[1]}`) {
    console.log(JSON.stringify({ sheets: SHEETS.map((_, i) => sheetPrompt(i)), title: TITLE }, null, 1));
}

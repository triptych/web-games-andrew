// Prints the art prompts, written from the game's own data tables (js/sim/data/planets.js).
//   node game-153/dev/art/prompts.mjs sheet0|sheet1|sheet2|bg-<planet>|title
import { PLANETS, MISC_ART, ALL_BOSSES } from '../../js/sim/data/planets.js';

export const STYLE = 'Crisp 2D pixel art game sprite sheet in the style of a cozy 16-bit SNES era game: chunky visible square pixels, '
    + 'each sprite roughly 48 by 48 game pixels scaled up evenly, bold dark outline around every creature, limited palette with clear '
    + 'highlights and shading, cute and readable small monsters, three-quarter top-down view, every creature facing to the right. '
    + 'Each figure is centred in its own cell with lots of empty space around it and never touches the cell edges. '
    + 'The whole background is one plain flat solid light grey (#d8d8d8), no ground, no shadows, no grid lines, no borders, '
    + 'no text, no letters, no numbers, no labels anywhere.';

const cells = (sheet) => {
    const all = [];
    PLANETS.forEach((P) => P.enemies.forEach((e) => all.push(e)));
    ALL_BOSSES.forEach((b) => all.push(b));
    Object.values(MISC_ART).forEach((m) => all.push(m));
    const out = new Array(16).fill(null);
    for (const x of all) if (x.cell[0] === sheet) out[x.cell[1]] = x;
    return out;
};

export function sheetPrompt(sheet) {
    const list = cells(sheet);
    const big = sheet === 2 ? ' These are boss monsters: each one fills about two thirds of its cell.' : ' Each creature fills about half of its cell.';
    return `${STYLE}${big} A 4 by 4 grid of sixteen separate sprites, read left to right, top to bottom:\n`
        + list.map((x, i) => `${i + 1}. ${x ? x.art : 'empty cell'}.`).join('\n');
}

const arg = process.argv[2] || 'sheet0';
if (arg.startsWith('sheet')) console.log(sheetPrompt(+arg.slice(5)));

export const BG_STYLE = 'Top-down 2D pixel art game background, seen straight from above, in the style of a cozy 16-bit SNES era game: chunky visible '
    + 'square pixels about 8 screen pixels each, limited palette, soft dithering. A wide open circular clearing fills the middle three quarters: '
    + 'flat, calm, low-contrast ground with only small subtle texture, because little creatures battle on top of it. Bigger details sit only '
    + 'around the outer edges and corners. No characters, no creatures, no buildings in the middle, no text, no letters, no user interface.';
export const BGS = {
    ferrum: 'A cracked rusty red rock planet: dusty terracotta ground with fine cracks and pebbles; around the edges jagged dark basalt boulders, glowing orange lava fissures and small craters.',
    verdance: 'A steaming jungle moon: soft mossy green ground with tiny clover and fallen leaves; around the edges giant tropical leaves, ferns, vines, pink jungle flowers and roots.',
    mirefen: 'A foggy swamp: murky olive mud ground with puddles and duckweed; around the edges reeds, cattails, lily pads on dark water, twisted mangrove roots and drifting green mist.',
    glacia: 'An icy snow planet: smooth pale blue snow ground with faint wind ripples; around the edges cracked ice sheets, blue ice crystals, frozen rocks and snow drifts.',
    neonprime: 'A high-tech city planet: dark navy metal floor panels with thin glowing magenta and cyan circuit lines; around the edges vents, cables, neon light strips and small machinery.',
    aurelith: 'A planet consumed by golden nanites: dark bronze ground covered in a fine hexagonal gold circuit pattern; around the edges golden crystal spires, glittering nanite dunes and amber glowing nodes.',
};
if (arg.startsWith('bg-')) console.log(`${BG_STYLE} ${BGS[arg.slice(3)]}`);

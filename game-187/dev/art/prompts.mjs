/**
 * prompts.mjs — every fal request for Aetherial Genesis, built from the game's own data (js/sim/data.js).
 *
 *   node game-187/dev/art/prompts.mjs            # prints JSON: [{ name, input }]
 *   node game-187/dev/art/prompts.mjs pilot      # just the pilot set
 *
 * Endpoint: fal-ai/nano-banana-2. Sprites are drawn on a flat key colour that export.py removes.
 */
import { CLASSES, ENEMIES, CREATURES, PETITIONERS, FORMS } from '../../js/sim/data.js';

export const SYSTEM = 'You are the art director of AETHERIAL GENESIS, a 16-bit fantasy JRPG in the tradition of the great SNES-era '
    + 'Final Fantasy games. Every image is premium 16-bit pixel art: crisp visible square pixels, rich limited palettes with '
    + 'hue-shifted shading, clean dark outlines, subtle dithering in shadows, luminous divine golds against deep twilight blues. '
    + 'Never include any text, letters, numbers, logos, watermarks, signatures, borders, frames or user-interface elements.';

const KEY = { magenta: 'plain flat solid magenta (#ff00ff)', green: 'plain flat solid bright green (#00ff00)', blue: 'plain flat solid bright blue (#0000ff)' };
const bgOf = (k) => `${KEY[k]} background, no shadow, no ground, no text`;

const sprite = (name, subject, facing, key = 'magenta', res = '1K') => ({
    name,
    input: {
        prompt: `A single full-body 16-bit JRPG battle sprite of ${subject}. ${facing}. Centered with generous empty margin around it. ${bgOf(key)}.`,
        aspect_ratio: '1:1', resolution: res,
    },
});
const FACE_L = 'Shown in three-quarter view facing LEFT, as a party member on the right side of a side-view battle screen';
const FACE_R = 'Shown in three-quarter view facing RIGHT, as an enemy on the left side of a side-view battle screen';

const SHEET_KEYS = { a: 'magenta', b: 'green' };
export const SHEETS = {
    a: ['shade_wolf', 'chaos_imp', 'thornling', 'rotwood', 'gargoyle', 'ember_drake'],
    b: ['crab', 'siren', 'void_hound', 'cultist'],
};

const BOSS_KEY = { elder_blight: 'blue', magma_wyrm: 'magenta', leviathan: 'magenta', hollow_king: 'magenta', lord1: 'green', lord2: 'green', lord3: 'green' };
const CRE_KEY = { stag: 'magenta', phoenix: 'green', dragon: 'magenta', owl: 'magenta' };

// The map objects atlas: 4x4 cells, row by row. Top-down three-quarter overworld view, as on an SNES world map.
export const MAP_CELLS = [
    'a small goddess shrine: a round white marble altar with a floating glowing gold crystal above it',
    'a grand goddess temple: a white marble rotunda with a golden dome and a beam of light rising from it',
    'a tiny village of three thatched-roof cottages with a well',
    'a grown walled town of stone houses with red roofs, a bell tower and a palisade',
    'one huge ancient oak tree with a broad canopy and faint glowing gold leaves',
    'a cluster of glowing healing herbs with pale cyan luminous leaves and small white flowers',
    'a small brown deer standing in a meadow tuft',
    'a white rabbit sitting up on a small grass tuft',
    'a red fox trotting',
    'a white mountain goat on a rock',
    'a lit campfire with logs',
    'a small wooden treasure chest with gold trim, closed',
    'a ring of ancient standing stones with moss',
    'a party of four tiny adventurers walking in a line: a warrior in red, a mage in blue with a pointed hat, a cleric in white, a rogue in teal',
    'a small white tent with a banner pole',
    'a rocky volcano peak with a glowing red crater',
];

export const ICON_CELLS = [
    'a green healing herb bundle tied with string',
    'a small glass vial of glowing golden tree sap',
    'the Sunblade: a golden sword with a sun emblem on the hilt, blade glowing',
    'the Aegis Shield: a round silver and blue shield with a dragon crest',
    'the Starlight Staff: a slender silver staff topped with a glowing star crystal',
    'the Heart of Aether: a heart-shaped crystal glowing white and gold',
    'a small grey rain cloud with falling raindrops',
    'a golden sheaf of wheat',
    'two open hands with soft green healing light',
    'a glowing blue protective rune shield',
    'a small wooden house with a red roof',
    'a steel sword pointing up with a red glow',
    'an open spellbook with glowing blue pages',
    'a red heart with a small golden cross',
    'an anvil with a glowing hammer',
    'a radiant burst of golden divine light with rays',
];

const BG = {
    'bg-plains': 'rolling green plains under a bright blue sky with fluffy clouds, wildflowers, a distant village on a hill',
    'bg-forest': 'a deep old forest clearing with towering mossy trees, shafts of sunlight and ferns',
    'bg-mountain': 'a rocky mountain pass with jagged grey peaks, a glowing red volcano in the distance and drifting smoke',
    'bg-ocean': 'a rocky seashore at dusk with crashing turquoise waves, sea stacks and a coral-lit tide pool',
    'bg-chaos': 'a blasted wasteland of black obsidian spires under a violet storm sky split by glowing purple rifts',
    'bg-shrine': 'the courtyard of a white marble goddess temple with a golden dome, gold braziers and a glowing crystal, at twilight',
};

export function all() {
    const out = [];
    for (const f of FORMS) out.push(sprite(`god-${f.key}`, f.art, 'Shown from the front, hovering, facing the viewer'));
    for (const [id, c] of Object.entries(CLASSES)) out.push(sprite(`hero-${id}`, c.art, FACE_L));
    for (const [id, c] of Object.entries(CREATURES)) out.push(sprite(`cre-${id}`, c.art, 'Shown in three-quarter view facing LEFT, noble and calm', CRE_KEY[id]));
    for (const [k, ids] of Object.entries(SHEETS)) {
        const cols = ids.length === 6 ? 3 : 2;
        const rows = ids.length / cols;
        const list = ids.map((id, i) => `${i + 1}. ${ENEMIES[id].art}`).join('; ');
        out.push({
            name: `sheet-${k}`,
            input: {
                prompt: `A sprite sheet of ${ids.length} different 16-bit JRPG monster battle sprites arranged in an evenly spaced grid of ${cols} columns and ${rows} rows, `
                    + `one monster per cell, each full-body and centered in its cell with empty space around it, all ${FACE_R.toLowerCase()}. `
                    + `In reading order: ${list}. No grid lines, no captions, no numbers. ${bgOf(SHEET_KEYS[k])} everywhere.`,
                aspect_ratio: cols === 3 ? '3:2' : '1:1', resolution: '2K',
            },
        });
    }
    for (const [id, key] of Object.entries(BOSS_KEY)) {
        const e = ENEMIES[id];
        out.push(sprite(`boss-${id}`, `${e.art}, imposing and huge`, FACE_R, key));
    }
    out.push({
        name: 'map-objects',
        input: {
            prompt: 'A sprite sheet of 16 small 16-bit SNES world-map objects in a top-down three-quarter overworld view, arranged in an evenly '
                + 'spaced grid of 4 columns and 4 rows, one object per cell, each centered with empty space around it. In reading order: '
                + MAP_CELLS.map((c, i) => `${i + 1}. ${c}`).join('; ') + `. No grid lines, no captions, no numbers. ${bgOf('magenta')} everywhere.`,
            aspect_ratio: '1:1', resolution: '2K',
        },
    });
    out.push(sprite('map-fortress', 'a jagged black obsidian fortress with violet glowing windows and spires, seen from a top-down three-quarter overworld view as on an SNES world map', 'Compact, as a single world-map building', 'green'));
    out.push({
        name: 'icons',
        input: {
            prompt: 'A 4x4 sheet of 16 square 16-bit JRPG inventory and menu icons, evenly spaced in a grid of 4 columns and 4 rows, each icon centered in its cell, '
                + 'bold readable shapes. In reading order: ' + ICON_CELLS.map((c, i) => `${i + 1}. ${c}`).join('; ')
                + `. No grid lines, no captions, no numbers. ${bgOf('magenta')} everywhere.`,
            aspect_ratio: '1:1', resolution: '2K',
        },
    });
    const por = (name, subjects) => ({
        name,
        input: {
            prompt: 'Four 16-bit JRPG dialogue portraits in a 2x2 grid, each a head-and-shoulders bust facing the viewer with an expressive face, '
                + 'each on its own soft painted background of warm dawn light. In reading order: ' + subjects.map((s, i) => `${i + 1}. ${s}`).join('; ')
                + '. No grid lines, no captions, no numbers.',
            aspect_ratio: '1:1', resolution: '2K',
        },
    });
    out.push(por('por-heroes', Object.values(CLASSES).map((c) => c.art)));
    out.push(por('por-villagers', Object.values(PETITIONERS).map((p) => p.art)));
    for (const [name, desc] of Object.entries(BG)) {
        out.push({ name, input: { prompt: `A 16-bit JRPG side-view battle background: ${desc}. The lower third is open, level ground where combatants stand. No characters, no creatures.`, aspect_ratio: '16:9', resolution: '1K' } });
    }
    out.push({ name: 'bg-title', input: { prompt: 'A 16-bit JRPG title screen illustration: a luminous young goddess with feathered wings of light hovering above a newborn world of floating islands, oceans, forests and mountains emerging from silver mist, a dawn sky of gold and violet, sparkling motes of light rising from tiny villages. Leave calm sky in the upper third for a title. No text.', aspect_ratio: '16:9', resolution: '2K' } });
    out.push({
        name: 'terrain',
        input: {
            prompt: 'Four square seamless tileable 16-bit SNES world-map terrain textures in a 2x2 grid, seen straight from above, each filling its whole quadrant edge to edge with no border: '
                + '1. deep blue ocean water with small wave highlights; 2. lush green grass meadow with tiny flowers; 3. dense forest canopy of round dark green treetops; '
                + '4. grey-brown rocky mountain ground with small peaks and crags. Uniform texture, no objects, no grid lines.',
            aspect_ratio: '1:1', resolution: '1K',
        },
    });
    return out.map((r) => ({ ...r, input: { ...r.input, system_prompt: SYSTEM, output_format: 'png' } }));
}

const PILOT = ['god-deity', 'hero-warrior', 'sheet-a', 'map-objects', 'bg-forest', 'terrain'];
if (import.meta.url === `file://${process.argv[1]}`) {
    const list = process.argv[2] === 'pilot' ? all().filter((r) => PILOT.includes(r.name)) : all();
    console.log(JSON.stringify(list, null, 1));
}

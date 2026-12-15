// Every image prompt, written from the game's own data (the cast's looks, the items' art lines), so the art matches
// the game and can be painted again. `node dev/art/prompts.mjs` prints them all as JSON; `node dev/art/prompts.mjs
// bramble` prints one. All were painted with gemini-nano-banana-2.1 through the ElevenLabs image tools.
import { CAST } from '../../js/sim/data/cast.js';
import { FLOWERS, FERTS, BOUQUET, SHEET_EXTRA, KITS, SHEET2_EXTRA } from '../../js/sim/data/items.js';

export const STYLE = 'Cozy lo-fi fantasy illustration, like the cover art of a lo-fi study-music playlist: soft hand-painted anime style ' +
    'with gentle clean linework, painterly gouache textures and a subtle film grain, a warm muted pastel palette of sage green, dusty ' +
    'rose, butter yellow, cream and soft lavender, warm soft lighting, calm, nostalgic and gentle, charming and wholesome. No text, ' +
    'letters, numbers, signs with writing, logos, watermarks, signatures, borders, frames or user-interface elements anywhere.';

const ANIMAL = new Set(['biscuit']);
const PORTRAIT = (id, look) => `${STYLE}\n\nCharacter portrait for a cozy visual novel: ${look}. ` +
    (ANIMAL.has(id) ? 'The whole cat and stool are in the picture, centred, with clear space above the ears. '
        : id === 'pip' ? 'Her whole body and both wings are inside the picture, centred, large in the frame, with clear space around her. '
            : id === 'pebble' ? 'Shown full length from head to its stubby stone feet, standing, facing the viewer at a slight three-quarter angle, centred, the whole body and the clover sprouts on its head inside the picture with clear space above. '
            : id === 'juniper' || id === 'puffcap' ? 'Shown full length from head to boots, standing, facing the viewer at a slight three-quarter angle, centred, the whole head and ears inside the picture with clear space above. '
                : `Shown from the thighs up, standing, facing the viewer at a slight three-quarter angle, centred, the whole head, ${{ cinnabar: 'horns', lumi: 'antennae', corvin: 'hat' }[id] || 'ears'} and hair fully inside the picture with clear space above the head. `) +
    'A friendly, warm everyday expression. ' +
    'The background is an empty, plain, flat light grey studio backdrop: no room, no props, no flowers, nothing else in the picture.';

export const EDIT_HAPPY = 'The same character, same outfit, same pose, same framing, same lighting, same art style and the same plain light ' +
    'grey background: change only the facial expression, now beaming with a big delighted happy smile, eyes bright and sparkling. ' +
    'Keep everything else identical.';

const SCENE = (body) => `${STYLE}\n\n${body} No people or creatures in it. The most important shapes sit in the middle third of the picture so it can be cropped to a tall phone screen.`;

export const BG = {
    title: 'A wide view of a cozy little flower shop on a cobbled lane in a fantasy village at gentle morning: a crooked two-storey timber building with a sage-green painted shopfront, a big bay window crowded with flowers and potted plants, buckets of blooms on the front step, hanging baskets, ivy, a round blank wooden sign with only a painted marigold on it, little stone cottages with mossy roofs behind, soft sunbeams and drifting petals.',
    garden: 'The walled back garden behind a small fantasy flower shop in early morning, seen from a little above: soft golden morning light and wisps of mist, an old stone wall with climbing roses, a small weathered glasshouse to one side, a rain barrel, a wooden potting bench with clay pots and a watering can, a mossy flagstone path along the edges. The whole lower two thirds of the picture is a wide, open, flat patch of empty dark tilled garden soil with nothing growing in it.',
    shop: 'Inside a cozy fantasy flower shop on a warm afternoon: a long wooden shop counter across the lower part of the picture with an old brass till, a little service bell and a ball of twine, shelves of potted plants, glass seed jars and watering cans behind it, galvanised buckets of cut flowers, bunches of dried flowers hanging from the beams, a big front window with sunlight streaming in and a blurred view of a village street, a sleeping cat basket in the corner, dust motes in the light.',
    evening: 'The same kind of cozy fantasy flower shop interior in the evening after closing time: a wooden counter with a cup of tea and an open ledger with blank pages, warm oil lamps and candles in jars, strings of fairy lights, potted plants and buckets of flowers in soft shadow, a big window showing a deep blue dusk sky with the first stars and lit cottage windows in the village.',
    lane: 'A quiet cobbled lane beside a slow river at the edge of a fantasy village at dusk, where friends go to spend an evening: a little humpbacked stone bridge, a wooden ferry jetty with a moored rowboat, a bench under a willow, lit lamp posts, cottage windows glowing warm, fireflies, the first stars in a lavender sky, reflections on the water.',
    festival: 'A fantasy village square decorated for a spring flower festival in golden late afternoon: flower garlands strung between timber houses, arches of roses, pastel bunting with no writing, little market stalls covered in bouquets and potted plants, paper lanterns, a small wooden stage with a judging table draped in cloth and a large flower-crowned old oak tree in the middle.',
};

const CELLS = () => [
    ...Object.values(FLOWERS).filter((f) => f.icon < 16).map((f) => f.art),
    ...Object.values(FERTS).map((f) => f.art),
    BOUQUET.art,
    ...SHEET_EXTRA,
];
export const ITEMS = () => `${STYLE}\n\nA sprite sheet of sixteen separate small game item icons, arranged in an even grid of 4 columns and 4 rows ` +
    `with generous empty space between them, each item centred in its own cell, all at the same scale and in the same soft painted style, ` +
    `each item whole and not touching the others or the edges. The background is plain flat light grey everywhere with no lines, boxes, ` +
    `shadows, labels or numbers. Row by row, left to right: ${CELLS().map((c, i) => `(${i + 1}) ${c}`).join('; ')}.`;

// 1.2.0: the second sheet (icons 16-31): the eight new flowers, the three bed kits and five storyline pictures.
const CELLS2 = () => [
    ...Object.values(FLOWERS).filter((f) => f.icon >= 16).map((f) => f.art),
    ...Object.values(KITS).map((k) => k.art),
    ...SHEET2_EXTRA,
];
const SHEET = (cells) => `${STYLE}\n\nA sprite sheet of sixteen separate small game item icons, arranged in an even grid of 4 columns and 4 rows ` +
    `with generous empty space between them, each item centred in its own cell, all at the same scale and in the same soft painted style, ` +
    `each item whole and not touching the others or the edges. The background is plain flat light grey everywhere with no lines, boxes, ` +
    `shadows, labels or numbers. Row by row, left to right: ${cells.map((c, i) => `(${i + 1}) ${c}`).join('; ')}.`;
export const ITEMS2 = () => SHEET(CELLS2());

export function prompts() {
    const out = {};
    for (const [id, c] of Object.entries(CAST)) {
        out[id] = { kind: 'portrait', aspect: '2:3', res: '2K', prompt: PORTRAIT(id, c.look) };
        out[`${id}-happy`] = { kind: 'expression', from: id, aspect: '2:3', res: '2K', prompt: EDIT_HAPPY };
    }
    for (const [id, body] of Object.entries(BG)) out[`bg-${id}`] = { kind: 'bg', aspect: '16:9', res: '2K', prompt: SCENE(body) };
    out.items = { kind: 'sheet', aspect: '1:1', res: '2K', prompt: ITEMS() };
    out.items2 = { kind: 'sheet', aspect: '1:1', res: '2K', prompt: ITEMS2() };
    return out;
}

if (import.meta.url === `file://${process.argv[1]}`) {
    const all = prompts();
    const one = process.argv[2];
    console.log(one ? all[one].prompt : JSON.stringify(all, null, 1));
}

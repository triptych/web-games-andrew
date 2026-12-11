// Every image prompt, written from the game's own data (cast looks, floor texts), so the art matches the game and
// can be regenerated. `node dev/art/prompts.mjs` prints them as JSON; `node dev/art/prompts.mjs cinder-neutral`
// prints one.
import { CAST } from '../../js/sim/data/cast.js';

export const STYLE = 'Gothic anime illustration for a spooky-but-cute dungeon visual novel: hand-painted 2D anime art with clean, crisp ' +
    'linework and refined cel shading, dramatic chiaroscuro with strong deep shadows, flickering candlelight and cold moonlight, a ' +
    'muted palette of ink black, plum, deep teal and tarnished gold with small warm glowing accents, eerie yet charming and ' +
    'whimsical, ornate gothic details, very high detail, sharp focus. No text, letters, numbers, runes that read as words, logos, ' +
    'watermarks, signatures, borders, frames or user-interface elements anywhere.';

const FACE = { orrin: 'A kind, wise old face with twinkling eyes.', ysolde: 'A beautiful, serene, unsettling face.' };
const WINGED = new Set(['vesper', 'ysolde']);
const WOMEN = new Set(['cinder', 'vesper', 'lenore', 'nerys', 'bryony', 'ysolde']);
// What has to fit in the frame. Cinder's first take, asked to fit "wings" she doesn't have, grew a pair; so the
// wingless guardians are told they have none, and only Vesper and Ysolde are asked to fit theirs.
const FIT = (id) => id === 'orrin' ? 'the whole head, hat and beard fully inside the picture with clear space above the hat'
    : WINGED.has(id) ? 'the whole head, hair and wings fully inside the picture with clear space above the head'
        : 'the whole head and hair fully inside the picture with clear space above the head';
const PORTRAIT = (id, look) => `${STYLE}\n\nCharacter portrait for a visual novel: ${look}. ` +
    `${WOMEN.has(id) && !WINGED.has(id) ? 'She has no wings. ' : ''}` +
    `${FACE[id] || 'Cute and pretty anime face with large expressive eyes, a little dangerous.'} ` +
    `Shown from the thighs up, standing, facing the viewer at a slight three-quarter angle, centred, ${FIT(id)}. ` +
    `Expression: the everyday look and mood${id === 'orrin' ? ', a warm gentle smile' : ''}. ` +
    'The background is an empty, plain, flat light grey studio backdrop: no room, no props, no candles, nothing else in the picture.';

// Every guardian has happy, blush and sad; Cinder, the first and loudest, also has angry and smug. Orrin and
// Ysolde have only their neutral portrait. js/view/stage.js LOOKS lists the same sets.
export const EXPRESSIONS = {
    happy: 'beaming with a big open happy smile, eyes bright',
    blush: 'blushing deeply with pink cheeks, a shy flustered smile, eyes glancing aside',
    sad: 'sad and wistful, brows drawn together, eyes glistening, mouth turned down a little',
    angry: 'angry, brows furrowed, baring her sharp teeth in a snarl, the ember tips of her hair flaring brighter',
    smug: 'smug and teasing, one eyebrow raised, a lopsided cocky smirk showing one fang, eyes half-lidded',
};
export const LOOKS = {
    cinder: ['happy', 'blush', 'sad', 'angry', 'smug'],
    vesper: ['happy', 'blush', 'sad'], lenore: ['happy', 'blush', 'sad'], nerys: ['happy', 'blush', 'sad'], bryony: ['happy', 'blush', 'sad'],
};
export const EDIT = (expr) => `The same character, same outfit, same pose, same framing, same lighting, same art style and the same plain ` +
    `light grey background: change only the facial expression, now ${EXPRESSIONS[expr]}. Keep everything else identical.`;

const SCENE = (body, out) => `${STYLE}\n\n${body} Wide establishing shot of ${out ? 'an exterior' : 'an interior'} with no people in it. ` +
    'The centre of the picture is calm and readable; the most important shapes sit in the middle third so it can be cropped to a tall phone screen.';

const BG = {
    observatory: 'The top floor of a wizard\'s tower at night: a dome of cracked glass panes and brass ribs, a huge brass telescope on a geared mount pointing at a sky with too few stars, star charts pinned to the walls, a narrow cot with rumpled blankets, scattered candles.',
    athanor: 'An alchemist\'s forge inside a stone tower: a great cold furnace shaped like a dragon\'s maw with a faint red glow deep inside, crucibles, chains, quicksilver flasks, anvils, soot-blackened vaulting, sigils scorched into the floor.',
    library: 'A vertiginous gothic library: shelves rising out of sight, rolling ladders, floating candles, books stacked on the floor, a reading desk with a glass lamp, a few books drifting in the air with open pages.',
    belfry: 'A tower belfry at night: open stone arches looking out over a misty moonlit forest, dozens of bronze bells of every size hanging silent from beams, frost on the rails, bats roosting in the rafters.',
    gallery: 'A long portrait gallery: gilt-framed paintings of stern nobles lining crimson walls, one large frame empty, velvet ropes, a dusty piano under a sheet, teal ghost-light pooling on the parquet.',
    chapel: 'A small abandoned chapel with no altar statue: tall stained-glass windows in deep violet and teal, rows of broken pews, guttering candles, long dramatic shadows that seem to lean the wrong way.',
    cistern: 'A flooded underground cistern: black still water, rows of mossy stone pillars and arches, stepping stones, a perfectly round pool in the middle glowing faintly pale blue, dripping stalactites, frost along the edges.',
    clockworks: 'The clockwork heart of a tower: enormous brass gears the size of carriages, pendulums, chains, catwalks, a giant clock face seen from behind, everything stopped, warm lamplight on brass and deep shadows between the wheels.',
    conservatory: 'An overgrown glasshouse at night: iron-framed glass roof, wild vines and night-blooming flowers, potted ferns, and at its heart a great oak tree made of grey stone with roots cracking the tiles.',
    hall: 'The great entrance hall at the bottom of a wizard\'s tower: a vast iron-bound door covered in five dark seal locks, a sweeping staircase, cold hearths, suits of armour, a chandelier with dead candles, moonlight through high windows.',
    hearth: 'A cosy hidden hearth room in a gothic tower at night: a crackling fireplace, worn armchairs and floor cushions, a low table with teacups, quilts, candles in bottles, shelves of curios, warm amber firelight against deep shadows.',
    dawn: 'Outside the foot of a tall dark gothic tower at dawn: the great door standing open, the first pink-gold sunrise over a misty valley, a winding road leading away, mist burning off, hopeful light.',
};

// The apprentice is always small, hooded or seen from behind, so the player can be anyone.
const KID = 'a small child in a too-big hooded apprentice cloak, face hidden';
const CG = {
    title: `A young apprentice mage seen from behind, a small hooded figure holding up a glowing lantern at the foot of a huge spiral staircase inside a towering gothic mage tower; five shadowy silhouettes of horned and winged demon women watch from balconies high above; the upper middle of the picture is dark and empty, sky-like space. ${STYLE}`,
    'mem-arrival': `A memory, soft-edged like a dream: night, pouring rain, an orphanage burning in the background; a tall kindly old wizard with a long white beard in a patched midnight-blue robe holds an umbrella over ${KID}, sparks of strange light drifting from the child's hands.`,
    'mem-moths': 'A memory, soft-edged like a dream: inside a gothic tower at night, tall windows completely covered by grey moths so the moonlight comes through brown; bronze bells swinging wildly; far below, at a great iron door, the silhouette of a tall elegant witch with huge pale moth wings.',
    'mem-lexicon': `A memory, soft-edged like a dream: a cosy study lit by a lamp, rain on the window; a kindly old wizard with a long white beard and round brass spectacles with a quill that has no ink writes glowing silver words on the open palm of ${KID}; a huge ancient book of true names lies open on the desk.`,
    'mem-observatory': `A memory, soft-edged like a dream: a kindly old wizard with a long white beard in a patched blue robe running up cold stone spiral stairs, carrying ${KID}, asleep in his arms; below, fiery orange light and shadows of a fight; above, the brass dome of an observatory.`,
    'mem-door': 'A memory, soft-edged like a dream: a kindly old wizard with a long white beard in a patched blue robe stands alone and small before a vast open iron door; on the other side, in moonlight, a tall elegant fae witch with huge pale moth wings and a porcelain half-mask, a thousand grey moths swirling behind her.',
    letter: 'A close view of an old three-page handwritten letter with a broken blue wax seal and an owl feather on a cluttered wizard\'s desk by candlelight; the handwriting is soft and illegible, only loops and lines, no readable words.',
    door: 'A vast iron door at the bottom of a dark gothic tower swinging open; golden dawn light pours in over wet grass; beyond, a road winding down through hills toward a grey misty forest, a pale hollow moon still hanging in the pink morning sky.',
    lexicon: 'An ancient spellbook falling open in a pair of small hands, its pages blazing with silver light and full of tiny diagrams of contraptions, a swarm of grey moths scattering away from it into the dark.',
};

export function prompts() {
    const out = {};
    for (const id of ['cinder', 'vesper', 'lenore', 'nerys', 'bryony', 'orrin', 'ysolde']) out[`${id}-neutral`] = { kind: 'portrait', aspect: '2:3', res: '2K', prompt: PORTRAIT(id, CAST[id].look) };
    // an edit of the neutral portrait (gemini-nano-banana-2.1 with the neutral image connected), so the face stays hers
    for (const [id, list] of Object.entries(LOOKS)) for (const e of list) out[`${id}-${e}`] = { kind: 'expression', from: `${id}-neutral`, aspect: '2:3', res: '2K', prompt: EDIT(e) };
    for (const [id, body] of Object.entries(BG)) out[`bg-${id}`] = { kind: 'bg', aspect: '16:9', res: '4K', prompt: SCENE(body, id === 'dawn') };
    for (const [id, body] of Object.entries(CG)) out[id === 'title' ? 'title' : `cg-${id}`] = { kind: 'cg', aspect: '16:9', res: '4K', prompt: id === 'title' ? body : `${STYLE}\n\n${body}` };
    return out;
}

if (process.argv[1]?.endsWith('prompts.mjs')) {
    const all = prompts();
    const id = process.argv[2];
    console.log(id ? all[id].prompt : JSON.stringify(all, null, 1));
}

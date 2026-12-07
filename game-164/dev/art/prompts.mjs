/**
 * prompts.mjs — every fal request for StoryCrafter's art, written from the game's own data, so the pictures match
 * the stickers and can be regenerated.
 *
 *   node game-164/dev/art/prompts.mjs [stickers|scenes|all] [id,id,...]   > requests.json
 *
 * Each line of output is one request: { name, endpoint_id, input }. Stickers: four Elements to a 1K sheet,
 * on a flat key colour the subject doesn't use (the export cuts it out). Scenes: tale backdrops, village pictures,
 * the kingdom map, the book's cover and paper, 1K 16:9 (desktop size is enough; the stickers show at ~200 px).
 */
import { ELEMENTS } from '../../js/sim/data/elements.js';
import { TALES, VILLAGES } from '../../js/sim/data/tales.js';

export const ENDPOINT = 'google/nano-banana-2.1';

export const STYLE = 'Lush hand-painted fairytale picture-book illustration in gouache and watercolour: soft brush texture, warm '
    + 'golden light, palette of honey gold, rose, moss, cream, terracotta and dusty blue, rounded charming shapes, friendly expressive '
    + 'faces. No text, letters, logos, watermarks or frames.';

const PINK = /pink|purple|lilac|magenta|violet|rose|plum|fuchsia|lavender/i;
const GREEN = /green|moss|leaf|leaves|clover|emerald|teal|frog|sprout|ivy|seaweed|toad|lily|pine|fern|grass|ogre|kelp|forest|garden|meadow|swamp|beanstalk/i;
const BLUE = /blue|sapphire|sea|ice|icy|frost|sky|wave|water|ocean|river|whale|dolphin/i;

export const KEYS = { magenta: '#ff00ff', green: '#00ff00', blue: '#0000ff' };

/** The key colour a sticker is painted on: the one its description is least likely to contain. */
export function keyFor(e) {
    const t = e.art + ' ' + e.name;
    if (!PINK.test(t)) return 'magenta';
    if (!GREEN.test(t)) return 'green';
    if (!BLUE.test(t)) return 'blue';
    return 'magenta';
}

// one short phrase per kind, so a sheet of four stays a short prompt
const KIND = {
    person: 'full-body character, three-quarter view',
    beast: 'full-body creature, three-quarter view',
    thing: 'a single object, no face',
    place: 'a little floating diorama island of this place, no faces',
    magic: 'a compact glowing magical emblem of light and swirls, no faces',
};

const SLOT = ['top-left', 'top-right', 'bottom-left', 'bottom-right'];

/** Stickers four to a 1K sheet (512 px cells; they show at ~200 px). Grouped by key colour, in element order. */
export function sheetRequests() {
    const byKey = {};
    for (const e of ELEMENTS) (byKey[keyFor(e)] ||= []).push(e);
    const out = [];
    for (const [key, list] of Object.entries(byKey)) {
        for (let i = 0; i < list.length; i += 4) {
            const four = list.slice(i, i + 4);
            const parts = four.map((e, j) => `${SLOT[j]}: ${e.art} (${KIND[e.tags[0]]}).`).join('\n');
            const prompt = `A 2x2 grid of ${four.length} separate storybook sticker paintings, one centred in each quarter, each fully `
                + `visible with a wide margin and a thin white die-cut sticker outline, nothing crossing the middle lines.\n${parts}\n`
                + `Background: plain flat solid ${key} (${KEYS[key]}), no shadow, no scenery, no grid lines.`;
            out.push({
                name: `sheet-${key}-${String(i / 4).padStart(2, '0')}`, key, ids: four.map((e) => e.id), endpoint_id: ENDPOINT,
                input: { prompt, system_prompt: STYLE, aspect_ratio: '1:1', resolution: '1K', output_format: 'png', num_images: 1, thinking_level: 'minimal' },
            });
        }
    }
    return out;
}

const SCENE = ' Wide storybook backdrop, painted edge to edge, soft depth and atmospheric perspective, with an open uncluttered '
    + 'area across the lower middle where characters will stand. No people, no animals, no text.';

export function sceneRequests() {
    const out = [];
    for (const t of TALES) {
        out.push({ name: `tale-${t.id}`, endpoint_id: ENDPOINT, input: { prompt: `A storybook scene: ${t.art}.${SCENE}`, system_prompt: STYLE, aspect_ratio: '16:9', resolution: '1K', output_format: 'jpeg', num_images: 1, thinking_level: 'minimal' } });
    }
    for (const v of VILLAGES) {
        out.push({ name: `village-${v.id}`, endpoint_id: ENDPOINT, input: { prompt: `A storybook vignette of a place: ${v.art}. Painted edge to edge, inviting and warm, no people, no text.`, system_prompt: STYLE, aspect_ratio: '4:3', resolution: '1K', output_format: 'jpeg', num_images: 1, thinking_level: 'minimal' } });
    }
    out.push({
        name: 'map', endpoint_id: ENDPOINT,
        input: {
            prompt: 'A hand-painted bird\'s-eye storybook map of a small fairytale kingdom on aged cream parchment, painted like a picture-book '
                + 'endpaper. Geography: gentle green meadows and a duck pond in the lower left; an ancient mossy fey forest in the upper left; '
                + 'a dark purple twisted wood at the top a little left of centre; snowy mountains with one smoking volcano at the top centre '
                + 'right; a white-towered royal city on a hill on the right; a blue bay with little boats and a lighthouse in the lower right; '
                + 'and in the exact centre a gentle hill with an enormous ancient tree. Winding dotted roads link them all, a little river runs '
                + 'from the mountains to the bay. Soft compass rose in a corner (no letters). No text, no labels, no names anywhere.',
            system_prompt: STYLE, aspect_ratio: '16:9', resolution: '1K', output_format: 'png', num_images: 1,
        },
    });
    out.push({
        name: 'cover', endpoint_id: ENDPOINT,
        input: {
            prompt: 'A tiny old storybook lying on a dusty library table in a beam of warm light, its worn leather cover embossed with golden '
                + 'filigree vines and a small empty golden frame in the middle, faint magical sparkles drifting up from it, stacks of old books '
                + 'and a candle softly out of focus behind. No text or letters on the book or anywhere.',
            system_prompt: STYLE, aspect_ratio: '16:9', resolution: '1K', output_format: 'png', num_images: 1,
        },
    });
    out.push({
        name: 'paper', endpoint_id: ENDPOINT,
        input: {
            prompt: 'A flat, evenly lit, seamless texture of warm cream watercolour paper with very faint soft fibres and a subtle mottled '
                + 'wash, seen straight on. No objects, no marks, no vignette, no text.',
            system_prompt: STYLE, aspect_ratio: '1:1', resolution: '1K', output_format: 'png', num_images: 1,
        },
    });
    out.push({
        name: 'leather', endpoint_id: ENDPOINT,
        input: {
            prompt: 'A flat, evenly lit, seamless texture of rich warm brown bookbinding leather with fine grain and a soft worn sheen, seen '
                + 'straight on. No stitching, no objects, no vignette, no text.',
            system_prompt: STYLE, aspect_ratio: '1:1', resolution: '1K', output_format: 'png', num_images: 1,
        },
    });
    return out;
}

if (process.argv[1] && process.argv[1].endsWith('prompts.mjs')) {
    const what = process.argv[2] || 'all';
    const only = (process.argv[3] || '').split(',').filter(Boolean);
    let reqs = [];
    if (what === 'stickers' || what === 'all') reqs.push(...sheetRequests());
    if (what === 'scenes' || what === 'all') reqs.push(...sceneRequests());
    if (only.length) reqs = reqs.filter((r) => only.includes(r.name) || (r.ids || []).some((id) => only.includes(id)));
    process.stdout.write(JSON.stringify(reqs, null, 1));
}

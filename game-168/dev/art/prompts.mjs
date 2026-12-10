// Builds every fal prompt for Broadside Bay from the game's own data tables, so the art matches the game and can be
// regenerated. `node game-168/dev/art/prompts.mjs` prints JSON: [{ name, prompt, aspect_ratio, resolution }].
import { CREW } from '../../js/sim/data/crew.js';
import { ENEMIES } from '../../js/sim/data/enemies.js';
import { TRINKETS, UI_ICON_ART } from '../../js/sim/data/items.js';
import { EVENTS } from '../../js/sim/data/events.js';
import { PROP_ART } from '../../js/sim/data/maps.js';

export const SYSTEM = 'You are the art director of BROADSIDE BAY, a pirate game that looks exactly like a 1980s Saturday-morning cartoon: '
    + 'hand-painted animation cels with bold clean black ink outlines, bright saturated flat colours with simple two-tone cel shading, '
    + 'chunky exaggerated proportions and expressive faces, playful and funny rather than scary. '
    + 'Never include any text, letters, numbers, logos, watermarks, signatures, borders, frames or user-interface elements.';

// subjects that are purple or pink get a green key instead of magenta
const GREEN = new Set(['jelly', 'siren', 'morwenna', 'kraken']);
const key = (id) => (GREEN.has(id)
    ? 'Plain flat solid pure green (#00ff00) background, no shadow, no ground, no text.'
    : 'Plain flat solid magenta (#ff00ff) background, no shadow, no ground, no text.');
const sprite = (id, art, facing) => `Game sprite of ${art}. ${facing} Single subject, centred, the whole figure visible with empty space around it. ${key(id)}`;

const out = [];
for (const [id, c] of Object.entries(CREW)) {
    out.push({ name: `crew-${id}`, prompt: sprite(id, c.art, 'Facing right.'), aspect_ratio: '1:1', resolution: '1K' });
}
for (const [id, e] of Object.entries(ENEMIES)) {
    if (!e.art) continue;
    out.push({ name: `foe-${id}`, prompt: sprite(id, e.art + (e.boss ? ', huge and imposing' : ''), 'Facing left.'), aspect_ratio: '1:1', resolution: '1K' });
}
for (const [id, art] of Object.entries(PROP_ART)) {
    out.push({ name: `prop-${id}`, prompt: sprite(id, art, ''), aspect_ratio: '1:1', resolution: '1K' });
}
const icons = [...Object.values(TRINKETS).map((t) => t.art), ...UI_ICON_ART];
out.push({
    name: 'icons-trinkets', aspect_ratio: '1:1', resolution: '2K',
    prompt: 'A sprite sheet of sixteen separate pirate treasure icons arranged in a 4 by 4 grid, evenly spaced, each item centred in its own '
        + 'square cell with plenty of empty space between items, no lines between cells, no labels. In reading order, left to right, top to bottom: '
        + icons.map((a, i) => `(${i + 1}) ${a}`).join('; ') + '. ' + key('icons'),
});
out.push({ name: 'tex-water', aspect_ratio: '16:9', resolution: '2K', prompt: 'A top-down view straight down onto bright turquoise tropical cartoon sea water, filling the whole picture edge to edge: flat cel-painted blues with gentle stylised wave squiggles and small white sparkles, evenly spread, no objects, no horizon, no land, no boats.' });
out.push({ name: 'tex-sand', aspect_ratio: '16:9', resolution: '2K', prompt: 'A top-down view straight down onto warm golden cartoon beach sand, filling the whole picture edge to edge: flat cel-painted sand colours with a few tiny shells, pebbles and ripples, evenly spread, no objects, no horizon, no water, no plants.' });
out.push({ name: 'bg-title', aspect_ratio: '16:9', resolution: '2K', prompt: 'A dramatic wide cartoon scene for a title screen: a sunny tropical pirate island cove with a little log fort and a treasure chest on the beach, '
    + 'a heroic red-sailed pirate sloop and a big galleon firing cannons at a fleet of black-sailed enemy pirate ships, a giant kraken tentacle and a singing siren on a rock in the distance, '
    + 'huge comic-book explosion clouds, splashes and cannonball smoke trails, blue sky with puffy clouds. Leave calm open sky in the upper middle third for a title.' });
out.push({ name: 'bg-port', aspect_ratio: '16:9', resolution: '2K', prompt: 'A cosy cartoon pirate port town at golden hour: a wooden dock with moored ships, a crooked tavern with lanterns, market stalls with barrels, crates and a parrot, gulls overhead.' });
out.push({ name: 'bg-chart', aspect_ratio: '16:9', resolution: '2K', prompt: 'An old hand-drawn pirate sea chart on aged parchment seen from straight above: little painted islands, a compass rose, sea serpents and a kraken doodled in the margins, dotted routes, tea stains and burnt edges. No writing at all.' });
for (const [id, ev] of Object.entries(EVENTS)) {
    out.push({ name: `ev-${id}`, aspect_ratio: '4:3', resolution: '1K', prompt: `A cartoon illustration: ${ev.art}.` });
}
export const PROMPTS = out;
if (import.meta.url === `file://${process.argv[1]}`) console.log(JSON.stringify(out, null, 1));

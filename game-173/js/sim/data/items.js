// Everything that can sit on a shelf. Flowers grow from seeds in the back garden; fertilisers and potions go on a
// garden bed; the bouquet is arranged at the counter. Prices are in coins. `icon` is the cell of art/items.webp
// (4 × 8, read left to right, top to bottom: the first sheet's 16 cells, then the second's); seed packets draw the
// flower's icon on a paper packet.
//
// A flower: `days` of growth (one a day, only on a day its bed was watered), `yield` stems at harvest, `price`
// a stem, `seed` what a packet costs at the wholesaler. `needs` is a fertiliser that must be on the bed before it
// will grow at all (fire lilies need ember ash, moonbells moonwater, starblooms fairy dust).

export const FLOWERS = {
    daisy: { name: 'Sunny Daisy', one: 'a Sunny Daisy', many: 'Sunny Daisies', days: 2, yield: 3, price: 7, seed: 5, icon: 0, color: '#f4e9a8', art: 'a small bunch of white daisies with sunny yellow centres' },
    tulip: { name: 'Tulip', one: 'a Tulip', many: 'Tulips', days: 3, yield: 3, price: 12, seed: 9, icon: 1, color: '#ef7d8f', art: 'three soft pink and coral tulips' },
    lavender: { name: 'Lavender', one: 'a bundle of Lavender', many: 'bundles of Lavender', days: 3, yield: 4, price: 10, seed: 11, icon: 2, color: '#a98fd6', art: 'a tied bundle of purple lavender sprigs' },
    rose: { name: 'Briar Rose', one: 'a Briar Rose', many: 'Briar Roses', days: 4, yield: 3, price: 20, seed: 16, icon: 3, color: '#d8495c', art: 'a single deep red rose with a thorny stem and two leaves' },
    sunflower: { name: 'Lionsmane Sunflower', one: 'a Lionsmane Sunflower', many: 'Lionsmane Sunflowers', days: 5, yield: 3, price: 32, seed: 20, icon: 4, color: '#f2b632', art: 'a big golden sunflower with a shaggy mane of petals like a lion' },
    firelily: { name: 'Fire Lily', one: 'a Fire Lily', many: 'Fire Lilies', days: 5, yield: 3, price: 44, seed: 26, icon: 5, needs: 'ember', color: '#f06a2a', art: 'an orange and scarlet lily whose petals curl like little flames, glowing softly at the tips' },
    moonbell: { name: 'Moonbell', one: 'a Moonbell', many: 'Moonbells', days: 6, yield: 3, price: 58, seed: 34, icon: 6, needs: 'moonwater', color: '#8fb4f0', art: 'a stem of pale silvery-blue bell-shaped flowers glowing faintly like moonlight' },
    starbloom: { name: 'Starbloom', one: 'a Starbloom', many: 'Starblooms', days: 7, yield: 2, price: 96, seed: 50, icon: 7, needs: 'dust', color: '#ffe07a', art: 'a magical five-pointed star-shaped flower of pale gold with tiny sparkles floating around it' },
    // ---- 1.2.0: eight more, unlocked by the new villagers' favours, Corvin's cart and the storylines (icons 16-23, art/items.webp rows 5-6)
    sweetpea: { name: 'Sweet Pea', one: 'a sprig of Sweet Pea', many: 'sprigs of Sweet Pea', days: 2, yield: 4, price: 8, seed: 6, icon: 16, color: '#e6a6c8', art: 'a little posy of ruffled pastel pink and lilac sweet pea blossoms on curly green tendrils' },
    snapdragon: { name: 'Snapdragon', one: 'a Snapdragon', many: 'Snapdragons', days: 3, yield: 3, price: 15, seed: 10, icon: 17, color: '#f2a27a', art: 'a tall spike of peach and coral snapdragon flowers with narrow leaves' },
    poppy: { name: 'Ember Poppy', one: 'an Ember Poppy', many: 'Ember Poppies', days: 3, yield: 3, price: 17, seed: 12, icon: 18, color: '#e0483a', art: 'a single bright scarlet poppy with a dark centre on a curved hairy stem' },
    seathrift: { name: 'Sea Thrift', one: 'a tuft of Sea Thrift', many: 'tufts of Sea Thrift', days: 4, yield: 4, price: 20, seed: 13, icon: 19, color: '#ee8fb2', art: 'a round tuft of pink sea thrift pom-pom flowers on thin stems above grassy leaves' },
    peony: { name: 'Blush Peony', one: 'a Blush Peony', many: 'Blush Peonies', days: 4, yield: 3, price: 28, seed: 18, icon: 20, color: '#f3b9c4', art: 'a big lush blush-pink peony bloom with soft ruffled petals and two leaves' },
    waterlily: { name: 'Water Lily', one: 'a Water Lily', many: 'Water Lilies', days: 5, yield: 3, price: 40, seed: 24, icon: 21, needs: 'moonwater', color: '#f6e3e8', art: 'a creamy white and pale pink water lily flower resting on a round green lily pad' },
    jasmine: { name: 'Nightglow Jasmine', one: 'a sprig of Nightglow Jasmine', many: 'sprigs of Nightglow Jasmine', days: 5, yield: 3, price: 46, seed: 26, icon: 22, color: '#eef0ff', art: 'a sprig of white star-shaped night jasmine flowers glowing softly with a faint silver light' },
    mossmarigold: { name: 'Moss Marigold', one: 'a Moss Marigold', many: 'Moss Marigolds', days: 7, yield: 2, price: 120, seed: 60, icon: 23, needs: 'dust', color: '#f0a030', art: 'a magical golden-orange marigold with a velvety moss-green heart and a faint warm glow, tiny motes of light floating around it' },
};

/** Garden helpers, used on a bed (and sold over the counter too). */
export const FERTS = {
    compost: { name: 'Puffcap Compost', unit: 'sack', cost: 6, price: 10, icon: 8, bonus: 1, art: 'a small burlap sack of dark rich compost with a sprouting mushroom on it',
        text: '+1 stem at harvest.' },
    ember: { name: 'Ember Ash', unit: 'jar', cost: 12, price: 18, icon: 9, bonus: 0, fast: 1, art: 'a small clay jar of glowing warm ember ash with a little curl of smoke',
        text: 'Grows an extra day each day it is watered. Fire lilies need it.' },
    moonwater: { name: 'Moonwater', unit: 'bottle', cost: 14, price: 22, icon: 10, bonus: 0, keepsWet: true, art: 'a small corked glass bottle of shimmering silver-blue moonwater',
        text: 'The bed stays watered by itself. Moonbells need it.' },
    dust: { name: 'Fairy Dust', unit: 'vial', cost: 18, price: 28, icon: 11, bonus: 2, art: 'a small glass vial of pink and gold glittering fairy dust with a star stopper',
        text: '+2 stems at harvest. Starblooms need it.' },
};

/**
 * Bed improvements (1.2.0): kits bought in the ledger and built into one bed from the garden's Feed picker. A bed
 * keeps its improvement for good. (icons 24-26)
 */
export const KITS = {
    raised: { name: 'Raised Bed', unit: 'kit', cost: 45, icon: 24, art: 'a small sturdy raised wooden garden bed box made of planks, filled with dark soil',
        text: '+1 stem at every harvest.' },
    cloche: { name: 'Glass Cloche', unit: 'kit', cost: 60, icon: 25, art: 'a clear glass bell cloche garden dome with a little round knob on top',
        text: 'Waters itself at dawn: never dries out.' },
    frame: { name: 'Cold Frame', unit: 'kit', cost: 80, icon: 26, art: 'a small wooden cold-frame glasshouse box with a slanted glass lid propped open',
        text: 'Seeds sown here start a day ahead.' },
};

export const BOUQUET = { name: 'Bouquet', icon: 12, markup: 1.4, art: 'a lovely hand-tied mixed flower bouquet wrapped in brown paper and twine' };

// The last row of the sheet: a watering can, a coin purse, a ribbon, a seed packet (blank) for the UI.
export const UI_ICONS = { can: 13, coins: 14, ribbon: 15 };
export const SHEET_EXTRA = [
    'a little copper watering can',
    'a small leather coin purse with a few gold coins spilling out',
    'a festival prize rosette made of pastel ribbons with a flower in the middle',
];
// The rest of the second sheet: pictures for the evening's "spend time" and the storylines (icons 27-31).
export const UI_ICONS2 = { tea: 27, lantern: 28, postcard: 29, journal: 30, basket: 31 };
export const SHEET2_EXTRA = [
    'a steaming cup of tea on a saucer with a little sprig of mint',
    'a glowing round paper lantern on a string',
    'a small postcard with a painted seaside picture on it and no writing',
    'a little green cloth-bound garden journal tied with ribbon',
    'a wicker picnic basket with a checked cloth peeking out',
];

/**
 * Every shelf item id: `<flower>` for a stem, `seed:<flower>` for a packet, a fertiliser id, or `bouquet`.
 * Returns { kind, name, price, icon }.
 */
export function itemInfo(id) {
    if (id === 'bouquet') return { kind: 'bouquet', name: 'Bouquet', price: 0, icon: BOUQUET.icon };
    if (id.startsWith('seed:')) {
        const f = FLOWERS[id.slice(5)];
        return f && { kind: 'seed', flower: id.slice(5), name: f.name + ' seeds', price: Math.round(f.seed * 1.6), cost: f.seed, icon: f.icon };
    }
    if (FLOWERS[id]) return { kind: 'flower', flower: id, name: FLOWERS[id].name, price: FLOWERS[id].price, icon: FLOWERS[id].icon };
    if (KITS[id]) return { kind: 'kit', name: KITS[id].name, price: 0, cost: KITS[id].cost, icon: KITS[id].icon };
    if (FERTS[id]) return { kind: 'fert', name: FERTS[id].name, price: FERTS[id].price, cost: FERTS[id].cost, icon: FERTS[id].icon };
    return null;
}

/** "3 Tulips", "a packet of Rose seeds", "2 jars of Ember Ash", "a bouquet". */
export function qty(id, n) {
    const i = itemInfo(id);
    if (!i) return id;
    if (i.kind === 'bouquet') return n === 1 ? 'a bouquet' : `${n} bouquets`;
    if (i.kind === 'flower') return n === 1 ? FLOWERS[id].one : `${n} ${FLOWERS[id].many}`;
    if (i.kind === 'seed') return n === 1 ? `a packet of ${FLOWERS[i.flower].name} seeds` : `${n} packets of ${FLOWERS[i.flower].name} seeds`;
    const u = (FERTS[id] || KITS[id]).unit;
    return n === 1 ? `a ${u} of ${i.name}` : `${n} ${u}s of ${i.name}`;
}

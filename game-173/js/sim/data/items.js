// Everything that can sit on a shelf. Flowers grow from seeds in the back garden; fertilisers and potions go on a
// garden bed; the bouquet is arranged at the counter. Prices are in coins. `icon` is the cell of art/items.webp
// (4 × 4, read left to right, top to bottom); seed packets draw the flower's icon on a paper packet.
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

export const BOUQUET = { name: 'Bouquet', icon: 12, markup: 1.4, art: 'a lovely hand-tied mixed flower bouquet wrapped in brown paper and twine' };

// The last row of the sheet: a watering can, a coin purse, a ribbon, a seed packet (blank) for the UI.
export const UI_ICONS = { can: 13, coins: 14, ribbon: 15 };
export const SHEET_EXTRA = [
    'a little copper watering can',
    'a small leather coin purse with a few gold coins spilling out',
    'a festival prize rosette made of pastel ribbons with a flower in the middle',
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
    const u = FERTS[id].unit;
    return n === 1 ? `a ${u} of ${i.name}` : `${n} ${u}s of ${i.name}`;
}

// The catalogue: every base item, the six finishes, and every scrapbook group. Pure data, built
// once from items.js (which dev/art/harvest.py writes from dev/art/manifest.txt).

import { ITEM_ROWS } from './items.js';
import { RARITY_VALUE, COLOR_MULT, GROUP_MULT } from '../../config.js';

export const KINDS = {
    weapon: { name: 'Weapons', one: 'Weapon', icon: '⚔️' },
    wear: { name: 'Wearables', one: 'Wearable', icon: '🧥' },
    potion: { name: 'Potions', one: 'Potion', icon: '🧪' },
    food: { name: 'Food & Drink', one: 'Food', icon: '🧁' },
    tool: { name: 'Tools', one: 'Tool', icon: '🔧' },
    gem: { name: 'Gems & Coin', one: 'Gem', icon: '💎' },
    jewel: { name: 'Jewelry', one: 'Jewelry', icon: '💍' },
    book: { name: 'Books & Paper', one: 'Paper', icon: '📜' },
    home: { name: 'Home & Hearth', one: 'Home', icon: '🪑' },
    nature: { name: 'Nature', one: 'Nature', icon: '🌿' },
    toy: { name: 'Toys & Models', one: 'Toy', icon: '🧸' },
    relic: { name: 'Relics & Curios', one: 'Relic', icon: '🔮' },
};
export const KIND_IDS = Object.keys(KINDS);

export const SIZES = {
    t: { name: 'Tiny Things', one: 'Tiny', icon: '🐜' },
    s: { name: 'Small Things', one: 'Small', icon: '🐭' },
    m: { name: 'Middling Things', one: 'Medium', icon: '🐱' },
    l: { name: 'Large Things', one: 'Large', icon: '🐘' },
};
export const SIZE_IDS = Object.keys(SIZES);

export const USES = {
    battle: { name: 'For Battle', one: 'Battle', icon: '🛡️' },
    healing: { name: 'For Healing', one: 'Healing', icon: '❤️' },
    magic: { name: 'For Magic', one: 'Magic', icon: '✨' },
    kitchen: { name: 'For the Kitchen', one: 'Kitchen', icon: '🍳' },
    craft: { name: 'For Crafting', one: 'Crafting', icon: '🔨' },
    comfort: { name: 'For Comfort', one: 'Comfort', icon: '🛋️' },
    explore: { name: 'For Exploring', one: 'Exploring', icon: '🧭' },
    play: { name: 'For Play', one: 'Play', icon: '🎈' },
    wealth: { name: 'For Wealth', one: 'Wealth', icon: '💰' },
};
export const USE_IDS = Object.keys(USES);

export const COLORS = [
    { id: 'natural', name: 'Natural', swatch: '#c8b38a' },
    { id: 'ruby', name: 'Ruby', swatch: '#e2365b' },
    { id: 'jade', name: 'Jade', swatch: '#2fbf7c' },
    { id: 'sapphire', name: 'Sapphire', swatch: '#3d78f0' },
    { id: 'gilded', name: 'Gilded', swatch: '#f2c14e' },
    { id: 'prismatic', name: 'Prismatic', swatch: 'linear-gradient(90deg,#ff5f6d,#ffc371,#5be37d,#4fa8ff,#b06bff)' },
];
export const NC = COLORS.length;

export const RARITIES = [
    { name: 'Common', color: '#b9b2a6' },
    { name: 'Uncommon', color: '#6fd36a' },
    { name: 'Rare', color: '#4fa8ff' },
    { name: 'Epic', color: '#c070ff' },
    { name: 'Legendary', color: '#ffb02e' },
];

// The games the pictures came from: each one is a Souvenir set in the scrapbook.
export const ORIGINS = {
    'game-002': 'Gemcore', 'game-028': 'Echoes of Aethermoor', 'game-030': 'Coppergate Lane',
    'game-110': 'Doom & Doilies', 'game-113': 'Crystal Crescendo', 'game-131': 'Fray & the Spiral Isle',
    'game-132': "Giant's Vault", 'game-135': 'Hard Hat Harbor', 'game-136': 'Pinch & Place',
    'game-138': 'Lanternhollow', 'game-141': 'SANDSUNK', 'game-146': 'JINGLE POP',
    'game-147': 'Inn Over My Head', 'game-148': 'Glimmerglade', 'game-150': 'Folio & Fable',
    'game-151': 'One Shot', 'game-154': 'The Trove Workshop',
};

/** Base items, by index. */
export const ITEMS = ITEM_ROWS.map(([id, name, kind, size, use, rarity, game], i) => ({
    i, id, name, kind, size, use, rarity, game, value: RARITY_VALUE[rarity],
}));
export const NB = ITEMS.length;
export const NU = NB * NC;                    // every collectible: a base in a finish
export const uidOf = (b, c) => b * NC + c;
export const baseOf = (uid) => Math.floor(uid / NC);
export const colorOf = (uid) => uid % NC;
export const BY_ID = Object.fromEntries(ITEMS.map((it) => [it.id, it]));

export function uidValue(uid) {
    return Math.round(ITEMS[baseOf(uid)].value * COLOR_MULT[colorOf(uid)]);
}
export function uidName(uid) {
    const c = colorOf(uid);
    return (c ? COLORS[c].name + ' ' : '') + ITEMS[baseOf(uid)].name;
}

// ------------------------------------------------------------------ groups
// A group is a list of slots; a slot is a list of uids and is filled when any one of them is found.
//   spec:<item>        every finish of one item (6 slots of one uid)
//   pal:<kind>:<c>     every item of a kind in one finish
//   kind / size / use / from:<x>   every item of that kind, size, use or origin game, in any finish
const anyFinish = (b) => Array.from({ length: NC }, (_, c) => uidOf(b, c));

function build() {
    const groups = [];
    const add = (id, type, name, icon, bases, slots) => {
        const reward = GROUP_MULT[type] * bases.reduce((a, b) => a + ITEMS[b].value, 0);
        groups.push({ id, type, name, icon, slots, reward: Math.max(10, Math.round(reward / 5) * 5) });
    };
    const basesWhere = (f) => ITEMS.filter(f).map((it) => it.i);
    for (const k of KIND_IDS) {
        const bs = basesWhere((it) => it.kind === k);
        add('kind:' + k, 'kind', KINDS[k].name, KINDS[k].icon, bs, bs.map(anyFinish));
    }
    for (const s of SIZE_IDS) {
        const bs = basesWhere((it) => it.size === s);
        add('size:' + s, 'size', SIZES[s].name, SIZES[s].icon, bs, bs.map(anyFinish));
    }
    for (const u of USE_IDS) {
        const bs = basesWhere((it) => it.use === u);
        add('use:' + u, 'use', USES[u].name, USES[u].icon, bs, bs.map(anyFinish));
    }
    for (const g of Object.keys(ORIGINS)) {
        const bs = basesWhere((it) => it.game === g);
        if (bs.length) add('from:' + g, 'from', ORIGINS[g], '🧳', bs, bs.map(anyFinish));
    }
    for (const k of KIND_IDS) {
        const bs = basesWhere((it) => it.kind === k);
        for (let c = 0; c < NC; c++) {
            add(`pal:${k}:${c}`, 'pal', `${COLORS[c].name} ${KINDS[k].name}`, KINDS[k].icon, bs, bs.map((b) => [uidOf(b, c)]));
        }
    }
    for (const it of ITEMS) {
        add('spec:' + it.id, 'spec', it.name, '🎨', [it.i], anyFinish(it.i).map((u) => [u]));
    }
    // palettes over 5 finishes and an item's spectrum pay by the finish, not just the base
    for (const g of groups) {
        if (g.type === 'pal' || g.type === 'spec') {
            const v = g.slots.reduce((a, s) => a + uidValue(s[0]), 0);
            g.reward = Math.max(10, Math.round(GROUP_MULT[g.type] * v / 5) * 5);
        }
    }
    return groups;
}

export const GROUPS = build();
export const GROUP_BY_ID = Object.fromEntries(GROUPS.map((g, i) => [g.id, i]));
export const GROUP_TYPES = {
    kind: { name: 'Kinds', about: 'Every item of one kind, in any finish.' },
    pal: { name: 'Palettes', about: 'Every item of one kind, all in one finish.' },
    spec: { name: 'Spectrums', about: 'One item in all six finishes.' },
    size: { name: 'Sizes', about: 'Every item of one size, in any finish.' },
    use: { name: 'Uses', about: 'Every item made for one purpose, in any finish.' },
    from: { name: 'Souvenirs', about: 'Every item that came from one game in the collection.' },
};

/** For each uid, the groups (indices) it can help fill. */
export const GROUPS_OF_UID = (() => {
    const out = Array.from({ length: NU }, () => []);
    GROUPS.forEach((g, gi) => {
        for (const slot of g.slots) for (const u of slot) out[u].push(gi);
    });
    return out;
})();

/** Base indices by kind and by rarity, for the draws. */
export const BASES_BY_RARITY = [0, 1, 2, 3, 4].map((r) => ITEMS.filter((it) => it.rarity === r).map((it) => it.i));
export const BASES_BY_KIND = Object.fromEntries(KIND_IDS.map((k) => [k, ITEMS.filter((it) => it.kind === k).map((it) => it.i)]));

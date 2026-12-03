// Item icons (painted with fal, sliced into assets/icons/<id>.webp) with a lettered glyph underneath that shows
// if a painting is missing. Plus the small bits of text every panel shares.
import { ITEMS, ASPECTS, ASPECT_NAMES, RARITY_NAMES, CAT_NAMES, RECIPE, DEVICES } from '../sim/data/items.js';
import { FRIENDS } from '../sim/data/friends.js';

const CAT_COL = {
    herb: '#5a9a45', flower: '#c870b0', sweet: '#d8a030', wood: '#8a6a48', fruit: '#6a3a8a', mushroom: '#c84a3a', moss: '#6a8a5a',
    feather: '#a08060', resin: '#d89020', mineral: '#8a8a90', shell: '#d8a890', scale: '#9ab0c0', light: '#b8d870', seaweed: '#6a7a3a',
    gem: '#9a6ae0', water: '#5aa8d8', ore: '#4a5070', heirloom: '#e0b040', powder: '#b8a0d8', paste: '#6a9a4a', essence: '#4ab0c8',
    crystal: '#a8c8f0', potion: '#d86a8a', spell: '#e0b84a', charm: '#a0b8e0',
};
export const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/** An item icon: the painting over a lettered glyph. cls: '', 'sm', 'xs', 'big'. */
export function icon(id, cls = '') {
    const it = ITEMS[id];
    const col = CAT_COL[it?.cat] || '#888';
    return `<span class="ico ${cls}" style="--c:${col}"><i>${esc((it?.name || '?')[0])}</i>${it ? `<img src="assets/icons/${id}.webp" alt="" loading="lazy" onerror="this.remove()">` : ''}</span>`;
}
export const portrait = (id) => `assets/art/${id}.webp`;
export const stars = (q) => '★'.repeat(q) + '<span class="dim">' + '☆'.repeat(3 - q) + '</span>';
export const name = (id) => ITEMS[id]?.name || id;

export function aspects(asp, need = null) {
    return '<span class="asp">' + ASPECTS.filter((k) => asp[k] || (need && need[k])).map((k) => {
        const short = need && (asp[k] || 0) < need[k];
        return `<span class="${k}${short ? ' short' : ''}" title="${ASPECT_NAMES[k]}">${ASPECT_NAMES[k][0]}${asp[k] || 0}${need && need[k] ? '/' + need[k] : ''}</span>`;
    }).join('') + '</span>';
}

const SPOT_TEXT = {
    glade: 'the glade around the tower', forest: 'the Elderwood', deep: 'the deep Elderwood, to the north', oak: "around Elowen's great oak",
    log: 'fallen logs at the forest edge', riverbank: 'the banks of Willowrun', shallows: 'the river shallows', beach: 'the Saltmere sands',
    shore: 'the edge of the sea', tidepool: 'the tidepools, at low tide', hills: 'the Cragside hills', cave1: 'the caves of Glimmerdeep', cave2: 'the Underglass Grotto',
};
/** One line on where a thing comes from. */
export function whereFrom(id) {
    const it = ITEMS[id];
    if (it.kind === 'made') { const r = RECIPE[id]; return `Made in the ${DEVICES[r.device].name}.`; }
    if (it.cat === 'heirloom') return `A gift from ${FRIENDS[it.from].name}, given only to a dear friend.`;
    let s = `Found in ${SPOT_TEXT[it.spot] || it.spot}`;
    if (it.when === 'night') s += ', only at night';
    if (it.when === 'morning') s += ', only in the morning';
    if (it.weather === 'rain') s += ', only in the rain';
    return s + '.';
}
export function itemLine(id) {
    const it = ITEMS[id];
    return `${RARITY_NAMES[it.rarity] || ''} ${CAT_NAMES[it.cat] || it.cat}`.trim();
}

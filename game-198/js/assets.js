// Where each painting lives, and a small image cache. Everything was painted with fal (see dev/art/README.md).
// Backdrops and story pictures come in two widths; a tall or dense screen gets the big one.

import { EXPRS } from './sim/data/cast.js';

export const BGS = new Set(['class', 'gate', 'bedsit', 'depot', 'library', 'bakery', 'study', 'roof', 'glass', 'market', 'canal', 'exam', 'dawn']);
export const CGS = new Set(['group', 'mari', 'isolde', 'tam', 'odette', 'end-mari', 'end-isolde', 'end-tam', 'end-odette', 'friends', 'certificate']);

const wide = () => (Math.max(innerWidth, innerHeight * 16 / 9) * Math.min(devicePixelRatio || 1, 2) > 1500 ? 2560 : 1280);
export const ART = {
    bg: (id) => `art/bg/${id}-${wide()}.webp`,
    cg: (id, w = wide()) => `art/cg/${id}-${w}.webp`,
    por: (id, e = 'neutral') => `art/por/${id}-${EXPRS[id]?.includes(e) ? e : 'neutral'}.webp`,
    face: (id, e = 'neutral') => `art/por/face-${id}-${e}.webp`,
    title: () => `art/title-${wide()}.webp`,
};

const cache = new Map();
export function img(src) {
    let im = cache.get(src);
    if (!im) { im = new Image(); im.decoding = 'async'; im.src = src; cache.set(src, im); }
    return im;
}
export const preload = (urls) => urls.forEach(img);

/** A cell of the painted icon sheet, as an inline element. */
export const icon = (n, cls = '') => `<i class="ic ${cls}" style="background-position:${(n % 4) * 100 / 3}% ${Math.floor(n / 4) * 100 / 3}%" aria-hidden="true"></i>`;
export const IC = { coin: 12, energy: 13, heart: 14, scroll: 15 };

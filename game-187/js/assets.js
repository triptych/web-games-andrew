// Aetherial Genesis — the generated art (fal): paths, a small image cache, and the icon atlas for the DOM.

const cache = new Map();

export function img(src) {
    let im = cache.get(src);
    if (!im) {
        im = new Image();
        im.decoding = 'async';
        im.src = src;
        cache.set(src, im);
    }
    return im;
}
export const ready = (im) => !!im && im.complete && im.naturalWidth > 0;

export const ART = {
    bg: (id) => `art/bg/${id}.webp`,
    mon: (id) => `art/mon/${id}.webp`,
    hero: (id) => `art/hero/${id}.webp`,
    por: (id) => `art/por/${id}.webp`,
    cre: (id) => `art/cre/${id}.webp`,
    god: (id) => `art/god/${id}.webp`,
    map: (id) => `art/map/${id}.webp`,
    icons: 'art/ui/icons.webp',
};

// art/ui/icons.webp is a 4x4 atlas of 32 px cells, in this order (dev/art/prompts.mjs ICON_CELLS)
export const ICON = {
    herb: 0, sap: 1, sunblade: 2, aegis: 3,
    staff: 4, heart: 5, rain: 6, crops: 7,
    healing: 8, ward: 9, settle: 10, raid: 11,
    wisdom: 12, vigor: 13, gear: 14, might: 15,
};

/** An <i> showing one icon cell. */
export function iconEl(name, cls = '') {
    const i = document.createElement('i');
    i.className = 'ico ' + cls;
    const n = ICON[name] ?? 0;
    i.style.backgroundImage = `url(${ART.icons})`;
    i.style.backgroundPosition = `${(n % 4) * 33.3333}% ${Math.floor(n / 4) * 33.3333}%`;
    return i;
}

/** Warm the cache for a list of urls. */
export function preload(urls) { for (const u of urls) img(u); }

// Pictures: the painted art in art/*.webp, plus sprites baked once at start (glowing bullets, white hit
// silhouettes). Anything that fails to load is drawn by a fallback shape, so the game plays without its art.

const NAMES = [
    'ship', 'bg-sunny', 'bg-candy', 'bg-glacius', 'bg-scrap', 'bg-dread',
    'boss-crabbo', 'boss-gobble', 'boss-frost', 'boss-junk', 'boss-vorgoth',
    'en-bat', 'en-manta', 'en-saucer', 'en-tusk', 'en-gunship', 'en-mine', 'en-jelly', 'en-elite',
    'item-P', 'item-S', 'item-B', 'item-W', 'item-M', 'item-L', 'item-R', 'item-G',
    'por-pip', 'por-pip-worry', 'por-pip-cheer', 'por-vorgoth',
];

export const IMG = {};
export let loaded = 0, failed = 0;

export function loadArt() {
    for (const n of NAMES) {
        const im = new Image();
        im.decoding = 'async';
        im.onload = () => { loaded++; };
        im.onerror = () => { failed++; im._bad = true; };
        im.src = `art/${n}.webp`;
        IMG[n] = im;
    }
}

export const ready = (im) => !!im && im.complete && im.naturalWidth > 0 && !im._bad;

// ------------------------------------------------------------------ baked sprites
const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };

/** A soft glowing orb: a white-hot core, a coloured body and a halo. */
export function orb(r, core, color, glow = 2.2) {
    const R = Math.ceil(r * glow), c = canvas(R * 2, R * 2), x = c.getContext('2d');
    const g = x.createRadialGradient(R, R, 0, R, R, R);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.18, core);
    g.addColorStop(r / R * 0.9, color);
    g.addColorStop(r / R * 1.05, color + '88');
    g.addColorStop(1, color + '00');
    x.fillStyle = g;
    x.fillRect(0, 0, R * 2, R * 2);
    return c;
}

/** A glowing needle pointing right (rotate to the velocity). */
export function needle(len, w, color) {
    const c = canvas(len + 16, w * 4 + 8), x = c.getContext('2d'), cy = c.height / 2;
    x.shadowColor = color; x.shadowBlur = 8;
    x.fillStyle = color;
    x.beginPath(); x.ellipse(c.width / 2, cy, len / 2, w, 0, 0, Math.PI * 2); x.fill();
    x.shadowBlur = 0; x.fillStyle = '#fff';
    x.beginPath(); x.ellipse(c.width / 2 + 2, cy, len / 2.6, w * 0.45, 0, 0, Math.PI * 2); x.fill();
    return c;
}

/** A spinning star bullet. */
export function starShape(r, color) {
    const R = Math.ceil(r * 1.9), c = canvas(R * 2, R * 2), x = c.getContext('2d');
    x.translate(R, R);
    x.shadowColor = color; x.shadowBlur = r;
    x.fillStyle = color;
    x.beginPath();
    for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2, rr = i % 2 ? r * 0.45 : r * 1.15; x.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); }
    x.closePath(); x.fill();
    x.shadowBlur = 0; x.fillStyle = '#fff';
    x.beginPath(); x.arc(0, 0, r * 0.38, 0, Math.PI * 2); x.fill();
    return c;
}

/** The player's bolt: a capsule of light, long on the y axis. */
export function bolt(len, w, color) {
    const c = canvas(w * 4 + 8, len + 16), x = c.getContext('2d'), cx = c.width / 2;
    x.shadowColor = color; x.shadowBlur = 10;
    x.fillStyle = color;
    x.beginPath(); x.ellipse(cx, c.height / 2, w, len / 2, 0, 0, Math.PI * 2); x.fill();
    x.shadowBlur = 0; x.fillStyle = '#fff';
    x.beginPath(); x.ellipse(cx, c.height / 2 - 1, w * 0.45, len / 2.4, 0, 0, Math.PI * 2); x.fill();
    return c;
}

/** A soft round blob for particles and glows. */
export function blob(r, color) {
    const c = canvas(r * 2, r * 2), x = c.getContext('2d');
    const g = x.createRadialGradient(r, r, 0, r, r, r);
    g.addColorStop(0, color); g.addColorStop(0.4, color + 'aa'); g.addColorStop(1, color + '00');
    x.fillStyle = g; x.fillRect(0, 0, r * 2, r * 2);
    return c;
}

const silhouettes = new Map();
/** The image as a flat white shape, for the hit flash. Built on first use. */
export function white(im) {
    if (!ready(im)) return null;
    let c = silhouettes.get(im);
    if (!c) {
        const w = Math.min(im.naturalWidth, 260), h = Math.round(im.naturalHeight * (w / im.naturalWidth));
        c = canvas(w, h);
        const x = c.getContext('2d');
        x.drawImage(im, 0, 0, w, h);
        x.globalCompositeOperation = 'source-in';
        x.fillStyle = '#fff';
        x.fillRect(0, 0, w, h);
        silhouettes.set(im, c);
    }
    return c;
}

/** Bake every bullet and glow sprite. Colours per enemy bullet kind: orb, big orb, needle, star. */
export function bake() {
    const S = {};
    S.ebullet = [orb(5, '#ffd0ff', '#ff3fd2'), orb(9, '#ffe2b0', '#ff7a1a'), needle(18, 3.2, '#ff4060'), starShape(7, '#ffe14d')];
    S.pbolt = bolt(22, 3, '#4dfcff');
    S.pboltBig = bolt(30, 5.5, '#ffd84d');
    S.pwing = bolt(16, 2.4, '#9dff6b');
    S.missile = orb(4, '#fff0c0', '#ff8a2a', 2.6);
    S.glow = { white: blob(32, '#ffffff'), gold: blob(32, '#ffd23f'), cyan: blob(32, '#4dfcff'), pink: blob(32, '#ff4fd8'), red: blob(32, '#ff4a3a'), green: blob(32, '#7dff6b'), violet: blob(32, '#a46bff') };
    return S;
}

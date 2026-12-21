// Who is talking: one face, many settings, in a 124 by 156 box with its corner at x,y.
import { hash } from './kit.js';

const FACES = {
    WILLOW: { skin: 0.9, hair: 0.42, style: 'long', brow: 0, smile: 0.4, collar: 'jumper', eyes: 1.15, freckles: 1 },
    GABRIEL: { skin: 0.72, hair: 0.3, style: 'short', beard: 0.45, glasses: 1, brow: 0.2, collar: 'shirt', lines: 1 },
    IRIS: { skin: 0.84, hair: 0.04, style: 'long', brow: 0.1, collar: 'jumper', eyes: 1.2, w: 0.94 },
    VOSS: { skin: 0.95, hair: 0.86, style: 'bob', brow: -0.5, smile: -0.15, collar: 'coat', lines: 1, eyes: 0.8, w: 0.9, hand: 1 },
    ELIJAH: { skin: 0.8, hair: 0.18, style: 'short', stubble: 1, brow: -0.35, smile: 0.35, collar: 'shirt' },
    MARCUS: { skin: 0.5, hair: 0.03, style: 'bald', beard: 0.06, brow: 0, smile: 0.35, collar: 'tee', w: 1.1, tattoo: 1 },
    LEILA: { skin: 0.7, hair: 0.05, style: 'bob', streak: 1, brow: 0, collar: 'coat', w: 0.9, shade: 1 },
    ELENA: { skin: 0.68, hair: 0.4, style: 'bun', brow: -0.2, collar: 'shirt', lines: 1 },
    MAYA: { skin: 0.62, hair: 0.7, style: 'crop', brow: 0.2, smile: -0.2, collar: 'tee', lines: 1 },
    MICHAEL: { skin: 0.88, hair: 0.35, style: 'mop', brow: 0.3, collar: 'tee' },
    SOPHIA: { skin: 0.84, hair: 0.95, style: 'bun', brow: 0, smile: 0.5, collar: 'shirt', lines: 2 },
    ELIAS: { skin: 0.55, hair: 0.95, style: 'short', beard: 0.96, brow: 0.1, collar: 'shirt', lines: 2 },
    'PASTOR MILLER': { skin: 0.88, hair: 0.85, style: 'short', glasses: 1, brow: 0.3, smile: 0.4, collar: 'priest', lines: 2 },
    'MRS ABERNATHY': { skin: 0.92, hair: 0.92, style: 'curl', brow: 0.2, smile: 0.4, collar: 'pearls', lines: 2 },
    'OLD WOMAN': { skin: 0.9, hair: 1, style: 'cloud', brow: 0.1, smile: 0.35, collar: 'shawl', lines: 3, eyes: 1.1 },
    SARAH: { skin: 0.97, hair: 0.8, style: 'wave', brow: 0.15, smile: 0.6, collar: 'jumper', halo: 1, smudge: 1 },
    CLERK: { skin: 0.86, hair: 0.8, style: 'bald', glasses: 1, brow: 0, smile: -0.2, collar: 'shirt', lines: 3, down: 1 },
    HECTOR: { skin: 0.6, hair: 0.75, style: 'cap', beard: 0.8, brow: -0.1, collar: 'jumper', lines: 3 },
    JACK: { skin: 0.88, hair: 0.95, style: 'bald', brow: 0.2, smile: 0.35, collar: 'shirt', lines: 3 },
    ELAINE: { skin: 0.9, hair: 0.6, style: 'bob', brow: 0, smile: 0.1, collar: 'coat', lines: 2 },
    ZOE: { skin: 0.86, hair: 0.08, style: 'crop', brow: 0.4, smile: 0.8, collar: 'tee', eyes: 1.2, w: 0.94 },
    'REVEREND TOWNSEND': { skin: 0.42, hair: 0.95, style: 'crop', beard: 0.85, brow: 0.2, smile: 0.4, collar: 'priest', lines: 2, w: 1.12 },
    CHILD: { skin: 0.85, hair: 0.1, style: 'mop', brow: 0.4, smile: 0.5, collar: 'tee', eyes: 1.4, w: 0.9 },
};
export const hasFace = (who) => who === 'PHONE' || who in FACES;

export function face(d, who, x, y, t, talking) {
    d.R(x - 5, y - 5, 134, 166, 0, 1); d.R(x, y, 124, 156, 0.06, 0.8);
    d.c.save(); d.c.beginPath(); d.c.rect(x + 1, y + 1, 122, 154); d.c.clip();
    if (who === 'PHONE') phone(d, x, y, t); else head(d, FACES[who], x + 62, y + 74, t, talking);
    d.c.restore();
}
function phone(d, x, y, t) {
    const p = 0.6 + 0.4 * Math.sin(t * 5); d.glow(x + 62, y + 48, 110, 0.55 * p);
    d.R(x + 26, y + 8, 72, 74, 0.2, 1); d.R(x + 33, y + 15, 58, 56, 1, 0);
    for (let i = 0; i < 5; i++) { const w = 16 + hash(i + Math.floor(t * 0.35)) * 34; d.R(x + 37, y + 21 + i * 9, w, 4, 0); }
    if (Math.sin(t * 7) > 0) d.R(x + 37, y + 64, 6, 4, 0);
    d.R(x + 32, y + 82, 60, 6, 0.6, 1); d.P([[x + 24, y + 90], [x + 100, y + 90], [x + 104, y + 154], [x + 20, y + 154]], 0.25, 1);
    d.E(x + 62, y + 100, 9, 5, 0.9, 0);
    for (let r = 0; r < 4; r++) for (let i = 0; i < 3; i++) d.R(x + 32 + i * 22, y + 109 + r * 11, 16, 7, 0.95, 0);
}
function head(d, f, X, Y, t, talking) {
    const w = 31 * (f.w ?? 1), h = 41, blink = Math.sin(t * 0.9 + X) > 0.985 || f.down, sk = f.skin, dark = sk < 0.55, ink = 0, li = dark ? 0 : 0.35;
    if (f.halo) d.glow(X, Y, 90, 0.6);
    // hair behind
    if (f.style === 'long') d.P([[X - w - 6, Y - 20], [X - w - 12, Y + 50], [X - w - 2, Y + 66], [X + w + 2, Y + 66], [X + w + 12, Y + 50], [X + w + 6, Y - 20], [X, Y - 52]], f.hair, 0.95);
    if (f.style === 'wave') d.P([[X - w - 5, Y - 22], [X - w - 15, Y + 8], [X - w - 7, Y + 28], [X - w - 14, Y + 52], [X + w + 14, Y + 52], [X + w + 7, Y + 28], [X + w + 15, Y + 8], [X + w + 5, Y - 22], [X, Y - 50]], f.hair, 1);
    if (f.style === 'bob') d.P([[X - w - 7, Y - 22], [X - w - 10, Y + 27], [X + w + 10, Y + 27], [X + w + 7, Y - 22], [X, Y - 52]], f.hair, 1);
    if (f.style === 'cloud' || f.style === 'curl') for (let i = 0; i < 15; i++) { const a = Math.PI * (0.92 + i / 14 * 1.16), r = f.style === 'cloud' ? 1.28 : 1.12; d.E(X + Math.cos(a) * w * r, Y - 6 + Math.sin(a) * h * r * 0.95, 12, 11, f.hair, 0.5, 1.4); }
    if (f.style === 'bun') d.E(X, Y - 46, 14, 12, f.hair, 1);
    // shoulders
    const B = Y + 58, body = (v, l = 1) => d.P([[X - 60, Y + 90], [X - 54, B + 6], [X - 16, B - 10], [X + 16, B - 10], [X + 54, B + 6], [X + 60, Y + 90]], v, l);
    d.P([[X - 11, Y + 28], [X - 13, B - 4], [X, B + 6], [X + 13, B - 4], [X + 11, Y + 28]], sk * 0.75, ink, 1.4);
    if (f.collar === 'coat') { body(0.3); d.P([[X - 16, B - 10], [X, B + 26], [X + 16, B - 10], [X + 30, B + 2], [X, B + 40], [X - 30, B + 2]], 0.1, 1); }
    else if (f.collar === 'shirt') { body(0.5); for (let i = -4; i < 5; i++) d.L([[X + i * 13, B - 6], [X + i * 13, Y + 90]], 0.15, 2); d.P([[X - 15, B - 12], [X, B + 6], [X - 14, B + 10]], 0.85, 0); d.P([[X + 15, B - 12], [X, B + 6], [X + 14, B + 10]], 0.85, 0); }
    else if (f.collar === 'priest') { body(0.04); d.R(X - 13, B - 9, 26, 7, 0.05, 1); d.R(X - 6, B - 9, 12, 7, 1); }
    else if (f.collar === 'pearls') { body(0.65); for (let i = -4; i <= 4; i++) d.E(X + i * 5, B - 4 + (16 - i * i) * 0.6, 3, 3, 1, 0, 1.4); }
    else if (f.collar === 'shawl') { body(0.35); for (let i = 0; i < 12; i++) d.L([[X - 50 + i * 9, B - 2 + Math.abs(i - 6)], [X - 42 + i * 8, Y + 90]], 0.9, 1.4); }
    else if (f.collar === 'jumper') { body(0.42); d.E(X, B - 6, 18, 6, 0.6, 1); }
    else { body(0.14); d.E(X, B - 8, 16, 5, sk * 0.75, 1); }
    if (f.tattoo) { d.P([[X + 24, B + 12], [X + 34, B + 3], [X + 36, B + 9], [X + 48, B + 13], [X + 38, B + 18]], 1); }
    // the face
    d.c.beginPath(); d.c.moveTo(X - w, Y - 10); d.c.bezierCurveTo(X - w - 1, Y - h - 6, X + w + 1, Y - h - 6, X + w, Y - 10); d.c.bezierCurveTo(X + w, Y + 18, X + w * 0.55, Y + h - 2, X, Y + h); d.c.bezierCurveTo(X - w * 0.55, Y + h - 2, X - w, Y + 18, X - w, Y - 10); const n = Math.round(sk * 255); d.c.fillStyle = `rgb(${n},${n},${n})`; d.c.fill(); d.c.strokeStyle = dark ? '#eee' : '#000'; d.c.lineWidth = 2; d.c.stroke();
    d.c.save(); d.c.clip(); d.dark(X + w * 0.95, Y + 8, 34, f.shade ? 0.85 : 0.4);
    if (f.beard !== undefined) { d.P([[X - w, Y + 4], [X - w * 0.62, Y + 13], [X - 10, Y + 13], [X, Y + 10], [X + 10, Y + 13], [X + w * 0.62, Y + 13], [X + w, Y + 4], [X + w, Y + 50], [X - w, Y + 50]], f.beard, 0, 1.4); }
    if (f.stubble) for (let i = 0; i < 46; i++) d.R(X - w + hash(i) * w * 2, Y + 14 + hash(i + 50) * 26, 2, 2, 0);
    d.c.restore();
    // eyes, brows, nose, mouth
    const e = f.eyes ?? 1, ey = Y - 5;
    for (const s of [-1, 1]) {
        const x = X + s * w * 0.46;
        if (blink) d.L([[x - 7, ey + 1], [x, ey + 3], [x + 7, ey + 1]], ink, 2.4);
        else { d.E(x, ey, 7.5 * e, 4.6 * e, 1, ink, 1.8); d.E(x + Math.sin(t * 0.4) * 1.2, ey, 3.2 * e, 3.6 * e, 0); d.R(x - 1.6, ey - 2.6, 2, 2, 1); d.L([[x - 8 * e, ey - 1], [x, ey - 5 * e], [x + 8 * e, ey - 1]], ink, 2.2); }
        const b = f.brow ?? 0; d.L([[x - s * 8, ey - 11 + b * 4], [x + s * 9, ey - 12 - b * 3]], f.hair > 0.7 && !dark ? 0.3 : dark && f.hair > 0.7 ? 1 : ink, 3);
        if (f.glasses) d.E(x, ey + 1, 12, 9.5, null, dark ? 1 : 0, 2.2);
        if (f.lines > 1) d.L([[x + s * 10, ey + 2], [x + s * 15, ey + 5]], li, 1.4);
    }
    if (f.glasses) d.L([[X - 4, ey], [X + 4, ey]], dark ? 1 : 0, 2.2);
    d.L([[X + 1, Y - 2], [X + 5, Y + 9], [X - 1, Y + 11]], li * 0.6, 2);
    if (f.lines) { d.L([[X - 11, Y + 10], [X - 14, Y + 19]], li, 1.4); d.L([[X + 11, Y + 10], [X + 14, Y + 19]], li, 1.4); }
    if (f.lines > 2) { d.L([[X - 13, Y - 24], [X + 13, Y - 25]], li, 1.4); d.L([[X - 10, Y - 29], [X + 11, Y - 30]], li, 1.4); }
    if (f.freckles) for (let i = 0; i < 8; i++) d.R(X - 18 + i * 5 - (i > 3 ? -2 : 2), Y + 5 + hash(i) * 5, 1.8, 1.8, 0.2);
    if (f.smudge) d.P([[X + 14, Y + 8], [X + 23, Y + 4], [X + 21, Y + 12]], 0.2);
    const m = f.smile ?? 0, open = talking && Math.sin(t * 17) > 0 ? 4 : 0, mv = f.beard !== undefined && f.beard < 0.3 ? 0.9 : 0;
    if (open) d.E(X, Y + 22, 7.5, open, 0, mv, 2); else d.L([[X - 10, Y + 22 - m * 4], [X - 4, Y + 22 + m * 1.5], [X + 4, Y + 22 + m * 1.5], [X + 10, Y + 22 - m * 4]], mv, 2.6);
    // hair in front
    const cap = (pts) => d.P(pts, f.hair, f.hair < 0.5 ? 0.95 : 0.1, 1.6);
    if (f.style === 'long') cap([[X - w - 5, Y + 4], [X - w - 3, Y - 32], [X, Y - 53], [X + w + 3, Y - 32], [X + w + 5, Y + 4], [X + w - 3, Y - 16], [X + 4, Y - 34], [X - w + 4, Y - 14]]);
    else if (f.style === 'wave') cap([[X - w - 6, Y + 6], [X - w - 3, Y - 32], [X, Y - 52], [X + w + 3, Y - 32], [X + w + 6, Y + 6], [X + w - 2, Y - 14], [X + 12, Y - 34], [X - 12, Y - 28], [X - w + 3, Y - 12]]);
    else if (f.style === 'bob') { cap([[X - w - 6, Y + 14], [X - w - 5, Y - 32], [X, Y - 53], [X + w + 5, Y - 32], [X + w + 6, Y + 14], [X + w - 2, Y - 16], [X - 8, Y - 32], [X - w + 3, Y - 14]]); if (f.streak) d.P([[X - 8, Y - 50], [X, Y - 52], [X - 10, Y - 30], [X - w, Y - 6], [X - w - 3, Y - 10]], 1); }
    else if (f.style === 'short') cap([[X - w - 2, Y - 2], [X - w - 2, Y - 34], [X - 10, Y - 50], [X + 16, Y - 48], [X + w + 2, Y - 30], [X + w + 2, Y - 2], [X + w - 3, Y - 22], [X + 6, Y - 31], [X - w + 4, Y - 20]]);
    else if (f.style === 'mop') cap([[X - w - 5, Y + 2], [X - w - 7, Y - 32], [X - 12, Y - 53], [X + 14, Y - 53], [X + w + 7, Y - 30], [X + w + 5, Y + 2], [X + w - 5, Y - 18], [X + 14, Y - 14], [X + 6, Y - 24], [X - 8, Y - 13], [X - 14, Y - 24], [X - w + 4, Y - 12]]);
    else if (f.style === 'crop' ) cap([[X - w - 1, Y - 8], [X - w, Y - 32], [X, Y - 46], [X + w, Y - 32], [X + w + 1, Y - 8], [X + w - 5, Y - 26], [X, Y - 33], [X - w + 5, Y - 26]]);
    else if (f.style === 'bun') cap([[X - w - 2, Y], [X - w - 2, Y - 30], [X, Y - 47], [X + w + 2, Y - 30], [X + w + 2, Y], [X + w - 4, Y - 20], [X, Y - 34], [X - w + 4, Y - 20]]);
    else if (f.style === 'cap') { cap([[X - w - 5, Y - 18], [X - w - 3, Y - 40], [X, Y - 54], [X + w + 3, Y - 40], [X + w + 5, Y - 18]]); d.R(X - w - 7, Y - 24, w * 2 + 14, 9, 0.1, 1); }
    else if (f.style === 'curl' || f.style === 'cloud') for (let i = 0; i < 8; i++) d.E(X - w + i * w * 2 / 7, Y - 33 - Math.sin(i / 7 * Math.PI) * 9, 9, 8, f.hair, 0.4, 1.4);
    else if (f.style === 'bald' && f.hair > 0.5) for (const s of [-1, 1]) d.E(X + s * (w + 1), Y - 8, 6, 13, f.hair, 0.2, 1.4);
    if (f.hand) { const p = 0.6 + 0.4 * Math.sin(t * 6); d.glow(X + 46, Y + 58, 40, 0.8 * p); d.P([[X + 32, Y + 84], [X + 34, Y + 60], [X + 56, Y + 60], [X + 58, Y + 84]], 0.8, 0); for (let i = 0; i < 4; i++) d.R(X + 34 + i * 6, Y + 42 - (i === 1 || i === 2 ? 4 : 0), 5, 20, 0.8, 0); }
}

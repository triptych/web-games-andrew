/**
 * palette.js — what the light is doing at a given hour. Everything is keyed to the sun's height, so
 * dawn and dusk get their colours from the same table.
 */
const K = [ // sun height, zenith, horizon, direct light, sky light, glow round the sun, lit cloud, shaded cloud
    [-0.36, [9, 13, 36], [32, 45, 80], [0.17, 0.22, 0.36], [0.15, 0.2, 0.33], [44, 58, 96], [52, 62, 92], [22, 28, 52]],
    [-0.16, [26, 36, 82], [104, 92, 134], [0.02, 0.02, 0.05], [0.22, 0.25, 0.4], [214, 124, 116], [112, 98, 130], [46, 48, 86]],
    [-0.02, [66, 84, 144], [232, 158, 132], [0.26, 0.13, 0.09], [0.36, 0.36, 0.5], [255, 146, 84], [246, 164, 140], [112, 98, 134]],
    [0.09, [88, 122, 182], [244, 204, 168], [0.98, 0.62, 0.36], [0.43, 0.45, 0.56], [255, 190, 112], [255, 218, 184], [156, 146, 168]],
    [0.32, [82, 138, 204], [214, 226, 228], [1.02, 0.87, 0.66], [0.54, 0.56, 0.61], [255, 232, 184], [255, 248, 236], [184, 194, 210]],
    [1, [68, 126, 200], [194, 220, 234], [0.92, 0.88, 0.79], [0.59, 0.61, 0.65], [255, 246, 220], [255, 254, 250], [192, 204, 220]],
];
const lerp = (a, b, t) => (typeof a === 'number' ? a + (b - a) * t : a.map((v, i) => v + (b[i] - v) * t));

export function skyAt(hour, day = 0) {
    const a = (hour - 6) / 12 * Math.PI, el = Math.sin(a), tilt = 0.42;
    const sun = [Math.cos(a), el * 0.92, tilt * Math.max(0.2, el) + 0.12];
    let i = 0;
    while (i < K.length - 2 && el > K[i + 1][0]) i++;
    const t = Math.max(0, Math.min(1, (el - K[i][0]) / (K[i + 1][0] - K[i][0])));
    const v = K[i].map((q, n) => lerp(q, K[i + 1][n], t));
    const moonUp = el < -0.16, m = a + Math.PI;
    const moon = [Math.cos(m) * 0.8 + 0.2, Math.max(0.25, Math.sin(m) * 0.8), -0.45];
    const n3 = (q) => { const l = Math.hypot(...q); return q.map((x) => x / l); };
    const dir = n3(moonUp ? moon : [sun[0], Math.max(0.035, sun[1]), sun[2]]);
    const night = Math.max(0, Math.min(1, (0.03 - el) / 0.22));
    // Fair-weather cloud that thickens and thins over a few hours; mist hangs about at dawn.
    const w = day * 24 + hour, cloud = 0.5 + 0.5 * Math.sin(w * 0.9 + 1) * Math.sin(w * 0.37 + 2);
    const mist = Math.exp(-(((hour - 6.6) / 1.3) ** 2));
    return {
        hour, el, night, sun: dir, disc: moonUp ? dir : n3(sun), moonUp,
        zenith: v[1], horizon: v[2], sunCol: v[3], amb: v[4], glowCol: v[5], cloudCol: v[6], cloudDark: v[7],
        discCol: moonUp ? [226, 232, 244] : el < 0.1 ? [255, 196, 120] : [255, 246, 214],
        discR: moonUp ? 0.99955 : 0.9994, discE: moonUp ? 14000 : 5000, halo: moonUp ? 0.12 : 0.5 + 0.25 * (1 - Math.min(1, Math.max(0, el) * 3)),
        glint: moonUp ? 0.7 : el < 0 ? 0 : 1.1, glow: moonUp ? 0.1 : Math.max(0, 1 - Math.max(0, el) * 1.7) * 0.85 + 0.1,
        cover: 0.34 - cloud * 0.42, fogK: 0.00165 + mist * 0.0045 + night * 0.0006, mist,
    };
}

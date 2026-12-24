// Seeded randomness. The simulation never calls Math.random: one seed rebuilds the same valley.
export function makeRng(seed) {
    let a = seed >>> 0;
    const rng = () => {
        a = (a + 0x6D2B79F5) | 0;
        let t = Math.imul(a ^ (a >>> 15), 1 | a);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    rng.int = (lo, hi) => lo + Math.floor(rng() * (hi - lo + 1));
    rng.pick = (arr) => arr[Math.floor(rng() * arr.length)];
    rng.range = (lo, hi) => lo + rng() * (hi - lo);
    rng.state = () => a;
    rng.setState = (s) => { a = s | 0; };
    return rng;
}
export function hash3(x, y, z = 0) {
    let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(z | 0, 2147483647);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    h ^= h >>> 16;
    return (h >>> 0) / 4294967296;
}
const sm = (t) => t * t * (3 - 2 * t);
export function vnoise(x, y, z = 0) {
    const x0 = Math.floor(x), y0 = Math.floor(y), a = sm(x - x0), b = sm(y - y0);
    const p = hash3(x0, y0, z), q = hash3(x0 + 1, y0, z), r = hash3(x0, y0 + 1, z), s = hash3(x0 + 1, y0 + 1, z);
    return p + (q - p) * a + (r + (s - r) * a - p - (q - p) * a) * b;
}

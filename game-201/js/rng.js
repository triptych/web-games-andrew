// Seeded randomness (mulberry32). The state is one integer kept in the game itself, so a save replays exactly.

export function rnd(G) {
    G.rs = (G.rs + 0x6D2B79F5) | 0;
    let t = Math.imul(G.rs ^ (G.rs >>> 15), 1 | G.rs);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
export const range = (G, lo, hi) => lo + rnd(G) * (hi - lo);
export const int = (G, lo, hi) => lo + Math.floor(rnd(G) * (hi - lo + 1));
export const pick = (G, arr) => arr[Math.floor(rnd(G) * arr.length)];

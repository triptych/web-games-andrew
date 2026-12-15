// The country: towns, havens, the Choir and the roads between them. Pure and seeded.
//
// makeWorld(seed) places the nodes, joins them with a Gabriel graph (no road crosses a town's
// circle), names them by biome, picks the six chapters' places, and proves the result:
// connected, every node within reach of a haven, every chapter reachable. A seed that fails is
// retried with the next one, so every world the game hands out is playable.

import { WORLD } from '../config.js';
import { makeRng, mix, noise2 } from '../rng.js';
import { NAMES, HAVEN_NAMES, CHOIR_NAME, CHAPTERS } from './data/story.js';

export const BIOMES = ['ruins', 'coast', 'forest', 'desert', 'wastes', 'choir'];

/** Biome at a map point, before towns are taken into account. */
export function baseBiome(seed, x, y) {
    const n = noise2(seed, x / 170, y / 170);
    const n2 = noise2(seed + 7, x / 90, y / 90);
    if (x < WORLD.w * 0.17 + n * 90) return 'coast';
    if (y > WORLD.h * 0.66 + n2 * 60 && x < WORLD.w * 0.5) return 'coast';
    if (x > WORLD.w * 0.55 && y > WORLD.h * 0.42 + n * 80) return 'desert';
    if (y < WORLD.h * 0.42 - (n2 - 0.5) * 120) return 'forest';
    return 'wastes';
}

/** Biome at a point, counting ruined cities and the Choir (their land spreads around them). */
export function biomeAt(W, x, y) {
    for (const n of W.nodes) {
        const d = Math.hypot(n.x - x, n.y - y);
        if (n.kind === 'choir' && d < 150) return 'choir';
        if (n.city && d < 95) return 'ruins';
    }
    return baseBiome(W.seed, x, y);
}

function dist(a, b) { return Math.hypot(a.x - b.x, a.y - b.y); }

function placeNodes(rng, seed) {
    const W = WORLD, nodes = [];
    const ok = (x, y, gap = W.minGap) => nodes.every((n) => Math.hypot(n.x - x, n.y - y) >= gap);
    // Ember Haven, inland on the west half; the Choir far to the east
    nodes.push({ kind: 'haven', x: W.w * rng.range(0.28, 0.4), y: W.h * rng.range(0.4, 0.62), start: true });
    nodes.push({ kind: 'choir', x: W.w * rng.range(0.88, 0.94), y: W.h * rng.range(0.25, 0.75) });
    // the last haven, a short way west of the Choir
    const c = nodes[1];
    for (let t = 0; t < 200; t++) {
        const a = rng.range(Math.PI * 0.6, Math.PI * 1.4), r = rng.range(W.minGap + 10, W.minGap + 70);
        const x = c.x + Math.cos(a) * r, y = c.y + Math.sin(a) * r;
        if (x > 40 && y > 40 && y < W.h - 40 && ok(x, y)) { nodes.push({ kind: 'haven', x, y, last: true }); break; }
    }
    // everything else starts as a town; build() turns the best-placed few into havens
    for (let i = 0; i < W.havens - 1 + W.towns; i++) {
        for (let t = 0; t < 400; t++) {
            const x = rng.range(50, W.w - 50), y = rng.range(45, W.h - 45);
            // keep the far east for the Choir's own country
            if (x > W.w * 0.8) continue;
            if (ok(x, y)) { nodes.push({ kind: 'town', x, y }); break; }
        }
    }
    nodes.forEach((n, i) => { n.id = i; n.biome = baseBiome(seed, n.x, n.y); });
    return nodes;
}

/** Gabriel graph: a and b are joined if no other node sits inside the circle on ab. */
function gabriel(nodes) {
    const edges = [];
    for (let i = 0; i < nodes.length; i++) {
        for (let j = i + 1; j < nodes.length; j++) {
            const a = nodes[i], b = nodes[j];
            const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2, r2 = ((a.x - b.x) ** 2 + (a.y - b.y) ** 2) / 4;
            let clear = true;
            for (let k = 0; k < nodes.length && clear; k++) {
                if (k === i || k === j) continue;
                if ((nodes[k].x - mx) ** 2 + (nodes[k].y - my) ** 2 < r2 * 0.92) clear = false;
            }
            if (clear) edges.push([i, j]);
        }
    }
    return edges;
}

/** Shortest driven distance from one node to every other over the given edges (Dijkstra). */
export function distances(W, from, open = (e) => !e.locked) {
    const D = W.nodes.map(() => Infinity), prev = W.nodes.map(() => -1);
    D[from] = 0;
    const done = new Set();
    while (done.size < W.nodes.length) {
        let u = -1, best = Infinity;
        for (let i = 0; i < D.length; i++) if (!done.has(i) && D[i] < best) { best = D[i]; u = i; }
        if (u < 0) break;
        done.add(u);
        for (const e of W.adj[u]) {
            const edge = W.edges[e];
            if (!open(edge)) continue;
            const v = edge.a === u ? edge.b : edge.a;
            if (D[u] + edge.len < D[v]) { D[v] = D[u] + edge.len; prev[v] = u; }
        }
    }
    return { D, prev };
}

/** The node path from a to b (inclusive), or null. */
export function route(W, a, b, open) {
    const { D, prev } = distances(W, a, open);
    if (!Number.isFinite(D[b])) return null;
    const path = [b];
    while (path[0] !== a) path.unshift(prev[path[0]]);
    return path;
}

export function edgeBetween(W, a, b) {
    for (const e of W.adj[a]) { const E = W.edges[e]; if ((E.a === a && E.b === b) || (E.a === b && E.b === a)) return E; }
    return null;
}

export function build(seed) {
    const rng = makeRng(mix(seed, 1));
    const nodes = placeNodes(rng, seed);
    if (nodes.length < WORLD.towns + WORLD.havens + 1) return null;
    const W = { seed, nodes, edges: [], adj: nodes.map(() => []) };
    const choir = nodes.find((n) => n.kind === 'choir');
    const last = nodes.find((n) => n.last);
    if (!last) return null;
    for (const [i, j] of gabriel(nodes)) {
        const a = nodes[i], b = nodes[j];
        const touchesChoir = a.kind === 'choir' || b.kind === 'choir';
        // only the last haven's road reaches the Choir
        if (touchesChoir && !(a.last || b.last)) continue;
        const d = dist(a, b);
        if (d > WORLD.maxEdge && !touchesChoir) continue;
        const len = touchesChoir ? WORLD.choirLeg : Math.round(Math.min(WORLD.legMax, Math.max(WORLD.legMin, d * WORLD.metresPerUnit)) / 10) * 10;
        const id = W.edges.length;
        W.edges.push({ id, a: i, b: j, len, biome: 'wastes', locked: touchesChoir, danger: 0 });
        W.adj[i].push(id); W.adj[j].push(id);
    }
    // the Choir must be joined to the last haven even if the graph skipped it
    if (!edgeBetween(W, choir.id, last.id)) {
        const id = W.edges.length;
        W.edges.push({ id, a: last.id, b: choir.id, len: WORLD.choirLeg, biome: 'choir', locked: true, danger: 0 });
        W.adj[last.id].push(id); W.adj[choir.id].push(id);
    }
    // havens: greedily, the town that brings the most uncovered places within reach of a haven
    const reach = nodes.map((n) => distances(W, n.id).D);
    const covered = (i) => nodes.some((h) => h.kind === 'haven' && reach[h.id][i] <= WORLD.havenReach);
    for (let k = 0; k < WORLD.havens - 1; k++) {
        let best = null, gain = -1;
        for (const c of nodes) {
            if (c.kind !== 'town') continue;
            let g = 0;
            for (const n of nodes) if (n.kind !== 'choir' && !covered(n.id) && reach[c.id][n.id] <= WORLD.havenReach) g++;
            g += rng() * 0.5;
            if (g > gain) { gain = g; best = c; }
        }
        if (best) best.kind = 'haven';
    }
    // two or three ruined cities: the towns nearest the middle of the map, and the far one
    const towns = nodes.filter((n) => n.kind === 'town');
    const byMid = [...towns].sort((a, b) => Math.hypot(a.x - WORLD.w * 0.55, a.y - WORLD.h * 0.5) - Math.hypot(b.x - WORLD.w * 0.55, b.y - WORLD.h * 0.5));
    byMid.slice(0, 2).forEach((n) => { n.city = true; });
    const far = towns.filter((n) => !n.city).sort((a, b) => dist(b, nodes[0]) - dist(a, nodes[0]))[0];
    if (far) far.city = true;
    for (const n of nodes) if (n.kind !== 'choir') n.biome = n.city ? 'ruins' : biomeAt(W, n.x, n.y) === 'choir' ? 'wastes' : biomeAt(W, n.x, n.y);
    choir.biome = 'choir';
    for (const e of W.edges) {
        if (e.locked) { e.biome = 'choir'; continue; }
        const a = nodes[e.a], b = nodes[e.b];
        let biome = biomeAt(W, (a.x + b.x) / 2, (a.y + b.y) / 2);
        if (biome === 'choir') biome = 'wastes';
        e.biome = biome;
    }
    // danger grows with distance from home
    const maxD = Math.max(...nodes.map((n) => dist(n, nodes[0])));
    for (const e of W.edges) {
        const a = nodes[e.a], b = nodes[e.b];
        const m = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
        e.danger = e.biome === 'choir' ? 1 : Math.min(0.95, 0.1 + 0.85 * dist(m, nodes[0]) / maxD);
    }
    nameNodes(W, rng);
    pickChapters(W, rng);
    return W;
}

function nameNodes(W, rng) {
    const used = new Set();
    let h = 0;
    for (const n of W.nodes) {
        if (n.kind === 'choir') { n.name = CHOIR_NAME; continue; }
        if (n.kind === 'haven') { n.name = n.start ? HAVEN_NAMES[0] : n.last ? 'Wick End' : HAVEN_NAMES[1 + (h++ % 4)]; continue; }
        const list = NAMES[n.biome] || NAMES.wastes;
        let name = rng.pick(list);
        for (let t = 0; t < 20 && used.has(name); t++) name = rng.pick(list);
        if (used.has(name)) name = rng.pick(NAMES.wastes) + ' ' + (used.size + 1);
        used.add(name);
        n.name = name;
    }
}

/** Places for the six chapters, by the rules in story.js. */
function pickChapters(W, rng) {
    const start = 0;
    const { D } = distances(W, start);
    const towns = W.nodes.filter((n) => n.kind === 'town');
    const used = new Set();
    const take = (list) => { const n = list.find((x) => !used.has(x.id)); if (n) used.add(n.id); return n; };
    const byDist = [...towns].sort((a, b) => D[a.id] - D[b.id]);
    W.chapters = [];
    for (const ch of CHAPTERS) {
        let from = start, to = null;
        if (ch.pick.to === 'near') to = take(byDist);
        else if (ch.pick.to === 'coast') to = take(byDist.filter((n) => n.biome === 'coast' && D[n.id] > 0)) || take(byDist.slice(2));
        else if (ch.pick.to === 'far') to = take(byDist.slice(Math.floor(byDist.length * 0.5)).filter((n) => !n.city)) || take(byDist.slice(3));
        else if (ch.pick.to === 'farHaven') {
            const hv = W.nodes.filter((n) => n.kind === 'haven' && !n.start && !n.last).sort((a, b) => D[b.id] - D[a.id]);
            to = hv[0] || W.nodes.find((n) => n.last);
        } else if (ch.pick.to === 'ward') {
            const lab = take(byDist.filter((n) => n.biome === 'desert').reverse()) || take([...byDist].reverse());
            lab.lab = true;
            from = lab.id;
            to = take(byDist.filter((n) => n.city)) || take(byDist);
            to.ward = true;
        } else if (ch.pick.to === 'choir') { from = -1; to = W.nodes.find((n) => n.kind === 'choir'); }
        W.chapters.push({ from, to: to ? to.id : -1 });
    }
}

/** The proof: every rule a playable world must keep. Returns a list of problems (empty = fine). */
export function checkWorld(W) {
    const bad = [];
    const n = W.nodes.length;
    const all = distances(W, 0, () => true).D;
    if (all.some((d) => !Number.isFinite(d))) bad.push('not connected');
    const open = distances(W, 0).D;
    W.nodes.forEach((nd, i) => { if (nd.kind !== 'choir' && !Number.isFinite(open[i])) bad.push(`${nd.name} unreachable before the end`); });
    const havens = W.nodes.filter((x) => x.kind === 'haven');
    for (const nd of W.nodes) {
        if (nd.kind === 'choir') continue;
        const near = Math.min(...havens.map((h) => distances(W, h.id).D[nd.id]));
        if (near > WORLD.havenReach) bad.push(`${nd.name} is ${near} m from any haven`);
    }
    for (const e of W.edges) {
        if (e.biome !== 'choir' && (e.len < WORLD.legMin || e.len > WORLD.legMax)) bad.push(`edge ${e.id} length ${e.len}`);
    }
    const choir = W.nodes.find((x) => x.kind === 'choir');
    if (W.adj[choir.id].length !== 1 || !W.nodes[W.edges[W.adj[choir.id][0]].a === choir.id ? W.edges[W.adj[choir.id][0]].b : W.edges[W.adj[choir.id][0]].a].last) bad.push('the Choir is not reached only from the last haven');
    W.chapters.forEach((c, i) => {
        if (c.to < 0) bad.push(`chapter ${i + 1} has no destination`);
        if (i < 5 && c.from === c.to) bad.push(`chapter ${i + 1} goes nowhere`);
    });
    const tos = W.chapters.slice(0, 5).map((c) => c.to);
    if (new Set(tos).size !== tos.length) bad.push('two chapters share a destination');
    if (n !== new Set(W.nodes.map((x) => x.name)).size) bad.push('two places share a name');
    return bad;
}

/** A playable world for this seed: the first of seed, seed+1, ... that passes checkWorld. */
export function makeWorld(seed) {
    for (let t = 0; t < 80; t++) {
        const W = build(mix(seed, t));
        if (W && checkWorld(W).length === 0) { W.tries = t + 1; W.base = seed; return W; }
    }
    throw new Error('no playable world for seed ' + seed);
}

/** Every world piece the sim needs again after a load is rebuilt from the seed. */
export function worldPublic(W) {
    return W;
}

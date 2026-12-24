// People: where they walk, what they say, hearts, gifts, dating and the scene player. Pure.
import { SEASON_DAYS } from '../config.js';
import { ITEMS } from './data.js';
import { SPOTS, route, solid, cottages, ground } from './world.js';
import { emit, take, give, absDay, hearts } from './game.js';
import { present } from './day.js';
import { PEOPLE, ROMANCE } from './story/cast.js';
import { SCENES, festScene } from './story/scenes.js';

// ------------------------------------------------------------------ hearts
/** How far a friendship can go right now. */
export function cap(G, w) { if (!ROMANCE.includes(w)) return 1000; if (G.married === w) return 1000; return G.partner === w ? 1000 : 600; }
export function addPts(G, w, n, quiet) {
    const p = G.people[w], h = hearts(p);
    p.pts = Math.max(0, n > 0 ? Math.max(p.pts, Math.min(cap(G, w), p.pts + n)) : p.pts + n);
    if (hearts(p) > h) emit(G, 'heart', { who: w, n: hearts(p) });
    else if (!quiet && n > 0) emit(G, 'warm', { who: w, n });
}
/** The scene waiting for you with someone, or null. */
export function waiting(G, w) {
    const p = G.people[w]; if (!p.met) return 'meet_' + w;
    for (const h of [2, 4, 8, 10]) if (p.pts >= h * 100 && !p.seen[h] && SCENES[`${w}_${h}`] && (h < 8 || !ROMANCE.includes(w) || G.partner === w) && (h < 10 || !ROMANCE.includes(w))) return `${w}_${h}`;
    return null;
}
/** What would move things along, for the People page. */
export function nextStep(G, w) {
    const p = G.people[w]; if (!p.met) return 'You haven’t met yet.';
    if (waiting(G, w)) return 'Has something to tell you.';
    if (!ROMANCE.includes(w)) return p.pts >= 1000 ? 'Family.' : 'A good friend to have.';
    if (G.married === w) return 'Your home.';
    if (G.partner === w) {
        if (G.weddingDay) return 'Your wedding is coming up!';
        if (p.pts < 1000) return 'You’re together.';
        const need = ['hearth', 'fountain'].filter((k) => !G.built[k]);
        return need.length ? 'Ready for more, once there is a Bigger Home and a Heart Fountain.' : 'Craft a Twinring and ask the question.';
    }
    if (p.pts >= 600) return G.partner ? 'A dear friend.' : 'Give a Starbloom Bouquet to ask them out.';
    return p.pts >= 300 ? 'Always glad to see you.' : 'Getting to know you.';
}

export function talk(G, w) {
    const p = G.people[w], c = PEOPLE[w]; p.wait = 1.5; p.route = null; faceTo(p, G.player);
    const s = waiting(G, w);
    if (s) { if (!p.met) { p.met = true; if (w === 'pip') G.stats.pip = 1; } p.talked = 1; startScene(G, s); return; }
    const first = !p.talked; p.talked = 1;
    if (first) addPts(G, w, 12, true);
    const say = c.say, pool = [];
    if (G.married === w) pool.push(...say.married);
    else if (G.partner === w) pool.push(...say.dating, ...say.dating, ...say.warm);
    else { pool.push(...(p.pts >= 300 ? say.warm : say.any)); if (p.pts >= 300) pool.push(...say.any.slice(0, 2)); }
    if (say.season?.[G.season]) pool.push(say.season[G.season]);
    if (G.weather !== 'clear' && say.rain) pool.push(say.rain);
    let line = pool[G.rng.int(0, pool.length - 1)]; if (line === p.last && pool.length > 1) line = pool[(pool.indexOf(line) + 1) % pool.length];
    p.last = line;
    startScene(G, { id: 'say', who: w, lines: [line], bg: null });
}

export function gift(G, w, item) {
    const p = G.people[w], c = PEOPLE[w], it = ITEMS[item];
    if (!p.met) return 'Say hello first.';
    if (!(G.inv[item] > 0)) return 'You don’t have one.';
    const say = (lines) => startScene(G, { id: 'say', who: w, lines, bg: null });
    if (item === 'bouquet' && ROMANCE.includes(w)) {
        if (G.partner === w) { take(G, item); addPts(G, w, 40); say([c.gift.love]); return null; }
        if (G.partner) return `You’re with ${PEOPLE[G.partner].name}.`;
        if (p.pts < 600) { say([c.gift.notyet]); return null; }
        take(G, item); startScene(G, `${w}_6`); return null;
    }
    if (item === 'twinring') {
        if (G.partner !== w || G.married) { return G.married ? 'You’re married already.' : 'That is for someone you’re dating.'; }
        if (p.pts < 1000) { say([c.gift.soon]); return null; }
        if (!G.built.hearth || !G.built.fountain) return 'Build a Bigger Home and the Heart Fountain first.';
        if (G.weddingDay) return 'The wedding is already planned!';
        take(G, item); startScene(G, `${w}_10`); return null;
    }
    if (p.gifted) return 'One gift a day. They’re still smiling about the last one.';
    if (it.kind === 'seed' || it.kind === 'place') return 'Not much of a present.';
    take(G, item); p.gifted = 1; p.talked = 1;
    const tag = (l) => l.includes(item) || l.includes('*' + it.kind);
    const r = tag(c.loves) ? 'love' : c.hates.includes(item) ? 'meh' : tag(c.likes) ? 'like' : 'ok';
    addPts(G, w, { love: 60, like: 32, ok: 14, meh: -5 }[r]); emit(G, 'gift', { who: w, r }); (p.tastes = p.tastes || {})[item] = r;
    say([c.gift[r]]); return null;
}
export function part(G, w) {
    if (G.partner !== w || G.married) return 'Not that.';
    G.partner = null; G.weddingDay = 0; G.people[w].pts = 450; G.people[w].seen[6] = 0;
    startScene(G, { id: 'say', who: w, bg: null, lines: [PEOPLE[w].gift.part] }); return null;
}

// ------------------------------------------------------------------ scenes. A scene is a list of lines, choices and effects.
export function queueScene(G, id) { if (SCENES[id] || id.startsWith('fest_')) if (!G.queue.includes(id)) G.queue.push(id); }
export function startScene(G, s) {
    if (typeof s === 'string') {
        const id = s, d = id.startsWith('fest_') ? festScene(G, id, ROMANCE.filter((w) => present(G, w) && G.people[w].met)) : SCENES[id];
        s = { id, who: d.who || null, bg: d.bg || null, lines: d.lines };
        const m = /^(\w+)_(\d+)$/.exec(id); if (m && G.people[m[1]]) G.people[m[1]].seen[m[2]] = 1;
    }
    G.player.route = null; G.player.target = null; G.fish = null;
    G.scene = { ...s, i: -1, sub: null, cg: null };
    advance(G); emit(G, 'scene', { id: s.id, who: s.who });
}
export function sceneLine(G) { const s = G.scene; if (!s) return null; return s.sub ? s.sub[s.j] : s.lines[s.i]; }
function advance(G) {
    const s = G.scene;
    for (;;) {
        if (s.sub) { if (++s.j >= s.sub.length) s.sub = null; else if (run(G, s.sub[s.j])) return; else continue; }
        if (!s.sub) { if (++s.i >= s.lines.length) { G.scene = null; emit(G, 'sceneEnd', { id: s.id }); return; } if (run(G, s.lines[s.i])) return; }
    }
}
/** Effects run and pass; lines and choices stop. */
function run(G, l) {
    if (typeof l === 'string' || l.c) return true;
    const s = G.scene;
    if (l.bg) { s.bg = l.bg; s.cg = null; }
    if (l.cg) s.cg = l.cg;
    if (l.who) s.who = l.who;
    if (l.pts) addPts(G, l.to || s.who, l.pts);
    if (l.give) for (const k in l.give) if (l.give[k]) give(G, k, l.give[k]);
    if (l.meet) { G.people[l.meet].met = true; }
    if (l.op === 'date') { G.partner = s.who; G.people[s.who].pts = Math.max(G.people[s.who].pts, 620); emit(G, 'date', { who: s.who }); }
    if (l.op === 'engaged') { let d = absDay(G) + 2; if (((d - 1) % SEASON_DAYS) + 1 === SEASON_DAYS) d++; G.weddingDay = d; emit(G, 'engaged', { who: s.who }); }
    if (l.op === 'wed') { G.married = s.who; G.weddingDay = 0; G.people[s.who].pts = 1000; emit(G, 'wed', { who: s.who }); }
    if (l.op === 'charter') { G.flags.charter = absDay(G); emit(G, 'charter', {}); }
    return false;
}
export function sceneNext(G) { if (!G.scene || sceneLine(G)?.c) return; advance(G); }
export function sceneChoose(G, k) {
    const l = sceneLine(G); if (!l?.c?.[k]) return;
    const [, pts, ...lines] = l.c[k], s = G.scene;
    if (pts && s.who) addPts(G, s.who, pts);
    s.sub = lines; s.j = -1; if (!lines.length) s.sub = null;
    advance(G);
}

// ------------------------------------------------------------------ walking about
const faceTo = (p, o) => { const dx = o.x - p.x, dy = o.y - p.y; p.dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'e' : 'w') : dy > 0 ? 's' : 'n'; };
export function spotFor(G, w) {
    const h = G.t / 60, c = PEOPLE[w]; if (G.married === w) return h < 10 || h >= 20 ? 'home' : h < 13 ? 'farm' : c.day[1][1];
    let s = c.day[0][1]; for (const [from, sp] of c.day) if (h >= from) s = sp;
    if (G.weather !== 'clear' && c.wet) s = c.wet;
    return Array.isArray(s) ? s[absDay(G) % s.length] : s;
}
const OFF = [[0, 0], [1, 0], [-1, 0], [0, 1], [1, 1], [-1, 1], [2, 0], [0, 2]];
function goal(G, w, n) { const [x, y] = SPOTS[spotFor(G, w)]; for (let k = 0; k < 8; k++) { const o = OFF[(n + k) % 8]; if (!solid(G, x + o[0], y + o[1]) && !G.murk[(y + o[1]) * 80 + x + o[0]]) return [x + o[0], y + o[1]]; } return [41, 21]; }
export function placePeople(G) { Object.keys(PEOPLE).forEach((w, n) => { const [x, y] = goal(G, w, n); Object.assign(G.people[w], { x: x + 0.5, y: y + 0.5, route: null, dir: 's' }); }); }
export function stepPeople(G, dt) {
    Object.keys(PEOPLE).forEach((w, n) => { if (present(G, w)) walk(G, G.people[w], dt, 2.3, () => goal(G, w, n)); });
    const want = Math.min(6, cottages(G) + (G.pop > 12 ? 1 : 0));
    while (G.folk.length < want) G.folk.push({ x: 41.5, y: 21.5, dir: 's', look: (G.folk.length + 1 + G.look) % 4, route: null, wait: G.folk.length * 2, hue: G.folk.length });
    const keys = ['plaza', 'bench', 'stall', 'farm', 'lake', 'galley', 'barn', 'well', 'board'];
    G.folk.forEach((f) => walk(G, f, dt, 1.7, () => { const s = SPOTS[keys[G.rng.int(0, keys.length - 1)]], a = s[0] + G.rng.int(-1, 1), b = s[1] + G.rng.int(-1, 1); return solid(G, a, b) ? s : [a, b]; }, true));
}
function walk(G, p, dt, speed, where, idle) {
    p.moving = false;
    if (p.wait > 0) { p.wait -= dt; return; }
    if (p.route?.length) {
        const i = p.route[0], tx = (i % 80) + 0.5, ty = ((i / 80) | 0) + 0.5, dx = tx - p.x, dy = ty - p.y, d = Math.hypot(dx, dy), v = speed * dt;
        if (solid(G, tx | 0, ty | 0)) { p.route = null; return; }
        if (Math.hypot(G.player.x - p.x, G.player.y - p.y) < 0.8 && (G.player.x - p.x) * dx + (G.player.y - p.y) * dy > 0) { p.shy = (p.shy || 0) + dt; if (p.shy < 1.2) return; } else p.shy = 0;
        if (d <= v) { p.x = tx; p.y = ty; p.route.shift(); } else { p.x += dx / d * v; p.y += dy / d * v; }
        if (d > 0.01) p.dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'e' : 'w') : dy > 0 ? 's' : 'n';
        p.moving = true; if (!p.route.length) { p.route = null; p.wait = idle ? 3 + G.rng() * 8 : 1; if (!idle) p.dir = 's'; } return;
    }
    const [x, y] = where();
    if (Math.floor(p.x) === x && Math.floor(p.y) === y) { p.wait = 2; return; }
    p.route = route(G, Math.floor(p.x), Math.floor(p.y), x, y);
    if (!p.route) { if (idle) p.wait = 4; else { p.x = x + 0.5; p.y = y + 0.5; p.wait = 5; } }
}
export { ground };

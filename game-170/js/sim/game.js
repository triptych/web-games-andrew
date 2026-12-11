// The Trapped Apprentice: the simulation. Pure: no DOM, no Math.random, no clock. Turn-based: every thing the
// player can do is a command passed to act(G, cmd), which validates it, changes G and pushes G.events. The view,
// the UI, the bot and the tests all go through act().
//
// Modes: 'scene' (a visual-novel scene is running), 'tower' (choosing a contraption or a floor), 'puzzle',
// 'night' (choosing whom to spend the evening with), 'gift' (offering a treasure), 'end'.

import { NIGHT_EVERY, SCENE_AFF, GIFT_LOVED, GIFT_LIKED } from '../config.js';
import { makeRng, hashSeed } from '../rng.js';
import { KINDS } from './kinds/index.js';
import { LEVELS } from './data/levels.js';
import { PUZZLES, PUZZLE, FLOORS, ITEMS, TREASURES } from './data/world.js';
import { CAST, GUARDIANS } from './data/cast.js';
import { SCENES, CHATS, GIFTS, DREAMS } from './data/story.js';
import { beginScene, runTo, advance, choose, newStage } from './scene.js';

export const SAVE_V = 1;

export function newGame(seed = 1, name = 'Rowan') {
    const G = {
        v: SAVE_V, seed, name, rngState: 0,
        mode: 'scene', floor: 10, floors: [10], visited: [10],
        solved: [], items: [], treasures: [], given: [], freed: [], romance: [], flags: [],
        aff: Object.fromEntries(GUARDIANS.map((g) => [g, 0])),
        seenScenes: [], seenCg: [], chat: Object.fromEntries(GUARDIANS.map((g) => [g, 0])),
        day: 1, sinceNight: 0, nightDue: false, giftTo: null,
        queue: [], scene: null, stage: newStage(), pz: null, won: false, over: false,
        stats: { moves: 0, hints: 0, resets: 0, caught: 0, replays: 0 },
        events: [],
    };
    G.rng = makeRng(hashSeed(seed));
    play(G, ['prologue', 'floor:10']);
    return G;
}

export const abilities = (G) => G.freed.map((g) => CAST[g].power);
export const needsOf = (id) => LEVELS[id].needs || [];

// ------------------------------------------------------------------ what is open

/** Why a contraption can't be started yet, or null if it can. */
export function blocked(G, id) {
    const p = PUZZLE[id];
    if (!G.floors.includes(p.floor)) return { why: 'floor' };
    for (const a of p.after || []) if (!G.solved.includes(a)) return { why: 'after', id: a };
    const ab = abilities(G);
    for (const n of needsOf(id)) if (!ab.includes(n)) return { why: 'power', power: n };
    for (const it of p.items || []) if (!G.items.includes(it)) return { why: 'item', item: it };
    if (p.final && G.freed.length < GUARDIANS.length) return { why: 'guardians' };
    return null;
}

export const isOpen = (G, id) => !blocked(G, id);
export const floorPuzzles = (n) => PUZZLES.filter((p) => p.floor === n);

// ------------------------------------------------------------------ scenes

/** The lines of a scene. Most are written in data/story.js; puzzle, floor, chat and gift scenes are built here. */
export function linesOf(G, id) {
    if (SCENES[id]) return SCENES[id];
    const [k, a, b] = id.split(':');
    if (k === 'pz') {
        const p = PUZZLE[a];
        if (b === 'in') return [`n: ${p.intro}`];
        const out = [`n: ${p.outro}`];
        for (const g of p.gives || []) {
            const t = ITEMS[g] || TREASURES[g];
            out.push(`n: Found: ${t.name}. ${t.text}`);
        }
        if (p.stair) out.push(`n: The stairs down to ${FLOORS[p.floor - 1].name} are open.`);
        return out;
    }
    if (k === 'floor') {
        const f = FLOORS[a];
        return [`@bg ${f.bg}`, `@music ${+a >= 8 ? 'tower' : +a >= 4 ? 'deep' : 'depths'}`, `n: Floor ${a}: ${f.name}.`, `n: ${f.text}`, ...(SCENES[`floorx:${a}`] || [])];
    }
    if (k === 'chat') { const pool = CHATS[a]; return pool[+b % pool.length]; }
    if (k === 'gift') return GIFTS(a, b, CAST[a].loves.includes(b) ? GIFT_LOVED : GIFT_LIKED);
    if (k === 'dream') return DREAMS[+a % DREAMS.length];
    throw new Error(`no scene ${id}`);
}

function play(G, ids) {
    G.queue.push(...ids);
    if (!G.scene) nextScene(G);
}

function nextScene(G) {
    while (G.queue.length) {
        const id = G.queue.shift();
        if (!G.seenScenes.includes(id)) G.seenScenes.push(id);
        G.mode = 'scene';
        if (beginScene(G, id, linesOf(G, id))) return;
        G.events.push({ type: 'sceneEnd', id });
    }
    G.scene = null;
    afterScenes(G);
}

/** Where the game goes when the scene queue runs dry. */
function afterScenes(G) {
    if (G.won) { G.mode = 'end'; G.over = true; G.events.push({ type: 'over' }); return; }
    if (G.giftPending) { G.giftPending = false; G.mode = 'gift'; return; }
    if (G.morning) { G.morning = false; morning(G); }
    if (G.nightDue) { night(G); return; }
    G.mode = G.pz ? 'puzzle' : 'tower';
    if (G.pz?.won) { G.pz = null; G.mode = 'tower'; }
}

function night(G) {
    G.nightDue = false;
    G.events.push({ type: 'night', day: G.day });
    if (!G.freed.length) {                    // nobody to talk to yet: you dream
        G.morning = true;
        play(G, [`dream:${G.day - 1}`]);
        return;
    }
    G.mode = 'night';
}

function morning(G) {
    G.day++;
    G.events.push({ type: 'morning', day: G.day });
}

/** The scene a visit to guardian g plays tonight: her next story scene if she is ready for it, or a chat. */
export function visitScene(G, g) {
    for (let k = 1; k <= 3; k++) {
        const id = `night:${g}:${k}`;
        if (G.seenScenes.includes(id)) continue;
        return G.aff[g] >= SCENE_AFF[k - 1] ? id : `chat:${g}:${G.chat[g]}`;
    }
    return `chat:${g}:${G.chat[g]}`;
}

// ------------------------------------------------------------------ puzzles

function startPuzzle(G, id, replay) {
    const def = LEVELS[id];
    G.pz = { id, kind: def.kind, st: KINDS[def.kind].init(def), moves: [], won: false, replay };
    G.mode = 'puzzle';
    G.events.push({ type: 'enter', id, replay });
    if (!replay) play(G, [`pz:${id}:in`]);
}

/** Rebuild the board from its definition and the moves so far (undo and reset use this). */
function rebuild(G) {
    const P = G.pz, def = LEVELS[P.id], K = KINDS[def.kind], ab = abilities(G);
    P.st = K.init(def);
    for (const c of P.moves) K.apply(P.st, c, ab);
}

function solvedPuzzle(G) {
    const P = G.pz, p = PUZZLE[P.id];
    P.won = true;
    G.events.push({ type: 'solved', id: P.id, replay: P.replay, moves: P.moves.length });
    if (P.replay || G.solved.includes(P.id)) { G.stats.replays++; G.mode = 'tower'; G.pz = null; return; }
    G.solved.push(P.id);
    const scenes = [`pz:${P.id}:out`];
    for (const g of p.gives || []) {
        if (ITEMS[g]) G.items.push(g); else G.treasures.push(g);
        G.events.push({ type: 'found', id: g });
    }
    if (p.stair && !G.floors.includes(p.floor - 1)) { G.floors.push(p.floor - 1); G.events.push({ type: 'stairs', floor: p.floor - 1 }); }
    if (p.seal) {
        G.freed.push(p.seal);
        G.events.push({ type: 'freed', who: p.seal, power: CAST[p.seal].power });
        scenes.push(`free:${p.seal}`, `mem:${p.seal}`);
    }
    if (P.id === 'p10e') scenes.push('letter');
    if (p.final) { G.won = true; scenes.push('ending'); }
    else if (++G.sinceNight >= NIGHT_EVERY || p.seal) { G.sinceNight = 0; G.nightDue = true; }
    play(G, scenes);
}

// ------------------------------------------------------------------ commands

/** Apply one command. Returns true if it did anything. */
export function act(G, cmd) {
    if (G.over) return false;
    const r = act1(G, cmd);
    if (r) G.rngState = G.rng.state();
    return r;
}

function act1(G, cmd) {
    switch (G.mode) {
        case 'scene': {
            const lines = linesOf(G, G.scene.id);
            let more;
            if (cmd.t === 'next') more = advance(G, lines);
            else if (cmd.t === 'choose') more = choose(G, lines, cmd.i);
            else return false;
            if (more === null) return false;
            if (!more) { G.events.push({ type: 'sceneEnd', id: G.scene.id }); G.scene = null; nextScene(G); }
            return true;
        }
        case 'tower':
            if (cmd.t === 'enter') {
                if (G.solved.includes(cmd.id) || PUZZLE[cmd.id]?.floor !== G.floor || blocked(G, cmd.id)) return false;
                startPuzzle(G, cmd.id, false);
                return true;
            }
            if (cmd.t === 'replay') {
                if (!G.solved.includes(cmd.id)) return false;
                startPuzzle(G, cmd.id, true);
                return true;
            }
            if (cmd.t === 'floor') {
                if (!G.floors.includes(cmd.n) || cmd.n === G.floor) return false;
                G.floor = cmd.n;
                G.events.push({ type: 'floor', n: cmd.n });
                if (!G.visited.includes(cmd.n)) { G.visited.push(cmd.n); play(G, [`floor:${cmd.n}`]); }
                else G.stage.bg = FLOORS[cmd.n].bg;
                return true;
            }
            return false;
        case 'puzzle': {
            const P = G.pz, K = KINDS[P.kind];
            if (cmd.t === 'p') {
                const ev = K.apply(P.st, cmd.c, abilities(G));
                if (!ev) { G.events.push({ type: 'bump' }); return false; }
                G.stats.moves++;
                for (const e of ev) G.events.push({ ...e, type: 'pz-' + e.type });
                if (ev.some((e) => e.type === 'caught')) { G.stats.caught++; P.moves = []; }
                else P.moves.push(cmd.c);
                if (K.won(P.st)) solvedPuzzle(G);
                return true;
            }
            if (cmd.t === 'undo') {
                if (!P.moves.length) return false;
                P.moves.pop(); rebuild(G);
                G.events.push({ type: 'undo' });
                return true;
            }
            if (cmd.t === 'reset') {
                if (!P.moves.length) return false;
                P.moves = []; rebuild(G);
                G.stats.resets++;
                G.events.push({ type: 'reset' });
                return true;
            }
            if (cmd.t === 'hint') {
                const sol = K.solve(P.st, abilities(G));
                if (!sol || !sol.length) return false;
                G.stats.hints++;
                G.events.push({ type: 'hint', c: sol[0], left: sol.length });
                return true;
            }
            if (cmd.t === 'leave') {
                G.events.push({ type: 'leave', id: P.id });
                G.pz = null; G.mode = 'tower';
                return true;
            }
            return false;
        }
        case 'night':
            if (cmd.t === 'visit' && G.freed.includes(cmd.g)) {
                const id = visitScene(G, cmd.g);
                if (id.startsWith('chat:')) G.chat[cmd.g]++;
                G.giftTo = cmd.g;
                G.giftPending = G.treasures.length > 0;
                G.morning = true;
                G.events.push({ type: 'visit', who: cmd.g });
                play(G, [id]);
                return true;
            }
            if (cmd.t === 'sleep') { G.morning = true; play(G, ['sleep']); return true; }
            return false;
        case 'gift':
            if (cmd.t !== 'gift') return false;
            if (cmd.item == null) { G.giftTo = null; G.morning = true; afterScenes(G); return true; }
            if (!G.treasures.includes(cmd.item)) return false;
            G.treasures.splice(G.treasures.indexOf(cmd.item), 1);
            G.given.push({ to: G.giftTo, item: cmd.item });
            G.events.push({ type: 'gift', who: G.giftTo, item: cmd.item, loved: CAST[G.giftTo].loves.includes(cmd.item) });
            G.morning = true;
            play(G, [`gift:${G.giftTo}:${cmd.item}`]);
            G.giftTo = null;
            return true;
        default:
            return false;
    }
}

// ------------------------------------------------------------------ saving

export function serialize(G) {
    const { rng, events, ...rest } = G;
    return JSON.parse(JSON.stringify({ ...rest, rngState: rng.state() }));
}

export function deserialize(d) {
    if (!d || d.v !== SAVE_V) throw new Error('unknown save version');
    const G = { ...JSON.parse(JSON.stringify(d)), events: [] };
    G.rng = makeRng(0);
    G.rng.setState(d.rngState);
    // the scene runner keeps only a script position; rebuild the line it is showing
    if (G.scene) { G.scene.pc = G.scene.cur?.pc ?? G.scene.pc; runTo(G, linesOf(G, G.scene.id)); }
    return G;
}

export { PUZZLES, PUZZLE, FLOORS, ITEMS, TREASURES, CAST, GUARDIANS };

// EBBTIDE — the simulation. Pure: no DOM, no renderer, no Math.random, no clock.
//
// Everything the player does is a command to act(G, cmd); the bot and the tests send the same commands.
// G.mode says what the game is waiting for:
//   scene    a line of dialogue or a choice              { t: 'next' } | { t: 'choose', i }
//   map      standing on a node of the road              { t: 'travel', to }
//   battle   a party member's turn                       { t: 'battle', kind, ... } (see battle.js)
//   victory  the after-battle summary                    { t: 'next' }
//   defeat   the party fell                              { t: 'retry' } | { t: 'retreat' }
//   ebb      the curse takes one thing                   { t: 'release', id }
//   camp     a rest with the party                       { t: 'camp', act: 'talk'|'gift'|'kind'|'leave', who, item, spell }
//   village  a place to restore                          { t: 'village', act: 'restore'|'leave', id }
//   end      the story is over
// Work still to do after the current mode finishes waits in G.flow, a queue of plain steps.

import { makeRng } from '../rng.js';
import { START, BATTLE } from '../config.js';
import { SPELLBOOK, RELIC_ORDER, SKILLS, RELICS, MEMORIES } from './data/skills.js';
import { CHAPTERS, NODES, NODE, VILLAGES, CAMP, EBB_THRESHOLDS } from './data/world.js';
import { ENCOUNTERS, FOES } from './data/enemies.js';
import { COMPANIONS, COMPANION_ORDER, CORWEN, KINDNESS, CHATS, TRINKETS, BOND_HEARTS, heartsFor, corwenStats } from './data/party.js';
import { SCENES, BOND_SCENES, ENDINGS, EPILOGUES, SPEAKERS } from './data/scenes.js';
import { startBattle, battleCommand, endBattle, partyStats } from './battle.js';
import { release, releasable, canRelease, nextEbb, setLevel, addBond, clampCorwen } from './curse.js';

export const SAVE_VERSION = 1;

export function newGame(seed = 1) {
    const G = {
        v: SAVE_VERSION, seed, rng: makeRng(hashSeed(seed)),
        mode: 'idle', ch: 0, node: 'p_throne', lastCamp: null,
        level: CHAPTERS[0].start, ebbs: 0,
        held: [...SPELLBOOK, ...RELIC_ORDER], released: [], given: {},
        joined: [], party: { corwen: { hp: 1, mp: 1 } }, bond: {}, bondSeen: {}, chatN: {}, kind: {},
        items: { ...START }, trinkets: {}, gratitude: 0, gratitudeTotal: 0,
        villages: {}, visited: {}, cleared: {}, seen: {}, campMoments: {},
        known: {}, tried: {}, flags: {}, resolve: {},
        scene: null, battle: null, victory: null, ebb: null, camp: null, village: null, ending: null,
        flow: [], music: 'title', bg: 'citadel', chShown: -1, chDone: {},
        stats: { battles: 0, restored: 0, retries: 0, turns: 0 },
        events: [],
    };
    for (const id of COMPANION_ORDER) { G.bond[id] = 0; G.bondSeen[id] = 0; G.chatN[id] = 0; }
    healAll(G);
    arrive(G, 'p_throne');
    pump(G);
    return G;
}

function hashSeed(seed) {
    let h = (seed | 0) ^ 0x9e3779b9;
    h = Math.imul(h ^ (h >>> 16), 0x85ebca6b);
    h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
    return (h ^ (h >>> 16)) >>> 0;
}

// ------------------------------------------------------------------ helpers
export function healAll(G) {
    const s = corwenStats(G.level);
    G.party.corwen = { hp: s.maxHp, mp: s.maxMp };
    for (const id of G.joined) {
        const st = partyStats(G, id);
        G.party[id] = { hp: st.maxHp, mp: st.maxMp };
    }
}

function joinCompanion(G, who) {
    if (G.joined.includes(who)) return;
    G.joined.push(who);
    const st = partyStats(G, who);
    G.party[who] = { hp: st.maxHp, mp: st.maxMp };
    G.events.push({ type: 'join', who });
}

function giveTrinket(G, id, n = 1) {
    G.trinkets[id] = (G.trinkets[id] || 0) + n;
    G.events.push({ type: 'trinket', id });
}

/** Parse "Name: text" (or "Name (aside): text") into [speaker, text]; anything else is narration. */
function speakerLine(str) {
    const m = /^([A-Z][a-z]+)(?: \([^)]*\))?: (.*)$/.exec(str);
    if (m) {
        const id = Object.keys(SPEAKERS).find((k) => SPEAKERS[k].name === m[1] || COMPANIONS[k]?.short === m[1] || (k === 'corwen' && m[1] === 'Corwen'));
        if (id) return [id, m[2]];
    }
    return ['narrator', str];
}

// ------------------------------------------------------------------ scenes
// A frame: { src: 'scene'|'bond'|'ending'|'lines', key, n, path: [stepIndex, optIndex, ...], lines (src lines), i }

function sceneBase(f) {
    if (f.src === 'scene') return SCENES[f.key];
    if (f.src === 'bond') return BOND_SCENES[f.key][f.n];
    if (f.src === 'ending') return ENDINGS[f.key];
    return f.lines;
}
function frameLines(f) {
    let arr = sceneBase(f);
    for (let k = 0; k < f.path.length; k += 2) arr = arr[f.path[k]].choice[f.path[k + 1]].lines;
    return arr;
}

function playScene(G, src, key, extra = {}) {
    G.scene = { frames: [{ src, key, path: [], i: 0, ...extra }], bg: G.bg, cg: null, id: key };
    G.mode = 'scene';
    G.events.push({ type: 'scene', src, key });
    settle(G);
}
function playLines(G, lines, opts = {}) {
    if (!lines.length) return;
    G.scene = { frames: [{ src: 'lines', key: opts.key || 'lines', lines, path: [], i: 0 }], bg: opts.bg || G.bg, cg: null, id: opts.key || 'lines' };
    G.mode = 'scene';
    G.events.push({ type: 'scene', src: 'lines', key: opts.key || 'lines' });
    settle(G);
}

/** Run directives until a line or a choice is showing, or the scene ends. */
function settle(G) {
    const S = G.scene;
    let guard = 0;
    while (S.frames.length && guard++ < 1000) {
        const f = S.frames[S.frames.length - 1];
        const lines = frameLines(f);
        if (f.i >= lines.length) { S.frames.pop(); continue; }
        const st = lines[f.i];
        if (Array.isArray(st) || st.choice) return;
        // a directive
        if (st.bg) { G.bg = st.bg; S.bg = st.bg; G.events.push({ type: 'bg', key: st.bg }); }
        if (st.music) { G.music = st.music; G.events.push({ type: 'music', key: st.music }); }
        if (st.voice) S.voice = st.voice;
        if (st.cg) { S.cg = st.cg; G.events.push({ type: 'cg', key: st.cg }); }
        if (st.join) joinCompanion(G, st.join);
        if (st.give) giveTrinket(G, st.give);
        if (st.flag) G.flags[st.flag] = true;
        f.i++;
    }
    // finished
    G.scene = null;
    G.mode = 'idle';
    G.events.push({ type: 'sceneEnd' });
}

/** What the UI shows: { who, text, voice } or { choice: [labels] }, or null. */
export function sceneView(G) {
    const S = G.scene;
    if (!S || !S.frames.length) return null;
    const f = S.frames[S.frames.length - 1];
    const st = frameLines(f)[f.i];
    if (!st) return null;
    if (st.choice) return { choice: st.choice.map((c) => c.label), bg: S.bg, cg: S.cg };
    return { who: st[0], text: st[1], voice: S.voice || null, bg: S.bg, cg: S.cg };
}

function sceneNext(G) {
    const S = G.scene;
    const f = S.frames[S.frames.length - 1];
    const st = frameLines(f)[f.i];
    if (!st || st.choice) return 'choose';
    S.voice = null;
    f.i++;
    settle(G);
    return null;
}
function sceneChoose(G, i) {
    const S = G.scene;
    const f = S.frames[S.frames.length - 1];
    const st = frameLines(f)[f.i];
    if (!st || !st.choice || !st.choice[i]) return 'no choice';
    const opt = st.choice[i];
    for (const [who, n] of Object.entries(opt.bond || {})) addBond(G, who, n);
    G.events.push({ type: 'chose', i, label: opt.label });
    const at = f.i;
    f.i++;
    S.frames.push({ src: f.src, key: f.key, n: f.n, lines: f.lines, path: [...f.path, at, i], i: 0 });
    settle(G);
    return null;
}

// ------------------------------------------------------------------ the flow queue
/** Run queued steps while nothing is waiting on the player. */
function pump(G) {
    let guard = 0;
    while (G.mode === 'idle' && guard++ < 200) {
        const step = G.flow.shift();
        if (!step) { G.mode = 'map'; G.events.push({ type: 'map', node: G.node }); return; }
        runStep(G, step);
    }
}

function runStep(G, s) {
    switch (s.t) {
        case 'scene':
            if (s.once && G.seen[s.key]) return;
            G.seen[s.key] = true;
            playScene(G, 'scene', s.key);
            return;
        case 'battle': {
            G.mode = 'battle';
            startBattle(G, s.enc, s.node);
            afterBattleStep(G);
            return;
        }
        case 'join': joinCompanion(G, s.who); return;
        case 'done': G.cleared[s.node] = true; return;
        case 'ebbs': {
            const t = nextEbb(G);
            if (t === null || !releasable(G).length) return;
            G.ebbs++;
            G.ebb = { threshold: t, n: G.ebbs };
            G.mode = 'ebb';
            G.music = 'ebb';
            G.events.push({ type: 'ebb', threshold: t, level: G.level });
            G.flow.unshift({ t: 'ebbs' });          // another may be due
            return;
        }
        case 'camp': openCamp(G, s.node); return;
        case 'village': openVillage(G, s.node); return;
        case 'chapterEnd': chapterEnd(G, s.node); return;
        case 'finale': finale(G); return;
        case 'ending': ending(G); return;
        case 'lines': playLines(G, s.lines, { key: s.key }); return;
        case 'music': G.music = s.key; G.events.push({ type: 'music', key: s.key }); return;
        case 'end': G.mode = 'end'; G.events.push({ type: 'end', partner: G.ending?.partner }); return;
        default: return;
    }
}

function afterBattleStep(G) {
    if (G.battle?.result) onBattleOver(G);
}

// ------------------------------------------------------------------ the road
export function canTravel(G, to) {
    const here = NODE[G.node], n = NODE[to];
    if (!n || !here.links.includes(to)) return false;
    if (n.ch < G.ch) return false;                      // no going back over a finished chapter
    if (n.ch > G.ch) return false;                      // the next chapter opens when this one ends
    return true;
}

function arrive(G, id) {
    const n = NODE[id];
    const first = !G.visited[id];
    G.visited[id] = true;
    G.node = id;
    G.events.push({ type: 'arrive', node: id, first });
    if (n.ch !== G.chShown) { G.chShown = n.ch; G.events.push({ type: 'chapter', ch: n.ch }); G.music = CHAPTERS[n.ch].music; G.events.push({ type: 'music', key: G.music }); }
    const F = [];
    if (n.scene && !G.seen[n.scene]) F.push({ t: 'scene', key: n.scene, once: true });
    if ((n.type === 'battle' || n.type === 'boss') && !G.cleared[id]) {
        F.push({ t: 'battle', enc: n.enc, node: id });
    } else if (n.type === 'camp') {
        F.push({ t: 'camp', node: id });
        if (n.end && !G.cleared[id]) { F.push({ t: 'done', node: id }, { t: 'ebbs' }, { t: 'chapterEnd', node: id }); }
    } else if (n.type === 'village') {
        if (n.join) F.push({ t: 'join', who: n.join });
        F.push({ t: 'village', node: id });
    }
    G.flow.push(...F);
}

/** The flow after a won battle: the after-scene, a join, the drain's Ebbs, the chapter's end. */
function victoryFlow(G, nodeId) {
    const n = NODE[nodeId];
    const F = [];
    if (n.after) F.push({ t: 'scene', key: n.after, once: true });
    if (n.join) F.push({ t: 'join', who: n.join });
    F.push({ t: 'done', node: nodeId });
    if (n.final) { F.push({ t: 'finale' }); G.flow.unshift(...F); return; }
    F.push({ t: 'ebbs' });
    if (n.end) F.push({ t: 'chapterEnd', node: nodeId });
    G.flow.unshift(...F);
}

function chapterEnd(G, nodeId) {
    if (G.chDone?.[G.ch]) return;
    G.chDone = G.chDone || {};
    G.chDone[G.ch] = true;
    const C = CHAPTERS[G.ch];
    setLevel(G, C.floor);
    G.events.push({ type: 'chapterEnd', ch: G.ch });
    G.ch = Math.min(CHAPTERS.length - 1, G.ch + 1);
    // the curse catches up: any Ebbs it owes are paid before the next road opens
    G.flow.unshift({ t: 'ebbs' });
}

// ------------------------------------------------------------------ battle results
function onBattleOver(G) {
    const B = G.battle;
    endBattle(G);
    if (B.result === 'win') {
        const foes = B.units.filter((u) => u.side === 'foe');
        const grat = foes.reduce((a, u) => a + (FOES[u.key].grat || 0), 0);
        G.gratitude += grat;
        G.gratitudeTotal += grat;
        G.stats.battles++;
        G.stats.restored += foes.length;
        for (const id of G.joined) if (G.party[id].hp <= 0) G.party[id].hp = 1;
        if (G.party.corwen.hp <= 0) G.party.corwen.hp = 1;
        const from = G.level;
        const C = CHAPTERS[G.ch];
        const n = NODE[B.node];
        if (!n.final) setLevel(G, Math.max(C.floor, G.level - C.drain - (n.type === 'boss' ? 1 : 0)));
        G.victory = { node: B.node, grat, from, to: G.level, restored: foes.map((u) => ({ key: u.key, name: FOES[u.key].name, text: FOES[u.key].restored })), boss: B.boss };
        G.mode = 'victory';
        G.events.push({ type: 'victoryScreen', grat, from, to: G.level });
        victoryFlow(G, B.node);
    } else {
        G.mode = 'defeat';
        G.resolve[B.node] = (G.resolve[B.node] || 0) + 1;
        G.events.push({ type: 'defeatScreen', resolve: G.resolve[B.node] });
    }
}

// ------------------------------------------------------------------ camp
function openCamp(G, nodeId) {
    healAll(G);
    G.lastCamp = nodeId;
    if (G.campMoments[nodeId] === undefined) G.campMoments[nodeId] = G.joined.length ? CAMP.moments : 0;
    G.camp = { node: nodeId };
    G.mode = 'camp';
    G.music = 'camp';
    G.events.push({ type: 'camp', node: nodeId, moments: G.campMoments[nodeId] });
}

/** What can be done for `who` at this camp right now. */
export function campOptions(G, who) {
    const out = { talk: false, heart: false, gifts: [], kindness: [] };
    if (!G.joined.includes(who) || !G.camp) return out;
    const left = G.campMoments[G.camp.node] > 0;
    out.heart = G.bondSeen[who] < heartsFor(G.bond[who]) && G.bondSeen[who] < 5;
    out.talk = left;
    out.gifts = left ? Object.keys(G.trinkets).filter((t) => G.trinkets[t] > 0) : [];
    out.kindness = left ? Object.keys(KINDNESS[who]).filter((sp) => G.held.includes(sp) && !G.kind[who + ':' + sp]) : [];
    out.lostKindness = Object.keys(KINDNESS[who]).filter((sp) => !G.held.includes(sp) && !G.kind[who + ':' + sp]);
    return out;
}

function campAct(G, cmd) {
    const node = G.camp.node;
    if (cmd.act === 'leave') {
        G.camp = null;
        G.mode = 'idle';
        G.music = CHAPTERS[G.ch].music;
        G.events.push({ type: 'music', key: G.music });
        return null;
    }
    const who = cmd.who;
    if (!G.joined.includes(who)) return 'not here';
    const O = campOptions(G, who);
    const C = COMPANIONS[who];
    // A heart scene costs nothing and is always available once earned.
    if (cmd.act === 'talk' && O.heart) {
        const n = G.bondSeen[who];
        G.bondSeen[who]++;
        G.events.push({ type: 'heartScene', who, n: n + 1 });
        G.flow.unshift({ t: 'camp', node, resume: true });
        playScene(G, 'bond', who, { n });
        return null;
    }
    if (G.campMoments[node] <= 0) return 'no moments left';
    let lines = [];
    if (cmd.act === 'talk') {
        const chats = CHATS[who];
        const line = chats[Math.min(G.chatN[who], chats.length - 1)];
        G.chatN[who]++;
        addBond(G, who, CAMP.talk);
        lines = [speakerLine(line)];
    } else if (cmd.act === 'gift') {
        if (!(G.trinkets[cmd.item] > 0)) return 'no such gift';
        G.trinkets[cmd.item]--;
        const like = C.likes.loved.includes(cmd.item) ? 'loved' : C.likes.liked.includes(cmd.item) ? 'liked' : 'other';
        addBond(G, who, CAMP.gift[like]);
        G.events.push({ type: 'gift', who, item: cmd.item, like });
        const name = TRINKETS[cmd.item].name;
        const react = {
            loved: { pell: `Pell: A ${name}? For me? ...I'm keeping this forever. Don't look at me.`, marisol: `Marisol: Oh, you sneak. You've been paying attention. I'll keep it by the window.`, ilo: `Ilo: Corwen. This is — thank you. I'll put it where the morning light comes in.`, kestrel: `Kestrel: ...You remembered. No one remembers anything about me. Thank you.` },
            liked: { pell: `Pell: Hey, that's actually great. Thanks!`, marisol: `Marisol: Well now. That's thoughtful, love.`, ilo: `Ilo: How kind. Truly.`, kestrel: `Kestrel: Huh. That's... nice. Thanks.` },
            other: { pell: `Pell: Oh. Thanks. I'll... find a use for it.`, marisol: `Marisol: It's the thought, as they say. The thought is very strange, but it's yours.`, ilo: `Ilo: Every gift is a small prayer. This is a very small prayer. Thank you.`, kestrel: `Kestrel: What do I do with this? ...I'll keep it anyway.` },
        }[like][who];
        lines = [['narrator', `You give ${C.short} the ${name}.`], speakerLine(react)];
    } else if (cmd.act === 'kind') {
        if (!O.kindness.includes(cmd.spell)) return 'not possible';
        G.kind[who + ':' + cmd.spell] = true;
        addBond(G, who, CAMP.kindness);
        G.events.push({ type: 'kindness', who, spell: cmd.spell, kind: SKILLS[cmd.spell].kind });
        const [a, b] = KINDNESS[who][cmd.spell];
        lines = [['narrator', a], speakerLine(b)];
    } else return 'unknown';
    G.campMoments[node]--;
    G.flow.unshift({ t: 'camp', node, resume: true });
    playLines(G, lines, { key: 'camp-' + cmd.act });
    return null;
}

// ------------------------------------------------------------------ villages
function openVillage(G, nodeId) {
    healAll(G);
    G.village = { node: nodeId, id: NODE[nodeId].village };
    G.mode = 'village';
    G.events.push({ type: 'village', node: nodeId });
}

export function villageOptions(G) {
    if (!G.village) return [];
    const V = VILLAGES[G.village.id];
    const done = G.villages[G.village.id] || {};
    return V.restores.map((r) => ({ ...r, done: !!done[r.id], affordable: G.gratitude >= r.cost }));
}

function villageAct(G, cmd) {
    if (cmd.act === 'leave') { G.village = null; G.mode = 'idle'; return null; }
    if (cmd.act !== 'restore') return 'unknown';
    const vid = G.village.id;
    const r = VILLAGES[vid].restores.find((x) => x.id === cmd.id);
    if (!r) return 'no such place';
    G.villages[vid] = G.villages[vid] || {};
    if (G.villages[vid][r.id]) return 'already restored';
    if (G.gratitude < r.cost) return 'not enough gratitude';
    G.gratitude -= r.cost;
    G.villages[vid][r.id] = true;
    const rw = r.reward || {};
    if (rw.tonic) G.items.tonic += rw.tonic;
    if (rw.salts) G.items.salts += rw.salts;
    if (rw.trinket) giveTrinket(G, rw.trinket);
    for (const [who, n] of Object.entries(rw.bond || {})) if (G.joined.includes(who)) addBond(G, who, n);
    G.events.push({ type: 'restore', village: vid, id: r.id });
    G.flow.unshift({ t: 'village', node: G.village.node });
    playLines(G, [['narrator', r.text]], { key: 'restore' });
    return null;
}

// ------------------------------------------------------------------ the ending
export function partnerOf(G) {
    const cands = ['marisol', 'ilo', 'kestrel'].filter((w) => G.joined.includes(w));
    let best = cands[0] || 'marisol', bb = -1;
    for (const w of cands) if (G.bond[w] > bb) { bb = G.bond[w]; best = w; }
    return best;
}

function finale(G) {
    // The Last Ebb: whatever is still held goes now, each remembered once.
    const left = G.held.slice();
    for (const id of left) release(G, id, 'last');
    setLevel(G, 0);
    G.events.push({ type: 'lastEbb', count: left.length });
    G.ending = { partner: partnerOf(G), lastHeld: left };
    G.flow.unshift({ t: 'scene', key: 'finale', once: true }, { t: 'ending' });
}

function ending(G) {
    const p = G.ending.partner;
    G.flow.unshift({ t: 'music', key: 'ending' });
    const ep = [...COMPANION_ORDER.filter((w) => G.joined.includes(w)).map((w) => ['narrator', EPILOGUES[w]]), ['narrator', EPILOGUES.corwen]];
    G.flow.push({ t: 'lines', lines: ep, key: 'epilogue' }, { t: 'end' });
    playScene(G, 'ending', p);
}

// ------------------------------------------------------------------ commands
/** Apply one command. Returns null if it was applied, or a reason string (and nothing changes). */
export function act(G, cmd) {
    if (!cmd || G.mode === 'end') return 'no';
    let err = null;
    switch (G.mode) {
        case 'scene':
            if (cmd.t === 'next') err = sceneNext(G);
            else if (cmd.t === 'choose') err = sceneChoose(G, cmd.i);
            else err = 'in a scene';
            break;
        case 'map':
            if (cmd.t === 'reopen') {
                const here = NODE[G.node];
                if (here.type !== 'camp' && here.type !== 'village') return 'nothing here';
                G.mode = 'idle';
                G.flow.push({ t: here.type, node: G.node });
                break;
            }
            if (cmd.t !== 'travel') return 'on the map';
            if (!canTravel(G, cmd.to)) return 'cannot go there';
            G.events.push({ type: 'travel', from: G.node, to: cmd.to });
            G.mode = 'idle';
            arrive(G, cmd.to);
            break;
        case 'battle':
            if (cmd.t !== 'battle') return 'in battle';
            err = battleCommand(G, cmd);
            if (!err) { G.stats.turns++; afterBattleStep(G); }
            break;
        case 'victory':
            if (cmd.t !== 'next') return 'victory';
            G.battle = null; G.victory = null; G.mode = 'idle';
            break;
        case 'defeat':
            if (cmd.t === 'retry') {
                // a retry starts fresh: everyone standing at full health, Resolve one step higher
                const B = G.battle;
                healAll(G);
                G.stats.retries++;
                G.mode = 'battle';
                startBattle(G, B.enc, B.node);
                afterBattleStep(G);
            } else if (cmd.t === 'retreat') {
                if (!G.lastCamp || NODE[G.lastCamp].ch !== G.ch) return 'nowhere to retreat';
                G.battle = null; G.flow = []; G.node = G.lastCamp;
                G.events.push({ type: 'retreat', node: G.lastCamp });
                G.mode = 'idle';
                G.flow.push({ t: 'camp', node: G.lastCamp });
            } else return 'defeated';
            break;
        case 'ebb':
            if (cmd.t !== 'release') return 'the curse is waiting';
            if (!canRelease(G, cmd.id)) return 'cannot release that';
            release(G, cmd.id, 'ebb');
            G.ebb = null;
            G.mode = 'idle';
            G.music = CHAPTERS[G.ch].music;
            G.events.push({ type: 'music', key: G.music });
            break;
        case 'camp':
            if (cmd.t !== 'camp') return 'at camp';
            err = campAct(G, cmd);
            break;
        case 'village':
            if (cmd.t !== 'village') return 'in a village';
            err = villageAct(G, cmd);
            break;
        default:
            return 'waiting';
    }
    if (err) return err;
    if (G.mode === 'idle') pump(G);
    return null;
}

/** Commands that are legal right now (for the bot, the tests and the UI's hints). Battle commands excluded. */
export function legalTravel(G) {
    return G.mode === 'map' ? NODE[G.node].links.filter((to) => canTravel(G, to)) : [];
}

// ------------------------------------------------------------------ save
export function serialize(G) {
    const { rng, events, ...rest } = G;
    return JSON.parse(JSON.stringify({ ...rest, rngState: rng.state() }));
}

export function deserialize(d) {
    if (!d || d.v !== SAVE_VERSION) throw new Error('unknown save version');
    const { rngState, ...rest } = d;
    const G = { ...JSON.parse(JSON.stringify(rest)), rng: makeRng(0), events: [] };
    G.rng.setState(rngState);
    return G;
}

export { CHAPTERS, NODES, NODE, EBB_THRESHOLDS, MEMORIES };

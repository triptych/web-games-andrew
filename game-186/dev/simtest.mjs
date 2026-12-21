// Headless tests of the story: node game-186/dev/simtest.mjs
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { newGame, act, nextStep, suggest, serialize, deserialize, resolve } from '../js/sim/game.js';
import { W, options, val, visible, exitsOf } from '../js/sim/core.js';
import { parse, intentOf, INTENTS, FALLBACK } from '../js/sim/lex.js';
import { playthrough } from '../js/sim/bot.js';
import { MAX_SCORE } from '../js/config.js';

let bad = 0, n = 0;
const ok = (c, m) => { n++; if (!c) { bad++; console.log('  FAIL', m); } };
const section = (s) => console.log(s);
const text = (G) => G.events.filter((e) => e.type === 'say').map((e) => e.text).join('\n');
const fresh = (until, pick) => playthrough({ until, pick }).G;

section('sim is pure');
const dir = new URL('../js/sim/', import.meta.url).pathname;
const walk = (d) => readdirSync(d).flatMap((f) => (statSync(d + f).isDirectory() ? walk(d + f + '/') : [d + f]));
for (const f of walk(dir)) {
    const s = readFileSync(f, 'utf8');
    for (const re of [/Math\.random/, /Date\.now|new Date|performance\./, /document\.[a-z]/, /window\.[a-z]/, /localStorage/, /from '.*view/, /setTimeout|requestAnimationFrame/]) ok(!re.test(s), `${f.replace(dir, '')} uses ${re}`);
}

section('the registry holds together');
for (const [id, node] of Object.entries(W.nodes)) if (Array.isArray(node.opts)) for (const o of node.opts) ok(o[1] === null || W.nodes[o[1]], `node ${id} leads to missing ${o[1]}`);
for (const [id, t] of Object.entries(W.things)) {
    for (const at of [].concat(t.at ?? [])) ok(at === 'inv' || W.rooms[at], `thing ${id} is in missing room ${at}`);
    for (const i of Object.keys(t.enchant ?? {})) ok(INTENTS[i], `thing ${id}: no intention ${i}`);
    if (t.enchant) ok(t.nature, `thing ${id} can be enchanted but has no nature to hint with`);
}
for (const r of Object.values(W.rooms)) ok(r.pic, `room ${r.id} has no picture`);
for (const [i, [label, syn]] of Object.entries(INTENTS)) for (const w of [label, ...syn.split(', ')]) ok(intentOf(w), `intent word ${w}`);

section('the story can be finished on its own hints');
{
    const r = playthrough();
    ok(!r.stuck, `stuck at: ${r.stuck}`); ok(r.G.over, 'finished'); ok(r.G.deaths === 0, `died ${r.G.deaths} times`);
    ok(r.G.ch === 18, 'chapter 18'); console.log(`  ${r.log.length} commands, ${r.G.score} points, ${text(r.G).split(/\s+/).length} words`);
    for (let c = 0; c < 4; c++) { const q = playthrough({ pick: (G, o) => (c === 3 ? o.length - 1 : c % o.length) }); if (c < 3) ok(q.G.over || q.G.deaths, `answers ${c}: ${q.stuck}`); }
}
section('every point can be had, and no more than that');
{
    let dinner = 0;
    const best = { aber: 1, w1: 1 };
    let G = newGame(), guard = 0;
    while (!G.over && guard++ < 900) {
        if (G.mode?.type === 'talk') act(G, String((best[G.mode.id] ?? 0) + 1));
        else if (G.room === 'lot' && !G.f.abernathy) act(G, 'talk to mrs abernathy');
        else if (G.room === 'kitchen' && G.ch === 1 && !dinner) { dinner = 1; act(G, 'eat takeout'); }
        else act(G, nextStep(G)[1]);
    }
    ok(G.score === MAX_SCORE, `best game scores ${G.score}, MAX_SCORE is ${MAX_SCORE}`);
}

section('it can be played by tapping alone');
{
    // rebuild every hinted command from what suggest() offers, and nothing else
    const tap = (G, cmd) => {
        const s = suggest(G), out = [];
        if (s.opts) return [cmd];
        const p = parse(cmd), name = (id) => s.things.find((t) => t.id === id)?.name;
        if (s.acts.includes(cmd) || s.more.includes(cmd)) return [cmd];
        if (s.acts.includes(p.verb) && !p.a) return [p.verb];
        const A = resolve(G, p.a, p.verb);
        if (p.verb === 'enchant') { out.push(`enchant ${name(A)}`); out.push(String(G.intents.indexOf(intentOf(p.b)) + 1)); return out; }
        const isGo = ['go', 'row', 'fly', 'climb'].includes(p.verb);
        if (isGo) { const G2 = deserialize(serialize(G)); act(G2, cmd); for (const [, c] of s.exits) { const G3 = deserialize(serialize(G)); act(G3, c); if (G3.room === G2.room && G3.ch === G2.ch && JSON.stringify(G3.f) === JSON.stringify(G2.f) && G3.mode?.type === G2.mode?.type) return [c]; } }
        if (!A) return null;
        const B = p.b && resolve(G, p.b);
        if (B) return [`use ${name(A)} on ${name(B)}`];
        const v = { x: 'examine', read: 'examine', take: 'take', talk: 'talk to' }[p.verb] ?? 'use';
        return [`${v} ${name(A)}`];
    };
    const G = newGame(); let guard = 0, fail = null;
    while (!G.over && guard++ < 900 && !fail) {
        const cmd = G.mode?.type === 'talk' ? '1' : nextStep(G)[1], taps = tap(G, cmd);
        if (!taps || taps.some((t) => /undefined/.test(t))) { fail = `${G.room}: no chips for "${cmd}"`; break; }
        const at = JSON.stringify([G.room, G.mode, G.f, G.at, G.timer, G.said, G.energy]);
        for (const t of taps) act(G, t);
        if (JSON.stringify([G.room, G.mode, G.f, G.at, G.timer, G.said, G.energy]) === at) fail = `${G.room}: "${taps.join(' / ')}" does nothing for "${cmd}"`;
        if (G.mode?.type === 'dead') fail = `${G.room}: "${taps.join(' / ')}" kills you`;
    }
    ok(!fail && G.over, `tapping: ${fail ?? guard}`);
}

section('being caught puts you back, and the clock is fair');
for (const [name, until, cmds] of [
    ['sensible', (G) => G.mode?.id === 'c1b', ['2']],
    ['davis', (G) => G.timer?.id === 'door', Array(8).fill('wait')],
    ['suv', (G) => G.timer?.id === 'suv', Array(8).fill('wait')],
    ['elijah', (G) => G.timer?.id === 'fight', Array(8).fill('wait')],
    ['pond lights', (G) => G.timer?.id === 'pond', ['go trees']],
    ['junction', (G) => G.room === 'junction', ['drive']],
    ['raid', (G) => G.timer?.id === 'raid', Array(9).fill('wait')],
    ['coin too soon', (G) => G.room === 'station', ['throw coin']],
    ['mark too soon', (G) => G.timer?.id === 'count', ['use disc']],
    ['mark too late', (G) => G.timer?.id === 'count', Array(6).fill('wait')],
    ['boats', (G) => G.timer?.id === 'boats', Array(10).fill('wait')],
    ['maintenance', (G) => G.timer?.id === 'maint', Array(31).fill('wait')],
]) {
    const G = fresh(until, (g) => (g.mode.id === 'c1' && name === 'sensible' ? 1 : 0));
    const score = JSON.parse(G.cp).score, turns = G.turns;
    for (const c of cmds) if (G.mode?.type !== 'dead') act(G, c);
    ok(G.mode?.type === 'dead' && G.deaths === 1, `${name}: not caught`);
    ok(suggest(G).opts?.length === 1, `${name}: a way back is offered`);
    act(G, ''); ok(G.mode?.type !== 'dead' && G.score === score && G.room, `${name}: rewinds`);
    const r = playthrough({ G }); ok(r.G.over, `${name}: finishes after rewinding (${r.stuck})`); void turns;
}
{
    const G = fresh((g) => g.timer?.id === 'voss'); const t = G.timer.n;
    for (const c of ['look', 'x voss', 'inventory', 'hint', 'score', 'text willow', 'flibber', 'go moon']) act(G, c);
    ok(G.timer.n === t, 'looking, thinking and typing nonsense are free under a clock');
}

section('enchanting is about what a thing is for');
{
    const G = fresh((g) => g.room === 'workshop' && g.f.sophia);
    const e = G.energy; act(G, 'enchant quartz with force'); ok(!G.f.e_quartz && G.energy === e - 1, 'a wrong intention costs 1 and does nothing');
    act(G, 'enchant quartz'); ok(G.mode?.type === 'intent', 'asks for an intention'); act(G, 'put it in tune'); ok(G.f.e_quartz, 'understands a synonym');
    G.energy = 0; act(G, 'enchant obsidian with concealment'); ok(!G.f.e_token, 'nothing left, nothing done'); act(G, 'focus'); ok(G.energy > 0, 'the thread gives some back');
    act(G, 'enchant sophia'); ok(G.mode === null && /not for enchanting/.test(text(G)), 'people are not for enchanting');
    const H = fresh((g) => g.ch === 18 && g.f.voss18); act(H, 'enchant smartphone with passage'); ok(!H.f.layers, 'the four layers have an order');
}

section('saves');
{
    const G = fresh((g) => g.ch === 11 && g.room === 'dock'), H = deserialize(JSON.parse(JSON.stringify(serialize(G))));
    const a = playthrough({ G }), b = playthrough({ G: H }); ok(a.G.over && b.G.over && a.G.score === b.G.score, 'a saved game ends the same way');
    for (const junk of [null, {}, { v: 9 }, { v: 1, room: 'nowhere' }]) { let t = 0; try { deserialize(junk); } catch { t = 1; } ok(t, 'refuses ' + JSON.stringify(junk)); }
}

section('nonsense and random play never crash or lock the story');
{
    let s = +(process.env.SEED ?? 7); const rnd = () => ((s = Math.imul(s ^ (s >>> 15), 1 | s) + 0x6d2b79f5 | 0) >>> 0) / 4294967296, pick = (l) => l[Math.floor(rnd() * l.length)];
    const verbs = ['examine', 'take', 'use', 'talk to', 'enchant', 'open', 'hit', 'give', 'eat', 'read', 'push', 'climb', 'search', 'drop', 'enter'];
    let ended = 0, runs = 0;
    for (let run = 0; run < +(process.env.RUNS ?? 120); run++) {
        const stop = Math.floor(rnd() * 270); let k = 0;
        const G = fresh(() => k++ >= stop, (g, o) => Math.floor(rnd() * o.length));
        for (let i = 0; i < 40 && !G.over; i++) {
            const S = suggest(G); let c;
            if (S.opts) c = pick(S.opts)[1]; else { const r = rnd(), t = S.things.length ? pick(S.things).name : 'nothing', u = S.things.length ? pick(S.things).name : 'nothing'; c = r < 0.45 ? `${pick(verbs)} ${t}` : r < 0.6 ? `use ${t} on ${u}` : r < 0.8 && S.exits.length ? pick(S.exits)[1] : r < 0.95 ? pick([...S.acts, 'focus', 'sleep', 'rest', 'wait', 'jump', 'text willow']) : pick(['', 'xyzzy', '99', 'the', 'enchant', 'use', 'go', '????', 'take phone with watch with ring']); }
            try { act(G, c); } catch (e) { ok(false, `"${c}" in ${G.room} (ch ${G.ch}): ${e.message}`); break; }
        }
        runs++; const r = playthrough({ G, max: 900 }); if (r.G.over) ended++; else ok(false, `run ${run}: locked in ${r.G.room} ch ${r.G.ch}: ${r.stuck} energy ${r.G.energy} timer ${JSON.stringify(r.G.timer)}`);
        if (/undefined|NaN|\[object/.test(text(r.G))) ok(false, `run ${run}: junk in the text: ${text(r.G).match(/.{30}(undefined|NaN|\[object).{30}/)?.[0]}`);
        ok(r.G.score <= MAX_SCORE, `run ${run}: score ${r.G.score}`);
    }
    console.log(`  ${ended} of ${runs} random games could still be finished`);
}
section('every room and thing describes itself');
{
    const seen = new Set();
    playthrough({ onStep(G) { for (const id of visible(G)) { seen.add(id); const H = deserialize(serialize(G)); if (H.mode) continue; act(H, `examine ${W.things[id].names[0]}`); ok(!/no quarrel|don’t see/.test(text(H)) && text(H).length > 3, `examine ${id} in ${G.room}: ${text(H)}`); } for (const [d, e] of Object.entries(exitsOf(G))) ok(e[1], `exit ${d} of ${G.room}`); } });
    const never = Object.keys(W.things).filter((id) => !seen.has(id)); if (never.length) console.log('  never seen on the straight road:', never.join(' '));
}
void options; void val; void FALLBACK;
console.log(bad ? `${bad} of ${n} checks FAILED` : `all ${n} checks pass`);
process.exit(bad ? 1 : 0);

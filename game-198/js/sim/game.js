// Night School for Magic: the rules. Pure and turn-based: act(G, cmd) resolves one command, step(G, dt) only runs the
// clock of a mini-game in progress. The UI, the bot and the tests all play through these two.
//
// A week: a Monday class (story, a seat, a practical), three evenings, a Friday study date, a Sunday reckoning.
// After eight of them, the exam: a theory paper, four practicals, a mark; then the roof, a partner and a job.

import { WEEKS, SKILLS, SKILL, CLASS_SUBJECT, START, ENERGY_MAX, WAGE, RENT, OVERTIME, COST, REST, SUNDAY_REST, GAIN, SEAT_HELP,
    TIRED, DRILLED, taper, BOND, PARTNER_BOND, BOON_BOND, GUILD_BOND, EXAM, AUTO_SCORE, levelFor } from '../config.js';
import { makeRng } from '../rng.js';
import { beginScene, advance, choose } from './scene.js';
import { bumpBond, bumpSkill, clamp } from './rules.js';
import { startMg, mgAct, mgStep } from './minigames.js';
import { GIRLS, CAST, GIFTS } from './data/cast.js';
import { WEEKS_STORY, THEORY } from './data/weeks.js';
import { DATES } from './data/dates.js';
import { CHATS } from './data/chats.js';
import { ENDINGS_STORY } from './data/endings.js';

export const STORY = { ...WEEKS_STORY, ...DATES, ...CHATS, ...ENDINGS_STORY };
const zero = (keys, v = 0) => Object.fromEntries(keys.map((k) => [k, v]));

export function newGame(seed = 1, name = 'Robin') {
    const G = {
        v: 1, seed, rng: makeRng(seed), name,
        week: 0, phase: 'story', evening: 0,
        coins: START.coins, energy: START.energy,
        skill: zero(SKILLS, START.skill), bond: zero(GIRLS),
        dates: zero(GIRLS), hangs: zero(GIRLS), seats: zero(GIRLS),
        seat: null, hung: [], gave: [], bag: {}, known: Object.fromEntries(GIRLS.map((g) => [g, {}])),
        flags: {}, after: null, scene: null, task: null, mg: null, result: null, report: null,
        exam: null, resit: false, grade: null, partner: null, ending: null, over: false,
        assist: 0,                  // 0 as they come, 1 gentle, 2 read as a story
        count: {}, events: [],
    };
    play(G, 'prologue', 'week');
    return G;
}

// ------------------------------------------------------------------ moving between scenes and phases
const linesOf = (id) => STORY[id].lines;

function play(G, id, after) {
    G.phase = 'story'; G.after = after;
    if (!beginScene(G, { id, title: STORY[id].title, kind: id.split(':')[0] }, linesOf(id))) endScene(G);
}
function endScene(G) {
    const id = G.scene?.id;
    G.scene = null;
    G.events.push({ type: 'sceneEnd', id });
    const a = G.after; G.after = null;
    go(G, a);
}
function phase(G, p) { G.phase = p; G.events.push({ type: 'phase', phase: p }); }

function go(G, where) {
    switch (where) {
        case 'week':
            G.week++; G.evening = 0; G.seat = null; G.hung = []; G.gave = [];
            G.events.push({ type: 'week', week: G.week });
            play(G, G.resit ? 'resit' : `wk${G.week}`, G.resit ? 'evening' : 'seat');
            break;
        case 'seat': phase(G, 'seat'); break;
        case 'class': task(G, 'class', CLASS_SUBJECT[G.week - 1], G.seat); break;
        case 'evening': phase(G, 'evening'); break;
        case 'nextevening': G.evening++; phase(G, G.evening >= 3 ? 'date' : 'evening'); break;
        case 'tutor': task(G, 'date', CAST[G.task.who].skill, G.task.who); break;
        case 'sunday': sunday(G); break;
        case 'aftersunday': if (G.week >= WEEKS) play(G, 'exam', 'theory'); else go(G, 'week'); break;
        case 'theory': startExam(G); break;
        case 'paper': task(G, 'paper', SKILLS[G.exam.paper], null); break;
        case 'marks': mark(G); break;
        case 'aftermarks':
            if (G.grade !== 'fail') play(G, `result-${G.grade}`, 'saved');
            else if (!G.resit) { G.resit = true; play(G, 'fail', 'week'); }
            else { G.partner = 'held'; play(G, 'confess:held', 'end:held'); }
            break;
        case 'saved': play(G, 'saved', 'roof'); break;
        case 'roof': play(G, 'roof', 'choose'); break;
        case 'choose': phase(G, 'choose'); break;
        case 'job': phase(G, 'job'); break;
        case 'end:held': finishGame(G, 'held'); break;
        default: throw new Error('nowhere to go: ' + where);
    }
}

// ------------------------------------------------------------------ practice: every mini-game is a task with a reason
function task(G, kind, skill, who) {
    const level = kind === 'paper' ? EXAM.level : levelFor(Math.min(WEEKS, G.week));
    G.task = { kind, skill, who, level, boon: kind === 'paper' && G.bond[SKILL[skill].girl] >= BOON_BOND, tired: kind === 'study' && G.energy < COST.study };
    if (kind === 'study') G.energy = Math.max(0, G.energy - COST.study);
    G.mg = null; G.result = null;
    phase(G, 'task');
}

/** What a performance of p (0..1) is worth in this task. */
export function gainFor(G, t, p) {
    let g = t.kind === 'date' ? GAIN.date(p, G.bond[t.who]) : GAIN[t.kind](p);
    if (t.kind === 'class' && t.who && CAST[t.who].skill === t.skill) g += SEAT_HELP;
    if (t.tired) g *= TIRED;
    if (G.resit) g *= DRILLED;
    return Math.round(g * taper(G.skill[t.skill]) * 10) / 10;
}

function settle(G, score) {
    const t = G.task;
    G.count['mg_' + t.skill] = (G.count['mg_' + t.skill] || 0) + 1;
    if (t.kind === 'paper') {
        const m = clamp(G.skill[t.skill] * EXAM.skillPart + score * 100 * EXAM.playPart + (t.boon ? EXAM.boon : 0), 0, 100);
        G.exam.marks[t.skill] = Math.round(m);
        G.result = { score, mark: Math.round(m) };
    } else {
        const gain = gainFor(G, t, score);
        bumpSkill(G, t.skill, gain);
        G.result = { score, gain };
    }
    G.events.push({ type: 'taskdone', kind: t.kind, score });
}

function leaveTask(G) {
    const t = G.task;
    G.mg = null; G.result = null;
    if (t.kind === 'class') { G.task = null; go(G, 'evening'); }
    else if (t.kind === 'study') { G.task = null; go(G, 'nextevening'); }
    else if (t.kind === 'date') { G.task = null; go(G, 'sunday'); }
    else {
        G.exam.paper++;
        G.task = null;
        if (G.exam.paper < SKILLS.length) go(G, 'paper'); else play(G, 'examend', 'marks');
    }
}

// ------------------------------------------------------------------ Sunday
function sunday(G) {
    const rent = RENT[G.week - 1], before = G.coins;
    G.coins += WAGE;
    const short = Math.max(0, rent - G.coins);
    G.coins = Math.max(0, G.coins - rent);
    G.energy = clamp(G.energy + (short ? 0 : SUNDAY_REST), 0, ENERGY_MAX);
    G.report = { week: G.week, before, wage: WAGE, rent, short, after: G.coins };
    G.events.push({ type: 'sunday', short });
    phase(G, 'sunday');
}

// ------------------------------------------------------------------ the exam
function startExam(G) {
    const pool = THEORY.map((_, i) => i), qs = [];
    while (qs.length < 5) qs.push(pool.splice(G.rng.int(0, pool.length - 1), 1)[0]);
    G.exam = { q: 0, right: 0, paper: 0, marks: {}, last: null, qs: qs.sort((a, b) => a - b).map((i) => ({ i, order: shuffle(G.rng, [0, 1, 2]) })) };
    phase(G, 'theory');
}
function shuffle(rng, a) { for (let i = a.length - 1; i > 0; i--) { const j = rng.int(0, i); [a[i], a[j]] = [a[j], a[i]]; } return a; }

export function gradeOf(total) { return total >= EXAM.distinction ? 'distinction' : total >= EXAM.merit ? 'merit' : total >= EXAM.pass ? 'pass' : 'fail'; }

function mark(G) {
    const X = G.exam, papers = SKILLS.reduce((s, k) => s + X.marks[k], 0) / SKILLS.length;
    X.theory = (X.right / X.qs.length) * EXAM.theory;
    X.total = Math.round(papers * EXAM.papers + X.theory);
    G.grade = gradeOf(X.total);
    G.events.push({ type: 'graded', grade: G.grade, total: X.total });
    phase(G, 'marks');
}

export const canChoose = (G, who) => who === 'friends' || G.bond[who] >= PARTNER_BOND;
export const canFound = (G) => (G.grade === 'merit' || G.grade === 'distinction') && GIRLS.every((g) => G.bond[g] >= GUILD_BOND);

function finishGame(G, job) {
    G.ending = { partner: G.partner, job, grade: G.grade, total: G.exam.total };
    G.over = true;
    phase(G, 'end');
    G.events.push({ type: 'over', ending: G.ending });
}

/** Which album entries an ending counts for. */
export function albumIds(e) { return e.job === 'guild' ? [e.partner, 'guild'] : [e.partner]; }

// ------------------------------------------------------------------ evenings, dates and presents
export const dateId = (G, who) => (G.dates[who] < 4 ? `date:${who}:${G.dates[who] + 1}` : `date:${who}:again`);
const cycle = (n, len) => (n % len) + 1;

export function giftTaste(who, id) { return CAST[who].loved.includes(id) ? 'loved' : CAST[who].liked.includes(id) ? 'liked' : 'kind'; }

function give(G, who, id) {
    if (!GIRLS.includes(who) || !(G.bag[id] > 0) || G.gave.includes(who)) return false;
    G.bag[id]--;
    G.gave.push(who);
    const taste = giftTaste(who, id);
    G.known[who][id] = taste;
    bumpBond(G, who, taste === 'loved' ? BOND.loved : taste === 'liked' ? BOND.liked : 1);
    G.count.gifts = (G.count.gifts || 0) + 1;
    G.events.push({ type: 'gift', who, id, taste });
    return true;
}

// ------------------------------------------------------------------ the one way in
export function act(G, c) {
    if (c.t === 'assist') { G.assist = clamp(c.v | 0, 0, 2); return true; }
    if (G.over) return false;
    if (G.scene) {
        if (c.t !== 'next' && c.t !== 'choose') return false;
        const S = G.scene, had = c.t === 'next' ? S.cur && !S.cur.choice : S.cur?.choice?.some((o) => o.i === c.i);
        if (!had) return false;
        const more = c.t === 'next' ? advance(G, linesOf(S.id)) : choose(G, linesOf(S.id), c.i);
        if (!more) endScene(G);
        return true;
    }
    switch (G.phase) {
        case 'seat':
            if (c.t !== 'seat' || !GIRLS.includes(c.who)) return false;
            G.seat = c.who;
            bumpBond(G, c.who, BOND.seat);
            play(G, `seat:${c.who}:${cycle(G.seats[c.who]++, 4)}`, 'class');
            return true;
        case 'task':
            if (G.result) { if (c.t !== 'done') return false; leaveTask(G); return true; }
            if (c.t === 'start' && !G.mg) { startMg(G, G.task.skill, G.task.level); return true; }
            if (c.t === 'story' && (!G.mg || G.assist === 2 || !G.mg.done)) { G.mg = null; settle(G, AUTO_SCORE); return true; }
            if (c.t === 'mg' && G.mg) { const ok = mgAct(G, c); if (G.mg.done && !G.result) settle(G, G.mg.score); return ok; }
            return false;
        case 'evening': return evening(G, c);
        case 'date':
            if (c.t === 'give') return give(G, c.who, c.gift);
            if (c.t !== 'date' || !GIRLS.includes(c.who)) return false;
            { const id = dateId(G, c.who); G.dates[c.who]++; G.task = { who: c.who }; bumpBond(G, c.who, BOND.date); play(G, id, 'tutor'); }
            return true;
        case 'sunday':
            if (c.t !== 'ok') return false;
            if (G.report.short) play(G, 'rentshort', 'aftersunday'); else go(G, 'aftersunday');
            return true;
        case 'theory': {
            const X = G.exam;
            if (c.t !== 'answer' || !(c.i >= 0 && c.i < 3)) return false;
            const good = X.qs[X.q].order[c.i] === 0;               // answer 0 is the true one in the data
            if (good) X.right++;
            X.qs[X.q].good = good;
            G.events.push({ type: 'answer', good });
            X.q++;
            if (X.q >= X.qs.length) go(G, 'paper');
            return true;
        }
        case 'marks': if (c.t !== 'ok') return false; go(G, 'aftermarks'); return true;
        case 'choose':
            if (c.t !== 'partner' || !(c.who === 'friends' || GIRLS.includes(c.who)) || !canChoose(G, c.who)) return false;
            G.partner = c.who;
            G.events.push({ type: 'partner', who: c.who });
            play(G, `confess:${c.who}`, 'job');
            return true;
        case 'job':
            if (c.t !== 'job' || !(c.job === G.grade || (c.job === 'guild' && canFound(G)))) return false;
            finishGame(G, c.job);
            return true;
        default: return false;
    }
}

function evening(G, c) {
    switch (c.t) {
        case 'study':
            if (!SKILLS.includes(c.skill)) return false;
            task(G, 'study', c.skill, null);
            return true;
        case 'overtime':
            if (G.energy < COST.overtime) return false;
            G.energy -= COST.overtime; G.coins += OVERTIME;
            G.events.push({ type: 'fx', fx: { coins: OVERTIME, energy: -COST.overtime } }, { type: 'worked' });
            go(G, 'nextevening');
            return true;
        case 'rest': {
            const was = G.energy;
            G.energy = clamp(was + REST, 0, ENERGY_MAX);
            G.events.push({ type: 'fx', fx: { energy: G.energy - was } }, { type: 'rested' });
            go(G, 'nextevening');
            return true;
        }
        case 'hang':
            if (!GIRLS.includes(c.who) || G.hung.includes(c.who)) return false;
            G.hung.push(c.who);
            bumpBond(G, c.who, BOND.hang);
            play(G, `hang:${c.who}:${cycle(G.hangs[c.who]++, 3)}`, 'nextevening');
            return true;
        case 'buy':
            if (!GIFTS[c.gift] || G.coins < GIFTS[c.gift].cost) return false;
            G.coins -= GIFTS[c.gift].cost;
            G.bag[c.gift] = (G.bag[c.gift] || 0) + 1;
            G.events.push({ type: 'bought', gift: c.gift });
            return true;
        case 'give': return give(G, c.who, c.gift);
        default: return false;
    }
}

/** Run a mini-game's clock. Everything else waits for the player. */
export function step(G, dt) {
    if (G.phase !== 'task' || !G.mg || G.mg.done || G.over) return;
    mgStep(G, dt);
    if (G.mg.done && !G.result) settle(G, G.mg.score);
}

// ------------------------------------------------------------------ saves
export function serialize(G) {
    const { rng, events, ...rest } = G;
    return JSON.parse(JSON.stringify({ ...rest, rngState: rng.state() }));
}
export function deserialize(d) {
    if (!d || d.v !== 1) throw new Error('unknown save version');
    const { rngState, ...rest } = JSON.parse(JSON.stringify(d));
    if (rest.scene && !STORY[rest.scene.id]) throw new Error('a scene this version does not have');
    const G = { ...rest, rng: makeRng(0), events: [] };
    G.rng.setState(rngState);
    return G;
}

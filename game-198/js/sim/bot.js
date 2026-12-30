// An auto-player for the tests and the balance table. It sends the same commands as the UI, and plays the mini-games
// from what a player could see. Pure, like the rest of js/sim.

import { SKILLS, COST, WAGE, RENT, SKILL } from '../config.js';
import { GIRLS, CAST, GIFTS } from './data/cast.js';
import { canChoose, canFound } from './game.js';
import { makeRng } from '../rng.js';

/** route: whom to court ('mari'…, 'all', 'none'), how hard to work, and hand = how good at mini-games (0..1);
 *  idle rests every evening, fond sees somebody twice a week. */
export function makeBot({ route = 'all', hand = 0.8, seed = 1, idle = false, fond = false } = {}) {
    return { route, hand, idle, fond, rng: makeRng(seed + 77), t: 0, plan: null, key: null };
}

const least = (keys, f) => keys.reduce((a, b) => (f(b) < f(a) ? b : a));

export function botCommand(G, bot) {
    if (G.scene) {
        const ch = G.scene.cur?.choice;
        if (!ch) return { t: 'next' };
        if (bot.idle) return { t: 'choose', i: ch[ch.length - 1].i };
        const worth = (o) => (o.fx || '').split(' ').reduce((s, x) => s + (+x.match(/[+-]\d+$/)?.[0] || 0), 0);
        return { t: 'choose', i: ch.reduce((a, b) => (worth(b) > worth(a) ? b : a)).i };
    }
    const court = GIRLS.includes(bot.route) ? [bot.route] : GIRLS;
    const dear = least(court, (g) => G.bond[g]);
    switch (G.phase) {
        case 'seat': return { t: 'seat', who: dear };
        case 'task':
            if (G.result) return { t: 'done' };
            return G.mg ? null : { t: 'start' };                  // null: play it with botPlay
        case 'evening': {
            const last = G.week >= 8, need = RENT[G.week - 1] - WAGE - G.coins;
            if (bot.idle) return { t: 'rest' };
            if (need > 0 && G.energy >= COST.overtime) return { t: 'overtime' };
            const g = court.find((x) => !G.gave.includes(x) && G.bag[CAST[x].loved[0]] > 0);
            if (g) return { t: 'give', who: g, gift: CAST[g].loved[0] };
            const spare = G.coins + WAGE - RENT[G.week - 1] - GIFTS[CAST[dear].loved[0]].cost;
            if (bot.route !== 'none' && spare > 6 && !G.gave.includes(dear)) return { t: 'buy', gift: CAST[dear].loved[0] };
            if (G.energy < COST.study && !last) return { t: 'rest' };
            if (bot.route !== 'none' && (G.evening === 1 || (bot.fond && G.evening === 2)) && !G.hung.includes(dear)) return { t: 'hang', who: dear };
            return { t: 'study', skill: least(SKILLS, (s) => G.skill[s]) };
        }
        case 'date': return { t: 'date', who: bot.route === 'none' ? SKILL[least(SKILLS, (s) => G.skill[s])].girl : dear };
        case 'sunday': case 'marks': return { t: 'ok' };
        case 'theory': { const o = G.exam.qs[G.exam.q].order; return { t: 'answer', i: bot.idle ? 0 : bot.rng.chance(0.5 + bot.hand / 2) ? o.indexOf(0) : 0 }; }
        case 'choose': return { t: 'partner', who: GIRLS.includes(bot.route) && canChoose(G, bot.route) ? bot.route : bot.route === 'all' ? least(GIRLS, (g) => -G.bond[g]) : 'friends' };
        case 'job': return { t: 'job', job: canFound(G) ? 'guild' : G.grade };
        default: return null;
    }
}

/** One look at the running mini-game: the input to make now, or null to wait. Call it every step. */
export function botPlay(G, bot, dt) {
    const mg = G.mg, r = bot.rng, sloppy = 1 - bot.hand;
    if (!mg || mg.done) return null;
    bot.t -= dt;
    if (mg.game === 'runes') {
        if (mg.phase !== 'draw' || bot.t > 0) return null;
        bot.t = 0.25;
        return { t: 'mg', a: r.chance(sloppy * 0.45) ? r.int(0, mg.size * mg.size - 1) : mg.glyphs[mg.i][mg.pos] };
    }
    if (mg.game === 'brew') {
        if (mg.phase !== 'pour') return null;
        if (!mg.held && !mg.started) { bot.aim = mg.pours[mg.i].target + r.range(-1, 1) * (0.012 + sloppy * 0.22); return { t: 'mg', a: 'down' }; }
        return mg.held && mg.fill >= bot.aim ? { t: 'mg', a: 'up' } : null;
    }
    if (mg.game === 'charm') {
        const key = mg.notes.findIndex((n) => !n.hit);
        if (key < 0) return null;
        const n = mg.notes[key];
        if (bot.key !== key) { bot.key = key; bot.off = r.range(-1, 1) * (0.02 + sloppy * 0.24); bot.slip = r.chance(sloppy * 0.3); }
        if (mg.t < n.t + bot.off) return null;
        return { t: 'mg', a: bot.slip ? (n.lane + 1) % 4 : n.lane };
    }
    // wards: turn the tiles nearest the moon first, the way a person follows the light outward
    if (bot.t > 0) return null;
    bot.t = 0.35 + sloppy * 0.9;
    const bad = mg.cells.map((m, i) => i).filter((i) => mg.cells[i] !== mg.solution[i]);
    if (!bad.length) return null;
    if (r.chance(sloppy * 0.55)) return { t: 'mg', a: r.int(0, mg.cells.length - 1) };
    const d = (i) => Math.abs((i % mg.n) - (mg.src % mg.n)) + Math.abs(Math.floor(i / mg.n) - Math.floor(mg.src / mg.n));
    return { t: 'mg', a: least(bad, d) };
}

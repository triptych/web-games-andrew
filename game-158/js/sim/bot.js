// An auto-player. It plays through act(), the same commands the player uses, so the tests, the balance table and
// the "while you were away" check all exercise the real rules. Pure, like the rest of js/sim.
//
//   skill 1:   recruits wisely, retires the weak, keeps the party balanced and the policy on the story
//   skill 0.5: recruits whoever it can afford and never retires anybody
//   skill 0:   makes one hero and watches (the idle floor: nothing may break)

import { act, roster, trainCost } from './game.js';
import { CLASSES } from './data.js';

export function makeBot({ skill = 1, cls = 'knight', name = 'BotCaller', every = 20 } = {}) {
    return { skill, cls, name, every, n: 0 };
}

const ROLE_NEED = ['tank', 'heal', 'magic', 'crit', 'multi', 'buff'];

function roleCounts(G) {
    const c = {};
    for (const m of roster(G)) c[CLASSES[m.cls].role] = (c[CLASSES[m.cls].role] || 0) + 1;
    return c;
}

export function botAct(G, bot) {
    if (G.phase === 'create') {
        act(G, { t: 'newchar', name: bot.name, cls: bot.cls, face: 0, pts: { hp: 2, atk: 2, def: 2, mag: 0 } });
        return;
    }
    if (++bot.n % bot.every !== 0 || bot.skill <= 0) return;
    const have = roleCounts(G);
    // 1. spend gold on the best-value recruit
    const mem = roster(G);
    let best = -1, bestScore = -1;
    G.tavern.forEach((c, i) => {
        if (G.gold < c.cost + 20) return;
        const role = CLASSES[c.cls].role;
        const score = c.lvl * 2 + (have[role] ? 0 : 10) - c.cost / 80;
        if (score > bestScore) { bestScore = score; best = i; }
    });
    if (best >= 0) {
        if (mem.length >= 8 && bot.skill >= 1) {
            const weak = mem.filter((m) => !m.mc).sort((a, b) => a.lvl - b.lvl)[0];
            if (weak && G.tavern[best].lvl > weak.lvl + 2) act(G, { t: 'retire', id: weak.id });
        }
        if (roster(G).length < 8) act(G, { t: 'recruit', idx: best });
    }
    // 2. fill any free slot from the bench
    if (G.party.length < 4) {
        const r = mem.filter((m) => m.st === 'reserve' && m.hp > 0).sort((a, b) => b.lvl - a.lvl)[0];
        if (r) act(G, { t: 'add', id: r.id });
    }
    // 3. spend what is left studying (once per level each)
    if (bot.skill >= 0.5) for (const m of roster(G)) if (!m.trained && m.st !== 'rest' && G.gold >= trainCost(m) + 150) act(G, { t: 'train', id: m.id });
    // 4. keep the story going
    if (G.policy !== 'story' && bot.skill >= 1) act(G, { t: 'policy', v: 'story' });
}
export { ROLE_NEED };

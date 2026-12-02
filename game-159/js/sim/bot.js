// An auto-player: it plays the whole game through the same inputs a person has. It drives the balance tests and the
// attract-mode demo. Pure: it reads G and returns { x, y, a, cmds }; its own memory lives in the object it returns
// from makeBot(), never in G. `skill` (0..1) is how well it aims and how soon it dodges.

import { W, PZ_TOP, SHIP } from '../config.js';
import { makeRng } from '../rng.js';
import { buildCost, upgradeCost } from './data/towers.js';
import { segPos } from './game.js';

// where towers go and in what order the money is spent: the middle of the line first
const PLAN = [
    ['blaster', 4], ['blaster', 5], ['rail', 3], ['arc', 6], ['scatter', 2], ['mortar', 7], ['cryo', 4 + 0], ['blaster', 1], ['rail', 8], ['scatter', 9], ['blaster', 0],
];
const PERK_ORDER = ['dmg', 'shield', 'rate', 'bomb', 'greed', 'discount', 'life', 'range', 'combo'];

export function makeBot(seed = 1, skill = 1) {
    return { rng: makeRng(seed ^ 0x9e3779b9), skill, aimX: 10, aimT: 0, think: 0, planIdx: 0, waited: 0 };
}

export function botInput(bot, G, dt) {
    const inp = { x: 0, y: 0, a: false, cmds: [] };
    bot.think -= dt;
    if (G.mode === 'between') {
        bot.waited += dt;
        if (G.offer) {
            const pick = PERK_ORDER.find((id) => G.offer.includes(id)) || G.offer[0];
            inp.cmds.push({ t: 'perk', id: pick });
        } else if (bot.waited > 0.3) { spend(bot, G, inp); inp.cmds.push({ t: 'nextwave' }); bot.waited = 0; }
        return inp;
    }
    bot.waited = 0;
    if (bot.think <= 0) { bot.think = 0.4; spend(bot, G, inp); }
    const s = G.ship;
    if (!s.alive) return inp;

    // threats near the ship
    let danger = 0, dx = 0, dy = 0;
    const reach = 2.2 + 1.2 * bot.skill;
    for (const ch of G.chains) for (const seg of ch.segs) {
        const [x, y] = segPos(ch, seg);
        const d = Math.hypot(x - s.x, y - s.y);
        if (y > PZ_TOP - 2.5 && d < reach + 1.8) { danger++; dx += s.x - x; dy += s.y - y; }
    }
    for (const p of G.pests) { const d = Math.hypot(p.x - s.x, p.y - s.y); if (d < reach + (p.type === 'spider' ? 1.5 : 0.5) && p.y > PZ_TOP - 2) { danger += 2; dx += s.x - p.x; dy += s.y - p.y; } }
    for (const sh of G.shots) { if (Math.hypot(sh.x - s.x, sh.y - s.y) < 2.5) { danger++; dx += s.x - sh.x; } }
    if (danger >= 3 && G.bombs > 0 && bot.skill > 0.3 && s.inv <= 0) inp.a = true;

    if (danger > 0 && bot.skill > 0.2) {
        inp.x = Math.sign(dx) * 1 || (s.x < W / 2 ? 1 : -1);
        inp.y = Math.max(-1, Math.min(1, dy * 0.5));
        if (s.x < 1.4) inp.x = 1; if (s.x > W - 1.4) inp.x = -1;
        return inp;
    }
    // otherwise: line up under the lowest thing in the field
    bot.aimT -= dt;
    if (bot.aimT <= 0) {
        bot.aimT = 0.15 + (1 - bot.skill) * 0.4;
        let best = null;
        for (const ch of G.chains) for (const seg of ch.segs) {
            const [x, y] = segPos(ch, seg);
            if (y > 0 && (!best || y > best.y)) best = { x, y };
        }
        for (const p of G.pests) if (p.y > 0 && p.type !== 'flea' && (!best || p.y > best.y)) best = { x: p.x, y: p.y };
        bot.aimX = best ? best.x + (bot.rng() - 0.5) * (1 - bot.skill) * 5 : W / 2;
    }
    const ex = bot.aimX - s.x;
    inp.x = Math.abs(ex) < 0.25 ? 0 : Math.sign(ex);
    // sit low in the zone, lifting to clear a mushroom that blocks the column
    const targetY = SHIP.y1 - 0.2;
    inp.y = Math.abs(targetY - s.y) < 0.2 ? 0 : Math.sign(targetY - s.y);
    return inp;
}

function spend(bot, G, inp) {
    // repair first, then build in plan order, then upgrade the cheapest
    let gold = G.gold;
    for (let i = 0; i < G.slots.length; i++) {
        const t = G.slots[i].tower;
        if (t?.wrecked) { const c = Math.ceil(buildCost(t.kind, G.perks) / 2); if (gold >= c) { inp.cmds.push({ t: 'build', slot: i, kind: t.kind }); gold -= c; } }
    }
    for (let guard = 0; guard < 4; guard++) {
        const step = PLAN.find(([k, slot]) => !G.slots[slot].tower);
        if (step) {
            const c = buildCost(step[0], G.perks);
            if (gold < c) break;
            inp.cmds.push({ t: 'build', slot: step[1], kind: step[0] }); gold -= c;
            G.slots[step[1]]; // (the sim places it when the command runs; plan lookups next frame see it)
            break;
        }
        let best = -1, bc = Infinity;
        G.slots.forEach((s, i) => { if (s.tower && !s.tower.wrecked && s.tower.lvl < 2) { const c = upgradeCost(s.tower.kind, s.tower.lvl, G.perks); const score = c + s.tower.lvl * 40; if (score < bc) { bc = score; best = i; } } });
        if (best >= 0 && gold >= upgradeCost(G.slots[best].tower.kind, G.slots[best].tower.lvl, G.perks)) {
            inp.cmds.push({ t: 'upgrade', slot: best }); gold -= upgradeCost(G.slots[best].tower.kind, G.slots[best].tower.lvl, G.perks);
        }
        break;
    }
    // with every tower maxed the gold goes on the shop
    if (G.slots.every((q) => q.tower && q.tower.lvl >= 2 && !q.tower.wrecked)) {
        if (gold >= 1000 && G.lives < 9) { inp.cmds.push({ t: 'buy', item: 'life' }); gold -= 1000; }
        else if (gold >= 300 && G.ship.shield < 2) { inp.cmds.push({ t: 'buy', item: 'shield' }); gold -= 300; }
        else if (gold >= 200 && G.bombs < 5) { inp.cmds.push({ t: 'buy', item: 'bomb' }); gold -= 200; }
    }
}

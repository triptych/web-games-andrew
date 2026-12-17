// Auto-players. Pure. The FPS bot plays an expedition through the same input the player uses;
// the ship bot makes a day's decisions through act(). Together they play whole campaigns in Node
// for the tests and the balance table, and drive ?debug=1 autoplay in the browser.

import { GUNS, PLAYER } from '../config.js';
import { ENEMIES, RESEARCH, UPGRADES } from './data.js';
import { cellAt, routeField, routeAhead, los } from './world.js';
import { goal } from './fps.js';
import { act } from './game.js';
import { count, stationPoints, hasResearch, power, researchNeeds } from './campaign.js';

const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

// ==================================================================== expedition

export function makeFpsBot({ skill = 1 } = {}) {
    return { skill, goalCell: -1, field: null, target: null, seeT: 0, stuckT: 0, lx: 0, lz: 0, jumpT: 0, strafe: 1, strafeT: 0 };
}

export function fpsBotInput(E, bot, dt) {
    const p = E.player;
    const inp = { mx: 0, my: 0, dyaw: 0, dpitch: 0, fire: false, jump: false, use: false, ab1: false, ab2: false, slot: -1, cycle: 0 };
    if (p.dead || E.phase === 'done' || E.phase === 'drop') return inp;

    // ---------------------------------------------- where to go
    const g = goal(E);
    if (g.cell !== bot.goalCell) { bot.goalCell = g.cell; bot.field = routeField(E, g.cell); }
    let mvx = 0, mvz = 0;
    const dGoal = Math.hypot(g.x - p.x, g.z - p.z);
    const hold = E.phase === 'extract' && Math.hypot(p.x - E.extract.x, p.z - E.extract.z) < E.extract.r - 1.5;
    if (!hold && dGoal > 1.2) {
        const ahead = routeAhead(E, bot.field, p.x, p.z);
        const tx = ahead ? ahead.x : g.x, tz = ahead ? ahead.z : g.z;
        const l = Math.hypot(tx - p.x, tz - p.z) || 1;
        mvx = (tx - p.x) / l; mvz = (tz - p.z) / l;
    }

    // ---------------------------------------------- who to shoot
    bot.seeT -= dt;
    if (bot.seeT <= 0) {
        bot.seeT = 0.15;
        let best = null, bd = 34;
        for (const e of E.enemies) {
            if (e.dead) continue;
            const d = Math.hypot(e.x - p.x, e.z - p.z);
            if (d < bd && los(E, p.x, p.y + PLAYER.eye, p.z, e.x, e.y + e.h * 0.6, e.z)) { bd = d; best = e; }
        }
        bot.target = best;
    }
    const t = bot.target && !bot.target.dead ? bot.target : null;
    let wantYaw, wantPitch = 0;
    if (t) {
        const dx = t.x - p.x, dz = t.z - p.z, dy = (t.y + t.h * 0.55) - (p.y + PLAYER.eye);
        wantYaw = Math.atan2(dx, -dz);
        wantPitch = Math.atan2(dy, Math.hypot(dx, dz));
        const d = Math.hypot(dx, dz);
        // pick a gun for the range
        const has = (id) => p.guns.includes(id) && (GUNS.find((k) => k.id === id).ammo ? (p.ammo[GUNS.find((k) => k.id === id).ammo] || 0) > 0 : true);
        let want = 'pistol';
        if (has('lance') && (ENEMIES[t.type].hp >= 180) && d > 6) want = 'lance';
        else if (has('shotgun') && d < 9) want = 'shotgun';
        else if (has('rifle')) want = 'rifle';
        const slot = p.guns.indexOf(want);
        if (slot !== p.cur && slot >= 0) inp.slot = slot;
        if (Math.abs(wrap(wantYaw - p.yaw)) < 0.12 && Math.abs(wantPitch - p.pitch) < 0.15) inp.fire = true;
        // strafe while fighting
        bot.strafeT -= dt;
        if (bot.strafeT <= 0) { bot.strafeT = 0.8 + E.rng() * 0.8; bot.strafe = -bot.strafe; }
        const sx = -dz / (d || 1) * bot.strafe, sz = dx / (d || 1) * bot.strafe;
        mvx = mvx * 0.7 + sx * 0.6; mvz = mvz * 0.7 + sz * 0.6;
        if (d < 4 && ENEMIES[t.type].atk !== 'melee') { mvx -= dx / d * 0.6; mvz -= dz / d * 0.6; }
    } else if (mvx || mvz) wantYaw = Math.atan2(mvx, -mvz);
    else wantYaw = p.yaw;

    // ---------------------------------------------- dodge anything telegraphed near us
    for (const k of E.strikes) {
        if (k.kind === 'barrage') continue;
        const d = Math.hypot(p.x - k.x, p.z - k.z);
        if (d < k.r + 1.2) { mvx = (p.x - k.x) / (d || 1); mvz = (p.z - k.z) / (d || 1); }
    }
    for (const b of E.proj) {
        if (b.owner !== 'enemy' || !b.splash || b.tx === undefined) continue;
        const d = Math.hypot(p.x - b.tx, p.z - b.tz);
        if (d < b.splash + 1) { mvx = (p.x - b.tx) / (d || 1); mvz = (p.z - b.tz) / (d || 1); }
    }
    for (const v of E.vents) {
        if (v.state === 'idle') continue;
        const d = Math.hypot(p.x - v.x, p.z - v.z);
        if (d < 3) { mvx = (p.x - v.x) / (d || 1); mvz = (p.z - v.z) / (d || 1); }
    }
    // ---------------------------------------------- turn (bounded, like a hand)
    const maxTurn = 7 * dt * bot.skill;
    const dyaw = wrap(wantYaw - p.yaw);
    inp.dyaw = Math.max(-maxTurn, Math.min(maxTurn, dyaw));
    inp.dpitch = Math.max(-maxTurn, Math.min(maxTurn, wantPitch - p.pitch));

    // world move → stick
    const fx = Math.sin(p.yaw), fz = -Math.cos(p.yaw), rx = Math.cos(p.yaw), rz = Math.sin(p.yaw);
    inp.my = mvx * fx + mvz * fz;
    inp.mx = mvx * rx + mvz * rz;
    const l = Math.hypot(inp.mx, inp.my);
    if (l > 1) { inp.mx /= l; inp.my /= l; }

    // ---------------------------------------------- use, abilities, unsticking
    if (E.useTarget >= 0 && !t) { inp.use = true; inp.mx = inp.my = 0; }
    else if (E.useTarget >= 0 && t && Math.hypot(t.x - p.x, t.z - p.z) > 14) { inp.use = true; inp.mx = inp.my = 0; }
    E.spec.abilities.forEach((id, i) => {
        if (p.cds[i] > 0) return;
        const fire = id === 'stim' ? p.hp < 55 : id === 'forecast' ? E.strikes.length > 0 : !!t;
        if (fire) inp[i === 0 ? 'ab1' : 'ab2'] = true;
    });
    const moved = Math.hypot(p.x - bot.lx, p.z - bot.lz);
    bot.lx = p.x; bot.lz = p.z;
    if ((inp.mx || inp.my) && moved < 0.5 * dt) bot.stuckT += dt; else bot.stuckT = 0;
    if (bot.stuckT > 0.4) { inp.jump = true; bot.stuckT = 0; }
    // jump out of lava
    const c = cellAt(E.L, p.x, p.z);
    if (c >= 0 && E.L.liquid[c]) inp.jump = true;
    return inp;
}

// ==================================================================== ship

const UPGRADE_ORDER = {
    hope: ['shotgun', 'beds', 'quarantine', 'armor', 'rifle', 'o2', 'reactor', 'dropship', 'beds', 'lance', 'armor', 'reactor', 'o2'],
    balance: ['shotgun', 'armor', 'beds', 'rifle', 'quarantine', 'o2', 'reactor', 'dropship', 'lance', 'beds', 'armor', 'reactor', 'o2'],
    corp: ['shotgun', 'armor', 'rifle', 'o2', 'armor', 'lance', 'beds', 'quarantine', 'reactor', 'dropship', 'beds', 'reactor', 'o2'],
};

/**
 * One day's decisions. style: 'hope' (survivors first; uses the core for the cure),
 * 'corp' (weapon first; delivers the core), 'balance'.
 */
export function shipBotDay(G, style = 'hope') {
    const C = G.C;
    if (C.tempest === 'held') act(G, { type: 'fate', fate: style === 'hope' ? (hasResearch(C, 'isolate') ? 'cure' : 'destroy') : 'corp' });

    // ---------------------------------------------- crew
    const want = { okafor: 'medbay', reyes: 'engineering', asante: 'away', brandt: 'sensors', grieve: 'away', nandakumar: 'lab' };
    if (C.pirate > 55) want.grieve = 'armory';
    for (const c of C.crew) {
        if (!c.alive) continue;
        let st = want[c.id];
        if (c.fatigue >= 78 && st !== 'medbay') st = 'rest';
        if (c.station !== st) act(G, { type: 'assign', id: c.id, station: st });
    }
    // ---------------------------------------------- wards: sick to quarantine, weakest to beds
    const aboardList = C.surv.filter((s) => ['holding', 'bed', 'quarantine'].includes(s.where));
    for (const s of aboardList) if (s.known && s.stage >= 1 && s.where !== 'quarantine') act(G, { type: 'move', sid: s.id, where: 'quarantine' });
    const waiting = C.surv.filter((s) => s.where === 'holding').sort((a, b) => a.hp - b.hp);
    for (const s of waiting) {
        if (count(C, 'bed') < C.cap.beds) act(G, { type: 'move', sid: s.id, where: 'bed' });
    }
    // power: if short, move bed patients who are healthy back to holding? no: shed lab instead (sim does it)
    // ---------------------------------------------- doses
    if (hasResearch(C, 'cure')) {
        const ill = C.surv.filter((s) => s.where !== 'pod' && s.where !== 'dead' && s.stage >= 0 && (s.known || s.stage >= 1)).sort((a, b) => b.stage - a.stage);
        for (const s of ill) if (C.res.med >= 4) act(G, { type: 'dose', kind: 'surv', id: s.id });
        for (const c of C.crew) if (c.alive && c.stage >= 0 && C.res.med >= 2) act(G, { type: 'dose', kind: 'crew', id: c.id });
    }
    // ---------------------------------------------- upgrades, refine
    for (const id of UPGRADE_ORDER[style] || UPGRADE_ORDER.hope) {
        const u = UPGRADES.find((k) => k.id === id);
        if (C.upgrades[id] < u.max && C.res.materials >= u.cost + 1) { act(G, { type: 'upgrade', id }); break; }
    }
    if (C.res.fuel < 30) act(G, { type: 'refine' });
    // ---------------------------------------------- research: pick the first useful one
    const order = style === 'corp' ? ['stormmodel', 'identify', 'barrier', 'isolate', 'pheromone', 'cure'] : ['identify', 'barrier', 'isolate', 'cure', 'stormmodel', 'pheromone'];
    const cur = RESEARCH.find((r) => r.id === C.research.current);
    // the first project that can actually progress tonight (else the first that can't)
    const open = order.filter((id) => !hasResearch(C, id) && act(G, { type: 'research', id }) === true);
    const ready = open.find((id) => !researchNeeds(C, RESEARCH.find((r) => r.id === id)).length);
    if (ready || open[0]) act(G, { type: 'research', id: ready || open[0] });
    void cur; void power; void stationPoints;

    // ---------------------------------------------- the mission
    const offers = C.offers.map((o, k) => ({ o, k })).filter(({ o }) => o.fuel <= C.res.fuel);
    if (!offers.length) return { type: 'hold' };
    const score = ({ o }) => {
        let s = 0;
        if (o.type === 'final') {
            // go when prepared (armour, a rifle, healthy), or when time is running out
            const ready = C.upgrades.armor >= 1 && C.upgrades.rifle && C.commander.hp >= 80;
            s = (style === 'hope' ? 60 : 100) - (C.flags.finalFails || 0) * 20 - (ready || C.day >= 10 ? 0 : 45);
        }
        else if (o.type === 'clash') s = style === 'corp' ? 80 : style === 'balance' ? 55 : 30 + C.pirate * 0.3;
        else if (o.type === 'rescue') {
            const pod = C.pods[o.pod];
            void pod;
            s = (style === 'corp' ? 40 : style === 'balance' ? 52 : 75) + o.reward.survivors * 6;
        } else if (o.mission === 'auric') s = 70;
        else if (o.mission === 'fuelcells') s = C.res.fuel < 30 ? 65 : 10;
        else if (o.mission === 'medcache') s = C.res.med < 6 ? 60 : 15;
        else if (o.mission === 'samples' || o.mission === 'bloomfield') s = hasResearch(C, 'cure') ? 5 : C.res.samples < 3 && C.clues >= 2 ? 72 : 40;
        else if (o.mission === 'minerals') s = 25;
        else s = 20;
        return s - o.fuel * 0.5;
    };
    offers.sort((a, b) => score(b) - score(a));
    return { type: 'launch', k: offers[0].k };
}

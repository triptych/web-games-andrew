// An auto-player. It plays through act(), the same commands the player's taps send, so the tests, the balance table
// and the attract demo all run the real rules. Pure, like the rest of js/sim (its randomness is its own seeded rng).

import { makeRng } from '../rng.js';
import { SHRINE } from '../config.js';
import { act, genesisStatus } from './game.js';
import { options, stats } from './battle.js';
import { bestVillageSpot } from './world.js';
import { divineCost } from './goddess.js';

export function makeBot({ skill = 1, seed = 7 } = {}) {
    return { skill, rng: makeRng(seed), cool: 0 };
}

/** One decision, if there is one to make now. Call it every step; it returns the command it sent, or null. */
export function botStep(G, bot, dt) {
    const send = (cmd) => (act(G, cmd) ? cmd : null);
    if (G.result) return null;
    if (G.phase === 'genesis') {
        if (!genesisStatus(G).ok) return send({ type: 'inspire' }) || null;
        return send({ type: 'next' });
    }
    if (G.phase === 'night') {
        bot.cool -= dt;
        if (bot.cool > 0 || !G.motes.length) return null;
        // a player catches a few motes a second, the ones nearest a rift first
        bot.cool = 0.45 / Math.max(0.05, bot.skill) * (0.6 + bot.rng() * 0.8);
        if (bot.rng() > bot.skill) return null;
        let pick = G.motes[0], ps = -Infinity;
        for (const m of G.motes) {
            let s = -Math.hypot(m.x - SHRINE.x, m.y - SHRINE.y) * 0.05;
            for (const r of G.chaos.rifts) s = Math.max(s, 3 - Math.hypot(m.x - r.x, m.y - r.y));
            if (s > ps) { ps = s; pick = m; }
        }
        return send({ type: 'collect', id: pick.id });
    }
    if (G.phase === 'march') return send({ type: 'skipMarch' });
    if (G.phase === 'battle') return battleMove(G, bot);
    if (G.phase === 'morning') return morningMove(G, bot);
    return null;
}

function power(G) {
    return G.party.reduce((a, h) => a + h.lv, 0);
}

function morningMove(G, bot) {
    const send = (cmd) => (act(G, cmd) ? cmd : null);
    if (G.placing) {
        const s = bestVillageSpot(G);
        return s ? send({ type: 'place', x: s.x, y: s.y }) : send({ type: 'cancelPlace' });
    }
    const P = G.petitions;
    const reserve = G.chaos.awake ? divineCost(G) * 2 : 0;
    const afford = (p) => G.faith >= (p.cost || 0) + reserve;
    const by = (kind) => P.filter((p) => p.kind === kind);

    const siege = by('siege')[0];
    if (siege) return send({ type: 'grant', pid: siege.pid });
    for (const p of by('raid')) {
        const ready = G.party.length >= 2 || (G.party.length === 1 && G.party[0].lv >= 3);
        return send({ type: ready && bot.rng() < 0.6 + bot.skill * 0.4 ? 'grant' : 'decline', pid: p.pid });
    }
    for (const p of by('creature')) return send({ type: 'grant', pid: p.pid });
    for (const p of by('recruit')) if (G.faith >= p.cost) return send({ type: 'grant', pid: p.pid });
    for (const p of by('plea')) if (p.id === 'healing' && G.faith >= p.cost) return send({ type: 'grant', pid: p.pid });
    for (const p of by('boon')) if (afford(p) && G.faith >= p.cost + 20) return send({ type: 'grant', pid: p.pid });
    for (const p of by('plea')) if (afford(p) && G.faith >= p.cost + 10) return send({ type: 'grant', pid: p.pid });

    // send the party on a quest once it can take a guardian
    const pw = power(G);
    const fresh = G.party.every((h) => h.hp >= stats(G, h).hp * 0.9);
    if (G.quests.open.length && fresh && G.party.length >= 3 && pw >= 3 * (2 + G.quests.done.length * 0.7) * (1.4 - bot.skill * 0.4)) {
        return send({ type: 'dispatch', quest: G.quests.open[0] });
    }
    if (G.chaos.awake && fresh && G.party.length >= 4 && pw >= 22 && G.faith >= divineCost(G) * 3) return send({ type: 'assault' });
    return send({ type: 'night' });
}

function battleMove(G, bot) {
    const send = (cmd) => (act(G, cmd) ? cmd : null);
    const B = G.battle;
    if (B.result) return send({ type: 'continue' });
    const o = options(G);
    if (!o) return null;
    const hi = o.hero, h = G.party[hi];
    const alive = G.party.filter((x) => x.hp > 0);
    const low = alive.filter((x) => x.hp < stats(G, x).hp * 0.35);
    const fallen = G.party.filter((x) => x.hp <= 0);
    const avg = alive.reduce((a, x) => a + x.hp / stats(G, x).hp, 0) / Math.max(1, alive.length);
    const foes = B.foes.map((f, i) => ({ f, i })).filter((x) => x.f.hp > 0);
    const target = foes.reduce((a, b) => (b.f.hp < a.f.hp ? b : a)).i;
    const sp = (id) => o.spells.find((s) => s.id === id && s.ok);
    const B_ = (cmd) => send({ type: 'battle', ...cmd });
    const sloppy = bot.rng() > bot.skill;

    if (o.divine.ok && !sloppy && (B.mark || avg < 0.4 || (fallen.length >= 2) || (B.kind === 'lord' && B.foes[0].armor && !B.armorBroken && B.round >= 2))) {
        if (B_({ act: 'divine' })) return { act: 'divine' };
    }
    if (B.mark && B.mark.i === hi && B.mark.n <= 1) return B_({ act: 'guard' });
    if (sloppy) return B_({ act: 'attack', target });
    if (fallen.length && sp('raise')) return B_({ act: 'magic', spell: 'raise', target: G.party.indexOf(fallen[0]) });
    if (low.length && sp('heal')) return B_({ act: 'magic', spell: 'heal', target: G.party.indexOf(low[0]) });
    if (low.length && G.bag.herb > 0 && (h.cls !== 'cleric' || !sp('heal'))) return B_({ act: 'item', item: 'herb', target: G.party.indexOf(low[0]) });
    const lordArmored = B.foes.some((f) => f.armor && f.hp > 0) && !B.armorBroken;
    if (lordArmored && sp('holy')) return B_({ act: 'magic', spell: 'holy', target });
    if (h.mp < 5 && G.bag.sap > 0 && (h.cls === 'mage' || h.cls === 'cleric')) return B_({ act: 'item', item: 'sap', target: hi });
    if (h.cls === 'cleric' && avg < 0.7 && sp('heal')) {
        const t = alive.reduce((a, b) => (b.hp / stats(G, b).hp < a.hp / stats(G, a).hp ? b : a));
        return B_({ act: 'magic', spell: 'heal', target: G.party.indexOf(t) });
    }
    if (h.cls === 'cleric' && sp('holy') && foes.some((x) => x.f.chaos)) return B_({ act: 'magic', spell: 'holy', target: foes.find((x) => x.f.chaos).i });
    if (h.cls === 'mage') {
        if (foes.length >= 2 && sp('firestorm')) return B_({ act: 'magic', spell: 'firestorm' });
        if (sp('fire')) return B_({ act: 'magic', spell: 'fire', target });
    }
    if (h.cls === 'warrior') {
        if (!B.rally && alive.length >= 3 && foes.some((x) => x.f.boss) && sp('rally')) return B_({ act: 'magic', spell: 'rally' });
        if (sp('power')) return B_({ act: 'magic', spell: 'power', target });
    }
    if (h.cls === 'rogue') {
        if (sp('shadow')) return B_({ act: 'magic', spell: 'shadow', target });
        if (sp('twin')) return B_({ act: 'magic', spell: 'twin', target });
    }
    return B_({ act: 'attack', target });
}
